-- ENRENTA BETA · 0016 · El cliente también confirma, y su WhatsApp siempre queda en el perfil
--
-- 1. En la negociación (paso 2), el cliente cuenta si la renta se concretó:
--    - «Sí»: queda anotado y la compañía lo ve en su Panel. El equipo se aparta solo cuando la
--      compañía marca «Renta confirmada» (es ella la que sabe si le quedan unidades libres).
--    - «No»: la negociación se cierra como «No se concretó».
-- 2. El WhatsApp del cliente: al registrarse, el celular quedaba solo en los datos de la cuenta y
--    se pasaba al perfil únicamente al entrar por la app (quien se registró por la web quedaba sin
--    WhatsApp). Ahora se pasa al crear la cuenta y se recupera el de quienes ya están registrados.
--
-- Se puede ejecutar más de una vez. Ejecutar después de 0015.

-- ---------------------------------------------------------------------------
-- 1. El cliente confirma si la renta se concretó
-- ---------------------------------------------------------------------------
alter table public.reservas add column if not exists cliente_confirma    boolean;     -- null = no ha dicho nada
alter table public.reservas add column if not exists cliente_confirma_en timestamptz;

create or replace function public.cliente_confirmar(p_id uuid, p_si boolean)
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
    raise exception 'No encontramos esa solicitud.';
  end if;
  if v_r.estado <> 'aceptada' then
    raise exception 'Esta solicitud ya no está en negociación.';
  end if;

  if p_si then
    update public.reservas r
       set cliente_confirma = true, cliente_confirma_en = now()
     where r.id = p_id;
    perform public.aviso_chat(p_id, v_r.codigo || ': el cliente dice que la renta sí se concretó. Falta que la compañía la confirme para apartar el equipo.');
  else
    update public.reservas r
       set cliente_confirma = false, cliente_confirma_en = now(),
           estado = 'no_concretada', cerrada_en = now(), motivo_rechazo = null,
           recordado_en = null, recordatorios = 0
     where r.id = p_id;
  end if;
end;
$$;

revoke all on function public.cliente_confirmar(uuid, boolean) from public, anon;
grant execute on function public.cliente_confirmar(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Avisos en el chat: quién dijo que no se concretó, y pedirle el WhatsApp al
--    cliente si la compañía lo acepta y no lo tiene.
-- ---------------------------------------------------------------------------
create or replace function public.aviso_reserva_en_chat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text;
  v_wa    text;
begin
  if tg_op = 'UPDATE' and new.estado is not distinct from old.estado then
    return new;
  end if;
  if new.estado = 'aceptada' then
    select public.normalizar_whatsapp(p.telefono) into v_wa from public.perfiles p where p.id = new.cliente;
  end if;
  v_texto := case
    when tg_op = 'INSERT' then 'Solicitud ' || new.codigo || ' enviada. Si la compañía la acepta, te escribe por WhatsApp para cerrar los detalles.'
    when new.estado = 'aceptada' and v_wa is null
      then new.codigo || ': la compañía aceptó tu solicitud y quiere escribirte por WhatsApp, pero no tienes tu WhatsApp en ENRENTA. Agrégalo en Mis solicitudes o en tu perfil.'
    when new.estado = 'aceptada' then new.codigo || ': la compañía aceptó tu solicitud y te escribirá por WhatsApp.'
    when new.estado = 'rechazada' then new.codigo || ': la compañía no puede atender esta solicitud.'
                                        || coalesce(' Motivo: ' || new.motivo_rechazo, '')
    when new.estado = 'confirmada' then new.codigo || ': renta confirmada. El equipo quedó apartado para ti.'
    when new.estado = 'no_concretada' then new.codigo || ': la renta no se concretó'
                                        || case when new.cliente_confirma is false then ' (lo indicó el cliente).' else '.' end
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
-- 3. El WhatsApp del registro pasa al perfil
-- ---------------------------------------------------------------------------
-- Al crear la cuenta (el nombre y el celular llegan en los datos del registro).
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, telefono)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'nombre', ''), 120),
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'telefono', '')), 20), '')
  );
  return new;
end;
$$;

-- Los que ya se registraron y nunca entraron por la app.
update public.perfiles p
   set telefono = left(btrim(u.raw_user_meta_data ->> 'telefono'), 20)
  from auth.users u
 where u.id = p.id
   and coalesce(btrim(p.telefono), '') = ''
   and coalesce(btrim(u.raw_user_meta_data ->> 'telefono'), '') <> '';
