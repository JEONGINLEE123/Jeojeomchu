/* VM execution of the exact worker and browser UI with explicit fake APIs.
 * These tests do not substitute for actual browser SW lifecycle / iPhone testing. */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..','cert',p),'utf8');
const ORIGIN='https://fixture.invalid';
function fakeWorker({bad=null,failWrite=null}={}){
 const listeners=new Map(),maps=new Map([['cert-studio-old',new Map([['legacy','preserve']])]]),requests=[];
 let online=true,badPath=bad;
 const clone=r=>{const c=r.clone();Object.defineProperty(c,'url',{value:r.url});return c};
 const fakeResponse=(p,text)=>{const r=new Response(text,{headers:{'content-type':p.endsWith('.html')?'text/html; charset=utf-8':'application/javascript'}});Object.defineProperty(r,'url',{value:ORIGIN+p});return r};
 const ctx=vm.createContext({URL,Response,crypto:webcrypto,Uint8Array,caches:{
  async open(name){if(!maps.has(name))maps.set(name,new Map());let m=maps.get(name);return {async put(k,r){if(failWrite&&k.endsWith(failWrite))throw Error('quota');m.set(k,clone(r))},async match(k){return m.has(k)?clone(m.get(k)):undefined}}},
  async delete(k){return maps.delete(k)}
 },fetch:async url=>{requests.push(url);if(!online)throw Error('offline');const p=new URL(url).pathname;return fakeResponse(p,read(p.slice('/cert/'.length))+(p===badPath?'tampered':''))},
 self:{location:{origin:ORIGIN},clients:{claim:()=>Promise.resolve()},addEventListener:(n,f)=>listeners.set(n,f)}});
 vm.runInContext(read('mock-service-worker.js'),ctx);
 const run=(name,args={})=>{let promise;listeners.get(name)({...args,waitUntil:p=>{promise=p},respondWith:p=>{promise=p}});return promise};
 return {run,maps,requests,offline:()=>{online=false},online:()=>{online=true},tamper:p=>{badPath=p}};
}
test('worker installs complete hashed assets, serves offline and repairs only matching bytes',async()=>{
 const sw=fakeWorker();await sw.run('install');await sw.run('activate');const c=sw.maps.get('jeojeomchu-mock-v556-1');assert.equal(c.size,6);assert.equal(sw.maps.get('cert-studio-old').get('legacy'),'preserve');
 let reply;await sw.run('message',{data:{type:'MOCK_READY'},ports:[{postMessage:x=>{reply=x}}]});assert.equal(reply.ready,true);
 sw.offline();const n=sw.requests.length;const response=await sw.run('fetch',{request:{method:'GET',url:ORIGIN+'/cert/mock-v555.html'}});assert.equal(response.status,200);assert.equal(await response.text(),read('mock-v555.html'));assert.equal(sw.requests.length,n);
 assert.equal(sw.run('fetch',{request:{method:'GET',url:ORIGIN+'/cert/app.js'}}),undefined);assert.equal(sw.run('fetch',{request:{method:'POST',url:ORIGIN+'/cert/mock-v555.html'}}),undefined);
 const p='/cert/mock-engine-v555.js';c.delete(ORIGIN+p);assert.equal((await sw.run('fetch',{request:{method:'GET',url:ORIGIN+p}})).status,503);
 sw.online();sw.tamper(p);assert.equal((await sw.run('fetch',{request:{method:'GET',url:ORIGIN+p}})).status,503);assert(!c.has(ORIGIN+p));
 sw.tamper(null);assert.equal((await sw.run('fetch',{request:{method:'GET',url:ORIGIN+p}})).status,200);assert(c.has(ORIGIN+p));
});
test('worker rejects tampered form or interrupted precache without touching legacy cache',async()=>{
 for(const opts of [{bad:'/cert/mock-theory-v555.js'},{failWrite:'/cert/mock-ui-v556.js'}]){
  const sw=fakeWorker(opts);await assert.rejects(sw.run('install'));assert(!sw.maps.has('jeojeomchu-mock-v556-1'));assert.equal(sw.maps.get('cert-studio-old').get('legacy'),'preserve');
 }
});
class Node{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.handlers={};this.textContent='';this.value='';this.classList={toggle:()=>{}}}
 append(...nodes){this.children.push(...nodes)}prepend(...nodes){this.children.unshift(...nodes)}replaceChildren(...nodes){this.children=nodes}
 addEventListener(type,cb){this.handlers[type]=cb}setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]}
 click(){this.handlers.click?.()}fire(type){this.handlers[type]?.()}remove(){}
}
const all=n=>[n,...n.children.flatMap(all)],byText=(root,tag,text)=>all(root).find(n=>n.tagName===tag&&n.textContent===text);
function ui(storage,hash='',now=1760000000000){
 const body=new Node('body'),root=new Node('main'),status=new Node('div'),offline=new Node('p');root.id='root';status.id='save-status';offline.id='offline-status';body.append(root,status,offline);
 const loc={pathname:'/cert/mock-v555.html',hash};let handlers={},timers=new Map(),cnt=0;
 const DateStub=class extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return now}};
 const ctx=vm.createContext({window:{localStorage:storage,scrollTo(){},addEventListener:(k,h)=>{handlers[k]=h}},document:{body,createElement:t=>new Node(t),getElementById:id=>all(body).find(n=>n.id===id)||null,addEventListener(){}},history:{replaceState(_s,_t,u){loc.hash=u.slice(loc.pathname.length)}},location:loc,navigator:{},Date:DateStub,crypto:webcrypto,setInterval:f=>{timers.set(++cnt,f);return cnt},clearInterval:i=>timers.delete(i),setTimeout(){},confirm:()=>true,URL,Blob});
 for(const p of ['mock-theory-v555.js','mock-practical-v555.js','mock-engine-v555.js','mock-session-v556.js','mock-ui-v556.js'])vm.runInContext(read(p),ctx,{filename:p});
 return {root,status,loc,ctx,handlers,click:t=>{const b=byText(root,'BUTTON',t)||byText(status,'BUTTON',t);assert(b,'button '+t);b.click()},node:id=>all(root).find(n=>n.id===id),setTime:t=>{now=t;for(const f of [...timers.values()])f()}};
}
class Storage{
 constructor(){this.m=new Map([['electric30-v1','prior-e'],['cert-studio-v1','prior-c']]);this.fail=false}
 get length(){return this.m.size}key(i){return [...this.m.keys()][i]??null}getItem(k){return this.m.get(k)??null}setItem(k,v){if(this.fail)throw Error('quota');this.m.set(k,String(v))}
}
const raw=(u,s)=>JSON.parse(s.getItem('jeojeomchu-mock-v555-attempt:'+u.loc.hash.slice(9)));
test('exact UI event handlers save, reload, submit and preserve original records',()=>{
 const s=new Storage(),u=ui(s);u.click('필기 시작');const id=u.loc.hash;assert(id.startsWith('#attempt-'));
 const choices=all(u.root).find(n=>n.className==='choices');choices.children[0].click();assert.equal(raw(u,s).answers['m555-f1-01'],0);u.click('다음');
 let v=ui(s,id,1760000005000);assert.equal(raw(v,s).pos,1);assert.equal(v.node('mock-timer').textContent,'149:55');
 v.click('이전');assert.equal(all(v.root).find(n=>n.className==='choices').children[0].attrs['aria-pressed'],'true');v.click('시험 제출');
 assert(all(v.root).some(n=>n.textContent.startsWith('1 / 100점')));v=ui(s,id,1760000006000);assert(all(v.root).some(n=>n.textContent.startsWith('1 / 100점')));
 const detail=v.node('review-m555-f1-02');assert(all(detail).some(n=>n.href==='/cert/#mock-reference-theory-16'));byText(detail,'BUTTON','보완 확인 표시').click();assert.equal(raw(v,s).reviewed['m555-f1-02'],true);
 v.click('시험 선택으로');v.click('실기 시작');let t=all(v.root).find(n=>n.tagName==='TEXTAREA');t.value='식과 단위';t.fire('input');v.click('다음');const pHash=v.loc.hash;
 v=ui(s,pHash,1760000010000);v.click('이전');assert.equal(all(v.root).find(n=>n.tagName==='TEXTAREA').value,'식과 단위');v.click('시험 제출');
 let select=all(v.node('review-m555-p01')).find(n=>n.tagName==='SELECT');select.value='0';select.fire('change');assert.equal(raw(v,s).points['m555-p01:0'],0);
 assert.equal(s.getItem('electric30-v1'),'prior-e');assert.equal(s.getItem('cert-studio-v1'),'prior-c');
});
test('exact UI event handler freezes failed write, retry restores draft and expired attempt submits',()=>{
 const s=new Storage(),u=ui(s);u.click('필기 시작');const a=raw(u,s);s.fail=true;all(u.root).find(n=>n.className==='choices').children[1].click();assert.equal(u.root.inert,true);assert.deepEqual(raw(u,s).answers,{});
 s.fail=false;u.click('저장 다시 시도');assert.equal(raw(u,s).answers['m555-f1-01'],1);assert.equal(u.root.inert,false);
 const v=ui(s,u.loc.hash,a.start+9000001);assert.equal(raw(v,s).reason,'timeout');assert.equal(raw(v,s).submittedAt,a.start+9000000);
});
