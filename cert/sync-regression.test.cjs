// Real HTTP router + browser-compatible Web Crypto, isolated temporary storage.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),express=require('express'),{webcrypto}=require('node:crypto');
const {createRouter}=require('../.cert-sync');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const code='a'.repeat(64),other='b'.repeat(64);
function cryptoAPI(){const src=read('cert/app.js'),start=src.indexOf('const csHex='),end=src.indexOf('function scheduleCertSync()',start);assert.ok(start>0&&end>start);return new Function('crypto','CERT_SYNC_LIMIT',src.slice(start,end)+'\nreturn {csAuth,csSeal,csOpen};')(webcrypto,1400000)}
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
