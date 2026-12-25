ALTER TABLE public.forest_ny_access ADD COLUMN live_inputs text NOT NULL DEFAULT '',
  ADD COLUMN samples integer NOT NULL DEFAULT 0;
ALTER TABLE public.forest_ny_results ADD COLUMN samples integer NOT NULL DEFAULT 0,
  ADD COLUMN last_frame integer NOT NULL DEFAULT 0;
CREATE SCHEMA IF NOT EXISTS woody_private;
REVOKE ALL ON SCHEMA woody_private FROM PUBLIC,anon,authenticated;
CREATE TABLE woody_private.forest_review_access (
 token_hash text PRIMARY KEY, expires timestamptz NOT NULL
);
REVOKE ALL ON woody_private.forest_review_access FROM PUBLIC,anon,authenticated;
CREATE INDEX forest_ny_review_finished ON public.forest_ny_results(finished);
CREATE VIEW woody_private.forest_review AS
WITH base AS (
 SELECT r.ticket,r.wallet,p.username,r.chapter,r.started,r.finished,r.score,r.won,
 r.samples,r.last_frame,length(r.inputs) AS frames,md5(r.inputs) AS trace,
 count(*) OVER(PARTITION BY r.wallet,r.chapter,md5(r.inputs)) AS copies,
 count(*) OVER(PARTITION BY r.wallet ORDER BY r.finished RANGE BETWEEN interval '1 minute' PRECEDING AND CURRENT ROW) AS pace,
 sum(r.score) OVER(PARTITION BY r.wallet ORDER BY r.finished RANGE BETWEEN interval '1 minute' PRECEDING AND CURRENT ROW) AS ppm,
 sum(length(r.inputs)) OVER(PARTITION BY r.wallet ORDER BY r.finished RANGE BETWEEN interval '24 hours' PRECEDING AND CURRENT ROW) AS day_frames
 FROM public.forest_ny_results r JOIN public.forest_players p USING(wallet)
 WHERE NOT excluded AND started>='2026-12-25 00:00:00+00' AND finished<'2027-01-01 21:00:00+00'
), shared AS (
 SELECT chapter,trace FROM base WHERE score>0 AND frames>=300 GROUP BY chapter,trace HAVING count(distinct wallet)>1
)
SELECT b.*,array_remove(ARRAY[
 CASE WHEN b.score>0 AND b.copies>=3 THEN 'Repeated controls' END,
 CASE WHEN s.trace IS NOT NULL THEN 'Shared controls' END,
 CASE WHEN b.score>0 AND (b.frames-b.last_frame>600 OR (b.frames>=180 AND b.samples=0)
  OR b.samples*2 < 1+(b.frames-120)/360) THEN 'Limited live evidence' END,
 CASE WHEN b.pace>=12 OR b.ppm>=6000 THEN 'High activity' END,
 CASE WHEN b.day_frames>=3456000 THEN '16h in 24h' END
],NULL) AS flags FROM base b LEFT JOIN shared s USING(chapter,trace);
REVOKE ALL ON woody_private.forest_review FROM PUBLIC,anon,authenticated;
