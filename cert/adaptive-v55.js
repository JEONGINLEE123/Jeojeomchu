/* v5.5 adaptive policy: evidence-based scheduling heuristic, not a validated forgetting curve. */
window.CERT_ADAPTIVE=(()=>{
'use strict';
const OFFSETS=[1,3,7,14,21,30],DAY=86400000;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const dayOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const addDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+DAY*n).toISOString().slice(0,10);
const distance=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/DAY);
const empty=()=>({version:1,interval:30,extraDue:null,log:[]});
function valid(a){
 if(!a||a.version!==1||!Number.isInteger(a.interval)||a.interval<7||a.interval>90||!(a.extraDue===null||dayOK(a.extraDue))||!Array.isArray(a.log)||a.log.length>64)return false;
 return a.log.every(r=>r&&['initial','milestone','maintenance','reinforce','course'].includes(r.kind)&&Number.isInteger(r.stage)&&r.stage>=0&&r.stage<=7&&Number.isInteger(r.independent)&&Number.isInteger(r.total)&&r.total>=1&&r.total<=25&&r.independent>=0&&r.independent<=r.total&&typeof r.passed==='boolean'&&dayOK(r.date)&&Number.isFinite(r.at)&&r.at>=0&&dayOK(r.scheduled)&&(!r.passed||r.kind==='initial'||r.kind==='course'||r.independent===r.total));
}
const evidence=a=>valid(a)?a:empty();
function baseMemory(m,day,now){
 if(!m?.practiceSeen||!dayOK(m.learnedOn)||!Array.isArray(m.initial)||!Array.isArray(m.reviews))return null;
 let stage=m.initial.length<3?0:Math.min(7,m.reviews.length+1),prior=m.reviews.at(-1)?.date||m.initial.at(-1)?.date||m.learnedOn;
 if(!dayOK(prior))return null;
 let a=evidence(m.adaptive),kind=stage===0?'initial':stage===7?'maintenance':'milestone',date,label;
 if(stage===0){date=m.learnedOn;label='첫 인출 '+m.initial.length+'/3'}
 else if(stage<=6){date=[addDay(m.learnedOn,OFFSETS[stage-1]),addDay(prior,1)].sort().at(-1);label='기준 +'+OFFSETS[stage-1]+'일 기억 복습'}
 else{date=addDay(dayOK(m.maintenanceOn)?m.maintenanceOn:prior,a.interval);label='장기 유지 복습 · '+a.interval+'일 간격'}
 let scheduled=date;if(dayOK(m.retryDay)&&m.retryDay>date)date=m.retryDay;
 let wait=Number(m.retryAt)>now?Number(m.retryAt):0;
 return {stage,kind,date,scheduled,label,available:date<=day&&!wait,overdue:date<day,wait,count:stage===0?Math.min(3,3-m.initial.length):2,interval:stage===7?a.interval:null,failures:a.log.slice(-5).filter(r=>!r.passed).length};
}
function memoryTask(m,day,now){
 let base=baseMemory(m,day,now);if(!base)return null;
 let a=evidence(m.adaptive),last=m.reviews.at(-1)?.date;
 // An extra check is separate evidence and cannot replace a due milestone.
 if(base.kind==='milestone'&&base.stage>=2&&last&&dayOK(a.extraDue)&&a.extraDue>last&&a.extraDue<base.scheduled&&day<base.scheduled){
  let count=a.log.slice(-5).filter(r=>!r.passed).length>=2?3:2;
  return {...base,kind:'reinforce',date:a.extraDue,scheduled:a.extraDue,label:'개인별 중간 확인 · '+count+'문제',available:a.extraDue<=day,overdue:a.extraDue<day,wait:0,count,interval:null};
 }
 return base;
}
function outcome(m,task,stat,now,day){
 const a=evidence(m.adaptive),kind=task.kind||(task.stage===0?'initial':task.stage===7?'maintenance':'milestone');
 let row={kind,stage:task.stage,independent:stat.independent,total:stat.total,passed:!!stat.passed,date:day,at:now,scheduled:dayOK(task.scheduled)?task.scheduled:task.date};
 let log=[...a.log,row].slice(-64),interval=a.interval,extraDue=a.extraDue;
 if(kind==='reinforce')extraDue=stat.passed?null:addDay(day,1);
 else if(kind==='milestone'&&stat.passed){
  extraDue=null;
  let failures=log.filter(r=>r.kind!=='reinforce'&&r.kind!=='course').slice(-5).filter(r=>!r.passed).length;
  if(task.stage===6)interval=failures>=2?7:failures===1?14:30;
  else if(failures){
   let next=[addDay(m.learnedOn,OFFSETS[task.stage]),addDay(day,1)].sort().at(-1),gap=distance(day,next);
   if(gap>=2)extraDue=addDay(day,Math.max(1,Math.floor(gap/2)));
  }
 }else if(kind==='maintenance'&&stat.passed){
  let failed=false;
  for(let i=a.log.length-1;i>=0;i--){let r=a.log[i];if(r.kind!=='maintenance')continue;if(r.passed)break;failed=true}
  interval=clamp(Math.round(interval*(failed?0.5:1.5)),7,90);
  extraDue=null;
 }
 return {version:1,interval,extraDue,log};
}
function priority(t,day){
 const overdue=Math.max(0,distance(t.date,day)||0);
 return overdue*4+Math.min(5,t.failures||0)*2+((t.taskKind||t.kind)==='reinforce'?1:t.stage===0?2:0);
}
function sortMemory(a,b,day){
 const readiness=Number(!!b.available)-Number(!!a.available);
 const urgency=a.available&&b.available?priority(b,day)-priority(a,day):0;
 return readiness||urgency||a.date.localeCompare(b.date)||String(a.cid??a.id).localeCompare(String(b.cid??b.id),undefined,{numeric:true});
}
function courseOutcome(old,rec,s,passed,now,day){
 const a=evidence(old?.adaptive);
 let interval=a.interval;
 const wasMaintenance=Boolean(old&&old.reviews.length>=OFFSETS.length);
 if(!s.review)return old?.adaptive&&valid(old.adaptive)?{...a,extraDue:null}:null;
 const eligible=wasMaintenance&&old.mastered&&day>=old.due&&day>old.lastDate;
 let failed=false;
 for(let i=a.log.length-1;i>=0;i--){let r=a.log[i];if(r.kind!=='course'||r.stage!==7)continue;if(r.passed)break;failed=true}
 if(eligible&&passed){interval=clamp(Math.round(interval*(failed?0.5:1.5)),7,90)}
 else if(wasMaintenance&&!passed){interval=clamp(Math.round(interval/2),7,90)}
 else if(passed&&old?.mastered&&rec.reviews.length===6&&old.reviews.length===5){let n=a.log.slice(-5).filter(r=>!r.passed).length;interval=n>=2?7:n===1?14:30}
 const row={kind:'course',stage:wasMaintenance?7:Math.min(6,(old?.reviews.length||0)+1),independent:rec.correct,total:2,passed:Boolean(passed),date:day,at:now,scheduled:dayOK(old?.due)?old.due:day};
 return {version:1,interval,extraDue:null,log:[...a.log,row].slice(-64)};
}
function strongUnit(x,cid,day){
 const m=x?.memory?.units?.[cid],master=x?.mastery?.[cid];
 if(!(master?.pct>=75)||Object.values(x?.unresolved||{}).some(r=>r?.cid===cid))return false;
 let recent=dayOK(m?.learnedOn)&&distance(m.learnedOn,day)>=0&&distance(m.learnedOn,day)<=14;
 const last=m?.reviews?.at(-1)?.date;
 if(dayOK(last)&&distance(last,day)>=0&&distance(last,day)<=14)recent=true;
 if(evidence(m?.adaptive).log.at(-1)?.passed===false)return false;
 return recent&&Array.isArray(m?.initial)&&m.initial.filter(r=>r&&!r.legacy).length>=3&&new Set(m.initial.map(r=>r.family)).size>=3;
}
function practicePlan({x,g,step,unit,questions,graph,day}){
 let base=Math.min(step.n,questions.length);
 if(!unit||!['practice','repair'].includes(step.kind)||base<1)return null;
 let last=(g.results||[]).slice().reverse().find(r=>r.cid===unit.id&&r.kind==='lesson'),own=x.mastery?.[unit.id];
 let weak=questions.filter(q=>{let r=x.records?.[q.id];return r&&(r.last===false||r.conf===0)});
 let deps=graph?.[unit.id]||[],strong=deps.length>0&&deps.every(cid=>strongUnit(x,cid,day)),assisted=last?.assistedCorrect;
 let missing=deps.some(cid=>{let labs=(x.skillLab?.log||[]).filter(r=>r.cid===cid),recent=labs.at(-1);return recent&&recent.date===day&&recent.answers?.some(r=>!r.correct)});
 let foundation=step.kind==='repair'||assisted===false||own&&own.pct<75||weak.length>=2||missing;
 let unseen=questions.filter(q=>!x.records?.[q.id]&&q.id!==unit.completion&&!(g.used||[]).includes(q.id)),families=new Set(unseen.map(q=>q.f)),hasTransfer=unseen.some(q=>q.level>=2||q.id===unit.transfer);
 if(foundation){
  let count=Math.min(questions.length,base+(step.kind==='repair'?0:1),Math.max(base,7));
  return {version:1,track:'foundation',base,count,cap:count,reason:assisted===false?'assisted':missing?'prerequisite':step.kind==='repair'?'repair':'weak',extended:false};
 }
 if(step.kind==='practice'&&base>=5&&assisted===true&&strong&&families.size>=3&&hasTransfer)return {version:1,track:'fast',base,count:3,cap:Math.min(questions.length,base+1,Math.max(base,7)),reason:'verified-prerequisites',extended:false};
 return {version:1,track:'balanced',base,count:base,cap:base,reason:'ordinary',extended:false};
}
function validPlan(a){
 return !!a&&a.version===1&&['foundation','fast','balanced'].includes(a.track)&&['assisted','prerequisite','repair','weak','verified-prerequisites','ordinary'].includes(a.reason)&&Number.isInteger(a.base)&&a.base>=1&&a.base<=25&&Number.isInteger(a.count)&&a.count>=1&&a.count<=25&&Number.isInteger(a.cap)&&a.cap>=a.count&&a.cap<=25&&typeof a.extended==='boolean';
}
function choosePractice(pool,plan,unit,x,g,unique){
 let p=pool.slice(),used=new Set(g.used||[]);
 let weak=new Set(p.filter(q=>{let r=x.records?.[q.id];return r&&(r.last===false||r.conf===0)}).map(q=>q.f));
 let known=q=>!!x.records?.[q.id]||used.has(q.id),transfer=q=>q.level>=2||q.id===unit.transfer;
 if(plan.track==='foundation')p.sort((a,b)=>Number(a.id===unit.completion)-Number(b.id===unit.completion)||Number(!weak.has(a.f))-Number(!weak.has(b.f))||Number(known(a))-Number(known(b))||(a.level||1)-(b.level||1));
 else if(plan.track==='fast')p=p.filter(q=>!known(q)&&q.id!==unit.completion).sort((a,b)=>Number(transfer(b))-Number(transfer(a))||(b.level||1)-(a.level||1));
 return unique(p,plan.count);
}
function fastPass(session,questions,unit){
 return session.ids.length===3&&session.ids.every(id=>{let a=session.answers[id];return a?.ok===true&&a.conf>0&&a.recall===true})&&session.seenAtStart===0&&new Set(questions.map(q=>q.f)).size===3&&questions.some(q=>q.level>=2||q.id===unit.transfer);
}
function prerequisiteCheck(x,cid,rows,knowledge,day){
 if(!knowledge||!Number.isInteger(cid)||!knowledge.graph[cid]?.length)return null;
 if((x.skillLab?.log||[]).some(r=>r.date===day&&Number.isInteger(r.target)&&r.target!==r.cid))return null;
 let d=knowledge.diagnose(rows,cid,day);
 if(!d||d.depth!==1||d.row.status!=='weak')return null;
 return d;
}
return {version:1,OFFSETS,empty,valid,evidence,baseMemory,memoryTask,outcome,priority,sortMemory,courseOutcome,practicePlan,validPlan,choosePractice,fastPass,prerequisiteCheck,strongUnit,dayOK,addDay,distance};
})();
