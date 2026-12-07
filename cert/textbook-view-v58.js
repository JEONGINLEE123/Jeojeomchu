/* Read-only textbook adapter: original course and assessment objects are never changed. */
window.CERT_PRACTICAL_VIEW=(()=>{
 'use strict';
 const sources=[window.CERT_PRACTICAL_TEACHER,window.CERT_SAFETY_TEACHER,window.CERT_FIRE_TEACHER].filter(d=>d?.schemaVersion===1&&d.units&&typeof d.units==='object');
 const courseMap=new Map(sources.map(d=>[d.courseId,d]));
 const byId=new Map();
 for(const d of sources)for(const [id,t] of Object.entries(d.units))if(/^(?:ep(?:0[1-9]|1[0-6])|sa(?:0[1-9]|1[0-9]|20)|fi(?:0[1-9]|1[0-8]))$/.test(id)&&t.id===id&&Array.isArray(t.sections)&&Array.isArray(t.diagrams)&&Array.isArray(t.examples)&&Array.isArray(t.checks))byId.set(id,{d,t});
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const p=s=>'<p>'+esc(s)+'</p>';
 const unit=u=>byId.get(u?.id)?.t||null;
 const link=(url,label)=>typeof url==='string'&&/^https:\/\/(?:www\.q-net\.or\.kr|(?:www\.)?law\.go\.kr)\//.test(url)?'<a class="source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':'';
 function scope(d){const s=d?.scope;if(!s)return '';if(s.official){const o=s.official;return '<p class="footnote">공식 종목 정보: '+esc(o.subject)+' · '+esc(o.method)+' · '+esc(o.passing)+'. '+link(o.url,'Q-Net 출제기준 확인')+'. '+esc(o.limits)+'</p><p class="footnote">'+esc(s.practice)+'</p>'}return '<p class="footnote">공식 종목 정보: '+esc(s.officialSummary)+' '+link(s.url,'Q-Net 출제기준 확인')+'<br>'+esc(s.limits)+'</p>'+((s.references||[]).map(r=>'<p class="footnote">'+link(r.url,r.label)+'</p>').join(''))}
 function lesson(u,mode='read',profile=null){
  const rec=byId.get(u?.id),t=rec?.t;if(!t||!['read','reference','help'].includes(mode))return '';
  let html='<section class="section practical-textbook"><div class="eyebrow">'+(t.deepTerms?.length?'심층 교재':'상세 기초 교재')+' · 자체 학습 자료</div><h2>'+esc(t.title)+'</h2><p class="muted">'+esc(t.scope)+'</p>';
  const terms=Array.isArray(t.deepTerms)?t.deepTerms:[],thoughts=Array.isArray(t.deepThoughts)?t.deepThoughts:[];
  if(terms.length)html+='<section class="section practical-glossary"><h3>먼저 알아둘 전공 용어 · '+terms.length+'개</h3><dl>'+terms.map(([term,def])=>'<dt><b>'+esc(term)+'</b></dt><dd style="margin:0 0 10px">'+esc(def)+'</dd>').join('')+'</dl></section>';
  // A focused reading path changes order, never removes any original explanation.
  const exampleHTML=t.examples.map(e=>'<div class="example section"><h3>'+esc(e.title)+'</h3>'+p(e.q)+e.steps.map(p).join('')+'</div>').join('');
  const focused=mode==='read'&&profile?.track==='focus';
  if(focused)html+='<div class="section path-examples"><h3>'+(profile.priority==='units'?'먼저 계산 단계·단위 확인':'먼저 예제로 원리 확인')+'</h3><p class="muted">최근 답안의 신호에 따라 예제를 앞에 배치했습니다. 아래에는 전체 설명을 그대로 제공합니다.</p>'+exampleHTML+'</div><h3 class="section">전체 원리와 심층 설명</h3>';
  const sections=[];
  t.sections.forEach((s,i)=>{let block='<div class="section"><h3>'+esc(s.title)+'</h3>'+s.paragraphs.map(p).join('')+t.diagrams.filter(d=>d.afterSection===i).map(d=>'<figure class="example" style="margin:12px 0"><figcaption><b>'+esc(d.title)+'</b></figcaption><pre style="white-space:pre;overflow-x:auto;font-size:0.85rem;line-height:1.45;margin:8px 0 0;max-width:100%;font-family:ui-monospace,monospace">'+esc(d.text)+'</pre></figure>').join('')+'</div>';sections.push({title:s.title,block})});
  const split=sections.findIndex(s=>/^(원리 탐구|심층 탐구|범위 보강) — /.test(s.title));
  if(mode==='read'&&split>0){html+='<p class="lesson-flow">기초 원리 → 풀이 예제 → 필요한 심화 설명 → 이해 확인</p>'+sections.slice(0,split).map(s=>s.block).join('');if(!focused)html+=exampleHTML;html+='<details class="section lesson-deeper"><summary>원리·심층 탐구 및 출제범위 보강 ('+(sections.length-split)+'절)</summary>'+sections.slice(split).map(s=>s.block).join('')+'</details>'}
  else{html+=sections.map(s=>s.block).join('');if(!focused)html+=exampleHTML}
  if(mode!=='help')html+='<div class="section"><h3>자체 이해 확인 · 진도 미반영</h3><p class="muted">스스로 먼저 답한 뒤 해설을 펼쳐 보세요. 정규 시험과 별개입니다.</p>'+t.checks.map(c=>'<details class="section"><summary>'+esc(c.q)+'</summary>'+p(c.a)+'</details>').join('')+'</div>';
  if(mode!=='help'&&thoughts.length)html+='<section class="section practical-inquiry"><h3>사고력 훈련 · '+thoughts.length+'문제</h3><p class="muted">먼저 자기 언어로 풀이하세요. 모범 답안과 기준은 스스로 검토할 자료이며 자동 채점이나 진도에 반영하지 않습니다.</p>'+thoughts.map(([kind,q,a,r])=>'<details class="section practical-thought"><summary>'+esc(kind)+' · '+esc(q)+'</summary><div><b>모범 풀이</b>'+p(a)+'<b>스스로 검토할 기준</b>'+p(r)+'</div></details>').join('')+'</section>';
  return html+'<div class="notice">'+esc(t.warning)+'</div>'+(mode==='help'?'':scope(rec.d))+'</section>';
 }
 function quizFeedback(u,q){const t=unit(u),rows=t?.quizFeedback?.[q?.id];if(!Array.isArray(rows)||rows.length!==4||!Array.isArray(q.o)||q.o.length!==4||!u.quiz?.some(x=>x.id===q.id)||!Number.isInteger(q.a)||rows.findIndex(v=>v.includes('정답.'))!==q.a||rows.filter(v=>v.includes('정답.')).length!==1)return '';return '<div class="section"><h3>선택지별 풀이 · 자체 해설</h3><ol>'+rows.map((v,i)=>'<li><b>'+esc(q.o[i])+'</b> · '+esc(v)+'</li>').join('')+'</ol></div>'}
 function writtenFeedback(u){const t=unit(u);return t?'<div class="section"><h3>필답형 단계별 풀이 · 자체 해설</h3>'+p(t.writtenFeedback)+'</div>':''}
 function searchCourses(courses,blockedIds=[]){const blocked=new Set(blockedIds);return courses.map(c=>!courseMap.has(c.id)?c:{...c,units:c.units.map(u=>{const t=blocked.has(u.id)?null:unit(u);return t?{...u,concept:[u.concept,t.title,t.scope,...t.sections.flatMap(s=>[s.title,...s.paragraphs]),...t.diagrams.flatMap(d=>[d.title,d.text]),...t.examples.flatMap(e=>[e.title,e.q,...e.steps]),...t.checks.flatMap(k=>[k.q,k.a]),...(t.deepTerms||[]).flat(),...(t.deepThoughts||[]).flat(),t.warning].join(' ')}:u})})}
 function referenceList(c,btn){const d=courseMap.get(c?.id);if(!d||typeof btn!=='function')return '';const units=c.units.filter(unit);return '<details class="panel"><summary>상세 교재 '+units.length+'단원 다시 읽기</summary><p class="muted">진도에 영향을 주지 않는 참고 자료입니다. 진행 중이거나 중단한 확인시험은 먼저 마무리하세요.</p>'+units.map(u=>btn(u.id+' · '+u.title,"knowledgeCourseOpen('"+u.id+"')",'wide')).join('')+scope(d)+'</details>'}
 return {has:u=>!!byId.get(typeof u==='string'?u:u?.id),lesson,quizFeedback,writtenFeedback,searchCourses,referenceList};
})();
