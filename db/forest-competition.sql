-- Run against a dedicated PostgreSQL database before enabling competitions.
-- Never expose the database URL or write credentials to the browser.
CREATE TABLE IF NOT EXISTS forest_players (
  wallet TEXT PRIMARY KEY CHECK (wallet ~ '^erd1[023456789acdefghjklmnpqrstuvwxyz]{58}$'),
  username VARCHAR(20) NOT NULL UNIQUE CHECK (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS forest_players_username_ci ON forest_players (lower(username));
CREATE TABLE IF NOT EXISTS forest_auth_challenges (
  id UUID PRIMARY KEY,
  wallet TEXT NOT NULL CHECK (wallet ~ '^erd1[023456789acdefghjklmnpqrstuvwxyz]{58}$'),
  username VARCHAR(20) NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,20}$'),
  challenge TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forest_auth_challenges_expiry ON forest_auth_challenges(expires_at);
CREATE TABLE IF NOT EXISTS forest_seasons (
  id BIGSERIAL PRIMARY KEY,
  starts_at TIMESTAMPTZ NOT NULL UNIQUE,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','review','finalized')),
  CHECK (ends_at > starts_at)
);
CREATE TABLE IF NOT EXISTS forest_runs (
  id UUID PRIMARY KEY,
  wallet TEXT NOT NULL REFERENCES forest_players(wallet),
  season_id BIGINT NOT NULL REFERENCES forest_seasons(id),
  level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 3),
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100000),
  duration_ms INTEGER NOT NULL CHECK (duration_ms BETWEEN 1000 AND 7200000),
  completed BOOLEAN NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forest_runs_season_verified ON forest_runs(season_id,wallet) WHERE verification_status='verified';
CREATE INDEX IF NOT EXISTS forest_runs_wallet ON forest_runs(wallet);
-- The application uses a server-only PostgreSQL connection. Do not expose
-- profile, challenge, season, or run tables directly through the public API.
ALTER TABLE forest_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE forest_auth_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE forest_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE forest_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE forest_players, forest_auth_challenges, forest_seasons, forest_runs FROM anon, authenticated;
-- No direct public INSERT policy or score-submission API until signed wallet authentication
-- AND authoritative anti-cheat verification are implemented and tested.

-- Separate casual tables required for browser progress and community rankings.
-- Idempotent setup for a fresh environment; existing rows are not changed.
CREATE TABLE IF NOT EXISTS forest_progress (
  wallet TEXT PRIMARY KEY REFERENCES forest_players(wallet),
  best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score BETWEEN 0 AND 100000),
  unlocked_level SMALLINT NOT NULL DEFAULT 1 CHECK (unlocked_level BETWEEN 1 AND 3),
  best_times JSONB NOT NULL DEFAULT '{}'::jsonb,
  boss_wins INTEGER NOT NULL DEFAULT 0 CHECK (boss_wins >= 0),
  playing BOOLEAN NOT NULL DEFAULT false,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS forest_casual_runs (
  id UUID PRIMARY KEY,
  wallet TEXT NOT NULL REFERENCES forest_players(wallet),
  level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 3),
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100000),
  duration_ms INTEGER NOT NULL CHECK (duration_ms BETWEEN 1000 AND 7200000),
  completed BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forest_casual_runs_wallet_date ON forest_casual_runs(wallet, created_at);
CREATE INDEX IF NOT EXISTS forest_casual_runs_date ON forest_casual_runs(created_at);
ALTER TABLE forest_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE forest_casual_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE forest_progress, forest_casual_runs FROM anon, authenticated;
