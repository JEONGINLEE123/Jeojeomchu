/* node tests/cert-mock-v555.cjs — structural and scoring regression, not content certification. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','cert',name),'utf8');
const ctx=vm.createContext({window:{}});
for(const p of ['mock-theory-v555.js','mock-practical-v555.js','mock-engine-v555.js'])vm.runInContext(read(p),ctx,{filename:p});
const {CERT_MOCK_THEORY_V555:T,CERT_MOCK_PRACTICAL_V555:P,CERT_MOCK_V555:E}=ctx.window;
const unitRanges=[[16,23],[33,41],[24,32],[0,15],[42,50]],str=s=>typeof s==='string'&&s.trim().length>0;
assert.equal(T.length,100);assert.equal(new Set(T.map(q=>q.id)).size,100);assert.equal(new Set(T.map(q=>q.q)).size,100);
for(const [i,subject] of E.subjects.entries()){
 const rows=T.filter(q=>q.subject===subject),[lo,hi]=unitRanges[i];assert.equal(rows.length,20);
 const correctPositions=[0,0,0,0];for(const q of rows){assert(Number.isInteger(q.unit)&&q.unit>=lo&&q.unit<=hi);assert(str(q.q)&&str(q.explanation));assert.equal(q.options.length,4);assert(q.options.every(str));assert.equal(new Set(q.options).size,4);assert(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4);correctPositions[q.correct]++;}
 assert.deepEqual(correctPositions,[5,5,5,5]);
}
assert.equal(P.length,12);assert.equal(new Set(P.map(q=>q.id)).size,12);assert.equal(P.reduce((s,q)=>s+q.points,0),100);
const allPoints=Object.create(null);for(const q of P){assert(str(q.q)&&str(q.note)&&q.units.every(id=>/^ep(?:0[1-9]|1[0-6])$/.test(id)));assert.equal(q.criteria.reduce((s,c)=>s+c[1],0),q.points);for(const [i,[c,p]] of q.criteria.entries()){assert(str(c)&&Number.isInteger(p)&&p>0);allPoints[q.id+':'+i]=p;}}
const all=Object.fromEntries(T.map(q=>[q.id,q.correct])),none=E.gradeTheory({});
assert.equal(none.score,0);assert.equal(none.answered,0);assert.equal(none.pass,false);
const full=E.gradeTheory(all);assert.equal(full.score,100);assert.equal(full.answered,100);assert.equal(full.pass,true);
const atBoundary={};for(const subject of E.subjects)for(const q of T.filter(q=>q.subject===subject).slice(0,12))atBoundary[q.id]=q.correct;
assert.equal(E.gradeTheory(atBoundary).score,60);assert.equal(E.gradeTheory(atBoundary).pass,true);
const belowFloor={...all};for(const q of T.filter(q=>q.subject===E.subjects[0]).slice(0,13))delete belowFloor[q.id];
assert.equal(E.gradeTheory(belowFloor).score,87);assert.equal(E.gradeTheory(belowFloor).pass,false);
const invalid=E.gradeTheory({[T[0].id]:'0',[T[1].id]:4,[T[2].id]:-1});assert.equal(invalid.answered,0);assert.equal(invalid.score,0);
assert.equal(E.gradePractical({}).score,null);assert.equal(E.gradePractical(allPoints).score,100);assert.equal(E.gradePractical(allPoints).complete,true);
const bad={...allPoints,[P[0].id+':0']:999};assert.equal(E.gradePractical(bad).complete,false);assert.equal(E.gradePractical(bad).score,null);
assert.equal(E.remaining(1000,150,1000),9000);assert.equal(E.remaining(1000,120,1000),7200);assert.equal(E.remaining(1000,120,1000+7200001),0);assert.equal(E.remaining(1000,120,0),7200);assert.equal(E.remaining(NaN,120,1000),0);
const doc=read('mock-v555.html');for(const m of doc.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
for(const p of ['mock-v555.html','mock-engine-v555.js','mock-theory-v555.js','mock-practical-v555.js'])assert(!/\b(?:localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest)\b/.test(read(p)),p+' must stay isolated');
console.log(JSON.stringify({theory:T.length,subjects:E.subjects.length,practical:P.length,points:100,rubrics:Object.keys(allPoints).length,pass:true}));
