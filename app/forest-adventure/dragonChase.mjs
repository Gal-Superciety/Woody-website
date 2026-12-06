export const CHASE_START=4740;
export const CHASE_LIP=4815;
export const CHASE_EXIT=5280;
export const CHASE_BRIDGES=[[CHASE_LIP,4988],[5056,5220]];
const CHASE_GRACE=.85;

export function createDragonChase(floor){
 const decks=CHASE_BRIDGES.map(([a,b])=>{
  const count=Math.ceil((b-a)/22),w=(b-a)/count;
  return {a,b,boards:Array.from({length:count},(_,i)=>({x:a+i*w,y:floor,w,h:13,fallenAt:null}))};
 });
 return {status:'waiting',front:CHASE_START-278,elapsed:0,decks,boards:decks.flatMap(deck=>deck.boards)};
}
export function stepDragonChase(chase,playerX,dt,grounded){
 if(chase.status==='escaped'){chase.elapsed+=dt;return;}
 if(chase.status==='waiting'){
  if(playerX<CHASE_START)return;
  chase.status='running';
  return 'started';
 }
 if(playerX>=CHASE_EXIT&&grounded){chase.status='escaped';return 'escaped';}
 chase.elapsed+=dt;
 if(chase.elapsed>CHASE_GRACE){
  chase.front+=dt*Math.min(246,180+20*(chase.elapsed-CHASE_GRACE));
 }
 // Planks break in the runner's wake, or when the dragon reaches them.
 // The gap behind a moving runner leaves space to land without deleting their footing.
 const collapseLine=Math.max(chase.front-10,playerX-108);
 for(const board of chase.boards){
  if(board.fallenAt===null&&board.x+board.w<collapseLine)board.fallenAt=chase.elapsed;
 }
 if(chase.front+13>=playerX)return 'caught';
}
export function dragonChaseSurfaces(chase){
 // Board geometry is shared by the collision and painting passes. Coalesce
 // each surviving stretch so adjacent planks behave like one platform.
 return chase.decks.flatMap(deck=>{
  const first=deck.boards.find(board=>board.fallenAt===null);
  return first?[{...first,w:deck.b-first.x}]:[];
 });
}
