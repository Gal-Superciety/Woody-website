import {tokenId} from './woodyProof.mjs';
export const DINO='https://dex.dinovox.com/api/v1/pools?dexType=DinoVox&limit=200';

export async function scanDino(id,get){
  const rows=[], addresses=new Set(), lps=new Set();
  let total, offset=0;
  const fail=()=>({status:rows.length?'partial':'unavailable',rows,matchCount:null,catalogCount:null});
  try {
    do {
      const data=await get(DINO+(offset?'&offset='+offset:''));
      const page=data?.pools, info=data?.pagination;
      total ??= info?.total;
      if(!Number.isSafeInteger(total)||total<=0||total>5000||info?.total!==total||
        info.offset!==offset||!Array.isArray(page)||!page.length||page.length>200||
        offset+page.length>total) return fail();
      for(const p of page){
        const {address:pool,tokenA:first,tokenB:second,lpToken:lp}=p;
        if(p.dexType!=='DinoVox'||!/^erd1[a-z0-9]{58}$/.test(pool)||addresses.has(pool))
          return fail();
        addresses.add(pool);
        if(first!==id&&second!==id) continue;
        if(!tokenId(first)||!tokenId(second)||first===second||!tokenId(lp)||
          lps.has(lp)||typeof p.isActive!=='boolean')return fail();
        lps.add(lp);
        const value=Number(p.tvlUsd);
        const usd=p.isActive&&p.tvlUsd!=null&&String(p.tvlUsd).trim()&&Number.isFinite(value)&&value>=0?value:null;
        rows.push({pool,first,second,lp,state:p.isActive?'active':'inactive',
          firstReserve:null,secondReserve:null,usd});
      }
      offset+=page.length;
    } while(offset<total);
    return {status:'checked',rows,matchCount:rows.length,catalogCount:total};
  } catch {return fail();}
}
