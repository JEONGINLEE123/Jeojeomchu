/* Narrow candidate-only scope: /cert/mock-v555.html. Never touches cert-studio caches. */
'use strict';
const CACHE='jeojeomchu-mock-v556-1';
const DIGESTS=Object.freeze({
 "/cert/mock-v555.html": "bbb009846020f71269c653d17bcad1d19a339c466919bed17fbbfc94cb028c57",
 "/cert/mock-theory-v555.js": "37bb6d7b8a44794acf223d68956bb1e235fbac69215c594c1526b955e01c931e",
 "/cert/mock-practical-v555.js": "68c4a8803abab6ab46662bdcc1278daa423669da18f26a854fb7766afeb76b49",
 "/cert/mock-engine-v555.js": "023806b783a1f8fc0b2b8535bf969d7b1bfba195c93d064d6be07c376453679c",
 "/cert/mock-session-v556.js": "6268f91895f20031585190bc5e8d00a120a8ecf9a893509cf63f22b942326eec",
 "/cert/mock-ui-v556.js": "2edbfe4459415825e784e9a81d3dc38d194cfff3974b35a314e9f1e20e8ba5d8"
});
const PATHS=Object.keys(DIGESTS),key=p=>new URL(p,self.location.origin).href;
async function valid(p,r){
 if(!r?.ok||r.redirected||r.url!==key(p))return false;
 const type=r.headers.get('content-type')||'';
 if(p.endsWith('.html')?!/^text\/html(?:;|$)/i.test(type):!/^(?:application|text)\/(?:javascript|ecmascript)(?:;|$)/i.test(type))return false;
 const bytes=await r.clone().arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 return hash===DIGESTS[p];
}
async function fresh(p){
 const r=await fetch(key(p),{cache:'no-store',credentials:'same-origin'});
 if(!await valid(p,r))throw Error('Invalid mock asset: '+p);
 return r;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const assets=await Promise.all(PATHS.map(async p=>[p,await fresh(p)]));
 const cache=await caches.open(CACHE);
 try{for(const [p,r] of assets)await cache.put(key(p),r);for(const p of PATHS)if(!await valid(p,await cache.match(key(p))))throw Error('Incomplete mock cache: '+p);}
 catch(e){await caches.delete(CACHE);throw e}
})()));
// Claim only the explicit narrow scope, after the entire form is cached.
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data?.type==='MOCK_READY')e.waitUntil((async()=>{const c=await caches.open(CACHE);const ok=(await Promise.all(PATHS.map(async p=>valid(p,await c.match(key(p)))))).every(Boolean);e.ports?.[0]?.postMessage({ready:ok,release:'v556-1'})})())});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||u.search||!PATHS.includes(u.pathname))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE),r=await c.match(key(u.pathname));if(await valid(u.pathname,r))return r;
 // Repair only exact digest-matching bytes, never mix newer questions/scripts.
 try{const repaired=await fresh(u.pathname);await c.put(key(u.pathname),repaired.clone());return repaired}catch{}
 return new Response('모의시험 오프라인 자료가 누락됐습니다. 온라인에서 모의시험 자료를 다시 준비하세요. 저장 답안은 유지됩니다.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 })());
});
