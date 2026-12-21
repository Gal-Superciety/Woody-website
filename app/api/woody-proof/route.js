import { NextResponse } from 'next/server';
import { buildProof, tokenId } from '../../lib/woodyProof.mjs';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request) {
  const id = tokenId(request.nextUrl.searchParams.get('token'));
  if (!id) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const result = await buildProof(id);
  if (result.status !== 200) {
    const error = {404:'not_found',422:'not_fungible',503:'source_unavailable'}[result.status] ?? 'invalid_id';
    return NextResponse.json({ error }, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
  }
  const r = result.report;
  const complete = r.localMint !== null && r.dead !== null && r.market !== null && r.largestBalances !== null &&
    (!r.pools || (r.pools.every(p => p.matched && p.dead !== null && p.burned !== null) && r.historyCoverage === 6));
  return NextResponse.json(r, { headers: {
    'Cache-Control': complete ? 'public, max-age=30, s-maxage=60' : 'no-store',
  }});
}
