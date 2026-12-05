// Run: node cert/assistant.test.cjs
const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
let count=0;function ck(ok,msg){if(!ok)throw Error(msg);count++}
const date='2026-12-06',ts=new Date(date+'T12:00:00').getTime();
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[ts]))}static now(){return ts}}
function storage(seed){const map=new Map();if(seed)map.set('electric30-v1',JSON.stringify(seed));return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
const elecDoc=read('elec/index.html'),scripts=[...elecDoc.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)],data=scripts[0][2],engine=scripts[1][2];
function boot(seed){
 const ls=storage(seed),nodes=new Map(),events=[];
 const el=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:id==='data'?data:'',dataset:{},style:{},addEventListener(){},classList:{toggle(){}}});return nodes.get(id)};
 const doc={getElementById:el,documentElement:el('html'),querySelector:el,body:{insertBefore(){}},addEventListener(){}};
 const win={parent:{postMessage(e){events.push(e)}},scrollTo(){},addEventListener(){}};
 const api=new Function('window','document','location','navigator','localStorage','matchMedia','setInterval','setTimeout','clearTimeout','Date','alert','confirm',engine+'\nreturn {api:window.CertElectric,getGuide,makeSteps,validState,tab:()=>tab,pastDay:()=>pastDay,bank:B,past:PAST_SETS};')(win,doc,{pathname:'/cert/electric.html',origin:'https://jeojeomchu.xyz',protocol:'https:'},{},ls,()=>({matches:false}),()=>0,()=>0,()=>{},FixedDate,()=>{},()=>true);
 return {...api,ls,nodes,events};
}
const fresh=boot();ck(fresh.api.state().day===1,'initial day');ck(fresh.bank.length===568&&fresh.past.length===55,'canonical question counts');
const seed=fresh.api.state();seed.day=2;seed.done=[1,2];seed.lastCompletedDate=date;seed.guides={};
for(let d=1;d<=2;d++){let steps=fresh.makeSteps(d);seed.guides[d]={day:d,curriculum:4,steps,index:steps.length,phase:0,results:[],used:[],completed:date,courseAnswer:null,courseReveal:false}}
seed.mastery=Object.fromEntries(Array.from({length:7},(_,i)=>[i,{pct:100,at:ts,attempt:1}]));
seed.pastOffline={version:1,results:{},drafts:{}};ck(fresh.validState(seed),'valid day2 fixture');
let e=boot(seed);ck(e.api.state().done.length===2&&!e.api.status().blocked,'preserve completion');e.api.open('pastDay',1);ck(e.tab()==='past'&&e.pastDay()===1,'open exact practice');ck(e.api.state().done.length===2,'no reset in practice');e.api.open('assistant');ck(e.tab()==='past'&&e.pastDay()===1,'pending past practice');
const w={addEventListener(){}};for(const p of ['cert/electric-catalog.js','cert/roadmap.js','cert/courses.js'])new Function('window',read(p))(w);
const source=read('cert/app.js');new Function(source);new Function(read('cert/service-worker.js'));
const cut=source.indexOf("$('theme').addEventListener('click',setTheme);");ck(cut>0,'test hook');
const ls=storage(),api=new Function('window','localStorage','document','location','navigator','Date',source.slice(0,cut)+'\nreturn {assistantAction,assistantEvidence,assistantTrend,todayPage,scheduledUnits,goalPriority,recordsPage,actualStudyBands,getState:()=>state,elecSummary};')(w,ls,{getElementById:()=>null},{},{},FixedDate);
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
ck(read('cert/index.html').includes('v5.2')&&read('cert/service-worker.js').includes('cert-studio-v52'),'release cache');
console.log('PASS '+count+' assistant and embedded-engine assertions');
