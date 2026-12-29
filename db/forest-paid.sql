BEGIN;
CREATE TABLE IF NOT EXISTS forest_paid_entries (
 tx text PRIMARY KEY CHECK(tx ~ '^[0-9a-f]{64}$'),
 wallet text NOT NULL REFERENCES forest_players(wallet),
 ticket uuid NOT NULL UNIQUE,
 chapter smallint NOT NULL CHECK(chapter BETWEEN 1 AND 5),
 created timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE forest_paid_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON forest_paid_entries FROM PUBLIC,anon,authenticated;
CREATE INDEX IF NOT EXISTS forest_paid_wallet ON forest_paid_entries(wallet,created);
CREATE UNIQUE INDEX IF NOT EXISTS forest_register_nonce ON forest_auth_challenges(wallet) WHERE used_at IS NULL AND challenge LIKE 'WOODY profile %';
COMMIT;
