/* Offline learning evidence. Graph edges are author-defined teaching links, not inferred cognitive causes.
 * Versioned generated exercises: keep v1 templates stable for saved answers and backups. */
window.CERT_KNOWLEDGE=(()=>{
'use strict';
const version=1;
const graph=[
 [],[],[0,1],[2],[2],[2,4],[4,5],[1],[7],[2,7,8],[3,9],[10,7],[4,9],[7,12],[7,8,11],[4,6,9],
 [0,1],[16],[17,4,5],[18,3],[0,7,16],[20],[20,21,12],[16,20,22],[20,22],[24,2,3],[8,22],[26,3],[11,20,22],[28,3],[28,11],[8,9],[24,31],
 [3],[3,33],[2,11,34],[9,11,35],[10,35,36],[9,11,26],[38],[26,39],[2,10,35],[0],[42],[42,39],[2,42,44],[3,40,41,44],[44,46],[38,39,42],[31,40,48],[43,44,46]
];
function ancestors(cid){if(!graph[cid])return [];let out=new Map(),queue=graph[cid].map(id=>({id,depth:1,via:[cid,id]}));while(queue.length){let x=queue.shift();if(out.has(x.id))continue;out.set(x.id,x);for(let id of graph[x.id]||[])queue.push({id,depth:x.depth+1,via:[...x.via,id]})}return [...out.values()]}
const fmt=n=>Number(n.toFixed(2)).toString();
function random(seed,cid){let n=(Math.imul((seed+1)>>>0,0x9e3779b1)^Math.imul(cid+1,0x85ebca6b))>>>0;return (a,b)=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^(n>>>15),n|1);t^=t+Math.imul(t^(t>>>7),t|61);return a+Math.floor(((t^(t>>>14))>>>0)/4294967296*(b-a+1))}}
const numericIds=[0,1,2,3,4,5,6,7,8,9,10,11,12,16,17,18,19,20,21,22,23,25,26,27,28,29,30,31,33,34,35,36,37,38,40,41];
function variant(cid,serial){
 if(!numericIds.includes(cid)||!Number.isSafeInteger(serial)||serial<0||serial>1000000000)return null;
 const r=random(serial,cid),pick=a=>a[r(0,a.length-1)],q=(prompt,value,unit,explanation,mistakes=[])=>({cid,serial,prompt,value,unit,explanation,mistakes:mistakes.filter(m=>Number.isFinite(m.value)&&Math.abs(m.value-value)>.0050001),precision:2});
 let a,b,c,d,k,p,f,v,i,x,y,n;
 switch(cid){
 case 0: i=r(2,18);a=r(3,27);return q('전류 '+i+' A가 '+a+'초 동안 일정하게 흐른다. 이동한 전하량은 몇 C인가?',i*a,'C','Q=It='+i+'×'+a+'='+i*a+' C.',[{value:i/a,label:'전류를 시간으로 나눈 값'}]);
 case 1: if(serial%2===0){a=r(12,980);return q(a+' mA를 A로 환산하시오.',a/1000,'A','m=10⁻³이므로 '+a+'÷1000='+Number((a/1000).toFixed(3))+' A. 정답 입력은 소수 셋째 자리까지 허용됩니다.',[{value:a*1000,label:'m의 배율을 반대로 적용한 값'}])}a=r(2,89);return q(a+' kΩ을 Ω으로 환산하시오.',a*1000,'Ω','k=10³, '+a+'×1000='+a*1000+' Ω.',[{value:a/1000,label:'k의 배율을 반대로 적용한 값'}]);
 case 2: i=r(2,18);a=r(3,39);v=i*a;return q('순저항 '+a+' Ω의 양단에 직류 '+v+' V가 걸린다. 전류는?',i,'A','옴의 법칙 I=V/R='+v+'/'+a+'='+i+' A.',[{value:v*a,label:'전압과 저항을 곱한 값'},{value:a/v,label:'V와 R을 뒤바꾼 값'}]);
 case 3: v=r(8,48)*5;i=r(2,19);return q('직류 부하에 전압 '+v+' V, 전류 '+i+' A가 흐른다. 소비 전력은?',v*i,'W','P=VI='+v+'×'+i+'='+v*i+' W.',[{value:v/i,label:'전력 대신 저항 V/I를 구한 값'}]);
 case 4: a=r(2,19);b=r(2,25);i=r(2,12);v=(a+b)*i;return q(a+' Ω과 '+b+' Ω을 직렬로 연결해 '+v+' V를 인가한다. 첫 번째 저항의 전압강하는?',a*i,'V','I='+v+'/('+a+'+'+b+')='+i+' A, V₁=I R₁='+a*i+' V.',[{value:b*i,label:'두 번째 저항의 전압강하'},{value:v,label:'전체 전압을 그대로 사용한 값'}]);
 case 5: a=r(2,20);b=r(2,21);return q(a+' Ω과 '+b+' Ω을 병렬로 연결한다. 합성저항은?',a*b/(a+b),'Ω','R합=R₁R₂/(R₁+R₂)='+a+'×'+b+'/('+a+'+'+b+')≈'+fmt(a*b/(a+b))+' Ω.',[{value:a+b,label:'직렬 합성저항으로 계산한 값'},{value:(a+b)/(a*b),label:'합성저항의 역수를 구한 값'}]);
 case 6: a=r(8,36);b=r(2,a-2);return q('한 접점으로 '+a+' A가 들어오고 두 가지로 전류가 나간다. 한 가지 전류가 '+b+' A일 때 나머지 전류는?',a-b,'A','KCL: 유입 전류=유출 전류의 합. '+a+'−'+b+'='+ (a-b)+' A.',[{value:a+b,label:'유입·유출을 같은 방향으로 더한 값'}]);
 case 7: [a,b,c]=pick([[3,4,5],[5,12,13],[8,15,17],[7,24,25]]);k=r(2,9);a*=k;b*=k;c*=k;return q('복소수 '+a+' + j'+b+'의 크기를 구하시오.',c,'','|a+jb|=√(a²+b²)=√('+a+'²+'+b+'²)='+c+'.',[{value:a+b,label:'직각 성분을 단순 합산한 값'},{value:a*a+b*b,label:'제곱근을 취하기 전의 값'}]);
 case 8: v=r(10,90)*5;return q('정현파 교류 전압의 최대값은 '+v+' V이다. 실효값은? (정확한 √2 사용)',v/Math.sqrt(2),'V','Vrms=Vm/√2='+v+'/√2≈'+fmt(v/Math.sqrt(2))+' V.',[{value:v*Math.sqrt(2),label:'최대값과 실효값 변환을 반대로 적용한 값'},{value:v/2,label:'최대값을 단순히 2로 나눈 값'}]);
 case 9: [a,b,c]=pick([[3,4,5],[5,12,13],[8,15,17],[7,24,25]]);k=r(1,9);a*=k;b*=k;c*=k;x=r(1,9);y=x+b;return q('직렬 RLC에서 R='+a+' Ω, XL='+y+' Ω, XC='+x+' Ω이다. 임피던스의 크기는?',c,'Ω','순리액턴스 X='+y+'−'+x+'='+b+' Ω. |Z|=√('+a+'²+'+b+'²)='+c+' Ω.',[{value:a+b,label:'저항과 순리액턴스를 스칼라 합산한 값'},{value:a+y+x,label:'세 성분을 모두 더한 값'},{value:Math.hypot(a,y+x),label:'XL과 XC를 같은 방향으로 더한 값'}]);
 case 10: a=r(3,30)*100;b=pick([.6,.7,.8,.9]);return q('피상전력 '+a+' VA, 역률 '+b+'인 단상 교류 부하의 유효전력은?',a*b,'W','P=S×역률='+a+'×'+b+'='+fmt(a*b)+' W.',[{value:a/b,label:'피상전력을 역률로 나눈 값'}]);
 case 11: v=pick([200,220,380,400]);i=r(3,30);b=pick([.6,.8,.9,1]);return q('평형 3상 부하의 선간전압 '+v+' V, 선전류 '+i+' A, 역률 '+b+'이다. 입력 유효전력은 몇 W인가? (정확한 √3 사용)',Math.sqrt(3)*v*i*b,'W','P=√3 VL IL cosφ=√3×'+v+'×'+i+'×'+b+'≈'+fmt(Math.sqrt(3)*v*i*b)+' W.',[{value:v*i*b,label:'단상 전력식으로 계산한 값'},{value:3*v*i*b,label:'선간전압과 선전류에 3을 곱한 값'}]);
 case 12: a=r(2,18);b=r(2,48);return q('RC 회로의 R='+a+' kΩ, C='+b+' μF이다. 시정수 τ는 몇 ms인가?',a*b,'ms','τ=RC. kΩ×μF=ms이므로 '+a+'×'+b+'='+a*b+' ms.',[{value:a*b/1000,label:'초 단위 결과를 ms로 바꾸지 않은 값'}]);
 case 16: a=r(2,18);b=r(2,21);c=pick([.1,.2,.3,.4,.5]);v=9e9*a*1e-6*b*1e-6/(c*c);return q('진공에서 두 점전하의 크기가 '+a+' μC와 '+b+' μC이고 거리는 '+c+' m이다. 쿨롱힘의 크기는? (k=9×10⁹)',v,'N','F=k|Q₁Q₂|/r². μC를 C로 바꾸면 F=0.009×'+a+'×'+b+'/'+c+'²≈'+fmt(v)+' N.',[{value:.009*a*b/c,label:'거리의 제곱을 빠뜨린 값'}]);
 case 17: a=r(2,25);b=pick([.2,.4,.5,.8,1]);v=9*a/b;return q('진공에서 양의 점전하 '+a+' μC로부터 '+b+' m 떨어진 점의 전위를 kV로 구하시오. 무한원 전위는 0, k=9×10⁹.',v,'kV','V=kQ/r. kV 단위로 바꾸면 9×'+a+'/'+b+'='+fmt(v)+' kV.',[{value:9*a/(b*b),label:'전기장처럼 거리의 제곱으로 나눈 값'}]);
 case 18: a=r(3,38);b=r(3,31);if(serial%2===0)return q('정전용량 '+a+' μF와 '+b+' μF인 축전기 두 개를 병렬 연결한 합성 정전용량은?',a+b,'μF','병렬 축전기의 정전용량은 합산합니다. '+a+'+'+b+'='+ (a+b)+' μF.',[{value:a*b/(a+b),label:'직렬 축전기로 계산한 값'}]);return q('정전용량 '+a+' μF와 '+b+' μF인 축전기 두 개를 직렬 연결한 합성 정전용량은?',a*b/(a+b),'μF','직렬 C합=C₁C₂/(C₁+C₂)≈'+fmt(a*b/(a+b))+' μF.',[{value:a+b,label:'병렬 축전기로 계산한 값'}]);
 case 19: a=r(4,50);v=r(2,20)*10;return q('정전용량 '+a+' μF인 이상적 축전기에 '+v+' V가 걸린다. 저장 에너지를 mJ로 구하시오.',.5*a*v*v/1000,'mJ','U=½CV². μF를 F로, J를 mJ로 환산하면 0.5×'+a+'×'+v+'²/1000='+fmt(.5*a*v*v/1000)+' mJ.',[{value:a*v*v/1000,label:'1/2 계수를 빠뜨린 값'}]);
 case 20: a=r(2,9)/10;b=r(2,30)*10;return q('균일한 자속밀도 '+a+' T가 면적 '+b+' cm²의 면에 수직으로 통과한다. 자속은 몇 mWb인가?',a*b/10,'mWb','Φ=BA. cm²→m², Wb→mWb로 환산하면 '+a+'×'+b+'/10='+fmt(a*b/10)+' mWb.',[{value:a*b,label:'면적·자속 단위 변환을 빠뜨린 값'}]);
 case 21: n=r(2,20)*100;i=r(1,9);a=pick([1,2,4,5])*100000;return q('권수 '+n+', 전류 '+i+' A인 선형 자기회로의 자기저항이 '+a+' A·turn/Wb이다. 자속은 몇 mWb인가?',n*i/a*1000,'mWb','Φ=NI/ℛ, '+n+'×'+i+'/'+a+'×1000='+fmt(n*i/a*1000)+' mWb.');
 case 22: n=r(5,45)*10;a=r(2,21);b=r(2,30);return q('권수 '+n+'인 코일을 통과하는 한 권선당 자속이 '+b+' ms 동안 '+a+' mWb만큼 일정하게 변한다. 유도기전력의 크기는?',n*a/b,'V','|e|=N|ΔΦ|/Δt. mWb/ms=Wb/s, '+n+'×'+a+'/'+b+'≈'+fmt(n*a/b)+' V.',[{value:a/b,label:'권수를 곱하지 않은 값'}]);
 case 23: i=r(4,40);a=r(2,25);return q('균일한 전류 '+i+' A가 단면적 '+a+' mm²의 도체 단면을 통과한다. 평균 전류밀도는 몇 A/mm²인가?',i/a,'A/mm²','J=I/A='+i+'/'+a+'≈'+fmt(i/a)+' A/mm².');
 case 25: v=r(15,30)*10;i=r(2,30);a=pick([.2,.4,.5,.8,1]);return q('이상화한 직류 전동기의 단자전압은 '+v+' V, 전기자전류는 '+i+' A, 전기자저항은 '+a+' Ω이다. 브러시 전압강하를 무시할 때 역기전력은?',v-i*a,'V','E=V−IaRa='+v+'−'+i+'×'+a+'='+fmt(v-i*a)+' V.',[{value:v+i*a,label:'전압강하를 더한 값'}]);
 case 26: a=r(2,12);b=r(2,12);v=r(10,40)*a;return q('이상적인 변압기의 1차 권수와 2차 권수는 '+(a*100)+'회와 '+(b*100)+'회이다. 1차 전압 '+v+' V일 때 2차 전압은?',v*b/a,'V','V₂=V₁N₂/N₁='+v+'×'+b+'/'+a+'='+fmt(v*b/a)+' V.',[{value:v*a/b,label:'권수비를 뒤바꾼 값'}]);
 case 27: a=r(10,50)*100;b=r(1,10)*100;return q('변압기 출력 '+a+' W, 총손실 '+b+' W이다. 효율은 몇 %인가?',100*a/(a+b),'%','η=출력/(출력+손실)×100='+a+'/('+a+'+'+b+')×100≈'+fmt(100*a/(a+b))+'%.',[{value:100*b/(a+b),label:'손실 비율을 구한 값'}]);
 case 28: f=pick([50,60]);p=pick([2,4,6,8]);x=120*f/p;a=r(2,8);n=x*(1-a/100);return q(f+' Hz, '+p+'극 유도전동기의 실제 회전속도가 '+fmt(n)+' rpm이다. 슬립은 몇 %인가?',a,'%','Ns=120f/P='+x+' rpm. s=(Ns−N)/Ns×100='+a+'%.',[{value:a/100,label:'슬립을 백분율로 환산하지 않은 값'},{value:100-a,label:'회전속도 비율을 계산한 값'}]);
 case 29: a=r(5,50);b=r(2,9);return q('유도전동기의 공극전력이 '+a+' kW, 슬립이 '+b+'%이다. 회전자 동손은 몇 kW인가?',a*b/100,'kW','Pcu2=sPg=('+b+'/100)×'+a+'='+fmt(a*b/100)+' kW.',[{value:a*(1-b/100),label:'회전자 기계적 변환전력을 구한 값'}]);
 case 30: p=pick([2,4,6,8,10]);f=pick([50,60]);n=120*f/p;return q(p+'극 동기발전기가 '+n+' rpm으로 회전한다. 발전 주파수는?',f,'Hz','f=PN/120='+p+'×'+n+'/120='+f+' Hz.');
 case 31: v=r(12,48)*5;b=r(2,9)/10;return q('이상적인 연속전도 강압형 DC-DC 변환기의 입력전압은 '+v+' V, 듀티비는 '+b+'이다. 평균 출력전압은?',v*b,'V','Vout=D Vin='+b+'×'+v+'='+fmt(v*b)+' V.',[{value:v/b,label:'듀티비로 나눈 값'}]);
 case 33: a=r(2,18);b=r(8,50);c=pick([.7,.8,.9]);return q('수력발전의 유량 '+a+' m³/s, 유효낙차 '+b+' m, 종합효율 '+c+'이다. 물의 밀도 1000 kg/m³, 중력가속도 9.8 m/s²로 출력은 몇 kW인가?',9.8*a*b*c,'kW','P=9.8QHη='+fmt(9.8*a*b*c)+' kW.',[{value:9.8*a*b,label:'효율을 반영하지 않은 값'}]);
 case 34: a=r(5,30)*10;b=r(3,9);return q('기간 중 최대수요전력이 '+a+' kW, 평균전력이 '+fmt(a*b/10)+' kW이다. 부하율은 몇 %인가?',b*10,'%','부하율=평균/최대×100='+b*10+'%.');
 case 35: i=r(2,25)*5;a=pick([.2,.4,.6,.8,1.2]);return q('평형 3상 선로에서 각 상 도체의 전체 저항이 '+a+' Ω이고 선전류 '+i+' A가 흐른다. 총 저항손실을 W로 구하시오.',3*i*i*a,'W','Ploss=3I²R=3×'+i+'²×'+a+'='+fmt(3*i*i*a)+' W.',[{value:i*i*a,label:'한 상의 손실만 구한 값'}]);
 case 36: i=r(2,15)*5;a=r(1,9)/10;b=r(1,9)/10;return q('평형 3상 선로의 상별 전체 R='+a+' Ω, X='+b+' Ω, 선전류 '+i+' A, 지상 역률 0.8( sinφ=0.6)이다. 근사 선간 전압강하는? (정확한 √3 사용)',Math.sqrt(3)*i*(a*.8+b*.6),'V','ΔV≈√3 I(Rcosφ+Xsinφ)=√3×'+i+'×('+a+'×0.8+'+b+'×0.6)≈'+fmt(Math.sqrt(3)*i*(a*.8+b*.6))+' V.',[{value:i*(a*.8+b*.6),label:'3상 √3 계수를 빠뜨린 값'}]);
 case 37: a=r(2,25)*10;b=pick([.75,1,1.25]);c=pick([.25,.5]);return q('부하 유효전력 '+a+' kW, 보상 전후 위상각의 tan값은 각각 '+b+'와 '+c+'이다. 이상적인 역률 개선에 필요한 용량성 무효전력 크기는 몇 kvar인가?',a*(b-c),'kvar','Qc=P(tanφ₁−tanφ₂)='+a+'×('+b+'−'+c+')='+fmt(a*(b-c))+' kvar.',[{value:a*(b+c),label:'위상각 tan값의 차이 대신 합을 사용한 값'}]);
 case 38: a=r(2,18)*10;b=pick([4,5,6,8,10]);return q('이상화한 계통의 기준전류가 '+a+' A, %임피던스가 '+b+'%이다. 상위 계통 임피던스를 무시한 3상 단락전류의 이론값은?',a*100/b,'A','Isc=In×100/%Z='+a+'×100/'+b+'='+fmt(a*100/b)+' A.',[{value:a/b,label:'백분율 변환을 빠뜨린 값'}]);
 case 40: a=r(2,16)*100;b=pick([1,5]);i=a*pick([.25,.5,.75,1]);return q('정격 '+a+'/'+b+' A의 이상적인 계기용 변류기에서 1차전류가 '+i+' A이다. 2차전류는?',i*b/a,'A','I₂=I₁×I₂정격/I₁정격='+i+'×'+b+'/'+a+'='+fmt(i*b/a)+' A.');
 case 41: v=pick([110,220,230]);i=r(2,20);b=pick([.6,.8,1]);a=v*i*b;return q('단상 부하 입력 유효전력 '+fmt(a)+' W, 전압 '+v+' V, 역률 '+b+'이다. 부하전류는?',i,'A','I=P/(Vcosφ)='+fmt(a)+'/('+v+'×'+b+')='+i+' A.',[{value:a/v,label:'역률을 고려하지 않은 값'}]);
 default:return null;
 }
}
function parseNumber(value){
 let s=String(value??'').trim().replace(/−/g,'-');
 if(s.length>40||!s)return null;
 if(/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replace(/,/g,'');
 const number=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d{1,3})?$/;
 if(!number.test(s))return null;let n=Number(s);return Number.isFinite(n)?n:null;
}
function grade(q,value){
 const n=parseNumber(value),tol=q.cid===1&&q.serial%2===0?.0005001:.0050001;
 if(n===null)return {valid:false,correct:false,possible:[]};
 const correct=Math.abs(n-q.value)<=tol;
 return {valid:true,correct,possible:correct?[]:q.mistakes.filter(m=>Math.abs(m.value-n)<=tol).map(m=>m.label)};
}
function isLearned(u,x){
 return !!x&&((x.done||[]).includes(u.day)||!!x.mastery?.[u.id]||!!x.memory?.units?.[u.id]?.practiceSeen||Object.values(x.guides||{}).some(g=>(g.results||[]).some(z=>z.kind==='lesson'&&z.cid===u.id)));
}
function evidence(units,past,x){
 const log=(Array.isArray(x?.skillLab?.log)?x.skillLab.log:[]).filter(r=>r&&Array.isArray(r.items)&&r.items.length&&Array.isArray(r.answers));
 return units.map(u=>{
  const learned=isLearned(u,x),recs=(u.scope||[]).map(id=>x?.records?.[id]).filter(Boolean);
  const wrong=recs.filter(r=>r.last===false).length,uncertain=recs.filter(r=>r.last===true&&r.conf===0).length;
  const flags=Object.values(x?.unresolved||{}).filter(r=>r.cid===u.id).length;
  const pastWrong=(past||[]).filter(p=>p.cid===u.id&&['wrong','help'].includes(x?.pastOffline?.results?.[p.id]?.result)).length;
  const last=log.filter(r=>r.cid===u.id).at(-1),lastCorrect=last?.answers?.filter(a=>a?.correct).length??0,check=last?{kind:last.kind,correct:lastCorrect,total:last.items.length,seen:last.seen,at:last.finishedAt,date:last.date}:null;
  const scope=new Set(u.scope||[]),lastSignalAt=Math.max(0,...(Array.isArray(x?.history)?x.history:[]).filter(r=>scope.has(r?.id)&&(!r.ok||r.conf===0)).map(r=>Number(r.at)||0),...Object.values(x?.unresolved||{}).filter(r=>r?.cid===u.id).map(r=>Number(r.last)||0),...(past||[]).filter(p=>p.cid===u.id).map(p=>x?.pastOffline?.results?.[p.id]).filter(r=>r&&['wrong','help'].includes(r.result)).map(r=>Number(r.at)||0));
  const known=learned&&x?.mastery?.[u.id]?.pct>=75,weak=learned&&(flags>0||wrong>=2||wrong+pastWrong>=2||pastWrong>=1&&uncertain>=1);
  const status=!learned?'unlearned':weak?'weak':check&&check.correct<check.total?'weak':known?'mastered':check&&check.correct===check.total?'checked':'insufficient';
  return {id:u.id,title:u.title,day:u.day,learned,known,status,wrong,uncertain,flags,pastWrong,observations:recs.length,check,lastSignalAt};
 });
}
function diagnose(rows,cid,date){
 const indexed=new Map(rows.map(x=>[x.id,x]));
 return ancestors(cid).map(a=>({...a,row:indexed.get(a.id)})).filter(a=>{let r=a.row;if(!r?.learned||!['weak','insufficient'].includes(r.status)||r.check?.date===date)return false;let c=r.check,age=c?(Date.parse(date)-Date.parse(c.date))/86400000:Infinity;return !(c&&c.correct===c.total&&age>=0&&age<7&&r.lastSignalAt<=c.at)})
 .sort((a,b)=>Number(b.row.status==='weak')-Number(a.row.status==='weak')||a.depth-b.depth||((b.row.wrong+b.row.flags)-(a.row.wrong+a.row.flags))||a.id-b.id)[0]||null;
}
function normalize(s){return String(s??'').normalize('NFKC').toLowerCase().replace(/[\s·・,.:;()\-_/]/g,'')}
function search(units,courses,query){
 const queryText=String(query??'').trim(),tokens=queryText.split(/\s+/).map(normalize).filter(Boolean),whole=normalize(queryText);
 if(!whole)return [];
 const rows=[...units.map(u=>({kind:'electric',id:u.id,title:u.title,course:'전기 필기',text:[u.formula,...(u.terms||[]).flat(),u.summary].join(' '),excerpt:u.formula||u.summary||''})),...courses.flatMap(c=>c.units.map(u=>({kind:'course',id:u.id,title:u.title,course:c.title,text:[u.terms,u.concept,u.example,u.written?.q].join(' '),excerpt:u.concept||''})))];
 return rows.map(r=>{const t=normalize(r.title),body=normalize(r.course+' '+r.text),all=t+body,exact=t.includes(whole),combined=all.includes(whole),matched=tokens.every(q=>all.includes(q));return {...r,score:exact?100:combined?60:matched?20:0}}).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,40)
}
return {version,graph,ancestors,numericIds,variant,parseNumber,grade,isLearned,evidence,diagnose,search,format:fmt};
})();
