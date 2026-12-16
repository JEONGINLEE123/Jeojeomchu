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
 const win={parent:{postMessage(e){events.push(e)}},scrollTo(){},addEventListener(){}};if(withKnowledge)new Function('window',read('cert/knowledge-v54.js'))(win);if(withAdaptive)new Function('window',read('cert/adaptive-v55.js'))(win);for(let suffix of ['a','b','c','d'])new Function('window',read('cert/teacher-v56-'+suffix+'.js'))(win);for(let suffix of ['a','b','c'])new Function('window',read('cert/teacher-deep-'+suffix+'-v512.js'))(win);for(let suffix of ['a','b'])new Function('window',read('cert/teacher-inquiry-'+suffix+'-v513.js'))(win);for(let suffix of ['c','d'])new Function('window',read('cert/teacher-inquiry-'+suffix+'-v514.js'))(win);for(let suffix of ['e','f'])new Function('window',read('cert/teacher-inquiry-'+suffix+'-v515.js'))(win);for(let suffix of ['g','h'])new Function('window',read('cert/teacher-inquiry-'+suffix+'-v516.js'))(win);for(let suffix of ['i','j'])new Function('window',read('cert/teacher-inquiry-'+suffix+'-v517.js'))(win);new Function('window',read('cert/teacher-extra-v518.js'))(win);
 const api=new Function('window','document','location','navigator','localStorage','matchMedia','setInterval','setTimeout','clearTimeout','Date','alert','confirm',engine+'\nreturn {api:window.CertElectric,getGuide,makeSteps,validState,tab:()=>tab,pastDay:()=>pastDay,bank:B,past:PAST_SETS,startOfflineGuide,finish,reflectAutomatically,startCoach,choose,submit,reveal,next,readiness,courseAt,startLab,labDraft,labSelect,labSubmit,labNext,labBack,labPage,labResultPage,validSkillLab,memoryNext,memoryTasks,memoryDue,memoryFinished,memoryUnit,startMemoryReview,continueGuide,guideComplete,guideNextPhase,courseAnswer,deferPreflight,unitCore,unitWorked,coursePage,questionHintHtml,questionSolutionHtml,referencePage,openReference,closeReference,teacherExplanation,teacherChecks,teacherData:TEACHER,deepData:DEEP,inquiryData:INQUIRY,inquiryLessonHtml,inquiryModel,inquiryChange,deepTerms,deepLessonHtml,termsFor,glossaryRows,quiz,helpQuestion,toggleQuestionVocab,dontKnow,confidence};')(win,doc,{pathname:'/cert/electric.html',origin:'https://jeojeomchu.xyz',protocol:'https:'},{},ls,()=>({matches:false}),()=>0,()=>0,()=>{},Clock,()=>{},()=>true);
 return {...api,ls,nodes,events};
}
const fresh=boot();ck(fresh.api.state().day===1,'initial day');ck(fresh.bank.length===568&&fresh.past.length===55,'canonical question counts');
const seed=fresh.api.state();seed.day=2;seed.done=[1,2];seed.lastCompletedDate=date;seed.guides={};
for(let d=1;d<=2;d++){let steps=fresh.makeSteps(d);seed.guides[d]={day:d,curriculum:4,steps,index:steps.length,phase:0,results:[],used:[],completed:date,courseAnswer:null,courseReveal:false}}
seed.mastery=Object.fromEntries(Array.from({length:7},(_,i)=>[i,{pct:100,at:ts,attempt:1}]));
seed.pastOffline={version:1,results:{},drafts:{}};ck(fresh.validState(seed),'valid day2 fixture');
let e=boot(seed);ck(e.api.state().done.length===2&&!e.api.status().blocked,'preserve completion');e.api.open('pastDay',1);ck(e.tab()==='past'&&e.pastDay()===1,'open exact practice');ck(e.api.state().done.length===2,'no reset in practice');e.api.open('assistant');ck(e.tab()==='past'&&e.pastDay()===1,'pending past practice');
const w={addEventListener(){}};for(const p of ['cert/electric-catalog.js','cert/roadmap.js','cert/courses.js','cert/knowledge-v54.js','cert/adaptive-v55.js','cert/teacher-v56-a.js','cert/teacher-v56-b.js','cert/teacher-v56-c.js','cert/teacher-v56-d.js','cert/teacher-deep-a-v512.js','cert/teacher-deep-b-v512.js','cert/teacher-deep-c-v512.js','cert/teacher-inquiry-a-v513.js','cert/teacher-inquiry-b-v513.js','cert/teacher-inquiry-c-v514.js','cert/teacher-inquiry-d-v514.js','cert/teacher-inquiry-e-v515.js','cert/teacher-inquiry-f-v515.js','cert/teacher-inquiry-g-v516.js','cert/teacher-inquiry-h-v516.js','cert/teacher-inquiry-i-v517.js','cert/teacher-inquiry-j-v517.js','cert/teacher-extra-v518.js','cert/written-v57.js','cert/teacher-practical-v58.js','cert/teacher-safety-v58.js','cert/teacher-fire-v58.js','cert/textbook-view-v58.js','cert/practice-bank-v59.js','cert/practice-calc-v59.js','cert/practice-engine-v59.js'])new Function('window',read(p))(w);
const source=read('cert/app.js');new Function(source);new Function(read('cert/service-worker.js'));
const cut=source.indexOf("$('theme').addEventListener('click',setTheme);");ck(cut>0,'test hook');
const ls=storage(),api=new Function('window','localStorage','document','location','navigator','Date',read('cert/math.js')+'\n'+source.slice(0,cut)+'\nreturn {assistantAction,assistantEvidence,assistantTrend,todayPage,scheduledUnits,goalPriority,recordsPage,actualStudyBands,getState:()=>state,elecSummary,electricWeaknesses,internalExamEvidence,administrativeTasks,availableOn,studyBands,icsText,target,stateValid,knowledgeRows,knowledgeDiagnosis,knowledgeRecommendation,knowledgePage,knowledgeReferencePage,electricReviewTasks,unifiedReviews,adaptiveLearningPanel,finishUnit,textbookUnits,currentTextbookUnit,textbookPanel,focus:cid=>{knowledgeFocus=cid;knowledgeQuery=String()},query:q=>{knowledgeQuery=q;knowledgeFocus=null},courseRef:id=>{knowledgeCourseRef=id}};')(w,ls,{getElementById:()=>null},{},{},FixedDate);
let x=JSON.parse(JSON.stringify(seed));const put=()=>ls.setItem('electric30-v1',JSON.stringify(x));
ck(api.assistantAction(date).mode==='assistant','fresh assistant');ck(api.todayPage().includes('기존 전기 기록 복원'),'recovery entry');put();
ck(api.elecSummary().mastered===7,'seven mastered');ck(api.assistantAction(date).mode==='pastDay'&&api.assistantAction(date).id===1,'older offline practice first');
let before=ls.getItem('electric30-v1'),html=api.todayPage();
ck(html.includes('7/51')&&!html.includes('+15분')&&!html.includes('+30분')&&!html.includes('학습시간 배분'),'new home');ck(html.indexOf('내 자격증')<html.indexOf('지금 공부 시작하기')&&html.indexOf('지금 공부 시작하기')<html.indexOf('오늘 답안'),'qualification overview first, then assistant action');ck(html.includes('추천 학습')&&html.indexOf('추천 학습')<html.indexOf('지금 공부 시작하기'),'compact recommendation shortcut');ck(ls.getItem('electric30-v1')===before,'home never writes electric data');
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
ck(read('cert/index.html').includes('v5.56</small>')&&read('cert/service-worker.js').includes('cert-studio-v556'),'release cache');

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
console.log('PASS '+count+' prior assertions; '+numericalSamples+' independent equation samples');
}


// v5.5 — exercise actual learner engine, not a second implementation.
{
 const A=w.CERT_ADAPTIVE,K=w.CERT_KNOWLEDGE,clone=v=>JSON.parse(JSON.stringify(v)),time=d=>new Date(d+'T12:00:00').getTime();
 const dayAdd=(d,n)=>A.addDay(d,n);
 function mFixture(cid,learned,passedStages=0){
  const u=fresh.courseAt(cid),pool=u.scope.map(id=>fresh.bank.find(q=>q.id===id));
  const seen=new Set(),first=pool.filter(q=>{if(seen.has(q.f))return false;seen.add(q.f);return true}).slice(0,3);
  if(first.length<3)throw Error('fixture lacks question families '+cid);
  return {learnedOn:learned,learnedAt:time(learned),initial:first.map(q=>({id:q.id,family:q.f,date:learned,at:time(learned),legacy:false})),reviews:A.OFFSETS.slice(0,passedStages).map(offset=>({offset,date:dayAdd(learned,offset),at:time(dayAdd(learned,offset)),ids:pool.slice(0,2).map(q=>q.id)})),attempts:0,attemptDay:'',retryAt:0,retryDay:null,practiceSeen:true,seen:{},lastIds:[],lastAttemptAt:null,maintenanceOn:null,maintenanceCount:0};
 }
 function memorySeed(cid,learned,stages){
  let z=clone(seed);z.memory={version:1,units:{[cid]:mFixture(cid,learned,stages)}};return z
 }
 function answerSession(b,wrongIndex=-1,recall=true,limit=Infinity){
  let s=b.api.state().session;
  if(!s)throw Error('missing test session');
  let start=s.index,ids=s.ids.slice();
  for(let i=start;i<ids.length&&i-start<limit;i++){
   const q=b.bank.find(q=>q.id===ids[i]);b.reveal(recall);b.choose(i===wrongIndex?(q.a+1)%4:q.a);b.submit();b.next()
  }
 }
 const cid=2,learned='2026-11-01',second='2026-11-04',secondAt=time(second);
 let b=boot(memorySeed(cid,learned,1),true,secondAt);
 ck(!b.api.status().blocked,'legacy memory fixture is valid');
 ck(b.memoryNext(cid).stage===2&&b.memoryNext(cid).date===second&&b.memoryNext(cid).kind==='milestone','baseline review preserved');
 b.startMemoryReview();ck(b.api.state().session?.memoryTask.kind==='milestone','real regular review started');answerSession(b,0);
 let afterFail=b.api.state(),m=afterFail.memory.units[cid];
 ck(m.reviews.length===1&&!afterFail.lastMemoryResult.passed&&m.adaptive.log.length===1&&!m.adaptive.log[0].passed,'failure cannot credit milestone');
 ck(m.retryAt===secondAt+600000&&!b.memoryNext(cid).available,'10-minute retry preserved');
 b=boot(afterFail,true,secondAt+11*60000);b.startMemoryReview();answerSession(b);
 let afterPass=b.api.state();m=afterPass.memory.units[cid];
 ck(m.reviews.length===2&&m.reviews[1].offset===3&&m.reviews[1].date===second,'retry passes actual original milestone');
 ck(m.adaptive.extraDue==='2026-11-06'&&m.adaptive.log.length===2,'middle review scheduled by real failure');
 ck(b.validState(afterPass)&&A.valid(m.adaptive),'adaptive state validates');
 const future='2026-11-05';b=boot(afterPass,true,time(future));
 ck(b.memoryNext(cid).kind==='reinforce'&&b.memoryNext(cid).date==='2026-11-06'&&!b.memoryNext(cid).available,'extra check cannot be completed before due');
 let rows=api.electricReviewTasks(afterPass,future,time(future),true);
 ck(rows.some(t=>t.id===cid&&t.taskKind==='reinforce'&&t.date==='2026-11-06')&&rows.some(t=>t.id===cid&&t.taskKind==='milestone'&&t.date==='2026-11-08'),'calendar shows extra and original milestone');
 b=boot(afterPass,true,time('2026-11-06'));let task=b.memoryNext(cid);
 let shell=api.electricReviewTasks(afterPass,'2026-11-06',time('2026-11-06')).find(t=>t.id===cid);
 ck(task.kind===shell.taskKind&&task.date===shell.date&&task.count===shell.count&&shell.available,'shell and actual embedded review policy agree');
 b.startMemoryReview();let mid=b.api.state();ck(mid.session.memoryTask.kind==='reinforce'&&mid.session.ids.length===2,'personalized extra session started');
 let firstId=mid.session.ids[0];b.reveal(true);b.choose(b.bank.find(q=>q.id===firstId).a);b.submit();
 b=boot(b.api.state(),true,time('2026-11-06'));b.api.open('resume');
 ck(b.api.state().session.phase==='feedback'&&b.api.state().session.ids[0]===firstId,'extra review resumes exact graded answer');
 b.next();answerSession(b);
 let afterExtra=b.api.state();m=afterExtra.memory.units[cid];
 ck(afterExtra.lastMemoryResult.kind==='reinforce'&&afterExtra.lastMemoryResult.passed&&m.reviews.length===2&&m.maintenanceCount===0,'extra pass never credits a canonical milestone');
 ck(m.adaptive.extraDue===null&&b.memoryNext(cid).date==='2026-11-08'&&b.memoryNext(cid).kind==='milestone','next original milestone stays fixed');
 ck(b.nodes.get('app').innerHTML.includes('기존 기억 단계의 예정일은 유지'),'reinforcement result explained');
 b=boot(afterPass,true,time('2026-11-08'));ck(b.memoryNext(cid).kind==='milestone'&&b.memoryNext(cid).stage===3,'missed extra review cannot replace due milestone');
 b=boot(afterFail,true,secondAt+11*60000);b.startMemoryReview();answerSession(b,0);
 let twice=b.api.state();ck(twice.memory.units[cid].retryDay==='2026-11-05'&&!b.memoryNext(cid).available,'second same-day failure defers retry until tomorrow');
 b=boot(afterPass,true,time('2026-11-06'));b.startMemoryReview();answerSession(b,0);
 let failedExtra=b.api.state();ck(failedExtra.memory.units[cid].reviews.length===2&&failedExtra.memory.units[cid].adaptive.extraDue==='2026-11-07','failed extra moves next check without changing milestone');
 b=boot(failedExtra,true,time('2026-11-07'));ck(b.memoryNext(cid).kind==='reinforce'&&b.memoryNext(cid).count===3,'additional weak evidence increases next extra to 3 questions');
 let late=boot(memorySeed(cid,learned,5),true,time('2026-12-01'));
 ck(late.memoryNext(cid).stage===6,'last fixed milestone due');
 late.startMemoryReview();answerSession(late,0);
 late=boot(late.api.state(),true,time('2026-12-01')+11*60000);late.startMemoryReview();answerSession(late);
 let maintenance=late.api.state();m=maintenance.memory.units[cid];
 ck(m.reviews.length===6&&m.adaptive.interval===14&&late.memoryNext(cid).date==='2026-12-15','maintenance begins sooner after difficulty');
 late=boot(maintenance,true,time('2026-12-15'));late.startMemoryReview();answerSession(late);
 let good=late.api.state();m=good.memory.units[cid];ck(m.adaptive.interval===21&&m.maintenanceCount===1&&m.reviews.length===6&&late.memoryNext(cid).date==='2027-01-05','maintenance success expands interval, keeps milestones');
 late=boot(good,true,time('2027-01-05'));late.startMemoryReview();answerSession(late,0);
 late=boot(late.api.state(),true,time('2027-01-05')+11*60000);late.startMemoryReview();answerSession(late);
 let recovered=late.api.state();m=recovered.memory.units[cid];
 ck(m.adaptive.interval===11&&m.maintenanceCount===2&&m.reviews.length===6&&late.memoryNext(cid).date==='2027-01-16','failed maintenance shrinks next interval after successful retry');
 ck(late.validState(recovered),'multi-date adaptive record is reloadable');
 ck(A.sortMemory({id:1,date:'2026-12-06',available:true,failures:2},{id:2,date:'2026-12-06',available:true,failures:0},date)<0,'recent failure prioritizes equal-date due reviews');
 ck(A.sortMemory({id:1,date:'2026-12-01',available:true,failures:0},{id:2,date:'2026-12-06',available:true,failures:5},date)<0,'overdue tasks cannot starve');
 let long={...m,adaptive:{...m.adaptive,interval:90,log:[]}};
 let bounded=A.outcome(long,{kind:'maintenance',stage:7,date:date},{passed:true,independent:2,total:2},ts,date);
 ck(bounded.interval===90&&A.valid(bounded),'upper maintenance interval bound');
 long.adaptive={...A.empty(),interval:7,log:[{kind:'maintenance',stage:7,independent:0,total:2,passed:false,date:date,at:ts,scheduled:date}]};
 bounded=A.outcome(long,{kind:'maintenance',stage:7,date:date},{passed:true,independent:2,total:2},ts,date);
 ck(bounded.interval===7,'lower maintenance interval bound');
 let malformed=clone(recovered);malformed.memory.units[cid].adaptive.interval=999;ck(!late.validState(malformed),'malformed adaptive interval rejected');
 let oldModule=boot(maintenance,true,time('2026-12-15'),false);
 ck(!oldModule.api.status().blocked&&oldModule.api.state().memory.units[cid].adaptive.interval===14,'missing optional policy preserves stored adaptive evidence');
 // Actual guided lesson followed by independent practice.
 function lessonSeed(assistedPrerequisites=true,weakPrerequisite=false){
  let z=clone(seed),day=3,target=9,steps=fresh.makeSteps(day),index=steps.findIndex(t=>t.kind==='lesson'&&t.cid===target);
  z.day=day;z.done=[1,2];z.guides[day]={day,curriculum:4,steps,index,phase:0,results:[],used:[],completed:null,courseAnswer:null,courseReveal:false};
  z.memory={version:1,units:{}};
  if(assistedPrerequisites)for(let id of K.graph[target]){z.memory.units[id]=mFixture(id,date);z.mastery[id]={pct:100,at:ts,attempt:1}}
  if(weakPrerequisite){z.mastery[7]={pct:50,at:ts,attempt:1};for(let id of fresh.courseAt(7).scope.slice(0,2))z.records[id]={first:false,attempts:1,correct:0,last:false,conf:0,streak:0,due:ts,error:'계산'};}
  return z
 }
 function finishLesson(b,correct=true){
  const x=b.getGuide().steps[b.getGuide().index],q=b.bank.find(q=>q.id===b.courseAt(x.cid).completion);
  b.guideNextPhase();b.guideNextPhase();b.courseAnswer(correct?q.a:-1);b.guideComplete();
  b.continueGuide();return b.api.state().session;
 }
 let fast=boot(lessonSeed());ck(!fast.api.status().blocked,'valid prerequisite evidence for real guided lesson');
 let session=finishLesson(fast);ck(session.adaptivePractice?.track==='fast'&&session.ids.length===3&&session.seenAtStart===0,'real adaptive short trial');
 ck(new Set(session.ids.map(id=>fast.bank.find(q=>q.id===id).f)).size===3&&session.ids.some(id=>{let q=fast.bank.find(q=>q.id===id);return q.level>=2||q.id===fast.courseAt(9).transfer}),'fast trial has distinct families and transfer question');
 answerSession(fast);
 let fastState=fast.api.state(),r=fastState.guides[3].results.at(-1);
 ck(r.total===3&&r.adaptivePractice.fastPassed&&r.adaptivePractice.base===5&&fastState.mastery[9].pct===100,'new independent 3/3 reduces practice only');
 ck(fastState.done.join(',')==='1,2'&&fastState.guides[3].steps[fastState.guides[3].index].kind==='check','no canonical lesson, exam or day skipped');
 ck(fast.validState(fastState),'short practice result preserves valid storage');
 ls.setItem('electric30-v1',JSON.stringify(fastState));ck(api.adaptiveLearningPanel(fastState).includes('2문제'),'assistant reports actual reduced practice');
 fast=boot(lessonSeed());session=finishLesson(fast);const ids=session.ids.slice();
 answerSession(fast,0);let extended=fast.api.state().session;
 ck(extended?.adaptivePractice?.extended&&extended.ids.length===6&&extended.index===3,'insufficient trial adds three questions');
 ck(ids.every((id,i)=>extended.ids[i]===id&&extended.answers[id])&&new Set(extended.ids).size===extended.ids.length,'extension retains previous answers, order and unique IDs');
 fast=boot(fast.api.state());fast.api.open('resume');ck(fast.api.state().session.index===3&&fast.api.state().session.adaptivePractice.extended,'extended session resumes');
 answerSession(fast);
 r=fast.api.state().guides[3].results.at(-1);
 ck(r.total===6&&r.adaptivePractice.extended&&!r.adaptivePractice.fastPassed&&fast.validState(fast.api.state()),'extended result records actual 6 questions');
 fast=boot(lessonSeed());finishLesson(fast);answerSession(fast,-1,false);
 ck(fast.api.state().session?.adaptivePractice?.extended,'choice recognition without prior recall cannot shorten trial');
 let basic=boot(lessonSeed());session=finishLesson(basic,false);ck(session.adaptivePractice?.track==='foundation'&&session.ids.length===6,'assisted check failure increases scaffolded practice');
 let ordinary=boot(lessonSeed(false));session=finishLesson(ordinary);ck(session.adaptivePractice?.track==='balanced'&&session.ids.length===5,'missing prior evidence retains default workload');
 let pre=boot(lessonSeed(true,true));pre.continueGuide();
 ck(pre.tab()==='knowledge-intro'&&pre.nodes.get('app').innerHTML.includes('수학 준비')&&pre.nodes.get('app').innerHTML.includes('현재 수업부터 먼저 공부하기'),'weak direct prerequisite triggers guided preflight');
 pre.deferPreflight(9);ck(pre.tab()==='guide'&&pre.api.state().guides[3].adaptiveDeferrals[9]===date,'user can defer preflight without false completion');
 pre.continueGuide();ck(pre.tab()==='guide'&&pre.getGuide().steps[pre.getGuide().index].cid===9,'deferred preflight does not trap learner');
 ck(pre.validState(pre.api.state()),'deferred preflight persists');
 let other={mastered:true,reviews:['2026-10-02','2026-10-04','2026-10-08','2026-10-15','2026-10-22','2026-10-31'],firstDate:'2026-10-01',lastDate:'2026-10-31',due:'2026-11-30',correct:2};
 let otherNext={...other,lastDate:date,correct:2};
 let oa=A.courseOutcome(other,otherNext,{review:true},true,ts,date);
 ck(oa.interval===45&&oa.log.length===1&&A.valid(oa),'other course maintenance expands on observed review');
 oa=A.courseOutcome({...other,adaptive:oa},{...otherNext,correct:1},{review:true},false,ts,date);
 ck(oa.interval===23&&!oa.log.at(-1).passed,'other course maintenance contracts on failure');
 ck(['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'].every(p=>read(p).includes('/cert/adaptive-v55.js')),'all entrypoints and offline caches include adaptive module');
 console.log('PASS '+count+' total assertions (including 1080 independent equation samples)');
}

// v5.6: verify authored chapters on the actual lesson and reference renderer.
{
 const T=Object.assign({},w.CERT_TEACHER_A,w.CERT_TEACHER_B,w.CERT_TEACHER_C,w.CERT_TEACHER_D),source=JSON.parse(data);
 const authored=Object.values(T);
 ck(authored.length===51&&source.course.every(u=>T[u.id]?.id===u.id),'all original electric course IDs have a detailed lesson');
 let chars=0,checks=0,sections=0,oldChars=0;
 const teacher=boot(seed);
 for(const u of source.course){
  const t=T[u.id],p=t.sections.flatMap(s=>s.paragraphs);
  chars+=p.join('').length;oldChars+=u.parts.map(v=>v[1]).join('').length;sections+=t.sections.length;checks+=t.checks.length;
  ck(t.sections.length>=3&&p.length>=3&&p.every(x=>x.length>=35)&&t.warning&&t.checks.length>=2&&t.checks.every(c=>c.q&&c.a),'authored unit structure '+u.id);
  const view=teacher.unitCore(teacher.courseAt(u.id),{openWords:false});
  ck(view.includes('상세 개념 수업')&&view.includes('기존 핵심 요약')&&view.includes('이해한 내용을 확인')&&view.includes('이제 공식으로 정리'),'unit '+u.id+' shows details, original summary, checks and formulas');
  ck(teacher.unitWorked(teacher.courseAt(u.id)).includes('풀이를 읽는 순서'),'worked example '+u.id);
 }
 ck(chars>oldChars*1.5,'substantial new explanation length in addition to original material');
 ck(T[7].sections.length>=7&&T[8].sections.length>=6&&T[9].sections.length>=6,'day 3 thorough explanation');
 const u7=teacher.courseAt(7),u8=teacher.courseAt(8),u9=teacher.courseAt(9);
 ck(teacher.unitCore(u7).includes('복소평면에서 3+j4')&&teacher.unitCore(u7).includes('DEG'),'complex number diagram and calculator mode');
 ck(teacher.unitCore(u8).includes('제곱평균제곱근')&&teacher.unitCore(u8).includes('구형파'),'physical RMS explanation and counterexample');
 ck(teacher.unitCore(u9).includes('전류 지상')&&teacher.unitCore(u9).includes('전류 진상')&&teacher.unitCore(u9).includes('직렬 RLC: R=6 Ω'),'phase and impedance diagrams');
 const oldState=JSON.stringify(teacher.api.state());
 teacher.api.open('reference',7);ck(teacher.tab()==='reference'&&teacher.nodes.get('app').innerHTML.includes('상세 개념 수업'),'direct detailed chapter route');
 ck(JSON.stringify(teacher.api.state())===oldState,'reference reading never changes existing progress');
 teacher.closeReference();
 teacher.api.open('reference');ck(teacher.nodes.get('app').innerHTML.includes('51개 수업 상세 교재'),'textbook listing');
 let q=teacher.bank.find(q=>u9.scope.includes(q.id));ck(teacher.questionHintHtml(q).includes('상세 개념 수업')&&teacher.questionSolutionHtml(q).includes('관련 개념부터 다시 이해하기'),'hints and solution open same detailed chapter');
 let z=JSON.parse(JSON.stringify(seed));z.day=3;z.guides[3]={day:3,curriculum:4,steps:teacher.makeSteps(3),index:teacher.makeSteps(3).findIndex(x=>x.kind==='lesson'&&x.cid===7),phase:0,results:[],used:[],completed:null,courseAnswer:null,courseReveal:false};
 let guided=boot(z);guided.continueGuide();ck(guided.tab()==='guide'&&guided.nodes.get('app').innerHTML.includes('왜 전기에서 갑자기 수학을 배우는가'),'real guided lesson uses detailed chapter by default');
 guided.guideNextPhase();ck(guided.nodes.get('app').innerHTML.includes('이 단원의 상세 개념 다시 읽기'),'worked phase can reopen concept');
 guided.openReference(7);guided.closeReference();ck(guided.tab()==='guide'&&guided.getGuide().phase===1,'reference returns to exact unfinished lesson phase');
 let active=boot(saved);let before=active.api.state();active.api.open('reference',7);
 ck(active.tab()==='reference'&&active.api.state().session.helped===true&&active.api.state().session.conf===0,'reference during practice counts as help');
 active.closeReference();let after=active.api.state();
 ck(after.session.ids.join()===before.session.ids.join()&&after.session.index===before.session.index&&after.session.choice===before.session.choice&&JSON.stringify(after.done)===JSON.stringify(before.done),'reference retains question order, selection and completion');
 let exam=boot(savedMock);exam.api.open('reference',9);ck(exam.tab()==='study'&&exam.api.state().session.exam,'timed mock cannot use textbook route');
 ck(api.textbookUnits().length===51&&api.textbookUnits().find(u=>u.id===8).summary.includes('구형파'),'expanded text indexed for search');
 ls.setItem('electric30-v1',JSON.stringify(seed));ck(api.currentTextbookUnit()===7&&api.textbookPanel().includes('수학 준비'),'completed day 2 suggests day 3 reference without resetting');
 ck(api.todayPage().includes('기초부터 배우는 상세 교재'),'textbook accessible from assistant home');
 for(let p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['a','b','c','d'].every(x=>read(p).includes('/cert/teacher-v56-'+x+'.js')),'all detailed textbook assets included: '+p);
 console.log('PASS '+count+' total assertions; '+authored.length+' detailed chapters, '+chars+' new explanation chars vs '+oldChars+' original, '+sections+' sections, '+checks+' self-check questions');
}

// v5.7 independent expected answers and real lesson workflow.
{
 const W=w.CERT_WRITTEN,clone=x=>JSON.parse(JSON.stringify(x)),all=w.CERT_COURSES.flatMap(c=>c.units);
 ck(all.length===54&&all.every(u=>W.rule(u.id))&&Object.keys(W.numeric).length===19&&Object.keys(W.rubric).length===35,'every original written exercise has a rule');
 const cases={
 ep01:{power:'2200 W',current:'2200/(220×1) A'},
 ep03:{demand:'150*0.7 kW',capacity:'105/0.75 kVA'},
 ep04:{capacity:'150000 VA',current:'150000/(1.732*600) A'},
 ep05:{loss:'200+300 W',input:'9000+500 W',efficiency:'94.74%'},
 ep07:{pu:'0.04',fault:'5 kA'},
 ep09:{first:'충족',limit:'43.5 A',second:'불충족'},
 ep10:{drop:'3 V',rate:'1.36%'},
 ep12:{root:'√0.36',area:'10 mm²'},
 ep13:{flux:'7200 lm',count:'4개'},
 ep15:{input:'15 kW',current:'28.9 A'},
 ep16:{hours:'60 h',energy:'300 kWh'},
 sa03:{frequency:'5×10⁶/1000000',severity:'400×10³/1000000'},
 sa06:{neither:'(1−0.1)*(1−0.4)',or:'46%'},
 fi04:{branch1:'2 A',branch2:'4 A',total:'6000 mA'},
 fi05:{power:'60 W',energy:'0.03 kWh'},
 fi07:{drop:'1400 mV',load:'22.6 V'},
 fi13:{standby:'3 A·h',alarm:'1 Ah',total:'4000 mAh'},
 fi15:{drop:'1.2 V',load:'22.8 V'},
 fi16:{alarm:'20분',theory:'3.6 Ah',capacity:'4.32 Ah'}
 };
 for(const [uid,values] of Object.entries(cases)){
  const grade=W.grade(uid,values);
  ck(grade.pass&&grade.correct===grade.total,'independent numeric example '+uid+': '+JSON.stringify(grade));
  for(const f of W.numeric[uid]){
   ck(!W.grade(uid,{...values,[f.key]:''}).pass,'missing checkpoint cannot pass '+uid+'/'+f.key);
   let wrong=f.unit==='choice'?(f.value==='충족'?'불충족':'충족'):'9999999999'+(f.unit==='prob'?'':f.unit);
   ck(!W.grade(uid,{...values,[f.key]:wrong}).pass,'wrong checkpoint cannot pass '+uid+'/'+f.key);
  }
 }
 ck(W.grade('ep01',{power:'2.2 kW',current:'0.01 kA'}).pass,'equivalent units recognized');
 ck(W.grade('ep01',{power:'2200 W',current:'10'}).rows[1].status==='unit','missing unit detected');
 ck(!W.grade('ep01',{power:'2200 W',current:'10 V'}).pass,'dimension mismatch rejected');
 ck(!W.grade('ep01',{power:'2200 W',current:'10 mA'}).pass,'wrong prefix rejected');
 ck(!W.grade('ep07',{pu:'0.4',fault:'5000 A'}).pass,'wrong percent conversion rejected');
 ck(!W.grade('ep13',{flux:'7200 lm',count:'4.001개'}).pass,'noninteger count rejected');
 ck(!W.grade('ep10',{drop:'3 V',rate:'1.4%'}).pass,'precision');
 ck(W.grade('fi16',{alarm:'1/3 h',theory:'3.6 Ah',capacity:'4.32 Ah'}).pass,'fractional hour accepted');
 for(const [s,value] of [['10⁶',1e6],['3×10⁻³',.003],['sqrt(4)+2^3',10],['√(9+16)',5],['1,000.5',1000.5],['-2^2',-4],['½',.5]])ck(W.readArithmetic(s)!==null&&Math.abs(W.readArithmetic(s)-value)<1e-10,'safe arithmetic '+s);
 for(const bad of ['2 2','1,00','1/0','sqrt(-1)','2^13','2^3^2','alert(1)','globalThis','1e100','2;1','()','<script>','9'.repeat(180),'('.repeat(25)+'1'+')'.repeat(25)])ck(W.readArithmetic(bad)===null,'invalid expression rejected '+bad.slice(0,24));
 for(const [id,rows] of Object.entries(W.rubric))ck(rows.length>=2&&rows.every(r=>r.label&&r.groups.length&&r.groups.every(g=>g.length))&&W.scan(id,'').every(r=>!r.related),'per-item manual rubric '+id);
 ck(W.scan('ep02','CT는 전류를, VT는 전압을 변성한다. 차단기는 고장전류를 차단한다.').every(r=>r.related),'useful concept phrase indications');
 ck(W.scan('ep02','CT는 전류를 변성하지 않는다. VT는 전압을 변성하지 않는다. 차단기는 차단하지 않는다.').every(r=>r.related),'keyword presence is not semantic correctness');
 function shell(seed=null,withWritten=true,failSave=false){
  const store=storage(),nodes=new Map();
  if(seed)store.setItem('cert-studio-v1',JSON.stringify(seed));
  const el=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',hidden:false,style:{},classList:{toggle(){}},addEventListener(){}});return nodes.get(id)};
  const win={...w,scrollTo(){},addEventListener(){}};
  if(!withWritten)delete win.CERT_WRITTEN;
  const doc={getElementById:el,documentElement:el('html')};
  let isFail=failSave;
  let local={...store,setItem(k,v){if(isFail&&k==='cert-studio-v1')throw Error('test quota');store.setItem(k,v)}};
  const api=new Function('window','localStorage','document','location','navigator','Date',read('cert/math.js')+'\n'+source.slice(0,cut)+'\nreturn {startUnit,beginQuiz,selectAnswer,submitAnswer,nextQuestion,setWrittenField,saveDraft,submitWritten,revealWritten,setRubricCheck,finishUnit,writtenPage,writtenRecordPanel,stateValid,getState:()=>state,blocked:()=>blocked,lessonPage,writtenMode};')(win,local,doc,{origin:'https://jeojeomchu.xyz'},{},FixedDate);
  return {...api,nodes,store,fail:v=>{isFail=v}}
 }
 function toWrite(b,uid){
  b.startUnit(uid);let u=all.find(u=>u.id===uid);
  if(b.getState().session.phase==='read')b.beginQuiz();
  for(let q of u.quiz){b.selectAnswer(q.a);b.submitAnswer();b.nextQuestion()}
  ck(b.getState().session.phase==='write','real quiz progression '+uid);
 }
 let textbook=shell();textbook.startUnit('ep01');
 ck(textbook.lessonPage().includes('3상 전력 공식의 완전한 유도'),'practical detailed lesson visible');ck(textbook.lessonPage().indexOf('확인 문제 단계로 이동')>=0&&textbook.lessonPage().indexOf('확인 문제 단계로 이동')<textbook.lessonPage().indexOf('핵심 원리'),'stage action visible before theory');
 let beforeTextbook=JSON.stringify(textbook.getState()),beforeStorage=textbook.store.getItem('cert-studio-v1');
 ck(textbook.lessonPage().includes('자체 이해 확인 · 진도 미반영')&&JSON.stringify(textbook.getState())===beforeTextbook&&textbook.store.getItem('cert-studio-v1')===beforeStorage,'read and self-check markup never writes progress');
 textbook.beginQuiz();ck(!textbook.lessonPage().includes('선택지별 풀이'),'objective feedback hidden before submission');
 textbook.selectAnswer(1);textbook.submitAnswer();ck(textbook.lessonPage().includes('선택지별 풀이'),'objective feedback shown after submission');
 textbook.nextQuestion();textbook.selectAnswer(2);textbook.submitAnswer();textbook.nextQuestion();
 ck(!textbook.lessonPage().includes('필답형 단계별 풀이'),'written solution hidden before submission');
 textbook.setWrittenField('power','2200 W');textbook.setWrittenField('current','10 A');textbook.submitWritten();
 ck(textbook.lessonPage().includes('필답형 단계별 풀이'),'written solution shown only after submission');
 let detailedSaved=clone(textbook.getState());textbook=shell(detailedSaved);ck(textbook.lessonPage().includes('필답형 단계별 풀이')&&JSON.stringify(textbook.getState())===JSON.stringify(detailedSaved),'submitted answer resumes with explanation');
 textbook.finishUnit();ck(textbook.getState().units.ep01.mastered,'unchanged automatic grading after detailed lesson');
 ck(['cert/index.html','cert/service-worker.js'].every(p=>['teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js'].every(n=>read(p).includes('/cert/'+n))),'all textbook assets installed');
 for(const id of ['sa01','sa03','fi04','fi16']){let t=shell();t.startUnit(id);ck(t.lessonPage().includes('심층 교재')&&t.lessonPage().includes('practical-glossary')&&t.lessonPage().includes('진도 미반영'),'new lesson '+id);t.beginQuiz();ck(!t.lessonPage().includes('선택지별 풀이'),'no solution before submit '+id);}

 let b=shell();toWrite(b,'ep01');
 ck(b.lessonPage().includes('답안 제출 · 자동 채점')&&!b.lessonPage().includes('모형 답안'),'numeric answer before feedback');
 b.setWrittenField('power','2200 W');b.setWrittenField('current','10 A');
 let draft=clone(b.getState());ck(b.stateValid(draft),'structured draft backup validates');
 b=shell(draft);ck(b.getState().session.writtenFields.current==='10 A'&&!b.blocked(),'typed numerical answers resume');
 b.submitWritten();let submitted=clone(b.getState());
 ck(submitted.session.writeRevealed&&submitted.session.writtenAssessment.mode==='auto'&&b.lessonPage().includes('자동 채점 결과'),'actual submitted assessment displayed');
 b.setWrittenField('current','999 A');b.saveDraft('999 A');ck(b.getState().session.writtenFields.current==='10 A','answers frozen after reveal');
 b=shell(submitted);ck(b.lessonPage().includes('자동 채점 결과')&&b.stateValid(b.getState()),'graded feedback survives reload');
 b.finishUnit();let done=b.getState(),log=done.learningLog.at(-1);
 ck(done.units.ep01.mastered&&done.units.ep01.gradeMethod==='auto-checkpoints'&&log.selfPass===null&&log.pass,'correct numeric checkpoints and quiz pass without self grading');
 ck(done.units.ep01.writtenDraft.includes('10 A')&&b.writtenRecordPanel().includes('1회')&&b.stateValid(done),'actual attempt recorded and backed up');
 let forged=clone(done);forged.units.ep01.writtenAssessment.inputs.current='99 A';ck(!b.stateValid(forged),'edited recorded answer inconsistent with grade rejected');
 b=shell();toWrite(b,'ep01');b.setWrittenField('power','2200 W');b.setWrittenField('current','10 mA');b.submitWritten();
 ck(b.lessonPage().includes('수치 재확인'),'incorrect feedback explains actual item');
 b.finishUnit(true);ck(!b.getState().units.ep01.mastered&&!b.getState().units.ep01.written,'manual true cannot override wrong automatic result');
 b=shell();toWrite(b,'ep01');b.setWrittenField('power','2200 W');b.submitWritten();
 ck(!b.getState().session.writeRevealed,'missing answer waits for user submission');
 b.submitWritten(true);b.finishUnit();ck(!b.getState().units.ep01.mastered,'skip is recorded without pass');
 b=shell();toWrite(b,'ep02');b.saveDraft('CT는 전류를 변성하고 VT는 전압을 변성한다. 차단기는 전류를 차단한다.');b.submitWritten();
 ck(b.getState().session.writtenAssessment.mode==='rubric'&&b.getState().session.rubricChecks.length===0&&b.lessonPage().includes('의미가 맞거나 조건이 충족되었다는 뜻은 아닙니다'),'rubric no automatic semantic pass');
 b.finishUnit(true);ck(!b.getState().units.ep02.mastered,'unchecked rubric cannot pass');
 b=shell();toWrite(b,'ep02');b.saveDraft('CT 전류 변성, VT 전압 변성, 차단기 정격 내 전류 차단.');b.submitWritten();b.setRubricCheck(0,true);
 let partial=clone(b.getState());b=shell(partial);ck(b.getState().session.rubricChecks.join(',')==='0','rubric selections resume');
 b.setRubricCheck(1,true);b.setRubricCheck(2,true);b.finishUnit(true);
 ck(b.getState().units.ep02.mastered&&b.getState().units.ep02.gradeMethod==='rubric-self'&&b.getState().learningLog.at(-1).selfPass===true,'explicit rubric self-check recorded separately');
 b=shell();toWrite(b,'ep01');let old=clone(b.getState());delete old.session.writtenMode;old.session.draft='I=2200/220=10 A';
 b=shell(old);ck(b.lessonPage().includes('이전 버전에서 작성하던 답안')&&b.getState().session.draft===old.session.draft,'legacy unfinished text restored');
 b.revealWritten();b.finishUnit(true);ck(b.getState().units.ep01.gradeMethod==='legacy-self'&&!b.getState().units.ep01.writtenAssessment,'legacy self grading not relabelled as automated');
 b=shell(draft,false);ck(!b.blocked()&&b.lessonPage().includes('채점 모듈이 아직 로드되지 않았습니다.')&&b.getState().session.writtenFields.current==='10 A','missing module preserves structured draft, no silent fallback');
 b=shell();toWrite(b,'ep01');b.setWrittenField('power','2200 W');b.setWrittenField('current','10 A');b.fail(true);b.submitWritten();ck(!b.getState().session.writeRevealed&&b.getState().session.writtenFields.current==='10 A','failed save retains draft without revealing answers');
 b.fail(false);b.submitWritten();b.fail(true);b.finishUnit();ck(b.getState().session?.writtenAssessment&&b.getState().units.ep01===undefined,'failed final save rolls back completion');
 ck(read('cert/index.html').includes('/cert/written-v57.js')&&read('cert/service-worker.js').includes('/cert/written-v57.js'),'offline grader cache and entrypoint');
 console.log('PASS '+count+' total assertions; 19 numeric/decision items, 35 rubric items and persisted grading flows');
}

// v5.12: visible actions, explicit recall evidence, assisted submission, resume.
{
 let a=boot(),x=a.api.state(),id=a.bank[0].id,now=Date.now();
 x.session={mode:'micro',exam:false,memoryAware:true,ids:[id],index:0,answers:{},phase:'recall',conf:null,choice:null,started:now,qstart:now,deadline:0,seenAtStart:0};
 let b=boot(x);b.api.open('resume');let h=b.quiz();
 ck(h.includes('class="quiz-recall-actions"')&&h.includes('reveal(true)')&&h.includes('reveal(false)'),'compact recall retains both explicit paths');
 ck(h.includes('id="quizTools"')&&!/<details id="quizTools"[^>]*\bopen\s*>/.test(h),'help initially collapsed');
 ck(h.indexOf('답을 떠올렸어요')<h.indexOf('도움말')&&h.indexOf('선택지 보기')<h.indexOf('도움말'),'answer actions first');
 let raw=b.ls.getItem('electric30-v1');b.quiz();ck(raw===b.ls.getItem('electric30-v1'),'rendering help menu alone never writes state');
 b.reveal(true);let item=b.bank.find(q=>q.id===id);
 b.choose(item.a);b.confidence(2);b.submit();let ans=b.api.state().session.answers[id];
 ck(ans.ok&&ans.recall,'independent recall retained');
 b=boot(x);b.api.open('resume');b.reveal(false);b.toggleQuestionVocab();let helped=b.api.state().session;
 ck(helped.helped&&helped.conf===0&&b.quiz().includes('이 문제에서 사용한 용어'),'vocabulary help retains assisted status');
 let resumed=boot(b.api.state());resumed.api.open('resume');ck(resumed.api.state().session.vocabOpen&&resumed.api.state().session.helped,'help and choice phase resume');
 resumed.dontKnow();ans=resumed.api.state().session.answers[id];ck(ans.choice===-1&&!ans.ok&&!ans.recall,'unknown answer still graded without mastery');
 ck(resumed.quiz().includes('다음 문제'),'feedback next action remains');
 console.log('PASS '+count+' assertions including compact quiz regression');
}

// v5.12: all 51 chapters, actual reader, term dictionary, search and immutable progress.
{
 const reader=boot(seed),deep=reader.deepData;
 ck(Object.keys(deep).length===51,'all 51 beginner-first chapters loaded');
 let chars=0,sections=0,terms=0,checks=0;
 for(let id=0;id<51;id++){
  const d=deep[id],u=reader.courseAt(id);
  ck(!!u&&d.sections.length>=2&&d.terms.length>=3&&d.checks.length>=2&&d.sections.every(([h,p])=>h&&p.length>=1&&p.every(x=>x.length>45)),'expanded chapter structure '+id);
  chars+=d.sections.reduce((n,[h,p])=>n+h.length+p.join('').length,0);sections+=d.sections.length;terms+=d.terms.length;checks+=d.checks.length;
  let html=reader.unitCore(u,{openWords:false});
  ck(html.includes('확장 개념 교재')&&html.includes('현상부터 원리까지')&&html.includes('이해 확인 · 왜 그런지')&&html.includes('이제 공식으로 정리'),'expanded teaching and original formula render '+id);
  ck(reader.deepTerms(u).length>=d.terms.length,'expanded glossary merged '+id);
 }
 ck(chars>=53000&&sections>=160&&terms>=300&&checks>=145,'substantial authored expansion');
 let raw=JSON.stringify(reader.api.state());
 reader.api.open('reference',0);let html=reader.nodes.get('app').innerHTML;
 ck(html.includes('원자핵')&&html.includes('전기를 처음 배울 때')&&html.includes('원자 모형')&&html.includes('전기 신호의 전파 속도'),'physical foundations render in real reference view');
 reader.closeReference();reader.api.open('reference',9);html=reader.nodes.get('app').innerHTML;
 ck(html.includes('이상 순저항')&&html.includes('이상 축전기')&&html.includes('절연층: 전자 통과 X')&&html.includes('충전 완료')&&html.includes('저장 에너지는 남아 있음')&&html.includes('교류에서 전류가 제한된다는 것'),'reported RLC problems addressed in actual view');
 ck(reader.glossaryRows('이상').includes('理想')&&reader.glossaryRows('순저항').includes('저항'),'expanded glossary searchable');
 ck(reader.teacherData[9].checks[0].q.includes('|Z|')&&reader.teacherData[9].checks[0].a.includes('10 Ω')&&reader.teacherData[9].checks[1].a.includes('진상'),'truncated RLC checks repaired');
 reader.closeReference();ck(JSON.stringify(reader.api.state())===raw,'deep reading does not alter any learning state');
 ck(api.textbookUnits().find(u=>u.id===0).summary.includes('전기를 처음 배울 때')&&api.textbookUnits().find(u=>u.id===9).summary.includes('전기장에 에너지를 저장한다는 말'),'parent textbook search includes deep chapters');
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['a','b','c'].every(x=>read(p).includes('/cert/teacher-deep-'+x+'-v512.js')),'offline/release asset '+p);
 console.log('PASS '+count+' assertions; expanded '+chars+' chars, '+sections+' sections, '+terms+' glossary entries, '+checks+' understanding checks');
}


// v5.51: historical content assertions still apply to the exact historical spans.
 // Candidate-only assertions below check each appended span and runtime rendering separately.
const V551_INQUIRY_SPANS={"9":[9,9,7,1,1],"11":[6,7,4,1,0],"12":[7,7,5,1,1],"13":[6,7,4,1,0],"14":[6,7,4,1,2],"15":[6,7,4,1,1],"16":[8,10,6,1,1],"17":[9,14,6,1,1],"18":[8,11,6,1,1],"19":[8,11,6,1,1],"29":[10,15,6,1,1],"30":[9,15,6,1,1],"31":[10,17,6,1,1],"32":[9,18,6,1,1],"35":[8,14,6,2,2],"37":[8,16,6,1,0],"38":[8,16,6,1,0],"42":[7,16,6,1,0],"46":[7,16,6,1,0],"50":[7,16,6,1,0]};
function originalInquiry(d,id){
 const m=V551_INQUIRY_SPANS[id];if(!m)return d;
 const [ns,nt,nq,ds,dt]=m;
 ck(d.sections.length===ns+ds&&d.terms.length===nt+dt&&d.thoughts.length===nq+ds+1,'exact expanded inquiry counts '+id);
 const extra=d.thoughts.at(-1);ck(extra[0]==='추가 응용·검산','original v5.18 supplemental at end '+id);
 return {...d,sections:d.sections.slice(0,ns),terms:d.terms.slice(0,nt),thoughts:[...d.thoughts.slice(0,nq),extra]};
}
// v5.13: deeper teaching and independent transfer exercises; no grade or progress mutation.
{
 const r=boot(seed),iq=r.inquiryData;
 ck(Object.keys(iq).filter(id=>Number(id)<16).length===16&&Array.from({length:16},(_,id)=>id).every(id=>!!iq[id]),'16 complete circuit inquiry chapters');
 let chars=0,sections=0,terms=0,questions=0;
 for(let id=0;id<16;id++){
  const d=originalInquiry(iq[id],id),u=r.courseAt(id);
  ck(d.title&&d.sections.length>=6&&d.terms.length>=4&&d.thoughts.length>=4,'substantial inquiry chapter '+id);
  ck(d.sections.every(([h,p])=>h&&p.length>=2&&p.every(s=>s.length>55)),'original explanatory paragraphs '+id);
  ck(d.thoughts.every(([kind,q,a,rubric])=>kind&&q.length>8&&a.length>25&&rubric.length>10),'reasoning answer and rubric '+id);
  const h=r.unitCore(u,{openWords:true});
  ck(h.includes('원리 탐구 · 지식에서 추론까지')&&h.includes('사고력 훈련')&&h.includes('스스로 검토할 기준')&&h.includes('이제 공식으로 정리'),'guided/reference inquiry rendering '+id);
  ck(r.unitCore(u,{openWords:false}).includes('<summary>원리 탐구 · 공식 유도와 사고력 훈련</summary>'),'compact quiz help retains inquiry behind disclosure '+id);
  chars+=d.sections.reduce((n,[h,p])=>n+h.length+p.join('').length,0);sections+=d.sections.length;terms+=d.terms.length;questions+=d.thoughts.length;
 }
 ck(chars>=48000&&sections>=100&&terms>=110&&questions>=70,'substantial new material');
 ck(r.courseAt(42).id===42&&r.courseAt(50).id===50,'existing legal chapter IDs retained');
 const raw=JSON.stringify(r.api.state()),saved=r.ls.getItem('electric30-v1');
 r.api.open('reference',0);
 ck(r.nodes.get('app').innerHTML.includes('드리프트 속도')&&r.nodes.get('app').innerHTML.includes('전자의 속도와 전기 신호의 속도'),'foundational reading available');
 r.closeReference();r.api.open('reference',9);
 const h=r.nodes.get('app').innerHTML;ck(h.includes('스프링의 에너지와 비교하기')&&h.includes('주파수가 코일과 축전기 전류에 미치는 영향')&&h.includes('모범 풀이'),'RLC reasoning and simulator visible');
 ck(r.glossaryRows('드리프트').includes('표류속도'),'new glossary term indexed');
 ck(Math.abs(r.inquiryModel(4,0).marker-.5)<1e-9&&Math.abs(r.inquiryModel(4,4).marker-1/3)<1e-9&&r.inquiryModel(4,8).marker===0,'divider model open, loaded and short limit');
 ck(Math.abs(r.inquiryModel(7,90).cy-21)<1e-9&&Math.abs(r.inquiryModel(7,180).cx-103)<1e-9,'unit-circle quadrants');
 let f50=r.inquiryModel(9,50),f100=r.inquiryModel(9,100);
 ck(Math.abs(f50.il/f100.il-2)<1e-9&&Math.abs(f100.ic/f50.ic-2)<1e-9,'frequency changes L/C oppositely');
 let rc=r.inquiryModel(12,1);ck(Math.abs(rc.v-10*(1-Math.exp(-1)))<1e-9&&Math.abs(rc.v+rc.ma-10)<1e-9,'RC state and current');
 r.inquiryChange(9,100);ck(r.nodes.get('inq-result-9').textContent.includes('0.159 A')&&r.nodes.get('inq-result-9').textContent.includes('0.628 A'),'interactive readout updated');
 r.closeReference();ck(JSON.stringify(r.api.state())===raw&&r.ls.getItem('electric30-v1')===saved,'read-only inquiry and simulation preserve storage');
 ck(api.textbookUnits().find(u=>u.id===0).summary.includes('전자의 속도와 전기 신호의 속도')&&api.textbookUnits().find(u=>u.id===9).summary.includes('스프링의 에너지와 비교하기'),'parent search indexes inquiry');
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['a','b'].every(x=>read(p).includes('/cert/teacher-inquiry-'+x+'-v513.js')),'inquiry offline asset '+p);
 console.log('PASS '+count+' assertions; inquiry '+chars+' chars, '+sections+' sections, '+terms+' term explanations, '+questions+' transfer questions');
}

// v5.14: 8 electromagnetism chapters, eight offline observation models.
{
 const r=boot(seed),iq=r.inquiryData;
 ck(Object.keys(iq).filter(id=>Number(id)<24).length===24&&Array.from({length:24},(_,id)=>id).every(id=>!!iq[id]),'24 complete inquiry chapters');
 let chars=0,sections=0,terms=0,questions=0;
 for(let id=16;id<=23;id++){
  const d=originalInquiry(iq[id],id),u=r.courseAt(id);
  ck(d.title&&d.sections.length>=8&&d.terms.length>=10&&d.thoughts.length>=6,'substantial electromagnetism chapter '+id);
  ck(d.sections.every(([h,p])=>h&&p.length>=2&&p.every(s=>s.length>55)),'original explanatory paragraphs '+id);
  ck(d.thoughts.every(([kind,q,a,rubric])=>kind&&q.length>8&&a.length>25&&rubric.length>10),'reasoning and model answers '+id);
  const h=r.unitCore(u,{openWords:true});
  ck(h.includes('원리 탐구 · 지식에서 추론까지')&&h.includes('사고력 훈련')&&h.includes('스스로 검토할 기준')&&h.includes('이제 공식으로 정리'),'guided electromagnetism render '+id);
  ck(h.includes('id="inq-range-'+id+'"')&&h.includes('id="inq-result-'+id+'"'),'observation included '+id);
  ck(r.unitCore(u,{openWords:false}).includes('<summary>원리 탐구 · 공식 유도와 사고력 훈련</summary>'),'quiz explanation collapsed '+id);
  chars+=d.sections.reduce((n,[h,p])=>n+h.length+p.join('').length,0);sections+=d.sections.length;terms+=d.terms.length;questions+=d.thoughts.length;
 }
 ck(chars>=45000&&sections===72&&terms===104&&questions===58,'electromagnetism content counts');
 const raw=JSON.stringify(r.api.state()),saved=r.ls.getItem('electric30-v1');
 const near=r.inquiryModel(16,1),far=r.inquiryModel(16,2);
 ck(Math.abs(near.e/far.e-4)<1e-9&&Math.abs(near.v/far.v-2)<1e-9,'point charge inverse square and inverse distance');
 const sym=r.inquiryModel(17,4);ck(sym.sphere===1/16&&sym.line===1/4&&sym.plane===1,'three Gaussian symmetries');
 const cap1=r.inquiryModel(18,2),cap2=r.inquiryModel(18,1);
 ck(Math.abs(cap2.C/cap1.C-2)<1e-9&&Math.abs(cap2.E/cap1.E-2)<1e-9&&Math.abs(cap2.Q/cap1.Q-2)<1e-9,'plate gap at fixed voltage');
 const die=r.inquiryModel(19,2);
 ck(Math.abs(die.uv-.1)<1e-10&&Math.abs(die.uq-.025)<1e-10,'fixed V and fixed Q energy');
 ck(Math.abs(r.inquiryModel(20,60).phi-.004)<1e-10&&Math.abs(r.inquiryModel(20,90).phi)<1e-10&&Math.abs(r.inquiryModel(20,180).phi+.008)<1e-10,'flux angle and sign');
 const gap=r.inquiryModel(21,1);ck(Math.abs(gap.ratioGap-5)<1e-9&&Math.abs(gap.flux-1/6)<1e-9,'air gap series reluctance');
 ck(r.inquiryModel(22,100).emf===10&&r.inquiryModel(22,50).emf===20,'Faraday mean emf');
 const wav=r.inquiryModel(23,4);ck(Math.abs(wav.wave-wav.vac/2)<1e-10&&Math.abs(wav.v-149896229)<1e-6&&Math.abs(wav.eta-188.365156834)<1e-9,'wave speed wavelength impedance in dielectric');
 r.api.open('reference',19);r.inquiryChange(19,3);
 ck(r.nodes.get('inq-result-19').textContent.includes('0.1500 J')&&r.nodes.get('inq-result-19').textContent.includes('0.0167 J'),'dielectric slider updates contrasting energy');
 r.closeReference();r.api.open('reference',23);
 ck(r.nodes.get('app').innerHTML.includes('맥스웰 방정식 네 개를 각각 하나의 물리적 질문으로 읽기')&&r.nodes.get('app').innerHTML.includes('id="inq-range-23"'),'Maxwell chapter actual reference rendering');
 r.inquiryChange(23,9);ck(r.nodes.get('inq-result-23').textContent.includes('0.999 m'),'wavelength interactive readout');
 r.closeReference();ck(JSON.stringify(r.api.state())===raw&&r.ls.getItem('electric30-v1')===saved,'electromagnetic reference and models preserve state');
 ck(r.glossaryRows('자구').includes('자기구역')&&r.glossaryRows('포인팅 벡터').includes('전달 방향'),'new electromagnetism terms searchable');
 ck(api.textbookUnits().find(u=>u.id===17).summary.includes('대칭성이 계산을 줄이는 세 가지 예제')&&api.textbookUnits().find(u=>u.id===23).summary.includes('맥스웰 방정식 네 개를 각각 하나의 물리적 질문으로 읽기'),'parent search indexes new chapters');
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['c','d'].every(x=>read(p).includes('/cert/teacher-inquiry-'+x+'-v514.js')),'electromagnetism offline asset '+p);
 console.log('PASS '+count+' assertions; electromagnetism '+chars+' chars, '+sections+' sections, '+terms+' term explanations, '+questions+' reasoning questions');
}

// v5.15: machines inquiry and nine independent observation models.
{
 const r=boot(seed),iq=r.inquiryData;
 ck(Object.keys(iq).filter(id=>Number(id)<33).length===33&&Array.from({length:33},(_,id)=>id).every(id=>!!iq[id]),'33 complete inquiry chapters');
 let chars=0,sections=0,terms=0,questions=0;
 for(let id=24;id<=32;id++){
  const d=originalInquiry(iq[id],id),u=r.courseAt(id);
  ck(d.title&&d.sections.length>=8&&d.terms.length>=13&&d.thoughts.length===7,'substantial machine chapter '+id);
  ck(d.sections.every(([h,p])=>h&&p.length>=3&&p.every(s=>s.length>110)),'original explanatory paragraphs '+id);
  ck(d.thoughts.every(([kind,q,a,rubric])=>kind&&q.length>8&&a.length>25&&rubric.length>10),'reasoning and model answers '+id);
  const h=r.unitCore(u,{openWords:true});
  ck(h.includes('원리 탐구 · 지식에서 추론까지')&&h.includes('사고력 훈련')&&h.includes('스스로 검토할 기준')&&h.includes('이제 공식으로 정리'),'guided machine render '+id);
  ck(h.includes('id="inq-range-'+id+'"')&&h.includes('id="inq-result-'+id+'"'),'machine observation included '+id);
  ck(r.unitCore(u,{openWords:false}).includes('<summary>원리 탐구 · 공식 유도와 사고력 훈련</summary>'),'quiz explanation collapsed '+id);
  chars+=d.sections.reduce((n,[h,p])=>n+h.length+p.join('').length,0);sections+=d.sections.length;terms+=d.terms.length;questions+=d.thoughts.length;
 }
 ck(chars===49001&&sections===83&&terms===139&&questions===63,'machine textbook content counts');
 const raw=JSON.stringify(r.api.state()),saved=r.ls.getItem('electric30-v1');
 ck(r.inquiryModel(24,1500).E===300&&r.inquiryModel(24,750).E===150,'DC generator emf');
 let motor=r.inquiryModel(25,10);ck(motor.I===20&&motor.E===80&&motor.w===160&&motor.loss===400,'DC motor torque and speed');
 let tr=r.inquiryModel(26,5);ck(tr.V2===40&&tr.I2===5&&tr.I1===1&&tr.Zin===200&&tr.V1*tr.I1===tr.V2*tr.I2,'ideal transformer and reflected impedance');
 let best=r.inquiryModel(27,.5);ck(best.Pc===best.Pi&&best.eta>r.inquiryModel(27,.25).eta&&best.eta>r.inquiryModel(27,1).eta,'transformer maximum efficiency');
 let slip=r.inquiryModel(28,1746);ck(Math.abs(slip.slip-.03)<1e-9&&Math.abs(slip.f2-1.8)<1e-9,'rotor slip and frequency');
 let pg=r.inquiryModel(29,.04);ck(Math.abs(pg.Pcu-.8)<1e-9&&Math.abs(pg.Pm-19.2)<1e-9&&Math.abs(pg.Pcu+pg.Pm-pg.Pg)<1e-9,'induction motor power balance');
 let sync=r.inquiryModel(30,30);ck(Math.abs(sync.P-3000)<1e-9&&Math.abs(sync.Q-6000*(Math.sqrt(3)/2-1))<1e-9&&Math.abs(r.inquiryModel(30,90).P-6000)<1e-9,'synchronous generator power angle');
 ck(r.inquiryModel(31,.25).Vo===12&&r.inquiryModel(31,.5).Vo===24,'buck converter CCM duty');
 ck(r.inquiryModel(32,3).heat===9,'I squared heating ratio');
 r.api.open('reference',25);r.inquiryChange(25,10);
 ck(r.nodes.get('inq-result-25').textContent.includes('20.0 A')&&r.nodes.get('inq-detail-25').textContent.includes('80.0 V'),'DC motor readout');
 r.closeReference();r.api.open('reference',27);
 ck(r.nodes.get('app').innerHTML.includes('철손과 동손이 같을 때 최대효율')&&r.nodes.get('app').innerHTML.includes('id="inq-range-27"'),'transformer actual reference view');
 r.inquiryChange(27,.5);ck(r.nodes.get('inq-result-27').textContent.includes('98.425%'),'efficiency readout');
 r.closeReference();r.api.open('reference',31);
 r.inquiryChange(31,.5);ck(r.nodes.get('inq-result-31').textContent.includes('24.00 V'),'PWM model readout');
 r.closeReference();ck(JSON.stringify(r.api.state())===raw&&r.ls.getItem('electric30-v1')===saved,'machine reading and models preserve state');
 ck(r.glossaryRows('정류자').includes('접속')&&r.glossaryRows('슬립').includes('동기속도'),'new machine terms searchable');
 ck(api.textbookUnits().find(u=>u.id===25).summary.includes('토크-속도 관계를 그래프로 유도하기')&&api.textbookUnits().find(u=>u.id===32).summary.includes('피드백 제어는 무엇을 측정하고 무엇을 바꾸는가'),'parent search indexes machine inquiry');
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['e','f'].every(x=>read(p).includes('/cert/teacher-inquiry-'+x+'-v515.js')),'machine offline asset '+p);
 console.log('PASS '+count+' assertions; machine inquiry '+chars+' chars, '+sections+' sections, '+terms+' term explanations, '+questions+' reasoning questions');
}

// v5.16: power systems inquiry, conservation, grid models and nine read-only experiments.
{
 const r=boot(seed),iq=r.inquiryData;
 ck(Object.keys(iq).filter(id=>Number(id)<42).length===42&&Array.from({length:42},(_,id)=>id).every(id=>!!iq[id]),'42 complete inquiry chapters');
 let chars=0,sections=0,terms=0,questions=0;
 for(let id=33;id<=41;id++){
  const d=originalInquiry(iq[id],id),u=r.courseAt(id);
  ck(d.title&&d.sections.length===8&&d.terms.length>=14&&d.thoughts.length===7,'substantial power chapter '+id);
  ck(d.sections.every(([h,p])=>h&&p.length>=3&&p.every(s=>s.length>95)),'original explanatory paragraphs '+id);
  ck(d.thoughts.every(([kind,q,a,rubric])=>kind&&q.length>8&&a.length>25&&rubric.length>10),'reasoning and model answers '+id);
  const h=r.unitCore(u,{openWords:true});
  ck(h.includes('원리 탐구 · 지식에서 추론까지')&&h.includes('사고력 훈련')&&h.includes('스스로 검토할 기준')&&h.includes('이제 공식으로 정리'),'guided power render '+id);
  ck(h.includes('id="inq-range-'+id+'"')&&h.includes('id="inq-result-'+id+'"'),'power observation included '+id);
  ck(r.unitCore(u,{openWords:false}).includes('<summary>원리 탐구 · 공식 유도와 사고력 훈련</summary>'),'quiz explanation collapsed '+id);
  chars+=d.sections.reduce((n,[h,p])=>n+h.length+p.join('').length,0);sections+=d.sections.length;terms+=d.terms.length;questions+=d.thoughts.length;
 }
 ck(chars===41871&&sections===72&&terms===143&&questions===63,'power textbook content counts');
 const raw=JSON.stringify(r.api.state()),saved=r.ls.getItem('electric30-v1');
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 ck(close(r.inquiryModel(33,5).P,784)&&close(r.inquiryModel(33,10).P,1568),'hydro power and flow');
 const ld=r.inquiryModel(34,12);ck(ld.energy===120&&ld.mean===5&&ld.peak===10&&ld.lf===.5&&r.inquiryModel(34,24).lf===1,'constant energy and variable peak');
 const a=r.inquiryModel(35,22),b=r.inquiryModel(35,66);ck(close(a.I,3*b.I)&&close(a.loss,9*b.loss)&&close(b.ratio,1/9),'transmission voltage and inverse square loss');
 const ft=r.inquiryModel(36,.04);ck(close(ft.Vr,100/.96)&&ft.Vr>ft.Vs&&r.inquiryModel(36,0).Vr===100,'Ferranti equivalent under no load');
 const q=r.inquiryModel(37,75);ck(q.Q===0&&q.pf===1&&q.S===100&&r.inquiryModel(37,100).Q===-25&&r.inquiryModel(37,100).pf<1,'reactive compensation optimum and overcompensation');
 const fault=r.inquiryModel(38,5);ck(close(fault.Isc,fault.In*20)&&close(fault.Ssc,20)&&close(r.inquiryModel(38,10).Isc,fault.Isc/2),'symmetric fault current and impedance');
 ck(r.inquiryModel(39,60).diff===40&&r.inquiryModel(39,100).diff===0,'differential accounting only');
 ck(r.inquiryModel(40,200).I2===2.5&&r.inquiryModel(40,400).I2===5,'CT ratio');
 const wire=r.inquiryModel(41,20);ck(close(wire.dv,2.752)&&close(wire.loss,27.52)&&close(r.inquiryModel(41,40).dv,2*wire.dv),'two conductor voltage drop');
 r.api.open('reference',35);r.inquiryChange(35,66);
 ck(r.nodes.get('inq-result-35').textContent.includes('97.20 A')&&r.nodes.get('inq-detail-35').textContent.includes('11.11%'),'transmission readout');
 r.closeReference();r.api.open('reference',37);r.inquiryChange(37,75);
 ck(r.nodes.get('inq-result-37').textContent.includes('역률 1.0000'),'compensation readout');
 r.inquiryChange(37,100);ck(r.nodes.get('inq-detail-37').textContent.includes('과보상'),'overcompensation readout');
 r.closeReference();r.api.open('reference',41);
 ck(r.nodes.get('app').innerHTML.includes('전압강하 식을 직접 유도한다')&&r.nodes.get('app').innerHTML.includes('id="inq-range-41"'),'wiring chapter actual reference rendering');
 r.inquiryChange(41,20);ck(r.nodes.get('inq-result-41').textContent.includes('2.752 V')&&r.nodes.get('inq-result-41').textContent.includes('27.52 W'),'wiring readout');
 r.closeReference();ck(JSON.stringify(r.api.state())===raw&&r.ls.getItem('electric30-v1')===saved,'power reading and models preserve state');
 ck(r.glossaryRows('부하지속곡선').includes('크기 순서')&&r.glossaryRows('퍼유닛').includes('무차원'),'power glossary searchable');
 ck(api.textbookUnits().find(u=>u.id===36).summary.includes('페란티 효과는 전기장과 자기장 에너지의 결합')&&api.textbookUnits().find(u=>u.id===39).summary.includes('차동 보호는 전하 보존'),'parent search indexes power inquiry');
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['g','h'].every(x=>read(p).includes('/cert/teacher-inquiry-'+x+'-v516.js')),'power offline asset '+p);
 console.log('PASS '+count+' assertions; power inquiry '+chars+' chars, '+sections+' sections, '+terms+' term explanations, '+questions+' reasoning questions');
}

// v5.17: all 51 chapters, standards inquiry, legal provenance and nine non-operational observation models.
{
 const r=boot(seed),iq=r.inquiryData;
 ck(Object.keys(iq).length===51&&Array.from({length:51},(_,id)=>id).every(id=>!!iq[id]),'51 complete inquiry chapters');
 let chars=0,sections=0,terms=0,questions=0;
 for(let id=42;id<=50;id++){
  const d=originalInquiry(iq[id],id),u=r.courseAt(id);
  ck(d.title&&d.sections.length===7&&d.terms.length>=15&&d.thoughts.length===7,'substantial standards chapter '+id);
  ck(d.sections.every(([h,p])=>h&&p.length>=3&&p.every(s=>s.length>90)),'original explanatory paragraphs '+id);
  ck(d.thoughts.every(([kind,q,a,rubric])=>kind&&q.length>8&&a.length>25&&rubric.length>10),'reasoning and model answers '+id);
  const h=r.unitCore(u,{openWords:true});
  ck(h.includes('원리 탐구 · 지식에서 추론까지')&&h.includes('사고력 훈련')&&h.includes('스스로 검토할 기준')&&h.includes('이제 공식으로 정리'),'guided standards render '+id);
  ck(h.includes('id="inq-range-'+id+'"')&&h.includes('id="inq-result-'+id+'"'),'standards observation included '+id);
  ck(h.includes('규정 확인 상태 · 2026.12.07')&&h.includes('전체 대조는 미완료')&&h.includes('2100000270772'),'legal provenance notice and official link '+id);
  ck(r.unitCore(u,{openWords:false}).includes('<summary>원리 탐구 · 공식 유도와 사고력 훈련</summary>'),'quiz explanation collapsed '+id);
  chars+=d.sections.reduce((n,[h,p])=>n+h.length+p.join('').length,0);sections+=d.sections.length;terms+=d.terms.length;questions+=d.thoughts.length;
 }
 ck(chars===36435&&sections===63&&terms===148&&questions===63,'standards textbook content counts');
 const raw=JSON.stringify(r.api.state()),saved=r.ls.getItem('electric30-v1');
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 ck([0,1,2,3,4,5,6,7].map(x=>r.inquiryModel(42,x).group).join(',')==='저압,고압,저압,고압,고압,고압,특고압,특고압','AC DC legal classification inclusive boundaries');
 ck(r.inquiryModel(43,10).inNeutral===0&&r.inquiryModel(43,6).inNeutral===4,'neutral phasor imbalance');
 ck(close(r.inquiryModel(44,15).back,9.985)&&r.inquiryModel(44,15).diff===15,'residual current accounting');
 ck(r.inquiryModel(45,2).Iu===50&&r.inquiryModel(45,10).Iu===10,'abstract resistance inverse current');
 ck(close(r.inquiryModel(46,1).fraction,1-Math.exp(-1))&&r.inquiryModel(46,0).fraction===0,'normalized thermal response');
 ck(r.inquiryModel(47,4).area===2&&r.inquiryModel(47,.25).area===.5,'relative adiabatic model');
 ck(r.inquiryModel(48,.5).field===2&&r.inquiryModel(48,2).field===.5,'normalized uniform field');
 ck(r.inquiryModel(49,3).net===2&&r.inquiryModel(49,5).net===0&&r.inquiryModel(49,8).net===-3,'distributed source power accounting');
 const charge=r.inquiryModel(50,2);ck(charge.input===10&&charge.stored===9&&charge.loss===1,'charge energy balance');
 r.api.open('reference',42);r.inquiryChange(42,2);
 ck(r.nodes.get('inq-result-42').textContent.includes('저압')&&r.nodes.get('inq-value-42').textContent.includes('DC 1500 V'),'classification readout');
 r.inquiryChange(42,3);ck(r.nodes.get('inq-result-42').textContent.includes('고압'),'DC upper boundary readout');
 r.closeReference();r.api.open('reference',46);r.inquiryChange(46,1);
 ck(r.nodes.get('inq-result-46').textContent.includes('63.2%'),'thermal response readout');
 r.closeReference();r.api.open('reference',50);r.inquiryChange(50,2);
 ck(r.nodes.get('app').innerHTML.includes('전기 필기 전체를 연결하여 설명할 수 있는가')&&r.nodes.get('app').innerHTML.includes('규정 확인 상태'),'final chapter actual reference render');
 ck(r.nodes.get('inq-result-50').textContent.includes('10.00 kWh')&&r.nodes.get('inq-result-50').textContent.includes('9.00 kWh'),'charging energy readout');
 r.closeReference();ck(JSON.stringify(r.api.state())===raw&&r.ls.getItem('electric30-v1')===saved,'standards reading and models preserve state');
 ck(r.glossaryRows('열시정수').includes('시간')&&r.glossaryRows('경과조치').includes('규정'),'standards glossary searchable');
 ck(api.textbookUnits().find(u=>u.id===42).summary.includes('규정을 읽을 때 날짜와 개정번호')&&api.textbookUnits().find(u=>u.id===50).summary.includes('전기 필기 전체를 연결하여 설명할 수 있는가'),'parent search indexes standards inquiry');
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(['i','j'].every(x=>read(p).includes('/cert/teacher-inquiry-'+x+'-v517.js')),'standards offline asset '+p);
 console.log('PASS '+count+' assertions; standards inquiry '+chars+' chars, '+sections+' sections, '+terms+' term explanations, '+questions+' reasoning questions');
}

// v5.18: read-only supplemental reasoning; all 105 units retain their existing identifiers.
{
 const r=boot(seed),rows=Object.entries(r.inquiryData);
 ck(rows.length===51&&rows.reduce((n,[,d])=>n+d.thoughts.length,0)===357,'all 336 historical plus 21 candidate electric reasoning exercises');
 for(const [id,d] of rows){ck(d.thoughts.filter(x=>x[0]==='추가 응용·검산').length===1,'one supplemental exercise '+id);ck(r.unitCore(r.courseAt(Number(id)),{openWords:true}).includes('추가 응용·검산'),'supplemental exercise renders '+id);}
 const w2={}; for(const p of ['teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js'])new Function('window',read('cert/'+p))(w2);
 const groups=[w2.CERT_PRACTICAL_TEACHER,w2.CERT_SAFETY_TEACHER,w2.CERT_FIRE_TEACHER];
 ck(groups.map(g=>Object.keys(g.units).length).join(',')==='16,20,18','all 54 expanded cross-course units');
 for(const g of groups)for(const [id,u] of Object.entries(g.units)){const before=JSON.stringify(u);ck(u.sections.filter(s=>s.title.startsWith('원리 탐구 — ')).length===1&&u.examples.filter(e=>e.title.startsWith('자체 응용 예제 — ')).length===1,'one authored expansion '+id);const html=w2.CERT_PRACTICAL_VIEW.lesson({id});ck(html.includes('원리 탐구 — ')&&html.includes('자체 응용 예제 — ')&&JSON.stringify(u)===before,'visible read-only expansion '+id);}
 for(const p of ['cert/index.html','elec/index.html','cert/service-worker.js','elec/service-worker.js'])ck(read(p).includes('/cert/teacher-extra-v518.js'),'supplemental offline asset '+p);
 console.log('PASS '+count+' assertions; v5.18 cross-course depth and supplemental exercises');
}

// v5.19: practical textbook glossary, detailed sections and independent reasoning.
{
 const w3={};for(const p of ['teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js'])new Function('window',read('cert/'+p))(w3);
 const d=w3.CERT_PRACTICAL_TEACHER,view=w3.CERT_PRACTICAL_VIEW;
 ck(Object.keys(d.units).length===16,'all original practical unit IDs');
 let sections=0,terms=0,thoughts=0,examples=0;
 for(const [id,u] of Object.entries(d.units)){
  const before=JSON.stringify(u),deep=u.sections.filter(s=>s.title.startsWith('심층 탐구 — '));
  ck(deep.length===4&&deep.every(s=>s.paragraphs.length===2&&s.paragraphs.every(p=>p.length>=90)), 'substantial practical explanations '+id);
  ck(u.deepTerms.length===6&&u.deepTerms.every(([t,d])=>t.length>0&&d.length>=15),'six glossary entries '+id);
  ck(u.deepThoughts.length===2&&u.deepThoughts.every(([k,q,a,r])=>k&&q.length>10&&a.length>25&&r.length>10),'two open reasoning tasks '+id);
  ck(u.examples.filter(e=>e.title.startsWith('심층 종합 예제 — ')).length===1,'new worked example '+id);
  for(const mode of ['read','reference']){const h=view.lesson({id},mode);ck(h.includes('practical-glossary')&&h.includes('practical-inquiry')&&h.includes('스스로 검토할 기준')&&h.includes('심층 종합 예제'),'visible reading content '+id+mode);}
  ck(!view.lesson({id},'help').includes('practical-inquiry'),'quiz help excludes reasoning answers '+id);
  const search=view.searchCourses([{id:d.courseId,units:[{id,concept:'baseline'}]}]);ck(search[0].units[0].concept.includes(u.deepTerms[0][1])&&search[0].units[0].concept.includes(u.deepThoughts[0][3]),'search terms and criteria '+id);
  ck(JSON.stringify(u)===before,'no textbook mutation '+id);
  sections+=deep.length;terms+=u.deepTerms.length;thoughts+=u.deepThoughts.length;examples+=u.examples.filter(e=>e.title.startsWith('심층 종합 예제 — ')).length;
 }
 ck(sections===64&&terms===96&&thoughts===32&&examples===16,'practical depth totals');
 console.log('PASS '+count+' assertions; v5.19 practical depth');
}

// v5.21: every existing cross-course unit has substantive reading, terms, examples and reasoning.
{
 const w4={};for(const p of ['teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js'])new Function('window',read('cert/'+p))(w4);
 const view=w4.CERT_PRACTICAL_VIEW,groups=[w4.CERT_PRACTICAL_TEACHER,w4.CERT_SAFETY_TEACHER,w4.CERT_FIRE_TEACHER];
 ck(groups.map(g=>Object.keys(g.units).length).join(',')==='16,20,18','54 original unit IDs retained');
 let sections=0,terms=0,thoughts=0,examples=0;
 for(const g of groups)for(const [id,u] of Object.entries(g.units)){
  const before=JSON.stringify(u),deep=u.sections.filter(s=>s.title.startsWith('심층 탐구 — ')),ex=u.examples.filter(e=>e.title.startsWith('심층 종합 예제 — '));
  ck(deep.length===4&&deep.every(s=>s.paragraphs.length===2&&s.paragraphs.every(p=>p.length>=90)),'four detailed sections '+id);
  ck(u.deepTerms.length===6&&u.deepTerms.every(([t,d])=>t.length>0&&d.length>=15),'six definitions '+id);
  ck(u.deepThoughts.length===2&&u.deepThoughts.every(([k,q,a,r])=>k&&q.length>10&&a.length>25&&r.length>10),'two reasoned tasks '+id);
  ck(ex.length===1&&ex[0].steps.length>=3,'worked example '+id);
  for(const mode of ['read','reference','help']){const h=view.lesson({id},mode);ck(h.includes('practical-glossary')&&h.includes('심층 종합 예제'),'visible textbook '+id+mode);ck(h.includes('practical-inquiry')===(mode!=='help'),'appropriate reasoning visibility '+id+mode);}
  const result=view.searchCourses([{id:g.courseId,units:[{id,concept:'baseline'}]}]);
  ck(result[0].units[0].concept.includes(u.deepTerms[0][1])&&result[0].units[0].concept.includes(u.deepThoughts[0][3]),'indexed expansion '+id);
  ck(JSON.stringify(u)===before,'read-only unit '+id);
  sections+=deep.length;terms+=u.deepTerms.length;thoughts+=u.deepThoughts.length;examples+=ex.length;
 }
 ck(sections===216&&terms===324&&thoughts===108&&examples===54,'54 deep unit totals');
 ck(Object.keys(boot(seed).inquiryData).length===51,'51 electrical theory inquiry units retained');
 console.log('PASS '+count+' assertions; v5.21 all 105 curriculum units');
}

// v5.22 scope-gap supplements preserve previous textbook objects and remain searchable.
{
 const w5={};for(const p of ['teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js'])new Function('window',read('cert/'+p))(w5);
 const view=w5.CERT_PRACTICAL_VIEW,expected=['ep02','ep03','ep08','ep12','ep14','ep16','sa01','sa04','sa05','sa07','sa10','sa14','fi02','fi05','fi08','fi09','fi12','fi17'],found=[];
 for(const group of [w5.CERT_PRACTICAL_TEACHER,w5.CERT_SAFETY_TEACHER,w5.CERT_FIRE_TEACHER])for(const [id,u] of Object.entries(group.units)){
  const d=u.sections.filter(s=>s.title.startsWith('범위 보강 — ')),e=u.examples.filter(x=>x.title.startsWith('범위 보강 예제 — '));if(!d.length)continue;
  found.push(id);const raw=JSON.stringify(u);ck(d.length===1&&d[0].paragraphs.length===2&&d[0].paragraphs.every(p=>p.length>=90)&&e.length===1&&e[0].steps.length===3,'scope reading '+id);
  ck(view.lesson({id},'reference').includes('범위 보강 예제')&&view.lesson({id},'read').includes(d[0].title),'scope example render '+id);
  ck(view.searchCourses([{id:group.courseId,units:[{id,concept:'baseline'}]}])[0].units[0].concept.includes(d[0].title),'scope supplement indexed '+id);
  ck(JSON.stringify(u)===raw,'scope lesson readonly '+id);
 }
 ck(found.sort().join(',')===expected.sort().join(','),'18 targeted scope supplements');
 console.log('PASS '+count+' assertions; v5.22 coverage supplements');
}


// v5.36 — four explicit physical bridges in original deep lessons.
{const d={};for(const p of ['teacher-deep-a-v512.js','teacher-deep-b-v512.js','teacher-deep-c-v512.js'])new Function('window',read('cert/'+p))(d);const units=Object.assign({},d.CERT_DEEP_A,d.CERT_DEEP_B,d.CERT_DEEP_C);for(const id of [9,18,19,22])ck(units[id].sections[0][1][0].startsWith('입문 연결 — '),'beginner bridge '+id);console.log('PASS '+count+' assertions; v5.36 beginner foundations')}

// v5.37: scope links enumerate the unchanged curriculum, supplemental examples are read-only.
{
 const src=read('cert/app.js'), extract=(name,next)=>JSON.parse(src.slice(src.indexOf('const '+name+'=')+('const '+name+'=').length,src.indexOf(next,src.indexOf('const '+name+'='))).trim().replace(/;$/,''));
 const guide=extract('COVERAGE_GUIDE','// v5.37:'), rows=extract('SCOPE_V537','function scopeV537Panel');
 const w6={};new Function('window',read('cert/courses.js'))(w6);new Function('window',read('cert/electric-catalog.js'))(w6);
 const expected={'elec-theory':w6.CERT_ELECTRIC.units.map(u=>u.id),...Object.fromEntries(w6.CERT_COURSES.map(c=>[c.id,c.units.map(u=>u.id)]))};
 ck(guide.length===4&&rows.length===20,'scope groups and supplements');
 for(const g of guide){
  const linked=new Set(g.rows.flatMap(r=>r[1]).filter(id=>g.id==='elec-theory'?typeof id==='number':typeof id==='string'));
  ck(expected[g.id].length===linked.size&&expected[g.id].every(id=>linked.has(id)),'all existing units linked '+g.id);
  const supplements=rows.filter(r=>r[0]===g.id);
  ck(supplements.length===5&&new Set(supplements.map(r=>r[1])).size===5,'five distinct supplement units '+g.id);
  for(const row of supplements)ck(row.length===7&&linked.has(row[1])&&row.slice(2).every(s=>typeof s==='string'&&s.length>=8),'valid scope lesson '+row[1]);
 }
 const render=src.slice(src.indexOf('function scopeV537Panel'),src.indexOf('function coveragePanel'));
 const panel=new Function('esc','btn','const SCOPE_V537='+JSON.stringify(rows)+';'+render+';return scopeV537Panel;')(s=>String(s),()=>'<button>관련 정규 단원</button>');
 for(const g of guide){const html=panel(g.id);ck((html.match(/혼자 풀기:/g)||[]).length===5&&(html.match(/풀이와 검산/g)||[]).length===5&&html.includes('진도·점수에 영향을 주지 않습니다.'),'visible read-only supplemental exercise '+g.id);}
 ck(panel('unknown')===''&&src.includes('+scopeV537Panel(g.id)')&&!/localStorage|saveState|state\./.test(render),'scope renderer isolated from progress');
 console.log('PASS '+count+' assertions; v5.37 full curriculum link audit and 20 supplementary exercises');
}

// v5.51 appended content is tested independently of original historical spans.
{
 const r=boot(seed),raw=JSON.stringify(r.api.state()),saved=r.ls.getItem('electric30-v1');
 let added=0;
 for(const [id,m] of Object.entries(V551_INQUIRY_SPANS)){
  const d=r.inquiryData[id],[ns,nt,nq,ds,dt]=m,html=r.unitCore(r.courseAt(Number(id)),{openWords:true});
  ck(d.sections.length===ns+ds&&d.terms.length===nt+dt&&d.thoughts.length===nq+ds+1,'candidate counts '+id);
  for(const [h,p] of d.sections.slice(ns)){ck(h&&p.length>=2&&p.every(x=>x.length>45),'candidate explanation '+id);ck(html.includes(h),'candidate visible '+id);added++;}
  for(const [kind,q,a,rubric] of d.thoughts.slice(nq,nq+ds))ck(kind&&q.length>8&&a.length>15&&rubric.length>10,'candidate reasoning '+id);
 }
 ck(added===21&&JSON.stringify(r.api.state())===raw&&r.ls.getItem('electric30-v1')===saved,'candidate reading remains read-only');
 const w={};for(const p of ['teacher-practical-v58.js','teacher-safety-v58.js','teacher-fire-v58.js','textbook-view-v58.js'])new Function('window',read('cert/'+p))(w);
 let n=0;
 for(const [id,u] of Object.entries(w.CERT_PRACTICAL_TEACHER.units)){
  const raw=JSON.stringify(u),html=w.CERT_PRACTICAL_VIEW.lesson({id},'reference');
  for(const x of u.sections.filter(s=>s.title.startsWith('추가 실전 — '))){ck(x.paragraphs.length>=2&&html.includes(x.title),'practical candidate visible '+id);n++;}
  ck(JSON.stringify(u)===raw,'practical candidate readonly '+id);
 }
 ck(n===13,'13 practical candidate sections');
 console.log('PASS '+count+' assertions; candidate textbook rendering and preservation');
}
