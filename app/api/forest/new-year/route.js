import {getForestPool} from '../../../lib/forestDb';
import {board,compete} from '../../../lib/newYear.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){
 try{return respond(await board(getForestPool()));}
 catch{return respond({error:'Standings unavailable'},503);}
}
export async function POST(request){
 if(!request.headers.get('content-type')?.startsWith('application/json'))return respond({error:'JSON required'},400);
 try{
  const raw=await request.text();
  if(raw.length>20000)return respond({error:'Run too long'},413);
  const result=await compete(getForestPool(),JSON.parse(raw));
  return respond(result,result.error?400:200);
 }catch{return respond({error:'Could not verify. Please retry.'},503);}
}
