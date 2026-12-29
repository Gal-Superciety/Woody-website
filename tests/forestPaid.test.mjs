import test from "node:test";
import assert from "node:assert/strict";
import { accepted, feeData, feeRaw, feeToken } from "../app/lib/forestFee.mjs";
import { awaitWalletReturn } from "../app/lib/walletRoutes.mjs";
import { settings } from "../app/lib/paidForest.mjs";
const wallet = "erd1" + "a".repeat(58),
  receiver = "erd1" + "b".repeat(58),
  id = "a".repeat(64);
const tx = {
  sender: wallet,
  receiver,
  status: "success",
  value: "0",
  timestamp: 1000,
  txHash: id,
  data: Buffer.from(feeData).toString("base64"),
  operations: [
    {
      action: "transfer",
      sender: wallet,
      receiver,
      identifier: feeToken,
      decimals: 18,
      value: String(feeRaw),
    },
  ],
};
const valid = (t) =>
  accepted(t, wallet, receiver, id, 900000, 1200000, 1100000);
test("only exact direct WOODY transfer to configured recipient", () => {
  assert.equal(valid(tx), true);
  for (const change of [
    { sender: receiver },
    { receiver: wallet },
    { data: "" },
    { txHash: "c".repeat(64) },
    { timestamp: 1099 },
    { timestamp: 0 },
    { status: "pending" },
    { operations: [] },
    { value: "1" },
  ])
    assert.ok(!valid({ ...tx, ...change }));
  for (const change of [
    { identifier: "FAKE-123456" },
    { value: "1000" },
    { decimals: 6 },
    { sender: receiver },
  ])
    assert.ok(
      !valid({ ...tx, operations: [{ ...tx.operations[0], ...change }] }),
    );
});
test("disabled by default", () => {
  if (!process.env.FOREST_PAID) assert.equal(settings(), null);
});
test("wallet approval can arrive after return", async () => {
  let polls = 0;
  const provider = {
    isConnected: () => ++polls > 3,
    getAddress: async () => wallet,
  };
  assert.equal(
    await awaitWalletReturn(
      provider,
      () => true,
      async () => {},
    ),
    wallet,
  );
  assert.equal(polls, 4);
  assert.equal(
    await awaitWalletReturn(
      provider,
      () => false,
      async () => {},
    ),
    "",
  );
});
test("no address on disconnected or invalid provider", async () => {
  assert.equal(
    await awaitWalletReturn(
      { isConnected: () => true, getAddress: () => "" },
      () => true,
      async () => {},
    ),
    "",
  );
});
