import { CHASE_START } from './dragonChase.mjs';

export function drawDragonBridge(ctx,chase,cam,width,floor){
 for(const {a,b,boards} of chase.decks){
  if(b<cam-55||a>cam+width+55)continue;
  const x=a-cam,end=b-cam;
  ctx.save();
  ctx.lineWidth=4;
  for(const anchor of [x,end]){
   ctx.fillStyle='#77462f';ctx.fillRect(anchor-4,floor-51,8,66);
   ctx.fillStyle='#e2aa69';ctx.fillRect(anchor-5,floor-44,10,5);
  }
  ctx.strokeStyle='#c89151';
  ctx.beginPath();ctx.moveTo(x,floor-37);
  if(boards.every(v=>v.fallenAt===null)){
   ctx.quadraticCurveTo((x+end)/2,floor-12,end,floor-37);
  }else{
   ctx.quadraticCurveTo(x+18,floor+3,x+33,floor+36);
   ctx.moveTo(end-35,floor+24);ctx.quadraticCurveTo(end-15,floor+11,end,floor-37);
  }
  ctx.stroke();
  for(let i=0;i<boards.length;i++){
   const board=boards[i],drop=board.fallenAt===null?0:chase.elapsed-board.fallenAt;
   if(drop>.78)continue;
   ctx.save();ctx.translate(board.x-cam+board.w/2,floor+drop*drop*175);
   if(drop){ctx.rotate(drop*(i%2===0?2.8:-2.1));ctx.globalAlpha=1-drop;}
   ctx.fillStyle=i%2?'#9b613b':'#b27444';ctx.fillRect(-board.w/2,0,board.w-1,13);
   ctx.fillStyle='#e7ae6e';ctx.fillRect(-board.w/2,0,board.w-1,3);
   ctx.fillStyle='#634030';ctx.fillRect(-board.w/2+3,4,3,3);
   if(board.fallenAt===null&&chase.status==='running'&&board.x<chase.front+48){
    ctx.strokeStyle='#42241f';ctx.lineWidth=1.5;ctx.beginPath();
    ctx.moveTo(2,1);ctx.lineTo(-2,6);ctx.lineTo(3,10);ctx.stroke();
   }
   ctx.restore();
  }
  ctx.restore();
 }
 const sign=CHASE_START-cam-106;
 if(sign<-38||sign>width+38)return;
 ctx.save();ctx.translate(sign,floor-108);
 ctx.fillStyle='#633d2c';ctx.fillRect(-4,15,8,94);
 ctx.beginPath();ctx.roundRect(-41,-7,82,29,6);ctx.fillStyle='#352634';ctx.fill();
 ctx.strokeStyle='#f0bd7d';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle='#ffe2a9';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText('ROPE BRIDGE',0,8);ctx.restore();
}
export function drawChasingDragon(ctx,chase,cam,width,height,img,playerX){
 if(chase.status!=='running')return;
 const front=chase.front-cam,t=chase.elapsed;
 const urgency=Math.max(0,1-(playerX-chase.front)/285);
 const heat=ctx.createLinearGradient(0,0,width*.5,0);
 heat.addColorStop(0,'rgba(144,44,28,'+(.17+urgency*.29)+')');heat.addColorStop(1,'rgba(144,44,28,0)');
 ctx.fillStyle=heat;ctx.fillRect(0,0,width,height);
 if(front<-45||front>width+285)return;
 ctx.save();ctx.translate(front-108,328+Math.sin(t*7)*9);ctx.rotate(Math.sin(t*6)*.035);
 if(img){
  ctx.filter='sepia(.38) saturate(1.7)';
  ctx.shadowColor='#d7603b';ctx.shadowBlur=23;
  ctx.drawImage(img,-142,-115,284,213);
  ctx.filter='none';ctx.shadowBlur=0;
 }else{
  ctx.fillStyle='#682b39';ctx.beginPath();
  ctx.ellipse(-30,7,82,46,-.1,0,Math.PI*2);ctx.ellipse(70,-21,43,32,0,0,Math.PI*2);ctx.fill();
 }
 for(let i=0;i<10;i++){
  const phase=(t*(1.9+(i%3)*.2)+i*.173)%1;
  ctx.globalAlpha=(1-phase)*.75;ctx.fillStyle=i%2?'#ff8b45':'#ffe395';
  const x=88-phase*(130+i*12),y=-6-i*5-phase*65;
  ctx.fillRect(x,y,2+i%3,2+i%3);
 }
 ctx.restore();
}
