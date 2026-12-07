/* v5.41–5.45 quality candidate: pure, read-only evidence and calendar allocation. */
window.CERT_QUALITY_V545=(()=>{
'use strict';
const DAY=86400000,arr=x=>Array.isArray(x)?x:[],iso=n=>new Date(n).toISOString().slice(0,10);
function day(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&iso(n)===s?n:null}
const validAt=(at,now)=>Number.isFinite(at)&&at>=0&&at<=now;
const sourceRegistry=Object.freeze([
 {id:'elec',name:'전기산업기사',from:'2027-01-01',to:'2029-12-31',url:'https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=2140',notes:'게시 기간 확인. 첨부 원문과 KEC 세부 조문·예외는 미확보/미대조.'},
 {id:'safety',name:'산업안전산업기사',from:'2027-01-01',to:'2029-12-31',url:'https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=2381',notes:'게시 기간 확인. 2027년 과목·세세항목 및 작업형 영상 기준은 첨부 원문 확인 전 확정하지 않음.'},
 {id:'fire',name:'소방설비산업기사(전기)',from:'2026-01-01',to:'2027-12-31',url:'https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=2910',notes:'게시 기간 확인. NFPC/NFTC 시행일·세부 수치와 예외 대조 필요.'}
].map(s=>Object.freeze({...s,listingChecked:'2026-12-08',attachment:'unavailable',sha256:null,verifiedItems:null})));
function scopeAudit(guide,electric,courses){
 const catalog=[{id:'elec-theory',units:arr(electric?.units)},...arr(courses)],all=new Set(catalog.flatMap(c=>arr(c.units).map(u=>u.id)));
 return catalog.map(c=>{const own=new Set(arr(c.units).map(u=>u.id)),g=arr(guide).find(g=>g.id===c.id),refs=new Set(arr(g?.rows).flatMap(r=>arr(r[1])));
 return {id:c.id,total:own.size,linked:[...own].filter(id=>refs.has(id)).length,missing:[...own].filter(id=>!refs.has(id)),cross:[...refs].filter(id=>all.has(id)&&!own.has(id)),unknown:[...refs].filter(id=>!all.has(id)),officialItems:null}});
}
function auditTextbooks(electric,courses,inquiry,teachers){
 const nonempty=s=>typeof s==='string'&&s.trim().length>0,pair=x=>Array.isArray(x)&&nonempty(x[0])&&nonempty(x[1]),rows=[];
 for(const u of arr(electric?.units)){const d=inquiry?.[u.id],missing=[];if(!arr(u.terms).length||!arr(u.terms).every(pair))missing.push('기초 용어');if(!nonempty(u.formula)||!nonempty(u.summary))missing.push('기초 공식/설명');if(!d||!arr(d.sections).length||!arr(d.sections).every(s=>Array.isArray(s)&&nonempty(s[0])&&arr(s[1]).length&&s[1].every(nonempty)))missing.push('탐구 본문');if(!arr(d?.terms).length||!arr(d?.terms).every(pair))missing.push('탐구 용어');if(!arr(d?.thoughts).length)missing.push('사고력 문항');rows.push({id:u.id,course:'elec-theory',missing})}
 for(const c of arr(courses)){const t=arr(teachers).find(x=>x?.courseId===c.id);for(const u of arr(c.units)){const d=t?.units?.[u.id],missing=[];if(!nonempty(u.terms)||!nonempty(u.concept)||!nonempty(u.example))missing.push('기초 설명');if(!d||!arr(d.sections).length||!arr(d.sections).every(s=>nonempty(s.title)&&arr(s.paragraphs).length&&s.paragraphs.every(nonempty)))missing.push('상세 본문');if(!arr(d?.deepTerms).length||!arr(d?.deepTerms).every(pair))missing.push('심층 용어');if(!arr(d?.examples).length||!arr(d?.examples).every(x=>nonempty(x.q)&&arr(x.steps).length&&x.steps.every(nonempty)))missing.push('풀이 예제');if(!arr(d?.checks).length||!arr(d?.checks).every(x=>nonempty(x.q)&&nonempty(x.a)))missing.push('이해 확인');if(!arr(d?.deepThoughts).length)missing.push('사고력 문항');rows.push({id:u.id,course:c.id,missing})}}
 return {rows,issues:rows.filter(r=>r.missing.length),checked:rows.length,structureOnly:true};
}
function evidence({courses=[],electric=null,records={},logs=[],practice=null,engine=null,now=Date.now(),today,groups=[]}={}){
 const todayMs=day(today),rows=Object.fromEntries(arr(courses).flatMap(c=>arr(c.units).map(u=>[u.id,{id:u.id,course:c.id,stage:u.stage,regular:{correct:0,wrong:0,helped:0,missing:0,unknown:0},practice:{correct:0,wrong:0,format:0,missing:0},transfer:{firstCorrect:0,firstWrong:0,firstMissing:0,latestCorrect:0,latestWrong:0,latestMissing:0,repeat:0},manual:{met:0,notMet:0,unchecked:0,missing:0},retentionDates:0}])));
 const recent=at=>validAt(at,now)&&now-at<=30*DAY,newest=new Map();
 for(const l of arr(logs)){const u=rows[l?.uid];if(!u||u.course!==l.course||!recent(l.at))continue;const old=newest.get(l.uid);if(!old||old.at<=l.at)newest.set(l.uid,l)}
 for(const c of arr(courses))for(const u of arr(c.units)){const r=rows[u.id],l=newest.get(u.id);if(l)for(const q of arr(u.quiz)){const a=l.answers?.[q.id];if(!a||!Number.isInteger(a.choice)||a.choice<0||a.choice>=arr(q.o).length)r.regular.missing++;else if(a.helped===true)r.regular.helped++;else if(a.helped!==false)r.regular.unknown++;else if(a.choice===q.a)r.regular.correct++;else r.regular.wrong++}
 const m=records?.[u.id];r.retentionDates=new Set(arr(m?.reviews).filter(d=>day(d)!==null&&todayMs!==null&&day(d)<=todayMs&&day(m?.firstDate)!==null&&d>m.firstDate)).size;}
 const latest=new Map(),first=new Map(),count=new Map();
 if(engine?.validSession&&engine.task&&engine.grade&&engine.answered){const history=arr(practice?.history).filter(s=>validAt(s?.completed,now)&&engine.validSession(s,true)).slice().sort((a,b)=>a.completed-b.completed||a.id-b.id);
 for(const s of history)for(let i=0;i<s.tasks.length;i++){const t=s.tasks[i],q=engine.task(t),a=s.answers[i];if(!q||!rows[q.uid]||!a)continue;
 const key=q.uid+':'+t.kind+':'+t.id,sub=engine.answered(q,a),g=engine.grade(q,a);
 if(s.mode==='transfer'&&q.kind==='choice'){const result=!sub?'missing':g.correct?'correct':'wrong';if(!first.has(key))first.set(key,result);count.set(key,(count.get(key)||0)+1);if(recent(s.completed))latest.set('transfer:'+key,{uid:q.uid,group:'transfer',key,result});continue}
 if(!recent(s.completed))continue;
 const manual=q.kind==='text',result=manual?(!sub?'missing':a.self===true?'met':a.self===false?'notMet':'unchecked'):!sub?'missing':g.correct?'correct':arr(g.rows).some(x=>['unit','unit-or-format','format','invalid'].includes(x.status))?'format':'wrong';
 latest.set((manual?'manual:':'practice:')+key,{uid:q.uid,group:manual?'manual':'practice',result});}}
 const cap=s=>s[0].toUpperCase()+s.slice(1);
 for(const r of latest.values()){const out=rows[r.uid][r.group];if(r.group==='transfer'){out['latest'+cap(r.result)]++;out['first'+cap(first.get(r.key))]++;if(count.get(r.key)>1)out.repeat++}else out[r.result]++}
 const electricDates=Object.entries(electric?.memory?.units||{}).filter(([k,m])=>/^\d+$/.test(k)&&Number(k)<51&&m).map(([id,m])=>({id:Number(id),dates:new Set(arr(m.reviews).filter(x=>day(x?.date)!==null&&todayMs!==null&&day(x.date)<=todayMs&&validAt(x.at,now)&&day(m.learnedOn)!==null&&x.date>m.learnedOn).map(x=>x.date)).size}));
 const overlaps=arr(groups).map(g=>[...new Set(arr(g))].filter(id=>rows[id]&&(rows[id].regular.wrong+rows[id].practice.wrong+rows[id].transfer.latestWrong)>0)).filter(g=>g.length>1);
 return {rows:Object.values(rows),electricDates,overlaps,archived:Number.isSafeInteger(practice?.archived)?practice.archived:0};
}
// Planning burden only. Do not change actual due dates, mastery or stored sessions.
function allocation({start,end,units=[],reviews=[],available=()=>true,weight=()=>1}={}){
 const a=day(start),b=day(end);if(a===null||b===null||b<a||b-a>370*DAY)return {days:[],unallocated:arr(units).length,unplacedReviews:0};
 const days=[];for(let n=a;n<=b;n+=DAY){const date=iso(n),w=Number(weight(date));if(available(date)&&Number.isFinite(w)&&w>0)days.push({date,n,weight:w,reviews:0,units:[]})}
 const keys=new Set();let unplacedReviews=0;
 for(const r of arr(reviews).slice().sort((x,y)=>String(x?.date).localeCompare(String(y?.date)))){const n=day(r?.date);if(n===null||n>b||!['electric','course'].includes(r.kind)||!['string','number'].includes(typeof r.id))continue;const key=r.kind+':'+r.id;if(keys.has(key))continue;keys.add(key);const d=days.find(d=>d.n>=Math.max(n,a));if(d)d.reviews++;else unplacedReviews++}
 const effective=d=>d.weight/(1+Math.min(2,d.reviews)*0.5),total=days.reduce((s,d)=>s+effective(d),0);let cumulative=0,from=0;const pending=arr(units);
 for(const d of days){cumulative+=effective(d);const to=Math.min(pending.length,Math.max(from,Math.ceil(pending.length*cumulative/total-1e-10)));d.units=pending.slice(from,to);from=to;delete d.n}
 return {days,unallocated:pending.length-from,unplacedReviews};
}
return Object.freeze({sourceRegistry,scopeAudit,auditTextbooks,evidence,allocation});
})();