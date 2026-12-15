/* Browser UI for the isolated fixed-form mock candidate. */
'use strict';
(()=>{
const E=window.CERT_MOCK_V555,T=window.CERT_MOCK_THEORY_V555,P=window.CERT_MOCK_PRACTICAL_V555,S=window.CERT_MOCK_SESSION_V556;
const root=document.getElementById('root'),status=document.getElementById('save-status'),offline=document.getElementById('offline-status');
if(!E||!T||!P||!S){root.textContent='모의시험 자료를 불러오지 못했습니다.';return;}
let storage;try{storage=S.store(window.localStorage)}catch{}
let a=null,expected=null,pending=null,conflict=false,clock=null,filter='all',focus='home',offlineReady=false;
const list=()=>a.mode==='theory'?T:P;
const el=(tag,text,cls)=>{let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,action,cls){const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;}
function link(text,href){let n=el('a',text);n.href=href;return n;}
function add(parent,...nodes){parent.append(...nodes);return parent;}
function stop(){if(clock!==null){clearInterval(clock);clock=null;}}
function route(hash){history.replaceState(null,'',location.pathname+hash);}
function exportDraft(){
 const data=pending||a;if(!data)return;
 const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),n=el('a');
 n.href=href;n.download='mock-'+data.id+'.json';document.body.append(n);n.click();n.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
}
function report(message,failed=false){
 status.replaceChildren(el('p',message,failed?'notice wrong':'muted'));root.inert=failed;
 if(failed){
  if(!conflict&&pending)status.append(btn('저장 다시 시도',()=>{if(persist(pending))paint()}));
  if(pending||a)status.append(btn('답안 JSON 보관',exportDraft));
  status.append(btn('저장된 기록 다시 열기',()=>{if(!pending||confirm('저장되지 않은 변경이 사라질 수 있습니다. 먼저 JSON으로 보관했나요?'))location.reload()}));
 }
}
function persist(next){
 if(conflict)return false;
 let r=storage?.write(next,expected)||{ok:false,reason:'storage'};
 if(!r.ok){pending=next;conflict=r.reason==='conflict';stop();report(conflict?'다른 화면에서 이 시험이 변경되었습니다. 최신 기록을 덮어쓰지 않았습니다.':r.reason==='invalid'?'기록 형식 또는 제출 상태가 유효하지 않아 저장하지 않았습니다. 마지막 원본은 유지됩니다.':'자동 저장 실패. 저장 공간이나 권한을 확인하세요. 아래에서 다시 시도하거나 답안을 보관하세요.',true);return false}
 a=next;expected=r.raw;pending=null;
 report('이 기기에 자동 저장됨 · '+new Date().toLocaleTimeString('ko-KR'));return true;
}
function verifyLive(){
 if(!a||conflict||pending)return !conflict&&!pending;
 try{if(storage.read(a.id).raw===expected)return true}catch{}
 conflict=true;stop();report('다른 화면에서 시험 기록이 변경되었거나 저장소를 읽을 수 없습니다. 덮어쓰지 않습니다.',true);return false;
}
function working(){
 if(!a||a.submittedAt!==null||!verifyLive())return false;
 const next=S.advance(a,Date.now());if(next.submittedAt!==null){if(persist(next))paint();return false}
 return true;
}
function change(fn,redraw=false){
 if(!working())return false;
 const next=S.advance(a,Date.now());
 if(next.submittedAt!==null){if(persist(next))paint();return false}
 const copy=S.copy(next);fn(copy);
 if(!persist(copy))return false;
 if(redraw)render();else refreshProgress();return true;
}
function home(wrong=false){
 stop();a=null;expected=null;pending=null;conflict=false;focus=wrong?'wrong':'home';route(wrong?'#wrong':'');root.replaceChildren();root.inert=false;
 status.replaceChildren();let scan;
 try{scan=storage.scan()}catch{report('시험 저장소를 읽을 수 없습니다. 기존 기록은 변경하지 않았습니다.',true);return}
 if(scan.invalid)root.append(el('p','읽을 수 없는 시험 기록 '+scan.invalid+'개를 원본 그대로 보존했습니다.','notice'));
 add(root,el('div','정규 학습 진도와 분리된 이 기기의 기록입니다. 시험을 닫아도 제한시간은 계속 흐르며 만료 후 다시 열면 자동 제출합니다.','notice'),el('p','공식 출제범위·법규 전체 및 난도 검증은 미완료입니다. 실기는 직접 부분점수를 입력하는 자기 채점입니다.','muted'));
 const nav=el('div',undefined,'bar');add(nav,btn('시험 선택',()=>home()),btn('모의시험 오답 기록',()=>home(true)),link('기존 학습 앱','/cert/'));root.append(nav);
 if(!wrong)for(const [m,title,desc] of [['theory','필기 · 100문항 / 150분','5과목 각 20문항. 과목별 40점 이상, 평균 60점 이상 기준.'],['practical','실기 · 12문항 / 120분','계산·도면·서술. 100점 자체 채점 기준.']]){
  const box=el('section',undefined,'box'),active=scan.attempts.find(x=>x.mode===m&&x.submittedAt===null);
  add(box,el('h2',title),el('p',desc));
  if(active)box.append(btn(S.remaining(active,Date.now())?'시험 이어하기':'시간 만료 · 결과 열기',()=>open(active.id),'primary'));
  else box.append(btn(m==='theory'?'필기 시작':'실기 시작',()=>begin(m),'primary'));
  root.append(box);
 }
 const rows=scan.attempts.filter(x=>!wrong||x.submittedAt!==null&&S.reviewRows(x).length);
 root.append(el('h2',wrong?'제출 시험의 오답·보완 기록':'저장된 시험 기록'));
 if(!rows.length)root.append(el('p',wrong?'아직 제출된 오답·보완 기록이 없습니다.':'저장된 시험이 없습니다.','muted'));
 for(const x of rows){
  let b=el('section',undefined,'box'),g=S.grade(x),r=S.reviewRows(x),label=x.mode==='theory'?'필기':'실기',detail=x.submittedAt===null?(S.remaining(x,Date.now())?'진행 중':'시간 만료'):(x.mode==='theory'?g.score+'점':g.complete?g.score+'점':'자기 채점 '+g.reviewed+'/'+g.total);
  add(b,el('h3',label+' · '+new Date(x.start).toLocaleString('ko-KR')),el('p',detail+(g?' · 오답·보완 '+r.length+'문항 / 확인 '+r.filter(z=>z.reviewed).length+'개':'')),btn(wrong?'오답·보완 보기':g?'채점 결과 보기':'이어하기',()=>open(x.id,wrong?'missed':'all')));root.append(b);
 }
}
function begin(mode){
 if(pending||conflict)return;
 let active;try{active=storage.scan().attempts.find(x=>x.mode===mode&&x.submittedAt===null)}catch{report('시험 기록을 읽을 수 없어 시작하지 않았습니다.',true);return}
 if(active){open(active.id);return}
 // Unique per attempt: new exams never erase a submitted exam.
 const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 expected=null;filter='all';focus='attempt';
 const next=S.newAttempt(mode,id,Date.now());
 if(persist(next)){route('#attempt-'+a.id);paint()}
}
function open(id,f='all'){
 stop();pending=null;conflict=false;filter=f;focus='attempt';
 let read;try{read=storage.read(id)}catch{report('저장된 시험을 읽을 수 없습니다.',true);return}
 if(!read.attempt){home();root.prepend(el('p','요청한 시험을 읽을 수 없습니다. 저장된 원본은 변경하지 않았습니다.','notice'));return}
 a=read.attempt;expected=read.raw;route('#attempt-'+a.id);
 const next=S.advance(a,Date.now());
 if(next!==a&&next.submittedAt!==null&&!persist(next))return;
 paint();
}
function paint(){
 stop();if(!a)return home(focus==='wrong');route('#attempt-'+a.id);
 if(a.submittedAt!==null)result();else{render();if(a.submittedAt===null&&!pending&&!conflict)clock=setInterval(tick,250)}
}
function answered(q){const v=a.answers[q.id];return a.mode==='theory'?Number.isInteger(v):typeof v==='string'&&v.trim().length>0;}
function tick(){
 if(!a||a.submittedAt!==null||pending||conflict)return;
 const sec=S.remaining(a,Date.now()),c=document.getElementById('mock-timer');
 if(c)c.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 if(sec===0){if(verifyLive()&&persist(S.submit(a,Date.now())))paint();return}
 // Preserve a clock floor across suspended pages / clock rollback, without per-tick writes.
 if(Date.now()-a.lastSeen>=30000&&verifyLive())persist(S.advance(a,Date.now()));
}
function go(i){if(i>=0&&i<list().length&&change(x=>{x.pos=i},true))window.scrollTo(0,0)}
function render(){
 if(a.submittedAt!==null)return;root.replaceChildren();
 const head=el('div',undefined,'bar spread'),time=el('span','','timer');time.id='mock-timer';time.setAttribute('aria-label','남은 시간');
 const progress=el('span',list().filter(answered).length+' / '+list().length+' 응답','muted');progress.id='mock-progress';
 add(head,el('span',a.mode==='theory'?'필기 모의시험':'실기 모의시험'),time,progress);root.append(head);
 const nav=el('details');add(nav,el('summary','문항 이동 / 응답 현황'));const grid=el('div',undefined,'nav');
 list().forEach((q,i)=>{const b=btn(String(i+1),()=>go(i),(answered(q)?'done ':'')+(i===a.pos?'current':''));b.id='nav-'+i;b.setAttribute('aria-label',(i+1)+'번'+(answered(q)?' 응답함':' 미응답'));if(i===a.pos)b.setAttribute('aria-current','step');grid.append(b);});nav.append(grid);root.append(nav);
 const q=list()[a.pos],box=el('section',undefined,'box');add(box,el('p',a.mode==='theory'?q.subject+' · '+(a.pos+1)+'번':(a.pos+1)+'번 · '+q.points+'점','muted'),el('h2',q.q));if(q.diagram)box.append(el('pre',q.diagram));
 if(a.mode==='theory'){
  const choices=el('div',undefined,'choices');q.options.forEach((v,i)=>{const b=btn(String(i+1)+'. '+v,()=>{if(change(x=>{x.answers[q.id]=i}))for(const [j,node] of Array.from(choices.children).entries())node.setAttribute('aria-pressed',String(j===i));});b.setAttribute('aria-pressed',String(a.answers[q.id]===i));choices.append(b)});box.append(choices,btn('응답 지우기',()=>change(x=>{delete x.answers[q.id]},true)));
 }else{
  const label=el('label','답안 (식·조건·단위 포함)'),area=el('textarea');area.value=a.answers[q.id]||'';area.maxLength=S.MAX_TEXT;area.setAttribute('aria-label','실기 답안');area.addEventListener('input',()=>change(x=>{x.answers[q.id]=area.value}));label.append(area);box.append(label);
 }
 root.append(box);
 const actions=el('div',undefined,'bar spread'),prev=btn('이전',()=>go(a.pos-1)),next=btn('다음',()=>go(a.pos+1),'primary');prev.disabled=a.pos===0;next.disabled=a.pos===list().length-1;
 add(actions,prev,next,btn('시험 제출',finish),btn('저장하고 시험 선택',()=>{if(working())home()}));root.append(actions);tick();
}
function refreshProgress(){const p=document.getElementById('mock-progress');if(p)p.textContent=list().filter(answered).length+' / '+list().length+' 응답';const b=document.getElementById('nav-'+a.pos);if(b){b.classList.toggle('done',answered(list()[a.pos]));b.setAttribute('aria-label',(a.pos+1)+'번'+(answered(list()[a.pos])?' 응답함':' 미응답'));}}
function finish(){
 if(!working())return;
 if(!confirm('미응답 '+list().filter(q=>!answered(q)).length+'문항. 제출하면 답안을 수정할 수 없습니다. 제출할까요?')){tick();return}
 if(verifyLive()&&persist(S.submit(a,Date.now())))paint();
}
function unitLinks(d,units,mode){const b=el('div',undefined,'bar');for(const id of units){const href=S.unitUrl(mode,id);if(href)b.append(link((mode==='theory'?'필기 단원 ':'실기 단원 ')+id+' 교재 읽기',href));}d.append(b);}
const labels={wrong:'오답',missing:'미응답',ungraded:'미채점',partial:'부분점수'};
function reviewControl(d,id){
 const r=S.reviewRows(a).find(x=>x.id===id);if(!r)return;
 const b=btn(r.reviewed?'보완 확인 취소':'보완 확인 표시',()=>{if(!verifyLive())return;let next=S.copy(a);if(next.reviewed[id])delete next.reviewed[id];else next.reviewed[id]=true;if(persist(next)){result();document.getElementById('review-'+id)?.setAttribute('open','')}});b.setAttribute('aria-pressed',String(r.reviewed));d.append(b);
}
function result(){
 root.replaceChildren();root.append(el('h2','시험 종료 · '+(a.mode==='theory'?'필기 채점':'실기 자기 채점')));
 root.append(el('p',(a.reason==='timeout'?'제한시간 만료로 자동 제출. ':'제출 완료. ')+'답안으로 결과를 재현합니다. 정규 숙달·복습일·공식 시험 점수는 변경하지 않습니다.','notice'));
 const g=S.grade(a);
 if(a.mode==='theory'){
  root.append(el('h2',g.score+' / 100점 · '+(g.pass?'이 시험지 점수 기준 충족':'이 시험지 점수 기준 미충족')));
  for(const x of g.groups)root.append(el('p',x.subject+' '+x.score+'점 ('+x.correct+'/'+x.total+')',x.score<40?'wrong':''));
 }else{
  const score=el('h2');score.id='mock-self-score';score.textContent=g.complete?'자체 채점 합계 '+g.score+' / 100점':'검토 '+g.reviewed+'/'+g.total+'개 기준 · 현재 합계 '+g.earned+'점 (미완료)';root.append(score);
 }
 const bar=el('div',undefined,'bar');for(const [k,name] of [['all','전체'],['missed','오답·미응답·보완']]){const b=btn(name,()=>{filter=k;result()});b.setAttribute('aria-pressed',String(filter===k));bar.append(b)}root.append(bar);
 const misses=new Map(S.reviewRows(a).map(x=>[x.id,x]));
 root.append(el('p','오답·보완 '+misses.size+'문항 · 보완 확인 '+Array.from(misses.values()).filter(r=>r.reviewed).length+'개 (숙달 판정 아님)','muted'));
 for(const [i,q] of list().entries()){
  const miss=misses.get(q.id);if(filter==='missed'&&!miss)continue;
  const d=el('details');d.id='review-'+q.id;
  if(a.mode==='theory'){
   const row=g.rows[i];add(d,el('summary',(i+1)+'번 · '+(row.correct?'정답':labels[miss.status])+' · '+q.subject,row.correct?'correct':'wrong'),el('p',q.q),el('p','내 답: '+(row.answered?q.options[a.answers[q.id]]:'미응답')),el('p','정답: '+q.options[q.correct]),el('p',q.explanation));unitLinks(d,[q.unit],a.mode);
  }else{
   add(d,el('summary',(i+1)+'번 · '+q.points+'점'+(miss?' · '+labels[miss.status]:'')),el('p',q.q));if(q.diagram)d.append(el('pre',q.diagram));add(d,el('p','내 답안'),el('p',a.answers[q.id]||'미응답'),el('p',q.note,'muted'));
   for(const [j,[criterion,max]] of q.criteria.entries()){
    const label=el('label',criterion+' ('+max+'점) '),select=el('select');select.setAttribute('aria-label',(i+1)+'번 채점 기준 '+(j+1));const blank=el('option','미채점');blank.value='';select.append(blank);
    for(let k=0;k<=max;k++){const o=el('option',k+'점');o.value=String(k);select.append(o)}
    const key=q.id+':'+j;select.value=a.points[key]===undefined?'':String(a.points[key]);
    select.addEventListener('change',()=>{if(!verifyLive())return;const next=S.copy(a);if(select.value==='')delete next.points[key];else next.points[key]=Number(select.value);delete next.reviewed[q.id];if(persist(next)){result();document.getElementById(d.id)?.setAttribute('open','');}});label.append(select);d.append(label);
   }unitLinks(d,q.units,a.mode);
  }
  reviewControl(d,q.id);root.append(d);
 }
 const footer=el('div',undefined,'bar');add(footer,btn('시험 선택으로',()=>home()),btn('모의시험 오답 기록',()=>home(true)),btn('현재 시험 JSON 보관',exportDraft),link('기존 학습 앱','/cert/'));root.append(footer);
}
function checkpoint(){
 if(!a||a.submittedAt!==null||!verifyLive())return;
 const next=S.advance(a,Date.now());if(next.lastSeen!==a.lastSeen&&persist(next)&&next.submittedAt!==null)paint();
}
window.addEventListener('storage',e=>{if(a&&(e.key===S.PREFIX+a.id||e.key===null))verifyLive();else if(focus!=='attempt'&&!pending&&!conflict&&e.key?.startsWith(S.PREFIX))home(focus==='wrong')});
window.addEventListener('pageshow',()=>{if(a&&verifyLive())tick()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')checkpoint();else if(verifyLive())tick()});
window.addEventListener('pagehide',checkpoint);
async function checkOffline(){
 const c=navigator.serviceWorker?.controller;if(!c||!c.scriptURL.endsWith('/cert/mock-service-worker.js'))return;
 try{const ready=await new Promise((resolve,reject)=>{const ch=new MessageChannel(),timer=setTimeout(()=>reject(Error('timeout')),4000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data?.ready===true&&e.data?.release==='v556-1')};c.postMessage({type:'MOCK_READY'},[ch.port2])});offlineReady=ready;offline.textContent=ready?'오프라인 시험 자료 준비 완료':'오프라인 자료 불완전 · 온라인에서 다시 준비하세요.'}catch{offline.textContent='오프라인 자료 확인 실패'}
}
if(navigator.serviceWorker){
 navigator.serviceWorker.addEventListener('controllerchange',checkOffline);
 checkOffline();
 navigator.serviceWorker.register('/cert/mock-service-worker.js',{scope:'/cert/mock-v555.html',updateViaCache:'none'}).then(async r=>{if(!offlineReady){offline.textContent='오프라인 자료 준비 중 · 처음에는 인터넷이 필요합니다.';await checkOffline();}const installing=r.installing;installing?.addEventListener('statechange',()=>{if(installing.state==='redundant'&&!offlineReady)offline.textContent='오프라인 자료 준비 실패 · 연결을 확인하세요.'})}).catch(()=>{if(!offlineReady)offline.textContent='오프라인 준비 실패 · 열려 있는 화면에서는 계속 채점할 수 있습니다.'});
}else offline.textContent='오프라인 다시 열기를 지원하지 않는 환경입니다.';
const match=location.hash.match(/^#attempt-([a-f0-9]{32})$/);if(match)open(match[1]);else home(location.hash==='#wrong');
})();
