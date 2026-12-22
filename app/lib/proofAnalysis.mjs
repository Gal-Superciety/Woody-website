import {summarizeProof} from './proofDiscovery.mjs';

// Keep supply and balances exact until formatting percentages. No inferred
// circulating supply or beneficial ownership, and no global risk score.
function units(value) {
  if(typeof value !== 'string'||!/^\d{1,100}(\.\d{1,30})?$/.test(value))return null;
  const [whole,frac='']=value.split('.');return BigInt(whole+frac.padEnd(30,'0'));
}
function percentage(n,d){
  const hundredths=n*10000n/d;
  if(n>0n&&hundredths===0n)return '<0.01%';
  return `${hundredths/100n}.${String(hundredths%100n).padStart(2,'0')}%`;
}
export function holderAnalysis(report){
  const supply=units(report.supply),rows=report.largestBalances;
  if(supply===null||supply===0n||!Array.isArray(rows)||!rows.length)return null;
  const seen=new Set();let all=0n,ordinary=0n,largest=0n,count=0,other=0n;
  for(const row of rows){
    const n=units(row.balance);
    if(n===null||seen.has(row.address)||!['address','contract address','dead address'].includes(row.kind))return null;
    seen.add(row.address);all+=n;
    if(row.kind==='address'){ordinary+=n;count++;if(n>largest)largest=n;}else other+=n;
  }
  if(all>supply)return null;
  return {count,sampled:rows.length,ordinaryShare:percentage(ordinary,supply),largestShare:percentage(largest,supply),otherShare:percentage(other,supply),concentrated:largest*10n>=supply||ordinary*2n>=supply};
}
const CONTROL_KEYS=['canFreeze','canWipe','canPause','isPaused','canUpgrade','canAddSpecialRoles','canChangeOwner','canMint'];
const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
export function analyzeProof(report,coverage){
  const quick=summarizeProof(report),flags=report.flags??{},mint=Array.isArray(report.localMint)?report.localMint.length:null;
  const transferControls=['canFreeze','canWipe','canPause'].some(key=>flags[key]===true);
  const governance=['canUpgrade','canAddSpecialRoles','canChangeOwner'].some(key=>flags[key]===true);
  const management={heading:flags.isPaused===true?'Transfers reported paused':transferControls||governance||flags.canMint===true||mint>0?'Management powers need review':(quick.controlsIncomplete||CONTROL_KEYS.some(k=>typeof flags[k]!=='boolean'))?'Management evidence incomplete':'No listed management powers flagged',
    findings:[flags.isPaused===true?'The metadata reports paused transfers; check whether transfers are currently possible.':null,
      transferControls?'Freeze, wipe or pause powers are reported. They can affect whether holders can move balances; they do not prove misuse.':null,
      flags.canMint===true?'The metadata reports the mintable property; this is separate from checking current local roles.':flags.canMint===false?'The metadata reports the mintable property disabled. Local roles are checked separately.': 'The mintable property was unavailable.',
      mint>0?`${mint} address${mint===1?'':'es'} currently reported with local mint roles. Additional supply can dilute existing balances.`:mint===0?'No current local mint role was returned. This alone does not establish a fixed supply.':'Current mint role data was unavailable.',
      governance?'Management or permission-change powers are reported. Today’s roles may change.':null,
      CONTROL_KEYS.some(k=>typeof flags[k]!=='boolean')?'Some permission checks were unavailable.':null].filter(Boolean),next:'Inspect the manager and role addresses; verify the project’s documented supply and permission policy.'};
  const holder=holderAnalysis(report);
  const concentration={heading:holder?(holder.concentrated?'Concentration signal in sampled balances':'Sampled holder distribution'):'Concentration not established',findings:holder?[
      `${holder.count} of the ${holder.sampled} largest indexed balances are ordinary addresses. Together they account for about ${holder.ordinaryShare} of API-reported supply; the largest ordinary address accounts for ${holder.largestShare}.`,
      `Known contract and dead addresses account for ${holder.otherShare} of reported supply within this sample. They are excluded from the ordinary-address numerator, not from the denominator.`,
      holder.concentrated?'Review concentration: the largest ordinary address reaches 10% or the sampled ordinary addresses together reach 50% of reported supply (illustrative review thresholds, not a safety rating).':'The sample does not settle overall concentration. Other addresses or linked wallets may exist.'
    ]:['A usable reported supply and consistent sampled balances were not both available. No share is estimated.'],next:'Verify related addresses, custody, locks and the circulating-supply definition. An address does not identify a person or prove control.'};
  const venues=coverage?.id===report.id&&Array.isArray(coverage.venues)?coverage.venues:null;
  const live=venues?.filter(v=>!['historical','router','not integrated'].includes(v.status))??[];
  const checked=live.filter(v=>v.status==='checked'),partial=live.filter(v=>v.status==='partial'),unavailable=live.filter(v=>v.status==='unavailable');
  const active=live.filter(v=>Array.isArray(v.rows)&&v.rows.some(r=>r.state==='active')).map(v=>v.venue);
  const historical=venues?.filter(v=>v.status==='historical'&&v.matchCount>0).map(v=>v.venue)??[];
  const liquidity={heading:active.length?'Active-status catalog matches found':venues?'Live liquidity not established':coverage?.id===report.id&&coverage.error?'Direct catalogs unavailable':'Awaiting direct catalog evidence',findings:[
      quick.top?`Largest non-JEX indexed pool estimate: ${money.format(quick.top.usd)} (${quick.top.dex}). It is a pool-value estimate, not the amount you can sell or a live executable quote.`:report.market===null?'Indexed market source unavailable.':'No usable non-JEX indexed USD estimate was returned.',
      venues?`${checked.length} direct catalogs checked; ${partial.length} partial; ${unavailable.length} unavailable.`:'Direct catalog results are pending or unavailable.',
      active.length?`Pools marked active in: ${active.join(', ')}. Catalog status alone does not prove execution or reserves.`:venues?'No active-status match was returned by these checks. This is not evidence that liquidity is zero.':null,
      historical.length?`Historical matches (${historical.join(', ')}) are excluded from current liquidity conclusions.`:null,
      'Direct catalog and indexed pool values are not added; other venues, LP ownership, locks and actual trade depth remain unverified.'
    ].filter(Boolean),next:'Check a fresh quote for the intended amount and price impact; independently verify who can withdraw liquidity.'};
  return {management,concentration,liquidity};
}
