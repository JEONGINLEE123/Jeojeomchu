/* Real browser + real service workers, with an isolated static HTTP harness.
 * The harness maps the real /cert/electric.html route and release headers but is not Express.
 * Default both engines on CI; local override MOCK_BROWSER=chromium and MOCK_CHROMIUM_EXECUTABLE.
 */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium,webkit}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),RELEASE='v545-20261208',PREFIX='jeojeomchu-mock-v555-attempt:';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function startServer(){return new Promise(resolve=>{
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1'),p=url.pathname;if(url.searchParams.has('release')&&url.searchParams.get('release')!==RELEASE){res.writeHead(409);res.end();return}
  let rel=p==='/cert/'?'cert/index.html':p==='/cert/electric.html'?'elec/index.html':p.slice(1),file=path.resolve(ROOT,rel);
  if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','X-Study-Release':RELEASE,'Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);
 });
 server.listen(0,'127.0.0.1',()=>resolve({server,base:'http://127.0.0.1:'+server.address().port}));
 })}
const stop=server=>new Promise(r=>{server.close(r);server.closeAllConnections?.()});
const record=page=>page.evaluate(prefix=>{const id=location.hash.slice('#attempt-'.length);return JSON.parse(localStorage.getItem(prefix+id))},PREFIX);
const timeText=async page=>{let [m,s]=(await page.locator('#mock-timer').innerText()).split(':').map(Number);return m*60+s};
const oldRaw=page=>page.evaluate(()=>Object.fromEntries(['cert-studio-v1','electric30-v1','electric30-recovery-before','cert-studio-v1-restore-journal'].map(k=>[k,localStorage.getItem(k)])));
const engineNames=process.env.MOCK_BROWSER?[process.env.MOCK_BROWSER]:['chromium','webkit'];
for(const name of engineNames)test(name+' real mock offline close/reopen, scores, links and record protection',{timeout:120000},async()=>{
 const engine={chromium,webkit}[name];assert(engine,'unknown browser');
 const opts=name==='chromium'&&process.env.MOCK_CHROMIUM_EXECUTABLE?{executablePath:process.env.MOCK_CHROMIUM_EXECUTABLE,args:['--no-sandbox']}:{};
 const browser=await engine.launch(opts);let {server,base}=await startServer();const context=await browser.newContext();let page=await context.newPage(),keep=await context.newPage();
 const errors=[];const diagnose=p=>p.on('pageerror',e=>errors.push(e.message));diagnose(page);
 try{
  await page.goto(base+'/cert/');await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated');
  await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/cert/service-worker.js'));
  // Seed a valid legacy cert state and a legacy electric fixture with actual day-2 completion.
  await page.evaluate(()=>{const d=nowDay();state.units.ep01={mastered:true,attempts:1,reviews:[],firstDate:d,lastDate:d,due:d,correct:2};state.study[d]=38;if(!save())throw Error('cert fixture failed');openElectric('resume')});
  const frame=page.frameLocator('#electricFrame');await frame.locator('body').waitFor();let f;for(let i=0;i<100;i++){f=page.frames().find(x=>x.url().includes('/cert/electric.html'));if(f)break;await sleep(100)}assert(f);await f.waitForFunction(()=>!!window.CertElectric);
  await f.evaluate(()=>{const z=CertElectric.state(),d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');z.day=2;z.done=[1,2];z.lastCompletedDate=date;z.guides={};for(let n=1;n<=2;n++){let steps=makeSteps(n);z.guides[n]={day:n,curriculum:4,steps,index:steps.length,phase:0,results:[],used:[],completed:date,courseAnswer:null,courseReveal:false}}z.mastery=Object.fromEntries(Array.from({length:7},(_,i)=>[i,{pct:100,at:Date.now(),attempt:1}]));z.session=null;z.pastOffline={version:1,results:{},drafts:{}};if(!CertElectric.validate(z))throw Error('invalid electric fixture');localStorage.setItem('electric30-v1',JSON.stringify(z));if(!CertElectric.reloadCommitted())throw Error('electric reload failed')});
  await page.evaluate(()=>openView('reviews'));const before=await oldRaw(page);assert(before['cert-studio-v1']&&before['electric30-v1']);
  await page.getByRole('link',{name:'모의시험 시작·재개'}).click();
  await page.getByText('오프라인 시험 자료 준비 완료',{exact:true}).waitFor();await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/cert/mock-service-worker.js'));
  await page.getByRole('button',{name:'필기 시작',exact:true}).click();
  await page.locator('.choices button').nth(0).click();await page.getByRole('button',{name:'다음',exact:true}).click();await page.locator('.choices button').nth(0).click();await page.getByRole('button',{name:'다음',exact:true}).click();
  const theory=await record(page),examUrl=page.url(),seconds=await timeText(page);assert.equal(theory.pos,2);assert.equal(theory.answers['m555-f1-01'],0);
  await page.close();await stop(server);server=null;await context.setOffline(true);await sleep(1200);
  page=await context.newPage();diagnose(page);await page.goto(examUrl);await page.getByRole('heading',{name:/가우스/}).waitFor();
  assert.equal((await record(page)).start,theory.start);assert((await timeText(page))<seconds);
  await page.getByRole('button',{name:'이전',exact:true}).click();assert.equal(await page.locator('.choices button').nth(0).getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'응답 지우기'}).click();assert.equal((await record(page)).answers['m555-f1-02'],undefined);
  await page.locator('.choices button').nth(0).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'시험 제출',exact:true}).click();
  await page.getByRole('heading',{name:/^1 \/ 100점/}).waitFor();await page.reload();await page.getByRole('heading',{name:/^1 \/ 100점/}).waitFor();
  await page.locator('#review-m555-f1-02 summary').click();await page.locator('#review-m555-f1-02').getByRole('button',{name:'보완 확인 표시'}).click();
  assert.equal((await record(page)).reviewed['m555-f1-02'],true);
  await page.locator('#review-m555-f1-02').getByRole('link',{name:'필기 단원 16 교재 읽기'}).click();
  await page.getByText('모의시험 보완 자료 · 정규 학습 기록에는 반영되지 않습니다.',{exact:true}).waitFor();
  assert.equal(await page.locator('h1').innerText(),await page.evaluate(()=>CERT_ELECTRIC.units.find(u=>u.id===16).title));assert.deepEqual(await oldRaw(page),before);
  await page.getByRole('link',{name:'모의시험 오답 기록으로 돌아가기'}).click();await page.getByRole('heading',{name:'제출 시험의 오답·보완 기록'}).waitFor();
  await page.getByRole('button',{name:'시험 선택',exact:true}).click();await page.getByRole('button',{name:'실기 시작',exact:true}).click();
  await page.getByRole('textbox',{name:'실기 답안'}).fill('P=36 kW\nQ=18 kvar');await page.getByRole('button',{name:'다음',exact:true}).click();
  const prac=await record(page);await page.reload();assert.equal((await record(page)).pos,1);
  await page.getByRole('button',{name:'이전',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'실기 답안'}).inputValue(),'P=36 kW\nQ=18 kvar');
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'시험 제출',exact:true}).click();
  await page.locator('#review-m555-p01 summary').click();await page.getByLabel('1번 채점 기준 1',{exact:true}).selectOption('0');await page.getByLabel('1번 채점 기준 2',{exact:true}).selectOption('2');
  await page.reload();assert.match(await page.locator('#mock-self-score').innerText(),/검토 2\/37개 기준 · 현재 합계 2점/);
  await page.locator('#review-m555-p01 summary').click();assert.equal(await page.getByLabel('1번 채점 기준 1',{exact:true}).inputValue(),'0');
  await page.locator('#review-m555-p01').getByRole('link',{name:'실기 단원 ep01 교재 읽기'}).click();
  await page.getByRole('heading',{name:'필답형 답안과 전력 단위'}).waitFor();assert.deepEqual(await oldRaw(page),before);
  await page.getByRole('link',{name:'모의시험 오답 기록으로 돌아가기'}).click();await page.getByRole('heading',{name:'제출 시험의 오답·보완 기록'}).waitFor();
  await page.getByRole('button',{name:'시험 선택',exact:true}).click();await page.getByRole('button',{name:'필기 시작',exact:true}).click();
  const another=await record(page);assert.notEqual(another.id,theory.id);
  await page.evaluate(({prefix,id})=>{const key=prefix+id,a=JSON.parse(localStorage.getItem(key));a.start=Date.now()-9000001;a.lastSeen=a.start;localStorage.setItem(key,JSON.stringify(a))},{prefix:PREFIX,id:another.id});
  await page.reload();await page.getByText(/제한시간 만료로 자동 제출/).waitFor();assert.equal((await record(page)).reason,'timeout');
  assert.equal(await page.evaluate(({prefix,id})=>JSON.parse(localStorage.getItem(prefix+id)).answers['m555-p01'],{prefix:PREFIX,id:prac.id}),'P=36 kW\nQ=18 kvar');
  assert.deepEqual(await oldRaw(page),before);
  assert.deepEqual(errors,[]);
 }finally{await context.close();await browser.close();if(server)await stop(server)}
});
for(const name of engineNames)test(name+' storage fault, stale tab, corrupt attempt and active legacy session guard',{timeout:90000},async()=>{
 const engine={chromium,webkit}[name],opts=name==='chromium'&&process.env.MOCK_CHROMIUM_EXECUTABLE?{executablePath:process.env.MOCK_CHROMIUM_EXECUTABLE,args:['--no-sandbox']}:{};
 const browser=await engine.launch(opts),{server,base}=await startServer(),context=await browser.newContext();const first=await context.newPage();
 try{
  await first.goto(base+'/cert/mock-v555.html');await first.getByText('오프라인 시험 자료 준비 완료',{exact:true}).waitFor();await first.getByRole('button',{name:'필기 시작',exact:true}).click();
  const a=await record(first),second=await context.newPage();await second.goto(first.url());
  await first.locator('.choices button').nth(1).click();
  await second.getByText(/다른 화면에서 시험 기록이 변경/).waitFor();assert.equal(await second.locator('#root').evaluate(n=>n.inert),true);
  assert.equal((await record(first)).answers['m555-f1-01'],1);await second.close();
  await first.evaluate(prefix=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith(prefix))throw new DOMException('quota','QuotaExceededError');return window.originalSet.call(this,k,v)}},PREFIX);
  await first.locator('.choices button').nth(2).click();await first.getByText(/자동 저장 실패/).waitFor();assert.equal((await record(first)).answers['m555-f1-01'],1);
  await first.evaluate(()=>{Storage.prototype.setItem=window.originalSet});await first.getByRole('button',{name:'저장 다시 시도'}).click();assert.equal((await record(first)).answers['m555-f1-01'],2);
  await first.getByRole('button',{name:'저장하고 시험 선택'}).click();
  await first.evaluate(prefix=>localStorage.setItem(prefix+'f'.repeat(32),'broken'),PREFIX);await first.reload();await first.getByText(/읽을 수 없는 시험 기록 1개/).waitFor();
  assert.equal(await first.evaluate(prefix=>localStorage.getItem(prefix+'f'.repeat(32)),PREFIX),'broken');
  await first.goto(base+'/cert/');await first.evaluate(()=>{const x={v:1,day:2,done:[1,2],history:[],records:{},session:{exam:true}};localStorage.setItem('electric30-v1',JSON.stringify(x));startUnit('ep01')});
  const before=await oldRaw(first);await first.goto(base+'/cert/mock-v555.html');await first.goto(base+'/cert/#mock-reference-theory-16');await first.getByRole('heading',{name:'진행 중인 필기 평가 보호'}).waitFor();assert.deepEqual(await oldRaw(first),before);
  // A hash-only navigation does not load a new document; navigate via the actual mock page.
  await first.goto(base+'/cert/mock-v555.html');await first.goto(base+'/cert/#mock-reference-practical-ep01');await first.getByText(/진행 중이거나 중단된 해당 수업/).waitFor();assert.deepEqual(await oldRaw(first),before);
 }finally{await context.close();await browser.close();await stop(server)}
});
