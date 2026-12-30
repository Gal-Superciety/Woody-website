"use client";
import { useEffect, useRef, useState } from "react";
import { forestSigner } from "../lib/forestSigner.mjs";
import { feeData, txId } from "../lib/forestFee.mjs";
import Script from "next/script";
export default function PaidEntry({
  wallet,
  config,
  ready,
  join,
  busy,
  canPay,
}) {
  const ref = useRef(null),
    lock = useRef(false);
  const [proof, setProof] = useState(""),
    [hash, setHash] = useState(""),
    [message, say] = useState(""),
    [loading, setLoading] = useState(false),
    [loaded, load] = useState(false);
  const storage = "woody-entry:" + wallet;
  useEffect(() => {
    try {
      setHash(localStorage.getItem(storage) || "");
    } catch {}
  }, [storage]);
  useEffect(() => {
    if (!loaded || !window.turnstile || !ref.current) return;
    const id = window.turnstile.render(ref.current, {
      sitekey: config.sitekey,
      action: "forest_entry",
      size: "flexible",
      callback: setProof,
      "expired-callback": () => setProof(""),
      "error-callback": () => setProof(""),
    });
    const el = ref.current;
    el.dataset.widget = id;
    return () => window.turnstile?.remove(id);
  }, [loaded, config.sitekey]);
  async function pay() {
    if (
      !canPay ||
      lock.current ||
      hash ||
      !proof ||
      !ready ||
      !window.confirm(
        "Send 1,000 WOODY plus network fees for one ranked run to " +
          config.receiver +
          "?",
      )
    )
      return;
    lock.current = true;
    setLoading(true);
    try {
      const approved = await join({ preflight: true, proof });
      setProof("");
      if (ref.current) window.turnstile?.reset(ref.current.dataset.widget);
      if (!approved) return;
      const [{ Address }, { Transaction }, { TransactionComputer }] =
        await Promise.all([
          import("@multiversx/sdk-core/out/core/address"),
          import("@multiversx/sdk-core/out/core/transaction"),
          import("@multiversx/sdk-core/out/core/transactionComputer"),
        ]);
      const provider = await forestSigner(wallet);
      const r = await fetch("https://api.multiversx.com/accounts/" + wallet, {
        cache: "no-store",
      });
      const a = await r.json();
      if (!r.ok || a.address !== wallet || !Number.isSafeInteger(a.nonce))
        throw Error();
      const tx = new Transaction({
        sender: Address.newFromBech32(wallet),
        receiver: Address.newFromBech32(config.receiver),
        value: 0n,
        nonce: BigInt(a.nonce),
        gasLimit: 600000n,
        chainID: "1",
        data: new TextEncoder().encode(feeData),
      });
      say("Approve one transfer in xPortal. Return here after signing.");
      const signed = await provider.signTransaction(tx);
      const id = new TransactionComputer().computeTransactionHash(signed);
      if (!txId(id)) throw Error();
      localStorage.setItem(storage, id);
      setHash(id);
      const sent = await fetch(
        "https://gateway.multiversx.com/transaction/send",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(signed.toSendable()),
        },
      );
      if (!sent.ok || (await sent.json()).data?.txHash !== id) throw Error();
      say(
        "Submitted. Wait at least 30 seconds, then verify and start. Do not pay again.",
      );
    } catch {
      say(
        "Payment not confirmed. Check xPortal activity before retrying. Recover a submitted payment with its transaction hash.",
      );
    } finally {
      setLoading(false);
      lock.current = false;
    }
  }
  return (
    <div
      style={{
        overflowWrap: "anywhere",
        display: "grid",
        gap: 12,
        padding: "16px 0",
      }}
    >
      <strong>Ranked entry · 1,000 WOODY + network fees</strong>
      <p>
        One transfer per run. Finish before the deadline. Practice is free and
        earns no ranked XP.
      </p>
      <code>{config.receiver}</code>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => load(true)}
      />
      <div ref={ref} />
      {!hash && canPay && (
        <button
          style={{ padding: 14, background: "#224a38", borderRadius: 12 }}
          disabled={!ready || busy || loading || !proof}
          onClick={pay}
        >
          {loading ? "Confirm in xPortal…" : "Pay 1,000 WOODY in xPortal"}
        </button>
      )}
      {!canPay && <p>New payments closed. You can still verify an existing payment before the deadline.</p>}
      <label>
        Payment hash · recover without paying again
        <input
          style={{
            display: "block",
            width: "100%",
            background: "#071716",
            padding: 12,
          }}
          disabled={loading || busy}
          value={hash}
          placeholder="64 characters"
          onChange={(e) => setHash(e.target.value.trim().toLowerCase())}
        />
      </label>
      <button
        style={{
          padding: 14,
          background: "#b7ed85",
          color: "#102018",
          borderRadius: 12,
        }}
        disabled={!txId(hash) || !proof || !ready || busy || loading}
        onClick={async () => {
          if (await join({ tx: hash, proof })) {
            try {
              localStorage.removeItem(storage);
            } catch {}
          }
          setProof("");
          if (ref.current) window.turnstile?.reset(ref.current.dataset.widget);
        }}
      >
        Verify payment & start ranked run
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
