export const WALLET_RETURN_KEY = 'woody:wallet-return-to';

const ALLOWED_ROUTES = new Set([
  '/', '/app', '/profile', '/arcade', '/forest-adventure', '/woody-casino', '/buy',
]);

/** Allow only known local routes, never redirect to a wallet-provided URL. */
export function safeWalletReturnPath(value) {
  return typeof value === 'string' && ALLOWED_ROUTES.has(value) ? value : '';
}

export function resolveWalletReturnPath({ requested, pending, current } = {}) {
  return safeWalletReturnPath(requested)
    || safeWalletReturnPath(pending)
    || safeWalletReturnPath(current)
    || '/app';
}

export function mobileWalletOptions(origin, destination, android=false) {
  const path = safeWalletReturnPath(destination) || '/profile';
  const callback = new URL('/profile', origin);
  callback.searchParams.set('returnTo', path);
  callback.searchParams.set('xportal', 'return');
  const redirect = { universal: callback.href };
  // Android wallets may open the redirect with ACTION_VIEW. Use HTTPS
  // so the OS can hand the URL back to a browser without a custom scheme.
  if (android) redirect.native = callback.href;
  return { metadata: {
    name: 'WOODY Meme',
    description: 'WOODY on MultiversX',
    url: callback.origin,
    icons: [callback.origin + '/woody-logo.png'],
    redirect,
  }};
}

// A mobile browser can resume in a new tab before the relay persists approval.
export async function awaitWalletReturn(provider,active,delay,attempts=8){
 for(let i=0;i<attempts&&active();i++){
  try{
   if(provider.isConnected()){
    const address=await provider.getAddress()
    if(active()&&typeof address==='string'&&/^erd1[a-z0-9]{58}$/.test(address))return address
   }
  }catch{}
  if(i+1<attempts)await delay(500)
 }
 return ''
}
