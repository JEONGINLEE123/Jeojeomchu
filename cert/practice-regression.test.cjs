'use strict';
// Independent expected formula fixtures plus real application transitions.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const deps=['electric-catalog.js','roadmap.js','courses.js','knowledge-v54.js','adaptive-v55.js','teacher-v56-a.js','teacher-v56-b.js','teacher-v56-c.js','teacher-v56-d.js','written-v57.js','teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js','practice-bank-v59.js','practice-calc-v59.js','practice-engine-v59.js'];
const w={};for(const p of deps)new Function('window',read('cert/'+p))(w);
const P=w.CERT_PRACTICE_V59,C=w.CERT_CALC_V59,clone=x=>JSON.parse(JSON.stringify(x));
const answer=f=>f.value.toFixed(f.unit==='ratio'?3:2)+(f.unit==='ratio'||!f.unit?'':' '+f.unit);
test('stable bank and all original unit IDs, distinct options and shuffled positions',()=>{
 assert.deepEqual(P.counts,{fixed:270,templates:47,written:48});assert.equal(P.units.length,54);assert.equal(P.numericUnits.length,27);
 for(const u of P.units)for(let i of [1,2,3,4,5]){
  let positions=new Set();for(let seed=0;seed<40;seed++){let q=P.task({id:'q-'+u.id+'-'+i,kind:'choice',seed:seed*7919});assert.equal(q.uid,u.id);assert.equal(new Set(q.options).size,4);assert.equal(q.options[q.correct],q.answer);positions.add(q.correct)}
  assert.ok(positions.size>1)
 }
});
test('47 independently calculated numerical formula fixtures at seed 125',()=>{
 const rt=Math.sqrt(3),expected={
 'n-ep01-a':[rt*220*30/1000,rt*220*30*.8/1000],
 'n-ep01-b':[7/.8,7000/(.8*rt*220*.8)],
 'n-ep03-a':[85*.7,85*.7/.8],
 'n-ep03-b':[110/85],
 'n-ep04-a':[1e5,1e5/(440*rt)],
 'n-ep04-b':[880/220,8*880/220],
 'n-ep05-a':[950*.64,250+950*.64,32000/(32000+250+950*.64)*100],
 'n-ep05-b':[100*Math.sqrt(720/1200)],
 'n-ep06-a':[300/5,3.5*300/5],
 'n-ep06-b':[4620*110/6600],
 'n-ep07-a':[9/100,200/(9/100)],
 'n-ep07-b':[7/.11],
 'n-ep08-a':[rt*6.6*13],
 'n-ep09-a':[1.45*25,1.45*25-40],
 'n-ep10-a':[2*.2*21,2*.2*21/110*100],
 'n-ep10-b':[.8,rt*15*(.35*.6+.2*.8)],
 'n-ep11-a':[70,70*.7],
 'n-ep11-b':[Math.sqrt(40**2+70**2),40/Math.sqrt(40**2+70**2)],
 'n-ep12-a':[Math.sqrt(.36),700*Math.sqrt(.36)/100],
 'n-ep13-a':[300*55,Math.ceil(300*55/(4000*.6*.8))],
 'n-ep15-a':[120*50/6,120*50/6*.97],
 'n-ep15-b':[8000/.8,8000/(.8*220*rt*.8)],
 'n-ep16-a':[8*4+5*7,(8*4+5*7)/24,(8*4+5*7)/24/8*100],
 'n-sa02-a':[3*4,1*4],
 'n-sa03-a':[5e6/1400000,330e3/1400000],
 'n-sa06-a':[.3*.5,.3+.5-.3*.5],
 'n-sa10-a':[25*.4,100*.4],
 'n-fi04-a':[12/8,12/6,12/8+12/6],
 'n-fi04-b':[1/(1/5+1/10)],
 'n-fi05-a':[12*2.75,12*2.75*.5],
 'n-fi05-b':[110*13,110*13*.7],
 'n-fi07-a':[2*1.25*.4,24-2*1.25*.4],
 'n-fi13-a':[.3*8,2*18/60,.3*8+2*18/60],
 'n-fi15-a':[.3*4+.7,2*(.3*4+.7)*.2,24-2*(.3*4+.7)*.2],
 'n-fi16-a':[18/60,.3*9+2.5*18/60,(.3*9+2.5*18/60)*1.25]};
 Object.assign(expected,{'n-ep01-c':[22,12,Math.sqrt(628),Math.sqrt(628)*1000/(Math.sqrt(3)*400)],'n-ep05-c':[36,0.4*8+0.7*0.4**2*6,36/(36+0.4*8+0.7*0.4**2*6)*100],'n-ep07-c':[0.16,150000/(Math.sqrt(3)*380*0.16)],'n-ep10-c':[5,41,38.5,25+4+9*1.5],'n-ep13-b':[500/16,500*0.8/16],'n-ep15-c':[1692,0.54,8.16,8160/(2*Math.PI*1692/60)],'n-sa03-b':[7/600000*1e6,47/600000*1000,47/7],'n-sa05-a':[18,42,7/3],'n-sa11-a':[42/8,12],'n-sa15-a':[60+10*Math.log10(6),10*Math.log10(6)],'n-fi15-b':[2.5,21,19.25,6.25+0.5+2.25*1.5],'n-fi16-b':[2.2,0.2*6+2.2/6,(0.2*6+2.2/6)/0.8]});
 assert.equal(Object.keys(expected).length,C.ids.length);
 for(const id of C.ids){let q=C.make(id,125);assert.equal(q.fields.length,expected[id].length);q.fields.forEach((f,i)=>assert.ok(Math.abs(f.value-expected[id][i])<1e-7,id+' '+f.key))}
});
test('4700 seeded variations: bounds, determinism, correct rounded values, unit/format failures',()=>{
 let samples=0;
 for(const id of C.ids){let prompts=new Set();for(let seed=0;seed<100;seed++){let q=C.make(id,seed*7919);assert.deepEqual(q,C.make(id,seed*7919));prompts.add(q.prompt);assert.ok(q.fields.every(f=>Number.isFinite(f.value)&&Number.isFinite(f.tol)));for(const f of q.fields){assert.equal(P.gradeField(f,answer(f)).status,'correct',id+' '+f.key+' '+answer(f));assert.notEqual(P.gradeField(f,'alert(1)').status,'correct');assert.notEqual(P.gradeField(f,'').status,'correct');if(f.unit&&f.unit!=='ratio')assert.notEqual(P.gradeField(f,String(f.value)).status,'correct')}samples++}assert.ok(prompts.size>1,id)}
 assert.equal(samples,4700);
});
test('units: physical seconds, percent, negative margin, squared area, exact count, wrong dimensions',()=>{
 const field=(value,unit,tol=.005)=>({value,unit,tol});
 for(const [f,s] of [[field(1,'h'),'3600초'],[field(1,'h'),'60 min'],[field(.5,'ratio',.0005),'50%'],[field(2,'kW'),'2000 W'],[field(2,'MVA'),'2000 kVA'],[field(100,'mm²'),'1 cm²'],[field(-3.75,'A'),'-3.75 A'],[field(4,'개',0),'4대'],[field(2,'Ω'),'2000 mΩ'],[field(8,'W'),'2²×2 W']])assert.equal(P.gradeField(f,s).status,'correct',s);
 for(const [f,s] of [[field(1,'h'),'1초'],[field(2,'kW'),'2 VA'],[field(4,'개',0),'4.1개'],[field(2,'Ω'),'2 kΩ'],[field(1,'A'),'1'],[field(1,'A'),'1 VA'],[field(1,'A'),'1;alert(1) A']])assert.notEqual(P.gradeField(f,s).status,'correct',s);
});
function start(v,c,stage,mode,uid,now=10000,seed=123,avoid=[]){let s=P.makeSession(v,c,stage,mode,uid,seed,now,avoid);assert.ok(s);v.active=s;v.seq=s.id;assert.ok(P.valid(v));return s}
function fill(s,correct=true){for(let i=0;i<s.tasks.length;i++){let q=P.task(s.tasks[i]),a=s.answers[i];if(q.kind==='choice')a.value=correct?q.correct:(q.correct+1)%4;else if(q.kind==='calc')for(const f of q.fields)a.value[f.key]=correct?answer(f):'0 nonsense';else a.value=q.answer;if(s.mode!=='mock')a.locked=true}}
test('all 54 units have drill and repair; 27 units have five generated calculation items',()=>{
 let n=0;for(const u of P.units)for(const mode of ['drill','repair',...(P.numericUnits.includes(u.id)?['calc']:[])]){
  let v=P.fresh(),s=start(v,u.course,u.stage,mode,u.id);if(mode==='calc')assert.equal(s.tasks.length,5);
  fill(s);assert.ok(P.finish(v,20000));assert.ok(P.valid(v));assert.equal(P.summary(v.history[0]).correct,s.tasks.length);n++
 }assert.equal(n,135);
});
test('course-stage mocks cover each available unit; auto and written scores separate, deadline strict',()=>{
 let pairs=[...new Set(P.units.map(u=>u.course+'|'+u.stage))];
 for(let key of pairs){let [course,stage]=key.split('|'),v=P.fresh(),s=start(v,course,stage,'mock',null);assert.equal(new Set(s.tasks.map(t=>P.task(t).uid)).size,P.units.filter(u=>u.course===course&&u.stage===stage).length);
  if(stage==='필기')assert.ok(s.tasks.every(t=>t.kind==='choice'));else assert.ok(s.tasks.every(t=>['calc','text'].includes(t.kind)));
  assert.ok(!P.expired(s,s.deadline-1));assert.ok(P.expired(s,s.deadline));fill(s);assert.ok(P.finish(v,s.deadline));assert.equal(s.end,'timeout');let g=P.summary(s);assert.equal(g.correct,g.total);assert.equal(g.manualChecked,0);assert.equal(g.manualAnswered,g.manualTotal);assert.equal(g.areas.reduce((n,z)=>n+z.total,0),g.total);assert.equal(g.areas.reduce((n,z)=>n+z.correct,0),g.correct);assert.equal(g.areas.reduce((n,z)=>n+z.manual,0),g.manualTotal);let coverage=P.coverage(course,stage);assert.equal(coverage.reduce((n,z)=>n+z.fixed,0),P.units.filter(u=>u.course===course&&u.stage===stage).length*5);assert.ok(coverage.every(z=>z.name!=='기타 학습 영역'));assert.ok(P.valid(v));
  let bad=clone(v);bad.history[0].answers[0].locked=false;assert.equal(P.valid(bad),false)
 }
});
test('resume exact seeds, avoid pending units, do not start another active practice; bounded history',()=>{
 let v=P.fresh(),s=start(v,'fire-core','필기','calc','fi04');assert.equal(P.makeSession(v,'fire-core','필기','calc','fi04',2,20000),null);
 let copy=clone(v);assert.deepEqual(P.task(copy.active.tasks[0]),P.task(s.tasks[0]));assert.ok(P.valid(copy));fill(s);assert.ok(P.finish(v,20000));
 let old=new Set(s.tasks.map(t=>t.id+':'+t.seed));let s2=start(v,'fire-core','필기','calc','fi04',30000);assert.ok(s2.tasks.every(t=>!old.has(t.id+':'+t.seed)));fill(s2);assert.ok(P.finish(v,31000));
 let avoid=P.makeSession(v,'fire-core','필기','drill',null,2,32000,['fi04','fi05']);assert.ok(avoid.tasks.every(t=>!['fi04','fi05'].includes(P.task(t).uid)));
 for(let i=0;i<85;i++){let z=start(v,'safety-core','필기','drill','sa01',40000+i*10,i);fill(z);assert.ok(P.finish(v,40001+i*10))}
 assert.ok(P.valid(v));assert.equal(v.seq,v.archived+v.history.length);assert.ok(v.archived>0);assert.ok(v.history.length<=80);
});
test('diagnosis uses observed unit errors and self-reported labels; repair and mock recommendation',()=>{
 let v=P.fresh(),s=start(v,'elec-practical','실기','calc','ep01');fill(s,false);s.answers[0].reason='단위';assert.ok(P.finish(v,20000));let rows=P.diagnosis(v,'elec-practical','실기');assert.equal(rows[0].uid,'ep01');assert.ok(rows[0].signals.some(x=>x.category.includes('입력 형식')||x.category.includes('단위')));
 assert.equal(P.recommend(v,'elec-practical','실기',{ep01:{mastered:false}},[],30000).mode,'repair');
 let records=Object.fromEntries(P.units.filter(u=>u.course==='fire-core'&&u.stage==='필기').map(u=>[u.id,{mastered:true}]));assert.equal(P.recommend(P.fresh(),'fire-core','필기',records,[],30000).mode,'mock');
});
const source=read('cert/app.js'),cut=source.indexOf("$('theme').addEventListener('click',setTheme);");
function boot(seed=null,withPractice=true){
 let clock=Date.parse('2026-12-06T12:00:00'),fail=false;class Clock extends Date{constructor(...args){super(...(args.length?args:[clock]))}static now(){return clock}}
 const map=new Map(),nodes=new Map();if(seed)map.set('cert-studio-v1',JSON.stringify(seed));
 const local={getItem:k=>map.has(k)?map.get(k):null,setItem(k,v){if(fail&&k==='cert-studio-v1')throw Error('injected quota');map.set(k,v)},removeItem:k=>map.delete(k)};
 const el=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',hidden:false,style:{},dataset:{},classList:{toggle(){}},addEventListener(){}});return nodes.get(id)};
 const win={...w,addEventListener(){},scrollTo(){},matchMedia:()=>({matches:false})};if(!withPractice)delete win.CERT_PRACTICE_V59;
 const api=new Function('window','localStorage','document','location','navigator','Date','confirm',read('cert/math.js')+'\n'+source.slice(0,cut)+'\nreturn {state:()=>state,stateValid,blocked:()=>blocked,backupPayload,practiceStart,practiceExamStart,rootReviewPanel,rootReviewStart,practiceCurrent,practiceInput,practiceChoose,practiceLock,practiceMove,practicePage,practiceHubPage,practiceResultPage,practiceSubmitMock,practiceTick,practiceSelfCheck,practiceCriterion,practiceHypothesisCommit,practiceJudgment,practiceReason,metaPanel,electricMeta,storageHealth,storagePanel,archiveFinalize,archivePage,openPracticeActive,openPracticeResult,assistantAction,assistantExtra,launchAssistantExtra,deferAssistantExtra,startUnit,beginQuiz,selectAnswer,submitAnswer,nextQuestion,setWrittenField,qualificationOverview,dashStage,todayPage,studyPage,coursePage,openCourse,openPracticeHub,libraryPage,reviewsPage,coachPlansFor,coachPanel,coachConceptPanel,openPracticeRepair,practiceRepairPage,launchAssistant,personalPath,personalPaths,lessonPage,readBeforeQuiz};')(win,local,{getElementById:el,documentElement:el('html')},{origin:'https://jeojeomchu.xyz'},{},Clock,()=>true);
 return {...api,local,advance:ms=>{clock+=ms},fail:v=>{fail=v}}
}
test('real app: pending original written answer remains, practice autosave/restart, no mastery changes, rollback',()=>{
 let b=boot();b.startUnit('ep01');b.beginQuiz();for(const q of w.CERT_COURSES[0].units[0].quiz){b.selectAnswer(q.a);b.submitAnswer();b.nextQuestion()}b.setWrittenField('power','2200 W');
 let original=clone(b.state().session),oldUnits=clone(b.state().units),oldScores=clone(b.state().examScores);
 b.practiceStart('fire-core','필기','calc','fi04');let p=b.practiceCurrent();assert.equal(p.q.kind,'calc');let f=p.q.fields[0];b.practiceInput(f.key,answer(f));
 assert.equal(b.practicePage().includes('보완 초점:'),false);let saved=clone(b.state());assert.deepEqual(saved.session,original);assert.ok(b.stateValid(saved));assert.ok(b.backupPayload().cert.practiceV59);
 b=boot(saved);assert.deepEqual(b.state().session,original);assert.equal(b.practiceCurrent().a.value[f.key],answer(f));assert.deepEqual(b.practiceCurrent().q,p.q);
 b.fail(true);let before=clone(b.state());b.practiceInput(f.key,'999 A');assert.deepEqual(b.state(),before);assert.equal(JSON.parse(b.local.getItem('cert-studio-v1')).practiceV59.active.answers[0].value[f.key],answer(f));b.fail(false);
 for(let i=0;i<5;i++){let p=b.practiceCurrent();for(let f of p.q.fields)b.practiceInput(f.key,answer(f));b.practiceLock();assert.ok(b.practicePage().includes('보완 초점:'));b.practiceMove(1)}
 assert.equal(b.state().practiceV59.active,null);assert.equal(P.summary(b.state().practiceV59.history[0]).correct,5);
 assert.deepEqual(b.state().session,original);assert.deepEqual(b.state().units,oldUnits);assert.deepEqual(b.state().examScores,oldScores);assert.ok(b.stateValid(b.state()));
 let legacy=boot(clone(b.state()),false);assert.equal(legacy.blocked(),false);assert.deepEqual(legacy.state().practiceV59,b.state().practiceV59);
});
test('real app: timed practical mock hides solutions, expires offline and retains manual review only',()=>{
 let b=boot();b.practiceStart('safety-core','실기','mock',null);let p=b.practiceCurrent();assert.equal(p.q.kind,'text');assert.ok(!b.practicePage().includes('모형 답안:'));b.practiceInput('text','관찰된 위험과 적합한 방호를 연결합니다.');
 b.practiceMove(1);b.practiceMove(-1);assert.ok(b.practiceCurrent().a.value.includes('관찰된 위험'));let draft=clone(b.state());b=boot(draft);
 b.openPracticeActive();b.advance(p.s.deadline-p.s.started+1);b.practiceTick();assert.equal(b.state().practiceV59.active,null);let done=b.state().practiceV59.history[0];assert.equal(done.end,'timeout');assert.equal(P.summary(done).total,0);assert.equal(P.summary(done).manualAnswered,1);assert.ok(b.practiceResultPage().includes('서술형 자체 모형 답안'));
 b.practiceSelfCheck(done.id,0,true);assert.equal(P.summary(b.state().practiceV59.history[0]).manualPass,1);assert.deepEqual(b.state().units,{});assert.deepEqual(b.state().examScores,[]);assert.ok(b.stateValid(b.state()));
});
test('cache entrypoints contain the same release and all three modules',()=>{
 for(const p of ['cert/index.html','cert/service-worker.js'])for(const name of ['practice-bank-v59.js','practice-calc-v59.js','practice-engine-v59.js'])assert.ok(read(p).includes('/cert/'+name),p+' '+name);
});

test('dashboard stage progress is derived from stored mastery, not official passes or recent-course selection',()=>{
 const d='2026-12-06',record=(mastered)=>({mastered,attempts:1,firstDate:d,lastDate:d,due:d,reviews:[],correct:mastered?2:1});
 let b=boot(),seed=clone(b.state());
 seed.units={ep01:record(true),ep02:record(false),sa01:record(true),sa02:record(true),sa17:record(true),fi01:record(true)};
 b=boot(seed);assert.ok(b.stateValid(b.state()));const raw=b.local.getItem('cert-studio-v1');
 const html=b.qualificationOverview();
 assert.equal((html.match(/class="dash-track"/g)||[]).length,6);
 assert.deepEqual([b.dashStage('elec','실기').done,b.dashStage('elec','실기').total],[1,16]);
 assert.deepEqual([b.dashStage('safety','필기').done,b.dashStage('safety','필기').total],[2,16]);
 assert.deepEqual([b.dashStage('safety','실기').done,b.dashStage('safety','실기').total],[1,4]);
 assert.deepEqual([b.dashStage('fire','필기').done,b.dashStage('fire','필기').total],[1,14]);
 assert.deepEqual([b.dashStage('fire','실기').done,b.dashStage('fire','실기').total],[0,4]);
 assert.equal(b.dashStage('elec','필기').total,51);
 assert.match(html,/전기산업기사/);assert.match(html,/산업안전산업기사/);assert.match(html,/소방설비산업기사/);
 assert.ok(b.todayPage().indexOf('내 자격증')<b.todayPage().indexOf('비서가 추천하는 지금 할 일'));
 assert.match(b.studyPage(),/장기 취득 목표/);assert.equal(b.local.getItem('cert-studio-v1'),raw)
});
test('stage navigation and distinct practice destinations are read-only and preserve pending original session',()=>{
 let b=boot();b.startUnit('ep01');b.beginQuiz();let seed=clone(b.state()),raw=b.local.getItem('cert-studio-v1');
 b.openCourse('safety-core','실기');let h=b.coursePage();assert.match(h,/class="course-stage-list" data-stage="실기"/);assert.doesNotMatch(h,/class="course-stage-list" data-stage="필기"/);assert.equal((h.match(/class="unit-row /g)||[]).length,4);
 b.openCourse('safety-core','필기');h=b.coursePage();assert.equal((h.match(/class="unit-row /g)||[]).length,16);assert.doesNotMatch(h,/class="course-stage-list" data-stage="실기"/);
 b.openCourse('fire-core','실기');assert.equal((b.coursePage().match(/class="unit-row /g)||[]).length,4);
 b.openCourse('fire-core');assert.equal((b.coursePage().match(/class="unit-row /g)||[]).length,18);
 b.openPracticeHub('safety-core','drill');h=b.practiceHubPage();assert.match(h,/<h1>문제 풀이<\/h1>/);assert.match(h,/혼합 적용 문제 5개 이내/);assert.doesNotMatch(h,/시간제한 자체 소형 모의시험/);
 b.openPracticeHub('safety-core','mock');h=b.practiceHubPage();assert.match(h,/<h1>모의시험<\/h1>/);assert.match(h,/시간제한 자체 소형 모의시험/);assert.doesNotMatch(h,/혼합 적용 문제 5개 이내/);
 assert.match(b.libraryPage(),/교재와 개념 검색/);assert.match(b.reviewsPage(),/기억 복습/);
 assert.deepEqual(b.state(),seed);assert.equal(b.local.getItem('cert-studio-v1'),raw)
});

// v5.19: additional stable IDs, legacy tasks remain valid and grade independently.
test('32 new practical questions retain stable IDs and correct independent answer grading',()=>{
 const expected=['√153 kVA','0.6','모선 고장은 공통 경로에 의존하는 여러 분기에 영향을 줄 수 있다','부하·주변온도·측정조건 차이와 관측 추세','0.5, 1.4','20 kW, 0.5','4√3','36 Ω','400 Wh','2','√3 MVA','철심 포화와 부담 등의 영향','0.03 pu','1 MVA','양측 변성비 및 결선 위상 관계에 따른 공통 기준 환산','20√3 MVA','두 배','IB≤In≤Iz만 성립','4.8√3 V','4 V, 32 W','5/6','처음 줄고 0을 지난 뒤 절댓값 증가에 따라 다시 증가','1','아니다. 서로 다른 보호와 시험 조건을 확인해야 한다','125 lx','13개','1','NOT(F AND R)','11.1 kW','0 W','2','10000원'];
 let j=0;
 for(let i=1;i<=16;i++){const uid='ep'+String(i).padStart(2,'0');for(const n of [3,4]){
  const id='q-'+uid+'-'+n,answer=expected[j++];for(let seed of [0,79,10000,7919]){
   const q=P.task({id,kind:'choice',seed});assert.equal(q.answer,answer);assert.equal(q.options[q.correct],answer);
   assert.equal(P.grade(q,{value:q.correct}).correct,true);assert.equal(P.grade(q,{value:(q.correct+1)%4}).correct,false);
  }
 } }
 assert.equal(j,32);
 const old=P.fresh(),s=start(old,'elec-practical','실기','drill','ep01');fill(s);assert.ok(P.finish(old,20000));assert.ok(P.valid(old));
});

test('v5.21: independent expected answers for all 76 new safety and fire items, shuffled grading',()=>{
 const expected={
 sa01:['노출량과 보고율이 함께 변할 수 있기 때문이다','위험요인과 사람의 접촉 가능성을 줄인다'],
 sa02:['등급 정의 없이는 실제 확률이 두 배라고 할 수 없다','공통원인으로 실패가 서로 의존할 수 있다'],
 sa03:['20, 0.4','20'],
 sa04:['기억과 전이 능력의 측정 결과가 다르다','이해·기억의 공백을 발견하고 수정하는 것'],
 sa05:['24 N·m','작업자별 신체·인지 특성 차이를 놓칠 수 있다'],
 sa06:['0.44','{A}, {B,C}'],
 sa07:['9배','실제 운동 정지와 저장에너지의 해소'],
 sa08:['50 N·m','하중 중심의 위치와 지지 조건'],
 sa09:['1/2','감시 도체 전류의 장부 불균형'],
 sa10:['세 배','정상 부하 경로의 과다 부담과 의도하지 않은 고장 경로를 구별한다'],
 sa11:['3.5 u','실제 노출 경로와 통제 조건을 추가 확인해야 한다'],
 sa12:['−5','예방은 사고 시작·확대 조건을 제한하고 소화는 연소 지속을 제한한다'],
 sa13:['내부 모든 위치와 이후 시간의 안전','추가 노출을 피하고 신고 및 전문 구조체계를 이용한다'],
 sa14:['3','하중 전달 경로와 다른 부재의 부담이 바뀔 수 있기 때문이다'],
 sa15:['약 73 dB','통제가 유해인자의 발생·전달·도달 중 어느 단계에 작용하는지 알기 위해'],
 sa16:['시행일·부칙·경과조치와 적용대상','예외의 정확한 대상·조건·범위를 확인한다'],
 sa17:['위험요인·사고 경로와 대책이 작용하는 지점','잔여 위험과 대책의 한계를 발견한다'],
 sa18:['관측 범위 안에서 확인되지 않았으며 존재 여부는 미확정이다','물체 사이의 상대 운동과 신체 접근 공간'],
 sa19:['아니다. 전기와 대기 위험은 별개로 평가해야 한다','관찰과 가능한 위험경로를 구별하고 추가 노출을 방지한다'],
 sa20:['시간 분리','상부에서 아래쪽으로 이어지는 낙하 경로'],
 fi01:['화학적 연쇄반응','−2'],
 fi02:['3 K','복사'],
 fi03:['실제 적용에는 화재 종류와 추가 위험 및 공식 기준이 필요하다','서로 다른 위험 판단 정보이다'],
 fi04:['2 Ω','3 A'],
 fi05:['120 W','200 VA'],
 fi06:['0','정의된 비동작 기준 상태'],
 fi07:['2 A','8 W'],
 fi08:['화재안전성능기준과 화재안전기술기준','시행일·적용대상·부칙 및 경과조치'],
 fi09:['화재 관련 물리적 현상에 대한 관측 정보','실제 경보 장치의 동작 여부'],
 fi10:['5 K/min','연기 입자와 빛의 상호작용에 의한 광학 변화'],
 fi11:['위치 구분과 전기적 신호 경로는 서로 다른 개념이다','서로 다른 관측 상태와 처리 의미를 나타낼 수 있기 때문이다'],
 fi12:['약 63 dB','사람에게 전달되고 실제로 인지되었는지 여부'],
 fi13:['3600 C','60 Wh, 48 Wh'],
 fi14:['두 관측 신호가 불일치한다','서로 다른 단계로 확인해야 한다'],
 fi15:['3 V','13 V'],
 fi16:['1.2 Ah','1.5 Ah'],
 fi17:['장치 사이 관측·처리·명령 등 정보 관계를 표현한다','공통 의존성에 따른 기능 영향'],
 fi18:['입력·처리·출력 등 해당 장치가 수행하는 역할을 설명한다','개념과 인과 근거를 자기 점검하되 공식 채점표와 구별한다']
 };
 let n=0;
 for(const [uid,answers] of Object.entries(expected))for(let i=0;i<2;i++){
  const id='q-'+uid+'-'+(i+3);
  for(const seed of [0,1,79,7919,10000]){
   const q=P.task({id,kind:'choice',seed});assert.equal(q.answer,answers[i]);assert.equal(q.options[q.correct],answers[i]);assert.equal(new Set(q.options).size,4);assert.equal(P.grade(q,{value:q.correct}).correct,true);assert.equal(P.grade(q,{value:(q.correct+1)%4}).correct,false);
  }n++;
 }
 assert.equal(n,76);
 for(const u of P.units){assert.equal([1,2,3,4].filter(i=>P.task({id:'q-'+u.id+'-'+i,kind:'choice',seed:1})).length,4)}
});

test('v5.22: scope map and practice counts reflect current data without progress writes',()=>{
 const b=boot(),before=JSON.stringify(b.state()),raw=b.local.getItem('cert-studio-v1');
 const h=b.libraryPage();assert.match(h,/출제범위 지도와 보완 교재/);assert.match(h,/첨부 기준 세부항목 전수 대조는 미완료/);assert.match(h,/2차 자료/);
 assert.equal((h.match(/class="section coverage-course"/g)||[]).length,4);
 for(const c of ['elec-practical','safety-core','fire-core']){
  b.openPracticeHub(c,'drill');const actual=[...b.practiceHubPage().matchAll(/적용문항 (\d+)개 · 계산 가능 단원/g)].map(m=>Number(m[1]));
  const expected=['필기','실기'].filter(stage=>P.units.some(u=>u.course===c&&u.stage===stage)).map(stage=>P.coverage(c,stage).reduce((n,z)=>n+z.fixed,0));
  assert.deepEqual(actual,expected);b.openCourse(c);assert.equal((b.coursePage().match(/class="section coverage-course"/g)||[]).length,1);
 }
 assert.equal(JSON.stringify(b.state()),before);assert.equal(b.local.getItem('cert-studio-v1'),raw);
});

test('v5.23: dedicated written tasks, legacy text compatibility, separated results and five-item drills',()=>{
 let n=0;for(const u of P.units){let v=P.fresh(),d=start(v,u.course,u.stage,'drill',u.id);assert.equal(d.tasks.length,5);
 if(u.stage!=='실기')continue;
 for(const i of [1,2]){const id='t-'+u.id+'-'+i,q=P.task({id,kind:'text',seed:125});assert.ok(q&&q.rubric&&q.prompt.length>15&&q.answer.length>35);assert.equal(P.task({id,kind:'choice',seed:125}),null);assert.deepEqual(P.grade(q,{value:q.answer}),{kind:'text',status:'manual',correct:null,rows:[]});assert.equal(P.grade(q,{value:''}).status,'missing');n++}
 assert.ok(P.task({id:'q-'+u.id+'-1',kind:'text',seed:125}));
 }assert.equal(n,48);
 for(const c of ['elec-practical','safety-core','fire-core']){let v=P.fresh(),s=start(v,c,'실기','mock',null);assert.ok(s.tasks.some(t=>t.kind==='text'));assert.ok(s.tasks.filter(t=>t.kind==='text').every(t=>t.id.startsWith('t-')));assert.equal(new Set(s.tasks.map(t=>P.task(t).uid)).size,P.units.filter(u=>u.course===c&&u.stage==='실기').length);fill(s);assert.ok(P.finish(v,s.deadline));assert.ok(P.valid(v));let g=P.summary(v.history[0]);assert.equal(g.manualAnswered,g.manualTotal);assert.equal(g.manualChecked,0);assert.equal(g.correct,g.total);}
 let b=boot();b.openPracticeHub('safety-core','mock');assert.match(b.practiceHubPage(),/전용 서술형 8개/);b.practiceStart('safety-core','실기','mock',null);let p=b.practiceCurrent();assert.ok(p.q.id.startsWith('t-'));assert.ok(!b.practicePage().includes('자기 점검 기준:'));b.practiceInput('text',p.q.answer);let saved=clone(b.state());b=boot(saved);assert.deepEqual(b.practiceCurrent().q,p.q);b.openPracticeActive();b.advance(p.s.deadline-p.s.started+1);b.practiceTick();assert.match(b.practiceResultPage(),/자기 점검 기준:/);assert.ok(b.stateValid(b.state()));assert.deepEqual(b.state().units,{});
});

/* v5.24: deterministic coaching fixtures. No changes to actual stored mastery. */
function coachFixture(v,uid,at,items,mode='drill'){
 const u=P.units.find(x=>x.id===uid),s={version:1,id:++v.seq,course:u.course,stage:u.stage,mode,uid:mode==='mock'?null:uid,started:at-1000,deadline:mode==='mock'?at+60000:null,cursor:0,tasks:[],answers:[],completed:at,end:'finished'};
 for(const [id,kind,type,seed=125] of items){const t={id,kind,seed},q=P.task(t),a=P.emptyAnswer(q);a.locked=true;
  if(kind==='choice'){a.value=type==='missing'?null:type==='wrong'?(q.correct+1)%4:q.correct;if(type==='guess')a.confidence='추측'}
  else if(kind==='calc'){if(type!=='missing')for(const f of q.fields)a.value[f.key]=type==='format'?'nonsense':(type==='wrong'?f.value+100:f.value).toFixed(f.unit==='ratio'?3:2)+(f.unit&&f.unit!=='ratio'?' '+f.unit:'')}
  else{a.value=type==='missing'?'':q.answer;a.self=type==='manualFail'?false:type==='manualPass'?true:null}
  s.tasks.push(t);s.answers.push(a);
 }v.history.push(s);assert.ok(P.valid(v));return s
}
test('v5.24: authored prerequisite graph covers 54 units without cycles or cross-course detours',()=>{
 const units=new Map(P.units.map(u=>[u.id,u]));let links=0;
 for(const u of P.units){const visited=new Set([u.id]);function walk(id){for(const l of P.coachLinks(id)){assert.ok(l.relation);assert.equal(units.get(l.id).course,u.course);assert.ok(!visited.has(l.id));visited.add(l.id);walk(l.id);visited.delete(l.id)}}walk(u.id);links+=P.coachLinks(u.id).length}
 assert.equal(links,75);assert.deepEqual(P.coachLinks('unknown'),[]);
});
test('v5.24: distinct question families, same-day checks, and conservative prerequisite routing',()=>{
 const now=Date.parse('2026-12-07T12:00:00'),v=P.fresh(),E=(x,records={})=>P.coachEvidence(x,[],records,now),R=(x,uid,records={},avoid=[])=>P.coachRoute(uid,E(x,records),records,avoid,x,now);
 coachFixture(v,'fi15',now-8000,[['q-fi15-1','choice','wrong'],['q-fi15-2','choice','wrong']]);
 coachFixture(v,'fi07',now-7000,[['q-fi07-1','choice','wrong'],['q-fi07-2','choice','wrong']]);
 const raw=JSON.stringify(v);assert.equal(E(v).fi15.status,'repeated-error');assert.equal(E(v).fi07.status,'repeated-error');
 const plan=R(v,'fi15');assert.equal(plan.next,'fi07');assert.equal(plan.action,'repair');assert.match(plan.reason,/원인 관계는 아직 입증되지/);
 assert.equal(R(v,'fi15',{},['fi07']).next,'fi15');assert.equal(R(v,'fi15',{},['fi15']),null);assert.equal(JSON.stringify(v),raw);
 coachFixture(v,'fi07',now-6000,[['q-fi07-1','choice','wrong'],['q-fi07-2','choice','wrong']],'repair');assert.equal(R(v,'fi15').next,'fi15');
 const one=P.fresh();coachFixture(one,'fi15',now-5000,[['q-fi15-1','choice','wrong']]);assert.equal(R(one,'fi15',{fi07:{mastered:true}}).next,'fi15');assert.equal(R(one,'fi15').action,'check');
 coachFixture(one,'fi15',now-4000,[['q-fi15-1','choice','wrong',13]]);assert.equal(E(one).fi15.wrong,1);assert.equal(R(one,'fi15'),null);
 const repeat=P.fresh();coachFixture(repeat,'fi15',now-5000,[['q-fi15-1','choice','wrong'],['q-fi15-2','choice','wrong']]);
 assert.equal(R(repeat,'fi15',{fi07:{mastered:true}}).next,'fi07');assert.equal(R(repeat,'fi15',{fi07:{mastered:true}}).action,'check');assert.equal(R(repeat,'fi15').next,'fi15');
 const repair=P.makeSession(one,'fire-core','실기','repair','fi15',125,now);assert.ok(repair.tasks.some(t=>t.id==='q-fi15-1'));assert.ok(repair.tasks.some(t=>t.kind==='choice'&&t.id!=='q-fi15-1'));
});
test('v5.24: no guessed or assisted answer, format, blank, stale or manual response masquerades as objective evidence',()=>{
 const now=Date.parse('2026-12-07T12:00:00'),v=P.fresh(),E=(x,logs=[],records={})=>P.coachEvidence(x,logs,records,now);
 coachFixture(v,'fi15',now-5000,[['n-fi15-b','calc','format'],['q-fi15-1','choice','guess'],['q-fi15-2','choice','missing']]);
 let e=E(v).fi15;assert.deepEqual([e.status,e.wrong,e.correct,e.format,e.uncertain,e.missing],['format',0,0,1,1,1]);assert.equal(P.coachRoute('fi15',E(v),{fi07:{mastered:true}},[],v,now).next,'fi15');
 const improved=P.fresh();coachFixture(improved,'fi15',now-5000,[['q-fi15-1','choice','wrong'],['q-fi15-2','choice','wrong']]);coachFixture(improved,'fi15',now-4000,[['q-fi15-3','choice','correct'],['q-fi15-4','choice','correct']]);assert.equal(E(improved).fi15.status,'improving');assert.equal(P.coachRoute('fi15',E(improved),{},[],improved,now),null);
 const manual=P.fresh();coachFixture(manual,'sa18',now-4000,[['t-sa18-1','text','manualFail'],['t-sa18-2','text','manualPass']],'mock');e=E(manual).sa18;assert.deepEqual([e.status,e.correct,e.wrong,e.manualPass,e.manualFail],['manual-review',0,0,1,1]);assert.equal(P.coachRoute('sa18',E(manual),{},[],manual,now).action,'manual');
 const stale=P.fresh();coachFixture(stale,'fi15',now-31*86400000,[['q-fi15-1','choice','wrong']]);assert.equal(E(stale,[],{fi15:{mastered:true}}).fi15.status,'record-only');assert.equal(P.coachRoute('fi15',E(stale),{},[],stale,now),null);
 const u=w.CERT_COURSES.find(c=>c.id==='fire-core').units.find(u=>u.id==='fi04'),logs=[{uid:u.id,at:now-4000,answers:Object.fromEntries(u.quiz.map(q=>[q.id,{choice:q.a,helped:true}]))}];assert.equal(E(P.fresh(),logs).fi04.status,'uncertain');assert.equal(E(P.fresh(),logs).fi04.correct,0);
 assert.equal(E(P.fresh(),[{uid:'fi04',at:now+1000,answers:logs[0].answers}]).fi04.status,'no-evidence');assert.equal(E(P.fresh(),{}).fi04.status,'no-evidence');
});
test('v5.24: integrated assistant, evidence panel, prerequisite navigation and active-session priority are read-only',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=P.fresh();coachFixture(v,'fi15',now-8000,[['q-fi15-1','choice','wrong'],['q-fi15-2','choice','wrong']]);coachFixture(v,'fi07',now-7000,[['q-fi07-1','choice','wrong'],['q-fi07-2','choice','wrong']]);
 let b=boot({...clone(boot().state()),practiceV59:v}),before=JSON.stringify(b.state()),raw=b.local.getItem('cert-studio-v1');
 const p=b.coachPlansFor('fire-core','실기')[0];assert.equal(p.target,'fi15');assert.equal(p.next,'fi07');
 const prio=[{g:{id:'fire',name:'소방설비산업기사'},phase:'실기',t:{written:'passed',practical:'planned',elig:'confirmed'},work:{total:4,remaining:4,extra:0}}];
 const next=b.assistantAction('2026-12-06',prio);assert.equal(next.kind,'practice-repair');assert.equal(next.id,'fi07');
 b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/답안 근거 기반 개인별 보완/);assert.match(b.practiceHubPage(),/선수 확인 후보/);
 b.openPracticeRepair('fi15');const h=b.practiceRepairPage();assert.match(h,/현재 근거와 선수 개념/);assert.match(h,/왕복저항과 전압강하/);assert.match(h,/선택 참고/);assert.equal(JSON.stringify(b.state()),before);assert.equal(b.local.getItem('cert-studio-v1'),raw);
 b.practiceStart('fire-core','필기','repair','fi07');assert.ok(b.practiceCurrent());assert.deepEqual(b.coachPlansFor(),[]);assert.equal(b.assistantAction('2026-12-06',prio).kind,'practice-resume');
});

/* v5.25: evidence-gated adaptation preserves the original assessment and dates. */
function pathFixture(uid,now,numeric=true){
 const v=P.fresh(),a=['q-'+uid+'-1','choice','correct'],b=['q-'+uid+'-2','choice','correct'],c=['q-'+uid+'-3','choice','correct'],id=C.ids.find(id=>C.uid(id)===uid),d=numeric&&id?[id,'calc','correct']:['q-'+uid+'-4','choice','correct'];
 coachFixture(v,uid,now-2*86400000,[a,b]);coachFixture(v,uid,now-1000,[c,d]);return v
}
test('v5.25: all 54 units get a conservative path, only direct spaced correct families permit confirmation',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),empty=P.fresh(),base=P.pathProfiles(empty,[],{},now);assert.equal(Object.keys(base).length,54);assert.ok(Object.values(base).every(x=>x.track==='foundation'));
 for(const u of P.units){
  const v=pathFixture(u.id,now),raw=JSON.stringify(v),p=P.pathProfile(u.id,v,[],{},now);assert.equal(p.track,'confirm',u.id);assert.equal(p.correctFamilies,4);assert.equal(p.sessions,2);assert.ok(p.spanHours>=24);if(p.numeric)assert.ok(p.calcs>=1);
  const short=P.makePathSession(v,u.course,u.stage,u.id,125,now);assert.equal(short.tasks.length,3);assert.equal(new Set(short.tasks.map(t=>t.id)).size,3);assert.ok(P.validSession(short,false));if(p.numeric)assert.ok(short.tasks.some(t=>t.kind==='calc'));
  assert.equal(P.makePathSession(v,u.course,u.stage,u.id,125,now,[u.id]),null);assert.equal(P.makeSession(v,u.course,u.stage,'drill',u.id,125,now).tasks.length,5);
  assert.equal(P.pathProfile(u.id,v,[],{[u.id]:{mastered:false}},now).track,'focus');assert.equal(P.pathProfile(u.id,v,[],{},now+8*86400000).track,'foundation');assert.equal(JSON.stringify(v),raw);
  const bad=clone(v);const last=bad.history.at(-1),q=P.task(last.tasks[0]);last.answers[0].value=(q.correct+1)%4;assert.equal(P.pathProfile(u.id,bad,[],{},now).track,'focus');assert.equal(P.makePathSession(bad,u.course,u.stage,u.id,125,now).tasks.length,5);
 }
});
test('v5.25: shortcuts require different families, spaced sessions and calculation evidence where available',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=pathFixture('ep01',now,false);
 assert.equal(P.pathProfile('ep01',v,[],{},now).track,'foundation');assert.equal(P.makePathSession(v,'elec-practical','실기','ep01',125,now).tasks.length,5);
 const quick=pathFixture('sa01',now);quick.history[0].completed=now-10000;quick.history[0].started=now-11000;assert.equal(P.pathProfile('sa01',quick,[],{},now).track,'foundation');
 const repeated=P.fresh();coachFixture(repeated,'sa01',now-2*86400000,[['q-sa01-1','choice','correct'],['q-sa01-2','choice','correct']]);coachFixture(repeated,'sa01',now-1000,[['q-sa01-1','choice','correct',999],['q-sa01-2','choice','correct',999]]);assert.equal(P.pathProfile('sa01',repeated,[],{},now).correctFamilies,2);assert.equal(P.pathProfile('sa01',repeated,[],{},now).track,'foundation');
 const weak=pathFixture('fi15',now);coachFixture(weak,'fi07',now-500,[['q-fi07-1','choice','wrong']]);assert.equal(P.pathProfile('fi15',weak,[],{},now).track,'focus');assert.deepEqual(P.pathProfile('fi15',weak,[],{},now).linkedWeak,['fi07']);
 const unsure=pathFixture('ep01',now);unsure.history.at(-1).answers[0].confidence='추측';assert.equal(P.pathProfile('ep01',unsure,[],{},now).track,'focus');
 const written=P.fresh();coachFixture(written,'sa18',now-1000,[['t-sa18-1','text','manualPass'],['t-sa18-2','text','manualPass']],'mock');assert.equal(P.pathProfile('sa18',written,[],{},now).track,'foundation');
});
test('v5.25: personal path UI, complete original assessment and saved three-item session',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=pathFixture('ep01',now),seed={...clone(boot().state()),practiceV59:v};
 let b=boot(seed),raw=b.local.getItem('cert-studio-v1'),before=JSON.stringify(b.state());b.openCourse('elec-practical');assert.match(b.coursePage(),/나에게 맞춘 학습 경로/);assert.match(b.coursePage(),/추천: 확인 먼저/);assert.equal(JSON.stringify(b.state()),before);assert.equal(b.local.getItem('cert-studio-v1'),raw);
 b.openPracticeHub('elec-practical','drill');assert.match(b.practiceHubPage(),/압축 확인 3문항/);b.practiceStart('elec-practical','실기','drill','ep01',true);assert.equal(b.state().practiceV59.active.tasks.length,3);let draft=clone(b.state());b=boot(draft);assert.deepEqual(b.state().practiceV59.active,draft.practiceV59.active);assert.equal(b.assistantAction().kind,'practice-resume');assert.deepEqual(b.state().units,{});
 for(let i=0;i<3;i++){let p=b.practiceCurrent();if(p.q.kind==='choice')b.practiceChoose(p.q.correct);else for(let f of p.q.fields)b.practiceInput(f.key,answer(f));b.practiceLock();b.practiceMove(1)}assert.equal(P.summary(b.state().practiceV59.history.at(-1)).correct,3);assert.deepEqual(b.state().units,{});assert.ok(b.stateValid(b.state()));
 b=boot(seed);b.startUnit('ep01');assert.equal(b.state().session.phase,'quiz');assert.equal(b.state().session.diagnostic,true);assert.match(b.lessonPage(),/기초 설명부터 다시 읽기/);b.readBeforeQuiz();assert.equal(b.state().session.phase,'read');assert.equal(b.state().session.diagnostic,false);assert.match(b.lessonPage(),/심층 교재/);b.beginQuiz();b.selectAnswer(w.CERT_COURSES[0].units[0].quiz[0].a);b.submitAnswer();const rawAnswer=clone(b.state().session);b.readBeforeQuiz();assert.deepEqual(b.state().session,rawAnswer);
 b=boot(seed);b.startUnit('ep01');assert.equal(b.state().session.phase,'quiz');b.fail(true);const saved=clone(b.state());b.readBeforeQuiz();assert.deepEqual(b.state(),saved);b.fail(false);
});
test('v5.25: focused order keeps the full textbook and never exposes answers via quiz help',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=P.fresh();coachFixture(v,'ep01',now-1000,[['n-ep01-a','calc','format']]);const seed={...clone(boot().state()),practiceV59:v};let b=boot(seed);assert.equal(b.personalPath('ep01').priority,'units');b.startUnit('ep01');let h=b.lessonPage();assert.match(h,/먼저 계산 단계·단위 확인/);assert.match(h,/전체 원리와 심층 설명/);
 const view=w.CERT_PRACTICAL_VIEW,full=view.lesson({id:'ep01'},'read'),focus=view.lesson({id:'ep01'},'read',b.personalPath('ep01')),help=view.lesson({id:'ep01'},'help',b.personalPath('ep01'));const headings=x=>[...x.matchAll(/<h3>(.*?)<\/h3>/g)].map(m=>m[1]);for(const title of headings(full))assert.ok(headings(focus).includes(title),title);assert.doesNotMatch(help,/practical-inquiry|path-examples/);assert.deepEqual(b.state().units,{});
});

/* v5.26: transfer IDs, isolation, novel-first ordering and persistence. */
test('v5.26: all 54 units have separate situation IDs, four distinct options and stable answers',()=>{
 assert.equal(P.transferCount,54);assert.deepEqual(P.counts,{fixed:270,templates:47,written:48});
 for(const u of P.units){const id='x-'+u.id+'-1',q=P.task({id,seed:125,kind:'choice'});assert.equal(q.uid,u.id);assert.equal(q.transfer,true);assert.equal(q.options[q.correct],q.answer);assert.equal(new Set(q.options).size,4);assert.ok(q.focus.includes(' → '));assert.equal(P.task({id,seed:125,kind:'text'}),null)}
});
test('v5.26: mixed course-stage sessions prioritize unseen IDs, keep regular evidence isolated',()=>{
 for(const key of new Set(P.units.map(u=>u.course+'|'+u.stage))){const [course,stage]=key.split('|'),ids=P.units.filter(u=>u.course===course&&u.stage===stage).map(u=>u.id),v=P.fresh(),seen=new Set();let now=10000;
  while(seen.size<ids.length){const s=start(v,course,stage,'transfer',null,now,123);assert.ok(s.tasks.length<=3);assert.ok(s.tasks.every(t=>t.id.startsWith('x-')));const remaining=ids.length-seen.size;assert.equal(s.tasks.filter(t=>!seen.has(t.id)).length,Math.min(remaining,s.tasks.length));
   const tamper=clone(s);tamper.mode='drill';assert.equal(P.validSession(tamper,false),false);
   const wrong=clone(s);wrong.tasks[0].id='q-'+P.task(s.tasks[0]).uid+'-1';assert.equal(P.validSession(wrong,false),false);
   s.tasks.forEach(t=>seen.add(t.id));fill(s);s.answers[0].confidence='확실';assert.ok(P.finish(v,now+1000));assert.ok(P.valid(v));now+=2000;
  }
  const stats=P.transferStats(v,course,stage);assert.equal(stats.observed,ids.length);assert.equal(stats.total,ids.length);assert.equal(stats.correct+stats.unreported,ids.length);
  assert.equal(P.makeSession(v,course,stage,'transfer',null,125,now,ids),null);
  assert.equal(P.makeSession(v,course,stage,'transfer',ids[0],125,now),null);
  const ordinary=P.makeSession(v,course,stage,'drill',null,125,now);assert.ok(ordinary.tasks.every(t=>!t.id.startsWith('x-')));
  assert.ok(ids.every(uid=>P.pathProfile(uid,v,[],{},now).correctFamilies===0));assert.deepEqual(P.diagnosis(v,course,stage),[]);
 }
});
test('v5.26: real UI hides the lesson title and answer until submission, saves draft and leaves regular units untouched',()=>{
 let b=boot();b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/지식 전이 훈련/);
 b.practiceStart('fire-core','필기','transfer',null);let p=b.practiceCurrent();assert.equal(p.q.transfer,true);let html=b.practicePage();assert.match(html,/상황에서 원리를 찾아보세요/);assert.doesNotMatch(html,/연결된 단원:|모형 답안:|보완 초점:/);b.practiceChoose(p.q.correct);
 const saved=clone(b.state());b=boot(saved);assert.deepEqual(b.practiceCurrent().q,p.q);assert.equal(b.practiceCurrent().a.value,p.q.correct);b.openPracticeActive();
 for(let i=0;i<saved.practiceV59.active.tasks.length;i++){p=b.practiceCurrent();b.practiceChoose(p.q.correct);b.practiceLock();assert.match(b.practicePage(),/연결된 단원:/);b.practiceMove(1)}
 assert.match(b.practiceResultPage(),/전이 결과 해석/);assert.ok(b.stateValid(b.state()));assert.deepEqual(b.state().units,{});
});

/* v5.27 reasoning: independent bank, immutable submitted text and granular self-check. */
test('v5.27: separate 24 reasoning situations, original IDs and every course-stage available',()=>{
 assert.equal(P.reasoningCount,24);assert.equal(P.transferCount,54);assert.deepEqual(P.counts,{fixed:270,templates:47,written:48});
 let total=0;
 for(const key of new Set(P.units.map(u=>u.course+'|'+u.stage))){const [course,stage]=key.split('|'),v=P.fresh(),n=P.reasoningStats(v,course,stage).total;assert.ok(n>=4);total+=n;const seen=new Set();let now=10000;
  while(seen.size<n){const s=start(v,course,stage,'explain',null,now,125);assert.ok(s.tasks.length<=2);assert.equal(s.tasks.filter(t=>!seen.has(t.id)).length,Math.min(n-seen.size,s.tasks.length));for(const t of s.tasks){const q=P.task(t);assert.ok(q.reasoning&&q.kind==='text'&&q.criteria.length===3&&t.id.startsWith('y-'));assert.equal(P.task({...t,kind:'choice'}),null);seen.add(t.id)}
   const invalid=clone(s);invalid.mode='mock';assert.equal(P.validSession(invalid,false),false);
   fill(s);assert.equal(P.setReasoningCheck(P.task(s.tasks[0]),s.answers[0],0,true),true);assert.equal(P.validSession(s,false),false);s.answers[0].reasoningChecks=[null,null,null];
   assert.ok(P.finish(v,now+1));assert.ok(P.valid(v));const h=v.history.at(-1),q=P.task(h.tasks[0]),a=h.answers[0];assert.equal(P.grade(q,a).correct,null);
   assert.ok(P.setReasoningCheck(q,a,0,true));assert.equal(a.self,null);assert.ok(P.setReasoningCheck(q,a,1,false));assert.equal(a.self,null);assert.ok(P.setReasoningCheck(q,a,2,true));assert.equal(a.self,false);assert.ok(P.valid(v));assert.ok(P.setReasoningCheck(q,a,1,true));assert.equal(a.self,true);assert.ok(P.valid(v));assert.ok(P.setReasoningCheck(q,a,2,null));assert.equal(a.self,null);assert.ok(P.valid(v));
   const tampered=clone(v);tampered.history.at(-1).answers[0].self=true;assert.equal(P.valid(tampered),false);now+=100;
  }
  assert.equal(P.reasoningStats(v,course,stage).observed,n);assert.equal(P.reasoningStats(v,course,stage).submitted,n);assert.deepEqual(P.diagnosis(v,course,stage),[]);assert.ok(P.units.every(u=>P.pathProfile(u.id,v,[],{},now).correctFamilies===0));
  assert.equal(P.makeSession(v,course,stage,'explain',null,125,now,P.units.map(u=>u.id)),null);assert.ok(P.makeSession(v,course,stage,'drill',null,125,now).tasks.every(t=>!t.id.startsWith('y-')));
 }assert.equal(total,24);
});
test('v5.27: application draft reload, hidden answer, locked text, three self-check criteria and no mastery changes',()=>{
 let b=boot();b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/스스로 설명하기/);
 b.practiceStart('fire-core','필기','explain',null);let p=b.practiceCurrent();assert.ok(p.q.reasoning);assert.doesNotMatch(b.practicePage(),/모형 답안:|세 가지 자기 점검 기준|연결된 단원:/);
 b.practiceInput('text','나의 초안');let saved=clone(b.state());b=boot(saved);b.openPracticeActive();assert.equal(b.practiceCurrent().a.value,'나의 초안');assert.deepEqual(b.practiceCurrent().q,p.q);
 for(let i=0;i<saved.practiceV59.active.tasks.length;i++){p=b.practiceCurrent();b.practiceInput('text',p.q.answer);b.practiceLock();const locked=b.practiceCurrent().a.value;assert.match(b.practicePage(),/readonly/);assert.match(b.practicePage(),/세 가지 자기 점검 기준/);b.practiceInput('text','변경 시도');assert.equal(b.practiceCurrent().a.value,locked);b.practiceMove(1)}
 const h=b.state().practiceV59.history.at(-1);assert.equal(h.mode,'explain');assert.match(b.practiceResultPage(),/설명형 결과 해석/);b.practiceSelfCheck(h.id,0,true);assert.equal(h.answers[0].self,null);
 b.practiceCriterion(h.id,0,0,true);b.practiceCriterion(h.id,0,1,false);assert.equal(b.state().practiceV59.history.at(-1).answers[0].self,null);b.practiceCriterion(h.id,0,2,true);assert.equal(b.state().practiceV59.history.at(-1).answers[0].self,false);
 b=boot(clone(b.state()));b.openPracticeResult(h.id);assert.deepEqual(b.state().practiceV59.history.at(-1).answers[0].reasoningChecks,[true,false,true]);assert.match(b.practiceResultPage(),/✓ 부족/);b.practiceCriterion(h.id,0,1,true);assert.equal(b.state().practiceV59.history.at(-1).answers[0].self,true);assert.deepEqual(b.state().units,{});assert.ok(b.stateValid(b.state()));
});
test('v5.27: prior v5.26 transfer record and its statistics reconstruct unchanged',()=>{
 const v=P.fresh(),s=start(v,'fire-core','필기','transfer',null);fill(s);s.answers[0].confidence='확실';assert.ok(P.finish(v,20000));assert.ok(P.valid(v));assert.equal(P.transferStats(v,'fire-core','필기').correct,1);
 assert.ok(v.history[0].answers.every(a=>a.reasoningChecks===undefined));assert.equal(P.reasoningStats(v,'fire-core','필기').observed,0);
});

/* v5.28: integrated concepts, separate evidence, all linked units excluded while pending. */
test('v5.28: 20 multi-unit situations and course-stage coverage; old IDs unchanged',()=>{
 assert.equal(P.integratedCount,20);assert.equal(P.reasoningCount,24);assert.equal(P.transferCount,54);assert.deepEqual(P.counts,{fixed:270,templates:47,written:48});
 let total=0,cross=0;
 for(const key of new Set(P.units.map(u=>u.course+'|'+u.stage))){const [course,stage]=key.split('|'),v=P.fresh(),n=P.integratedStats(v,course,stage).total;assert.equal(n,4);total+=n;const seen=new Set();let now=10000;
  while(seen.size<n){const s=start(v,course,stage,'integrate',null,now,125);assert.equal(s.tasks.length,1);const t=s.tasks[0],q=P.task(t);assert.ok(q.integrated&&q.reasoning&&q.kind==='text'&&t.id.startsWith('z-'));assert.ok(!seen.has(t.id));seen.add(t.id);
   assert.ok(q.links.length>=2&&q.links.some(l=>l.id===q.uid));assert.equal(new Set(q.links.map(l=>l.id)).size,q.links.length);assert.ok(q.links.every(l=>P.units.some(u=>u.id===l.id)&&l.role));if(q.links.some(l=>P.units.find(u=>u.id===l.id).course!==course))cross++;
   assert.equal(P.task({...t,kind:'choice'}),null);const tamper=clone(s);tamper.mode='explain';assert.equal(P.validSession(tamper,false),false);
   const linked=q.links.find(l=>l.id!==q.uid).id;assert.ok(P.integratedStats(P.fresh(),course,stage,[linked]).total<n);
   const excluded=P.makeSession(P.fresh(),course,stage,'integrate',null,125,now,[linked]);if(excluded)assert.ok(excluded.tasks.every(t=>P.task(t).links.every(l=>l.id!==linked)));
   fill(s);assert.ok(P.finish(v,now+1));const h=v.history.at(-1);assert.equal(P.grade(q,h.answers[0]).correct,null);for(let k=0;k<3;k++)assert.ok(P.setReasoningCheck(q,h.answers[0],k,true));assert.ok(P.valid(v));now+=100;
  }
  const stats=P.integratedStats(v,course,stage);assert.equal(stats.observed,n);assert.equal(stats.checked,n);assert.equal(stats.met,n);assert.equal(P.reasoningStats(v,course,stage).observed,0);assert.equal(P.transferStats(v,course,stage).observed,0);assert.deepEqual(P.diagnosis(v,course,stage),[]);assert.ok(P.units.every(u=>P.pathProfile(u.id,v,[],{},now).correctFamilies===0));
  assert.equal(P.makeSession(v,course,stage,'integrate',null,125,now,P.units.map(u=>u.id)),null);
 }assert.equal(total,20);assert.ok(cross>=6);
});
test('v5.28: actual app hides concept chain before submission, preserves draft and checks, and never changes mastery',()=>{
 let b=boot();b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/개념 연결 · 통합 사고/);
 b.practiceStart('fire-core','필기','integrate',null);let p=b.practiceCurrent();assert.ok(p.q.integrated);assert.doesNotMatch(b.practicePage(),/원리 연결도|모형 답안:|세 가지 자기 점검 기준/);
 b.practiceInput('text','여러 원리를 연결한 초안');const saved=clone(b.state());b=boot(saved);b.openPracticeActive();assert.deepEqual(b.practiceCurrent().q,p.q);assert.equal(b.practiceCurrent().a.value,'여러 원리를 연결한 초안');
 b.practiceInput('text',p.q.answer);b.practiceLock();assert.match(b.practicePage(),/원리 연결도/);assert.match(b.practicePage(),/readonly/);b.practiceMove(1);
 const h=b.state().practiceV59.history.at(-1);assert.equal(h.mode,'integrate');assert.match(b.practiceResultPage(),/통합 사고 결과 해석/);b.practiceCriterion(h.id,0,0,true);b.practiceCriterion(h.id,0,1,false);b.practiceCriterion(h.id,0,2,true);
 b=boot(clone(b.state()));b.openPracticeResult(h.id);assert.deepEqual(b.state().practiceV59.history.at(-1).answers[0].reasoningChecks,[true,false,true]);assert.equal(b.state().practiceV59.history.at(-1).answers[0].self,false);assert.deepEqual(b.state().units,{});assert.ok(b.stateValid(b.state()));
});

/* v5.29: two-stage hypothesis and revision, independent of regular scores. */
test('v5.29: 15 cases, stage gate, unseen-first, manual-only rubric and isolation',()=>{
 assert.equal(P.hypothesisCount,15);assert.equal(P.integratedCount,20);assert.equal(P.reasoningCount,24);assert.equal(P.transferCount,54);assert.deepEqual(P.counts,{fixed:270,templates:47,written:48});
 let total=0;
 for(const key of new Set(P.units.map(u=>u.course+'|'+u.stage))){const [course,stage]=key.split('|'),v=P.fresh(),n=P.hypothesisStats(v,course,stage).total;assert.equal(n,3);total+=n;const seen=new Set();let now=10000;
  while(seen.size<n){const s=start(v,course,stage,'hypothesis',null,now,125),t=s.tasks[0],q=P.task(t),a=s.answers[0];assert.equal(s.tasks.length,1);assert.ok(q.hypothesis&&q.evidence&&q.criteria.length===3&&t.id.startsWith('h-'));assert.ok(!seen.has(t.id));seen.add(t.id);
   assert.equal(P.task({...t,kind:'choice'}),null);const wrong=clone(s);wrong.mode='explain';assert.equal(P.validSession(wrong,false),false);const bypass=clone(s);bypass.answers[0].value='revision';assert.equal(P.validSession(bypass,false),false);
   assert.equal(P.sealHypothesis(q,a),false);a.initial='대안 가설';assert.ok(P.sealHypothesis(q,a));assert.equal(P.sealHypothesis(q,a),false);assert.ok(P.valid(v));a.value=q.answer;a.locked=true;assert.ok(P.finish(v,now+1));assert.ok(P.valid(v));
   assert.equal(P.grade(q,a).correct,null);for(let i=0;i<3;i++)assert.ok(P.setReasoningCheck(q,a,i,true));assert.ok(P.valid(v));assert.equal(a.self,true);now+=100;
  }
  const stats=P.hypothesisStats(v,course,stage);assert.equal(stats.observed,n);assert.equal(stats.met,n);assert.equal(P.reasoningStats(v,course,stage).observed,0);assert.equal(P.integratedStats(v,course,stage).observed,0);assert.deepEqual(P.diagnosis(v,course,stage),[]);
  assert.ok(P.units.every(u=>P.pathProfile(u.id,v,[],{},now).correctFamilies===0));assert.equal(P.makeSession(v,course,stage,'hypothesis',null,125,now,P.units.map(u=>u.id)),null);
 }assert.equal(total,15);
});
test('v5.29: app initial draft and seal, observation reveal, immutable initial, revision and rubric persistence',()=>{
 let b=boot();b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/가설 수립 · 반례 검증/);b.practiceStart('fire-core','필기','hypothesis',null);let p=b.practiceCurrent();assert.ok(p.q.hypothesis);assert.doesNotMatch(b.practicePage(),/모형 답안:|세 가지 자기 점검 기준|<b>추가 관측<\/b>/);
 b.practiceInput('text','우회');b.practiceLock(true);assert.equal(b.practiceCurrent().a.value,'');assert.equal(b.practiceCurrent().a.locked,false);b.practiceHypothesisCommit();assert.equal(b.practiceCurrent().a.initialSealed,false);
 b.practiceInput('initial','초기 가설');b=boot(clone(b.state()));b.openPracticeActive();assert.equal(b.practiceCurrent().a.initial,'초기 가설');
 b.fail(true);b.practiceHypothesisCommit();assert.equal(b.practiceCurrent().a.initialSealed,false);assert.doesNotMatch(b.practicePage(),/<b>추가 관측<\/b>/);assert.equal(JSON.parse(b.local.getItem('cert-studio-v1')).practiceV59.active.answers[0].initialSealed,false);b.fail(false);b.practiceHypothesisCommit();assert.match(b.practicePage(),/<b>추가 관측<\/b>/);assert.doesNotMatch(b.practicePage(),/모형 답안:/);
 b.practiceInput('initial','변조 시도');assert.equal(b.practiceCurrent().a.initial,'초기 가설');b.practiceInput('text','수정 초안');b=boot(clone(b.state()));b.openPracticeActive();assert.equal(b.practiceCurrent().a.value,'수정 초안');assert.equal(b.practiceCurrent().a.initialSealed,true);
 b.practiceInput('text',p.q.answer);b.practiceLock();assert.match(b.practicePage(),/모형 답안:/);b.practiceMove(1);const h=b.state().practiceV59.history.at(-1);assert.match(b.practiceResultPage(),/가설 검증 결과 해석/);assert.match(b.practiceResultPage(),/초기 가설 \(제출 당시\)/);
 b.fail(true);b.practiceCriterion(h.id,0,0,true);assert.deepEqual(b.state().practiceV59.history.at(-1).answers[0].reasoningChecks,[null,null,null]);b.fail(false);b.practiceCriterion(h.id,0,0,true);b.practiceCriterion(h.id,0,1,false);b.practiceCriterion(h.id,0,2,true);b=boot(clone(b.state()));b.openPracticeResult(h.id);assert.deepEqual(b.state().practiceV59.history.at(-1).answers[0].reasoningChecks,[true,false,true]);assert.equal(b.state().practiceV59.history.at(-1).answers[0].initial,'초기 가설');assert.deepEqual(b.state().units,{});assert.ok(b.stateValid(b.state()));
});

/* v5.30: retained latest-family observations, confidence bins and optional judgment report. */
test('v5.30: objective confidence, duplicate families, omitted/format/mock answers and recurrence thresholds',()=>{
 const v=P.fresh(),now=Date.parse('2026-12-06T12:00:00');
 function add(id,conf,correct,mode='drill',at=now-1000,opts={}){
  const q=P.task({id,kind:opts.kind||'choice',seed:125}),u=P.units.find(x=>x.id===q.uid),a=P.emptyAnswer(q);
  if(q.kind==='choice')a.value=opts.missing?null:correct?q.correct:(q.correct+1)%4;else for(const f of q.fields)a.value[f.key]=opts.format?'nonsense':answer(f);
  a.confidence=conf;a.reason=opts.reason||'';a.locked=true;
  const s={version:1,id:++v.seq,course:u.course,stage:u.stage,mode,uid:mode==='mock'?null:u.id,started:at-120000,deadline:mode==='mock'?at+60000:null,cursor:0,tasks:[{id,kind:q.kind,seed:125}],answers:[a],completed:at,end:'finished'};
  assert.ok(P.validSession(s,true));v.history.push(s);
 }
 add('q-sa01-1','확실',true,'drill',now-32*86400000); // stale
 add('q-sa01-1','확실',true,'drill',now-10000);
 add('q-sa01-1','확실',false,'drill',now-9000,{reason:'개념'}); // latest
 add('q-sa01-2','확실',false,'drill',now-8000,{reason:'개념'});
 add('q-sa01-3','불확실',true,'drill',now-7000);
 add('q-sa01-4','추측',true,'drill',now-6000);
 add('q-sa01-5','확실',true,'drill',now-5000);
 add('q-sa02-1','추측',false,'drill',now-4000,{missing:true});
 add('n-sa02-a','확실',false,'calc',now-3000,{kind:'calc',format:true});
 add('q-sa02-2',null,true,'drill',now-2500);
 add('q-sa02-3',null,true,'mock',now-2000);
 add('q-sa02-4','확실',false,'drill',now+1000); // future
 const before=JSON.stringify(v),p=P.metaProfile(v,now);
 assert.equal(p.observed,9);assert.deepEqual(p.objective,{total:9,correct:5,wrong:2,missing:1,format:1,unreported:1,mock:1});
 assert.deepEqual(p.confidence,{'확실':{n:3,correct:1,wrong:2},'불확실':{n:1,correct:1,wrong:0},'추측':{n:1,correct:1,wrong:0}});
 assert.equal(p.explicit,5);assert.equal(p.confidenceLimited,false);assert.equal(p.signals.some(s=>s.type==='high-wrong'),true);assert.equal(p.signals.some(s=>s.type==='low-correct'),true);assert.equal(p.reasons[0].label,'개념');assert.equal(p.reasons[0].count,2);
 assert.equal(P.metaRecommendation(p).uid,'sa01');assert.equal(P.metaRecommendation(p,['sa01']),null);
 assert.equal(P.metaProfile(v,now,'fire-core').observed,0);assert.equal(P.metaProfile(v,now,'safety-core','실기').observed,0);
 assert.equal(P.metaProfile({...P.fresh(),history:v.history.slice(1,3)},now).signals.length,0);assert.equal(JSON.stringify(v),before);
});
test('v5.30: self-evaluation separate from objective, hypothesis changes explicitly labeled and backward compatible',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=P.fresh();let s=start(v,'fire-core','필기','hypothesis',null,now-3000,125),q=P.task(s.tasks[0]),a=s.answers[0];a.initial='첫 가설';assert.ok(P.sealHypothesis(q,a));a.value='다른 결론';a.locked=true;assert.ok(P.finish(v,now-2500));
 assert.ok(P.valid(v));let p=P.metaProfile(v,now);assert.equal(p.judgment.paired,1);assert.equal(p.judgment.unreported,1);assert.equal(p.judgment.revise,0);assert.equal(p.objective.total,0);assert.equal(p.manual.unchecked,1);
 assert.ok(P.setJudgment(q,a,'수정'));assert.ok(P.setReasoningCheck(q,a,0,true));assert.ok(P.setReasoningCheck(q,a,1,false));p=P.metaProfile(v,now);assert.equal(p.judgment.revise,1);assert.equal(p.manual.partial,1);assert.equal(p.manual.criterionNotMet,1);assert.equal(p.explicit,0);
 assert.ok(P.setReasoningCheck(q,a,2,true));assert.ok(P.valid(v));assert.equal(P.metaProfile(v,now).manual.notMet,1);assert.ok(P.setJudgment(q,a,null));assert.ok(P.valid(v));assert.equal(P.metaProfile(v,now).judgment.unreported,1);
 s=start(v,'fire-core','필기','hypothesis',null,now-1500,125);q=P.task(s.tasks[0]);a=s.answers[0];assert.ok(P.sealHypothesis(q,a,true));a.value='수정만 작성';a.locked=true;assert.ok(P.finish(v,now-1000));assert.equal(P.setJudgment(q,a,'수정'),false);assert.ok(P.valid(v));assert.equal(P.metaProfile(v,now).judgment.revisionOnly,1);
});
test('v5.30: optional judgment and coach view persist atomically, old answers and mastery remain unchanged',()=>{
 let b=boot();b.practiceStart('fire-core','필기','hypothesis',null);let p=b.practiceCurrent();b.practiceInput('initial','초기 가설');b.practiceHypothesisCommit();b.practiceInput('text','검토한 결론');b.practiceLock();b.practiceMove(1);
 let h=b.state().practiceV59.history.at(-1);assert.match(b.practiceResultPage(),/내 판단은 어떻게 바뀌었나요/);assert.equal(h.answers[0].judgment,undefined);
 b.fail(true);b.practiceJudgment(h.id,0,'수정');assert.equal(b.state().practiceV59.history.at(-1).answers[0].judgment,undefined);b.fail(false);b.practiceJudgment(h.id,0,'수정');assert.ok(b.stateValid(b.state()));
 b=boot(clone(b.state()));b.openPracticeResult(h.id);assert.match(b.practiceResultPage(),/✓ 수정/);const raw=b.local.getItem('cert-studio-v1'),snap=JSON.stringify(b.state());assert.match(b.metaPanel(null,true),/사고 패턴 · 자기 이해/);assert.match(b.metaPanel(),/유지 0 · 수정 1/);assert.match(b.todayPage(),/사고 패턴 · 자기 이해/);assert.equal(b.local.getItem('cert-studio-v1'),raw);assert.equal(JSON.stringify(b.state()),snap);assert.deepEqual(b.state().units,{});
 assert.equal(b.electricMeta({records:{a:{},b:{}},history:[{id:'a',ok:false,at:Date.parse('2026-12-06T10:00:00')},{id:'a',ok:true,at:Date.parse('2026-12-06T11:00:00')},{id:'b',ok:false,at:Date.parse('2026-12-06T11:00:00')},{id:'unknown',ok:true,at:Date.parse('2026-12-06T11:00:00')}]}).correct,1);
});


test('v5.31: assistant progression is evidence-gated, one unseen item, mastered links only',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),course='fire-core',stage='필기',v=P.fresh(),records=Object.fromEntries(P.units.map(u=>[u.id,{mastered:true}]));
 assert.equal(P.assistantSupplement(v,{},course,stage,now),null);
 let plan=P.assistantSupplement(v,records,course,stage,now);assert.equal(plan.mode,'transfer');assert.equal(plan.session.tasks.length,1);
 const complete=(p,at)=>{assert.equal(p.session.tasks.length,1);const s=p.session;v.seq=s.id;v.active=s;const q=P.task(s.tasks[0]);s.answers[0].value=q.kind==='choice'?q.correct:'내 설명';s.answers[0].confidence='확실';if(q.hypothesis){s.answers[0].initial='초기 가설';assert.ok(P.sealHypothesis(q,s.answers[0]))}s.answers[0].locked=true;assert.ok(P.finish(v,at));return {s,q}};
 const first=complete(plan,now+10);plan=P.assistantSupplement(v,records,course,stage,now+20);assert.equal(plan.mode,'explain');
 const second=complete(plan,now+30);let pending=P.assistantSupplement(v,records,course,stage,now+40);assert.equal(pending.kind,'result');assert.equal(pending.result,second.s.id);
 second.q.criteria.forEach((_,i)=>assert.ok(P.setReasoningCheck(second.q,second.s.answers[0],i,true)));
 plan=P.assistantSupplement(v,records,course,stage,now+50);assert.equal(plan.mode,'integrate');const q=P.task(plan.session.tasks[0]);assert.ok(q.links.every(l=>records[l.id].mastered));
 const reduced={...records,[q.links.find(l=>l.id!==q.uid).id]:{mastered:false}};const restricted=P.assistantSupplement(v,reduced,course,stage,now+50);if(restricted?.mode==='integrate')assert.ok(P.task(restricted.session.tasks[0]).links.every(l=>reduced[l.id]?.mastered));
 const third=complete(plan,now+60);third.q.criteria.forEach((_,i)=>assert.ok(P.setReasoningCheck(third.q,third.s.answers[0],i,true)));
 plan=P.assistantSupplement(v,records,course,stage,now+70);assert.equal(plan.mode,'hypothesis');assert.equal(P.assistantSupplement(v,records,course,stage,now+70,P.units.map(u=>u.id)),null);
 const before=JSON.stringify(v);P.assistantSupplement(v,records,course,stage,now+70);assert.equal(JSON.stringify(v),before);assert.equal(P.valid(v),true);
 assert.notEqual(first.s.tasks[0].id,plan.taskId);
});

test('v5.31: optional route respects deadlines, daily budget, course evidence and deferral schema',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),date='2026-12-06',b=boot(),s=clone(b.state());
 const unit=P.units.find(u=>u.course==='fire-core'&&u.stage==='필기');
 s.units[unit.id]={mastered:true,firstDate:date,lastDate:date,due:'2026-12-07',reviews:[],maintenanceCount:0,attempts:1,correct:2,written:true,writtenDraft:'test',gradeMethod:'legacy-self'};
 s.learningLog=[{uid:unit.id,course:unit.course,date,at:now-1000,pass:true}];
 const p={g:{id:'fire',name:'소방'},phase:'필기',t:{year:2027,written:'planned',practical:'planned',writtenDate:'2027-02-15',elig:'confirmed'},work:{total:10,remaining:9,extra:0}};
 const app=boot(s),before=JSON.stringify(app.state());assert.equal(app.assistantExtra(date,p)?.mode,'transfer');assert.equal(JSON.stringify(app.state()),before);
 assert.equal(app.assistantExtra(date,{...p,t:{...p.t,writtenDate:'2026-12-20'}}),null);assert.equal(app.assistantExtra(date,{...p,t:{...p.t,writtenDate:null}}),null);assert.equal(app.assistantExtra(date,{...p,t:{...p.t,elig:'no'}}),null);
 assert.equal(boot({...s,unavailable:{[date]:true}}).assistantExtra(date,p),null);
 assert.equal(boot({...s,learningLog:[]}).assistantExtra(date,p),null);
 assert.equal(boot({...s,assistantV531:{day:date,choice:'deferred',result:null}}).assistantExtra(date,p),null);
 assert.equal(app.stateValid({...s,assistantV531:{day:date,choice:'bogus',result:null}}),false);
 const v=P.fresh(),ps=P.makeSession(v,'fire-core','필기','transfer',null,125,now-1000);v.seq=ps.id;v.active=ps;ps.tasks.forEach((t,i)=>{ps.answers[i].value=P.task(t).correct;ps.answers[i].locked=true});assert.ok(P.finish(v,now-500));
 assert.equal(boot({...s,practiceV59:v}).assistantExtra(date,p),null);
});


test('v5.32: practice hub prioritizes exactly one resume action and no misleading new-session buttons',()=>{
 let b=boot();b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/<details class="advanced-practice section"><summary>사고력 훈련/);b.practiceStart('fire-core','필기','hypothesis',null);b.practiceInput('initial','저장된 가설');b.openPracticeHub();const raw=b.local.getItem('cert-studio-v1'),html=b.practiceHubPage();assert.match(html,/<h1>진행 중인 연습<\/h1>/);assert.doesNotMatch(html,/practiceStart\(|혼합 적용 문제|시간제한 자체 소형 모의시험/);assert.equal((html.match(/openPracticeActive\(\)/g)||[]).length,1);assert.equal(b.local.getItem('cert-studio-v1'),raw);assert.match(b.todayPage(),/이어서 공부하기/);assert.ok(b.todayPage().indexOf('dash-next')<b.todayPage().indexOf('dash-overview'));
 b=boot(clone(b.state()),false);assert.equal(b.assistantAction().kind,'records');
});
test('v5.32: paused regular draft wins over new tasks and resumes without loss',()=>{
 let b=boot();b.startUnit('ep01');b.beginQuiz();for(const q of w.CERT_COURSES[0].units[0].quiz){b.selectAnswer(q.a);b.submitAnswer();b.nextQuestion()}b.setWrittenField('current','10 A');b.startUnit('ep02');const s=clone(b.state());s.session=null;b=boot(s);assert.equal(b.assistantAction().kind,'paused-lesson');assert.equal(b.assistantAction().id,'ep01');b.launchAssistant();assert.equal(b.state().session.uid,'ep01');assert.equal(b.state().session.writtenFields.current,'10 A');assert.equal(b.state().pausedSessions.ep01,undefined);
});


test('v5.33: five-year daily practice retention, exact session sequence, restart validation and visible limit',()=>{
 const v=P.fresh(),start=Date.parse('2027-01-01T12:00:00Z'),D=86400000,modes=['transfer','explain','integrate','hypothesis'];
 for(let i=0;i<1826;i++){const now=start+i*D,mode=modes[i%4],s=P.makeSession(v,'fire-core','필기',mode,null,i+1,now);assert.ok(s);v.seq=s.id;v.active=s;for(let j=0;j<s.tasks.length;j++){const q=P.task(s.tasks[j]),a=s.answers[j];if(q.hypothesis){a.initial='초기 가설과 검증 조건';assert.ok(P.sealHypothesis(q,a))}a.value=q.kind==='choice'?q.correct:q.answer;a.locked=true;a.confidence='확실'}assert.ok(P.finish(v,now+1000));if(i%365===0)assert.ok(P.valid(clone(v)))}
 assert.equal(v.seq,1826);assert.equal(v.history.length,80);assert.equal(v.archived,1746);assert.equal(v.history.at(-1).id,1826);assert.ok(P.valid(clone(v)));assert.ok(P.retentionInfo(v).nearLimit);assert.equal(P.retentionInfo(v).maxSessions,80);
 const b=boot({...clone(boot().state()),practiceV59:v});assert.match(b.storagePanel(),/이전 1746회는 최근 목록에서 제외/);assert.match(b.practiceHubPage(),/보충 연습 원문 보존 한도/);
 const raw=b.local.getItem('cert-studio-v1');assert.ok(b.storageHealth().snapshot>0);assert.equal(b.local.getItem('cert-studio-v1'),raw);
 console.log('v5.33 five-year practice',JSON.stringify({submitted:v.seq,retained:v.history.length,countOnly:v.archived,characters:JSON.stringify(v).length}));
});


test('v5.34: archive finalization rejects changed pending state and never mutates the prior snapshot',()=>{
 const b=boot(),v=P.fresh(),s=P.makeSession(v,'fire-core','필기','hypothesis',null,1,Date.parse('2026-12-06T11:00:00'));v.seq=s.id;v.active=s;s.answers[0].initial='처음';assert.ok(P.sealHypothesis(P.task(s.tasks[0]),s.answers[0]));s.answers[0].value='수정';s.answers[0].locked=true;
 const original=clone(b.state()),app=boot({...original,practiceV59:v}),raw=app.local.getItem('cert-studio-v1'),snap=JSON.stringify(v),candidate=clone(v);assert.ok(P.finish(candidate,Date.parse('2026-12-06T12:00:00')));
 assert.equal(app.archiveFinalize(candidate,snap+' ',raw,true,1),false);assert.equal(app.local.getItem('cert-studio-v1'),raw);assert.deepEqual(app.state().practiceV59,v);assert.match(app.archivePage(),/별도 JSON 파일/);
});


test('v5.36: all 54 regular textbooks preserve original headings, examples and optional inquiry behind a disclosure',()=>{
 const view=w.CERT_PRACTICAL_VIEW,groups=[w.CERT_PRACTICAL_TEACHER,w.CERT_SAFETY_TEACHER,w.CERT_FIRE_TEACHER];
 for(const d of groups)for(const [id,u] of Object.entries(d.units)){const raw=JSON.stringify(u),h=view.lesson({id},'read'),ref=view.lesson({id},'reference'),help=view.lesson({id},'help');
 assert.match(h,/<details class="section lesson-deeper"><summary>원리·심층 탐구 및 출제범위 보강/);assert.doesNotMatch(ref,/class="section lesson-deeper"/);assert.doesNotMatch(help,/practical-inquiry/);
 assert.ok(h.indexOf(u.sections[0].title)<h.indexOf('class="section lesson-deeper"'));assert.ok(h.indexOf(u.examples[0].title)<h.indexOf('class="section lesson-deeper"'));
 for(const s of u.sections)assert.ok(h.includes(s.title)&&ref.includes(s.title),id+' '+s.title);for(const e of u.examples)assert.ok(h.includes(e.title),id+' '+e.title);
 assert.equal(JSON.stringify(u),raw);
 }
});
test('v5.36: independent exam evidence precedes optional advanced training',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),date='2026-12-06',base=clone(boot().state()),p={g:{id:'fire',name:'소방'},phase:'필기',t:{year:2027,written:'planned',practical:'planned',writtenDate:'2027-02-15',elig:'confirmed'},work:{total:14,remaining:0,extra:3}};
 for(const u of P.units.filter(u=>u.course==='fire-core'&&u.stage==='필기'))base.units[u.id]={mastered:true,attempts:1,firstDate:date,lastDate:date,due:'2026-12-07',correct:2,reviews:[],maintenanceCount:0};
 const v=P.fresh(),s=P.makeSession(v,'fire-core','필기','mock',null,1,now-86400000);v.seq=s.id;v.active=s;for(let i=0;i<s.tasks.length;i++){const q=P.task(s.tasks[i]);s.answers[i].value=q.correct}assert.ok(P.finish(v,now-86400000+1000));
 base.practiceV59=v;const b=boot(base),before=JSON.stringify(b.state());assert.equal(b.assistantExtra(date,p),null);assert.equal(b.assistantAction(date,[p]).kind,'exam-evidence');assert.match(b.assistantAction(date,[p]).reason,/공식 출제기준/);assert.equal(JSON.stringify(b.state()),before)
});

test('v5.38: targeted case coverage, stable selection and self-check isolation',()=>{
 assert.equal(P.examCaseCount,10);assert.equal(P.examCalcCount,6);assert.equal(P.integratedCount,20);assert.deepEqual(P.counts,{fixed:270,templates:47,written:48});
 let total=0;
 for(const key of new Set(P.units.map(u=>u.course+'|'+u.stage))){
  const [course,stage]=key.split('|'),ids=P.examCaseOptions(course,stage),v=P.fresh();assert.equal(ids.length,2);total+=ids.length;
  const seen=new Set();for(let i=0;i<2;i++){
   const now=10000+i*100,s=P.makeSession(v,course,stage,'integrate',null,125,now,[],ids);assert.ok(s);assert.equal(s.tasks.length,1);
   const t=s.tasks[0],q=P.task(t),a=s.answers[0];assert.ok(ids.includes(t.id)&&!seen.has(t.id));seen.add(t.id);assert.ok(q.examCase&&q.integrated&&q.diagram&&q.title&&q.criteria.length===3);
   assert.equal(P.makeSession(P.fresh(),course,stage,'integrate',null,125,now,[q.links[0].id],[t.id]),null);
   assert.ok(!P.task({...t,kind:'choice'}));v.seq=s.id;v.active=s;a.value=q.answer;a.locked=true;assert.ok(P.finish(v,now+1));
   const h=v.history.at(-1);assert.equal(P.summary(h).total,0);assert.equal(P.summary(h).manualTotal,1);
   for(let j=0;j<3;j++)assert.ok(P.setReasoningCheck(q,h.answers[0],j,true));assert.ok(P.valid(clone(v)));
  }
  assert.equal(P.examCaseStats(v,course,stage).met,2);assert.equal(P.integratedStats(v,course,stage).observed,0);
  const legacy=P.makeSession(P.fresh(),course,stage,'integrate',null,125,10000);assert.ok(legacy.tasks.every(t=>t.id.startsWith('z-')));
 }assert.equal(total,10);
});
test('v5.38: independent formula fixtures and 600 seeded composite variations',()=>{
 const p=30/.9,output=50*(.5*3+.3*2),iron=.4*5,cu=.8*(.25*3+.09*2),q=.3*4+.9*25/60+1.6*5/60;
 const expected={'nx-ep15-v538':[p,p-30,p/.8,p/.8*1000/(Math.sqrt(3)*380)],'nx-ep05-v538':[output,iron,cu,output/(output+iron+cu)*100],'nx-sa03-v538':[2e6/300000,3e6/500000,5e6/800000,39e3/800000],'nx-sa11-v538':[51,51/8,13],'nx-fi15-v538':[1.2,1.2,24-1.2-.9*1.5,1.2**2+.9**2*1.5],'nx-fi16-v538':[.9,1.6,q,q/.6]};
 assert.deepEqual([...C.advancedIds].sort(),Object.keys(expected).sort());
 for(const id of C.advancedIds){const fixture=C.make(id,125);fixture.fields.forEach((f,i)=>assert.ok(Math.abs(f.value-expected[id][i])<1e-7,id+' '+f.key));assert.equal(fixture.fields.length,expected[id].length);
  for(let seed=0;seed<100;seed++){const x=C.make(id,seed*7919);assert.deepEqual(x,C.make(id,seed*7919));for(const f of x.fields){assert.ok(Number.isFinite(f.value));assert.equal(P.gradeField(f,answer(f)).status,'correct',id+' '+f.key);assert.notEqual(P.gradeField(f,'').status,'correct')}}
 }
 for(const key of new Set(P.units.map(u=>u.course+'|'+u.stage))){const [course,stage]=key.split('|'),ids=P.examCalcOptions(course,stage);if(!ids.length)continue;
  const s=P.makeSession(P.fresh(),course,stage,'calc',null,125,10000,[],ids);assert.ok(s&&s.tasks.length===5&&s.tasks.every(t=>ids.includes(t.id)));
  assert.equal(P.makeSession(P.fresh(),course,stage,'calc',null,125,10000,ids.map(id=>C.uid(id)),ids),null);
  const legacy=P.makeSession(P.fresh(),course,stage,'calc',null,125,10000);assert.ok(legacy.tasks.every(t=>C.ids.includes(t.id)));
 }
});
test('v5.38: application case and calculation routes preserve draft, diagram, checks and regular records',()=>{
 let b=boot();b.openPracticeHub('fire-core','drill');assert.match(b.practiceHubPage(),/실전 심화 · 복합 조건/);assert.match(b.practiceHubPage(),/복합 상황 1문제/);assert.match(b.practiceHubPage(),/복합 계산 5문제/);
 const old=clone(b.state().units),scores=clone(b.state().examScores);b.practiceExamStart('fire-core','실기','case');const p=b.practiceCurrent();assert.ok(p.q.examCase);assert.match(b.practicePage(),/exam-diagram/);assert.doesNotMatch(b.practicePage(),/모형 답안:|원리 연결도/);
 b.practiceInput('text','내 풀이 초안');b=boot(clone(b.state()));b.openPracticeActive();assert.deepEqual(b.practiceCurrent().q,p.q);assert.equal(b.practiceCurrent().a.value,'내 풀이 초안');b.practiceInput('text',p.q.answer);b.practiceLock();b.practiceMove(1);const h=b.state().practiceV59.history.at(-1);assert.match(b.practiceResultPage(),/exam-diagram/);for(let i=0;i<3;i++)b.practiceCriterion(h.id,0,i,true);assert.equal(b.state().practiceV59.history.at(-1).answers[0].self,true);
 b.practiceExamStart('fire-core','실기','calc');for(let i=0;i<5;i++){const q=b.practiceCurrent().q;assert.ok(C.advancedIds.includes(q.id));for(const f of q.fields)b.practiceInput(f.key,answer(f));b.practiceLock();b.practiceMove(1)}
 assert.equal(P.summary(b.state().practiceV59.history.at(-1)).correct,5);assert.deepEqual(b.state().units,old);assert.deepEqual(b.state().examScores,scores);assert.ok(b.stateValid(b.state()));assert.ok(boot(clone(b.state())).stateValid(b.state()));
});

/* v5.39: independently build valid single-item histories to exercise precise evidence classes. */
function rootFixture(v,id,kind,at,change,seed=125){
 const q=P.task({id,kind,seed}),u=P.units.find(u=>u.id===q.uid),mode=kind==='calc'?'calc':kind==='choice'?'drill':q.integrated?'integrate':'explain';
 const s={version:1,id:v.seq+1,course:u.course,stage:u.stage,mode,uid:kind==='text'?null:u.id,started:at-1000,deadline:null,cursor:0,tasks:[{id,kind,seed}],answers:[P.emptyAnswer(q)],completed:null,end:null};v.active=s;v.seq=s.id;change(q,s.answers[0]);s.answers[0].locked=true;
 assert.ok(P.validSession(s,false));assert.ok(P.finish(v,at));assert.ok(P.valid(v));return s;
}
test('v5.39: direct observations do not infer cause from reported reason or first failing field',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=P.fresh(),id='n-ep01-a',at=now-1000,plan=()=>P.rootReviewPlans(v,now,null,null,[],['ep01'])[0];
 const enter=(q,a)=>{for(const f of q.fields)a.value[f.key]=answer(f)};
 rootFixture(v,id,'calc',at,(q,a)=>{enter(q,a);a.value[q.fields[0].key]=q.fields[0].value.toFixed(2);a.reason='개념'});
 let p=plan();assert.equal(p.primary.kind,'unit');assert.equal(p.primary.reported,'개념');assert.equal(p.primary.step,P.task({id,kind:'calc',seed:125}).fields[0].label);assert.equal(p.primary.actual.includes('kVA'),false);assert.match(p.primary.expected,/kVA/);assert.equal(p.count,1);
 const raw=JSON.stringify(v),s=P.makeRootCheck(v,'ep01',125,now);assert.equal(JSON.stringify(v),raw);assert.ok(s&&P.validSession(s,false));assert.ok(s.tasks.some(t=>t.id===id&&t.seed!==125));assert.ok(s.tasks.every(t=>t.kind==='calc'&&P.task(t).uid==='ep01'));assert.equal(P.makeRootCheck(v,'ep01',125,now,['ep01']),null);
 rootFixture(v,id,'calc',at+1,(q,a)=>{enter(q,a);a.value[q.fields[0].key]='??';a.reason='공식'},126);
 assert.equal(plan().primary.kind,'format');assert.equal(plan().count,1);
 rootFixture(v,id,'calc',at+2,(q,a)=>{enter(q,a);a.value[q.fields[0].key]='9999 kVA';a.value[q.fields[1].key]='';a.reason='단위'},127);
 assert.equal(plan().primary.kind,'numeric');assert.equal(plan().primary.reported,'단위');assert.match(plan().primary.detail,/첫 미충족/);
 rootFixture(v,id,'calc',at+3,(q,a)=>{enter(q,a);a.value[q.fields[0].key]=''},128);
 assert.equal(plan().primary.kind,'missing');
 rootFixture(v,id,'calc',at+4,(q,a)=>{enter(q,a);a.confidence='추측'},129);
 assert.equal(plan().primary.kind,'uncertain');assert.equal(plan().count,1);
 rootFixture(v,id,'calc',at+5,enter,130);assert.equal(plan(),undefined);
 assert.equal(P.rootReviewPlans(v,now+31*86400000).length,0);assert.equal(P.rootReviewPlans(v,at-1).length,0);
});
test('v5.39: distinct latest families, alternative questions, and protected pending sessions',()=>{
 const v=P.fresh(),now=Date.parse('2026-12-06T12:00:00'),uid='sa07',ids=['q-sa07-1','q-sa07-2'],wrong=(q,a)=>{a.value=(q.correct+1)%4;a.reason='독해'};
 rootFixture(v,ids[0],'choice',now-2000,wrong);rootFixture(v,ids[1],'choice',now-1000,wrong);rootFixture(v,ids[1],'choice',now-500,wrong,126);
 let p=P.rootReviewPlans(v,now,'safety-core','필기')[0];assert.equal(p.primary.kind,'choice');assert.equal(p.count,2);assert.equal(p.sameKind,2);assert.equal(p.primary.reported,'독해');assert.ok(p.alternatives.every(id=>id!==p.primary.id));
 const raw=JSON.stringify(v),check=P.makeRootCheck(v,uid,125,now);assert.ok(check&&check.mode==='drill');assert.equal(JSON.stringify(v),raw);assert.ok(check.tasks.every(t=>t.id!==p.primary.id&&P.task(t).uid===uid));
 const active=clone(v);active.seq=check.id;active.active=check;assert.equal(P.makeRootCheck(active,uid,125,now),null);
 assert.equal(P.rootReviewPlans(v,now,'fire-core').length,0);assert.equal(P.rootReviewPlans(v,now,null,null,[uid]).length,0);
 rootFixture(v,ids[1],'choice',now-100,(q,a)=>{a.value=q.correct});assert.equal(P.rootReviewPlans(v,now)[0].count,1);
});
test('v5.39: manual self assessment remains separate and linked pending units exclude review',()=>{
 const now=Date.parse('2026-12-06T12:00:00'),v=P.fresh(),id='ec-fi17-v538';
 const s=rootFixture(v,id,'text',now-1000,(q,a)=>{a.value='작성한 답안'}),q=P.task(s.tasks[0]),a=s.answers[0];
 let p=P.rootReviewPlans(v,now)[0];assert.equal(p.primary.kind,'unchecked');assert.equal(p.check,null);assert.equal(P.makeRootCheck(v,q.uid,125,now),null);
 P.setReasoningCheck(q,a,1,false);p=P.rootReviewPlans(v,now)[0];assert.equal(p.primary.kind,'manual');assert.ok(p.primary.detail.includes(q.criteria[1]));assert.equal(a.self,null);
 assert.equal(P.rootReviewPlans(v,now,null,null,[q.links[1].id]).length,0);
 for(let i=0;i<3;i++)P.setReasoningCheck(q,a,i,true);assert.equal(P.rootReviewPlans(v,now).length,0);assert.ok(P.valid(v));assert.equal(P.summary(s).total,0);
});
test('v5.39: app briefing, targeted check, offline-style restart and quota rollback preserve records',()=>{
 let b=boot(),now=Date.parse('2026-12-06T12:00:00'),v=P.fresh(),uid='ep01';
 rootFixture(v,'n-ep01-a','calc',now-1000,(q,a)=>{for(const f of q.fields)a.value[f.key]=answer(f);a.value[q.fields[0].key]='9999 kVA';a.reason='계산'});
 b=boot({...clone(b.state()),practiceV59:v});const initial=clone(b.state()),raw=b.local.getItem('cert-studio-v1');
 assert.match(b.todayPage(),/오답 원인별 재학습/);assert.match(b.rootReviewPanel(),/실제 제출/);assert.match(b.rootReviewPanel(),/본인이 분류한 원인/);assert.equal(b.local.getItem('cert-studio-v1'),raw);
 b.fail(true);b.rootReviewStart(uid);assert.deepEqual(b.state(),initial);assert.equal(b.local.getItem('cert-studio-v1'),raw);b.fail(false);
 b.rootReviewStart(uid);let q=b.practiceCurrent().q;assert.ok(q.kind==='calc');b.practiceInput(q.fields[0].key,answer(q.fields[0]));const saved=clone(b.state());
 b=boot(saved);b.openPracticeActive();assert.deepEqual(b.practiceCurrent().q,q);assert.equal(b.practiceCurrent().a.value[q.fields[0].key],answer(q.fields[0]));assert.equal(b.rootReviewPanel(),'');
 const n=b.state().practiceV59.active.tasks.length;for(let i=0;i<n;i++){q=b.practiceCurrent().q;for(const f of q.fields)b.practiceInput(f.key,answer(f));b.practiceLock();b.practiceMove(1)}
 assert.equal(b.state().practiceV59.active,null);assert.deepEqual(b.state().units,initial.units);assert.deepEqual(b.state().examScores,initial.examScores);assert.ok(b.stateValid(b.state()));assert.equal(b.rootReviewPanel(), '');assert.equal(b.state().practiceV59.history.length,2);
});
