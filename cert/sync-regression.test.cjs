// Real HTTP router + browser-compatible Web Crypto, isolated temporary storage.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),express=require('express'),{webcrypto}=require('node:crypto');
const {createRouter}=require('../.cert-sync');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const code='a'.repeat(64),other='b'.repeat(64);
function cryptoAPI(){const src=read('cert/app.js'),start=src.indexOf('const CERT_SYNC_EXPANDED_LIMIT='),end=src.indexOf('function scheduleCertSync()',start);assert.ok(start>0&&end>start);return new Function('crypto','CERT_SYNC_LIMIT',src.slice(start,end)+'\nreturn {csAuth,csSeal,csOpen};')(webcrypto,1400000)}
test('X01 application crypto: round trip, wrong key and tamper rejection',async()=>{
 const a=cryptoAPI(),payload={format:'cert-studio-backup-v2',cert:{session:{uid:'ep01',draft:'진도 보존'}},elec:{done:[1,2]}};
 const box=await a.csSeal(code,payload),box2=await a.csSeal(code,payload);assert.notEqual(box.iv,box2.iv);assert.notEqual(box.body,box2.body);
 assert.deepEqual(await a.csOpen(code,{revision:1,...box}),payload);
 await assert.rejects(a.csOpen(other,{revision:1,...box}));
 const bytes=Buffer.from(box.body,'base64');bytes[0]^=1;await assert.rejects(a.csOpen(code,{revision:1,iv:box.iv,body:bytes.toString('base64')}));
 assert.notEqual(await a.csAuth(code),code);assert.notEqual(await a.csAuth(code),await a.csAuth(other))
});
test('X02 actual encrypted router: authentication, CAS conflict, isolation, no plaintext',async()=>{
 const mount=fs.mkdtempSync(path.join(os.tmpdir(),'cert-sync-')),app=express();app.use('/cert/api/sync',createRouter(mount));const server=app.listen(0,'127.0.0.1');
 try{await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/cert/api/sync',a=cryptoAPI(),token=await a.csAuth(code);
 const req=(method,body,auth=token)=>fetch(base,{method,headers:{Authorization:'Bearer '+auth,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const payload={format:'cert-studio-backup-v2',cert:{secret:'private answer'},elec:{done:[1,2]}},box=await a.csSeal(code,payload);
 assert.equal((await req('GET',null,'invalid')).status,401);assert.equal((await req('GET')).status,404);
 let r=await req('PUT',{revision:0,...box});assert.equal(r.status,200);assert.equal((await r.json()).revision,1);
 const outcomes=await Promise.all([req('PUT',{revision:1,...box}),req('PUT',{revision:1,...box})]);assert.deepEqual(outcomes.map(x=>x.status).sort(),[200,409]);
 r=await req('GET');assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);let remote=await r.json();assert.equal(remote.revision,2);assert.deepEqual(await a.csOpen(code,remote),payload);
 assert.equal((await req('GET',null,await a.csAuth(other))).status,404);
 const disk=fs.readdirSync(path.join(mount,'.cert-sync'));assert.equal(disk.length,1);const raw=fs.readFileSync(path.join(mount,'.cert-sync',disk[0]),'utf8');assert.doesNotMatch(raw,/private answer|secret|ep01/);
 assert.equal((await req('PUT',{revision:2,iv:'invalid',body:'invalid'})).status,400);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(mount,{recursive:true,force:true})}
});
test('X03 absent volume fails closed',async()=>{const mount=path.join(os.tmpdir(),'nonexistent-cert-volume-'+process.pid),app=express();app.use(createRouter(mount));const server=app.listen(0,'127.0.0.1');try{await new Promise(r=>server.once('listening',r));let r=await fetch('http://127.0.0.1:'+server.address().port,{headers:{Authorization:'Bearer '+await cryptoAPI().csAuth(code)}});assert.equal(r.status,503)}finally{await new Promise(r=>server.close(r))}});


test('v5.33: compressed encrypted five-year-scale snapshot roundtrip, legacy reader compatibility and expanded-size cap',async()=>{
 const a=cryptoAPI(),payload={format:'cert-studio-backup-v2',cert:{learningLog:Array.from({length:1826},(_,i)=>({id:i,draft:'장기 학습 기록 '.repeat(80),pass:true}))},elec:{history:Array.from({length:18260},(_,i)=>({id:i%51,ok:i%5!==0,at:Date.UTC(2027,0,1)+i*1000}))}};
 const bytes=Buffer.byteLength(JSON.stringify(payload));assert.ok(bytes>1400000&&bytes<8000000);const box=await a.csSeal(code,payload);assert.ok(box.body.length<2000000);assert.deepEqual(await a.csOpen(code,{revision:3,...box}),payload);await assert.rejects(a.csOpen(other,{revision:3,...box}));
 const bad=Buffer.from(box.body,'base64');bad[bad.length-1]^=1;await assert.rejects(a.csOpen(code,{revision:3,iv:box.iv,body:bad.toString('base64')}));await assert.rejects(a.csSeal(code,{text:'x'.repeat(8000001)}),/원문 용량 한도/);
 console.log('v5.33 compressed encrypted fixture',JSON.stringify({originalBytes:bytes,ciphertextBase64Chars:box.body.length}));
});


test('v5.35: authenticated backup v3, HTTP migration, and old-client downgrade rejection',async()=>{
 const mount=fs.mkdtempSync(path.join(os.tmpdir(),'cert-v535-sync-')),app=express();app.use(createRouter(mount));const server=app.listen(0,'127.0.0.1');
 try{await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port,a=cryptoAPI(),token=await a.csAuth(code),req=(method,body)=>fetch(base,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const legacy={format:'cert-studio-backup-v2',cert:{current:'old'},elec:null},v3={format:'cert-studio-backup-v3',cert:{current:'new'},elec:null,archive:{format:'cert-practice-archive-v1',entries:[{key:'x',raw:'private old answer'}]}};
  const old=await a.csSeal(code,legacy),box=await a.csSeal(code,v3);assert.equal(old.formatVersion,undefined);assert.equal(box.formatVersion,3);assert.deepEqual(await a.csOpen(code,{revision:1,...box}),v3);await assert.rejects(a.csOpen(code,{revision:1,iv:box.iv,body:box.body}));await assert.rejects(a.csOpen(code,{revision:1,...old,formatVersion:3}));
  assert.equal((await req('PUT',{revision:0,...old})).status,200);let r=await req('PUT',{revision:1,...box});assert.equal(r.status,200);assert.deepEqual(await r.json(),{revision:2,formatVersion:3});
  assert.equal((await req('PUT',{revision:2,...old})).status,409);assert.equal((await req('PUT',{revision:1,...box})).status,409);r=await req('GET');const saved=await r.json();assert.equal(saved.revision,2);assert.deepEqual(await a.csOpen(code,saved),v3);assert.doesNotMatch(JSON.stringify(saved),/private old answer/);
  r=await req('PUT',{revision:2,...await a.csSeal(code,v3)});assert.equal(r.status,200);assert.equal((await r.json()).revision,3);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(mount,{recursive:true,force:true})}
});
