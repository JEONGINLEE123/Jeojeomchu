/* v5.9 supplementary practice v1: pure model. No network, storage or mutation of old courses. */
window.CERT_PRACTICE_V59=(()=>{
'use strict';
const V=1,MAX=80,BUDGET=180000,REVIEW_LIMIT=200000,WR=window.CERT_WRITTEN,CALC=window.CERT_CALC_V59,CS=window.CERT_COURSES||[],BANK=window.CERT_PRACTICE_BANK_V1||[],TEXT_BANK=window.CERT_PRACTICE_TEXT_V1||[];
const units=new Map(CS.flatMap(c=>c.units.map(u=>[u.id,{id:u.id,title:u.title,stage:u.stage,course:c.id}])));
const courseIds=new Set(CS.map(c=>c.id)),fixed=new Map(),written=new Map(),transfer=new Map(),reasoning=new Map(),integrated=new Map(),examIntegrated=new Map(),hypothesis=new Map(),counts=Object.create(null),textCounts=Object.create(null);
// Local study-area classification, not a claim of comprehensive official-subject coverage.
const areaSets=[
 ['전력·부하·역률','ep01 ep03 ep11 ep16'],
 ['변압기·전동기','ep04 ep05 ep15'],
 ['수변전·계측·보호','ep02 ep06 ep07 ep08'],
 ['배선·접지·조명','ep09 ep10 ep12 ep13'],
 ['시퀀스 제어','ep14'],
 ['재해예방·교육','sa01 sa03 sa04'],
 ['인간공학·위험평가','sa02 sa05 sa06'],
 ['기계·운반 안전','sa07 sa08'],
 ['전기·화학 안전','sa09 sa10 sa11 sa12 sa13'],
 ['건설 안전','sa14'],
 ['보건·법규 교차 주제','sa15 sa16'],
 ['실기 원인·대책','sa17'],
 ['실기 기계 상황','sa18'],
 ['실기 전기·화학 상황','sa19'],
 ['실기 건설·운반 상황','sa20'],
 ['소방원론','fi01 fi02 fi03'],
 ['소방전기일반','fi04 fi05 fi06 fi07'],
 ['소방관계법규','fi08'],
 ['소방전기시설 구조·원리','fi09 fi10 fi11 fi12 fi13 fi14'],
 ['실기 회로·전원 계산','fi15 fi16'],
 ['실기 도면·기능 서술','fi17 fi18']
];
const areaMap=new Map(areaSets.flatMap(([name,ids])=>ids.split(' ').map(id=>[id,name])));
const area=uid=>areaMap.get(uid)||'기타 학습 영역';
function coverage(course,stage){
 let result=new Map();
 for(const u of units.values())if(u.course===course&&u.stage===stage){let name=area(u.id);if(!result.has(name))result.set(name,{name,units:0,fixed:0,templates:0,written:0});let x=result.get(name);x.units++;x.fixed+=counts[u.id]||0;x.written+=textCounts[u.id]||0;x.templates+=(CALC?.ids||[]).filter(id=>CALC.uid(id)===u.id).length}
 return [...result.values()]
}
const reasons=['개념','공식','계산','단위','독해','찍음','기타'],modes=['drill','calc','repair','mock','transfer','explain','integrate','hypothesis'],kinds=['choice','calc','text'];
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b,seedOK=s=>int(s,0,1000000000);
for(const row of BANK){const [uid,prompt,answer,b,c,d,explain,focus]=row;if(row.length!==8||!units.has(uid)||row.some(x=>typeof x!=='string'||!x.trim())||new Set([answer,b,c,d]).size!==4)throw Error('Invalid practice bank '+uid);counts[uid]=(counts[uid]||0)+1;fixed.set('q-'+uid+'-'+counts[uid],{uid,prompt,answer,choices:[answer,b,c,d],explain,focus})}
// The transfer bank never changes existing q-/t-/n- identifiers or ordinary drills.
for(const row of window.CERT_TRANSFER_V526||[]){
 const [uid,prompt,answer,b,c,d,explain,focus]=row,id='x-'+uid+'-1';
 if(row.length!==8||!units.has(uid)||transfer.has(id)||row.some(x=>typeof x!=='string'||!x.trim())||new Set([answer,b,c,d]).size!==4)throw Error('Invalid transfer bank '+uid);
 transfer.set(id,{uid,prompt,answer,choices:[answer,b,c,d],explain,focus,transfer:true});
}
// v5.27: separate text-only situations; not the answer options of the transfer bank.
for(const row of window.CERT_REASONING_V527||[]){
 const [uid,prompt,answer,c1,c2,c3,focus]=row,id='y-'+uid+'-1';
 if(row.length!==7||!units.has(uid)||reasoning.has(id)||row.some(x=>typeof x!=='string'||!x.trim())||new Set([c1,c2,c3]).size!==3)throw Error('Invalid reasoning bank '+uid);
 reasoning.set(id,{uid,prompt,answer,focus,explain:'작성한 답안을 아래 세 가지 기준과 직접 비교합니다. 다른 타당한 표현도 인정할 수 있습니다.',rubric:true,criteria:[c1,c2,c3],reasoning:true});
}
// v5.28: explicit cross-unit concept chains; every linked unit must be known.
for(const row of window.CERT_INTEGRATED_V528||[]){
 const [uid,links,prompt,answer,c1,c2,c3,focus]=row,id='z-'+uid+'-1';
 if(row.length!==8||!units.has(uid)||integrated.has(id)||[prompt,answer,c1,c2,c3,focus].some(x=>typeof x!=='string'||!x.trim())||new Set([c1,c2,c3]).size!==3||!Array.isArray(links)||links.length<2||links.length>4||links.some(x=>!Array.isArray(x)||x.length!==2||!units.has(x[0])||typeof x[1]!=='string'||!x[1].trim())||new Set(links.map(x=>x[0])).size!==links.length||!links.some(x=>x[0]===uid))throw Error('Invalid integrated bank '+uid);
 integrated.set(id,{uid,prompt,answer,focus,explain:'각 원리의 적용 조건과 그 사이의 연결을 직접 비교하세요. 다른 타당한 설명도 가능합니다.',rubric:true,criteria:[c1,c2,c3],reasoning:true,integrated:true,links:links.map(([id,role])=>({id,role}))});
}
// v5.38: explicitly targeted exam cases, isolated from legacy integration selection.
for(const row of window.CERT_EXAM_CASES_V538||[]){
 const [id,uid,links,title,diagram,prompt,answer,c1,c2,c3]=row;
 if(row.length!==10||id!=='ec-'+uid+'-v538'||examIntegrated.has(id)||!units.has(uid)||!Array.isArray(links)||links.length<2||links.length>4||new Set(links.map(l=>l?.[0])).size!==links.length||!links.some(l=>l?.[0]===uid)||links.some(l=>!Array.isArray(l)||l.length!==2||!units.has(l[0])||typeof l[1]!=='string'||!l[1].trim())||[title,diagram,prompt,answer,c1,c2,c3].some(x=>typeof x!=='string'||!x.trim())||new Set([c1,c2,c3]).size!==3)throw Error('Invalid exam case '+uid);
 examIntegrated.set(id,{uid,title,diagram,prompt,answer,focus:title,links:links.map(([id,role])=>({id,role})),explain:'도식은 문제의 가상 조건입니다. 계산 근거와 판단 범위를 비교하고 세 기준을 직접 확인하세요.',rubric:true,criteria:[c1,c2,c3],reasoning:true,integrated:true,examCase:true});
}
function examCaseOptions(course,stage,avoid=[]){return [...examIntegrated].filter(([,q])=>units.get(q.uid).course===course&&units.get(q.uid).stage===stage&&q.links.every(l=>!avoid.includes(l.id))).map(([id])=>id)}
function examCalcOptions(course,stage,avoid=[]){return (CALC?.advancedIds||[]).filter(id=>{const u=units.get(CALC.uid(id));return u&&u.course===course&&u.stage===stage&&!avoid.includes(u.id)})}
// v5.29: independent staged reasoning cases.
for(const row of window.CERT_HYPOTHESIS_V529||[]){
 const [uid,prompt,evidence,answer,c1,c2,c3,focus]=row,id='h-'+uid+'-1';
 if(row.length!==8||!units.has(uid)||hypothesis.has(id)||row.some(x=>typeof x!=='string'||!x.trim())||new Set([c1,c2,c3]).size!==3)throw Error('Invalid hypothesis bank '+uid);
 hypothesis.set(id,{uid,prompt,evidence,answer,focus,explain:'초기 가설·새 관측·수정된 결론을 비교합니다. 합리적인 다른 가설과 표현도 자기 점검할 수 있습니다.',rubric:true,criteria:[c1,c2,c3],reasoning:true,hypothesis:true});
}
// New native written IDs are separate; legacy q-* text sessions reconstruct unchanged.
for(const row of TEXT_BANK){const [uid,prompt,answer,rubric,focus]=row;if(row.length!==5||units.get(uid)?.stage!=='실기'||row.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid written practice bank '+uid);textCounts[uid]=(textCounts[uid]||0)+1;written.set('t-'+uid+'-'+textCounts[uid],{uid,prompt,answer,explain:rubric,rubric,focus})}
function rng(seed){let x=(seed>>>0)||1;return max=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*max)}}
function shuffle(items,r){let a=[...items];for(let i=a.length-1;i>0;i--){let j=r(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const fresh=()=>({version:V,seq:0,active:null,history:[],archived:0});
function task(t){
 if(!obj(t)||!kinds.includes(t.kind)||typeof t.id!=='string'||!seedOK(t.seed))return null;
 if(t.kind==='calc'){let q=CALC?.make(t.id,t.seed);return q?{...q,kind:t.kind}:null}
 if(t.kind==='text'&&hypothesis.has(t.id))return {...hypothesis.get(t.id),id:t.id,kind:'text'};
 if(t.kind==='text'&&integrated.has(t.id))return {...integrated.get(t.id),id:t.id,kind:'text'};
 if(t.kind==='text'&&examIntegrated.has(t.id))return {...examIntegrated.get(t.id),id:t.id,kind:'text'};
 if(t.kind==='text'&&reasoning.has(t.id))return {...reasoning.get(t.id),id:t.id,kind:'text'};
 if(t.kind==='text'&&written.has(t.id))return {...written.get(t.id),id:t.id,kind:'text'};
 let b=fixed.get(t.id)||(t.kind==='choice'?transfer.get(t.id):null);if(!b)return null;if(t.kind==='text')return {...b,id:t.id,kind:'text'};
 let order=shuffle([0,1,2,3],rng(t.seed));return {...b,id:t.id,kind:'choice',options:order.map(i=>b.choices[i]),correct:order.indexOf(0)}
}
const aliases={A:{A:1,mA:.001,kA:1000},V:{V:1,mV:.001,kV:1000},W:{W:1,kW:1000,MW:1e6},kW:{W:.001,kW:1,MW:1000},VA:{VA:1,kVA:1000,MVA:1e6},kVA:{VA:.001,kVA:1,MVA:1000},MVA:{VA:1e-6,kVA:.001,MVA:1},kvar:{var:.001,kvar:1,kVAr:1,Mvar:1000,MVAr:1000},'%':{'%':1},'mm²':{mm2:1,cm2:100,m2:1e6},'개':{'개':1,'대':1,'등':1},lm:{lm:1,klm:1000},rpm:{rpm:1,'r/min':1,'회/분':1},Wh:{Wh:1,kWh:1000},kWh:{Wh:.001,kWh:1,MWh:1000},Ah:{Ah:1,mAh:.001,'A·h':1},h:{h:1,'시간':1,min:1/60,'분':1/60,s:1/3600,'초':1/3600},'Ω':{'Ω':1,'옴':1,'kΩ':1000,'MΩ':1e6,'mΩ':.001},'N·m':{'N·m':1,'Nm':1,'N*m':1},lx:{lx:1,'럭스':1},dB:{dB:1,'데시벨':1},'일':{'일':1,'day':1,'days':1},u:{u:1},ratio:{'%':.01},'':{}};
const norm=s=>s.normalize('NFKC').replace(/\s+/g,'');
function gradeField(f,raw){
 if(typeof raw!=='string'||raw.length>180)return {status:'format'};let s=raw.trim();if(!s)return {status:'missing'};
 const ar=x=>{try{const n=WR?.readArithmetic(x);return Number.isFinite(n)?n:null}catch{return null}};
 const result=value=>({status:Math.abs(value-f.value)<=f.tol?'correct':'incorrect',value});
 let group=aliases[f.unit];if(!group)return {status:'format'};
 if(f.unit===''||f.unit==='ratio'){let n=ar(s);if(n!==null)return result(n);if(f.unit==='')return {status:'format'}}
 for(let k of Object.keys(group).sort((a,b)=>b.length-a.length)){let n=norm(k);for(let end=1;end<=Math.min(24,s.length);end++)if(norm(s.slice(-end))===n){let v=ar(s.slice(0,-end).trim());if(v!==null)return result(v*group[k])}}
 return {status:ar(s)!==null?'unit':'unit-or-format'}
}
const emptyAnswer=q=>({value:q.kind==='choice'?null:q.kind==='text'?'':{},confidence:null,reason:'',locked:false,self:null,...(q.reasoning?{reasoningChecks:[null,null,null]}:{}),...(q.hypothesis?{initial:'',initialSealed:false}:{})});
function answered(q,a){return !!a&&(q.kind==='choice'?int(a.value,0,3):q.kind==='text'?typeof a.value==='string'&&!!a.value.trim():q.fields.every(f=>typeof a.value?.[f.key]==='string'&&!!a.value[f.key].trim()))}
function grade(q,a){
 if(q.kind==='text')return {kind:'text',status:answered(q,a)?'manual':'missing',correct:null,rows:[]};
 if(q.kind==='choice')return {kind:'choice',status:a?.value===null||a?.value===undefined?'missing':a.value===q.correct?'correct':'incorrect',correct:a?.value===q.correct,rows:[]};
 let rows=q.fields.map(f=>({...f,...gradeField(f,a?.value?.[f.key]??'')})),correct=rows.every(r=>r.status==='correct');return {kind:'calc',status:correct?'correct':rows.every(r=>r.status==='missing')?'missing':'incorrect',correct,rows}
}
function validAnswer(q,a,done){
 if(!obj(a)||![null,'확실','불확실','추측'].includes(a.confidence)||typeof a.reason!=='string'||a.reason!==''&&!reasons.includes(a.reason)||typeof a.locked!=='boolean'||![null,true,false].includes(a.self)||a.self!==null&&(!done||q.kind!=='text'||!answered(q,a)))return false;
 if(q.hypothesis){
  if(typeof a.initial!=='string'||a.initial.length>500||typeof a.initialSealed!=='boolean'||!a.initialSealed&&(a.value!==''||a.locked||done||a.confidence!==null))return false;
  if(a.judgment!==undefined&&(!done||!a.initial.trim()||!answered(q,a)||!['유지','수정','판단 보류'].includes(a.judgment)))return false;
 }else if(a.initial!==undefined||a.initialSealed!==undefined||a.judgment!==undefined)return false;
 if(q.reasoning){
  const c=a.reasoningChecks;if(!Array.isArray(c)||c.length!==3||c.some(v=>![null,true,false].includes(v)))return false;
  if((!done||!answered(q,a))&&c.some(v=>v!==null))return false;
  const self=c.every(v=>v!==null)?c.every(Boolean):null;if(a.self!==self)return false;
 }else if(a.reasoningChecks!==undefined)return false;
 if(q.kind==='choice')return a.value===null||int(a.value,0,3);
 if(q.kind==='text')return typeof a.value==='string'&&a.value.length<=500;
 return obj(a.value)&&Object.entries(a.value).every(([k,v])=>q.fields.some(f=>f.key===k)&&typeof v==='string'&&v.length<=180)
}
function validSession(s,done){
 if(!obj(s)||s.version!==V||!int(s.id,1,1e9)||!courseIds.has(s.course)||!['필기','실기'].includes(s.stage)||!modes.includes(s.mode)||!int(s.started,0,Number.MAX_SAFE_INTEGER)||!Array.isArray(s.tasks)||s.tasks.length<1||s.tasks.length>20||!int(s.cursor,0,s.tasks.length-1)||!Array.isArray(s.answers)||s.answers.length!==s.tasks.length)return false;
 if(s.uid!==null&&(!units.has(s.uid)||units.get(s.uid).course!==s.course||units.get(s.uid).stage!==s.stage)||s.mode==='repair'&&s.uid===null||['mock','transfer','explain','integrate','hypothesis'].includes(s.mode)&&s.uid!==null)return false;
 if(s.mode==='mock'){if(!int(s.deadline,s.started+60000,s.started+120*60000))return false}else if(s.deadline!==null)return false;
 if(done){if(!int(s.completed,s.started,Number.MAX_SAFE_INTEGER)||!['finished','timeout'].includes(s.end)||s.end==='timeout'&&(s.deadline===null||s.completed<s.deadline)||s.end==='finished'&&s.deadline!==null&&s.completed>=s.deadline)return false}
 else if(s.completed!==null||s.end!==null)return false;
 let unique=new Set(),fixedIds=new Set();
 for(let i=0;i<s.tasks.length;i++){let t=s.tasks[i],q=task(t),u=q&&units.get(q.uid);if(!u||u.course!==s.course||u.stage!==s.stage||s.uid!==null&&q.uid!==s.uid||s.mode==='calc'&&q.kind!=='calc'||!['mock','explain','integrate','hypothesis'].includes(s.mode)&&q.kind==='text'||s.mode==='mock'&&s.stage==='필기'&&q.kind!=='choice'||(s.mode==='transfer')!==!!q.transfer||(['explain','integrate','hypothesis'].includes(s.mode))!==!!q.reasoning||(s.mode==='integrate')!==!!q.integrated||(s.mode==='hypothesis')!==!!q.hypothesis||!validAnswer(q,s.answers[i],done))return false;
  let k=t.kind+':'+t.id+':'+t.seed;if(unique.has(k)||q.kind!=='calc'&&fixedIds.has(t.id))return false;unique.add(k);if(q.kind!=='calc')fixedIds.add(t.id);
  if(done&&!s.answers[i].locked||!done&&s.mode==='mock'&&s.answers[i].locked)return false;
 }return true
}
function valid(v){
 if(!obj(v)||v.version!==V||!int(v.seq,0,1e9)||!int(v.archived,0,v.seq)||!Array.isArray(v.history)||v.history.length>MAX||JSON.stringify(v.history).length>REVIEW_LIMIT||v.archived+v.history.length+(v.active?1:0)!==v.seq)return false;
 let last=v.archived;for(const s of v.history)if(!validSession(s,true)||s.id!==++last)return false;
 return v.active===null?last===v.seq:validSession(v.active,false)&&v.active.id===last+1&&v.active.id===v.seq
}
function makeSession(v,course,stage,mode,uid,seed,now,avoid=[],onlyIds=null){
 if(!WR||!CALC||!valid(v)||v.active||v.seq>=1e9||!courseIds.has(course)||!['필기','실기'].includes(stage)||!modes.includes(mode)||!seedOK(seed)||!int(now,0,Number.MAX_SAFE_INTEGER)||mode==='repair'&&!uid||['mock','transfer','explain','integrate','hypothesis'].includes(mode)&&uid!==null)return null;
 if(uid!==null&&(!units.has(uid)||units.get(uid).course!==course||units.get(uid).stage!==stage))return null;
 let r=rng((seed+v.seq*7919)>>>0),allowed=[...units.values()].filter(u=>u.course===course&&u.stage===stage&&(uid===null||uid===u.id)&&!avoid.includes(u.id));if(!allowed.length)return null;
 let selected=[],seenFixed=new Set(v.history.flatMap(s=>s.tasks.filter(t=>t.kind!=='calc').map(t=>t.id))),seenCalc=new Set(v.history.flatMap(s=>s.tasks.filter(t=>t.kind==='calc').map(t=>t.id+':'+t.seed)));
 const rows=u=>shuffle([...fixed].filter(([,b])=>b.uid===u.id).map(([id])=>id),r).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b)));
 const variants=u=>shuffle((mode==='calc'&&onlyIds!==null?[...CALC.ids,...(CALC.advancedIds||[])]:CALC.ids).filter(id=>CALC.uid(id)===u.id&&(mode!=='calc'||permit(id))),r);
 const textRows=u=>shuffle([...written].filter(([,b])=>b.uid===u.id).map(([id])=>id),r).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b)));
 const addFixed=(id,kind)=>{if(id&&!selected.some(t=>t.id===id))selected.push({id,kind,seed:r(1000000001)})};
 const addCalc=id=>{if(!id)return;let seed=r(1000000001);while(seenCalc.has(id+':'+seed)||selected.some(t=>t.id===id&&t.seed===seed))seed=(seed+1)%1000000001;selected.push({id,kind:'calc',seed})};
 const permit=id=>onlyIds===null||Array.isArray(onlyIds)&&onlyIds.includes(id);
 let order=shuffle(allowed,r);
 if(mode==='hypothesis'){
  const last=new Map();for(const h of v.history)if(h.mode==='hypothesis')for(const t of h.tasks)last.set(t.id,h.completed);
  const ids=shuffle([...hypothesis].filter(([id,q])=>permit(id)&&allowed.some(u=>u.id===q.uid)).map(([id])=>id),r).sort((a,b)=>(last.get(a)??-1)-(last.get(b)??-1));
  if(ids.length)addFixed(ids[0],'text');
 }else if(mode==='integrate'){
  const last=new Map();for(const h of v.history)if(h.mode==='integrate')for(const t of h.tasks)last.set(t.id,h.completed);
  const ids=shuffle((onlyIds===null?[...integrated]:[...integrated,...examIntegrated]).filter(([id,q])=>permit(id)&&allowed.some(u=>u.id===q.uid)&&q.links.every(l=>!avoid.includes(l.id))).map(([id])=>id),r).sort((a,b)=>(last.get(a)??-1)-(last.get(b)??-1));
  if(ids.length)addFixed(ids[0],'text');
 }else if(mode==='explain'){
  const last=new Map();for(const h of v.history)if(h.mode==='explain')for(const t of h.tasks)last.set(t.id,h.completed);
  const ids=shuffle([...reasoning].filter(([id,q])=>permit(id)&&allowed.some(u=>u.id===q.uid)).map(([id])=>id),r).sort((a,b)=>(last.get(a)??-1)-(last.get(b)??-1));
  for(const id of ids.slice(0,2))addFixed(id,'text');
 }else if(mode==='transfer'){
  const last=new Map();for(const h of v.history)if(h.mode==='transfer')for(const t of h.tasks)last.set(t.id,h.completed);
  const ids=shuffle([...transfer].filter(([id,q])=>permit(id)&&allowed.some(u=>u.id===q.uid)).map(([id])=>id),r).sort((a,b)=>(last.get(a)??-1)-(last.get(b)??-1));
  for(const id of ids.slice(0,3))addFixed(id,'choice');
 }else if(mode==='calc'){let list=order.flatMap(variants);if(!list.length)return null;for(let i=0;i<5;i++)addCalc(list[i%list.length])}
 else if(mode==='mock'){
  for(let u of order){let ns=variants(u),qs=rows(u),ts=textRows(u);if(stage==='실기'&&ns.length)addCalc(ns[0]);else if(stage==='실기')addFixed(ts[0]||qs[0],'text');else addFixed(qs[0],'choice')}
  // New practical mocks use authored open questions; old fixed-as-text IDs remain valid for saved sessions.
  let second=order.flatMap(u=>stage==='실기'?textRows(u):rows(u)).filter(id=>!selected.some(t=>t.id===id));for(let id of shuffle(second,r).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b)))){if(selected.length>=20)break;addFixed(id,stage==='실기'?'text':'choice')}
 }else if(uid!==null){let u=allowed[0],ns=variants(u),qs=rows(u);
  if(mode==='repair'){
   const trouble=new Map(),focusSet=new Set();
   for(const h of (v.history||[]).slice().reverse()){if(['transfer','explain','integrate','hypothesis'].includes(h.mode)||!coachSafeAt(h.completed,now))continue;for(let i=0;i<h.tasks.length;i++){const t=h.tasks[i],q=task(t),a=h.answers[i];if(!q||q.uid!==uid||q.kind==='text'||trouble.has(t.id))continue;const g=grade(q,a),bad=answered(q,a)&&!g.correct;trouble.set(t.id,bad);if(bad)focusSet.add(q.focus)}}
   // One relevant retry plus unused alternatives; generated retries always receive a fresh seed.
   ns.sort((a,b)=>Number(!!trouble.get(b))-Number(!!trouble.get(a)));
   const retry=qs.find(id=>trouble.get(id)),alternatives=qs.filter(id=>id!==retry).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b))||Number(focusSet.has(fixed.get(b)?.focus))-Number(focusSet.has(fixed.get(a)?.focus)));
   qs=retry?[retry,...alternatives]:alternatives;
  }
  if(ns.length){addCalc(ns[0]);for(let id of qs.slice(0,3))addFixed(id,'choice');addCalc(ns[1]||ns[0])}else for(let id of qs.slice(0,5))addFixed(id,'choice')}
 else for(let u of order.slice(0,5)){let ns=variants(u);if(ns.length&&r(2)===0)addCalc(ns[0]);else addFixed(rows(u)[0],'choice')}
 if(!selected.length)return null;
 let tasks=shuffle(selected,r),minutes=stage==='필기'?Math.max(5,Math.ceil(tasks.length*1.5)):Math.max(10,tasks.length*3);
 let s={version:V,id:v.seq+1,course,stage,mode,uid,started:now,deadline:mode==='mock'?now+minutes*60000:null,cursor:0,tasks,answers:tasks.map(t=>emptyAnswer(task(t))),completed:null,end:null};return validSession(s,false)?s:null
}
const expired=(s,now)=>s?.deadline!=null&&now>=s.deadline;
function finish(v,now){
 if(!v.active||!int(now,v.active.started,Number.MAX_SAFE_INTEGER))return false;let s=v.active;
 if(s.mode!=='mock'&&s.answers.some(a=>!a.locked))return false;
 for(let a of s.answers)a.locked=true;s.completed=now;s.end=expired(s,now)?'timeout':'finished';
 if(!validSession(s,true))throw Error('Invalid completed practice session');v.history.push(s);v.active=null;
 while(v.history.length>MAX||JSON.stringify(v.history).length>BUDGET){v.history.shift();v.archived++}return true
}
/* v5.33: expose actual retention policy without changing the saved schema. */
function retentionInfo(v){
 const history=Array.isArray(v?.history)?v.history:[],chars=JSON.stringify(history).length;
 return {retained:history.length,archived:Number.isSafeInteger(v?.archived)?v.archived:0,chars,maxSessions:MAX,targetChars:BUDGET,nearLimit:history.length>=MAX-1||chars>=BUDGET*0.8};
}
function summary(s){let rows=s.tasks.map((t,i)=>{let q=task(t),a=s.answers[i];return {q,a,g:grade(q,a)}}),auto=rows.filter(r=>r.q.kind!=='text'),manual=rows.filter(r=>r.q.kind==='text');
 let groups=new Map();for(const r of rows){let name=area(r.q.uid);if(!groups.has(name))groups.set(name,{name,total:0,correct:0,manual:0,checked:0,manualPass:0});let z=groups.get(name);if(r.q.kind==='text'){z.manual++;if(r.a.self!==null)z.checked++;if(r.a.self===true)z.manualPass++}else{z.total++;if(r.g.correct)z.correct++}}
 return {areas:[...groups.values()],rows,correct:auto.filter(r=>r.g.correct).length,total:auto.length,checkCorrect:auto.flatMap(r=>r.g.rows).filter(f=>f.status==='correct').length,checkTotal:auto.flatMap(r=>r.g.rows).length,manualTotal:manual.length,manualAnswered:manual.filter(r=>answered(r.q,r.a)).length,manualChecked:manual.filter(r=>r.a.self!==null).length,manualPass:manual.filter(r=>r.a.self===true).length}}
function signal(q,a,g){
 if(g.kind==='text')return a.self===false?{category:'서술형 자기 확인 미충족',detail:q.explain,weight:3}:null;
 let expl=q.explain||q.fields.map(f=>f.explain).join(' · ');
 if(g.correct)return ['불확실','추측'].includes(a.confidence)?{category:'확신 부족(자기 보고)',detail:expl,weight:1}:null;
 if(g.status==='missing')return {category:'미응답',detail:expl,weight:1};
 if(g.kind==='choice')return {category:'선택지 오답 · '+q.focus,detail:'선택: '+(q.options[a.value]||'미응답')+' / '+q.explain,weight:3};
 let wrong=g.rows.filter(r=>r.status!=='correct'),first=wrong[0],category=first.status==='unit'?'단위 누락':first.status==='unit-or-format'||first.status==='format'?'단위·입력 형식 확인':first.status==='missing'?'중간값 미응답':g.rows.length>1&&g.rows[0].status!=='correct'?'첫 계산 단계 재확인':'계산값 재확인';return {category,detail:wrong.map(r=>r.label+': '+r.explain).join(' · '),weight:3}
}
/* Only retained completed transfer attempts; repeated IDs never inflate distinct coverage. */
function transferStats(v,course,stage,avoid=[]){
 const eligible=new Set([...transfer].filter(([,q])=>{const u=units.get(q.uid);return u.course===course&&u.stage===stage&&!avoid.includes(q.uid)}).map(([id])=>id));
 const latest=new Map();for(const h of v?.history||[])if(h.mode==='transfer')for(let i=0;i<h.tasks.length;i++){const t=h.tasks[i];if(eligible.has(t.id))latest.set(t.id,{q:task(t),a:h.answers[i]})}
 let correct=0,wrong=0,missing=0,uncertain=0,unreported=0;
 for(const {q,a} of latest.values()){if(!answered(q,a))missing++;else if(!grade(q,a).correct)wrong++;else if(a.confidence==='확실')correct++;else if(a.confidence===null)unreported++;else uncertain++}
 return {total:eligible.size,observed:latest.size,correct,wrong,missing,uncertain,unreported};
}
/* Separate self-report evidence: the latest completed attempt per stable ID. */
function rubricStats(v,course,stage,avoid,bank,mode){
 const eligible=new Set([...bank].filter(([,q])=>{const u=units.get(q.uid);return u.course===course&&u.stage===stage&&!avoid.includes(q.uid)&&(!q.integrated||q.links.every(l=>!avoid.includes(l.id)))}).map(([id])=>id));
 const latest=new Map();for(const h of v?.history||[])if(h.mode===mode)for(let i=0;i<h.tasks.length;i++)if(eligible.has(h.tasks[i].id))latest.set(h.tasks[i].id,{q:task(h.tasks[i]),a:h.answers[i]});
 let submitted=0,checked=0,met=0,missing=0,partial=0;
 for(const {q,a} of latest.values()){if(!answered(q,a)){missing++;continue}submitted++;if(a.self!==null){checked++;if(a.self===true)met++}else if(a.reasoningChecks.some(x=>x!==null))partial++}
 return {total:eligible.size,observed:latest.size,submitted,checked,met,missing,partial};
}
function reasoningStats(v,course,stage,avoid=[]){return rubricStats(v,course,stage,avoid,reasoning,'explain')}
function integratedStats(v,course,stage,avoid=[]){return rubricStats(v,course,stage,avoid,integrated,'integrate')}
function hypothesisStats(v,course,stage,avoid=[]){return rubricStats(v,course,stage,avoid,hypothesis,'hypothesis')}
function sealHypothesis(q,a,skip=false){
 if(!q?.hypothesis||!a||a.initialSealed||a.locked||typeof a.initial!=='string'||a.initial.length>500||a.value!==''||!skip&&!a.initial.trim())return false;
 a.initialSealed=true;return true
}
function setReasoningCheck(q,a,index,value){
 if(!q?.reasoning||!a?.locked||!answered(q,a)||!int(index,0,2)||![null,true,false].includes(value)||!Array.isArray(a.reasoningChecks)||a.reasoningChecks.length!==3)return false;
 a.reasoningChecks[index]=value;a.self=a.reasoningChecks.every(v=>v!==null)?a.reasoningChecks.every(Boolean):null;return true
}
/* v5.30: read-only observations, latest retained family within 30 days.
 * Self-reported confidence is ordinal, not a probability. No psychometric score.
 * Exclude incomplete/format answers and mocks from confidence comparisons.
 * Group by kind + stable ID: legacy fixed-as-text and choice are not equivalent. */
const META_DAYS=30,META_MIN=5;
function setJudgment(q,a,value){
 if(!q?.hypothesis||!a?.locked||!a.initialSealed||typeof a.initial!=='string'||!a.initial.trim()||!answered(q,a)||![null,'유지','수정','판단 보류'].includes(value))return false;
 if(value===null)delete a.judgment;else a.judgment=value;return true
}
function metaProfile(v,now=Date.now(),course=null,stage=null){
 const latest=new Map(),recent=Array.isArray(v?.history)?v.history:[];
 for(const s of recent){
  if(!coachSafeAt(s?.completed,now)||course&&s.course!==course||stage&&s.stage!==stage||!validSession(s,true))continue;
  for(let i=0;i<s.tasks.length;i++){
   const t=s.tasks[i],q=task(t),a=s.answers[i],key=t.kind+':'+t.id,old=latest.get(key);
   if(old&&(old.at>s.completed||old.at===s.completed&&old.session>s.id))continue;
   latest.set(key,{key,uid:q.uid,course:s.course,stage:s.stage,mode:s.mode,session:s.id,index:i,at:s.completed,q,a});
  }
 }
 const rows=[...latest.values()].sort((a,b)=>b.at-a.at||b.session-a.session||a.index-b.index);
 const objective={total:0,correct:0,wrong:0,missing:0,format:0,unreported:0,mock:0},confidence=Object.fromEntries(['확실','불확실','추측'].map(k=>[k,{n:0,correct:0,wrong:0}]));
 const manual={total:0,submitted:0,missing:0,checked:0,met:0,notMet:0,unchecked:0,partial:0,criterionMet:0,criterionNotMet:0,criterionUnknown:0,byMode:{}};
 const judgment={total:0,paired:0,initialOnly:0,revisionOnly:0,neither:0,maintain:0,revise:0,defer:0,unreported:0};
 const wrongReasons=new Map(),wrongFocus=new Map(),highWrong=[],lowCorrect=[],formatRows=[],manualPending=[],hypPending=[];
 const confSessions=new Set();
 const evidence=r=>({uid:r.uid,course:r.course,stage:r.stage,session:r.session,index:r.index,at:r.at,focus:r.q.focus,key:r.key,mode:r.mode});
 const group=(map,k,r)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(evidence(r))};
 for(const r of rows){
  const {q,a}=r,submitted=answered(q,a),g=grade(q,a);
  if(q.kind==='text'){
   manual.total++;
   const m=manual.byMode[r.mode]??={total:0,submitted:0,checked:0,met:0,notMet:0,unchecked:0,partial:0};m.total++;
   if(q.hypothesis){
    judgment.total++;const initial=!!a.initial.trim();
    if(initial&&submitted){judgment.paired++;if(a.judgment==='유지')judgment.maintain++;else if(a.judgment==='수정')judgment.revise++;else if(a.judgment==='판단 보류')judgment.defer++;else{judgment.unreported++;hypPending.push(evidence(r))}}
    else if(initial)judgment.initialOnly++;else if(submitted)judgment.revisionOnly++;else judgment.neither++;
   }
   if(!submitted){manual.missing++;continue}manual.submitted++;m.submitted++;
   if(a.self!==null){manual.checked++;m.checked++;if(a.self===true){manual.met++;m.met++}else{manual.notMet++;m.notMet++}}
   else{manual.unchecked++;m.unchecked++;manualPending.push(evidence(r));if(q.reasoning&&a.reasoningChecks.some(x=>x!==null)){manual.partial++;m.partial++}}
   if(q.reasoning)for(const c of a.reasoningChecks){if(c===true)manual.criterionMet++;else if(c===false)manual.criterionNotMet++;else manual.criterionUnknown++}
   continue
  }
  objective.total++;
  if(!submitted){objective.missing++;continue}
  if(q.kind==='calc'&&g.rows.some(f=>['unit','unit-or-format','format','invalid'].includes(f.status))){objective.format++;formatRows.push(evidence(r));continue}
  if(g.correct===true)objective.correct++;else{objective.wrong++;group(wrongFocus,q.focus,r);if(a.reason)group(wrongReasons,a.reason,r)}
  if(r.mode==='mock'){objective.mock++;continue}
  if(a.confidence===null){objective.unreported++;continue}
  const c=confidence[a.confidence];if(!c)continue;
  c.n++;if(g.correct===true)c.correct++;else c.wrong++;confSessions.add(r.session);
  if(a.confidence==='확실'&&!g.correct)highWrong.push(evidence(r));
  if(a.confidence!=='확실'&&g.correct)lowCorrect.push(evidence(r));
 }
 const explicit=Object.values(confidence).reduce((n,x)=>n+x.n,0);
 function grouped(map){return [...map].map(([label,items])=>({label,count:items.length,sessions:new Set(items.map(r=>r.session)).size,items})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label))}
 const reasons=grouped(wrongReasons),focus=grouped(wrongFocus),signals=[];
 const recurrent=items=>items.length>=2&&new Set(items.map(x=>x.session)).size>=2;
 // A minimum sample is a conservative display rule, not statistical validation.
 if(explicit>=META_MIN&&recurrent(highWrong))signals.push({type:'high-wrong',title:'확신한 답안에서 반복 오답 관측',count:highWrong.length,items:highWrong,reason:'서로 다른 문항군의 오답이 여러 제출에서 관측되었습니다. 문제 조건과 적용 공식의 전제를 먼저 비교하세요.'});
 if(explicit>=META_MIN&&recurrent(lowCorrect))signals.push({type:'low-correct',title:'불확실·추측으로 표시한 답안에서 반복 정답 관측',count:lowCorrect.length,items:lowCorrect,reason:'정답이지만 확신이 낮았던 이유를 설명하고 다른 조건에서 다시 확인하세요.'});
 for(const z of reasons.filter(x=>x.count>=2&&x.sessions>=2).slice(0,3))signals.push({type:'self-reason',title:'반복 자기 분류: '+z.label,count:z.count,items:z.items,reason:'직접 선택한 오답 원인입니다. 실제 인지적 원인으로 확정하지 않고 관련 풀이를 비교합니다.'});
 if(recurrent(formatRows))signals.push({type:'format',title:'여러 계산 문항의 단위·입력 형식 신호',count:formatRows.length,items:formatRows,reason:'값의 정확성과 단위·형식 요구를 분리해 확인하세요.'});
 return {days:META_DAYS,observed:rows.length,archived:Number.isSafeInteger(v?.archived)&&v.archived>=0?v.archived:0,objective,confidence,explicit,confidenceSessions:confSessions.size,confidenceLimited:explicit<META_MIN||confSessions.size<2,manual,judgment,reasons,focus,signals,manualPending,hypPending};
}
function metaRecommendation(profile,avoid=[]){
 if(!profile)return null;
 for(const s of profile.signals||[]){const r=s.items.find(x=>!avoid.includes(x.uid));if(r)return {kind:'drill',uid:r.uid,course:r.course,stage:r.stage,result:r.session,title:s.title,reason:s.reason}}
 const m=profile.manualPending?.[0];if(m)return {kind:'result',result:m.session,title:'작성한 서술형 자기 점검',reason:'제출한 답안과 모형 답안을 비교하고 확인하지 않은 항목을 직접 평가하세요.'};
 const h=profile.hypPending?.[0];if(h)return {kind:'result',result:h.session,title:'가설 판단 변화 기록',reason:'처음 세운 가설을 유지했는지, 수정했는지, 판단을 보류했는지 스스로 기록하세요.'};
 return null
}
/* v5.31: bounded optional advanced route. Recommendations never certify mastery. */
const ASSISTANT_MODES=['transfer','explain','integrate','hypothesis'];
function assistantSupplement(v,records,course,stage,now=Date.now(),avoid=[],priorResult=null){
 if(!valid(v)||v.active||!courseIds.has(course)||!['필기','실기'].includes(stage)||!Number.isSafeInteger(now)||now<0)return null;
 const usable=id=>records?.[id]?.mastered===true&&!avoid.includes(id);
 const eligible=q=>!!q&&usable(q.uid)&&(!q.integrated||q.links.every(l=>usable(l.id)));
 const same=s=>s.course===course&&s.stage===stage;
 const latest=new Map(),seen=new Set();
 for(const s of v.history){
  if(!same(s))continue;
  for(let i=0;i<s.tasks.length;i++){
   const t=s.tasks[i];seen.add(t.id);if(!coachSafeAt(s.completed,now))continue;
   const q=task(t);if(!eligible(q))continue;
   const old=latest.get(t.id);if(!old||s.completed>=old.at)latest.set(t.id,{q,a:s.answers[i],at:s.completed,session:s.id,mode:s.mode});
  }
 }
 const meta=metaProfile(v,now,course,stage),hist=v.history;
 for(const signal of meta.signals){
  const item=signal.items.find(r=>usable(r.uid)&&r.session!==priorResult&&!hist.some(s=>same(s)&&s.completed>r.at&&['drill','calc','repair'].includes(s.mode)&&s.tasks.some(t=>task(t)?.uid===r.uid)));
  if(item)return {kind:'repair',uid:item.uid,result:item.session,title:signal.title,reason:signal.reason};
 }
 const pending=[...meta.manualPending,...meta.hypPending].find(r=>r.session!==priorResult&&usable(r.uid)&&eligible(task(hist.find(s=>s.id===r.session)?.tasks[r.index])));
 if(pending)return {kind:'result',result:pending.session,title:pending.mode==='hypothesis'?'가설 판단·자기 점검 확인':'작성한 답안 자기 점검',reason:'이미 제출한 답안의 확인되지 않은 항목을 직접 점검합니다. 정규 숙달에는 반영하지 않습니다.'};
 const success=mode=>[...latest.values()].some(r=>r.mode===mode&&answered(r.q,r.a)&&(mode==='transfer'?grade(r.q,r.a).correct===true&&!['불확실','추측'].includes(r.a.confidence):r.a.self===true));
 const permitted={transfer:true,explain:success('transfer'),integrate:success('transfer')&&success('explain'),hypothesis:success('transfer')&&success('explain')&&success('integrate')};
 const banks={transfer,explain:reasoning,integrate:integrated,hypothesis};
 const labels={transfer:'새 상황으로 원리 적용',explain:'내 언어로 원리 설명',integrate:'여러 개념 연결',hypothesis:'가설 수립과 반례 검증'};
 const why={transfer:'정규 확인을 마친 단원의 원리를 새로운 상황에 적용합니다.',explain:'이 과정의 적용 문제 정답 근거가 있으므로 선택지 없이 설명해 봅니다.',integrate:'적용 정답 및 설명형 자기 확인 기록이 있고 연결된 모든 단원에 숙달 기록이 있습니다.',hypothesis:'적용 정답·설명 및 통합 자기 확인 기록을 바탕으로 새 증거에 따른 판단을 연습합니다.'};
 for(const mode of [...ASSISTANT_MODES].reverse()){
  if(!permitted[mode])continue;
  const ids=[...banks[mode]].filter(([id,q])=>!seen.has(id)&&eligible(q)&&units.get(q.uid).course===course&&units.get(q.uid).stage===stage).map(([id])=>id);
  if(!ids.length)continue;
  const excluded=[...new Set([...avoid,...[...units.keys()].filter(id=>!usable(id))])];
  const session=makeSession(v,course,stage,mode,null,now%1000000001,now,excluded,[ids[0]]);
  if(session&&session.tasks.length===1)return {kind:'session',mode,course,stage,taskId:ids[0],session,title:labels[mode],reason:why[mode]};
 }
 return null
}
function diagnosis(v,course=null,stage=null){
 let by=new Map(),latest=new Set();
 for(let s of (v?.history||[]).filter(s=>!['transfer','explain','integrate','hypothesis'].includes(s.mode)).slice().reverse())for(let {q,a,g} of summary(s).rows){
  let u=units.get(q.uid);if(course&&u.course!==course||stage&&u.stage!==stage)continue;
  let key=q.uid+'|'+q.focus;if(latest.has(key))continue;
  let h=signal(q,a,g);if(!h){if(g.correct&&!['불확실','추측'].includes(a.confidence)||a.self===true)latest.add(key);continue}
  latest.add(key);if(!by.has(q.uid))by.set(q.uid,{uid:q.uid,course:u.course,stage:u.stage,title:u.title,at:s.completed,focus:q.focus,score:0,signals:[]});
  let row=by.get(q.uid);if(row.signals.length<4){row.score+=h.weight;row.signals.push({...h,selfReason:a.reason,focus:q.focus,at:s.completed})}
 }return [...by.values()].sort((a,b)=>b.score-a.score||b.at-a.at||a.uid.localeCompare(b.uid))
}
function previousSignals(logs,course,stage){
 let out=[],seen=new Set();
 for(let l of (logs||[]).slice().reverse()){let u=units.get(l?.uid);if(!u||course&&u.course!==course||stage&&u.stage!==stage||seen.has(u.id))continue;seen.add(u.id);if(l.pass)continue;
  let original=CS.find(c=>c.id===u.course)?.units.find(x=>x.id===u.id),signals=[];
  for(let q of original?.quiz||[]){let a=l.answers?.[q.id];if(a&&a.choice!==q.a)signals.push({category:'기존 확인문제 오답',detail:q.e||q.q,weight:2,focus:'기존 확인 문제',at:l.at,selfReason:''});else if(a?.helped)signals.push({category:'기존 문제 도움 사용',detail:q.e||q.q,weight:1,focus:'독립 인출 확인',at:l.at,selfReason:''})}
  if(l.writtenAssessment?.mode==='auto'&&WR){let g=WR.grade(u.id,l.writtenAssessment.inputs);for(let r of g?.rows||[])if(r.status!=='correct')signals.push({category:'기존 필답형 '+r.label+' 재확인',detail:r.explain,weight:2,focus:r.label,at:l.at,selfReason:''})}
  if(signals.length)out.push({...u,uid:u.id,focus:signals[0].focus,score:signals.reduce((n,z)=>n+z.weight,0),signals:signals.slice(0,4),at:l.at})
 }return out.sort((a,b)=>b.score-a.score)
}
function recommend(v,course,stage,records,logs,now){
 if(!courseIds.has(course)||!['필기','실기'].includes(stage))return null;
 let d=new Date(now),sameDay=t=>{let a=new Date(t);return a.getFullYear()===d.getFullYear()&&a.getMonth()===d.getMonth()&&a.getDate()===d.getDate()},recent=(v?.history||[]).filter(s=>!['transfer','explain','integrate','hypothesis'].includes(s.mode)&&s.course===course&&s.stage===stage);
 if(recent.some(s=>sameDay(s.completed)&&s.mode==='repair'))return null;
 let hints=diagnosis(v,course,stage),prior=previousSignals(logs,course,stage),candidates=[...hints,...prior.filter(x=>!hints.some(y=>y.uid===x.uid)&&!recent.some(s=>s.completed>=x.at&&s.tasks.some(t=>task(t)?.uid===x.uid)))].sort((a,b)=>b.score-a.score);
 let weak=candidates.find(x=>x.score>=2&&records?.[x.uid]);if(weak)return {mode:'repair',uid:weak.uid,reason:'최근 답안에서 '+weak.signals[0].category+' 신호가 확인되어 관련 개념을 다시 설명하고 별도 문제로 확인합니다.'};
 let list=[...units.values()].filter(u=>u.course===course&&u.stage===stage);
 if(list.length&&list.every(u=>records?.[u.id]?.mastered)&&!recent.some(s=>s.mode==='mock'&&now-s.completed<7*86400000))return {mode:'mock',uid:null,reason:'기초 단원을 마쳤으므로 시간제한 자체 종합시험으로 취약 영역을 확인합니다. 공식 합격판정과는 별개입니다.'};
 return null
}

/* v5.24 conservative, read-only tutoring heuristics. Not a psychometric diagnosis.
 * Edges are authored teaching relations, not verified causal dependencies. */
const COACH_LINKS={
 "ep01": [],
 "ep02": [],
 "ep03": [
  [
   "ep01",
   "유효전력·피상전력과 역률"
  ]
 ],
 "ep04": [
  [
   "ep01",
   "3상 전압·전류·용량"
  ]
 ],
 "ep05": [
  [
   "ep04",
   "변압기 정격과 부하율"
  ],
  [
   "ep01",
   "유효전력과 효율"
  ]
 ],
 "ep06": [
  [
   "ep04",
   "권수비와 전압·전류 환산"
  ]
 ],
 "ep07": [
  [
   "ep04",
   "정격전류·변압기 임피던스"
  ]
 ],
 "ep08": [
  [
   "ep07",
   "고장전류와 차단용량"
  ],
  [
   "ep06",
   "계측 신호와 변성비"
  ],
  [
   "ep02",
   "전력·정보 경로"
  ]
 ],
 "ep09": [
  [
   "ep01",
   "정상 부하전류와 전력"
  ]
 ],
 "ep10": [
  [
   "ep01",
   "3상 전류와 역률"
  ],
  [
   "ep09",
   "선로 저항과 부하 조건"
  ]
 ],
 "ep11": [
  [
   "ep01",
   "유효·무효·피상전력"
  ],
  [
   "ep10",
   "전류와 선로 손실"
  ]
 ],
 "ep12": [
  [
   "ep09",
   "도체의 열적 부담"
  ],
  [
   "ep07",
   "고장전류의 의미"
  ]
 ],
 "ep13": [],
 "ep14": [],
 "ep15": [
  [
   "ep01",
   "입력·출력·효율"
  ]
 ],
 "ep16": [
  [
   "ep03",
   "최대수요와 평균부하"
  ],
  [
   "ep05",
   "시간에 따른 손실"
  ]
 ],
 "sa01": [],
 "sa02": [
  [
   "sa01",
   "위험원·노출·재해의 인과 경로"
  ]
 ],
 "sa03": [
  [
   "sa01",
   "재해 사건과 관측 기록"
  ]
 ],
 "sa04": [
  [
   "sa01",
   "예방 활동과 효과 검증"
  ]
 ],
 "sa05": [
  [
   "sa02",
   "노출 및 통제계층"
  ]
 ],
 "sa06": [
  [
   "sa02",
   "방호층과 실패 조건"
  ]
 ],
 "sa07": [
  [
   "sa05",
   "신체 부담과 기계적 힘"
  ],
  [
   "sa02",
   "물리적 통제"
  ]
 ],
 "sa08": [
  [
   "sa07",
   "운동과 접촉 위험"
  ],
  [
   "sa05",
   "힘과 모멘트"
  ]
 ],
 "sa09": [
  [
   "sa02",
   "위험 경로와 보호층"
  ]
 ],
 "sa10": [
  [
   "sa09",
   "전기적 위험과 보호"
  ]
 ],
 "sa11": [
  [
   "sa02",
   "유해성과 노출의 구별"
  ]
 ],
 "sa12": [
  [
   "sa11",
   "물질 위험과 노출"
  ],
  [
   "sa02",
   "예방 기능"
  ]
 ],
 "sa13": [
  [
   "sa11",
   "공간·시간별 노출"
  ],
  [
   "sa02",
   "추가 위험 경로"
  ]
 ],
 "sa14": [
  [
   "sa08",
   "하중·안정성·동선"
  ],
  [
   "sa07",
   "운동·에너지와 방호"
  ]
 ],
 "sa15": [
  [
   "sa11",
   "노출량과 시간 가중"
  ],
  [
   "sa05",
   "작업자 부담"
  ]
 ],
 "sa16": [],
 "sa17": [
  [
   "sa01",
   "관찰·원인·재해의 구별"
  ],
  [
   "sa02",
   "통제의 작용 지점"
  ]
 ],
 "sa18": [
  [
   "sa07",
   "기계적 위험점과 에너지"
  ],
  [
   "sa17",
   "관찰·위험·대책의 답안 구성"
  ]
 ],
 "sa19": [
  [
   "sa09",
   "감전 및 전기 경로"
  ],
  [
   "sa11",
   "화학물질 노출"
  ],
  [
   "sa13",
   "밀폐공간과 추가 노출"
  ],
  [
   "sa17",
   "관찰과 원인 추론"
  ]
 ],
 "sa20": [
  [
   "sa08",
   "하중·운반 및 이동 경로"
  ],
  [
   "sa14",
   "추락·낙하·가시설"
  ],
  [
   "sa17",
   "위험과 대책의 대응"
  ]
 ],
 "fi01": [],
 "fi02": [
  [
   "fi01",
   "열 발생과 저장·유출"
  ]
 ],
 "fi03": [
  [
   "fi01",
   "연소 및 소화의 원리"
  ]
 ],
 "fi04": [],
 "fi05": [
  [
   "fi04",
   "전압·전류·회로 장부"
  ]
 ],
 "fi06": [
  [
   "fi04",
   "회로 연결과 상태"
  ]
 ],
 "fi07": [
  [
   "fi04",
   "저항과 전압·전류 보존"
  ],
  [
   "fi05",
   "선로 손실과 전력"
  ]
 ],
 "fi08": [],
 "fi09": [
  [
   "fi01",
   "화재 관련 물리 현상"
  ],
  [
   "fi06",
   "입력·판정·출력 논리"
  ]
 ],
 "fi10": [
  [
   "fi02",
   "열의 이동과 상태량"
  ],
  [
   "fi09",
   "감지와 실제 사건의 구별"
  ]
 ],
 "fi11": [
  [
   "fi09",
   "감지·수신·출력의 정보 경로"
  ]
 ],
 "fi12": [
  [
   "fi09",
   "경보 출력의 안전 목적"
  ]
 ],
 "fi13": [
  [
   "fi05",
   "전력·에너지·효율"
  ],
  [
   "fi04",
   "전류와 전압"
  ]
 ],
 "fi14": [
  [
   "fi06",
   "논리 상태와 접점"
  ],
  [
   "fi09",
   "입력에서 출력까지의 기능 구조"
  ]
 ],
 "fi15": [
  [
   "fi04",
   "직병렬 회로와 전류 보존"
  ],
  [
   "fi07",
   "왕복저항과 전압강하"
  ]
 ],
 "fi16": [
  [
   "fi13",
   "전하량·에너지·용량"
  ],
  [
   "fi05",
   "효율 및 시간 단위"
  ]
 ],
 "fi17": [
  [
   "fi11",
   "구역과 회선의 구별"
  ],
  [
   "fi14",
   "명령과 상태 확인"
  ]
 ],
 "fi18": [
  [
   "fi09",
   "감지·수신·경보의 기능"
  ],
  [
   "fi14",
   "연동과 피드백"
  ],
  [
   "fi17",
   "도면 정보와 실제 상태"
  ]
 ]
};
const COACH_WINDOW=30*86400000;
const coachSafeAt=(at,now)=>Number.isFinite(at)&&at>=0&&at<=now&&now-at<=COACH_WINDOW;
function coachLinks(uid){return (COACH_LINKS[uid]||[]).map(([id,relation])=>({id,relation}))}
function coachEvidence(v,logs=[],records={},now=Date.now()){
 const observed=new Map([...units.keys()].map(id=>[id,new Map()]));
 function add(uid,key,kind,at,focus,source){
  const m=observed.get(uid);if(!m||!coachSafeAt(at,now))return;
  const old=m.get(key);if(!old||old.at<=at)m.set(key,{key,kind,at,focus,source});
 }
 // Only completed sessions contribute. A repeated question/template is one observation family.
 for(const s of (Array.isArray(v?.history)?v.history:[])){if(['transfer','explain','integrate','hypothesis'].includes(s?.mode)||!coachSafeAt(s?.completed,now)||!Array.isArray(s.tasks)||!Array.isArray(s.answers))continue;
  for(let i=0;i<s.tasks.length;i++){const t=s.tasks[i],q=task(t),a=s.answers[i];if(!q||!a)continue;const g=grade(q,a);let kind;
   if(q.kind==='text')kind=!answered(q,a)?'missing':a.self===false?'manualFail':a.self===true?'manualPass':'manualUnchecked';
   else if(!answered(q,a))kind='missing';
   else if(q.kind==='calc'&&g.rows.some(r=>['unit','unit-or-format','format'].includes(r.status)))kind='format';
   else if(['불확실','추측'].includes(a.confidence))kind='uncertain';
   else kind=g.correct?'correct':'wrong';
   add(q.uid,t.id,kind,s.completed,q.focus,'practice');
  }
 }
 const latestLogs=new Map();
 for(const l of (Array.isArray(logs)?logs:[])){if(!units.has(l?.uid)||!coachSafeAt(l.at,now))continue;const p=latestLogs.get(l.uid);if(!p||p.at<=l.at)latestLogs.set(l.uid,l)}
 for(const l of latestLogs.values()){const u=CS.find(c=>c.id===units.get(l.uid)?.course)?.units.find(x=>x.id===l.uid);if(!u)continue;
  for(const q of u.quiz||[]){const a=l.answers?.[q.id];if(!a)continue;const k=a.choice<0?'missing':a.helped?'uncertain':a.choice===q.a?'correct':'wrong';add(l.uid,'regular:'+q.id,k,l.at,'정규 확인문제','lesson')}
  if(l.writtenAssessment?.mode==='auto'&&WR){try{const g=WR.grade(l.uid,l.writtenAssessment.inputs),rows=g?.rows||[];if(rows.length){const kind=rows.some(r=>r.status==='missing')?'missing':rows.some(r=>['unit','unit-or-format','format','invalid'].includes(r.status))?'format':g.pass?'correct':'wrong';add(l.uid,'regular:written',kind,l.at,'정규 필답형 계산','lesson')}}catch{}}
  else if(l.gradeMethod==='rubric-self'&&typeof l.selfPass==='boolean')add(l.uid,'regular:written-self',!String(l.writtenAssessment?.draft||'').trim()?'missing':l.selfPass?'manualPass':'manualFail',l.at,'정규 필답형 자기 확인','lesson');
 }
 const out={};
 for(const [uid,m] of observed){const all=[...m.values()].sort((a,b)=>b.at-a.at||a.key.localeCompare(b.key)),objective=all.filter(x=>['correct','wrong','format','uncertain','missing'].includes(x.kind)).slice(0,8),manual=all.filter(x=>x.kind.startsWith('manual')).slice(0,4),counts={correct:0,wrong:0,format:0,uncertain:0,missing:0,manualFail:0,manualPass:0,manualUnchecked:0};
  for(const x of [...objective,...manual])counts[x.kind]++;
  const decisive=objective.filter(x=>x.kind==='correct'||x.kind==='wrong'),latestWrong=decisive.find(x=>x.kind==='wrong'),recentCorrect=latestWrong?decisive.filter(x=>x.kind==='correct'&&x.at>latestWrong.at).length:0;
  // Two newer different correct families are improvement evidence, not mastery.
  const status=counts.wrong&&recentCorrect>=2?'improving':counts.wrong>=2?'repeated-error':counts.wrong?'one-error':counts.format?'format':counts.uncertain?'uncertain':counts.missing?'missing':counts.manualFail?'manual-review':counts.correct>=2?'observed-correct':counts.correct?'limited-correct':counts.manualPass||counts.manualUnchecked?'manual-only':records?.[uid]?'record-only':'no-evidence';
  const latest=[...objective,...manual].sort((a,b)=>b.at-a.at||a.key.localeCompare(b.key));
  out[uid]={uid,status,...counts,at:latest[0]?.at??0,issueAt:Math.max(-1,...latest.filter(x=>['wrong','format','uncertain','missing','manualFail'].includes(x.kind)).map(x=>x.at)),focus:latest.filter(x=>['wrong','format','uncertain','missing','manualFail'].includes(x.kind)).map(x=>x.focus).filter((s,i,a)=>a.indexOf(s)===i).slice(0,3),observations:latest.length};
 }
 return out
}
const COACH_RANK={'repeated-error':6,'one-error':5,format:4,uncertain:3,missing:2,'manual-review':1};
function coachRoute(uid,evidence,records={},avoid=[],v=null,now=Date.now()){
 const target=units.get(uid),e=evidence?.[uid],links=coachLinks(uid).map(x=>({...x,status:evidence?.[x.id]?.status||'no-evidence',wrong:evidence?.[x.id]?.wrong||0,correct:evidence?.[x.id]?.correct||0,observations:evidence?.[x.id]?.observations||0}));
 if(!target||!e||avoid.includes(uid)||!Object.hasOwn(COACH_RANK,e.status))return null;
 const sameDay=at=>new Date(at).toDateString()===new Date(now).toDateString();
 const todaySessions=id=>(v?.history||[]).filter(s=>coachSafeAt(s.completed,now)&&sameDay(s.completed)&&['repair','drill','calc'].includes(s.mode)&&s.uid===id);
 // A failed diagnostic check may justify a first repair that day; it is not itself a repair.
 const available=(id,mode)=>{if(avoid.includes(id))return false;const list=todaySessions(id);
  if(mode==='repair')return !list.some(s=>s.mode==='repair');
  if(mode==='manual')return true;
  return !list.some(s=>s.mode==='repair'||id!==uid&&s.completed>e.issueAt)&&list.filter(s=>s.mode==='drill'||s.mode==='calc').length<2
 };
 let next=uid,action=e.status==='repeated-error'?'repair':e.status==='manual-review'?'manual':'check',relation=null;
 if(!available(uid,action))return null;
 // A single wrong answer, missing answer, unit error or self-report cannot trigger a prerequisite detour.
 if(e.status==='repeated-error'){
  const candidates=links.filter(x=>available(x.id,x.status==='repeated-error'?'repair':'check')&&units.get(x.id)?.course===target.course&&(x.status==='repeated-error'||x.status==='one-error'||(records?.[x.id]&&['record-only','limited-correct','uncertain','missing','format'].includes(x.status))));
  const rank=x=>x.status==='repeated-error'?3:x.status==='one-error'?2:1;
  const p=candidates.sort((a,b)=>rank(b)-rank(a)||b.wrong-a.wrong)[0];
  if(p){next=p.id;relation=p.relation;action=p.status==='repeated-error'?'repair':'check'}
 }
 const ne=evidence[next],why=next!==uid?(action==='repair'?'선수 단원에서도 서로 다른 문항의 오답이 반복됐습니다.':'선수 단원에 추가 확인이 필요한 기록이 있습니다.'):'';
 let reason=e.status==='repeated-error'?'최근 서로 다른 '+e.wrong+'개 문항군의 오답이 확인됐습니다.':e.status==='one-error'?'최근 문항군 1개에서 오답이 확인됐습니다. 원인을 확정하지 않고 별도 문제로 확인합니다.':e.status==='format'?'단위·입력 형식 문제를 먼저 확인합니다. 개념 부족으로 단정하지 않습니다.':e.status==='uncertain'?'확신 부족 또는 도움 사용 기록입니다. 독립적으로 다시 풀어 확인합니다.':e.status==='missing'?'미응답은 오답 원인이나 개념 부족의 증거가 아닙니다. 새 확인 기회를 제안합니다.':'서술형 자기 확인 결과를 다시 검토합니다. 자동 의미 채점은 아닙니다.';
 if(why)reason+=' '+why+' 연결: '+relation+'. 원인 관계는 아직 입증되지 않았습니다.';
 return {target:uid,next,action,relation,reason,issue:e.status,rank:COACH_RANK[e.status],at:e.issueAt,evidence:e,nextEvidence:ne,links}
}
function coachPlans(v,logs,records,now=Date.now(),course=null,stage=null,avoid=[],targetIds=null){
 const evidence=coachEvidence(v,logs,records,now),targets=targetIds?new Set(targetIds):null;
 return [...units.values()].filter(u=>(!course||u.course===course)&&(!stage||u.stage===stage)&&(!targets||targets.has(u.id))).map(u=>coachRoute(u.id,evidence,records,avoid,v,now)).filter(Boolean).sort((a,b)=>b.rank-a.rank||b.at-a.at||a.target.localeCompare(b.target))
}


/* v5.25 — learning density is advice derived from retained answer evidence.
 * No change to mastery, official scores, review due dates, or saved session format.
 * A conservative short route needs evidence in this very unit, not a transferred score. */
const PATH_RECENT=7*86400000,PATH_SPACING=86400000;
function pathProfiles(v,logs=[],records={},now=Date.now()){
 const evidence=coachEvidence(v,logs,records,now),by=new Map([...units.keys()].map(id=>[id,new Map()]));
 // Only actual completed, objectively graded practice answers count for the short route.
 // Distinct IDs are question families, not claims of statistical independence.
 for(const s of (Array.isArray(v?.history)?v.history:[])){
  if(['transfer','explain','integrate','hypothesis'].includes(s?.mode)||!coachSafeAt(s?.completed,now)||now-s.completed>PATH_RECENT||!Array.isArray(s.tasks)||!Array.isArray(s.answers))continue;
  for(let i=0;i<s.tasks.length;i++){
   const t=s.tasks[i],q=task(t),a=s.answers[i];if(!q||!a||q.kind==='text')continue;
   const m=by.get(q.uid),old=m?.get(t.id);if(!m||old&&old.at>s.completed)continue;
   const good=answered(q,a)&&grade(q,a).correct===true&&!['불확실','추측'].includes(a.confidence);
   m.set(t.id,{id:t.id,at:s.completed,session:s.id,kind:q.kind,good});
  }
 }
 const out={};
 for(const u of units.values()){
  const e=evidence[u.id],rows=[...by.get(u.id).values()],good=rows.filter(r=>r.good),times=good.map(r=>r.at),span=times.length?Math.max(...times)-Math.min(...times):0;
  const sessions=new Set(good.map(r=>r.session)).size,calcs=good.filter(r=>r.kind==='calc').length,numeric=(CALC?.ids||[]).some(id=>CALC.uid(id)===u.id);
  const linkedWeak=coachLinks(u.id).filter(l=>['repeated-error','one-error'].includes(evidence[l.id]?.status));
  const dirty=e.wrong+e.format+e.uncertain+e.missing+e.manualFail>0;
  const failed=records?.[u.id]?.mastered===false;
  const strong=!dirty&&!failed&&!linkedWeak.length&&rows.length===good.length&&good.length>=4&&sessions>=2&&span>=PATH_SPACING&&(!numeric||calcs>=1);
  let track='foundation',reason='이 단원의 직접 확인 근거가 충분하지 않아 전체 원리부터 학습합니다.';
  if(strong){track='confirm';reason='최근 7일에 서로 다른 '+good.length+'개 문항군 정답, 24시간 이상 간격의 '+sessions+'회 풀이가 관측됐습니다.'+(numeric?' 계산 정답도 포함합니다.':'')+' 설명을 단축할 수 있지만 정규 확인시험은 그대로 봅니다.'}
  else if(dirty||failed||linkedWeak.length){track='focus';reason=e.format?'단위·입력 형식 신호를 먼저 살피고 풀이 단계와 전체 원리를 함께 확인합니다.':e.wrong?'관측된 오답의 관련 원리와 다른 조건의 예제를 먼저 확인합니다.':e.uncertain||e.missing?'추측·도움·미응답의 근거를 확인하고 전체 개념을 열어 둡니다.':e.manualFail?'서술형 자기 점검이 부족하므로 모형 답안과 근거를 다시 확인합니다.':failed?'기존 정규 확인에서 통과하지 못한 기록이 있으므로 보완 설명부터 학습합니다.':'연결된 선수 단원에 오답 신호가 있어 설명을 단축하지 않습니다.'}
  else if(good.length>0){reason='최근 직접 정답 '+good.length+'개 문항군이 있으나 서로 다른 유형·시간 간격'+(numeric?'·계산 근거':'')+' 조건이 충분하지 않습니다. 전체 설명을 유지합니다.'}
  out[u.id]={uid:u.id,track,reason,correctFamilies:good.length,sessions,spanHours:Math.floor(span/3600000),calcs,numeric,linkedWeak:linkedWeak.map(l=>l.id),evidence:e,priority:e.format?'units':e.manualFail?'written':'concept'};
 }
 return out
}
function pathProfile(uid,v,logs=[],records={},now=Date.now()){return pathProfiles(v,logs,records,now)[uid]||null}
function makePathSession(v,course,stage,uid,seed,now,avoid=[],logs=[],records={}){
 // Normal drill is the safe fallback; direct callers cannot force the short route.
 const p=pathProfile(uid,v,logs,records,now),s=makeSession(v,course,stage,'drill',uid,seed,now,avoid);
 if(!s||p?.track!=='confirm'||s.tasks.length<3)return s;
 const seen=new Set((v.history||[]).flatMap(h=>h.tasks.filter(t=>t.kind!=='calc').map(t=>t.id))),calc=s.tasks.filter(t=>t.kind==='calc'),choices=s.tasks.filter(t=>t.kind==='choice').sort((a,b)=>Number(seen.has(a.id))-Number(seen.has(b.id)));
 const chosen=p.numeric?[calc[0],...choices.slice(0,2)].filter(Boolean):choices.slice(0,3);
 if(chosen.length!==3||new Set(chosen.map(t=>t.id)).size!==3)return s;
 s.tasks=s.tasks.filter(t=>chosen.includes(t));s.answers=s.tasks.map(t=>emptyAnswer(task(t)));s.cursor=0;
 return validSession(s,false)?s:null
}


/* v5.39: evidence-first error review. All hypotheses are provisional.
 * Only retained, completed, latest observations per stable family; no storage changes. */
const ROOT_STEPS={
 unit:{label:'단위 누락',rank:7,action:'숫자와 단위를 따로 확인하고 요구 단위로 환산합니다. 값만 맞는 경우와 단위 환산이 틀린 경우를 구별하세요.'},
 format:{label:'단위 또는 입력 형식 확인',rank:6,action:'입력한 식·단위를 먼저 확인합니다. 계산 원리의 오류라고 단정하지 말고 같은 계산을 올바른 형식으로 다시 입력하세요.'},
 numeric:{label:'계산 단계 불일치',rank:8,action:'첫 불일치 단계에서 주어진 값, 적용 조건, 공식, 단위, 대입 순서를 분리해 검산합니다. 뒤 단계의 오답이 같은 원인에서 왔는지는 아직 알 수 없습니다.'},
 choice:{label:'선택지 판단 불일치',rank:8,action:'정답과 선택한 답의 차이가 발생하는 조건을 설명하고, 다른 문항으로 같은 단원의 판단을 확인하세요.'},
 missing:{label:'미응답 또는 부분 미응답',rank:3,action:'어느 단계부터 작성하지 못했는지 확인합니다. 시간·입력·이해 부족을 구별할 자료가 없어 원인을 확정하지 않습니다.'},
 uncertain:{label:'정답이지만 확신 부족',rank:2,action:'답을 보지 않고 원리와 조건을 먼저 말한 뒤 새 문제에서 확인하세요. 자기 보고만으로 개념 부족을 단정하지 않습니다.'},
 manual:{label:'서술형 자기 점검 부족',rank:5,action:'작성한 답안과 충족하지 못한 기준을 대조합니다. 다른 타당한 표현을 인정하고 관찰 사실·근거·판단을 분리하세요.'},
 unchecked:{label:'서술형 자기 점검 미완료',rank:1,action:'모형 답안을 보기만 한 상태와 스스로 기준을 확인한 상태를 구별합니다. 제출 결과에서 기준별로 직접 점검하세요.'}
};
const ROOT_SELF={
 개념:'핵심 용어를 자신의 말로 정의하고 성립 조건과 반례를 한 가지씩 적어 보세요.',
 공식:'공식의 각 기호·단위와 사용할 수 있는 조건을 설명한 다음 식을 세우세요.',
 계산:'중간값을 한 줄씩 적고 역산 또는 차원 검산으로 확인하세요.',
 단위:'주어진 단위와 요구 단위를 먼저 기록하고 배율을 검산하세요.',
 독해:'문제의 주어진 값·구하는 값·가정을 각각 표시하세요.',
 찍음:'선택지를 보기 전에 결론과 이유를 먼저 적으세요.',
 기타:'직접 판단한 원인은 참고만 하고 관측된 답안부터 다시 확인하세요.'
};
function rootObservation(q,a,s,i){
 if(!q||!a||!a.locked)return null;
 const g=grade(q,a);let kind=null,step='',actual='',expected='',detail='';
 if(q.kind==='text'){
  if(!answered(q,a)){kind='missing';step='서술 답안';actual='미응답'}
  else if(a.self===false||(q.reasoning&&a.reasoningChecks?.includes(false))){
   kind='manual';step='자기 점검';
   detail=q.reasoning?q.criteria.filter((_,k)=>a.reasoningChecks[k]===false).join(' · '):q.explain||'핵심 의미 확인 부족';
  }else if(a.self===null){kind='unchecked';step='자기 점검';detail=q.reasoning?q.criteria.filter((_,k)=>a.reasoningChecks[k]===null).join(' · '):'핵심 의미 자기 확인 필요'}
 }else if(q.kind==='calc'&&!g.correct){
  const row=g.rows.find(r=>r.status!=='correct');
  kind=row.status==='missing'?'missing':row.status==='unit'?'unit':['format','unit-or-format'].includes(row.status)?'format':'numeric';
  step=row.label;actual=a.value?.[row.key]||'미응답';expected=row.explain;
  detail='계산 확인 '+g.rows.filter(r=>r.status==='correct').length+'/'+g.rows.length+'단계 · 첫 미충족 단계입니다.';
 }else if(q.kind==='choice'&&!g.correct){
  kind=a.value===null||a.value===undefined?'missing':'choice';step='선택지';actual=q.options[a.value]||'미응답';expected=q.answer;detail=q.explain;
 }
 if(!kind&&q.kind!=='text'&&g.correct&&['불확실','추측'].includes(a.confidence)){kind='uncertain';step='확신도';actual=a.confidence}
 if(!kind)return null;
 const spec=ROOT_STEPS[kind],reported=reasons.includes(a.reason)?a.reason:null;
 return {uid:q.uid,id:q.id,seed:s.tasks[i].seed,session:s.id,index:i,at:s.completed,kind,questionKind:q.kind,focus:q.focus,label:spec.label,rank:spec.rank,action:spec.action,step,actual,expected,detail,reported,reportedAction:reported?ROOT_SELF[reported]:'',linked:(q.links||[]).map(l=>l.id)};
}
function rootReviewPlans(v,now=Date.now(),course=null,stage=null,avoid=[],targetIds=null){
 if(!Array.isArray(v?.history)||!Number.isFinite(now))return [];
 const target=targetIds?new Set(targetIds):null,seen=new Set(),by=new Map();
 // A later submitted result for the same ID replaces an earlier observation; repeated seeds never multiply the count.
 const history=v.history.filter(s=>coachSafeAt(s?.completed,now)).slice().sort((a,b)=>b.completed-a.completed||b.id-a.id);
 for(const s of history){
  if(!Array.isArray(s.tasks)||!Array.isArray(s.answers))continue;
  for(let i=s.tasks.length-1;i>=0;i--){
   const t=s.tasks[i],q=task(t),u=q&&units.get(q.uid),a=s.answers[i];
   if(!u||!a?.locked||course&&u.course!==course||stage&&u.stage!==stage||target&&!target.has(q.uid))continue;
   const family=t.kind+':'+t.id;if(seen.has(family))continue;seen.add(family);
   if(avoid.includes(q.uid)||(q.links||[]).some(l=>avoid.includes(l.id)))continue;
   const obs=rootObservation(q,a,s,i);if(!obs)continue;
   if(!by.has(q.uid))by.set(q.uid,[]);by.get(q.uid).push(obs);
  }
 }
 return [...by.entries()].map(([uid,rows])=>{
  rows.sort((a,b)=>b.rank-a.rank||b.at-a.at||a.id.localeCompare(b.id));
  const primary=rows[0],u=units.get(uid),kind=primary.questionKind;
  const fixedAlternatives=[...fixed].filter(([id,q])=>q.uid===uid&&id!==primary.id).sort((a,b)=>Number(b[1].focus===primary.focus)-Number(a[1].focus===primary.focus));
  const numericIds=[...new Set([...(CALC?.ids||[]),...(CALC?.advancedIds||[])])].filter(id=>CALC.uid(id)===uid);
  const check=kind==='text'?null:kind==='calc'&&numericIds.includes(primary.id)?'calc':fixedAlternatives.length?'choice':null;
  const alternatives=check==='calc'?[primary.id,...numericIds.filter(id=>id!==primary.id).slice(0,1)]:check==='choice'?fixedAlternatives.slice(0,3).map(([id])=>id):[];
  return {uid,course:u.course,stage:u.stage,primary,count:rows.length,sameKind:rows.filter(r=>r.kind===primary.kind).length,observations:rows.slice(0,3),check,alternatives};
 }).sort((a,b)=>b.primary.rank-a.primary.rank||b.sameKind-a.sameKind||b.primary.at-a.primary.at||a.uid.localeCompare(b.uid));
}
function makeRootCheck(v,uid,seed,now,avoid=[]){
 if(!valid(v)||v.active||!seedOK(seed)||!int(now,0,Number.MAX_SAFE_INTEGER)||v.seq>=1e9)return null;
 const p=rootReviewPlans(v,now,null,null,avoid,[uid])[0];if(!p?.check||!p.alternatives.length)return null;
 const random=rng((seed+v.seq*7919)>>>0);let tasks=[];
 if(p.check==='calc'){
  const used=new Set(v.history.flatMap(s=>s.tasks.filter(t=>t.kind==='calc').map(t=>t.id+':'+t.seed)));
  // New number variant of the observed type, then an alternate family when available.
  for(const id of p.alternatives){let n=random(1000000001);while(used.has(id+':'+n))n=(n+1)%1000000001;tasks.push({id,kind:'calc',seed:n})}
 }else tasks=p.alternatives.map(id=>({id,kind:'choice',seed:random(1000000001)}));
 const s={version:V,id:v.seq+1,course:p.course,stage:p.stage,mode:p.check==='calc'?'calc':'drill',uid,started:now,deadline:null,cursor:0,tasks,answers:tasks.map(t=>emptyAnswer(task(t))),completed:null,end:null};
 return validSession(s,false)?s:null;
}

return {version:V,fresh,rootReviewPlans,makeRootCheck,valid,validSession,task,gradeField,grade,answered,emptyAnswer,makeSession,finish,retentionInfo,summary,expired,diagnosis,previousSignals,recommend,area,coverage,coachEvidence,coachLinks,coachRoute,coachPlans,pathProfile,pathProfiles,makePathSession,transferStats,transferCount:transfer.size,reasoningCount:reasoning.size,reasoningStats,integratedCount:integrated.size,integratedStats,examCaseOptions,examCalcOptions,examCaseCount:examIntegrated.size,examCalcCount:CALC?.advancedIds?.length||0,examCaseStats:(v,course,stage,avoid=[])=>rubricStats(v,course,stage,avoid,examIntegrated,'integrate'),hypothesisCount:hypothesis.size,hypothesisStats,sealHypothesis,setReasoningCheck,setJudgment,metaProfile,metaRecommendation,assistantSupplement,units:[...units.values()],reasons,counts:{fixed:fixed.size,templates:CALC?.ids.length||0,written:written.size},numericUnits:[...new Set((CALC?.ids||[]).map(id=>CALC.uid(id)))]};
})();
