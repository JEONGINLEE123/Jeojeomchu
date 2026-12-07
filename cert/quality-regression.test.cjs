'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),w={};
const load=p=>new Function('window',read(p))(w);
for(const p of ["cert/electric-catalog.js","cert/courses.js","cert/teacher-practical-v58.js","cert/teacher-safety-v58.js","cert/teacher-fire-v58.js","cert/teacher-inquiry-a-v513.js","cert/teacher-inquiry-b-v513.js","cert/teacher-inquiry-c-v514.js","cert/teacher-inquiry-d-v514.js","cert/teacher-inquiry-e-v515.js","cert/teacher-inquiry-f-v515.js","cert/teacher-inquiry-g-v516.js","cert/teacher-inquiry-h-v516.js","cert/teacher-inquiry-i-v517.js","cert/teacher-inquiry-j-v517.js","cert/written-v57.js","cert/practice-bank-v59.js","cert/practice-calc-v59.js","cert/practice-engine-v59.js","cert/quality-v545.js"])load(p);
const Q=w.CERT_QUALITY_V545,P=w.CERT_PRACTICE_V59,CS=w.CERT_COURSES,EC=w.CERT_ELECTRIC;
const app=read('cert/app.js'),guide=new Function(app.slice(app.indexOf('const COVERAGE_GUIDE='),app.indexOf('const SCOPE_V537='))+';return COVERAGE_GUIDE')();
test('official listing is not a verified attachment; 105 own units, cross links separate',()=>{
 assert.equal(Q.sourceRegistry.length,3);for(const s of Q.sourceRegistry){assert.equal(s.attachment,'unavailable');assert.equal(s.sha256,null);assert.equal(s.verifiedItems,null)}
 const r=Q.scopeAudit(guide,EC,CS);assert.equal(r.reduce((s,x)=>s+x.total,0),105);assert.equal(r.reduce((s,x)=>s+x.linked,0),105);for(const x of r){assert.deepEqual(x.missing,[]);assert.deepEqual(x.unknown,[]);assert.equal(x.officialItems,null)}
 const bad=Q.scopeAudit([{id:'elec-theory',rows:[['x',[999,'ep01']]]}],EC,CS)[0];assert.deepEqual(bad.cross,['ep01']);assert.deepEqual(bad.unknown,[999]);assert.equal(bad.linked,0);
});
test('structure audit traverses every unit and detects removed content',()=>{
 const i=Object.assign({},...Object.keys(w).filter(k=>k.startsWith('CERT_INQUIRY_')).map(k=>w[k])),t=[w.CERT_PRACTICAL_TEACHER,w.CERT_SAFETY_TEACHER,w.CERT_FIRE_TEACHER],r=Q.auditTextbooks(EC,CS,i,t);
 assert.equal(r.checked,105);assert.equal(r.structureOnly,true);assert.deepEqual(r.issues,[]);
 const bad=Q.auditTextbooks(EC,CS,{...i,0:null},t);assert.ok(bad.issues.find(x=>x.id===0).missing.includes('탐구 본문'));
});
test('regular evidence separates help, missing and future records',()=>{
 const now=Date.parse('2026-12-08T10:00:00Z'),u=CS[0].units[0],q=u.quiz[0],l={uid:u.id,course:CS[0].id,at:now-1,answers:{[q.id]:{choice:q.a,helped:true}}},args={courses:CS,now,today:'2026-12-08',logs:[l,{...l,at:now+1,answers:{[q.id]:{choice:q.a,helped:false}}}],records:{[u.id]:{firstDate:'2026-12-01',reviews:['2026-12-03','2026-12-03','2026-12-09','2026-12-01']}}};
 const prior=JSON.stringify(args),r=Q.evidence(args).rows.find(x=>x.id===u.id);
 assert.equal(r.regular.correct,0);assert.equal(r.regular.helped,1);assert.equal(r.regular.missing,u.quiz.length-1);assert.equal(r.retentionDates,1);assert.equal(JSON.stringify(args),prior);
});
test('completed transfer families count first retained and latest attempts separately',()=>{
 const now=Date.parse('2026-12-08T10:00:00Z'),v=P.fresh(),s=P.makeSession(v,'fire-core','필기','transfer',null,7,now-1000);assert.ok(s);v.seq=s.id;v.active=s;
 for(let i=0;i<s.tasks.length;i++){const q=P.task(s.tasks[i]);s.answers[i].value=q.correct;s.answers[i].locked=true}
 assert.ok(P.finish(v,now-900));const initial=JSON.stringify(v),r=Q.evidence({courses:CS,practice:v,engine:P,now,today:'2026-12-08'}),sum=k=>r.rows.reduce((n,x)=>n+x.transfer[k],0);
 assert.equal(sum('latestCorrect'),s.tasks.length);assert.equal(sum('firstCorrect'),s.tasks.length);assert.equal(sum('repeat'),0);assert.equal(JSON.stringify(v),initial);
 const newer=JSON.parse(JSON.stringify(s));newer.id=s.id+1;newer.started=now-800;newer.completed=now-700;newer.answers[0].value=(newer.answers[0].value+1)%4;assert.equal(P.validSession(newer,true),true);v.history.push(newer);v.seq=newer.id;
 const a=Q.evidence({courses:CS,practice:v,engine:P,now,today:'2026-12-08'}),z=k=>a.rows.reduce((n,x)=>n+x.transfer[k],0);
 assert.equal(z('firstCorrect'),s.tasks.length);assert.equal(z('latestWrong'),1);assert.equal(z('repeat'),s.tasks.length);assert.equal(z('latestCorrect'),s.tasks.length-1);
});
test('calendar preserves unit order, unavailable days and due dates; duplicate review not counted twice',()=>{
 const units=Array.from({length:12},(_,i)=>({id:i})),reviews=[{kind:'course',id:'a',date:'2026-12-06'},{kind:'course',id:'b',date:'2026-12-08'},{kind:'course',id:'b',date:'2026-12-08'}],args={start:'2026-12-08',end:'2026-12-10',units,reviews,available:d=>d!=='2026-12-09',weight:()=>1},before=JSON.stringify({units,reviews}),a=Q.allocation(args);
 assert.deepEqual(a.days.map(x=>[x.date,x.reviews,x.units.length]),[['2026-12-08',2,4],['2026-12-10',0,8]]);assert.deepEqual(a.days.flatMap(x=>x.units),units);assert.equal(a.unallocated,0);assert.equal(JSON.stringify({units,reviews}),before);
 const no=Q.allocation({...args,available:()=>false});assert.equal(no.unallocated,12);assert.equal(no.unplacedReviews,2);assert.deepEqual(no.days,[]);
 assert.equal(Q.allocation({...args,start:'2026-02-30'}).unallocated,12);
});
test('beginner bridge present in primary reading',()=>{
 const html=read('elec/index.html');assert.ok(html.includes('BEGINNER_BRIDGE_V542'));assert.ok(html.includes('이상 회로와 양단'));assert.ok(html.includes('전기장에 에너지를 저장한다는 말'));assert.ok(html.includes('0부터 Q까지'));
});
