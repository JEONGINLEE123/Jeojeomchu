/* v4.3 — bounded TeX -> native MathML, no network or font downloads. */
const me=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mt=(t,v,a='')=>'<'+t+(a?' '+a:'')+'>'+v+'</'+t+'>';
const mr=v=>mt('mrow',v),mn=v=>mt('mn',me(v)),mi=(v,n=false)=>mt('mi',me(v),n?'mathvariant="normal"':''),mo=v=>mt('mo',me(v)),mtext=v=>mt('mtext',me(v));
const grec={alpha:'α',beta:'β',gamma:'γ',delta:'δ',Delta:'Δ',epsilon:'ε',varepsilon:'ε',eta:'η',theta:'θ',lambda:'λ',mu:'μ',nu:'ν',pi:'π',rho:'ρ',sigma:'σ',Sigma:'Σ',tau:'τ',phi:'φ',varphi:'φ',Phi:'Φ',omega:'ω',Omega:'Ω',ell:'ℓ',infty:'∞',nabla:'∇'};
const oper={times:'×',cdot:'·',div:'÷',approx:'≈',le:'≤',leq:'≤',ge:'≥',geq:'≥',ne:'≠',propto:'∝',pm:'±',mp:'∓',sum:'∑',int:'∫',oint:'∮',partial:'∂',circ:'°',prime:'′',cdots:'⋯',ldots:'…',rightarrow:'→',longrightarrow:'⟶',leftrightarrow:'↔',parallel:'∥',angle:'∠'};
function texBody(tex,normal=false){
 let i=0;
 function skip(){while(i<tex.length&&/\s/.test(tex[i]))i++}
 function rawGroup(){skip();if(tex[i]!=='{')throw Error('group');let begin=++i,level=1;while(i<tex.length&&level){if(tex[i]==='{'&&tex[i-1]!=='\\')level++;else if(tex[i]==='}'&&tex[i-1]!=='\\')level--;if(level)i++}if(level)throw Error('unclosed group');let s=tex.slice(begin,i);i++;return s}
 function atom(n=false){
  skip();if(i>=tex.length)throw Error('missing atom');let c=tex[i++];
  if(c==='{')return mr(seq(true,n));
  if(c==='\\'){
   let m=tex.slice(i).match(/^[A-Za-z]+/),cmd=m?m[0]:tex[i++];if(m)i+=cmd.length;
   if(['frac','dfrac','tfrac'].includes(cmd)){let a=atom(n),b=atom(n);return mt('mfrac',a+b)}
   if(cmd==='sqrt')return mt('msqrt',atom(n));
   if(cmd==='text')return mtext(rawGroup());
   if(cmd==='mathrm'||cmd==='operatorname'||cmd==='mathcal'||cmd==='mathbf'){
    let s=rawGroup();if(cmd==='operatorname')return mi(s,true);
    if(cmd==='mathcal'&&/^[LRF]$/.test(s))return mi({L:'ℒ',R:'ℛ',F:'ℱ'}[s]);
    if(cmd==='mathrm')return mr(texBody(s,true));
    return mt('mstyle',texBody(s,n),'mathvariant="'+(cmd==='mathbf'?'bold':'script')+'"')
   }
   if(['left','right','middle'].includes(cmd)){skip();if(tex[i]==='.') {i++;return ''}return atom(n)}
   if(cmd in grec)return mi(grec[cmd],n||cmd==='Omega'||cmd==='infty');
   if(cmd in oper)return mo(oper[cmd]);
   if(['sin','cos','tan','log','ln','exp','max','min','lim','grad'].includes(cmd))return mi(cmd,true);
   if([',',';',':','!',' ','quad','qquad'].includes(cmd))return '<mspace width="'+({',':'0.16em',';':'0.28em',':':'0.22em','!':'0em',' ':'0.25em',quad:'0.65em',qquad:'1.2em'}[cmd])+'"/>';
   if(['%','{','}','_','#','&','|'].includes(cmd))return mo(cmd);
   throw Error('unknown TeX command '+cmd)
  }
  if(/[0-9.]/.test(c)){let s=c;while(i<tex.length&&/[0-9.]/.test(tex[i]))s+=tex[i++];return mn(s)}
  if(/[A-Za-zα-ωΑ-Ωℓℛℱℒ]/u.test(c)){if(n&&/[A-Za-z]/.test(c)){while(i<tex.length&&/[A-Za-z]/.test(tex[i]))c+=tex[i++]}return mi(c,n)}
  if(/[\uAC00-\uD7A3]/u.test(c))return mtext(c);
  if(/[+\-−=≈≤≥<>×÷·±∝∥|()[\],;:!%°∞∠′'∑∮∫∇∂…/]/u.test(c))return mo(c==='-'?'−':c==="'"?'′':c);
  throw Error('unknown atom '+c)
 }
 function seq(group=false,n=false){let out='';while(i<tex.length){skip();if(i>=tex.length)break;if(tex[i]==='}'){if(!group)throw Error('extra }');i++;return out}
  let a=atom(n),sub='',sup='';skip();
  while(tex[i]==='_'||tex[i]==='^'){let op=tex[i++],value=atom(n);if(op==='_'){if(sub)throw Error('sub');sub=value}else{if(sup)throw Error('sup');sup=value}skip()}
  if(sub&&sup)a=mt('msubsup',a+sub+sup);else if(sub)a=mt('msub',a+sub);else if(sup)a=mt('msup',a+sup);
  out+=a
 }if(group)throw Error('unclosed');return out}
 return seq(false,normal)
}
const MATH_CACHE=new Map();
function mathRender(tex,display=false,fallback=''){
 let key=(display?'D':'I')+tex;if(MATH_CACHE.has(key))return MATH_CACHE.get(key);
 let body;try{body=texBody(tex)}catch(e){return '<span class="math-fallback">'+me(fallback||tex)+'</span>'}
 let result='<math xmlns="http://www.w3.org/1998/Math/MathML" display="'+(display?'block':'inline')+'" class="'+(display?'math-display':'math-inline')+'"><semantics>'+mr(body)+'<annotation encoding="application/x-tex">'+me(tex)+'</annotation></semantics></math>';
 if(MATH_CACHE.size<15000)MATH_CACHE.set(key,result);return result
}
const SUBS={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','ₐ':'a','ₑ':'e','ₕ':'h','ᵢ':'i','ⱼ':'j','ₖ':'k','ₗ':'l','ₘ':'m','ₙ':'n','ₒ':'o','ₚ':'p','ᵣ':'r','ₛ':'s','ₜ':'t','ᵤ':'u','ᵥ':'v','ₓ':'x'};
const SUPS={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+','⁽':'(','⁾':')','ˢ':'s','ᵗ':'t','ᵃ':'a','ⁿ':'n','ᵐ':'m'};
const GT={'α':'\\alpha','β':'\\beta','γ':'\\gamma','δ':'\\delta','Δ':'\\Delta','ε':'\\varepsilon','η':'\\eta','θ':'\\theta','λ':'\\lambda','μ':'\\mu','ν':'\\nu','π':'\\pi','ρ':'\\rho','σ':'\\sigma','Σ':'\\sum','τ':'\\tau','φ':'\\varphi','Φ':'\\Phi','ω':'\\omega','Ω':'\\Omega','ℓ':'\\ell','ℛ':'\\mathcal{R}','ℱ':'\\mathcal{F}','ℒ':'\\mathcal{L}','∇':'\\nabla','∞':'\\infty','∂':'\\partial','∫':'\\int','∮':'\\oint'};
const ALIAS={
 'Δt':'\\Delta t','ΔΦ':'\\Delta \\Phi','ΔV':'\\Delta V','ΔI':'\\Delta I','∂D':'\\partial D','∂t':'\\partial t','R합':'R_{\\text{합}}','I합':'I_{\\text{합}}','Q합':'Q_{\\text{합}}','C합':'C_{\\text{합}}','L합':'L_{\\text{합}}','V상':'V_{\\text{상}}','I상':'I_{\\text{상}}','I단상':'I_{\\text{단상}}','ΔV단상':'\\Delta V_{\\text{단상}}','x최대':'x_{\\max}',
 'Vrms':'V_{\\mathrm{rms}}','Irms':'I_{\\mathrm{rms}}','Vavg':'V_{\\mathrm{avg}}','Vth':'V_{\\mathrm{th}}','Rth':'R_{\\mathrm{th}}','Pmax':'P_{\\max}','Zpu,new':'Z_{\\mathrm{pu,new}}','Zpu,old':'Z_{\\mathrm{pu,old}}','Zpu':'Z_{\\mathrm{pu}}','Snew':'S_{\\mathrm{new}}','Sold':'S_{\\mathrm{old}}','Vold':'V_{\\mathrm{old}}','Vnew':'V_{\\mathrm{new}}','Ploss':'P_{\\mathrm{loss}}','P_loss':'P_{\\mathrm{loss}}','Pout':'P_{\\mathrm{out}}','Pin':'P_{\\mathrm{in}}','Pcu2':'P_{\\mathrm{cu2}}','Pcu':'P_{\\mathrm{cu}}','Pc,정격':'P_{c,\\text{정격}}','Sbase':'S_{\\mathrm{base}}','Ssc':'S_{\\mathrm{sc}}','Isc':'I_{\\mathrm{sc}}','Eoc':'E_{\\mathrm{oc}}','Vdc':'V_{\\mathrm{dc}}','Vin':'V_{\\mathrm{in}}','Vout':'V_{\\mathrm{out}}','Qfree':'Q_{\\mathrm{free}}','I1rated':'I_{1,\\text{정격}}','I2rated':'I_{2,\\text{정격}}',
 'XL':'X_L','XC':'X_C','VL':'V_L','IL':'I_L','RL':'R_L','Rx':'R_x','Vx':'V_x','Ix':'I_x','Vm':'V_m','Im':'I_m','Ia':'I_a','Ib':'I_b','IB':'I_B','Ic':'I_c','Ra':'R_a','In':'I_n','Iz':'I_z','Ns':'N_s','Zs':'Z_s','Xs':'X_s','Qc':'Q_c','Pg':'P_g','Pm':'P_m','Pi':'P_i','Pc':'P_c','Pr':'P_r','fh':'f_h','Ih':'I_h','fr':'f_r','f_r':'f_r','Φm':'\\Phi_m','εr':'\\varepsilon_r','ρv':'\\rho_v','ωm':'\\omega_m','τRC':'\\tau_{RC}','τRL':'\\tau_{RL}','x∞':'x_\\infty','V∞':'V_\\infty',
 'sin':'\\sin','cos':'\\cos','tan':'\\tan','grad':'\\operatorname{grad}','atan2':'\\operatorname{atan2}','ln':'\\ln','log':'\\log','exp':'\\exp','dt':'\\mathrm{d}t','di':'\\mathrm{d}i','dv':'\\mathrm{d}v','dΦ':'\\mathrm{d}\\Phi','dS':'\\mathrm{d}S','dD':'\\mathrm{d}D','PF':'\\mathrm{PF}',
 'AC':'\\mathrm{AC}','DC':'\\mathrm{DC}','KCL':'\\mathrm{KCL}','KVL':'\\mathrm{KVL}','RLC':'\\mathrm{RLC}','RC':'RC','CT':'\\mathrm{CT}','VT':'\\mathrm{VT}','RCD':'\\mathrm{RCD}','PE':'\\mathrm{PE}'
};
const UNITS=['μC','mC','nC','MΩ','kΩ','mΩ','μΩ','μF','nF','pF','mF','mH','μH','kV','mV','μV','kA','mA','μA','kW','MW','kWh','MWh','Wh','kVA','MVA','VA','kvar','Mvar','var','MHz','kHz','GHz','Hz','ms','μs','ns','rad','rpm','Wb','mWb','mT','μT','MJ','kJ','kg','mm','cm','km','turn','Ω','V','A','C','F','H','W','J','T','N','S','m','s','h'];
const US=new Set(UNITS),MULTI=[...new Set([...Object.keys(ALIAS),...UNITS.filter(x=>x.length>1)])].sort((a,b)=>b.length-a.length);
const PO={'+':'+','-':'-','−':'-','±':'\\pm','×':'\\times','·':'\\cdot','*':'\\times','÷':'\\div','=':'=','≈':'\\approx','≤':'\\le','≥':'\\ge','<':'<','>':'>','≠':'\\ne','∝':'\\propto','∥':'\\parallel','→':'\\rightarrow','↔':'\\leftrightarrow','∠':'\\angle','%':'\\%','°':'^\\circ','…':'\\ldots'};
const ut=s=>'\\mathrm{'+s.replace(/Ω/g,'\\Omega ').replace(/μ/g,'\\mu ')+'}';
function lexPlain(src){
 let a=[],i=0;while(i<src.length){let start=i,c=src[i];if(/\s/.test(c)){i++;continue}
  let n=src.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+\-]\d+)?/);
  if(n){let v=n[0];a.push({type:'num',raw:v,tex:v.replace(/([eE])([+\-]?\d+)$/,(m,e,p)=>'\\times10^{'+Number(p)+'}'),start});i+=v.length;continue}
  if(c in SUPS||c in SUBS){let map=c in SUPS?SUPS:SUBS,t=c in SUPS?'sup':'sub',v='';while(i<src.length&&src[i] in map)v+=map[src[i++]];a.push({type:t,raw:v,tex:v,start});continue}
  if(src.startsWith('√LC',i)){a.push({type:'atom',raw:'√LC',tex:'\\sqrt{LC}',start});i+=3;continue}
  if(src.startsWith('%Z',i)){a.push({type:'id',raw:'%Z',tex:'\\%Z',start});i+=2;continue}
  if(c==='½'){a.push({type:'atom',raw:c,tex:'\\frac{1}{2}',start});i++;continue}
  if('√/^_|()[]{}\'′,;'.includes(c)||c in PO){a.push({type:c,raw:c,start,tex:PO[c]||c});i++;continue}
  // Compound SI units should stay together, not become a fractional variable
  // multiplied by the coefficient. Rating pairs are handled by safePlain.
  const previous=a.at(-1);
  let compound=src.slice(i).match(/^[A-Za-zΩμ]+[²³]?(?:(?:\/|·)[A-Za-zΩμ]+[²³]?)+/u);
  if(compound){
   let str=compound[0],parts=str.split(/([/·])/);
   let valid=parts.every(p=>p==='/'||p==='·'||US.has(p.replace(/[²³]$/,'')));
   let unitContext=(previous&&['num','sup'].includes(previous.type))||src.trim()===str;
   if(valid&&unitContext){
    let t=parts.map(p=>p==='/'?'/':p==='·'?'\\cdot ':ut(p.replace(/[²³]$/,''))+(p.endsWith('²')?'^2':p.endsWith('³')?'^3':'')).join('');
    a.push({type:'id',raw:str,tex:t,start,compound:true});i+=str.length;continue
   }
  }
  if(c==='L'&&src[i+1]==='{'){a.push({type:'id',raw:'L',tex:'\\mathcal{L}',start});i++;continue}
  let name=MULTI.find(k=>src.startsWith(k,i));
  if(name){a.push({type:'id',raw:name,tex:ALIAS[name]||ut(name),start,unit:US.has(name)});i+=name.length;continue}
  if(/[A-Za-z]/.test(c)||c in GT){i++;let digs=src.slice(i).match(/^\d+/),base=GT[c]||c;if(digs&&/[A-Za-zα-ωΑ-Ω]/u.test(c)){i+=digs[0].length;base+='_{'+digs[0]+'}';a.push({type:'id',raw:c+digs[0],tex:base,start})}else a.push({type:'id',raw:c,tex:base,start,unit:US.has(c)});continue}
  throw Error('unrecognized '+src.slice(i))
 }return a
}
function plainToTex(src){
 let ts=lexPlain(src),i=0,bars=0;const peek=()=>ts[i]?.type,take=()=>ts[i++];
 const rel=new Set(['=','≈','≤','≥','<','>','≠','∝','→','↔','∥',',',';']),add=new Set(['+','-','−','±']),mul=new Set(['×','·','*','÷','/']),open={'(':')','[':']','{':'}'};
 const starts=t=>['num','id','atom','√','(','[','{','|'].includes(t);
 function factor(){
  let t=take();if(!t)throw Error('empty');let v='',group=null;
  if(t.type in open){let c=expr(open[t.type]);if(peek()!==open[t.type])throw Error('unbalanced');take();group=c;v=(t.type==='{'?'\\{':t.type)+c+(t.type==='{'?'\\}':open[t.type])}
  else if(t.type==='|'){bars++;let c=expr('|');bars--;if(peek()!=='|')throw Error('abs');take();v='|'+c+'|'}
  else if(t.type==='√'){let c=factor();v='\\sqrt{'+(c.group??c.tex)+'}'}
  else if(['num','id','atom'].includes(t.type)){
   v=t.tex;let prev=ts[i-2];
   const unitContext=t.unit&&(prev?.type==='num'||prev?.type==='sup'&&ts[i-3]?.type==='num'||prev?.type==='id'&&prev.unit&&ts[i-3]?.type==='num');
   const unitOnly=t.unit&&ts.every(z=>z.unit||['/','sup','·','×','^'].includes(z.type));
   if(!t.compound&&(unitContext||unitOnly))v=ut(t.raw)
  }else throw Error('factor '+t.type);
  while(['sup','sub','^','_','°','%',"'",'′'].includes(peek())){
   let p=take(),s=p.tex;if(p.type==='^'||p.type==='_'){if(['(','{'].includes(peek())){let c=factor();s=c.group??c.tex}else{let c=take();if(!c)throw Error('script');s=c.tex}}
   if(p.type==='%')v+='\\%';else if(p.type==="'"||p.type==='′')v+="'";else if(p.type==='°')v+='^\\circ';else v+=(p.type==='sub'||p.type==='_')?'_{'+s+'}':'^{'+s+'}';
   group=null
  }return {tex:v,group,raw:t.raw,start:t.start,kind:t.type}
 }
 function unary(){if(add.has(peek())){let p=take(),f=unary();return {tex:p.tex+' '+f.tex,group:null}}return factor()}
 function product(end){let a=unary(),v=a.tex,g=a.group;while(i<ts.length&&peek()!==end){let p=peek();if(mul.has(p)){take();let b=unary();v=p==='/'?'\\frac{'+(g??v)+'}{'+(b.group??b.tex)+'}':v+' '+PO[p]+' '+b.tex;g=null}
  else if(starts(p)&&!(p==='|'&&bars)){let b=factor(),idx=ts.findIndex(z=>z.start===b.start),prev=ts[idx-1];v+=(b.kind==='id'&&(US.has(b.raw)||b.raw.includes('/')||b.raw.includes('·'))&&prev&&['num','sup'].includes(prev.type)?'\\,':' ')+b.tex;g=null}else break
 }return v}
 function sum(end){let v=product(end);while(add.has(peek())&&peek()!==end){let p=take();v+=' '+p.tex+' '+product(end)}return v}
 function expr(end){let v=sum(end);while(rel.has(peek())&&peek()!==end){let p=take();v+=' '+p.tex+' '+sum(end)}return v}
 if(!ts.length)throw Error('empty');let v=expr();if(i!==ts.length)throw Error('unconsumed');return v
}
const EXACT=[
 ['Irms=√ΣIh²','I_{\\mathrm{rms}}=\\sqrt{\\sum_h I_h^2}'],
 ['부하저항=전원전압','\\text{부하저항}=\\text{전원전압}'],
 ['부하저항=테브난 저항','\\text{부하저항}=\\text{테브난 저항}'],
 ['부하저항=0','\\text{부하저항}=0'],
 ['자속×전기자전류','\\text{자속}\\times\\text{전기자전류}'],
 ['입력=출력의 두 배','\\text{입력}=2\\times\\text{출력}'],
 ['입력=출력','\\text{입력}=\\text{출력}'],
 ['동손=철손','\\text{동손}=\\text{철손}'],
 ['철손=0','\\text{철손}=0'],
 ['출력=0','\\text{출력}=0'],
 ['동손=0','\\text{동손}=0'],
 ['유량×유효낙차','\\text{유량}\\times\\text{유효낙차}'],
 ['R=ρ×길이÷단면적','R=\\rho\\frac{\\text{길이}}{\\text{단면적}}'],
 ['R=ρ×길이/단면적','R=\\rho\\frac{\\text{길이}}{\\text{단면적}}'],
 ['출력/(출력+손실)','\\frac{\\text{출력}}{\\text{출력}+\\text{손실}}'],
 ['출력/입력','\\frac{\\text{출력}}{\\text{입력}}'],
 ['평균부하/최대부하','\\frac{\\text{평균부하}}{\\text{최대부하}}'],
 ['평균부하÷최대부하','\\frac{\\text{평균부하}}{\\text{최대부하}}'],
 ['최대수요전력/설비용량','\\frac{\\text{최대수요전력}}{\\text{설비용량}}'],
 ['최대수요전력÷설비용량','\\frac{\\text{최대수요전력}}{\\text{설비용량}}'],
 ['유효전력/피상전력','\\frac{\\text{유효전력}}{\\text{피상전력}}'],
 ['최대값÷√2','\\frac{\\text{최대값}}{\\sqrt{2}}'],
 ['높이/빗변','\\frac{\\text{높이}}{\\text{빗변}}'],
 ['밑변/빗변','\\frac{\\text{밑변}}{\\text{빗변}}'],
 ['높이/밑변','\\frac{\\text{높이}}{\\text{밑변}}'],
 ['√ΣIh²','\\sqrt{\\sum_h I_h^2}'],
 ['∫₀∞ e⁻ˢᵗ dt=1/s','\\int_0^\\infty e^{-st}\\,\\mathrm{d}t=\\frac{1}{s}']
].sort((a,b)=>b[0].length-a[0].length);
const RUN=/(?:ΔV단상|I단상|[RICQL]합|[VI]상|x최대|Pc,정격|[A-Za-z0-9α-ωΑ-Ωℓℛℱℒ∇∂∫∮∞√½₀-₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺⁽⁾ˢᵗᵃⁿᵐ+\-−±×÷·*=≈≤≥<>≠∝∥→↔∠%°…^_\/|(){}\[\],.;'′ \t])+/gu;
function worth(s){return /[∂∇]|\|\s*\/|(?:sin|cos|tan)[α-ωΑ-Ω0-9]|%Z/.test(s)||/[=≈≤≥≠∝√½²³⁰¹⁴⁵⁶⁷⁸⁹⁻⁺₀-₉×÷∫∮∇]|[A-Za-zα-ωΑ-Ω0-9)]\/[A-Za-zα-ωΑ-Ω0-9(√]|[0-9]\s*[+\-−±]\s*[0-9]|[A-Za-zα-ωΑ-Ω]\d|\d[eE][+-]\d|(?:XL|XC|Vrms|Irms|Vth|Rth|Pmax|Vout|Vin|Isc|Zpu|Ns|Ia|Ra|VL|IL|Rx|Vx|R합|V상|I상|I합)$/.test(s)||/^\d+(?:\.\d+)?\s*(?:[kMmnμ]?[VAWCHFJTSΩ]|Hz|rpm|rad|Wb|kWh|VA|var|kg|mm|cm|km|s|ms|m)$/.test(s)}
function safePlain(s){
 if(s.length>220||!worth(s))return null;
 // A current/voltage transformer's 200/5 A is a nameplate pair, not a
 // calculation. Keep the slash notation and render both unit and label upright.
 let rating=s.match(/^(?:(CT|VT|PT)\s+)?(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)\s+([AV])$/);
 if(rating)return mathRender((rating[1]?'\\mathrm{'+rating[1]+'}\\quad ':'')+rating[2]+'/'+rating[3]+'\\,\\mathrm{'+rating[4]+'}',false,s);
 if(/^(?:CT|VT|PT)\b/.test(s))return null;
 if(/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s)||/^\d+\.\d+\.\d+(?:\.\d+)*$/.test(s)||/^(?:AC\/DC|DC\/AC|L1\/L2\/L3|SELV\/PELV|TN\/TT\/IT|N\/PE|CT\/VT|VT\/PT|IGBT\/MOSFET|TN-C-S|TN-S|TN-C)$/.test(s))return null;
 if(/\b(?:KEC|IEC|SELV|PELV|FELV|RCCB|RCBO|MOSFET|IGBT|SCR|PWM|OCR|GIS|ESS|SPD|PEN|TN|TT|IT|DEG|RAD)\b/.test(s))return null;
 if(/[A-Za-z]{8,}/.test(s)&&!/(?:I[12]rated)/.test(s))return null;
 try{let t=plainToTex(s),r=mathRender(t,false,s);return r.includes('<math ')?r:null}catch{return null}
}
function formatRun(run){
 let first=run.match(/^\s*/)[0],last=run.match(/\s*$/)[0],s=run.trim();if(!s)return me(run);
 let tail='';while(/[.,;:]$/.test(s)){tail=s.at(-1)+tail;s=s.slice(0,-1)}
 let head='';
 // A parenthesis may be adjacent to Korean prose outside the scanned run.
 // Strip unmatched edge delimiters only, preserving them as literal text.
 const bal=(v,a,b)=>[...v].reduce((n,c)=>n+(c===a?1:c===b?-1:0),0);
 for(let [a,b] of [['(',')'],['[',']'],['{','}']]){
  while(s.startsWith(b)&&bal(s,a,b)<0){head+=b;s=s.slice(1)}
  while(s.endsWith(a)&&bal(s,a,b)>0){tail=a+tail;s=s.slice(0,-1)}
  while(s.startsWith(a)&&bal(s,a,b)>0){head+=a;s=s.slice(1)}
  while(s.endsWith(b)&&bal(s,a,b)<0){tail=b+tail;s=s.slice(0,-1)}
 }
 s=s.trimEnd();
 let v=safePlain(s);if(v)return me(first+head)+v+me(tail+last);
 let pieces=s.split(/(\s+|,\s*|;\s*|\.\s+)/);return me(first+head)+pieces.map(p=>safePlain(p)||me(p)).join('')+me(tail+last)
}
function mathText(value){
 let s=String(value??''),out='',pos=0;
 function segment(str){let o='',last=0;for(let m of str.matchAll(RUN)){o+=me(str.slice(last,m.index))+formatRun(m[0]);last=m.index+m[0].length}return o+me(str.slice(last))}
 while(pos<s.length){let best=null;for(let [word,tex] of EXACT){let index=s.indexOf(word,pos);if(index>=0&&(!best||index<best.index||index===best.index&&word.length>best.word.length))best={word,tex,index}}
  if(!best){out+=segment(s.slice(pos));break}
  out+=segment(s.slice(pos,best.index))+mathRender(best.tex,false,best.word);pos=best.index+best.word.length
 }return out
}
function mathStep(value){
 return mathText(value).replace(/<math\b[\s\S]*?<\/math>/g,m=>{
  let ann=m.match(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/)?.[1]||'';
  if(!/(?:=|\\approx|\\le\b|\\ge\b|\\propto|\\times|\\div)/.test(ann)||/[가-힣]/.test(value))return m;
  return '<span class="step-equation">'+m.replace('display="inline"','display="block"').replace('class="math-inline"','class="math-display"')+'</span>'
 })
}
function formulaCard(label,tex,note=''){
 return '<div class="equation-card"><div class="equation-label">'+me(label)+'</div><div class="equation-scroll">'+mathRender(tex,true,label)+'</div>'+(note?'<p class="equation-note">'+mathText(note)+'</p>':'')+'</div>'
}
function readableFormula(u){return '<div class="equation-stack">'+u.mathCards.map(c=>formulaCard(c.label,c.tex,c.note)).join('')+'</div>'}
