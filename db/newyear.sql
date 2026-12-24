CREATE TABLE public.forest_ny_access (
 wallet text PRIMARY KEY REFERENCES public.forest_players(wallet),
 challenge uuid, issued timestamptz, session_hash text, expires timestamptz,
 ticket uuid, started timestamptz, chapter smallint
);
CREATE TABLE public.forest_ny_results (
 ticket uuid PRIMARY KEY, wallet text NOT NULL REFERENCES public.forest_players(wallet),
 chapter smallint NOT NULL CHECK(chapter BETWEEN 1 AND 5),
 started timestamptz NOT NULL, finished timestamptz NOT NULL DEFAULT clock_timestamp(),
 score int NOT NULL CHECK(score BETWEEN 0 AND 100000), won boolean NOT NULL,
 inputs text NOT NULL CHECK(length(inputs) BETWEEN 1 AND 18000),
 excluded boolean NOT NULL DEFAULT false
);
CREATE INDEX forest_ny_wallet ON public.forest_ny_results(wallet,finished);
ALTER TABLE public.forest_ny_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forest_ny_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.forest_ny_access,public.forest_ny_results FROM PUBLIC,anon,authenticated;
