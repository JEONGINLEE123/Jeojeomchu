/* v4.1 — additive memory scheduler. Never rewrites v4 curriculum steps. */
const MEMORY_OFFSETS=[1,3,7,14,21,30];
const localDay=at=>{let d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
function addCalendarDay(date,n){let t=Date.parse(date+'T00:00:00Z')+n*DAY;return new Date(t).toISOString().slice(0,10)}
function memoryUnit(cid){return st.memory?.units?.[cid]}
function memoryLearn(cid,at=Date.now()){
 if(!Number.isInteger(cid)||!courseAt(cid))return;
 st.memory??={version:1,units:{}};st.memory.units??={};
 if(!memoryUnit(cid))st.memory.units[cid]={learnedAt:at,learnedOn:localDay(at),initial:[],reviews:[],attempts:0,attemptDay:'',retryAt:0,retryDay:null,practiceSeen:false,seen:{},lastIds:[],lastAttemptAt:null,maintenanceOn:null,maintenanceCount:0};
 return memoryUnit(cid)
}
function memoryInitialCredit(m,q,at,legacy=false){
 if(!m||at<m.learnedAt||m.initial.length>=3||m.initial.some(x=>x.id===q.id||x.family===q.f))return false;
 m.initial.push({id:q.id,family:q.f,date:localDay(at),at,legacy:!!legacy});
 return true
}
function initMemory(){
 if(st.memory?.version===1)return false;
 st.memory={version:1,units:{}};
 for(const g of Object.values(st.guides||{})){
  for(const r of g.results||[]){
   if(r.kind==='lesson'&&Number.isInteger(r.cid)&&Number.isFinite(r.at))memoryLearn(r.cid,r.at);
   if(['practice','repair'].includes(r.kind)&&Number.isInteger(r.cid)&&memoryUnit(r.cid))memoryUnit(r.cid).practiceSeen=true
  }
 }
 // Recover only evidence actually present. Old ordinary correct answers can seed the
 // initial target, but cannot create dated milestone passes retroactively.
 for(const h of (st.history||[]).slice().sort((a,b)=>a.at-b.at)){
  if(!h.ok||!(h.conf>0)||!Number.isFinite(h.at)||h.recall===false)continue;
  let u=byCourseQuestion.get(h.id),q=byId[h.id],m=u&&memoryUnit(u.id);
  if(m&&q&&h.at>=m.learnedAt)memoryInitialCredit(m,q,h.at,h.recall!==true)
 }
 for(const [k,m] of Object.entries(st.memory.units))if(courseAt(Number(k))?.day<st.day)m.practiceSeen=true;
 return true
}
function memoryObserve(q,s,answer){
 if(s.exam||!answer.ok||!(answer.conf>0)||s.helped||s.memoryAware&&!answer.recall)return;
 let u=courseAt(s.memoryTask?.cid??s.guide?.cid)||byCourseQuestion.get(q.id),m=u&&memoryUnit(u.id);
 if(m&&u.scope.includes(q.id))memoryInitialCredit(m,q,answer.at||Date.now(),!s.memoryAware)
}
function memoryNext(cid,now=Date.now()){
 let m=memoryUnit(cid),u=courseAt(cid);
 if(!m||!u||!m.practiceSeen)return null;
 let day=localDay(now),stage=m.initial.length<3?0:m.reviews.length+1;
 let date,label,previous=m.reviews.at(-1)?.date||m.initial.at(-1)?.date||m.learnedOn;
 if(stage===0){date=m.learnedOn;label='첫 학습 인출 '+m.initial.length+'/3'}
 else if(stage<=MEMORY_OFFSETS.length){
  const offset=MEMORY_OFFSETS[stage-1],anchor=addCalendarDay(m.learnedOn,offset),spaced=addCalendarDay(previous,1);
  date=anchor>spaced?anchor:spaced;label='+'+offset+'일 기억 복습'
 }else{
  stage=7;date=addCalendarDay(m.maintenanceOn||previous,30);label='장기 유지 복습'
 }
 if(m.retryDay&&m.retryDay>date)date=m.retryDay;
 let available=date<=day&&(!m.retryAt||m.retryAt<=now);
 return {cid,stage,date,label,available,overdue:date<day,wait:m.retryAt>now?m.retryAt:0}
}
function memoryTasks(now=Date.now()){
 return Object.keys(st.memory?.units||{}).map(Number).map(cid=>memoryNext(cid,now)).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)||a.cid-b.cid)
}
function memoryDue(now=Date.now()){return memoryTasks(now).filter(x=>x.available)}
function memoryAtBoundary(g){
 if(st.session||!g||g.phase>0)return null;
 const x=g.steps[g.index];
 if(!g.completed&&g.index!==0&&!['warm','review','check','recall','external'].includes(x?.kind))return null;
 return memoryDue()[0]||null
}
function memoryQuestions(task){
 const u=courseAt(task.cid),m=memoryUnit(task.cid);
 if(!u||!m)return [];
 let pool=u.scope.map(id=>byId[id]).filter(Boolean),initialFamilies=new Set(m.initial.map(x=>x.family)),initialIds=new Set(m.initial.map(x=>x.id)),previous=new Set(m.lastIds||[]);
 if(task.stage===0)pool=pool.filter(q=>!initialFamilies.has(q.f)&&!initialIds.has(q.id));
 pool=shuffle(pool).sort((a,b)=>Number(previous.has(a.id))-Number(previous.has(b.id))||Number(a.id===u.completion)-Number(b.id===u.completion)||(m.seen[a.id]||0)-(m.seen[b.id]||0)||Number(!!st.records[a.id])-Number(!!st.records[b.id])||(task.stage>=3?Number(b.level===3)-Number(a.level===3):0));
 let n=task.stage===0?Math.min(3,3-m.initial.length):2;
 return uniqFamilies(pool,n)
}
function startMemoryReview(task=memoryDue()[0]){
 if(recoveryBlocked){goto('backup');return}
 if(st.session){goto('study');return}
 if(!task||!memoryNext(task.cid)?.available){goto('home');return}
 const qs=memoryQuestions(task);
 if(!qs.length){notice='이 단원의 복습 문항을 준비하지 못했습니다. 기존 학습은 그대로 진행하세요.';goto('home');return}
 st.session={mode:'memory',memoryAware:true,memoryTask:{cid:task.cid,stage:task.stage,date:task.date},exam:false,ids:qs.map(q=>q.id),index:0,answers:{},phase:'recall',conf:null,choice:null,helped:false,recalled:false,started:Date.now(),qstart:Date.now(),deadline:0,seenAtStart:qs.filter(q=>st.records[q.id]).length};
 save();goto('study')
}
function memoryFinished(s,res){
 const task=s.memoryTask,m=memoryUnit(task?.cid);if(!m)return false;
 const now=Date.now(),day=localDay(now),answers=Object.values(res.answers),independent=answers.filter(a=>a.ok&&a.conf>0&&a.recall).length;
 m.lastIds=[...s.ids];for(let id of s.ids)m.seen[id]=(m.seen[id]||0)+1;
 m.lastAttemptAt=now;
 if(m.attemptDay!==day){m.attemptDay=day;m.attempts=0}m.attempts++;
 let passed=false;
 if(task.stage===0)passed=m.initial.length>=3;
 else if(task.stage===Math.min(7,m.reviews.length+1)&&independent===s.ids.length&&s.ids.length===2){
  let prior=m.maintenanceOn||m.reviews.at(-1)?.date||m.initial.at(-1)?.date;
  if(prior&&day>prior){
   if(task.stage<=6)m.reviews.push({offset:MEMORY_OFFSETS[task.stage-1],date:day,at:now,ids:[...s.ids]});
   else{m.maintenanceOn=day;m.maintenanceCount=(m.maintenanceCount||0)+1}
   passed=true
  }
 }
 if(passed){m.retryAt=0;m.retryDay=null;m.attempts=0}
 else if(m.attempts>=2){m.retryAt=0;m.retryDay=addCalendarDay(day,1)}
 else{m.retryAt=now+10*60000;m.retryDay=null}
 st.lastMemoryResult={cid:task.cid,stage:task.stage,independent,total:s.ids.length,passed,at:now};
 return true
}
function memoryDateCount(m){
 return new Set([...m.initial.map(x=>x.date),...m.reviews.map(x=>x.date),...(m.maintenanceOn?[m.maintenanceOn]:[])]).size
}
function memoryResultPage(){
 let r=st.lastMemoryResult;if(!r)return guidedHome();
 let m=memoryUnit(r.cid),u=courseAt(r.cid),next=memoryNext(r.cid);
 return '<section class="panel guide-next"><div class="section-kicker">기억 강화 · 결과</div><h2>'+esc(u?.title||'복습')+'</h2><div class="guide-score">'+r.independent+'<small> / '+r.total+' 독립 인출 확인</small></div><p>'+ (r.passed?'이번 기억 단계를 완료했습니다.':'아직 기억 단계 미완료입니다. 틀렸거나 힌트·선택지에 의존한 문제를 다시 확인합니다.')+'</p><p class="muted">'+(next?'다음: '+esc(next.label)+' · '+(next.wait?'약 10분 후 재시도':esc(next.date)):'')+'</p>'+btn('계속 공부하기','continueGuide()')+btn('잠시 중단',"goto('home')",'')+'</section>'
}
function memoryPanel(){
 let list=Object.entries(st.memory?.units||{}).sort((a,b)=>Number(a[0])-Number(b[0])),due=memoryDue(),seven=list.filter(([k,m])=>m.initial.length>=3&&m.reviews.length===6).length,four=list.filter(([k,m])=>memoryDateCount(m)>=4).length;
 return '<section class="panel"><h2>장기기억 관리</h2><div class="stats"><div class="stat"><small>배운 수업</small><b>'+list.length+' / '+C.length+'</b></div><div class="stat"><small>4일 이상 성공</small><b>'+four+'</b></div><div class="stat"><small>7단계 완료</small><b>'+seven+'</b></div></div><p>지금 복습할 수업 '+due.length+'개</p>'+(due.length?btn('기억 복습 시작','startMemoryReview()'):'')+'<p class="muted">최초에는 서로 다른 문제 유형 3개를 도움 없이 인출하고, 최초 수업일 기준 +1·3·7·14·21·30일에 두 문항씩 확인합니다. 늦어진 단계는 건너뛰거나 같은 날 몰아서 성공 처리하지 않습니다. 이전 답안은 초기 독립 정답 증거로만 반영하며 과거 날짜의 복습 단계를 임의로 채우지 않습니다.</p>'+list.map(([id,m])=>{let u=courseAt(Number(id)),n=memoryNext(Number(id));return '<details class="memory-detail"><summary>'+esc(u.title)+' · '+((m.initial.length===3?1:0)+m.reviews.length)+'/7단계</summary><p class="muted">최초 수업 '+esc(m.learnedOn)+' · 초기 인출 '+m.initial.length+'/3 · 서로 다른 성공일 '+memoryDateCount(m)+'일</p><div class="memory-dots">'+[m.initial.length===3,...MEMORY_OFFSETS.map((_,i)=>m.reviews.length>i)].map(v=>'<span class="'+(v?'done':'')+'">'+(v?'✓':'·')+'</span>').join('')+'</div><p class="muted">'+m.reviews.map(x=>'+'+x.offset+'일 '+x.date).join(' · ')+'</p>'+(m.initial.some(x=>x.legacy)?'<p class="muted">초기 일부는 이전 버전 독립 정답 기록입니다.</p>':'')+'<p>'+(n?esc(n.label)+' · '+esc(n.date):'첫 적용 연습 후 복습 시작')+'</p></details>'}).join('')+'<p class="muted">성공일은 실제로 수행한 날짜입니다. 이 지표는 수업 단위의 표본 확인이며 모든 세부 개념의 기억을 보장하지 않습니다. 30일차 이후에도 유지 복습을 계속합니다.</p></section>'
}
function continueGuide(){
 if(recoveryBlocked){goto('backup');return}
 if(st.session){goto('study');return}
 advanceCalendar();let g=getGuide(),task=memoryAtBoundary(g);
 if(task){startMemoryReview(task);return}
 if(g.completed){goto('home');return}
 let x=g.steps[g.index];if(!x)return;
 if(x.n){guidedQuiz(g,x);return}tab='guide';render();window.scrollTo(0,0)
}
titles.memory='장기기억 복습';
