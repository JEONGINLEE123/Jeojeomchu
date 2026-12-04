/* V4 guided course engine; original records and question IDs stay compatible. */
Object.assign(gNames,{reteach:'원리 다시 배우기',externalTopic:'외부 유형 연습'});
const subjectChecksV4={5:3,9:0,13:2,17:1,20:4};
const courseScope=units=>[...new Set(units.flatMap(u=>u.scope))];
const byCourseQuestion=new Map();for(const u of C)for(const id of u.scope)if(!byCourseQuestion.has(id))byCourseQuestion.set(id,u);
const courseAt=id=>C.find(u=>u.id===id);
function makeSteps(day){
 const a=[],modules=C.filter(u=>u.day===day),prior=C.filter(u=>u.day<day),all=courseScope(C.filter(u=>u.day<=day));
 if(day>1){a.push({...step('warm','이전에 배운 내용 · 5문제',5),scope:courseScope(prior)});if(!externalDays.has(day))a.push(...pendingRepair(day).slice(0,2));}
 if(externalDays.has(day))return [...a,step('external','외부 미풀이 실전 CBT · 100문제'),step('reflect','실전 오답 정리'),step('recall','핵심 공식 마무리')];
 for(const u of modules){
  a.push({...step('lesson',u.title,0,u.t),cid:u.id});
  let n=Math.min(day===1?3:5,Math.max(2,u.scope.length-1));
  a.push({...step('practice','혼자 풀어보기 · '+u.title+' · '+n+'문제',n,u.t),cid:u.id,scope:[...u.scope]});
 }
 if(modules.length){
  a.push({...step('check','오늘의 실전 유형 · 5문제',5),scope:courseScope(modules)});
  if(subjectChecksV4[day]!==undefined)a.push({...step('externalTopic',S[subjectChecksV4[day]]+' 외부 유형 연습 · 10문제'),subject:subjectChecksV4[day]});
 }else{
  if([23,25,27].includes(day))a.push(step('reflect','최근 실전 오답 정리'));
  for(let i=0;i<(day>=29?2:5);i++)a.push({...step('practice','전범위·취약 과목 '+(i+1)+'세트 · 5문제',5),scope:all});
  a.push({...step('check','5과목 확인 · 5문제',5),scope:all});
 }
 a.push({...step('review','복습 예정·오답 · 5문제',5),scope:all},step('recall','핵심 공식 마무리'));
 return a
}
function pendingRepair(day=st.day){
 const available=new Set(courseScope(C.filter(u=>u.day<day||day===30&&st.done.includes(30))));
 const entries=Object.entries(st.unresolved||{}).filter(([k,z])=>z.day<day||day===30&&st.done.includes(30)).sort((a,b)=>(a[1].last||0)-(b[1].last||0));
 for(const [key,z] of entries){
  let scope=(z.scope||[]).filter(id=>available.has(id));if(!scope.length)continue;
  let u=courseAt(z.cid),t=u?.t??null,n=Math.min(5,scope.length),base={cid:z.cid,failed:z.failed||[],scope,resolveKey:key,attempt:2};
  return [{...step('reteach','미숙달 개념 보완 · '+(u?.title||'이전 유형'),0,t),...base},{...step('repair','보완 확인 · '+n+'문제',n,t),...base}]
 }return []
}
function beginExtraReview(){
 if(st.session||!st.done.includes(30))return;
 let extra=pendingRepair(30);if(!extra.length){goto('stats');return}
 let g=getGuide(30);if(g.steps.length+extra.length>60){st.extraArchive??=[];st.extraArchive.push({steps:g.steps.length,results:g.results});g.steps=[];g.results=[];g.index=0}
 g.steps.push(...extra);g.completed=null;g.phase=0;st.done=st.done.filter(x=>x!==30);save();goto('home')
}
function migrateCurriculum(){
 if(st.courseVersion===4)return;
 const had=st.day>1||st.done.length||st.session||Object.keys(st.guides||{}).length;
 if(had){st.legacyCourse={day:st.day,done:[...st.done],guides:Object.values(st.guides||{}).map(g=>({day:g.day,index:g.index,completed:g.completed,results:g.results}))};notice='새 30일 교육과정으로 전환했습니다. 이전 답안과 성적은 보존하며 새 교육과정은 1일차부터 진행합니다.'}
 st.courseVersion=4;st.day=1;st.done=[];st.guides={};st.session=null;st.lastCompletedDate=null;st.mastery={};st.unresolved={};st.topicChecks=[];st.reflections=[];st.start=today();save()
}
function getGuide(day=st.day){
 st.guides??={};
 if(!st.guides[day])st.guides[day]={day,curriculum:4,steps:makeSteps(day),index:0,phase:0,results:[],used:[],completed:null,courseAnswer:null,courseReveal:false};
 return st.guides[day]
}
function taughtUnits(g){const done=new Set(g.steps.slice(0,g.index).filter(z=>z.kind==='lesson').map(z=>z.cid));return C.filter(u=>u.day<g.day||done.has(u.id))}
function guidedQuiz(g,x){
 let taught=taughtUnits(g),allowed=new Set(courseScope(taught)),eligible=B.filter(q=>allowed.has(q.id)),qs=[];
 if(x.scope?.length){let scope=new Set(x.scope);eligible=eligible.filter(q=>scope.has(q.id))}
 if(x.kind==='warm'){let prior=new Set(courseScope(taught.filter(u=>u.day<g.day)));eligible=eligible.filter(q=>prior.has(q.id))}
 const u=courseAt(x.cid);let pool=sortPool(eligible),used=new Set(g.used),families=new Set(g.used.map(id=>byId[id]?.f));
 if(x.kind==='review'||x.kind==='warm')pool.sort((a,b)=>Number(!st.records[a.id])-Number(!st.records[b.id])||priority(b)-priority(a));
 if(x.kind==='practice'&&u){
  let prefer=new Set(u.preferred||[]);
  pool.sort((a,b)=>Number(a.id===u.completion)-Number(b.id===u.completion)||Number(used.has(a.id))-Number(used.has(b.id))||Number(!prefer.has(a.id))-Number(!prefer.has(b.id))||Number(!!st.records[a.id])-Number(!!st.records[b.id]));
  qs=uniqFamilies(pool,x.n)
 }else if(x.kind==='repair'){
  let failed=new Set(x.failed||[]),fams=new Set([...failed].map(id=>byId[id]?.f));
  pool.sort((a,b)=>Number(!fams.has(a.f))-Number(!fams.has(b.f))||Number(failed.has(a.id))-Number(failed.has(b.id))||Number(used.has(a.id))-Number(used.has(b.id)));
  qs=uniqFamilies(pool,x.n)
 }else if(x.kind==='check'){
  pool.sort((a,b)=>Number(!!st.records[a.id])-Number(!!st.records[b.id])||Number(families.has(a.f))-Number(families.has(b.f))||Number(used.has(a.id))-Number(used.has(b.id))||Number(b.level===3)-Number(a.level===3));
  let units=C.filter(z=>z.day===g.day);
  if(units.length){for(const z of units){let q=pool.find(q=>z.scope.includes(q.id)&&!qs.includes(q));if(q)qs.push(q)}}
  else qs=S.map((_,s)=>pool.find(q=>q.s===s)).filter(Boolean);
  qs=qs.slice(0,x.n);qs.push(...uniqFamilies(pool.filter(q=>!qs.includes(q)),x.n-qs.length))
 }else if(x.kind==='practice'){
  let w=weakOrder().slice(0,2);pool.sort((a,b)=>Number(!w.includes(a.s))-Number(!w.includes(b.s))||Number(used.has(a.id))-Number(used.has(b.id)));qs=uniqFamilies(pool,x.n)
 }else qs=uniqFamilies(pool,x.n);
 if(qs.length<x.n)qs.push(...uniqFamilies(pool.filter(q=>!qs.includes(q)),x.n-qs.length));
 if(!qs.length){notice='해당 단계의 문항 목록을 확인해 주세요.';goto('home');return}
 st.session={mode:'today',guide:{day:g.day,index:g.index,cid:x.cid},exam:false,ids:qs.map(q=>q.id),index:0,answers:{},phase:x.kind==='practice'&&u?'choose':'recall',conf:null,choice:null,helped:false,started:Date.now(),qstart:Date.now(),deadline:0,seenAtStart:qs.filter(q=>st.records[q.id]).length};save();goto('study')
}
function markGuide(g,info={}){
 if(g.completed)return;let x=g.steps[g.index];g.results.push({step:g.index,kind:x?.kind,cid:x?.cid,at:Date.now(),...info});g.index++;g.phase=0;g.foundationReveal=false;g.courseAnswer=null;g.courseReveal=false;
 if(g.index>=g.steps.length){g.completed=today();st.lastCompletedDate=today();if(!st.done.includes(g.day))st.done.push(g.day)}save()
}
function guidedFinished(s,res){
 let g=st.guides?.[s.guide.day];if(!g||g.index!==s.guide.index||g.completed)return false;
 let x=g.steps[g.index],answers=Object.values(res.answers),correct=answers.filter(a=>a.ok).length,failed=s.ids.filter(id=>!res.answers[id]?.ok||res.answers[id]?.conf===0);
 g.used=[...new Set([...g.used,...s.ids])];
 let pct=Math.round(correct/s.ids.length*100),independent=answers.filter(a=>a.ok&&a.conf>0).length,masteryPct=Math.round(independent/s.ids.length*100),attempt=x.attempt||0;
 st.mastery??={};st.unresolved??={};
 if(Number.isInteger(x.cid)&&['practice','repair'].includes(x.kind))st.mastery[x.cid]={pct:masteryPct,at:Date.now(),attempt:attempt+1};
 const key=x.resolveKey||(Number.isInteger(x.cid)?'u'+x.cid:'d'+g.day+'s'+(x.origin??g.index));
 if(['practice','check','repair'].includes(x.kind)&&masteryPct<75){
  st.unresolved[key]={cid:x.cid,failed,pct:masteryPct,day:st.unresolved[key]?.day??g.day,last:Date.now(),scope:x.scope||s.ids};
  if(attempt<2){
   const base={cid:x.cid,failed:[...failed],origin:x.origin??g.index,resolveKey:key,attempt:attempt+1,scope:[...(x.scope||s.ids)]};
   g.steps.splice(g.index+1,0,{...step('reteach','막힌 유형 다시 배우기',0,x.t),...base},{...step('repair','다른 문제로 재확인 · '+x.n+'문제',x.n,x.t),...base});
  }
 }else if(['practice','check','repair'].includes(x.kind)&&masteryPct>=75)delete st.unresolved[key];
 markGuide(g,{correct,independent,total:s.ids.length,seen:res.seen,failed,pct,masteryPct});return true
}
function guideNextPhase(){let g=getGuide();if(g.steps[g.index]?.kind!=='lesson'||g.phase>=2)return;g.phase++;g.courseAnswer=null;g.courseReveal=false;save();render();window.scrollTo(0,0)}
function guideBack(){let g=getGuide();g.phase=Math.max(0,g.phase-1);g.courseAnswer=null;g.courseReveal=false;save();render();window.scrollTo(0,0)}
function guideComplete(){let g=getGuide(),x=g.steps[g.index];if(g.completed||!x||x.n||['external','externalTopic','reflect'].includes(x.kind)||x.kind==='lesson'&&(g.phase<2||!g.courseReveal))return;markGuide(g);goto('home')}
function guidedHint(q){let u=courseAt(st.session?.guide?.cid)||byCourseQuestion.get(q.id);return u?u.formula+'\n'+u.parts.map(p=>p[0]+': '+p[1]).join('\n')+'\n풀이 예제: '+u.work.join(' → '):L[q.t].summary+' 예제: '+L[q.t].example}
function courseAnswer(i){
 let g=getGuide(),u=courseAt(g.steps[g.index]?.cid);if(!u||g.phase!==2||g.courseReveal)return;g.courseAnswer=i;g.courseReveal=true;save();render()
}
function coursePage(g,u){
 let body='<div class="lesson-step">'+['01 · 개념 이해','02 · 풀이 시범','03 · 도움받아 확인'][g.phase]+' / '+u.minutes+'분 내외</div>';
 if(g.phase===0){
  body+=(u.intro?'<p class="found-intro">'+esc(u.intro)+'</p>':'')+(u.day===1?foundationDiagram(u.id):'')+u.parts.map(([t,p])=>'<div class="found-part"><h3>'+esc(t)+'</h3><p>'+esc(p)+'</p></div>').join('')+'<div class="found-formula">'+esc(u.formula)+'</div>';
  if(u.source)body+='<a class="source" href="'+esc(u.source)+'" target="_blank" rel="noopener">공식·참고 근거 확인 ↗</a>';
  body+=btn('풀이를 함께 따라가기','guideNextPhase()')
 }else if(g.phase===1){
  body+='<h3>계산·판단 순서를 따라가세요</h3><p class="found-intro">'+esc(u.example)+'</p><ol class="worked-steps">'+u.work.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ol><div class="found-formula">정답: '+esc(u.answer)+'</div>'+btn('도움받아 한 문제 확인','guideNextPhase()')+btn('개념 다시 보기','guideBack()','')
 }else{
  let q=byId[u.completion];body+='<p class="muted">연습 단계입니다. 공식을 보면서 풀어도 됩니다. 정답은 실력 점수에 반영하지 않습니다.</p><div class="found-formula">'+esc(u.formula)+'</div><div class="question">'+esc(q.q)+'</div>';
  if(!g.courseReveal)body+=q.o.map((o,i)=>'<button class="option" onclick="courseAnswer('+i+')">'+esc(o)+'</button>').join('')+btn('모르겠어요 · 풀이부터 보기','courseAnswer(-1)','secondary');
  else body+='<div class="explain"><b>'+(g.courseAnswer===q.a?'잘 이해했습니다.':'풀이를 함께 확인하세요.')+'</b><p>정답: '+esc(q.o[q.a])+'</p><p>'+esc(q.e)+'</p></div>'+btn('이제 혼자 풀어보기','guideComplete()');
  body+=btn('풀이 예제로 돌아가기','guideBack()','secondary')
 }
 return body+btn('잠시 중단',"goto('home')",'')+'</section>'
}
function topicPractice(e){
 e.preventDefault();let g=getGuide(),x=g.steps[g.index];if(x?.kind!=='externalTopic')return;
 let f=new FormData(e.target),n=Number(f.get('correct'));if(String(f.get('correct')??'')===''||!Number.isInteger(n)||n<0||n>10||!f.get('attest')){alert('정답 개수와 풀이 여부를 입력하세요.');return}
 st.topicChecks??=[];st.topicChecks.push({day:g.day,subject:x.subject,correct:n,total:10,date:today()});
 if(n<6){let scope=courseScope(C.filter(u=>u.day<=g.day&&L[u.t].s===x.subject));g.steps.splice(g.index+1,0,{...step('reteach',S[x.subject]+' 핵심 다시 보기'),scope,subject:x.subject,failed:[]},{...step('repair',S[x.subject]+' 추가 유형 · 5문제',5),scope,attempt:1})}
 markGuide(g,{correct:n,total:10,externalTopic:true});goto('home')
}
function saveReflection(e){e.preventDefault();let g=getGuide();if(g.steps[g.index]?.kind!=='reflect')return;let note=String(new FormData(e.target).get('notes')||'').trim().slice(0,2000);if(!note){alert('틀린 유형이나 다음 목표를 적어 주세요.');return}st.reflections??=[];st.reflections.push({day:g.day,note,date:today()});markGuide(g,{note});goto('home')}
function readiness(){
 let streak=0;for(let i=st.external.length-1;i>=0;i--){let x=st.external[i];if(x.course===4&&x.timed&&x.unseen&&x.scores.reduce((a,b)=>a+b,0)/5>=75&&Math.min(...x.scores)>=55)streak++;else break}
 let unresolved=Object.keys(st.unresolved||{}).length;return {streak,unresolved,ready:streak>=3&&unresolved===0&&st.done.length===30&&C.every(u=>st.mastery?.[u.id]?.pct>=75)}
}
function readinessPanel(){
 let r=readiness(),learned=Object.values(st.guides||{}).flatMap(g=>g.results||[]).filter(z=>z.kind==='lesson').length,m=Object.values(st.mastery||{}).filter(z=>z.pct>=75).length;
 return '<section class="panel"><h2>교육과정과 준비도</h2><p>수업 '+learned+' / '+C.length+' · 독립 숙달 '+m+' / '+C.length+' · 보완 필요 '+r.unresolved+'개</p><p>외부 미풀이 CBT 안전 목표 연속 달성 '+r.streak+'/3회</p><div class="notice">'+(r.ready?'안전 목표 충족 (합격 보장 아님)':'아직 합격 준비 완료로 판정하지 않습니다.')+'</div>'+Object.values(st.unresolved||{}).slice(0,15).map(z=>'<p class="muted">미숙달 · '+esc(courseAt(z.cid)?.title||z.day+'일차 혼합 유형')+' ('+z.pct+'%)</p>').join('')+'<p class="muted">2027 주요항목 대조를 반영한 압축 과정입니다. 세세항목 전수 검증·최신 KEC 전문 감수·실제 수험생 합격률은 미검증입니다.</p></section>'
}
function guidedStep(){
 let g=getGuide(),x=g.steps[g.index];if(!x||g.completed)return guidedHome();
 let prefix='<section class="panel guided-stage"><div class="section-kicker">DAY '+g.day+' · STEP '+(g.index+1)+' / '+g.steps.length+'</div>'+bar(guideProgress(g))+'<h2>'+esc(x.label)+'</h2>';
 if(x.kind==='lesson')return prefix+coursePage(g,courseAt(x.cid));
 if(x.kind==='reteach'){
  let u=courseAt(x.cid),failed=(x.failed||[]).map(id=>byId[id]).filter(Boolean),list=u?[u]:failed.length?[...new Set(failed.map(q=>byCourseQuestion.get(q.id)))].filter(Boolean):C.filter(u=>u.day<=g.day&&(x.subject===undefined||L[u.t].s===x.subject)).slice(-5);
  return prefix+'<p class="muted">문제를 다시 풀기 전에 원리와 오류부터 확인합니다.</p>'+list.map(u=>'<h3>'+esc(u.title)+'</h3>'+u.parts.map(p=>'<div class="found-part"><b>'+esc(p[0])+'</b><p>'+esc(p[1])+'</p></div>').join('')+'<div class="found-formula">'+esc(u.formula)+'</div><div class="explain">'+esc(u.example)+'<p>'+esc(u.work.join(' → '))+'</p></div>').join('')+failed.map(q=>'<details><summary>'+esc(q.q)+'</summary><p>정답: '+esc(q.o[q.a])+'</p><p>'+esc(q.e)+'</p></details>').join('')+btn('이해한 뒤 다른 문제로 확인','guideComplete()')+btn('잠시 중단',"goto('home')",'')+'</section>'
 }
 if(x.kind==='externalTopic')return prefix+'<p>지금까지 배운 '+esc(S[x.subject])+'의 실제 출제 유형을 확인합니다. 외부 자료의 문제 10개를 풀고 해설을 읽습니다.</p><div class="linklist"><a href="https://www.comcbt.com/xe/webhaesul/10056803" target="_blank" rel="noopener">전자문제집 CBT · 공개 과거 회차 ↗</a><a href="https://ecbt.kr/cert/industrial-engineer-electricity" target="_blank" rel="noopener">과목별 10문제 선택 (회원 기능 포함) ↗</a><a href="https://www.moducbt.com/category/%EC%A0%84%EA%B8%B0%EC%82%B0%EC%97%85%EA%B8%B0%EC%82%AC-%ED%95%84%EA%B8%B0-%EA%B8%B0%EC%B6%9C-%EA%B3%BC%EB%85%84%EB%8F%84-%EC%95%94%EA%B8%B0%EC%9E%A5" target="_blank" rel="noopener">최근 복원 회차 ↗</a></div>'+(x.subject===4?'<div class="notice">KEC 적용 전의 오래된 규정 문제는 제외하세요. 최근 규정 적용 문제를 선택합니다.</div>':'<p>과거 공개 회차에서 해당 과목의 10문제를 선택합니다.</p>')+'<form onsubmit="topicPractice(event)"><label>정답 수 (0~10)<input name="correct" type="number" min="0" max="10" step="1" inputmode="numeric" required></label><label class="checkrow"><input type="checkbox" name="attest" required> 10문제를 풀고 오답 해설을 확인함</label><button class="btn primary wide" type="submit">연습 결과 저장 · 다음</button></form>'+btn('나중에 이어서',"goto('home')",'')+'</section>';
 if(x.kind==='reflect'){let e=st.external.at(-1);return prefix+'<p>틀린 문제의 원인을 구분하고 식을 다시 써 보세요.</p>'+(e?externalSummary(e):'')+'<form onsubmit="saveReflection(event)"><label>틀린 유형·개념·다음 목표<textarea name="notes" rows="4" maxlength="2000" required placeholder="예: 역률 계산, 전압 구분"></textarea></label><button class="btn primary wide" type="submit">오답 정리 저장</button></form>'+btn('나중에 이어서',"goto('home')",'')+'</section>'}
 if(x.kind==='recall'){
  let units=C.filter(u=>u.day===g.day);if(!units.length)units=[...new Set(wrongs().map(q=>byCourseQuestion.get(q.id)))].filter(Boolean).slice(0,5);if(!units.length)units=C.filter(u=>weakOrder().slice(0,2).includes(L[u.t].s)).slice(-5);
  return prefix+'<p>공식을 보지 않고 떠올린 다음 펼쳐서 확인하세요. 기억이 안 나면 다시 읽습니다.</p>'+units.map(u=>'<details><summary>'+esc(u.title)+'</summary><p>'+esc(u.formula)+'</p><p>'+esc(u.work.join(' → '))+'</p></details>').join('')+(g.day===30?'<div class="notice">30일 교육과정 완료와 합격 준비도는 다릅니다. 목표 미달·미숙달이 있으면 추가 복습과 외부 시험을 진행하세요.</div>':'')+btn('오늘의 마무리 완료','guideComplete()')+btn('잠시 중단',"goto('home')",'')+'</section>'
 }
 return legacyGuidedStep()
}
function guidedResult(){
 let g=getGuide(),r=g.results.at(-1),next=g.steps[g.index],pct=r?.masteryPct??r?.pct??0;
 return '<section class="panel guide-next"><div class="section-kicker">STEP COMPLETE</div><h2>학습 결과</h2><div class="guide-score">'+(r?.independent??r?.correct??0)+'<small> / '+(r?.total??0)+' 독립 정답</small></div><p>전체 정답 '+(r?.correct??0)+'개 · 도움받은 정답은 독립 숙달에서 제외</p><p class="muted">'+(next?.kind==='reteach'?'독립 정답률 75% 미만: 먼저 설명과 예제를 다시 배웁니다.':pct<75&&['practice','check','repair'].includes(r?.kind)?'아직 미숙달입니다. 기록에 남겨 추가 복습 대상으로 관리합니다.':'다음 단계로 진행하세요.')+'</p>'+(g.completed?btn('오늘 화면으로',"goto('home')"):btn('다음 · '+esc(next?.label||'마무리'),'continueGuide()'))+btn('잠시 쉬기',"goto('home')",'')+'</section>'
}
