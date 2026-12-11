-- From supabase/supabase docker/volumes/db (Apache-2.0): sets the passwords of the
-- Supabase service roles from POSTGRES_PASSWORD when the database is created.
-- supabase_functions_admin is left out: webhooks.sql, not used here, creates it.
-- NOTE: change to your own passwords for production environments
\set pgpass `echo "$POSTGRES_PASSWORD"`

ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER pgbouncer WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';
ALTER USER supabase_storage_admin WITH PASSWORD :'pgpass';
