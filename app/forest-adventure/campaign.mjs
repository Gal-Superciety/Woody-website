export const FOREST_FLOOR=456;
export const CAMPAIGN=[
 {name:'The Enchanted Forest',difficulty:'Easy',tone:'moss',art:'forest',start:65,end:2550,seconds:90,checkpoints:[2200]},
 {name:'The Dangerous Woods',difficulty:'Medium',tone:'ember',art:'woods',start:2950,end:5500,seconds:78,checkpoints:[4700]},
 {name:'Shadow WOODY Kingdom',difficulty:'Hard',tone:'violet',art:'shadow',start:5980,end:7810,seconds:95,checkpoints:[6610,7310],needsBoss:true},
 {name:'Emberroot Caverns',difficulty:'Expert',tone:'ember',art:'cavern',start:65,end:3440,seconds:87,checkpoints:[1190,2345]},
 {name:'Stormcrown Summit',difficulty:'Master',tone:'violet',art:'summit',start:65,end:3910,seconds:84,checkpoints:[1325,2600,3400],needsBoss:true},
];
const rect=(x,y,w,h=19)=>({x,y,w,h});
const floors=entries=>entries.map(([a,b])=>rect(a,FOREST_FLOOR,b-a,120));
const PREVIOUS_WATER=[[620,760],[1330,1440],[2030,2140],[2760,2890],[3900,4020],[4480,4620],[5130,5280],[5690,5910],[6380,6550],[7080,7220]];
export const LEGACY_WATER=PREVIOUS_WATER;
export const NEW_MAPS={
 4:{
  world:3620,waterGaps:[[530,656],[1000,1135],[1580,1706],[2145,2285],[2710,2855]],
  solids:[
   ...floors([[0,530],[656,1000],[1135,1580],[1706,2145],[2285,2710],[2855,3620]]),
   rect(300,377,112),rect(490,378,113),rect(780,375,130),rect(935,385,120),
   rect(1335,374,130),rect(1533,381,114),rect(1800,380,109),rect(1980,378,111),
   rect(2110,372,117),rect(2445,366,112),rect(2690,377,101),rect(2990,375,124),rect(3190,325,125),
  ],
  coins:[[168,426],[355,352],[560,350],[741,425],[837,350],[974,360],[1245,425],[1391,350],[1573,356],[1750,423],[1849,354],[2036,350],[2160,350],[2360,423],[2500,341],[2732,352],[2935,422],[3058,350],[3250,300],[3360,423]],
  dragons:[890,1455,1933,2565,3080],
  logs:[{x:243,w:55,h:34,type:'log'},{x:775,w:43,h:45,type:'stump'},{x:1488,w:49,h:41,type:'stump'},{x:1831,w:57,h:35,type:'log'},{x:2470,w:50,h:45,type:'stump'},{x:3110,w:66,h:34,type:'log'}],
  crumble:[rect(1045,389,93,15),rect(2210,387,85,15),rect(2785,392,86,15)],
  moving:[{...rect(1650,369,94),range:29,phase:.7},{...rect(2790,358,88),range:35,phase:1.6}],
  boosts:[[1390,350],[3050,350]],flames:[[701,424],[1230,425],[1770,425],[2400,425],[2905,425]],
 },
 5:{
  world:4090,waterGaps:[[455,594],[1065,1212],[1615,1758],[2220,2368],[2870,3013],[3260,3365]],
  solids:[
   ...floors([[0,455],[594,1065],[1212,1615],[1758,2220],[2368,2870],[3013,3260],[3365,4090]]),
   rect(260,381,94),rect(419,382,110),rect(740,374,99),rect(941,379,102),
   rect(1166,389,97),rect(1440,375,110),rect(1610,384,100),rect(1910,370,104),
   rect(2140,377,115),rect(2375,378,100),rect(2670,374,101),rect(2820,382,115),
   rect(3200,383,104),rect(3420,374,102),
  ],
  coins:[[139,421],[306,355],[478,356],[655,421],[790,349],[989,353],[1221,365],[1375,421],[1495,348],[1658,357],[1805,421],[1965,342],[2201,352],[2435,349],[2555,421],[2723,348],[2874,354],[3065,422],[3248,355],[3430,420],[3477,349],[3580,422],[3795,421]],
  dragons:[780,1005,1530,1985,2760,3090],
  logs:[{x:245,w:48,h:44,type:'stump'},{x:679,w:59,h:39,type:'log'},{x:958,w:49,h:44,type:'stump'},{x:1458,w:58,h:44,type:'log'},{x:1947,w:48,h:47,type:'stump'},{x:2505,w:49,h:46,type:'stump'},{x:2777,w:51,h:40,type:'log'},{x:3176,w:49,h:43,type:'stump'}],
  crumble:[rect(541,385,87,15),rect(1120,387,91,15),rect(2297,393,84,15),rect(2949,391,85,15),rect(3320,390,78,15)],
  moving:[{...rect(1705,365,86),range:35,phase:1.7},{...rect(2308,365,80),range:36,phase:2.1}],
  boosts:[[796,349],[1958,345],[2725,347]],flames:[[642,424],[1340,424],[1797,424],[2415,425],[2610,425],[3401,425],[3510,425]],
  boss:{title:'CROWN GUARDIAN',x:3705,y:FOREST_FLOOR-95,w:82,h:95,hp:13,maxHp:13,last:0,alive:true},
 },
};

export function coinRushConfig(chapter){
 const index=chapter-1,world=1480+index*100,seconds=16-index;
 const solids=[rect(0,FOREST_FLOOR,world,120)];
 const coins=Array.from({length:11+index},(_,i)=>({x:136+i*93,y:FOREST_FLOOR-47,taken:false}));
 for(let i=0;i<5+index;i++){
   const x=230+i*Math.floor((world-340)/(5+index)),y=373-(i%3)*13;
   solids.push(rect(x,y,104));
   coins.push({x:x+23,y:y-26,taken:false},{x:x+78,y:y-26,taken:false});
 }
 return {world,seconds,solids,coins};
}
/** A self-contained, no-hazard round. Coins don't change the campaign ranking. */
export function stepCoinRush(game,dt,coinSound){
 if(game.paused||game.ended)return;
 if(game.remaining<=0){game.ended=true;return;}
 if(!Number.isFinite(dt)||dt<=0)return;
 // The last frame may straddle the deadline. Never award pickups reached
 // only during the part of that frame that is outside the round.
 dt=Math.min(dt,game.remaining);
 const p=game.player;
 game.elapsed+=dt;game.remaining-=dt;
 const oldBottom=p.y+p.h;
 p.vx=(Number(game.keys.right)-Number(game.keys.left))*290;
 if(p.vx)p.facing=Math.sign(p.vx);
 if(game.keys.jump&&!p.jumpHeld&&p.ground){p.vy=-640;p.ground=false;}
 p.jumpHeld=game.keys.jump;
 p.x=Math.max(0,Math.min(game.world-p.w,p.x+p.vx*dt));
 p.vy+= (p.vy<0&&game.keys.jump?1840:2110)*dt;p.y+=p.vy*dt;p.ground=false;
 for(const s of game.solids){
   if(p.x+p.w>s.x+4&&p.x<s.x+s.w-4&&oldBottom<=s.y+9&&p.y+p.h>=s.y&&p.vy>=0){
     p.y=s.y-p.h;p.vy=0;p.ground=true;
   }
 }
 for(const coin of game.coins){
   if(!coin.taken&&p.x<coin.x+15&&p.x+p.w>coin.x-15&&p.y<coin.y+15&&p.y+p.h>coin.y-15){
     coin.taken=true;game.score++;coinSound?.();
     for(let i=0;i<5;i++)game.particles.push({x:coin.x,y:coin.y,vx:(Math.random()-.5)*140,vy:-Math.random()*160,life:.45});
   }
 }
 if(!game.remaining||game.score===game.coins.length)game.ended=true;
}
export function bonusMedal(collected,total){
 if(!total||collected<=0)return 'Trailblazer';
 return collected===total?'Gold':collected>=Math.ceil(total*.67)?'Silver':collected>=Math.ceil(total*.35)?'Bronze':'Trailblazer';
}
