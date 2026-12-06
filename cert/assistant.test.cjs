// Run: node cert/assistant.test.cjs
const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
let count=0;function ck(ok,msg){if(!ok)throw Error(msg);count++}
const date='2026-12-06',ts=new Date(date+'T12:00:00').getTime();
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[ts]))}static now(){return ts}}
function storage(seed){const map=new Map();if(seed)map.set('electric30-v1',JSON.stringify(seed));return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
const elecDoc=read('elec/index.html'),scripts=[...elecDoc.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)],data=scripts[0][2],engine=scripts.find(s=>s[2].includes('const DATA=JSON.parse'))[2];
function boot(seed,withKnowledge=true,at=ts,withAdaptive=true){
 class Clock extends Date{constructor(...a){super(...(a.length?a:[at]))}static now(){return at}}
 const ls=storage(seed),nodes=new Map(),events=[];
 const el=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:id==='data'?data:'',dataset:{},style:{},addEventListener(){},classList:{toggle(){}}});return nodes.get(id)};
 const doc={getElementById:el,documentElement:el('html'),querySelector:el,body:{insertBefore(){}},addEventListener(){}};
 const win={parent:{postMessage(e){events.push(e)}},scrollTo(){},addEventListener(){}};if(withKnowledge)new Function('window',read('cert/knowledge-v54.js'))(win);if(withAdaptive)new Function('window',read('cert/adaptive-v55.js'))(win);
 const api=new Function('window','document','location','navigator','localStorage','matchMedia','setInterval','setTimeout','clearTimeout','Date','alert','confirm',engine+'\nreturn {api:window.CertElectric,getGuide,makeSteps,validState,tab:()=>tab,pastDay:()=>pastDay,bank:B,past:PAST_SETS,startOfflineGuide,finish,reflectAutomatically,startCoach,choose,submit,reveal,next,readiness,courseAt,startLab,labDraft,labSelect,labSubmit,labNext,labBack,labPage,labResultPage,validSkillLab,memoryNext,memoryTasks,memoryDue,memoryFinished,memoryUnit,startMemoryReview,continueGuide,guideComplete,guideNextPhase,courseAnswer,deferPreflight};')(win,doc,{pathname:'/cert/electric.html',origin:'https://jeojeomchu.xyz',protocol:'https:'},{},ls,()=>({matches:false}),()=>0,()=>0,()=>{},Clock,()=>{},()=>true);
 return {...api,ls,nodes,events};
}
const fresh=boot();ck(fresh.api.state().day===1,'initial day');ck(fresh.bank.length===568&&fresh.past.length===55,'canonical question counts');
const seed=fresh.api.state();seed.day=2;seed.done=[1,2];seed.lastCompletedDate=date;seed.guides={};
for(let d=1;d<=2;d++){let steps=fresh.makeSteps(d);seed.guides[d]={day:d,curriculum:4,steps,index:steps.length,phase:0,results:[],used:[],completed:date,courseAnswer:null,courseReveal:false}}
seed.mastery=Object.fromEntries(Array.from({length:7},(_,i)=>[i,{pct:100,at:ts,attempt:1}]));
seed.pastOffline={version:1,results:{},drafts:{}};ck(fresh.validState(seed),'valid day2 fixture');
let e=boot(seed);ck(e.api.state().done.length===2&&!e.api.status().blocked,'preserve completion');e.api.open('pastDay',1);ck(e.tab()==='past'&&e.pastDay()===1,'open exact practice');ck(e.api.state().done.length===2,'no reset in practice');e.api.open('assistant');ck(e.tab()==='past'&&e.pastDay()===1,'pending past practice');
const w={addEventListener(){}};for(const p of ['cert/electric-catalog.js','cert/roadmap.js','cert/courses.js','cert/knowledge-v54.js','cert/adaptive-v55.js'])new Function('window',read(p))(w);
const source=read('cert/app.js');new Function(source);new Function(read('cert/service-worker.js'));
const cut=source.indexOf("$('theme').addEventListener('click',setTheme);");ck(cut>0,'test hook');
const ls=storage(),api=new Function('window','localStorage','document','location','navigator','Date',read('cert/math.js')+'\n'+source.slice(0,cut)+'\nreturn {assistantAction,assistantEvidence,assistantTrend,todayPage,scheduledUnits,goalPriority,recordsPage,actualStudyBands,getState:()=>state,elecSummary,electricWeaknesses,internalExamEvidence,administrativeTasks,availableOn,studyBands,icsText,target,stateValid,knowledgeRows,knowledgeDiagnosis,knowledgeRecommendation,knowledgePage,knowledgeReferencePage,electricReviewTasks,unifiedReviews,adaptiveLearningPanel,finishUnit,focus:cid=>{knowledgeFocus=cid;knowledgeQuery=String()},query:q=>{knowledgeQuery=q;knowledgeFocus=null},courseRef:id=>{knowledgeCourseRef=id}};')(w,ls,{getElementById:()=>null},{},{},FixedDate);
let x=JSON.parse(JSON.stringify(seed));const put=()=>ls.setItem('electric30-v1',JSON.stringify(x));
ck(api.assistantAction(date).mode==='assistant','fresh assistant');ck(api.todayPage().includes('기존 전기 기록 복원'),'recovery entry');put();
ck(api.elecSummary().mastered===7,'seven mastered');ck(api.assistantAction(date).mode==='pastDay'&&api.assistantAction(date).id===1,'older offline practice first');
let before=ls.getItem('electric30-v1'),html=api.todayPage();
ck(html.includes('7/51')&&!html.includes('+15분')&&!html.includes('+30분')&&!html.includes('학습시간 배분'),'new home');ck(html.indexOf('지금 공부 시작하기')<html.indexOf('오늘 답안'),'action first');ck(ls.getItem('electric30-v1')===before,'home never writes electric data');
for(let q of fresh.past.filter(q=>q.day<=2))x.pastOffline.results[q.id]={first:'correct',result:'correct',attempts:1,choice:q.a,ok:true,helped:false,at:ts};
put();ck(fresh.validState(x),'valid graded seed');ck(api.assistantAction(date).title.includes('3일차'),'next day');
ck(api.assistantEvidence(date).past===fresh.past.filter(q=>q.day<=2).length,'automatic past count');
e=boot(x);e.api.open('assistant');ck(e.api.state().day===3,'advance same day by choice');ck(JSON.stringify(e.api.state().done)==='[1,2]','completed days retained');ck(e.api.state().session?.guide?.day===3,'day3 quiz');ck(Object.keys(e.api.state().mastery).length===7,'mastery retained');
const saved=e.api.state();saved.session.choice=1;let resume=boot(saved);resume.api.open('resume');ck(resume.tab()==='study'&&resume.api.state().session.choice===1,'resume choice');ck(resume.api.state().session.ids.join()===saved.session.ids.join(),'resume question order');
x.session=saved.session;put();ck(api.assistantAction(date).mode==='resume','active session first');delete x.session;
x.memory.units[0]={practiceSeen:true,learnedOn:date,initial:[],reviews:[]};put();ck(api.assistantAction(date).kind==='review'&&api.assistantAction(date).id===0,'due review');delete x.memory.units[0];
x.day=3;x.guides[3]={phase:1,index:0,steps:[{kind:'lesson',label:'삼각함수'}],results:[]};put();ck(api.assistantAction(date).title==='삼각함수','resume partial example');
x.guides[3].phase=0;x.guides[3].steps[0]={kind:'reteach',label:'보완 수업'};put();ck(api.assistantAction(date).reason.includes('독립 정답률'),'explain repair');
let p=api.goalPriority(date)[0];ck(p.date==='2027-02-12','conservative deadline');ck(api.recordsPage().includes('계획용 학습 가능 시간'),'optional capacity moved');
let total=0;for(let i=0;i<80;i++){let d=new Date(ts+i*86400000).toISOString().slice(0,10);total+=api.scheduledUnits(p.g,p.t,d,'필기').length}
ck(total===44,'only remaining 44 units scheduled');ck(!api.assistantTrend(p,date).enough,'no premature pace claim');
x.guides[1].results=[{kind:'practice',cid:0,masteryPct:100,at:ts-7*86400000},{kind:'repair',cid:0,masteryPct:100,at:ts}];
x.guides[2].results=[{kind:'practice',cid:4,masteryPct:100,at:ts}];x.history=[{at:ts,ok:true},{at:ts-86400000,ok:false}];put();
ck(api.assistantTrend(p,date).enough&&api.assistantTrend(p,date).recent===1,'first-pass pace deduplicated');ck(api.actualStudyBands(date).some(b=>b.status==='completed'&&b.title.includes('답안 1개')),'actual calendar evidence');ck(api.actualStudyBands('2026-12-01').length===0,'no fabricated activity');ck(api.assistantEvidence(date).answers===1,'automatic answer count');ck(api.todayPage().includes('최근 7일 새로 독립 확인'),'pace risk shown');
x.day=30;x.done=Array.from({length:30},(_,i)=>i+1);x.mastery=Object.fromEntries(w.CERT_ELECTRIC.units.map(u=>[u.id,{pct:100,at:ts,attempt:1}]));
x.external=Array.from({length:3},()=>({course:4,timed:true,unseen:true,scores:[80,80,80,80,80]}));put();
ck(api.elecSummary().ready,'ready evidence gate');ck(api.assistantAction(date).mode==='pastDay','remaining practice before next qualification');for(let q of fresh.past)x.pastOffline.results[q.id]={first:'correct',result:'correct',attempts:1,choice:q.a,ok:true,helped:false,at:ts};put();ck(api.assistantAction(date).title.includes('선행'),'next qualification without falsely marking passed');ck(!api.getState().targets.elec,'actual pass not fabricated');
ls.setItem('electric30-v1','invalid');ck(api.assistantAction(date).mode==='backup','corrupt primary recovery');
ck(read('cert/index.html').includes('v5.5')&&read('cert/service-worker.js').includes('cert-studio-v55'),'release cache');

// v5.4: run the same real embedded engine, with actual automatic grading.
function atStage(kind){
 let b=boot(),z=b.api.state(),d=Array.from({length:30},(_,i)=>i+1).find(n=>b.makeSteps(n).some(t=>t.kind===kind)),steps=b.makeSteps(d),index=steps.findIndex(t=>t.kind===kind);
 z.day=d;z.done=Array.from({length:d-1},(_,i)=>i+1);z.lastCompletedDate=date;z.guides={[d]:{day:d,curriculum:4,steps,index,phase:0,results:[],used:[],completed:null,courseAnswer:null,courseReveal:false}};
 ck(b.validState(z),'valid '+kind+' fixture');return boot(z)
}
let topic=atStage('externalTopic'),topicDay=topic.api.state().day,oldIndex=topic.getGuide().index;
topic.api.open('start');ck(topic.tab()==='guide'&&topic.nodes.get('app').innerHTML.includes('앱 안에서 시험 시작'),'topic offline entry visible');
topic.startOfflineGuide();let tSession=topic.api.state().session;
ck(tSession?.offlineStage===true&&tSession.mode==='topicExam'&&tSession.ids.length>0&&tSession.ids.length<=10,'topic timed session');
let tq=topic.bank.find(q=>q.id===tSession.ids[0]);topic.choose(tq.a);topic.submit();topic.finish();
let tResult=topic.api.state();ck(tResult.internal.length===1&&tResult.external.length===0,'topic never external score');ck(tResult.internal[0].results.reduce((n,r)=>n+r.c,0)===1,'topic automatic grade');
ck(tResult.guides[topicDay].index===oldIndex+1&&tResult.guides[topicDay].results.at(-1).internalExam,'topic advanced with internal evidence');
ck(tResult.guides[topicDay].steps[tResult.guides[topicDay].index].kind==='reteach','topic wrong answers yield remediation');ck(topic.validState(tResult),'topic saved valid');

let full=atStage('external'),fullDay=full.api.state().day;
full.api.open('start');ck(full.nodes.get('app').innerHTML.includes('100문항 · 150분'),'full offline entry visible');
full.startOfflineGuide();let mock=full.api.state().session;
ck(mock.ids.length===100&&new Set(mock.ids).size===100&&mock.deadline-mock.started===150*60000,'full 100 question timed mock');
ck(Array.from({length:5},(_,i)=>mock.ids.filter(id=>full.bank.find(q=>q.id===id).s===i).length).every(n=>n===20),'balanced 20 each');
let q1=full.bank.find(q=>q.id===mock.ids[0]);full.choose(q1.a);full.submit();
let savedMock=full.api.state(),restoredMock=boot(savedMock);
restoredMock.api.open('resume');ck(restoredMock.api.state().session.index===1&&restoredMock.api.state().session.ids.join()===mock.ids.join(),'offline mock resumes question order');
restoredMock.finish();let graded=restoredMock.api.state();
ck(graded.internal.length===1&&graded.internal[0].timed===true&&graded.internal[0].total===100&&graded.internal[0].results.reduce((n,r)=>n+r.c,0)===1,'mock auto grade and timing');
ck(graded.external.length===0&&!restoredMock.readiness().ready,'internal score never counted as external readiness');
ck(graded.guides[fullDay].results.at(-1).failed.length===99,'actual wrong and unanswered evidence');
restoredMock.api.open('start');ck(restoredMock.nodes.get('app').innerHTML.includes('앱 내 시험의 실제 오답 기록'),'automatic reflection display');
restoredMock.reflectAutomatically();let reflected=restoredMock.api.state(),rg=reflected.guides[fullDay];
ck(reflected.reflections.at(-1).automatic===true&&reflected.reflections.at(-1).note.includes('99개'),'automatic reflection record');
ck(rg.steps[rg.index].kind==='reteach'&&rg.steps[rg.index+1].kind==='repair','reflection creates targeted followup');
ck(restoredMock.validState(reflected),'mock and reflection survive validated storage');

let weakSeed=JSON.parse(JSON.stringify(seed)),u0=w.CERT_ELECTRIC.units[0],rec={first:false,attempts:1,correct:0,last:false,conf:0,streak:0,due:ts,error:'개념'};
for(let id of u0.scope.slice(0,2))weakSeed.records[id]={...rec};
for(let q of fresh.past.filter(q=>q.day<=2))weakSeed.pastOffline.results[q.id]={first:'correct',result:'correct',attempts:1,choice:q.a,ok:true,helped:false,at:ts};
ls.setItem('electric30-v1',JSON.stringify(weakSeed));let wk=api.electricWeaknesses();
ck(wk.some(z=>z.id===0&&z.wrong>=2&&z.tags['개념']>=2),'observed weak concept');ck(api.assistantAction(date).mode==='coach','automatic coach priority');
let coach=boot(weakSeed);coach.api.open('coach',0);ck(coach.tab()==='coach'&&coach.nodes.get('app').innerHTML.includes('취약 개념 보충'),'coach explainer');
let memBefore=JSON.stringify(coach.api.state().memory),masterBefore=JSON.stringify(coach.api.state().mastery),doneBefore=JSON.stringify(coach.api.state().done);
coach.startCoach(0);let cs=coach.api.state().session;ck(cs?.coachUnit===0&&cs.ids.length<=5&&cs.ids.every(id=>u0.scope.includes(id)),'coach scoped questions');
for(let id of cs.ids){coach.reveal(true);coach.choose(coach.bank.find(q=>q.id===id).a);coach.submit();coach.next()}
let coached=coach.api.state();ck(coached.coachLog.at(-1).independent===cs.ids.length,'coach independent evidence');
ck(JSON.stringify(coached.mastery)===masterBefore&&JSON.stringify(coached.memory)===memBefore&&JSON.stringify(coached.done)===doneBefore,'supplement never falsifies mastery or milestones');
ck(coach.validState(coached),'coach storage valid');ls.setItem('electric30-v1',JSON.stringify(coached));
ck(api.assistantAction(date).mode!=='coach','no repeated automatic coach same day');

let reg=w.CERT_ROADMAP.rounds[0].wreg[0],deadlineTasks=api.administrativeTasks(reg);
ck(deadlineTasks.some(z=>z.goal==='elec'&&z.kind==='wreg'&&z.before===0),'registration deadline prompt');
let goalState=api.getState();goalState.targets.elec={...api.target('elec'),written:'registered',docsState:'submitted'};
ck(!api.administrativeTasks(reg).some(z=>z.goal==='elec'&&z.kind==='wreg'),'confirmed registration not nagged');
ck(!api.administrativeTasks(w.CERT_ROADMAP.rounds[0].docs[0]).some(z=>z.goal==='elec'&&z.kind==='docs'),'confirmed documents not nagged');
ck(api.stateValid(goalState),'optional document status compatible');delete goalState.targets.elec;
let pp=api.goalPriority(date)[0],dates=Array.from({length:80},(_,i)=>new Date(ts+i*86400000).toISOString().slice(0,10)),planned=dates.find(d=>api.scheduledUnits(pp.g,pp.t,d,'필기').length);
goalState.unavailable={[planned]:true};
ck(!api.availableOn(planned)&&api.scheduledUnits(pp.g,pp.t,planned,'필기').length===0,'unavailable day excluded');
ck(dates.reduce((n,d)=>n+api.scheduledUnits(pp.g,pp.t,d,'필기').length,0)===44,'remaining units reallocated without losing units');
ck(api.studyBands(planned).some(b=>b.status==='unavailable'),'calendar blocked day visible');
ck(api.stateValid(goalState),'availability data compatible');delete goalState.unavailable;
ck(api.icsText().includes('BEGIN:VALARM')&&api.icsText().includes('TRIGGER:-P7D')&&api.icsText().includes('TRIGGER:-P1D'),'export reminder alarms');

let mockEvidence=api.internalExamEvidence(graded);ck(mockEvidence.count===1&&mockEvidence.streak===0&&mockEvidence.last.average===1,'real mock evidence separate');
let internalReady=JSON.parse(JSON.stringify(x));internalReady.external=[];internalReady.internal=Array.from({length:3},()=>({mode:'mock',timed:true,total:100,date,seen:70,results:Array.from({length:5},()=>({n:20,c:16,score:80}))}));
ls.setItem('electric30-v1',JSON.stringify(internalReady));ck(!api.elecSummary().ready&&api.internalExamEvidence().streak===3,'internal practice streak not external readiness');
ck(api.assistantAction(date).title.includes('선행')&&api.assistantAction(date).reason.includes('독립 외부 검증'),'provisional next goal explicitly qualified');ck(!api.getState().targets.elec,'no actual pass created');


// v5.4: verify new logic without making any simulated state a real user record.
{
const K=w.CERT_KNOWLEDGE;
ck(K.graph.length===51&&K.graph.flat().length===108,'51 learning nodes and 108 links');
ck(K.graph.every((ids,cid)=>new Set(ids).size===ids.length&&ids.every(id=>Number.isInteger(id)&&id>=0&&id<cid)),'acyclic graph');
ck(K.ancestors(9).some(a=>a.id===7&&a.depth===1)&&K.ancestors(9).some(a=>a.id===1&&a.depth>=2),'impedance prerequisite paths');
ck(K.numericIds.length===36,'36 calculation templates');
function independentValue(q){
 let [a,b,c,d,e,f]=q.prompt.match(/-?\d+(?:\.\d+)?/g).map(Number);
 switch(q.cid){
 case 0:return a*b;case 1:return q.prompt.includes('mA')?a/1000:a*1000;case 2:return b/a;case 3:return a*b;case 4:return c*a/(a+b);case 5:return 1/(1/a+1/b);case 6:return a-b;case 7:return Math.sqrt(a*a+b*b);case 8:return a/Math.sqrt(2);case 9:return Math.hypot(a,b-c);case 10:return a*b;case 11:return Math.sqrt(3)*b*c*d;case 12:return a*b;
 case 16:return 9e9*(a/1e6)*(b/1e6)/(c*c);case 17:return 9e9*a/1e6/b/1000;case 18:return q.prompt.includes('병렬')?a+b:1/(1/a+1/b);case 19:return a/1e6*b*b/2*1000;case 20:return a*b/10000*1000;case 21:return a*b/c*1000;case 22:return a*c/b;case 23:return a/b;case 25:return a-b*c;case 26:return f*d/c;case 27:return 100*a/(a+b);case 28:return (1-c/(120*a/b))*100;case 29:return a*b/100;case 30:return a*b/120;case 31:return a*b;case 33:return 1000*9.8*a*b*c/1000;case 34:return b/a*100;case 35:return 3*c*c*b;case 36:return Math.sqrt(3)*d*(b*e+c*f);case 37:return a*(b-c);case 38:return a/(b/100);case 40:return d*b/a;case 41:return a/(b*c);default:throw Error('no independent equation '+q.cid)
 }
}
let numericalSamples=0;
for(let cid of K.numericIds){
 let prompts=new Set();
 for(let n=0;n<30;n++){
  let q=K.variant(cid,n),expected=independentValue(q),precision=cid===1&&n%2===0?3:2;prompts.add(q.prompt);
  ck(Math.abs(expected-q.value)<1e-7*Math.max(1,Math.abs(expected))&&K.grade(q,expected.toFixed(precision)).correct&&!K.grade(q,String(expected+10000)).correct,'independent equation '+cid+' seed '+n);
  numericalSamples++;
 }
 ck(prompts.size>=3,'distinct generated prompts '+cid);
}
ck(numericalSamples===1080,'1080 recalculated examples');
ck(K.parseNumber('1,234.5')===1234.5&&K.parseNumber('−2.5')===-2.5&&K.parseNumber('1e-3')===.001,'numeric formats');
ck(['','1,2','1+2','NaN','Infinity','2 V','1e999'].every(x=>K.parseNumber(x)===null),'strict non-evaluating number parser');
let l=boot(seed),originalState=l.api.state();
l.api.open('knowledgeLab',2);ck(l.tab()==='knowledge-intro'&&l.nodes.get('app').innerHTML.includes('새 계산 문제 3개로 확인'),'concept lab entry');
l.startLab(2);let active=l.api.state().skillLab.active;
ck(active.kind==='numeric'&&active.items.length===3&&new Set(active.items.map(i=>K.variant(2,i.serial).prompt)).size===3,'3 distinct numeric problems');
l.labDraft('1+2');l.labSubmit();ck(l.api.state().skillLab.active.answers.length===0,'invalid input not graded');
let q=K.variant(2,active.items[0].serial),wrong=q.mistakes[0].value;l.labDraft(String(wrong));let draftState=l.api.state(),lr=boot(draftState);
lr.api.open('labResume');ck(lr.tab()==='lab'&&lr.api.state().skillLab.active.draft===String(wrong),'typed draft restored');
lr.labSubmit();ck(lr.api.state().skillLab.active.answers[0].correct===false&&lr.nodes.get('app').innerHTML.includes('실제 사고 과정은 답만으로 확정할 수 없습니다'),'possible formula error, not mental diagnosis');
lr.labNext();for(let i=1;i<3;i++){let z=lr.api.state().skillLab.active,v=K.variant(2,z.items[i].serial).value;lr.labDraft(String(v));lr.labSubmit();lr.labNext()}
let labDone=lr.api.state();ck(lr.tab()==='lab-result'&&labDone.skillLab.active===null&&labDone.skillLab.log.length===1,'numeric lab completed');
ck(labDone.skillLab.log[0].answers.filter(a=>a.correct).length===2,'real 2/3 result');
ck(['mastery','memory','done','history'].every(k=>JSON.stringify(labDone[k])===JSON.stringify(originalState[k])),'no fabricated canonical progress');
ck(lr.validState(labDone),'original backup validator accepts supplemental records');
let forged=JSON.parse(JSON.stringify(labDone));forged.skillLab.log[0].answers[0].correct=true;ck(!lr.validState(forged),'invalid grading rejected');
let restored=boot(labDone);ck(restored.api.state().skillLab.log.length===1&&!restored.api.status().blocked,'completed lab survives reload');
let noModule=boot(labDone,false);ck(noModule.api.state().skillLab.log.length===1&&!noModule.api.status().blocked,'missing module preserves record');
restored.startLab(2);let nextLab=restored.api.state().skillLab.active,oldPrompts=new Set(labDone.skillLab.log[0].items.map(i=>K.variant(2,i.serial).prompt));
ck(nextLab.items.every(i=>!oldPrompts.has(K.variant(2,i.serial).prompt))&&nextLab.seen===0,'new prompt conditions preferred');
let bank=boot(seed);bank.startLab(2,null,true);let ba=bank.api.state().skillLab.active;
ck(ba.kind==='bank'&&ba.items.every(it=>w.CERT_ELECTRIC.units[2].scope.includes(it.id)),'scoped conceptual check');
let correct=bank.bank.find(q=>q.id===ba.items[0].id).a;bank.labSelect(correct);let rb=boot(bank.api.state());rb.api.open('labResume');ck(rb.api.state().skillLab.active.draft===String(correct)&&JSON.stringify(rb.api.state().skillLab.active.items)===JSON.stringify(ba.items),'MCQ order and selection restored');rb.labSubmit();rb.labNext();
while(rb.api.state().skillLab.active){let a=rb.api.state().skillLab.active;rb.labSelect(rb.bank.find(q=>q.id===a.items[a.cursor].id).a);rb.labSubmit();rb.labNext()}
ck(rb.api.state().skillLab.log[0].answers.every(a=>a.correct)&&rb.validState(rb.api.state()),'MCQ scoring and saving');rb.labBack();ck(rb.events.some(e=>e.kind==='assistant'),'return to integrated assistant');
let virgin=boot();virgin.startLab(9);ck(!virgin.api.state().skillLab?.active,'unlearned unit not assessed');
ls.setItem('electric30-v1',JSON.stringify(draftState));ck(api.assistantAction(date).mode==='labResume','assistant resumes supplemental check');
ls.setItem('electric30-v1',JSON.stringify(labDone));ck(api.assistantEvidence(date).answers===3,'numeric answers counted');ck(api.actualStudyBands(date).some(r=>r.title.includes('답안 3개')),'calendar evidence from lab');
let imp=JSON.parse(JSON.stringify(seed));imp.day=3;imp.done=[1,2,3];imp.mastery[8]={pct:100,at:ts,attempt:1};imp.mastery[9]={pct:50,at:ts,attempt:1};
for(let q of fresh.past.filter(q=>q.day<=3))imp.pastOffline.results[q.id]={first:'correct',result:'correct',attempts:1,choice:q.a,ok:true,helped:false,at:ts};
let only9=w.CERT_ELECTRIC.units[9].scope.filter(id=>w.CERT_ELECTRIC.units.filter(u=>u.scope.includes(id)).length===1).slice(0,2);
for(let id of only9)imp.records[id]={first:false,attempts:1,correct:0,last:false,conf:0,streak:0,due:ts,error:'개념'};
ls.setItem('electric30-v1',JSON.stringify(imp));let diagnosis=api.knowledgeDiagnosis(imp,9,date),action=api.assistantAction(date);
ck(diagnosis?.id===7&&diagnosis.row.status==='insufficient','missing complex-number evidence before impedance');
ck(action.mode==='knowledgeCheck'&&action.id.cid===7&&action.id.target===9,'automatic prerequisite check');ck(action.reason.includes('원인은 아직 단정하지 않습니다'),'uncertainty explicit');
for(let id of w.CERT_ELECTRIC.units[7].scope.slice(0,2))imp.records[id]={first:false,attempts:1,correct:0,last:false,conf:0,streak:0,due:ts,error:'계산'};
ls.setItem('electric30-v1',JSON.stringify(imp));ck(api.knowledgeRecommendation(imp,{id:9,title:'임피던스'},date).mode==='knowledgeRepair','observed prerequisite weakness routes to explanation');
let after=JSON.parse(JSON.stringify(imp));after.skillLab={log:[{cid:7,kind:'numeric',items:[{serial:0},{serial:1},{serial:2}],answers:[{correct:true},{correct:true},{correct:true}],date:'2026-12-05',finishedAt:ts-86400000,seen:0}]};
ck(K.diagnose(K.evidence(w.CERT_ELECTRIC.units,w.CERT_ELECTRIC.pastSets,after),9,date)===null,'recent passed check suppresses redundant diagnosis');
after.history=[{id:w.CERT_ELECTRIC.units[7].scope[0],ok:false,conf:0,at:ts}];ck(K.diagnose(K.evidence(w.CERT_ELECTRIC.units,w.CERT_ELECTRIC.pastSets,after),9,date)?.id===7,'new weakness reopens check');
ck(K.search(w.CERT_ELECTRIC.units,w.CERT_COURSES,'임피던스').some(r=>r.kind==='electric'&&r.id===9),'offline search finds impedance');
ck(K.search(w.CERT_ELECTRIC.units,w.CERT_COURSES,'역률').some(r=>r.kind==='course'),'cross-course search');ck(!K.search(w.CERT_ELECTRIC.units,w.CERT_COURSES,'없는용어_123456').length,'no invented search results');
api.focus(null);ck(api.knowledgePage().includes('108개 교육과정 기반 연결'),'rendered knowledge map');
api.focus(9);ck(api.knowledgePage().includes('이전에 연결되는 개념')&&api.knowledgePage().includes('수학 준비'),'dependency links rendered');
api.query('옴의 법칙');ck(api.knowledgePage().includes('검색 결과')&&api.knowledgePage().includes('옴의 법칙'),'search UI');
let refUnit=w.CERT_COURSES[0].units[0];api.courseRef(refUnit.id);ck(api.knowledgeReferencePage().includes(refUnit.title)&&api.knowledgeReferencePage().includes('숙달 기록은 바뀌지 않습니다'),'read-only cross-course reference');
ck(['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'].every(p=>read(p).includes('/cert/knowledge-v54.js')),'entrypoints and offline caches include module');
let numericalWeak=JSON.parse(JSON.stringify(seed));for(let q of fresh.past.filter(q=>q.day<=2))numericalWeak.pastOffline.results[q.id]={first:'correct',result:'correct',attempts:1,choice:q.a,ok:true,helped:false,at:ts};
for(let id of w.CERT_ELECTRIC.units[0].scope.filter(id=>w.CERT_ELECTRIC.units.filter(u=>u.scope.includes(id)).length===1).slice(0,2))numericalWeak.records[id]={first:false,attempts:1,correct:0,last:false,conf:0,streak:0,due:ts,error:'계산'};
ls.setItem('electric30-v1',JSON.stringify(numericalWeak));ck(api.assistantAction(date).mode==='knowledgeRepair'&&api.assistantAction(date).id.cid===0,'direct numerical error routes to generated practice');
console.log('PASS '+count+' assertions; '+numericalSamples+' independent equation samples');
}

