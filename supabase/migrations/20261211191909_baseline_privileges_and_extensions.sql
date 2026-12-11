-- Base de Postgres (ADR-010): extensiones de observabilidad y negación por defecto.
-- Encabezado de seguridad de toda migración: falla rápido en vez de bloquear la base.
-- set local: solo dura la transacción de esta migración y no se filtra a las siguientes.
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- Observabilidad de consultas (DOC-49) y sugerencias de índices (DOC-44 §94).
create extension if not exists pg_stat_statements with schema extensions;
-- index_advisor necesita hypopg (índices hipotéticos, no crea índices reales).
create extension if not exists hypopg with schema extensions;
create extension if not exists index_advisor with schema extensions;

-- Negación por defecto: lo que cree postgres en public no queda expuesto a la API.
-- Cada objeto nuevo concede solo los permisos de su camino aprobado, en su propia migración (DOC-44 §76).
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;

-- Postgres da ejecución de funciones a PUBLIC con un permiso global que un permiso por esquema no
-- puede quitar; por eso esta revocación es global (afecta las funciones que cree postgres en
-- cualquier esquema). Así anon no hereda ejecución por PUBLIC.
alter default privileges for role postgres
  revoke execute on functions from public;
