'use client';
import {useEffect,useState} from 'react';
import styles from './proof.module.css';
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const label={
  checked:'Catalog checked',partial:'Catalog may be incomplete',unavailable:'Source unavailable',
  historical:'Historical pool identity · not swap liquidity',
  'not integrated':'Not checked directly',router:'Routing source, not a separate pool',
};
export default function ProofCoverage({id,onResult}){
  const [data,setData]=useState(null);
  const [shown,setShown]=useState({});
  const [error,setError]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),11000);
    let active=true;
    fetch('/api/woody-proof/coverage?token='+encodeURIComponent(id),{signal:controller.signal})
      .then(async r=>{const next=await r.json();if(!r.ok||next.id!==id||!Array.isArray(next.venues))throw Error();if(active){setData(next);onResult(next); }})
      .catch(()=>{if(active){setError(true);onResult({id,error:true});}})
      .finally(()=>clearTimeout(timer));
    return ()=>{active=false;clearTimeout(timer);controller.abort();};
  },[id,onResult]);
  return <section className={styles.panel} aria-label="DEX coverage">
    <p className={styles.kicker}>LIQUIDITY / DIRECT DEX SOURCES</p><h2>Where we checked</h2>
    <p className={styles.help}>Direct catalogs are a second source, not a guarantee of every on-chain pool. A routing quote can use pools already listed here. We do not add these figures to the indexer figures below.</p>
    {!data&&!error&&<p role="status">Checking DEX catalogs…</p>}
    {error&&<p role="status">Direct catalog checks were unavailable. Do not treat this as zero liquidity.</p>}
    {data&&<div className={styles.pools}>{data.venues.map(v=>{const limit=shown[v.venue]??30;return <article key={v.venue}>
      <h3>{v.venue}</h3>
      <p className={styles.kicker}>{label[v.status]??'Unknown'}</p>
      {v.status==='historical'&&<p className={styles.help}>JEX announced withdrawal-only mode and retirement on December 31, 2026. Historical catalog captured {v.archivedAt}. No current reserves, withdrawal rights or execution are verified.</p>}
      {v.venue==='DinoVox'&&v.rows.length>0&&<p className={styles.help}>DinoVox AMM estimates exclude order books and pools routed through other exchanges.</p>}
      {v.rows.length>0&&<ul className={styles.list}>{v.rows.slice(0,limit).map(p=><li key={p.pool}>
        <div><strong>{(p.tokens??[p.first,p.second]).map(t=>t.split('-')[0]).join(' / ')}</strong><small>{p.state} · {p.pool.startsWith('#')?'Pair '+p.pool:'pool you can inspect'}</small>
          {p.lp&&<small>LP: {p.lp}</small>}
          {p.firstReserve!==null&&p.secondReserve!==null&&<small>Reserves: {p.firstReserve} / {p.secondReserve}</small>}</div>
        <div>{p.usd!==null&&<small>{usd.format(p.usd)} estimate</small>}{!p.pool.startsWith('#')&&<a className={styles.evidence} href={'https://explorer.multiversx.com/accounts/'+p.pool}>Pool ↗</a>}</div>
      </li>)}</ul>}
      {v.rows.length>30&&<p className={styles.help}>Showing {Math.min(limit,v.rows.length)} of {v.rows.length} matching catalog pools.</p>}
      {v.rows.length>limit&&<button type="button" className={styles.evidence} onClick={()=>setShown(data=>({...data,[v.venue]:limit+30}))}>Show more {v.venue} pools</button>}
      {!v.rows.length&&(v.status==='checked'||v.status==='historical')&&<p className={styles.help}>No matching pool in this catalog.</p>}
      {v.source&&<p className={styles.help}><a className={styles.evidence} href={v.source}>Source ↗</a></p>}
    </article>})}</div>}
    {data&&<p className={styles.help}>Catalogs checked at <time dateTime={data.checkedAt}>{data.checkedAt.slice(0,16).replace('T',' ')} UTC</time>. Sources may lag the chain.</p>}
  </section>;
}
