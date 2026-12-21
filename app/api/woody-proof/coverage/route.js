import {NextResponse} from 'next/server';
import {tokenId} from '../../../lib/woodyProof.mjs';
import {scanDexCatalogs} from '../../../lib/proofCoverage.mjs';
export const dynamic='force-dynamic';
export const maxDuration=12;
export async function GET(request){
  const id=tokenId(request.nextUrl.searchParams.get('token'));
  if(!id)return NextResponse.json({error:'invalid_id'},{status:400});
  const venues=await scanDexCatalogs(id);
  return NextResponse.json({id,venues,checkedAt:new Date().toISOString()},{
    headers:{'Cache-Control':'no-store'},
  });
}
