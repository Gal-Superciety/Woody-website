'use client';
import PaidEntry from './PaidEntry';
import {signText} from '../lib/forestSigner.mjs';
import {sampleFrame} from '../lib/forestChecks.mjs';
import {useEffect,useState} from 'react';

const url='/api/forest/new-year';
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
 const {message}=await post({action:'challenge',wallet});
 const signature=await signText(wallet,message);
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
 if(!board?.entry&&!result.text)return <p role="status" className="p-3 text-center text-emerald-200">Free practice · No competitive XP. Ranked entry (1,000 WOODY) is currently unavailable. Do not send tokens.</p>;
 const begin=Date.parse(board?.open),end=Date.parse(board?.close);
 const upcoming=clock<begin,closed=clock>=end;
 const seconds=Math.max(0,Math.ceil(((upcoming?begin:end)-clock)/1000));
 const rows=board?.rows||[];
 async function join(payment){
  setBusy(true);
  try{
   const name='woody-ny27-'+wallet;
   let key=sessionStorage.getItem(name);
   if(!key){
    setResult({text:'Approve the free sign-in message in xPortal. No transfer.'});
    key=await sign(wallet);
    sessionStorage.setItem(name,key);
   }
   if(payment.preflight){
    await post({wallet,key,receiver:board.entry.receiver,proof:payment.proof,action:'preflight'})
    setResult({})
    return true
   }
   const {ticket,chapter}=await post({wallet,level,key,action:'start',...payment});
   setResult({});
   start(chapter,{wallet,key,ticket});return true;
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
  {board&&!closed&&(!board.entry||clock<board.entry.since)?<p>Ranked entries are closed. Free practice remains available.</p>:null}
  {board?.entry&&clock>=board.entry.since&&!closed&&wallet&&<PaidEntry key={wallet} wallet={wallet} config={board.entry} canPay={clock<end-1800000} join={join} busy={busy} ready={!upcoming&&mode==='ready'&&!result.busy&&!result.data}/>}
  {!wallet&&!closed&&<p>Connect xPortal and enter the forest to compete.</p>}
  {result.text&&<p role="status">{result.text}</p>}
  {result.data&&<><button onClick={()=>submitRun(result.data,result.data.inputs)}>Retry upload</button> · <button onClick={()=>setResult({})}>Discard pending run</button></>}
  <p style={{marginTop:8,fontSize:14}}>Only verified ranked runs earn Forest XP. Choose your chapter at Base Camp. Regular play stays separate.</p>
  <section aria-label="Top ten ranked players" style={{marginBlock:16,padding:16,background:'#06241f',borderRadius:14}}>
   <h3 style={{color:'#ffd47e',fontWeight:800}}>Top 10 · Verified XP</h3>
   {!rows.length&&<p>No ranked finishes yet.</p>}
   {rows.slice(0,10).map((r,i)=><div key={r.username} style={{display:'flex',gap:10,paddingBlock:8,borderBottom:'1px solid #ffffff20',fontVariantNumeric:'tabular-nums'}}>
    <span style={{color:['#ffd47e','#dbe7ee','#ffb17a'][i]}}>{i+1}.</span>
    <strong style={{overflowWrap:'anywhere'}}>{r.username}</strong><span style={{marginLeft:'auto'}}>{r.points.toLocaleString()} XP</span>
   </div>)}
   <small>Provisional standings · subject to review</small>
  </section>
  <details style={{marginTop:10}}><summary style={{cursor:'pointer'}}>Contest rules & standings · Top 100</summary>
   <p>Each ranked entry costs 1,000 WOODY plus network fees. One person, one wallet. Your game name and points appear publicly. We record controls during each run and verify the final replay. Scores remain provisional until review.</p>
   <p>One paid ticket per ranked run. Each finished run adds its verified score, win or loss. No demo, bonus, Skybridge or prior points. Finish and submit within 30 minutes and before closing. An active entry blocks another for up to 30 minutes.</p>
   <p>At equal totals the earlier final submission wins, then alphabetical username. Bots, scripted play and multiple accounts are disqualified. Provisional results refresh every 30 seconds.</p>
   {rows.map((r,i)=><p key={r.username}>#{i+1} {r.username} · {r.points.toLocaleString()} pts · {r.runs} runs</p>)}
  </details>
 </section>;
}
