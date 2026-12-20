'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { beats, countGems, HEIGHT, HZ, JUMP, LEFT, medal, newPractice, newRun, packTrace, PRACTICE_STAGES, RECORD, replay, RIGHT, routeProgress, shouldRefreshHud, step, stepPractice, timeText, totalTicks, WIDTH } from './trial.mjs';
import { renderTrial } from './scene.mjs';
import styles from './skybridge.module.css';

const KEYS={ArrowLeft:LEFT, KeyA:LEFT, ArrowRight:RIGHT, KeyD:RIGHT, ArrowUp:JUMP, KeyW:JUMP, Space:JUMP};
function snapshot(s) { return { ...s }; }

export default function Skybridge() {
  const canvas=useRef(null), stage=useRef(null), state=useRef(null), events=useRef([]), input=useRef({keys:new Map(),pointers:new Map()});
  const shownHud=useRef(null);
  const phase=useRef('ready'), bestRef=useRef(null), ghost=useRef(null), last=useRef(0), residual=useRef(0);
  const [mode,setMode]=useState('ready'), [hud,setHud]=useState(newRun), [best,setBest]=useState(null), [newBest,setNewBest]=useState(false);
  const setPhase=next=>{ phase.current=next; setMode(next); };
  function showHud(s) { shownHud.current=snapshot(s); setHud(shownHud.current); }
  function clearInput() {input.current.keys.clear(); input.current.pointers.clear();}
  function start(practiceStage = null) {
    clearInput(); state.current=practiceStage===null?newRun():newPractice(practiceStage);
    events.current=[]; ghost.current=practiceStage===null?(bestRef.current?.path??null):null;
    last.current=0; residual.current=0; showHud(state.current); setNewBest(false); setPhase('running');
    stage.current?.focus({preventScroll:true});
  }
  function toggle() {
    if(phase.current!=='running'&&phase.current!=='paused')return;
    if(phase.current==='running'){clearInput();showHud(state.current);setPhase('paused');}
    else { last.current=0; residual.current=0; setPhase('running'); stage.current?.focus({preventScroll:true}); }
  }
  useEffect(()=>{
    try {
      const prior=replay(localStorage.getItem(RECORD),true);
      if(prior){bestRef.current=prior;setBest(prior.state);}
    }catch{}
    state.current=newRun();
    let raf=0, renderedState=null, renderedTick=-1;
    function frame(ts){
      const s=state.current;
      if(phase.current==='running'){
        if(!last.current)last.current=ts;
        const gap=ts-last.current;
        if(gap>250){pauseIfRunning();last.current=0;residual.current=0;}
        else residual.current+=gap;
        last.current=ts;
        let mask=0;
        for(const v of input.current.keys.values())mask|=v;
        for(const v of input.current.pointers.values())mask|=v;
        while(residual.current>=1000/HZ&&s.status==='running'){
          residual.current-=1000/HZ;
          if(Number.isInteger(s.practiceStage))stepPractice(s,mask);
          else {events.current.push(mask); step(s,mask);}
        }
        if(shouldRefreshHud(s,shownHud.current))showHud(s);
        if(s.status!=='running'){
          clearInput(); setPhase(s.status);
          if(beats(s,bestRef.current?.state)){
            const trace=packTrace(events.current), checked=replay(trace,true);
            if(checked){
              bestRef.current=checked; setBest(checked.state); setNewBest(true);
              try{localStorage.setItem(RECORD,trace);}catch{}
            }
          }
        }
      }
      if(canvas.current&&(s!==renderedState||s.ticks!==renderedTick)){
        renderTrial(canvas.current,s,ghost.current);
        renderedState=s; renderedTick=s.ticks;
      }
      raf=requestAnimationFrame(frame);
    }
    function keyup(e){input.current.keys.delete(e.code);}
    function pauseIfRunning(){
      clearInput();
      if(phase.current==='running'){showHud(state.current);setPhase('paused');}
    }
    function onVisibility(){if(document.hidden)pauseIfRunning();}
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('blur',pauseIfRunning); window.addEventListener('keyup',keyup);
    raf=requestAnimationFrame(frame);
    return()=>{
      cancelAnimationFrame(raf); window.removeEventListener('blur',pauseIfRunning);
      window.removeEventListener('keyup',keyup); document.removeEventListener('visibilitychange',onVisibility);
    };
  },[]);
  const keydown=e=>{
    if(e.code==='Escape'&&(phase.current==='running'||phase.current==='paused')){e.preventDefault();toggle();return;}
    if(!KEYS[e.code]||phase.current!=='running'||e.target.tagName==='BUTTON')return;
    e.preventDefault(); input.current.keys.set(e.code,KEYS[e.code]);
  };
  const button=(label,icon,value)=><button type="button" className={styles.control} aria-label={label} disabled={mode!=='running'}
    onPointerDown={e=>{ e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); input.current.pointers.set(e.pointerId,value); }}
    onPointerUp={e=>input.current.pointers.delete(e.pointerId)} onPointerCancel={e=>input.current.pointers.delete(e.pointerId)}
    onLostPointerCapture={e=>input.current.pointers.delete(e.pointerId)}>{icon}<small>{label}</small></button>;
  const practice = Number.isInteger(hud.practiceStage);
  const completedPractice = mode==='practice-finished';
  const nextPractice = completedPractice && hud.practiceStage+1 < PRACTICE_STAGES.length;
  const pausedOrRunning = mode==='running'||mode==='paused';
  const startPractice = index => {start(index);stage.current?.scrollIntoView({block:'start'});};
  return <main className={styles.page}>
    <div className={styles.shell}>
      <nav className={styles.nav} aria-label="Game navigation"><Link href="/arcade">← Arcade</Link><Link href="/forest-adventure#forest-chapters">Forest chapters ↗</Link></nav>
      <header className={styles.hero}>
        <p>FOREST ADVENTURE / LEVEL 00 PROLOGUE</p><h1>Skybridge <em>Trials</em></h1>
        <div>Warm up for Forest Adventure, then chase your best time whenever you want.</div>
      </header>
      <section ref={stage} className={styles.cabinet} tabIndex={0} aria-label="Skybridge play area" onKeyDown={keydown}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))input.current.keys.clear();}}>
        <div className={styles.hud}>
          <div><small>{practice?'PRACTICE TIME':'TRIAL TIME'}</small><strong>{timeText(totalTicks(hud))}</strong></div>
          <div><small>CRYSTALS</small><strong>{countGems(hud.gems)}{practice?'':' / 12'}</strong></div>
          <div><small>{practice?'PRACTICE SECTION':'CHECKPOINT'}</small><strong>{practice?hud.practiceStage+1:hud.gate} / {practice?4:3}</strong></div>
        </div>
        <div className={styles.screen}>
          <canvas ref={canvas} width={WIDTH*2} height={HEIGHT*2} aria-label="Forest skybridge course" />
          {mode!=='running'&&<div className={styles.overlay}>
            <p className={styles.eyebrow}>{completedPractice?'PRACTICE COMPLETE':mode==='finished' ? newBest ? 'NEW PERSONAL RECORD' : 'RUN COMPLETE' : mode==='timeout'?'TIME LIMIT REACHED':mode==='paused'?'TRIAL PAUSED':'FREE TO PLAY · NO WALLET'}</p>
            <h2>{completedPractice?PRACTICE_STAGES[hud.practiceStage].name:mode==='finished' ? `${medal(hud)} finish` : mode==='timeout'?'Try another run':mode==='paused'?'Take a breath':'Race the canopy'}</h2>
            <p>{completedPractice?'Practice rounds do not change your record.':mode==='finished'? `${timeText(totalTicks(hud))} · ${countGems(hud.gems)}/12 crystals · +${hud.falls*2}s from falls` : mode==='timeout'?(practice?'Reach the next checkpoint or finish line within one minute.':'Reach the flag before one minute of course time.'):mode==='paused'?'Your timer is stopped.':'Three checkpoints. One finish line.'}</p>
            <div className={styles.resultActions}>
            <button type="button" className={styles.primary} onClick={()=>{
              if(mode==='paused')toggle();
              else if(nextPractice)start(hud.practiceStage+1);
              else if(practice&&!completedPractice)start(hud.practiceStage);
              else start();
            }}>{mode==='paused'?'Resume':mode==='ready'?'Start trial':nextPractice?'Next section':completedPractice?'Run full trial':practice?'Retry section':'Race again'} ↗</button>
              {mode==='finished'&&<Link href="/forest-adventure#forest-chapters" className={styles.nextChapter}>Continue to Forest ↗</Link>}
            </div>
          </div>}
        </div>
        <div className={styles.controls}>
          <div>{button('Left','◀',LEFT)}{button('Right','▶',RIGHT)}</div>
          <button type="button" className={styles.pause} onClick={toggle} disabled={mode!=='running'&&mode!=='paused'}>{mode==='paused'?'Resume':'Pause'}</button>
          {button('Jump','▲',JUMP)}
        </div>
        <div className={styles.meter} role="progressbar" aria-label={practice?"Practice section progress":"Course progress"} aria-valuenow={routeProgress(hud)}><span style={{width:`${routeProgress(hud)}%`}}/></div>
      </section>
      <section className={styles.practice} aria-labelledby="skybridge-practice">
        <h2 id="skybridge-practice">Practice the route</h2>
        <p>Learn one section at a time before you race the full course. Practice never changes your personal record.</p>
        <div className={styles.practiceGrid}>
          {PRACTICE_STAGES.map((s,i)=><button type="button" key={s.name} disabled={pausedOrRunning} onClick={()=>startPractice(i)}>
            <span>SECTION {i+1}</span><strong>{s.name}</strong><small>{s.focus}</small>
          </button>)}
        </div>
      </section>
      <div className={styles.details}>
        <section><h2>Personal record</h2><strong>{best?timeText(totalTicks(best)):'No completed run yet'}</strong><p>{best?'Your best route replays as a blue ghost on the next attempt.':'Finish a run to unlock your ghost. Records stay on this device.'}</p></section>
        <section><h2>How to play</h2><p>Use ← / → and Space, or hold the touch arrows and tap Jump. Falling costs 2 seconds and returns you to the last checkpoint. Crystals break ties.</p><p>Gold ≤ 14s · Silver ≤ 19s · Bronze ≤ 25s. No entries in the public leaderboard, no real prizes.</p></section>
      </div>
    </div>
  </main>;
}
