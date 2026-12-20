import { drawDragonBridge, drawChasingDragon } from './dragonChaseArt.mjs';
import { drawWoodyRunner } from './woodyRunner.mjs';
import { biomeFor, paintBiome } from './biomes.mjs';
import { visibleForestSpan } from './renderBudget.mjs';
// Original 2D side-scrolling art for WOODY Forest Adventure.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const polygon=(ctx,points,fill,stroke,width=1)=>{ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}};
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function tree(ctx,x,base,scale,clock,style,worldSeed=x){
 // Use a world-space seed for fixed geometry. Screen-space x moves with the
 // camera, so deriving tree height from it makes crowns flicker while scrolling.
 const sx=x, trunkH=(150+hash(Math.round(worldSeed))*73)*scale,tw=16*scale;
 const canopy=style.sky[1]==='#7c4651'?['#793e45','#9b5654','#b56852','#683946','#915448']:['#21664c','#2b7c57','#409469','#1e5e49','#347d5c'];
 ctx.save();
 ctx.fillStyle='rgba(8,23,30,.25)';ctx.beginPath();ctx.ellipse(sx,base+3,38*scale,8*scale,0,0,Math.PI*2);ctx.fill();
 const wood=ctx.createLinearGradient(sx-tw,0,sx+tw,0);wood.addColorStop(0,'#352c32');wood.addColorStop(.35,'#72503c');wood.addColorStop(.7,'#503b34');wood.addColorStop(1,'#2f3036');
 polygon(ctx,[[sx-tw*.55,base],[sx-tw*.7,base-trunkH],[sx+tw*.55,base-trunkH],[sx+tw,base]],wood);
 ctx.strokeStyle='rgba(203,155,95,.42)';ctx.lineWidth=2*scale;ctx.beginPath();ctx.moveTo(sx-3*scale,base-14*scale);ctx.lineTo(sx-7*scale,base-trunkH+20*scale);ctx.stroke();
 for(const [dx,dy,rx,ry,col] of [
   [-22,-trunkH-17,35,29,canopy[0]],[15,-trunkH-25,39,34,canopy[1]],[-3,-trunkH-53,33,31,canopy[2]],[42,-trunkH-3,29,24,canopy[3]],[-43,-trunkH+2,28,25,canopy[4]]
 ]){ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(sx+dx*scale,base+dy*scale,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle=style.fog+'45';ctx.beginPath();ctx.ellipse(sx-6*scale,base-trunkH-49*scale,16*scale,9*scale,-.35,0,Math.PI*2);ctx.fill();
 const moteX=sx+Math.sin(clock*.8+x)*25*scale;ctx.shadowColor=style.light;ctx.shadowBlur=6*scale;ctx.fillStyle=style.light;ctx.beginPath();ctx.arc(moteX,base-trunkH-32*scale,2.2*scale,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.restore();
}
function drawTerrain(ctx,s,cam,viewW,FLOOR,style){
 const x=s.x-cam,y=s.y,w=s.w,h=s.h,ground=y>=FLOOR-1;
 if(x+w<-18||x>viewW+18||h<=0||w<=0)return;
 const left=Math.max(x,-16),right=Math.min(x+w,viewW+16),length=right-left;
 const dirt=ctx.createLinearGradient(0,y,0,y+h);
 dirt.addColorStop(0,style.earth[0]);dirt.addColorStop(1,style.earth[1]);ctx.fillStyle=dirt;ctx.fillRect(left,y,length,h);
 const edge=Math.min(11,h);
 const lip=ctx.createLinearGradient(0,y,0,y+edge);lip.addColorStop(0,style.lip[0]);lip.addColorStop(.36,style.lip[1]);lip.addColorStop(1,style.lip[2]);ctx.fillStyle=lip;ctx.fillRect(left,y,length,edge);
 ctx.fillStyle=style.lip[0];ctx.fillRect(left,y,length,Math.min(1.7,h));
 if(h<=12)return;
 ctx.save();ctx.beginPath();ctx.rect(left,y+edge,length,h-edge);ctx.clip();
 ctx.fillStyle=style.lip[1]+'55';ctx.fillRect(left,y+12,length,1.3);
 const step=ground?52:39,first=s.x+Math.max(0,Math.floor((left-x)/step))*step;
 for(let wx=first;wx<s.x+w&&wx-cam<right+step;wx+=step){
  const k=hash(wx),sx=wx-cam,dy=y+17+k*Math.min(26,h*.47),d=11+k*11;
  polygon(ctx,[[sx-6,dy+5],[sx,dy-1],[sx+d,dy-2],[sx+d+5,dy+4],[sx+d*.6,dy+9]],k>.65?style.lip[1]+'55':style.earth[1]+'65');
  if(h>44){ctx.strokeStyle=style.lip[2]+'66';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(sx,dy+20);ctx.lineTo(sx+d*.7,dy+17);ctx.lineTo(sx+d+13,dy+21);ctx.stroke();}
  if(k>.82&&style.feature==='vault'){ctx.fillStyle=style.light+'62';ctx.fillRect(sx+7,dy+2,3,2);}
 }
 if(!ground){ctx.fillStyle=style.earth[1]+'a8';ctx.fillRect(left,y+h-4,length,4);}
 ctx.restore();
}
function drawWater(ctx,a,b,cam,viewW,FLOOR,H,clock,style){
 const x=a-cam,w=b-a;if(x+w<-20||x>viewW+20||w<=0||H<=FLOOR)return;
 const water=ctx.createLinearGradient(0,FLOOR+5,0,H);
 water.addColorStop(0,style.water[0]);water.addColorStop(.18,style.water[1]);water.addColorStop(1,style.water[2]);ctx.fillStyle=water;
 ctx.save();ctx.beginPath();ctx.rect(x,FLOOR+4,w,H-FLOOR);ctx.clip();
 ctx.fillRect(x,FLOOR+5,w,H-FLOOR);ctx.fillStyle=style.water[0]+'92';ctx.fillRect(x,FLOOR+5,w,2);
 for(let row=0;row<4;row++){
  ctx.strokeStyle=style.water[0]+(row===0?'ba':'65');ctx.lineWidth=row===0?1.8:1;ctx.beginPath();
  const first=Math.max(0,Math.floor(-x/14))*14,last=Math.min(w+14,viewW-x+14);
  for(let dx=first;dx<=last;dx+=14){const yy=FLOOR+14+row*15+Math.sin(clock*2.7+(dx+a)*.036+row)*2.8;if(dx===first)ctx.moveTo(x+dx,yy);else ctx.lineTo(x+dx,yy);}
  ctx.stroke();
 }
 ctx.restore();
}
function drawTreeRows(ctx,cam,viewW,FLOOR,clock,style){
 if(style.feature!=='grove')return;
 for(let layer=0;layer<2;layer++){
  const step=layer?565:375,par=layer?.72:.52,first=Math.floor(cam*par/step)*step-step;
  for(let worldX=first;worldX<cam*par+viewW+step;worldX+=step){
   const x=worldX-cam*par;if(x<-115||x>viewW+115)continue;
   tree(ctx,x,FLOOR-(layer?12:38),layer?.9:.66,clock,style,worldX+layer*11);
  }
 }
}
function drawMovingPlatform(ctx,m,cam,clock){
 const x=m.x-cam,y=m.currentY,w=m.w,h=m.h;
 ctx.save();ctx.shadowColor='#73fff0';ctx.shadowBlur=17;ctx.fillStyle='rgba(55,176,176,.35)';ctx.fillRect(x-4,y-7,w+8,h+9);ctx.restore();
 ctx.fillStyle='#233e51';ctx.fillRect(x,y+5,w,h+10);const g=ctx.createLinearGradient(x,y,x,y+9);g.addColorStop(0,'#d5fff0');g.addColorStop(.45,'#6ce5d2');g.addColorStop(1,'#307e83');ctx.fillStyle=g;ctx.fillRect(x,y,w,9);
 ctx.strokeStyle='rgba(225,255,232,.85)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+8,y+3);ctx.lineTo(x+w-8,y+3);ctx.stroke();
 for(let xx=x+18;xx<x+w-8;xx+=28){ctx.fillStyle='rgba(195,255,236,.7)';ctx.beginPath();ctx.arc(xx,y+5+Math.sin(clock*2+xx)*1.4,1.5,0,Math.PI*2);ctx.fill();}
}
function coin(ctx,c,clock,cam){
 if(c.taken)return;const x=c.x-cam,y=c.y+Math.sin(clock*4+c.x)*4,spin=.28+.72*Math.abs(Math.cos(clock*5+c.x));
 ctx.save();ctx.translate(x,y);ctx.scale(spin,1);ctx.shadowColor='#ffdf70';ctx.shadowBlur=13;const g=ctx.createLinearGradient(-12,-13,12,13);g.addColorStop(0,'#fff4b3');g.addColorStop(.34,'#ffd45e');g.addColorStop(.72,'#e79a2e');g.addColorStop(1,'#9d541f');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,10,13,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff1a3';ctx.lineWidth=2;ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#7d4b25';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText('W',0,4);ctx.restore();
}
function drawDragon(ctx,e,img,clock,cam,big=false){
 if(!img)return;const bob=Math.sin(clock*(big?1.35:2.8)+e.phase)*5,wing=Math.sin(clock*5+e.phase)*.035,x=e.x+e.w/2-cam,y=e.y+e.h/2+bob;
 ctx.save();ctx.translate(x,y);if(e.facing<0)ctx.scale(-1,1);ctx.rotate(wing);ctx.shadowColor=big?'rgba(157,78,218,.5)':'rgba(105,205,103,.38)';ctx.shadowBlur=big?17:8;
 const scale=big?1.32:1.3;ctx.drawImage(img,-e.w*scale/2,-e.h*scale/2,e.w*scale,e.h*scale);ctx.restore();
 if(e.hp<e.maxHp){const bw=e.w*(big?.86:.7),bx=x-bw/2,by=e.y-cam*0+e.h*.04+bob-10;ctx.fillStyle='rgba(20,27,35,.8)';ctx.fillRect(bx,by,bw,5);ctx.fillStyle='#ffc36b';ctx.fillRect(bx,by,bw*e.hp/e.maxHp,5);}
}
function drawGuardianBar(ctx,d,clock,cam){
 const x=d.x-cam,y=d.y+bobless(clock,d.phase);const w=d.w;
 ctx.fillStyle='rgba(20,16,28,.88)';ctx.fillRect(x,y-24,w,8);ctx.fillStyle=d.kind==='ancient'?'#d56ce6':'#e3ad67';ctx.fillRect(x,y-24,w*d.hp/d.maxHp,8);
 ctx.strokeStyle='rgba(255,255,255,.52)';ctx.lineWidth=1;ctx.strokeRect(x,y-24,w,8);
 ctx.fillStyle='#fff1d8';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(d.kind==='ancient'?'ANCIENT DRAGON':'ELDER DRAGON',x+w/2,y-30);ctx.textAlign='left';
}
function bobless(clock,phase){return Math.sin(clock*1.35+phase)*5;}
function drawBoss(ctx,b,sprite,clock,cam){
 const x=b.x+b.w/2-cam,y=b.y+b.h/2+bobless(clock,.4);
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#bb39fa';ctx.shadowBlur=24;
 if(sprite){ctx.filter='hue-rotate(245deg) saturate(1.4) brightness(.62)';ctx.drawImage(sprite,-b.w*.65,-b.h*.69,b.w*1.3,b.h*1.38);ctx.filter='none';}
 else{ctx.fillStyle='#311543';ctx.beginPath();ctx.ellipse(0,0,36,42,0,0,Math.PI*2);ctx.fill();}
 ctx.restore();ctx.fillStyle='#32113e';ctx.fillRect(x-52,y-b.h*.72,104,10);ctx.fillStyle='#f34c91';ctx.fillRect(x-52,y-b.h*.72,104*b.hp/b.maxHp,10);ctx.strokeStyle='#ffc5ec';ctx.strokeRect(x-52,y-b.h*.72,104,10);ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(b.title||'SHADOW WOODY KING',x,y-b.h*.72-7);ctx.textAlign='left';
}
function drawObstacle(ctx,o,cam,clock,FLOOR){
 const x=o.x-cam,y=o.y;
 ctx.save();ctx.shadowColor='rgba(10,15,17,.55)';ctx.shadowBlur=7;ctx.shadowOffsetY=5;
 if(o.type==='stump'){
  const g=ctx.createLinearGradient(x,0,x+o.w,0);g.addColorStop(0,'#4d372d');g.addColorStop(.5,'#976444');g.addColorStop(1,'#3b302d');ctx.fillStyle=g;ctx.fillRect(x+5,FLOOR-o.h+8,o.w-10,o.h-8);ctx.beginPath();ctx.ellipse(x+o.w/2,FLOOR-o.h+8,(o.w-10)/2,9,0,0,Math.PI*2);ctx.fill();ctx.restore();ctx.fillStyle='#d1a36a';ctx.beginPath();ctx.ellipse(x+o.w/2,FLOOR-o.h+7,(o.w-10)/2-4,5,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#77523b';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x+o.w/2,FLOOR-o.h+7,5,2,0,0,Math.PI*2);ctx.stroke();
 }else{
  const cy=FLOOR-o.h/2,g=ctx.createLinearGradient(0,cy-o.h/2,0,cy+o.h/2);g.addColorStop(0,'#b9824f');g.addColorStop(.4,'#704832');g.addColorStop(1,'#392d2b');ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,cy-o.h/2,o.w,o.h,o.h/2);ctx.fill();ctx.restore();ctx.strokeStyle='#d0a06b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+12,cy-3);ctx.bezierCurveTo(x+26,cy-12,x+32,cy+8,x+48,cy);ctx.moveTo(x+o.w-22,cy-5);ctx.lineTo(x+o.w-12,cy+5);ctx.stroke();ctx.fillStyle='#b58a61';ctx.beginPath();ctx.ellipse(x+4,cy,o.h*.4,o.h*.42,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#674934';ctx.stroke();
 }
}
function drawShadow(ctx,p,g,cam,FLOOR,solids){
 const center=p.x+p.w/2,bottom=p.y+p.h,surfaces=[...solids,...(g?.moving||[]).map(v=>({...v,y:v.currentY}))],under=surfaces.filter(s=>center>=s.x-25&&center<=s.x+s.w+25&&s.y>=bottom-8).sort((a,b)=>a.y-b.y)[0]||{y:FLOOR};
 const height=Math.max(0,under.y-bottom),size=1-clamp(height/470,0,.65),alpha=.32*(1-clamp(height/300,0,.75)),x=center-cam,y=under.y+2;
 ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='#132524';ctx.shadowColor='#162322';ctx.shadowBlur=6;ctx.beginPath();ctx.ellipse(x,y,24*size,7*size,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawItems(ctx,g,clock,cam,viewW){
 for(const c of g?.coins||[]){if(visibleForestSpan(c.x,0,cam,viewW))coin(ctx,c,clock,cam);}
 for(const power of g?.powerups||[]){if(power.taken||!visibleForestSpan(power.x,0,cam,viewW))continue;const x=power.x-cam,y=power.y+Math.sin(clock*3+power.x)*6;ctx.save();ctx.translate(x,y);ctx.rotate(clock*.7);ctx.shadowColor='#72f2ff';ctx.shadowBlur=20;const grad=ctx.createLinearGradient(-15,-15,15,15);grad.addColorStop(0,'#dcffff');grad.addColorStop(.5,'#66e8f6');grad.addColorStop(1,'#4489c2');polygon(ctx,[[0,-19],[15,0],[0,19],[-15,0]],grad,'#d8ffff',2);ctx.restore();}
 for(const f of g?.flames||[]){if(f.taken||!visibleForestSpan(f.x,0,cam,viewW))continue;const x=f.x-cam,y=f.y+Math.sin(clock*3+f.x)*5;ctx.save();ctx.shadowColor='#ff8d32';ctx.shadowBlur=17;ctx.fillStyle='#ffb537';ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ef5428';ctx.beginPath();ctx.moveTo(x,y-16);ctx.bezierCurveTo(x-15,y+1,x-7,y+12,x,y+9);ctx.bezierCurveTo(x+12,y+11,x+13,y-4,x+4,y-12);ctx.bezierCurveTo(x+5,y-2,x-1,y+1,x,y-16);ctx.fill();ctx.restore();}
 for(const s of g?.shots||[]){if(!visibleForestSpan(s.x,0,cam,viewW))continue;const x=s.x-cam,y=s.y;ctx.save();ctx.shadowColor='#ff751e';ctx.shadowBlur=17;ctx.fillStyle='#ffc33f';ctx.beginPath();ctx.ellipse(x,y,9,7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0a5';ctx.beginPath();ctx.arc(x+Math.sign(s.vx)*2,y-1,3,0,Math.PI*2);ctx.fill();ctx.restore();}
 for(const s of g?.enemyShots||[]){if(!visibleForestSpan(s.x,0,cam,viewW))continue;const x=s.x-cam,y=s.y;ctx.save();ctx.shadowColor=s.kind==='dragon-fire'?'#ff542a':'#ca54f2';ctx.shadowBlur=14;ctx.fillStyle=s.kind==='dragon-fire'?'#ff9d34':'#d67afa';ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0b3';ctx.beginPath();ctx.arc(x-2,y-2,2.5,0,Math.PI*2);ctx.fill();ctx.restore();}
 for(const v of g?.particles||[]){if(!visibleForestSpan(v.x,0,cam,viewW))continue;ctx.globalAlpha=clamp(v.life*2,0,1);ctx.fillStyle='#ffe18b';ctx.beginPath();ctx.arc(v.x-cam,v.y,3.5,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
}
export function renderForest2D(ctx,{g,cam,viewW,H,WORLD,FLOOR,solids,clock,sprite,smallDragonSprite,guardianDragonSprite}){
 const style=biomeFor(g?.art);
 paintBiome(ctx,cam,viewW,H,FLOOR,clock,style);drawTreeRows(ctx,cam,viewW,FLOOR,clock,style);
 const gaps=g?.waterGaps??[[620,760],[1330,1440],[2030,2140],[2760,2890],[3900,4020],[4480,4620],[5130,5280],[5690,5910],[6380,6550],[7080,7220]];
 for(const s of solids)drawTerrain(ctx,s,cam,viewW,FLOOR,style);
 for(const [a,b] of gaps)drawWater(ctx,a,b,cam,viewW,FLOOR,H,clock,style);
 if(g?.chase)drawDragonBridge(ctx,g.chase,cam,viewW,FLOOR);
 for(const m of g?.moving||[]){if(visibleForestSpan(m.x,m.w,cam,viewW))drawMovingPlatform(ctx,m,cam,clock);}
 for(const c of g?.crumble||[]){if(c.fallen||!visibleForestSpan(c.x,c.w,cam,viewW))continue;const wobble=c.triggered?Math.sin(clock*46)*3:0;ctx.save();ctx.translate(wobble,c.triggered?Math.sin(clock*37)*2:0);const x=c.x-cam,y=c.y;ctx.shadowColor='rgba(6,16,21,.4)';ctx.shadowBlur=8;ctx.fillStyle=c.triggered?'#805440':'#6e5140';ctx.fillRect(x,y,c.w,c.h);ctx.shadowBlur=0;ctx.fillStyle=c.triggered?'#e6ad75':'#b9db7a';ctx.fillRect(x,y,c.w,5);ctx.strokeStyle='#382f35';ctx.lineWidth=2;for(let xx=x+19;xx<x+c.w-8;xx+=25){ctx.beginPath();ctx.moveTo(xx,y+5);ctx.lineTo(xx-6,y+15);ctx.stroke();}ctx.restore();}
 for(const o of g?.logs||[]){if(visibleForestSpan(o.x,o.w,cam,viewW))drawObstacle(ctx,o,cam,clock,FLOOR);}
 // Trees and gates are placed behind collectible and combat actors.
 for(const cp of g?.checkpointXs??(g?.art?[]:[2160,4700,5980,7310])){const x=cp-cam;if(x<-30||x>viewW+30)continue;ctx.fillStyle='#8c704c';ctx.fillRect(x,FLOOR-101,6,101);polygon(ctx,[[x+6,FLOOR-98],[x+52,FLOOR-85],[x+6,FLOOR-67]],style.lip[1],style.lip[0],1.5);}
 if(g?.art!=='bonus'&&!g?.bonus){
  const end=g?.config?.end??WORLD-90, px=end-90-cam;
  if(px>-76&&px<viewW+76){
   const py=FLOOR-59,pulse=Math.sin(clock*2.1)*.08+.94;ctx.save();ctx.translate(px,py);
   ctx.strokeStyle=style.earth[1];ctx.lineWidth=14;ctx.beginPath();ctx.ellipse(0,0,31,57,0,0,Math.PI*2);ctx.stroke();
   ctx.shadowColor=style.light;ctx.shadowBlur=12;ctx.strokeStyle=style.light;ctx.lineWidth=3.4;ctx.beginPath();ctx.ellipse(0,0,29,55,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle=style.light+'22';ctx.fill();
   ctx.globalAlpha=pulse;for(let i=0;i<8;i++){const angle=i*Math.PI/4+clock*.12;ctx.fillStyle=style.light;ctx.fillRect(Math.cos(angle)*24-1,Math.sin(angle)*48-1,2.4,2.4);}
   ctx.restore();
  }
 }
 drawItems(ctx,g,clock,cam,viewW);
 for(const e of g?.enemies||[]){if(!e.alive||!visibleForestSpan(e.x,e.w,cam,viewW))continue;drawDragon(ctx,e,smallDragonSprite,clock,cam,false);if(e.hp<e.maxHp){const x=e.x-cam,y=e.y-8;ctx.fillStyle='rgba(15,25,25,.75)';ctx.fillRect(x+15,y,e.w-30,4);ctx.fillStyle='#ffc36b';ctx.fillRect(x+15,y,(e.w-30)*e.hp/e.maxHp,4);}}
 if(g?.guardian?.alive&&visibleForestSpan(g.guardian.x,g.guardian.w,cam,viewW)){drawDragon(ctx,g.guardian,guardianDragonSprite,clock,cam,true);drawGuardianBar(ctx,g.guardian,clock,cam);}
 for(const s of g?.shadows||[]){if(s.hp<=0||!visibleForestSpan(s.x,44,cam,viewW))continue;const x=s.x-cam;ctx.save();ctx.shadowColor='#c052ff';ctx.shadowBlur=17;ctx.fillStyle='#392257';ctx.beginPath();ctx.ellipse(x+22,FLOOR-28,22,28,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ec55cb';ctx.beginPath();ctx.arc(x+14,FLOOR-38,4,0,Math.PI*2);ctx.arc(x+30,FLOOR-38,4,0,Math.PI*2);ctx.fill();ctx.restore();}
 if(g?.boss?.alive&&visibleForestSpan(g.boss.x,g.boss.w,cam,viewW,140))drawBoss(ctx,g.boss,sprite,clock,cam);
 if(g?.chase)drawChasingDragon(ctx,g.chase,cam,viewW,H,guardianDragonSprite,g.player.x);
 if(g?.player){drawShadow(ctx,g.player,g,cam,FLOOR,solids);drawWoodyRunner(ctx,g.player,clock,cam);}
}
