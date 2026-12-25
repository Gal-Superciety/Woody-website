import {createHash} from 'node:crypto';
import {getForestPool} from '../../../lib/forestDb';
import {validTicket} from '../../../lib/forestChecks.mjs';
import {replay} from '../../../forest-adventure/adventureEngine.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req){
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [0-9a-f]{64}$/.test(auth))return reply({},401);
 try{
  const db=getForestPool();
  const key=createHash('sha256').update(auth.slice(7)).digest('hex');
  const access=await db.query('SELECT 1 FROM woody_private.forest_review_access WHERE token_hash=$1 AND expires>now()',[key]);
  if(!access.rows.length)return reply({},401);
  const params=new URL(req.url).searchParams;
  const ticket=params.get('ticket');
  if(ticket){
   if(!validTicket(ticket))return reply({},400);
   const {rows:[run]}=await db.query('SELECT ticket,chapter,score,won,inputs FROM forest_ny_results WHERE ticket=$1 AND NOT excluded',[ticket]);
   if(!run)return reply({},404);
   const copy=replay(run.chapter,run.inputs);
   return reply({...run,verified:copy.score===run.score&&copy.won===run.won});
  }
  const user=params.get('user');
  if(user){
   const offset=Number(params.get('offset')||0);
   if(!Number.isSafeInteger(offset)||offset<0)return reply({},400);
   return reply((await db.query(`SELECT ticket,chapter,finished,score,frames,samples,flags
    FROM woody_private.forest_review WHERE username=$1
    ORDER BY cardinality(flags) DESC,finished DESC,ticket LIMIT 50 OFFSET $2`,[user,offset])).rows);
  }
  return reply((await db.query(`SELECT username,sum(score) AS points,count(*) AS runs,
    count(*) FILTER(WHERE cardinality(flags)>0) AS flagged FROM woody_private.forest_review
    GROUP BY username ORDER BY sum(score) DESC,max(finished),username`)).rows);
 }catch{return reply({},503);}
}
