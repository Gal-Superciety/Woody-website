'use client';

import { useEffect, useState } from 'react';
import { DEAD, tokenId, WOODY } from '../lib/woodyProof.mjs';
import styles from './proof.module.css';

const explorer = 'https://explorer.multiversx.com';
const api = 'https://api.multiversx.com';
const gateway = 'https://gateway.multiversx.com';
const checks = [
  ['canFreeze','Freeze individual balances'], ['canWipe','Wipe frozen balances'],
  ['canPause','Pause token transfers'], ['isPaused','Transfers currently paused'],
  ['canUpgrade','Change token properties'], ['canAddSpecialRoles','Assign special roles'],
  ['canChangeOwner','Transfer token management'],
];
const errors = {
  invalid_id: 'Paste the full token ID, including its six-character suffix. Example: WOODY-5f9d9c.',
  not_found: 'No token with this ID was found. Check the suffix and try again.',
  not_fungible: 'This version supports fungible ESDT tokens, not NFTs or collections.',
  source_unavailable: 'The MultiversX source did not respond. Try again shortly.',
};
const Flag = ({value}) => <strong className={value === true ? styles.attention : styles.neutral}>{value === null ? 'Unknown' : value ? 'Yes' : 'No'}</strong>;
const amount = (value) => {
  if (value === null) return 'Unknown';
  const [whole, fraction] = value.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '');
};
const utc = value => new Date(value).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const pairName = quote => 'WOODY / ' + quote.split('-')[0];
const account = addr => explorer + '/accounts/' + addr;
const tokenLink = id => explorer + '/tokens/' + id;
const deadSource = id => gateway + '/address/' + DEAD + '/esdt/' + id;
const usd = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
function Evidence({href, children}) {
  return <a className={styles.evidence} href={href} target="_blank" rel="noopener noreferrer">{children} <span aria-hidden="true">↗</span></a>;
}

export default function ProofClient({initialToken}) {
  const [input, setInput] = useState(initialToken);
  const [query, setQuery] = useState({ value: initialToken });
  const [report, setReport] = useState(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [copy,setCopy] = useState('');
  useEffect(() => {
    const back = () => {
      const value = new URLSearchParams(location.search).get('token') || WOODY;
      setInput(value); setReport(null); setLoading(true); setError(''); setCopy(''); setQuery({value});
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    const id = tokenId(query.value);
    const controller = new AbortController();
    let active = true;
    if (!id) {
      setError(errors.invalid_id); setLoading(false);
      return;
    }
    const timer = setTimeout(() => controller.abort(), 19500);
    fetch('/api/woody-proof?token=' + encodeURIComponent(id), {signal: controller.signal})
      .then(async r => {
        const payload = await r.json();
        if (!r.ok || payload.id !== id) throw new Error(errors[payload.error] || errors.source_unavailable);
        if (active) setReport(payload);
      })
      .catch(e => { if (active) setError(e.name === 'AbortError' || e instanceof TypeError || e instanceof SyntaxError ? errors.source_unavailable : e.message); })
      .finally(() => { clearTimeout(timer); if (active) setLoading(false); });
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  },[query]);
  function search(value) {
    const id = tokenId(value);
    setError(''); setCopy(''); setReport(null); setLoading(true);
    if (id) {
      const path = '/proof?token=' + encodeURIComponent(id);
      if (location.pathname + location.search !== path) history.pushState(null, '', path);
      setInput(id);
    }
    setQuery({ value });
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(location.origin + '/proof?token=' + report.id);
      setCopy('Link copied.');
    } catch { setCopy('Copy the link from the address bar.'); }
  }

  return <main className={styles.shell}>
    <header className={styles.hero}>
      <p className={styles.kicker}>WOODY LABS <span/> MULTIVERSX MAINNET</p>
      <h1>WOODY <em>Proof</em></h1>
      <p>Know what the chain says. Check who can change a token, where it trades and which claims have on-chain evidence.</p>
      <form className={styles.search} onSubmit={e=>{e.preventDefault();search(input);}}>
        <label htmlFor="proof-token">Full token ID</label>
        <div>
          <input id="proof-token" value={input} onChange={e=>setInput(e.target.value)} maxLength={40} spellCheck={false} autoComplete="off" placeholder={WOODY}/>
          <button type="submit">Check token <span aria-hidden="true">↗</span></button>
        </div>
      </form>
      <div className={styles.chips}>
        <button type="button" onClick={()=>search(WOODY)}>Try WOODY</button>
        <button type="button" onClick={()=>search('MEX-455c57')}>Try MEX</button>
        <span>No wallet or signature needed</span>
      </div>
    </header>
    {loading && <p className={styles.notice} role="status">Reading public sources…</p>}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {!loading && !error && report && <>
      <section className={styles.identity} aria-label="Token identity">
        <div><p className={styles.kicker}>01 / TOKEN IDENTITY</p><h2>{report.name}</h2><code>{report.id}</code>
          <p>Report generated <time dateTime={report.checkedAt}>{utc(report.checkedAt)}</time>. Indexed sources may lag the chain.</p>
        </div>
        <div className={styles.actions}><Evidence href={tokenLink(report.id)}>View in Explorer</Evidence><button type="button" onClick={share}>Copy report link</button><span role="status">{copy}</span></div>
      </section>
      <div className={styles.grid}>
        <section className={styles.panel}>
          <p className={styles.kicker}>02 / PERMISSIONS</p><h2>Who can change what?</h2>
          <dl className={styles.rows}>{checks.map(([key,label])=><div key={key}><dt>{label}</dt><dd><Flag value={report.flags[key]}/></dd></div>)}
            <div><dt>Addresses with current local mint role</dt><dd>{report.localMint === null ? 'Unknown' : report.localMint.length || 'None reported'}</dd></div>
          </dl>
          {report.localMint?.length > 0 && <details><summary>Show local mint addresses</summary>{report.localMint.slice(0,20).map(addr=><p key={addr}><Evidence href={account(addr)}>{addr}</Evidence></p>)}{report.localMint.length > 20 && <p>More addresses are listed in the role source.</p>}</details>}
          <div className={styles.sources}>
            <Evidence href={api + '/tokens/' + report.id}>Token properties</Evidence>
            <Evidence href={api + '/tokens/' + report.id + '/roles'}>Role data</Evidence>
            {report.owner && <Evidence href={account(report.owner)}>Token manager</Evidence>}
          </div>
          <p className={styles.help}>Current roles can differ from what the manager can assign later. No safety score is inferred.</p>
        </section>
        <section className={styles.panel}>
          <p className={styles.kicker}>03 / SUPPLY EVIDENCE</p><h2>Native burns vs. dead address</h2>
          <dl className={styles.rows}>
            <div><dt>Protocol-recorded burn total</dt><dd>{amount(report.burned)}</dd></div>
            <div><dt>Balance at the MultiversX dead address</dt><dd>{amount(report.dead)}</dd></div>
          </dl>
          <div className={styles.sources}><Evidence href={api + '/tokens/' + report.id}>Burn counter</Evidence><Evidence href={deadSource(report.id)}>Dead-address balance</Evidence></div>
          <p className={styles.help}>A transfer to a dead address does not lower protocol-reported supply. These values refer to the token itself, not the pool’s LP tokens.</p>
        </section>
      </div>
      {report.pools && <section className={styles.panel}>
        <p className={styles.kicker}>04 / WOODY POOL EVIDENCE</p><h2>Liquidity ownership, pool by pool</h2>
        <p className={styles.help}>LP tokens represent a position in a pool. This list covers six tracked pools. It does not interpret locker contracts or prove that remaining LP cannot be moved.</p>
        <div className={styles.pools}>{report.pools.map(pool=><article key={pool.lp}>
          <p className={styles.kicker}>{pool.dex}{pool.pairId && ' · Pair #' + pool.pairId}</p><h3>{pairName(pool.quote)}</h3><code>{pool.lp}</code>
          <dl className={styles.rows}><div><dt>LP sent to dead address (balance)</dt><dd>{amount(pool.dead)}</dd></div><div><dt>Timed lock</dt><dd>Not verified</dd></div></dl>
          {!pool.matched && <p className={styles.help}>Pool/LP identity could not be verified against current source data.</p>}
          <div className={styles.sources}><Evidence href={tokenLink(pool.lp)}>LP token</Evidence><Evidence href={deadSource(pool.lp)}>Dead-address evidence</Evidence><Evidence href={account(pool.address)}>{pool.pairId ? 'Shared router' : 'Pool account'}</Evidence></div>
        </article>)}</div>
        <p className={styles.help}>Routine LP burns can happen during withdrawals and aren’t counted here as permanently protected liquidity.</p>
      </section>}
      <section className={styles.panel}>
        <p className={styles.kicker}>MARKET DIRECTORY / DEX SCREENER</p><h2>Where it trades</h2>
        {report.market === null ? <p className={styles.help}>Market source unavailable.</p> : report.market.length === 0 ? <p className={styles.help}>No pairs returned by this source. Other pools may exist.</p> : <>
          <p className={styles.help}>Indicative USD liquidity for up to 20 indexed pairs. A listing is not proof of locked liquidity.</p>
          <ul className={styles.list}>{report.market.map(p=><li key={p.dex+':'+p.pair}><div><strong>{p.base.split('-')[0]} / {p.quote.split('-')[0]}</strong><small>{p.dex}</small></div><div>{p.usd === null ? 'Unknown' : usd.format(p.usd)} <Evidence href={'https://dexscreener.com/multiversx/' + p.pair}>Market pair</Evidence></div></li>)}</ul>
        </>}
      </section>
      {report.events && <section className={styles.panel}>
        <p className={styles.kicker}>HISTORY / WOODY ON XEXCHANGE</p><h2>Recent liquidity activity</h2>
        <p className={styles.help}>Up to ten successful, decoded adds or removals across three tracked xExchange pools. This is not a full history and doesn’t cover OneDex. {report.historyCoverage < 6 && 'Some upstream queries were unavailable.'}</p>
        {report.events.length ? <ul className={styles.list}>{report.events.map(e=><li key={e.hash}>
          <div><strong>{e.kind === 'addLiquidity' ? 'Liquidity added' : 'Liquidity removed'}</strong><small>{pairName(e.quote)} · {utc(e.timestamp*1000)}</small></div><Evidence href={explorer+'/transactions/'+e.hash}>View transaction</Evidence>
        </li>)}</ul> : <p className={styles.help}>No matching entries from the available sources.</p>}
      </section>}
      <p className={styles.disclaimer}>WOODY Proof is an evidence viewer, not an audit, endorsement, or investment recommendation.</p>
    </>}
  </main>;
}
