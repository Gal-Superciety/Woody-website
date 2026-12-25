-- Run privately in the Supabase SQL Editor. Never publish the result.
DELETE FROM woody_private.forest_review_access WHERE expires<=now();
WITH secret AS MATERIALIZED (
 SELECT replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','') AS code
), saved AS (
 INSERT INTO woody_private.forest_review_access(token_hash,expires)
 SELECT encode(sha256(convert_to(code,'UTF8')),'hex'),now()+interval '30 minutes'
 FROM secret RETURNING expires
)
SELECT code,expires FROM secret,saved;
