'use client';
import {useEffect,useRef,useState} from 'react';
import {createGame,stepAdventure,tick} from '../adventureEngine.mjs';
import {renderForest2D} from '../renderer2d.mjs';
import {FOREST_FLOOR} from '../campaign.mjs';

function Playback({run}){
 const ref=useRef(null);
 const [speed,setSpeed]=useState(1);
 const [restart,setRestart]=useState(0);
 useEffect(()=>{
  let frame=0,raf,first;
  const g=createGame(run.chapter),ctx=ref.current.getContext('2d');
  const sprite=new Image();
  sprite.src='/woody-adventure-sprite.svg';
  function paint(now){
   first??=now;
   const until=Math.min(run.inputs.length,Math.floor((now-first)*speed*0.06));
   while(frame<until){
    const n=parseInt(run.inputs[frame++],16);
    g.keys={left:!!(n&1),right:!!(n&2),jump:!!(n&4),shoot:!!(n&8)};
    stepAdventure(g,tick,960,{},()=>{});
   }
   renderForest2D(ctx,{g,cam:g.camera,viewW:960,H:540,WORLD:g.world,FLOOR:FOREST_FLOOR,
    solids:g.solids,clock:g.elapsed,sprite:sprite.naturalWidth?sprite:null});
   if(frame<run.inputs.length)raf=requestAnimationFrame(paint);
  }
  raf=requestAnimationFrame(paint);
  return ()=>cancelAnimationFrame(raf);
 },[run,speed,restart]);
 return <section><p>Capitol {run.chapter} · {run.score} puncte · {run.verified?'Scor reprodus':'Scor diferit'}</p>
 <canvas ref={ref} width={960} height={540} className="w-full rounded-xl"/>
 <button onClick={()=>setRestart(v=>v+1)}>Reia</button> · <button onClick={()=>setSpeed(speed===1?4:1)}>Viteză {speed}×</button></section>;
}
export default function Review(){
 const key=useRef('');
 const [players,setPlayers]=useState(null),[runs,setRuns]=useState([]),[user,setUser]=useState('');
 const [offset,setOffset]=useState(0),[run,setRun]=useState(null),[error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 async function load(params,done){
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/forest/review?'+new URLSearchParams(params),{headers:{Authorization:'Bearer '+key.current},cache:'no-store'});
   if(!r.ok)throw Error(r.status===401?'Cod invalid sau expirat':'Date indisponibile');
   done(await r.json());
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 function show(name,skip=0){
  void load({user:name,offset:skip},rows=>{setRuns(rows);setOffset(skip);setUser(name);setRun(null);});
 }
 const button='rounded-lg bg-emerald-900 p-3 text-left hover:bg-emerald-800';
 return <main className="mx-auto max-w-4xl space-y-4 p-5 text-white">
 <h1 className="text-2xl font-bold">Forest Adventure · Verificare concurs</h1>
 <p>Acces privat. Semnalele indică partide de verificat. Nu dovedesc fraudă.</p>
 {!players?<form onSubmit={e=>{e.preventDefault();key.current=e.currentTarget.elements.code.value.trim();void load({},setPlayers);}}>
 <input name="code" type="password" autoComplete="off" placeholder="Cod temporar" required className="rounded-lg bg-slate-800 p-3"/>
 <button disabled={busy} className={button}>Deschide</button></form>:
 <button className={button} onClick={()=>location.reload()}>Închide sesiunea</button>}
 {error&&<p role="alert">{error}</p>}
 {players&&<fieldset disabled={busy} className="space-y-3">
 {!user?<><p>{players.length} jucători · selectează un nume pentru reluări</p>
 {players.map(p=><button className={button+' block w-full'} key={p.username} onClick={()=>show(p.username)}>
 {p.username} · {p.points} puncte · {p.runs} partide · {p.flagged} semnalate</button>)}</>:
 <><button onClick={()=>{setUser('');setRun(null);}}>← Jucători</button><h2>{user}</h2>
 {run&&<Playback run={run}/>}
 {runs.map(r=><button className={button+' block w-full'} key={r.ticket} onClick={()=>load({ticket:r.ticket},v=>{setRun(v);window.scrollTo(0,0);})}>
 ▶ {r.finished.slice(0,19)} UTC · Cap. {r.chapter} · {r.score} puncte · {r.samples} verificări
 <span className="block text-amber-200">{r.flags.join(' · ')}</span></button>)}
 {offset>0&&<button onClick={()=>show(user,offset-50)}>Înapoi</button>}
 {runs.length===50&&<button onClick={()=>show(user,offset+50)}>Mai multe</button>}</>}
 </fieldset>}
 </main>;
}
