-- ============================================================================
-- ENRENTA · Correos de seguimiento de cada renta (como el seguimiento de un pedido)
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo → Run. Una sola vez.
-- Después sigue los pasos de supabase/functions/avisos-correo/LEEME.md.
--
-- Cada vez que una solicitud avanza queda un aviso en la cola `avisos_correo`, uno por persona:
--   · Solicitud nueva ............ a la compañía y al cliente
--   · Aceptada (negociación) ..... a los dos
--   · Renta confirmada ........... a los dos
--   · Próxima a recoger .......... a los dos (desde 24 h antes de la recogida, entre 7 a. m. y 9 p. m.)
--   · Equipo devuelto ............ a los dos
--   · Rechazada .................. al cliente
--   · Cancelada por el cliente ... a la compañía
--   · No se concretó ............. a quien no lo marcó
-- La función del servidor `avisos-correo` los envía (con las fotos y fichas de los equipos) y
-- Supabase Cron la llama cada minuto, solo si hay algo por enviar.
-- Si la cola falla por cualquier motivo, la solicitud sigue igual: nunca se frena una renta.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. La cola de avisos (nadie la ve desde la app ni la web; solo la función del servidor)
-- ---------------------------------------------------------------------------
create table if not exists public.avisos_correo (
  id          bigint generated always as identity primary key,
  reserva_id  uuid not null references public.reservas (id) on delete cascade,
  evento      text not null check (evento in (
                'solicitud', 'aceptada', 'confirmada', 'por_recoger', 'devuelta',
                'rechazada', 'no_concretada', 'cancelada')),
  para        text not null check (para in ('cliente', 'compania')),
  creado      timestamptz not null default now(),
  tomado_en   timestamptz,          -- cuándo la función lo tomó para enviarlo
  enviado_en  timestamptz,          -- null = todavía no ha salido
  intentos    integer not null default 0,
  error       text,                 -- el último error (p. ej. «sin correo» o lo que respondió Resend)
  unique (reserva_id, evento, para) -- cada aviso sale una sola vez
);
create index if not exists avisos_correo_pendientes_idx on public.avisos_correo (creado) where enviado_en is null;

alter table public.avisos_correo enable row level security;
revoke all on public.avisos_correo from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Al crear una solicitud o cambiar su estado, se anotan los avisos
-- ---------------------------------------------------------------------------
create or replace function public.encolar_aviso_correo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_evento text;
  v_para   text[];
begin
  if tg_op = 'INSERT' then
    v_evento := 'solicitud';
    v_para := array['compania', 'cliente'];
  elsif new.estado is distinct from old.estado then
    case new.estado
      when 'aceptada' then
        v_evento := 'aceptada';
        v_para := array['cliente', 'compania'];
      when 'confirmada' then
        v_evento := 'confirmada';
        v_para := array['cliente', 'compania'];
      when 'completada' then
        if old.estado in ('confirmada', 'en_curso') then
          v_evento := 'devuelta';
          v_para := array['cliente', 'compania'];
        end if;
      when 'rechazada' then
        v_evento := 'rechazada';
        v_para := array['cliente'];
      when 'cancelada' then
        v_evento := 'cancelada';
        v_para := array['compania'];
      when 'no_concretada' then
        v_evento := 'no_concretada';
        -- Si lo dijo el cliente (SQL 0016) se le avisa a la compañía; si no, al cliente.
        v_para := case when (to_jsonb(new) ->> 'cliente_confirma') = 'false' then array['compania'] else array['cliente'] end;
      else
        null;
    end case;
  end if;

  if v_evento is not null then
    begin
      insert into public.avisos_correo (reserva_id, evento, para)
      select new.id, v_evento, p from unnest(v_para) as p
      on conflict (reserva_id, evento, para) do nothing;
    exception when others then
      raise warning 'avisos_correo: %', sqlerrm; -- el correo nunca frena la solicitud
    end;
  end if;
  return new;
end;
$$;

drop trigger if exists reservas_aviso_correo on public.reservas;
create trigger reservas_aviso_correo
  after insert or update of estado on public.reservas
  for each row execute function public.encolar_aviso_correo();

-- ---------------------------------------------------------------------------
-- 3. «Próxima a recoger»: rentas con el equipo afuera y la recogida en las próximas 24 h
--    (se anota de día, entre 7 a. m. y 9 p. m. de Colombia, para no escribir de madrugada)
-- ---------------------------------------------------------------------------
create or replace function public.encolar_por_recoger()
returns integer
language sql
security definer
set search_path = ''
as $$
  with nuevos as (
    insert into public.avisos_correo (reserva_id, evento, para)
    select r.id, 'por_recoger', p.para
      from public.reservas r
     cross join (values ('cliente'), ('compania')) as p (para)
     where r.estado in ('confirmada', 'en_curso')
       and r.entrega <= now()
       and r.recogida > now() + interval '1 hour'
       and r.recogida <= now() + interval '24 hours'
       and extract(hour from now() at time zone 'America/Bogota') between 7 and 20
    on conflict (reserva_id, evento, para) do nothing
    returning 1
  )
  select count(*)::integer from nuevos;
$$;

-- ---------------------------------------------------------------------------
-- 4. Lo que llama Supabase Cron cada minuto: anota los «por recoger» y, si hay avisos por
--    enviar, llama a la función del servidor (necesita las extensiones pg_cron y pg_net).
-- ---------------------------------------------------------------------------
create or replace function public.avisos_correo_revisar(p_url text, p_secreto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.encolar_por_recoger();
  if exists (
    select 1 from public.avisos_correo a
     where a.enviado_en is null and a.intentos < 5
       and a.creado > now() - interval '1 day'
       and (a.tomado_en is null or a.tomado_en < now() - interval '5 minutes')
  ) then
    perform net.http_post(
      url := p_url,
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-enrenta-secreto', p_secreto),
      timeout_milliseconds := 30000
    );
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Para la función del servidor (con la clave secreta del proyecto)
-- ---------------------------------------------------------------------------
-- Toma hasta p_limite avisos para enviar. Si uno falla, se reintenta 5 minutos después (máx. 5 veces).
-- Los de hace más de un día ya no se envían (p. ej. si la función se activa días después).
create or replace function public.avisos_correo_tomar(p_limite integer default 20)
returns table (id bigint, reserva_id uuid, evento text, para text, intentos integer)
language sql
security definer
set search_path = ''
as $$
  update public.avisos_correo a
     set tomado_en = now(), intentos = a.intentos + 1
   where a.id in (
     select x.id from public.avisos_correo x
      where x.enviado_en is null and x.intentos < 5
        and x.creado > now() - interval '1 day'
        and (x.tomado_en is null or x.tomado_en < now() - interval '5 minutes')
      order by x.creado
      limit greatest(1, least(coalesce(p_limite, 20), 50))
      for update skip locked
   )
  returning a.id, a.reserva_id, a.evento, a.para, a.intentos;
$$;

-- Marca un aviso: enviado (sin error), con error para reintentar, o con error sin reintento.
create or replace function public.avisos_correo_listo(p_id bigint, p_error text default null, p_reintentar boolean default true)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.avisos_correo a
     set enviado_en = case when p_error is null then now() end,
         error = left(p_error, 500),
         intentos = case when p_error is not null and not p_reintentar then 99 else a.intentos end
   where a.id = p_id;
$$;

-- Todo lo que lleva el correo de una solicitud: la renta, la compañía y el cliente (con su correo)
-- y cada equipo con su ficha y su primera foto.
create or replace function public.aviso_correo_datos(p_reserva uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'reserva', to_jsonb(r) - 'servicio' - 'deposito' - 'deposito_pct' - 'comision' - 'total'
                           - 'lugar_lat' - 'lugar_lng' - 'recordado_en' - 'recordatorios',
    'compania', jsonb_build_object(
      'nombre', c.nombre,
      'ciudad', c.ciudad,
      'zona', c.zona,
      'direccion_bodega', c.direccion_bodega,
      'horario_bodega', c.horario_bodega,
      'correo', coalesce(nullif(btrim(cp.correo), ''), ud.email::text),
      'whatsapp', cp.whatsapp
    ),
    'cliente', jsonb_build_object(
      'nombre', coalesce(nullif(btrim(r.cliente_nombre), ''), pc.nombre, ''),
      'correo', uc.email::text,
      'whatsapp', public.normalizar_whatsapp(pc.telefono)
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', ri.nombre,
               'cantidad', ri.cantidad,
               'precio_dia', ri.precio_dia,
               'categoria', cat.nombre,
               'categoria_id', e.categoria_id,
               'incluye', e.incluye,
               'estado', e.estado,
               'dimensiones', e.dimensiones,
               'peso_kg', e.peso_kg,
               'banda_nombre', e.banda_nombre,
               'banda_min_mhz', e.banda_min_mhz,
               'banda_max_mhz', e.banda_max_mhz,
               'foto', (select f.ruta from public.equipo_fotos f where f.equipo_id = ri.equipo_id order by f.orden, f.creado limit 1)
             ) order by ri.precio_dia * ri.cantidad desc)
        from public.reserva_items ri
        left join public.equipos e on e.id = ri.equipo_id
        left join public.categorias cat on cat.id = e.categoria_id
       where ri.reserva_id = r.id
    ), '[]'::jsonb)
  )
    from public.reservas r
    join public.companias c on c.id = r.compania_id
    left join public.companias_privado cp on cp.compania_id = c.id
    left join auth.users ud on ud.id = c.duenio
    left join public.perfiles pc on pc.id = r.cliente
    left join auth.users uc on uc.id = r.cliente
   where r.id = p_reserva;
$$;

-- ---------------------------------------------------------------------------
-- 6. Permisos: nada de esto se puede usar desde la app ni la web
-- ---------------------------------------------------------------------------
revoke all on function public.encolar_aviso_correo() from public, anon, authenticated;
revoke all on function public.encolar_por_recoger() from public, anon, authenticated;
revoke all on function public.avisos_correo_revisar(text, text) from public, anon, authenticated;
revoke all on function public.avisos_correo_tomar(integer) from public, anon, authenticated;
revoke all on function public.avisos_correo_listo(bigint, text, boolean) from public, anon, authenticated;
revoke all on function public.aviso_correo_datos(uuid) from public, anon, authenticated;
grant execute on function public.avisos_correo_tomar(integer) to service_role;
grant execute on function public.avisos_correo_listo(bigint, text, boolean) to service_role;
grant execute on function public.aviso_correo_datos(uuid) to service_role;
