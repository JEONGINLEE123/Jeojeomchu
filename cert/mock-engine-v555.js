/* Isolated mock candidate. Does not read or write any existing study state. */
window.CERT_MOCK_V555=(()=>{
'use strict';
const theory=window.CERT_MOCK_THEORY_V555, practical=window.CERT_MOCK_PRACTICAL_V555;
const subjects=['전기자기학','전력공학','전기기기','회로이론','전기설비기술기준'];
const duration=Object.freeze({theory:150,practical:120});
const has=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const answer=(answers,id)=>answers&&has(answers,id)?answers[id]:undefined;
const validChoice=(q,a)=>Number.isInteger(a)&&a>=0&&a<q.options.length;
function gradeTheory(answers){
 const rows=theory.map(q=>{const a=answer(answers,q.id);return {id:q.id,subject:q.subject,unit:q.unit,answered:validChoice(q,a),correct:validChoice(q,a)&&a===q.correct};});
 const groups=subjects.map(subject=>{const part=rows.filter(x=>x.subject===subject);const correct=part.filter(x=>x.correct).length;return {subject,total:part.length,answered:part.filter(x=>x.answered).length,correct,score:correct*5};});
 const score=rows.filter(x=>x.correct).length;
 return {rows,groups,score,answered:rows.filter(x=>x.answered).length,pass:score>=60&&groups.every(x=>x.score>=40)};
}
function gradePractical(points){
 let earned=0,reviewed=0,total=0;
 for(const q of practical)for(const [i,c] of q.criteria.entries()){
  const max=c[1],a=answer(points,q.id+':'+i);total++;
  if(Number.isInteger(a)&&a>=0&&a<=max){earned+=a;reviewed++;}
 }
 return {earned,reviewed,total,complete:reviewed===total,score:reviewed===total?earned:null};
}
function remaining(start,minutes,now){
 if(!Number.isFinite(start)||!Number.isFinite(now)||!Number.isFinite(minutes)||minutes<=0)return 0;
 return Math.max(0,Math.min(minutes*60,Math.ceil((start+minutes*60000-now)/1000)));
}
return Object.freeze({subjects:Object.freeze(subjects),duration,gradeTheory,gradePractical,remaining});
})();
