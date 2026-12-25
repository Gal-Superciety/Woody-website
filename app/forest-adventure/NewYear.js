'use client';
import {sampleFrame} from '../lib/forestChecks.mjs';
import {useEffect,useState} from 'react';

const url='/api/forest/new-year';
const rewards=['3 EGLD + 50,000 WOODY','2 EGLD + 30,000 WOODY','1 EGLD + 20,000 WOODY'];
const notify=detail=>window.dispatchEvent(new CustomEvent('ny-result',{detail}));
async function post(data){
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const value=await r.json();
 if(!r.ok)throw Error(value.error||'Try again');
 return value;
}
export function sampleRun(ticket,inputs){
 if(sampleFrame(inputs.length))void post({...ticket,action:'checkpoint',inputs}).catch(()=>{});
}
export async function submitRun(ticket,inputs){
 const data={...ticket,action:'finish',inputs};
 notify({text:'Verifying your run…',busy:true});
 try{
  const {score}=await post(data);
  notify({text:'Recorded · +'+score.toLocaleString()+' contest points'});
 }catch(e){notify({text:e.message+' · Result not confirmed',data});}
}

async function sign(wallet){
 const {WalletConnectV2Provider}=await import('@multiversx/sdk-wallet-connect-provider');
 const provider=new WalletConnectV2Provider({onClientLogin(){},onClientLogout(){},onClientEvent(){}},
  process.env.NEXT_PUBLIC_MULTIVERSX_CHAIN_ID||'1','wss://relay.walletconnect.com',process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID);
 await provider.init();
 if(!provider.isConnected()||await provider.getAddress()!==wallet)throw Error('Reconnect with xPortal first');
 const {message}=await post({action:'challenge',wallet});
 const signed=await provider.signMessage({data:new TextEncoder().encode(message)});
 const signature=Array.from(signed.signature,x=>x.toString(16).padStart(2,'0')).join('');
 return (await post({action:'verify',wallet,signature})).key;
}

export default function NewYear({wallet,level,mode,start}){
 const [board,setBoard]=useState(null),[offline,setOffline]=useState(false);
 const [clock,setClock]=useState(0),[busy,setBusy]=useState(false),[result,setResult]=useState({});
 useEffect(()=>{
  let live=true,delta=0;
  async function load(){
   try{
    const r=await fetch(url,{cache:'no-store'});
    if(!r.ok)throw Error();
    const b=await r.json();
    if(live){delta=b.now-Date.now();setBoard(b);setClock(b.now);setOffline(false);}
   }catch{if(live)setOffline(true);}
  }
  const receive=e=>{setResult(e.detail);if(!e.detail.busy)void load();};
  void load();
  const poll=setInterval(load,30000),timer=setInterval(()=>setClock(Date.now()+delta),1000);
  window.addEventListener('ny-result',receive);
  return()=>{live=false;clearInterval(timer);clearInterval(poll);window.removeEventListener('ny-result',receive);};
 },[]);
 if(mode==='playing'||mode==='paused')return null;
 const begin=Date.parse(board?.open),end=Date.parse(board?.close);
 const upcoming=clock<begin,closed=clock>=end;
 const seconds=Math.max(0,Math.ceil(((upcoming?begin:end)-clock)/1000));
 const rows=board?.rows||[];
 async function join(){
  setBusy(true);
  try{
   const name='woody-ny27-'+wallet;
   let key=sessionStorage.getItem(name);
   if(!key){
    setResult({text:'Approve the free sign-in message in xPortal. No transfer.'});
    key=await sign(wallet);
    sessionStorage.setItem(name,key);
   }
   const {ticket}=await post({wallet,level,key,action:'start'});
   setResult({});
   start(level,{wallet,key,ticket});
  }catch(e){
   if(e.message==='Sign again')sessionStorage.removeItem('woody-ny27-'+wallet);
   setResult({text:e.message+' · Contest run did not start. Retry or reconnect xPortal.'});
  }finally{setBusy(false);}
 }
 return <section aria-label="New Year Challenge" style={{margin:'14px auto',padding:'18px',border:'1px solid #6c9079',borderRadius:20,color:'#effaf3',background:'radial-gradient(ellipse at top right,#295840,transparent 65%),#0a211d'}}>
  <div style={{fontWeight:800,fontSize:12,color:'#fcd77d',letterSpacing:2}}>✦ FOREST ADVENTURE · 2027</div>
  <h2 style={{fontWeight:900,fontSize:'clamp(22px,4vw,36px)'}}>New Year Challenge</h2>
  <p>25 Dec 2026, 00:00 – 1 Jan 2027, 21:00 UTC</p>
  <strong style={{color:'#aef5bd',fontVariantNumeric:'tabular-nums'}}>{offline?'Standings unavailable · retrying':!board?'Loading…':closed?'Closed · results subject to review':(upcoming?'Starts in ':'Ends in ')+Math.floor(seconds/86400)+'d '+[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')}</strong>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,200px),1fr))',gap:8,margin:'12px 0'}}>
   {rewards.map((r,i)=><div key={r} style={{padding:12,borderRadius:12,background:'#051911a6',borderTop:'3px solid '+['#ffcc65','#c7d7e8','#e0a37a'][i]}}>
    <strong>#{i+1} {rows[i]?.username||'—'}</strong> {rows[i]&&<span> · {rows[i].points.toLocaleString()} pts</span>}
    <div style={{fontSize:14,color:'#ffdf99'}}>{r}</div>
   </div>)}
  </div>
  {board&&!closed&&wallet&&<button disabled={busy||upcoming||mode!=='ready'||result.busy||!!result.data} onClick={join}
   style={{padding:'12px 18px',borderRadius:14,fontWeight:800,background:'#c5f681',color:'#11281e',opacity:busy||upcoming||mode!=='ready'?.55:1}}>
   {busy?'Connecting…':mode==='ready'?'Start contest run · Chapter '+level:'Return to chapter select to compete'}</button>}
  {!wallet&&!closed&&<p>Connect xPortal and enter the forest to compete.</p>}
  {result.text&&<p role="status">{result.text}</p>}
  {result.data&&<><button onClick={()=>submitRun(result.data,result.data.inputs)}>Retry upload</button> · <button onClick={()=>setResult({})}>Discard pending run</button></>}
  <p style={{marginTop:8,fontSize:14}}>Only “Start contest run” counts. Choose your chapter at Base Camp. Regular play stays separate.</p>
  <details style={{marginTop:10}}><summary style={{cursor:'pointer'}}>Contest rules & standings · Top 100</summary>
   <p>Free entry. One person, one wallet. Sign an xPortal message to enter. No purchase or transfer. Your game name and points appear publicly. We record controls during each run and verify the final replay. Scores remain provisional until review.</p>
   <p>Unlimited main chapter runs. Each finished run adds its verified score, win or loss. No demo, bonus, Skybridge or prior points. Finish and submit within 30 minutes and before closing. Starting another contest run replaces an unfinished one.</p>
   <p>At equal totals the earlier final submission wins, then alphabetical username. Bots, scripted play and multiple accounts are disqualified. Provisional results refresh every 30 seconds. Top three prizes paid manually to verified wallets after review.</p>
   {rows.map((r,i)=><p key={r.username}>#{i+1} {r.username} · {r.points.toLocaleString()} pts · {r.runs} runs</p>)}
  </details>
 </section>;
}
