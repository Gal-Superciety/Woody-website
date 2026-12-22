import { JEX_ARCHIVE } from './jexArchive.mjs';

const historicalLPs = new Set(JEX_ARCHIVE.map(([, , lp]) => lp).filter(Boolean));
const contractAddress = /^erd1qqqqqqqqqqqqq[0-9a-z]{45}$/;
const normalized = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
const compact = value => normalized(value).replace(/[\s_-]+/g, '');

// A ticker containing LP is not evidence on its own. Use the archived exact
// identity, or a contract issuer paired with distinctive DEX/LP naming evidence.
// This is selective discovery, not a universal proof of token authenticity.
export function poolTokenEvidence(row) {
  const id = typeof row?.identifier === 'string' ? row.identifier : row?.id;
  if (historicalLPs.has(id)) return 'Historical JEX pool identity';
  if (!contractAddress.test(row?.owner ?? '') || typeof id !== 'string') return null;
  const name = compact(row?.name), ticker = compact(id.split('-')[0]);
  if (!ticker || !name) return null;
  if (name === ticker + 'lp' || name === 'lp' + ticker || name === 'onedex' + ticker + 'lp') {
    return 'Contract issuer and LP naming';
  }
  if (/^(ashswaplp|onedexlp|jexchangelp)[a-z0-9]+$/.test(name)) return 'Contract issuer and DEX LP naming';
  return null;
}
