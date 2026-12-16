/* Candidate session regression: real banks, fake isolated Storage; no device/browser claims. */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(path.join(__dirname,'..','cert',p),'utf8');
const ctx=vm.createContext({window:{}});
for(const p of ['mock-theory-v555.js','mock-practical-v555.js','mock-engine-v555.js','mock-session-v556.js','electric-catalog.js','courses.js'])vm.runInContext(read(p),ctx,{filename:p});
const {CERT_MOCK_V555:E,CERT_MOCK_THEORY_V555:T,CERT_MOCK_PRACTICAL_V555:P,CERT_MOCK_SESSION_V556:S,CERT_ELECTRIC:EC,CERT_COURSES:CS}=ctx.window;
const id=n=>n.toString(16).padStart(32,'0'),start=1760000000000;
class Storage {
 constructor(){this.map=new Map([['electric30-v1','{"existing":"old electric"}'],['cert-studio-v1','{"existing":"old cert"}'],['cert-studio-v1-restore-journal','keep'],['electric30-recovery-before','keep'],['unrelated','keep']]);this.fail=false;}
 get length(){return this.map.size;}key(i){return [...this.map.keys()][i]??null}
 getItem(k){return this.map.get(k)??null}
 setItem(k,v){if(this.fail)throw Error('quota');this.map.set(k,String(v))}
}
const oldKeys=ls=>[...ls.map].filter(([k])=>!k.startsWith(S.PREFIX));
const copy=x=>JSON.parse(JSON.stringify(x));
function write(store,a,raw){let out=store.write(a,raw);assert.equal(out.ok,true);return out.raw;}
test('immutable question banks and scoring engine; all links target real units',()=>{
 const hashes={'mock-theory-v555.js':'9c7143008a1594b4cbbcebf93f2725439f51f49a','mock-practical-v555.js':'2ca072c90762919ca3661e16c7d6dfe37b02175e','mock-engine-v555.js':'5b044ea4ce856106940b3632e250c3e232ca2c34'};
 for(const [p,hash] of Object.entries(hashes)){const b=Buffer.from(read(p));assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),hash)}
 for(const q of T){assert(EC.units.some(u=>u.id===q.unit));assert.equal(S.unitUrl('theory',q.unit),'/cert/#mock-reference-theory-'+q.unit)}
 for(const q of P)for(const u of q.units){assert(CS.find(c=>c.id==='elec-practical').units.some(x=>x.id===u));assert.equal(S.unitUrl('practical',u),'/cert/#mock-reference-practical-'+u)}
 for(const u of [-1,51,'0','<script>'])assert.equal(S.unitUrl('theory',u),null);
 for(const u of ['ep00','ep17','sa01','../'])assert.equal(S.unitUrl('practical',u),null);
});
test('choice zero, changed/cleared answers, cursor and absolute deadline restore',()=>{
 const ls=new Storage(),saved=oldKeys(ls),s=S.store(ls);let a=S.newAttempt('theory',id(1),start),raw=write(s,a,null);
 a=S.copy(S.advance(a,start+51000));a.answers[T[0].id]=0;a.answers[T[1].id]=2;a.pos=1;raw=write(s,a,raw);
 a=S.copy(a);delete a.answers[T[1].id];raw=write(s,a,raw);
 const reopened=S.store(ls).read(a.id).attempt;assert.deepEqual(copy(reopened),copy(a));
 assert.equal(reopened.answers[T[0].id],0);assert.equal(reopened.pos,1);assert.equal(S.remaining(reopened,start+61000),8939);
 assert.equal(S.remaining(reopened,start-1000),8949); // persisted floor prevents restoring lost 51s
 assert.deepEqual(oldKeys(ls),saved);
});
test('expiry during closure, exact deadline, frozen submission, deterministic score',()=>{
 let a=S.newAttempt('theory',id(2),start);a.answers[T[0].id]=T[0].correct;
 let b=S.advance(a,start+9000000);assert.equal(b.submittedAt,start+9000000);assert.equal(b.reason,'timeout');assert.equal(S.remaining(b,start+99999999),0);
 assert.equal(S.advance(b,start+99999999),b);assert.equal(S.submit(b,start+99999999),b);assert.equal(S.grade(b).score,1);assert.equal(S.reviewRows(b).length,99);
 let s=S.store(new Storage());write(s,b,null);assert.deepEqual(copy(S.grade(s.read(b.id).attempt)),copy(S.grade(b)));
 assert.equal(S.submit(a,start+100).reason,'manual');assert.equal(S.advance(a,start+8999999).submittedAt,null);
});
test('practical draft, point zero, partial self-review, clearing and round trip',()=>{
 const s=S.store(new Storage());let a=S.newAttempt('practical',id(3),start),raw=write(s,a,null);
 a=S.copy(a);a.answers[P[0].id]='P = 36 kW\nQ = 18 kvar ∠';a.pos=4;for(const q of P.slice(1))a.answers[q.id]='written';raw=write(s,a,raw);assert.equal(s.read(a.id).attempt.answers[P[0].id],a.answers[P[0].id]);
 a=S.submit(a,start+3000);raw=write(s,a,raw);assert.equal(S.grade(a).score,null);
 const q=P[0];for(const [i,c] of q.criteria.entries())a.points[q.id+':'+i]=i===0?0:c[1];raw=write(s,a,raw);
 assert.equal(S.grade(a).reviewed,q.criteria.length);assert.equal(S.grade(a).score,null);assert.equal(S.reviewRows(a)[0].status,'partial');
 a.reviewed[q.id]=true;raw=write(s,a,raw);assert(S.reviewRows(s.read(a.id).attempt)[0].reviewed);
 delete a.points[q.id+':0'];delete a.reviewed[q.id];raw=write(s,a,raw);assert.equal(S.reviewRows(a)[0].status,'ungraded');assert(!S.reviewRows(a)[0].reviewed);
 for(const q of P){q.criteria.forEach((c,i)=>a.points[q.id+':'+i]=c[1]);}write(s,a,raw);
 assert.equal(S.grade(s.read(a.id).attempt).score,100);assert.equal(S.reviewRows(a).length,0);
});
test('new attempt retains old submitted and parallel modes; no legacy calls or writes',()=>{
 const ls=new Storage(),before=oldKeys(ls),s=S.store(ls);
 const a=S.submit(S.newAttempt('theory',id(4),start),start+100);const raw=write(s,a,null);
 const b=S.newAttempt('practical',id(5),start+101),c=S.newAttempt('theory',id(6),start+102);
 write(s,b,null);write(s,c,null);assert.equal(s.scan().attempts.length,3);assert.equal(s.read(a.id).raw,raw);assert.deepEqual(oldKeys(ls),before);
});
test('corrupt / future schema / unknown ID / invalid response are rejected without overwrite',()=>{
 const ls=new Storage(),s=S.store(ls),a=S.newAttempt('theory',id(7),start);
 const key=S.PREFIX+a.id;
 ls.setItem(key,'broken');assert.equal(s.scan().invalid,1);assert.equal(s.read(a.id).attempt,null);assert.equal(s.write(a,'broken').reason,'conflict');assert.equal(ls.getItem(key),'broken');
 const cases=[{schema:2},{bank:'future'},{pos:100},{mode:'no'},{answers:{x:0}},{answers:{[T[0].id]:'0'}},{points:{[P[0].id+':0']:0}},{lastSeen:start-1},{submittedAt:start-1,reason:'manual'},{reason:'timeout'},{reviewed:{[T[0].id]:true}},{start:NaN}];
 for(const patch of cases)assert.equal(S.valid({...a,...patch}),false,JSON.stringify(patch));
 const p=S.newAttempt('practical',id(8),start);assert.equal(S.valid({...p,answers:{[P[0].id]:'x'.repeat(S.MAX_TEXT+1)}}),false);
 const done=S.submit(p,start+10);assert.equal(S.valid({...done,points:{[P[0].id+':0']:999}}),false);
});
test('stale writer and quota failure preserve latest committed bytes; retry succeeds',()=>{
 const ls=new Storage(),before=oldKeys(ls),s=S.store(ls);let a=S.newAttempt('theory',id(9),start),raw=write(s,a,null);
 const b=S.copy(a);b.answers[T[0].id]=1;const latest=write(s,b,raw);
 a.answers[T[0].id]=2;assert.equal(s.write(a,raw).reason,'conflict');assert.equal(s.read(a.id).raw,latest);
 ls.fail=true;assert.equal(s.write(a,latest).reason,'storage');assert.equal(s.read(a.id).raw,latest);
 ls.fail=false;write(s,a,latest);assert.equal(s.read(a.id).attempt.answers[T[0].id],2);assert.deepEqual(oldKeys(ls),before);
});
test('submitted answer and start are immutable even through the persistence API',()=>{
 const s=S.store(new Storage());let a=S.newAttempt('theory',id(10),start),raw=write(s,a,null);
 const answered=S.copy(a);answered.answers[T[0].id]=0;raw=write(s,answered,raw);
 const altered=S.copy(S.submit(answered,start+1000));altered.answers[T[0].id]=1;
 assert.equal(s.write(altered,raw).reason,'invalid');
 const finished=S.submit(answered,start+1000);raw=write(s,finished,raw);
 const edit=S.copy(finished);edit.answers[T[0].id]=1;assert.equal(s.write(edit,raw).reason,'invalid');
 const shift=S.copy(finished);shift.start-=10;assert.equal(s.write(shift,raw).reason,'invalid');
 const unsubmit=S.newAttempt('theory',finished.id,start);assert.equal(s.write(unsubmit,raw).reason,'invalid');
 assert.equal(s.read(a.id).raw,raw);
});
