export const HZ = 60;
export const MAX_TICKS = 60 * HZ;
export const PENALTY = 120;
export const JUMP = 4;
export const LEFT = 1;
export const RIGHT = 2;
export const WIDTH = 420;
export const HEIGHT = 244;
export const PLAYER = { w: 17, h: 24 };
export const RECORD = 'woody:skybridge:v1';
// The simulation and ghost remain at 60 Hz. DOM time need not re-render at
// that frequency, but crystals, penalties, checkpoints and results stay immediate.
export function shouldRefreshHud(state, shown) {
  return !shown || state.status !== shown.status || state.gems !== shown.gems ||
    state.falls !== shown.falls || state.gate !== shown.gate || state.ticks - shown.ticks >= 6;
}

export const COURSE = [
  [0, 172, 202], [224, 120, 194], [395, 120, 176],
  [567, 138, 202], [764, 92, 178], [908, 96, 155],
  [1058, 151, 185], [1266, 100, 160], [1422, 92, 170],
  [1568, 125, 196], [1750, 142, 175], [1945, 177, 196],
];
export const GEMS = [[129,174],[281,164],[455,144],[650,172],[810,148],[952,124],[1130,156],[1314,129],[1470,140],[1630,165],[1822,145],[2014,169]];
export const GATES = [0, 3, 6, 9];
export const FINISH = 2074;
export const MEDALS = { gold: 840, silver: 1140, bronze: 1500 };

const SCALE = 100;
export function newRun() {
  return { x: 32*SCALE, y: (202-PLAYER.h)*SCALE, vx: 0, vy: 0, ground: true,
    pressed: false, facing: 1, ticks: 0, gems: 0, falls: 0, gate: 0, status: 'running' };
}
export function step(s, mask) {
  if (s.status !== 'running') return;
  const dir = Number(!!(mask & RIGHT)) - Number(!!(mask & LEFT));
  const jump = !!(mask & JUMP);
  if (dir) { s.facing = dir; s.vx = Math.max(-440, Math.min(440, s.vx + dir*82)); }
  else s.vx = Math.trunc(s.vx*0.68);
  if (jump && !s.pressed && s.ground) { s.vy = -790; s.ground = false; }
  s.pressed = jump;
  const before = s.y + PLAYER.h*SCALE;
  s.x = Math.max(0, Math.min(2100*SCALE, s.x+s.vx));
  s.vy = Math.min(870, s.vy+35);
  s.y += s.vy;
  s.ground = false;
  const left = s.x, right = s.x + PLAYER.w*SCALE, bottom = s.y + PLAYER.h*SCALE;
  if (s.vy >= 0) {
    for (let i=0; i<COURSE.length; i++) {
      const [x,w,y] = COURSE[i];
      const top = y*SCALE;
      if (before<=top && bottom>=top && right>(x+3)*SCALE && left<(x+w-3)*SCALE) {
        s.y = top-PLAYER.h*SCALE; s.vy=0; s.ground=true;
        const gate = GATES.indexOf(i);
        if (gate>s.gate) s.gate=gate;
        break;
      }
    }
  }
  for (let i=0; i<GEMS.length; i++) {
    const [x,y] = GEMS[i];
    if (Math.abs(s.x+850-x*SCALE)<1400 && Math.abs(s.y+1200-y*SCALE)<1550) s.gems |= 1<<i;
  }
  if (s.y > (HEIGHT+22)*SCALE) {
    const [x,,top]=COURSE[GATES[s.gate]];
    s.x=(x+22)*SCALE; s.y=(top-PLAYER.h)*SCALE; s.vx=0; s.vy=0; s.ground=true; s.falls++;
  }
  ++s.ticks;
  if (s.x >= FINISH*SCALE && s.ground) s.status='finished';
  else if (s.ticks >= MAX_TICKS) s.status='timeout';
}
export const totalTicks = s => s.ticks + s.falls*PENALTY;
export const countGems = mask => mask.toString(2).replaceAll('0','').length;
export function timeText(ticks) {
  const ms = Math.floor(ticks*1000/HZ);
  return `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;
}
export function medal(s) {
  if (s.status!=='finished') return null;
  const t=totalTicks(s);
  return t<=MEDALS.gold?'Gold':t<=MEDALS.silver?'Silver':t<=MEDALS.bronze?'Bronze':'Finisher';
}
export function packTrace(trace) { return trace.join(''); }
export function replay(trace, frames=false) {
  if (typeof trace!=='string' || trace.length===0 || trace.length>MAX_TICKS || !/^[0-7]+$/.test(trace)) return null;
  const state=newRun(), path=frames?[[state.x,state.y,state.facing]]:null;
  for (const mask of trace) {
    if (state.status!=='running') return null;
    step(state, Number(mask));
    path?.push([state.x,state.y,state.facing]);
  }
  return state.status==='finished'? {state,path}:null;
}
export function beats(candidate,best) {
  if (candidate.status!=='finished') return false;
  if (!best) return true;
  return totalTicks(candidate)<totalTicks(best) ||
    (totalTicks(candidate)===totalTicks(best) && countGems(candidate.gems)>countGems(best.gems));
}

export const PRACTICE_STAGES = Object.freeze([
  Object.freeze({ name: 'Canopy entry', focus: 'Learn the jump rhythm' }),
  Object.freeze({ name: 'Rising bridges', focus: 'Land on higher platforms' }),
  Object.freeze({ name: 'Narrow ledges', focus: 'Control short landings' }),
  Object.freeze({ name: 'Final crossing', focus: 'Chain jumps to the flag' }),
]);

export function newPractice(stage) {
  if (!Number.isInteger(stage) || stage < 0 || stage >= GATES.length) {
    throw new RangeError('Unknown practice section');
  }
  const s = newRun();
  const [x, , y] = COURSE[GATES[stage]];
  return { ...s, practiceStage: stage, gate: stage,
    x: stage === 0 ? s.x : (x + 22) * SCALE, y: (y - PLAYER.h) * SCALE };
}
export function stepPractice(s, mask) {
  if (!Number.isInteger(s.practiceStage) || s.status !== 'running') return;
  step(s, mask);
  if (s.status === 'finished' || (s.practiceStage < GATES.length - 1 && s.gate > s.practiceStage)) {
    s.status = 'practice-finished';
  }
}
export function routeProgress(s) {
  const stage = s.practiceStage;
  const from = Number.isInteger(stage) ? COURSE[GATES[stage]][0] : 0;
  const to = Number.isInteger(stage) && stage+1 < GATES.length ? COURSE[GATES[stage+1]][0] : FINISH;
  if (s.status === 'practice-finished' || s.status === 'finished') return 100;
  return Math.floor(100 * Math.max(0, Math.min(1, (s.x/SCALE - from)/(to-from))));
}
