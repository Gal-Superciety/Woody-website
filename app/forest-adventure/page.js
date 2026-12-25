'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createForestAudio } from './audio';
import { formatElapsedTime, runDurationMs } from './runTime.mjs';
import { renderForest2D } from './renderer2d.mjs';
import { forestViewport } from './renderBudget.mjs';
import { FOREST_CHAPTER_COUNT, FOREST_SHADOW_BOSS_CHAPTER } from '../lib/forestCampaignLimits.mjs';
import { CAMPAIGN as LEVELS, FOREST_FLOOR as FLOOR, bonusMedal, coinRushConfig, stepCoinRush } from './campaign.mjs';
import {solids,START,createGame,stepAdventure,tick,mask} from './adventureEngine.mjs';
import NewYear,{submitRun,sampleRun} from './NewYear';
import Leaderboard from './Leaderboard';
import ForestPlayerGate from './ForestPlayerGate';
import SkybridgeChapter from './SkybridgeChapter';
import './forest-arcade.css';
import {
 EMPTY_FOREST_PROGRESS, cacheForestDeviceProgress, enqueueForestRun, flushForestRuns,
 importUnclaimedForestLegacy, mergeForestRecords, readForestDeviceProgress,
 readUnclaimedForestLegacy, restoreForestDeviceProgress,
} from '../lib/forestPersistence.mjs';

const W = 960, H = 540, WORLD = 7900;
const ROUND_SECONDS=LEVELS[0].seconds;
const EMPTY_KEYS=()=>({left:false,right:false,jump:false,shoot:false});
const clockText=value=>Math.floor(value/60)+':'+String(value%60).padStart(2,'0');
const initialHud=(seconds=ROUND_SECONDS)=>({score:0,lives:3,progress:0,boost:0,ammo:0,remaining:seconds,notice:''});
const ICONS={
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',jump:'M5 15l7-7 7 7M12 8v12',
 fire:'M12 22c-4 0-7-3-7-7 0-3 2-5 4-7 0 2 1 3 2 3 1-3 3-5 3-8 3 3 5 7 5 11 0 5-3 8-7 8Z',
 sound:'M3 9v6h4l5 4V5L7 9H3ZM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10',
 mute:'M3 9v6h4l5 4V5L7 9H3Zm13 1 5 5m0-5-5 5',
 fullscreen:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
 pause:'M9 5v14m6-14v14',play:'m8 5 12 7-12 7V5Z',
 lock:'M6 10V8a6 6 0 0 1 12 0v2m-13 0h14v11H5z',
 clock:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
 heart:'M12 20S3 14 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 14 12 20 12 20Z',
 star:'m12 3 2.4 5.7 6.1.5-4.7 4 1.4 6-5.2-3.2-5.2 3.2 1.4-6-4.7-4 6.1-.5L12 3Z',
};
function Icon({name}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]}/></svg>;}

function createCoinRush(level){
 const data=coinRushConfig(level);
 return {...data,level,art:'bonus',bonus:true,waterGaps:[],checkpointXs:[],config:{start:0,end:data.world,seconds:data.seconds},
  player:{...START,x:48,ground:true},keys:EMPTY_KEYS(),camera:0,elapsed:0,remaining:data.seconds,score:0,lives:3,particles:[],paused:false,ended:false};
}
export default function ForestAdventure(){
 const canvas=useRef(null),game=useRef(null),sprite=useRef(null),smallDragonSprite=useRef(null),guardianDragonSprite=useRef(null),raf=useRef(null),arcade=useRef(null),audio=useRef(null);
 const chapterHeading=useRef(null);
 const restorePointerFocus=(button)=>{
   const g=game.current;
   if(button&&g&&!g.ended&&!g.paused&&(document.activeElement===button||document.activeElement===document.body)){
     canvas.current?.focus({preventScroll:true});
   }
 };
 const [soundOn,setSoundOn]=useState(true);
 const [profileReady,setProfileReady]=useState(false);
 const [demo,setDemo]=useState(false);
 const canPlay=demo||profileReady;
 const [playerName,setPlayerName]=useState('');
 const [playerWallet,setPlayerWallet]=useState('');
 const [syncStatus,setSyncStatus]=useState('loading');
 const toggleSound=e=>{
   const next=!soundOn;setSoundOn(next);audio.current?.setEnabled(next);
   const g=game.current;
   if(next&&g&&!g.ended&&!g.paused)audio.current?.start(g.level);
   try{localStorage.setItem('woody:forest:sound',next?'on':'off');}catch{}
   restorePointerFocus(e.detail>0?e.currentTarget:null);
 };
 useEffect(()=>{
   audio.current=createForestAudio();
   try{if(localStorage.getItem('woody:forest:sound')==='off'){audio.current.setEnabled(false);setSoundOn(false);}}catch{}
   return()=>{audio.current?.dispose();audio.current=null;};
 },[]);
 const [fullScreen,setFullScreen]=useState(false);
 const [screenHint,setScreenHint]=useState('');
 const enterFullscreen=async e=>{
   const pointerButton=e.detail>0?e.currentTarget:null;
   setScreenHint('');
   try{
     if(!document.fullscreenElement){
       if(!arcade.current?.requestFullscreen){setScreenHint('Full screen is unavailable in this browser. Rotate your phone for a wider view.');return;}
       await arcade.current.requestFullscreen();try{await screen.orientation?.lock?.('landscape');}catch{}
     }else await document.exitFullscreen?.();
   }catch{setScreenHint('Full screen is unavailable in this browser. You can still play here.');}
   finally{restorePointerFocus(pointerButton);}
 };
 useEffect(()=>{
   const onChange=()=>setFullScreen(Boolean(document.fullscreenElement));
   document.addEventListener('fullscreenchange',onChange);
   return()=>document.removeEventListener('fullscreenchange',onChange);
 },[]);
 const [selectedLevel,setSelectedLevel]=useState(1);
 const [progress,setProgress]=useState(EMPTY_FOREST_PROGRESS);
 const progressRef=useRef(EMPTY_FOREST_PROGRESS);
 const walletRef=useRef('');
 const [hasLegacy,setHasLegacy]=useState(false);
 const [legacyStatus,setLegacyStatus]=useState('idle');
 const best=progress.best_score,unlocked=progress.unlocked_level;
 const records={times:progress.best_times,bossWins:progress.boss_wins};
 const [mode,setMode]=useState('ready'),[hud,setHud]=useState(()=>initialHud());
 const applyProgress=useCallback((wallet,incoming)=>{
   if(!incoming||wallet!==walletRef.current)return;
   const next=cacheForestDeviceProgress(localStorage,wallet,mergeForestRecords(progressRef.current,incoming));
   progressRef.current=next;
   setProgress(next);
 },[]);
 const saveResult=useCallback(async run=>{
   try{
     enqueueForestRun(localStorage,run);
     setSyncStatus('saving');
     const saved=await flushForestRuns(localStorage,run.wallet);
     applyProgress(run.wallet,saved);
     if(walletRef.current===run.wallet)setSyncStatus('saved');
     window.dispatchEvent(new Event('woody:forest-run-saved'));
   }catch{
     if(walletRef.current===run.wallet)setSyncStatus('pending');
   }
 },[applyProgress]);
 const importLegacy=async()=>{
   if(!playerWallet||legacyStatus==='loading')return;
   const wallet=playerWallet;
   setLegacyStatus('loading');
   try{
     const imported=await importUnclaimedForestLegacy(localStorage,wallet);
     applyProgress(wallet,imported);
     if(walletRef.current===wallet){setHasLegacy(false);setLegacyStatus('idle');}
   }catch{
     if(walletRef.current===wallet)setLegacyStatus('failed');
   }
 };
 useEffect(()=>{
   if(!profileReady||!playerWallet)return;
   let mounted=true;
   let fetching=false;
   const restore=async()=>{
     if(fetching)return;
     fetching=true;
     setSyncStatus('loading');
     try{
       const result=await restoreForestDeviceProgress(localStorage,playerWallet);
       if(mounted){
         applyProgress(playerWallet,result.progress);
         setSyncStatus(result.pending?'pending':'ready');
         if(!result.pending)window.dispatchEvent(new Event('woody:forest-run-saved'));
       }
     }catch{if(mounted)setSyncStatus('pending');}
     finally{fetching=false;}
   };
   void restore();
   window.addEventListener('online',restore);
   return()=>{mounted=false;window.removeEventListener('online',restore);};
 },[profileReady,playerWallet,applyProgress]);
 useEffect(()=>{
   if(!profileReady||!playerWallet)return;
   const heartbeat=()=>{
     if(document.visibilityState==='hidden')return;
     void fetch('/api/forest/progress',{
       method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({action:'heartbeat',wallet:playerWallet,playing:mode==='playing'}),
     }).catch(()=>{});
   };
   heartbeat();
   const timer=setInterval(heartbeat,45_000);
   return()=>clearInterval(timer);
 },[profileReady,playerWallet,mode]);
 const start=useCallback((requestedLevel=selectedLevel,ticket=null)=>{
   const level=demo?1:requestedLevel;
   setSelectedLevel(level);audio.current?.setBoss(false);audio.current?.setChase(false);audio.current?.start(level);game.current=createGame(level);
   if(ticket){Object.assign(game.current,{ticket,inputs:''});requestAnimationFrame(()=>arcade.current?.scrollIntoView({block:'center'}));}
   setHud(initialHud(LEVELS[level-1].seconds));setMode('playing');
   canvas.current?.focus({preventScroll:true});
 },[selectedLevel,demo]);
 const startBonus=()=>{
   const level=game.current?.level||selectedLevel;
   audio.current?.setBoss(false);audio.current?.setChase(false);audio.current?.start(level);
   game.current=createCoinRush(level);setHud(initialHud(game.current.remaining));setMode('playing');
   canvas.current?.focus({preventScroll:true});
 };
 const pause=useCallback(()=>{
   const g=game.current;if(!g||g.ended||g.paused)return;
   g.keys=EMPTY_KEYS();if(!g.ticket)g.player.jumpHeld=false;g.paused=true;audio.current?.stop();setMode('paused');
 },[]);
 const resume=useCallback(()=>{
   const g=game.current;if(!g||g.ended||!g.paused)return;
   g.paused=false;g.keys=EMPTY_KEYS();audio.current?.start(g.level);setMode('playing');
   canvas.current?.focus({preventScroll:true});
 },[]);
 const goToChapters=async()=>{
   const level=game.current?.level||selectedLevel;
   setSelectedLevel(level);setHud(initialHud(LEVELS[level-1].seconds));
   if(document.fullscreenElement===arcade.current){
     try{await document.exitFullscreen();}
     catch{setScreenHint('Exit full screen to return to base camp.');return;}
   }
   game.current=null;audio.current?.stop();setMode('ready');
   chapterHeading.current?.focus();
 };
 const leaveDemo=async()=>{
   if(document.fullscreenElement===arcade.current){
     try{await document.exitFullscreen();}
     catch{setScreenHint('Exit full screen to leave the demo.');return;}
   }
   game.current=null;audio.current?.stop();
   setScreenHint('');setSelectedLevel(1);setHud(initialHud());setMode('ready');setDemo(false);
 };
 const togglePause=()=>game.current?.paused?resume():pause();
 useEffect(()=>{
   const img=new Image();img.src='/woody-adventure-sprite.svg';img.onload=()=>{sprite.current=img;};
   const smallDragon=new Image();smallDragon.src='/forest-dragon-small.svg';smallDragon.onload=()=>{smallDragonSprite.current=smallDragon;};
   const guardianDragon=new Image();guardianDragon.src='/forest-dragon-guardian.svg';guardianDragon.onload=()=>{guardianDragonSprite.current=guardianDragon;};
 },[]);
 useEffect(()=>{
  const key=(e,down)=>{
   const g=game.current;if(!g||g.ended)return;
   // A key can be released on a different element from the one that received it.
   // Filter new presses, never releases: otherwise movement can get stuck.
   if(down&&(e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"])')))return;
   if(down&&!e.repeat&&e.code==='KeyP'){e.preventDefault();if(g.paused)resume();else pause();return;}
   if(g.paused)return;
   if(down&&['ArrowLeft','ArrowRight','ArrowUp','Space','KeyA','KeyD','KeyW','KeyF'].includes(e.code))e.preventDefault();
   if(['ArrowLeft','KeyA'].includes(e.code))g.keys.left=down;
   if(['ArrowRight','KeyD'].includes(e.code))g.keys.right=down;
   if(['ArrowUp','Space','KeyW'].includes(e.code))g.keys.jump=down;
   if(e.code==='KeyF')g.keys.shoot=down;
  };
  const kd=e=>key(e,true),ku=e=>key(e,false);
  const visibility=()=>{if(document.hidden)pause();};
  window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);
  window.addEventListener('blur',pause);document.addEventListener('visibilitychange',visibility);
  return ()=>{
    window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);
    window.removeEventListener('blur',pause);document.removeEventListener('visibilitychange',visibility);
  };
 },[pause,resume]);
 useEffect(()=>{
  if(!canPlay)return;
  const surface=canvas.current,ctx=surface?.getContext('2d');if(!ctx)return;
  const stage=surface.parentElement;
  let alive=true,previous=0,uiClock=0,lastPaint=null;
  let viewport=forestViewport(stage?.clientWidth,stage?.clientHeight,H,W);
  const measure=()=>{viewport=forestViewport(stage?.clientWidth,stage?.clientHeight,H,W);};
  const observer=stage&&typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;
  if(observer)observer.observe(stage);else window.addEventListener('resize',measure);
  const draw=(now)=>{
   if(!alive)return;
   // Resizes affect the viewport and raster, not world physics or jump timing.
   const {logicalWidth:viewW,backingWidth,backingHeight}=viewport;
   const resized=surface.width!==backingWidth||surface.height!==backingHeight;
   if(resized){surface.width=backingWidth;surface.height=backingHeight;}
   const dt=Math.min((now-previous)/1000||0,.035);previous=now;
   const g=game.current;
   if(g?.bonus&&!g.ended&&!g.paused){
    stepCoinRush(g,dt,()=>audio.current?.play('coin'));
    const p=g.player;
    g.camera+=(Math.max(0,Math.min(g.world-viewW,p.x-viewW*.34))-g.camera)*Math.min(1,dt*5);
    g.particles=g.particles.filter(v=>v.life>0);
    for(const v of g.particles){v.x+=v.vx*dt;v.y+=v.vy*dt;v.vy+=250*dt;v.life-=dt;}
    uiClock+=dt;
    if(g.ended||uiClock>.1){
      setHud({score:g.score,lives:3,progress:Math.round(100*g.score/g.coins.length),boost:0,ammo:0,remaining:Math.ceil(g.remaining),notice:''});
      uiClock=0;
    }
    if(g.ended){audio.current?.play('win');audio.current?.stop();setMode('bonus-done');}
   }else if(g&&!g.bonus&&!g.ended&&!g.paused){
    const p=g.player;
    if(g.ticket){
      g.debt=(g.debt||0)+dt;
      while(g.debt>=tick&&!g.ended){
        g.inputs+=mask(g.keys).toString(16);
        sampleRun(g.ticket,g.inputs);
        stepAdventure(g,tick,viewW,audio,setMode);
        g.debt-=tick;
      }
    }else stepAdventure(g,dt,viewW,audio,setMode);
    uiClock+=dt;
    if(g.ended&&playerWallet){
      applyProgress(playerWallet,{
        best_score:g.score,
        unlocked_level:g.won?Math.min(FOREST_CHAPTER_COUNT,g.level+1):1,
        best_times:g.won?{[g.level]:Math.max(1,Math.ceil(g.elapsed))}:{},
        boss_wins:progressRef.current.boss_wins+Number(g.won&&g.level===FOREST_SHADOW_BOSS_CHAPTER),
      });
      if(!g.reported){
        g.reported=true;
        if(g.ticket)void submitRun(g.ticket,g.inputs);
        void saveResult({
          wallet:playerWallet,id:crypto.randomUUID(),level:g.level,score:Math.round(g.score),
          durationMs:runDurationMs(g.elapsed),
          completed:Boolean(g.won),
        });
      }
    }
    if(g.ended||uiClock>.12){setHud({score:g.score,lives:g.lives,progress:g.won?100:Math.max(0,Math.min(100,Math.floor((p.x-g.config.start)/(g.config.end-g.config.start)*100))),boost:p.doubleJump,ammo:p.flame,remaining:Math.ceil(g.remaining),notice:g.elapsed<g.noticeUntil?g.notice:''});uiClock=0;}
   }
   const active=Boolean(g&&!g.ended&&!g.paused);
   const elapsed=g?.elapsed??0;
   const playerImage=sprite.current,smallDragon=smallDragonSprite.current,guardianDragon=guardianDragonSprite.current;
   if(active||resized||!lastPaint||lastPaint.g!==g||lastPaint.elapsed!==elapsed||lastPaint.viewW!==viewW||
       lastPaint.playerImage!==playerImage||lastPaint.smallDragon!==smallDragon||lastPaint.guardianDragon!==guardianDragon){
     ctx.setTransform(backingWidth/viewW,0,0,backingHeight/H,0,0);
     renderForest2D(ctx,{g,cam:g?.camera||0,viewW,H,WORLD:g?.world||WORLD,FLOOR,solids:g?.solids||solids,
       clock:elapsed,sprite:playerImage,smallDragonSprite:smallDragon,guardianDragonSprite:guardianDragon});
     if(!active)lastPaint={g,elapsed,viewW,playerImage,smallDragon,guardianDragon};
     else lastPaint=null;
   }
   raf.current=requestAnimationFrame(draw);
  };
  raf.current=requestAnimationFrame(draw);
  return()=>{alive=false;cancelAnimationFrame(raf.current);observer?.disconnect();window.removeEventListener('resize',measure);};
 },[canPlay,playerWallet,saveResult,applyProgress]);
 const press=(key,down)=>{const g=game.current;if(g&&!g.paused&&!g.ended)g.keys[key]=down;};
 const control=(key,label)=>(
   <button type="button" aria-label={label} disabled={mode!=='playing'||(key==='shoot'&&game.current?.bonus)}
     onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press(key,true);}}
     onPointerUp={()=>press(key,false)} onPointerCancel={()=>press(key,false)} onLostPointerCapture={()=>press(key,false)}
     onKeyDown={e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();press(key,true);}}}
     onKeyUp={e=>{if(e.code==='Space'||e.code==='Enter')press(key,false);}} onBlur={()=>press(key,false)}
     className={'forest-control forest-control--'+key}><Icon name={key==='shoot'?'fire':key}/><span>{label}</span></button>
 );
 if(!canPlay)return <div className="mx-auto max-w-6xl px-2 py-3 md:px-8 md:py-8">
   <NewYear />
   <ForestPlayerGate onTryDemo={()=>setDemo(true)} onReady={profile=>{
     if(!profile?.wallet)return;
     const wallet=profile.wallet;
     walletRef.current=wallet;
     const cached=readForestDeviceProgress(localStorage,wallet);
     progressRef.current=cached;
     setProgress(cached);
     setHasLegacy(Boolean(readUnclaimedForestLegacy(localStorage,wallet)));
     setPlayerWallet(wallet);
     setPlayerName(profile.username||'Explorer');
     setProfileReady(true);
   }} />
   <Leaderboard />
 </div>;
 const chapter=mode==='ready'?selectedLevel:(game.current?.level||selectedLevel);
 const current=LEVELS[chapter-1],runEnded=mode==='won'||mode==='over';
 const bonus=Boolean(game.current?.bonus),bonusDone=mode==='bonus-done';
 const bonusTotal=game.current?.bonus?game.current.coins.length:0;
 const danger=mode==='playing'&&hud.remaining<=(bonus?5:20);
 const done=chapter===FOREST_CHAPTER_COUNT;
 const overlayLabel=mode==='paused'?'RUN ON HOLD':bonusDone?(demo?'DEMO COMPLETE':done?'CAMPAIGN COMPLETE':'BONUS RESULTS'):mode==='won'?'CHAPTER COMPLETE':mode==='over'?'RUN REPORT':current.difficulty+' · '+clockText(current.seconds)+' LIMIT';
 const overlayTitle=mode==='paused'?'Take a breather.':bonusDone?(done?'Stormcrown conquered.':bonusMedal(hud.score,bonusTotal)+' coin rush.'):mode==='won'?'Portal reached.':mode==='over'?'Run complete.':current.name;
 const overlayAction=mode==='paused'?resume:mode==='won'?startBonus:bonusDone?(demo?()=>start(1):done?goToChapters:()=>start(chapter+1)):()=>start(chapter);
 const overlayButton=game.current?.ticket&&runEnded?'Back to contest':mode==='paused'?'Resume run':mode==='won'?'Start coin rush':bonusDone?(demo?'Replay demo':done?'Back to base camp':'Continue to chapter '+(chapter+1)):mode==='over'?'Play again':demo?'Start demo':'Start adventure';
 return <main className="forest-page">
   <header className="forest-titlebar">
     <div><p className="forest-kicker">WOODY ARCADE <span>/</span> PLATFORMER</p><h1>Forest Adventure</h1></div>
     <div className="forest-profile"><span className="forest-profileDot" aria-hidden="true"/><div><span>PLAYER</span><strong>{demo?'Guest demo':playerName}</strong></div>{demo?<button type="button" className="forest-subtle" onClick={leaveDemo}>Exit demo</button>:<a href="#leaderboard">Rankings <span aria-hidden="true">↗</span></a>}</div>
   </header>
   {!demo&&<NewYear wallet={playerWallet} level={selectedLevel} mode={mode} start={start}/>}
   <section ref={arcade} aria-label="Forest Adventure game" className="forest-arcade" data-active={mode!=='ready'} data-tone={bonus?'gold':current.tone}>
    <div className="forest-toolbar">
      <div className="forest-chapter"><span className="forest-chapterNumber">{String(chapter).padStart(2,'0')}</span><div><span>{game.current?.ticket?'NEW YEAR · '+chapter:bonus?'BONUS ROUND':demo?'DEMO · CHAPTER 1':'CHAPTER '+chapter+' / '+FOREST_CHAPTER_COUNT}</span><strong>{bonus?'Coin Rush':current.name}</strong></div></div>
      <div className="forest-metrics">
        <div><Icon name="star"/><span>{bonus?'COINS':'SCORE'}</span><strong>{bonus?hud.score+'/'+bonusTotal:hud.score.toLocaleString()}</strong></div>
        <div><Icon name={bonus?'jump':'heart'}/><span>{bonus?'ROUND':'LIVES'}</span><strong>{bonus?chapter:hud.lives}</strong></div>
        <div data-danger={danger}><Icon name="clock"/><span>TIME</span><strong>{clockText(mode==='ready'?current.seconds:hud.remaining)}</strong></div>
      </div>
      <div className="forest-tools">
        <button type="button" onClick={togglePause} disabled={mode!=='playing'&&mode!=='paused'} aria-label={mode==='paused'?'Resume game':'Pause game'} title={mode==='paused'?'Resume (P)':'Pause (P)'}><Icon name={mode==='paused'?'play':'pause'}/></button>
        <button type="button" onClick={toggleSound} aria-label={soundOn?'Mute game sounds':'Enable game sounds'} title={soundOn?'Mute':'Enable sound'}><Icon name={soundOn?'sound':'mute'}/></button>
        <button type="button" onClick={enterFullscreen} aria-label={fullScreen?'Exit full screen':'Enter full screen'} title={fullScreen?'Exit full screen':'Full screen'}><Icon name="fullscreen"/></button>
      </div>
    </div>
    <div className="forest-stage">
      <canvas ref={canvas} width={W} height={H} tabIndex={0} aria-label="WOODY Forest Adventure playable level" className="forest-canvas"/>
      {mode==='playing'&&hud.notice&&<div role="status" className="forest-notice">{hud.notice}</div>}
      {mode!=='playing'&&<div className="forest-overlay">
        <div className="forest-overlay-card">
          <p className="forest-kicker">{overlayLabel}</p>
          <h2>{overlayTitle}</h2>
          {runEnded&&<p className="forest-recap">{game.current?.score.toLocaleString()} points <span>·</span> {formatElapsedTime(game.current?.elapsed||0)} elapsed</p>}
          {mode==='won'&&<p className="forest-recap">Collect as many coins as you can before the bonus timer runs out.</p>}
          {bonusDone&&<p className="forest-recap">{hud.score} / {bonusTotal} coins · {bonusMedal(hud.score,bonusTotal)}</p>}
          {mode==='paused'&&<p className="forest-recap">Your timer is paused.</p>}
          <div className="forest-overlay-actions">
            <button type="button" className="forest-primary" onClick={game.current?.ticket&&runEnded?goToChapters:overlayAction}>
              <Icon name="play"/>{overlayButton}
            </button>
            {demo&&mode!=='ready'&&<button type="button" className="forest-subtle" onClick={leaveDemo}>Leave demo</button>}
            {!demo&&(mode==='over'||(bonusDone&&!done))&&<button type="button" className="forest-subtle" onClick={goToChapters}>Chapter select</button>}
          </div>
        </div>
      </div>}
    </div>
    <div className="forest-run-strip" aria-label="Run details">
      <div className="forest-journey"><span>{bonus?'Coins found':'Trail progress'}</span><progress max="100" value={mode==='ready'?0:hud.progress} aria-label={bonus?'Coins found':'Trail progress'}/><span>{mode==='ready'?0:hud.progress}%</span></div>
      <div className="forest-power">{bonus?<span>Bonus medals do not affect rankings</span>:<><span><Icon name="jump"/><strong>{hud.boost}</strong> Double jumps</span><span><Icon name="fire"/><strong>{hud.ammo}</strong> Fireballs</span></>}</div>
    </div>
    <div className="forest-controls" aria-label="Game controls">
      <div>{control('left','Left')}{control('right','Right')}</div><div>{control('shoot','Fire')}{control('jump','Jump')}</div>
    </div>
    {screenHint&&<p className="forest-screen-hint" role="status">{screenHint}</p>}
   </section>
   {demo&&<section className="forest-basecamp space-y-3" aria-label="About the demo">
     <h2 className="text-xl font-black">A taste of the full adventure</h2>
     <p className="text-sm text-slate-300">Demo runs don’t save progress or count toward rankings. Connect your wallet to play the full five-chapter campaign and keep your records.</p>
     <Link href="/profile?returnTo=%2Fforest-adventure" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-400 px-4 font-black text-slate-950 hover:bg-emerald-300">Connect for the full adventure ↗</Link>
     <SkybridgeChapter standalone />
   </section>}
   {!demo&&<section id="forest-chapters" className="forest-basecamp" aria-label="Chapters and records">
     <div className="forest-section-heading"><div><p className="forest-kicker">BASE CAMP</p><h2 ref={chapterHeading} tabIndex={-1}>Choose your trail</h2></div><div className="forest-best"><Icon name="star"/><span>PERSONAL BEST<strong>{best.toLocaleString()}</strong></span></div></div>
     <p className="forest-progression">Warm up in Skybridge, then tackle five chapters from easy woodland jumps to the Crown Guardian.</p>
     <div className="forest-chapter-grid">
     <SkybridgeChapter busy={mode==='playing'||mode==='paused'||mode==='won'} />
     {LEVELS.map((level,i)=>{
       const number=i+1,locked=number>unlocked,active=number===chapter;
       return <button key={level.name} className="forest-chapter-card" type="button" data-tone={level.tone} aria-pressed={active} disabled={locked||mode==='playing'||mode==='paused'||mode==='won'}
         onClick={()=>{game.current=null;setSelectedLevel(number);setHud(initialHud(level.seconds));setMode('ready');}}>
         <span className="forest-card-top"><span>CHAPTER {String(number).padStart(2,'0')}</span>{locked?<Icon name="lock"/>:<span>{level.difficulty}</span>}</span>
         <strong>{level.name}</strong><span className="forest-card-foot">{locked?'Locked':records.times[number]?'Best '+clockText(records.times[number]):'Time limit '+clockText(level.seconds)}</span>
       </button>;
     })}</div>
     <div className="forest-bottom"><p role="status" className="forest-sync" data-sync={syncStatus}><span aria-hidden="true"/>{syncStatus==='saving'?'Saving your run…':syncStatus==='saved'?'Run saved to your profile':syncStatus==='pending'?'Cloud sync unavailable. Finished runs are queued on this device.':syncStatus==='loading'?'Syncing your player profile…':'Progress sync enabled'}</p>{records.bossWins>0&&<span className="forest-trophy">🏆 Forest Conqueror · {records.bossWins} victories</span>}</div>
     <details className="forest-guide"><summary>How to play</summary><div><p><strong>Keyboard:</strong> A / D or ← / → to move; Space / ↑ / W to jump; F to fire; P to pause. <strong>Touch:</strong> hold the on-screen controls.</p><p>Collect coins for points and reach the portal before time runs out. Blue crystals give three double jumps; amber orbs give five fireballs. Jump over logs and stumps and move quickly off cracked platforms.</p><p>A chapter timeout costs one life. After each chapter, collect coins against a shorter timer to earn a bonus medal. Bonus coins are not added to public scores.</p><p><strong>Chapter 2:</strong> when the dragon appears, keep moving and jump the two gaps in the rope bridge. If you fall, you can retry from the bridge checkpoint.</p></div></details>
   </section>}
   {!demo&&hasLegacy&&<section aria-label="Older device progress" className="mt-4 rounded-xl border border-amber-300/20 bg-amber-950/25 p-4 text-sm text-amber-100">
     <p>Found older records on this browser that are not linked to a wallet. Import them only if they belong to this player. This does not add past runs to the public rankings.</p>
     <button type="button" disabled={legacyStatus==='loading'} onClick={importLegacy} className="mt-2 rounded-lg border border-amber-100/20 px-3 py-2 font-bold hover:bg-amber-100/10">
       {legacyStatus==='loading'?'Importing…':legacyStatus==='failed'?'Retry import':'Import older records to this profile'}
     </button>
     {legacyStatus==='failed'&&<p role="status" className="mt-2">Import could not be confirmed. Retry with this same profile.</p>}
   </section>}
   <Leaderboard />
   <p className="forest-footer">WOODY Forest Adventure · Skybridge prologue · Five campaign chapters · Five Coin Rush rounds.</p>
 </main>;
}
