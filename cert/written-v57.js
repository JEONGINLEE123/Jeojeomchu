/* v5.7 — local written-answer grading.
 * Numeric checkpoints are authored for existing question IDs. These are practice
 * rubrics, not official marking schemes or a proof of the student's reasoning.
 * No eval, network, or arbitrary JS expression execution. */
window.CERT_WRITTEN=(()=>{
'use strict';
const units={
 'A':{A:1,mA:.001,kA:1000},'V':{V:1,mV:.001,kV:1000},'W':{W:1,kW:1000,MW:1000000},
 'kW':{W:.001,kW:1,MW:1000},'kVA':{VA:.001,kVA:1,MVA:1000},'VA':{VA:1,kVA:1000,MVA:1000000},
 '%':{'%':1},'mm²':{mm2:1,cm2:100,m2:1000000},'개':{'개':1,'대':1,'등':1},
 'lm':{lm:1,klm:1000},'kWh':{Wh:.001,kWh:1,MWh:1000},'Wh':{Wh:1,kWh:1000,mWh:.001},
 'Ah':{Ah:1,mAh:.001,kAh:1000,'A·h':1,'A*h':1},'h':{h:1,'시간':1,min:1/60,'분':1/60,s:1/3600,'초':1},
 '':{'':1},'prob':{'':1,'%':.01}
};
const field=(key,label,value,unit,explain,tol=.0050001)=>({key,label,value,unit,explain,tol});
const choice=(key,label,value,explain)=>({key,label,value,unit:'choice',explain,options:['충족','불충족']});
const numeric={
 ep01:[field('power','입력 유효전력',2200,'W','2.2 kW × 1000 = 2200 W'),field('current','부하전류',10,'A','I=P/(V cosφ)=2200/(220×1)=10 A')],
 ep03:[field('demand','최대 유효전력',105,'kW','150×0.70=105 kW'),field('capacity','요구 피상전력',140,'kVA','S=P/PF=105/0.75=140 kVA')],
 ep04:[field('capacity','VA로 환산한 정격용량',150000,'VA','150 kVA=150000 VA'),field('current','정격 선전류',150000/(1.732*600),'A','I=S/(√3 VL)=150000/(1.732×600)≈144.34 A',.06)],
 ep05:[field('loss','총손실',500,'W','철손 200 W + 동손 300 W=500 W'),field('input','입력전력',9500,'W','출력 9000 W + 손실 500 W=9500 W'),field('efficiency','효율',9000/9500*100,'%','η=출력/입력×100≈94.74%',.055)],
 ep07:[field('pu','%Z를 소수로 환산',.04,'','4% = 0.04',.00005001),field('fault','단락전류',5000,'A','Isc=200/0.04=5000 A=5 kA')],
 ep09:[choice('first','IB≤In≤Iz 조건','충족','24≤25≤30이므로 첫 조건 충족'),field('limit','두 번째 조건의 I2 상한',43.5,'A','1.45×Iz=1.45×30=43.5 A'),choice('second','I2≤1.45 Iz 조건','불충족','45 A>43.5 A이므로 두 번째 조건 불충족')],
 ep10:[field('drop','전압강하',3,'V','ΔV=2IR=2×15×0.1=3 V'),field('rate','전압강하율',3/220*100,'%','3/220×100≈1.36%',.015)],
 ep12:[field('root','√t의 수치',.6,'','√0.36=0.6 (이 칸은 수치만)'),field('area','단열식 계산 단면적',10,'mm²','S=I√t/k=1500×0.6/90=10 mm². 실제 규격 선정은 별도')],
 ep13:[field('flux','작업면에 필요한 광속',7200,'lm','200 lx×36 m²=7200 lm'),field('count','최소 등기구 개수',4,'개','N=200×36/(3000×0.8×0.75)=4개',0)],
 ep15:[field('input','입력 유효전력',15000,'W','12000/0.8=15000 W'),field('current','입력 선전류',15000/(Math.sqrt(3)*400*.75),'A','I=15000/(√3×400×0.75)≈28.87 A',.055)],
 ep16:[field('hours','전체 사용시간',60,'h','3 h×20일=60 h'),field('energy','전력량',300,'kWh','E=5 kW×60 h=300 kWh')],
 sa03:[field('frequency','도수율',5,'','5×10⁶/1000000=5'),field('severity','강도율',.4,'','400×10³/1000000=0.4')],
 sa06:[field('neither','A와 B가 모두 발생하지 않을 확률',.54,'prob','독립이므로 (1−0.1)(1−0.4)=0.54',.0005001),field('or','OR 확률',.46,'prob','1−0.54=0.46',.0005001)],
 fi04:[field('branch1','12 Ω 가지 전류',2,'A','24/12=2 A'),field('branch2','6 Ω 가지 전류',4,'A','24/6=4 A'),field('total','총전류',6,'A','2+4=6 A')],
 fi05:[field('power','소비전력',60,'W','P=VI=24×2.5=60 W'),field('energy','30분 에너지',30,'Wh','30분=0.5 h, 60×0.5=30 Wh')],
 fi07:[field('drop','왕복 전압강하',1.4,'V','2×1×0.7=1.4 V'),field('load','부하전압',22.6,'V','24−1.4=22.6 V')],
 fi13:[field('standby','대기 용량',3,'Ah','0.5×6=3 Ah'),field('alarm','경보 용량',1,'Ah','2×0.5=1 Ah'),field('total','이론 합계 용량',4,'Ah','3+1=4 Ah')],
 fi15:[field('drop','왕복 전압강하',1.2,'V','2×2×0.3=1.2 V'),field('load','부하전압',22.8,'V','24−1.2=22.8 V')],
 fi16:[field('alarm','경보시간',1/3,'h','20분=20/60 h=1/3 h',.0050001),field('theory','보정 전 이론 용량',3.6,'Ah','0.3×10+1.8×(1/3)=3.6 Ah'),field('capacity','보정 후 요구 용량',4.32,'Ah','3.6×1.2=4.32 Ah')]
};
// Per-criterion phrase groups are clues only. Never infer semantic correctness
// or mark a free-form answer correct from a keyword match.
const criterion=(label,groups)=>({label,groups:groups.split('&').map(g=>g.split('|'))});
const rubric={
 ep02:[criterion('CT가 전류를 계측·보호용으로 변성하는 기능','CT|변류기&전류'),criterion('VT가 전압을 변성하는 기능','VT|계기용변압기&전압'),criterion('차단기가 지정 정격에서 전류를 차단하는 기능','차단기&차단|개폐')],
 ep06:[criterion('CT 전류, VT 전압의 구별','CT|변류기&전류&VT|계기용변압기&전압'),criterion('CT 통전 중 2차 개방 위험','2차&개방&고전압|유도전압|높은전압|전압상승')],
 ep08:[criterion('계전기의 검출·동작 신호','계전기&검출|감지|판단|신호'),criterion('차단기의 전류 차단','차단기&차단|개폐'),criterion('고장 구간 분리와 건전 구간 유지','고장&분리|국소|격리&건전|공급유지|정전최소')],
 ep11:[criterion('동일 전압·유효전력에서 공급전류 감소','전류&감소|줄|작아'),criterion('선로 저항손실 감소 또는 조건부 전압강하 감소','손실|전압강하&감소|줄|작아')],
 ep14:[criterion('자기유지: 시작 신호가 없어도 동작 상태 유지','자기유지&유지|계속&신호|명령|버튼'),criterion('인터록: 상충하는 동작의 동시 실행 방지','인터록&동시&방지|금지|제한|막')],
 sa01:[criterion('위험요인은 잠재적인 손상 원인','위험요인&잠재|원인|요소'),criterion('아차사고는 피해 없이 끝난 사건','아차사고&피해없이|피해가없|다치지|재해없이|손상없이'),criterion('둘을 구별하는 구체적인 예','누수|미끄|넘어|적치|충돌|끼임|예')],
 sa02:[criterion('공학적 대책: 위험부 방호·격리','방호|격리|가드|접근방지'),criterion('관리적 대책: 절차·교육·접근 통제','절차|교육|통제|관리'),criterion('보호구의 적합성 및 말림 위험 등 한계','보호구&적합|위험|말림|한계')],
 sa04:[criterion('업무 위험요인','위험|유해'),criterion('안전한 절차와 보호대책','절차|보호|대책'),criterion('비상 정지·보고·대피 등','비상|정지|보고|대피')],
 sa05:[criterion('설비·공구·작업높이 등 개선','공구|설비|높이|작업대'),criterion('반복·강제 자세 감소','반복|자세|동작'),criterion('휴식이나 작업 변경','휴식|교대|변경|순환')],
 sa07:[criterion('회전기계의 말림 등 위험과 관련 방호','회전&말림|끼임&방호|격리|통제'),criterion('프레스의 끼임 위험과 관련 보호','프레스&끼임|협착&방호|인터록|접근제한')],
 sa08:[criterion('낙하 위험과 적합한 장비·접근 통제','낙하&장비|통제|접근'),criterion('충돌 위험과 동선 분리','충돌&동선|분리|통제'),criterion('협착 위험과 접근 방지','협착|끼임&접근|통제|방호')],
 sa09:[criterion('보호도체·접지 또는 본딩 개념','보호도체|접지|본딩|등전위'),criterion('적절한 자동전원차단 개념','자동전원차단|전원차단|누전차단|보호차단')],
 sa10:[criterion('과부하: 정상 경로에서 과대한 전류','과부하&정상&과대|과도|초과|큰전류'),criterion('단락: 낮은 임피던스 고장 경로','단락&낮은|작은|저임피던스|저항이작&고장|경로|접촉')],
 sa11:[criterion('SDS 유해·위험성 정보','유해|위험|독성'),criterion('노출·취급 보호대책','노출|취급|보호|환기'),criterion('이상·누출 시 대응·보고','누출|비상|응급|대응|보고')],
 sa12:[criterion('가연물과 관리·제거','가연물|연료&제거|관리|줄'),criterion('산소공급 조건과 관리','산소&제한|관리|차단|줄'),criterion('점화원 통제','점화원|열원&통제|제거|관리')],
 sa13:[criterion('산소결핍 위험','산소결핍|산소부족|질식'),criterion('유해가스 위험','유해가스|독성가스|유독가스'),criterion('서로 다른 사전 관리 항목 2가지','평가|측정|환기|출입|비상|구조')],
 sa14:[criterion('개구부 추락 및 덮개·난간 등','개구부&추락&덮개|난간|방호'),criterion('상부 작업 낙하 및 위험구역 통제','낙하|떨어&통제|방호|접근')],
 sa15:[criterion('발생원 제거·저소음 대체','제거|대체|저소음'),criterion('공학적 격리·차음','격리|차음|방음|공학'),criterion('관리적 노출시간 관리','노출시간|작업시간|교대|휴식'),criterion('청력보호구 보완','귀마개|귀덮개|청력보호구|보호구')],
 sa16:[criterion('의무 주체','주체|사업주|책임자'),criterion('적용 대상','대상|시설'),criterion('필요한 행위','행위|의무|조치'),criterion('시기·기간','시기|기간|시행일'),criterion('예외 조건','예외')],
 sa17:[criterion('누수 바닥과 미끄럼 위험','누수|물기|미끄'),criterion('통로 적치물·장애물 위험','적치물|장애물|통로'),criterion('누수 원인 개선 및 바닥 안전 확보','누수&개선|수리|제거|정비|차단'),criterion('적치물 제거 또는 통로 관리','적치물|장애물|통로&제거|정리|확보|관리')],
 sa18:[criterion('말림·끼임 위험','말림|끼임|협착'),criterion('위험부 접근 방지 공학적 보호','방호|가드|격리|접근제한|인터록')],
 sa19:[criterion('산소결핍 또는 유해가스 가능성','산소결핍|산소부족|유해가스|질식|유독가스'),criterion('보호 없는 진입을 피하고 출입 통제','진입|출입|접근&금지|통제|제한|피하|하지않'),criterion('비상 연락 및 전문 구조','신고|연락|비상|119&전문|구조|구급')],
 sa20:[criterion('충돌 위험','충돌'),criterion('협착 위험','협착|끼임'),criterion('동선 분리·접근 통제','동선&분리|통제|구분'),criterion('시야·신호·운행 등 추가 관리','시야|신호|유도|운행|속도')],
 fi01:[criterion('냉각: 온도 저하','냉각&온도|열'),criterion('질식: 산소공급 제한','질식&산소'),criterion('제거: 가연물 제거','제거&가연물|연료'),criterion('억제: 연쇄반응 억제','억제&연쇄반응')],
 fi02:[criterion('전도: 내부·접촉 전달 및 예','전도&접촉|고체|금속|내부'),criterion('대류: 유체 이동 및 예','대류&유체|기체|연기|공기'),criterion('복사: 전자기파 전달 및 예','복사&전자기파|복사열|멀리|떨어')],
 fi03:[criterion('가연물 종류','가연물|연료|물질'),criterion('전기 통전 여부','전기|통전|감전'),criterion('약제·설비 적합성과 기준','적합|기준|인증|약제')],
 fi06:[criterion('a접점: 정상 열림','a접점|a&열림|개방|normallyopen'),criterion('b접점: 정상 닫힘','b접점|b&닫힘|폐쇄|normallyclosed'),criterion('인터록: 상충 동작의 동시 실행 방지','인터록&동시&방지|금지|제한')],
 fi08:[criterion('적용 시설·대상','시설|대상'),criterion('주체 또는 의무','주체|의무'),criterion('요구 조건·수치','수치|조건|기준'),criterion('시행일 및 예외','시행|시기|날짜&예외|경과')],
 fi09:[criterion('감지기: 화재 징후 자동 감지','감지기&감지|검출'),criterion('발신기: 수동 입력','발신기&수동|누르|입력'),criterion('수신기: 수신·표시·제어','수신기&수신|표시|제어'),criterion('음향장치: 음향 경보','음향|경종&경보|소리')],
 fi10:[criterion('열감지기: 온도 또는 변화','열감지기&온도|열'),criterion('연기감지기: 연기 입자 관련 변화','연기감지기&연기|입자|광전|이온')],
 fi11:[criterion('수신기의 수신·표시·제어','수신기&수신|표시|제어'),criterion('경계구역: 화재 발생 위치 식별','경계구역&위치|구역|식별')],
 fi12:[criterion('음향경보: 소리로 위험 전달','음향|경종&소리|경보'),criterion('비상방송: 음성 정보','방송&음성|안내|정보'),criterion('유도등: 시각적 피난방향·출구','유도등&피난|출구|방향')],
 fi14:[criterion('화재 신호에 따른 관련 기능 연계','연동&신호|연계|작동|제어'),criterion('상태표시로 실제 상태·이상 확인','상태&표시|확인|이상')],
 fi17:[criterion('감지기의 화재 징후 입력','감지기&감지|검출|신호'),criterion('수신기의 신호 수신·판단·표시','수신기&수신|판단|표시'),criterion('경보 출력 동작','경보&출력|작동|전달')],
 fi18:[criterion('감지기: 징후 검출·입력','감지기&검출|감지|입력'),criterion('수신기: 수신·표시·제어','수신기&수신|표시|제어'),criterion('경보의 목적: 위험 전달 및 대응·피난','경보&위험|피난|대응|알림')]
};
function norm(s){return String(s??'').normalize('NFKC').replace(/[−–—]/g,'-').replace(/[×·]/g,'*').replace(/[÷⁄]/g,'/').replace(/\u03bc/g,'u').trim()}
function readArithmetic(raw){
 let pre=String(raw??'').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g,x=>'^'+[...x].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺'.includes(c)?'0123456789-+'['⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺'.indexOf(c)]:c).join(''));
 if(/[\d.]\s+[\d.]/.test(pre))return null;
 let s=norm(pre).replace(/\s+/g,'').replace(/π/g,'pi').replace(/√(?=\()/g,'sqrt').replace(/√(\d+(?:\.\d+)?)/g,'sqrt($1)');
 if(!s||s.length>160)return null;
 // Only properly grouped thousands separators are accepted.
 s=s.replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d,])/g,v=>v.replace(/,/g,''));
 let p=0,depth=0,ops=0;
 const take=c=>s[p]===c?(p++,true):false;
 const finite=x=>{if(!Number.isFinite(x)||Math.abs(x)>1e15)throw Error('range');return x};
 function primary(){
  if(++depth>16||++ops>100)throw Error('complex');
  let x;
  if(take('(')){x=sum();if(!take(')'))throw Error('paren')}
  else if(s.slice(p,p+5)==='sqrt('){p+=5;x=sum();if(!take(')')||x<0)throw Error('sqrt');x=Math.sqrt(x)}
  else if(s.slice(p,p+2)==='pi'){p+=2;x=Math.PI}
  else{let m=s.slice(p).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d{1,2})?/);if(!m)throw Error('number');p+=m[0].length;x=Number(m[0])}
  depth--;return finite(x)
 }
 function power(){let x=primary();if(take('^')){let sign=take('-')?-1:1;if(sign===1)take('+');let y=primary()*sign;if(Math.abs(y)>12)throw Error('exponent');x=Math.pow(x,y)}return finite(x)}
 function unary(){if(++ops>100)throw Error('complex');if(take('+'))return unary();if(take('-'))return -unary();return power()}
 function prod(){let x=unary();while(p<s.length&&(s[p]==='*'||s[p]==='/')){let op=s[p++],v=unary();x=finite(op==='*'?x*v:x/v)}return x}
 function sum(){let x=prod();while(p<s.length&&(s[p]==='+'||s[p]==='-')){let op=s[p++],v=prod();x=finite(op==='+'?x+v:x-v)}return x}
 try{let x=sum();return p===s.length?finite(x):null}catch{return null}
}
function parseField(f,raw){
 const s=norm(raw);if(!s)return {status:'missing'};if(String(raw).length>180)return {status:'format'};
 if(f.unit==='choice')return {status:f.options.includes(s)?(s===f.value?'correct':'incorrect'):'format'};
 let group=units[f.unit];if(!group)return {status:'format'};
 let rest=s,scale=1,unit='';
 const original=String(raw).trim();
 const aliases=Object.keys(group).filter(Boolean).sort((a,b)=>b.length-a.length);
 for(let u of aliases){let n=norm(u).replace(/\s+/g,'');if(s.endsWith(n)){unit=u;rest=original;let suffix=0;while(suffix<original.length&&norm(original.slice(original.length-suffix-1)).length<=n.length){suffix++;if(norm(original.slice(original.length-suffix))===n){rest=original.slice(0,-suffix).trim();break}}scale=group[u];break}}
 // Units may be attached or spaced. Do not mistake a suffix of an unrelated unit for a valid value.
 if(!unit&&!Object.hasOwn(group,'')){
  let value=readArithmetic(original);
  return {status:value===null?'unit-or-format':'unit',value};
 }
 let value=readArithmetic(unit?rest:original);
 if(value===null)return {status:'format'};
 let actual=value*scale,tol=f.tol;
 return {status:Math.abs(actual-f.value)<=tol?'correct':'incorrect',value:actual,unit};
}
const normalizeWords=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s.,:;()·\-_/]/g,'');
function scan(uid,draft){
 let s=normalizeWords(draft);
 return (rubric[uid]||[]).map((r,i)=>({key:String(i),label:r.label,related:r.groups.every(g=>g.some(word=>s.includes(normalizeWords(word))))}));
}
function rule(uid){return Object.hasOwn(numeric,uid)?{kind:'auto',fields:numeric[uid]}:Object.hasOwn(rubric,uid)?{kind:'rubric',criteria:rubric[uid]}:null}
function grade(uid,inputs){
 let f=numeric[uid];if(!f)return null;
 const rows=f.map(x=>({key:x.key,label:x.label,unit:x.unit,...parseField(x,inputs?.[x.key]??''),explain:x.explain}));
 return {rows,correct:rows.filter(r=>r.status==='correct').length,total:rows.length,pass:rows.every(r=>r.status==='correct')};
}
function validInputs(uid,x){
 let f=numeric[uid];return !!f&&x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>f.some(q=>q.key===k)&&typeof x[k]==='string'&&x[k].length<=180)
}
function validAssessment(uid,a){
 let r=rule(uid);
 if(!r||!a||a.version!==1||a.mode!==r.kind||!Number.isFinite(a.at)||a.at<0)return false;
 if(a.mode==='auto')return validInputs(uid,a.inputs);
 return typeof a.draft==='string'&&a.draft.length<=2500
}
function summary(uid,a){
 if(!validAssessment(uid,a))return '';
 return a.mode==='auto'?numeric[uid].map(f=>f.label+': '+(a.inputs[f.key]||'미응답')).join('\n'):a.draft
}
return {version:1,numeric,rubric,rule,grade,scan,validInputs,validAssessment,summary,readArithmetic,parseField};
})();
