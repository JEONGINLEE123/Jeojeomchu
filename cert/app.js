'use strict';
const RD=window.CERT_ROADMAP,CS=window.CERT_COURSES,EC=window.CERT_ELECTRIC,KNOW=window.CERT_KNOWLEDGE||null,AD=window.CERT_ADAPTIVE||null,WR=window.CERT_WRITTEN||null;
const PRACTICAL_VIEW=window.CERT_PRACTICAL_VIEW||null;
const P59=window.CERT_PRACTICE_V59||null;
const QUALITY=window.CERT_QUALITY_V545||null;
const TEACHER=Object.assign({},window.CERT_TEACHER_A||{},window.CERT_TEACHER_B||{},window.CERT_TEACHER_C||{},window.CERT_TEACHER_D||{});
const DEEP=Object.assign({},window.CERT_DEEP_A||{},window.CERT_DEEP_B||{},window.CERT_DEEP_C||{});
const INQUIRY=Object.assign({},window.CERT_INQUIRY_A||{},window.CERT_INQUIRY_B||{},window.CERT_INQUIRY_C||{},window.CERT_INQUIRY_D||{},window.CERT_INQUIRY_E||{},window.CERT_INQUIRY_F||{},window.CERT_INQUIRY_G||{},window.CERT_INQUIRY_H||{},window.CERT_INQUIRY_I||{},window.CERT_INQUIRY_J||{});
const CERT_KEY='cert-studio-v1',ELEC_KEY='electric30-v1',RESTORE_KEY='cert-studio-v1-restore-journal',DAY_MS=86400000,OFFSETS=[1,3,7,14,21,30],$=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const nowDay=()=>fmt(new Date());
const datePlus=(s,n)=>{let d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return fmt(d)};
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&fmt(new Date(s+'T12:00:00'))===s;
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DAY_MS);
const shortDate=s=>s?Number(s.slice(5,7))+'/'+Number(s.slice(8,10)):'미정';
const rangeLabel=(a,b)=>a===b?shortDate(a):shortDate(a)+'~'+shortDate(b);
const unitById=new Map(CS.flatMap(c=>c.units.map(u=>[u.id,{...u,course:c.id}])));
const courseById=new Map(CS.map(c=>[c.id,c]));
const courseFor={elec:'elec-practical',safety:'safety-core',fire:'fire-core'};
const examStatus={planned:'예정',registered:'접수 완료',passed:'합격',failed:'불합격',deferred:'이월'};
const eventLabels={wreg:'필기 접수',written:'필기시험',wresult:'필기 발표',docs:'자격 서류',preg:'실기 접수',practical:'실기시험',result:'최종 발표'};
const eventShort={wreg:'필기접수',written:'필기',wresult:'필기발표',docs:'서류',preg:'실기접수',practical:'실기',result:'최종발표'};
const futureLabels={2027:'산업기사 3종 · 기술 기초',2028:'전기기사 · 자격 및 경력 확인',2029:'공조냉동 · 냉각·설계',2030:'에너지관리 · 열설비',2031:'건축설비 또는 직무 심화'};
function freshState(){return {v:1,targets:{},custom:[],checks:{},units:{},session:null,study:{},off:{},prefs:{work:90,rest:180,theme:'auto'},attempts:[],examScores:[],updatedAt:0}}
let state=freshState(),storageOK=true,blocked=false,notice='',view='today',activeCourse=null,activeCourseStage=null,activeGoal=null,roadYear=2027,calYear=2027,calMonth=1,selectedDate='2027-01-18',filterGoal='all',showHelp=false,showWriteAnswer=false;
function stateValid(x){
 if(!x||x.v!==1||!x.targets||!Array.isArray(x.custom)||!x.checks||!x.units||!x.study||!x.off||!x.prefs||!Array.isArray(x.attempts)||!Array.isArray(x.examScores))return false;
 if(![x.prefs.work,x.prefs.rest].every(n=>Number.isInteger(n)&&n>=15&&n<=480)||!['auto','light','dark'].includes(x.prefs.theme))return false;
 if(x.custom.length>40||x.custom.some(g=>!g||!/^custom-[0-9]+$/.test(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name.length>80||!Number.isInteger(g.year)||g.year<2027||g.year>2035))return false;
 let ids=new Set([...RD.goals,...x.custom].map(g=>g.id));
 if(Object.entries(x.targets).some(([id,t])=>!ids.has(id)||!t||!Number.isInteger(t.year)||t.year<2027||t.year>2035||t.round!==null&&![1,2,3].includes(t.round)||!Object.hasOwn(examStatus,t.written)||!Object.hasOwn(examStatus,t.practical)||!['unknown','confirmed','no'].includes(t.elig)||['writtenDate','practicalDate','workDate'].some(k=>t[k]&&!validDate(t[k]))))return false;
 for(let [id,u] of Object.entries(x.units)){if(!unitById.has(id)||!u||typeof u.mastered!=='boolean'||!Number.isInteger(u.attempts)||u.attempts<1||!Array.isArray(u.reviews)||u.reviews.length>6||u.reviews.some(d=>!validDate(d))||!validDate(u.firstDate)||!validDate(u.lastDate)||!validDate(u.due)||!Number.isInteger(u.correct)||u.correct<0||u.correct>2)return false}
 if(x.practiceV59!==undefined&&practiceReady()&&!P59.valid(x.practiceV59))return false;
 if(x.assistantV531!==undefined&&(!x.assistantV531||!validDate(x.assistantV531.day)||!['started','deferred'].includes(x.assistantV531.choice)||x.assistantV531.result!==null&&(!Number.isSafeInteger(x.assistantV531.result)||x.assistantV531.result<1||x.assistantV531.result>1000000000)))return false;
 if(AD&&Object.values(x.units).some(r=>r.adaptive!==undefined&&!AD.valid(r.adaptive)))return false;
 if(WR&&Object.entries(x.units).some(([id,r])=>!validWrittenRecord(id,r)))return false;
 if(WR&&Array.isArray(x.learningLog)&&x.learningLog.some(r=>r?.writtenAssessment!==undefined&&!validWrittenRecord(r.uid,r)))return false;
 if(Object.entries(x.study).some(([d,n])=>!validDate(d)||!Number.isInteger(n)||n<0||n>1440))return false;
 if(x.unavailable!==undefined&&(!x.unavailable||typeof x.unavailable!=='object'||Array.isArray(x.unavailable)||Object.entries(x.unavailable).some(([d,v])=>!validDate(d)||v!==true)))return false;
 if(Object.values(x.targets).some(t=>t.docsState!==undefined&&!['unknown','submitted','notRequired'].includes(t.docsState)))return false;
 let sessions=[...(x.session?[x.session]:[]),...Object.values(x.pausedSessions||{})];if(x.pausedSessions!==undefined&&(!x.pausedSessions||typeof x.pausedSessions!=='object'||Array.isArray(x.pausedSessions)||Object.entries(x.pausedSessions).some(([id,s])=>!s||s.uid!==id)))return false;
 for(let s of sessions){let u=unitById.get(s.uid);if(!u||!['read','quiz','write','review'].includes(s.phase)||!Number.isInteger(s.index)||s.index<0||s.index>u.quiz.length||!s.answers||typeof s.helped!=='boolean'||s.choice!==null&&(!Number.isInteger(s.choice)||s.choice<0||s.choice>3)||Object.entries(s.answers).some(([k,a])=>!u.quiz.some(q=>q.id===k)||!a||!Number.isInteger(a.choice)||a.choice< -1||a.choice>3||typeof a.helped!=='boolean')||!validWrittenSession(s,u))return false}
 return true
}
try{let raw=localStorage.getItem(CERT_KEY);if(raw){let s=JSON.parse(raw);if(!stateValid(s))throw Error('invalid state');state=s}}catch(e){blocked=true;storageOK=false;notice='기존 기록의 형식을 읽지 못했습니다. 원본을 덮어쓰지 않습니다. 기록 메뉴에서 JSON 백업을 복원하세요.'}
let observedCertRaw=null,failedCandidateRaw=null;try{observedCertRaw=localStorage.getItem(CERT_KEY);if(localStorage.getItem(RESTORE_KEY)){blocked=true;storageOK=false;notice='중단된 복원이 있습니다. 기록 메뉴에서 복원 직전 상태를 복구하세요.'}}catch{}
function save(){
 if(blocked||pendingRestore)return false;
 try{
  if(localStorage.getItem(RESTORE_KEY)){blocked=true;storageOK=false;notice='중단된 복원을 먼저 복구하세요.';return false}
  if(localStorage.getItem(CERT_KEY)!==observedCertRaw){try{localStorage.setItem(CERT_KEY+'-conflict',JSON.stringify(state))}catch{}
   blocked=true;storageOK=false;notice='다른 탭에서 기록을 변경했습니다. 덮어쓰지 않았습니다. 최신 앱을 새로고침하거나 기록 메뉴의 복구 기능을 사용하세요.';return false}
  state.updatedAt=Date.now();let raw=JSON.stringify(state);localStorage.setItem(CERT_KEY,raw);observedCertRaw=raw;storageOK=true;scheduleCertSync();return true
 }catch(e){storageOK=false;notice='이 기기의 저장 공간을 확인하세요. 전체 기록을 파일로 저장할 수 있습니다.';return false}
}
function goals(){return [...RD.goals,...state.custom]}
function goal(id){return goals().find(g=>g.id===id)}
function target(id){let g=goal(id);if(!g)return null;return state.targets[id]||{year:g.year,round:g.round??null,elig:'unknown',written:'planned',practical:'planned',writtenDate:'',practicalDate:'',workDate:'',memo:''}}
function updateTarget(id,patch){let t={...target(id),...patch};state.targets[id]=t;save()}
let lastElectricRaw=undefined,cachedElectric=null;
function readElec(){try{let raw=localStorage.getItem(ELEC_KEY);if(raw===lastElectricRaw)return cachedElectric;lastElectricRaw=raw;let x=JSON.parse(raw||'null');cachedElectric=x&&x.v===1&&Array.isArray(x.done)&&Array.isArray(x.history)&&x.records?x:null;return cachedElectric}catch{cachedElectric=null;return null}}
const ELECTRIC_UNITS=new Map(EC.units.map(u=>[u.id,u]));
const TRANSFER_GROUPS=[['ep01','fi05'],['ep02','ep06','ep08'],['ep09','sa09','sa10','fi07'],['ep10','fi07','fi15'],['ep12','sa09'],['ep14','fi06','fi14'],['ep16','fi05','fi13','fi16'],['sa12','fi01','fi03'],['sa16','fi08'],['fi13','fi16'],['fi09','fi11','fi14','fi17','fi18']];
function electricReviewTasks(x=readElec(),day=nowDay(),now=Date.now(),includeMilestones=false){
 let out=[];for(let [key,m] of Object.entries(x?.memory?.units||{})){
 let u=ELECTRIC_UNITS.get(Number(key));if(!u||!m?.practiceSeen||!validDate(m.learnedOn)||!Array.isArray(m.initial)||!Array.isArray(m.reviews))continue;
 if(AD){
  const t=AD.memoryTask(m,day,now),entry=z=>({...z,taskKind:z.kind,kind:'electric',id:u.id,title:u.title,course:'전기 필기'});
  if(t){out.push(entry(t));if(includeMilestones&&t.kind==='reinforce'){let base=AD.baseMemory(m,day,now);if(base)out.push(entry({...base,available:false}))}}continue
 }
 let stage=m.initial.length<3?0:m.reviews.length+1,previous=m.reviews.at(-1)?.date||m.initial.at(-1)?.date||m.learnedOn,date,label;
 if(stage===0){date=m.learnedOn;label='첫 인출 '+m.initial.length+'/3'}
 else if(stage<=6){let anchor=datePlus(m.learnedOn,OFFSETS[stage-1]),space=datePlus(previous,1);date=anchor>space?anchor:space;label='+'+OFFSETS[stage-1]+'일 복습'}
 else{stage=7;date=datePlus(m.maintenanceOn||previous,30);label='유지 복습'}
 if(validDate(m.retryDay)&&m.retryDay>date)date=m.retryDay;
 out.push({kind:'electric',id:u.id,title:u.title,course:'전기 필기',date,label,stage,available:date<=day&&(!m.retryAt||m.retryAt<=now)})
 }return out.sort((a,b)=>AD?AD.sortMemory(a,b,day):a.date.localeCompare(b.date)||a.id-b.id)
}
function elecSummary(){
 let x=readElec();if(!x)return null;let mastery=x.mastery||{},unresolved=Object.values(x.unresolved||{}),external=Array.isArray(x.external)?x.external:[];
 let streak=0;for(let i=external.length-1;i>=0;i--){let r=external[i],scores=r.scores;if(r.course===4&&r.timed&&r.unseen&&Array.isArray(scores)&&scores.length===5&&scores.reduce((a,b)=>a+b,0)/5>=75&&Math.min(...scores)>=55)streak++;else break}
 let mastered=EC.units.filter(u=>mastery[u.id]?.pct>=75&&!unresolved.some(r=>r.cid===u.id)).length;
 return {day:x.day,done:x.done.length,mastered,answers:Array.isArray(x.history)?x.history.length:0,external,memory:x.memory?.units||{},past:Object.keys(x.pastOffline?.results||{}).length,mastery,unresolved:unresolved.length,unresolvedUnits:unresolved.map(r=>r.cid),session:!!x.session,daily:x.daily||{},reviews:electricReviewTasks(x),streak,ready:x.done.length===30&&mastered===EC.units.length&&!unresolved.length&&streak>=3}
}
function sharedEvidence(u){
 let e=elecSummary(),related=[...new Set(TRANSFER_GROUPS.filter(g=>g.includes(u.id)).flat())].filter(id=>id!==u.id),sources=[];
 for(let id of u.shared||[]){let m=e?.mastery[id];if(m?.pct>=75&&!e.unresolvedUnits.includes(id)){let due=e.reviews.find(t=>t.id===id);sources.push({label:'전기 필기 · '+(ELECTRIC_UNITS.get(id)?.title||id),fresh:!!due&&due.date>=nowDay()&&due.stage>=1})}}
 for(let id of related){let r=state.units[id];if(r?.mastered)sources.push({label:(courseById.get(unitById.get(id)?.course)?.title||'')+' · '+(unitById.get(id)?.title||''),fresh:r.due>=nowDay()})}
 let total=(u.shared||[]).length+related.length;return total?{mastered:sources.length,total,sources,strong:sources.some(x=>x.fresh)}:null
}
function unifiedReviews(day=nowDay(),includeFuture=false){
 let electric=electricReviewTasks(readElec(),day,Date.now(),includeFuture).filter(t=>includeFuture||t.available);
 let other=Object.entries(state.units).map(([id,r])=>({kind:'course',id,title:unitById.get(id)?.title||id,course:courseById.get(unitById.get(id)?.course)?.title||'',date:r.due,label:r.mastered?(r.reviews.length>=6?'장기 유지 복습 · '+(AD?.evidence(r.adaptive).interval||30)+'일 간격':'간격 복습 '+r.reviews.length+'/6'):'재학습',stage:Math.min(7,r.reviews.length+1),taskKind:r.reviews.length>=6?'maintenance':'milestone',failures:AD?.evidence(r.adaptive).log.slice(-5).filter(z=>!z.passed).length||0,available:r.due<=day})).filter(t=>unitById.has(t.id)&&(includeFuture||t.available));
 return [...electric,...other].sort((a,b)=>AD?AD.sortMemory(a,b,day):a.date.localeCompare(b.date)||a.course.localeCompare(b.course))
}
function startUnifiedReview(kind,id){if(kind==='electric')openElectric('review',Number(id));else startUnit(id,true)}
function unifiedReviewRows(list){return list.map(t=>'<div class="list-row unified-row"><div class="grow"><b>'+esc(t.title)+'</b><small class="source-sub">'+esc(t.course)+' · '+esc(t.label)+' · '+esc(t.date)+'</small></div>'+(t.available?btn('복습',"startUnifiedReview('"+t.kind+"','"+t.id+"')",'mini secondary'):badge('예정'))+'</div>').join('')}
function pendingUnits(id,t=target(id)){
 if(id==='elec'&&t.written!=='passed'){let e=elecSummary();return EC.units.filter(u=>!(e?.mastery[u.id]?.pct>=75)||e?.unresolvedUnits.includes(u.id)).map(u=>({id:'e'+u.id,title:u.title,day:u.day}))}
 let c=courseById.get(courseFor[id]);if(!c)return [];
 let phase=id==='elec'||t.written==='passed'?'실기':'필기';
 return c.units.filter(u=>u.stage===phase&&!state.units[u.id]?.mastered).map(u=>({id:u.id,title:u.title}))
}
function scheduledUnits(g,t,date,phase){
 if(!validDate(date)||t.year!==2027||!t.round||t.elig==='no'||t.practical==='passed'||t.practical==='failed'||t.written==='failed')return [];
 let r=RD.rounds.find(x=>x.r===t.round);if(!r)return [];
 let end=phase==='실기'?(t.practicalDate&&t.workDate?[t.practicalDate,t.workDate].sort()[0]:t.practicalDate||t.workDate||r.practical[0]):t.writtenDate||r.written[0];
 let start=phase==='실기'?nowDay():datePlus(r.written[0],g.id==='elec'?-70:-38);
 if(start<nowDay())start=nowDay();
 if(date<start||date>end)return [];
 // Reserve seven days for final practice where possible. Assign by weighted
 // remaining days, not by a hard-coded original order or completed unit IDs.
 let last=datePlus(end,-7);if(last<start)last=end;
 if(date>last)return [];
 let units=pendingUnits(g.id,t),n=units.length;if(!n)return [];
 if(QUALITY){const a=QUALITY.allocation({start,end:last,units,reviews:unifiedReviews(nowDay(),true),available:availableOn,weight:d=>state.off[d]?state.prefs.rest:state.prefs.work});return a.days.find(d=>d.date===date)?.units||[]}
 let cap=0,before=0,on=0;
 for(let d=start,guard=0;d<=last&&guard<370;d=datePlus(d,1),guard++){
  let minutes=availableOn(d)?(state.off[d]?state.prefs.rest:state.prefs.work):0;
  cap+=minutes;if(d<date)before+=minutes;else if(d===date)on=minutes
 }
 if(!cap||!on)return [];
 let from=Math.floor(n*before/cap),to=Math.floor(n*(before+on)/cap);
 // The first pending item belongs to the first day; use ceil to avoid an
 // empty study recommendation on every early date when the plan has slack.
 from=Math.ceil(n*before/cap);to=Math.ceil(n*(before+on)/cap);
 return units.slice(from,to)
}
function workload(id,t=target(id)){
 if(id==='elec'&&t.written!=='passed'){let e=elecSummary();return {total:EC.units.length,remaining:Math.max(0,EC.units.length-(e?.mastered||0)),done:e?.mastered||0,extra:Math.max(0,3-(e?.streak||0)),label:'전기 필기 숙달'}}
 let c=courseById.get(courseFor[id]);if(!c)return {total:0,remaining:0,done:0,extra:0,label:'추후 과정'};
 let phase=id==='elec'||t.written==='passed'?'실기':'필기',list=c.units.filter(u=>u.stage===phase),done=list.filter(u=>state.units[u.id]?.mastered).length;
 return {total:list.length,remaining:list.length-done,done,extra:Math.max(0,3-externalStreak(id,phase)),label:phase+' 기초 숙달'}
}
function externalStreak(id,stage){
 if(id==='elec'&&stage==='필기')return elecSummary()?.streak||0;
 let a=state.examScores.filter(x=>x.goal===id&&x.stage===stage).sort((a,b)=>a.at-b.at),n=0;
 for(let i=a.length-1;i>=0;i--){let x=a[i];if(x.unseen&&x.timed&&x.score>=75&&(stage==='실기'||x.min>=55))n++;else break}return n
}
function courseProgress(c){let list=c.units.map(u=>state.units[u.id]);return {done:list.filter(x=>x?.mastered).length,total:c.units.length,attempted:list.filter(Boolean).length}}
function scoreProgress(id){let c=courseById.get(courseFor[id]);if(!c)return null;return courseProgress(c)}
function events(){
 let out=[];
 for(let g of goals()){
  let t=target(g.id);if(t.year===2027&&t.round){
   let r=RD.rounds.find(x=>x.r===t.round);if(!r)continue;
   for(let k of Object.keys(eventLabels)){
    if(k==='wreg'||k==='written'||k==='wresult'||k==='docs'){if(t.written==='passed'&&t.carryWritten)continue}
    let [start,end]=r[k];
    if(k==='result'&&start!==end){for(let [j,d] of [start,end].entries())out.push({id:g.id+'-'+t.round+'-result-'+j,goal:g.id,type:k,start:d,end:d,title:g.short+' 최종 발표 '+(j+1)+'차',status:'official',round:t.round})}
    else out.push({id:g.id+'-'+t.round+'-'+k,goal:g.id,type:k,start,end,title:g.short+' '+eventLabels[k],status:'official',round:t.round})
   }
   out.push({id:g.id+'-elig',goal:g.id,type:'elig',start:r.elig,end:r.elig,title:g.short+' 자격 심사기준일',status:'official',round:t.round})
  }
  for(let [k,type,title] of [['writtenDate','personal-written','필기 개인 응시일'],['practicalDate','personal-practical','실기 개인 응시일'],['workDate','personal-work','작업형 개인 응시일']])if(validDate(t[k]))out.push({id:g.id+'-'+k,goal:g.id,type,start:t[k],end:t[k],title:g.short+' '+title,status:'personal'});
 }
 return out.sort((a,b)=>a.start.localeCompare(b.start)||a.goal.localeCompare(b.goal)||a.type.localeCompare(b.type))
}
function goalPriority(date=nowDay()){
 let arr=goals().map(g=>({g,t:target(g.id)})).filter(({t})=>t.practical!=='passed'&&t.practical!=='deferred'&&t.written!=='deferred');
 let today=date,active=arr.filter(({t})=>t.year<=Number(today.slice(0,4))+1);
 let keys=active.length?active:arr;
 let rank=({g,t})=>{let r=t.year===2027&&t.round?RD.rounds.find(x=>x.r===t.round):null;
  let phase=t.written==='passed'?'실기':'필기',date=t.written==='passed'?(t.practicalDate&&t.workDate?[t.practicalDate,t.workDate].sort()[0]:t.practicalDate||t.workDate||r?.practical[0]):t.writtenDate||r?.written[0];
  if(!date)date=t.year+'-12-31';
  let actualEnd=t.written==='passed'?(t.practicalDate&&t.workDate?[t.practicalDate,t.workDate].sort().at(-1):t.practicalDate||t.workDate||r?.practical[1]):t.writtenDate||r?.written[1];let overdue=!!actualEnd&&daysBetween(today,actualEnd)<0,work=workload(g.id,t),days=Math.max(1,daysBetween(today,date)),pressure=(work.remaining+work.extra*3)/days;
  return {g,t,phase,date,overdue,work,pressure,rank:Date.parse(date)+(t.written==='failed'||t.practical==='failed'?-DAY_MS*365:0)-Math.min(14,pressure*4)*DAY_MS}
 };
 return keys.map(rank).sort((a,b)=>a.rank-b.rank)
}
function currentPhase(g,t,date=nowDay()){
 if(t.practical==='passed')return '취득 완료 · 유지 복습';
 if(t.written==='failed'||t.practical==='failed')return '재응시 회차 조정 필요';
 if(t.elig==='no')return '응시자격 확보 우선';
 let r=t.year===2027&&t.round?RD.rounds.find(x=>x.r===t.round):null;
 if(t.written==='passed')return '실기 준비';
 if(!r)return t.year>Number(date.slice(0,4))?'장기 목표 · 자격 확인':'공고 확인 후 준비';
 if(date>r.written[1])return '필기 결과 또는 재응시 확인';
 if(date>=r.written[0])return '필기 응시 기간';
 return '필기 준비'
}
function conflicts(){
 let fixed=events().filter(e=>e.status==='personal');let out=[];
 for(let i=0;i<fixed.length;i++)for(let j=i+1;j<fixed.length;j++)if(fixed[i].start===fixed[j].start)out.push(fixed[i].start+' · '+fixed[i].title+' / '+fixed[j].title+' 동일일. 시간 확인 필요.');
 let active=goals().filter(g=>target(g.id).year===2027&&target(g.id).round&&target(g.id).practical!=='passed'&&target(g.id).practical!=='deferred');
 for(let r of [1,2,3]){let gs=active.filter(g=>target(g.id).round===r);if(gs.length>1)out.push('제'+r+'회 '+gs.map(g=>g.short).join('·')+' 중복 배정. 실기 시간 충돌 및 필기 준비량을 확인하세요.')}
 return out
}
function nextStudy(gid){
 let c=courseById.get(courseFor[gid]);if(!c)return null;
 let t=target(gid),phase=gid==='elec'?'실기':t.written==='passed'?'실기':'필기';
 let list=c.units.filter(u=>u.stage===phase);return list.find(u=>!state.units[u.id]?.mastered)||null
}
function reviewDue(today=nowDay()){return Object.entries(state.units).filter(([id,r])=>r.due<=today).map(([id,r])=>({u:unitById.get(id),r})).filter(x=>x.u).sort((a,b)=>a.r.due.localeCompare(b.r.due))}
function pct(a,b){return b?Math.round(a/b*100):0}
function bar(n){return '<div class="progress"><i style="width:'+Math.max(0,Math.min(100,n))+'%"></i></div>'}
function btn(label,act,cls=''){return '<button class="btn '+cls+'" onclick="'+esc(act)+'">'+esc(label)+'</button>'}
function gcolor(id){let c=goal(id)?.color;return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#667d70'}
function displayYear(y){return String(y)}
function badge(s,cls=''){return '<span class="badge '+cls+'">'+esc(s)+'</span>'}
function sectionHead(title,extra=''){return '<div class="section-head"><h2>'+esc(title)+'</h2>'+extra+'</div>'}
function metric(label,value,desc=''){return '<div class="metric"><small>'+esc(label)+'</small><b>'+esc(value)+'</b>'+(desc?'<span>'+esc(desc)+'</span>':'')+'</div>'}
function gicon(g){return '<span class="goal-icon" style="--c:'+gcolor(g.id)+'">'+esc(g.icon||'＋')+'</span>'}
function openView(v){view=v;notice='';render();window.scrollTo(0,0)}
function openGoal(id){if(!goal(id))return;activeGoal=id;openView('goal')}
function openCourse(id,stage=null){const c=courseById.get(id);if(!c)return;activeCourse=id;activeCourseStage=c.units.some(u=>u.stage===stage)?stage:null;openView('course')}
function openCal(date){if(validDate(date)){calYear=Number(date.slice(0,4));calMonth=Number(date.slice(5,7));selectedDate=date}openView('calendar')}
function setTheme(){let t=state.prefs.theme;state.prefs.theme=t==='auto'?'dark':t==='dark'?'light':'auto';save();applyTheme();electricTheme();render()}
function applyTheme(){document.documentElement.dataset.theme=state.prefs.theme==='auto'?(window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light'):state.prefs.theme}
function nav(){let current=['lesson','course','goal','add','electric','knowledge','knowledge-reference','mock-reference','practice-hub','practice','practice-result','practice-repair','practice-archive','library','reviews'].includes(view)?'study':view;return [['today','⌂','오늘'],['calendar','▦','달력'],['roadmap','≋','로드맵'],['study','▤','학습'],['records','◎','기록']].map(([id,i,n])=>'<button class="'+(id===current?'on':'')+'" onclick="openView(\''+id+'\')"><b>'+i+'</b>'+n+'</button>').join('')}
function integratedElecCard(){
 let e=elecSummary();
 return '<section class="panel"><div class="row"><span class="goal-icon" style="--c:#2f806a">⚡</span><div class="grow"><h3>전기 30 · 필기</h3><small>통합 과정 · 기존 전기 기록 자동 연결</small></div></div>'+(e?'<div class="grid3 section">'+metric('완료',e.done+'/30')+metric('숙달',e.mastered+'/51')+metric('풀이',e.answers)+'</div>'+bar(pct(e.done,30))+'<p class="muted">DAY '+esc(e.day)+' · 기출 연습 '+e.past+'문항 채점</p>':'<p class="muted">저장된 전기 기록이 없는 경우 이곳에서 첫 수업을 시작할 수 있습니다. 이전 브라우저의 JSON 백업도 통합 복원할 수 있습니다.</p>')+btn('전기 필기 이어서 공부하기',"openElectric('resume')",'primary wide')+'<p class="footnote">개념·문제·장기기억·기출·오답을 이 앱 안에서 직접 학습합니다. 기존과 동일한 원본 기록을 사용합니다.</p></section>'
}
function goalCard(g){let t=target(g.id),p=scoreProgress(g.id),e=g.id==='elec'?elecSummary():null;
 let meta=t.year+'년'+(t.round?' 제'+t.round+'회':' · 회차 미정');
 return '<section class="panel goal-card"><div class="row">'+gicon(g)+'<div class="grow"><h3>'+esc(g.name)+'</h3><div class="meta">'+esc(meta+' · '+currentPhase(g,t))+'</div></div>'+badge(t.practical==='passed'?'취득 완료':t.elig==='no'?'자격 확인':'목표',t.practical==='passed'?'ok':'')+'</div>'+
 (e?bar(pct(e.done,30))+'<small>기존 필기 '+e.done+'/30일</small>':p?bar(pct(p.done,p.total))+'<small>기초 단원 숙달 '+p.done+'/'+p.total+'</small>':'<p class="meta">'+esc(g.target||'사용자 추가 목표')+'</p>')+
 '<div class="actions">'+(g.id==='elec'?btn('필기',"openElectric('resume')",'secondary'):'')+(p?btn(g.id==='elec'?'실기':'학습',"openCourse('"+courseFor[g.id]+"')",'secondary'):'')+btn('일정·응시',"openGoal('"+g.id+"')")+'</div></section>'
}
function eventRows(list){return list.length?list.map(e=>'<div class="list-row"><span class="dot" style="--c:'+gcolor(e.goal)+'"></span><div class="grow"><b>'+esc(e.title)+'</b><div class="muted">'+esc(e.status==='personal'?'개인 일정':'공고 기준 시행기간')+'</div></div><span class="date-label">'+esc(rangeLabel(e.start,e.end))+'</span></div>').join(''):'<p class="muted">등록된 일정이 없습니다.</p>'}
function nextEvents(today){return events().filter(e=>e.end>=today&&['wreg','preg','written','practical','personal-written','personal-practical','personal-work','wresult','result'].includes(e.type)).slice(0,5)}
/* v5.4 personal knowledge evidence and read-only offline library. */
function skillEntries(x=readElec()){
 const k=x?.skillLab;if(!k)return [];
 return [...(Array.isArray(k.log)?k.log:[]),...(k.active?[k.active]:[])].filter(a=>a&&Array.isArray(a.answers));
}
function skillAnswers(x=readElec()){return skillEntries(x).flatMap(a=>a.answers.filter(v=>v&&Number.isFinite(v.at)))}
function knowledgeRows(x=readElec()){return KNOW?KNOW.evidence(EC.units,EC.pastSets||[],x):[]}
const knowledgeLabels={unlearned:'아직 배우지 않음',insufficient:'근거 부족',weak:'보완 신호',mastered:'정규 숙달',checked:'표본 확인 통과'};
function knowledgeDiagnosis(x,cid,date=nowDay()){
 return KNOW?KNOW.diagnose(knowledgeRows(x),cid,date):null
}
function knowledgeResume(x){
 const a=x?.skillLab?.active;if(!KNOW||!a)return null;let u=ELECTRIC_UNITS.get(a.cid);
 return {kind:'electric',mode:'labResume',title:(u?.title||'개념')+' · 독립 확인 이어가기',reason:'새 계산 문제 또는 개념 확인의 저장된 위치에서 이어갑니다.'}
}
function knowledgeRecommendation(x,coach,date=nowDay()){
 if(!KNOW||!x||!coach)return null;
 const rows=knowledgeRows(x),diag=KNOW.diagnose(rows,coach.id,date);
 if(!diag)return null;
 const row=diag.row,action=row.status==='weak'?'knowledgeRepair':'knowledgeCheck',chain=diag.via.map(id=>ELECTRIC_UNITS.get(id)?.title).filter(Boolean);
 return {kind:'electric',mode:action,id:{cid:row.id,target:coach.id},title:row.title+(action==='knowledgeRepair'?' · 선행 개념 보완':' · 선행 개념 확인시험'),reason:coach.title+'에 보완 신호가 있습니다. '+chain.join(' ← ')+'의 학습 연결 중 '+(action==='knowledgeRepair'?'이전 개념에도 취약 기록이 있습니다. 원리를 다시 확인합니다.':'선행 개념의 확인 근거가 부족해 작은 표본으로 점검합니다.')+' 원인은 아직 단정하지 않습니다.'}
}
function knowledgeSummary(x=readElec()){
 if(!KNOW)return '';
 let rows=knowledgeRows(x),learned=rows.filter(r=>r.learned).length,weak=rows.filter(r=>r.status==='weak').length,checks=Array.isArray(x?.skillLab?.log)?x.skillLab.log.length:0;
 return '<section class="panel"><div class="row spread"><h3>개인 지식 지도</h3>'+badge('오프라인')+'</div><p>전기 '+learned+'/51개 학습 확인 · 보완 신호 '+weak+'개 · 독립 확인 '+checks+'회</p><p class="muted">선행 개념을 추적하며 관련 수업·새 계산문제·용어를 한곳에서 찾아볼 수 있습니다.</p>'+btn('지식 지도와 통합 검색 열기','openKnowledgeMap()','wide')+'</section>';
}
let knowledgeQuery='',knowledgeFocus=null,knowledgeCourseRef=null;
function openKnowledgeMap(cid=null){
 knowledgeFocus=Number.isInteger(cid)&&ELECTRIC_UNITS.has(cid)?cid:null;knowledgeQuery='';openView('knowledge')
}
function knowledgeSearchSubmit(e){
 e.preventDefault();let v=$('knowledgeQuery')?.value||'';knowledgeQuery=String(v).slice(0,120).trim();knowledgeFocus=null;render()
}
function knowledgeNode(cid){if(ELECTRIC_UNITS.has(cid)){knowledgeFocus=cid;knowledgeQuery='';render();window.scrollTo(0,0)}}
function knowledgeCourseOpen(id){
 if(!unitById.has(id))return;
 if(state.session||(PRACTICAL_VIEW?.has(id)&&state.pausedSessions?.[id])){notice='진행 중이거나 중단된 해당 수업의 확인시험을 먼저 마무리한 후 참고 자료를 여세요.';render();return}
 knowledgeCourseRef=id;openView('knowledge-reference')
}
function knowledgeStatus(r){return '<span class="knowledge-status '+(r.status==='weak'?'risk':r.status==='mastered'||r.status==='checked'?'known':'')+'">'+esc(knowledgeLabels[r.status]||'확인 필요')+'</span>'}
function knowledgeCheckText(r){
 return r.check?'<small class="source-sub">최근 독립 확인 '+r.check.correct+'/'+r.check.total+' · '+esc(r.check.date)+' · '+(r.check.kind==='numeric'?'수치 생성':'기존 문항')+'</small>':''
}
function knowledgePage(){
 if(!KNOW)return '<section class="panel"><p>오프라인 지식 지도 모듈을 읽지 못했습니다. 온라인에서 앱을 갱신하세요.</p>'+btn('학습으로',"openView('study')",'wide')+'</section>';
 let x=readElec(),rows=knowledgeRows(x),r=rows.find(z=>z.id===knowledgeFocus),u=ELECTRIC_UNITS.get(knowledgeFocus),totalOther=CS.reduce((n,c)=>n+c.units.length,0);
 let out='<div class="eyebrow">KNOWLEDGE MAP · OFFLINE</div><h1>지식 지도와 검색</h1><p class="muted">전기 51단원 · 추가 과정 '+totalOther+'단원. 학습 관계와 실제 답안 증거를 구분합니다.</p><section class="panel"><form onsubmit="knowledgeSearchSubmit(event)"><label class="label" for="knowledgeQuery">개념·공식·용어 찾기</label><div class="row"><input id="knowledgeQuery" type="search" maxlength="120" placeholder="예: 옴의 법칙, 임피던스, 역률" value="'+esc(knowledgeQuery)+'"><button class="btn primary">검색</button></div></form>'+(knowledgeQuery?btn('전체 지도 보기','openKnowledgeMap()','mini'):'')+'</section>';
 if(knowledgeQuery){
  const results=KNOW.search(textbookUnits(),state.session?CS:(PRACTICAL_VIEW?.searchCourses(CS,Object.keys(state.pausedSessions||{}))||CS),knowledgeQuery);
  return out+'<section class="panel"><h3>검색 결과 · '+results.length+'개'+(results.length===40?' (최대 40개)':'')+'</h3>'+(results.length?results.map(z=>'<div class="list-row"><div class="grow"><b>'+esc(z.title)+'</b><small class="source-sub">'+esc(z.course)+'</small><p class="knowledge-excerpt">'+esc(z.excerpt.slice(0,160))+(z.excerpt.length>160?'…':'')+'</p></div>'+btn('열기',z.kind==='electric'?'knowledgeNode('+z.id+')':"knowledgeCourseOpen('"+z.id+"')",'mini')+'</div>').join(''):'<p class="muted">찾는 용어가 현재 교재에 없거나 표현이 다를 수 있습니다. 다른 단어나 공식으로 검색하세요.</p>')+'</section>';
 }
 if(r&&u){
  let deps=KNOW.graph[u.id]||[],down=KNOW.graph.flatMap((ids,id)=>ids.includes(u.id)?[id]:[]),related=CS.flatMap(c=>c.units.filter(z=>(z.shared||[]).includes(u.id)).map(z=>({id:z.id,title:z.title,course:c.title}))),d=knowledgeDiagnosis(x,u.id);
  const linked=(ids)=>ids.length?ids.map(id=>{let z=rows.find(r=>r.id===id);return '<div class="list-row"><div class="grow"><b>'+esc(z.title)+'</b>'+knowledgeCheckText(z)+'</div>'+knowledgeStatus(z)+btn('보기','knowledgeNode('+id+')','mini')+'</div>'}).join(''):'<p class="muted">이 지도에서 별도 연결이 설정되어 있지 않습니다.</p>';
  out+='<section class="panel">'+btn('‹ 전체 지도','openKnowledgeMap()','mini')+'<h2 class="section">'+esc(u.title)+'</h2>'+knowledgeStatus(r)+'<div class="concept-note">'+mathText(u.formula||'')+'</div><p class="muted">현재 관련 오답 '+r.wrong+'개 · 확신 부족 '+r.uncertain+'개 · 기출 보완 '+r.pastWrong+'개</p>'+knowledgeCheckText(r)+(d?'<div class="notice">선행 확인 후보: '+esc(d.via.map(id=>ELECTRIC_UNITS.get(id)?.title).join(' ← '))+'. 실제 원인인지 독립 확인합니다.</div>'+btn('이 선행 개념부터 확인',"openElectric('"+(d.row.status==='weak'?'knowledgeRepair':'knowledgeCheck')+"',{cid:"+d.id+",target:"+u.id+"})",'secondary wide'):'')+btn('원본 개념·예제 읽기',"openElectric('reference',"+u.id+")",'wide')+(r.learned?btn(KNOW.numericIds.includes(u.id)?'새 계산문제 및 개념 확인':'개념 확인 문제 풀기',"openElectric('knowledgeLab',"+u.id+")",'primary wide'):'<p class="footnote">정규 학습 이후 독립 확인이 열립니다.</p>')+'</section><section class="panel"><h3>이전에 연결되는 개념</h3>'+linked(deps)+'</section><section class="panel"><h3>이 개념이 연결되는 다음 학습</h3>'+linked(down)+'</section>';
  if(related.length)out+='<section class="panel"><h3>다른 자격증에서 활용되는 개념</h3>'+related.map(z=>'<div class="list-row"><div class="grow"><b>'+esc(z.title)+'</b><small class="source-sub">'+esc(z.course)+'</small></div>'+btn('참고',"knowledgeCourseOpen('"+z.id+"')",'mini')+'</div>').join('')+'</section>';
  return out;
 }
 return out+'<section class="panel"><h3>나의 지식 구조</h3><p class="footnote">51개 노드 · '+KNOW.graph.flat().length+'개 교육과정 기반 연결. 보완 신호는 답안 기록의 관찰 결과이며, 실제 오답 원인의 진단은 확인 문제가 필요합니다.</p>'+EC.subjects.map((subject,i)=>{let group=rows.filter(z=>ELECTRIC_UNITS.get(z.id)?.subject===i);return '<details class="knowledge-group" '+(group.some(z=>z.learned)?'open':'')+'><summary>'+esc(subject)+' · '+group.filter(z=>z.learned).length+'/'+group.length+'</summary>'+group.map(z=>'<div class="list-row"><div class="grow"><b>'+esc(z.title)+'</b><small class="source-sub">DAY '+z.day+' · 선행 연결 '+KNOW.graph[z.id].length+'개</small>'+knowledgeCheckText(z)+'</div>'+knowledgeStatus(z)+btn('보기','knowledgeNode('+z.id+')','mini')+'</div>').join('')+'</details>'}).join('')+'</section>';
}
function knowledgeReferencePage(){
 let u=unitById.get(knowledgeCourseRef),c=u&&courseById.get(u.course);if(!u)return knowledgePage();
 return '<div class="eyebrow">READ-ONLY REFERENCE</div><h1>'+esc(u.title)+'</h1><p class="muted">'+esc(c.title)+' · 참고로 읽어도 진도·숙달 기록은 바뀌지 않습니다.</p><section class="panel"><h3>기본 용어</h3><p>'+mathText(u.terms||'')+'</p><h3 class="section">원리 이해</h3><p>'+mathText(u.concept||'')+'</p><h3 class="section">풀이 예제</h3><div class="example">'+mathText(u.example||'')+'</div>'+(PRACTICAL_VIEW?.lesson(u,'reference')||'')+((u.shared||[]).length?'<h3 class="section">관련 전기 필기 개념</h3>'+u.shared.map(id=>btn(ELECTRIC_UNITS.get(id)?.title||'전기 개념','openKnowledgeMap('+id+')','wide')).join(''):'')+'</section>'+btn('지식 지도와 검색으로 돌아가기','openKnowledgeMap()','wide')+(location.hash?.startsWith('#mock-reference-practical-')?mockReturnLink():'');
}

/* Detailed electrical textbook is independent of progress. */
function textbookUnits(){
 return EC.units.map(u=>{let t=TEACHER[u.id],d=DEEP[u.id],i=INQUIRY[u.id];return {...u,terms:[...(i?.terms||[]),...(d?.terms||[]),...u.terms],summary:[u.summary,...(i?[i.title,...i.sections.flatMap(([h,p])=>[h,...p]),...i.thoughts.flat()]:[]),...(d?[...d.sections.flatMap(([h,p])=>[h,...p]),...d.checks.flat()]:[]),...(t?[t.title,...t.sections.flatMap(s=>[s.title,...s.paragraphs]),t.warning,...t.checks.flatMap(c=>[c.q,c.a])]:[])].filter(Boolean).join(' ')}})
}
function currentTextbookUnit(x=readElec()){
 if(!x)return null;
 let cid=x.session?.memoryTask?.cid??x.session?.guide?.cid??x.session?.coachUnit??x.skillLab?.active?.cid??x.guides?.[x.day]?.steps?.[x.guides?.[x.day]?.index]?.cid;
 if(Number.isInteger(cid)&&ELECTRIC_UNITS.has(cid))return cid;
 let day=x.day;
 if(x.done?.includes(day))day=Array.from({length:30},(_,i)=>i+1).find(d=>!x.done.includes(d))||day;
 return EC.units.find(u=>u.day===day)?.id??null
}
function textbookPanel(x=readElec()){
 let count=Object.keys(TEACHER).length;if(!count)return '';
 let cid=currentTextbookUnit(x),u=ELECTRIC_UNITS.get(cid);
 return '<section class="panel"><div class="section-head"><h3>기초부터 배우는 상세 교재</h3>'+badge(count+'단원')+'</div><p>원자와 전하에서 출발하여 원리·공식 유도·반례·사고력 문제를 공부합니다. 전기 필기 51단원 전체에 원리 탐구 교재가 추가되었습니다. 법규 단원에는 공식 자료와 미검증 수치에 대한 확인 상태를 표시합니다. 다시 읽어도 기존 완료 기록은 유지됩니다.</p>'+(u?btn('현재 학습 관련 개념 · '+u.title,"openElectric('reference',"+cid+")",'secondary wide'):'')+btn('전기 필기 전체 교재 다시 보기',"openElectric('reference')",'wide')+'</section>';
}

/* v5.5 — explain how observed evidence changes the next action. */
function adaptiveLearningPanel(x=readElec()){
 if(!AD)return '';
 const electrical=Object.entries(x?.memory?.units||{}).filter(([id,m])=>AD.valid(m?.adaptive)&&m.adaptive.log.length).map(([id,m])=>({title:ELECTRIC_UNITS.get(Number(id))?.title||'전기 개념',m,a:m.adaptive,stage:m.reviews.length}));
 const others=Object.entries(state.units).filter(([id,r])=>AD.valid(r.adaptive)&&r.adaptive.log.length).map(([id,r])=>({title:unitById.get(id)?.title||id,m:r,a:r.adaptive,stage:r.reviews.length}));
 const profiles=Object.values(x?.guides||{}).flatMap(g=>(g.results||[]).filter(r=>r.adaptivePractice).map(r=>({...r,title:ELECTRIC_UNITS.get(r.cid)?.title||'전기 연습'}))).sort((a,b)=>b.at-a.at);
 const personalized=[...electrical,...others],logged=personalized.reduce((n,z)=>n+z.a.log.length,0),extra=electricReviewTasks(x).filter(t=>t.taskKind==='reinforce'),maintenance=personalized.filter(z=>z.stage>=6),saved=profiles.filter(r=>r.adaptivePractice.fastPassed).reduce((n,r)=>n+Math.max(0,r.adaptivePractice.base-r.total),0);
 let out='<details class="panel"><summary>개인별 기억·학습 경로</summary><p class="muted">기존 7단계의 실제 완료 기록을 유지합니다. 어려운 개념은 중간 확인을 추가하고, 장기 유지 복습은 7~90일 범위에서 개인별로 조절합니다.</p><div class="grid3 section">'+metric('복습 근거',logged+'회')+metric('중간 확인',extra.length+'개')+metric('줄인 반복',saved+'문제')+'</div>';
 if(!logged)out+='<p class="footnote">아직 개인별 복습 결과가 충분하지 않습니다. 기존 기준으로 시작하며 실제 독립 확인 기록이 쌓이면 조정합니다.</p>';
 if(extra.length)out+='<h3 class="section">추가 확인 대상</h3>'+extra.slice(0,4).map(r=>'<div class="list-row"><div class="grow"><b>'+esc(r.title)+'</b><small class="source-sub">'+esc(r.date)+' · '+r.count+'문제 · 정규 차수 별도</small></div>'+(r.available?btn('확인',"startUnifiedReview('electric','"+r.id+"')",'mini'):'')+'</div>').join('');
 if(maintenance.length)out+='<h3 class="section">개인별 유지 간격</h3>'+maintenance.slice(0,6).map(z=>'<div class="list-row"><div class="grow"><b>'+esc(z.title)+'</b><small class="source-sub">실제 기록 '+z.a.log.length+'회</small></div><b>'+z.a.interval+'일</b></div>').join('');
 if(profiles.length)out+='<h3 class="section">최근 조정된 연습</h3>'+profiles.slice(0,4).map(r=>'<div class="list-row"><div class="grow"><b>'+esc(r.title)+'</b><small class="source-sub">'+esc(r.adaptivePractice.fastPassed?'새 유형 독립 확인 통과':r.adaptivePractice.extended?'확인 결과에 따라 추가 배치':r.adaptivePractice.track==='foundation'?'기초·취약 유형 우선':'일반 연습')+'</small></div><b>'+r.total+'문제</b></div>').join('');
 return out+'<p class="footnote">복습 간격은 관찰한 정오답과 자기보고 인출에 따른 규칙형 조정값입니다. 실제 기억률이나 합격 확률을 추정하지 않습니다. 새 유형의 독립 확인 없이 정규 수업·시험을 생략하지 않습니다.</p></details>';
}

/* v5.3: evidence, administrative deadlines and availability. */
function electricWeaknesses(x=readElec(),date=nowDay()){
 if(!x)return [];
 let completed=new Set(x.done||[]),learned=new Set(Object.values(x.guides||{}).flatMap(g=>(g.results||[]).filter(r=>r.kind==='lesson').map(r=>r.cid))),recentCoach=(x.coachLog||[]).filter(z=>z.date===date);
 return EC.units.flatMap(u=>{
  if(!(completed.has(u.day)||x.mastery?.[u.id]||x.memory?.units?.[u.id]?.practiceSeen||learned.has(u.id)))return [];
  let known=(u.scope||[]).map(id=>x.records?.[id]).filter(Boolean),wrong=known.filter(r=>r.last===false).length,uncertain=known.filter(r=>r.last===true&&r.conf===0).length;
  let past=(EC.pastSets||[]).filter(q=>q.cid===u.id).map(q=>x.pastOffline?.results?.[q.id]).filter(Boolean),pastWrong=past.filter(r=>['wrong','help'].includes(r.result)).length;
  let flags=Object.values(x.unresolved||{}).filter(z=>z.cid===u.id).length,tags={};for(let r of known)if(r.last===false&&['개념','공식','계산','단위','독해','찍음'].includes(r.error))tags[r.error]=(tags[r.error]||0)+1;
  let score=wrong*3+uncertain+pastWrong*3+flags*4;if(!score)return [];
  return [{id:u.id,title:u.title,wrong,uncertain,pastWrong,flags,tags,score,coached:recentCoach.some(z=>z.cid===u.id)}];
 }).sort((a,b)=>b.score-a.score||a.id-b.id);
}
function internalExamEvidence(x=readElec()){
 let rows=(x?.internal||[]).filter(z=>z.mode==='mock'&&z.total===100&&z.timed===true&&Array.isArray(z.results)&&z.results.length===5&&z.results.every(r=>r.n===20&&Number.isFinite(r.score)));
 let streak=0;
 for(let z of rows.slice().reverse()){let a=z.results.map(r=>r.score);if(a.reduce((n,k)=>n+k,0)/5>=75&&Math.min(...a)>=55)streak++;else break}
 let last=rows.at(-1),a=last?.results.map(r=>r.score)||[];
 return {count:rows.length,streak,last:last?{average:a.reduce((n,k)=>n+k,0)/5,min:Math.min(...a),seen:Number.isFinite(last.seen)?last.seen:null,date:last.date}:null};
}
function weaknessPanel(x=readElec()){
 let weak=electricWeaknesses(x);if(!weak.length)return '';
 return '<section class="panel"><div class="section-head"><h3>비서가 찾아낸 보완 대상</h3>'+badge('최근 답안 기준')+'</div><p class="muted">오답과 확신 부족을 근거로 순서를 정합니다. 기록만으로 실제 사고 원인을 단정하지 않습니다.</p>'+weak.slice(0,3).map(z=>'<div class="list-row"><div class="grow"><b>'+esc(z.title)+'</b><small class="source-sub">최근 오답 '+z.wrong+'개 · 확신 부족 '+z.uncertain+'개 · 기출 오답/도움 '+z.pastWrong+'개'+(z.flags?' · 미해결 '+z.flags+'유형':'')+'</small>'+(Object.keys(z.tags).length?'<small class="source-sub">직접 분류: '+esc(Object.entries(z.tags).map(([k,v])=>k+' '+v+'개').join(' · '))+'</small>':'')+'</div>'+btn(z.coached?'다시 확인':'보충 학습',"openElectric('coach',"+z.id+")",'mini')+'</div>').join('')+'<p class="footnote">단원별 관련 문항이 겹칠 수 있습니다. 수치는 서로 합산하지 않습니다.</p></section>'
}
function internalEvidencePanel(){
 let v=internalExamEvidence();if(!v.count)return '';
 return '<section class="panel"><h3>앱 내 실전 훈련</h3><div class="grid3">'+metric('최근 평균',v.last.average.toFixed(1)+'점')+metric('최저 과목',v.last.min+'점')+metric('연속 목표',v.streak+'/3회')+'</div><p class="muted">100문항·150분 자체 연습시험 '+v.count+'회'+(v.last.seen===null?'':' · 최근 이전 풀이 '+v.last.seen+'/100문항')+'. 외부 미풀이 시험과 별개이며 합격을 보장하지 않습니다.</p>'+btn('전기 상세 성적',"openElectric('stats')",'wide')+'</section>';
}
function attemptDocs(t){return t.docsState||'unknown'}
function administrativeTasks(date=nowDay()){
 let out=[];
 for(let g of goals()){
  let t=target(g.id);if(t.practical==='passed'||t.written==='deferred'||t.practical==='deferred')continue;
  let r=t.year===2027&&t.round?RD.rounds.find(q=>q.r===t.round):null;
  let add=(kind,title,start,end,action='goal')=>{if(!validDate(start)||!validDate(end))return;let until=daysBetween(date,end),before=daysBetween(date,start);if(before>21)return;out.push({goal:g.id,kind,title,start,end,until,before,action,late:until<0,weight:until<0?0:before<=0?1:2})};
  if(t.written==='failed'||t.practical==='failed'){out.push({goal:g.id,kind:'retry',title:'이전 결과 보존 · 다음 회차 확인',start:date,end:date,until:0,before:0,action:'goal',late:false,weight:0});continue}
  if(!r)continue;
  if(t.written==='planned'&&t.elig!=='confirmed'&&date<=r.wreg[1])add('elig','응시자격 확인',datePlus(r.wreg[0],-21),r.wreg[0],'goal');
  if(t.written==='planned'&&t.elig!=='no')add('wreg','필기 원서접수',r.wreg[0],r.wreg[1],'written');
  if(t.written==='registered'){
   if(!t.writtenDate&&date<=r.written[1])add('writtenDate','개인 필기 응시일 확인',r.wreg[0],r.written[0]);
   if(date>=r.wresult[0])add('wresult','필기 합격 여부 확인',r.wresult[0],r.wresult[1]);
  }
  if(['registered','passed'].includes(t.written)&&!t.carryWritten&&attemptDocs(t)==='unknown')add('docs','응시자격 서류 제출 여부 확인',r.docs[0],r.docs[1],'docs');
  if(t.written==='passed'&&t.practical==='planned')add('preg','실기 원서접수',r.preg[0],r.preg[1],'practical');
  if(t.practical==='registered'){
   if(!t.practicalDate&&date<=r.practical[1])add('practicalDate','개인 실기 응시일 확인',r.preg[0],r.practical[0]);
   if(date>=r.result[0])add('result','최종 합격 여부 확인',r.result[0],r.result[1]);
  }
 }
 return out.sort((a,b)=>a.weight-b.weight||a.end.localeCompare(b.end)||a.goal.localeCompare(b.goal));
}
function markRegistration(id,stage){
 if(blocked||!goal(id)||!['written','practical'].includes(stage))return;
 let t=target(id);if(t[stage]!=='planned'||stage==='practical'&&t.written!=='passed')return;
 if(!confirm((stage==='written'?'필기':'실기')+' 원서접수를 실제로 완료했습니까?'))return;
 updateTarget(id,{[stage]:'registered'});notice='실제 접수 완료를 반영했습니다. 개인 시험일을 확인해 주세요.';render();
}
function markDocs(id,value){
 if(blocked||!goal(id)||!['submitted','notRequired','unknown'].includes(value))return;
 let t=target(id);if(!['registered','passed'].includes(t.written)||t.carryWritten)return;
 if(value!=='unknown'&&!confirm(value==='submitted'?'응시자격 서류 제출을 실제로 완료했습니까?':'큐넷 또는 담당 기관에서 제출이 불필요함을 확인했습니까?'))return;
 updateTarget(id,{docsState:value});notice='서류 확인 상태를 기록했습니다.';render();
}
function adminPanel(date=nowDay()){
 let rows=administrativeTasks(date);if(!rows.length)return '';
 return '<section class="panel"><div class="section-head"><h3>시험 행정 · 비서 알림</h3>'+badge(rows.length+'건')+'</div>'+rows.slice(0,5).map(r=>{
  let open=r.before<=0&&!r.late,extra=open&&['written','practical'].includes(r.action)?btn('접수 완료',"markRegistration('"+r.goal+"','"+r.action+"')",'mini'):r.action==='docs'&&r.before<=0?btn('제출 완료',"markDocs('"+r.goal+"','submitted')",'mini')+btn('제출 불필요 확인',"markDocs('"+r.goal+"','notRequired')",'mini'):'';
  return '<div class="list-row"><div class="grow"><b>'+esc(goal(r.goal)?.short)+' · '+esc(r.title)+'</b><small class="source-sub">'+esc(r.start)+' ~ '+esc(r.end)+' · '+(r.late?'기한 경과 · 실제 상태 확인 필요':r.before>0?'시작 D-'+r.before:r.until===0?'오늘 마감':'마감 D-'+r.until)+'</small><div class="actions">'+extra+btn('확인',"openGoal('"+r.goal+"')",'mini')+'</div></div></div>';
 }).join('')+'<p class="footnote">저장된 시행계획 기준입니다. 접수, 자격 인정, 실제 합격은 큐넷에서 확인하며 임의 완료 처리하지 않습니다.</p></section>'
}
function availableOn(date){return !state.unavailable?.[date]}
function toggleUnavailable(date){
 if(blocked||!validDate(date)||date<nowDay())return;
 state.unavailable??={};if(state.unavailable[date])delete state.unavailable[date];else state.unavailable[date]=true;
 if(save()){notice=availableOn(date)?'학습 가능일로 복원했습니다. 남은 계획을 다시 계산했습니다.':'학습 불가일을 반영했습니다. 진도는 건드리지 않고 남은 날짜로 계획을 재배치합니다.';render()}
}

/* v5.2: derived assistant, no new progress schema. */
function electricNext(x){
 if(!x)return {kind:'electric',mode:'assistant',title:'전기 기초 학습 시작',reason:'저장된 전기 학습 기록이 아직 없습니다. 기존 앱 기록이 있다면 먼저 복원하세요.'};
 const day=x.day,done=new Set(x.done),g=x.guides?.[day],step=g?.steps?.[g.index],u=EC.units.find(u=>u.day===day);
 if(x.session)return {kind:'electric',mode:'resume',title:'중단한 전기 학습 이어가기',reason:'문제 순서와 선택한 답안을 그대로 이어갑니다.'};
 const savedLab=knowledgeResume(x);if(savedLab)return savedLab;
 if(!g?.completed&&!done.has(day)&&g?.phase>0)return {kind:'electric',mode:'start',title:step?.label||'진행 중인 전기 수업',reason:'읽던 수업과 예제의 저장 위치에서 이어갑니다.'};
 const pending=(EC.pastSets||[]).filter(q=>(done.has(q.day)||x.guides?.[q.day]?.completed)&&(!x.pastOffline?.results?.[q.id]||x.pastOffline?.drafts?.[q.id]));
 if(pending.length){let d=Math.min(...pending.map(q=>q.day)),n=pending.filter(q=>q.day===d).length;return {kind:'electric',mode:'pastDay',id:d,title:d+'일차 기출 유형 '+n+'문항 마무리',reason:'완료한 기본 과정에 이어 아직 채점하지 않았거나 다시 풀던 기출 유형을 마칩니다.'}}
 if(AD&&KNOW&&step?.kind==='lesson'&&g.phase===0&&g.adaptiveDeferrals?.[step.cid]!==nowDay()){
  const pre=AD.prerequisiteCheck(x,step.cid,knowledgeRows(x),KNOW,nowDay());
  if(pre)return {kind:'electric',mode:'knowledgeRepair',id:{cid:pre.id,target:step.cid},title:pre.row.title+' · 새 수업 전 선행 확인',reason:step.label+'에 필요한 이전 개념에서 보완 신호가 있습니다. 먼저 확인하고 원래 수업으로 이어갑니다. 실제 원인은 단정하지 않습니다.'};
 }
 const coach=electricWeaknesses(x).find(z=>!z.coached&&z.score>=6),todayCoached=(x.coachLog||[]).some(z=>z.date===nowDay())||(Array.isArray(x.skillLab?.log)&&x.skillLab.log.some(z=>z.date===nowDay()));
 if(!todayCoached&&!['reteach','repair','external','externalTopic','reflect'].includes(step?.kind)){
  const next=knowledgeRecommendation(x,coach);
  if(next)return next;
  if(coach&&KNOW?.numericIds.includes(coach.id)&&['공식','계산','단위'].some(k=>Number(coach.tags?.[k])>0))return {kind:'electric',mode:'knowledgeRepair',id:{cid:coach.id,target:null},title:coach.title+' · 새로운 수치로 재확인',reason:'기존 오답 기록에 직접 분류된 공식·계산·단위 오류가 있습니다. 원리를 다시 보고 새로운 수치의 계산문제를 풉니다. 정답만으로 실제 사고 과정은 단정하지 않습니다.'};
  if(coach)return {kind:'electric',mode:'coach',id:coach.id,title:coach.title+' · 취약 개념 확인',reason:'관련 문항에서 최근 오답 '+coach.wrong+'개, 확신 부족 '+coach.uncertain+'개, 기출 오답/도움 '+coach.pastWrong+'개가 확인됐습니다. 원리와 변형 문제로 보완합니다.'};
  const failed=knowledgeRows(x).find(r=>r.learned&&r.check&&r.check.correct<r.check.total);
  if(failed)return {kind:'electric',mode:'knowledgeRepair',id:{cid:failed.id,target:null},title:failed.title+' · 확인시험 보완',reason:'최근 독립 확인에서 '+failed.check.correct+'/'+failed.check.total+'문항을 맞혔습니다. 원리와 새 조건으로 다시 확인합니다.'};
 }
 if(done.has(day)||g?.completed){
   const next=Array.from({length:30},(_,i)=>i+1).filter(d=>!done.has(d)&&!x.guides?.[d]?.completed);
   if(!next.length){let e=elecSummary(),iv=internalExamEvidence(x);if(e?.unresolved)return {kind:'electric',mode:'assistant',title:'남은 취약 유형 보완',reason:'미해결 유형을 다시 공부하고 확인합니다.'};if(!e?.ready&&iv.streak<3)return {kind:'electric',mode:'mock',title:'앱 내 100문항 모의시험 · 150분',reason:'외부 시험 없이 자체 문제은행으로 실전 연습을 진행하고 채점합니다. 이미 푼 문항이 포함될 수 있습니다.'};return {kind:'electric',mode:'stats',title:'실전 준비 상태 확인',reason:e?.ready?'현재 설정된 외부 안전 목표를 충족했습니다. 실제 시험 합격을 보장하지는 않습니다.':'내부 연습 목표는 충족했습니다. 외부 미풀이 시험의 독립 검증은 아직 필요합니다.'}}
   let d=next.find(n=>n>day)||next[0],v=EC.units.find(v=>v.day===d);
   return {kind:'electric',mode:'assistant',title:d+'일차 · '+(v?.title||'실전 종합 훈련'),reason:'이전 일차는 완료했습니다. 원할 때 다음 일차를 시작할 수 있습니다.'};
 }
 return {kind:'electric',mode:'start',title:step?.kind==='external'?'앱 내 100문항 모의시험 · 150분':step?.kind==='externalTopic'?'앱 내 과목별 확인시험':step?.kind==='reflect'?'자동 오답 분석 · 보완 학습':step?.label||(u?.title||day+'일차 · 실전 종합 훈련'),reason:step?.kind==='reteach'||step?.kind==='repair'?'독립 정답률이 부족한 유형을 다시 설명하고 다른 문제로 확인합니다.':step?.kind==='external'||step?.kind==='externalTopic'?'앱 안에서 문제를 풀고 자동 채점합니다. 외부 미풀이 실전 점수와는 별도로 관리합니다.':step?.kind==='reflect'?'기록된 성적과 오답을 분석하여 보완 수업을 배치합니다.':'현재 일차의 학습 순서와 저장된 단계에 맞추어 진행합니다.'};
}
/* Optional thinking work follows core priorities; the cap is not a study target. */
function assistantExtra(date,p){
 if(!practiceReady()||blocked||!p||!validDate(date)||date!==nowDay()||!availableOn(date)||state.assistantV531?.day===date||state.session||practiceData().active||Object.keys(state.pausedSessions||{}).length)return null;
 const course=courseFor[p.g.id],stage=p.phase,deadline=assistantDeadline(p);
 if(!course||p.t.elig==='no'||p.t.written==='failed'||p.t.practical==='failed'||p.overdue||!p.work?.total||!validDate(deadline)||daysBetween(date,deadline)<=14||p.g.id==='elec'&&p.t.written!=='passed')return null;
 const now=Date.now(),v=practiceData();
 if(v.history.some(s=>Number.isFinite(s.completed)&&s.completed<=now&&fmt(new Date(s.completed))===date))return null;
 const remaining=p.work.remaining,trend=assistantTrend(p,date);
 // Independent exam evidence takes precedence over optional reasoning once foundational study is complete.
 if(remaining===0&&p.work.extra>0)return null;
 let available=0;
 for(let d=date,end=datePlus(deadline,-7),i=0;d<end&&i<370;d=datePlus(d,1),i++)if(availableOn(d))available++;
 if(remaining>0&&(!available||remaining>available||trend?.enough&&trend.recent<remaining*7/available))return null;
 const todayPass=(state.learningLog||[]).some(r=>r.pass===true&&r.course===course&&unitById.get(r.uid)?.stage===stage&&r.date===date&&Number.isFinite(r.at)&&r.at<=now&&state.units[r.uid]?.mastered===true);
 if(remaining>0&&!todayPass)return null;
 return P59.assistantSupplement(v,state.units,course,stage,now,practiceExcluded(),state.assistantV531?.result??null);
}
function assistantAction(date=nowDay(),prio=goalPriority(date)){
 const x=readElec(),p=prio[0],reviews=unifiedReviews(date);
 if(blocked)return {kind:'records',title:'기존 학습 기록 복구',reason:'기록 손상을 막기 위해 새 학습 전에 저장 상태를 확인하세요.'};
 if(state.practiceV59?.active&&!practiceReady())return {kind:'records',title:'보충 연습 모듈 확인',reason:'진행 중인 답안은 보존합니다. 온라인에서 앱을 갱신하고 기록을 확인한 뒤 이어가세요.'};
 let repair=false;try{repair=(!x&&!!localStorage.getItem(ELEC_KEY))||(!x&&['upgrade','daily','manual','before','conflict'].some(k=>localStorage.getItem('electric30-recovery-'+k)))}catch{repair=true}
 if(repair)return {kind:'electric',mode:'backup',title:'기존 전기 기록 복구',reason:'원본 또는 복구본을 확인할 필요가 있습니다. 원본을 덮어쓰지 않습니다.'};
 if(x?.session&&(!state.session||(x.session.started||0)>=(state.session.started||0)))return electricNext(x);
 if(state.session)return {kind:'lesson',title:unitById.get(state.session.uid)?.title||'중단한 수업',reason:'작성하던 답안과 풀이 위치에서 이어갑니다.'};
 if(practiceReady()&&state.practiceV59?.active)return {kind:'practice-resume',title:'중단한 자체 연습 이어가기',reason:'저장된 문제 순서와 답안을 그대로 이어갑니다. 시간제한 시험은 기기 시간에 따라 종료 여부를 확인합니다.'};
 const savedLab=knowledgeResume(x);if(savedLab)return savedLab;
 const g=x?.guides?.[x.day];if(g?.phase>0&&!g.completed&&!x.done.includes(x.day))return electricNext(x);
 const paused=Object.values(state.pausedSessions||{}).filter(s=>s&&unitById.has(s.uid)).sort((a,b)=>(b.started||0)-(a.started||0)||a.uid.localeCompare(b.uid))[0];
 if(paused)return {kind:'paused-lesson',id:paused.uid,title:unitById.get(paused.uid).title+' · 중단 수업 이어하기',reason:'저장해 둔 수업의 답안과 단계에서 이어갑니다. 다른 진도를 새로 시작하지 않습니다.'};
 const r=reviews[0];
 if(r)return {kind:'review',reviewKind:r.kind,id:r.id,title:r.title+' · '+(r.taskKind==='reinforce'?'중간 확인':'기억 복습'),reason:r.taskKind==='reinforce'?'최근 실제 복습의 어려움에 따라 정규 복습 사이에 '+r.count+'문제의 중간 확인을 배치했습니다. 기존 기억 차수를 대신하지 않습니다.':r.taskKind==='maintenance'?'장기 유지 복습 시점입니다. 실제 확인 결과에 따라 다음 간격을 조정합니다.':r.date<date?'지나간 복습 일정이 있습니다. 날짜를 임의로 완료 처리하지 않고 실제 인출로 확인합니다.':'오늘 복습할 개념입니다. 새 진도 전에 기억을 확인합니다.'};
 if(!p)return {kind:'study',title:'학습 기록과 취득 목표 확인',reason:'현재 활성화된 취득 목표가 없습니다. 유지 복습은 계속 관리합니다.'};
 if(p.t.written==='failed'||p.t.practical==='failed'||p.overdue)return {kind:'goal',id:p.g.id,title:p.g.name+' · 응시 결과 확인',reason:'다음 시험 회차는 실제 결과를 확인한 뒤 조정합니다.'};
 const isElectric=p.g.id==='elec'&&p.t.written!=='passed',es=isElectric?elecSummary():null,allPast=isElectric&&!(EC.pastSets||[]).some(q=>!x?.pastOffline?.results?.[q.id]||x?.pastOffline?.drafts?.[q.id]),provisional=isElectric&&es?.done===30&&es.mastered===EC.units.length&&!es.unresolved&&allPast&&internalExamEvidence(x).streak>=3,ready=isElectric?(!!es?.ready&&allPast||provisional):p.work.total>0&&p.work.remaining===0&&p.work.extra===0;
 if(!isElectric&&practiceReady()){
  const plan=coachPlansFor(courseFor[p.g.id],p.phase)[0];
  if(plan){const next=unitById.get(plan.next);if(next){const result=plan.action==='manual'?coachManualResult(next.id):null;return {kind:plan.action==='check'?'practice-check':result!==null?'practice-manual':'practice-repair',id:next.id,result,course:next.course,stage:next.stage,title:next.title+(plan.action==='check'?' · 근거 확인 문제':plan.action==='manual'?' · 서술형 자기 점검':' · 답안 근거 기반 보완'),reason:plan.reason}}}
  const rec=P59.recommend(practiceData(),courseFor[p.g.id],p.phase,state.units,state.learningLog,Date.now());if(rec?.mode==='mock')return {kind:'practice-mock',course:courseFor[p.g.id],stage:p.phase,title:p.g.name+' · 자체 종합시험',reason:rec.reason};
  const extra=assistantExtra(date,p);if(extra)return {kind:'assistant-extra',title:extra.title,reason:extra.reason,extra};
 }
 if(ready&&p.t.elig!=='no'){
  const next=prio.slice(1).find(q=>q.t.year===p.t.year&&q.t.elig!=='no'&&!q.overdue&&q.t.written!=='failed'&&q.t.practical!=='failed'&&nextStudy(q.g.id)&&!(q.g.id==='elec'&&q.t.written!=='passed'));
  if(next){const u=nextStudy(next.g.id);return {kind:'unit',id:u.id,title:next.g.short+' 선행 · '+u.title,reason:isElectric&&provisional&&!es.ready?p.g.name+'의 내부 연습 목표를 충족했습니다. 독립 외부 검증은 보류한 채 다음 종목을 선행합니다. 실제 합격으로 처리하지 않습니다.':p.g.name+'의 앱 내 안전 목표를 충족했습니다. 실제 합격으로 처리하지 않고, 응시를 기다리는 동안 다음 자격증을 준비합니다.'}}
 }
 if(isElectric)return electricNext(x);
 if(p.work.total>0&&p.work.remaining===0&&p.work.extra>0)return {kind:'exam-evidence',id:p.g.id,stage:p.phase,title:p.g.name+' · 독립 실전 확인',reason:'앱 기초 단원의 숙달 기록은 완료됐지만 공식 출제기준 전수 검증이나 합격이 확인된 것은 아닙니다. 미풀이·시간제한 실전 점수를 기록하거나 자체 모의시험으로 연습하세요.'};
 const u=nextStudy(p.g.id);
 if(u){const p=personalPath(u.id);return {kind:'unit',id:u.id,title:u.title,reason:p?pathLabel(p)+' · '+p.reason:'현재 시험에 필요한 다음 기초 단원입니다.'}}
 return {kind:'goal',id:p.g.id,title:p.g.name+' · 다음 준비 단계 확인',reason:p.work.total?'기초 단원 학습이 끝났습니다. 독립 실전 점수와 응시 일정을 확인합니다.':'아직 앱에 해당 종목의 전체 학습 과정이 없습니다. 실제 준비 자료와 응시 계획을 확인하세요.'}
}
function deferAssistantExtra(){
 const a=assistantAction();if(a.kind!=='assistant-extra'||blocked)return false;
 state.assistantV531={day:nowDay(),choice:'deferred',result:state.assistantV531?.result??null};save();render();return true
}
function launchAssistantExtra(){
 const a=assistantAction();if(a.kind!=='assistant-extra'||blocked)return false;
 const x=a.extra;
 if(x.kind==='session'){
  const v=practiceData();if(v.active||!x.session||!P59.validSession(x.session,false)||x.session.id!==v.seq+1)return false;
  state.practiceV59={...v,seq:x.session.id,active:x.session};view='practice';state.assistantV531={day:nowDay(),choice:'started',result:null};
 }else{
  if(!practiceData().history.some(s=>s.id===x.result))return false;
  if(x.kind==='repair'){if(!unitById.has(x.uid)||practiceExcluded().includes(x.uid))return false;openPracticeRepair(x.uid)}
  else if(x.kind==='result')openPracticeResult(x.result);
  else return false;
  state.assistantV531={day:nowDay(),choice:'started',result:x.result};
 }
 save();render();window.scrollTo(0,0);return true
}
function launchAssistant(){
 const a=assistantAction();
 if(a.kind==='electric')openElectric(a.mode,a.id??null);
 else if(a.kind==='review')startUnifiedReview(a.reviewKind,a.id);
 else if(a.kind==='unit'||a.kind==='paused-lesson')startUnit(a.id);
 else if(a.kind==='goal')openGoal(a.id);
 else if(a.kind==='assistant-extra')launchAssistantExtra();
 else if(a.kind==='practice-resume')openPracticeActive();
 else if(a.kind==='practice-repair')openPracticeRepair(a.id);
 else if(a.kind==='practice-check')practiceStart(a.course,a.stage,'drill',a.id);
 else if(a.kind==='practice-manual')openPracticeResult(a.result);
 else if(a.kind==='practice-mock')practiceStart(a.course,a.stage,'mock',null);
 else if(a.kind==='exam-evidence'){openView('records');$('exam-evidence-panel')?.scrollIntoView?.({block:'start'})}
 else openView(a.kind==='lesson'?'lesson':a.kind==='records'?'records':'study');
}
function assistantEvidence(date=nowDay(),x=readElec(),s=state){
 const atDay=at=>Number.isFinite(at)?fmt(new Date(at)):'';
 let labAnswers=skillAnswers(x),todayElectric=(x?.history||[]).filter(a=>atDay(a.at)===date);
 let pastToday=Object.values(x?.pastOffline?.results||{}).filter(a=>atDay(a.at)===date);
 let logs=s.learningLog||[],active=[...(s.session?[s.session]:[]),...Object.values(s.pausedSessions||{})];
 let otherAnswers=[...logs,...active].flatMap(a=>Object.values(a.answers||{}));
 let guideSteps=Object.values(x?.guides||{}).flatMap(g=>g.results||[]);
 let from=datePlus(date,-6),inWeek=d=>d>=from&&d<=date,steps=guideSteps.filter(r=>inWeek(atDay(r.at))),answers=(x?.history||[]).filter(r=>inWeek(atDay(r.at))),recentLogs=logs.filter(r=>inWeek(r.date));
 let studyDays=new Set([...steps.map(r=>atDay(r.at)),...answers.map(r=>atDay(r.at)),...recentLogs.map(r=>r.date),...Object.values(x?.pastOffline?.results||{}).map(r=>atDay(r.at)).filter(inWeek),...otherAnswers.map(r=>atDay(r.at)).filter(inWeek),...labAnswers.map(r=>atDay(r.at)).filter(inWeek)]);
 let submittedPractice=practiceReady()?(s.practiceV59?.history||[]).map(p=>({day:atDay(p.completed),answers:p.tasks.filter((t,i)=>P59.answered(P59.task(t),p.answers[i])).length})):[];
 for(const p of submittedPractice)if(p.answers&&inWeek(p.day))studyDays.add(p.day);
 let confirmed=new Set(steps.filter(r=>['practice','repair'].includes(r.kind)&&Number.isInteger(r.cid)&&r.masteryPct>=75).map(r=>'e'+r.cid));
 for(let r of recentLogs)if(r.pass)confirmed.add(r.uid);
 return {answers:todayElectric.length+otherAnswers.filter(a=>atDay(a.at)===date).length+labAnswers.filter(a=>atDay(a.at)===date).length+submittedPractice.filter(p=>p.day===date).reduce((n,p)=>n+p.answers,0),past:pastToday.length,steps:guideSteps.filter(r=>atDay(r.at)===date).length,passes:logs.filter(r=>r.pass&&r.date===date).length,days:studyDays.size,recentConfirmed:confirmed.size};
}
function assistantDeadline(p){
 if(!p)return null;
 const r=p.t.year===2027&&p.t.round?RD.rounds.find(x=>x.r===p.t.round):null;
 if(p.t.written==='passed')return p.t.practicalDate&&p.t.workDate?[p.t.practicalDate,p.t.workDate].sort()[0]:p.t.practicalDate||p.t.workDate||r?.practical[0]||null;
 return p.t.writtenDate||r?.written[0]||null;
}
function assistantTrend(p,date=nowDay()){
 if(!p?.work.total)return null;
 let entries=[],electrical=p.g.id==='elec'&&p.t.written!=='passed';
 if(electrical){
  const x=readElec();
  for(let g of Object.values(x?.guides||{}))for(let r of g.results||[])if(['practice','repair'].includes(r.kind)&&Number.isInteger(r.cid)&&Number.isFinite(r.at)&&r.masteryPct>=75)entries.push({id:'e'+r.cid,date:fmt(new Date(r.at))});
 }else{
  const c=courseById.get(courseFor[p.g.id]);
  for(let r of state.learningLog||[])if(r.pass&&r.course===c?.id&&unitById.get(r.uid)?.stage===p.phase&&validDate(r.date))entries.push({id:r.uid,date:r.date});
 }
 entries=entries.filter(r=>r.date<=date).sort((a,b)=>a.date.localeCompare(b.date));
 const first=new Map();for(let r of entries)if(!first.has(r.id))first.set(r.id,r.date);
 if(!entries.length)return {enough:false,recent:0};
 const from=datePlus(date,-6),recent=[...first.values()].filter(d=>d>=from).length;
 return {enough:daysBetween(entries[0].date,date)>=6,recent};
}
function assistantPlan(prio,date,evidence){
 let p=prio[0];if(!p)return '';
 let deadline=assistantDeadline(p),left=deadline?daysBetween(date,deadline):null,remaining=p.work.remaining,days=left===null?null:Math.max(0,left-7),unavailable=0;
 if(days!==null)for(let d=date;d<datePlus(deadline,-7);d=datePlus(d,1))if(!availableOn(d))unavailable++;
 if(days!==null)days=Math.max(0,days-unavailable);
 let required=days===null||!p.work.total||days===0?null:Math.ceil(remaining*7/days*10)/10;
 let warning=p.t.elig==='no'?'응시자격이 아직 충족되지 않았습니다. 공부는 이어갈 수 있지만 응시 확정은 보류합니다.':p.t.elig==='unknown'?'응시자격을 큐넷에서 확인해야 합니다.':left!==null&&left<=0?'예정 시험 시작일이 지났거나 오늘입니다. 실제 시험일과 응시 결과를 확인하세요.':null;
 let out='<section class="panel"><h3>비서의 시험 준비 점검</h3><div class="list-row"><div class="grow"><b>'+esc(p.g.name)+' '+esc(p.phase)+'</b><small class="source-sub">'+(deadline?esc(deadline)+' · '+(p.t.written==='passed'?(p.t.practicalDate||p.t.workDate?'개인 일정':'공고 실기 시작일'):(p.t.writtenDate?'개인 일정':'공고 필기 시작일')):'시험일 미확정')+'</small></div><b>'+(left===null?'미정':left<0?'경과':left===0?'D-DAY':'D-'+left)+'</b></div>';
 if(p.work.total)out+='<div class="grid2 section">'+metric('남은 기초 숙달',remaining+'/'+p.work.total)+metric('독립 실전 목표',p.work.extra+'회 남음')+'</div>'+bar(pct(p.work.done,p.work.total));
 else out+='<p class="muted">이 종목의 완전한 학습 과정은 아직 제공하지 않습니다.</p>';
 if(days===0&&remaining>0&&left!==null&&left>=0)out+='<div class="notice warn">복습 기간을 제외한 학습 가능일이 부족합니다. 시험일 또는 공부할 수 있는 날짜를 확인하세요.</div>';
 if(unavailable)out+='<p class="muted">학습 불가일 '+unavailable+'일을 제외하여 계획을 다시 계산했습니다.</p>';
 if(required!==null&&left>0){
  out+='<p>시험 전 7일을 종합 복습·실전에 남긴다면 주당 약 <b>'+required+'단원</b>의 기초 확인이 필요합니다. 단원별 난도가 다르므로 참고용입니다.</p>';
  const trend=assistantTrend(p,date);
  if(remaining&&trend?.enough)out+='<div class="notice '+(trend.recent<required?'warn':'')+'">최근 7일 새로 독립 확인을 통과한 단원 '+trend.recent+'개. '+(trend.recent<required?'현재 속도는 필요한 평균보다 낮습니다. 밀린 단원을 중복 계산하지 않고 남은 날짜로 다시 배치했습니다.':'현재 속도는 필요한 평균 이상입니다. 무리해서 진도를 넘기지 않고 복습·실전 준비를 이어갑니다.')+'</div>';
  else if(remaining)out+='<p class="muted">아직 7일치 학습 근거가 부족해 속도와 일정 위험을 단정하지 않습니다.</p>';
 }
 out+='<p class="muted">최근 7일: 학습 증거 '+evidence.days+'일 · 독립 확인 통과 '+evidence.recentConfirmed+'개 단원 (재확인 포함). 학습 결과와 응시 상태가 바뀔 때 다시 계산합니다.</p>';
 if(warning)out+='<div class="notice warn">'+esc(warning)+' '+btn('응시 계획 확인',"openGoal('"+p.g.id+"')",'mini')+'</div>';
 out+='<p class="footnote">기초 숙달·기억 복습·실전 준비는 별개입니다. 합격 가능성을 임의의 확률로 표시하지 않습니다.</p></section>';
 return out;
}
/* v5.13: read-only, qualification-first navigation. No new stored fields. */
const dashIcons={
 elec:'<path d="M13 2 4 14h7l-1 8 10-12h-7l1-8Z"/>',
 safety:'<path d="M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>',
 fire:'<path d="M12 22c-4.5 0-8-3-8-7 0-4 2.5-7 5-9 .2 3 1.2 4 2 4 2-2 3-5 2-8 4 3 7 7 7 12 0 5-3.5 8-8 8Z"/><path d="M12 22c-2 0-3-2-3-4 0-2 1.5-3.5 3-5 1.5 1.5 3 3 3 5 0 2-1 4-3 4Z"/>',
 book:'<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/>',
 calc:'<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 6h8M8 11h2m4 0h2M8 15h2m4 0h2M8 18h2m4 0h2"/>',
 repeat:'<path d="M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/>',
 exam:'<rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m9 11 2 2 4-4M9 17h6"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2"/>',
 arrow:'<path d="m9 6 6 6-6 6"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 chart:'<path d="M3 3v18h18M8 16v-5m5 5V7m5 9v-3"/>'
};
function dashIcon(id){return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(dashIcons[id]||dashIcons.target)+'</svg>'}
function dashStage(id,stage,e=elecSummary()){
 const g=goal(id),c=courseById.get(courseFor[id]);if(!g)return null;
 if(id==='elec'&&stage==='필기'){
  let issue=false;try{issue=!e&&!!localStorage.getItem(ELEC_KEY)}catch{issue=true}
  const total=EC.units.length;
  return {stage,done:e?.mastered||0,total,unknown:issue,detail:issue?'기록 확인 필요':e?e.done+'/30일차 완료':'저장 기록 없음',route:issue?"openElectric('backup')":"openElectric('resume')"};
 }
 const list=(c?.units||[]).filter(u=>u.stage===stage);if(!list.length)return null;
 let done=list.filter(u=>state.units[u.id]?.mastered).length,attempted=list.filter(u=>state.units[u.id]).length,
  pending=list.find(u=>state.session?.uid===u.id||state.pausedSessions?.[u.id]);
 return {stage,done,total:list.length,unknown:blocked,detail:blocked?'기록 확인 필요':pending?'이어할 수업 있음':attempted?'학습 '+attempted+'단원':done?'숙달 기록 있음':'학습 전',route:"openCourse('"+c.id+"','"+stage+"')"};
}
function dashTrack(id,t){
 if(!t)return '';
 let ratio=t.unknown?'—':t.done+'/'+t.total,n=t.unknown?0:pct(t.done,t.total);
 return '<button type="button" class="dash-track" data-goal="'+esc(id)+'" data-stage="'+esc(t.stage)+'" aria-label="'+esc(goal(id).name+' '+t.stage+' 학습으로 이동 · '+(t.unknown?'기록 확인 필요':t.done+'/'+t.total+'단원 숙달'))+'" onclick="'+esc(t.route)+'"><span class="dash-track-top"><b>'+esc(t.stage)+'</b>'+dashIcon('arrow')+'</span><span class="dash-track-number">'+esc(ratio)+'<small>단원</small></span><span class="dash-meter" role="progressbar" aria-label="'+esc(t.stage+' 숙달률')+'" aria-valuemin="0" aria-valuemax="100"'+(t.unknown?'':' aria-valuenow="'+n+'"')+'><i style="width:'+n+'%"></i></span><span class="dash-track-note">'+esc(t.detail)+'</span></button>'
}
function qualificationOverview(e=elecSummary(),quick=false){
 let ids=['elec','safety','fire'].filter(id=>goal(id)&&courseById.has(courseFor[id]));
 return '<section class="dash-overview" aria-label="자격증별 진도"><div class="dash-section-heading"><div><h2>내 자격증</h2><p>필기·실기 진도에서 바로 학습하기</p></div>'+(quick?btn('추천 학습','launchAssistant()','mini primary'):'<span class="dash-count">'+ids.length+'개 과정</span>')+'</div><div class="dash-qual-grid">'+ids.map(id=>{
  const g=goal(id),t=target(id),w=dashStage(id,'필기',e),p=dashStage(id,'실기',e),main=t.written==='passed'?p:w,route=main?.route||"openGoal('"+id+"')",meta=t.year+'년'+(t.round?' 제'+t.round+'회':' · 회차 미정');
  return '<article class="dash-qual dash-'+id+'"><div class="dash-qual-head"><button type="button" class="dash-qual-title" onclick="'+esc(route)+'" aria-label="'+esc(g.name+' 학습으로 이동')+'"><span class="dash-qual-icon">'+dashIcon(id)+'</span><span><strong>'+esc(id==='fire'?'소방설비산업기사(전기)':g.name)+'</strong><small>'+esc(meta)+(t.practical==='passed'?' · 취득 완료':'')+'</small></span></button><button type="button" class="dash-schedule" onclick="'+esc("openGoal('"+id+"')")+'" aria-label="'+esc(g.name+' 일정 및 응시 정보')+'">'+dashIcon('calendar')+'<span>일정</span></button></div><div class="dash-tracks">'+dashTrack(id,w)+dashTrack(id,p)+'</div></article>'
 }).join('')+'</div><p class="dash-progress-note">진도는 앱의 실제 단원 숙달 기준이며 공식 시험 합격률이 아닙니다.</p></section>'
}
function futureGoalsPanel(){
 const list=goals().filter(g=>!['elec','safety','fire'].includes(g.id));
 if(!list.length)return '';
 return '<details class="dash-group dash-future"><summary><span class="dash-group-icon">'+dashIcon('target')+'</span><span>장기 취득 목표 <small>'+list.length+'종 · 로드맵</small></span></summary><div class="dash-group-body">'+list.map(g=>{let t=target(g.id);return '<div class="dash-future-row"><span class="goal-icon" style="--c:'+gcolor(g.id)+'">'+esc(g.icon||'＋')+'</span><div class="grow"><b>'+esc(g.name)+'</b><small class="source-sub">'+esc(t.year+'년 목표 · '+(t.practical==='passed'?'취득 완료':'앱 내 학습 과정 준비 전'))+'</small></div>'+btn('일정',"openGoal('"+g.id+"')",'mini')+'</div>'}).join('')+btn('전체 로드맵 보기',"openView('roadmap')",'wide')+'</div></details>'
}
function dashTool(icon,title,sub,action,kind){
 return '<button type="button" class="dash-tool dash-tool-'+kind+'" onclick="'+esc(action)+'"><span class="dash-tool-icon">'+dashIcon(icon)+'</span><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></button>'
}
function workspaceTools(reviews=unifiedReviews()){
 const available=practiceReady();
 return '<section class="dash-tools" aria-label="학습 도구"><div class="dash-section-heading"><div><h2>학습 도구</h2><p>목적에 맞는 화면으로 이동</p></div></div><div class="dash-tool-grid">'+dashTool('book','교재·검색','개념과 공식',"openView('library')",'book')+dashTool('calc','문제 풀이',available?'변형·계산':'기초 학습',available?"openPracticeHub(null,'drill')":"openView('study')",'calc')+dashTool('repeat','기억 복습',reviews.length?reviews.length+'개 대기':'복습 일정',"openView('reviews')",'repeat')+dashTool('exam','모의시험','시간제한',available?"openPracticeHub(null,'mock')":"openElectric('mock')",'exam')+'</div></section>'
}
function dashGroup(title,description,icon,content,kind='plain',opened=false){
 if(!content)return '';
 return '<details class="dash-group dash-group-'+kind+'"'+(opened?' open':'')+'><summary><span class="dash-group-icon">'+dashIcon(icon)+'</span><span>'+esc(title)+'<small>'+esc(description)+'</small></span></summary><div class="dash-group-body">'+content+'</div></details>'
}
/* v5.22: scope navigation; topic mapping is not official completeness or mastery. */
const COVERAGE_GUIDE=[
 {
  "id": "elec-theory",
  "title": "전기산업기사 필기",
  "period": "2027~2029년",
  "official": "https://www.q-net.or.kr/crf005.do?id=crf00501&jmCd=2140&jobSearch=N",
  "evidence": "과목·게시 기간·검정형식 공식 확인. 주요항목은 공개 2차 요약과 대조.",
  "secondary": "https://exam.martius.kr/licenses/electrical-industrial-engineer/study",
  "rows": [
   [
    "회로이론",
    [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13,
     14,
     15
    ],
    "기초 전기, 회로 해석, 교류·과도·고조파·대칭좌표·단자망. 세부 공식·문항 전수 대조 필요."
   ],
   [
    "전기자기학",
    [
     16,
     17,
     18,
     19,
     20,
     21,
     22,
     23
    ],
    "정전·자기·유도·전자계. 특수 해법과 경계조건 문제의 범위 확인 필요."
   ],
   [
    "전기기기",
    [
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31,
     32
    ],
    "직류·변압·유도·동기·전력변환·제어. 교류정류자기 등 별도 기종 보강 필요."
   ],
   [
    "전력공학",
    [
     33,
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41
    ],
    "발변전·송배전·보호·배선. 개별 개폐기 및 운용 세부범위 확인 필요."
   ],
   [
    "전기설비기술기준",
    [
     42,
     43,
     44,
     45,
     46,
     47,
     48,
     49,
     50
    ],
    "총칙·저압·고압·철도·분산전원. 법정 수치·표·예외·시행일 전수 확인 필요."
   ]
  ]
 },
 {
  "id": "elec-practical",
  "title": "전기산업기사 실기",
  "period": "2027~2029년",
  "official": "https://www.q-net.or.kr/crf005.do?id=crf00501&jmCd=2140&jobSearch=N",
  "evidence": "공식: 전기설비설계 및 관리, 필답형 2시간. 아래는 2차 공개 주요항목을 기준으로 연결한 자체 학습 지도.",
  "secondary": "https://exam.martius.kr/licenses/electrical-industrial-engineer/study",
  "rows": [
   [
    "전기계획",
    [
     "ep03",
     "ep16"
    ],
    "수요와 용량·경제성, 예비전원 및 저장장치 범위 보강."
   ],
   [
    "전기설계",
    [
     "ep01",
     "ep02",
     "ep09",
     "ep10",
     "ep12",
     "ep13"
    ],
    "계산·도면·피뢰 개념 보강. 실제 설계도서와 법규 세부 조건 미검증."
   ],
   [
    "자동제어 운용",
    [
     "ep14",
     "ep15"
    ],
    "유접점·PLC 비교 및 전동기. 실제 프로그램 설계·법정 안전 요건 미검증."
   ],
   [
    "전기설비 운용 및 유지관리",
    [
     "ep04",
     "ep05",
     "ep06",
     "ep07",
     "ep08",
     "ep11",
     "ep16"
    ],
    "변압·보호·계측·역률·유지관리·예비전원. 설비별 실제 절차 및 검사 기준 미검증."
   ],
   [
    "감리: 계획·여건조사·행정·안전·기성준공·설계검토",
    [
     "ep02",
     "ep08",
     "ep12"
    ],
    "감리 업무 개념과 문서 일치·상태 관측 보강. 업무별 법정 권한·시점·서식·적용 기준은 전수 검토 필요."
   ]
  ]
 },
 {
  "id": "safety-core",
  "title": "산업안전산업기사",
  "period": "2027~2029년",
  "official": "https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=2381&jmInfoDivCcd=B0",
  "evidence": "공식: 출제기준 게시 기간 및 필답형+작업형 확인. 공개 2차 자료들은 2027년 기계·건설 통합 및 80문항·120분을 안내하지만, 공식 첨부와 해당 연도 시행 법령을 직접 대조하지 못해 시험 형식은 확정 반영하지 않음.",
  "secondary": "https://ecbt.kr/cert/industrial-engineer-industrial-safety/revision-2027",
  "rows": [
   [
    "산업재해 예방 및 안전보건교육",
    [
     "sa01",
     "sa03",
     "sa04",
     "sa16"
    ],
    "조직·재해통계·교육·보호구·표지·산업심리 보강. 세부 법규와 수치 미검증."
   ],
   [
    "인간공학 및 위험성 평가·관리",
    [
     "sa02",
     "sa05",
     "sa06",
     "sa15"
    ],
    "인간공학·위험 평가·FTA·노출 및 Work Sampling 보강."
   ],
   [
    "기계·기구 및 건설 안전",
    [
     "sa07",
     "sa08",
     "sa14"
    ],
    "기계·운반·가시설·비파괴검사·안전관리비 개념 보강. 과목 통합은 2차 자료 안내."
   ],
   [
    "전기 및 화학설비 안전",
    [
     "sa09",
     "sa10",
     "sa11",
     "sa12",
     "sa13"
    ],
    "감전·과전류·정전기·방폭·SDS·밀폐·연소. 설비별 법정 기준과 안전 실무 전수 대조 필요."
   ],
   [
    "실기: 산업안전 실무",
    [
     "sa17",
     "sa18",
     "sa19",
     "sa20"
    ],
    "자체 가상 상황 및 필답형 연습. 공식 영상 작업형·채점표·전체 범위를 대체하지 않음."
   ]
  ]
 },
 {
  "id": "fire-core",
  "title": "소방설비산업기사(전기)",
  "period": "2026~2027년",
  "official": "https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=2910&jmInfoDivCcd=B0",
  "evidence": "공식: 필기 4과목, 실기 소방전기시설설계 및 시공 실무, 필답형 2시간 30분. 아래 단원 연결은 자체 분류.",
  "secondary": null,
  "rows": [
   [
    "소방원론",
    [
     "fi01",
     "fi02",
     "fi03"
    ],
    "연소·열전달·약제·건축방화와 연기 원리 보강. 세부항목 확인 필요."
   ],
   [
    "소방전기일반",
    [
     "fi04",
     "fi05",
     "fi06",
     "fi07",
     26,
     31
    ],
    "회로·전력·릴레이·전압강하·변압기·전력변환 연계. 전자회로 세부 범위 보강 필요."
   ],
   [
    "소방관계법규",
    [
     "fi08"
    ],
    "법령 체계·적용 시점. 개별 법률·하위법령·수치·예외는 공식 원문 확인 필요."
   ],
   [
    "소방전기시설의 구조 및 원리",
    [
     "fi09",
     "fi10",
     "fi11",
     "fi12",
     "fi13",
     "fi14"
    ],
    "감지·속보·누전경보·비상전력·통신보조·연동 개념 보강. 설비별 상세 NFPC/NFTC 미검증."
   ],
   [
    "실기: 설계 및 시공 실무",
    [
     "fi15",
     "fi16",
     "fi17",
     "fi18"
    ],
    "회로·축전지·도면·물량·공량 개념. 설계도서와 감리·준공·점검의 세부 요구 미검증."
   ]
  ]
 }
];
// v5.37: original scope reinforcement, read-only; never graded as official exam evidence.
const SCOPE_V537=[
 [
  "elec-theory",
  17,
  "전위와 경계조건",
  "전위는 전하 1 C당 위치에 따른 에너지입니다. 전계는 전위가 공간에서 감소하는 방향과 정도입니다. 전하가 없는 일정 유전율 영역의 전위는 라플라스 방정식 ∇²V=0을 만족하며, 전하밀도 ρ가 있으면 푸아송 방정식 ∇²V=−ρ/ε를 사용합니다. 경계의 전위나 전하 조건을 알아야 해가 결정됩니다.",
  "평행판 사이 0.02 m, 왼쪽 100 V, 오른쪽 0 V, 가장자리 효과 무시. 전계의 크기와 방향은?",
  "V(x)=100−5000x (x는 m). E=−dV/dx=5000 V/m, 높은 전위에서 낮은 전위 쪽. 내부 전하가 없어도 전계가 존재할 수 있습니다.",
  "복잡한 형상·영상법과 실제 기출 난도는 추가 대조 필요."
 ],
 [
  "elec-theory",
  18,
  "도체계 전위계수와 전하 결합",
  "여러 도체의 전위는 자기 도체뿐 아니라 다른 도체의 전하에도 영향을 받습니다. 선형 유전체의 정전계에서 Vᵢ=ΣpᵢⱼQⱼ입니다. pᵢⱼ의 단위는 V/C이고, 전하가 바뀌면 모든 전위를 함께 검토해야 합니다.",
  "가상 도체계에서 p11=4×10⁶, p12=1×10⁶ V/C, Q1=2 μC, Q2=−1 μC일 때 V1?",
  "V1=8−1=7 V. Q2를 0으로 두면 8 V가 되어 이웃 도체의 효과를 놓칩니다.",
  "용량·유도계수의 부호 규약과 공식 세세항목 추가 확인."
 ],
 [
  "elec-theory",
  20,
  "전류가 만드는 자계의 거리 의존성",
  "전류는 주변에 자기장을 형성합니다. 무한히 긴 가는 직선 도체의 진공 자계 세기는 H=I/(2πr), 자속밀도 B=μ₀H입니다. 이는 비오·사바르 법칙을 직선 도체에 적용한 특수한 결과이므로 유한 길이나 코일에 그대로 쓰지 않습니다.",
  "10 A 직선 도체에서 0.05 m와 0.10 m 떨어진 지점의 B 비와 각각의 B는? (μ₀=4π×10⁻⁷ H/m)",
  "B=μ₀I/(2πr), 각각 40 μT와 20 μT, 비 2:1. 방향은 오른손 법칙으로 판단합니다.",
  "유한 도체·원형 코일·여러 전류의 벡터 합 추가 훈련."
 ],
 [
  "elec-theory",
  15,
  "4단자 회로의 종속 연결",
  "전압·전류 두 상태를 행렬로 연결하면 두 회로의 종속 연결을 행렬 곱으로 표현할 수 있습니다. 전류 방향을 처음부터 통일해야 합니다. 전달행렬에서 직렬 임피던스 Z의 행렬은 [1 Z; 0 1], 병렬 어드미턴스 Y는 [1 0; Y 1]입니다.",
  "직렬 2 Ω 뒤에 병렬 0.25 S가 있는 이상 2단망의 ABCD는?",
  "곱 [1 2;0 1][1 0;0.25 1]=[1.5 2;0.25 1]. A,D는 무차원, B는 Ω, C는 S입니다. 순서를 바꾸면 일반적으로 다른 행렬이 됩니다.",
  "부호 규약과 상호성·영상 임피던스 등 별도 확인."
 ],
 [
  "elec-theory",
  35,
  "송전선로의 손실과 전압강하 분리",
  "송전선에서 저항은 열손실을 만들고 리액턴스도 전압 변화에 영향을 줍니다. 평형 3상에서 각 상 저항 R이면 동손은 3I²R입니다. 전압강하는 전류의 역률과 선로 임피던스에도 의존합니다.",
  "선전류 80 A, 상당 저항 0.25 Ω인 평형 3상 선로의 저항손실? 전류가 두 배가 되면?",
  "3×80²×0.25=4800 W. 160 A이면 19.2 kW로 4배. 이 값만으로 실제 전압강하 전체를 결정할 수 없습니다.",
  "장거리 선로·분포정수·전력원선도 난도 확인."
 ],
 [
  "elec-practical",
  "ep03",
  "부등률과 수용률을 연결한 용량 계획",
  "수용률은 개별 설비용량에 대한 최대수요 비율이고, 부등률은 각 부하의 최대수요 합을 전체 동시 최대수요로 나눈 값입니다. 서로 다른 시각의 개별 최대값을 단순 합하면 필요한 용량을 과대 추정할 수 있습니다.",
  "설치용량 100 kW와 80 kW, 수용률 각각 0.6과 0.5, 부등률 1.25, 동시 최대역률 0.8이면 요구 피상전력은?",
  "개별 최대수요 60+40=100 kW. 동시 최대 100/1.25=80 kW. S=80/0.8=100 kVA. 실제 정격 선택에는 여유·기동·열 조건 검토가 필요합니다.",
  "실제 설비 정격과 공식 출제 세부 조건 미검증."
 ],
 [
  "elec-practical",
  "ep07",
  "서로 다른 기준의 퍼유닛 환산",
  "퍼유닛은 실제 값을 기준값으로 나눈 비율입니다. 같은 전압 기준에서 임피던스 퍼유닛은 기준용량에 비례합니다. 서로 다른 용량 기준의 퍼센트 임피던스를 그냥 더하면 계산이 틀립니다.",
  "10 MVA 기준 5%인 전원과 5 MVA 기준 4%인 변압기가 직렬이다. 전압 기준이 같고 저항 무시, 10 MVA 공통 기준 단락용량은?",
  "변압기 4%×10/5=8%. 합 13%, Ssc=10/0.13≈76.92 MVA. 실제 단락 계산에는 계통의 기준전압과 임피던스 각도도 확인해야 합니다.",
  "실제 보호 설계 지침이 아닌 가상 시험 모형."
 ],
 [
  "elec-practical",
  "ep11",
  "역률 개선 전후 전류와 손실",
  "유효전력이 같아도 무효전력이 줄면 피상전력과 전류가 감소합니다. 콘덴서는 지상 무효전력을 일부 상쇄하지만 유효전력을 공급하는 장치가 아닙니다.",
  "3상 400 V에서 30 kW 부하 역률 0.6을 0.8로 개선. 필요한 보상용 무효전력과 개선 전후 선전류는?",
  "Q보상=30(1.3333−0.75)=17.5 kvar. I전=30000/(√3×400×0.6)≈72.17 A, I후≈54.13 A. 같은 저항이면 손실비 (0.6/0.8)²=0.5625.",
  "고조파·과보상·전압변동과 실제 선정 기준은 별도."
 ],
 [
  "elec-practical",
  "ep14",
  "시퀀스의 상태와 정지 조건",
  "자기유지는 순간 시작 신호가 사라져도 보조접점으로 동작 상태를 유지하는 논리입니다. 정지 조건과 보호 조건은 시작보다 우선해야 합니다. 여기서는 전기 조작이 아닌 가상의 논리식만 분석합니다.",
  "가상 상태 Mnext=(Start OR M) AND StopOK AND ProtectOK. M=1, Start=0, StopOK=1, ProtectOK=0이면 다음 상태? 이후 ProtectOK=1이고 Start=0이면?",
  "첫 상태는 0. 그 다음에도 M=0, Start=0이므로 0. 보호가 회복되었다고 자동 재시작한다고 가정하면 안 됩니다.",
  "실제 안전회로·PLC 프로그램·도면·법정 요건 검증 별도."
 ],
 [
  "elec-practical",
  "ep02",
  "설계·시공·준공 기록의 불일치 판단",
  "단선도는 장비 연결의 계획을 나타내지만 실제 설치상태와 다를 수 있습니다. 감리는 설계문서, 현장 확인, 변경 승인, 검사기록을 구분하여 일치 여부를 판단합니다. 계산이 맞아도 문서와 실물이 다르면 검토가 필요합니다.",
  "설계 도면에는 A 설비, 준공 기록에는 B 설비가 적혀 있고 시험 결과만 적합이다. 확인해야 할 증거 세 가지와 판단은?",
  "승인된 변경 이력, 실제 설치·명판 확인 기록, B 설비 기준의 시험 및 준공도서 일치 여부. 시험 적합만으로 설계변경 적합을 단정하지 않습니다.",
  "법정 권한·절차·서식·승인 시점은 공식 원문 확인 필요."
 ],
 [
  "safety-core",
  "sa01",
  "재해비용과 예방 투자 판단",
  "직접비는 치료·보상 등 직접 지출, 간접비는 작업 중단·재작업·조사 등 사건에 수반되는 추가 손실입니다. 분류와 집계 범위가 달라지면 금액도 달라집니다. 금액만으로 생명·법적 의무의 가치를 환산할 수 없습니다.",
  "가상 사례에서 직접비 300만 원, 중단손실 120만 원, 재작업비 80만 원. 같은 손실이 연 3회 예상될 때 연간 비용은?",
  "1회 500만 원, 연간 기대비용 1500만 원. 중복 집계 및 추정 불확실성을 확인해야 하며, 법정 예방 의무는 비용 비교만으로 생략할 수 없습니다.",
  "실제 법정 회계·예산 편성 기준 미검증."
 ],
 [
  "safety-core",
  "sa05",
  "작업표본법으로 작업 상태 추정",
  "작업표본법은 무작위 시점의 관찰로 작업 상태의 비율을 추정합니다. 연속시간 측정과 달라서 표본의 시간대·업무 편향이 중요합니다. 표본이 독립적이고 대표성 있다고 가정해야 단순 비율을 사용할 수 있습니다.",
  "서로 무작위로 선정된 200번 관찰 중 32번이 불편한 작업 자세로 기록됐다. 비율과 한계는?",
  "32/200=16%. 이것은 관찰된 비율이지 개별 근로자의 정확한 노출시간이나 법적 적합성 판정이 아닙니다. 교대·업무·관찰 의존성을 확인합니다.",
  "실제 인간공학 평가기준과 표본설계는 별도."
 ],
 [
  "safety-core",
  "sa06",
  "FTA 공통원인과 확률 계산",
  "FTA는 최상위 사고에서 원인으로 거슬러 올라가는 논리 모형입니다. 독립사건의 AND 확률은 곱이지만 공통 원인이 있다면 독립 가정이 깨질 수 있습니다. 수치는 가상 연습에만 적용됩니다.",
  "독립적인 A,B의 고장확률이 0.02와 0.03이고 둘 다 발생해야 사고라면? 공통 전원 고장이 있다면 왜 다시 검토해야 하는가?",
  "독립이라면 0.0006=0.06%. 공통 전원 고장 시 두 사건이 동시에 발생하기 쉬우므로 조건부 확률 또는 공통원인 모형이 필요합니다.",
  "실제 설비 고장률과 안전성 판정에는 사용하지 않음."
 ],
 [
  "safety-core",
  "sa10",
  "과전류 차단과 누설전류 검출의 차이",
  "과전류 보호는 부하전류가 허용 조건을 벗어나는지를 보고, 누설전류 보호는 회로를 나간 전류와 돌아온 전류의 불균형을 검출하는 방식입니다. 한 종류가 언제나 다른 종류의 보호를 대신하지는 않습니다.",
  "가상 단상 회로에 들어간 전류 4.000 A, 돌아온 전류 3.980 A. 차이의 크기와 무엇을 의미하는가?",
  "20 mA의 불균형. 누설 경로 등을 의심하는 정보지만 이 수치만으로 차단 여부·인체 위험·법적 적합성을 판정할 수 없습니다. 기기의 정격 및 상태 확인이 필요합니다.",
  "2027년 항목 구분은 2차 비교 자료 기준. 법정 정격·예외 미검증."
 ],
 [
  "safety-core",
  "sa12",
  "가연성 혼합물의 범위 판단",
  "폭발 가능 농도 범위는 가연성 물질과 공기의 혼합에 관한 개념이며 온도·압력·산소 농도 등 조건에 따라 달라집니다. 범위 밖이라는 한 번의 측정으로 안전이 증명되는 것은 아닙니다.",
  "가상의 실험 자료에서 가연범위가 2~8 vol%이고 측정치가 5 vol%일 때 해석은? 다른 지점에서 1 vol%라면?",
  "5%는 가상의 범위 안, 1%는 해당 조건의 범위 아래. 그러나 시간·위치별 농도 변화, 측정 오차, 점화원 등을 알지 못하므로 실제 안전 여부는 판단할 수 없습니다.",
  "실제 물질 한계 수치·현장 작업절차 대신 가상 개념 훈련."
 ],
 [
  "fire-core",
  "fi04",
  "브리지 회로와 측정기 입력",
  "브리지는 두 분압점의 전위를 비교하는 회로입니다. 계측기의 입력저항이 충분히 크다고 가정하면 회로가 계측 때문에 달라지지 않습니다. 분압점의 전위차가 0인 조건을 평형이라고 합니다.",
  "12 V 공급. 왼쪽 가지 위 2 Ω 아래 4 Ω, 오른쪽 위 3 Ω 아래 6 Ω. 두 중점의 전위차?",
  "왼쪽 12×4/6=8 V, 오른쪽 12×6/9=8 V, 차이는 0 V. 저항 비가 같기 때문입니다.",
  "실제 감지·수신 회로에 직접 적용하지 않음."
 ],
 [
  "fire-core",
  "fi11",
  "말단저항 감시와 상태 판별",
  "감시회로는 정상 상태에서도 기준 신호를 확인하여 단선 등 이상을 구분할 수 있게 설계됩니다. 말단저항을 사용하는 방식에서는 전기적으로 관측된 값과 회로 조건을 비교합니다. 기기별 회로와 판단 기준은 다릅니다.",
  "가상 수신기 기준이 정상 4 kΩ, 단락에 가까움 0 Ω, 단선에 가까움 무한대이다. 관측값 4 kΩ과 무한대의 해석은?",
  "이 가상 모형에서 각각 정상 관측과 단선 의심입니다. 실측 수치 하나가 감지기의 작동이나 배선 전체 적합을 증명하지는 않습니다.",
  "4 kΩ은 가상 값이며 실제 NFPC/NFTC·제조사 규격이 아님."
 ],
 [
  "fire-core",
  "fi13",
  "축전지의 대기·경보 용량 합산",
  "축전지의 Ah는 전류를 시간에 걸쳐 적분한 전하량을 뜻합니다. 전류가 단계별로 다르면 각 단계의 A×h를 더합니다. 정격 Ah와 실제 사용 가능 Ah는 온도·방전 조건·노화에 따라 다릅니다.",
  "가상의 요구 조건이 대기 0.4 A로 8시간, 경보 2 A로 0.5시간이다. 이론 소요량과 가상 여유계수 1.25 적용량은?",
  "0.4×8+2×0.5=4.2 Ah, ×1.25=5.25 Ah. 이 시간과 계수는 문제에서 준 가상 값이지 법정 기준이 아닙니다.",
  "시험일 기준의 설비별 시간·용량 산정 요건 미검증."
 ],
 [
  "fire-core",
  "fi17",
  "가상 도면의 수량·공량 및 검산",
  "도면의 기기 수량과 배선 길이, 단가·공량 단위를 각각 확인해야 합니다. 공량은 가상의 단위 수량당 인력 투입량입니다. 같은 도면이어도 공통구간을 중복 집계하면 자재량이 틀립니다.",
  "가상 도면에서 감지기 12개, 수신기 1개, 고유 배선구간 30+20+10 m. 문제에서 감지기 0.15 인·일/개, 수신기 0.5 인·일/개라면 기기 공량과 배선 길이는?",
  "12×0.15+1×0.5=2.3 인·일. 배선 60 m. 실제 도체 가닥 수·예비 길이·포설 조건과 배선 공량은 별도입니다.",
  "실제 품셈·설비 도면·법정 산정 기준 미검증."
 ],
 [
  "fire-core",
  "fi08",
  "법규와 성능·기술기준의 적용시점",
  "법률·시행령·시행규칙·화재안전성능기준·화재안전기술기준은 서로 역할과 적용 범위가 다릅니다. 같은 설비라도 대상 건축물·변경 시기·경과조치에 따라 적용 조건이 달라질 수 있습니다.",
  "교재의 수치와 시험일 기준의 공식 문서가 다를 때 세 가지를 먼저 확인한다면?",
  "문서의 종류와 권위, 해당 기준의 시행일과 경과조치, 설비 및 대상의 적용 범위. 오래된 기출 수치를 그대로 일반화하지 않습니다.",
  "법령 조문·수치·예외 전수 검증이 필요한 영역."
 ]
];
function scopeV537Panel(course){
 const rows=SCOPE_V537.filter(r=>r[0]===course);
 if(!rows.length)return '';
 return '<section class="section"><h4>세부 범위 보완 · '+rows.length+'개 자체 응용</h4><p class="footnote">이 목록은 누락 가능성 및 심화 연습을 점검하기 위한 자체 교재입니다. 공식 첨부 원문의 완전 대조·실제 기출 난도 보정은 아직 수행하지 않았습니다. 진도·점수에 영향을 주지 않습니다.</p>'+rows.map(([g,id,t,why,q,a,limit])=>'<details class="section panel"><summary><b>'+esc(t)+'</b></summary><p>'+esc(why)+'</p><p><b>혼자 풀기:</b> '+esc(q)+'</p><details><summary>풀이와 검산</summary><p>'+esc(a)+'</p></details><p class="footnote">'+esc(limit)+'</p>'+btn('관련 정규 단원',typeof id==='number'?"openElectric('reference',"+id+")":"knowledgeCourseOpen('"+id+"')",'mini')+'</details>').join('')+'</section>';
}
function coveragePanel(course=null){
 const items=COVERAGE_GUIDE.filter(g=>!course||g.id===course);
 if(!items.length)return '';
 return '<section class="panel coverage-guide"><div class="eyebrow">EXAM SCOPE · 2026.12.07 확인</div><h3>출제범위 지도와 보완 교재</h3><p class="muted">단원 105개 심층화와 공식 출제기준 충족은 다른 판단입니다. 이 지도는 학습 연결과 남은 검증 항목을 표시하며, 실제 숙달·합격률을 계산하지 않습니다. 정규 105단원 전체를 주제에 연결했으며, 세부 범위 보완 교재를 추가했습니다. 공식 첨부 기준 세부항목 전수 대조는 미완료입니다.</p>'+items.map(g=>'<details class="section coverage-course"><summary><b>'+esc(g.title)+' · '+esc(g.period)+'</b></summary><p class="footnote">'+esc(g.evidence)+'</p><p><a class="source" href="'+esc(g.official)+'" target="_blank" rel="noopener noreferrer">Q-Net 공식 종목 정보 및 출제기준</a>'+(g.secondary?' · <a class="source" href="'+esc(g.secondary)+'" target="_blank" rel="noopener noreferrer">주요항목 참고(2차 자료)</a>':'')+'</p>'+g.rows.map(([topic,ids,note])=>'<div class="section coverage-row"><b>'+esc(topic)+'</b><p class="muted">'+esc(note)+'</p><div class="row wrap">'+ids.map(id=>{const unit=typeof id==='number'?ELECTRIC_UNITS.get(id):unitById.get(id);if(!unit)return '';return btn((typeof id==='number'?'전기 필기 · ':'')+unit.title,typeof id==='number'?"openElectric('reference',"+id+")":"knowledgeCourseOpen('"+id+"')",'mini')}).join('')+'</div></div>').join('')+scopeV537Panel(g.id)+'</details>').join('')+'</section>';
}

function sourceAuditPanel(){
 if(!QUALITY)return '';
 const rows=QUALITY.scopeAudit(COVERAGE_GUIDE,EC,CS);
 return '<section class="panel quality-scope"><h3>출제기준 검증 장부 · 2026.12.08</h3><p class="footnote">공식 게시 기간과 교육용 단원 연결을 확인했습니다. 공식 범위 충족률은 미산정이며 첨부 원문 SHA-256 및 세부항목 대조는 원문 확보 후에만 기록합니다.</p>'+QUALITY.sourceRegistry.map(s=>'<div class="list-row"><div class="grow"><b>'+esc(s.name)+'</b><small class="source-sub">'+esc(s.from+' ~ '+s.to)+'</small><p>'+esc(s.notes)+'</p><a class="source" href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">Q-Net 공식 게시 위치</a></div>'+badge('원문 미확보')+'</div>').join('')+rows.map(r=>'<p>'+esc(COVERAGE_GUIDE.find(g=>g.id===r.id)?.title||r.id)+' · 내부 연결 '+r.linked+'/'+r.total+' 단원'+(r.cross.length?' · 다른 과정 참고 '+r.cross.length+'개':'')+(r.missing.length?' · 연결 누락 '+r.missing.length+'개':'')+'</p>').join('')+'</section>'
}
function qualityEvidencePanel(){
 if(!QUALITY||blocked||!practiceReady())return '';
 const q=QUALITY.evidence({courses:CS,electric:readElec(),records:state.units,logs:state.learningLog,practice:practiceData(),engine:P59,today:nowDay(),groups:TRANSFER_GROUPS});
 const has=r=>Object.values(r.regular).some(Boolean)||Object.values(r.practice).some(Boolean)||Object.values(r.transfer).some(Boolean)||Object.values(r.manual).some(Boolean)||r.retentionDates;
 const rows=q.rows.filter(has);
 let out='<section class="panel quality-evidence"><h3>개념별 학습 근거</h3><p class="footnote">최근 30일 정규 최신 완료 답안과 보충 문항군, 전이 유형 보존 기록 내 첫/최신 결과를 구분합니다. 이해력·지능 점수나 오답 원인으로 합산하지 않습니다.</p>';
 if(q.archived)out+='<p class="footnote">장기 보관으로 이동한 '+q.archived+'회는 현재 분석에서 제외됩니다.</p>';
 if(!rows.length)out+='<p>정규 또는 보충 연습에서 비교할 답안 근거가 아직 없습니다.</p>';
 for(const r of rows){const u=unitById.get(r.id);if(!u)continue;const t=r.transfer,m=r.manual,p=r.practice,l=r.regular;
 out+='<details class="section"><summary><b>'+esc(u.title)+'</b> · '+esc(courseById.get(r.course)?.title||r.course)+'</summary><p>정규 객관식: 독립 정답 '+l.correct+' · 오답 '+l.wrong+' · 도움 '+l.helped+' · 미응답 '+l.missing+' · 도움 여부 미기록 '+l.unknown+'</p><p>보충 객관 채점: 정답 '+p.correct+' · 오답 '+p.wrong+' · 단위/형식 '+p.format+' · 미응답 '+p.missing+'</p><p>전이 유형: 보존 첫 시도 '+t.firstCorrect+'/'+(t.firstCorrect+t.firstWrong+t.firstMissing)+' · 최신 '+t.latestCorrect+'/'+(t.latestCorrect+t.latestWrong+t.latestMissing)+' · 반복 '+t.repeat+'개 문항군</p><p>서술 자기 점검: 충족 '+m.met+' · 부족 '+m.notMet+' · 미확인 '+m.unchecked+' · 미응답 '+m.missing+'</p><p>저장된 간격 복습 성공일 '+r.retentionDates+'일 (채점 방식 혼재)</p>'+btn('관련 교재 확인',"knowledgeCourseOpen('"+r.id+"')",'mini')+'</details>'}
 const electric=q.electricDates.filter(r=>r.dates>0);
 out+='<p class="muted">전기 필기: 간격 복습 성공일 기록 '+electric.length+'개 개념 · 4일 이상 '+electric.filter(r=>r.dates>=4).length+'개. 최초 인출과 구별합니다.</p>';
 if(q.overlaps.length)out+='<h4>여러 단원에 걸친 오답 관측</h4>'+q.overlaps.slice(0,6).map(g=>'<p>'+esc(g.map(id=>unitById.get(id)?.title||id).join(' / '))+'</p>').join('')+'<p class="footnote">연결된 단원에 오답이 함께 관측된 것이며 공통 원인을 확정하지 않습니다.</p>';
 return out+'</section>'
}
function qualityPlanPanel(prio,date){
 if(!QUALITY||blocked)return '';
 const p=prio[0],deadline=assistantDeadline(p);if(!p||!deadline||!p.work.total||deadline<=date)return '';
 let end=datePlus(deadline,-7);if(end<date)end=deadline;
 const pending=pendingUnits(p.g.id,p.t),reviews=unifiedReviews(date,true),a=QUALITY.allocation({start:date,end,units:pending,reviews,available:availableOn,weight:d=>state.off[d]?state.prefs.rest:state.prefs.work}),first=a.days[0],due=unifiedReviews(date),trend=assistantTrend(p,date);
 let out='<section class="panel quality-plan"><h3>복습을 반영한 남은 학습 계획</h3><p>지금 복습 '+due.length+'개 · 남은 기초 단원 '+pending.length+'개 · '+a.days.length+'일 학습 가능</p>';
 if(first)out+='<p><b>'+esc(first.date===date?'오늘':first.date)+'</b> · 복습 계획 '+first.reviews+'개 · 새로 확인할 단원 '+first.units.length+'개</p>'+first.units.slice(0,4).map(u=>'<p>· '+esc(u.title)+'</p>').join('');
 if(a.unallocated||a.unplacedReviews)out+='<p class="notice warn">기간 내 배치하지 못한 새 단원 '+a.unallocated+'개 · 복습 '+a.unplacedReviews+'개. 일정 확인이 필요합니다.</p>';
 if(trend?.enough)out+='<p>최근 7일 첫 독립 확인 '+trend.recent+'개 단원 (보존 이력 기준)</p>';
 return out+'<p class="footnote">복습 예정에 따라 새 진도 상대 가중치를 최대 절반으로 낮추는 계획 휴리스틱입니다. 실제 시간이나 합격률 예측이 아니며, 중단 수업·기존 복습일·숙달 판정을 변경하지 않습니다. 비서의 현재 추천을 먼저 진행하세요.</p>'+btn('학습 달력 보기',"openCal(nowDay())",'secondary wide')+'</section>'
}
function libraryPage(){
 return '<div class="eyebrow">REFERENCE LIBRARY</div><h1>교재와 개념 검색</h1><p class="muted">공식 유도·원리·단계별 예제를 다시 읽습니다. 정규 학습 기록은 바뀌지 않습니다.</p>' +sourceAuditPanel()+coveragePanel()+knowledgeSummary()+textbookPanel()+CS.map(c=>'<section class="panel dash-library-course"><h3>'+esc(c.title)+'</h3>'+(PRACTICAL_VIEW?.referenceList(c,btn)||btn('수업 목록 보기',"openCourse('"+c.id+"')",'wide'))+'</section>').join('')+btn('학습으로 돌아가기',"openView('study')",'wide')
}
/* v5.56 candidate: isolated mock navigation. No legacy state writes. */
function mockCandidatePanel(){
 return '<section class="panel"><h3>전기산업기사 실전 모의시험</h3><p class="muted">필기 100문항 · 실기 12문항 · 자동 저장 및 별도 오답 보완 기록. 정규 진도와 별개입니다.</p><div class="row wrap"><a class="btn primary" href="/cert/mock-v555.html">모의시험 시작·재개</a><a class="btn" href="/cert/mock-v555.html#wrong">모의시험 오답 기록</a></div></section>'
}
function mockReturnLink(){return '<a class="btn wide" href="/cert/mock-v555.html#wrong">모의시험 오답 기록으로 돌아가기</a>'}
let mockReferenceUnit=null;
function openMockReference(hash){
 const t=/^#mock-reference-theory-(0|[1-9][0-9]?)$/.exec(hash),p=/^#mock-reference-practical-(ep(?:0[1-9]|1[0-6]))$/.exec(hash);
 if(t&&ELECTRIC_UNITS.has(Number(t[1]))){mockReferenceUnit=Number(t[1]);openView('mock-reference');return}
 if(p&&unitById.has(p[1])){
  if(state.session||state.pausedSessions?.[p[1]]){mockReferenceUnit=p[1];openView('mock-reference');return}
  knowledgeCourseOpen(p[1]);return
 }
}
function mockReferencePage(){
 if(typeof mockReferenceUnit==='string')return '<section class="panel"><h2>진행 중인 실기 평가 보호</h2><p>진행 중이거나 중단된 해당 수업의 확인시험을 먼저 마무리한 후 참고 자료를 여세요.</p>'+mockReturnLink()+'</section>';
 const u=ELECTRIC_UNITS.get(mockReferenceUnit),x=readElec();
 if(!u)return mockCandidatePanel();
 // The legacy embedded openReference can mark an active answer as helped.
 // Render the existing curriculum data in the shell instead, without booting that engine.
 if(x?.session||x?.skillLab?.active)return '<section class="panel"><h2>진행 중인 필기 평가 보호</h2><p>현재 정규 답안의 도움 사용 기록을 변경하지 않도록, 진행 중인 평가를 마친 뒤 교재를 확인하세요.</p>'+mockReturnLink()+'</section>';
 const d=INQUIRY[u.id];
 return '<div class="eyebrow">MOCK REVIEW · READ ONLY</div><h1>'+esc(u.title)+'</h1><section class="panel"><p class="muted">모의시험 보완 자료 · 정규 학습 기록에는 반영되지 않습니다.</p><div class="concept-note">'+mathText(u.formula||'')+'</div><p>'+mathText(u.summary||'')+'</p>'+(d?d.sections.map(([h,ps])=>'<h3 class="section">'+esc(h)+'</h3>'+ps.map(p=>'<p>'+mathText(p)+'</p>').join('')).join(''):'')+btn('기존 지식 지도에서 관련 개념 보기','openKnowledgeMap('+u.id+')','wide')+'</section>'+mockReturnLink();
}
function reviewsPage(){
 const due=unifiedReviews(),all=unifiedReviews(nowDay(),true);
 return '<div class="eyebrow">MEMORY REVIEW</div><h1>기억 복습</h1><p class="muted">각 자격증의 실제 복습 대기 항목과 다음 일정을 확인합니다.</p><section class="panel dash-review-panel"><div class="section-head"><h3>지금 복습할 개념</h3><b>'+due.length+'개</b></div>'+(due.length?unifiedReviewRows(due):'<p>오늘 예정된 복습이 없습니다.</p>')+'</section>'+dashGroup('전체 기억 일정',all.length+'개 항목','calendar',all.length?unifiedReviewRows(all):'<p class="muted">아직 저장된 복습 일정이 없습니다.</p>','review')+adaptiveLearningPanel()+weaknessPanel()+mockCandidatePanel()+btn('오늘로 돌아가기',"openView('today')",'wide')
}

function todayPage(){
 const date=nowDay(),prio=goalPriority(date),p=prio[0],reviews=unifiedReviews(date),x=readElec(),e=elecSummary(),ev=assistantEvidence(date,x),a=assistantAction(date,prio);
 let brief=p?'우선 목표 · '+p.g.name+' '+p.phase:'활성 목표와 유지 복습 확인';
 let out='<div class="dash-welcome"><div><div class="eyebrow">PERSONAL STUDY ASSISTANT</div><h1>오늘의 학습</h1><p class="muted">'+esc(date)+' · '+esc(brief)+'</p></div></div>';
 const urgent=['records','lesson','paused-lesson','practice-resume'].includes(a.kind)||a.kind==='electric'&&(a.mode==='backup'||!!x?.session);
 // Preserve the three-card first-screen layout while adding an immediate shortcut.
 if(!urgent)out+=qualificationOverview(e,true);
 out+='<section class="dash-next"><div class="dash-next-head"><span class="dash-next-icon">'+dashIcon(a.kind==='records'?'chart':'target')+'</span><span>비서가 추천하는 지금 할 일</span></div><h2>'+esc(a.title)+'</h2><p>'+esc(a.reason)+'</p>'+(a.kind==='assistant-extra'?'<p class="footnote">정규 진도 확인 후의 선택형 사고 훈련 · 오늘 1회 이내</p>':'')+btn(a.kind==='goal'?'응시 계획 확인':a.kind==='records'||a.mode==='backup'?'기록 확인':a.kind==='study'?'목표 확인':a.kind==='exam-evidence'?'실전 확인 및 기록':(['lesson','paused-lesson','practice-resume'].includes(a.kind)||a.kind==='electric'&&x?.session?'이어서 공부하기':'지금 공부 시작하기'),'launchAssistant()','primary wide')+(a.kind==='assistant-extra'?btn('오늘은 정규 학습만','deferAssistantExtra()','secondary wide'):'')+((!x||!x.done.length&&!x.history?.length&&!x.session)&&p?.g.id==='elec'?btn('기존 전기 기록 복원',"openView('records')",'secondary wide'):'')+(x&&x.done.length&&!x.session&&!blocked&&p?.g.id==='elec'&&p.t.written!=='passed'?btn('시간이 부족할 때 · 복습 5문제',"openElectric('micro')",'secondary wide'):'')+(!availableOn(date)?'<p class="muted">오늘은 학습 불가일입니다. 원할 때만 공부하세요.</p>':'')+'</section>';
 if(urgent)out+=qualificationOverview(e);
 if(!x||!x.done.length&&!x.history?.length&&!x.session)out+='<div class="notice">이전 기록이 있다면 앱을 삭제하지 말고 JSON 백업을 가져오세요. Safari와 홈 화면 앱의 저장 공간이 다를 수 있습니다. '+btn('이전 기록 가져오기',"$('importFile').click()",'mini')+'</div>';
 out+='<div class="dash-activity" aria-label="오늘 학습 활동"><span><small>오늘 답안</small><b>'+ev.answers+'<small>개</small></b></span><span><small>기출 채점</small><b>'+ev.past+'<small>개</small></b></span><span><small>지금 복습</small><b>'+reviews.length+'<small>개</small></b></span></div>'+workspaceTools(reviews);
 let reviewContent=(reviews.length?unifiedReviewRows(reviews.slice(0,6))+btn('전체 복습 일정',"openView('reviews')",'wide'):'')+rootReviewPanel(null,null,true)+coachPanel()+weaknessPanel(x)+adaptiveLearningPanel(x);
 out+=dashGroup('사고 패턴 · 자기 이해','확신도 · 반복 신호 · 판단 변화','chart',metaPanel(null,true)+qualityEvidencePanel(),'plain');
 out+=dashGroup('복습과 취약 개념',reviews.length?'복습 '+reviews.length+'개 대기':'기억 관리 및 보완 근거','repeat',reviewContent,'review');
 out+=dashGroup('교재·실전 훈련 상세','개념 검색 · 연습 기록 · 자체 시험','book',practicePanel()+textbookPanel(x)+knowledgeSummary(x)+internalEvidencePanel(),'book');
 const upcoming=nextEvents(date).slice(0,3),warn=conflicts(),next=upcoming[0];
 const preview=next?rangeLabel(next.start,next.end)+' · '+next.title:'예정된 일정이 없습니다';
 const alerts=warn.length?'<section class="dash-alerts"><h3>일정 충돌 확인</h3>'+warn.map(w=>'<div class="conflict">'+esc(w)+'</div>').join('')+'</section>':'';
 const focusDate=next&&next.start>date?next.start:date;
 out+=dashGroup('다가오는 시험 일정', (warn.length?'일정 충돌 '+warn.length+'건 · ':'')+preview,'calendar',
  alerts+eventRows(upcoming)+btn('달력에서 보기',"openCal('"+focusDate+"')",'wide'),'schedule');
 out+=dashGroup('시험 준비 점검','남은 기초 숙달·응시자격·학습 속도','exam',adminPanel(date)+assistantPlan(prio,date,ev)+qualityPlanPanel(prio,date),'exam');
 let paused=Object.keys(state.pausedSessions||{});
 if(paused.length)out+=dashGroup('중단 수업',paused.length+'개 이어하기','book',paused.map(id=>'<div class="list-row"><div class="grow">'+esc(unitById.get(id)?.title||id)+'</div>'+btn('이어하기',"startUnit('"+id+"')",'mini')+'</div>').join(''),'book');
 out+=futureGoalsPanel()+dashGroup('일정 조정','공부하기 어려운 날 반영','calendar','<p class="muted">공부할 수 없는 날만 알려주세요. 쉬는 날에도 원하면 공부할 수 있습니다.</p>'+btn(availableOn(date)?'오늘은 공부하기 어려워요':'오늘 학습 가능으로 변경',"toggleUnavailable('"+date+"')",'wide')+btn('다른 날짜 조정','openCal(nowDay())','wide'),'plain');
 return out
}
function logMinutes(n){if(blocked)return;let d=nowDay();state.study[d]=Math.min(1440,(state.study[d]||0)+n);save();render()}
function toggleOff(){if(blocked)return;let d=nowDay();state.off[d]=!state.off[d];save();render()}
function calendarEvents(){return events().filter(e=>filterGoal==='all'||e.goal===filterGoal)}
function monthInfo(y,m){return RD.months[y]?.[m-1]}
function actualStudyBands(d){
 const x=readElec(),atDay=at=>Number.isFinite(at)?fmt(new Date(at)):'',out=[];
 const lab=skillAnswers(x).filter(a=>atDay(a.at)===d).length,answers=(x?.history||[]).filter(a=>atDay(a.at)===d).length+lab,past=Object.values(x?.pastOffline?.results||{}).filter(a=>atDay(a.at)===d).length;
 const steps=Object.values(x?.guides||{}).flatMap(g=>g.results||[]).filter(r=>atDay(r.at)===d);
 const unitIds=[...new Set(steps.filter(r=>Number.isInteger(r.cid)).map(r=>r.cid))];
 if(answers||past||steps.length)out.push({goal:'elec',title:'전기 필기 실제 기록 · 답안 '+answers+'개 · 기출 채점 '+past+'개'+(steps.length?' · 학습 단계 '+steps.length+'개':''),status:'completed',units:unitIds.map(id=>ELECTRIC_UNITS.get(id)).filter(Boolean)});
 for(let [gid,cid] of Object.entries(courseFor)){
  let logs=(state.learningLog||[]).filter(r=>r.course===cid&&r.date===d),active=[...(state.session?[state.session]:[]),...Object.values(state.pausedSessions||{})].filter(s=>unitById.get(s.uid)?.course===cid);
  let answers=[...logs,...active].flatMap(r=>Object.values(r.answers||{})).filter(a=>atDay(a.at)===d).length;
  if(!logs.length&&!answers)continue;
  let units=[...new Set([...logs.map(r=>r.uid),...active.filter(r=>Object.values(r.answers||{}).some(a=>atDay(a.at)===d)).map(r=>r.uid)])].map(id=>unitById.get(id)).filter(Boolean);
  out.push({goal:gid,title:goal(gid)?.short+' 실제 기록 · 답안 '+answers+'개 · 독립 확인 통과 '+logs.filter(r=>r.pass).length+'회',status:'completed',units});
 }return out;
}
function studyBands(d){
 let y=Number(d.slice(0,4)),m=Number(d.slice(5,7)),out=[],today=nowDay();
 if(d>=today&&!availableOn(d)){let actual=actualStudyBands(d).filter(p=>filterGoal==='all'||p.goal===filterGoal);return [...actual,{goal:'review',title:'학습 불가일 · 진도는 다음 가능일에 재배치',status:'unavailable'}]}
 if(d<today){
  // Original plan is context for past dates, not evidence of completed study.
  out=(y===2026||y===2027?RD.phase2027.filter(p=>p.start<=d&&p.end>=d):monthInfo(y,m)?[{goal:monthInfo(y,m).goal,title:monthInfo(y,m).title,status:'plan'}]:[]).map(p=>({...p,title:'초기 계획 · '+p.title}));
 }else{
  for(let g of goals()){
   let t=target(g.id);if(t.practical==='passed'||t.practical==='deferred'||t.written==='deferred'||t.elig==='no')continue;
   let r=t.year===2027&&t.round?RD.rounds.find(x=>x.r===t.round):null;
   if(r){
    let wEnd=t.writtenDate||r.written[1],wStart=datePlus(r.written[0],g.id==='elec'?-70:-38),pEnd=t.practicalDate||r.practical[1],pStart=datePlus(wEnd,1);
    if(t.written==='passed'){pStart=today;let w=workload(g.id,t);if(d>=pStart&&d<=pEnd)out.push({goal:g.id,title:g.short+' 실기 · '+(w.total?w.remaining+'단원 남음 / ':'')+w.extra+'회 실전 목표',status:'live',units:scheduledUnits(g,t,d,'실기')})}
    else if(d>=wStart&&d<=wEnd){let w=workload(g.id,t);out.push({goal:g.id,title:g.short+' 필기 · '+(w.total?w.remaining+'단원 남음 / ':'')+w.extra+'회 실전 목표',status:'live',units:scheduledUnits(g,t,d,'필기')})}
    else if(d>=pStart&&d<=pEnd&&t.written!=='failed')out.push({goal:g.id,title:g.short+' 실기 준비 (필기 통과 시)',status:'conditional'});
   }else if(t.year===y){let plan=monthInfo(g.year,m);if(plan?.goal===g.id)out.push({goal:g.id,title:plan.title+' · 조건부',status:'conditional'});else if(!RD.goals.some(x=>x.id===g.id)||g.year!==t.year&&g.year===2027)out.push({goal:g.id,title:g.short+' · 회차 미정, 응시 계획 확인',status:'conditional'})}
  }
 }
 let review=unifiedReviews(today,true).filter(t=>t.date===d).filter(t=>filterGoal==='all'||(t.kind==='electric'?'elec':Object.keys(courseFor).find(k=>courseFor[k]===unitById.get(t.id)?.course))===filterGoal);
 out=[...actualStudyBands(d),...out].filter(p=>filterGoal==='all'||p.goal===filterGoal);if(review.length)out.push({goal:'review',title:'예정 기억 복습 '+review.length+'단원',status:'review'});
 return out
}
function calMove(n){let d=new Date(calYear,calMonth-1+n,1);calYear=d.getFullYear();calMonth=d.getMonth()+1;selectedDate=fmt(d);render()}
function calJump(y,m){calYear=Number(y);calMonth=Number(m);selectedDate=fmt(new Date(calYear,calMonth-1,1));render()}
function selectDay(d){if(validDate(d)){selectedDate=d;render()}}
function calendarPage(){
 let ev=calendarEvents(),first=new Date(calYear,calMonth-1,1),start=first.getDay(),n=new Date(calYear,calMonth,0).getDate(),year=calYear,m=calMonth,today=nowDay();
 let head='<div class="calendar-toolbar">'+btn('‹','calMove(-1)','mini')+'<h2>'+year+'년 '+m+'월</h2>'+btn('›','calMove(1)','mini')+'</div>';
 head+='<div class="row wrap"><select aria-label="연도" style="width:110px" onchange="calJump(this.value,'+m+')">'+[2026,2027,2028,2029,2030,2031,2032,2033,2034,2035].map(y=>'<option '+(y===year?'selected':'')+'>'+y+'</option>').join('')+'</select><select aria-label="월" style="width:83px" onchange="calJump('+year+',this.value)">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===m?'selected':'')+'>'+(i+1)+'월</option>').join('')+'</select>'+btn('오늘','openCal(nowDay())','mini')+'</div><label class="label">자격증 필터</label><select onchange="filterGoal=this.value;render()" aria-label="자격증">'+['<option value="all">전체</option>',...goals().map(g=>'<option value="'+esc(g.id)+'" '+(filterGoal===g.id?'selected':'')+'>'+esc(g.name)+'</option>')].join('')+'</select>';
 let cells=['일','월','화','수','목','금','토'].map(x=>'<div class="weekday">'+x+'</div>');
 for(let i=0;i<start;i++)cells.push('<div class="cell empty"></div>');
 for(let i=1;i<=n;i++){
  let d=fmt(new Date(year,m-1,i)),dayEvents=ev.filter(e=>e.start<=d&&e.end>=d),bands=studyBands(d);
  let mini=dayEvents.filter(e=>e.type!=='docs'||e.start===d||e.end===d).sort((a,b)=>Number(b.start===d)-Number(a.start===d));
  cells.push('<button class="cell '+(d===today?'today ':'')+(d===selectedDate?'selected ':'')+(!availableOn(d)?'unavailable':'')+'" aria-label="'+d+'" onclick="selectDay(\''+d+'\')"><span class="day-number">'+i+'</span>'+mini.slice(0,2).map(e=>'<span class="event-chip" style="--c:'+gcolor(e.goal)+'">'+esc(goal(e.goal)?.short||'')+' '+esc(eventShort[e.type]||'개인시험')+'</span>').join('')+bands.slice(0,2).map(p=>'<span class="study-chip '+(p.status==='review'?'review':p.status==='completed'?'completed':'')+'" title="'+esc(p.title)+'" style="--c:'+gcolor(p.goal)+'"></span>').join('')+(mini.length>2?'<span class="more">+'+(mini.length-2)+'</span>':'')+'</button>')
 }
 let dayEvents=ev.filter(e=>e.start<=selectedDate&&e.end>=selectedDate),band=studyBands(selectedDate);
 let monthStart=fmt(first),monthEnd=fmt(new Date(year,m,0)),monthEvents=ev.filter(e=>e.start<=monthEnd&&e.end>=monthStart),mi=monthInfo(year,m);
 return '<div class="eyebrow">EXAM & STUDY CALENDAR</div><h1>시험 달력</h1><p class="muted">공고 일정과 개인 학습계획을 함께 봅니다.</p><div class="columns"><section class="panel">'+head+'<div class="legend">'+goals().filter(g=>filterGoal==='all'||g.id===filterGoal).map(g=>'<span><i style="--c:'+gcolor(g.id)+'"></i>'+esc(g.short)+'</span>').join('')+'</div><div class="calendar-grid">'+cells.join('')+'</div><p class="footnote">색 막대: 학습 계획 및 실제 기록. 짧은 녹색 막대는 실제 학습 기록, 황색은 복습 예정입니다. 날짜를 선택하면 계획과 수행 기록을 구분해 확인합니다.</p>'+btn('2027년 시험 일정 · 알림 포함 .ics 저장','exportCalendar()','wide')+'</section><div><section class="panel"><h3>'+esc(selectedDate)+' 일정</h3>'+eventRows(dayEvents)+(selectedDate>=today?btn(availableOn(selectedDate)?'이 날 공부하기 어려움':'학습 가능일로 복원',"toggleUnavailable('"+selectedDate+"')",'wide'):'')+(band.length?'<div class="line"></div><h3>학습 계획</h3>'+band.map(p=>'<div class="list-row"><span class="dot" style="--c:'+gcolor(p.goal)+'"></span><div class="grow"><b>'+esc(p.title)+'</b>'+(p.units?.length?'<div class="plan-status">'+p.units.map(u=>esc(u.title)).join(' · ')+'</div>':p.status==='live'?'<small class="source-sub">복습·문제풀이·실전 보완 시간</small>':'')+'</div></div>').join(''):'')+'</section><section class="panel"><h3>이번 달 일정</h3>'+eventRows(monthEvents)+(!monthEvents.length&&year>=2028?'<p class="footnote">이후 연도의 공식 시험일은 미공고입니다. 회차별 시행계획 발표 후 등록하세요.</p>':'')+'</section>'+(mi?'<section class="panel"><div class="eyebrow">BASELINE · 최초 월별 로드맵</div><h3>'+esc(mi.title)+'</h3><p class="muted">목표 '+mi.hours+'시간</p>'+taskRows(year,mi)+'</section>':'')+'</div></div><p class="footnote">2027 시험일정: <a class="source" href="'+esc(RD.official)+'" target="_blank" rel="noopener">큐넷 시행공고</a> · 종목별 개인 응시일과 시간은 별도 안내 우선. 2028년 이후는 확정 시험일이 아닙니다.</p>'
}
function taskKey(y,m,i){return y+'-'+m+'-'+i}
function taskRows(y,m){return m.tasks.map((t,i)=>{let k=taskKey(y,m.month,i),done=!!state.checks[k];return '<label class="check-row '+(done?'done':'')+'"><input type="checkbox" '+(done?'checked':'')+' onchange="setTask(\''+k+'\',this.checked)"><span>'+esc(t)+'</span></label>'}).join('')+'<div class="gate"><b>다음 단계 기준</b><br>'+esc(m.gate)+'</div>'}
function setTask(k,v){if(!/^\d{4}-\d{1,2}-\d+$/.test(k)||blocked)return;state.checks[k]=!!v;save();let label=document.activeElement?.closest?.('.check-row');if(label)label.classList.toggle('done',!!v)}
function roadmapPage(){
 let list=RD.months[roadYear]||RD.months[2027],all=list.reduce((n,m)=>n+m.tasks.length,0),done=list.reduce((n,m)=>n+m.tasks.filter((_,i)=>state.checks[taskKey(roadYear,m.month,i)]).length,0),hours=list.reduce((n,m)=>n+m.hours,0);
 return '<div class="eyebrow">FIVE YEAR ROADMAP</div><h1>2027–2031 로드맵</h1><p class="muted">조건을 확인하고, 취득과 현장 역량을 함께 쌓습니다.</p><div class="year-tabs">'+Object.keys(RD.months).map(y=>btn(y,'roadYear='+y+';render()',+y===roadYear?'on':'')).join('')+'</div><section class="hero"><div class="eyebrow">'+roadYear+' · YEAR '+(roadYear-2026)+'</div><h2>'+esc(futureLabels[roadYear])+'</h2><div class="grid2 section">'+metric('연간 학습 예산',hours+'h')+metric('월별 행동 완료',done+'/'+all)+'</div>'+bar(pct(done,all))+'<p class="muted">'+(roadYear===2027?'공고 일정 기반. 학습 기간은 목표값입니다.':'응시자격·공식 시행계획 및 이전 결과에 따라 조정하는 조건부 목표입니다.')+'</p></section><div class="timeline">'+list.map(m=>'<details class="month-block" style="--c:'+gcolor(m.goal)+'" '+(m.month===1?'open':'')+'><summary><span class="date-label">'+m.month+'월 · '+m.hours+'h</span><h3 style="display:inline;font-size:14px;margin-left:7px">'+esc(m.title)+'</h3></summary><div class="tasks">'+taskRows(roadYear,m)+'</div>'+btn('이 달 달력','openCal(\''+roadYear+'-'+String(m.month).padStart(2,'0')+'-01\')','mini wide')+'</details>').join('')+'</div><section class="panel"><h3>일정 조정 원칙</h3><p>1. 이전 시험 결과가 좋지 않으면 다음 응시 회차와 충돌부터 확인합니다. 2. 기사 응시자격이 충족되지 않으면 기사 시험일을 확정하지 않습니다. 3. 초기 월별 로드맵은 보존합니다. 실제 달력·오늘의 추천 학습은 남은 단원, 복습, 모의시험과 회차 변경에 맞춰 갱신됩니다.</p><p class="footnote">기사 응시자격은 산업기사 취득 후 동일·유사 분야 인정 실무경력 1년 등 여러 경로가 있습니다. <a class="source" href="'+esc(RD.qualification)+'" target="_blank" rel="noopener">큐넷 응시자격 공식 안내</a></p></section>'
}
function transferPanel(){
 let items=CS.flatMap(c=>c.units.map(u=>({u,c,e:sharedEvidence(u)}))).filter(x=>x.e?.strong&&!state.units[x.u.id]?.mastered);
 return '<section class="panel"><h3>자격증 간 지식 연결</h3><p class="footnote">공통 개념의 이전 숙달 기록을 참고합니다. 다른 단원의 숙달만으로 새 단원의 설명을 건너뛰지 않습니다. 종목별 직접 풀이 근거와 정규 확인시험을 별도로 확인합니다.</p>'+
 (items.length?items.slice(0,10).map(({u,c,e})=>'<div class="list-row"><div class="grow"><b>'+esc(u.title)+'</b><small class="source-sub">'+esc(c.title)+'</small><small class="source-sub">연결된 숙달: '+esc(e.sources.slice(0,2).map(x=>x.label).join(' / '))+'</small></div>'+btn('학습',"startUnit('"+u.id+"')",'mini secondary')+'</div>').join(''):'<p class="muted">전기·다른 과정의 숙달 기록이 쌓이면 관련 단원이 여기에 표시됩니다.</p>')+'</section>'
}
function courseCards(){return CS.map(c=>{let p=courseProgress(c);return '<section class="panel"><div class="eyebrow">CORE STUDY PACK · 기초 과정</div><h3>'+esc(c.title)+'</h3><p class="muted">'+esc(c.desc)+'</p>'+bar(pct(p.done,p.total))+'<small>숙달 '+p.done+'/'+p.total+' · 시작 '+p.attempted+'개</small>'+btn('수업 목록 보기',"openCourse('"+c.id+"')",'primary wide')+'</section>'}).join('')}
function studyPage(){
 return '<div class="dash-welcome"><div><div class="eyebrow">LEARNING LIBRARY</div><h1>자격증 학습</h1><p class="muted">공부할 자격증이나 도구를 선택하세요.</p></div></div>'+qualificationOverview()+workspaceTools()+dashGroup('자격증 간 지식 연결','공통개념 숙달과 독립 확인','target',transferPanel(),'book')+futureGoalsPanel()+btn('자격증 목표 추가','addGoalPage()','wide')
}
function goalPage(){
 let g=goal(activeGoal);if(!g)return studyPage();let t=target(g.id),id=g.id,r=t.year===2027&&t.round?RD.rounds.find(x=>x.r===t.round):null;
 let stateOpts=v=>Object.entries(examStatus).map(([k,l])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+l+'</option>').join('');
 return '<div class="eyebrow">QUALIFICATION PLAN</div><div class="row">'+gicon(g)+'<h1>'+esc(g.name)+'</h1></div><p class="muted">'+esc(g.kind||'추가 목표')+' · '+esc(g.target||'')+'</p><section class="panel"><h3>응시 계획</h3><form onsubmit="saveGoal(event,\''+esc(id)+'\')"><div class="form-grid"><div><label class="label">목표 연도</label><select name="year">'+Array.from({length:9},(_,i)=>2027+i).map(y=>'<option '+(t.year===y?'selected':'')+'>'+y+'</option>').join('')+'</select></div><div><label class="label">회차</label><select name="round"><option value="">미정</option>'+[1,2,3].map(n=>'<option value="'+n+'" '+(t.round===n?'selected':'')+'>제'+n+'회</option>').join('')+'</select></div></div><label class="label">응시자격</label><select name="elig">'+[['unknown','미확인'],['confirmed','심사/자가진단 후 확인'],['no','미충족']].map(([v,l])=>'<option value="'+v+'" '+(t.elig===v?'selected':'')+'>'+l+'</option>').join('')+'</select><div class="form-grid"><div><label class="label">필기 결과</label><select name="written">'+stateOpts(t.written)+'</select></div><div><label class="label">실기 결과</label><select name="practical">'+stateOpts(t.practical)+'</select></div></div><label class="label">개인 필기 응시일</label><input type="date" name="writtenDate" value="'+esc(t.writtenDate)+'"><label class="label">개인 실기 응시일</label><input type="date" name="practicalDate" value="'+esc(t.practicalDate)+'"><label class="label">작업형 날짜 (해당 시)</label><input type="date" name="workDate" value="'+esc(t.workDate)+'"><label class="label">메모</label><textarea name="memo" maxlength="1500" placeholder="응시자격 서류, 시험장, 휴무 계획">'+esc(t.memo||'')+'</textarea><button class="btn primary wide" type="submit">변경 저장</button></form><p class="footnote">실제 시험일과 합격 여부는 직접 입력합니다. 큐넷 계정과 자동 연동되지 않습니다.</p>'+
 (t.written==='failed'||t.practical==='failed'?'<div class="notice warn">불합격 기록을 보존한 채 다음 회차로 이동할 수 있습니다. '+(t.written==='passed'?'필기 합격 유지 여부는 면제 유효기간 확인 후 선택하세요.':'')+'</div>'+btn('다음 회차로 조정',"retryGoal('"+id+"')",'secondary wide'):'')+'</section>'+
 '<section class="panel"><h3>응시자격 서류 확인</h3><p class="muted">'+(attemptDocs(t)==='submitted'?'제출 완료':attemptDocs(t)==='notRequired'?'제출 불필요 확인':'미확인')+'</p>'+(['registered','passed'].includes(t.written)&&!t.carryWritten?btn('제출 완료',"markDocs('"+id+"','submitted')",'mini')+btn('제출 불필요 확인',"markDocs('"+id+"','notRequired')",'mini')+btn('미확인으로 변경',"markDocs('"+id+"','unknown')",'mini'):'')+'</section><section class="panel"><h3>현재 시험 일정</h3>'+(r?eventRows(events().filter(e=>e.goal===id)):'<p class="muted">공식 시험일 미확정 또는 회차 미지정. 개인 응시일만 등록할 수 있습니다.</p>'+eventRows(events().filter(e=>e.goal===id)))+(g.info?'<a class="source" href="'+esc(g.info)+'" target="_blank" rel="noopener">큐넷 종목 정보 확인 ↗</a>':'')+'</section>'+
 (state.attempts.some(a=>a.goal===id)?'<section class="panel"><h3>이전 응시 계획</h3>'+state.attempts.filter(a=>a.goal===id).slice().reverse().map(a=>'<div class="list-row"><div class="grow"><b>'+a.year+'년 '+(a.round?'제'+a.round+'회':'미정 회차')+'</b><small>필기 '+esc(examStatus[a.written])+' · 실기 '+esc(examStatus[a.practical])+'</small></div></div>').join('')+'</section>':'')+
 btn('학습 메뉴로',"openView('study')",'wide')
}
function saveGoal(e,id){e.preventDefault();if(blocked||!goal(id))return;let f=new FormData(e.target),year=+f.get('year'),round=f.get('round')?+f.get('round'):null;
 let t=target(id),patch={year,round,elig:String(f.get('elig')),written:String(f.get('written')),practical:String(f.get('practical')),writtenDate:String(f.get('writtenDate')||''),practicalDate:String(f.get('practicalDate')||''),workDate:String(f.get('workDate')||''),memo:String(f.get('memo')||'').slice(0,1500)};
 if(patch.practical==='passed'&&patch.written!=='passed'){notice='필기 합격 또는 면제 상태를 먼저 확인해주세요.';render();return}
 if(!Number.isInteger(year)||year<2027||year>2035||round!==null&&![1,2,3].includes(round)||['writtenDate','practicalDate','workDate'].some(k=>patch[k]&&!validDate(patch[k]))){notice='연도와 날짜를 확인해주세요.';render();return}
 if(['writtenDate','practicalDate','workDate'].some(k=>patch[k]&&Number(patch[k].slice(0,4))!==year)){notice='개인 시험일의 연도와 목표 연도를 일치시켜 주세요.';render();return}
 if(t.year!==year||t.round!==round){state.attempts.push({...t,goal:id,at:Date.now()});patch.carryWritten=patch.written==='passed';patch.docsState='unknown'}
 updateTarget(id,patch);notice='응시 계획을 저장했습니다.';render()
}
function retryGoal(id){if(blocked)return;let t=target(id);if(!t||t.written!=='failed'&&t.practical!=='failed')return;
 if(!confirm('이전 회차와 성적은 보존하고 다음 회차를 목표로 바꿀까요?'))return;
 state.attempts.push({...t,goal:id,at:Date.now()});let year=t.year,round=t.round;if(round&&round<3)round++;else{year++;round=null}
 if(year>2035){state.attempts.pop();notice='목표 연도 범위를 확인해주세요.';render();return}
 let carry=t.written==='passed'&&confirm('필기 면제 유효기간을 확인했습니다. 필기 합격 기록을 유지할까요?');
 updateTarget(id,{year,round,written:carry?'passed':'planned',practical:'planned',carryWritten:carry,docsState:'unknown',writtenDate:'',practicalDate:'',workDate:''});notice='다음 회차로 이동했습니다. 중복 배정과 개인 시험일을 확인하세요.';render()
}
function addGoalPage(){view='add';render();window.scrollTo(0,0)}
function addPage(){return '<section class="panel"><h2>새 자격증 목표</h2><p class="muted">목표와 개인 시험일을 추가할 수 있습니다. 새 교재가 자동 생성되는 기능은 아닙니다.</p><form onsubmit="addGoal(event)"><label class="label">자격증 이름</label><input type="text" name="name" maxlength="80" required placeholder="예: 전기공사산업기사"><label class="label">목표 연도</label><input type="number" name="year" min="2027" max="2035" value="2028" required><button class="btn primary wide">추가</button></form>'+btn('취소',"openView('study')",'wide')+'</section>'}
function addGoal(e){e.preventDefault();if(blocked||state.custom.length>=40)return;let f=new FormData(e.target),name=String(f.get('name')||'').trim().slice(0,80),year=+f.get('year');if(!name||!Number.isInteger(year)||year<2027||year>2035)return;let id='custom-'+Date.now();state.custom.push({id,name,short:name.slice(0,6),year,round:null,color:'#718778',icon:'＋',kind:'사용자 목표',target:'개인 추가 자격증'});save();openGoal(id)}

/* v5.25: route recommendations are separate from recorded mastery and due dates. */
function personalPaths(){return !blocked&&practiceReady()&&P59.pathProfiles?P59.pathProfiles(practiceData(),state.learningLog||[],state.units,Date.now()):{}}
function personalPath(uid){return personalPaths()[uid]||null}
function pathLabel(p){return p?.track==='confirm'?'확인 먼저':p?.track==='focus'?'보완 중심':'원리부터'}
function pathOverview(units,paths){
 const counts={foundation:0,focus:0,confirm:0};for(const u of units)counts[paths[u.id]?.track||'foundation']++;
 return '<section class="panel learning-path-overview"><h3>나에게 맞춘 학습 경로</h3><div class="grid3 section">'+metric('원리부터',counts.foundation)+metric('보완 중심',counts.focus)+metric('확인 먼저',counts.confirm)+'</div><p class="footnote">직접 풀이 기록으로 추천합니다. 학습 경로는 숙달률·합격 여부·복습 차수와 별개이며 전체 교재와 정규 확인시험은 항상 유지합니다.</p></section>';
}
function pathReadingPanel(p){
 if(!p)return '';
 return '<section class="panel learning-path"><div class="eyebrow">PERSONAL LEARNING PATH</div><h3>'+esc(pathLabel(p))+'</h3><p>'+esc(p.reason)+'</p>'+(p.correctFamilies?'<p class="muted">최근 7일 정답 문항군 '+p.correctFamilies+'개 · '+p.sessions+'회 풀이 · '+p.spanHours+'시간 간격'+(p.numeric?' · 계산 정답 '+p.calcs+'유형':'')+'</p>':'')+'<p class="footnote">설명 순서를 조정하는 규칙 기반 추천입니다. 정규 확인시험과 저장된 기록을 생략하지 않습니다.</p></section>';
}
function canReadBeforeQuiz(s){return !!s&&s.phase==='quiz'&&s.index===0&&Object.keys(s.answers||{}).length===0&&s.choice===null&&!s.helped}
function readBeforeQuiz(){
 let s=state.session;if(blocked||!canReadBeforeQuiz(s))return;
 s.phase='read';s.diagnostic=false;showHelp=false;showWriteAnswer=false;save();render();window.scrollTo(0,0);
}

function coursePage(){
 const c=courseById.get(activeCourse);if(!c)return studyPage();
 const stages=['필기','실기'].filter(stage=>c.units.some(u=>u.stage===stage)),selected=stages.includes(activeCourseStage)?activeCourseStage:null,visible=selected?[selected]:stages;
 const list=c.units.filter(u=>!selected||u.stage===selected),p=courseProgress({units:list}),paths=personalPaths(),gid=Object.keys(courseFor).find(id=>courseFor[id]===c.id)||'elec';
 let out='<div class="course-heading dash-'+gid+'"><span class="dash-qual-icon">'+dashIcon(gid)+'</span><div class="grow"><div class="eyebrow">FOUNDATION COURSE</div><h1>'+esc(c.title)+'</h1><p class="muted">'+esc(selected?selected+' 학습':'전체 교육과정')+'</p></div></div>';
 if(stages.length>1)out+='<div class="course-tabs" aria-label="학습 단계">'+[null,...stages].map(stage=>'<button type="button" class="'+(selected===stage?'on':'')+'" aria-pressed="'+(selected===stage?'true':'false')+'" onclick="'+esc("openCourse('"+c.id+"',"+JSON.stringify(stage)+")")+'">'+esc(stage||'전체')+'</button>').join('')+'</div>';
 out+='<section class="course-progress dash-'+gid+'"><div class="row spread"><b>단원 숙달</b><strong>'+(blocked?'—':p.done+'/'+p.total)+'</strong></div><span class="dash-meter" role="progressbar" aria-label="선택 과정 숙달률" aria-valuemin="0" aria-valuemax="100"'+(blocked?'':' aria-valuenow="'+pct(p.done,p.total)+'"')+'><i style="width:'+(blocked?0:pct(p.done,p.total))+'%"></i></span><p class="muted">'+(blocked?'저장 상태 확인이 필요합니다.':'학습 이력 '+p.attempted+'단원 · '+pct(p.done,p.total)+'% 숙달')+'</p></section>';
 out+='<p class="footnote scope-gap-note">단원 숙달은 앱 자체 확인 문제 기준입니다. 공식 출제기준 충족률과 다릅니다. '+(selected==='실기'&&gid==='safety'?'작업형 영상 실전 검증은 별도입니다. ':'')+'아래 출제범위 지도에서 아직 확인하지 못한 영역을 살펴볼 수 있습니다.</p>';
 out+=pathOverview(list,paths);
 for(const stage of visible){
  let units=c.units.filter(u=>u.stage===stage);if(!units.length)continue;
  out+='<section class="course-stage-list" data-stage="'+esc(stage)+'"><div class="dash-section-heading"><div><h2>'+esc(stage)+' 학습</h2><p>'+units.length+'개 단원 · 개념부터 확인 문제까지</p></div></div><div class="course-list">'+units.map((u,i)=>{
   let r=state.units[u.id],e=sharedEvidence(u),pending=state.session?.uid===u.id||state.pausedSessions?.[u.id],status=pending?'이어하기':r?.mastered?'✓ 숙달':pathLabel(paths[u.id]),cls=pending?'unit-active':r?.mastered?'unit-done':r?'unit-retry':'';
   return '<button class="unit-row '+cls+'" onclick="startUnit(\''+u.id+'\')"><span class="u-no">'+String(i+1).padStart(2,'0')+'</span><span class="grow">'+esc(u.title)+(e?'<small style="display:block">공통개념 '+e.mastered+'/'+e.total+' 숙달 기록</small>':'')+'<small style="display:block">추천: '+esc(pathLabel(paths[u.id]))+'</small></span><span class="review-pill">'+status+'</span></button>'
  }).join('')+'</div></section>'
 }
 out+='<section class="dash-tools"><div class="dash-section-heading"><div><h2>이 과정 학습 도구</h2><p>교재와 보충 연습은 정규 진도와 별개입니다.</p></div></div><div class="dash-tool-grid course-tool-grid">'+dashTool('calc','문제 풀이','변형·계산',"openPracticeHub('"+c.id+"','drill')",'calc')+dashTool('exam','모의시험','시간제한',"openPracticeHub('"+c.id+"','mock')",'exam')+'</div></section>';
 out+=coveragePanel(c.id)+(PRACTICAL_VIEW?.referenceList(c,btn)||'')+practicePanel(c)+dashGroup('과정 안내와 공식 종목 정보','공식 출제기준과 자체 자료 구분','book','<p>'+esc(c.desc)+'</p><p class="footnote">각 단원: 개념 → 예제 → 객관식 2문항 → 필답형 자동 계산 채점 또는 서술형 핵심 기준 첨삭. 모든 단원은 기초 콘텐츠이며 실전 합격 보장이 아닙니다.</p><p class="footnote">공식 종목 정보: <a class="source" href="'+esc(c.source)+'" target="_blank" rel="noopener">큐넷</a>. 자체 문제·모형 답안입니다. 공식 출제기준 세부항목 전수 감수 및 기출 난도 검증은 완료하지 않았습니다.</p>','plain')+btn('학습 메뉴로',"openView('study')",'wide');
 return out
}
function startUnit(id,review=false,route='auto'){
 if(blocked||!unitById.has(id)||review&&!state.units[id])return;
 if(state.session){if(state.session.uid===id){openView('lesson');return}state.pausedSessions??={};state.pausedSessions[state.session.uid]=state.session;state.session=null;}
 if(state.pausedSessions?.[id]){state.session=state.pausedSessions[id];delete state.pausedSessions[id];showHelp=false;showWriteAnswer=!!state.session.writeRevealed;save();openView('lesson');return}
 let u=unitById.get(id);if(review&&!state.units[id])return;
 let path=personalPath(id),diagnostic=!review&&route!=='full'&&path?.track==='confirm';
 state.session={uid:id,phase:(route!=='full'&&review&&state.units[id]?.mastered&&path?.track!=='focus'||diagnostic)?'quiz':'read',index:0,answers:{},choice:null,helped:false,review:!!review,diagnostic,started:Date.now(),draft:'',writeRevealed:false,writtenMode:WR?.rule(id)?.kind||'pending'};showHelp=false;showWriteAnswer=false;save();openView('lesson')
}
function beginQuiz(){if(!state.session||state.session.phase!=='read')return;state.session.phase='quiz';save();render();window.scrollTo(0,0)}
function selectAnswer(i){let s=state.session,u=unitById.get(s?.uid);if(blocked||!s||s.phase!=='quiz'||!u||s.answers[u.quiz[s.index]?.id]||!Number.isInteger(i)||i<0||i>3)return;s.choice=i;save();render()}
function quizHelp(){let s=state.session;if(!s||s.phase!=='quiz')return;let q=unitById.get(s.uid).quiz[s.index];if(!s.answers[q?.id]){s.helped=true;save()}showHelp=!showHelp;render()}
function submitAnswer(skip=false){
 let s=state.session,u=unitById.get(s?.uid);if(blocked||!u||s.phase!=='quiz')return;
 let q=u.quiz[s.index];if(!q||s.answers[q.id])return;let choice=skip?-1:s.choice;if(!Number.isInteger(choice)||choice< -1||choice>3)return;
 s.answers[q.id]={choice,helped:s.helped||skip,at:Date.now()};s.choice=null;save();render()
}
function nextQuestion(){let s=state.session,u=unitById.get(s?.uid);if(!s||s.phase!=='quiz'||!s.answers[u.quiz[s.index]?.id])return;
 s.index++;s.choice=null;s.helped=false;showHelp=false;if(s.index>=u.quiz.length){s.phase='write';s.index=u.quiz.length;showWriteAnswer=!!s.writeRevealed}save();render();window.scrollTo(0,0)}
/* v5.7 written answers are frozen before showing a model solution. */
function writtenMode(s,u){
 const r=WR?.rule(u?.id);
 if(['auto','rubric','legacy'].includes(s.writtenMode))return s.writtenMode;
 if(!s.writtenMode&&(s.writeRevealed||typeof s.draft==='string'&&s.draft.trim()))return 'legacy';
 return r?.kind||'pending';
}
function setWrittenField(key,value){
 let s=state.session,u=unitById.get(s?.uid);
 if(blocked||!u||!WR||s.phase!=='write'||s.writeRevealed||writtenMode(s,u)!=='auto'||!WR.rule(u.id)?.fields?.some(f=>f.key===key))return;
 const before=s.writtenFields,mode=s.writtenMode;
 s.writtenMode='auto';s.writtenFields={...(before||{}),[key]:String(value).slice(0,180)};
 if(!save()){s.writtenFields=before;s.writtenMode=mode;render()}
}
function validWrittenSession(s,u){
 if(s.writtenMode!==undefined&&!['legacy','auto','rubric','pending'].includes(s.writtenMode))return false;
 if(!WR)return true;
 let r=WR.rule(u.id);
 if(s.writtenMode&&!['legacy','pending'].includes(s.writtenMode)&&s.writtenMode!==r?.kind)return false;
 if(s.writtenFields!==undefined&&(!WR.validInputs(u.id,s.writtenFields)||s.writtenMode!=='auto'))return false;
 if(s.writtenAssessment!==undefined){
  let a=s.writtenAssessment;
  if(s.phase!=='write'||!s.writeRevealed||!WR.validAssessment(u.id,a)||s.writtenMode!==a.mode||a.mode==='auto'&&!storedGrade(u.id,a))return false;
  if(a.mode==='auto'&&JSON.stringify(a.inputs)!==JSON.stringify(s.writtenFields||{}))return false;
  if(a.mode==='rubric'&&a.draft!==(s.draft||''))return false;
 }
 if(s.rubricChecks!==undefined&&(!Array.isArray(s.rubricChecks)||r?.kind!=='rubric'||s.writtenAssessment?.mode!=='rubric'||s.rubricChecks.length!==new Set(s.rubricChecks).size||s.rubricChecks.some(i=>!Number.isInteger(i)||i<0||i>=r.criteria.length)))return false;
 if(s.writeRevealed&&s.writtenMode&&s.writtenMode!=='legacy'&&!s.writtenAssessment)return false;
 return true
}
function submitWritten(skip=false){
 let s=state.session,u=unitById.get(s?.uid);
 if(blocked||!u||s.phase!=='write'||s.writeRevealed||Object.keys(s.answers).length!==u.quiz.length)return;
 let mode=writtenMode(s,u);
 if(mode==='legacy'){revealWritten();return}
 if(!WR?.rule(u.id)||!['auto','rubric'].includes(mode))return;
 let r=WR.rule(u.id),before={...s},a={version:1,mode,ruleVersion:'written-v57',at:Date.now()};
 if(mode==='auto'){
  let fields={...(s.writtenFields||{})};
  if(!skip&&!r.fields.every(f=>String(fields[f.key]||'').trim())){notice='각 답안 칸을 채우거나 모르겠음을 선택하세요.';render();return}
  a.inputs=fields;a.grade=WR.grade(u.id,fields);a.inputSignature=JSON.stringify(fields);s.writtenFields=fields;
 }else{
  if(!skip&&!String(s.draft||'').trim()){notice='답안을 먼저 작성하거나 모르겠음을 선택하세요.';render();return}
  a.draft=s.draft||'';s.rubricChecks=[];
 }
 s.writtenMode=mode;s.writtenAssessment=a;s.writeRevealed=true;
 if(!save()){state.session=before;render();return}
 render();window.scrollTo(0,0)
}
function setRubricCheck(index,checked){
 let s=state.session,u=unitById.get(s?.uid),a=s?.writtenAssessment;
 if(blocked||!u||!s.writeRevealed||a?.mode!=='rubric'||!WR?.validAssessment(u.id,a)||!Number.isInteger(index)||index<0||index>=WR.rule(u.id).criteria.length)return;
 let before=s.rubricChecks||[],set=new Set(before);if(checked)set.add(index);else set.delete(index);
 s.rubricChecks=[...set].sort((a,b)=>a-b);
 if(!save())s.rubricChecks=before;
 render()
}
function storedGrade(uid,a){
 if(!WR?.validAssessment(uid,a)||a.mode!=='auto')return null;
 if(!a.grade&&!a.ruleVersion)return WR.grade(uid,a.inputs); // Keep written-v57.js immutable for historical v5.7 evidence.
 if(a.ruleVersion!=='written-v57'||a.inputSignature!==JSON.stringify(a.inputs))return null;
 const g=a.grade,fields=WR.rule(uid)?.fields;
 if(!g||!fields||!Array.isArray(g.rows)||g.rows.length!==fields.length||g.total!==fields.length||g.rows.some((r,i)=>!r||r.key!==fields[i].key||typeof r.label!=='string'||typeof r.explain!=='string'||!['correct','incorrect','missing','unit','unit-or-format','format'].includes(r.status)))return null;
 const n=g.rows.filter(r=>r.status==='correct').length;return g.correct===n&&g.pass===(n===g.total)?g:null
}
function numericFeedback(u,a){
 const grade=storedGrade(u.id,a),labels={correct:'정답',incorrect:'수치 재확인',missing:'미응답',unit:'단위 누락','unit-or-format':'단위 또는 입력 형식 확인',format:'입력 형식 확인'};
 return '<div class="written-grade"><div class="section-head"><h3>자동 채점 결과</h3><b>'+grade.correct+'/'+grade.total+'</b></div><p class="muted">각 계산 단계의 값과 단위를 채점합니다. 실제 풀이의 모든 논리나 공식 채점표를 검증하는 것은 아닙니다.</p>'+grade.rows.map(row=>'<div class="written-criterion"><div class="row spread"><b>'+esc(row.label)+'</b><span class="written-status '+(row.status==='correct'?'ok':'retry')+'">'+esc(labels[row.status]||'확인 필요')+'</span></div><p class="written-input-view">내 답: '+mathText(a.inputs[row.key]||'미응답')+'</p><p>'+mathText(row.explain)+'</p></div>').join('')+'</div>'
}
function rubricFeedback(s,u,a){
 let rows=WR.scan(u.id,a.draft),checked=new Set(s.rubricChecks||[]);
 return '<div class="written-grade"><h3>서술형 답안 첨삭</h3><p class="muted">관련 표현을 탐색한 결과입니다. 단어가 포함되었다고 의미가 맞거나 조건이 충족되었다는 뜻은 아닙니다. 잘못 연결한 표현, 부정문, 다른 타당한 답안은 자동 판정하지 않습니다.</p><p class="written-input-view">제출한 답안</p><div class="written-draft-view">'+esc(a.draft||'미응답')+'</div>'+rows.map((row,i)=>'<div class="written-criterion"><b>'+esc(row.label)+'</b><p class="muted">'+(row.related?'관련 표현 발견 · 의미와 관계를 확인하세요.':'관련 표현을 찾지 못했습니다 · 다른 올바른 표현일 수도 있습니다.')+'</p><label class="check-row"><input type="checkbox" '+(checked.has(i)?'checked':'')+' onchange="setRubricCheck('+i+',this.checked)" '+(!a.draft.trim()?'disabled':'')+'> 내 제출 답안이 이 요소를 올바르게 설명함</label></div>').join('')+'</div>'
}
function writtenPage(s,u){
 const mode=writtenMode(s,u),a=s.writtenAssessment,r=WR?.rule(u.id);
 let head='<section class="panel"><h3>직접 답안을 작성하세요</h3><div class="question">'+mathText(u.written.q)+'</div>';
 if(mode!=='legacy'&&!r)return head+'<div class="notice warn">채점 모듈이 아직 로드되지 않았습니다. 작성한 답안은 보존됩니다. 인터넷 연결 후 앱을 다시 열어 주세요.</div></section>';
 if(mode==='auto'&&!s.writeRevealed){
  return head+'<p class="muted">각 단계의 값과 단위를 직접 입력하세요. 수치 계산식도 사용할 수 있습니다. 예: 2200/(220×1) A, √(3)×10 V. 개수는 4개처럼, 무차원 수치는 단위 없이 입력합니다.</p>'+r.fields.map(f=>{
   const val=s.writtenFields?.[f.key]||'';
   if(f.unit==='choice')return '<label class="label" for="wf-'+f.key+'">'+esc(f.label)+'</label><select id="wf-'+f.key+'" onchange="setWrittenField(\''+f.key+'\',this.value)"><option value="">선택하세요</option>'+f.options.map(v=>'<option '+(v===val?'selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('')+'</select>';
   return '<label class="label" for="wf-'+f.key+'">'+esc(f.label)+'</label><input id="wf-'+f.key+'" type="text" maxlength="180" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(val)+'" placeholder="값 또는 수치 계산식'+(f.unit===''||f.unit==='prob'?'':' + 단위')+'" oninput="setWrittenField(\''+f.key+'\',this.value)">';
  }).join('')+btn('답안 제출 · 자동 채점','submitWritten()','primary wide')+btn('모르겠어요 · 풀이 확인','submitWritten(true)','secondary wide')+'</section>';
 }
 if(mode==='rubric'&&!s.writeRevealed)return head+'<p class="muted">문장이나 항목으로 답안을 작성합니다. 제출 후 핵심 기준별 첨삭을 제공합니다.</p><label class="label">내 답안 (자동 저장)</label><textarea maxlength="2500" oninput="saveDraft(this.value)" placeholder="문제에서 요구한 기능, 원리, 조건 등을 내 말로 설명하세요.">'+esc(s.draft||'')+'</textarea>'+btn('답안 제출 · 첨삭 확인','submitWritten()','primary wide')+btn('모르겠어요 · 모범 답안 확인','submitWritten(true)','secondary wide')+'</section>';
 const model='<div class="explain"><b>모형 답안</b><p>'+mathText(u.written.a)+'</p><b>채점 기준</b><p>'+mathText(u.written.rubric)+'</p><small>자체 학습 기준이며 공식 실기 채점표가 아닙니다.</small>'+(PRACTICAL_VIEW?.writtenFeedback(u)||'')+'</div>';
 if(mode==='auto'&&a?.mode==='auto'&&storedGrade(u.id,a)){
  return head+numericFeedback(u,a)+model+btn('채점 결과 반영 · 다음 학습','finishUnit()','primary wide')+'</section>';
 }
 if(mode==='rubric'&&a?.mode==='rubric'&&WR?.validAssessment(u.id,a)){
  const full=!!a.draft.trim()&&(s.rubricChecks||[]).length===r.criteria.length;
  return head+rubricFeedback(s,u,a)+model+'<button class="btn primary wide" '+(full?'':'disabled')+' onclick="finishUnit(true)">모든 핵심 요소 확인 · 다음</button>'+btn('부족한 부분 있음 · 보완 학습','finishUnit(false)','secondary wide')+'</section>';
 }
 if(mode!=='legacy')return head+'<div class="notice warn">채점 기록을 확인할 수 없습니다. 원본을 백업하세요.</div></section>';
 return head+'<div class="notice">이전 버전에서 작성하던 답안을 보존했습니다. 기존 자기채점 방식으로 이어갑니다.</div><label class="label">내 답안 (자동 저장)</label><textarea maxlength="2500" '+(s.writeRevealed?'readonly':'oninput="saveDraft(this.value)"')+'>'+esc(s.draft||'')+'</textarea>'+(!s.writeRevealed?btn('모범 답안 확인','revealWritten()','primary wide'):model+btn('핵심 요소 모두 충족','finishUnit(true)','primary wide')+btn('부족한 부분 있음','finishUnit(false)','secondary wide'))+'</section>'
}
function validWrittenRecord(uid,r){
 const a=r?.writtenAssessment;if(a===undefined)return true;
 if(!WR)return true;
 if(!WR.validAssessment(uid,a)||r.writtenDraft!==WR.summary(uid,a))return false;
 if(a.mode==='auto'){const g=storedGrade(uid,a);if(!g)return false;const passed=g.pass;return r.gradeMethod==='auto-checkpoints'&&(!Object.hasOwn(r,'written')||r.written===passed)&&(!r.pass||passed)}
 let checks=r.rubricChecks,rule=WR.rule(uid);if(!Array.isArray(checks)||new Set(checks).size!==checks.length||checks.some(i=>!Number.isInteger(i)||i<0||i>=rule.criteria.length))return false;
 return r.gradeMethod==='rubric-self'&&(!(r.written||r.pass)||!!a.draft.trim()&&checks.length===rule.criteria.length)
}
function writtenRecordPanel(){
 if(!WR)return '';
 const logs=(state.learningLog||[]).filter(r=>r.writtenAssessment&&WR.validAssessment(r.uid,r.writtenAssessment));
 const auto=logs.filter(r=>r.writtenAssessment.mode==='auto'),rubric=logs.filter(r=>r.writtenAssessment.mode==='rubric');
 const total=auto.reduce((n,r)=>n+(storedGrade(r.uid,r.writtenAssessment)?.total||0),0),correct=auto.reduce((n,r)=>n+(storedGrade(r.uid,r.writtenAssessment)?.correct||0),0);
 return '<details class="panel"><summary>필답형 채점·첨삭 기록</summary><p class="muted">19개 단원 자동 계산·판단 채점 · 35개 단원 핵심 요소 첨삭. 기존 자기채점 기록은 그대로 유지됩니다.</p><div class="grid3 section">'+metric('자동 채점',auto.length+'회')+metric('확인값 정답',correct+'/'+total)+metric('서술형 첨삭',rubric.length+'회')+'</div>'+logs.slice(-6).reverse().map(r=>{
  let a=r.writtenAssessment,u=unitById.get(r.uid),g=a.mode==='auto'?storedGrade(r.uid,a):null;
  return '<details class="written-criterion"><summary>'+esc(u?.title||r.uid)+' · '+esc(r.date)+' · '+(g?g.correct+'/'+g.total+' 자동 확인':'서술형 자기 확인')+'</summary><p class="written-draft-view">'+esc(WR.summary(r.uid,a))+'</p>'+(g?numericFeedback(u,a):'<p class="muted">서술형은 자동 정답 판정이 아닌 사용자 확인 결과입니다.</p>')+'</details>'
 }).join('')+'</details>'
}

function saveDraft(value){let s=state.session,u=unitById.get(s?.uid);if(blocked||!s||s.phase!=='write'||s.writeRevealed||!['legacy','rubric'].includes(writtenMode(s,u))||writtenMode(s,u)==='rubric'&&!WR)return;let old=s.draft,mode=s.writtenMode;s.writtenMode=writtenMode(s,u);s.draft=String(value).slice(0,2500);if(!save()){s.draft=old;s.writtenMode=mode;render()}}
function revealWritten(){let s=state.session,u=unitById.get(s?.uid);if(blocked||!u||s.phase!=='write'||s.writeRevealed||writtenMode(s,u)!=='legacy')return;let old=s.writtenMode;s.writtenMode='legacy';s.writeRevealed=true;if(!save()){s.writtenMode=old;s.writeRevealed=false}render()}
function nextDue(r){let step=r.reviews.length;if(step>=OFFSETS.length)return datePlus(r.lastDate,30);let anchor=datePlus(r.firstDate,OFFSETS[step]),min=datePlus(r.lastDate,1);return anchor>min?anchor:min}
function finishUnit(selfPass){
 let s=state.session,u=unitById.get(s?.uid);if(blocked||!s||!u||s.phase!=='write'||!s.writeRevealed||Object.keys(s.answers).length!==u.quiz.length)return;
 const mode=writtenMode(s,u),a=s.writtenAssessment;
 let writtenDraft=s.draft||'',writtenPass=!!selfPass,gradeMethod='legacy-self';
 if(mode!=='legacy'){
  if(!WR?.validAssessment(u.id,a)||a.mode!==mode||!validWrittenSession(s,u))return;
  writtenDraft=WR.summary(u.id,a);
  if(mode==='auto'){writtenPass=storedGrade(u.id,a).pass;gradeMethod='auto-checkpoints'}
  else{writtenPass=!!selfPass&&!!a.draft.trim()&&(s.rubricChecks||[]).length===WR.rule(u.id).criteria.length;gradeMethod='rubric-self'}
 }
 let correct=u.quiz.filter(q=>s.answers[q.id]?.choice===q.a&&!s.answers[q.id]?.helped).length;
 let pass=correct===u.quiz.length&&writtenPass&&!!writtenDraft.trim(),old=state.units[u.id],today=nowDay(),prior=JSON.stringify(state);
 let rec={mastered:pass||!!old?.mastered,attempts:(old?.attempts||0)+1,firstDate:old?.firstDate||today,lastDate:today,correct,written:writtenPass,writtenDraft,gradeMethod,...(a&&WR?.validAssessment(u.id,a)?{writtenAssessment:a,...(mode==='rubric'?{rubricChecks:[...(s.rubricChecks||[])]}:{})}:{}),reviews:[...(old?.reviews||[])],due:today,maintenanceCount:old?.maintenanceCount||0};
 if(!pass){rec.mastered=false;rec.due=datePlus(today,1)}
 else if(old?.mastered&&s.review&&today>=old.due&&today>old.lastDate){if(rec.reviews.length<OFFSETS.length)rec.reviews.push(today);else rec.maintenanceCount++;rec.due=nextDue(rec)}
 else if(old?.mastered){rec.due=old.due}
 else{rec.firstDate=today;rec.reviews=[];rec.due=datePlus(today,1)}
 if(AD){let a=AD.courseOutcome(old,rec,s,pass,Date.now(),today);if(a)rec.adaptive=a;
  if(pass&&old?.mastered&&s.review&&today>=old.due&&today>old.lastDate&&rec.reviews.length>=OFFSETS.length)rec.due=datePlus(today,a?.interval||30);
 }else if(old?.adaptive)rec.adaptive=old.adaptive;
 state.units[u.id]=rec;state.learningLog??=[];state.learningLog.push({uid:u.id,course:u.course,at:Date.now(),date:today,review:!!s.review,diagnostic:!!s.diagnostic,answers:s.answers,writtenDraft,selfPass:mode==='auto'?null:writtenPass,gradeMethod,...(a&&WR?.validAssessment(u.id,a)?{writtenAssessment:a,...(mode==='rubric'?{rubricChecks:[...(s.rubricChecks||[])]}:{})}:{}),independent:correct,pass:!!pass});if(state.pausedSessions)delete state.pausedSessions[u.id];state.session=null;activeCourse=u.course;if(!save()){state=JSON.parse(prior);render();return}
 notice=pass?(s.diagnostic?'정규 확인 통과 · ':'단원 훈련 완료 · ')+'다음 복습 '+rec.due:s.diagnostic?'확인시험에서 부족한 부분이 발견되었습니다. 같은 단원을 열면 개념 수업부터 다시 학습합니다.':'재학습 필요 · '+rec.due+'에 보완 복습합니다.';view='today';render();window.scrollTo(0,0)
}
function lessonPage(){
 let s=state.session,u=unitById.get(s?.uid);if(!s||!u)return studyPage();let c=courseById.get(u.course),e=sharedEvidence(u),path=personalPath(u.id),head='<div class="eyebrow">'+esc(c.title)+' · '+esc(u.stage)+'</div><h1>'+esc(u.title)+'</h1><p class="muted">'+(s.review?'기억 복습':s.diagnostic?'확인 먼저 · 정규 시험':'개념부터 학습')+' · '+(s.phase==='read'?'1. 개념':s.phase==='quiz'?'2. 객관식 '+(s.index+1)+'/2':'3. 필답형')+'</p>';
 // Keep the action accessible before the long textbook.
 head+='<div class="lesson-flow-actions" role="group" aria-label="현재 수업 이동">'+(s.phase==='read'?'<p class="muted">개념과 예제를 읽은 뒤 확인 문제로 이동하세요. 읽기만으로 숙달 처리하지 않습니다.</p>'+btn('확인 문제 단계로 이동','beginQuiz()','primary wide'):'')+btn('오늘의 학습으로 돌아가기', "openView('today')",'secondary wide')+'</div>';
 if(s.phase==='read')return head+pathReadingPanel(path)+'<section class="panel lesson-body">'+(e?'<div class="notice">공통개념 '+e.mastered+'/'+e.total+'개 숙달 기록이 있습니다. 해당 자격증 문제로 다시 확인한 뒤 숙달을 판정합니다.</div>':'')+'<h3>먼저 알아둘 단어</h3>'+u.terms.split(' · ').map(t=>'<div class="term">'+mathText(t)+'</div>').join('')+'<div class="section"><h3>핵심 원리</h3><p>'+mathText(u.concept)+'</p></div><div class="example"><b>풀이 예제</b><p>'+mathText(u.example)+'</p></div>'+(PRACTICAL_VIEW?.lesson(u,'read',path)||'')+btn('이제 혼자 풀어보기','beginQuiz()','primary wide')+'</section>'+btn('나중에 이어서',"openView('study')",'wide');
 if(s.phase==='quiz'){let q=u.quiz[s.index];if(!q)return head+btn('필답형으로','nextQuestion()');let a=s.answers[q.id],feedback=!!a,choice=feedback?a.choice:s.choice;
 return head+(s.diagnostic?'<div class="notice">설명보다 확인시험을 먼저 보는 학습 경로입니다. 이 단원의 객관식·필답형을 모두 통과해야 정규 숙달로 기록됩니다.</div>':'')+((s.diagnostic||s.review)&&canReadBeforeQuiz(s)?btn('기초 설명부터 다시 읽기','readBeforeQuiz()','secondary wide'):'')+'<section class="panel">'+bar(pct(s.index,2))+'<div class="question">'+mathText(q.q)+'</div>'+q.o.map((o,i)=>'<button class="option '+(feedback?(i===q.a?'right':i===choice?'wrong':''):i===choice?'selected':'')+'" '+(feedback?'disabled':'')+' onclick="selectAnswer('+i+')"><span class="num">'+(i+1)+'</span><span>'+mathText(o)+'</span></button>').join('')+
 (feedback?'<div class="explain"><b>'+(choice===q.a?'정답입니다.':'풀이를 확인하세요.')+'</b><p>'+mathText(q.e)+'</p>'+(PRACTICAL_VIEW?.quizFeedback(u,q)||'')+(a.helped?'<small>도움을 사용한 결과는 독립 정답으로 계산하지 않습니다.</small>':'')+'</div>'+btn('다음','nextQuestion()','primary wide'):'<button class="btn primary wide" '+(choice===null?'disabled':'')+' onclick="submitAnswer()">채점하기</button>'+btn('모르겠어요 · 해설 보기','submitAnswer(true)','secondary wide')+btn('개념·예제 보기','quizHelp()','wide')+(showHelp?'<div class="example">'+mathText(u.concept)+'<p>'+mathText(u.example)+'</p></div>'+(PRACTICAL_VIEW?.lesson(u,'help')||''):''))+'</section>'+btn('나중에 이어서',"openView('study')",'wide')
 }
 return head+writtenPage(s,u)+btn('나중에 이어서',"openView('study')",'wide')
}
function addMock(e){e.preventDefault();if(blocked)return;let f=new FormData(e.target),id=String(f.get('goal')),stage=String(f.get('stage')),date=String(f.get('date')),score=f.get('score')===''?NaN:Number(f.get('score')),min=stage==='필기'?(f.get('min')===''?NaN:Number(f.get('min'))):null;
 if(!goal(id)||!['필기','실기'].includes(stage)||!validDate(date)||!Number.isFinite(score)||score<0||score>100||stage==='필기'&&(!Number.isFinite(min)||min<0||min>score)){notice='점수를 확인해주세요.';render();return}
 state.examScores.push({goal:id,stage,date,score,min,unseen:f.get('unseen')==='on',timed:f.get('timed')==='on',at:Date.now()});save();notice='외부 모의시험 점수를 저장했습니다.';render()
}
function mockPanel(){return '<section id="exam-evidence-panel" class="panel"><h3>실전 준비도 · 외부 모의시험</h3><p class="footnote">미풀이·시간제한 모의시험 목표: 필기 평균 75 이상 및 최저 과목 55 이상, 실기 75 이상. 실제 합격을 보장하지 않습니다.</p><form onsubmit="addMock(event)"><label class="label">종목</label><select name="goal">'+goals().map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('')+'</select><div class="form-grid"><div><label class="label">구분</label><select name="stage"><option>필기</option><option>실기</option></select></div><div><label class="label">시험일</label><input type="date" name="date" value="'+nowDay()+'" required></div><div><label class="label">총점/평균</label><input type="number" name="score" min="0" max="100" step=".1" required></div><div><label class="label">필기 최저 과목</label><input type="number" name="min" min="0" max="100" step=".1" placeholder="실기 미입력"></div></div><label class="check-row"><input type="checkbox" name="unseen"> 미풀이 문제</label><label class="check-row"><input type="checkbox" name="timed"> 실제 시험 시간 제한</label><button class="btn primary wide">점수 기록</button></form><div class="line"></div>'+state.examScores.slice().reverse().slice(0,12).map(x=>'<div class="list-row"><div class="grow"><b>'+esc(goal(x.goal)?.name||'')+' '+esc(x.stage)+'</b><small>'+esc(x.date)+' · '+(x.unseen&&x.timed?'독립 실전':'일반 연습')+'</small></div><b>'+esc(x.score)+'점</b></div>').join('')+'</section>'}
function setPrefs(e){e.preventDefault();if(blocked)return;let f=new FormData(e.target),w=+f.get('work'),r=+f.get('rest');if([w,r].every(n=>Number.isInteger(n)&&n>=15&&n<=480)){state.prefs.work=w;state.prefs.rest=r;save();notice='학습시간 목표를 저장했습니다.';render()}}
/* Read-only size estimates; localStorage quota and encoding are browser-specific. */
/* v5.34: independent, append-only device archive. Copy before dropping a retained session.
 * IndexedDB is not permanent storage; separate file backup is required for device loss.
 * Content-addressed records allow retry after either half of the commit, without overwriting a different session. */
const ARCHIVE_DB='cert-practice-archive-v1',ARCHIVE_STORE='sessions',ARCHIVE_FORMAT='cert-practice-archive-v1';
let archiveBusy=false,archiveError='',archiveFailedKey=null,archiveRows=null,archiveOffset=0,archiveStatus='';
function archiveDB(){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB||!globalThis.crypto?.subtle){reject(Error('이 브라우저에서 장기 원문 보관을 지원하지 않습니다.'));return}
  let settled=false,req;
  try{req=indexedDB.open(ARCHIVE_DB,1)}catch(e){reject(e);return}
  const fail=e=>{if(!settled){settled=true;reject(e)}};
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(ARCHIVE_STORE))db.createObjectStore(ARCHIVE_STORE,{keyPath:'key'})};
  req.onerror=()=>fail(req.error||Error('장기 보관소 열기 실패'));
  req.onblocked=()=>fail(Error('다른 화면의 장기 보관소를 먼저 닫아 주세요.'));
  req.onsuccess=()=>{const db=req.result;if(settled){db.close();return}settled=true;db.onversionchange=()=>db.close();resolve(db)};
 })
}
async function archiveHash(raw){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('')}
function archiveParse(raw){
 if(typeof raw!=='string'||raw.length>40000)throw Error('보관 원문 형식 또는 용량 오류');
 const s=JSON.parse(raw);if(!practiceReady()||!P59.validSession(s,true))throw Error('보관 답안 형식을 검증하지 못했습니다. 최신 앱인지 확인하세요.');return s
}
async function archiveEntries(sessions){
 const entries=[];
 for(const s of sessions){const raw=typeof s==='string'?s:JSON.stringify(s),parsed=archiveParse(raw);entries.push({key:await archiveHash(raw),raw,completed:parsed.completed})}
 return entries
}
async function archiveWrite(entries){
 if(!entries.length)return 0;
 const db=await archiveDB();
 try{return await new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction(ARCHIVE_STORE,'readwrite',{durability:'strict'})}catch{tx=db.transaction(ARCHIVE_STORE,'readwrite')}
  let inserted=0,failure=null;const store=tx.objectStore(ARCHIVE_STORE);
  tx.oncomplete=()=>resolve(inserted);tx.onabort=()=>reject(failure||tx.error||Error('장기 보관 저장 실패'));tx.onerror=()=>{};
  // Queue all gets synchronously. Existing entries are never overwritten.
  for(const entry of new Map(entries.map(e=>[e.key,e])).values()){
   const req=store.get(entry.key);
   req.onsuccess=()=>{if(req.result){if(req.result.raw!==entry.raw){failure=Error('보관 식별자 충돌 또는 손상');tx.abort()}return}store.add(entry);inserted++}
  }
 })}finally{db.close()}
}
async function archiveReadAll(){
 const db=await archiveDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(ARCHIVE_STORE,'readonly'),req=tx.objectStore(ARCHIVE_STORE).getAll();let rows;req.onsuccess=()=>{rows=req.result};tx.oncomplete=()=>resolve(rows||[]);tx.onabort=()=>reject(tx.error||Error('장기 보관 읽기 실패'))})}finally{db.close()}
}
async function archiveLoad(offset=0){
 archiveOffset=Math.max(0,Number.isInteger(offset)?offset:0);archiveStatus='보관 기록 확인 중';archiveRows=null;
 if(view==='practice-archive')render();
 try{const rows=await archiveReadAll();archiveRows=rows.sort((a,b)=>(b.completed||0)-(a.completed||0)||String(a.key).localeCompare(String(b.key)));archiveStatus='기기 장기 보관 원문 '+rows.length+'개';archiveOffset=Math.min(archiveOffset,Math.max(0,Math.floor((rows.length-1)/20)*20))}catch(e){archiveStatus='보관소 읽기 실패 · '+e.message}
 if(view==='practice-archive')render()
}
function openPracticeArchive(){openView('practice-archive');archiveLoad()}
function archivePage(){
 const list=archiveRows||[];
 let out='<div class="eyebrow">ARCHIVE · DEVICE</div><h1>장기 답안 보관소</h1><p class="muted">'+esc(archiveStatus||'기기 보관 기록을 확인하세요.')+'</p><section class="panel"><p>최근 연습에서 제외되기 전에 원문을 이 기기의 별도 보관소에 저장합니다. 기존 v5.33 이전에 사라진 원문은 자동 복구할 수 없습니다. 복원한 과거 기록과 충돌한 버전이 함께 있을 수 있습니다. 정규 진도·복습·점수에는 반영하지 않습니다.</p><p class="footnote">v5.35 통합 이전 파일과 통합 암호화 백업에 장기 원문을 포함합니다. 기존 복구용 JSON은 장기 보관소와 별개이며, 별도 JSON 파일도 안전하게 보관하세요. JSON 파일은 암호화되지 않습니다.</p>'+btn('장기 보관 원문 JSON 저장','exportPracticeArchive()','primary wide')+btn('보관 JSON 가져오기',"$('importFile').click()",'wide')+btn('목록 새로 읽기','archiveLoad('+archiveOffset+')','wide')+'</section>';
 for(const row of list.slice(archiveOffset,archiveOffset+20)){
  try{const s=archiveParse(row.raw);out+='<details class="panel"><summary>'+esc(fmt(new Date(s.completed)))+' · '+esc(courseById.get(s.course)?.title)+' '+esc(s.stage)+' · '+esc(practiceModes[s.mode])+' · #'+s.id+'</summary>';
   for(let i=0;i<s.tasks.length;i++){const q=P59.task(s.tasks[i]),a=s.answers[i];out+='<div class="written-criterion"><b>'+esc(q.prompt)+'</b>'+(q.hypothesis?'<p><b>초기 가설:</b> '+mathText(a.initial||'미응답')+'</p><p><b>추가 관측:</b> '+mathText(q.evidence)+'</p>':'')+'<p><b>저장된 답안:</b> '+mathText(practiceAnswerText(q,a))+'</p><p><b>저장된 자기 점검:</b> '+esc(a.self===null?'미확인':a.self?'충족':'부족')+(a.reasoningChecks?' · '+a.reasoningChecks.map(v=>v===null?'미확인':v?'충족':'부족').join(' / '):'')+'</p>'+(a.judgment?'<p>판단 변화: '+esc(a.judgment)+'</p>':'')+'</div>'}
   out+='</details>';
  }catch{out+='<section class="panel"><p>현재 버전에서 읽지 못하는 보관 원문입니다. 삭제하지 않고 JSON으로 보관할 수 있습니다.</p></section>'}
 }
 if(archiveRows&&!list.length)out+='<p class="muted">아직 이 기기의 장기 보관 원문이 없습니다.</p>';
 if(archiveOffset>0)out+=btn('이전 20개','archiveLoad('+(archiveOffset-20)+')','wide');
 if(archiveOffset+20<list.length)out+=btn('다음 20개','archiveLoad('+(archiveOffset+20)+')','wide');
 return out+btn('통합 학습 기록', "openView('records')",'wide')
}
async function exportPracticeArchive(){
 try{const rows=await archiveReadAll();download(JSON.stringify({format:ARCHIVE_FORMAT,savedAt:new Date().toISOString(),entries:rows.map(r=>({key:r.key,raw:r.raw}))}), 'cert-practice-archive-'+nowDay()+'.json','application/json');archiveStatus='장기 보관 JSON 생성 · '+rows.length+'개'}catch(e){archiveStatus='보관 내보내기 실패 · '+e.message}if(view==='practice-archive')render()
}
async function validateArchiveBundle(payload){
 if(payload?.format!==ARCHIVE_FORMAT||!Array.isArray(payload.entries)||payload.entries.length>50000)throw Error('장기 보관 파일 형식 오류');
 let chars=0;const raw=[];
 for(const row of payload.entries){if(typeof row?.raw!=='string'||!/^([a-f0-9]{64})$/.test(row.key))throw Error('장기 보관 원문 형식 오류');chars+=row.raw.length;if(chars>32000000)throw Error('한 번에 가져올 보관 파일 한도 초과');raw.push(row.raw)}
 const entries=await archiveEntries(raw);
 if(entries.some((x,i)=>x.key!==payload.entries[i].key))throw Error('장기 보관 원문 체크섬 불일치');
 return entries;
}
async function importPracticeArchive(payload){
 if(pendingRestore||archiveBusy)throw Error('다른 보관 또는 복원이 진행 중입니다.');
 const entries=await validateArchiveBundle(payload),count=await archiveWrite(entries);scheduleCertSync();await archiveLoad();archiveStatus='장기 보관 가져오기 완료 · 신규 '+count+'개 (동일 원문 중복 제외)';if(view==='practice-archive')render();return count
}
function storageHealth(){
 const enc=new TextEncoder(),measure=raw=>typeof raw==='string'?{chars:raw.length,bytes:enc.encode(raw).length}: {chars:0,bytes:0};
 try{
  const certRaw=localStorage.getItem(CERT_KEY),elecRaw=localStorage.getItem(ELEC_KEY),cert=measure(certRaw),elec=measure(elecRaw);
  const recoveryKeys=[CERT_KEY+'-conflict',CERT_KEY+'-before-restore',CERT_KEY+'-unsaved',RESTORE_KEY,...['upgrade','daily','manual','before','conflict','unsaved'].map(k=>'electric30-recovery-'+k)];
  const recovery=recoveryKeys.reduce((n,k)=>n+measure(localStorage.getItem(k)).bytes,0);
  const validPair=(!certRaw||!blocked)&&(!elecRaw||!!readElec());
  const snapshot=validPair?measure(JSON.stringify({format:'cert-studio-backup-v2',savedAt:new Date().toISOString(),cert:certRaw?JSON.parse(certRaw):state,elec:elecRaw?JSON.parse(elecRaw):null})).bytes:null;
  const retention=practiceReady()?P59.retentionInfo(practiceData()):null;
  return {cert,elec,recovery,snapshot,retention,nearSync:snapshot!==null&&snapshot>=CERT_SYNC_LIMIT*0.8,large:cert.bytes+elec.bytes+recovery>=3500000,compression:typeof CompressionStream==='function'&&typeof DecompressionStream==='function'};
 }catch{return null}
}
function storagePanel(){
 const r=storageHealth();if(!r)return '<section class="panel"><h3>저장 공간 확인</h3><p>현재 기록 크기를 읽지 못했습니다. 기기 원본을 보호하고 백업을 확인하세요.</p></section>';
 const mb=n=>(n/1000000).toFixed(2)+' MB',x=r.retention;
 return '<section class="panel"><h3>장기 기록 · 저장 공간</h3><div class="grid2 section">'+metric('통합 학습 기록',mb(r.cert.bytes))+metric('전기 필기 기록',mb(r.elec.bytes))+metric('복구용 기록',mb(r.recovery))+metric('암호화 전 최근 기록',r.snapshot===null?'확인 필요':mb(r.snapshot))+'</div>'+
 (r.nearSync?'<div class="notice warn">기존 1.4 MB 암호화 원문 기준에 가까웠거나 초과했습니다. '+(r.compression?'큰 백업은 기기에서 압축한 후 암호화합니다. 압축 후에도 한도를 초과하면 업로드하지 않습니다.':'이 브라우저에서 압축 복원이 지원되지 않으면 JSON 파일을 사용하세요.')+'</div>':'')+
 (r.large?'<div class="notice warn">학습·복구 기록의 크기가 커졌습니다. 브라우저의 실제 저장 한도는 기기마다 다릅니다. 복원 전에 여유 공간과 전체 JSON 백업을 확인하세요.</div>':'')+
 (x?'<p>최근 보충 연습 원문 '+x.retained+'/'+x.maxSessions+'회 · 이전 '+x.archived+'회는 최근 목록에서 제외</p><p class="footnote">v5.34부터 제외 전 원문을 기기 장기 보관소에 복사합니다. 이전 버전에서 이미 제외된 원문은 과거 JSON이 필요하며, 제외 건수와 실제 보관 원문 개수는 일치하지 않을 수 있습니다.</p>':'')+btn('장기 답안 보관소','openPracticeArchive()','secondary wide')+
 '<p class="footnote">표시는 학습 관련 저장값의 UTF-8 크기입니다. 실제 localStorage 사용량이나 남은 할당량을 뜻하지 않습니다. 암호화 전 크기 표시는 장기 보관소를 제외한 최근 기록의 추정값입니다. 서버는 최신 진도와 누적 장기 원문을 저장합니다. 데이터는 임의로 축소하지 않습니다.</p>'+btn('전체 JSON 백업 저장','exportBackup()','primary wide')+'</section>'
}
function retentionWarning(v=practiceData()){
 if(!practiceReady())return '';
 const r=P59.retentionInfo(v);if(!r.nearLimit)return '';
 return '<div class="notice warn">보충 연습 원문 보존 한도에 가까워졌습니다. 오래된 원문은 장기 보관 성공 후에만 최근 목록에서 제외됩니다. 장기 보관 JSON도 따로 저장하세요. '+btn('백업 저장','exportBackup()','mini')+'</div>'
}
function recordsPage(){
 let r=unifiedReviews(),all=Object.values(state.units),minutes=Object.values(state.study).reduce((a,b)=>a+b,0),e=elecSummary(),electricTime=Object.values(e?.daily||{}).reduce((n,d)=>n+(Number(d.seconds)||0),0),ev=assistantEvidence();
 let summaries=qualificationOverview(e);
 return '<div class="eyebrow">MEMORY & PROGRESS</div><h1>통합 학습 기록</h1><section class="panel"><div class="grid3">'+metric('최근 7일 학습',ev.days+'일')+metric('전체 숙달',all.filter(x=>x.mastered).length+(e?.mastered||0)) +metric('오늘 복습',r.length)+'</div><p class="footnote">전기 문제 풀이 누적 추정 '+Math.round(electricTime/60)+'분 (전체 학습시간 아님). 이전 수동 기록 '+(minutes/60).toFixed(1)+'시간은 별도로 보존됩니다.</p><div class="grid3">'+metric('전기 완료',(e?.done||0)+'/30일')+metric('전기 풀이',e?.answers||0)+metric('기출 채점',e?.past||0)+'</div>'+btn('전기 상세 기록',"openElectric('stats')",'secondary wide')+'<p class="footnote">신규 과정의 객관식·필답형 완료 이력 '+(state.learningLog?.length||0)+'회 · 중단된 수업 '+Object.keys(state.pausedSessions||{}).length+'개</p></section>'+summaries+
 '<section class="panel"><h3>모든 자격증의 복습 일정</h3><p class="footnote">전기 필기의 기존 7단계와 개인별 중간 확인, 장기 유지 복습 및 새 과정의 간격 복습을 함께 보여줍니다. 실제 답안 근거로 복습 순서와 간격을 조정합니다.</p>'+
 (r.length?unifiedReviewRows(r):'<p class="muted">오늘 예정된 복습이 없습니다.</p>')+
 '<details><summary>전체 단원 기억 일정 · '+unifiedReviews(nowDay(),true).length+'개</summary>'+unifiedReviewRows(unifiedReviews(nowDay(),true))+'</details></section>'+storagePanel()+metaPanel(null,true)+writtenRecordPanel()+practicePanel()+weaknessPanel()+knowledgeSummary()+adaptiveLearningPanel()+internalEvidencePanel()+transferPanel()+mockPanel()+
 '<section class="panel"><h3>계획용 학습 가능 시간 (선택)</h3><form onsubmit="setPrefs(event)"><div class="form-grid"><div><label class="label">근무일 (분)</label><input type="number" min="15" max="480" name="work" value="'+state.prefs.work+'"></div><div><label class="label">휴무일 (분)</label><input type="number" min="15" max="480" name="rest" value="'+state.prefs.rest+'"></div></div><button class="btn primary wide">저장</button></form><p class="muted">주5일·휴무2일 가정: '+((state.prefs.work*5+state.prefs.rest*2)/60).toFixed(1)+'시간/주. 시간은 달력 배치의 참고값일 뿐입니다. '+btn('오늘 '+(state.off[nowDay()]?'근무일로 변경':'휴무일로 변경'),'toggleOff()','mini')+'</p></section>'+
 '<section class="panel"><h3>모든 과정 저장 및 복원</h3><p class="footnote">통합 이전 파일은 전기 필기·신규 과정·현재 진도와 장기 답안 원문을 함께 담습니다. 새 기기에 가져올 수 있습니다. JSON은 평문이며 복구용 백업은 손상된 원본과 복구 사본을 별도 저장합니다.</p>'+btn('통합 이전 파일 저장 (장기 원문 포함)','exportPortableBackup()','primary wide')+btn('전체 복구용 JSON 백업 저장','exportBackup()','wide')+(blocked?btn('중단된 복원 취소·원본 복구','recoverInterruptedRestore()','wide'):'')+btn('전체 또는 기존 백업 복원',"$('importFile').click()", 'wide')+btn('2027 시험일정 .ics 저장','exportCalendar()','wide')+btn('전기 기존 복구본·암호화 동기화',"openElectric('backup')",'wide')+'<p class="footnote">기존 전기 암호화 동기화는 전기 기록에만 적용됩니다. 아래 통합 암호화 백업과는 별도입니다.</p></section>'+certSyncPanel()
}
function download(text,name,mime){let a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:mime}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function backupPayload(){
 const certRaw=localStorage.getItem(CERT_KEY),elecRaw=localStorage.getItem(ELEC_KEY);let cert=null,elec=null;
 try{const x=JSON.parse(certRaw||'null');if(stateValid(x))cert=x}catch{}
 try{const x=JSON.parse(elecRaw||'null');if(x&&x.v===1&&Array.isArray(x.done)&&Array.isArray(x.history)&&x.records)elec=x}catch{}
 const recovery={};for(const key of [CERT_KEY+'-conflict',CERT_KEY+'-before-restore',CERT_KEY+'-unsaved',RESTORE_KEY,'electric30-recovery-upgrade','electric30-recovery-daily','electric30-recovery-manual','electric30-recovery-before','electric30-recovery-conflict','electric30-recovery-unsaved']){const raw=localStorage.getItem(key);if(raw!==null)recovery[key]=raw}
 if(failedCandidateRaw)recovery['cert-in-memory-unsaved']=failedCandidateRaw;
 return {format:'cert-studio-backup-v2',savedAt:new Date().toISOString(),cert:certRaw===null&&!blocked?state:cert,elec,certRaw:certRaw!==null&&!cert?certRaw:undefined,elecRaw:elecRaw!==null&&!elec?elecRaw:undefined,recovery};
}
function exportBackup(){try{download(JSON.stringify(backupPayload(),null,2),'cert-studio-'+nowDay()+'.json','application/json')}catch{notice='원본 백업 실패. 앱을 삭제하지 마세요.';render()}}
// Opt-in whole-app encrypted backup. Upload uses compare-and-set revisions; remote
// restore always requires explicit confirmation. No automatic remote overwrite.
const CERT_SYNC_KEY='cert-studio-v1-sync',CERT_SYNC_LIMIT=1400000;
let certSyncMeta=null,certSyncRaw=null,certSyncBusy=false,certSyncConflict=false,certSyncTimer=null,certSyncSerial=0,certSyncNotice='';
try{certSyncRaw=localStorage.getItem(CERT_SYNC_KEY);const x=JSON.parse(certSyncRaw||'null');if(x&&/^[a-f0-9]{64}$/.test(x.code)&&Number.isSafeInteger(x.rev)&&x.rev>0)certSyncMeta=x}catch{}
function certSyncPanel(){
 const m=certSyncMeta;return '<section class="panel"><h3>통합 암호화 백업 · 선택</h3><p class="footnote">전기 필기·실기·산업안전·소방 등 현재 진도와 장기 원문을 기기에서 암호화해 서버에 저장합니다. 새 기기에서 연결 코드로 명시적으로 복원합니다. 업로드 시 직전 서버 원문도 합쳐 보존하며 다른 기기의 새 버전은 덮어쓰지 않습니다. 압축 후 1.4 MB, 원문 8 MB 한도가 있어 초과하면 통합 이전 JSON을 사용하세요. v5.35 이전 앱에서 새 백업을 읽거나 덮어쓸 수 없습니다.</p><p class="muted">'+esc(certSyncNotice||(m?'연결됨 · 서버 버전 '+m.rev:'미연결'))+'</p>'+(m?btn('지금 암호화 백업','pushCertSync()','primary wide')+btn('서버 백업 확인·복원','pullCertSync()','wide')+btn('연결 코드 확인','showCertSyncCode()','wide')+btn(m.auto?'자동 백업 끄기':'자동 백업 켜기','toggleCertAuto()','wide')+btn('이 기기 연결 해제','disconnectCertSync()','wide'):btn('새 암호화 백업 만들기','createCertSync()','primary wide')+btn('기존 연결 코드로 복원','connectCertSync()','wide'))+'</section>'
}
function certSyncStatus(s){certSyncNotice=s;if(view==='records'&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||''))render()}
function certSyncPersist(m){const raw=JSON.stringify(m);if(localStorage.getItem(CERT_SYNC_KEY)!==certSyncRaw)throw Error('다른 화면에서 백업 연결을 변경했습니다. 다시 열어주세요.');localStorage.setItem(CERT_SYNC_KEY,raw);certSyncRaw=raw;certSyncMeta=m}
function certSyncCheck(){if(localStorage.getItem(CERT_KEY)!==observedCertRaw)throw Error('다른 화면에서 학습 기록이 변경되었습니다. 최신 기록을 확인하세요.');if(blocked||pendingRestore||archiveBusy||localStorage.getItem(RESTORE_KEY))throw Error('학습 기록 복구 또는 장기 보관 완료 후 다시 백업하세요.');if(!globalThis.crypto?.subtle)throw Error('HTTPS 암호화 환경이 필요합니다.');if(localStorage.getItem(CERT_SYNC_KEY)!==certSyncRaw)throw Error('다른 화면에서 백업 연결을 변경했습니다.')}
const CERT_SYNC_EXPANDED_LIMIT=8000000;
const csHex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const csBytes=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
function csB64(x){let bytes=new Uint8Array(x),s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
const csUnB64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function csKey(code){return crypto.subtle.importKey('raw',csBytes(code),'AES-GCM',false,['encrypt','decrypt'])}
async function csAuth(code){return csHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('cert-sync-auth-v1:'+code)))}
const csAAD=(version=2)=>new TextEncoder().encode('cert-studio-backup-v'+version);
async function certSyncRequest(code,method='GET',payload=null){const headers={Authorization:'Bearer '+await csAuth(code)};if(payload)headers['Content-Type']='application/json';const r=await fetch('/cert/api/sync',{method,headers,cache:'no-store',credentials:'omit',...(payload?{body:JSON.stringify(payload)}:{})});if(r.status===404&&method==='GET')return null;if(r.status===409){certSyncConflict=true;throw Error('서버에 다른 기기의 새 백업이 있습니다. 자동 업로드를 중단했습니다. 서버 백업을 확인하세요.')}if(!r.ok)throw Error('서버 응답 '+r.status);return r.json()}
const PORTABLE_FORMAT='cert-studio-backup-v3';
function captureTransferStores(){return {cert:localStorage.getItem(CERT_KEY),elec:localStorage.getItem(ELEC_KEY)}}
function assertTransferStores(source){
 if(archiveBusy||pendingRestore||localStorage.getItem(RESTORE_KEY)||localStorage.getItem(CERT_KEY)!==source.cert||localStorage.getItem(ELEC_KEY)!==source.elec)throw Error('백업 준비 중 기록이 변경되었습니다. 최신 기록으로 다시 백업하세요.')
}
function archiveBundle(entries){return {format:ARCHIVE_FORMAT,entries:entries.map(({key,raw})=>({key,raw}))}}
async function portableSnapshot(source=captureTransferStores()){
 if(blocked||pendingRestore||archiveBusy||!practiceReady())throw Error('기록 또는 학습 모듈을 확인한 뒤 이전 파일을 만드세요.');
 assertTransferStores(source);
 const x=backupPayload();if(x.certRaw!==undefined||x.elecRaw!==undefined||!x.cert)throw Error('손상된 기록은 복구용 JSON으로 먼저 보관하세요.');
 const rows=await archiveReadAll(),entries=await validateArchiveBundle(archiveBundle(rows));assertTransferStores(source);
 return {format:PORTABLE_FORMAT,savedAt:x.savedAt,cert:JSON.parse(JSON.stringify(x.cert)),elec:x.elec,archive:archiveBundle(entries)}
}
async function exportPortableBackup(){
 try{const x=await portableSnapshot();download(JSON.stringify(x),'cert-studio-transfer-'+nowDay()+'.json','application/json');notice='통합 이전 파일 생성 완료 · 장기 원문 '+x.archive.entries.length+'개. 파일은 암호화되지 않았습니다.'}catch(e){notice='통합 이전 파일 생성 실패 · '+e.message+' 복구용 JSON과 장기 보관 JSON을 각각 저장할 수 있습니다.'}render()
}
function validateSyncPayload(x){
 if(!['cert-studio-backup-v2',PORTABLE_FORMAT].includes(x?.format)||!x.cert||!stateValid(x.cert)||x.certRaw!==undefined||x.elecRaw!==undefined||!practiceReady())throw Error('지원되지 않는 통합 백업');
 if(x.format===PORTABLE_FORMAT&&(!x.archive||x.archive.format!==ARCHIVE_FORMAT||!Array.isArray(x.archive.entries)))throw Error('장기 원문 목록이 없는 통합 백업');
 return x
}
async function mergeArchiveForUpload(local,remote){
 validateSyncPayload(local);validateSyncPayload(remote);
 if(remote.elec&&!local.elec)throw Error('서버에 보존된 전기 필기 기록이 이 기기에 없습니다. 최신 서버 백업을 먼저 복원하세요.');
 const current=await validateArchiveBundle(local.archive),previous=remote.format===PORTABLE_FORMAT?await validateArchiveBundle(remote.archive):[];
 const identity=s=>JSON.stringify([s.id,s.started,s.course,s.stage,s.mode,s.tasks]);
 const retained=new Set((local.cert.practiceV59?.history||[]).map(identity));
 const lost=(remote.cert.practiceV59?.history||[]).filter(s=>!retained.has(identity(s)));
 const extra=await archiveEntries(lost);
 const merged=new Map();for(const entry of [...previous,...extra,...current]){const old=merged.get(entry.key);if(old&&old.raw!==entry.raw)throw Error('장기 원문 식별자 충돌');merged.set(entry.key,entry)}
 const archive=archiveBundle([...merged.values()]);if(archive.entries.length>50000)throw Error('보관 목록 용량 한도 초과');
 return {...local,archive}
}
async function certSyncSnapshot(source=captureTransferStores()){
 if(certSyncMeta?.hasCert&&!source.cert||certSyncMeta?.hasElec&&!source.elec)throw Error('이전 백업에 있던 저장 영역을 찾지 못했습니다. 서버 원본을 보호하기 위해 중단합니다.');
 return portableSnapshot(source)
}
/* Compress only large snapshots. The encrypted server envelope and small legacy JSON are unchanged.
 * Streaming output is bounded to prevent excessive allocation on compressed input. */
async function csTransform(bytes,kind,limit){
 const C=kind==='compress'?globalThis.CompressionStream:globalThis.DecompressionStream;
 if(typeof C!=='function')throw Error('이 브라우저는 큰 백업 압축·복원을 지원하지 않습니다. JSON 파일을 사용하세요.');
 const reader=new Blob([bytes]).stream().pipeThrough(new C('gzip')).getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw Error('백업 용량 한도 초과. 전체 JSON 파일을 사용하세요.');chunks.push(value)}}catch(e){try{await reader.cancel()}catch{}throw e}finally{reader.releaseLock()}
 const out=new Uint8Array(size);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength}return out
}
async function csSeal(code,x){
 let data=new TextEncoder().encode(JSON.stringify(x));if(data.length>CERT_SYNC_EXPANDED_LIMIT)throw Error('백업 원문 용량 한도 초과. 전체 JSON 파일을 사용하세요.');
 if(data.length>CERT_SYNC_LIMIT)data=await csTransform(data,'compress',CERT_SYNC_LIMIT);
 if(data.length>CERT_SYNC_LIMIT)throw Error('백업 용량 한도 초과. 전체 JSON 파일을 사용하세요.');
 const version=x?.format==='cert-studio-backup-v3'?3:2,iv=crypto.getRandomValues(new Uint8Array(12)),body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:csAAD(version)},await csKey(code),data);return {iv:csB64(iv),body:csB64(body),...(version===3?{formatVersion:3}:{})}
}
async function csOpen(code,r){
 if(!r||!Number.isSafeInteger(r.revision)||r.revision<1||typeof r.body!=='string'||r.body.length>2000000||typeof r.iv!=='string')throw Error('잘못된 서버 백업');
 if(r.formatVersion!==undefined&&r.formatVersion!==3)throw Error('지원되지 않는 백업 버전');
 const version=r.formatVersion===3?3:2,iv=csUnB64(r.iv);if(iv.length!==12)throw Error('잘못된 암호화 데이터');
 let data=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:csAAD(version)},await csKey(code),csUnB64(r.body)));
 if(data.length>CERT_SYNC_LIMIT)throw Error('암호화 데이터 용량 한도 초과');
 if(data[0]===0x1f&&data[1]===0x8b)data=await csTransform(data,'decompress',CERT_SYNC_EXPANDED_LIMIT);
 const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));if((version===3)!==(x?.format==='cert-studio-backup-v3'))throw Error('백업 형식과 암호화 버전 불일치');return x
}
function scheduleCertSync(){if(!certSyncMeta?.auto||certSyncConflict)return;certSyncSerial++;clearTimeout(certSyncTimer);certSyncTimer=setTimeout(()=>pushCertSync(true),1800)}
async function pushCertSync(auto=false){
 if(certSyncBusy||!certSyncMeta||certSyncConflict)return false;if(auto&&navigator.onLine===false)return false;
 certSyncBusy=true;const m=certSyncMeta,serial=certSyncSerial;
 try{
  certSyncCheck();const source=captureTransferStores(),local=await certSyncSnapshot(source);
  const remote=await certSyncRequest(m.code);
  if(!remote||remote.revision!==m.rev){certSyncConflict=true;throw Error('서버 백업이 변경되었거나 없습니다. 원본 보호를 위해 업로드를 중단합니다.')}
  const x=await mergeArchiveForUpload(local,await csOpen(m.code,remote)),box=await csSeal(m.code,x);
  certSyncCheck();assertTransferStores(source);const r=await certSyncRequest(m.code,'PUT',{revision:m.rev,...box});
  if(r.revision!==m.rev+1||r.formatVersion!==3)throw Error('서버 버전 확인 실패');
  certSyncPersist({...m,rev:r.revision,hasCert:!!source.cert,hasElec:!!x.elec});certSyncStatus('암호화 백업 완료 · 장기 원문 '+x.archive.entries.length+'개 · '+new Date().toLocaleTimeString('ko-KR'));return true
 }catch(e){certSyncStatus('기기 원본 유지 · '+e.message);return false}
 finally{certSyncBusy=false;if(!certSyncConflict&&certSyncMeta?.auto&&serial!==certSyncSerial)scheduleCertSync()}
}
async function createCertSync(){
 if(certSyncBusy||certSyncMeta||!confirm('현재 진도와 장기 원문을 포함한 암호화 백업을 만들까요? 연결 코드를 잃으면 서버 백업을 복호화할 수 없습니다.'))return;
 certSyncBusy=true;
 try{
  certSyncCheck();const source=captureTransferStores(),code=csHex(crypto.getRandomValues(new Uint8Array(32))),x=await certSyncSnapshot(source),box=await csSeal(code,x);
  certSyncCheck();assertTransferStores(source);const r=await certSyncRequest(code,'PUT',{revision:0,...box});if(r.revision!==1||r.formatVersion!==3)throw Error('서버 버전 확인 실패');
  try{certSyncPersist({code,rev:r.revision,auto:false,hasCert:!!source.cert,hasElec:!!x.elec})}catch(e){window.prompt('연결 정보 저장 실패. 서버 백업 복구용 코드를 반드시 보관하세요.',code);throw e}
  window.prompt('다른 기기에서 사용할 비밀 연결 코드입니다. 안전한 곳에 보관하세요.',code);certSyncStatus('통합 암호화 백업 생성 완료 · 장기 원문 '+x.archive.entries.length+'개')
 }catch(e){certSyncStatus(e.message)}finally{certSyncBusy=false}
}
async function loadCertSync(code){
 const r=await certSyncRequest(code);if(!r)throw Error('연결된 백업이 없습니다.');const x=validateSyncPayload(await csOpen(code,r));
 if(!await restoreBackup(x,true))return false;
 certSyncPersist({code,rev:r.revision,auto:!!certSyncMeta?.auto,hasCert:!!localStorage.getItem(CERT_KEY),hasElec:!!localStorage.getItem(ELEC_KEY)});
 certSyncConflict=false;certSyncStatus('서버 백업 복원 완료'+(x.format===PORTABLE_FORMAT?' · 장기 원문 '+x.archive.entries.length+'개 포함':' · 이전 백업 형식(기기 보관소 유지)'));return true
}
async function connectCertSync(){if(certSyncBusy||certSyncMeta)return;const code=String(window.prompt('기존 통합 암호화 백업 연결 코드 64자리를 입력하세요.')||'').trim().toLowerCase();if(!/^[a-f0-9]{64}$/.test(code))return;certSyncBusy=true;try{if(!globalThis.crypto?.subtle)throw Error('HTTPS 암호화 환경이 필요합니다.');await loadCertSync(code)}catch(e){certSyncStatus(e.message)}finally{certSyncBusy=false}}
async function pullCertSync(){if(certSyncBusy||!certSyncMeta)return;certSyncBusy=true;try{await loadCertSync(certSyncMeta.code)}catch(e){certSyncStatus(e.message)}finally{certSyncBusy=false}}
function showCertSyncCode(){if(certSyncMeta)window.prompt('비밀 연결 코드. 다른 사람에게 공개하지 마세요.',certSyncMeta.code)}
function toggleCertAuto(){if(!certSyncMeta||certSyncBusy)return;try{if(!certSyncMeta.auto&&!confirm('이 기기에서 성공적으로 저장한 기록을 자동 암호화 백업할까요? 다른 기기의 변경이 있으면 멈춥니다.'))return;certSyncPersist({...certSyncMeta,auto:!certSyncMeta.auto});if(certSyncMeta.auto)scheduleCertSync();else clearTimeout(certSyncTimer);render()}catch(e){certSyncStatus(e.message)}}
function disconnectCertSync(){if(!certSyncMeta||certSyncBusy||!confirm('이 기기의 연결만 해제할까요? 기기 및 서버의 학습 기록은 유지됩니다.'))return;try{if(localStorage.getItem(CERT_SYNC_KEY)!==certSyncRaw)throw Error('다른 화면에서 연결이 변경되었습니다.');clearTimeout(certSyncTimer);localStorage.removeItem(CERT_SYNC_KEY);certSyncMeta=null;certSyncRaw=null;certSyncConflict=false;certSyncStatus('연결 해제')}catch(e){certSyncStatus(e.message)}}
function putRaw(k,v){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
function rollbackJournal(){
 const raw=localStorage.getItem(RESTORE_KEY);if(!raw)return true;
 const j=JSON.parse(raw);if(!j||j.version!==1||!j.changes||!Object.keys(j.changes).length||Object.entries(j.changes).some(([k,v])=>![CERT_KEY,ELEC_KEY].includes(k)||!v||![v.before,v.after].every(x=>x===null||typeof x==='string')))throw Error('복원 저널 형식 오류');
 for(const [k,v] of Object.entries(j.changes)){const current=localStorage.getItem(k);if(current!==v.before&&current!==v.after)throw Error('복원 이후 다른 기록이 변경되었습니다. 원본 JSON을 먼저 보관하세요.')}
 for(const [k,v] of Object.entries(j.changes))putRaw(k,v.before);localStorage.removeItem(RESTORE_KEY);return true
}
function recoverInterruptedRestore(){if(!confirm('중단된 복원을 취소하고 복원 직전 기록으로 돌아갈까요? 먼저 전체 JSON을 저장하세요.'))return;try{rollbackJournal();location.reload()}catch(e){blocked=true;storageOK=false;notice=e.message;render()}}
async function restoreBackup(x,fromServer=false){
 if(pendingRestore||archiveBusy){notice='장기 보관 또는 복원이 진행 중입니다.';render();return false}
 try{if(localStorage.getItem(RESTORE_KEY)){notice='중단된 복원을 먼저 복구하세요.';render();return false}}catch{return false}
 let portable=x?.format===PORTABLE_FORMAT,combined=['cert-studio-backup-v1','cert-studio-backup-v2',PORTABLE_FORMAT].includes(x?.format),electricOnly=x?.v===1&&Array.isArray(x.done)&&Array.isArray(x.history)&&x.records;
 let incoming=electricOnly?null:combined?x.cert:x,electric=electricOnly?x:combined?x.elec:null;
 if(combined&&(x.certRaw!=null||x.elecRaw!=null)||incoming&&!stateValid(incoming)||!incoming&&!electric||combined&&!incoming){notice='올바른 통합 앱 백업 파일이 아닙니다.';render();return false}
 if(portable&&(!x.archive||x.archive.format!==ARCHIVE_FORMAT||!Array.isArray(x.archive.entries))){notice='장기 원문이 누락된 이전 파일입니다.';render();return false}
 if((portable||incoming?.practiceV59)&&!practiceReady()){notice='보충 연습 모듈을 온라인에서 갱신한 뒤 복원하세요. 원본은 변경하지 않습니다.';render();return false}
 if(!confirm(portable?'현재 진도를 이전 파일의 진도로 교체하고 장기 원문을 추가할까요? 기존 장기 원문과 이전 완료 답안을 보존합니다.':electricOnly?'전기 필기 기록만 이 백업으로 복원할까요? 다른 자격증의 기록은 유지됩니다.':electric?'모든 자격증 기록을 이 백업으로 복원할까요? 기존 상태도 복구본으로 남깁니다.':'통합 학습 기록을 복원할까요? 전기 필기는 유지됩니다.'))return false;
 pendingRestore=true;let beforeCert,beforeElec,wrote=false,api=null,journal=null,archiveAdded=0;const priorBlocked=blocked,priorStorageOK=storageOK;
 try{
  // Capture before the asynchronous validation step; abort if another tab changes either store.
  beforeCert=localStorage.getItem(CERT_KEY);beforeElec=localStorage.getItem(ELEC_KEY);
  if(electric){api=await ensureElectric();if(!api.validate(electric))throw Error('전기 백업 형식을 검증하지 못했습니다.');if(api.status().syncBusy)throw Error('전기 동기화가 진행 중입니다. 완료 후 다시 복원하세요.');if(fromServer&&api.status().syncLinked)throw Error('기존 전기 전용 동기화를 먼저 연결 해제하세요.')}
  if(portable){
   const entries=await validateArchiveBundle(x.archive),retained=new Set((incoming.practiceV59?.history||[]).map(s=>JSON.stringify(s)));let localRecent=[];
   if(beforeCert){try{const old=JSON.parse(beforeCert);if(stateValid(old))localRecent=(old.practiceV59?.history||[]).filter(s=>!retained.has(JSON.stringify(s)))}catch{}}
   if(localStorage.getItem(CERT_KEY)!==beforeCert||localStorage.getItem(ELEC_KEY)!==beforeElec||localStorage.getItem(RESTORE_KEY))throw Error('복원 준비 중 기록이 변경되었습니다.');
   archiveAdded=await archiveWrite([...entries,...await archiveEntries(localRecent)]);archiveRows=null;
  }
  if(localStorage.getItem(CERT_KEY)!==beforeCert||localStorage.getItem(ELEC_KEY)!==beforeElec||localStorage.getItem(RESTORE_KEY))throw Error('복원 준비 중 다른 화면에서 기록이 변경되었습니다. 최신 기록을 먼저 확인하세요.');
  if(incoming&&beforeCert)localStorage.setItem(CERT_KEY+'-before-restore',beforeCert);
  if(electric&&beforeElec)localStorage.setItem('electric30-recovery-before',JSON.stringify({capturedAt:Date.now(),date:nowDay(),raw:beforeElec}));
  journal={version:1,at:Date.now(),changes:{}};
  if(incoming)journal.changes[CERT_KEY]={before:beforeCert,after:JSON.stringify(incoming)};
  if(electric)journal.changes[ELEC_KEY]={before:beforeElec,after:JSON.stringify(electric)};
  localStorage.setItem(RESTORE_KEY,JSON.stringify(journal));wrote=true;
  for(const [k,v] of Object.entries(journal.changes))putRaw(k,v.after);
  if(electric&&!api.reloadCommitted())throw Error('전기 기록을 적용하지 못했습니다.');
  if(electric){journal.changes[ELEC_KEY].after=localStorage.getItem(ELEC_KEY);localStorage.setItem(RESTORE_KEY,JSON.stringify(journal))}
  localStorage.removeItem(RESTORE_KEY);
  if(incoming){state=incoming;observedCertRaw=localStorage.getItem(CERT_KEY);blocked=false;storageOK=true}else{blocked=priorBlocked;storageOK=priorStorageOK}
  notice=blocked?'전기 필기 복원 완료. 통합 학습 기록의 복구는 별도로 필요합니다.':portable?'현재 진도 복원 및 장기 원문 병합 완료 · 신규 원문 '+archiveAdded+'개':'선택한 기록을 복원했습니다. 학습 위치에서 이어서 공부할 수 있습니다.';view='records';applyTheme();electricTheme();return true
 }catch(e){
  if(wrote){try{rollbackJournal();if(electric&&beforeElec)api?.reloadCommitted();observedCertRaw=localStorage.getItem(CERT_KEY)}catch{storageOK=false;blocked=true}}
  notice='복원 실패: '+e.message+(archiveAdded?' 장기 원문 '+archiveAdded+'개는 안전하게 추가되었으나 진도 복원은 완료되지 않았습니다.':' 기존 복구본을 확인하세요.');return false
 }finally{pendingRestore=false;render()}
}
function icsText(){let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Cert Studio//Qualification Calendar//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH'];let safe=s=>String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');let stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 for(let e of events().filter(x=>x.start.startsWith('2027'))){lines.push('BEGIN:VEVENT','UID:'+e.id+'@cert-studio.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+e.start.replace(/-/g,''),'DTEND;VALUE=DATE:'+datePlus(e.end,1).replace(/-/g,''),'SUMMARY:'+safe(e.title+' (기간 확인)'),'DESCRIPTION:'+safe('공고 또는 개인 등록 일정. 실제 시험일·시간은 큐넷 수험표 확인. '+RD.official));if(['wreg','preg','docs','personal-written','personal-practical','personal-work'].includes(e.type))for(let days of [7,1])lines.push('BEGIN:VALARM','TRIGGER:-P'+days+'D','ACTION:DISPLAY','DESCRIPTION:'+safe(e.title+' 확인'),'END:VALARM');if(['wreg','preg','docs'].includes(e.type))lines.push('BEGIN:VALARM','TRIGGER;RELATED=END:-P1D','ACTION:DISPLAY','DESCRIPTION:'+safe(e.title+' 마감일 확인'),'END:VALARM');lines.push('END:VEVENT')}
 lines.push('END:VCALENDAR');return lines.join('\r\n')+'\r\n'}
function exportCalendar(){download(icsText(),'cert-2027-exams.ics','text/calendar;charset=utf-8')}

/* v5.1 — one workspace, same-origin electric engine and original storage. */
let pendingElectric=null,electricLoading=null,electricReady=false,frameError='',pendingRestore=false;
function certRestoreValidationActive(){return pendingRestore===true}
function electricAPI(){try{return $('electricFrame')?.contentWindow?.CertElectric||null}catch{return null}}
function fitElectric(){
 if(view!=='electric')return;
 let f=$('electricFrame');if(!f)return;
 try{let d=f.contentDocument,a=d?.getElementById('app'),n=d?.getElementById('nav');if(!a||!n)return;
  let bottom=Math.max(a.getBoundingClientRect().bottom,n.getBoundingClientRect().bottom)+12;
  if(Number.isFinite(bottom)&&bottom>0)f.style.height=Math.ceil(Math.max(180,bottom))+'px';
 }catch{}
}
function electricTheme(){let a=electricAPI();if(a)a.theme(document.documentElement.dataset.theme)}
function ensureElectric(){
 let a=electricAPI();if(a)return Promise.resolve(a);
 if(electricLoading)return electricLoading;
 const f=$('electricFrame');if(!f)return Promise.reject(Error('학습 화면을 찾지 못했습니다.'));
 electricLoading=new Promise((resolve,reject)=>{
  let finished=false,timer;
  const clean=()=>{clearTimeout(timer);f.removeEventListener('load',loaded);f.removeEventListener('error',failed)};
  const done=(a,err)=>{if(finished)return;finished=true;clean();electricLoading=null;if(a){electricReady=true;frameError='';resolve(a)}else{electricReady=false;frameError=err;reject(Error(err))}};
  const loaded=()=>{let a=electricAPI();if(a)done(a);else done(null,'전기 학습 모듈을 읽지 못했습니다. 최신 버전을 먼저 온라인에서 열어주세요.')};
  const failed=()=>done(null,'전기 학습 모듈을 불러올 수 없습니다.');
  f.addEventListener('load',loaded);f.addEventListener('error',failed);
  timer=setTimeout(()=>done(null,'학습 모듈을 불러오지 못했습니다. 다시 시도하세요.'),15000);
  f.src='/cert/electric.html?release=v556-20261216';
 });
 return electricLoading
}
function openElectric(mode='resume',cid=null){
 view='electric';pendingElectric={mode,cid};notice='';render();window.scrollTo(0,0);
 ensureElectric().then(a=>{
  if(view!=='electric')return;
  $('electricLoad').hidden=true;$('electricFrame').style.display='block';electricTheme();
  let req=pendingElectric;pendingElectric=null;
  if(req)a.open(req.mode,req.cid);
  fitElectric();
 }).catch(e=>{if(view==='electric'){let el=$('electricLoad');el.hidden=false;el.textContent=e.message+' 다시 시도하려면 학습 메뉴를 열었다 돌아오세요.'}})
}
function handleElectricMessage(e){
 let f=$('electricFrame');if(e.origin!==location.origin||e.source!==f?.contentWindow||e.data?.channel!=='cert-electric-v1')return;
 let kind=e.data.kind;
 if(kind==='change'&&!pendingRestore)scheduleCertSync();
 if(kind==='ready'){electricReady=true;electricTheme()}
 if(kind==='assistant'&&view==='electric'){openView('today');return}
 if(view==='electric'){
  if(kind==='layout'||kind==='ready'||kind==='change')fitElectric();
  if(kind==='scroll')window.scrollTo(0,Math.max(0,$('electricWorkspace').offsetTop-65));
  if(kind==='anchor'&&Number.isFinite(e.data.top)&&e.data.top>=0&&e.data.top<=f.offsetHeight+100){window.scrollTo(0,Math.max(0,window.scrollY+f.getBoundingClientRect().top+e.data.top-80))}
 }else if(kind==='change'&&['today','records','study','calendar'].includes(view)&&!pendingRestore&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||''))render();
}
window.addEventListener('message',handleElectricMessage);
window.addEventListener('resize',fitElectric);


/* v5.9: supplemental practice UI. All transitions use the v5.8 atomic save wrapper. */
let practiceCourse=null,practiceHubKind='all',practiceResultId=null,practiceRepairId=null;
const practiceModes={drill:'적용 문제',calc:'수치 변형',repair:'개념 보완 확인',transfer:'지식 전이 훈련',explain:'스스로 설명하기',integrate:'개념 연결 · 통합 사고',hypothesis:'가설 수립 · 반례 검증',mock:'시간제한 자체 모의시험'};
const practiceStatuses={correct:'정답',incorrect:'계산값 또는 선택 재확인',missing:'미응답',unit:'단위 누락','unit-or-format':'단위·입력 형식 확인',format:'입력 형식 확인',manual:'자기 확인 필요'};
function practiceReady(){return !!P59&&P59.counts.fixed===270&&P59.counts.templates===47&&P59.counts.written===48&&P59.transferCount===54&&P59.reasoningCount===24&&P59.integratedCount===20&&P59.hypothesisCount===15&&P59.examCaseCount===10&&P59.examCalcCount===6&&typeof P59.examCaseOptions==='function'&&typeof P59.examCalcOptions==='function'&&typeof P59.examCaseStats==='function'&&typeof P59.rootReviewPlans==='function'&&typeof P59.makeRootCheck==='function'&&typeof P59.metaProfile==='function'&&typeof P59.assistantSupplement==='function'&&typeof P59.retentionInfo==='function'&&!!WR}
function practiceData(){return state.practiceV59||P59?.fresh()}
function practiceExcluded(){return [...new Set([state.session?.uid,...Object.keys(state.pausedSessions||{})].filter(Boolean))]}
function practicePanel(c=null){
 if(!practiceReady())return '';
 let v=practiceData(),active=v.active,last=v.history.at(-1),g=last&&P59.summary(last);
 return '<section class="panel"><div class="section-head"><h3>실전 적용 · 변형 연습</h3>'+badge('오프라인')+'</div><p class="muted">자체 적용문항 '+P59.counts.fixed+'개 · 수치 변형 '+P59.counts.templates+'종 · 전용 서술형 '+P59.counts.written+'개. 정규 숙달 기록과 별도로 관리합니다.</p>'+
 (active?'<p>중단한 '+esc(practiceModes[active.mode])+' · '+(active.cursor+1)+'/'+active.tasks.length+'문항</p>'+btn('저장된 연습 이어가기','openPracticeActive()','primary wide'):'')+
 (g?'<p class="footnote">최근 '+esc(courseById.get(last.course)?.title)+' '+esc(last.stage)+' · '+(g.total?'자동 '+g.correct+'/'+g.total+'문항':'자동 채점 없음')+(g.manualTotal?' · 서술형 자기 확인 '+g.manualChecked+'/'+g.manualTotal:'')+'</p>':'')+
 btn(c?'이 과정 실전 연습':'문제은행 · 계산 · 자체 모의시험',c?"openPracticeHub('"+c.id+"')":'openPracticeHub()','primary wide')+'</section>'
}
function openPracticeHub(c=null,kind='all'){if(!practiceReady()){notice='실전 연습 모듈을 읽지 못했습니다. 온라인에서 앱을 갱신하세요.';render();return}practiceCourse=courseById.has(c)?c:null;practiceHubKind=['drill','mock'].includes(kind)?kind:'all';openView('practice-hub')}
function practiceHints(course=null,stage=null){
 let a=P59.diagnosis(practiceData(),course,stage),b=P59.previousSignals(state.learningLog,course,stage),h=practiceData().history.filter(s=>!['transfer','explain','integrate','hypothesis'].includes(s.mode));
 return [...a,...b.filter(z=>!a.some(x=>x.uid===z.uid)&&!h.some(s=>s.completed>=z.at&&s.tasks.some(t=>P59.task(t)?.uid===z.uid)))].sort((x,y)=>y.score-x.score||y.at-x.at)
}

/* v5.24: all tutoring advice is derived from stored evidence, never a new mastery flag. */
const coachStatusLabels={'repeated-error':'서로 다른 문항 반복 오답','one-error':'단일 오답 · 원인 미확정',format:'단위·입력 형식 확인',uncertain:'확신 부족·도움 사용',missing:'미응답 · 추가 확인', 'manual-review':'서술형 자기 확인 부족',improving:'새 문항에서 개선 관측','observed-correct':'복수 문항 정답 관측','limited-correct':'정답 표본 제한','manual-only':'서술형 자기 평가만 있음','record-only':'기존 학습 기록 · 최근 표본 부족','no-evidence':'아직 직접 확인 기록 없음'};
function coachEvidenceText(e){
 if(!e)return '확인 자료 없음';
 let parts=['정답 '+e.correct+' · 오답 '+e.wrong];
 if(e.format)parts.push('형식 '+e.format);if(e.uncertain)parts.push('확신 부족 '+e.uncertain);if(e.missing)parts.push('미응답 '+e.missing);
 if(e.manualPass||e.manualFail||e.manualUnchecked)parts.push('서술형 자기 확인 '+e.manualPass+' 충족 · '+e.manualFail+' 부족 · '+e.manualUnchecked+' 미확인');
 return parts.join(' · ');
}
function coachPlansFor(course=null,stage=null,ids=null){
 if(!practiceReady()||!P59.coachPlans||blocked||state.practiceV59?.active)return [];
 return P59.coachPlans(practiceData(),state.learningLog||[],state.units,Date.now(),course,stage,practiceExcluded(),ids)
}
function coachManualResult(uid){
 return (practiceData()?.history||[]).slice().reverse().find(s=>!['explain','integrate','hypothesis'].includes(s.mode)&&Date.now()-s.completed>=0&&Date.now()-s.completed<=30*DAY_MS&&s.tasks.some((t,i)=>{const q=P59.task(t);return q?.uid===uid&&q.kind==='text'&&s.answers[i]?.self===false}))?.id??null
}
function coachPlanButton(p){
 const u=unitById.get(p.next);if(!u)return '';
 if(p.action==='manual'){const id=coachManualResult(u.id);if(id!==null)return btn('작성한 서술형과 자기 점검 기준 다시 보기','openPracticeResult('+id+')','secondary wide');return btn('서술형 근거·관련 원리 확인',"openPracticeRepair('"+u.id+"')",'secondary wide')}
 if(p.action==='repair'){if(view==='practice-repair'&&practiceRepairId===u.id)return btn('새 조건으로 보완 확인',"practiceStart('"+u.course+"','"+u.stage+"','repair','"+u.id+"')",'primary wide');return btn('관련 원리부터 보완',"openPracticeRepair('"+u.id+"')",'secondary wide')}
 return btn('독립 확인 문제 풀기',"practiceStart('"+u.course+"','"+u.stage+"','drill','"+u.id+"')",'primary wide')
}
function coachPanel(course=null,ids=null){
 if(!practiceReady()||!P59.coachPlans||blocked||state.practiceV59?.active)return '';
 const plans=coachPlansFor(course,null,ids).slice(0,3);
 if(!plans.length){if(ids)return '';return '<section class="panel coach-panel"><h3>답안 근거 기반 개인별 보완</h3><p class="muted">현재 우선 제안할 보완 경로가 없습니다. 최근 기록이 부족하거나 이미 오늘 확인한 단원일 수 있습니다. 새 문제를 풀면 관련 단원과 선수 개념을 비교합니다. 숙달 여부를 자동 판정하지 않습니다.</p></section>'}
 return '<section class="panel coach-panel"><div class="eyebrow">EVIDENCE · OFFLINE</div><h3>답안 근거 기반 개인별 보완</h3><p class="muted">최근 30일, 같은 문항·수치 유형은 한 문항군으로 집계합니다. 추측·도움·미응답·입력 오류·자기 평가는 정답률이나 개념 오답과 분리합니다.</p>'+plans.map(p=>{const u=unitById.get(p.target),n=unitById.get(p.next);return '<div class="section coach-path"><h3>'+esc(u?.title)+'</h3><p><b>'+esc(coachStatusLabels[p.issue])+'</b> · '+esc(coachEvidenceText(p.evidence))+'</p><p>'+esc(p.reason)+'</p>'+(p.next!==p.target?'<div class="notice">선수 확인 후보 → '+esc(n?.title)+'<br>'+esc(coachStatusLabels[p.nextEvidence?.status]||'확인 필요')+' · '+esc(coachEvidenceText(p.nextEvidence))+'</div>':'')+coachPlanButton(p)+'</div>'}).join('')+'<p class="footnote">교육용 연결과 관측된 답안에 근거한 추천입니다. 실제 오답 원인이나 장기 숙달을 확정하지 않으며 정규 진도·복습 차수를 자동 변경하지 않습니다.</p></section>';
}
/* v5.39: explicit evidence, provisional cause, and an actionable follow-up. */
function rootReviewPanel(course=null,ids=null,compact=false){
 if(!practiceReady()||blocked||pendingRestore||archiveBusy||practiceData().active)return '';
 const plans=P59.rootReviewPlans(practiceData(),Date.now(),course,null,practiceExcluded(),ids).slice(0,compact?1:3);
 if(!plans.length)return '';
 return '<section class="panel root-review"><div class="eyebrow">RELEARN · 답안 근거</div><h3>오답 원인별 재학습</h3><p class="footnote">최근 30일의 보관된 완료 답안 중 같은 문항군은 마지막 결과만 사용합니다. 첫 불일치는 관측 사실이지 실제 오답의 근본 원인 확정이 아닙니다.</p>'+plans.map(p=>{
  const x=p.primary,u=unitById.get(p.uid),button=p.check?btn(p.check==='calc'?'새 수치·관련 계산 '+p.alternatives.length+'문제':'다른 확인 문제 '+p.alternatives.length+'개',"rootReviewStart('"+p.uid+"')",'primary wide'):btn('제출 답안·자기 점검 열기','openPracticeResult('+x.session+')','wide');
  return '<div class="section root-review-item"><h3>'+esc(u?.title)+'</h3><p><b>'+esc(x.label)+'</b> · '+esc(x.step)+' · 관련 미충족/확인 필요 문항군 '+p.count+'개</p>'+
   '<p class="muted">'+esc(x.focus)+' · '+esc(fmt(new Date(x.at)))+'</p>'+
   (x.actual?'<div class="root-compare"><b>실제 제출</b><p>'+esc(x.actual)+'</p>'+(x.expected?'<b>비교할 모형 답안·계산</b><p>'+mathText(x.expected)+'</p>':'')+'</div>':'')+
   (x.detail?'<p>'+mathText(x.detail)+'</p>':'')+
   '<div class="written-criterion"><b>먼저 확인할 방법</b><p>'+esc(x.action)+'</p></div>'+
   (x.reported?'<p><b>본인이 분류한 원인:</b> '+esc(x.reported)+' (자기 보고)</p><p>'+esc(x.reportedAction)+'</p>':'')+
   (p.check==='calc'?'<p class="footnote">같은 계산 유형의 새 시드와 가능하면 관련 유형을 사용합니다. 동일 유형의 다른 숫자는 독립 문항군으로 세지 않습니다.</p>':p.check==='choice'?'<p class="footnote">원래 문항을 제외하고 같은 단원의 다른 문제로 확인합니다. 정확히 같은 오답 원인을 측정한다는 보장은 없습니다.</p>':'')+
   (p.observations.length>1?'<details><summary>다른 확인 필요 기록 '+(p.observations.length-1)+'개</summary>'+p.observations.slice(1).map(y=>'<p>'+esc(y.label+' · '+y.focus+' · '+y.step)+'</p>').join('')+'</details>':'')+
   button+(view==='practice-repair'&&practiceRepairId===p.uid?'':btn('관련 원리 다시 읽기',"openPracticeRepair('"+p.uid+"')",'wide'))+'</div>'
 }).join('')+'<p class="footnote">새 답안으로 추천을 다시 계산합니다. 이전 기록·정규 숙달·복습 차수·공식 점수는 변경하지 않습니다.</p></section>';
}
function rootReviewStart(uid){
 if(!practiceReady()||blocked||pendingRestore||archiveBusy)return;
 const v=practiceData();if(v.active){openPracticeActive();return}
 const now=Date.now(),s=P59.makeRootCheck(v,uid,now%1000000001,now,practiceExcluded());
 if(!s){notice='현재 기록에 맞는 새 보완 문제를 만들 수 없습니다. 최근 답안 또는 진행 중 수업을 확인하세요.';render();return}
 state.practiceV59={...v,seq:s.id,active:s};view='practice';save();render();window.scrollTo(0,0)
}
function coachConceptPanel(uid){
 if(!practiceReady()||!P59.coachEvidence||!P59.coachLinks||blocked)return '';
 const u=unitById.get(uid);if(!u)return '';
 const E=P59.coachEvidence(practiceData(),state.learningLog||[],state.units,Date.now()),own=E[uid],avoid=practiceExcluded(),active=!!state.practiceV59?.active,links=P59.coachLinks(uid),elec=knowledgeRows(readElec()),by=new Map(elec.map(r=>[r.id,r]));
 let out='<section class="panel coach-concepts"><h3>현재 근거와 선수 개념</h3><p><b>'+esc(coachStatusLabels[own?.status]||'확인 필요')+'</b> · '+esc(coachEvidenceText(own))+'</p><p class="footnote">최근 30일 관측된 최대 8개 자동 평가 문항군과 4개 서술형 문항군. 서로 다른 문항군도 독립적인 심리측정 표본임을 보장하지 않습니다.</p>';
 if(links.length)out+='<h3 class="section">연결된 선수 단원</h3>'+links.map(l=>{const d=unitById.get(l.id),e=E[l.id];return '<div class="list-row"><div class="grow"><b>'+esc(d?.title)+'</b><small class="source-sub">'+esc(l.relation)+' · '+esc(coachStatusLabels[e?.status]||'확인 필요')+'</small><p class="muted">'+esc(coachEvidenceText(e))+'</p></div>'+(!active&&!avoid.includes(l.id)&&d?btn('확인',"practiceStart('"+d.course+"','"+d.stage+"','drill','"+d.id+"')",'mini'):'')+'</div>'}).join('');
 else out+='<p class="muted">이 지도에서 별도의 직접 선수 단원을 지정하지 않았습니다.</p>';
 if((u.shared||[]).length)out+='<h3 class="section">관련 전기 필기 개념 · 선택 참고</h3>'+u.shared.map(id=>{const r=by.get(id),d=ELECTRIC_UNITS.get(id);return d?'<div class="list-row"><div class="grow"><b>'+esc(d.title)+'</b><small class="source-sub">'+esc(r?.learned?knowledgeLabels[r.status]||'기록 확인':'아직 학습 근거 없음')+'</small></div>'+(!active&&!state.session?btn('지식 지도','openKnowledgeMap('+id+')','mini'):'')+'</div>':''}).join('');
 return out+'<p class="footnote">선수 관계는 자체 교육과정에서 정의한 연결입니다. 오답의 인과 원인 또는 다른 자격증의 숙달 증거로 해석하지 않습니다.</p></section>';
}

function transferCard(course,stage,avoid,active){
 const x=P59.transferStats(practiceData(),course,stage,avoid);
 if(!x.total)return '';
 return '<div class="section coach-path"><h3>지식 전이 훈련</h3><p>어떤 단원인지 미리 표시하지 않습니다. 새로운 상황을 읽고 적용할 원리와 결론을 함께 고르세요.</p><p class="muted">보존된 최근 기록: '+x.observed+'/'+x.total+' 상황 확인 · 확신 정답 '+x.correct+' · 확신 부족 정답 '+x.uncertain+' · 확신 미기록 정답 '+x.unreported+' · 오답 '+x.wrong+' · 미응답 '+x.missing+'</p>'+(!active?btn('새 상황 3문항 이내', "practiceStart('"+course+"','"+stage+"','transfer',null)",'primary wide'):'<p class="muted">진행 중인 연습을 먼저 마무리하세요.</p>')+'<p class="footnote">정답과 해설은 제출 후 공개됩니다. 미확인 상황을 우선 배정하며 오래된 기록은 보존 한도로 집계에서 제외될 수 있습니다. 결과는 정규 숙달·단축 조건과 별개입니다.</p></div>';
}
function reasoningCard(course,stage,avoid,active){
 const x=P59.reasoningStats(practiceData(),course,stage,avoid);if(!x.total)return '';
 return '<div class="section coach-path"><h3>스스로 설명하기 · 복합 추론</h3><p>선택지 없이 원리, 중간 추론, 결론을 자신의 언어로 작성합니다. 제출 후 모형 답안과 세 가지 기준을 비교하세요.</p><p class="muted">보존된 최근 기록: '+x.observed+'/'+x.total+' 상황 시도 · 작성 '+x.submitted+' · 자기 점검 완료 '+x.checked+' · 세 기준 모두 충족 '+x.met+' · 일부 점검 '+x.partial+' · 미응답 '+x.missing+'</p>'+(!active?btn('설명형 훈련 2문항 이내',"practiceStart('"+course+"','"+stage+"','explain',null)",'primary wide'):'<p class="muted">진행 중인 연습을 먼저 마무리하세요.</p>')+'<p class="footnote">정답 자동 판정이 아닌 직접 자기 확인입니다. 기록이 없는 문제 우선, 반복 가능, 정규 숙달 및 복습 차수에는 반영하지 않습니다.</p></div>';
}
function integratedCard(course,stage,avoid,active){
 const x=P59.integratedStats(practiceData(),course,stage,avoid);if(!x.total)return '';
 return '<details class="section coach-path"><summary><b>개념 연결 · 통합 사고</b> · '+x.observed+'/'+x.total+' 상황 시도</summary><p>여러 단원에서 배운 원리를 하나의 문제에 연결합니다. 계산, 가정, 인과관계, 반례를 직접 설명하고 제출 후 원리 연결도를 확인하세요.</p><p class="muted">작성 '+x.submitted+' · 자기 점검 완료 '+x.checked+' · 세 기준 모두 충족 '+x.met+' · 일부 점검 '+x.partial+' · 미응답 '+x.missing+'</p>'+(!active?btn('통합 문제 1개 풀기',"practiceStart('"+course+"','"+stage+"','integrate',null)",'primary wide'):'<p class="muted">진행 중인 연습을 먼저 마무리하세요.</p>')+'<p class="footnote">종목·단계는 기준 단원으로 분류하며 다른 종목의 관련 개념도 포함합니다. 고정 문항, 반복 가능. 자기 점검은 정규 진도나 종목별 숙달의 근거가 아닙니다.</p></details>';
}
function hypothesisCard(course,stage,avoid,active){
 const x=P59.hypothesisStats(practiceData(),course,stage,avoid);if(!x.total)return '';
 return '<details class="section coach-path"><summary><b>가설 수립 · 반례 검증</b> · '+x.observed+'/'+x.total+' 상황 시도</summary><p>초기 자료만 보고 복수 가설과 검증 방법을 적습니다. 초기 답안을 고정한 후 새 관측을 공개하므로 결론을 유지하거나 수정하는 이유를 직접 비교할 수 있습니다.</p><p class="muted">수정 답안 작성 '+x.submitted+' · 자기 점검 완료 '+x.checked+' · 세 기준 충족 '+x.met+' · 일부 점검 '+x.partial+' · 미응답 '+x.missing+'</p>'+(!active?btn('가설 검증 문제 1개',"practiceStart('"+course+"','"+stage+"','hypothesis',null)",'primary wide'):'<p class="muted">진행 중인 연습을 먼저 마무리하세요.</p>')+'<p class="footnote">고정 상황문항이라 반복 시 관측을 기억할 수 있습니다. 자기 점검은 자동 의미 채점이나 정규 숙달의 근거가 아닙니다.</p></details>';
}
/* v5.30 — optional coach, never overrides the scheduled study or recovery priority. */
function electricMeta(x=readElec(),now=Date.now()){
 const last=new Map();
 for(const r of (Array.isArray(x?.history)?x.history:[])){if(!r||!['string','number'].includes(typeof r.id)||!Object.hasOwn(x.records||{},r.id)||typeof r.ok!=='boolean'||!Number.isFinite(r.at)||r.at<0||r.at>now||now-r.at>30*DAY_MS)continue;const key=String(r.id),old=last.get(key);if(!old||old.at<=r.at)last.set(key,r)}
 const rows=[...last.values()];return {n:rows.length,correct:rows.filter(r=>r.ok).length,wrong:rows.filter(r=>!r.ok).length}
}
function metaPanel(course=null,includeElectric=false){
 if(!practiceReady()||blocked)return '';
 const v=practiceData(),m=P59.metaProfile(v,Date.now(),course),o=m.objective,w=m.manual,j=m.judgment,avoid=practiceExcluded(),rec=v.active?null:P59.metaRecommendation(m,avoid),el=includeElectric?electricMeta():null;
 let out='<section class="panel meta-panel"><div class="eyebrow">METACOGNITION · OFFLINE</div><h3>사고 패턴 · 자기 이해</h3><p class="footnote">최근 30일에 보존된 완료 연습의 문항군별 마지막 답안입니다. 동일 문항 또는 수치 변형 유형을 중복 합산하지 않습니다. 심리 검사나 지능 점수가 아닙니다.</p>';
 if(el)out+='<div class="section"><h3>전기 필기 · 별도 관측</h3><p>문제 ID별 마지막 기록 '+el.n+'개 · 정답 '+el.correct+' · 오답 '+el.wrong+'</p><p class="footnote">전기 기록의 확신도에는 자동 설정·시험 값이 포함되므로 아래 자기 보고 확신도와 합산하지 않습니다. 도움·미응답 등이 섞일 수 있는 정오답 관측입니다.</p></div>';
 if(!m.observed)return out+'<p class="muted">아직 비교할 완료 보충 연습 기록이 없습니다. 문제 풀이를 완료하면 실제 기록을 표시합니다.</p>'+(!v.active?btn('문제 풀이로',course?"openPracticeHub('"+course+"','drill')":"openPracticeHub(null,'drill')",'wide'):'')+'</section>';
 out+='<div class="section"><h3>확신도와 실제 정오답</h3><p class="muted">정답 '+o.correct+' · 오답 '+o.wrong+' · 미응답/불완전 '+o.missing+' · 단위·입력 형식 '+o.format+'</p>'+Object.entries(m.confidence).map(([label,c])=>'<div class="list-row"><div class="grow"><b>'+esc(label==='추측'?'추측 / 모름 제출':label)+'</b><small class="source-sub">'+c.n+'개 문항군 · 정답 '+c.correct+' · 오답 '+c.wrong+'</small>'+(c.n>=5?bar(pct(c.correct,c.n)):'')+'</div><small>'+ (c.n>=5?pct(c.correct,c.n)+'%':'표본 부족')+'</small></div>').join('')+'<p class="footnote">확신 기록 '+m.explicit+'개 · '+m.confidenceSessions+'회 제출 · 확신 미기록 '+o.unreported+'개 · 모의시험 '+o.mock+'개(비교 제외). 미응답 및 단위·형식 오류는 확신도 비교에서 제외합니다. '+(m.confidenceLimited?'비교 표본이 제한되어 반복 패턴을 일반화하지 않습니다.':'확신은 자기 보고이며 실제 확률 추정치가 아닙니다.')+'</p></div>';
 if(m.signals.length)out+='<div class="section"><h3>답안 근거 기반 보완 신호</h3>'+m.signals.map(s=>'<div class="written-criterion"><b>'+esc(s.title)+' · '+s.count+'개 문항군</b><p>'+esc(s.reason)+'</p><small class="source-sub">'+esc([...new Set(s.items.map(x=>unitById.get(x.uid)?.title).filter(Boolean))].slice(0,3).join(' / '))+'</small></div>').join('')+'</div>';
 else out+='<p class="muted">지금은 여러 제출에 걸쳐 반복된 근거가 충분하지 않습니다. 단일 답안으로 사고 습관을 단정하지 않습니다.</p>';
 if(m.reasons.length)out+='<details class="section"><summary>내가 분류한 오답 원인</summary>'+m.reasons.map(x=>'<div class="list-row"><div class="grow">'+esc(x.label)+'</div><small>'+x.count+'개 문항군 · '+x.sessions+'회 제출</small></div>').join('')+'<p class="footnote">직접 선택한 분류이며 실제 오답의 원인을 자동 추론한 결과가 아닙니다.</p></details>';
 if(m.focus.length)out+='<details class="section"><summary>오답이 관측된 문제 초점</summary>'+m.focus.slice(0,8).map(x=>'<div class="list-row"><div class="grow">'+esc(x.label)+'</div><small>'+x.count+'개</small></div>').join('')+'</details>';
 if(w.total)out+='<div class="section"><h3>서술형 · 직접 자기 점검</h3><p>답안 작성 '+w.submitted+'/'+w.total+' · 점검 완료 '+w.checked+' · 모두 충족 '+w.met+' · 일부 부족 '+w.notMet+' · 미확인 '+w.unchecked+'</p><p class="footnote">단계형 기준의 충족 '+w.criterionMet+' · 부족 '+w.criterionNotMet+' · 미확인 '+w.criterionUnknown+'. 객관 정답률과 합산하지 않습니다.</p>'+Object.entries(w.byMode).map(([mode,x])=>'<div class="list-row"><div class="grow">'+esc(practiceModes[mode]||mode)+'</div><small>점검 '+x.checked+'/'+x.submitted+' · 충족 '+x.met+'</small></div>').join('')+'</div>';
 if(j.total)out+='<div class="section"><h3>새 증거 이후 판단 기록</h3><p>두 단계 작성 '+j.paired+'/'+j.total+' · 초기만 '+j.initialOnly+' · 수정만 '+j.revisionOnly+' · 미응답 '+j.neither+'</p><p>유지 '+j.maintain+' · 수정 '+j.revise+' · 판단 보류 '+j.defer+' · 미분류 '+j.unreported+'</p><p class="footnote">두 답안이 작성된 경우에만 본인이 판단 변화를 분류합니다. 문장 차이로 결론이 바뀌었다고 추정하지 않습니다.</p></div>';
 if(rec){const u=unitById.get(rec.uid);out+='<div class="section coach-path"><h3>비서의 보완 제안 (선택)</h3><b>'+esc(rec.title)+'</b><p>'+esc(rec.reason)+'</p>'+(rec.kind==='drill'&&u?btn('관련 개념·다른 문제 확인',"openPracticeRepair('"+u.id+"')",'primary wide'):'')+btn('근거 답안 다시 보기','openPracticeResult('+rec.result+')','secondary wide')+'<p class="footnote">정규 수업, 복습 및 응시 일정의 우선순위는 바꾸지 않습니다.</p></div>'}
 return out+'<p class="footnote">보존 한도로 제외된 이전 연습 '+m.archived+'회 (기기 장기 보관소는 별도). 반복 풀이, 선택 편향, 도움 여부의 미기록 등으로 일반적인 사고 능력이나 장기 학습효과를 확정하지 않습니다.</p></section>';
}
function examPracticeCard(course,stage,avoid){
 const cases=P59.examCaseOptions(course,stage,avoid),calcs=P59.examCalcOptions(course,stage,avoid),stats=P59.examCaseStats(practiceData(),course,stage,avoid);
 if(!cases.length&&!calcs.length)return '';
 const args=JSON.stringify(course)+','+JSON.stringify(stage);
 return '<section class="exam-challenge section"><div class="section-head"><h3>실전 심화 · 복합 조건</h3>'+badge('자체 문제')+'</div><p class="footnote">공식 기출·채점표가 아닙니다. 도식과 관측 자료를 읽고 여러 원리를 결합하는 연습입니다. 산업안전 작업형은 실제 영상 시험을 대체하지 않습니다.</p>'+
 (cases.length?'<p>도면·상황 판단 '+stats.observed+'/'+stats.total+'개 풀이 · 자기 확인 '+stats.checked+'개</p>'+btn('복합 상황 1문제', 'practiceExamStart('+args+',"case")','primary wide'):'')+
 (calcs.length?'<p>복합 계산 유형 '+calcs.length+'종 · 숫자는 새로 변형됩니다.</p>'+btn('복합 계산 5문제','practiceExamStart('+args+',"calc")','wide'):'')+'</section>'
}
function practiceExamStart(course,stage,kind){
 if(!practiceReady()||!['case','calc'].includes(kind))return;
 const avoid=practiceExcluded(),ids=kind==='case'?P59.examCaseOptions(course,stage,avoid):P59.examCalcOptions(course,stage,avoid);
 if(!ids.length){notice='현재 조건에서 시작할 심화 문제가 없습니다.';render();return}
 practiceStart(course,stage,kind==='case'?'integrate':'calc',null,false,ids)
}
function practiceHubPage(){
 if(blocked)return '<section class="panel"><h1>기록 확인 필요</h1><p>현재 기록을 보호하고 있습니다. 새 연습 전에 복구 상태를 확인하세요.</p>'+btn('기록 및 백업',"openView('records')",'primary wide')+'</section>';
 if(!practiceReady())return '<section class="panel"><p>연습 모듈이 아직 로드되지 않았습니다. 기존 기록은 유지됩니다.</p>'+btn('학습으로',"openView('study')",'wide')+'</section>';
 let v=practiceData(),list=CS.filter(c=>!practiceCourse||c.id===practiceCourse),active=v.active,avoid=practiceExcluded(),paths=personalPaths();
 let out='<div class="eyebrow">APPLICATION · OFFLINE</div><h1>'+esc(practiceHubKind==='mock'?'모의시험':practiceHubKind==='drill'?'문제 풀이':'실전 적용 훈련')+'</h1><p class="muted">기존 정규 105단원과 별개인 보충 연습입니다. 모든 신규 문제는 자체 제작이며 공식 기출·공식 배점 또는 완전한 출제기준 대체가 아닙니다.</p><div class="course-tabs" aria-label="연습 종류">'+[['all','전체'],['drill','문제 풀이'],['mock','모의시험']].map(([k,label])=>'<button type="button" class="'+(practiceHubKind===k?'on':'')+'" aria-pressed="'+(practiceHubKind===k)+'" onclick="'+esc('openPracticeHub('+JSON.stringify(practiceCourse)+','+JSON.stringify(k)+')')+'">'+esc(label)+'</button>').join('')+'</div>';
 if(active)return retentionWarning(v)+'<div class="eyebrow">APPLICATION · OFFLINE</div><h1>진행 중인 연습</h1><section class="panel resume-practice"><h3>'+esc(courseById.get(active.course)?.title)+'</h3><p>'+esc(practiceModes[active.mode])+' · '+(active.cursor+1)+'/'+active.tasks.length+'</p><p class="muted">답안과 문제 순서를 그대로 유지합니다. 이 연습을 마치면 새 연습을 선택할 수 있습니다.</p>'+btn('이어가기','openPracticeActive()','primary wide')+'</section>'+btn('오늘의 학습',"openView('today')",'wide')+btn('이전 학습 기록',"openView('records')",'wide');
 out+=retentionWarning(v);
 if(practiceHubKind==='mock'&&(!practiceCourse||practiceCourse==='elec-practical'))out+=mockCandidatePanel();
 if(avoid.length)out+='<p class="notice">정규 수업의 미제출 문제와 혼용하지 않도록 '+avoid.length+'개 진행 중·중단 단원은 새 보충 연습에서 제외합니다.</p>';
 if(practiceHubKind!=='mock')out+=rootReviewPanel(practiceCourse)+dashGroup('개인별 보완 제안','실제 답안과 선수 개념','target',coachPanel(practiceCourse),'review')+dashGroup('사고 패턴 분석','확신도 · 자기 점검 · 근거 답안','chart',metaPanel(practiceCourse,false),'plain');
 if(practiceCourse)out+=btn('전체 종목 보기','openPracticeHub(null,'+JSON.stringify(practiceHubKind)+')','wide');
 else out+='<section class="panel"><h3>전기산업기사 필기</h3><p>기존 전기 전용 문제은행 '+EC.bankCount+'문항 · 기출 유형 '+EC.pastCount+'문항 · 36개 개념의 수치 변형. 원래 엔진과 진도 그대로 이용합니다.</p>'+(practiceHubKind!=='mock'?btn('기존 필기 학습·문제은행',"openElectric('assistant')",'wide')+btn('수치 변형·취약 개념',"openKnowledgeMap()",'wide'):'')+(practiceHubKind!=='drill'?btn('기존 100문항·150분 자체 모의시험',"openElectric('mock')",'primary wide'):'')+'</section>';
 const scope={'elec-practical':'Q-Net 출제기준 게시: 2027~2029년 · 전기설비설계 및 관리, 실기 필답형 2시간.','safety-core':'Q-Net 출제기준 게시: 2027~2029년. 기계·건설 통합 안내는 2차 자료 확인, 공식 첨부 원문과 시행 법령 대조 필요. 실기는 필답형+작업형이며 앱은 영상 대신 텍스트 상황을 연습합니다.','fire-core':'Q-Net 출제기준 게시: 2026~2027년 · 소방원론, 소방전기일반, 소방관계법규, 소방전기시설 구조·원리. 실기 필답형 2시간 30분.'};
 for(let c of list)for(let stage of ['필기','실기']){
  let us=c.units.filter(u=>u.stage===stage);if(!us.length)continue;
  let coverage=P59.coverage(c.id,stage),available=us.filter(u=>!avoid.includes(u.id)),calc=available.filter(u=>P59.numericUnits.includes(u.id)),call=mode=>"practiceStart('"+c.id+"','"+stage+"','"+mode+"',null)";
  out+='<section class="panel practice-category '+(practiceHubKind==='mock'?'practice-category-mock':'practice-category-drill')+'"><div class="eyebrow">자체 문제 · '+esc(stage)+'</div><h3>'+esc(c.title)+'</h3><p class="footnote">'+esc(scope[c.id]||'')+' <a class="source" href="'+esc(c.source)+'" target="_blank" rel="noopener">공식 종목 정보·출제기준</a></p><p>적용문항 '+coverage.reduce((n,z)=>n+z.fixed,0)+'개 · 계산 가능 단원 '+us.filter(u=>P59.numericUnits.includes(u.id)).length+'개'+(stage==='실기'?' · 전용 서술형 '+coverage.reduce((n,z)=>n+z.written,0)+'개':'')+'</p><details><summary>현재 학습 영역별 문제 구성</summary>'+coverage.map(z=>'<div class="list-row"><div class="grow">'+esc(z.name)+'</div><small>자체 '+z.fixed+'문항 · 변형 '+z.templates+'종'+(z.written?' · 서술 '+z.written+'개':'')+'</small></div>').join('')+'<p class="footnote">교재에 있는 영역의 구성입니다. 공식 출제기준 전수 대응표나 공식 과목별 배점이 아닙니다.</p></details>'+
   (available.length?(practiceHubKind!=='mock'?btn('혼합 적용 문제 5개 이내',call('drill'),'wide')+(calc.length?btn('새 수치 계산 5문제',call('calc'),'wide'):''):'')+(practiceHubKind!=='drill'?btn('시간제한 자체 소형 모의시험',call('mock'),'primary wide'):''):'<p class="muted">진행 중인 정규 수업을 먼저 마무리하세요.</p>')+
   (practiceHubKind!=='mock'?examPracticeCard(c.id,stage,avoid)+'<details class="advanced-practice section"><summary>사고력 훈련 · 적용·설명·연결·가설</summary>'+transferCard(c.id,stage,avoid,active)+reasoningCard(c.id,stage,avoid,active)+integratedCard(c.id,stage,avoid,active)+hypothesisCard(c.id,stage,avoid,active)+'</details>':'')+
   '<p class="footnote">필기 자체 시험은 객관식, 실기 자체 시험은 복합 계산과 전용 서술형으로 구성됩니다. 단원 수에 따라 최대 20문항이며 공식 시험 시간·난도·배점과 다릅니다. 서술형은 제출 후 자기 확인합니다.</p>'+(practiceHubKind==='mock'?'':'<details><summary>단원별 적용 문제 및 계산 연습</summary>'+available.map(u=>'<div class="list-row"><div class="grow"><b>'+esc(u.title)+'</b><small class="source-sub">'+esc(u.id)+'</small></div>'+btn('적용',"practiceStart('"+c.id+"','"+stage+"','drill','"+u.id+"')",'mini')+(paths[u.id]?.track==='confirm'&&!active?btn('압축 확인 3문항',"practiceStart('"+c.id+"','"+stage+"','drill','"+u.id+"',true)",'mini secondary'):'')+(P59.numericUnits.includes(u.id)?btn('계산',"practiceStart('"+c.id+"','"+stage+"','calc','"+u.id+"')",'mini'):'')+'</div>').join('')+'</details>')+'</section>';
 }
 if(v.history.length)out+='<section class="panel"><h3>최근 제출 기록</h3>'+v.history.slice(-10).reverse().map(s=>{let g=P59.summary(s);return '<div class="list-row"><div class="grow"><b>'+esc(courseById.get(s.course)?.title)+' '+esc(s.stage)+'</b><small class="source-sub">'+esc(fmt(new Date(s.completed)))+' · '+esc(practiceModes[s.mode])+' · '+(g.total?'자동 '+g.correct+'/'+g.total:'서술형 자체 시험')+(g.manualTotal?' · 자기 확인 '+g.manualChecked+'/'+g.manualTotal:'')+'</small></div>'+btn('결과','openPracticeResult('+s.id+')','mini')+'</div>'}).join('')+'<p class="footnote">최근 '+v.history.length+'회 답안 원문 보존'+(v.archived?' · 저장 한도로 이전 '+v.archived+'회는 최근 목록에서 제외':'')+'. 최근 기록과 장기 원문은 통합 이전 파일 및 새 암호화 백업에 포함됩니다.</p></section>';
 return out+btn('학습으로',"openView('study')",'wide')
}
function openPracticeActive(){
 if(!practiceReady()||!practiceData().active){openPracticeHub();return}
 if(P59.expired(practiceData().active,Date.now())){practiceExpire(true);return}
 openView('practice')
}
function practiceStart(course,stage,mode,uid=null,adaptive=false,onlyIds=null){
 if(!practiceReady()){notice='연습 모듈을 읽지 못했습니다.';render();return}
 let v=practiceData();if(v.active){openPracticeActive();return}
 if(blocked)return;
 let now=Date.now(),s=adaptive===true&&mode==='drill'&&uid&&P59.makePathSession?P59.makePathSession(v,course,stage,uid,now%1000000001,now,practiceExcluded(),state.learningLog||[],state.units):P59.makeSession(v,course,stage,mode,uid,now%1000000001,now,practiceExcluded(),onlyIds);
 if(!s){notice='현재 조건에 맞는 새 연습을 만들지 못했습니다. 진행 중인 정규 수업을 확인하세요.';render();return}
 state.practiceV59={...v,seq:s.id,active:s};view='practice';save();render();window.scrollTo(0,0)
}
function practiceCurrent(){let s=practiceReady()&&practiceData().active;if(!s)return null;return {s,q:P59.task(s.tasks[s.cursor]),a:s.answers[s.cursor]}}
function practiceEditable(){let p=practiceCurrent();if(!p||blocked||archiveBusy)return null;if(P59.expired(p.s,Date.now())){practiceExpire(view==='practice');return null}return p.a.locked?null:p}
function practiceChoose(i){let p=practiceEditable();if(!p||p.q.kind!=='choice'||!Number.isInteger(i)||i<0||i>3)return;p.a.value=i;save();render()}
function practiceInput(key,value){
 let p=practiceEditable();if(!p||archiveBusy)return;let {q,a}=p;
 if(q.hypothesis&&!a.initialSealed){if(key!=='initial')return;a.initial=String(value).slice(0,500)}
 else if(q.kind==='text'&&key==='text')a.value=String(value).slice(0,500);
 else if(q.kind==='calc'&&q.fields.some(f=>f.key===key))a.value[key]=String(value).slice(0,180);else return;
 save()
}
function practiceConfidence(v){let p=practiceEditable();if(!p||p.s.mode==='mock'||p.q.hypothesis&&!p.a.initialSealed||![null,'확실','불확실','추측'].includes(v))return;p.a.confidence=v;save();render()}
function practiceHypothesisCommit(skip=false){
 const p=practiceEditable();if(!p||!p.q.hypothesis||p.a.initialSealed)return;
 if(!P59.sealHypothesis(p.q,p.a,skip===true)){notice='초기 가설을 작성하거나 모름으로 제출하세요.';render();return}
 save();render()
}
function practiceLock(skip=false){
 let p=practiceEditable();if(!p||p.s.mode==='mock'||p.q.hypothesis&&!p.a.initialSealed)return;
 if(!skip&&!P59.answered(p.q,p.a)){notice='각 답안 칸을 입력하거나 모르는 문제로 제출하세요.';render();return}
 if(skip)p.a.confidence='추측';p.a.locked=true;save();render()
}
function practiceMove(delta){
 let p=practiceCurrent();if(!p||archiveBusy||![-1,1].includes(delta))return;let {s,a}=p;
 if(P59.expired(s,Date.now())){practiceExpire(view==='practice');return}
 if(s.mode!=='mock'&&!a.locked)return;
 if(s.mode!=='mock'&&delta===1&&s.cursor===s.tasks.length-1){practiceComplete();return}
 let next=s.cursor+delta;if(next<0||next>=s.tasks.length)return;s.cursor=next;save();render();window.scrollTo(0,0)
}
function practiceCommitFinished(candidate,show,archived){
 const s=practiceData().active;if(!s||candidate.seq!==s.id||!P59.valid(candidate))return false;
 state.practiceV59=candidate;practiceResultId=s.id;if(show)view='practice-result';
 if(archived)notice='이전 연습 '+archived+'회 원문을 장기 보관한 후 최근 목록을 갱신했습니다.';
 save();if(show){render();window.scrollTo(0,0)}return true
}
function archiveFinalize(candidate,snapshot,raw,show,archived){
 if(blocked||pendingRestore||localStorage.getItem(CERT_KEY)!==raw||JSON.stringify(practiceData())!==snapshot)return false;
 return practiceCommitFinished(candidate,show&&view==='practice',archived)
}
async function archiveThenFinish(candidate,evicted,snapshot,raw,show){
 try{
  await archiveWrite(await archiveEntries(evicted));
  if(!archiveFinalize(candidate,snapshot,raw,show,evicted.length))throw Error('저장 상태가 변경됐거나 최종 저장이 실패했습니다. 원문은 유지됩니다. 다시 확인하세요.');
  archiveFailedKey=null;archiveError='';archiveRows=null;
 }catch(e){archiveFailedKey=snapshot;archiveError='장기 보관 또는 최종 저장 실패: '+e.message+' 기존 최근 기록과 완료 전 답안을 유지합니다.'}
 finally{archiveBusy=false;if(['practice','practice-hub','practice-result','practice-archive','today'].includes(view))render()}
}
function practiceComplete(show=true){
 const v=practiceData(),s=v?.active;if(!s||archiveBusy)return;
 const snapshot=JSON.stringify(v),candidate=JSON.parse(snapshot),raw=localStorage.getItem(CERT_KEY);
 if(!P59.finish(candidate,Date.now())){notice='아직 제출하지 않은 문항이 있거나 기기 시간이 변경되었습니다.';render();return}
 const evicted=v.history.filter(h=>h.id<=candidate.archived);
 if(!evicted.length){archiveError='';archiveFailedKey=null;return practiceCommitFinished(candidate,show,0)}
 archiveBusy=true;archiveError='';render();
 return archiveThenFinish(candidate,evicted,snapshot,raw,show)
}
function practiceSubmitMock(){let p=practiceCurrent();if(!p||p.s.mode!=='mock')return;if(!P59.expired(p.s,Date.now())&&p.s.tasks.some((t,i)=>!P59.answered(P59.task(t),p.s.answers[i]))&&!confirm('미응답 문항도 제출하시겠습니까? 제출 후에는 답안을 변경할 수 없습니다.'))return;practiceComplete()}
function practiceExpire(show=false){let s=practiceReady()&&practiceData().active;if(s&&P59.expired(s,Date.now()))practiceComplete(show)}
function practiceTime(s){let sec=Math.max(0,Math.ceil((s.deadline-Date.now())/1000));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function practiceTick(){if(!practiceReady()||blocked||archiveBusy)return;let s=practiceData().active;if(!s||s.deadline===null)return;if(P59.expired(s,Date.now())){if(archiveFailedKey!==JSON.stringify(practiceData()))practiceExpire(view==='practice');return}let el=$('practiceClock');if(el)el.textContent=practiceTime(s)}
function practiceReason(i,v,id=null){
 if(!P59.reasons.includes(v)&&v!=='')return;let s=id===null?practiceData().active:practiceData().history.find(x=>x.id===id),a=s?.answers[i];
 if(!a||!a.locked)return;a.reason=v;save();render()
}
function practiceSelfCheck(id,i,v){
 if(blocked||typeof v!=='boolean')return;let s=practiceData().history.find(x=>x.id===id),q=s&&P59.task(s.tasks[i]),a=s?.answers[i];
 if(!q||q.kind!=='text'||q.reasoning||!P59.answered(q,a))return;a.self=v;save();render()
}
function practiceCriterion(id,i,index,value){
 if(blocked||!practiceReady())return;
 const s=practiceData().history.find(x=>x.id===id);if(!s||!['explain','integrate','hypothesis'].includes(s.mode)||!Number.isInteger(i)||i<0||i>=s.tasks.length)return;
 if(!P59.setReasoningCheck(P59.task(s.tasks[i]),s.answers[i],index,value))return;save();render()
}
function practiceJudgment(id,i,value){
 if(blocked||!practiceReady())return;
 const s=practiceData().history.find(x=>x.id===id);if(!s||s.mode!=='hypothesis'||!Number.isInteger(i)||i<0||i>=s.tasks.length)return;
 if(!P59.setJudgment(P59.task(s.tasks[i]),s.answers[i],value))return;save();render()
}
function practiceFieldUnit(f){return f.unit==='ratio'?'소수 또는 %':f.unit||'단위 없음'}
function practiceAnswerText(q,a){
 if(q.kind==='choice')return a.value===null?'미응답':q.options[a.value];
 if(q.kind==='text')return a.value||'미응답';
 return q.fields.map(f=>f.label+': '+(a.value[f.key]||'미응답')).join(' · ')
}
function practiceCaseDiagram(q){return q.examCase&&q.diagram?'<div class="exam-case"><h3>'+esc(q.title)+'</h3><pre class="exam-diagram" aria-label="가상 조건 도식">'+esc(q.diagram)+'</pre></div>':''}
function practiceFeedback(q,a,i,s,done=false){
 let g=P59.grade(q,a),out='<div class="explain"><b>'+esc(g.kind==='text'?'서술형 자체 모형 답안':practiceStatuses[g.status]||g.status)+'</b><p class="muted">내 답안: '+mathText(practiceAnswerText(q,a))+'</p>';
 if(done)out+=practiceCaseDiagram(q);
 if(q.kind==='calc')out+=g.rows.map(r=>'<div class="written-criterion"><b>'+esc(r.label+' · '+(practiceStatuses[r.status]||r.status))+'</b><p>'+mathText(r.explain)+'</p></div>').join('');
 else out+='<p><b>모형 답안:</b> '+mathText(q.kind==='choice'?q.options[q.correct]:q.answer)+'</p><p>'+(q.rubric?'<b>자기 점검 기준:</b> ':'')+mathText(q.explain)+'</p>';
 if(q.hypothesis&&done)out+='<div class="written-criterion"><b>초기 가설 (제출 당시)</b><p>'+mathText(a.initial||'미응답')+'</p><b>추가 관측</b><p>'+mathText(q.evidence)+'</p></div>';
 if(q.hypothesis&&done&&a.initial.trim()&&P59.answered(q,a))out+='<div class="written-criterion"><b>내 판단은 어떻게 바뀌었나요? (선택)</b><p class="muted">초기 판단을 유지하거나 수정한 경우, 아직 판단을 보류한 경우를 구분합니다. 어느 선택도 정오답 점수는 아닙니다.</p><div class="row wrap">'+[[null,'미분류'],['유지','유지'],['수정','수정'],['판단 보류','판단 보류']].map(([v,label])=>btn(((a.judgment??null)===v?'✓ ':'')+label,'practiceJudgment('+s.id+','+i+','+JSON.stringify(v)+')','mini')).join('')+'</div></div>';
 if(q.integrated){
  out+='<div class="section"><h3>원리 연결도</h3><p class="footnote">각 단원이 이 문제에서 담당하는 역할입니다. 연결이 곧 그 단원의 숙달을 의미하지는 않습니다.</p>'+q.links.map((l,i)=>{const u=unitById.get(l.id),c=u&&courseById.get(u.course);return '<div class="written-criterion"><b>'+String(i+1)+'. '+esc(u?.title)+'</b><small class="source-sub">'+esc(c?.title)+' · '+esc(u?.stage)+'</small><p>'+esc(l.role)+'</p>'+((done&&!practiceExcluded().includes(l.id))?btn('관련 개념 다시 보기',"openPracticeRepair('"+l.id+"')",'mini secondary'):'')+'</div>'}).join('')+'</div>';
 }else if(q.transfer||q.reasoning)out+='<p><b>연결된 단원:</b> '+esc(unitById.get(q.uid)?.title)+'</p>';
 out+='<p class="footnote">보완 초점: '+esc(q.focus)+'. 입력값·선택 결과만으로 실제 사고과정을 단정하지 않습니다.</p>';
 if(q.kind==='text'){
  out+='<p class="muted">제출한 문장과 모형 답안의 핵심 의미를 직접 비교합니다. 자동 의미 채점이나 공식 점수가 아닙니다.</p>';
  if(q.reasoning){
   out+='<h3>세 가지 자기 점검 기준</h3>'+q.criteria.map((c,k)=>'<div class="written-criterion"><b>'+String(k+1)+'. '+esc(c)+'</b>'+(done&&P59.answered(q,a)?'<div class="row wrap">'+[[true,'충족'],[false,'부족'],[null,'미확인']].map(([v,label])=>btn((a.reasoningChecks[k]===v?'✓ ':'')+label,'practiceCriterion('+s.id+','+i+','+k+','+JSON.stringify(v)+')','mini')).join('')+'</div>':'')+'</div>').join('')+(done?'':'<p class="footnote">전체 연습을 제출한 뒤 항목별로 자기 점검할 수 있습니다.</p>');
  }else if(done&&P59.answered(q,a))out+=btn(a.self===true?'✓ 핵심 의미 충족':'핵심 의미 충족','practiceSelfCheck('+s.id+','+i+',true)','mini')+btn(a.self===false?'✓ 부족함':'부족함','practiceSelfCheck('+s.id+','+i+',false)','mini');
 }
 if(g.correct===false||a.self===false)out+='<label class="label">내가 판단한 오답 원인 (선택)</label><div class="row" style="flex-wrap:wrap">'+['',...P59.reasons].map(v=>btn((a.reason===v?'✓ ':'')+(v||'미분류'),'practiceReason('+i+','+JSON.stringify(v)+','+(done?s.id:'null')+')','mini')).join('')+'</div>';
 if(done)out+=btn('관련 개념 보완',"openPracticeRepair('"+q.uid+"')",'wide');
 return out+'</div>'
}
function practicePage(){
 let p=practiceCurrent();if(!p)return practiceHubPage();let {s,q,a}=p,mock=s.mode==='mock',end=P59.expired(s,Date.now());
 let out='<div class="eyebrow">'+esc(courseById.get(s.course)?.title)+' · '+esc(s.stage)+' · 자체 문제</div><h1>'+esc(practiceModes[s.mode])+'</h1><p class="muted">'+(s.cursor+1)+' / '+s.tasks.length+(mock?' · 답안은 제출 후 공개':s.mode==='hypothesis'?(a.initialSealed?' · 2단계: 새 관측으로 재검토':' · 1단계: 가설 수립'):s.mode==='integrate'?' · 서로 다른 원리와 조건을 연결하세요':s.mode==='explain'?' · 조건과 근거를 연결해 직접 설명하세요':s.mode==='transfer'?' · 상황에서 원리를 찾아보세요':' · '+esc(unitById.get(q.uid)?.title))+'</p>'+bar(pct(s.cursor+1,s.tasks.length));
 if(archiveBusy)return out+'<section class="panel"><p>장기 원문을 저장한 뒤 연습을 완료합니다.</p></section>';
 if(archiveError)out+='<div class="notice warn">'+esc(archiveError)+' '+btn('전체 JSON 백업','exportBackup()','mini')+'</div>';
 if(mock)out+='<section class="panel"><div class="row spread"><b>남은 시간</b><b id="practiceClock">'+practiceTime(s)+'</b></div><p class="footnote">기기 시간 기준. 앱을 닫아도 제한 시간은 계속 흐릅니다. 외부 참고를 기술적으로 차단하지 못하므로 독립 외부 실전점수로 산입하지 않습니다.</p><p>작성 '+s.tasks.filter((t,i)=>P59.answered(P59.task(t),s.answers[i])).length+'/'+s.tasks.length+'</p></section>';
 if(end)return out+'<section class="panel"><p>시간이 종료되었습니다. 마지막 저장 답안으로 제출합니다.</p>'+btn('결과 보기','practiceSubmitMock()','primary wide')+'</section>';
 out+='<section class="panel">'+practiceCaseDiagram(q)+'<div class="question">'+mathText(q.prompt)+'</div>';
 if(q.hypothesis){
  if(!a.initialSealed)return out+'<p class="muted">초기 가설과 이를 구별할 검증 방법을 적으세요. 추가 관측은 초기 제출 뒤 공개하며 초기 답안은 수정할 수 없습니다.</p><label class="label" for="hypothesisInitial">초기 가설 (자동 저장, 최대 500자)</label><textarea id="hypothesisInitial" maxlength="500" oninput="practiceInput(\'initial\',this.value)">'+esc(a.initial)+'</textarea>'+btn('초기 가설 제출 · 추가 관측 보기','practiceHypothesisCommit()','primary wide')+btn('모름 · 추가 관측 보기','practiceHypothesisCommit(true)','secondary wide')+'</section>'+btn('학습 메뉴 · 나중에 이어서','openPracticeHub()','wide');
  out+='<div class="written-criterion"><b>초기 가설 (고정)</b><p>'+mathText(a.initial||'미응답')+'</p></div><div class="notice"><b>추가 관측</b><p>'+mathText(q.evidence)+'</p></div><p class="muted">새 관측으로 어느 가설이 강해지거나 약해지는지, 반례와 남은 불확실성을 설명하세요.</p>';
 }
 if(q.kind==='choice')out+=q.options.map((v,i)=>'<button class="option '+(a.locked?(i===q.correct?'right':i===a.value?'wrong':''):i===a.value?'selected':'')+'" '+(a.locked?'disabled':'')+' onclick="practiceChoose('+i+')"><span class="num">'+(i+1)+'</span><span>'+mathText(v)+'</span></button>').join('');
 else if(q.kind==='calc')out+='<p class="muted">단위까지 입력합니다. 계산식도 가능하며 일반 수치는 소수 둘째 자리, 역률·확률 소수값은 셋째 자리까지 반올림하세요. 개수는 정수입니다.</p>'+q.fields.map(f=>'<label class="label" for="pr-'+f.key+'">'+esc(f.label)+' ('+esc(practiceFieldUnit(f))+')</label><input id="pr-'+f.key+'" type="text" maxlength="180" autocomplete="off" autocapitalize="off" spellcheck="false" '+(a.locked?'readonly':'')+' value="'+esc(a.value[f.key]||'')+'" oninput="practiceInput(\''+f.key+'\',this.value)" placeholder="값 또는 계산식과 단위">').join('');
 else out+='<label class="label">'+(q.hypothesis?'수정된 결론과 근거':'서술형 답안')+' (자동 저장, 최대 500자)</label><textarea id="practiceText" maxlength="500" '+(a.locked?'readonly':'')+' oninput="practiceInput(\'text\',this.value)" placeholder="문제에서 묻는 기능, 원리, 위험과 대책 등을 직접 설명하세요.">'+esc(a.value)+'</textarea>';
 if(!mock&&!a.locked)out+='<div class="row" style="flex-wrap:wrap">'+['확실','불확실','추측'].map(v=>btn((a.confidence===v?'✓ ':'')+v,'practiceConfidence('+JSON.stringify(v)+')','mini')).join('')+'</div>'+btn(['explain','integrate','hypothesis'].includes(s.mode)?'답안 제출 · 해설 보기':'채점하고 해설 보기','practiceLock()','primary wide')+btn('모르겠어요 · 풀이 확인','practiceLock(true)','secondary wide');
 if(!mock&&a.locked)out+=practiceFeedback(q,a,s.cursor,s)+btn(s.cursor===s.tasks.length-1?'완료 · 결과 보기':'다음 문제','practiceMove(1)','primary wide');
 if(mock)out+='<div class="row">'+(s.cursor>0?btn('이전','practiceMove(-1)','wide'):'')+(s.cursor<s.tasks.length-1?btn('다음','practiceMove(1)','primary wide'):'')+'</div>'+btn('시험 제출 · 결과 보기','practiceSubmitMock()','secondary wide');
 return out+'</section>'+retentionWarning(practiceData())+btn('학습 메뉴 · 나중에 이어서','openPracticeHub()','wide')
}
function openPracticeResult(id){if(!practiceReady())return;practiceResultId=Number.isSafeInteger(id)?id:null;openView('practice-result')}
function practiceResultPage(){
 if(!practiceReady())return practiceHubPage();let v=practiceData(),s=v.history.find(x=>x.id===practiceResultId)||v.history.at(-1);if(!s)return practiceHubPage();
 let g=P59.summary(s),out='<div class="eyebrow">'+esc(courseById.get(s.course)?.title)+' · '+esc(s.stage)+'</div><h1>자체 연습 결과</h1><p class="muted">'+esc(practiceModes[s.mode])+' · '+esc(fmt(new Date(s.completed)))+(s.end==='timeout'?' · 제한시간 종료':' · 제출 완료')+'</p><section class="panel"><div class="grid2">'+metric('자동 채점 문항',g.total?g.correct+'/'+g.total+' ('+pct(g.correct,g.total)+'%)':'해당 없음')+metric('계산 확인 단계',g.checkTotal?g.checkCorrect+'/'+g.checkTotal:'해당 없음')+'</div>'+
 (g.manualTotal?'<div class="grid2 section">'+metric('서술형 제출',g.manualAnswered+'/'+g.manualTotal)+metric('자기 확인 충족',g.manualPass+'/'+g.manualChecked)+'</div><p>서술형 전체 '+g.manualTotal+'문항, 확인 '+g.manualChecked+'문항. 직접 확인한 결과이며 자동 채점 점수와 합산하지 않습니다.</p>':'')+
 '<p class="footnote">이 결과는 자체 훈련 기록입니다. 공식 합격·정규 단원 숙달·기억 차수·외부 실전 성적을 변경하지 않습니다.</p></section>';
 out+='<section class="panel"><h3>학습 영역별 결과</h3><p class="footnote">자체 분류이며 공식 과목별 점수가 아닙니다. 자동 채점과 서술형 자기 확인은 별개입니다.</p>'+g.areas.map(z=>'<div class="list-row"><div class="grow"><b>'+esc(z.name)+'</b><small class="source-sub">'+(z.total?'자동 '+z.correct+'/'+z.total+'문항 · '+pct(z.correct,z.total)+'%':'자동 채점 없음')+(z.manual?' · 서술형 확인 '+z.checked+'/'+z.manual+' (충족 '+z.manualPass+')':'')+'</small></div></div>').join('')+'</section>';
 for(let i=0;i<g.rows.length;i++){let {q,a,g:row}=g.rows[i];out+='<details class="panel" '+(row.correct===false||q.kind==='text'?'open':'')+'><summary>'+String(i+1)+'. '+esc(unitById.get(q.uid)?.title)+' · '+esc(practiceStatuses[row.status]||row.status)+'</summary><p>'+mathText(q.prompt)+'</p>'+practiceFeedback(q,a,i,s,true)+'</details>'}
 return out+rootReviewPanel(s.course,[...new Set(g.rows.map(r=>r.q.uid))])+(s.mode==='hypothesis'?'<section class="panel"><h3>가설 검증 결과 해석</h3><p>초기 가설과 새 관측 이후의 결론을 비교하세요. 결론을 바꾸는 것 자체가 정답은 아니며, 증거에 따라 유지하거나 수정하는 이유를 평가합니다. 자기 점검은 정규 숙달이나 자동 의미 채점이 아닙니다.</p></section>':s.mode==='integrate'?'<section class="panel"><h3>통합 사고 결과 해석</h3><p>원리 사이의 연결을 설명하고 세 항목을 직접 점검한 기록입니다. 각 연결 단원의 숙달·정규 복습·시험 점수는 변경하지 않습니다. 결과는 자동 의미 평가나 실제 장기 전이 능력의 증명이 아닙니다.</p></section>':s.mode==='explain'?'<section class="panel"><h3>설명형 결과 해석</h3><p>세 항목을 모두 확인하기 전에는 문항의 자기 점검이 완료된 것으로 표시되지 않습니다. 직접 판단한 결과이며 정답 자동 채점, 공식 점수, 장기 숙달 또는 학습 경로 단축의 근거가 아닙니다.</p></section>':s.mode==='transfer'?'<section class="panel"><h3>전이 결과 해석</h3><p>이 점수는 주어진 새 상황에서 원리와 결론을 선택한 결과입니다. 이유를 독립적으로 서술하거나 장기 전이를 입증한 것은 아닙니다. 기존 개인별 단축·숙달 조건에는 합산하지 않습니다.</p></section>':coachPanel(s.course,[...new Set(g.rows.map(r=>r.q.uid))]))+btn('새 연습 선택',"openPracticeHub('"+s.course+"')",'primary wide')+btn('오늘의 비서 브리핑',"openView('today')",'wide')
}
function openPracticeRepair(uid){
 if(!practiceReady()||!unitById.has(uid))return;
 if(practiceExcluded().includes(uid)){notice='미제출 정규 수업과 보완 해설이 겹칩니다. 해당 수업을 먼저 마무리하세요.';render();return}
 practiceRepairId=uid;openView('practice-repair')
}
function practiceRepairPage(){
 let u=unitById.get(practiceRepairId);if(!u||!practiceReady())return practiceHubPage();
 if(practiceExcluded().includes(u.id))return '<section class="panel"><p>진행 중인 정규 수업을 먼저 마무리하세요.</p>'+btn('학습으로',"openView('study')",'wide')+'</section>';
 let h=practiceHints(u.course,u.stage).find(z=>z.uid===u.id);
 return '<div class="eyebrow">RETEACH · 근거 기반 보완</div><h1>'+esc(u.title)+'</h1>'+rootReviewPanel(u.course,[u.id])+coachPanel(u.course,[u.id])+coachConceptPanel(u.id)+'<section class="panel"><h3>이전 답안과 해설 기록</h3>'+(h?h.signals.map(r=>'<div class="written-criterion"><b>'+esc(r.category)+'</b>'+(r.selfReason?'<p>직접 분류: '+esc(r.selfReason)+'</p>':'')+'<p>'+mathText(r.detail)+'</p></div>').join(''):'<p>아직 오답 근거가 충분하지 않습니다. 관련 원리를 다시 읽습니다.</p>')+'<p class="footnote">관찰된 신호에 따른 보완 후보입니다. 원인을 확정하거나 숙달을 자동 처리하지 않습니다.</p></section><section class="panel">'+(PRACTICAL_VIEW?.lesson(u,'help')||'<p>'+mathText(u.concept)+'</p><p>'+mathText(u.example)+'</p>')+'</section>'+btn('새 조건으로 다시 확인',"practiceStart('"+u.course+"','"+u.stage+"','repair','"+u.id+"')",'primary wide')+'<p class="footnote">계산 가능 단원은 새 수치가 생성됩니다. 고정 상황문항은 이전 문항이 재출제될 수 있습니다.</p>'+btn('연습 목록','openPracticeHub()','wide')
}

function render(){
 let electric=view==='electric';$('app').hidden=electric;$('electricWorkspace').hidden=!electric;
 if(electric){$('nav').innerHTML=nav();$('online').textContent=navigator.onLine===false?'오프라인 · 기기 저장':'통합 학습';let f=$('electricFrame'),a=electricAPI();if(a){$('electricLoad').hidden=true;f.style.display='block';electricTheme();fitElectric()}else{$('electricLoad').hidden=false;$('electricLoad').textContent=frameError||'기존 전기 학습을 불러오는 중입니다.'}return}
 let body=view==='today'?todayPage():view==='calendar'?calendarPage():view==='roadmap'?roadmapPage():view==='study'?studyPage():view==='goal'?goalPage():view==='course'?coursePage():view==='lesson'?lessonPage():view==='add'?addPage():view==='knowledge'?knowledgePage():view==='knowledge-reference'?knowledgeReferencePage():view==='mock-reference'?mockReferencePage():view==='library'?libraryPage():view==='reviews'?reviewsPage():view==='practice-hub'?practiceHubPage():view==='practice'?practicePage():view==='practice-result'?practiceResultPage():view==='practice-repair'?practiceRepairPage():view==='practice-archive'?archivePage():recordsPage();
 $('app').innerHTML=(notice?'<div class="notice '+(!storageOK?'warn':'')+'">'+esc(notice)+'</div>':'')+body;$('nav').innerHTML=nav();$('online').textContent=blocked?'복구 필요':!storageOK?'저장 실패':navigator.onLine===false?'오프라인 · 기기 저장':'기기 자동 저장';notice=''
}
// v5.8: batch nested saves into a single durable transition, before painting feedback.
let mutationDepth=0,mutationSave=false,mutationRender=false;
const commitCertSave=save,paintCert=render;
save=function(){if(mutationDepth){mutationSave=true;return !blocked&&!pendingRestore}return commitCertSave()};
render=function(){if(mutationDepth){mutationRender=true;return}return paintCert()};
function atomicCert(fn){return function(...args){
 if(mutationDepth)return fn.apply(this,args);
 if(blocked||pendingRestore){paintCert();return false}
 const before=JSON.stringify(state),ui={view,activeCourse,activeCourseStage,activeGoal,showHelp,showWriteAnswer,practiceCourse,practiceHubKind,practiceResultId,practiceRepairId};let result,error;
 mutationDepth=1;mutationSave=false;mutationRender=false;
 try{result=fn.apply(this,args)}catch(e){error=e}finally{mutationDepth=0}
 if(error||mutationSave&&!commitCertSave()){
  failedCandidateRaw=JSON.stringify(state);try{localStorage.setItem(CERT_KEY+'-unsaved',failedCandidateRaw)}catch{}
  state=JSON.parse(before);({view,activeCourse,activeCourseStage,activeGoal,showHelp,showWriteAnswer,practiceCourse,practiceHubKind,practiceResultId,practiceRepairId}=ui);storageOK=false;
  notice=error?'학습 처리 실패. 마지막 저장 위치를 유지합니다.':notice||'저장 실패. 마지막 저장 위치를 유지합니다. 다시 시도하거나 JSON을 보관하세요.';
  if(document.documentElement?.dataset)applyTheme();electricTheme();paintCert();return false
 }
 if(mutationSave)failedCandidateRaw=null;
 if(mutationRender)paintCert();return result
}}
startUnit=atomicCert(startUnit);readBeforeQuiz=atomicCert(readBeforeQuiz);beginQuiz=atomicCert(beginQuiz);selectAnswer=atomicCert(selectAnswer);quizHelp=atomicCert(quizHelp);submitAnswer=atomicCert(submitAnswer);nextQuestion=atomicCert(nextQuestion);
setWrittenField=atomicCert(setWrittenField);saveDraft=atomicCert(saveDraft);submitWritten=atomicCert(submitWritten);revealWritten=atomicCert(revealWritten);setRubricCheck=atomicCert(setRubricCheck);finishUnit=atomicCert(finishUnit);
setTheme=atomicCert(setTheme);saveGoal=atomicCert(saveGoal);retryGoal=atomicCert(retryGoal);addGoal=atomicCert(addGoal);markRegistration=atomicCert(markRegistration);markDocs=atomicCert(markDocs);toggleUnavailable=atomicCert(toggleUnavailable);logMinutes=atomicCert(logMinutes);toggleOff=atomicCert(toggleOff);setTask=atomicCert(setTask);addMock=atomicCert(addMock);setPrefs=atomicCert(setPrefs);
rootReviewStart=atomicCert(rootReviewStart);practiceStart=atomicCert(practiceStart);practiceChoose=atomicCert(practiceChoose);practiceInput=atomicCert(practiceInput);practiceConfidence=atomicCert(practiceConfidence);practiceLock=atomicCert(practiceLock);practiceMove=atomicCert(practiceMove);practiceSubmitMock=atomicCert(practiceSubmitMock);practiceExpire=atomicCert(practiceExpire);practiceReason=atomicCert(practiceReason);practiceSelfCheck=atomicCert(practiceSelfCheck);practiceCriterion=atomicCert(practiceCriterion);practiceHypothesisCommit=atomicCert(practiceHypothesisCommit);practiceJudgment=atomicCert(practiceJudgment);archiveFinalize=atomicCert(archiveFinalize);launchAssistantExtra=atomicCert(launchAssistantExtra);deferAssistantExtra=atomicCert(deferAssistantExtra);
$('theme').addEventListener('click',setTheme);
$('importFile').addEventListener('change',async e=>{let file=e.target.files?.[0];if(file){try{const payload=JSON.parse(await file.text());if(payload?.format===ARCHIVE_FORMAT){if(confirm('장기 보관 원문을 추가할까요? 기존 진도와 원문은 변경하지 않습니다.')){openView('practice-archive');await importPracticeArchive(payload)}}else await restoreBackup(payload)}catch(e){notice='파일을 읽지 못했습니다. '+e.message;render()}e.target.value=''}});
// v5.32: never replace a locally pending practice or recovery snapshot on a storage event.
function inputFocused(){return /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable===true}
function refreshConnection(){
 if(inputFocused()&&!blocked){const el=$('online');if(el&&!el.title?.includes('모든 학습 화면'))el.textContent=!storageOK?'저장 실패':navigator.onLine===false?'오프라인 · 기기 저장':'기기 자동 저장';return}
 render()
}
function handleStorageChange(e){
 if(e.key===CERT_KEY&&e.newValue!==observedCertRaw&&!pendingRestore){
  // Ignore delayed events whose value is no longer the actual committed value.
  let live;try{live=localStorage.getItem(CERT_KEY)}catch{live=undefined}
  if(live!==undefined&&live!==e.newValue)return;
  if(blocked)return;
  const pending=!!state.session||!!state.practiceV59?.active||Object.keys(state.pausedSessions||{}).length>0||!!failedCandidateRaw||!storageOK||inputFocused();
  if(!pending){try{const next=JSON.parse(e.newValue||'null');if(stateValid(next)){state=next;observedCertRaw=e.newValue;render();return}}catch{}}
  const snapshot=JSON.stringify(state);
  try{localStorage.setItem(CERT_KEY+'-conflict',snapshot)}catch{if(!failedCandidateRaw)failedCandidateRaw=snapshot}
  blocked=true;storageOK=false;notice='다른 탭에서 통합 기록이 변경되었습니다. 이 탭의 답안은 복구용으로 보관하고 원본을 덮어쓰지 않습니다.';render();return
 }
 if(e.key===ELEC_KEY&&!pendingRestore){scheduleCertSync();if(['today','records','study','calendar'].includes(view)&&!inputFocused())render()}
}
window.addEventListener('online',()=>{refreshConnection();if(certSyncMeta?.auto)scheduleCertSync()});
window.addEventListener('offline',refreshConnection);window.addEventListener('pageshow',refreshConnection);window.addEventListener('storage',handleStorageChange);
applyTheme();render();if(location.hash==='#electric')openElectric();else if(location.hash?.startsWith('#mock-reference-'))openMockReference(location.hash);
if(practiceReady()&&typeof window.setInterval==='function')window.setInterval(practiceTick,1000);
if(navigator.serviceWorker)navigator.serviceWorker.register('/cert/service-worker.js',{scope:'/cert/',updateViaCache:'none'}).then(reg=>{const status=()=>{const el=$('online');if(reg.waiting&&el){el.title='모든 학습 화면을 닫고 다시 여세요.';el.textContent='업데이트 준비 완료'}else if(!navigator.serviceWorker.controller&&el){el.title='온라인에서 다시 열어주세요.';el.textContent='오프라인 준비 · 다시 열기'}};status();reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',status));navigator.serviceWorker.addEventListener('controllerchange',status)}).catch(()=>{const el=$('online');if(el)el.textContent='오프라인 준비 실패'});
