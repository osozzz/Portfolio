-- Guardia de la base de Postgres (ADR-010). Corre con: pnpm test:db
begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

-- Tablas de public que el navegador podría alcanzar sin control: sin RLS o con grants para
-- anon/authenticated. La lista de excepciones está vacía en V0.
create function pg_temp.exposure_violations()
returns setof text
language sql
as $$
  select distinct c.relname::text
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r', 'p')
    and (
      not c.relrowsecurity
      or has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE')
      or has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE')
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

-- Permisos por defecto de lo que cree postgres en public: nada para los roles de la API.
select is(
  (
    select count(*)::int
    from pg_default_acl d, aclexplode(d.defaclacl) a
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace
      and a.grantee in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)
  ),
  0,
  'default privileges grant nothing to anon, authenticated or service_role'
);

-- Las funciones nuevas no quedan ejecutables por PUBLIC (y por tanto por anon).
select is(
  (
    select count(*)::int
    from pg_default_acl d, aclexplode(d.defaclacl) a
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace
      and d.defaclobjtype = 'f'
      and a.grantee = 0
  ),
  0,
  'new functions are not executable by PUBLIC'
);
select ok(
  exists (
    select 1 from pg_default_acl d
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace
      and d.defaclobjtype = 'f'
  ),
  'function default privileges are explicitly set (not the built-in PUBLIC execute)'
);

-- La guardia tiene que atrapar una tabla expuesta: se prueba con una tabla de ensayo.
create table public.__probe (id int);
select results_eq(
  'select * from pg_temp.exposure_violations()',
  array['__probe'],
  'guard catches a public table without RLS'
);
drop table public.__probe;

select is_empty(
  'select * from pg_temp.exposure_violations()',
  'no real public table violates the exposure guard'
);

select * from finish();
rollback;
