/* Candidate-only exam store. No reads/writes of legacy study or sync keys. */
window.CERT_MOCK_SESSION_V556=(()=>{
'use strict';
const E=window.CERT_MOCK_V555,T=window.CERT_MOCK_THEORY_V555,P=window.CERT_MOCK_PRACTICAL_V555;
const PREFIX='jeojeomchu-mock-v555-attempt:', BANK='v555-fixed-1', MAX_TEXT=8000;
const modes={theory:T,practical:P}, has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const time=n=>Number.isSafeInteger(n)&&n>=0&&n<8640000000000000;
const idValid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const keys=new Set(['schema','bank','id','mode','start','lastSeen','pos','answers','points','submittedAt','reason','reviewed']);
const list=m=>has(modes,m)?modes[m]:null;
const deadline=a=>a.start+E.duration[a.mode]*60000;
function valid(a){
 if(!plain(a)||Object.keys(a).length!==keys.size||Object.keys(a).some(k=>!keys.has(k))||a.schema!==1||a.bank!==BANK||!idValid(a.id)||!list(a.mode)||!time(a.start)||!time(a.lastSeen)||a.lastSeen<a.start||!time(deadline(a))||!Number.isInteger(a.pos)||a.pos<0||a.pos>=list(a.mode).length||!plain(a.answers)||!plain(a.points)||!plain(a.reviewed))return false;
 const rows=list(a.mode),byId=new Map(rows.map(q=>[q.id,q]));
 if(!Object.entries(a.answers).every(([id,v])=>{const q=byId.get(id);return !!q&&(a.mode==='theory'?Number.isInteger(v)&&v>=0&&v<q.options.length:typeof v==='string'&&v.length<=MAX_TEXT)}))return false;
 const rubric=new Map(a.mode==='practical'?P.flatMap(q=>q.criteria.map((c,i)=>[q.id+':'+i,c[1]])):[]);
 if(!Object.entries(a.points).every(([id,v])=>rubric.has(id)&&Number.isInteger(v)&&v>=0&&v<=rubric.get(id)))return false;
 if(a.submittedAt===null){if(a.reason!==null||Object.keys(a.points).length||Object.keys(a.reviewed).length||a.lastSeen>=deadline(a))return false;}
 else if(!time(a.submittedAt)||a.submittedAt<a.start||a.submittedAt>deadline(a)||a.lastSeen<a.submittedAt||!['manual','timeout'].includes(a.reason)||a.reason==='timeout'&&a.submittedAt!==deadline(a)||a.reason==='manual'&&a.submittedAt>=deadline(a))return false;
 return Object.entries(a.reviewed).every(([id,v])=>byId.has(id)&&v===true);
}
function newAttempt(mode,id,now){const a={schema:1,bank:BANK,id,mode,start:now,lastSeen:now,pos:0,answers:{},points:{},submittedAt:null,reason:null,reviewed:{}};if(!valid(a))throw Error('Invalid new attempt');return a}
function copy(a){return JSON.parse(JSON.stringify(a))}
function nowAt(a,now){return Math.max(a.lastSeen,time(now)?now:a.lastSeen)}
function submit(a,now){if(a.submittedAt!==null)return a;let b=copy(a),n=nowAt(a,now);b.lastSeen=n;b.submittedAt=Math.min(n,deadline(a));b.reason=n>=deadline(a)?'timeout':'manual';return b}
function advance(a,now){if(a.submittedAt!==null)return a;const n=nowAt(a,now);if(n>=deadline(a))return submit(a,n);return {...a,lastSeen:n}}
function remaining(a,now){return a.submittedAt!==null?0:E.remaining(a.start,E.duration[a.mode],nowAt(a,now))}
function grade(a){if(a.submittedAt===null)return null;return a.mode==='theory'?E.gradeTheory(a.answers):E.gradePractical(a.points)}
function reviewRows(a){
 if(a.submittedAt===null)return [];
 if(a.mode==='theory')return E.gradeTheory(a.answers).rows.filter(r=>!r.correct).map(r=>({id:r.id,units:[r.unit],status:r.answered?'wrong':'missing',reviewed:!!a.reviewed[r.id]}));
 return P.flatMap(q=>{
  const max=q.criteria.reduce((n,c)=>n+c[1],0),values=q.criteria.map((c,i)=>a.points[q.id+':'+i]),complete=values.every(Number.isInteger),earned=values.reduce((n,v)=>n+(v??0),0),blank=!(a.answers[q.id]||'').trim();
  // Missing and incomplete self-assessment are separate from actual partial-credit mistakes.
  return !blank&&complete&&earned===max?[]:[{id:q.id,units:q.units.slice(),status:blank?'missing':!complete?'ungraded':'partial',reviewed:!!a.reviewed[q.id]}];
 });
}
function unitUrl(mode,id){
 if(mode==='theory'&&Number.isInteger(id)&&id>=0&&id<=50)return '/cert/#mock-reference-theory-'+id;
 if(mode==='practical'&&typeof id==='string'&&/^ep(?:0[1-9]|1[0-6])$/.test(id))return '/cert/#mock-reference-practical-'+id;
 return null;
}
function decode(raw,id){try{let a=JSON.parse(raw);return valid(a)&&a.id===id?a:null}catch{return null}}
function store(storage){
 const read=id=>{if(!idValid(id))throw Error('Invalid attempt ID');const raw=storage.getItem(PREFIX+id);return {raw,attempt:raw===null?null:decode(raw,id)}};
 function scan(){let attempts=[],invalid=0;for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(PREFIX))continue;const id=key.slice(PREFIX.length),a=idValid(id)?read(id).attempt:null;if(a)attempts.push(a);else invalid++}return {attempts:attempts.sort((a,b)=>b.start-a.start||a.id.localeCompare(b.id)),invalid}}
 function write(a,expected){
  if(!valid(a))return {ok:false,reason:'invalid'};
  const key=PREFIX+a.id;
  try{
   const raw=storage.getItem(key),prior=raw===null?null:decode(raw,a.id);
   if(raw!==expected||raw!==null&&!prior)return {ok:false,reason:'conflict'};
   if(prior){
    // Immutable identity and original start. Once submitted, answers and timing are frozen.
    const sameAnswers=JSON.stringify(prior.answers)===JSON.stringify(a.answers);
    if(a.start!==prior.start||a.mode!==prior.mode||a.lastSeen<prior.lastSeen||
       prior.submittedAt!==null&&(a.submittedAt!==prior.submittedAt||a.reason!==prior.reason||a.lastSeen!==prior.lastSeen||a.pos!==prior.pos||!sameAnswers)||
       prior.submittedAt===null&&a.submittedAt!==null&&(a.submittedAt<prior.lastSeen||a.pos!==prior.pos||!sameAnswers))return {ok:false,reason:'invalid'};
   }
   const next=JSON.stringify(a);storage.setItem(key,next);
   if(storage.getItem(key)!==next)return {ok:false,reason:'conflict'};
   return {ok:true,raw:next};
  }catch{return {ok:false,reason:'storage'}}
 }
 return {read,scan,write};
}
return Object.freeze({PREFIX,BANK,MAX_TEXT,valid,newAttempt,deadline,advance,submit,remaining,grade,reviewRows,unitUrl,store,copy});
})();
