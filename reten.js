/* Retén diario: lee la foto del tablón (OCR en el móvil) y dibuja la alineación de día y de noche. */
(function(){
// Detección de la cuadrícula del retén: líneas horizontales por franjas verticales (tolera foto algo torcida o curvada)
function gridRows(G,W,H){
  var S=12,sw=Math.floor(W/S),TH=150,per=[];
  for(var s=0;s<S;s++){var x0=s*sw,ys=[],cur=null;
    for(var y=1;y<H-1;y++){var c=0,o=y*W+x0;for(var x=0;x<sw;x++){var a=G[o+x];if(a<TH||G[o+x-W]<TH||G[o+x+W]<TH)c++}
      if(c>sw*.6){if(cur&&y-cur.e<=3)cur.e=y;else{cur={s:y,e:y};ys.push(cur)}}}
    per.push(ys.map(function(r){return (r.s+r.e)/2}))}
  // enlazar líneas entre franjas, partiendo de la central
  var m=Math.floor(S/2),lines=[];
  per[m].forEach(function(y0){var L=new Array(S);L[m]=y0;
    for(var d=-1;d<=1;d+=2){var prev=y0,slope=0;for(var s=m+d;s>=0&&s<S;s+=d){var pred=prev+slope,best=null;
      per[s].forEach(function(y){if(Math.abs(y-pred)<=10&&(best===null||Math.abs(y-pred)<Math.abs(best-pred)))best=y});
      if(best!==null){slope=(best-prev)*.5;prev=best;L[s]=best}else prev=pred}}
    var n=L.filter(function(v){return v!=null}).length;if(n>=S*.5){for(var s2=0;s2<S;s2++)if(L[s2]==null){var a=null,b=null;for(var k=s2-1;k>=0;k--)if(L[k]!=null){a=k;break}for(k=s2+1;k<S;k++)if(L[k]!=null){b=k;break}
        L[s2]=a==null?L[b]:b==null?L[a]:L[a]+(L[b]-L[a])*(s2-a)/(b-a)}lines.push(L)}});
  // también líneas que no pasan por la franja central (tablas más estrechas): ignoradas
  lines.sort(function(a,b){return a[m]-b[m]});
  var mg=[];lines.forEach(function(L){var p=mg[mg.length-1];if(p&&L[m]-p.b[m]<16){p.b=L}else mg.push({t:L,b:L})});
  var rows=[];for(var i=0;i+1<mg.length;i++){var top=mg[i].b,bot=mg[i+1].t;if(bot[m]-top[m]>28)rows.push({top:top,bot:bot,y:(top[m]+bot[m])/2,h:bot[m]-top[m]})}
  return {rows:rows,S:S,sw:sw}}
// recorte de una fila enderezado (franja a franja) y sin líneas verticales
function rowCrop(G,W,H,row,sw,S){var h=Math.round(row.h)-8,out=new Uint8Array(W*h).fill(255);
  for(var s=0;s<S;s++){var t=row.top[s]+4,b=row.bot[s]-4,hh=Math.max(1,b-t),x0=s*sw,x1=s===S-1?W:x0+sw;
    for(var y=0;y<h;y++){var sy=Math.round(t+y*hh/h);if(sy<0||sy>=H)continue;for(var x=x0;x<x1;x++)out[y*W+x]=G[sy*W+x]}}
  var vx=[];for(var x2=0;x2<W;x2++){var c=0;for(var y2=0;y2<h;y2++)if(out[y2*W+x2]<140)c++;if(c>h*.75){vx.push(x2);for(y2=0;y2<h;y2++)out[y2*W+x2]=255}}
  var vl=[];vx.forEach(function(x){var p=vl[vl.length-1];if(p&&x-p[1]<=3)p[1]=x;else vl.push([x,x])});
  return {g:out,w:W,h:h,vl:vl.map(function(v){return (v[0]+v[1])/2})}}

// ===== Lectura del retén v2: cuadrícula + OCR por filas =====
function normCodes(str){
  var s=String(str).replace(/[óÓ](?!6)/g,'6').replace(/[óÓ]/g,'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\$/g,'S');
  var out=[],re=/(?:^|[^A-Z0-9])(BC|SB|B|C|S|J)[\s.]?([0-9OSIL|]{2,4})(?![0-9A-Z])/g,m;
  var fix=function(d){return d.replace(/O/g,'0').replace(/S/g,'5').replace(/[IL|]/g,'1')};
  while((m=re.exec(s))){var p=m[1],raw=m[2],need=(p==='BC'||p==='B')?3:2,d=fix(raw);
    while(d.length>need&&/^[IL|O0]/.test(raw)){raw=raw.slice(1);d=fix(raw)}
    if(d.length===need)out.push(p+d);else if(d.length>need)out.push(p+d.slice(0,need));}
  return out}
function wcodes(words,L,R){var o=[];words.forEach(function(w){var cs=normCodes(w.t),n=cs.length;cs.forEach(function(c,i){var x=w.x0+(w.x1-w.x0)*(i+.5)/n;o.push({c:c,f:(x-L)/Math.max(1,R-L)})})});return o}
var COLS={sal:[['cabo',.285],['b0',.42],['b1',.55],['b2',.678],['b3',.81],['bc',.948]],esc:[['cabo',.285],['b0',.42],['b1',.81],['bc',.948]],poli:[['cabo',.285],['b0',.55],['b1',.678],['bc',.948]],disp:[['cabo',.285],['b0',.55],['b1',.678],['bc',.948]]};
function place(codes,k){var r={cabo:'',b:[],bc:''},slot={};codes.forEach(function(q){var best=null,bd=9;COLS[k].forEach(function(c){var d=Math.abs(c[1]-q.f);if(d<bd){bd=d;best=c[0]}});if(bd>.09||slot[best])return;slot[best]=q.c});
  r.cabo=slot.cabo||'';r.bc=slot.bc||'';for(var i=0;i<4;i++)if(slot['b'+i])r.b.push(slot['b'+i]);return r}
function plain(t){return String(t).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}
function kind(t){t=plain(t);if(/DESTINOS/.test(t))return /20[:.]?00\s*A/.test(t)?'d20':'d08';if(/RECOGIDA/.test(t))return /INCID/.test(t)?'rinc':'rmat';if(/ENTREGA/.test(t))return 'ent';if(/INCIDENC/.test(t))return 'inc';
  if(/S[AI]L[I1]?DA|SALDA/.test(t))return 'sal';if(/ESCALA/.test(t))return 'esc';if(/POLISOC|SOCORRO/.test(t))return 'poli';if(/DISPON/.test(t))return 'disp';if(/LOCALIZ|MANDOS:/.test(t))return 'loc';if(/ACTIVIDAD/.test(t)&&/CONVIV/.test(t))return 'act';if(/CONTROL/.test(t)&&/CABO|BOMBEROS/.test(t))return 'ctl';if(/MANDOS/.test(t)&&/CONDUCTORES/.test(t))return 'hdr';return ''}
function parseRows(rows,bottomText){
  // rows: [{t:texto, words:[{t,x0,x1}], L,R, h}]
  var o={fecha:'',jefe:'',dia:{inc:'',sal:[],extra:[]},noche:{inc:'',sal:[],extra:[]},control:[],convivencia:[],segunda:[],loc:{mandos:[],bomberos:[],conductor:[],segunda:[],control:[]},ok:false,n:0};
  var P=o.dia,seenD20=false,nSal=0,names={sal:['1ª salida','2ª salida'],esc:'Escala',poli:'Polisocorro',disp:'Disponibles'};
  var tmp={dia:{},noche:{}},cur='dia';
  var hdrNext=false;o.hdr=[];
  rows.forEach(function(r){var k=kind(r.t);if(hdrNext){hdrNext=false;if(!k)o.hdr=normCodes(r.t)}if(k==='hdr')hdrNext=true;if(k==='d20'){cur='noche';return}if(k==='d08'){cur='dia';return}
    var T=tmp[cur],cs=wcodes(r.words,r.L,r.R);
    if(k==='inc'&&!T.inc)T.inc=r.t.replace(/^.*?INCIDENCIAS:?/i,'').replace(/[|_—]+/g,' ').replace(/\s+/g,' ').trim();
    else if(k==='sal'){T.sal=T.sal||[];T.sal.push(place(cs,'sal'))}
    else if(k==='esc'||k==='poli'||k==='disp'){T[k]=place(cs,k)}
    else if(k==='ent'||k==='rinc'||k==='rmat'){T[k]=cs.filter(function(q){return q.f>.6}).map(function(q){return q.c})}
    else if(k==='ctl'){o.control=cs.filter(function(q){return q.f>.4}).map(function(q){return q.c})}
    else if(k==='act'){cs.forEach(function(q){(q.f<.6?o.segunda:o.convivencia).push(q.c)})}
    if(k)o.n++});
  ['dia','noche'].forEach(function(p){var T=tmp[p],D=o[p],S=T.sal||[];D.inc=T.inc||'';
    D.sal=[Object.assign({k:'sal',n:'1ª salida'},S[0]||{cabo:'',b:[],bc:''}),Object.assign({k:'sal',n:'2ª salida'},S[1]||{cabo:'',b:[],bc:''}),
      Object.assign({k:'esc',n:'Escala',nota:'Incendio en vivienda'},T.esc||{cabo:'',b:[],bc:''}),Object.assign({k:'poli',n:'Polisocorro'},T.poli||{cabo:'',b:[],bc:''}),Object.assign({k:'disp',n:'Disponibles'},T.disp||{cabo:'',b:[],bc:''})];
    D.extra=p==='dia'?[{t:'Entrega de material de comunicación e iluminación',p:T.ent||[]},{t:'Recogida de incidencias de revisión',p:T.rinc||[]}]:[{t:'Recogida de material de comunicación e iluminación',p:T.rmat||[]}]});
  o.ok=!!(tmp.dia.sal&&tmp.dia.sal.length);
  // pie: localizados, fecha y jefe (se analiza cada lectura por separado y se juntan)
  String(bottomText||'').split('@@').forEach(function(chunk){
  var b=plain(chunk),seg=function(lab){var m=new RegExp(lab+'\\s*:?([^|\\n]*?)(?=MANDOS|BOMBEROS|CONDUCTOR|CONTROL|2.{0,2}\\s*ACTIVIDAD|\\||\\n|$)').exec(b);return m?normCodes(m[1].replace(/(^|[\s,])[58](\d\d)\b/g,'$1S$2')):[]};
  var li=b.search(/OCALIZ/);var bl=li>=0?b.slice(li):b;
  var LB={mandos:'MAN.{0,2}OS\\s*:',bomberos:'BO.{1,3}EROS\\s*:',conductor:'CONDUCTOR\\s*:',control:'CONTROL\\s*:',segunda:'ACTIVIDAD\\s*:'},ALL=Object.keys(LB).map(function(k){return LB[k]}).join('|');
  Object.keys(LB).forEach(function(k){var re=new RegExp('(?:'+LB[k]+')([^|\\n\\[]*?)(?='+ALL+'|\\||\\[|\\n|$)','g'),m;while((m=re.exec(bl))){normCodes(m[1].replace(/(^|[\s,:])[58](\d\d)\b/g,'$1S$2')).forEach(function(c){if(o.loc[k].indexOf(c)<0)o.loc[k].push(c)})}});
  var pre=li>=0?b.slice(0,li):b;pre.split('\n').forEach(function(l){
    if(!o.control.length&&/CONTROL/.test(l)&&!/CONTROL\s*:/.test(l))o.control=normCodes(l.replace(/^.*?(BOMBEROS|CABO)/,''));
    if(/CONVIV/.test(l)){var p2=l.split(/CONVIV\w*/);if(!o.segunda.length)o.segunda=normCodes(p2[0].replace(/^.*ACTIVIDAD/,''));if(!o.convivencia.length)o.convivencia=normCodes(p2[1]||'')}});
  if(!o.convivencia.length){var mc=/CONVIVENCIA\s*([A-Z0-9 ,]*)/.exec(b);if(mc)o.convivencia=normCodes(mc[1])}
  if(!o.fecha){var mf=/A\s+(\d{1,2})\s+(?:DE\s+)?([A-Z]*?)(DICIEMBRE|ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|OCTUBRE|NOVIEMBRE|[A-Z]{3,}MBRE|[A-Z]*ERO)\s+DE\s+(\d{4})/.exec(b);
  if(mf){var mes=mf[3];var MM=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];if(MM.indexOf(mes)<0){var c=MM.filter(function(x){return x.slice(-mes.length)===mes});mes=c[0]||mes}o.fecha=mf[1].padStart(2,'0')+' de '+mes.toLowerCase()+' de '+mf[4]}}
  if(!o.jefe){var mj=/\(\s*([S5$]\s?[0-9O]{2})\s*\)/.exec(b);if(mj)o.jefe='S'+mj[1].slice(-2).replace(/O/g,'0')}
  });
  return o}


var EX=null;
var MESN=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function ymdOf(f){var m=/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/i.exec(f||'');if(!m)return '';var i=MESN.indexOf(m[2].toLowerCase().replace('setiembre','septiembre'));return i<0?'':m[3]+'-'+String(i+1).padStart(2,'0')+'-'+m[1].padStart(2,'0')}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function nice(k){var p=k.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]);return ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()]+' '+(+p[2])+' de '+MESN[+p[1]-1]+' de '+p[0]}
var ME='';try{ME=localStorage.getItem('retenYo')||''}catch(e){}
var KEY='retenDias',ST={},sel=today(),D=null,busy='',msg='',root=null;
try{ST=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){ST={}}
try{var old=JSON.parse(localStorage.getItem('retenDiario')||'null');if(old&&old.dia){var ko=ymdOf(old.fecha);if(ko&&!ST[ko])ST[ko]=old;localStorage.removeItem('retenDiario')}}catch(e){}
function pick(k){sel=k;D=ST[k]||null}
pick(sel);
function save(){if(D)ST[sel]=D;try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fromParse(o){return {fecha:o.fecha||'',jefe:o.jefe||'',dia:o.dia,noche:o.noche,control:o.control||[],segunda:o.segunda||[],convivencia:o.convivencia||[],loc:o.loc}}

/* ---------- dibujo ---------- */
var W=420,FONT='font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif"';
function T(x,y,s,o){o=o||{};return '<text x="'+x+'" y="'+y+'" '+FONT+' font-size="'+(o.s||12)+'" font-weight="'+(o.w||600)+'" fill="'+(o.c||'#0f172a')+'" text-anchor="'+(o.a||'middle')+'"'+(o.ls?' letter-spacing="'+o.ls+'"':'')+'>'+E(s)+'</text>'}
function token(x,y,code,role,th){var cab=role==='CABO',bc=role==='BC',fill=(ME&&code===ME)?'#16a34a':cab?'#f4c900':bc?'#1d4ed8':'#e0362c',tc=cab?'#1a1500':'#fff',st=th==='n'?'#0b1638':'#fff';
  var h='<g><circle cx="'+x+'" cy="'+(y+2)+'" r="21" fill="#000" opacity=".18"/><circle cx="'+x+'" cy="'+y+'" r="21" fill="'+fill+'" stroke="'+st+'" stroke-width="3"/>';
  if(cab)h+='<rect x="'+(x-21)+'" y="'+(y-27)+'" width="14" height="9" rx="2" fill="#0f172a"/>'+T(x-14,y-20,'C',{s:7,c:'#f4c900',w:800});
  if(bc)h+='<g transform="translate('+(x+12)+','+(y-21)+')"><circle r="7" fill="#fff"/><circle r="5" fill="none" stroke="#1d4ed8" stroke-width="1.6"/><circle r="1.4" fill="#1d4ed8"/><path d="M-5 0H5M0 0V5" stroke="#1d4ed8" stroke-width="1.4"/></g>';
  if(ME&&code===ME)tc='#fff';
  h+=T(x,y+4,code||'—',{s:code&&code.length>4?10:11,c:tc,w:800});
  if(ME&&code===ME)h+='<rect x="'+(x-15)+'" y="'+(y+14)+'" width="30" height="13" rx="6.5" fill="#22c55e" stroke="#fff" stroke-width="1.5"/>'+T(x,y+24,'TÚ',{s:8.5,w:900,c:'#fff'});
  h+=T(x,y+34,role,{s:8.5,c:th==='n'?'#c7d2fe':'#334155',w:700,ls:.5})+'</g>';return h}
function engine(x,y,sc,kind){var g='<g transform="translate('+x+','+y+') scale('+sc+')">';
  if(kind==='disp'){
    g+='<rect x="34" y="8" width="16" height="5" rx="2" fill="#2563eb"/><rect x="50" y="8" width="10" height="5" rx="2" fill="#ef4444"/>';
    g+='<path d="M28 15h38l14 12v9H28z" fill="#e8343a"/><path d="M4 24h26v12H4z" fill="#d7262b"/><path d="M2 22h30" stroke="#94a3b8" stroke-width="2"/>';
    g+='<path d="M33 18h14v9H33z" fill="#bfe3ff"/><path d="M50 18h13l10 9H50z" fill="#bfe3ff"/><path d="M28 29h52" stroke="#fff" stroke-width="3" opacity=".9"/>';
    g+='<rect x="78" y="30" width="8" height="5" rx="1.5" fill="#fde68a"/><rect x="2" y="27" width="4" height="5" rx="1" fill="#b11d22"/>';
    g+='<circle cx="20" cy="37" r="8.5" fill="#1f2937"/><circle cx="20" cy="37" r="3.5" fill="#9ca3af"/><circle cx="66" cy="37" r="8.5" fill="#1f2937"/><circle cx="66" cy="37" r="3.5" fill="#9ca3af"/>';
    return g+'</g>'}
  g+='<rect x="0" y="14" width="78" height="22" rx="4" fill="#d7262b"/><path d="M78 14h14l10 11v11H78z" fill="#e8343a"/><path d="M82 17h9l7 8H82z" fill="#bfe3ff"/>';
  g+='<rect x="84" y="9" width="12" height="5" rx="2" fill="#2563eb"/><rect x="4" y="18" width="70" height="4" fill="#fff" opacity=".85"/>';
  for(var i=0;i<4;i++)g+='<rect x="'+(6+i*17)+'" y="25" width="13" height="8" rx="1.5" fill="#b11d22"/>';
  if(kind==='esc'){g+='<g stroke="#e5e7eb" stroke-width="2.2"><path d="M-6 8L76 2M-6 14L76 8"/>';for(var j=0;j<9;j++)g+='<path d="M'+(-4+j*9)+' '+(13.8-j*.66)+'l0 -6"/>';g+='</g><rect x="64" y="6" width="12" height="9" rx="2" fill="#9ca3af"/>'}
  if(kind==='poli'){g+='<rect x="8" y="4" width="54" height="11" rx="2" fill="#475569"/><path d="M14 9h10M30 6v7M36 7l6 6M48 9h8" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>'}
  if(kind==='sal'||!kind){g+='<rect x="10" y="8" width="58" height="6" rx="3" fill="#cbd5e1"/>'}
  g+='<circle cx="18" cy="38" r="7" fill="#1f2937"/><circle cx="18" cy="38" r="3" fill="#9ca3af"/><circle cx="86" cy="38" r="7" fill="#1f2937"/><circle cx="86" cy="38" r="3" fill="#9ca3af"/>';
  return g+'</g>'}
function icon(k,x,y,c){c=c||'#0f172a';var I={
  radio:'<rect x="-7" y="-9" width="14" height="22" rx="3" fill="'+c+'"/><rect x="2" y="-17" width="3" height="9" rx="1" fill="'+c+'"/><rect x="-4" y="-5" width="8" height="6" rx="1" fill="#93c5fd"/><circle cx="0" cy="7" r="2" fill="#fde68a"/>',
  luz:'<path d="M-6 -8h12l-3 9h-6z" fill="#fde047"/><rect x="-3" y="1" width="6" height="10" rx="1.5" fill="'+c+'"/>',
  clip:'<rect x="-8" y="-10" width="16" height="21" rx="2" fill="#fff" stroke="'+c+'" stroke-width="1.6"/><rect x="-4" y="-12" width="8" height="4" rx="1" fill="'+c+'"/><path d="M-4 -3h8M-4 1h8M-4 5h5" stroke="'+c+'" stroke-width="1.4"/>',
  cubo:'<rect x="-9" y="-6" width="18" height="18" rx="2" fill="#16a34a"/><rect x="-11" y="-10" width="22" height="5" rx="2" fill="#15803d"/><path d="M-4 -2v10M0 -2v10M4 -2v10" stroke="#bbf7d0" stroke-width="1.4"/><path d="M-3 -12h6" stroke="#15803d" stroke-width="2.4" stroke-linecap="round"/>',
  cascos:'<path d="M-11 4a11 11 0 0 1 22 0" fill="none" stroke="'+c+'" stroke-width="3"/><rect x="-13" y="2" width="6" height="10" rx="2" fill="'+c+'"/><rect x="7" y="2" width="6" height="10" rx="2" fill="'+c+'"/><path d="M10 12q0 4-6 4" fill="none" stroke="'+c+'" stroke-width="1.6"/>',
  tel:'<rect x="-7" y="-12" width="14" height="24" rx="3" fill="'+c+'"/><rect x="-5" y="-8" width="10" height="14" rx="1" fill="#93c5fd"/><path d="M9 -8q4 4 0 8M12 -11q7 7 0 14" fill="none" stroke="#f59e0b" stroke-width="1.6"/>',
  silla:'<circle cx="0" cy="-8" r="4" fill="'+c+'"/><path d="M-6 -1h9v8h6" fill="none" stroke="'+c+'" stroke-width="2.6" stroke-linecap="round"/><circle cx="-2" cy="9" r="5" fill="none" stroke="'+c+'" stroke-width="1.6"/>'};
  return '<g transform="translate('+x+','+y+')">'+I[k]+'</g>'}
function pitch(x,y,w,h,s,th){var dark=th==='n',g='<g>';
  g+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="14" fill="'+(dark?'#14532d':'#2f9e55')+'"/>';
  for(var i=0;i<6;i++)g+='<rect x="'+x+'" y="'+(y+40+i*((h-40)/6))+'" width="'+w+'" height="'+((h-40)/12)+'" fill="#fff" opacity="'+(dark?.03:.06)+'"/>';
  g+='<rect x="'+(x+8)+'" y="'+(y+38)+'" width="'+(w-16)+'" height="'+(h-46)+'" rx="8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/><path d="M'+(x+8)+' '+(y+38+(h-46)/2)+'H'+(x+w-8)+'" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/><circle cx="'+(x+w/2)+'" cy="'+(y+38+(h-46)/2)+'" r="16" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/>';
  g+=T(x+12,y+23,s.n.toUpperCase(),{a:'start',s:13,w:800,c:'#fff',ls:.6})+engine(x+w-68,y+8,.6,'sal');
  var cx=x+w/2,b=s.b||[];
  g+=token(cx,y+74,s.cabo,'CABO',th)+token(cx,y+142,s.bc,'BC',th);
  var n=Math.max(4,b.length),sp=Math.min(46,(w-14)/n);for(var i2=0;i2<n;i2++)g+=token(cx-(n-1)*sp/2+i2*sp,y+206,b[i2]||'',['b1','b2','b3','b4','b5','b6'][i2]||'b',th);
  return g+'</g>'}
function strip(x,y,w,s,th,kind){var dark=th==='n',h=96,g='<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="14" fill="'+(dark?'#1e2a55':'#fff')+'" fill-opacity="'+(dark?.9:.88)+'"/>';
  g+=T(x+12,y+20,s.n.toUpperCase(),{a:'start',s:12,w:800,c:dark?'#fff':'#0f172a',ls:.6});
  g+=engine(x+10,y+46,.82,kind);
  var items=[];if(s.cabo||kind!=='poli')items.push([s.cabo,'CABO']);var lb=kind==='esc'?['b5','b6']:null;(s.b||[]).forEach(function(c,i){items.push([c,lb?lb[i]||'b':'BOMB.'])});if(kind==='esc'&&(s.b||[]).length<2)for(var k=(s.b||[]).length;k<2;k++)items.push(['',lb[k]]);items.push([s.bc,'BC']);
  var x0=x+112,sp=Math.min(50,(w-124)/items.length);items.forEach(function(it,i){g+=token(x0+sp/2+i*sp,y+52,it[0],it[1],th)});
  if(kind==='esc'&&s.nota){var nt=/^I\.?\s*vivienda$/i.test(s.nota)?'Incendio en vivienda':s.nota,i6=items.findIndex(function(it){return it[1]==='b6'});if(i6<0)i6=items.length-2;var nx=x0+sp/2+i6*sp,nw=nt.length*5.2+16;nx=Math.min(nx,x+w-8-nw/2);
    g+='<rect x="'+(nx-nw/2)+'" y="'+(y+8)+'" width="'+nw+'" height="17" rx="8.5" fill="#f97316"/>'+T(nx,y+20,nt,{s:9.5,w:800,c:'#fff'})+'<path d="M'+(x0+sp/2+i6*sp-4)+' '+(y+25)+'l4 4 4-4z" fill="#f97316"/>'}
  return g+'</g>'}
function chipsRow(x,y,w,ic,title,list,th){var dark=th==='n',g='<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="46" rx="12" fill="'+(dark?'#1e2a55':'#fff')+'" fill-opacity="'+(dark?.9:.88)+'"/>'+ic(x+22,y+23);
  var t=title.length>56?title.slice(0,55)+'…':title;g+=T(x+44,y+19,t,{a:'start',s:10.5,w:600,c:dark?'#c7d2fe':'#475569'});
  g+=listT(x+44,y+36,list,13,dark?'#fff':'#0f172a');return g+'</g>'}
function listT(x,y,list,sz,c){if(!list||!list.length)return T(x,y,'—',{a:'start',s:sz,w:800,c:c});
  return '<text x="'+x+'" y="'+y+'" '+FONT+' font-size="'+sz+'" font-weight="800" fill="'+c+'">'+list.map(function(k,i){return (i?'<tspan fill="'+c+'" opacity=".5"> · </tspan>':'')+(k===ME?'<tspan fill="#16a34a" text-decoration="underline">'+E(k)+' (tú)</tspan>':E(k))}).join('')+'</text>'}
function panel(y,P,th){var dark=th==='n',H=0,g='',x=12,w=W-24;
  var top=y;y+=56;
  if(P.inc){var mx=Math.floor((w-28)/6.3),parts=('Incidencias: '+P.inc).split(/\s*\/\/\s*/),ln=[],cur='';parts.forEach(function(q,i){var t=cur?cur+' · '+q:q;if(cur&&t.length>mx){ln.push(cur);cur=q}else cur=t});if(cur)ln.push(cur);
    var ih=12+ln.length*15;g+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+ih+'" rx="13" fill="'+(dark?'#f59e0b':'#fff7d6')+'" fill-opacity="'+(dark?.25:1)+'"/>';ln.forEach(function(l,i){g+=T(x+14,y+17+i*15,l,{a:'start',s:11,w:700,c:dark?'#fde68a':'#92400e'})});y+=ih+8}
  var S=P.sal||[],pw=(w-10)/2;
  g+=pitch(x,y,pw,252,S[0]||{n:'1ª salida'},th)+pitch(x+pw+10,y,pw,252,S[1]||{n:'2ª salida'},th);y+=262;
  g+=strip(x,y,w,S[2]||{n:'Escala'},th,'esc');y+=104;
  g+=strip(x,y,w,S[3]||{n:'Polisocorro'},th,'poli');y+=104;
  g+=strip(x,y,w,S[4]||{n:'Disponibles'},th,'disp');y+=104;
  (P.extra||[]).forEach(function(e){var ic=/incidencias/i.test(e.t)?function(a,b){return icon('clip',a,b,dark?'#e0e7ff':'#0f172a')}:function(a,b){return icon('radio',a-5,b,dark?'#e0e7ff':'#0f172a')+icon('luz',a+8,b+2,dark?'#e0e7ff':'#0f172a')};g+=chipsRow(x,y,w,ic,e.t,e.p,th);y+=54});
  H=y-top+8;
  var bg='<defs><linearGradient id="g'+th+'" x1="0" y1="0" x2="0" y2="1">'+(dark?'<stop offset="0" stop-color="#07102b"/><stop offset="1" stop-color="#1c2a63"/>':'<stop offset="0" stop-color="#7cc7ff"/><stop offset="1" stop-color="#e8f6ff"/>')+'</linearGradient></defs><rect x="0" y="'+top+'" width="'+W+'" height="'+H+'" fill="url(#g'+th+')"/>';
  if(dark){var st='';for(var i=0;i<26;i++){var sx=(i*97)%W,sy=top+8+((i*53)%Math.max(60,H-40));st+='<circle cx="'+sx+'" cy="'+sy+'" r="'+(i%3?1:1.6)+'" fill="#fff" opacity="'+(.35+(i%4)*.15)+'"/>'}
    bg+=st+'<circle cx="'+(W-46)+'" cy="'+(top+30)+'" r="19" fill="#fef3c7"/><circle cx="'+(W-37)+'" cy="'+(top+24)+'" r="17" fill="#0b1638"/>'}
  else{bg+='<g transform="translate('+(W-46)+','+(top+30)+')">';for(var r=0;r<12;r++)bg+='<path d="M0 -30V-22" stroke="#facc15" stroke-width="3" stroke-linecap="round" transform="rotate('+r*30+')"/>';bg+='<circle r="17" fill="#fde047"/><circle r="17" fill="none" stroke="#f59e0b" stroke-width="2"/></g>';
    bg+='<g fill="#fff" opacity=".9"><ellipse cx="190" cy="'+(top+22)+'" rx="26" ry="9"/><ellipse cx="208" cy="'+(top+16)+'" rx="16" ry="10"/><ellipse cx="300" cy="'+(top+40)+'" rx="18" ry="6"/></g>'}
  var head=T(16,top+30,dark?'NOCHE':'DÍA',{a:'start',s:22,w:900,c:dark?'#fff':'#0b3a66',ls:1})+T(16,top+46,dark?'Destinos de 20:00 a 08:00':'Destinos de 08:00 a 20:00',{a:'start',s:11.5,w:600,c:dark?'#c7d2fe':'#0b3a66'});
  return {svg:bg+head+g,y:top+H}}
function svg(){var y=0,g='';
  g+='<rect width="'+W+'" height="92" fill="#0d1442"/><rect y="88" width="'+W+'" height="4" fill="#f4c900"/>';
  g+=T(16,34,'RETÉN DIARIO',{a:'start',s:24,w:900,c:'#fff',ls:1})+T(16,56,D.fecha||'Fecha sin leer',{a:'start',s:13,w:600,c:'#f4c900'})+T(16,76,'Jefe de guardia: '+(D.jefe||'—'),{a:'start',s:12,w:600,c:'#c7d2fe'});
  g+='<g transform="translate('+(W-70)+',14)">'+'<path d="M28 4l22 10v18c0 14-10 24-22 28C16 56 6 46 6 32V14z" fill="#d7262b" stroke="#f4c900" stroke-width="2"/><path d="M28 18c4 6 8 9 8 15a8 8 0 0 1-16 0c0-3 2-5 3-7 1 3 3 4 3 4 0-5 1-8 2-12z" fill="#fde047"/></g>';
  y=92;var a=panel(y,D.dia,'d');g+=a.svg;y=a.y;var b=panel(y,D.noche,'n');g+=b.svg;y=b.y;
  var fy=y,x=12,w=W-24;y+=14;
  g+=T(16,y+14,'RESTO DEL SERVICIO',{a:'start',s:13,w:900,c:'#0f172a',ls:.8});y+=24;
  g+=chipsRow(x,y,w,function(a,b2){return icon('cascos',a,b2)},'Control',D.control,'d');y+=54;
  g+=chipsRow(x,y,w,function(a,b2){return icon('cubo',a,b2)},'Convivencia',D.convivencia,'d');y+=54;
  if(D.segunda&&D.segunda.length){g+=chipsRow(x,y,w,function(a,b2){return icon('silla',a,b2)},'2ª actividad',D.segunda,'d');y+=54}
  var L=D.loc||{};g+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="120" rx="12" fill="#fff"/>'+icon('tel',x+22,y+26)+T(x+44,y+22,'LOCALIZADOS',{a:'start',s:12,w:800,ls:.6});
  [['Mandos',L.mandos],['Bomberos',L.bomberos],['Conductor',L.conductor],['Control',L.control],['2ª actividad',L.segunda]].forEach(function(r,i){g+=T(x+44,y+42+i*16,r[0]+':',{a:'start',s:11,w:600,c:'#64748b'})+listT(x+124,y+42+i*16,r[1],12,'#0f172a')});
  y+=134;g+=T(W/2,y,'Solo informativo · sin carácter oficial',{s:10,w:600,c:'#64748b'});y+=14;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+y+'" width="'+W+'" height="'+y+'"><rect y="'+fy+'" width="'+W+'" height="'+(y-fy)+'" fill="#eef1f7"/>'+g+'</svg>'}

function where(){if(!ME||!D)return [];var o=[];
  [['dia','Día'],['noche','Noche']].forEach(function(p){var P=D[p[0]],q=[];(P.sal||[]).forEach(function(s){if(s.cabo===ME)q.push(s.n+' (cabo)');if(s.bc===ME)q.push(s.n+' (conductor)');var i=(s.b||[]).indexOf(ME);if(i>=0)q.push(s.n+(s.k==='sal'?' (b'+(i+1)+')':s.k==='esc'?' (b'+(i+5)+')':''))});
    (P.extra||[]).forEach(function(e){if((e.p||[]).indexOf(ME)>=0)q.push(e.t.split(' ').slice(0,3).join(' ').toLowerCase())});if(q.length)o.push(p[1]+': '+q.join(', '))});
  if((D.control||[]).indexOf(ME)>=0)o.push('Control');if((D.convivencia||[]).indexOf(ME)>=0)o.push('Convivencia');if((D.segunda||[]).indexOf(ME)>=0)o.push('2ª actividad');
  var L=D.loc||{};['mandos','bomberos','conductor','segunda'].forEach(function(k){if((L[k]||[]).indexOf(ME)>=0)o.push('Localizado')});return o}
function people(){var m={};try{var R=window.REDD,ys=R&&R.yrs?Object.keys(R.yrs).sort():[];if(ys.length){var P=R.yrs[ys[ys.length-1]].p;Object.keys(P).forEach(function(k){m[k]=P[k].n||''})}}catch(e){}
  Object.keys(ST).forEach(function(d){JSON.stringify(ST[d]).replace(/"((?:SB|BC|B|C|S|J)\d{2,3})"/g,function(_,c){if(!(c in m))m[c]=''})});
  return Object.keys(m).sort(function(a,b){var r=/^([A-Z]+)(\d+)$/,x=r.exec(a)||[0,a,0],y=r.exec(b)||[0,b,0];return x[1]===y[1]?(+x[2])-(+y[2]):x[1].localeCompare(y[1])}).map(function(k){return [k,m[k]]})}
/* ---------- formulario de revisión ---------- */
var L2=function(a){return (a||[]).join(', ')},P2=function(v){return normCodes(v)};
function field(path,label,val,warn){return '<label class="rtf'+(warn?' warn':'')+'"><span>'+E(label)+(warn?' <b>· revisar</b>':'')+'</span><input data-rtp="'+path+'" value="'+E(val)+'" autocomplete="off" autocapitalize="characters"></label>'}
function form(){var h='';
  h+='<div class="rtg">'+field('fecha','Fecha',D.fecha)+field('jefe','Jefe de guardia',D.jefe)+'</div>';
  [['dia','Día (08-20)'],['noche','Noche (20-08)']].forEach(function(p){var P=D[p[0]];h+='<h3>'+p[1]+'</h3>'+field(p[0]+'.inc','Incidencias',P.inc);
    P.sal.forEach(function(s,i){var nb=s.k==='sal'?4:s.k==='esc'?2:1;h+='<div class="rtg3"><b>'+E(s.n)+'</b>'+(s.k!=='poli'?field(p[0]+'.sal.'+i+'.cabo','Cabo',s.cabo,!s.cabo):'')+field(p[0]+'.sal.'+i+'.b','Bomberos',L2(s.b),(s.b||[]).length<nb)+field(p[0]+'.sal.'+i+'.bc','Conductor',s.bc,!s.bc)+'</div>'});
    P.extra.forEach(function(e,i){h+=field(p[0]+'.extra.'+i+'.p',e.t,L2(e.p),!(e.p||[]).length)})});
  h+='<h3>Resto</h3>'+field('control','Control',L2(D.control))+field('convivencia','Convivencia',L2(D.convivencia))+field('segunda','2ª actividad',L2(D.segunda))+
    field('loc.mandos','Localizados · mandos',L2(D.loc.mandos))+field('loc.bomberos','Localizados · bomberos',L2(D.loc.bomberos))+field('loc.conductor','Localizados · conductor',L2(D.loc.conductor))+field('loc.control','Localizados · control',L2(D.loc.control))+field('loc.segunda','Localizados · 2ª actividad',L2(D.loc.segunda));
  return h}
function setPath(p,v){var k=p.split('.'),o=D;for(var i=0;i<k.length-1;i++)o=o[k[i]];var last=k[k.length-1],list=Array.isArray(o[last])||last==='b'||last==='p'||p==='control'||p==='convivencia'||p==='segunda'||p.indexOf('loc.')===0;
  if(last==='cabo'||last==='bc'||last==='jefe')o[last]=P2(v)[0]||v.toUpperCase().trim();else if(list)o[last]=P2(v);else o[last]=v}

/* ---------- OCR ---------- */
function loadTess(){return new Promise(function(res,rej){if(window.Tesseract)return res(window.Tesseract);var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=function(){res(window.Tesseract)};s.onerror=function(){rej(new Error('No se pudo cargar el lector de texto. Comprueba la conexión.'))};document.head.appendChild(s)})}
function skew(im){var sw=400,sh=Math.round(im.height*sw/im.width),c=document.createElement('canvas');c.width=sw;c.height=sh;var x=c.getContext('2d');x.drawImage(im,0,0,sw,sh);var d=x.getImageData(0,0,sw,sh).data,px=[],py=[],sum=0,n=sw*sh;
  for(var i=0;i<n;i++)sum+=d[i*4+1];var th=sum/n*.62;for(i=0;i<n;i++)if(d[i*4+1]<th){px.push(i%sw);py.push(i/sw|0)}
  var best=0,bs=-1;for(var a=-6;a<=6.001;a+=.25){var r=a*Math.PI/180,sn=Math.sin(r),cs=Math.cos(r),H=new Float64Array(sh*2+sw);for(var k=0;k<px.length;k++){var yy=Math.round(py[k]*cs-px[k]*sn)+sw;if(yy>=0&&yy<H.length)H[yy]++}var sc=0;for(k=0;k<H.length;k++)sc+=H[k]*H[k];if(sc>bs){bs=sc;best=a}}return best}
function prep(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var sc=im.width>2400?2400/im.width:im.width<1500?1800/im.width:1,w=Math.round(im.width*sc),h=Math.round(im.height*sc),c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');
   var ang=0;try{ang=skew(im)}catch(e){}x.fillStyle='#fff';x.fillRect(0,0,w,h);x.translate(w/2,h/2);x.rotate(-ang*Math.PI/180);x.drawImage(im,-w/2,-h/2,w,h);x.setTransform(1,0,0,1,0,0);URL.revokeObjectURL(u);
   var d=x.getImageData(0,0,w,h).data,G=new Uint8Array(w*h),hist=new Array(256).fill(0);for(var i=0,j=0;j<w*h;i+=4,j++){var v=(299*d[i]+587*d[i+1]+114*d[i+2])/1000|0;G[j]=v;hist[v]++}
   var tot=w*h,a=0,lo,hi;for(lo=0;lo<255&&(a+=hist[lo])<tot*.02;lo++);a=0;for(hi=255;hi>0&&(a+=hist[hi])<tot*.02;hi--);var k=255/Math.max(1,hi-lo);
   for(j=0;j<w*h;j++){var g=(G[j]-lo)*k;G[j]=g<0?0:g>255?255:g}res({G:G,w:w,h:h})};im.onerror=function(){rej(new Error('No se pudo abrir la imagen.'))};im.src=u})}
function toCanvas(g,w,h){var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d'),id=x.createImageData(w,h);for(var i=0;i<w*h;i++){id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=g[i];id.data[i*4+3]=255}x.putImageData(id,0,0);return c}
async function readPhoto(file){var sel0=sel;busy='Preparando la foto…';msg='';draw();
  try{var im=await prep(file),G=im.G,W=im.w,H=im.h;busy='Cargando el lector (la primera vez tarda un poco)…';draw();var Ts=await loadTess();
   var wk=await Ts.createWorker('spa',1,{langPath:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa@1.0.0/4.0.0_best_int'});
   var g=gridRows(G,W,H),hs=g.rows.map(function(r){return r.h}).sort(function(a,b){return a-b}),med=hs[Math.floor(hs.length/2)]||70,rows=[],y0=0,m=g.S>>1;
   if(g.rows.length<8){await wk.terminate();busy='';msg='No he encontrado bien las tablas en la foto. Hazla de frente, recta y que salga el papel entero, o corrige los datos a mano abajo.';draw();return}
   for(var i=0;i<g.rows.length;i++){var r=g.rows[i];if(r.h>med*2.2)continue;busy='Leyendo la foto… fila '+(i+1)+' de '+g.rows.length;var bb=root&&root.querySelector('.rtbusy');if(bb)bb.textContent=busy;
     var c=rowCrop(G,W,H,r,g.sw,g.S);await wk.setParameters({tessedit_pageseg_mode:r.h>med*1.3?'6':'7'});var d=(await wk.recognize(toCanvas(c.g,c.w,c.h))).data;
     var L=c.vl.length>1?c.vl[0]:W*.05,R=c.vl.length>1?c.vl[c.vl.length-1]:W*.99,t=d.text.replace(/\n/g,' ');rows.push({t:t,words:d.words.map(function(x){return {t:x.text,x0:x.bbox.x0,x1:x.bbox.x1}}),L:L,R:R,h:r.h});if(/RECOGIDA/i.test(t))y0=Math.round(r.bot[m])}
   busy='Leyendo localizados y fecha…';draw();var bt='';if(y0>0&&y0<H-40){var bc=toCanvas(G.slice(y0*W),W,H-y0);await wk.setParameters({tessedit_pageseg_mode:'4'});bt+=(await wk.recognize(bc)).data.text+'\n@@\n';await wk.setParameters({tessedit_pageseg_mode:'6'});bt+=(await wk.recognize(bc)).data.text}
   await wk.terminate();var o=parseRows(rows,bt);
   if(!o.ok){busy='';msg='No he podido reconocer las salidas en la foto. Prueba con una foto más recta y de frente, o corrige los datos a mano abajo.';draw();return}
   var k0=ymdOf(o.fecha)||sel;snapAll(o,k0);var nd=fromParse(o),k=ymdOf(nd.fecha)||sel;nd.raw=rows.map(function(r){return r.t.trim()}).filter(Boolean).join('\n')+'\n--- pie ---\n'+bt.replace('@@','');if(!nd.fecha)nd.fecha=nice(k).replace(/^\S+ /,'');nd.own=true;ST[k]=nd;pick(k);save();busy='';msg=(k!==sel0?'La foto es del '+nice(k)+', así que la he guardado en ese día. ':'')+'Foto leída. Repasa la imagen con el papel delante y corrige en «Revisar y corregir» lo que no cuadre: la lectura automática puede fallar en algún código.';draw();var dd=root.querySelector('details.rtrev');if(dd)dd.open=true}
  catch(e){busy='';msg=e.message||'Error al leer la foto.';draw()}}
function lev(a,b){var m=a.length,n=b.length,d=[];for(var i=0;i<=m;i++){d[i]=[i];for(var j=1;j<=n;j++)d[i][j]=i?Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1)):j}return d[m][n]}
function known(ymd){var g={},l={};try{var P=(window.__DATA||{}).meses||{},k=ymd.slice(0,7),M=P[k];if(M){var d=+ymd.slice(8);var row=function(t){return (t.split('\n')[d-1]||'').split('|').slice(1).join(',').split(',').map(function(x){return x.replace(/[ybgnpjxu]$/,'')}).filter(Boolean)};row(M.G).forEach(function(c){g[c]=1});row(M.L).forEach(function(c){l[c]=1})}}catch(e){}
  try{var R=window.REDD,Y=R&&R.yrs&&R.yrs[ymd.slice(0,4)];if(Y){var md=ymd.slice(5);Object.keys(Y.p).forEach(function(c){(Y.p[c].e||[]).forEach(function(e){if(e[0]===md)g[c]=1})})}}catch(e){}return {g:g,l:l}}
var ROSTER=null;function roster(){if(ROSTER)return ROSTER;var r={};try{var R=window.REDD;Object.keys(R.yrs||{}).forEach(function(y){Object.keys(R.yrs[y].p||{}).forEach(function(c){r[c]=1})})}catch(e){}
  try{var M=(window.__DATA||{}).meses||{};Object.keys(M).forEach(function(k){(M[k].G+'|'+M[k].L).replace(/(?:SB|BC|B|C|S|J)\d{2,3}/g,function(c){r[c]=1})})}catch(e){}if(Object.keys(r).length)ROSTER=r;return r}
function snapAll(o,ymd){var RO=roster(),K=known(ymd),G=Object.assign({},K.g);(o.hdr||[]).forEach(function(c){G[c]=1});var L=Object.assign({},K.l);
  var snap=function(c,set){if(!c||set[c]||RO[c]||!Object.keys(set).length)return c;var best=null,bd=9,tie=false;Object.keys(set).forEach(function(k){var p1=c.replace(/\d+$/,''),p2=k.replace(/\d+$/,'');var d=lev(c,k)+(p1===p2?0:1);if(d<bd){bd=d;best=k;tie=false}else if(d===bd)tie=true});return (bd<=1||(bd===2&&!tie))&&!tie?best:c};
  var arr=function(a,set){return (a||[]).map(function(c){return snap(c,set)})};
  ['dia','noche'].forEach(function(p){(o[p].sal||[]).forEach(function(s){s.cabo=snap(s.cabo,G);s.bc=snap(s.bc,G);s.b=arr(s.b,G)});(o[p].extra||[]).forEach(function(e){e.p=arr(e.p,G)})});
  o.control=arr(o.control,G);o.convivencia=arr(o.convivencia,G);o.segunda=arr(o.segunda,G);
  if(Object.keys(L).length)['mandos','bomberos','conductor','segunda','control'].forEach(function(k){o.loc[k]=arr(o.loc[k],L)});return o}
/* ---------- exportar ---------- */
function toPng(){return new Promise(function(res){var s=svg(),img=new Image(),b=new Blob([s],{type:'image/svg+xml'}),u=URL.createObjectURL(b);img.onload=function(){var sc=2.5,c=document.createElement('canvas');c.width=img.width*sc;c.height=img.height*sc;var x=c.getContext('2d');x.scale(sc,sc);x.drawImage(img,0,0);URL.revokeObjectURL(u);c.toBlob(res,'image/png')};img.src=u})}
async function share(){var bl=await toPng(),name='reten-'+(D.fecha||'diario').replace(/\s+/g,'-')+'.png',f;
  try{f=new File([bl],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Retén diario'});return}}catch(e){if(e&&e.name==='AbortError')return}
  var a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000)}

/* ---------- vista ---------- */

/* ---------- estadísticas ---------- */
var VIEW='day',SPER='all',SW='';
function perRange(){var t=today(),y=t.slice(0,4),m=t.slice(0,7);if(SPER==='mes')return [m+'-01',m+'-31'];if(SPER==='ano')return [y+'-01-01',y+'-12-31'];if(SPER==='30'){var d=new Date();d.setDate(d.getDate()-29);return [d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),t]}return ['0000','9999']}
function statsFor(me){var R=perRange(),days=Object.keys(ST).filter(function(k){return k>=R[0]&&k<=R[1]&&ST[k]&&ST[k].dia}).sort();
  var o={days:days.length,dayIn:0,tur:{dia:0,noche:0},pos:{},dest:{},mates:{},last:[]};
  function add(t,k,p){t[k]=t[k]||{dia:0,noche:0,t:0};if(p)t[k][p]++;t[k].t++}
  days.forEach(function(k){var X=ST[k],hit=[];
    ['dia','noche'].forEach(function(p){var P=X[p]||{},inT=false;(P.sal||[]).forEach(function(s,si){var crew=[s.cabo,s.bc].concat(s.b||[]).filter(Boolean),pos='';
      if(s.cabo===me)pos='Cabo';else if(s.bc===me)pos='Conductor';else{var i=(s.b||[]).indexOf(me);if(i>=0)pos=s.k==='sal'?'B'+(i+1):s.k==='esc'?'B'+(i+5):s.k==='poli'?'Bombero polisocorro':'Bombero disponibles'}
      if(!pos)return;inT=true;add(o.pos,pos,p);add(o.dest,s.n,p);hit.push((p==='dia'?'☀ ':'☾ ')+s.n+' · '+pos);
      if(s.k==='sal'||s.k==='esc')crew.forEach(function(c){if(c!==me)o.mates[c]=(o.mates[c]||0)+1})});
      (P.extra||[]).forEach(function(e){if((e.p||[]).indexOf(me)>=0){inT=true;var n=/incidencias/i.test(e.t)?'Recogida de incidencias':'Material de comunicación';add(o.dest,n,p);hit.push((p==='dia'?'☀ ':'☾ ')+n)}});
      if(inT)o.tur[p]++});
    [['control','Control'],['convivencia','Convivencia'],['segunda','2ª actividad']].forEach(function(z){if((X[z[0]]||[]).indexOf(me)>=0){add(o.dest,z[1]);hit.push(z[1])}});
    var L=X.loc||{};if(Object.keys(L).some(function(q){return (L[q]||[]).indexOf(me)>=0})){add(o.dest,'Localizado');hit.push('Localizado')}
    if(hit.length){o.dayIn++;o.last.push([k,hit])}});
  o.last.reverse();return o}
function bars(t,order){var ks=order.filter(function(k){return t[k]}).concat(Object.keys(t).filter(function(k){return order.indexOf(k)<0}));
  if(!ks.length)return '<p class="hint">Todavía nada en este periodo.</p>';var mx=Math.max.apply(null,ks.map(function(k){return t[k].t}));
  return '<div class="stb">'+ks.map(function(k){var v=t[k],w=function(n){return (n/mx*100).toFixed(1)+'%'};
    return '<div class="stbr"><span class="stbl">'+E(k)+'</span><span class="stbt"><i class="sd" style="width:'+w(v.dia)+'"></i><i class="sn" style="width:'+w(v.noche)+'"></i><i class="so" style="width:'+w(v.t-v.dia-v.noche)+'"></i></span><b>'+v.t+'</b></div>'}).join('')+'</div>'}
function shortN(n){n=String(n||'').trim();if(!n)return '';var w=n.split(/\s+/);if(w.length<=2&&n.length<=18)return n;return w[0]+(w[1]?' '+(w[0].length+w[1].length<=14&&w.length<3?w[1]:w[1][0]+'.'):'')+(w.length>2?' '+w[2][0]+'.':'')}
var ALLK='__todos__';
function rankView(){var nm={},ppl=people();ppl.forEach(function(p){nm[p[0]]=p[1]});var per={};
  ppl.forEach(function(p){var o=statsFor(p[0]);if(!o.dayIn)return;Object.keys(o.pos).forEach(function(k){(per[k]=per[k]||[]).push([p[0],o.pos[k].t,o.pos[k].dia,o.pos[k].noche])});Object.keys(o.dest).forEach(function(k){(per['@'+k]=per['@'+k]||[]).push([p[0],o.dest[k].t,o.dest[k].dia,o.dest[k].noche])})});
  var R=perRange(),nd=Object.keys(ST).filter(function(k){return k>=R[0]&&k<=R[1]&&ST[k]&&ST[k].dia}).length;
  if(!nd)return '<section class="card"><p class="hint">No hay retenes en este periodo.</p></section>';
  var md=['#d4a017','#9ca3af','#b0703a'];
  function block(title,keys,pre){var h='<section class="card"><h3>'+title+'</h3>';keys.forEach(function(k,i){var L=(per[(pre||'')+k]||[]).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0])});if(!L.length)return;
    h+='<details class="strk"'+(i<2?' open':'')+'><summary><span>'+E(k)+'</span><small>'+L.length+' '+(L.length===1?'persona':'personas')+'</small></summary><ol class="stm">'+L.slice(0,5).map(function(r,j){return '<li><i class="md" style="background:'+(md[j]||'#64748b')+'">'+(j+1)+'</i><span class="stn"><b>'+E(r[0])+'</b> '+E(shortN(nm[r[0]]))+'</span><span class="stc">'+r[1]+'</span></li>'}).join('')+'</ol></details>'});return h+'</section>'}
  return '<section class="card"><p class="hint" style="margin:0">Ranking de todo el parque con <b>'+nd+'</b> '+(nd===1?'retén':'retenes')+' en este periodo. Pulsa cada puesto para ver los 5 que más veces han estado.</p></section>'+
   block('Quién más en cada puesto',['Cabo','Conductor','B1','B2','B3','B4','B5','B6','Bombero polisocorro','Bombero disponibles'])+
   block('Quién más en cada destino',['1ª salida','2ª salida','Escala','Polisocorro','Disponibles','Control','Convivencia','2ª actividad','Material de comunicación','Recogida de incidencias','Localizado'],'@')}
function statsView(){var h='<section class="card rtcard"><div class="sthd"><button type="button" class="ghost" id="stback">‹ Volver al retén</button></div><h2>Estadísticas del retén</h2><p class="hint">Tu historial de puestos según los retenes que hay en la app.</p>'+
  '<label class="rtme"><span>Ver a</span><select id="rtme"><option value="">— Elige tu número —</option><option value="'+ALLK+'"'+(SW===ALLK?' selected':'')+'>★ Todos (ranking)</option>'+people().map(function(p){return '<option value="'+E(p[0])+'"'+(p[0]===SW?' selected':'')+'>'+E(p[0]+(p[1]?' · '+p[1]:''))+'</option>'}).join('')+'</select></label>'+
  '<div class="stper">'+[['all','Todo'],['ano','Este año'],['mes','Este mes'],['30','30 días']].map(function(x){return '<button type="button" data-sp="'+x[0]+'"'+(SPER===x[0]?' class="on"':'')+'>'+x[1]+'</button>'}).join('')+'</div></section>';
  if(!SW)return h+'<section class="card"><p class="hint">Elige tu número arriba para ver tus estadísticas, o «Todos» para ver el ranking.</p></section>';
  if(SW===ALLK)return h+rankView()+'<p class="stnote">Solo cuenta los días que hay en la app.</p>';
  var o=statsFor(SW);
  h+='<section class="card"><div class="rtk4"><div><b>'+o.days+'</b><span>retenes en la app</span></div><div><b>'+o.dayIn+'</b><span>días que apareces</span></div><div><b>'+o.tur.dia+'</b><span>turnos de día</span></div><div><b>'+o.tur.noche+'</b><span>turnos de noche</span></div></div>'+
   '<p class="stlg"><i class="sd"></i>Día <i class="sn"></i>Noche <i class="so"></i>Sin turno</p></section>';
  h+='<section class="card"><h3>Puestos</h3>'+bars(o.pos,['Cabo','Conductor','B1','B2','B3','B4','B5','B6','Bombero polisocorro','Bombero disponibles'])+'<p class="hint">B1–B4: 1ª y 2ª salida · B5 y B6: escala.</p></section>';
  h+='<section class="card"><h3>Destinos</h3>'+bars(o.dest,['1ª salida','2ª salida','Escala','Polisocorro','Disponibles','Control','Convivencia','2ª actividad','Material de comunicación','Recogida de incidencias','Localizado'])+'</section>';
  var nm={};people().forEach(function(p){nm[p[0]]=p[1]});var mt=Object.keys(o.mates).sort(function(a,b){return o.mates[b]-o.mates[a]||a.localeCompare(b)}).slice(0,5);
  if(mt.length)h+='<section class="card"><h3>Con quién más sales</h3><p class="hint">En el mismo camión de salida o escala.</p><ol class="stm">'+mt.map(function(c,j){return '<li><i class="md" style="background:#1e3a8a">'+(j+1)+'</i><span class="stn"><b>'+E(c)+'</b> '+E(shortN(nm[c]))+'</span><span class="stc">'+o.mates[c]+' '+(o.mates[c]===1?'vez':'veces')+'</span></li>'}).join('')+'</ol></section>';
  if(o.last.length)h+='<section class="card"><h3>Tus últimos retenes</h3><div class="stl">'+o.last.slice(0,15).map(function(x){return '<button type="button" data-rtk="'+x[0]+'"><b>'+E(nice(x[0]).replace(/ de \d{4}$/,''))+'</b><span>'+x[1].map(E).join(' · ')+'</span></button>'}).join('')+'</div></section>';
  return h+'<p class="stnote">Solo cuenta los días que hay en la app. Cuantos más retenes se publiquen, más completo será el historial.</p>'}
function drawStats(){root.innerHTML=statsView();
  root.querySelector('#stback').onclick=function(){VIEW='day';draw();window.scrollTo(0,0)};
  root.querySelector('#rtme').onchange=function(e){SW=e.target.value;if(SW&&SW!==ALLK){ME=SW;try{localStorage.setItem('retenYo',ME)}catch(x){}}drawStats()};
  root.querySelectorAll('[data-sp]').forEach(function(b){b.onclick=function(){SPER=b.dataset.sp;drawStats()}});
  root.querySelectorAll('[data-rtk]').forEach(function(b){b.onclick=function(){VIEW='day';pick(b.dataset.rtk);msg='';draw();window.scrollTo(0,0)}})}
function draw(){if(!root)return;if(VIEW==='stats')return drawStats();var open=root.querySelector('details.rtrev');open=open&&open.open;
  var days=Object.keys(ST).sort(),idx=days.indexOf(sel);
  root.innerHTML='<section class="card rtcard"><div class="rth"><div><h2>Retén diario</h2><p class="hint">Elige el día. Si no está, sube la foto del tablón, repásala y compártela con el parque.</p></div></div>'+
   '<div class="rtday"><button type="button" class="rtnav" data-rtd="-1" aria-label="Día anterior">‹</button><label class="rtdate"><span>'+E(nice(sel).replace(/^./,function(c){return c.toUpperCase()}))+'</span><input type="date" id="rtdate" value="'+sel+'"></label><button type="button" class="rtnav" data-rtd="1" aria-label="Día siguiente">›</button></div>'+
   '<label class="rtme"><span>¿Quién eres?</span><select id="rtme"><option value="">— Elige tu número —</option>'+people().map(function(p){return '<option value="'+E(p[0])+'"'+(p[0]===ME?' selected':'')+'>'+E(p[0]+(p[1]?' · '+p[1]:''))+'</option>'}).join('')+'</select></label>'+
   (ME&&D?(function(w){return '<p class="rtwhere'+(w.length?'':' no')+'">'+(w.length?'<b>Este día estás en</b>'+w.map(function(x){var i=x.indexOf(':');return '<span><i>'+E(x.slice(0,i))+'</i>'+E(x.slice(i+1))+'</span>'}).join(''):'<b>'+E(ME)+'</b> no aparece en el retén de este día.')+'</p>'})(where()):'')+
   (days.length?'<div class="rtsaved"><span>Subidos:</span>'+days.slice(-6).reverse().map(function(k){return '<button type="button" data-rtk="'+k+'"'+(k===sel?' class="on"':'')+'>'+(+k.slice(8))+'/'+(+k.slice(5,7))+'</button>'}).join('')+'</div>':'')+
   '<div class="rtbtns"><label class="rtup"><input type="file" accept="image/*" id="rtfile" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Subir foto</label><button class="rtsh" id="rtshare" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/></svg>Compartir imagen</button></div><button type="button" class="rtst" id="rtstats"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>Estadísticas</button>'+
   (busy?'<p class="rtbusy">'+E(busy)+'</p>':'')+(msg?'<p class="rtmsg">'+E(msg)+'</p>':'')+'</section>'+
   (D?(D.nube&&!D.own?'<p class="rtpub">✓ Compartido con el parque'+(D.autor?' por '+E(D.autor):'')+(D.nts?' · '+E(new Date(D.nts).toLocaleString('es-ES',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})):'')+'</p>':D.pub?'<p class="rtpub">✓ Retén revisado y publicado para todos</p>':'')+(D.own?'<div class="rtshare"><p><b>Solo está en tu móvil.</b> Revisa que esté bien y compártelo para que lo vea todo el parque.</p><button type="button" id="rtnube">Compartir con el parque</button></div>':'')+'<div class="rtposter">'+svg()+'</div>'+
   '<details class="card rtrev"'+(open?' open':'')+'><summary>Revisar y corregir datos <small>si la lectura ha fallado en algo</small></summary><div class="rtform">'+form()+'<div class="rtfoot"><button type="button" class="ghost" id="rtex">Borrar este día</button></div>'+(D.raw?'<details class="rtraw"><summary>Ver lo que ha leído la foto</summary><pre>'+E(D.raw)+'</pre></details>':'')+'<p class="rtver">Lector de fotos v4 · retenes publicados</p></div></details>'
   :'<section class="card rtnone"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="14" width="44" height="40" rx="6" fill="#eef1f7" stroke="#94a3b8" stroke-width="2"/><path d="M10 24h44" stroke="#94a3b8" stroke-width="2"/><path d="M22 9v9M42 9v9" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><path d="M26 34l12 12M38 34L26 46" stroke="#e0362c" stroke-width="3.5" stroke-linecap="round"/></svg><div><b>Ese día no se subió la foto del retén</b><p>No hay retén guardado para el '+E(nice(sel))+'. Si tienes la foto del tablón, pulsa «Subir foto».</p></div></section>');
  var f=root.querySelector('#rtfile');f.onchange=function(){if(f.files&&f.files[0])readPhoto(f.files[0])};
  var sh=root.querySelector('#rtshare');sh.disabled=!D;sh.onclick=share;
  var bn=root.querySelector('#rtnube');if(bn)bn.onclick=nubePub;
  var bx=root.querySelector('#rtex');if(bx)bx.onclick=delDay;root.querySelector('#rtstats').onclick=function(){VIEW='stats';SW=SW||ME;draw();window.scrollTo(0,0)};
  root.querySelector('#rtme').onchange=function(e){ME=e.target.value;try{localStorage.setItem('retenYo',ME)}catch(x){}draw()};
  root.querySelector('#rtdate').onchange=function(e){if(e.target.value){pick(e.target.value);msg='';draw()}};
  root.querySelectorAll('[data-rtd]').forEach(function(b){b.onclick=function(){var p=sel.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]+(+b.dataset.rtd));pick(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));msg='';draw()}});
  root.querySelectorAll('[data-rtk]').forEach(function(b){b.onclick=function(){pick(b.dataset.rtk);msg='';draw()}});
  if(!D)return;
  root.querySelector('.rtform').addEventListener('change',function(e){var p=e.target.dataset.rtp;if(!p)return;setPath(p,e.target.value);D.own=true;delete D.pub;delete D.nube;save();if(!root.querySelector('#rtnube')){var op=root.querySelector('.rtpub');if(op)op.remove();var po0=root.querySelector('.rtposter');if(po0){po0.insertAdjacentHTML('beforebegin','<div class="rtshare"><p><b>Solo está en tu móvil.</b> Revisa que esté bien y compártelo para que lo vea todo el parque.</p><button type="button" id="rtnube">Compartir con el parque</button></div>');root.querySelector('#rtnube').onclick=nubePub}}var po=root.querySelector('.rtposter');po.innerHTML=svg();var fm=root.querySelector('.rtform');var sy=window.scrollY;fm.innerHTML=form()+'<div class="rtfoot"><button type="button" class="ghost" id="rtex">Borrar este día</button></div>';fm.querySelector('#rtex').onclick=delDay;window.scrollTo(0,sy)})}
var delArm=false;function delDay(e){if(!delArm){delArm=true;e.target.textContent='Pulsa otra vez para borrar';setTimeout(function(){delArm=false;var b=root&&root.querySelector('#rtex');if(b)b.textContent='Borrar este día'},3000);return}delArm=false;delete ST[sel];D=null;try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(x){}pubMerge();pick(sel);msg=D?'Se ha vuelto a poner el retén publicado de este día.':'';draw()}
function clean(d){var c=JSON.parse(JSON.stringify(d));['own','pub','nube','autor','nts','raw'].forEach(function(k){delete c[k]});return c}
async function nubePub(){if(!window.NUBE)return;if(!ME){msg='Elige arriba «¿Quién eres?» para que conste quién lo comparte.';draw();var s0=root.querySelector('#rtme');if(s0)s0.focus();return}
  var k=sel,d=D;busy='Compartiendo con el parque…';draw();
  try{var t=await NUBE.rtGuardar(k,clean(d),ME);d.own=false;delete d.pub;d.nube=true;d.autor=ME;d.nts=t;ST[k]=d;if(sel===k)D=d;try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}busy='';msg='Compartido ✓ Ya lo ve todo el parque.'}
  catch(e){busy='';msg=navigator.onLine?'No se pudo compartir: '+(e.message||e):'Sin conexión. Se queda en tu móvil; vuelve a pulsar «Compartir» cuando tengas internet.'}draw()}
async function nubeLoad(){if(!window.NUBE)return;try{var d0=new Date();d0.setDate(d0.getDate()-180);var d1=new Date();d1.setDate(d1.getDate()+3);var f=function(x){return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
  var L=await NUBE.rtListar(f(d0),f(d1))||[],ch=false;L.forEach(function(r){var l=ST[r.fecha];if(l&&l.own)return;if(l&&l.nube&&l.nts===r.actualizado)return;var c=r.datos||{};c.nube=true;c.autor=r.autor;c.nts=r.actualizado;ST[r.fecha]=c;ch=true});
  if(ch){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}pick(sel);if(root&&VIEW!=='stats')draw()}}catch(e){}}
var PUBD=false;function pubMerge(){var X=window.__DATA||{},P=X.retenes||{};if(!P['2026-12-08']&&X.retenEx)P['2026-12-08']=X.retenEx;var ch=false;Object.keys(P).forEach(function(k){var l=ST[k];if(!l||(!l.own&&!l.nube)){var c=JSON.parse(JSON.stringify(P[k]));c.pub=true;if(!l||JSON.stringify(l)!==JSON.stringify(c)){ST[k]=c;ch=true}}});if(ch){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}return P}
window.RETEN={mount:function(el){root=el;if(window.__DATA){pubMerge();PUBD=true}pick(sel);draw();nubeLoad()}};
})();
(function(){var r=document.getElementById('retenRoot');if(r&&window.RETEN)window.RETEN.mount(r)})();
