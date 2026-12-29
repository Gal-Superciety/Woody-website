import { mobileWalletOptions } from "./walletRoutes.mjs";
export async function forestSigner(w) {
  const hint = JSON.parse(
    sessionStorage.getItem("woody:multiversx-wallet-session") || "null",
  );
  if (hint?.providerType === "MultiversX DeFi Wallet / Browser Extension") {
    const { ExtensionProvider } =
      await import("@multiversx/sdk-extension-provider");
    const extension = ExtensionProvider.getInstance();
    if (
      (await extension.init()) &&
      extension.isConnected() &&
      (await extension.getAddress()) === w
    )
      return extension;
    throw Error("Reconnect the extension");
  }
  const { WalletConnectV2Provider } =
    await import("@multiversx/sdk-wallet-connect-provider");
  const p = new WalletConnectV2Provider(
    { onClientLogin() {}, onClientLogout() {}, onClientEvent() {} },
    process.env.NEXT_PUBLIC_MULTIVERSX_CHAIN_ID || "1",
    "wss://relay.walletconnect.com",
    process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
    mobileWalletOptions(
      location.origin,
      location.pathname,
      /Android/i.test(navigator.userAgent),
    ),
  );
  await p.init();
  if (!p.isConnected() || (await p.getAddress()) !== w)
    throw Error("Reconnect with xPortal first");
  return p;
}
export async function signText(wallet, message) {
  const [{ Message }, { Address }] = await Promise.all([
    import("@multiversx/sdk-core/out/core/message"),
    import("@multiversx/sdk-core/out/core/address"),
  ]);
  const signed = await (
    await forestSigner(wallet)
  ).signMessage(
    new Message({
      address: Address.newFromBech32(wallet),
      data: new TextEncoder().encode(message),
    }),
  );
  return Array.from(signed.signature, (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
