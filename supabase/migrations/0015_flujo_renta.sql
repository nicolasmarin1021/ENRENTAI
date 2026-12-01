-- ENRENTA BETA · 0015 · El seguimiento de cada renta en 4 pasos
--
-- 1. Solicitudes: el cliente toca «Rentar» en su rider y la solicitud le llega a la compañía
--    (ya no se abre WhatsApp). La compañía la acepta o la rechaza.
-- 2. Negociación: al aceptarla, la compañía le escribe al cliente por WhatsApp con el resumen
--    del rider. Cuando se ponen de acuerdo, marca «Renta confirmada» (ahí se aparta el equipo)
--    o «No se concretó».
-- 3. Rentado: el equipo está apartado hasta que la compañía marca que volvió. Si ya pasó la
--    fecha de recogida y no lo ha marcado, el equipo sigue ocupado (no se puede rentar para el
--    día siguiente) hasta que lo marque.
-- 4. Reseñas: la compañía califica al cliente y cuenta si hubo alguna novedad con el equipo
--    (calificar_cliente, del SQL 0011).
--
-- Estados: pendiente → aceptada → confirmada → completada
--          (o rechazada en el paso 1, no_concretada en el paso 2, cancelada por el cliente).
-- También deja listo lo que usa el recordatorio por WhatsApp (supabase/functions/recordatorio-whatsapp).
--
-- Se puede ejecutar más de una vez. Ejecutar después de 0014.

-- ---------------------------------------------------------------------------
-- 1. Estados nuevos y las fechas de cada paso
-- ---------------------------------------------------------------------------
alter table public.reservas drop constraint if exists reservas_estado_check;
alter table public.reservas add constraint reservas_estado_check
  check (estado in ('pendiente', 'aceptada', 'confirmada', 'rechazada', 'no_concretada', 'cancelada', 'en_curso', 'completada'));

alter table public.reservas add column if not exists aceptada_en    timestamptz; -- paso 1 → 2
alter table public.reservas add column if not exists cerrada_en     timestamptz; -- paso 2 → 3 (o no se concretó)
alter table public.reservas add column if not exists devuelta_en    timestamptz; -- paso 3 → 4
alter table public.reservas add column if not exists recordado_en   timestamptz; -- último recordatorio por WhatsApp
alter table public.reservas add column if not exists recordatorios  integer not null default 0;

-- Antes no existía el paso «el equipo volvió»: las rentas que ya terminaron quedan devueltas.
update public.reservas r
   set estado = 'completada', devuelta_en = coalesce(r.devuelta_en, r.recogida)
 where r.estado in ('confirmada', 'en_curso') and r.recogida < now() and r.cerrada_en is null;

create index if not exists reservas_flujo_idx on public.reservas (estado, recogida)
  where estado in ('aceptada', 'confirmada', 'en_curso');

-- "300 123 4567" → "573001234567" (igual que normalizarWhatsApp en la app y la web).
create or replace function public.normalizar_whatsapp(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(d) = 10 and d like '3%' then '57' || d
    when length(d) between 11 and 15 then d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- ---------------------------------------------------------------------------
-- 2. Disponibilidad: solo las rentas confirmadas (y los bloqueos) apartan equipo.
--    Una renta que ya debía volver y no se ha marcado como devuelta sigue ocupando
--    el equipo hasta mañana a esta hora (se corre sola mientras no la marquen).
-- ---------------------------------------------------------------------------
create or replace function public.unidades_ocupadas(p_desde timestamptz, p_hasta timestamptz, p_equipos uuid[] default null)
returns table (equipo_id uuid, ocupadas integer)
language sql
stable
security definer
set search_path = ''
as $$
  with rv as (
    select x.id, x.entrega,
           case when x.recogida < now() then now() + interval '1 day' else x.recogida end as fin
    from public.reservas x
    where x.estado in ('confirmada', 'en_curso')
  ),
  r as (
    select ri.equipo_id,
           greatest(rv.entrega, p_desde) as a,
           least(rv.fin, p_hasta)        as b,
           ri.cantidad
    from public.reserva_items ri
    join rv on rv.id = ri.reserva_id
    where rv.entrega < p_hasta and rv.fin > p_desde
      and (p_equipos is null or ri.equipo_id = any (p_equipos))
    union all
    select b.equipo_id, greatest(b.desde, p_desde), least(b.hasta, p_hasta), b.cantidad
    from public.bloqueos b
    where b.desde < p_hasta and b.hasta > p_desde
      and (p_equipos is null or b.equipo_id = any (p_equipos))
  )
  select x.equipo_id, max(x.s)::integer
  from (
    select p.equipo_id,
           (select sum(r2.cantidad) from r r2
             where r2.equipo_id = p.equipo_id and r2.a <= p.a and r2.b > p.a) as s
    from r p
  ) x
  group by x.equipo_id;
$$;

-- ¿Quedan unidades libres para todo lo de esta solicitud? (por dentro, sin permisos propios)
create or replace function public.revisar_disponibilidad(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r  public.reservas%rowtype;
  v_it record;
begin
  select * into v_r from public.reservas r where r.id = p_id;
  for v_it in
    select ri.nombre, ri.cantidad, e.unidades,
           coalesce((select o.ocupadas from public.unidades_ocupadas(v_r.entrega, v_r.recogida, array[ri.equipo_id]) o), 0) as ocupadas
      from public.reserva_items ri
      join public.equipos e on e.id = ri.equipo_id
     where ri.reserva_id = p_id
  loop
    if v_it.unidades - v_it.ocupadas < v_it.cantidad then
      raise exception 'Ya no tienes suficientes % libres en esas fechas (quedan %). Revisa tu agenda antes de confirmar la renta.',
        v_it.nombre, greatest(v_it.unidades - v_it.ocupadas, 0);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Paso 1 · La compañía acepta o rechaza la solicitud.
--    Al aceptarla recibe el WhatsApp del cliente para escribirle con el resumen.
-- ---------------------------------------------------------------------------
create or replace function public.responder_solicitud(p_id uuid, p_aceptar boolean, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.reservas%rowtype;
begin
  select * into v_r from public.reservas r where r.id = p_id for update;
  if not found or not public.es_mi_compania(v_r.compania_id) then
    raise exception 'No encontramos esa solicitud.';
  end if;
  if v_r.estado <> 'pendiente' then
    raise exception 'Esta solicitud ya fue respondida.';
  end if;
  if p_aceptar and v_r.recogida <= now() then
    raise exception 'Las fechas de esta solicitud ya pasaron.';
  end if;

  update public.reservas r
     set estado = case when p_aceptar then 'aceptada' else 'rechazada' end,
         aceptada_en = case when p_aceptar then now() end,
         cerrada_en = case when p_aceptar then null else now() end,
         motivo_rechazo = case when p_aceptar then null else nullif(left(btrim(coalesce(p_motivo, '')), 500), '') end,
         recordado_en = null,
         recordatorios = 0
   where r.id = p_id;

  return jsonb_build_object(
    'whatsapp', case when p_aceptar then (select public.normalizar_whatsapp(p.telefono) from public.perfiles p where p.id = v_r.cliente) end
  );
end;
$$;

-- El WhatsApp del cliente de una solicitud aceptada (para volver a escribirle desde el panel).
create or replace function public.whatsapp_cliente(p_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.normalizar_whatsapp(p.telefono)
    from public.reservas r
    join public.perfiles p on p.id = r.cliente
   where r.id = p_id
     and r.estado in ('aceptada', 'confirmada', 'en_curso', 'completada', 'no_concretada')
     and (select public.es_mi_compania(r.compania_id));
$$;

-- ---------------------------------------------------------------------------
-- 4. Paso 2 · «Renta confirmada» (aparta el equipo) o «No se concretó».
--    flujo_cerrar no revisa quién lo pide: lo llaman cerrar_negociacion (la compañía en
--    la app) y bot_responder (el recordatorio por WhatsApp).
-- ---------------------------------------------------------------------------
create or replace function public.flujo_cerrar(p_id uuid, p_rentada boolean, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.reservas%rowtype;
begin
  select * into v_r from public.reservas r where r.id = p_id for update;
  if not found then
    raise exception 'No encontramos esa solicitud.';
  end if;
  if v_r.estado = 'pendiente' then
    raise exception 'Primero acepta la solicitud.';
  end if;
  if v_r.estado <> 'aceptada' then
    raise exception 'Esta negociación ya se cerró.';
  end if;
  if p_rentada then
    perform public.revisar_disponibilidad(p_id);
  end if;
  update public.reservas r
     set estado = case when p_rentada then 'confirmada' else 'no_concretada' end,
         cerrada_en = now(),
         motivo_rechazo = case when p_rentada then null else nullif(left(btrim(coalesce(p_motivo, '')), 500), '') end,
         recordado_en = null,
         recordatorios = 0
   where r.id = p_id;
end;
$$;

create or replace function public.cerrar_negociacion(p_id uuid, p_rentada boolean, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cid uuid;
begin
  select r.compania_id into v_cid from public.reservas r where r.id = p_id;
  if v_cid is null or not public.es_mi_compania(v_cid) then
    raise exception 'No encontramos esa solicitud.';
  end if;
  perform public.flujo_cerrar(p_id, p_rentada, p_motivo);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Paso 3 · El equipo volvió: se libera en el inventario y pasa a Reseñas.
-- ---------------------------------------------------------------------------
create or replace function public.flujo_devuelta(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.reservas%rowtype;
begin
  select * into v_r from public.reservas r where r.id = p_id for update;
  if not found then
    raise exception 'No encontramos esa renta.';
  end if;
  if v_r.estado not in ('confirmada', 'en_curso') then
    raise exception 'Esta renta no está en curso.';
  end if;
  if now() < v_r.entrega then
    raise exception 'El equipo todavía no ha salido: podrás marcarlo como devuelto desde el %.',
      to_char(v_r.entrega at time zone 'America/Bogota', 'DD/MM/YYYY');
  end if;
  update public.reservas r
     set estado = 'completada', devuelta_en = now(), recordado_en = null, recordatorios = 0
   where r.id = p_id;
end;
$$;

create or replace function public.marcar_devuelta(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cid uuid;
begin
  select r.compania_id into v_cid from public.reservas r where r.id = p_id;
  if v_cid is null or not public.es_mi_compania(v_cid) then
    raise exception 'No encontramos esa renta.';
  end if;
  perform public.flujo_devuelta(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Lo de antes sigue sirviendo (la web todavía lo usa): responder_reserva pasa
--    directo a rentada o no concretada desde «por confirmar» o «en negociación».
-- ---------------------------------------------------------------------------
create or replace function public.responder_reserva(p_id uuid, p_aceptar boolean, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.reservas%rowtype;
begin
  select * into v_r from public.reservas r where r.id = p_id for update;
  if not found or not public.es_mi_compania(v_r.compania_id) then
    raise exception 'No encontramos esa solicitud.';
  end if;
  if v_r.estado not in ('pendiente', 'aceptada') then
    raise exception 'Esta solicitud ya fue marcada.';
  end if;
  if p_aceptar then
    perform public.revisar_disponibilidad(p_id);
  end if;
  update public.reservas r
     set estado = case when p_aceptar then 'confirmada' when v_r.estado = 'aceptada' then 'no_concretada' else 'rechazada' end,
         aceptada_en = coalesce(r.aceptada_en, now()),
         cerrada_en = now(),
         motivo_rechazo = case when p_aceptar then null else nullif(left(btrim(coalesce(p_motivo, '')), 500), '') end,
         recordado_en = null,
         recordatorios = 0
   where r.id = p_id;
end;
$$;

-- El cliente puede cancelar mientras la compañía la revisa, la negocia o antes de la entrega.
create or replace function public.cancelar_reserva(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.reservas%rowtype;
begin
  select * into v_r from public.reservas r where r.id = p_id for update;
  if not found or v_r.cliente <> (select auth.uid()) then
    raise exception 'No encontramos esa reserva.';
  end if;
  if v_r.estado not in ('pendiente', 'aceptada', 'confirmada') or v_r.entrega <= now() then
    raise exception 'Esta reserva ya no se puede cancelar desde aquí.';
  end if;
  update public.reservas r set estado = 'cancelada', cerrada_en = now() where r.id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Avisos automáticos en el chat de la solicitud (aviso_chat viene de 0007)
-- ---------------------------------------------------------------------------
create or replace function public.aviso_reserva_en_chat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text;
begin
  if tg_op = 'UPDATE' and new.estado is not distinct from old.estado then
    return new;
  end if;
  v_texto := case
    when tg_op = 'INSERT' then 'Solicitud ' || new.codigo || ' enviada. Si la compañía la acepta, te escribe por WhatsApp para cerrar los detalles.'
    when new.estado = 'aceptada' then new.codigo || ': la compañía aceptó tu solicitud y te escribirá por WhatsApp.'
    when new.estado = 'rechazada' then new.codigo || ': la compañía no puede atender esta solicitud.'
                                        || coalesce(' Motivo: ' || new.motivo_rechazo, '')
    when new.estado = 'confirmada' then new.codigo || ': renta confirmada. El equipo quedó apartado para ti.'
    when new.estado = 'no_concretada' then new.codigo || ': la renta no se concretó.'
                                        || coalesce(' Motivo: ' || new.motivo_rechazo, '')
    when new.estado = 'cancelada' then new.codigo || ' cancelada por el cliente.'
    when new.estado = 'completada' and tg_op = 'UPDATE' and old.estado in ('confirmada', 'en_curso')
      then new.codigo || ': el equipo volvió a la bodega. ¡Gracias por rentar con ENRENTA!'
  end;
  if v_texto is not null then
    perform public.aviso_chat(new.id, v_texto);
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Recordatorio por WhatsApp (lo usa solo la función del servidor, con la clave secreta)
-- ---------------------------------------------------------------------------
-- Las negociaciones sin definir (aceptadas hace 20 h o con el show a menos de un día) y las
-- rentas que ya debían volver. Máximo 3 recordatorios por paso, uno cada 22 h.
create or replace function public.recordatorios_pendientes()
returns table (id uuid, codigo text, tipo text, compania text, whatsapp text, cliente text, equipos text, fecha timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.codigo,
         case when r.estado = 'aceptada' then 'negociacion' else 'devolucion' end,
         c.nombre, cp.whatsapp, coalesce(nullif(r.cliente_nombre, ''), 'tu cliente'),
         (select string_agg(ri.cantidad || '× ' || ri.nombre, ', ') from public.reserva_items ri where ri.reserva_id = r.id),
         case when r.estado = 'aceptada' then r.entrega else r.recogida end
    from public.reservas r
    join public.companias c on c.id = r.compania_id
    join public.companias_privado cp on cp.compania_id = r.compania_id
   where cp.whatsapp is not null
     and r.recordatorios < 3
     and (r.recordado_en is null or r.recordado_en <= now() - interval '22 hours')
     and (
       (r.estado = 'aceptada' and r.recogida > now()
         and (r.aceptada_en <= now() - interval '20 hours'
              or (r.entrega <= now() + interval '1 day' and r.aceptada_en <= now() - interval '2 hours')))
       or (r.estado in ('confirmada', 'en_curso') and r.recogida <= now() - interval '2 hours')
     )
   order by r.recogida
   limit 200;
$$;

create or replace function public.marcar_recordados(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.reservas r
     set recordado_en = now(), recordatorios = r.recordatorios + 1
   where r.id = any (p_ids);
$$;

-- La compañía respondió el recordatorio con un botón de WhatsApp. Se revisa que el número que
-- responde sea el WhatsApp de la compañía de esa solicitud. Devuelve el texto de la respuesta.
create or replace function public.bot_responder(p_id uuid, p_whatsapp text, p_accion text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r  public.reservas%rowtype;
  v_wa text;
begin
  select * into v_r from public.reservas r where r.id = p_id;
  select cp.whatsapp into v_wa from public.companias_privado cp where cp.compania_id = v_r.compania_id;
  if v_r.id is null or v_wa is null or v_wa <> public.normalizar_whatsapp(p_whatsapp) then
    raise exception 'No encontramos esa solicitud para este número.';
  end if;

  if p_accion = 'rentada' then
    perform public.flujo_cerrar(p_id, true, null);
    return 'Listo: ' || v_r.codigo || ' quedó como renta confirmada y el equipo quedó apartado en tu inventario.';
  elsif p_accion = 'no' then
    perform public.flujo_cerrar(p_id, false, null);
    return 'Listo: ' || v_r.codigo || ' quedó como «No se concretó». El equipo sigue libre.';
  elsif p_accion = 'devuelta' then
    perform public.flujo_devuelta(p_id);
    return 'Listo: el equipo de ' || v_r.codigo || ' volvió y quedó libre en tu inventario. Cuando puedas, califica al cliente en el Panel → Reseñas.';
  elsif p_accion = 'aun_no' then
    update public.reservas r set recordado_en = now() where r.id = p_id;
    return 'Entendido. Te lo recordamos mañana. Cuando vuelva el equipo, márcalo en el Panel → Rentado.';
  end if;
  raise exception 'No entendimos la respuesta.';
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------
revoke all on function public.revisar_disponibilidad(uuid) from public, anon, authenticated;
revoke all on function public.flujo_cerrar(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.flujo_devuelta(uuid) from public, anon, authenticated;

revoke all on function public.responder_solicitud(uuid, boolean, text) from public, anon;
revoke all on function public.whatsapp_cliente(uuid) from public, anon;
revoke all on function public.cerrar_negociacion(uuid, boolean, text) from public, anon;
revoke all on function public.marcar_devuelta(uuid) from public, anon;
grant execute on function public.responder_solicitud(uuid, boolean, text) to authenticated;
grant execute on function public.whatsapp_cliente(uuid) to authenticated;
grant execute on function public.cerrar_negociacion(uuid, boolean, text) to authenticated;
grant execute on function public.marcar_devuelta(uuid) to authenticated;

revoke all on function public.recordatorios_pendientes() from public, anon, authenticated;
revoke all on function public.marcar_recordados(uuid[]) from public, anon, authenticated;
revoke all on function public.bot_responder(uuid, text, text) from public, anon, authenticated;
grant execute on function public.recordatorios_pendientes() to service_role;
grant execute on function public.marcar_recordados(uuid[]) to service_role;
grant execute on function public.bot_responder(uuid, text, text) to service_role;
