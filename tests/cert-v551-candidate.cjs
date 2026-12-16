/* Candidate-only regression. Run from repository root: node tests/cert-v551-candidate.cjs
 * Compares immutable base blobs against the candidate working tree. No browser or storage writes.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const base='89b86dd200ce8a7621a3e136e0d243752db3cd6a';
const expected={'teacher-inquiry-b-v513.js':6,'teacher-inquiry-c-v514.js':4,'teacher-inquiry-f-v515.js':4,'teacher-inquiry-g-v516.js':2,'teacher-inquiry-h-v516.js':2,'teacher-inquiry-i-v517.js':1,'teacher-inquiry-j-v517.js':2,'teacher-practical-v58.js':13};
const old=p=>execFileSync('git',['show',base+':'+p],{encoding:'utf8',maxBuffer:16*1024*1024});
const now=p=>fs.readFileSync(p,'utf8');
const parse=s=>JSON.parse(s.slice(s.indexOf('{',s.indexOf('window.')),s.lastIndexOf('}')+1));
const str=s=>typeof s==='string'&&s.trim().length>0;
let sections=0,units=0,prefixChecks=0;
for(const [name,count] of Object.entries(expected)){
 const path='cert/'+name,a=parse(old(path)),b=parse(now(path)),practical=!!a.units,A=practical?a.units:a,B=practical?b.units:b;
 assert.deepEqual(Object.keys(A),Object.keys(B),name);
 if(practical)for(const k of Object.keys(a))if(k!=='units')assert.deepEqual(b[k],a[k],k);
 let added=0;
 for(const [id,u] of Object.entries(A)){
  const v=B[id],allowed=practical?['sections','examples','checks','diagrams']:['sections','terms','thoughts'];
  assert.deepEqual(Object.keys(u),Object.keys(v),id);
  for(const k of Object.keys(u)){if(allowed.includes(k)){assert.deepEqual(v[k].slice(0,u[k].length),u[k],id+':'+k);prefixChecks++;}else assert.deepEqual(v[k],u[k],id+':'+k);}
  const n=v.sections.length-u.sections.length;assert(n>=0);added+=n;units+=n>0?1:0;
  for(const x of v.sections.slice(u.sections.length)){const [t,ps]=practical?[x.title,x.paragraphs]:x;assert(str(t)&&Array.isArray(ps)&&ps.length&&ps.every(str),id+' section');}
  if(practical){
   assert.equal(v.examples.length-u.examples.length,n);assert.equal(v.checks.length-u.checks.length,n);
   for(const e of v.examples.slice(u.examples.length))assert(str(e.title)&&str(e.q)&&e.steps.length&&e.steps.every(str),id+' example');
   for(const c of v.checks.slice(u.checks.length))assert(str(c.q)&&str(c.a),id+' check');
   for(const d of v.diagrams.slice(u.diagrams.length))assert(str(d.title)&&str(d.text)&&Number.isInteger(d.afterSection)&&d.afterSection>=u.sections.length&&d.afterSection<v.sections.length,id+' diagram');
  }else {
   assert.equal(v.thoughts.length-u.thoughts.length,n);
   for(const t of v.thoughts.slice(u.thoughts.length))assert(t.length===4&&t.every(str),id+' thought');
   for(const t of v.terms.slice(u.terms.length))assert(t.length===2&&t.every(str),id+' term');
  }
 }
 assert.equal(added,count,name);sections+=added;
}
const protectedFiles=['courses.js','electric-catalog.js','written-v57.js','practice-bank-v59.js','practice-calc-v59.js','practice-engine-v59.js','service-worker.js','index.html','quality-v545.js'];
// Preserve exact baseline checks while allowing only the reviewed candidate release pins.
function pinnedBase(path){
 let text=old(path);
 if(['cert/service-worker.js','elec/service-worker.js','cert/index.html','elec/index.html','server.js','cert/app.js'].includes(path)){
  assert(text.includes('v545-20261208'),path);
  text=text.replaceAll('v545-20261208','v556-20261216').replaceAll('v540-20261207','v545-20261208');
  if(path==='cert/index.html')text=text.replace('PERSONAL STUDY ASSISTANT · v5.45','PERSONAL STUDY ASSISTANT · v5.56');
 }
 return text;
}
for(const name of protectedFiles)assert.equal(now('cert/'+name),pinnedBase('cert/'+name),name+' must remain unchanged apart from release markers');
// v5.56 permits only the candidate's display/navigation edits in app.js.
const app=now('cert/app.js'),begin='/* v5.56 candidate: isolated mock navigation. No legacy state writes. */',end='function reviewsPage(){';
const pos=app.indexOf(begin),endPos=app.indexOf(end,pos);
assert(pos>=0&&endPos>pos);
const mockNavigation=app.slice(pos,endPos);
assert(!/\b(?:save|localStorage|sessionStorage|indexedDB|fetch|startUnit|openElectric)\s*\(/.test(mockNavigation),'mock navigation must stay read-only');
let originalApp=app.slice(0,pos)+app.slice(endPos);
const reverse=[
 // Allow exactly the dashboard layout change. Keep comparing all other logic to v5.45.
 [` const upcoming=nextEvents(date).slice(0,3),warn=conflicts(),next=upcoming[0];
 const preview=next?rangeLabel(next.start,next.end)+' · '+next.title:'예정된 일정이 없습니다';
 const alerts=warn.length?'<section class="dash-alerts"><h3>일정 충돌 확인</h3>'+warn.map(w=>'<div class="conflict">'+esc(w)+'</div>').join('')+'</section>':'';
 const focusDate=next&&next.start>date?next.start:date;
 out+=dashGroup('다가오는 시험 일정', (warn.length?'일정 충돌 '+warn.length+'건 · ':'')+preview,'calendar',
  alerts+eventRows(upcoming)+btn('달력에서 보기',"openCal('"+focusDate+"')",'wide'),'schedule');
 out+=dashGroup('시험 준비 점검','남은 기초 숙달·응시자격·학습 속도','exam',adminPanel(date)+assistantPlan(prio,date,ev)+qualityPlanPanel(prio,date),'exam');
`,` const upcoming=nextEvents(date).slice(0,3),warn=conflicts();
 out+='<section class="dash-calendar"><div class="dash-section-heading"><div><h2>다가오는 시험 일정</h2><p>접수·시험·개인 일정</p></div>'+btn('달력','openCal(nowDay())','mini')+'</div>'+eventRows(upcoming)+'</section>';
 if(warn.length)out+='<section class="dash-alerts"><h3>일정 충돌 확인</h3>'+warn.map(w=>'<div class="conflict">'+esc(w)+'</div>').join('')+'</section>';
 out+=dashGroup('시험 준비 점검','남은 기초 숙달·응시자격·학습 속도','calendar',adminPanel(date)+assistantPlan(prio,date,ev)+qualityPlanPanel(prio,date),'exam');
`],
 ["'knowledge-reference','mock-reference','practice-hub'","'knowledge-reference','practice-hub'"],
 ["+(location.hash?.startsWith('#mock-reference-practical-')?mockReturnLink():'')",""],
 ["+weaknessPanel()+mockCandidatePanel()+btn('오늘로 돌아가기'","+weaknessPanel()+btn('오늘로 돌아가기'"],
 ["\n if(practiceHubKind==='mock'&&(!practiceCourse||practiceCourse==='elec-practical'))out+=mockCandidatePanel();",""],
 ["view==='mock-reference'?mockReferencePage():",""],
 ["else if(location.hash?.startsWith('#mock-reference-'))openMockReference(location.hash);",""]
];
for(const [before,after] of reverse){assert.equal(originalApp.split(before).length,2,'exact candidate edit '+before);originalApp=originalApp.replace(before,after)}
assert.equal(originalApp,pinnedBase('cert/app.js'),'all original app.js logic, including storage, unchanged');

for(const path of ['elec/index.html','elec/service-worker.js','server.js','.cert-sync.js'])assert.equal(now(path),pinnedBase(path),path+' must remain unchanged apart from release markers');
// Independently recompute selected new examples; does not substitute for professional fact review.
const samples=[
 ['resonance',1/(2*Math.PI*Math.sqrt(.1*100e-6)),50.33,.01],
 ['Q',Math.sqrt(1/(.1*100e-6))*.1/10,3.162,.001],
 ['bandwidth',10/(2*Math.PI*.1),15.92,.01],
 ['neutral',Math.hypot(10+10*Math.cos(-2*Math.PI/3),10*Math.sin(-2*Math.PI/3)),10,1e-8],
 ['damping',Math.sqrt(1/(1*.25)-(2/(2*1))**2),1.732,.001],
 ['form factor',Math.PI/(2*Math.sqrt(2)),1.111,.001],
 ['dielectric',1/(.5+.5/2),4/3,1e-9],
 ['synchronous power',3*200*240/4*Math.sin(Math.PI/6),18000,1e-8],
 ['rectifier',2*100/Math.PI*Math.cos(Math.PI/3),31.83,.01],
 ['sag',10*100**2/(8*12500),1,1e-8],
 ['ground fault',3*1000/(1+1+4),500,1e-8],
 ['quantity',90/120*100,75,1e-8],
 ['derating',50*.8*.75,30,1e-8],
 ['illuminance',800*Math.cos(Math.PI/3)/4**2,25,1e-8],
 ['ESS',6*2/(.9*.8),16.67,.01],
 ['Y starting current',90/3,30,1e-8],
 ['Y starting torque',120/3,40,1e-8]
];
for(const [n,x,y,tol] of samples)assert(Math.abs(x-y)<=tol,n);
assert.equal(sections,34);assert.equal(units,28);
console.log(JSON.stringify({sections,units,prefixChecks,protectedFiles:protectedFiles.length+1,selectedNumericalChecks:samples.length,pass:true}));
