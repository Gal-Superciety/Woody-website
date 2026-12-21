import { NextResponse } from 'next/server';
import { searchTokenDirectory } from '../../../lib/proofDiscovery.mjs';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET(request) {
  const result = await searchTokenDirectory(request.nextUrl.searchParams.get('q'));
  if (result.status !== 200) return NextResponse.json(
    {error:result.status === 400 ? 'invalid_query' : 'source_unavailable'},
    {status:result.status,headers:{'Cache-Control':'no-store'}}
  );
  return NextResponse.json({matches:result.matches,partial:result.partial,truncated:result.truncated}, {
    headers:{'Cache-Control':result.partial?'no-store':'public, max-age=15, s-maxage=60'},
  });
}
