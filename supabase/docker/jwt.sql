-- From supabase/supabase docker/volumes/db (Apache-2.0): the JWT expiry PostgREST reads.
\set jwt_exp `echo "$JWT_EXP"`

ALTER DATABASE postgres SET "app.settings.jwt_exp" TO :'jwt_exp';
