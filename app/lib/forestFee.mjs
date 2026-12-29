export const feeToken = "WOODY-5f9d9c";
export const feeRaw = 1000n * 10n ** 18n;
export const feeData =
  "ESDTTransfer@" +
  Array.from(new TextEncoder().encode(feeToken), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("") +
  "@" +
  feeRaw.toString(16);
export const txId = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
export function accepted(tx, wallet, receiver, id, begin, end, now) {
  return (
    txId(id) &&
    tx?.txHash === id &&
    tx.status === "success" &&
    tx.sender === wallet &&
    tx.receiver === receiver &&
    wallet !== receiver &&
    tx.value === "0" &&
    Number.isInteger(tx.timestamp) &&
    tx.timestamp * 1000 >= begin &&
    tx.timestamp * 1000 < end &&
    tx.timestamp * 1000 <= now - 30000 &&
    tx.data === Buffer.from(feeData).toString("base64") &&
    tx.operations?.some(
      (o) =>
        o.action === "transfer" &&
        o.identifier === feeToken &&
        o.sender === wallet &&
        o.receiver === receiver &&
        o.value === String(feeRaw) &&
        o.decimals === 18,
    ) === true
  );
}
