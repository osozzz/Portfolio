-- Guardia de la base de Postgres (ADR-010). Corre con: pnpm test:db
-- Las pruebas de comportamiento crean objetos de ensayo dentro de la transacción y todo se revierte.
begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

-- V0 no tiene objetos de la aplicación: después del reset y del seed, public no tiene
-- relaciones (tablas, vistas, secuencias) ni funciones. Las extensiones viven en extensions.
select is_empty(
  $$ select 1 from pg_class c where c.relnamespace = 'public'::regnamespace
       and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S')
     union all
     select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace $$,
  'public has no relations or functions after reset + seed'
);

-- Objetos de public que el navegador podría alcanzar sin control. La lista de excepciones está
-- vacía en V0. Tablas: sin RLS, o con cualquier permiso (incluso por columna) para anon/authenticated.
-- Vistas, vistas materializadas y tablas foráneas: cualquier permiso (una vista sin security_invoker
-- se salta el RLS de su tabla base). Funciones: ejecutables por anon/authenticated.
create function pg_temp.exposure_violations()
returns setof text
language sql
as $$
  select c.relname::text
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (
      (c.relkind in ('r', 'p') and not c.relrowsecurity)
      or has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE')
      or has_any_column_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE')
      or has_table_privilege('anon', c.oid, 'DELETE, TRUNCATE')
      or has_table_privilege('authenticated', c.oid, 'DELETE, TRUNCATE')
    )
  union
  select p.proname::text
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and (
      has_function_privilege('anon', p.oid, 'EXECUTE')
      or has_function_privilege('authenticated', p.oid, 'EXECUTE')
    )
  order by 1
$$;

-- Paridad local/nube: la misma versión mayor que Supabase alojado.
select is(
  current_setting('server_version_num')::int / 10000,
  17,
  'postgres major version is 17'
);

select has_extension('pg_stat_statements', 'pg_stat_statements is installed');
select has_extension('index_advisor', 'index_advisor is installed');

-- Comportamiento real de los permisos por defecto: una tabla nueva de postgres no da nada a la API.
create table public.__probe_default (id int);
select ok(
  not has_table_privilege('anon', 'public.__probe_default', 'SELECT, INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'public.__probe_default', 'SELECT, INSERT, UPDATE, DELETE')
    and not has_table_privilege('service_role', 'public.__probe_default', 'SELECT, INSERT, UPDATE, DELETE'),
  'a new table grants nothing to anon, authenticated or service_role'
);
drop table public.__probe_default;

-- Una función nueva de postgres no la puede ejecutar ningún rol de la API (ni vía PUBLIC).
create function public.__probe_fn() returns int language sql as 'select 42';
select ok(
  not has_function_privilege('anon', 'public.__probe_fn()', 'EXECUTE'),
  'a new function is not executable by anon'
);
select ok(
  not has_function_privilege('authenticated', 'public.__probe_fn()', 'EXECUTE'),
  'a new function is not executable by authenticated'
);
drop function public.__probe_fn();

-- La guardia atrapa cada forma de exposición, probada con objetos de ensayo.
create table public.__probe_no_rls (id int);
select results_eq(
  'select * from pg_temp.exposure_violations()',
  array['__probe_no_rls'],
  'guard flags a table without RLS'
);
drop table public.__probe_no_rls;

create table public.__probe_grant (id int);
alter table public.__probe_grant enable row level security;
grant select on public.__probe_grant to anon;
select results_eq(
  'select * from pg_temp.exposure_violations()',
  array['__probe_grant'],
  'guard flags a table with RLS but a table-level grant to anon'
);
drop table public.__probe_grant;

create table public.__probe_column (id int, email text);
alter table public.__probe_column enable row level security;
grant select (email) on public.__probe_column to anon;
select results_eq(
  'select * from pg_temp.exposure_violations()',
  array['__probe_column'],
  'guard flags a column-level grant to anon'
);
drop table public.__probe_column;

create table public.__probe_base (id int);
alter table public.__probe_base enable row level security;
create view public.__probe_view as select id from public.__probe_base;
grant select on public.__probe_view to anon;
select results_eq(
  'select * from pg_temp.exposure_violations()',
  array['__probe_view'],
  'guard flags a view granted to anon'
);
drop view public.__probe_view;
drop table public.__probe_base;

create function public.__probe_rpc() returns int language sql as 'select 1';
grant execute on function public.__probe_rpc() to anon;
select results_eq(
  'select * from pg_temp.exposure_violations()',
  array['__probe_rpc'],
  'guard flags a function executable by anon'
);
drop function public.__probe_rpc();

-- Sin objetos de ensayo, nada real de public viola la guardia.
select is_empty(
  'select * from pg_temp.exposure_violations()',
  'no real public object violates the exposure guard'
);

-- index_advisor y hypopg son de supabase_admin, que da ejecución a PUBLIC; postgres no puede quitar un
-- permiso que no dio (ADR-010). Son seguras porque corren con los permisos de quien llama
-- (SECURITY INVOKER): anon solo vería lo que ya puede ver. Si una versión las volviera DEFINER,
-- esta prueba falla.
select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_depend d on d.objid = p.oid and d.deptype = 'e'
    join pg_extension e on e.oid = d.refobjid
    where e.extname in ('index_advisor', 'hypopg')
      and p.prosecdef
  $$,
  'index_advisor and hypopg functions run as the caller (security invoker)'
);
select is(
  (select array_agg(n.nspname::text order by n.nspname) from pg_extension e
   join pg_namespace n on n.oid = e.extnamespace
   where e.extname in ('index_advisor', 'hypopg')),
  array['extensions', 'extensions'],
  'index_advisor and hypopg live in the extensions schema, not exposed by the REST API'
);

select * from finish();
rollback;
