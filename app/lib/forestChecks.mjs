export const sampleFrame=n=>Number.isSafeInteger(n)&&n>=120&&n<=18000&&(n-120)%360===0;
export const validTicket=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
export const validTrace=s=>typeof s==='string'&&/^[0-9a-f]{1,18000}$/.test(s);
export async function checkpoint(db,args,inputs){
 if(!validTrace(inputs)||!sampleFrame(inputs.length))return {error:'Invalid checkpoint'};
 const {rows}=await db.query(`UPDATE forest_ny_access SET live_inputs=$4,samples=samples+1
 WHERE wallet=$1 AND session_hash=$2 AND ticket=$3 AND expires>now()
 AND started>now()-interval '30 minutes'
 AND length(live_inputs)<length($4::text) AND left($4,length(live_inputs))=live_inputs
 AND started+($5::int * interval '1 millisecond')>=now()-interval '90 seconds'
 AND started+($5::int * interval '1 millisecond')<=now() RETURNING samples`,
 [...args,inputs,Math.round(inputs.length*1000/60)]);
 return {accepted:rows.length===1};
}
