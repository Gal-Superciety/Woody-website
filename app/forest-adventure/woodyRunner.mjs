/** WOODY’s original animated side-view rig. Render only: never changes physics or scores. */
const INK='#0a182e';
const SHAPES={
 tail:'M35 73 Q16 79 9 67 Q7 80 20 85 Q28 89 39 83Z',
 body:'M40 60 Q55 58 65 67 Q74 78 66 90 Q52 99 37 88 Q31 74 40 60Z',
 bib:'M43 69 L52 71 L63 68 Q71 83 63 91 Q50 98 39 88Z',
 bibLight:'M42 81 Q53 89 65 83 Q63 91 56 93 Q45 94 41 88Z',
 bibPocket:'M49 78 L59 77 L60 83 Q54 87 49 83Z',
 strapFar:'M58 67 L61 61 L67 63 L64 73 L58 74Z',
 strapNear:'M40 66 L45 61 L50 65 L50 76 L43 76Z',
 backArm:'M60 66 Q70 64 73 70 L80 76 Q81 82 75 84 L65 78Z',
 arm:'M40 63 Q48 63 50 71 L45 83 Q42 90 35 86 Q31 84 33 79 L35 70 Q37 65 40 63Z',
 glove:'M33 78 Q35 76 41 78 Q47 78 46 83 Q45 88 40 90 Q34 91 31 87 Q30 84 33 78Z',
 shoe:'M-8 -8 Q-2 -12 7 -8 L11 -5 Q19 -5 22 -1 Q23 4 17 6 L-9 6 Q-13 6 -13 1 L-12 -4Z',
 sole:'M-12 1 Q2 4 21 0 Q23 4 17 6 L-9 6 Q-13 6 -12 1Z',
 heel:'M-10 -5 L-5 -7 L-3 0 L-11 0Z',
 crest:'M32 30 Q21 24 19 14 Q25 17 34 17 Q28 12 27 3 Q34 8 44 11 Q43 7 47 2 Q52 11 64 14 L68 27Z',
 crestLight:'M29 9 Q37 14 46 15 Q45 12 47 8 Q53 15 62 17 L64 22 Q45 17 36 21Z',
 head:'M31 25 Q42 12 62 19 Q79 22 83 39 Q88 53 76 63 Q64 74 46 69 Q29 67 24 51 Q19 35 31 25Z',
 headLight:'M29 32 Q38 17 59 20 Q73 22 80 32 Q68 27 55 31 Q47 33 42 39 L28 42Z',
 face:'M54 31 Q66 24 75 33 Q83 39 82 53 Q81 63 68 66 Q53 67 48 59 Q43 53 47 44 Q50 36 54 31Z',
 brow:'M54 38 Q62 31 71 35',
 beakTop:'M67 47 Q77 40 86 43 Q96 46 99 51 L87 56 L72 57 Q66 55 67 47Z',
 beakLow:'M70 55 Q83 56 95 52 Q90 61 79 62 Q71 62 70 55Z',
 beakHighlight:'M73 47 Q83 43 90 47 Q84 48 77 51Z',
 headBand:'M27 39 Q25 21 39 18 Q43 16 48 17',
 earCup:'M26 37 Q34 33 41 39 L42 53 Q42 63 33 64 Q25 64 22 55 L21 45 Q21 39 26 37Z',
 earLight:'M26 44 Q31 40 35 45 L36 53 Q35 59 30 58 Q26 57 25 52Z',
};
let vectorPaths;
function assets(){
 if(!vectorPaths)vectorPaths=Object.fromEntries(Object.entries(SHAPES).map(([name,data])=>[name,new Path2D(data)]));
 return vectorPaths;
}
function paint(ctx,paths,name,fill,line=INK,width=3.4){
 const p=paths[name];
 if(fill){ctx.fillStyle=fill;ctx.fill(p);}
 if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke(p);}
}
function oval(ctx,x,y,rX,rY,fill,stroke,width=2){
 ctx.beginPath();ctx.ellipse(x,y,rX,rY,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function segment(ctx,x0,y0,x1,y1,color,width){
 ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}

export function woodyRunnerPose(player,clock){
 const moving=player.ground&&Math.abs(player.vx)>20;
 const phase=clock*22;
 const stride=moving?Math.sin(phase):0,counter=moving?Math.cos(phase):0;
 const hurt=player.invuln>1.19;
 const airborne=!player.ground,jumping=airborne&&player.vy<0;
 return {
  name:hurt?'hurt':jumping?'jump':airborne?'fall':moving?'run':'idle',
  stride,
  swing:moving?stride*.47:jumping?-.45:airborne?.33:0,
  bodyY:moving?-Math.abs(counter)*2.8:airborne?0:Math.sin(clock*3.1)*.7,
  lean:hurt?-.13:moving?.09:jumping?-.065:airborne?.11:0,
  nearX:airborne?(jumping?14:6):8+stride*12,
  farX:airborne?(jumping?-14:-9):-7-stride*12,
  nearY:airborne?(jumping?-10:-4):-Math.max(0,counter)*9,
  farY:airborne?(jumping?-3:-9):-Math.max(0,-counter)*9,
  blink:!hurt&&!airborne&&clock%3.8>3.64,
  firing:player.shotCooldown>.16,
  hurt,
 };
}
function leg(ctx,paths,rootX,footX,footY,back){
 segment(ctx,rootX,86,footX,101+footY,INK,12);
 segment(ctx,rootX,86,footX,101+footY,back?'#0c6574':'#168ba0',7);
 ctx.save();ctx.translate(footX,102+footY);
 paint(ctx,paths,'shoe',back?'#c76935':'#f1a13d');
 paint(ctx,paths,'sole',back?'#7b484a':'#693b44',null);
 paint(ctx,paths,'heel',back?'#f7a460':'#ffce67',null);
 if(!back)segment(ctx,3,-7,10,-4,'#ffec9e',2.2);
 ctx.restore();
}

export function drawWoodyRunner(ctx,player,clock,cam){
 const paths=assets(),pose=woodyRunnerPose(player,clock);
 const s=.68,footX=player.x+player.w/2-cam,footY=player.y+player.h;
 ctx.save();ctx.translate(footX,footY);ctx.scale((player.facing||1)*s,s);ctx.translate(-49,-109);
 ctx.lineCap='round';ctx.lineJoin='round';
 if(player.invuln>0&&!pose.hurt)ctx.globalAlpha*=.82;
 leg(ctx,paths,43,43+pose.farX,pose.farY,true);
 leg(ctx,paths,59,54+pose.nearX,pose.nearY,false);
 ctx.save();ctx.translate(49,87+pose.bodyY);ctx.rotate(pose.lean);ctx.translate(-49,-87);
 paint(ctx,paths,'tail','#174574');
 ctx.save();ctx.translate(65,67);ctx.rotate(-pose.swing*.75);ctx.translate(-65,-67);
 paint(ctx,paths,'backArm','#236789');ctx.restore();
 paint(ctx,paths,'body','#22698e');
 paint(ctx,paths,'bib','#18a8aa');paint(ctx,paths,'bibLight','#13788b',null);
 paint(ctx,paths,'strapFar','#1e9097',INK,2.1);paint(ctx,paths,'strapNear','#5ddbc6',INK,2.2);
 paint(ctx,paths,'bibPocket','#0c798d',INK,1.8);
 oval(ctx,46,74,2.4,2.4,'#ffdc6b',INK,1.2);
 ctx.save();ctx.translate(41,67);ctx.rotate(pose.firing?-.69:pose.swing);ctx.translate(-41,-67);
 paint(ctx,paths,'arm','#2a8eb2');
 paint(ctx,paths,'glove','#f6e8be',INK,2.8);
 segment(ctx,33,83,42,84,'#bd9b73',1.8);
 ctx.restore();
 ctx.save();ctx.translate(48,58);ctx.rotate(pose.hurt?-.12:pose.firing?.085:0);ctx.translate(-48,-58);
 paint(ctx,paths,'crest','#f47832');paint(ctx,paths,'crestLight','#ffc250',null);
 paint(ctx,paths,'head','#2279a6');paint(ctx,paths,'headLight','#45a7c7',null);
 paint(ctx,paths,'face','#fff0c8',INK,2.5);
 if(pose.blink){segment(ctx,57,45,68,46,INK,2.8);}
 else{
  oval(ctx,64,43,7.7,9.3,'#fffdf0',INK,2.1);
  oval(ctx,67,44,4.1,6,'#64d86b',INK,1.2);
  oval(ctx,68,44,2.15,3.8,INK);oval(ctx,68.8,41.8,1.15,1.15,'#fff');
 }
 paint(ctx,paths,'brow',null,INK,3.1);
 paint(ctx,paths,'beakLow','#d95f2d',INK,2.9);
 paint(ctx,paths,'beakTop','#ffaf3d',INK,3.1);
 paint(ctx,paths,'beakHighlight','#ffdb71',null);
 paint(ctx,paths,'headBand',null,INK,7);
 paint(ctx,paths,'headBand',null,'#346b8a',3.3);
 paint(ctx,paths,'earCup','#122e54');paint(ctx,paths,'earLight','#26c3d6',INK,1.6);
 oval(ctx,30,51,2.6,2.6,'#d5fff3',null);
 ctx.restore();
 ctx.restore();
 ctx.restore();
}
