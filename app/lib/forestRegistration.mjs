import { randomUUID } from "node:crypto";
import {
  Message,
  MessageComputer,
  Address,
  UserVerifier,
} from "@multiversx/sdk-core";
import { normalizeWallet, USERNAME_PATTERN } from "./forestAuth.mjs";
export async function authorize(db, b) {
  const w = normalizeWallet(b?.wallet),
    name = b?.username;
  if (!w || typeof name !== "string" || !USERNAME_PATTERN.test(name))
    return null;
  if (b.action === "challenge") {
    const id = randomUUID(),
      message =
        "WOODY profile | woodymvx.com | Register " +
        name +
        " for " +
        w +
        " | No transfer | " +
        id;
    const { rows } = await db.query(
      `INSERT INTO forest_auth_challenges(id,wallet,username,challenge,expires_at) VALUES($1,$2,$3,$4,now()+interval '5 minutes')
 ON CONFLICT(wallet) WHERE used_at IS NULL AND challenge LIKE 'WOODY profile %'
 DO UPDATE SET id=excluded.id,challenge=excluded.challenge,username=excluded.username,created_at=now(),expires_at=excluded.expires_at
 WHERE forest_auth_challenges.created_at<now()-interval '10 seconds' RETURNING id`,
      [id, w, name, message],
    );
    return rows.length ? { id, message } : null;
  }
  if (!/^[a-f0-9]{128}$/.test(b.signature) || !/^[-a-f0-9]{36}$/.test(b.id))
    return null;
  const args = [w, name, b.id];
  const where =
    "wallet=$1 AND username=$2 AND id=$3 AND challenge LIKE 'WOODY profile %' AND used_at IS NULL AND expires_at>now()";
  const { rows } = await db.query(
    "SELECT challenge FROM forest_auth_challenges WHERE " + where,
    args,
  );
  if (!rows.length) return null;
  const address = Address.newFromBech32(w),
    msg = new Message({ address, data: Buffer.from(rows[0].challenge) });
  if (
    !(await UserVerifier.fromAddress(address).verify(
      new MessageComputer().computeBytesForVerifying(msg),
      Buffer.from(b.signature, "hex"),
    ))
  )
    return null;
  return (
    (
      await db.query(
        "UPDATE forest_auth_challenges SET used_at=now() WHERE " +
          where +
          " RETURNING id",
        args,
      )
    ).rows.length === 1
  );
}
