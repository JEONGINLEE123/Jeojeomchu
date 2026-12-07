/* v5.9 supplementary practice v1: pure model. No network, storage or mutation of old courses. */
window.CERT_PRACTICE_V59=(()=>{
'use strict';
const V=1,MAX=80,BUDGET=180000,REVIEW_LIMIT=200000,WR=window.CERT_WRITTEN,CALC=window.CERT_CALC_V59,CS=window.CERT_COURSES||[],BANK=window.CERT_PRACTICE_BANK_V1||[],TEXT_BANK=window.CERT_PRACTICE_TEXT_V1||[];
const units=new Map(CS.flatMap(c=>c.units.map(u=>[u.id,{id:u.id,title:u.title,stage:u.stage,course:c.id}])));
const courseIds=new Set(CS.map(c=>c.id)),fixed=new Map(),written=new Map(),counts=Object.create(null),textCounts=Object.create(null);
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
const reasons=['개념','공식','계산','단위','독해','찍음','기타'],modes=['drill','calc','repair','mock'],kinds=['choice','calc','text'];
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b,seedOK=s=>int(s,0,1000000000);
for(const row of BANK){const [uid,prompt,answer,b,c,d,explain,focus]=row;if(row.length!==8||!units.has(uid)||row.some(x=>typeof x!=='string'||!x.trim())||new Set([answer,b,c,d]).size!==4)throw Error('Invalid practice bank '+uid);counts[uid]=(counts[uid]||0)+1;fixed.set('q-'+uid+'-'+counts[uid],{uid,prompt,answer,choices:[answer,b,c,d],explain,focus})}
// New native written IDs are separate; legacy q-* text sessions reconstruct unchanged.
for(const row of TEXT_BANK){const [uid,prompt,answer,rubric,focus]=row;if(row.length!==5||units.get(uid)?.stage!=='실기'||row.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid written practice bank '+uid);textCounts[uid]=(textCounts[uid]||0)+1;written.set('t-'+uid+'-'+textCounts[uid],{uid,prompt,answer,explain:rubric,rubric,focus})}
function rng(seed){let x=(seed>>>0)||1;return max=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*max)}}
function shuffle(items,r){let a=[...items];for(let i=a.length-1;i>0;i--){let j=r(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const fresh=()=>({version:V,seq:0,active:null,history:[],archived:0});
function task(t){
 if(!obj(t)||!kinds.includes(t.kind)||typeof t.id!=='string'||!seedOK(t.seed))return null;
 if(t.kind==='calc'){let q=CALC?.make(t.id,t.seed);return q?{...q,kind:t.kind}:null}
 if(t.kind==='text'&&written.has(t.id))return {...written.get(t.id),id:t.id,kind:'text'};
 let b=fixed.get(t.id);if(!b)return null;if(t.kind==='text')return {...b,id:t.id,kind:'text'};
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
const emptyAnswer=q=>({value:q.kind==='choice'?null:q.kind==='text'?'':{},confidence:null,reason:'',locked:false,self:null});
function answered(q,a){return !!a&&(q.kind==='choice'?int(a.value,0,3):q.kind==='text'?typeof a.value==='string'&&!!a.value.trim():q.fields.every(f=>typeof a.value?.[f.key]==='string'&&!!a.value[f.key].trim()))}
function grade(q,a){
 if(q.kind==='text')return {kind:'text',status:answered(q,a)?'manual':'missing',correct:null,rows:[]};
 if(q.kind==='choice')return {kind:'choice',status:a?.value===null||a?.value===undefined?'missing':a.value===q.correct?'correct':'incorrect',correct:a?.value===q.correct,rows:[]};
 let rows=q.fields.map(f=>({...f,...gradeField(f,a?.value?.[f.key]??'')})),correct=rows.every(r=>r.status==='correct');return {kind:'calc',status:correct?'correct':rows.every(r=>r.status==='missing')?'missing':'incorrect',correct,rows}
}
function validAnswer(q,a,done){
 if(!obj(a)||![null,'확실','불확실','추측'].includes(a.confidence)||typeof a.reason!=='string'||a.reason!==''&&!reasons.includes(a.reason)||typeof a.locked!=='boolean'||![null,true,false].includes(a.self)||a.self!==null&&(!done||q.kind!=='text'||!answered(q,a)))return false;
 if(q.kind==='choice')return a.value===null||int(a.value,0,3);
 if(q.kind==='text')return typeof a.value==='string'&&a.value.length<=500;
 return obj(a.value)&&Object.entries(a.value).every(([k,v])=>q.fields.some(f=>f.key===k)&&typeof v==='string'&&v.length<=180)
}
function validSession(s,done){
 if(!obj(s)||s.version!==V||!int(s.id,1,1e9)||!courseIds.has(s.course)||!['필기','실기'].includes(s.stage)||!modes.includes(s.mode)||!int(s.started,0,Number.MAX_SAFE_INTEGER)||!Array.isArray(s.tasks)||s.tasks.length<1||s.tasks.length>20||!int(s.cursor,0,s.tasks.length-1)||!Array.isArray(s.answers)||s.answers.length!==s.tasks.length)return false;
 if(s.uid!==null&&(!units.has(s.uid)||units.get(s.uid).course!==s.course||units.get(s.uid).stage!==s.stage)||s.mode==='repair'&&s.uid===null||s.mode==='mock'&&s.uid!==null)return false;
 if(s.mode==='mock'){if(!int(s.deadline,s.started+60000,s.started+120*60000))return false}else if(s.deadline!==null)return false;
 if(done){if(!int(s.completed,s.started,Number.MAX_SAFE_INTEGER)||!['finished','timeout'].includes(s.end)||s.end==='timeout'&&(s.deadline===null||s.completed<s.deadline)||s.end==='finished'&&s.deadline!==null&&s.completed>=s.deadline)return false}
 else if(s.completed!==null||s.end!==null)return false;
 let unique=new Set(),fixedIds=new Set();
 for(let i=0;i<s.tasks.length;i++){let t=s.tasks[i],q=task(t),u=q&&units.get(q.uid);if(!u||u.course!==s.course||u.stage!==s.stage||s.uid!==null&&q.uid!==s.uid||s.mode==='calc'&&q.kind!=='calc'||s.mode!=='mock'&&q.kind==='text'||s.mode==='mock'&&s.stage==='필기'&&q.kind!=='choice'||!validAnswer(q,s.answers[i],done))return false;
  let k=t.kind+':'+t.id+':'+t.seed;if(unique.has(k)||q.kind!=='calc'&&fixedIds.has(t.id))return false;unique.add(k);if(q.kind!=='calc')fixedIds.add(t.id);
  if(done&&!s.answers[i].locked||!done&&s.mode==='mock'&&s.answers[i].locked)return false;
 }return true
}
function valid(v){
 if(!obj(v)||v.version!==V||!int(v.seq,0,1e9)||!int(v.archived,0,v.seq)||!Array.isArray(v.history)||v.history.length>MAX||JSON.stringify(v.history).length>REVIEW_LIMIT||v.archived+v.history.length+(v.active?1:0)!==v.seq)return false;
 let last=v.archived;for(const s of v.history)if(!validSession(s,true)||s.id!==++last)return false;
 return v.active===null?last===v.seq:validSession(v.active,false)&&v.active.id===last+1&&v.active.id===v.seq
}
function makeSession(v,course,stage,mode,uid,seed,now,avoid=[]){
 if(!WR||!CALC||!valid(v)||v.active||v.seq>=1e9||!courseIds.has(course)||!['필기','실기'].includes(stage)||!modes.includes(mode)||!seedOK(seed)||!int(now,0,Number.MAX_SAFE_INTEGER)||mode==='repair'&&!uid||mode==='mock'&&uid!==null)return null;
 if(uid!==null&&(!units.has(uid)||units.get(uid).course!==course||units.get(uid).stage!==stage))return null;
 let r=rng((seed+v.seq*7919)>>>0),allowed=[...units.values()].filter(u=>u.course===course&&u.stage===stage&&(uid===null||uid===u.id)&&!avoid.includes(u.id));if(!allowed.length)return null;
 let selected=[],seenFixed=new Set(v.history.flatMap(s=>s.tasks.filter(t=>t.kind!=='calc').map(t=>t.id))),seenCalc=new Set(v.history.flatMap(s=>s.tasks.filter(t=>t.kind==='calc').map(t=>t.id+':'+t.seed)));
 const rows=u=>shuffle([...fixed].filter(([,b])=>b.uid===u.id).map(([id])=>id),r).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b)));
 const variants=u=>shuffle(CALC.ids.filter(id=>CALC.uid(id)===u.id),r);
 const textRows=u=>shuffle([...written].filter(([,b])=>b.uid===u.id).map(([id])=>id),r).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b)));
 const addFixed=(id,kind)=>{if(id&&!selected.some(t=>t.id===id))selected.push({id,kind,seed:r(1000000001)})};
 const addCalc=id=>{if(!id)return;let seed=r(1000000001);while(seenCalc.has(id+':'+seed)||selected.some(t=>t.id===id&&t.seed===seed))seed=(seed+1)%1000000001;selected.push({id,kind:'calc',seed})};
 let order=shuffle(allowed,r);
 if(mode==='calc'){let list=order.flatMap(variants);if(!list.length)return null;for(let i=0;i<5;i++)addCalc(list[i%list.length])}
 else if(mode==='mock'){
  for(let u of order){let ns=variants(u),qs=rows(u),ts=textRows(u);if(stage==='실기'&&ns.length)addCalc(ns[0]);else if(stage==='실기')addFixed(ts[0]||qs[0],'text');else addFixed(qs[0],'choice')}
  // New practical mocks use authored open questions; old fixed-as-text IDs remain valid for saved sessions.
  let second=order.flatMap(u=>stage==='실기'?textRows(u):rows(u)).filter(id=>!selected.some(t=>t.id===id));for(let id of shuffle(second,r).sort((a,b)=>Number(seenFixed.has(a))-Number(seenFixed.has(b)))){if(selected.length>=20)break;addFixed(id,stage==='실기'?'text':'choice')}
 }else if(uid!==null){let u=allowed[0],ns=variants(u),qs=rows(u);if(ns.length){addCalc(ns[0]);for(let id of qs.slice(0,3))addFixed(id,'choice');addCalc(ns[1]||ns[0])}else for(let id of qs.slice(0,5))addFixed(id,'choice')}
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
function diagnosis(v,course=null,stage=null){
 let by=new Map(),latest=new Set();
 for(let s of (v?.history||[]).slice().reverse())for(let {q,a,g} of summary(s).rows){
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
 let d=new Date(now),sameDay=t=>{let a=new Date(t);return a.getFullYear()===d.getFullYear()&&a.getMonth()===d.getMonth()&&a.getDate()===d.getDate()},recent=(v?.history||[]).filter(s=>s.course===course&&s.stage===stage);
 if(recent.some(s=>sameDay(s.completed)&&s.mode==='repair'))return null;
 let hints=diagnosis(v,course,stage),prior=previousSignals(logs,course,stage),candidates=[...hints,...prior.filter(x=>!hints.some(y=>y.uid===x.uid)&&!recent.some(s=>s.completed>=x.at&&s.tasks.some(t=>task(t)?.uid===x.uid)))].sort((a,b)=>b.score-a.score);
 let weak=candidates.find(x=>x.score>=2&&records?.[x.uid]);if(weak)return {mode:'repair',uid:weak.uid,reason:'최근 답안에서 '+weak.signals[0].category+' 신호가 확인되어 관련 개념을 다시 설명하고 별도 문제로 확인합니다.'};
 let list=[...units.values()].filter(u=>u.course===course&&u.stage===stage);
 if(list.length&&list.every(u=>records?.[u.id]?.mastered)&&!recent.some(s=>s.mode==='mock'&&now-s.completed<7*86400000))return {mode:'mock',uid:null,reason:'기초 단원을 마쳤으므로 시간제한 자체 종합시험으로 취약 영역을 확인합니다. 공식 합격판정과는 별개입니다.'};
 return null
}
return {version:V,fresh,valid,validSession,task,gradeField,grade,answered,emptyAnswer,makeSession,finish,summary,expired,diagnosis,previousSignals,recommend,area,coverage,units:[...units.values()],reasons,counts:{fixed:fixed.size,templates:CALC?.ids.length||0,written:written.size},numericUnits:[...new Set((CALC?.ids||[]).map(id=>CALC.uid(id)))]};
})();
