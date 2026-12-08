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

test('scope supplemental renderer remains isolated from state after quality UI integration',()=>{
 const begin=app.indexOf('function scopeV537Panel'),end=app.indexOf('function coveragePanel');
 assert.ok(begin>=0&&end>begin);assert.doesNotMatch(app.slice(begin,end),/localStorage|saveState|state\./);
 assert.ok(app.indexOf('function sourceAuditPanel')>end);
});
test('731 existing objective questions: distinct IDs and choices, valid answers and no conflicting identical questions',()=>{
 const h=read('elec/index.html'),embedded=[...h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes('application/json')),d=JSON.parse(embedded[2]);
 const sets=[d.bank,d.pastSets,CS.flatMap(c=>c.units.flatMap(u=>u.quiz))],norm=s=>String(s).normalize('NFKC').replace(/\s+/g,'').replaceAll('−','-');
 assert.deepEqual(sets.map(a=>a.length),[568,55,108]);
 for(const qs of sets){const ids=new Set(),keys=new Map();for(const q of qs){assert.ok(q.id&&!ids.has(q.id)&&q.q&&q.e,q.id);ids.add(q.id);assert.equal(q.o.length,4,q.id);assert.equal(new Set(q.o.map(norm)).size,4,q.id);assert.ok(Number.isInteger(q.a)&&q.a>=0&&q.a<4,q.id);const key=norm(q.q)+'|'+q.o.map(norm).sort().join('|'),ans=norm(q.o[q.a]);if(keys.has(key))assert.equal(keys.get(key),ans,q.id);keys.set(key,ans);}}
});
test('independently recomputed 39 original objective calculation answers and units',()=>{
 const map=new Map(CS.flatMap(c=>c.units.flatMap(u=>u.quiz)).map(q=>[q.id,q])),norm=s=>String(s).normalize('NFKC').replace(/\s+/g,'');
 const fixtures=[
 ['ep01-0',Math.sqrt(3)*200*10*.8/1000,'kW',.01],['ep01-1',6/.75,'kW',1e-5],
 ['ep03-0',48/80*100,'%',1e-5],['ep03-1',40/.8,'kVA',1e-5],['ep04-0',2200/220,'',1e-5],['ep04-1',25000/250,'A',1e-5],
 ['ep05-0',Math.sqrt(200/800)*100,'%',1e-5],['ep05-1',(230-220)/220*100,'%',.01],['ep06-0',160*5/400,'A',1e-5],['ep06-1',3000*100/6000,'V',1e-5],
 ['ep07-0',300/.06,'A',1e-5],['ep07-1',5/.10,'MVA',1e-5],['ep08-1',Math.sqrt(3)*20*5,'MVA',.02],['ep09-1',1.45*32,'A',1e-5],
 ['ep10-0',2*.2*10,'V',1e-5],['ep10-1',Math.sqrt(3)*10*.5,'V',.01],['ep11-0',100*(.8-.3),'kvar',1e-5],['ep11-1',Math.hypot(8,6),'kVA',1e-5],
 ['ep12-0',1000*Math.sqrt(1)/100,'mm²',1e-5],['ep13-0',1000/10,'lx',1e-5],['ep15-0',120*50/4,'rpm',1e-5],['ep15-1',(1800-1746)/1800*100,'%',1e-5],['ep16-0',720/24,'kW',1e-5],['ep16-1',30/50*100,'%',1e-5],
 ['sa02-1',2*5,'',1e-5],['sa03-0',3*1e6/600000,'',1e-5],['sa03-1',100*1000/500000,'',1e-5],['sa06-1',.2*.3,'',1e-5],['sa10-0',3**2,'배',1e-5],
 ['fi04-0',24/8,'A',1e-5],['fi04-1',1/(1/6+1/6),'Ω',1e-5],['fi05-0',220*2*.5,'W',1e-5],['fi05-1',50*2,'Wh',1e-5],['fi07-0',2*2*.5,'V',1e-5],['fi13-0',3*2,'Ah',1e-5],['fi15-0',.2*4,'A',1e-5],['fi15-1',24-2,'V',1e-5],['fi16-0',1*3+4*15/60,'Ah',1e-5],['fi16-1',4*1.25,'Ah',1e-5]];
 assert.equal(fixtures.length,39);
 for(const [id,n,unit,tol] of fixtures){const q=map.get(id);assert.ok(q,id);const ans=q.o[q.a].replace(/약\s*/g,'').replace(/,/g,'').trim(),m=/^(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(ans);assert.ok(m,id);assert.ok(Math.abs(Number(m[1])-n)<=tol,id);assert.equal(norm(m[2]),norm(unit),id);}
});
