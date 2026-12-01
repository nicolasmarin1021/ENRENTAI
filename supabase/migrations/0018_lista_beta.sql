-- ENRENTA BETA · 0018 · Lista de espera de la BETA (landing enrentashow.com/beta)
--
-- La landing para redes solo recoge correos: quien se inscribe deja su correo y si tiene
-- equipos (compañía) o los necesita (cliente). Nadie puede leer la lista desde la web ni la app:
-- se ve en Supabase › Table Editor › lista_beta (y se puede descargar en CSV).
--
-- Se puede ejecutar más de una vez.

create table if not exists public.lista_beta (
  id       bigint generated always as identity primary key,
  correo   text not null unique,                       -- siempre en minúsculas
  perfil   text not null default 'compania' check (perfil in ('compania', 'cliente')),
  origen   text,                                        -- de dónde llegó (?de=instagram en el enlace)
  creado   timestamptz not null default now()
);

-- Cerrada para todos: solo la función de abajo puede escribir en ella.
alter table public.lista_beta enable row level security;
revoke all on public.lista_beta from anon, authenticated;

-- Inscribir un correo. Si ya estaba, no pasa nada (y no se cuenta: así nadie puede averiguar
-- quién está en la lista).
create or replace function public.inscribir_beta(p_correo text, p_perfil text default 'compania', p_origen text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_correo text := lower(btrim(coalesce(p_correo, '')));
begin
  if length(v_correo) > 254 or v_correo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then
    raise exception 'correo_invalido';
  end if;

  insert into public.lista_beta (correo, perfil, origen)
  values (
    v_correo,
    case when p_perfil = 'cliente' then 'cliente' else 'compania' end,
    nullif(left(regexp_replace(coalesce(p_origen, ''), '[^a-zA-Z0-9_.-]', '', 'g'), 40), '')
  )
  on conflict (correo) do nothing;
end;
$$;

revoke execute on function public.inscribir_beta(text, text, text) from public;
grant execute on function public.inscribir_beta(text, text, text) to anon, authenticated;
