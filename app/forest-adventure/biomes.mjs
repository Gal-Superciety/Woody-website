// Procedural scenery is decorative: map solids alone determine collisions.
const themes = {
 forest: {sky:['#081b35','#265c76','#c8cf8c'],light:'#fff3ae',mount:['#527b7f','#376c66','#24564f'],fog:'#a8d7a6',earth:['#5c4d39','#222d2d'],lip:['#dff2a3','#7c9f55','#386747'],water:['#73e8de','#197c9d','#103a62'],feature:'grove'},
 woods: {sky:['#191422','#7c4651','#efb973'],light:'#ffdc91',mount:['#9d7165','#654655','#3c3439'],fog:'#ffce92',earth:['#583a37','#241f2a'],lip:['#ffd17f','#b27a4b','#633e39'],water:['#f0ba92','#a6546b','#462b49'],feature:'grove'},
 shadow: {sky:['#0b0925','#342751','#814672'],light:'#ffb7eb',mount:['#4b365f','#37284f','#25213d'],fog:'#d18cef',earth:['#473254','#211a32'],lip:['#edd2ff','#9e6db1','#573b77'],water:['#e4a6f2','#783bad','#32245c'],feature:'ruins'},
 cavern: {sky:['#080b1b','#142a48','#275364'],light:'#9cf6ed',mount:['#233d58','#172c46','#111f38'],fog:'#5de0dd',earth:['#344264','#11172c'],lip:['#b9fff0','#4f9ea9','#294d6c'],water:['#83fff5','#167794','#14264c'],feature:'crystal'},
 summit: {sky:['#182749','#5486ae','#e8cbb1'],light:'#fef6d7',mount:['#8cabc0','#597b99','#384b67'],fog:'#e4eefc',earth:['#4c6281','#22283f'],lip:['#f0fff9','#a4c5dc','#597d9d'],water:['#b9edff','#489cc5','#294a79'],feature:'summits'},
 bonus: {sky:['#150f1e','#49323a','#856147'],light:'#ffd46f',mount:['#62453d','#4d3540','#352738'],fog:'#ffe093',earth:['#634735','#291f2c'],lip:['#fff0aa','#c88e54','#774943'],water:['#ffda88','#be7449','#663c43'],feature:'vault'}
};
export const biomeFor = art => Object.hasOwn(themes,art)?themes[art]:themes.forest;
const clamp = (n,a,b)=>Math.max(a,Math.min(n,b));
const wave = n => {const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
const band=(ctx,stops,x,y,xx,yy)=>{const g=ctx.createLinearGradient(x,y,xx,yy);stops.forEach(([stop,color])=>g.addColorStop(stop,color));return g;};
const arc=(ctx,x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
const outline=(ctx,xy)=>{ctx.beginPath();ctx.moveTo(...xy[0]);for(let n=1;n<xy.length;n++)ctx.lineTo(...xy[n]);ctx.closePath();};
const silhouettes = ['#173d43','#563a49','#201a37','#111b32','#304361','#392738'];

function ridges(ctx,cam,w,h,style){
 const jagged=style.feature==='summits'||style.feature==='crystal';
 for(let layer=0;layer<3;layer++){
  const step=[270,215,156][layer],speed=[.09,.18,.31][layer],offset=cam*speed;
  const floor=h*[.76,.81,.86][layer],begin=Math.floor(offset/step)-2,finish=Math.ceil((offset+w)/step)+2;
  ctx.fillStyle=style.mount[layer];ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(begin*step-offset,floor-22);
  for(let i=begin;i<=finish;i++){
   const x=i*step-offset,peak=floor-h*(.17+wave(i+layer*31)*.17+(2-layer)*.045);
   if(jagged){ctx.lineTo(x+step*.28,peak+step*.20);ctx.lineTo(x+step*(.47+wave(i+10)*.22),peak);ctx.lineTo(x+step*.86,floor-h*.09);ctx.lineTo(x+step,floor-h*.055);}
   else ctx.bezierCurveTo(x+step*.16,peak+h*.15,x+step*.39,peak,x+step*.54,peak),ctx.bezierCurveTo(x+step*.75,peak+h*.02,x+step*.83,floor-h*.07,x+step,floor-h*.055);
  }
  ctx.lineTo(w+step,h);ctx.closePath();ctx.fill();
 }
}
function pine(ctx,x,y,s){
 ctx.moveTo(x-3*s,y);ctx.lineTo(x-2*s,y-30*s);ctx.lineTo(x-23*s,y-31*s);ctx.lineTo(x-12*s,y-48*s);ctx.lineTo(x-18*s,y-48*s);ctx.lineTo(x-8*s,y-61*s);ctx.lineTo(x-12*s,y-61*s);ctx.lineTo(x,y-83*s);ctx.lineTo(x+12*s,y-61*s);ctx.lineTo(x+8*s,y-61*s);ctx.lineTo(x+18*s,y-48*s);ctx.lineTo(x+12*s,y-48*s);ctx.lineTo(x+23*s,y-31*s);ctx.lineTo(x+2*s,y-30*s);ctx.lineTo(x+3*s,y);ctx.closePath();
}
function grove(ctx,cam,w,floor,style){
 for(let layer=0;layer<2;layer++){
  const speed=.34+layer*.20, offset=cam*speed, step=layer?33:22;
  ctx.save();ctx.globalAlpha=layer?.79:.52;ctx.fillStyle=silhouettes[style.feature==='summits'?4:style.sky===themes.woods.sky?1:0];
  ctx.beginPath();
  for(let i=Math.floor(offset/step)-2;i<Math.ceil((offset+w)/step)+2;i++){
   const k=wave(i+layer*59), x=i*step-offset;
   pine(ctx,x,floor+(layer?1:-43)+k*17,(layer?.73:.45)+k*(layer?.80:.44));
  }
  ctx.fill();ctx.restore();
 }
}
function vault(ctx,cam,w,floor,style){
 const stride=220,off=cam*.46;
 for(let i=Math.floor(off/stride)-1;i<Math.ceil((off+w)/stride)+1;i++){
  const x=i*stride-off,base=floor-22,top=base-164;
  ctx.strokeStyle='#ad774a';ctx.lineWidth=7;ctx.globalAlpha=.35;
  ctx.beginPath();ctx.moveTo(x,base);ctx.lineTo(x,top+55);ctx.quadraticCurveTo(x,top+13,x+stride*.5,top-5);ctx.quadraticCurveTo(x+stride,top+13,x+stride,top+55);ctx.lineTo(x+stride,base);ctx.stroke();ctx.globalAlpha=1;
  ctx.fillStyle='#37242a';ctx.fillRect(x-11,top+54,22,base-top-53);ctx.fillStyle='#b18651';ctx.fillRect(x-13,top+55,26,4);ctx.fillRect(x-13,base-3,26,4);
  ctx.fillStyle='#ad774a';ctx.globalAlpha=.22;ctx.fillRect(x-7,top+60,3,base-top-63);ctx.globalAlpha=1;
  const ax=x+stride*.5,ay=top+44;ctx.fillStyle=style.light;outline(ctx,[[ax,ay-16],[ax+8,ay],[ax,ay+16],[ax-8,ay]]);ctx.fill();
  const g=ctx.createRadialGradient(ax,ay,1,ax,ay,38);g.addColorStop(0,'#ffd77c55');g.addColorStop(1,'#ffd77c00');ctx.fillStyle=g;ctx.fillRect(ax-38,ay-38,76,76);
 }
}
function columns(ctx,cam,w,h,floor,style){
 const isCave=style.feature==='crystal', off=cam*.41, step=isCave?136:186;
 ctx.fillStyle=isCave?silhouettes[3]:silhouettes[2];
 if(isCave){
  ctx.beginPath();ctx.moveTo(0,0);
  for(let i=Math.floor(off/56)-1;i<Math.ceil((off+w)/56)+2;i++){
   const x=i*56-off,k=wave(i+172);ctx.lineTo(x,24+k*31);ctx.lineTo(x+24,44+k*h*.21);ctx.lineTo(x+56,19+k*30);
  }ctx.lineTo(w+56,0);ctx.closePath();ctx.fill();
 }
 for(let i=Math.floor(off/step)-1;i<Math.ceil((off+w)/step)+1;i++){
  const x=i*step-off,k=wave(i+71),s=48+k*63,base=floor-8,top=base-s;
  if(isCave){
   ctx.fillStyle='#27515f';outline(ctx,[[x-32,base],[x-24,top+21],[x-9,top+6],[x+2,base],[x+12,top-23],[x+29,top-32],[x+40,base]]);ctx.fill();
   ctx.fillStyle='#67bcb65c';outline(ctx,[[x+2,base],[x+12,top-23],[x+29,top-32],[x+19,base]]);ctx.fill();
   ctx.fillStyle='#b6eeea80';ctx.fillRect(x+12,top-22,2,14);
  }else{
   ctx.fillStyle='#271f3d';outline(ctx,[[x-10,base],[x-12,top+7],[x-20,top+6],[x-20,top],[x+17,top],[x+15,top+6],[x+9,top+7],[x+11,base]]);ctx.fill();
   ctx.fillStyle='#c398cb35';ctx.fillRect(x-9,top+11,2,s-12);
   ctx.strokeStyle='#553962';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x+10,top+18);ctx.quadraticCurveTo(x+45,top-34,x+83,top-3);ctx.stroke();
   ctx.fillStyle='#e7a5e8a6';arc(ctx,x+6,top+22,2.4);
  }
 }
}
const backdropCache = new WeakMap();
function backdrop(ctx,w,h,style){
 const prior=backdropCache.get(ctx);
 const cached=prior?.w===w&&prior.h===h&&prior.style===style;
 if(cached)return prior;
 const x=w*(style.feature==='ruins'?.76:.78),y=h*.19,r=h*(style.feature==='vault'?.19:.38);
 const glow=ctx.createRadialGradient(x,y,h*.018,x,y,r);glow.addColorStop(0,style.light+'66');glow.addColorStop(.31,style.light+'23');glow.addColorStop(1,style.light+'00');
 const result={w,h,style,sky:band(ctx,[[0,style.sky[0]],[.56,style.sky[1]],[1,style.sky[2]]],0,0,0,h),glow,x,y,
  haze:band(ctx,[[0,style.fog+'00'],[.46,style.fog+'32'],[1,style.fog+'00']],0,h*.53,0,h*.85)};
 backdropCache.set(ctx,result);return result;
}
export function paintBiome(ctx,cam,w,h,floor,clock,style){
 const b=backdrop(ctx,w,h,style);
 ctx.fillStyle=b.sky;ctx.fillRect(0,0,w,h);ctx.fillStyle=b.glow;ctx.fillRect(0,0,w,h);
 if(style.feature!=='crystal'&&style.feature!=='vault'){
  ctx.fillStyle=style.light;arc(ctx,b.x,b.y,h*(style.feature==='summits'?.055:.045));
  for(let i=0;i<5;i++){
   const x=(i*163-cam*.055)%(w+200),y=h*(.12+i*.07);ctx.fillStyle=style.fog+(style.feature==='ruins'?'18':'36');
   ctx.fillRect(x,y,46+i*10,3);ctx.fillRect(x+18,y+4,65+i*8,2);
  }
 }
 ridges(ctx,cam,w,h,style);
 ctx.fillStyle=b.haze;ctx.fillRect(0,h*.53,w,h*.32);
 if(style.feature==='grove'||style.feature==='summits')grove(ctx,cam,w,floor,style);
 else if(style.feature==='vault')vault(ctx,cam,w,floor,style);
 else columns(ctx,cam,w,h,floor,style);
 const roll=w+64;ctx.fillStyle=style.light;
 for(let i=0;i<16;i++){
  const x=((i*179-cam*.31+Math.sin(clock*.38+i)*11)%roll+roll)%roll-32,
   y=clamp(h*(.23+wave(i)*.54)+Math.sin(clock*.51+i)*4,4,floor-11);
  ctx.globalAlpha=.13+(i%4)*.105;
  arc(ctx,x,y,1+(i%3)*.65);
 }
 ctx.globalAlpha=1;
}
