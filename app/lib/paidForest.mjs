import { normalizeWallet } from "./forestAuth.mjs";
import { accepted, txId } from "./forestFee.mjs";
import { randomUUID } from "node:crypto";
export function settings() {
  const receiver = normalizeWallet(process.env.FOREST_FEE_ADDRESS);
  const sitekey = process.env.NEXT_PUBLIC_FOREST_TURNSTILE;
  const since = Date.parse(process.env.FOREST_FEE_SINCE);
  if (
    process.env.FOREST_PAID !== "1" ||
    !receiver ||
    !sitekey ||
    !process.env.FOREST_TURNSTILE_SECRET ||
    !process.env.FOREST_HOST ||
    !Number.isFinite(since) ||
    !process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ||
    (process.env.NEXT_PUBLIC_MULTIVERSX_CHAIN_ID || "1") !== "1"
  )
    return null;
  return { receiver, sitekey, since };
}
export async function human(token) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const res = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({
        secret: process.env.FOREST_TURNSTILE_SECRET,
        response: token,
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) return false;
  const data = await res.json();
  return (
    data.success === true &&
    data.hostname === process.env.FOREST_HOST &&
    data.action === "forest_entry"
  );
}
export async function claim(db, w, session, b, begin, end, now) {
  const config = settings();
  if (!config || now < config.since || !txId(b.tx) || w === config.receiver)
    return { error: "Entry unavailable" };
  const args = [w, session, b.tx, b.level];
  const existing = async () => {
    const q = await db.query(
      `SELECT e.ticket,e.chapter FROM forest_paid_entries e JOIN forest_ny_access a USING(wallet)
 WHERE e.wallet=$1 AND a.session_hash=$2 AND e.tx=$3 AND a.expires>now() AND e.ticket=a.ticket AND a.started>now()-interval '30 minutes'`,
      args.slice(0, 3),
    );
    return q.rows[0];
  };
  const active = await existing();
  if (active) return active;
  const ok = await db.query(
    "SELECT wallet FROM forest_ny_access WHERE wallet=$1 AND session_hash=$2 AND expires>now()+interval '30 minutes'",
    [w, session],
  );
  if (!ok.rows.length) return { error: "Sign again" };
  if (!(await human(b.proof)))
    return { error: "Repeat the human check. Keep your payment hash." };
  const res = await fetch("https://api.multiversx.com/transactions/" + b.tx, {
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (
    !res.ok ||
    !accepted(
      await res.json(),
      w,
      config.receiver,
      b.tx,
      Math.max(begin, config.since),
      end,
      now,
    )
  )
    return {
      error:
        "Payment not confirmed. Wait at least 30 seconds and retry with the same hash.",
    };
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const ticket = randomUUID();
    const used = await client.query(
      `UPDATE forest_ny_access SET ticket=$3,chapter=$4,started=now(),samples=0,live_inputs=''
 WHERE wallet=$1 AND session_hash=$2 AND expires>now()+interval '30 minutes'
 AND (ticket IS NULL OR started<=now()-interval '30 minutes') AND now()>=to_timestamp($5) AND now()<to_timestamp($6)
 RETURNING ticket`,
      [
        w,
        session,
        ticket,
        b.level,
        Math.max(begin, config.since) / 1000,
        end / 1000,
      ],
    );
    if (!used.rows.length) {
      await client.query("ROLLBACK");
      return {
        error: "Session expired or another run active. Keep your payment hash.",
      };
    }
    await client.query(
      "INSERT INTO forest_paid_entries(wallet,tx,chapter,ticket) VALUES($1,$2,$3,$4)",
      [w, b.tx, b.level, ticket],
    );
    await client.query("COMMIT");
    return { ticket, chapter: b.level };
  } catch (e) {
    await client.query("ROLLBACK");
    if (e.code === "23505") return { error: "Payment already used" };
    throw e;
  } finally {
    client.release();
  }
}
export async function verifiedXP(db, w) {
  const { rows } = await db.query(
    `SELECT COALESCE(sum(r.score),0)::text AS xp,count(*)::int AS runs FROM forest_paid_entries e JOIN forest_ny_results r USING(ticket,wallet,chapter) WHERE e.wallet=$1 AND NOT r.excluded`,
    [w],
  );
  return rows[0];
}
