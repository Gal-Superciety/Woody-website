'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { awaitWalletReturn, mobileWalletOptions, resolveWalletReturnPath, WALLET_RETURN_KEY } from '../lib/walletRoutes.mjs';

const STORAGE_KEY = 'woody:multiversx-wallet-session';
const WEB_WALLET_URL = 'https://wallet.multiversx.com';
const WALLETCONNECT_RELAY_URL = 'wss://relay.walletconnect.com';
const WALLETCONNECT_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '';
const CHAIN_ID = process.env.NEXT_PUBLIC_MULTIVERSX_CHAIN_ID || '1';
const API_URL = process.env.NEXT_PUBLIC_MULTIVERSX_API_URL || 'https://api.multiversx.com';
const WOODY_TOKEN_ID = 'WOODY-5f9d9c';
const EXPLORER_URL = process.env.NEXT_PUBLIC_MULTIVERSX_EXPLORER_URL || 'https://explorer.multiversx.com';
const FRIENDLY_FAILURE = 'Wallet connection failed or cancelled. Please try again.';
const walletErrorMessage = (error) => {
  const message = String(error?.message || error || '');
  if (/project id is not configured/i.test(message)) return 'xPortal is not configured on this deployment (missing WalletConnect Project ID).';
  if (/cancel|reject|declin/i.test(message)) return 'Connection was cancelled or declined in your wallet.';
  if (/timeout|timed out/i.test(message)) return 'Wallet connection timed out. Reopen xPortal and try again.';
  if (/invalid project|unauthorized|403|relay/i.test(message)) return 'WalletConnect relay rejected the connection. Check the Reown project configuration.';
  if (/failed to fetch|network|websocket/i.test(message)) return 'WalletConnect network connection failed. Try opening the preview in Chrome and check your connection.';
  return message && message.length < 180 ? `WalletConnect error: ${message}` : FRIENDLY_FAILURE;
};
const isBrowser = () => typeof window !== 'undefined';
const returnPath = () => {
  if (!isBrowser()) return '/app';
  const requested = new URLSearchParams(window.location.search).get('returnTo');
  let pending = '';
  try { pending = window.localStorage.getItem(WALLET_RETURN_KEY) || ''; }
  catch { /* Browser storage may be disabled. */ }
  return resolveWalletReturnPath({
    requested,
    pending,
    current: window.location.pathname,
  });
};
const clearPendingWalletReturn = () => {
  if (!isBrowser()) return;
  try { window.localStorage.removeItem(WALLET_RETURN_KEY); } catch { /* Optional hint. */ }
};
const isMobileDevice = () => isBrowser() && (
  navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
);

function shortenAddress(address) {
  if (!address) return 'Not connected';
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

function isValidAddress(address) {
  return typeof address === 'string' && /^erd1[023456789acdefghjklmnpqrstuvwxyz]{58}$/i.test(address);
}

function safeSessionStorage() {
  if (!isBrowser()) return null;
  try {
    const storage = window.sessionStorage;
    const testKey = 'woody:storage-test';
    storage.setItem(testKey, '1');
    storage.removeItem(testKey);
    return storage;
  } catch {
    return null;
  }
}

function getProviderAddress(provider, loginAddress) {
  return loginAddress?.address || loginAddress || provider?.account?.address || provider?.address || '';
}

function formatEgld(raw) {
  const value = Number(raw || 0) / 1e18;
  return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function formatToken(raw, decimals = 18) {
  const value = Number(raw || 0) / 10 ** Number(decimals || 18);
  return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

async function readWalletData(address) {
  const [balanceResponse, tokenResponse] = await Promise.all([
    fetch(`${API_URL}/accounts/${address}`, { cache: 'no-store' }),
    fetch(`${API_URL}/accounts/${address}/tokens?identifier=${encodeURIComponent(WOODY_TOKEN_ID)}`, { cache: 'no-store' }),
  ]);

  if (!balanceResponse.ok) throw new Error('Could not read EGLD balance.');
  if (!tokenResponse.ok) throw new Error('Could not read WOODY balance.');

  const egldRaw = await balanceResponse.json();
  const tokens = await tokenResponse.json();
  const woody = Array.isArray(tokens) ? tokens.find((item) => item.identifier === WOODY_TOKEN_ID) : null;

  return {
    egld: formatEgld(egldRaw?.balance),
    woody: woody ? formatToken(woody.balance, woody.numDecimals ?? woody.decimals ?? 18) : '0',
    woodyRaw: woody?.balance || '0',
    woodyDecimals: woody?.numDecimals ?? woody?.decimals ?? 18,
  };
}

export default function WalletConnectPanel({ onWalletChange } = {}) {
  const router = useRouter();
  const providerRef = useRef(null);
  const pendingXPortalRef = useRef(null);
  const balanceRequestRef = useRef(0);
  const [address, setAddress] = useState('');
  const walletChangeRef = useRef(onWalletChange);
  walletChangeRef.current = onWalletChange;
  const updateAddress = nextAddress => {
    setAddress(nextAddress);
    walletChangeRef.current?.(nextAddress || null);
  };
  const [providerType, setProviderType] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [activeProvider, setActiveProvider] = useState('');
  const [error, setError] = useState('');
  const [xPortalUri, setXPortalUri] = useState('');
  const [walletData, setWalletData] = useState({ egld: '—', woody: '—', woodyRaw: '0', woodyDecimals: 18 });
  const [isLoadingBalances, setIsLoadingBalances] = useState(false);
  const [copied, setCopied] = useState(false);
  const [restoringSession, setRestoringSession] = useState(true);

  const refreshBalances = useCallback(async (walletAddress) => {
    if (!isValidAddress(walletAddress)) return;
    const requestId = ++balanceRequestRef.current;
    setIsLoadingBalances(true);
    try {
      const data = await readWalletData(walletAddress);
      if (requestId !== balanceRequestRef.current) return;
      setWalletData(data);
      setError('');
    } catch (balanceError) {
      console.error('WOODY wallet data read failed', balanceError);
      if (requestId === balanceRequestRef.current) setError('Connected, but live balances could not be loaded. Try Refresh.');
    } finally {
      if (requestId === balanceRequestRef.current) setIsLoadingBalances(false);
    }
  }, []);

  const walletStatusItems = useMemo(() => [
    { label: 'Wallet', value: address ? 'Connected' : 'Not connected', detail: address ? shortenAddress(address) : '', tone: address ? 'success' : 'default' },
    { label: 'EGLD Balance', value: address ? walletData.egld : '—' },
    { label: 'WOODY Balance', value: address ? walletData.woody : '—' },
    { label: 'Network', value: CHAIN_ID === '1' ? 'Mainnet' : CHAIN_ID },
  ], [address, walletData.egld, walletData.woody]);

  useEffect(() => {
    const storage = safeSessionStorage();
    let mounted = true;
    const restore = async () => {
      try {
        if (!WALLETCONNECT_PROJECT_ID) return;
        const walletConnectModule = await import('@multiversx/sdk-wallet-connect-provider');
        const Provider = walletConnectModule.WalletConnectV2Provider || walletConnectModule.WalletConnectProvider;
        if (!Provider || !mounted) return;
        let provider;
        const callbacks = {
          onClientLogin: async () => {
            try {
              const nextAddress = await provider?.getAddress?.();
              if (!mounted || !isValidAddress(nextAddress)) return;
              const saved = JSON.parse(storage?.getItem(STORAGE_KEY) || 'null');
              if (saved?.address !== nextAddress) {
                updateAddress(nextAddress);
                setProviderType('xPortal');
                storage?.setItem(STORAGE_KEY, JSON.stringify({ address: nextAddress, providerType: 'xPortal' }));
                refreshBalances(nextAddress);
              }
            } catch { /* The explicit wallet login action can recover a missing proof. */ }
          },
          onClientLogout: () => {
            storage?.removeItem(STORAGE_KEY);
            if (mounted) {
              providerRef.current = null;
              balanceRequestRef.current += 1;
              updateAddress('');
              setProviderType('');
              setWalletData({ egld: '—', woody: '—', woodyRaw: '0', woodyDecimals: 18 });
            }
          },
          onClientEvent: () => {},
        };
        provider = new Provider(callbacks, CHAIN_ID, WALLETCONNECT_RELAY_URL, WALLETCONNECT_PROJECT_ID, isMobileDevice()?mobileWalletOptions(location.origin,returnPath(),/Android/i.test(navigator.userAgent)):undefined);
        await provider.init();
        // A callback tab can arrive before WalletConnect finishes saving the session.
        const callback = new URL(window.location.href);
        const returning = callback.searchParams.get('xportal') === 'return';
        const verifiedAddress = await awaitWalletReturn(provider,()=>mounted,ms=>new Promise(resolve=>window.setTimeout(resolve,ms)),returning?10:1);
        if (!mounted) return;
        if(returning && !verifiedAddress){
          if(!callback.searchParams.has('retry')){
            callback.searchParams.set('retry','1');
            window.location.replace(callback.href);
            return;
          }
          setError('Approval is not visible in this browser. Return to the original WOODY tab or reconnect.');
        }
        if (!isValidAddress(verifiedAddress)) {
          storage?.removeItem(STORAGE_KEY);
          return;
        }
        providerRef.current = provider;
        updateAddress(verifiedAddress);
        setProviderType('xPortal');
        refreshBalances(verifiedAddress);
        // A mobile deep link can return to /app without preserving the
        // original query. Restore the exact approved destination if pending.
        const requested = new URLSearchParams(window.location.search).get('returnTo');
        let pending = '';
        try { pending = window.localStorage.getItem(WALLET_RETURN_KEY) || ''; } catch {}
        if (requested || pending) {
          const destination = returnPath();
          clearPendingWalletReturn();
          router.replace(destination);
        }
      } catch {
        storage?.removeItem(STORAGE_KEY);
      } finally {
        if (mounted) setRestoringSession(false);
      }
    };
    restore();
    return () => { mounted = false; };
  }, [refreshBalances, router]);

  const clearSession = () => {
    balanceRequestRef.current += 1;
    safeSessionStorage()?.removeItem(STORAGE_KEY);
  };

  const failConnection = (message = FRIENDLY_FAILURE) => {
    providerRef.current = null;
    updateAddress('');
    setProviderType('');
    setXPortalUri('');
    setWalletData({ egld: '—', woody: '—', woodyRaw: '0', woodyDecimals: 18 });
    setError(message);
    clearSession();
    clearPendingWalletReturn();
    // Keep an actionable connection error visible on the current page.
  };

  const saveSession = (nextAddress, nextProviderType, nextProvider) => {
    if (nextProviderType === 'xPortal' && pendingXPortalRef.current !== nextProvider) return;
    if (!isValidAddress(nextAddress)) {
      failConnection(FRIENDLY_FAILURE);
      return;
    }
    if (pendingXPortalRef.current === nextProvider) pendingXPortalRef.current = null;
    providerRef.current = nextProvider || null;
    updateAddress(nextAddress);
    setProviderType(nextProviderType);
    setError('');
    setXPortalUri('');
    safeSessionStorage()?.setItem(STORAGE_KEY, JSON.stringify({ address: nextAddress, providerType: nextProviderType }));
    refreshBalances(nextAddress);
    const destination = returnPath();
    clearPendingWalletReturn();
    router.replace(destination);
  };

  useEffect(() => {
    if (!xPortalUri) return;
    let active = true;
    const resumePendingConnection = async () => {
      if (document.visibilityState === 'hidden') return;
      const provider = pendingXPortalRef.current;
      if (!provider?.isConnected?.()) return;
      const connectedAddress = await Promise.resolve().then(() => provider.getAddress?.()).catch(() => null);
      if (!active) return;
      if (pendingXPortalRef.current === provider && isValidAddress(connectedAddress)) {
        saveSession(connectedAddress, 'xPortal', provider);
      }
    };
    const checkTab = e => { if(e.key===STORAGE_KEY) void resumePendingConnection(); };
    window.addEventListener('storage',checkTab);
    const timer = window.setInterval(resumePendingConnection, 1200);
    window.addEventListener('focus', resumePendingConnection);
    window.addEventListener('pageshow', resumePendingConnection);
    document.addEventListener('visibilitychange', resumePendingConnection);
    return () => {
      active = false;
      window.removeEventListener('storage',checkTab);
      window.clearInterval(timer);
      window.removeEventListener('focus', resumePendingConnection);
      window.removeEventListener('pageshow', resumePendingConnection);
      document.removeEventListener('visibilitychange', resumePendingConnection);
    };
  });

  const startConnection = (label) => {
    setIsConnecting(true);
    setActiveProvider(label);
    setError('');
    setXPortalUri('');
    clearSession();
  };

  const finishConnection = () => {
    setIsConnecting(false);
    setActiveProvider('');
  };

  const connectExtension = async () => {
    startConnection('extension');
    try {
      const { ExtensionProvider } = await import('@multiversx/sdk-extension-provider');
      const extensionProvider = ExtensionProvider?.getInstance?.();
      if (!extensionProvider?.init || !extensionProvider?.login) throw new Error('MultiversX DeFi Wallet provider is unavailable.');
      const initialized = await extensionProvider.init();
      if (!initialized) throw new Error('MultiversX DeFi Wallet browser extension was not detected.');
      const loginResult = await extensionProvider.login();
      const loginAddress = getProviderAddress(extensionProvider, loginResult);
      saveSession(loginAddress, 'MultiversX DeFi Wallet / Browser Extension', extensionProvider);
    } catch (connectionError) {
      console.error('WOODY extension wallet connection failed', connectionError);
      failConnection(FRIENDLY_FAILURE);
    } finally {
      finishConnection();
    }
  };

  const connectWebWallet = async () => {
    startConnection('web');
    try {
      const { CrossWindowProvider } = await import('@multiversx/sdk-web-wallet-cross-window-provider');
      const webWalletProvider = CrossWindowProvider?.getInstance?.();
      if (!webWalletProvider?.init || !webWalletProvider?.login) throw new Error('MultiversX Web Wallet provider is unavailable.');
      await webWalletProvider.init();
      webWalletProvider.setWalletUrl?.(WEB_WALLET_URL);
      const loginResult = await webWalletProvider.login();
      const loginAddress = getProviderAddress(webWalletProvider, loginResult);
      saveSession(loginAddress, 'MultiversX Web Wallet', webWalletProvider);
    } catch (connectionError) {
      console.error('WOODY web wallet connection failed', connectionError);
      failConnection(FRIENDLY_FAILURE);
    } finally {
      finishConnection();
    }
  };

  const connectXPortal = async () => {
    startConnection('xportal');
    try {
      if (!WALLETCONNECT_PROJECT_ID) throw new Error('WalletConnect Project ID is not configured.');
      const walletConnectModule = await import('@multiversx/sdk-wallet-connect-provider');
      const WalletConnectProvider = walletConnectModule.WalletConnectV2Provider || walletConnectModule.WalletConnectProvider;
      if (!WalletConnectProvider) throw new Error('xPortal WalletConnect provider is unavailable.');

      let walletConnectProvider;
      const callbacks = {
        onClientLogin: async () => {
          const connectedAddress = await walletConnectProvider?.getAddress?.();
          if (isValidAddress(connectedAddress)) saveSession(connectedAddress, 'xPortal', walletConnectProvider);
        },
        onClientLogout: () => {
          providerRef.current = null;
          updateAddress('');
          setProviderType('');
          setWalletData({ egld: '—', woody: '—', woodyRaw: '0', woodyDecimals: 18 });
          clearSession();
        },
        onClientEvent: () => {},
      };

      const targetPath = returnPath();
      try { window.localStorage.setItem(WALLET_RETURN_KEY, targetPath); }
      catch { /* The safe query parameter is sufficient if storage is blocked. */ }
      const mobileOptions = isMobileDevice()
        ? mobileWalletOptions(window.location.origin, targetPath, /Android/i.test(navigator.userAgent))
        : undefined;
      walletConnectProvider = new WalletConnectProvider(callbacks, CHAIN_ID, WALLETCONNECT_RELAY_URL, WALLETCONNECT_PROJECT_ID, mobileOptions);
      pendingXPortalRef.current = walletConnectProvider;
      await walletConnectProvider.init?.();
      const { uri, approval } = await walletConnectProvider.connect();
      // Start listening for the approval before Android can suspend the tab.
      const loginPending = walletConnectProvider.login({ approval });
      if (uri) {
        setXPortalUri(uri);
        if (isMobileDevice()) {
          try { window.location.assign(uri); } catch (navigationError) {
            console.warn('Automatic xPortal navigation blocked; use the visible link', navigationError);
          }
        }
      }
      const loginResult = await loginPending;
      const loginAddress = getProviderAddress(walletConnectProvider, loginResult);
      saveSession(loginAddress, 'xPortal', walletConnectProvider);
    } catch (connectionError) {
      if (providerRef.current && !pendingXPortalRef.current) return;
      console.error('WOODY xPortal wallet connection failed', connectionError);
      failConnection(walletErrorMessage(connectionError));
    } finally {
      pendingXPortalRef.current = null;
      finishConnection();
    }
  };

  const handleDisconnect = async () => {
    setError('');
    try {
      if (providerRef.current?.logout) await providerRef.current.logout();
    } catch (disconnectError) {
      console.error('WOODY wallet disconnect failed', disconnectError);
    } finally {
      providerRef.current = null;
      updateAddress('');
      setProviderType('');
      setWalletData({ egld: '—', woody: '—', woodyRaw: '0', woodyDecimals: 18 });
      clearSession();
      clearPendingWalletReturn();
      router.replace('/profile');
    }
  };

  const copyAddress = async () => {
    if (!address || !navigator?.clipboard) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const disabled = isConnecting || restoringSession || Boolean(address);

  return (
    <>
      <div id="wallet-connect" className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="badge mb-4">MultiversX Wallet</p>
          <h2 className="wallet-title">Your wallet</h2>
          <p className="mt-3 max-w-2xl text-sm text-white/70 md:text-lg">Connect your wallet to view balances. Connecting is free. Profile registration requires a separate signature. Only paid game entries require a transfer.</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          {address ? (
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <button type="button" onClick={() => refreshBalances(address)} className="cta cta-blue">{isLoadingBalances ? 'Refreshing...' : 'Refresh Balances'}</button>
              <button type="button" onClick={handleDisconnect} className="cta cta-blue">Disconnect</button>
            </div>
          ) : (
            <div className="grid w-full gap-2 sm:w-80">
              {restoringSession ? <p className="text-center text-xs text-white/60">Checking saved xPortal session...</p> : null}
              {xPortalUri ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-sky-400/30 bg-slate-950/70 p-4 text-center">
                  <p className="hidden text-sm font-bold text-white md:block">Scan with xPortal</p>
                  <div className="hidden rounded-xl bg-white p-3 md:block"><QRCodeSVG value={xPortalUri} size={224} level="M" marginSize={0} title="Scan to connect xPortal" /></div>
                  <p className="hidden text-xs leading-relaxed text-white/70 md:block">On your phone, open xPortal and scan this QR code. Approve the connection in xPortal.</p>
                  <p className="text-sm text-sky-100">After approval, return to this browser tab if xPortal stays open. Your connection will be checked automatically.</p>
                  <button type="button" className="cta cta-blue w-full" onClick={()=>window.location.replace(mobileWalletOptions(window.location.origin,returnPath()).metadata.redirect.universal)}>Already approved? Restore session</button>
                  <a href={xPortalUri} target="_self" className="cta cta-orange w-full text-center" aria-label="Open xPortal on this device">Open xPortal on this device ↗</a>
                </div>
              ) : (
                <button type="button" onClick={connectXPortal} disabled={disabled} className="cta cta-orange w-full disabled:cursor-not-allowed disabled:opacity-70">{isConnecting && activeProvider === 'xportal' ? 'Opening xPortal...' : 'Connect xPortal'}</button>
              )}
              <button type="button" onClick={connectExtension} disabled={disabled} className="cta cta-blue w-full disabled:cursor-not-allowed disabled:opacity-70">{isConnecting && activeProvider === 'extension' ? 'Connecting Extension...' : 'Connect MultiversX DeFi Wallet'}</button>
              <button type="button" onClick={connectWebWallet} disabled={disabled} className="cta cta-orange w-full disabled:cursor-not-allowed disabled:opacity-70">{isConnecting && activeProvider === 'web' ? 'Connecting Web Wallet...' : 'Connect Web Wallet'}</button>
            </div>
          )}
          <p className={address ? 'text-xs text-emerald-200' : 'text-xs text-white/50'}>{address ? `Connected via ${providerType || 'wallet'}` : 'Wallet: Not connected'}</p>
          {address ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
              <span>{shortenAddress(address)}</span>
              <button type="button" onClick={copyAddress} className="underline decoration-white/30 underline-offset-2 hover:text-white">{copied ? 'Copied' : 'Copy address'}</button>
              <a href={`${EXPLORER_URL}/accounts/${address}`} target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 underline-offset-2 hover:text-white">Explorer</a>
            </div>
          ) : null}
          {xPortalUri ? <p className="max-w-xs text-xs leading-relaxed text-sky-200">If your phone asks which wallet to use, select xPortal and approve the connection there.</p> : null}
          {error ? <p className="max-w-xs text-xs leading-relaxed text-orange-200">{error}</p> : null}
        </div>
      </div>

      {address ? (<div className="relative z-10 mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {walletStatusItems.map((item) => (
          <article key={item.label} className="wallet-status-card">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/50">{item.label}</p>
            <p className={item.tone === 'success' ? 'mt-2 text-lg font-black text-emerald-200' : 'mt-2 text-lg font-black text-white'}>{item.value}</p>
            {item.detail ? <p className="mt-1 text-xs text-white/60">{item.detail}</p> : null}
          </article>
        ))}
      </div>) : null}

      {address ? (
        <div className="relative z-10 mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4 text-xs leading-relaxed text-white/65">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p><span className="font-semibold text-emerald-200">On-chain wallet connected.</span> Balances are read directly from the MultiversX API. WOODY never asks for your seed phrase or private key.</p><Link href="/buy" className="cta cta-orange shrink-0 text-center">Buy WOODY</Link></div>
        </div>
      ) : null}

    </>
  );
}
