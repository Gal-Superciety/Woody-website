import {checkpoint,validTicket,validTrace} from './forestChecks.mjs';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {Message,MessageComputer,Address,UserVerifier} from '@multiversx/sdk-core';
import {normalizeWallet} from './forestAuth.mjs';
import {replay} from '../forest-adventure/adventureEngine.mjs';

export const open='2026-12-25T00:00:00Z', close='2027-01-01T21:00:00Z';
const hash=value=>createHash('sha256').update(String(value)).digest('hex');
const message=(address,id)=>'woodymvx.com | Forest Adventure New Year 2027 | Sign in for 12 hours. No transaction. Wallet '+address+' | '+id;
const fail=error=>({error});
export async function board(db){
 const {rows}=await db.query(`SELECT p.username,sum(r.score)::int AS points,count(*)::int AS runs
 FROM forest_ny_results r JOIN forest_players p USING(wallet)
 WHERE NOT excluded AND r.started >= $1 AND r.finished < $2
 GROUP BY p.wallet,p.username HAVING sum(r.score)>0
 ORDER BY sum(r.score) DESC,max(r.finished) ASC,p.username ASC LIMIT 100`,[open,close]);
 return {open,close,now:Date.now(),rows};
}
export async function compete(db,b,now=Date.now()){
 if(now<Date.parse(open)||now>=Date.parse(close))return fail('Competition closed');
 const w=normalizeWallet(b?.wallet);
 if(!w)return fail('Connect your wallet');
 const query=async (sql,args)=>(await db.query(sql,args)).rows[0];
 if(b.action==='challenge'){
   const nonce=randomUUID();
   const row=await query(`INSERT INTO forest_ny_access(wallet,challenge,issued)
    SELECT wallet,$2,now() FROM forest_players WHERE wallet=$1
    ON CONFLICT(wallet) DO UPDATE SET challenge=$2,issued=now()
    WHERE forest_ny_access.issued < now()-interval '10 seconds' RETURNING wallet`,[w,nonce]);
   return row?{message:message(w,nonce)}:fail('Register a player or retry in 10 seconds');
 }
 if(b.action==='verify'){
   const row=await query("SELECT challenge FROM forest_ny_access WHERE wallet=$1 AND issued>now()-interval '5 minutes'",[w]);
   if(!row?.challenge||!(/^[a-f0-9]{128}$/.test(b.signature)))return fail('Request a new signature');
   const address=Address.newFromBech32(w);
   const payload=new Message({address,data:Buffer.from(message(w,row.challenge))});
   const valid=await UserVerifier.fromAddress(address).verify(new MessageComputer().computeBytesForVerifying(payload),Buffer.from(b.signature,'hex'));
   if(!valid)return fail('Signature not verified');
   const key=randomBytes(32).toString('hex');
   const result=await query(`UPDATE forest_ny_access SET challenge=null,session_hash=$3,expires=now()+interval '12 hours'
    WHERE wallet=$1 AND challenge=$2 AND issued>now()-interval '5 minutes' RETURNING wallet`,[w,row.challenge,hash(key)]);
   return result?{key}:fail('Sign again');
 }
 const session=hash(b.key);
 if(b.action==='start'&&Number.isInteger(b.level)&&b.level>=1&&b.level<=5){
   const ticket=randomUUID();
   const row=await query(`UPDATE forest_ny_access SET ticket=$3,started=now(),chapter=$4,live_inputs='',samples=0
    WHERE wallet=$1 AND session_hash=$2 AND expires>now()+interval '10 minutes'
    AND now()>=$5 AND now()<$6 RETURNING ticket`,[w,session,ticket,b.level,open,close]);
   return row?{ticket}:fail('Sign again');
 }
 if(!validTicket(b.ticket)||!validTrace(b.inputs))return fail('Invalid request');
 const args=[w,session,b.ticket];
 if(b.action==='checkpoint')return checkpoint(db,args,b.inputs);
 if(b.action!=='finish')return fail('Invalid action');
 const row=await query(`SELECT chapter,live_inputs FROM forest_ny_access WHERE wallet=$1 AND session_hash=$2
  AND ticket=$3 AND expires>now() AND started>now()-interval '30 minutes'`,args);
 if(!row){
   const saved=await query(`SELECT score FROM forest_ny_results JOIN forest_ny_access USING(wallet)
    WHERE wallet=$1 AND session_hash=$2 AND forest_ny_results.ticket=$3 AND expires>now()`,args);
   return saved||fail('Session expired or superseded');
 }
 if(!b.inputs.startsWith(row.live_inputs))return fail('Run does not match live inputs');
 let run;
 try{run=replay(row.chapter,b.inputs);}catch{return fail('Invalid replay');}
 const saved=await query(`WITH used AS (
  UPDATE forest_ny_access SET ticket=null WHERE wallet=$1 AND session_hash=$2 AND ticket=$3
  AND expires>now() AND started>now()-interval '30 minutes' AND started >= $4
  AND now()<$5 AND started+($6::int * interval '1 millisecond')<=now()
  AND left($9::text,length(live_inputs))=live_inputs
  RETURNING wallet,started,chapter,samples,length(live_inputs) AS last_frame)
  INSERT INTO forest_ny_results(ticket,wallet,chapter,started,finished,score,won,inputs,samples,last_frame)
  SELECT $3,wallet,chapter,started,now(),$7,$8,$9,samples,last_frame FROM used RETURNING score`,
  [...args,open,close,run.ms,run.score,run.won,b.inputs]);
 return saved||fail('Time or session check failed');
}
