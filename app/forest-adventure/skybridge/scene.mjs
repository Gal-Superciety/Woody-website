import { COURSE, FINISH, GATES, GEMS, HEIGHT, PLAYER, WIDTH } from './trial.mjs';

function shape(c, points, fill) {
  c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath(); c.fillStyle=fill; c.fill();
}
function orb(c,x,y,r,color) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=color; c.fill();
}
function line(c,x,y,x2,y2,color,w=1) {
  c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.strokeStyle=color; c.lineWidth=w; c.stroke();
}
function pine(c,x,y,s,color) {
  shape(c, [[x,y-s],[x-s*.19,y-s*.53],[x-s*.1,y-s*.53],[x-s*.29,y],[x+s*.29,y],[x+s*.1,y-s*.53],[x+s*.19,y-s*.53]],color);
}
function bird(c,x,y,facing,tick,ghost=false,ground=true) {
  c.save();
  c.translate(x+PLAYER.w/2,y+PLAYER.h/2);
  c.scale(facing,1);
  c.globalAlpha=ghost?.46:1;
  const foot=ground?Math.sin(tick*.45)*2:1;
  orb(c,-2,4,8,ghost?'#75e4ff':'#18689b');
  shape(c,[[-8,2],[-15,-1],[-10,7],[-5,7]],ghost?'#75e4ff':'#307fb7');
  orb(c,1,-5,9,ghost?'#87e4ff':'#2ea0d5');
  shape(c,[[-7,-9],[-8,-18],[-2,-16],[2,-13],[5,-17],[6,-10]],ghost?'#9cf6ff':'#ff963e');
  orb(c,4,-4,4,'#eaf6ff'); orb(c,5,-4,1.9,'#061b2b');
  shape(c,[[8,-3],[16,0],[7,2]],ghost?'#b8f5ff':'#ffd770');
  line(c,-4,10,-7-foot,14,'#ffc76e',3); line(c,3,10,5+foot,14,'#ffb04d',3);
  c.restore();
}
export function renderTrial(canvas,s,ghostPath) {
  const c=canvas.getContext('2d'); if (!c) return;
  c.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
  const x=s.x/100, y=s.y/100, tick=s.ticks;
  const camera=Math.max(0,Math.min(2122-WIDTH,x-100));
  const sky=c.createLinearGradient(0,0,0,HEIGHT);
  sky.addColorStop(0,'#080e30'); sky.addColorStop(.58,'#283369'); sky.addColorStop(1,'#a57286');
  c.fillStyle=sky; c.fillRect(0,0,WIDTH,HEIGHT);
  for(let i=0;i<42;i++){
    const sx=((i*113-camera*.07)%WIDTH+WIDTH)%WIDTH;
    orb(c,sx,9+i*19%93,i%11===0?1.35:.65,i%4===0?'#dca6df':'#8cace5');
  }
  const moon=329-camera*.035, glow=c.createRadialGradient(moon,46,5,moon,46,56);
  glow.addColorStop(0,'#e9adff88'); glow.addColorStop(1,'#e9adff00');
  c.fillStyle=glow; c.fillRect(moon-56,0,112,104); orb(c,moon,46,27,'#f4c8ed');
  for (let layer=0;layer<3;layer++) {
    const off=camera*(.14+layer*.16), col=['#35457a','#25385e','#192942'][layer];
    const start=Math.floor(off/75)-1;
    for(let i=start;i<start+9;i++){
      const xx=i*75-off, h=54+Math.abs(i*29%64)+layer*11;
      pine(c,xx+31,206+layer*7,h,col);
      pine(c,xx+56,217+layer*5,h*.65,col);
    }
  }
  c.save(); c.translate(-camera,0);
  COURSE.forEach(([px,w,top],i)=>{
    if (px+w<camera-20||px>camera+WIDTH+20)return;
    const floor=c.createLinearGradient(0,top,0,top+55);
    floor.addColorStop(0,'#315869'); floor.addColorStop(1,'#162743');
    shape(c,[[px,top],[px+w,top],[px+w-9,top+19],[px+w*.65,top+30],[px+w*.54,top+48],[px+13,top+23]],floor);
    line(c,px,top,px+w,top,'#97e0c3',2);
    for(let n=9;n<w-2;n+=22) shape(c,[[px+n,top+5],[px+n+9,top+6],[px+n+3,top+14]],'#65948e');
    if(i>0&&i!==GATES[GATES.length-1]){
      const [last,lastW,lastTop]=COURSE[i-1];
      c.beginPath(); c.moveTo(last+lastW,lastTop+13); c.quadraticCurveTo(px-24,Math.max(top,lastTop)+36,px,top+13);
      c.strokeStyle='#c1a8da69'; c.stroke();
    }
  });
  GATES.slice(1).forEach((index,i)=>{
    const [px,,top]=COURSE[index], gx=px+24, on=s.gate>=i+1, color=on?'#92ffd0':'#b8b2f3';
    line(c,gx-14,top,gx-14,top-34,color,2); line(c,gx+14,top,gx+14,top-34,color,2);
    line(c,gx-14,top-34,gx+14,top-34,color,2); orb(c,gx,top-34,4,color);
  });
  for (let i=0;i<GEMS.length;i++){
    if(s.gems&(1<<i))continue;
    const [gx,gy]=GEMS[i];
    if(gx<camera-10||gx>camera+WIDTH+10)continue;
    const by=gy+Math.sin(tick*.12+i)*2;
    orb(c,gx,by,9,'#e9ac5840');
    shape(c,[[gx,by-6],[gx+5,by],[gx,by+6],[gx-5,by]],'#ffd477');
    shape(c,[[gx,by-6],[gx+5,by],[gx,by+1],[gx-5,by]],'#fff0ac');
  }
  line(c,FINISH,196,FINISH,129,'#ebecff',2);
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){
    c.fillStyle=(row+col)%2?'#374483':'#f0ebff';
    c.fillRect(FINISH+1+col*5,130+row*5,5,5);
  }
  if(ghostPath && ghostPath[tick]) {
    const [gx,gy,gf]=ghostPath[tick]; bird(c,gx/100,gy/100,gf,tick,true);
  }
  bird(c,x,y,s.facing,tick,false,s.ground && Math.abs(s.vx)>80);
  c.restore();
}
