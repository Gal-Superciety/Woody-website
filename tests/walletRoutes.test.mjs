import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWalletReturnPath, safeWalletReturnPath } from '../app/lib/walletRoutes.mjs';

test('returns to the requested WOODY game, not automatically to Command Center', () => {
  assert.equal(resolveWalletReturnPath({
    requested: '/forest-adventure', pending: '/profile', current: '/app',
  }), '/forest-adventure');
  assert.equal(resolveWalletReturnPath({ current: '/profile' }), '/profile');
});
test('rejects remote or lookalike redirect destinations', () => {
  for (const target of ['https://example.com', '//example.com', '/profile?next=//evil',
    '/%2F%2Fevil', '/forest-adventure/../buy', '/random']) {
    assert.equal(safeWalletReturnPath(target), '');
  }
  assert.equal(resolveWalletReturnPath({ requested: '//evil', current: '/app' }), '/app');
});

import { mobileWalletOptions } from '../app/lib/walletRoutes.mjs';
test('mobile approval returns through the profile wallet handler',()=>{
  const origin='https://www.woodymvx.com';
  for(const path of ['/forest-adventure','/profile','/app','/arcade','/']){
    const {redirect}=mobileWalletOptions(origin,path,true).metadata;
    const url=new URL(redirect.universal);
    assert.equal(url.origin,origin);
    assert.equal(url.pathname,'/profile');
    assert.equal(url.searchParams.get('returnTo'),path);
    assert.equal(redirect.native,url.href);
  }
  const redirect=mobileWalletOptions(origin,'//evil.example').metadata.redirect;
  assert.equal(redirect.universal,origin+'/profile?returnTo=%2Fprofile&xportal=return');
  assert.equal(redirect.native,undefined);
});
