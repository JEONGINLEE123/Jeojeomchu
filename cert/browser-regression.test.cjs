// Browser integration: real Express routes + real SW + browser storage.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{spawn}=require('node:child_process'),net=require('node:net');
const {chromium,webkit}=require('playwright');
const ROOT=path.join(__dirname,'..'),OLD=process.env.CERT_OLD_ROOT||process.env.CERT_V57_ROOT,OLD_LABEL=process.env.CERT_OLD_LABEL||'v5.7',delay=ms=>new Promise(r=>setTimeout(r,ms));
const EXPECTED_RELEASE='v556-20261216',EXPECTED_HEADER='v5.56',EXPECTED_CACHE='cert-studio-'+EXPECTED_RELEASE;
async function freePort(){let s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));let n=s.address().port;await new Promise(r=>s.close(r));return n}
async function launch(root,port){const child=spawn(process.execPath,[path.join(root,'server.js')],{cwd:root,env:{...process.env,PORT:String(port),NODE_PATH:path.join(ROOT,'node_modules'),RAILWAY_VOLUME_MOUNT_PATH:'',ITALYGUKSI_DATA_DIR:''},stdio:'ignore'});const base='http://127.0.0.1:'+port;for(let i=0;i<100;i++){try{if((await fetch(base+'/cert/')).ok)return child}catch{}if(child.exitCode!==null)throw Error('test server exited');await delay(100)}child.kill();throw Error('server startup timeout')}
async function stop(child){if(!child||child.exitCode!==null)return;await new Promise(resolve=>{const timer=setTimeout(()=>child.kill('SIGKILL'),3000);child.once('exit',()=>{clearTimeout(timer);resolve()});child.kill('SIGTERM')})}
async function waitAsync(check,label,ms=30000){const until=Date.now()+ms;let last;while(Date.now()<until){try{last=await check();if(last)return last}catch(e){last=e.message}await delay(150)}throw Error(label+' timed out: '+JSON.stringify(last))}
async function controlled(page,base){
 const context=page.context();const diagnostic=[];
 page.on('pageerror',e=>diagnostic.push('pageerror: '+e.message));page.on('requestfailed',r=>diagnostic.push('requestfailed: '+r.url()+' '+r.failure()?.errorText));page.on('console',m=>{if(m.type()==='error')diagnostic.push('console: '+m.text())});
 await page.goto(base+'/cert/');
 // Await the actual result of the async registration query. A Promise itself
 // must not satisfy an activation predicate. Keep a blank tab while closing
 // the first page; persistent WebKit quits on last-window closure.
 try{await waitAsync(()=>page.evaluate(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated'),'worker activation')}catch(e){
  const evidence=await page.evaluate(async()=>{let r=await navigator.serviceWorker?.getRegistration();return {secure:isSecureContext,origin:location.origin,controller:!!navigator.serviceWorker?.controller,active:r?.active?.state,installing:r?.installing?.state,waiting:r?.waiting?.state,keys:await caches.keys(),status:document.querySelector('#online')?.textContent}}).catch(e=>({error:e.message}));console.log('worker activation diagnostic',JSON.stringify({evidence,diagnostic}));throw e
 }
 console.log('first-install',await page.evaluate(async()=>({controller:!!navigator.serviceWorker.controller,active:(await navigator.serviceWorker.getRegistration())?.active?.state,keys:await caches.keys()})));
 const fresh=await context.newPage();await page.close();page=fresh;await page.goto(base+'/cert/');
 console.log('fresh-client',await page.evaluate(async()=>({controller:!!navigator.serviceWorker.controller,active:(await navigator.serviceWorker.getRegistration())?.active?.state,keys:await caches.keys()})));
 await waitAsync(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),'fresh-client controller',15000);return page
}
async function numericDraft(page){
 await page.evaluate(()=>{startUnit('ep01');if(state.session.phase==='read')beginQuiz();for(const q of unitById.get('ep01').quiz){selectAnswer(q.a);submitAnswer();nextQuestion()}});
 await page.locator('#wf-power').fill('2200 W');await page.locator('#wf-current').fill('10 A');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('cert-studio-v1')).session.writtenFields.current==='10 A')
}
async function practiceDraft(page){
 await page.evaluate(()=>practiceStart('fire-core','필기','calc','fi04'));
 const f=await page.evaluate(()=>practiceCurrent().q.fields[0]);const value=f.value.toFixed(2)+' '+f.unit;
 await page.locator('#pr-'+f.key).fill(value);
 await page.waitForFunction(({key,value})=>JSON.parse(localStorage.getItem('cert-studio-v1')).practiceV59.active.answers[0].value[key]===value,{key:f.key,value});
 assert.equal(await page.getByText('보완 초점:',{exact:false}).count(),0);return {key:f.key,value}
}
async function practiceResume(page,draft){
 await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#pr-'+draft.key).inputValue(),draft.value);
 // Complete all five auto-scored generated items while the origin is unavailable.
 for(let i=0;i<5;i++){let fields=await page.evaluate(()=>practiceCurrent().q.fields);for(let f of fields)await page.locator('#pr-'+f.key).fill(f.value.toFixed(f.unit==='ratio'?3:2)+(f.unit==='ratio'||!f.unit?'':' '+f.unit));await page.getByRole('button',{name:'채점하고 해설 보기'}).click();await page.getByText('보완 초점:',{exact:false}).first().waitFor();await page.getByRole('button',{name:i===4?'완료 · 결과 보기':'다음 문제',exact:true}).click()}
 let result=await page.evaluate(()=>({summary:P59.summary(state.practiceV59.history.at(-1)).correct,mastered:state.units.ep01.mastered,active:state.practiceV59.active}));
 assert.deepEqual(result,{summary:5,mastered:true,active:null});
}
async function electricFixture(page){await page.evaluate(()=>openElectric('resume'));const f=page.frameLocator('#electricFrame');await f.locator('body').waitFor();let frame;for(let i=0;i<100;i++){frame=page.frames().find(x=>x.url().includes('/cert/electric.html'));if(frame&&await frame.evaluate(()=>!!window.CertElectric).catch(()=>false))break;await delay(100)}
 assert.ok(frame);await frame.waitForFunction(()=>!!window.CertElectric);
 await frame.evaluate(()=>{const z=CertElectric.state();const day=new Date();const date=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');z.day=2;z.done=[1,2];z.lastCompletedDate=date;z.guides={};for(let d=1;d<=2;d++){let steps=makeSteps(d);z.guides[d]={day:d,curriculum:4,steps,index:steps.length,phase:0,results:[],used:[],completed:date,courseAnswer:null,courseReveal:false}}z.mastery=Object.fromEntries(Array.from({length:7},(_,i)=>[i,{pct:100,at:Date.now(),attempt:1}]));z.pastOffline={version:1,results:{},drafts:{}};if(!CertElectric.validate(z))throw Error('invalid fixture');localStorage.setItem('electric30-v1',JSON.stringify(z));if(!CertElectric.reloadCommitted())throw Error('fixture reload failed')})
}
for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' real browser: release update, offline reload, day 2 and written grading',{timeout:150000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{server=await launch(OLD||ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext();let page=await context.newPage();page=await controlled(page,base);
 await electricFixture(page);await numericDraft(page);
 let priorReasoning=null;
 if(OLD&&OLD_LABEL==='v5.27'){await page.evaluate(()=>practiceStart('fire-core','필기','explain',null));await page.locator('#practiceText').fill('업데이트 전 설명 초안');priorReasoning=await page.evaluate(()=>JSON.stringify(state.practiceV59.active))}
 let priorHypothesis=null;
 if(OLD&&OLD_LABEL==='v5.29'){await page.evaluate(()=>practiceStart('fire-core','필기','hypothesis',null));await page.locator('#hypothesisInitial').fill('업데이트 전 초기 가설');await page.getByRole('button',{name:'초기 가설 제출 · 추가 관측 보기',exact:true}).click();await page.locator('#practiceText').fill('업데이트 전 수정 초안');priorHypothesis=await page.evaluate(()=>JSON.stringify(state.practiceV59.active))}
 let raw=await page.evaluate(()=>localStorage.getItem('cert-studio-v1'));
 if(OLD){
  assert.ok((await page.locator('header').innerText()).includes(OLD_LABEL));await stop(server);server=await launch(ROOT,port);
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
  await waitAsync(()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting),'waiting worker');
  assert.ok((await page.locator('header').innerText()).includes(OLD_LABEL));assert.equal(await page.evaluate(()=>localStorage.getItem('cert-studio-v1')),raw);
  await page.close();let upgraded=false;for(let i=0;i<8;i++){await delay(600);page=await context.newPage();await page.goto(base+'/cert/');if((await page.locator('header').innerText()).includes('PERSONAL STUDY ASSISTANT · '+EXPECTED_HEADER)){upgraded=true;break}await page.close()}assert.ok(upgraded,'new release activates after old client closes');
 }
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);assert.ok((await page.locator('header').innerText()).includes('PERSONAL STUDY ASSISTANT · '+EXPECTED_HEADER),'expected current release header');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cert-studio-v1')).session.writtenFields.current),'10 A');
 const res=await fetch(base+'/cert/app.js?release='+EXPECTED_RELEASE);assert.equal(res.headers.get('x-study-release'),EXPECTED_RELEASE);assert.equal((await fetch(base+'/cert/missing-script.js')).status,404);assert.equal((await fetch(base+'/cert/app.js?release=v57')).status,409);
 // Verify controller and cached release before cutting the network.
 const cacheState=await page.evaluate(async cache=>({controller:!!navigator.serviceWorker.controller,keys:await caches.keys(),cached:!!await (await caches.open(cache)).match(new URL('/cert/',location.origin).href)}),EXPECTED_CACHE);console.log(name+' offline preconditions',cacheState);assert.ok(cacheState.controller&&cacheState.cached);
 // Disconnect the actual HTTP endpoint. WebKit's automation-level setOffline has
 // produced a navigation-internal error; stopping the origin gives a separate,
 // genuine unavailable-origin test without substituting any mocked response.
 if(name==='Chromium')await context.setOffline(true);
 await stop(server);server=null;await assert.rejects(fetch(base+'/cert/'));
 await page.close();page=await context.newPage();page.on('pageerror',e=>console.log(name+' pageerror',e.message));page.on('requestfailed',r=>console.log(name+' requestfailed',r.url(),r.failure()?.errorText));
 await page.goto(base+'/cert/');await page.evaluate(()=>openView('lesson'));
 await page.locator('#wf-current').waitFor();assert.equal(await page.locator('#wf-current').inputValue(),'10 A');
 await page.getByRole('button',{name:'답안 제출 · 자동 채점'}).click();await page.getByText('자동 채점 결과',{exact:true}).waitFor();
 await page.reload();await page.evaluate(()=>openView('lesson'));await page.getByText('자동 채점 결과',{exact:true}).waitFor();await page.getByRole('button',{name:'채점 결과 반영 · 다음 학습'}).click();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cert-studio-v1')).units.ep01.mastered),true);
 // Read deep practical content from precache, verify terms, questions, grading and stored-state immutability.
 const depth=await page.evaluate(()=>{const before=localStorage.getItem('cert-studio-v1'),view=window.CERT_PRACTICAL_VIEW,html=view.lesson({id:'ep01'},'reference'),el=document.createElement('div');el.innerHTML=html;return {terms:el.querySelectorAll('.practical-glossary dt').length,thoughts:el.querySelectorAll('.practical-thought').length,answer:el.textContent.includes('모범 풀이'),closed:[...el.querySelectorAll('.practical-thought')].every(d=>!d.open),unchanged:before===localStorage.getItem('cert-studio-v1'),newQuestion:!!window.CERT_PRACTICE_V59.task({id:'q-ep01-3',kind:'choice',seed:1})}});assert.deepEqual(depth,{terms:6,thoughts:2,answer:true,closed:true,unchanged:true,newQuestion:true});
 // Verify both new courses use the actual offline textbook and practice modules.
 const allDepth=await page.evaluate(()=>{const before=localStorage.getItem('cert-studio-v1'),view=window.CERT_PRACTICAL_VIEW,P=window.CERT_PRACTICE_V59;const out=['sa06','sa20','fi10','fi18'].map(id=>{const el=document.createElement('div');el.innerHTML=view.lesson({id},'reference');const q=P.task({id:'q-'+id+'-3',kind:'choice',seed:42});return {id,terms:el.querySelectorAll('.practical-glossary dt').length,thoughts:el.querySelectorAll('.practical-thought').length,closed:[...el.querySelectorAll('.practical-thought')].every(d=>!d.open),grade:P.grade(q,{value:q.correct}).correct}});return {out,bank:P.counts.fixed,unchanged:before===localStorage.getItem('cert-studio-v1')}});assert.equal(allDepth.bank,270);assert.equal(allDepth.unchanged,true);for(const item of allDepth.out){assert.equal(item.terms,6);assert.equal(item.thoughts,2);assert.equal(item.closed,true);assert.equal(item.grade,true)}
 // Verify the actual offline coverage map and corrected practice counts; both views are read-only.
 const map=await page.evaluate(()=>{const raw=localStorage.getItem('cert-studio-v1'),el=document.createElement('div');el.innerHTML=libraryPage();const groups=el.querySelectorAll('.coverage-course').length,targets=el.querySelectorAll('.coverage-row button').length,html=el.textContent;return {groups,targets,warning:html.includes('첨부 기준 세부항목 전수 대조는 미완료'),supplement:window.CERT_PRACTICAL_VIEW.lesson({id:'ep02'},'reference').includes('범위 보강 — 감리의 역할'),same:raw===localStorage.getItem('cert-studio-v1')}});assert.equal(map.groups,4);assert.ok(map.targets>50);const reading=await page.evaluate(()=>{const v=window.CERT_PRACTICAL_VIEW,el=document.createElement('div');el.innerHTML=v.lesson({id:'ep11'},'read');return {fold:!el.querySelector('.lesson-deeper').open,core:el.textContent.includes('콘덴서는 에너지를 없애는 부품이 아니다'),reference:v.lesson({id:'ep11'},'reference').includes('심층 탐구 — '),same:!el.querySelector('.lesson-deeper').contains(el.querySelector('.example'))}});assert.deepEqual(reading,{fold:true,core:true,reference:true,same:true});assert.equal(map.warning,true);assert.equal(map.supplement,true);assert.equal(map.same,true);
 // v5.23: real offline access to expanded banks and new written IDs.
 const advanced=await page.evaluate(()=>{const P=window.CERT_PRACTICE_V59,raw=localStorage.getItem('cert-studio-v1'),q=P.task({kind:'calc',id:'n-fi15-b',seed:125}),t=P.task({kind:'text',id:'t-sa18-1',seed:125}),c=P.task({kind:'choice',id:'q-ep01-5',seed:125}),m=P.makeSession(P.fresh(),'safety-core','실기','mock',null,125,Date.now());return {counts:P.counts,fields:q.fields.length,calcCorrect:P.grade(q,{value:Object.fromEntries(q.fields.map(f=>[f.key,f.value.toFixed(2)+' '+f.unit]))}).correct,written:!!t.rubric&&P.grade(t,{value:t.answer}).correct===null,choiceCorrect:P.grade(c,{value:c.correct}).correct,mockNative:m.tasks.every(x=>x.id.startsWith('t-')),mockCount:m.tasks.length,same:raw===localStorage.getItem('cert-studio-v1')}});assert.deepEqual(advanced,{counts:{fixed:270,templates:47,written:48},fields:4,calcCorrect:true,written:true,choiceCorrect:true,mockNative:true,mockCount:8,same:true});
 // v5.24: derive a coaching route offline, without touching the actual learner's records.
 const coached=await page.evaluate(()=>{const P=window.CERT_PRACTICE_V59,raw=localStorage.getItem('cert-studio-v1'),v=P.fresh(),now=Date.now();
 function add(uid,at){const u=P.units.find(x=>x.id===uid),tasks=[1,2].map(n=>({id:'q-'+uid+'-'+n,kind:'choice',seed:125}));const answers=tasks.map(t=>{const q=P.task(t),a=P.emptyAnswer(q);a.locked=true;a.value=(q.correct+1)%4;return a});v.history.push({version:1,id:++v.seq,course:u.course,stage:u.stage,mode:'drill',uid,started:at-1000,deadline:null,cursor:0,tasks,answers,completed:at,end:'finished'})}
 add('fi15',now-8000);add('fi07',now-7000);
 const e=P.coachEvidence(v,[],{},now),p=P.coachRoute('fi15',e,{},[],v,now),html=coachConceptPanel('fi15');
 return {valid:P.valid(v),target:p.target,next:p.next,action:p.action,wrong:e.fi15.wrong,links:P.coachLinks('fi15').length,render:html.includes('현재 근거와 선수 개념')&&html.includes('왕복저항과 전압강하'),unchanged:raw===localStorage.getItem('cert-studio-v1')}});
 assert.deepEqual(coached,{valid:true,target:'fi15',next:'fi07',action:'repair',wrong:2,links:2,render:true,unchanged:true});
 // v5.25: evidence-gated path calculation and compact drill work with the network unavailable.
 const density=await page.evaluate(()=>{const P=window.CERT_PRACTICE_V59,raw=localStorage.getItem('cert-studio-v1'),v=P.fresh(),now=Date.now();
 function add(at,ids){const tasks=ids.map(id=>({id,kind:'choice',seed:125})),answers=tasks.map(t=>{const q=P.task(t),a=P.emptyAnswer(q);a.value=q.correct;a.locked=true;return a});v.history.push({version:1,id:++v.seq,course:'safety-core',stage:'필기',mode:'drill',uid:'sa01',started:at-1000,deadline:null,cursor:0,tasks,answers,completed:at,end:'finished'})}
 add(now-2*86400000,['q-sa01-1','q-sa01-2']);add(now-1000,['q-sa01-3','q-sa01-4']);const p=P.pathProfile('sa01',v,[],{},now),s=P.makePathSession(v,'safety-core','필기','sa01',125,now),ordinary=P.makePathSession(P.fresh(),'safety-core','필기','sa01',125,now);return {valid:P.valid(v),track:p.track,short:s.tasks.length,ordinary:ordinary.tasks.length,blocked:P.makePathSession(v,'safety-core','필기','sa01',125,now,['sa01'])===null,unchanged:raw===localStorage.getItem('cert-studio-v1')}});
 assert.deepEqual(density,{valid:true,track:'confirm',short:3,ordinary:5,blocked:true,unchanged:true});
 const transferOffline=await page.evaluate(()=>{const P=window.CERT_PRACTICE_V59,raw=localStorage.getItem('cert-studio-v1'),v=P.fresh(),now=Date.now(),s=P.makeSession(v,'fire-core','필기','transfer',null,125,now);v.active=s;v.seq=s.id;const before=P.valid(v);for(let i=0;i<s.tasks.length;i++){const q=P.task(s.tasks[i]);s.answers[i].value=q.correct;s.answers[i].locked=true;s.answers[i].confidence='확실'}const done=P.finish(v,now+1);return {count:P.transferCount,valid:before&&done&&P.valid(v),correct:P.transferStats(v,'fire-core','필기').correct,unchanged:raw===localStorage.getItem('cert-studio-v1')}});
 assert.deepEqual(transferOffline,{count:54,valid:true,correct:3,unchanged:true});
 if(priorReasoning){
  assert.equal(await page.evaluate(()=>JSON.stringify(state.practiceV59.active)),priorReasoning);await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#practiceText').inputValue(),'업데이트 전 설명 초안');
  for(let i=0;i<2;i++){const model=await page.evaluate(()=>practiceCurrent().q.answer);await page.locator('#practiceText').fill(model);await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();await page.getByRole('button',{name:i===1?'완료 · 결과 보기':'다음 문제',exact:true}).click()}
 }
 if(priorHypothesis){
  assert.equal(await page.evaluate(()=>JSON.stringify(state.practiceV59.active)),priorHypothesis);await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#practiceText').inputValue(),'업데이트 전 수정 초안');assert.equal(await page.evaluate(()=>practiceCurrent().a.initial),'업데이트 전 초기 가설');
  await page.locator('#practiceText').fill(await page.evaluate(()=>practiceCurrent().q.answer));await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();await page.getByRole('button',{name:'완료 · 결과 보기',exact:true}).click();
 }
 const draft=await practiceDraft(page);await page.reload();await practiceResume(page,draft);
 await page.evaluate(()=>practiceStart('fire-core','필기','explain',null));await page.locator('#practiceText').fill('오프라인 설명 초안');
 const reasoningDraft=await page.evaluate(()=>practiceCurrent().q.id);await page.reload();await page.evaluate(()=>openPracticeActive());
 assert.equal(await page.locator('#practiceText').inputValue(),'오프라인 설명 초안');assert.equal(await page.evaluate(()=>practiceCurrent().q.id),reasoningDraft);
 for(let i=0;i<2;i++){const model=await page.evaluate(()=>practiceCurrent().q.answer);await page.locator('#practiceText').fill(model);await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();assert.equal(await page.locator('#practiceText').getAttribute('readonly'),'');await page.getByRole('button',{name:i===1?'완료 · 결과 보기':'다음 문제',exact:true}).click()}
 const rid=await page.evaluate(()=>state.practiceV59.history.at(-1).id);await page.evaluate(id=>{practiceCriterion(id,0,0,true);practiceCriterion(id,0,1,false);practiceCriterion(id,0,2,true)},rid);
 await page.reload();await page.evaluate(id=>openPracticeResult(id),rid);assert.deepEqual(await page.evaluate(()=>state.practiceV59.history.at(-1).answers[0].reasoningChecks),[true,false,true]);assert.match(await page.locator('#app').innerText(),/설명형 결과 해석/);assert.equal(await page.evaluate(()=>state.units.ep01.mastered),true);
 await page.evaluate(()=>practiceStart('fire-core','필기','integrate',null));assert.equal(await page.getByText('원리 연결도',{exact:true}).count(),0);await page.locator('#practiceText').fill('오프라인 통합 초안');
 const iid=await page.evaluate(()=>practiceCurrent().q.id);await page.reload();await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#practiceText').inputValue(),'오프라인 통합 초안');assert.equal(await page.evaluate(()=>practiceCurrent().q.id),iid);
 await page.locator('#practiceText').fill(await page.evaluate(()=>practiceCurrent().q.answer));await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();await page.getByText('원리 연결도',{exact:true}).waitFor();await page.getByRole('button',{name:'완료 · 결과 보기',exact:true}).click();
 const irid=await page.evaluate(()=>state.practiceV59.history.at(-1).id);await page.evaluate(id=>{practiceCriterion(id,0,0,true);practiceCriterion(id,0,1,false);practiceCriterion(id,0,2,true)},irid);
 await page.reload();await page.evaluate(id=>openPracticeResult(id),irid);assert.deepEqual(await page.evaluate(()=>state.practiceV59.history.at(-1).answers[0].reasoningChecks),[true,false,true]);assert.match(await page.locator('#app').innerText(),/통합 사고 결과 해석/);assert.equal(await page.evaluate(()=>state.units.ep01.mastered),true);
 await page.evaluate(()=>practiceStart('fire-core','필기','hypothesis',null));assert.equal(await page.locator('#practiceText').count(),0);await page.locator('#hypothesisInitial').fill('오프라인 초기 가설');
 const hid=await page.evaluate(()=>practiceCurrent().q.id);await page.reload();await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#hypothesisInitial').inputValue(),'오프라인 초기 가설');assert.equal(await page.evaluate(()=>practiceCurrent().q.id),hid);
 await page.getByRole('button',{name:'초기 가설 제출 · 추가 관측 보기',exact:true}).click();assert.equal(await page.locator('#hypothesisInitial').count(),0);await page.locator('#practiceText').fill('오프라인 수정 초안');await page.reload();await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#practiceText').inputValue(),'오프라인 수정 초안');assert.equal(await page.evaluate(()=>practiceCurrent().a.initial),'오프라인 초기 가설');
 await page.locator('#practiceText').fill(await page.evaluate(()=>practiceCurrent().q.answer));await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();await page.getByRole('button',{name:'완료 · 결과 보기',exact:true}).click();
 const hrid=await page.evaluate(()=>state.practiceV59.history.at(-1).id);await page.evaluate(id=>{practiceCriterion(id,0,0,true);practiceCriterion(id,0,1,false);practiceCriterion(id,0,2,true)},hrid);await page.reload();await page.evaluate(id=>openPracticeResult(id),hrid);assert.deepEqual(await page.evaluate(()=>state.practiceV59.history.at(-1).answers[0].reasoningChecks),[true,false,true]);assert.match(await page.locator('#app').innerText(),/가설 검증 결과 해석/);assert.equal(await page.evaluate(()=>state.units.ep01.mastered),true);
 await page.evaluate(id=>practiceJudgment(id,0,'수정'),hrid);await page.reload();await page.evaluate(id=>openPracticeResult(id),hrid);assert.match(await page.locator('#app').innerText(),/✓ 수정/);
 const meta=await page.evaluate(()=>{const raw=localStorage.getItem('cert-studio-v1'),p=P59.metaProfile(practiceData(),Date.now()),html=metaPanel(null,true);return {revised:p.judgment.revise,paired:p.judgment.paired,readOnly:raw===localStorage.getItem('cert-studio-v1'),panel:html.includes('확신도와 실제 정오답')&&html.includes('새 증거 이후 판단 기록')&&html.includes('전기 필기 · 별도 관측'),mastered:state.units.ep01.mastered}});assert.equal(meta.revised,1);assert.ok(meta.paired>=1);assert.ok(meta.readOnly&&meta.panel&&meta.mastered);




 await page.evaluate(()=>openElectric('resume'));let frame;for(let i=0;i<100;i++){frame=page.frames().find(x=>x.url().includes('/cert/electric.html'));if(frame&&await frame.evaluate(()=>!!window.CertElectric).catch(()=>false))break;await delay(100)}assert.ok(frame);await frame.waitForFunction(()=>!!window.CertElectric);assert.deepEqual(await frame.evaluate(()=>CertElectric.state().done),[1,2]);
 // The new chapters must render with the HTTP origin unavailable, not just be listed in cache.
 await frame.evaluate(()=>CertElectric.open('reference',9));await frame.locator('.deep-textbook').waitFor();assert.equal(await frame.locator('.deep-textbook .deep-block').count(),8);assert.match(await frame.locator('.deep-textbook').innerText(),/절연층을 자유전하가/);assert.match(await frame.locator('.deep-textbook').innerText(),/전기장에 에너지를 저장한다는 말/);assert.deepEqual(await frame.evaluate(()=>CertElectric.state().done),[1,2]);
 // Exercise the offline interactive chapter without mutating the user's progress.
 await frame.locator('.inquiry-textbook').waitFor();assert.equal(await frame.locator('.inquiry-block').count(),10);assert.equal(await frame.locator('.inquiry-question').count(),9);assert.match(await frame.locator('.inquiry-textbook').innerText(),/직렬 RLC 공진의 Q값과 대역폭/);
 assert.match(await frame.locator('.inquiry-question').last().innerText(),/추가 응용·검산/);
 const inquiryRaw=await frame.evaluate(()=>localStorage.getItem('electric30-v1'));
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-9').evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-9').innerText(),/0\.159 A.*0\.628 A/);
 assert.equal(await frame.evaluate(()=>localStorage.getItem('electric30-v1')),inquiryRaw);
 await frame.evaluate(()=>CertElectric.open('reference',19));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),9);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-19').evaluate(el=>{el.value='3';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-19').innerText(),/0\.1500 J.*0\.0167 J/);
 await frame.evaluate(()=>CertElectric.open('reference',23));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),11);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-23').evaluate(el=>{el.value='9';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-23').innerText(),/0\.999 m/);
 assert.equal(await frame.evaluate(()=>localStorage.getItem('electric30-v1')),inquiryRaw);
 await frame.evaluate(()=>CertElectric.open('reference',27));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),10);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-27').evaluate(el=>{el.value='0.5';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-27').innerText(),/98\.425%/);
 await frame.evaluate(()=>CertElectric.open('reference',31));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),11);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-31').evaluate(el=>{el.value='0.5';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-31').innerText(),/24\.00 V/);
 assert.equal(await frame.evaluate(()=>localStorage.getItem('electric30-v1')),inquiryRaw);
 await frame.evaluate(()=>CertElectric.open('reference',37));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),9);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-37').evaluate(el=>{el.value='75';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-37').innerText(),/역률 1\.0000/);
 await frame.locator('#inq-range-37').evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-detail-37').innerText(),/과보상/);
 await frame.evaluate(()=>CertElectric.open('reference',41));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),8);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-41').evaluate(el=>{el.value='20';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-41').innerText(),/2\.752 V.*27\.52 W/);
 assert.equal(await frame.evaluate(()=>localStorage.getItem('electric30-v1')),inquiryRaw);
 await frame.evaluate(()=>CertElectric.open('reference',42));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),8);
 assert.match(await frame.locator('.beginner-tip').first().innerText(),/규정 확인 상태/);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-42').evaluate(el=>{el.value='3';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-42').innerText(),/고압/);
 await frame.evaluate(()=>CertElectric.open('reference',50));await frame.locator('.inquiry-textbook').waitFor();
 assert.equal(await frame.locator('.inquiry-block').count(),8);
 await frame.locator('details.inquiry-experiment').evaluate(el=>{el.open=true});
 await frame.locator('#inq-range-50').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.match(await frame.locator('#inq-result-50').innerText(),/10\.00 kWh.*9\.00 kWh/);
 assert.equal(await frame.evaluate(()=>localStorage.getItem('electric30-v1')),inquiryRaw);
 }finally{await context?.close();await browser?.close();await stop(server)}
});

const fs=require('node:fs/promises'),os=require('node:os');
for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' persistent browser profile: offline process restart and resume',{timeout:150000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port,profile=await fs.mkdtemp(path.join(os.tmpdir(),'cert-v526-profile-'));let server,context;
 try{
  server=await launch(ROOT,port);
  context=await engine.launchPersistentContext(profile,{headless:true});let page=context.pages()[0]||await context.newPage();
  page=await controlled(page,base);await electricFixture(page);await numericDraft(page);const draft=await practiceDraft(page);
  const baseline=await page.evaluate(async cache=>{const c=await caches.open(cache);return {cert:localStorage.getItem('cert-studio-v1'),electric:localStorage.getItem('electric30-v1'),cached:!!await c.match(new URL('/cert/',location.origin).href),keys:(await c.keys()).map(r=>r.url)}},EXPECTED_CACHE);console.log(name+' persistent cache',JSON.stringify({cached:baseline.cached,keys:baseline.keys}));assert.ok(baseline.cached);
  await context.close();context=null;
  await stop(server);server=null;await assert.rejects(fetch(base+'/cert/'));
  context=await engine.launchPersistentContext(profile,{headless:true});page=context.pages()[0]||await context.newPage();
  page.on('pageerror',e=>console.log(name+' restart pageerror',e.message));page.on('requestfailed',r=>console.log(name+' restart requestfailed',r.url(),r.failure()?.errorText));
  await page.goto(base+'/cert/');assert.ok((await page.locator('header').innerText()).includes('PERSONAL STUDY ASSISTANT · '+EXPECTED_HEADER),'expected current release header');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const restored=await page.evaluate(()=>({cert:localStorage.getItem('cert-studio-v1'),electric:localStorage.getItem('electric30-v1')}));assert.equal(restored.cert,baseline.cert);assert.equal(restored.electric,baseline.electric);
  await page.evaluate(()=>openView('lesson'));assert.equal(await page.locator('#wf-current').inputValue(),'10 A');
  await page.getByRole('button',{name:'답안 제출 · 자동 채점'}).click();await page.getByText('자동 채점 결과',{exact:true}).waitFor();
  const assessment=await page.evaluate(()=>JSON.parse(localStorage.getItem('cert-studio-v1')).session.writtenAssessment);assert.ok(assessment);
  await context.close();context=null;
  context=await engine.launchPersistentContext(profile,{headless:true});page=context.pages()[0]||await context.newPage();await page.goto(base+'/cert/');await page.evaluate(()=>openView('lesson'));
  await page.getByText('자동 채점 결과',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('cert-studio-v1')).session.writtenAssessment),assessment);
  await page.getByRole('button',{name:'채점 결과 반영 · 다음 학습'}).click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cert-studio-v1')).units.ep01.mastered),true);
  await practiceResume(page,draft);
  await page.evaluate(()=>openElectric('resume'));let frame;for(let i=0;i<100;i++){frame=page.frames().find(x=>x.url().includes('/cert/electric.html'));if(frame&&await frame.evaluate(()=>!!window.CertElectric).catch(()=>false))break;await delay(100)}assert.ok(frame);await frame.waitForFunction(()=>!!window.CertElectric);assert.deepEqual(await frame.evaluate(()=>CertElectric.state().done),[1,2]);
 }finally{await context?.close();await stop(server);await fs.rm(profile,{recursive:true,force:true})}
});

for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' mobile dashboard: qualification progress, stage routing, tool routing and responsive layout',{timeout:150000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{
  server=await launch(ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  let page=await context.newPage();await page.goto(base+'/cert/');await page.locator('.dash-qual').first().waitFor();
  await electricFixture(page);await page.evaluate(()=>openView('today'));
  const snapshot=await page.evaluate(()=>({cert:localStorage.getItem('cert-studio-v1'),electric:localStorage.getItem('electric30-v1')}));
  assert.equal(await page.locator('.dash-qual').count(),3);assert.equal(await page.locator('.dash-track').count(),6);
  assert.match(await page.locator('.dash-track[data-goal="elec"][data-stage="필기"]').innerText(),/7\/51/);
  assert.match(await page.locator('.dash-track[data-goal="elec"][data-stage="필기"]').innerText(),/2\/30일차 완료/);
  const layout=()=>page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,last:document.querySelector('.dash-fire')?.getBoundingClientRect().bottom,nav:document.querySelector('nav').getBoundingClientRect().top}));
  let z=await layout();assert.ok(z.width<=z.viewport+1,'390px no horizontal overflow '+JSON.stringify(z));assert.ok(z.last<z.nav,'three qualifications visible before bottom navigation '+JSON.stringify(z));const quick=page.getByRole('button',{name:'추천 학습',exact:true});assert.equal(await quick.count(),1);assert.ok(await quick.isVisible());
  for(const theme of ['dark','light']){
   await page.evaluate(t=>{document.documentElement.dataset.theme=t},theme);z=await layout();assert.ok(z.width<=z.viewport+1,theme+' no overflow');
   let colors=await page.locator('.dash-qual').evaluateAll(els=>els.map(el=>getComputedStyle(el).borderLeftColor));assert.equal(new Set(colors).size,3);
  }
  await page.locator('.dash-track[data-goal="safety"][data-stage="실기"]').click();await page.locator('.course-stage-list[data-stage="실기"]').waitFor();assert.equal(await page.locator('.course-stage-list .unit-row').count(),4);assert.equal(await page.locator('.course-stage-list[data-stage="필기"]').count(),0);
  await page.locator('.course-tabs').getByRole('button',{name:'필기',exact:true}).click();assert.equal(await page.locator('.course-stage-list .unit-row').count(),16);
  const home=async()=>{await page.locator('nav button').first().click();await page.locator('.dash-overview').waitFor()};
  await home();await page.locator('.dash-track[data-goal="fire"][data-stage="필기"]').click();assert.equal(await page.locator('.course-stage-list .unit-row').count(),14);
  await home();await page.locator('.dash-tool-calc').click();assert.equal(await page.locator('#app h1').innerText(),'문제 풀이');assert.equal(await page.getByRole('button',{name:'시간제한 자체 소형 모의시험',exact:true}).count(),0);
  await home();await page.locator('.dash-tool-exam').click();assert.equal(await page.locator('#app h1').innerText(),'모의시험');assert.equal(await page.getByRole('button',{name:'혼합 적용 문제 5개 이내',exact:true}).count(),0);
  await home();await page.locator('.dash-tool-book').click();assert.equal(await page.locator('#app h1').innerText(),'교재와 개념 검색');
  await home();await page.locator('.dash-tool-repeat').click();assert.equal(await page.locator('#app h1').innerText(),'기억 복습');
  await home();await page.setViewportSize({width:320,height:720});z=await layout();assert.ok(z.width<=z.viewport+1,'320px no horizontal overflow '+JSON.stringify(z));
  // Freeze only the displayed fixtures so CI covers both empty and busy calendars in any year.
  const schedule=page.locator('.dash-group-book + .dash-group-schedule');
  assert.equal(await schedule.count(),1);
  assert.equal(await page.locator('.dash-group-schedule + .dash-group-exam').count(),1);
  assert.equal(await schedule.evaluate(el=>el.open),false);
  const showSchedule=async busy=>page.evaluate(busy=>{
   const originalEvents=nextEvents,originalWarnings=conflicts;
   const start=datePlus(nowDay(),35),end=datePlus(start,3);
   try{
    nextEvents=()=>busy?[{start,end,title:'전기 필기 접수',goal:'elec'}, {start:end,end,title:'개인 응시일',status:'personal',goal:'elec'}]:[];
    conflicts=()=>busy?['동일일. 시간 확인 필요.']:[];
    document.querySelector('#app').innerHTML=todayPage();
    return {start,range:rangeLabel(start,end)};
   }finally{nextEvents=originalEvents;conflicts=originalWarnings}
  },busy);
  await showSchedule(false);
  assert.match(await schedule.locator('summary').innerText(),/예정된 일정이 없습니다/);
  await schedule.locator('summary').click();
  assert.ok(await schedule.getByRole('button',{name:'달력에서 보기'}).isVisible());
  const fixture=await showSchedule(true);
  const summary=schedule.locator('summary'),details=schedule.locator('.dash-group-body');
  assert.equal(await summary.locator('small').textContent(),'일정 충돌 1건 · '+fixture.range+' · 전기 필기 접수');
  assert.ok(!await details.isVisible());
  assert.ok(await summary.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await summary.click();
  assert.equal(await details.locator('.list-row').count(),2);
  assert.match(await details.innerText(),/동일일/);
  assert.match(await details.innerText(),/개인 일정/);
  z=await layout();assert.ok(z.width<=z.viewport+1,'open schedule fits 320px');
  await details.getByRole('button',{name:'달력에서 보기'}).click();
  await page.locator('.calendar-toolbar').waitFor();
  assert.equal(await page.evaluate(()=>selectedDate),fixture.start);
  await home();
  const after=await page.evaluate(()=>({cert:localStorage.getItem('cert-studio-v1'),electric:localStorage.getItem('electric30-v1')}));
  assert.deepEqual(after,snapshot,'navigation must not write either progress store');
  // Mobile input must survive a connectivity repaint without replacing the focused DOM node.
  await page.evaluate(()=>practiceStart('fire-core','필기','hypothesis',null));await page.locator('#hypothesisInitial').fill('첫 탭의 가설');
  const focus=await page.evaluate(()=>{const field=document.querySelector('#hypothesisInitial');field.focus();window.dispatchEvent(new Event('offline'));return {same:document.querySelector('#hypothesisInitial')===field,focused:document.activeElement===field,value:field.value}});assert.deepEqual(focus,{same:true,focused:true,value:'첫 탭의 가설'});
  await page.evaluate(()=>openPracticeHub());assert.equal(await page.locator('.resume-practice').count(),1);assert.equal(await page.getByRole('button',{name:'혼합 적용 문제 5개 이내',exact:true}).count(),0);
  const other=await context.newPage();await other.goto(base+'/cert/');await other.evaluate(()=>openPracticeActive());await other.locator('#hypothesisInitial').fill('둘째 탭의 가설');await page.waitForFunction(()=>blocked===true);
  const both=await page.evaluate(()=>({local:JSON.parse(localStorage.getItem('cert-studio-v1')).practiceV59.active.answers[0].initial,conflict:JSON.parse(localStorage.getItem('cert-studio-v1-conflict')).practiceV59.active.answers[0].initial,own:state.practiceV59.active.answers[0].initial}));assert.deepEqual(both,{local:'둘째 탭의 가설',conflict:'첫 탭의 가설',own:'첫 탭의 가설'});
  // Size/retention report and compressed crypto are exercised in both real browser engines.
  const sizes=await page.evaluate(()=>storageHealth());assert.ok(sizes&&sizes.cert.bytes>0&&sizes.elec.bytes>0);
  const cryptoResult=await page.evaluate(async()=>{const code='c'.repeat(64),payload={format:'cert-studio-backup-v2',text:'학습 기록 '.repeat(180000)},box=await csSeal(code,payload),restored=await csOpen(code,{revision:1,...box});return {same:restored.text===payload.text,small:box.body.length<2000000}});assert.deepEqual(cryptoResult,{same:true,small:true});
  await other.close();

 }finally{await context?.close();await browser?.close();await stop(server)}
});


for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' archive: durable copy before eviction, failed archive keeps pending record, export/import dedup',{timeout:150000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{server=await launch(ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext();let page=await context.newPage();page=await controlled(page,base);
 const seeded=await page.evaluate(()=>{const v=P59.fresh(),at=Date.now()-100000;for(let i=0;i<80;i++){const s=P59.makeSession(v,'fire-core','필기','hypothesis',null,i+1,at+i*100);v.seq=s.id;v.active=s;const q=P59.task(s.tasks[0]),a=s.answers[0];a.initial='초기 가설 '+s.id;P59.sealHypothesis(q,a);a.value='결론 '+s.id;a.locked=true;P59.finish(v,at+i*100+1)}state.practiceV59=v;save();return {first:JSON.stringify(v.history[0]),last:v.seq}});assert.equal(seeded.last,80);
 if(name==='Chromium')await context.setOffline(true);await stop(server);server=null;
 await page.evaluate(()=>practiceStart('fire-core','필기','hypothesis',null));await page.locator('#hypothesisInitial').fill('81번 초기 답안');await page.getByRole('button',{name:'초기 가설 제출 · 추가 관측 보기',exact:true}).click();await page.locator('#practiceText').fill('81번 수정 답안');await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();
 const before=await page.evaluate(()=>{window.__archiveWrite=archiveWrite;archiveWrite=async()=>{throw Error('injected archive quota')};return localStorage.getItem('cert-studio-v1')});
 await page.getByRole('button',{name:'완료 · 결과 보기',exact:true}).click();await page.waitForFunction(()=>!archiveBusy&&archiveError.includes('injected archive quota'));assert.equal(await page.evaluate(()=>localStorage.getItem('cert-studio-v1')),before);assert.equal(await page.evaluate(()=>state.practiceV59.active.id),81);
 await page.evaluate(()=>{archiveWrite=window.__archiveWrite});await page.getByRole('button',{name:'완료 · 결과 보기',exact:true}).click();await page.waitForFunction(()=>!archiveBusy&&!state.practiceV59.active);
 let actual=await page.evaluate(async()=>({rows:await archiveReadAll(),archived:state.practiceV59.archived,retained:state.practiceV59.history.length,seq:state.practiceV59.seq}));assert.equal(actual.rows.length,1);assert.equal(actual.rows[0].raw,seeded.first);assert.deepEqual([actual.archived,actual.retained,actual.seq],[1,80,81]);
 const count=await page.evaluate(async()=>{const rows=await archiveReadAll();return importPracticeArchive({format:ARCHIVE_FORMAT,entries:rows.map(r=>({key:r.key,raw:r.raw}))})});assert.equal(count,0);
 await page.reload();await page.evaluate(()=>openPracticeArchive());await page.getByText('기기 장기 보관 원문 1개',{exact:true}).waitFor();assert.equal(await page.evaluate(async()=> (await archiveReadAll())[0].raw),seeded.first);assert.equal(await page.evaluate(()=>state.practiceV59.history.at(-1).id),81);
 // Actual cross-device restore with a clean browser context, not the source storage.
 const snapshot=await page.evaluate(async()=>{const x=await portableSnapshot(),code='b'.repeat(64);return csOpen(code,{revision:1,...await csSeal(code,x)})});assert.equal(snapshot.format,'cert-studio-backup-v3');assert.equal(snapshot.archive.entries.length,1);assert.equal(snapshot.archive.entries[0].raw,seeded.first);
 server=await launch(ROOT,port);const otherContext=await browser.newContext();
 try{
  let dest=await otherContext.newPage();dest=await controlled(dest,base);dest.on('dialog',d=>d.accept());
  const local=await dest.evaluate(async()=>{const v=P59.fresh(),now=Date.now()-5000,s=P59.makeSession(v,'fire-core','필기','hypothesis',null,19,now);v.seq=s.id;v.active=s;let q=P59.task(s.tasks[0]),a=s.answers[0];a.initial='기존 기기 가설';P59.sealHypothesis(q,a);a.value='기존 기기 결론';a.locked=true;P59.finish(v,now+1);const entry=(await archiveEntries(v.history))[0];await archiveWrite([entry]);return entry});
  const rejected=await dest.evaluate(async x=>{const raw=localStorage.getItem('cert-studio-v1'),write=archiveWrite;archiveWrite=async()=>{throw Error('injected archive import failure')};const result=await restoreBackup(x);archiveWrite=write;return {result,unchanged:localStorage.getItem('cert-studio-v1')===raw}},snapshot);assert.deepEqual(rejected,{result:false,unchanged:true});
  const bad=JSON.parse(JSON.stringify(snapshot));bad.archive.entries[0].raw+=' ';assert.equal(await dest.evaluate(x=>restoreBackup(x),bad),false);
  assert.equal(await dest.evaluate(x=>restoreBackup(x),snapshot),true);
  let d=await dest.evaluate(async()=>({id:state.practiceV59.history.at(-1).id,rows:await archiveReadAll()}));assert.equal(d.id,81);assert.equal(d.rows.length,2);assert.ok(d.rows.some(x=>x.key===local.key));assert.ok(d.rows.some(x=>x.raw===snapshot.archive.entries[0].raw));
  const merged=await dest.evaluate(async x=>{const now=await portableSnapshot();return mergeArchiveForUpload({...now,archive:{format:ARCHIVE_FORMAT,entries:[]}},x)},snapshot);assert.ok(merged.archive.entries.some(e=>e.raw===snapshot.archive.entries[0].raw));
  const guarded=await dest.evaluate(async x=>{try{await mergeArchiveForUpload({...x,elec:null},{...x,elec:{done:[1,2]}});return false}catch(e){return e.message.includes('서버에 보존된 전기 필기 기록')}},snapshot);assert.equal(guarded,true);
  // Verify the actual restore entry point uses encrypted v3 and records the revision.
  const restored=await dest.evaluate(async x=>{const code='b'.repeat(64),box=await csSeal(code,x),request=certSyncRequest;certSyncRequest=async()=>({revision:5,...box});try{return await loadCertSync(code)}finally{certSyncRequest=request}},snapshot);assert.equal(restored,true);
  assert.equal(await dest.evaluate(()=>JSON.parse(localStorage.getItem('cert-studio-v1-sync')).rev),5);
  await dest.reload();assert.equal(await dest.evaluate(async()=> (await archiveReadAll()).length),2);
  const fresh=await otherContext.newPage();await fresh.goto(base+'/cert/');await electricFixture(fresh);const electric=await fresh.evaluate(()=>readElec());assert.deepEqual(electric.done,[1,2]);await fresh.close();
  const clean=await browser.newContext();
  try{let p=await clean.newPage();p=await controlled(p,base);p.on('dialog',d=>d.accept());assert.equal(await p.evaluate(()=>localStorage.getItem('electric30-v1')),null);assert.equal(await p.evaluate(x=>restoreBackup(x),{...snapshot,elec:electric}),true);assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('electric30-v1')).done),[1,2]);assert.equal(await p.evaluate(async()=> (await archiveReadAll()).length),1)}finally{await clean.close()}
 }finally{await otherContext.close()}

 }finally{await context?.close();await browser?.close();await stop(server)}
});

for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' v5.38 targeted practice: offline schematic and numeric resume',{timeout:90000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{
  server=await launch(ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext();let page=await context.newPage();page=await controlled(page,base);
  await page.evaluate(()=>openPracticeHub('fire-core','drill'));await page.getByRole('button',{name:'복합 상황 1문제',exact:true}).last().click();
  await page.locator('.exam-diagram').waitFor();await page.locator('#practiceText').fill('오프라인에서 이어 쓸 답안');const initial=await page.evaluate(()=>JSON.stringify(practiceData().active.tasks));
  assert.equal(await page.getByText('모형 답안:',{exact:false}).count(),0);if(name==='Chromium')await context.setOffline(true);
  await stop(server);server=null;await assert.rejects(fetch(base+'/cert/'));
  await page.reload();await page.evaluate(()=>openPracticeActive());
  assert.equal(await page.locator('#practiceText').inputValue(),'오프라인에서 이어 쓸 답안');assert.equal(await page.evaluate(()=>JSON.stringify(practiceData().active.tasks)),initial);
  await page.getByRole('button',{name:'답안 제출 · 해설 보기',exact:true}).click();await page.getByRole('button',{name:'완료 · 결과 보기',exact:true}).click();await page.locator('.exam-diagram').waitFor();
  await page.evaluate(()=>practiceExamStart('fire-core','실기','calc'));const x=await page.evaluate(()=>{const {q}=practiceCurrent();return {id:q.id,key:q.fields[0].key,value:q.fields[0].value,unit:q.fields[0].unit}});
  assert.match(x.id,/^nx-/);await page.locator('#pr-'+x.key).fill(x.value.toFixed(2)+' '+x.unit);await page.reload();await page.evaluate(()=>openPracticeActive());assert.equal(await page.locator('#pr-'+x.key).inputValue(),x.value.toFixed(2)+' '+x.unit);assert.equal(await page.evaluate(()=>practiceCurrent().q.id),x.id);
 }finally{await context?.close();await browser?.close();await stop(server)}
});

for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' v5.39 targeted relearning: evidence, offline draft and exact seed recovery',{timeout:90000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{
  server=await launch(ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext();let page=await context.newPage();page=await controlled(page,base);
  await page.evaluate(()=>{practiceStart('elec-practical','실기','calc','ep01');const n=practiceData().active.tasks.length;for(let i=0;i<n;i++){const q=practiceCurrent().q;for(const f of q.fields)practiceInput(f.key,f.value.toFixed(2));practiceLock();practiceMove(1)}});
  await page.locator('.root-review').waitFor();assert.match(await page.locator('.root-review').innerText(),/단위 누락/);
  const before=await page.evaluate(()=>JSON.stringify(state.units));await page.locator('.root-review').getByRole('button',{name:/새 수치·관련 계산/}).click();
  const x=await page.evaluate(()=>{const {q,s}=practiceCurrent();return {key:q.fields[0].key,value:q.fields[0].value.toFixed(2)+' '+q.fields[0].unit,tasks:JSON.stringify(s.tasks)}});
  await page.locator('#pr-'+x.key).fill(x.value);if(name==='Chromium')await context.setOffline(true);
  await stop(server);server=null;await assert.rejects(fetch(base+'/cert/'));
  await page.reload();await page.evaluate(()=>openPracticeActive());
  assert.equal(await page.locator('#pr-'+x.key).inputValue(),x.value);assert.equal(await page.evaluate(()=>JSON.stringify(practiceData().active.tasks)),x.tasks);assert.equal(await page.evaluate(()=>JSON.stringify(state.units)),before);
 }finally{await context?.close();await browser?.close();await stop(server)}
});

for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' v5.40: mobile first-screen navigation and saved stage resume',{timeout:120000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{
  server=await launch(ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});let page=await context.newPage();page=await controlled(page,base);
  assert.ok(await page.evaluate(()=>document.querySelector('.dash-next').compareDocumentPosition(document.querySelector('.dash-activity'))&Node.DOCUMENT_POSITION_FOLLOWING));
  await page.evaluate(()=>openElectric('start'));const f=page.frameLocator('#electricFrame'),advance=f.getByRole('button',{name:'풀이 단계로 이동',exact:true});await advance.waitFor();
  const frame=page.frames().find(x=>x.url().includes('/cert/electric.html'));assert.ok(frame);
  const before=await frame.evaluate(()=>{const x=CertElectric.state(),g=x.guides[x.day];return {index:g.index,phase:g.phase,mastery:JSON.stringify(x.mastery),history:JSON.stringify(x.history),done:JSON.stringify(x.done)}});
  assert.equal(before.phase,0);assert.ok(await advance.evaluate(e=>e.getBoundingClientRect().top<550));await advance.click();
  const stage=f.getByRole('button',{name:'도움받는 확인 단계로 이동',exact:true});await stage.waitFor();
  const after=await frame.evaluate(()=>{const x=CertElectric.state(),g=x.guides[x.day];return {index:g.index,phase:g.phase,mastery:JSON.stringify(x.mastery),history:JSON.stringify(x.history),done:JSON.stringify(x.done)}});
  assert.deepEqual(after,{...before,phase:1});const raw=await frame.evaluate(()=>localStorage.getItem('electric30-v1'));
  await page.evaluate(()=>openView('today'));assert.equal(await page.evaluate(()=>localStorage.getItem('electric30-v1')),raw);
  if(name==='Chromium')await context.setOffline(true);await stop(server);server=null;await page.reload();await page.evaluate(()=>launchAssistant());await stage.waitFor();
  await stage.click();await f.getByText('03 · 도움받아 확인',{exact:true}).waitFor();assert.equal(await f.getByRole('button',{name:'독립 문제 단계로 이동',exact:true}).count(),0);
  await page.evaluate(()=>startUnit('ep01',false,'full'));const action=page.getByRole('button',{name:'확인 문제 단계로 이동',exact:true});await action.waitFor();assert.ok(await action.evaluate(e=>e.getBoundingClientRect().top<550));
  const old=await page.evaluate(()=>JSON.stringify(state.units));await action.click();assert.equal(await page.evaluate(()=>state.session.phase),'quiz');assert.equal(await page.evaluate(()=>JSON.stringify(state.units)),old);
  const saved=await page.evaluate(()=>localStorage.getItem('cert-studio-v1'));await page.getByRole('button',{name:'오늘의 학습으로 돌아가기',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('cert-studio-v1')),saved);await page.evaluate(()=>launchAssistant());assert.equal(await page.evaluate(()=>state.session.uid),'ep01');assert.equal(await page.evaluate(()=>state.session.phase),'quiz');
 }finally{await context?.close();await browser?.close();await stop(server)}
});

for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]])test(name+' v5.45 candidate: quality evidence and offline resume',{timeout:90000},async()=>{
 const port=await freePort(),base='http://127.0.0.1:'+port;let server,browser,context;
 try{
  server=await launch(ROOT,port);browser=await engine.launch({headless:true});context=await browser.newContext();let page=await context.newPage();page=await controlled(page,base);
  await page.evaluate(()=>openView('library'));await page.locator('.quality-scope').waitFor();assert.match(await page.locator('.quality-scope').innerText(),/원문 미확보/);
  await page.evaluate(()=>startUnit('ep01',false,'full'));const raw=await page.evaluate(()=>localStorage.getItem('cert-studio-v1'));
  if(name==='Chromium')await context.setOffline(true);await stop(server);server=null;await page.reload();
  const result=await page.evaluate(()=>({quality:!!window.CERT_QUALITY_V545,source:sourceAuditPanel().includes('공식 범위 충족률은 미산정'),evidence:qualityEvidencePanel().includes('답안 근거가 아직 없습니다'),same:localStorage.getItem('cert-studio-v1')}));
  assert.equal(result.quality,true);assert.equal(result.source,true);assert.equal(result.evidence,true);assert.equal(result.same,raw);
  await page.evaluate(()=>launchAssistant());assert.equal(await page.evaluate(()=>state.session.uid),'ep01');assert.equal(await page.evaluate(()=>state.session.phase),'read');
 }finally{await context?.close();await browser?.close();await stop(server)}
});
