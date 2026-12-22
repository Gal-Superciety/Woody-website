'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DEAD, tokenId, WOODY } from '../lib/woodyProof.mjs';
import { proofSearchTerm, summarizeProof, isHistoricalJex } from '../lib/proofDiscovery.mjs';
import { proofInitialToken, proofReportPath } from '../lib/proofNavigation.mjs';
import styles from './proof.module.css';
import ProofCoverage from './ProofCoverage';
import { analyzeProof } from '../lib/proofAnalysis.mjs';

const explorer = 'https://explorer.multiversx.com';
const api = 'https://api.multiversx.com';
const gateway = 'https://gateway.multiversx.com';
const checks = [
  ['canFreeze','Freeze individual balances'], ['canWipe','Wipe frozen balances'],
  ['canPause','Pause token transfers'], ['isPaused','Transfers currently paused'],
  ['canUpgrade','Change token properties'], ['canAddSpecialRoles','Assign special roles'],
  ['canChangeOwner','Transfer token management'], ['canMint','Mintable property'],
];
const errors = {
  invalid_id: 'Paste the full token ID, including its six-character suffix. Example: WOODY-5f9d9c.',
  not_found: 'No token with this ID was found. Check the suffix and try again.',
  not_fungible: 'This version supports fungible ESDT tokens, not NFTs or collections.',
  source_unavailable: 'The MultiversX source did not respond. Try again shortly.',
};
const Flag = ({value}) => <strong className={value === true ? styles.attention : styles.neutral}>{value === null ? 'Unknown' : value ? 'Yes' : 'No'}</strong>;
const amount = (value) => {
  if (value == null) return 'Unknown';
  const [whole, fraction] = value.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '');
};
const utc = value => new Date(value).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const pairName = quote => 'WOODY / ' + quote.split('-')[0];
const account = addr => explorer + '/accounts/' + addr;
const tokenLink = id => explorer + '/tokens/' + id;
const deadSource = id => gateway + '/address/' + DEAD + '/esdt/' + id;
const usd = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
const smallUsd = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumSignificantDigits:6});
function Evidence({href, children}) {
  return <a className={styles.evidence} href={href} target="_blank" rel="noopener noreferrer">{children} <span aria-hidden="true">↗</span></a>;
}

export default function ProofClient({initialToken,initialInput}) {
  const router = useRouter();
  const [input, setInput] = useState(initialInput);
  const [query, setQuery] = useState({ value: initialToken });
  const [report, setReport] = useState(null);
  const [coverage,setCoverage] = useState(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [copy,setCopy] = useState('');
  const [lookup,setLookup] = useState(null);
  const discovery = useRef(null);
  useEffect(() => () => discovery.current?.abort(), []);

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
  function resetLookup() {
    discovery.current?.abort();
    discovery.current = null;
    setLookup(null);
  }
  async function find(value) {
    if (tokenId(value)) { search(value); return; }
    resetLookup();
    const term = proofSearchTerm(value);
    if (!term) { setLookup({error:'Enter at least two characters from the token name or ticker.'}); return; }
    const controller = new AbortController();
    discovery.current = controller;
    setLookup({loading:true});
    const timer = setTimeout(()=>controller.abort(), 9000);
    try {
      const r = await fetch('/api/woody-proof/search?' + new URLSearchParams({q:term}),{signal:controller.signal});
      const data = await r.json();
      if (!r.ok || !Array.isArray(data.matches)) throw new Error();
      if (discovery.current === controller) setLookup({matches:data.matches,partial:data.partial===true,truncated:data.truncated===true});
    } catch {
      if (discovery.current === controller) setLookup({error:'Token search is temporarily unavailable. Try again, or enter an exact token ID.'});
    } finally { clearTimeout(timer); }
  }
  function search(value) {
    resetLookup();

    const id = proofInitialToken(value);
    const path = proofReportPath(id);
    if (location.pathname + location.search !== path) {
      router.push(path, { scroll: false });
      if (id !== initialToken) return;
    }
    setError(''); setCopy(''); setReport(null); setCoverage(null); setLoading(true);
    setInput(id);
    setQuery({ value: id });
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(location.origin + proofReportPath(report.id));
      setCopy('Link copied.');
    } catch { setCopy('Copy the link from the address bar.'); }
  }

  const overview = report ? summarizeProof(report) : null;
  const analysis = report ? analyzeProof(report,coverage) : null;
  return <main className={styles.shell}>
    <header className={styles.hero}>
      <p className={styles.kicker}>WOODY LABS <span/> MULTIVERSX MAINNET</p>
      <h1>WOODY <em>Proof</em></h1>
      <p>MultiversX Token Scanner. Find a token by name and see its price, liquidity and what its managers can still do.</p>
      <form className={styles.search} onSubmit={e=>{e.preventDefault();find(input);}}>
        <label htmlFor="proof-token">Token name, ticker or ID</label>
        <div>
          <input id="proof-token" value={input} onChange={e=>{resetLookup();setInput(e.target.value);}} maxLength={56} spellCheck={false} autoComplete="off" placeholder="e.g. WOODY, MEX or WOODY-5f9d9c"/>
          <button type="submit">Find token <span aria-hidden="true">↗</span></button>
        </div>
      </form>
      {lookup && <div className={styles.matches} aria-label="Token search results">
        {lookup.loading && <p role="status">Finding matching tokens…</p>}
        {lookup.error && <p role="alert">{lookup.error}</p>}
        {lookup.matches && <>
          <p role="status">{lookup.matches.length ? 'Select the exact token you want to scan:' : lookup.partial ? 'No match in the results checked. Try a more specific name or the full token ID.' : 'No matching project token. LP positions are shown in the underlying token’s liquidity section. You can also enter an exact token ID.'}</p>
          {lookup.matches.length > 0 && (lookup.partial || lookup.truncated) && <p className={styles.help}>More matches may exist. Try a more specific name or the full token ID.</p>}
          {lookup.matches.length > 0 && <p className={styles.help}>Exact name or ticker matches take priority. Identifiable LP tokens are omitted. Names can be reused; check the full token ID.</p>}
          {lookup.matches.length > 0 && <ul>{lookup.matches.map(match=><li key={match.id}>
            <button type="button" onClick={()=>search(match.id)}><strong>{match.name}</strong><code>{match.id}</code><span aria-hidden="true">↗</span></button>
          </li>)}</ul>}
        </>}
      </div>}
      <div className={styles.chips}>
        <button type="button" onClick={()=>search(WOODY)}>Try WOODY</button>
        <button type="button" onClick={()=>search('MEX-455c57')}>Try MEX</button>
        <span>No wallet or signature needed</span>
      </div>
    </header>
    {!lookup && loading && <p className={styles.notice} role="status">Reading public sources…</p>}
    {!lookup && error && <p className={styles.notice} role="alert">{error}</p>}
    {!lookup && !loading && !error && report && overview && <>
      <section className={styles.identity} aria-label="Token identity">
        <div><p className={styles.kicker}>01 / TOKEN IDENTITY</p><h2>{report.name}</h2><code>{report.id}</code>
          {report.poolTokenEvidence && <p className={styles.attention}>Identified as an LP-style token, not the underlying project token. Evidence: {report.poolTokenEvidence}.</p>}
          <p>Report generated <time dateTime={report.checkedAt}>{utc(report.checkedAt)}</time>. Indexed sources may lag the chain.</p>
        </div>
        <div className={styles.actions}><Evidence href={tokenLink(report.id)}>View in Explorer</Evidence><button type="button" onClick={share}>Copy report link</button><span role="status">{copy}</span></div>
      </section>
      <section className={styles.panel} aria-label="Token summary">
        <p className={styles.kicker}>QUICK READ / WOODY MONITOR</p><h2>{overview.label}</h2>
        <div className={styles.overviewStats}>
          <div><span>Reference price</span><strong>{report.priceUsd == null ? 'Unavailable' : smallUsd.format(report.priceUsd)}</strong></div>
          <div><span>Indexed holders</span><strong>{report.holderCount == null ? 'Unavailable' : report.holderCount.toLocaleString('en-US')}</strong></div>
          <div><span>Largest indexed pool (excludes JEX)</span><strong>{overview.top ? usd.format(overview.top.usd) : 'Unavailable'}</strong></div>
        </div>
        {overview.signals.length > 0 && <ul className={styles.signals}>{overview.signals.map(signal=><li key={signal}>{signal}</li>)}</ul>}
        {overview.controlsIncomplete && <p className={styles.help}>Some permission or mint-role checks did not return verifiable data.</p>}
        <p className={styles.help}>{overview.pairsCount === null ? 'Market data unavailable.' : overview.pairsCount === 0 ? 'No pairs found in the index. Other pools may exist.' : overview.pricedCount + ' of ' + overview.pairsCount + ' displayed pools returned estimated liquidity.'} A large pool does not prove its liquidity is locked. No rating or buy/sell recommendation.</p>
        <div className={styles.sources}><Evidence href={api + '/tokens/' + report.id}>Price and holder source</Evidence><a className={styles.evidence} href="#proof-markets">View pool details ↓</a></div>
      </section>
      <section className={styles.panel} aria-label="Token analysis">
        <p className={styles.kicker}>WOODY MONITOR / EVIDENCE-BASED ANALYSIS</p><h2>What the evidence means</h2>
        <p className={styles.help}>Interpretation of the public evidence for this exact token ID. Review signals are not a safety score or recommendation.</p>
        {report.poolTokenEvidence && <p className={styles.attention}>This ID resembles a pool receipt. Its distribution and management are not equivalent to the underlying project token.</p>}
        <div className={styles.analysisGrid}>{[['Management & supply',analysis.management],['Holder concentration',analysis.concentration],['Liquidity & execution',analysis.liquidity]].map(([label,card])=><article key={label}>
          <p className={styles.kicker}>{label}</p><h3>{card.heading}</h3>
          <ul>{card.findings.map(f=><li key={f}>{f}</li>)}</ul><p className={styles.analysisNext}><strong>Next check:</strong> {card.next}</p>
        </article>)}</div>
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
            <div><dt>Reported supply</dt><dd>{amount(report.supply)}</dd></div>
            <div><dt>Protocol-recorded burn total</dt><dd>{amount(report.burned)}</dd></div>
            <div><dt>Balance at the MultiversX dead address</dt><dd>{amount(report.dead)}</dd></div>
          </dl>
          <div className={styles.sources}><Evidence href={api + '/tokens/' + report.id}>Burn counter</Evidence><Evidence href={deadSource(report.id)}>Dead-address balance</Evidence></div>
          <p className={styles.help}>A transfer to a dead address does not lower protocol-reported supply. These values refer to the token itself, not the pool’s LP tokens.</p>
        </section>
      </div>
      <section className={styles.panel} aria-label="Holder distribution">
        <p className={styles.kicker}>HOLDER DISTRIBUTION</p><h2>Largest indexed balances</h2>
        <p className={styles.help}>Up to ten public addresses, including pool contracts and the dead address. An address is not proof of an individual owner or control over the tokens.</p>
        {report.largestBalances == null ? <p>Holder balances unavailable.</p> : report.largestBalances.length === 0 ? <p>No accounts returned by the source.</p> :
          <ul className={styles.list}>{report.largestBalances.map(row=><li key={row.address}>
            <div><strong>{amount(row.balance)}</strong><small>{row.kind}</small></div>
            <Evidence href={account(row.address)}>{row.address.slice(0,9)}…{row.address.slice(-6)}</Evidence>
          </li>)}</ul>}
        <Evidence href={api + '/tokens/' + report.id + '/accounts?size=10'}>Indexed account balances</Evidence>
      </section>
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
      <ProofCoverage key={report.id} id={report.id} onResult={setCoverage} />
      <section id="proof-markets" className={styles.panel}>
        <p className={styles.kicker}>MARKET DIRECTORY / DEX SCREENER</p><h2>Indexed pool listings</h2>
        {report.market === null ? <p className={styles.help}>Market source unavailable.</p> : report.market.length === 0 ? <p className={styles.help}>No pairs returned by this source. Other pools may exist.</p> : <>
          <p className={styles.help}>Indicative USD liquidity for up to 20 indexed pairs. Listings may include inactive or withdrawal-only pools. A listing is not proof of locked liquidity.</p>
          <ul className={styles.list}>{report.market.map(p=><li key={p.dex+':'+p.pair}><div><strong>{p.base.split('-')[0]} / {p.quote.split('-')[0]}</strong><small>{p.dex}</small></div><div>{isHistoricalJex(p.dex) ? 'Historical listing' : p.usd === null ? 'Unknown' : usd.format(p.usd)} <Evidence href={'https://dexscreener.com/multiversx/' + p.pair}>Market pair</Evidence></div></li>)}</ul>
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
