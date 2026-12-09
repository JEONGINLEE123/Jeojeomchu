// v5.8: release-pinned, validated precache. No forced takeover of an active lesson.
const CACHE='cert-studio-v545-20261208';
const RELEASE='v545-20261208', PREFIX='cert-studio-', PREVIOUS='cert-studio-v540-20261207';
const ASSETS=["/cert/","/cert/index.html","/cert/style.css","/cert/roadmap.js","/cert/courses.js","/cert/electric-catalog.js","/cert/electric.html","/cert/math.js","/cert/app.js","/cert/quality-v545.js","/cert/written-v57.js","/cert/practice-bank-v59.js","/cert/practice-calc-v59.js","/cert/practice-engine-v59.js","/cert/teacher-practical-v58.js","/cert/teacher-safety-v58.js","/cert/teacher-fire-v58.js","/cert/textbook-view-v58.js","/cert/knowledge-v54.js","/cert/adaptive-v55.js","/cert/teacher-v56-a.js","/cert/teacher-v56-b.js","/cert/teacher-v56-c.js","/cert/teacher-v56-d.js","/cert/teacher-deep-a-v512.js","/cert/teacher-deep-b-v512.js","/cert/teacher-deep-c-v512.js","/cert/teacher-inquiry-a-v513.js","/cert/teacher-inquiry-b-v513.js","/cert/teacher-inquiry-c-v514.js","/cert/teacher-inquiry-d-v514.js","/cert/teacher-inquiry-e-v515.js","/cert/teacher-inquiry-f-v515.js","/cert/teacher-inquiry-g-v516.js","/cert/teacher-inquiry-h-v516.js","/cert/teacher-inquiry-i-v517.js","/cert/teacher-inquiry-j-v517.js","/cert/teacher-extra-v518.js","/cert/manifest.json","/cert/icon.svg"];
const HTML_MARKER='<meta name="study-release" content="'+RELEASE+'">';
function expectedType(p){return p.endsWith('.js')?/^(?:application|text)\/(?:javascript|ecmascript)(?:;|$)/i:p.endsWith('.css')?/^text\/css(?:;|$)/i:p.endsWith('.json')?/^application\/(?:manifest\+json|json)(?:;|$)/i:p.endsWith('.svg')?/^image\/svg\+xml(?:;|$)/i:/^text\/html(?:;|$)/i}
async function valid(p,r){if(!r||!r.ok||r.headers.get('X-Study-Release')!==RELEASE||!expectedType(p).test(r.headers.get('content-type')||''))return false;
 if(p.endsWith('/')||p.endsWith('.html')){const text=await r.clone().text();return text.includes(HTML_MARKER)&&(!p.endsWith('electric.html')||text.includes('const CERT_EMBED='))}
 return true}
function cacheKey(p){return new URL(p,self.location.origin).href}
async function fresh(p){const url=new URL(p,self.location.origin);url.searchParams.set('release',RELEASE);const r=await fetch(url.href,{cache:'no-store',credentials:'same-origin'});if(!await valid(p,r))throw Error('Invalid release asset: '+p);return r}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const entries=await Promise.all(ASSETS.map(async p=>[p,await fresh(p)]));const c=await caches.open(CACHE);
 try{for(const [p,r] of entries)await c.put(cacheKey(p),r);
  // Do not activate an apparently complete release until every written asset is readable.
  for(const p of ASSETS)if(!await valid(p,await c.match(cacheKey(p))))throw Error('Precache readback failed: '+p);
 }catch(e){await caches.delete(CACHE);throw e}
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE&&key!==PREVIOUS)await caches.delete(key);
})()));
self.addEventListener('message',e=>{if(e.data?.type==='STUDY_RELEASE')e.ports?.[0]?.postMessage({release:RELEASE})});
function unavailable(p){return new Response('오프라인 파일을 사용할 수 없습니다. 학습 기록은 유지됩니다. 온라인에서 앱을 다시 열어주세요. '+p,{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.includes('/api/')||!ASSETS.includes(u.pathname))return;
 e.respondWith((async()=>{const requested=u.searchParams.get('release');if(requested&&requested!==RELEASE)return unavailable(u.pathname);
 const c=await caches.open(CACHE);const hit=await c.match(cacheKey(u.pathname));if(await valid(u.pathname,hit))return hit;
 try{const r=await fresh(u.pathname);await c.put(cacheKey(u.pathname),r.clone());return r}catch{return unavailable(u.pathname)}
 })());
});
