'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createForestAudio } from './audio';
import { formatElapsedTime, runDurationMs } from './runTime.mjs';
import { CHASE_START, CHASE_LIP, CHASE_EXIT, createDragonChase, dragonChaseSurfaces, stepDragonChase } from './dragonChase.mjs';
import { renderForest2D } from './renderer2d.mjs';
import { forestViewport } from './renderBudget.mjs';
import { FOREST_CHAPTER_COUNT, FOREST_SHADOW_BOSS_CHAPTER } from '../lib/forestCampaignLimits.mjs';
import { CAMPAIGN as LEVELS, FOREST_FLOOR as FLOOR, LEGACY_WATER, NEW_MAPS, bonusMedal, coinRushConfig, stepCoinRush } from './campaign.mjs';
import { createDragonGuardian, createSmallDragon, dragonVolley, hitDragon } from './dragons.mjs';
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

const solids = [
  {x:0,y:FLOOR,w:620,h:120},{x:760,y:FLOOR,w:570,h:120},
  {x:1440,y:FLOOR,w:590,h:120},{x:2140,y:FLOOR,w:620,h:120},
  {x:2890,y:FLOOR,w:1010,h:120},
  {x:310,y:365,w:160,h:20},{x:550,y:298,w:145,h:20},
  {x:845,y:352,w:155,h:20},{x:1100,y:305,w:145,h:20},
  {x:1500,y:355,w:155,h:20},{x:1740,y:292,w:150,h:20},
  {x:2020,y:338,w:130,h:20},{x:2310,y:354,w:165,h:20},
  {x:2610,y:305,w:160,h:20},{x:2960,y:365,w:160,h:20},
  {x:3280,y:320,w:180,h:20},
  {x:4020,y:FLOOR,w:460,h:120},{x:4620,y:FLOOR,w:510,h:120},
  {x:5280,y:FLOOR,w:410,h:120},{x:5910,y:FLOOR,w:470,h:120},
  {x:6550,y:FLOOR,w:530,h:120},{x:7220,y:FLOOR,w:680,h:120},
  {x:4200,y:326,w:125,h:20},{x:4790,y:342,w:120,h:20},
  {x:5400,y:335,w:120,h:20},{x:6100,y:328,w:125,h:20},
  {x:6750,y:345,w:135,h:20},{x:7370,y:310,w:145,h:20},
  // Short, reachable stair runs teach the jump rhythm before later hazards.
  {x:430,y:320,w:88,h:17},{x:1000,y:315,w:84,h:17},{x:2475,y:315,w:90,h:17},
  {x:3430,y:277,w:92,h:17},{x:3570,y:235,w:92,h:17},{x:4328,y:282,w:88,h:17},
  {x:6200,y:286,w:90,h:17},{x:6300,y:246,w:90,h:17},{x:6660,y:300,w:92,h:17},
  {x:7500,y:270,w:90,h:17},{x:7620,y:230,w:90,h:17}
];
// Replace the final bank with two short breakaway spans in chapter two only.
const chaseTerrain=solids.filter(s=>s.x!==4790).map(s=>s.x===4620?{...s,w:CHASE_LIP-s.x}:s);
const chaseWater=LEGACY_WATER.map(([a,b])=>b===CHASE_EXIT?[CHASE_LIP,b]:[a,b]);
const coinPositions = [
  [350,323],[410,323],[585,254],[642,254],[825,405],[900,310],
  [1150,264],[1210,264],[1515,312],[1580,312],[1770,249],[1850,249],
  [2080,290],[2350,312],[2410,312],[2660,262],[3020,320],
  [3330,277],[3410,277],[3660,410],
  [4050,407],[4240,285],[4470,375],[4680,408],[4830,300],
  [5090,402],[5320,402],[5430,295],[5720,365],[5970,406],
  [6130,285],[6380,380],[6600,400],[6800,300],[7080,380],
  [7270,405],[7420,265],[7580,375],[7750,404]
];
const enemyPositions = [960,1630,2380,3070,3500,4180,4800,5440,6080,6690,7410];
// Low fallen trunks and thorny stumps are ground hazards: jump OVER them.
// Positions avoid the start, checkpoints and landing zones beside water gaps.
const logPositions = [
 {x:235,w:62,h:33,type:'log'},{x:1040,w:42,h:42,type:'stump'},
 {x:1540,w:66,h:32,type:'log'},{x:1850,w:42,h:43,type:'stump'},
 {x:2460,w:64,h:35,type:'log'},{x:3150,w:46,h:46,type:'stump'},
 {x:3650,w:65,h:32,type:'log'},{x:4310,w:43,h:44,type:'stump'},
 {x:4890,w:64,h:33,type:'log'},{x:5530,w:43,h:45,type:'stump'},
 {x:6190,w:70,h:34,type:'log'},{x:6850,w:44,h:43,type:'stump'},
 {x:7520,w:65,h:35,type:'log'},
 {x:3820,w:54,h:42,type:'stump'},{x:6365,w:58,h:40,type:'stump'}
];
const crumblePositions = [
 {x:3870,y:360,w:95,h:18},{x:4480,y:370,w:98,h:18},
 {x:5140,y:351,w:95,h:18},{x:5700,y:350,w:104,h:18},
 {x:6385,y:352,w:98,h:18},{x:7100,y:345,w:100,h:18}
];
const powerups = [[1120,265],[2570,267],[4140,285],[5580,295],[6950,292]];
// Amber flame orbs grant limited ranged attacks against forest creatures.
const flamePickups = [[850,403],[2220,407],[3370,279],[4750,405],[6030,403],[6620,403],[7040,403],[7310,405],[7590,403]];
const movingPlatforms = [{x:1280,y:348,w:106,h:17,range:65,phase:0},{x:2740,y:335,w:115,h:17,range:70,phase:2},
 {x:4560,y:324,w:108,h:17,range:48,phase:1},
 {x:5800,y:332,w:108,h:17,range:52,phase:3},
 {x:7100,y:310,w:110,h:17,range:46,phase:4}];
const START = {x:65,y:FLOOR-58,vx:0,vy:0,w:43,h:58,ground:false,facing:1,invuln:0,jumps:0,doubleJump:0,flame:0,shotCooldown:0,jumpHeld:false};
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function createGame(level=1){
 const config=LEVELS[level-1],map=NEW_MAPS[level];
 const inChapter=x=>x>=config.start-80&&x<=config.end+110;
 const chase=level===2?createDragonChase(FLOOR):null;
 return {level,config,chase,art:config.art,world:map?.world||WORLD,solids:chase?chaseTerrain:map?.solids||solids,waterGaps:chase?chaseWater:map?.waterGaps||LEGACY_WATER,checkpointXs:chase?[CHASE_START]:config.checkpoints,
 player:{...START,x:config.start},coins:(map?.coins||coinPositions.filter(([x])=>inChapter(x)).map(([x,y])=>chase&&x===4830?[x,414]:[x,y])).map(([x,y])=>({x,y,taken:false})),
 enemies:(map?.dragons||enemyPositions.filter(x=>inChapter(x)&&(!chase||x<CHASE_START))).map((x,i)=>createSmallDragon(x,i*1.8,level)),
 guardian:chase?null:createDragonGuardian(level),
 keys:EMPTY_KEYS(),paused:false,camera:Math.max(0,config.start-180),score:0,lives:3,checkpoint:config.start,
 powerups:(map?.boosts||powerups.filter(([x])=>inChapter(x))).map(([x,y])=>({x,y,taken:false})),moving:(map?.moving||movingPlatforms.filter(v=>inChapter(v.x))).map(v=>({...v,currentY:v.y})),
 crumble:(map?.crumble||crumblePositions.filter(v=>inChapter(v.x)&&(!chase||v.x!==5140))).map(v=>({...v,triggered:false,timer:0,fallen:false})),
 logs:(map?.logs||logPositions.filter(v=>inChapter(v.x)&&(!chase||v.x!==4890))).map(v=>({...v,y:FLOOR-v.h})),
 flames:(map?.flames||flamePickups.filter(([x])=>inChapter(x))).map(([x,y])=>({x,y,taken:false})),shots:[],
 shadows:level===3?[{x:6250,origin:6250,hp:2,last:0},{x:6790,origin:6790,hp:2,last:0},{x:7380,origin:7380,hp:2,last:0}]:[],
 boss:map?.boss?{...map.boss}:level===3?{x:7680,y:FLOOR-75,w:65,h:75,hp:10,maxHp:10,last:0,alive:true}:null,
 enemyShots:[],bossCleared:false,
 elapsed:0,remaining:config.seconds,timeouts:0,notice:'',noticeUntil:0,ended:false,won:false,particles:[],last:0};
}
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
 const start=useCallback((requestedLevel=selectedLevel)=>{
   const level=demo?1:requestedLevel;
   setSelectedLevel(level);audio.current?.setBoss(false);audio.current?.setChase(false);audio.current?.start(level);game.current=createGame(level);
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
   g.keys=EMPTY_KEYS();g.player.jumpHeld=false;g.paused=true;audio.current?.stop();setMode('paused');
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
    const p=g.player,oldBottom=p.y+p.h;
    g.elapsed+=dt;g.remaining=Math.max(0,g.remaining-dt);p.invuln=Math.max(0,p.invuln-dt);
    if(g.remaining<=0){
      // Time-out is the only hazard that ignores checkpoints. Keep earned score,
      // collected coins, crystals and defeated enemies, but restart the map.
      audio.current?.play('hit');g.lives--;g.timeouts++;g.checkpoint=g.config.start;g.remaining=g.config.seconds;
      if(g.chase){g.chase=createDragonChase(FLOOR);audio.current?.setChase(false);}
      g.crumble=g.crumble.map(v=>({...v,triggered:false,timer:0,fallen:false}));
      p.x=g.config.start;p.y=START.y;p.vx=0;p.vy=0;p.ground=false;p.jumps=0;p.jumpHeld=false;
      p.invuln=1.5;g.camera=Math.max(0,g.config.start-180);g.keys.jump=false;g.keys.shoot=false;g.shots=[];
      g.notice=g.lives>0?'TIME UP! ONE LIFE LOST — BACK TO START':'TIME UP! GAME OVER';
      g.noticeUntil=g.elapsed+3;
      if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
    }
    p.vx=(Number(g.keys.right)-Number(g.keys.left))*280;
    if(p.vx)p.facing=Math.sign(p.vx);
    if(g.keys.jump&&!p.jumpHeld){audio.current?.play(p.ground?'jump':'double');
      if(p.ground){p.vy=-620;p.ground=false;p.jumps=1;}
      else if(p.doubleJump>0&&p.jumps===1){p.vy=-570;p.jumps=2;p.doubleJump--;g.score+=15;
       for(let i=0;i<16;i++)g.particles.push({x:p.x+p.w/2,y:p.y+p.h,vx:(Math.random()-.5)*250,vy:(Math.random()-.5)*140,life:.65});}
    }
    p.jumpHeld=g.keys.jump;
    p.shotCooldown=Math.max(0,p.shotCooldown-dt);
    if(g.keys.shoot&&p.flame>0&&p.shotCooldown===0){
      p.flame--;p.shotCooldown=.28;audio.current?.play('fire');
      g.shots.push({x:p.x+p.w/2+p.facing*24,y:p.y+25,vx:p.facing*650,life:.85});
      for(let i=0;i<6;i++)g.particles.push({x:p.x+p.w/2+p.facing*26,y:p.y+25,vx:p.facing*(80+Math.random()*160),vy:(Math.random()-.5)*100,life:.28});
    }
    p.x=Math.max(g.config.start,Math.min(g.config.end-p.w/2,p.x+p.vx*dt));
    // Tap for a quick hop; hold jump for a higher platform jump.
    const jumpGravity=p.vy<0?(g.keys.jump?1950:2500):2100;
    p.vy=Math.min(1000,p.vy+jumpGravity*dt);p.y+=p.vy*dt;p.ground=false;
    for(const platform of g.moving){platform.currentY=platform.y+Math.sin(g.elapsed*1.4+platform.phase)*platform.range;}
    for(const platform of g.crumble){
      if(platform.triggered&&!platform.fallen){platform.timer+=dt;if(platform.timer>=0.85)platform.fallen=true;}
    }
    for(const s of [...g.solids,...(g.chase?dragonChaseSurfaces(g.chase):[]),...g.moving.map(v=>({...v,y:v.currentY})),...g.crumble.filter(v=>!v.fallen)]){
     if(p.x+p.w>s.x+5&&p.x<s.x+s.w-5&&oldBottom<=s.y+9&&p.y+p.h>=s.y&&p.vy>=0){
       p.y=s.y-p.h;p.vy=0;p.ground=true;p.jumps=0;
       if('triggered' in s&&!s.triggered){s.triggered=true;s.timer=0;}
     }
    }
    if(p.ground)for(const x of g.checkpointXs){if(p.x>=x&&x>g.checkpoint)g.checkpoint=x;}
    for(const power of g.powerups){
      if(!power.taken&&overlap(p,{x:power.x-18,y:power.y-18,w:36,h:36})){
        power.taken=true;audio.current?.play('power');p.doubleJump=Math.min(3,p.doubleJump+3);g.score+=100;
        for(let i=0;i<24;i++)g.particles.push({x:power.x,y:power.y,vx:(Math.random()-.5)*320,vy:(Math.random()-.5)*240,life:1});
      }
    }
    for(const flame of g.flames){
      if(!flame.taken&&overlap(p,{x:flame.x-16,y:flame.y-17,w:32,h:34})){
        flame.taken=true;audio.current?.play('power');p.flame=Math.min(12,p.flame+5);g.score+=50;
        g.notice='FLAME POWER! +5 FIREBALLS';g.noticeUntil=g.elapsed+2;
      }
    }
    for(const c of g.coins){
      if(!c.taken&&overlap(p,{x:c.x-12,y:c.y-12,w:24,h:24})){
       c.taken=true;g.score+=25;audio.current?.play('coin');
       for(let i=0;i<7;i++)g.particles.push({x:c.x,y:c.y,vx:(Math.random()-.5)*130,vy:-Math.random()*170,life:.5});
      }
    }
    // Shadow soldiers and the king take fireball damage; the king has 3 attack phases.
    if(g.boss||g.shadows.length){
      for(const soldier of g.shadows){
        if(soldier.hp<=0)continue;
        soldier.x=soldier.origin+Math.sin(g.elapsed*1.7+soldier.origin)*35;
        if(g.elapsed-soldier.last>2.15&&Math.abs(p.x-soldier.x)<510){
          soldier.last=g.elapsed;
          g.enemyShots.push({x:soldier.x,y:FLOOR-36,vx:p.x<soldier.x?-230:230,vy:0,life:2.6});
        }
      }
      const b=g.boss;
      if(b?.alive&&Math.abs(p.x-b.x)<650){audio.current?.setBoss(true);
        const phase=b.hp<=Math.ceil(b.maxHp*.3)?3:b.hp<=Math.ceil(b.maxHp*.5)?2:1;
        const cadence=(phase===3?.68:phase===2?1.05:1.6)*(g.level===5?.84:1);
        if(g.elapsed-b.last>cadence){
          b.last=g.elapsed;
          const dir=p.x<b.x?-1:1;
          for(const vy of (phase===1?[0]:phase===2?[-95,0,95]:[-155,-75,0,75,155])){
            g.enemyShots.push({x:b.x+32,y:b.y+32,vx:dir*(phase===3?330:270),vy,life:2.4});
          }
        }
      }
    }
    // Small dragons weave through the air and fire at WOODY; guardians join the fight in later stages.
    for(const dragon of [...g.enemies,g.guardian].filter(Boolean)){
      if(!dragon.alive)continue;
      dragon.facing=p.x<dragon.x?-1:1;
      if(dragon.kind!=='small'){
        dragon.x=dragon.origin+Math.sin(g.elapsed*.72+dragon.phase)*18;
        dragon.y=dragon.baseY+Math.sin(g.elapsed*1.25+dragon.phase)*6;
      }
      if(g.chase?.status==='running')continue;
      const volley=dragonVolley(dragon,p.x,g.elapsed);dragon.lastShot=volley.lastShot;
      g.enemyShots.push(...volley.shots);
    }
    for(const shot of g.enemyShots){
      shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;shot.life-=dt;
      if(shot.life>0&&p.invuln===0&&overlap({x:shot.x-9,y:shot.y-9,w:18,h:18},p)){
        shot.life=0;audio.current?.play('hit');g.lives--;p.invuln=1.5;
        if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
        else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vy=0;p.jumps=0;p.ground=false;g.enemyShots=[];}
      }
    }
    g.enemyShots=g.enemyShots.filter(v=>v.life>0);
    // Fireballs hit the first living enemy they reach and cannot pass through terrain.
    for(const shot of g.shots){
      shot.x+=shot.vx*dt;shot.life-=dt;
      for(const enemy of g.enemies){
        if(enemy.alive&&overlap({x:shot.x-8,y:shot.y-8,w:16,h:16},enemy)){
          Object.assign(enemy,hitDragon(enemy));shot.life=0;
          if(!enemy.alive){g.score+=75;audio.current?.play('enemy');
            for(let i=0;i<18;i++)g.particles.push({x:enemy.x+enemy.w/2,y:enemy.y+enemy.h/2,vx:(Math.random()-.5)*260,vy:(Math.random()-.5)*230,life:.7});
          }else{g.score+=15;}
          break;
        }
      }
      if(shot.life>0&&g.guardian?.alive&&overlap({x:shot.x-8,y:shot.y-8,w:16,h:16},g.guardian)){
        Object.assign(g.guardian,hitDragon(g.guardian));shot.life=0;g.score+=30;
        if(!g.guardian.alive){g.score+=500;audio.current?.play('boss');g.notice=`${g.guardian.kind==='ancient'?'ANCIENT':'ELDER'} DRAGON DEFEATED!`;g.noticeUntil=g.elapsed+3.5;
          for(let i=0;i<36;i++)g.particles.push({x:g.guardian.x+g.guardian.w/2,y:g.guardian.y+g.guardian.h/2,vx:(Math.random()-.5)*360,vy:(Math.random()-.5)*300,life:1});
        }else{audio.current?.play('enemy');}
      }
      if((g.boss||g.shadows.length)&&shot.life>0){
        for(const soldier of g.shadows){
          if(soldier.hp>0&&overlap({x:shot.x-8,y:shot.y-8,w:16,h:16},{x:soldier.x,y:FLOOR-55,w:43,h:55})){
            soldier.hp--;shot.life=0;if(!soldier.hp){g.score+=150;audio.current?.play('enemy');}break;
          }
        }
        const b=g.boss;
        if(shot.life>0&&b?.alive&&overlap({x:shot.x-8,y:shot.y-8,w:16,h:16},b)){
          b.hp--;shot.life=0;g.score+=35;
          if(b.hp<=0){audio.current?.setBoss(false);audio.current?.play('boss');b.alive=false;g.bossCleared=true;g.score+=1000;g.notice=(b.title||'SHADOW WOODY KING')+' DEFEATED!';g.noticeUntil=g.elapsed+4;}
        }
      }
      if(g.solids.some(v=>overlap({x:shot.x-5,y:shot.y-5,w:10,h:10},v)))shot.life=0;
    }
    g.shots=g.shots.filter(v=>v.life>0);
    // Keep both dragon and king encounters beatable if WOODY spends every flame orb.
    if(g.guardian?.alive&&p.x>g.guardian.x-90&&p.flame===0&&g.elapsed-(g.lastAmmoRefill||0)>7){
      p.flame=5;g.lastAmmoRefill=g.elapsed;g.notice='DRAGON ARENA: +5 FIREBALLS';g.noticeUntil=g.elapsed+1.8;
    }
    if(g.boss?.alive&&p.x>g.boss.x-200&&p.flame===0&&g.elapsed-(g.lastAmmoRefill||0)>7){
      p.flame=5;g.lastAmmoRefill=g.elapsed;
      g.notice='BOSS ARENA: +5 FIREBALLS';g.noticeUntil=g.elapsed+1.8;
    }
    for(const e of g.enemies){
     if(!e.alive)continue;
     e.x=e.origin+Math.sin(g.elapsed*1.4+e.phase)*50;e.y=FLOOR-91+Math.sin(g.elapsed*2.5+e.phase)*13;e.facing=p.x<e.x?-1:1;
     if(overlap(p,e)&&p.invuln===0){
      if(p.vy>120&&oldBottom<=e.y+14){Object.assign(e,hitDragon(e));p.vy=-390;g.score+=e.alive?15:75;audio.current?.play('enemy');}
      else{
       audio.current?.play('hit');g.lives--;p.invuln=1.4;
       if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
       else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vy=0;p.jumps=0;p.ground=false;}
      }
     }
    }
    if(g.guardian?.alive&&p.invuln===0&&overlap(p,g.guardian)){
      audio.current?.play('hit');g.lives--;p.invuln=1.5;
      if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
      else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vy=0;p.jumps=0;p.ground=false;}
    }
    if((g.boss||g.shadows.length)&&!g.ended&&p.invuln===0){
      for(const soldier of g.shadows){
        if(soldier.hp>0&&overlap(p,{x:soldier.x,y:FLOOR-55,w:43,h:55})){
          audio.current?.play('hit');g.lives--;p.invuln=1.5;
          if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
          else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vy=0;p.jumps=0;p.ground=false;}
          break;
        }
      }
      if(g.boss?.alive&&p.invuln===0&&overlap(p,g.boss)){
        audio.current?.play('hit');g.lives--;p.invuln=1.5;
        if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
        else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vy=0;p.jumps=0;p.ground=false;}
      }
    }
    // Logs and stumps cannot be defeated by stomping: clear them with a jump.
    if(p.invuln===0&&!g.ended){
      for(const obstacle of g.logs){
        // Tight hitbox allows the bird's feet to visually clear the wood.
        if(overlap({x:p.x+7,y:p.y+9,w:p.w-14,h:p.h-15},{x:obstacle.x+5,y:obstacle.y+4,w:obstacle.w-10,h:obstacle.h-5})){
          audio.current?.play('hit');g.lives--;p.invuln=1.5;
          if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
          else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vx=0;p.vy=0;p.jumps=0;p.ground=false;}
          break;
        }
      }
    }
    if(g.chase?.status==='running'&&p.x===g.checkpoint&&p.invuln===1.5){
      g.chase=createDragonChase(FLOOR);audio.current?.setChase(false);
    }
    const chaseEvent=g.chase&&!g.ended?stepDragonChase(g.chase,p.x,dt,p.ground):null;
    if(chaseEvent==='started'){
      g.checkpoint=Math.max(g.checkpoint,CHASE_START);g.enemyShots=[];
      g.notice='DRAGON CHASE · KEEP MOVING AND JUMP THE GAPS';g.noticeUntil=g.elapsed+4;
      audio.current?.play('roar');audio.current?.setChase(true);
    }else if(chaseEvent==='escaped'){
      g.checkpoint=CHASE_EXIT;
      g.notice='BRIDGE CLEARED · REACH THE PORTAL';g.noticeUntil=g.elapsed+3;
      audio.current?.setChase(false);
    }
    const chaseFall=Boolean(g.chase?.status==='running'&&p.y>H+65);
    if(!g.ended&&(p.y>H+150||chaseEvent==='caught'||chaseFall)){
      audio.current?.play('hit');g.lives--;
      if(chaseEvent==='caught'||chaseFall){
        g.chase=createDragonChase(FLOOR);audio.current?.setChase(false);
        g.keys.jump=false;
      }
      if(g.lives<=0){g.ended=true;setMode('over');audio.current?.play('over');audio.current?.stop();}
      else{p.x=g.checkpoint;p.y=FLOOR-p.h;p.vy=0;p.jumps=0;p.ground=false;}
    }
    if(!g.ended&&p.x>=g.config.end-155&&(!g.chase||g.chase.status==='escaped')&&(!g.config.needsBoss||g.bossCleared)){
      g.ended=true;g.won=true;g.score+=500;audio.current?.play('win');audio.current?.stop();
      setMode('won');
    }
    // Frame the pursuer and both jump landings instead of hiding the dragon off the left edge.
    const chaseFraming=g.chase?.status==='running'?.55:.34;
    g.camera+=(Math.max(0,Math.min(g.world-viewW,p.x-viewW*chaseFraming))-g.camera)*Math.min(1,dt*5);
    g.particles=g.particles.filter(v=>v.life>0);
    for(const v of g.particles){v.x+=v.vx*dt;v.y+=v.vy*dt;v.vy+=250*dt;v.life-=dt;}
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
 const overlayButton=mode==='paused'?'Resume run':mode==='won'?'Start coin rush':bonusDone?(demo?'Replay demo':done?'Back to base camp':'Continue to chapter '+(chapter+1)):mode==='over'?'Play again':demo?'Start demo':'Start adventure';
 return <main className="forest-page">
   <header className="forest-titlebar">
     <div><p className="forest-kicker">WOODY ARCADE <span>/</span> PLATFORMER</p><h1>Forest Adventure</h1></div>
     <div className="forest-profile"><span className="forest-profileDot" aria-hidden="true"/><div><span>PLAYER</span><strong>{demo?'Guest demo':playerName}</strong></div>{demo?<button type="button" className="forest-subtle" onClick={leaveDemo}>Exit demo</button>:<a href="#leaderboard">Rankings <span aria-hidden="true">↗</span></a>}</div>
   </header>
   <section ref={arcade} aria-label="Forest Adventure game" className="forest-arcade" data-active={mode!=='ready'} data-tone={bonus?'gold':current.tone}>
    <div className="forest-toolbar">
      <div className="forest-chapter"><span className="forest-chapterNumber">{String(chapter).padStart(2,'0')}</span><div><span>{bonus?'BONUS ROUND':demo?'DEMO · CHAPTER 1':'CHAPTER '+chapter+' / '+FOREST_CHAPTER_COUNT}</span><strong>{bonus?'Coin Rush':current.name}</strong></div></div>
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
            <button type="button" className="forest-primary" onClick={overlayAction}>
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
