/* Retén diario: lee la foto del tablón (OCR en el móvil) y dibuja la alineación de día y de noche. */
(function(){
// Lectura del retén diario a partir de dos pasadas de OCR (texto normal y solo códigos)
function normCodes(str){
  // Saca códigos tipo C05, B613, BC308, S04, SB01 de un texto con errores típicos de OCR
  var s=String(str).toUpperCase().replace(/[ÓÒ]/g,'O').replace(/\$/g,'S');
  var out=[],re=/(BC|SB|B|C|S|J)[\s.]?([0-9OSIL|]{2,3})(?![0-9])/g,m;
  var fix=function(d){return d.replace(/O/g,'0').replace(/S/g,'5').replace(/[IL|]/g,'1')};
  while((m=re.exec(s))){var p=m[1],d=fix(m[2]);var need=(p==='BC'||p==='B')?3:2;
    if(d.length===need)out.push(p+d);else if(d.length>need)out.push(p+d.slice(0,need));}
  return out;
}
function codesIn(words,y0,y1){ // palabras con código entre dos alturas, con su x
  var o=[];words.forEach(function(w){if(w.y<y0||w.y>=y1)return;var cs=normCodes(w.t);
    var n=cs.length;cs.forEach(function(c,i){o.push({c:c,x:w.x0+(w.x1-w.x0)*(i+.5)/n})})});
  o.sort(function(a,b){return a.x-b.x});var seen={},r=[];o.forEach(function(q){if(!seen[q.c]){seen[q.c]=1;r.push(q)}});return r}
function lines(words){var ws=words.slice().sort(function(a,b){return a.y-b.y}),rows=[];
  ws.forEach(function(w){var r=rows.find(function(r){return Math.abs(r.y-w.y)<Math.max(12,(w.y1-w.y0)*.6)});if(r)r.w.push(w);else rows.push({y:w.y,w:[w]})});
  rows.forEach(function(r){r.w.sort(function(a,b){return a.x0-b.x0});r.t=r.w.map(function(w){return w.t}).join(' ')});return rows}
function find(rows,re,after){var r=rows.find(function(r){return re.test(r.t)&&(!after||r.y>after)});return r?r.y:null}
function parseReten(A,B,W){
  var R=lines(A),all=A.concat(B);
  var d08=find(R,/DESTINOS\s*0?8/i),d20=find(R,/DESTINOS\s*2/i),inc=find(R,/INCIDENCIAS/i),ent=find(R,/ENTREGA/i),rinc=find(R,/RECOGIDA\s+DE\s+INC/i),rmat=find(R,/RECOGIDA\s+DE\s+MAT/i,d20||0),loc=find(R,/LOCALIZAD|MANDOS:/i),cart=find(R,/Cartagena/i);
  var ok=!!(inc&&ent&&d20&&rmat);
  var o={fecha:'',jefe:'',dia:{inc:'',sal:[]},noche:{inc:'',sal:[]},control:[],convivencia:[],segunda:[],loc:{mandos:[],bomberos:[],conductor:[],segunda:[]},ok:ok};
  var t=R.map(function(r){return r.t}).join('\n');
  var mf=/a\s+(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/i.exec(t);if(mf)o.fecha=mf[1].padStart(2,'0')+' de '+mf[2].toLowerCase()+' de '+mf[3];
  var mj=/\(\s*([S5$]\s?[0-9O]{2})\s*\)/.exec(t);if(mj)o.jefe=normCodes(mj[1].replace(/^5/,'S'))[0]||'';
  var mi=/INCIDENCIAS:?\s*(.*)/i.exec(R.find(function(r){return r.y===inc})?R.find(function(r){return r.y===inc}).t:'');if(mi)o.dia.inc=mi[1].replace(/[|_—]+/g,' ').trim();
  if(!ok)return o;
  var bc=W*.83;
  function band(y0,y1,i){var h=(y1-y0)/6,c=y0+h*(i+1);return codesIn(all,c-h*.5,c+h*.5)}
  var ex=function(y,g){return codesIn(all,y-g*.35,y+g*.35).map(function(q){return q.c})};
  function split(cs,kind){var r={cabo:'',b:[],bc:''};cs=cs.slice();
    if(cs.length&&cs[cs.length-1].x>bc){r.bc=cs.pop().c}
    cs.forEach(function(q){if(!r.cabo&&/^C\d/.test(q.c)&&kind!=='poli')r.cabo=q.c;else if(/^B\d{3}$/.test(q.c)&&r.b.indexOf(q.c)<0)r.b.push(q.c)});
    var mx=kind==='sal'?4:kind==='esc'?2:6;r.b=r.b.slice(0,mx);
    return r}
  function panel(y0,y1){var n=['1ª salida','2ª salida','Escala','Polisocorro','Disponibles'],k=['sal','sal','esc','poli','disp'];
    return n.map(function(nm,i){var s=split(band(y0,y1,i),k[i]);s.n=nm;s.k=k[i];return s})}
  o.dia.sal=panel(inc,ent);
  var incN=d20+(inc-(d08||inc-67));o.noche.sal=panel(incN,rmat);
  var gap=(ent-inc)/6;
  o.dia.ent=ex(ent,gap);
  if(rinc)o.dia.rinc=ex(rinc,gap);
  o.noche.rmat=ex(rmat,gap);
  var ctl=rmat+gap*1.55,con=rmat+gap*2.6;
  o.control=codesIn(all,ctl-gap*.5,ctl+gap*.5).map(function(q){return q.c});
  o.convivencia=codesIn(all,con-gap*.5,con+gap*.5).filter(function(q){return q.x>W*.6}).map(function(q){return q.c});
  R.forEach(function(r){if(r.y<rmat)return;var u=r.t.toUpperCase();
    var g=function(lab){var m=new RegExp(lab+'\\s*:?(.*?)(?:MANDOS|BOMBEROS|CONDUCTOR|2.?\\s*ACTIVIDAD|$)','i').exec(u);return m?normCodes(m[1]):[]};
    if(/MANDOS:/.test(u)){o.loc.mandos=g('MANDOS:');o.loc.bomberos=g('BOMBEROS:')}
    if(/CONDUCTOR:/.test(u)){o.loc.conductor=g('CONDUCTOR:');o.loc.segunda=g('ACTIVIDAD:')}});
  o.loc.mandos=o.loc.mandos.map(function(c){return c.replace(/^5(\d\d)$/,'S$1')});
  return o}


var EX={fecha:'08 de diciembre de 2026',jefe:'S04',
 dia:{inc:'B515 x B614 de 8:00 a 16:00',sal:[
  {k:'sal',n:'1ª salida',cabo:'C05',b:['B613','B619','B310','B618'],bc:'BC308'},
  {k:'sal',n:'2ª salida',cabo:'C10',b:['B614','B623','B511','B624'],bc:'BC303'},
  {k:'esc',n:'Escala',cabo:'C10',b:['B318','B321'],bc:'B616',nota:'Incendio en vivienda'},
  {k:'poli',n:'Polisocorro',cabo:'',b:['B311'],bc:'B616'},
  {k:'disp',n:'Disponibles',cabo:'C10',b:['B623','B511'],bc:'BC303'}],
  extra:[{t:'Entrega de material de comunicación e iluminación',p:['C05','B221']},{t:'Recogida de incidencias de revisión',p:['C10']}]},
 noche:{inc:'',sal:[
  {k:'sal',n:'1ª salida',cabo:'C10',b:['B614','B623','B511','B624'],bc:'B616'},
  {k:'sal',n:'2ª salida',cabo:'C05',b:['B613','B619','B310','B618'],bc:'BC308'},
  {k:'esc',n:'Escala',cabo:'C05',b:['B311','B321'],bc:'BC303',nota:'Incendio en vivienda'},
  {k:'poli',n:'Polisocorro',cabo:'',b:['B318'],bc:'BC303'},
  {k:'disp',n:'Disponibles',cabo:'C05',b:['B619','B310'],bc:'BC308'}],
  extra:[{t:'Recogida de material de comunicación e iluminación',p:['B310','C05']}]},
 control:['B221','B306'],segunda:[],convivencia:['B311'],
 loc:{mandos:['S03','B206'],bomberos:['B601','B602','B620','B222'],conductor:['BC422'],segunda:['B319']}};
var MESN=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function ymdOf(f){var m=/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/i.exec(f||'');if(!m)return '';var i=MESN.indexOf(m[2].toLowerCase().replace('setiembre','septiembre'));return i<0?'':m[3]+'-'+String(i+1).padStart(2,'0')+'-'+m[1].padStart(2,'0')}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function nice(k){var p=k.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]);return ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()]+' '+(+p[2])+' de '+MESN[+p[1]-1]+' de '+p[0]}
var ME='';try{ME=localStorage.getItem('retenYo')||''}catch(e){}
var KEY='retenDias',ST={},sel=today(),D=null,busy='',msg='',root=null;
try{ST=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){ST={}}
try{var old=JSON.parse(localStorage.getItem('retenDiario')||'null');if(old&&old.dia){var ko=ymdOf(old.fecha);if(ko&&!ST[ko])ST[ko]=old;localStorage.removeItem('retenDiario')}}catch(e){}
if(!ST['2026-12-08'])ST['2026-12-08']=JSON.parse(JSON.stringify(EX));
function pick(k){sel=k;D=ST[k]||null}
pick(sel);
function save(){if(D)ST[sel]=D;try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fromParse(o){var ex=function(p){return {inc:p.inc||'',sal:p.sal.map(function(s){var r={k:s.k,n:s.n,cabo:s.cabo||'',b:s.b||[],bc:s.bc||''};if(s.k==='esc')r.nota='Incendio en vivienda';return r})}};
  var d=ex(o.dia),n=ex(o.noche);
  d.extra=[{t:'Entrega de material de comunicación e iluminación',p:o.dia.ent||[]},{t:'Recogida de incidencias de revisión',p:o.dia.rinc||[]}];
  n.extra=[{t:'Recogida de material de comunicación e iluminación',p:o.noche.rmat||[]}];
  return {fecha:o.fecha||'',jefe:o.jefe||'',dia:d,noche:n,control:o.control||[],segunda:o.segunda||[],convivencia:o.convivencia||[],loc:o.loc}}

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
  if(P.inc){g+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="26" rx="13" fill="'+(dark?'#f59e0b':'#fff7d6')+'" fill-opacity="'+(dark?.25:1)+'"/>'+T(x+14,y+17,'Incidencias: '+P.inc,{a:'start',s:11,w:700,c:dark?'#fde68a':'#92400e'});y+=34}
  var S=P.sal||[],pw=(w-10)/2;
  g+=pitch(x,y,pw,252,S[0]||{n:'1ª salida'},th)+pitch(x+pw+10,y,pw,252,S[1]||{n:'2ª salida'},th);y+=262;
  g+=strip(x,y,w,S[2]||{n:'Escala'},th,'esc');y+=104;
  g+=strip(x,y,w,S[3]||{n:'Polisocorro'},th,'poli');y+=104;
  g+=strip(x,y,w,S[4]||{n:'Disponibles'},th,'sal');y+=104;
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
  var L=D.loc||{};g+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="104" rx="12" fill="#fff"/>'+icon('tel',x+22,y+26)+T(x+44,y+22,'LOCALIZADOS',{a:'start',s:12,w:800,ls:.6});
  [['Mandos',L.mandos],['Bomberos',L.bomberos],['Conductor',L.conductor],['2ª actividad',L.segunda]].forEach(function(r,i){g+=T(x+44,y+42+i*16,r[0]+':',{a:'start',s:11,w:600,c:'#64748b'})+listT(x+124,y+42+i*16,r[1],12,'#0f172a')});
  y+=118;g+=T(W/2,y,'Solo informativo · sin carácter oficial',{s:10,w:600,c:'#64748b'});y+=14;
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
    field('loc.mandos','Localizados · mandos',L2(D.loc.mandos))+field('loc.bomberos','Localizados · bomberos',L2(D.loc.bomberos))+field('loc.conductor','Localizados · conductor',L2(D.loc.conductor))+field('loc.segunda','Localizados · 2ª actividad',L2(D.loc.segunda));
  return h}
function setPath(p,v){var k=p.split('.'),o=D;for(var i=0;i<k.length-1;i++)o=o[k[i]];var last=k[k.length-1],list=Array.isArray(o[last])||last==='b'||last==='p'||p==='control'||p==='convivencia'||p==='segunda'||p.indexOf('loc.')===0;
  if(last==='cabo'||last==='bc'||last==='jefe')o[last]=P2(v)[0]||v.toUpperCase().trim();else if(list)o[last]=P2(v);else o[last]=v}

/* ---------- OCR ---------- */
function loadTess(){return new Promise(function(res,rej){if(window.Tesseract)return res(window.Tesseract);var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=function(){res(window.Tesseract)};s.onerror=function(){rej(new Error('No se pudo cargar el lector de texto. Comprueba la conexión.'))};document.head.appendChild(s)})}
function prep(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var sc=Math.min(1,2400/Math.max(im.width,im.height)),w=Math.round(im.width*sc),h=Math.round(im.height*sc),c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.drawImage(im,0,0,w,h);URL.revokeObjectURL(u);
   var d=x.getImageData(0,0,w,h),p=d.data,hist=new Array(256).fill(0);for(var i=0;i<p.length;i+=4){var v=Math.round(.299*p[i]+.587*p[i+1]+.114*p[i+2]);p[i]=v;hist[v]++}
   var tot=w*h,a=0,lo=0,hi=255;for(lo=0;lo<255&&(a+=hist[lo])<tot*.02;lo++);a=0;for(hi=255;hi>0&&(a+=hist[hi])<tot*.02;hi--);var k=255/Math.max(1,hi-lo);
   for(i=0;i<p.length;i+=4){var g=Math.max(0,Math.min(255,(p[i]-lo)*k));p[i]=p[i+1]=p[i+2]=g;p[i+3]=255}x.putImageData(d,0,0);var gray=c.toDataURL('image/png');
   for(i=0;i<p.length;i+=4){var b=p[i]>140?255:0;p[i]=p[i+1]=p[i+2]=b}x.putImageData(d,0,0);res({gray:gray,bw:c.toDataURL('image/png'),w:w})};im.onerror=function(){rej(new Error('No se pudo abrir la imagen.'))};im.src=u})}
async function readPhoto(file){var sel0=sel;busy='Preparando la foto…';msg='';draw();
  try{var im=await prep(file);busy='Cargando el lector (la primera vez tarda un poco)…';draw();var Ts=await loadTess();
   var w=await Ts.createWorker('spa',1,{langPath:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa@1.0.0/4.0.0_best_int',logger:function(m){if(m.status==='recognizing text'){busy='Leyendo la foto… '+Math.round(m.progress*100)+' %';var b=root&&root.querySelector('.rtbusy');if(b)b.textContent=busy}}});
   var map=function(d){return d.words.map(function(x){return {t:x.text,x0:x.bbox.x0,x1:x.bbox.x1,y0:x.bbox.y0,y1:x.bbox.y1,y:(x.bbox.y0+x.bbox.y1)/2}})};
   await w.setParameters({tessedit_pageseg_mode:'11'});var A=map((await w.recognize(im.bw)).data);
   busy='Buscando los códigos…';draw();await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'BCSJ0123456789'});var B=map((await w.recognize(im.gray)).data);await w.terminate();
   var o=parseReten(A,B,im.w);if(!o.ok){busy='';msg='No he podido encontrar las tablas en la foto. Prueba con una foto más recta y de frente, o corrige los datos a mano abajo.';draw();return}
   var nd=fromParse(o),k=ymdOf(nd.fecha)||sel;if(!nd.fecha)nd.fecha=nice(k).replace(/^\S+ /,'');ST[k]=nd;pick(k);save();busy='';msg=(k!==sel0?'La foto es del '+nice(k)+', así que la he guardado en ese día. ':'')+'Foto leída. Revisa los campos marcados en amarillo: la lectura automática puede fallar en algún código.';draw();var d=root.querySelector('details.rtrev');if(d)d.open=true}
  catch(e){busy='';msg=e.message||'Error al leer la foto.';draw()}}

/* ---------- exportar ---------- */
function toPng(){return new Promise(function(res){var s=svg(),img=new Image(),b=new Blob([s],{type:'image/svg+xml'}),u=URL.createObjectURL(b);img.onload=function(){var sc=2.5,c=document.createElement('canvas');c.width=img.width*sc;c.height=img.height*sc;var x=c.getContext('2d');x.scale(sc,sc);x.drawImage(img,0,0);URL.revokeObjectURL(u);c.toBlob(res,'image/png')};img.src=u})}
async function share(){var bl=await toPng(),name='reten-'+(D.fecha||'diario').replace(/\s+/g,'-')+'.png',f;
  try{f=new File([bl],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Retén diario'});return}}catch(e){if(e&&e.name==='AbortError')return}
  var a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000)}

/* ---------- vista ---------- */
function draw(){if(!root)return;var open=root.querySelector('details.rtrev');open=open&&open.open;
  var days=Object.keys(ST).sort(),idx=days.indexOf(sel);
  root.innerHTML='<section class="card rtcard"><div class="rth"><div><h2>Retén diario</h2><p class="hint">Elige el día. Si no está, sube la foto del tablón.</p></div></div>'+
   '<div class="rtday"><button type="button" class="rtnav" data-rtd="-1" aria-label="Día anterior">‹</button><label class="rtdate"><span>'+E(nice(sel).replace(/^./,function(c){return c.toUpperCase()}))+'</span><input type="date" id="rtdate" value="'+sel+'"></label><button type="button" class="rtnav" data-rtd="1" aria-label="Día siguiente">›</button></div>'+
   '<label class="rtme"><span>¿Quién eres?</span><select id="rtme"><option value="">— Elige tu número —</option>'+people().map(function(p){return '<option value="'+E(p[0])+'"'+(p[0]===ME?' selected':'')+'>'+E(p[0]+(p[1]?' · '+p[1]:''))+'</option>'}).join('')+'</select></label>'+
   (ME&&D?(function(w){return '<p class="rtwhere'+(w.length?'':' no')+'">'+(w.length?'<b>Este día estás en</b>'+w.map(function(x){var i=x.indexOf(':');return '<span><i>'+E(x.slice(0,i))+'</i>'+E(x.slice(i+1))+'</span>'}).join(''):'<b>'+E(ME)+'</b> no aparece en el retén de este día.')+'</p>'})(where()):'')+
   (days.length?'<div class="rtsaved"><span>Subidos:</span>'+days.slice(-6).reverse().map(function(k){return '<button type="button" data-rtk="'+k+'"'+(k===sel?' class="on"':'')+'>'+(+k.slice(8))+'/'+(+k.slice(5,7))+'</button>'}).join('')+'</div>':'')+
   '<div class="rtbtns"><label class="rtup"><input type="file" accept="image/*" id="rtfile" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Subir foto</label><button class="rtsh" id="rtshare" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/></svg>Compartir imagen</button></div>'+
   (busy?'<p class="rtbusy">'+E(busy)+'</p>':'')+(msg?'<p class="rtmsg">'+E(msg)+'</p>':'')+'</section>'+
   (D?'<div class="rtposter">'+svg()+'</div>'+
   '<details class="card rtrev"'+(open?' open':'')+'><summary>Revisar y corregir datos <small>si la lectura ha fallado en algo</small></summary><div class="rtform">'+form()+'<div class="rtfoot"><button type="button" class="ghost" id="rtex">Borrar este día</button></div></div></details>'
   :'<section class="card rtnone"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="14" width="44" height="40" rx="6" fill="#eef1f7" stroke="#94a3b8" stroke-width="2"/><path d="M10 24h44" stroke="#94a3b8" stroke-width="2"/><path d="M22 9v9M42 9v9" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><path d="M26 34l12 12M38 34L26 46" stroke="#e0362c" stroke-width="3.5" stroke-linecap="round"/></svg><div><b>Ese día no se subió la foto del retén</b><p>No hay retén guardado para el '+E(nice(sel))+'. Si tienes la foto del tablón, pulsa «Subir foto».</p></div></section>');
  var f=root.querySelector('#rtfile');f.onchange=function(){if(f.files&&f.files[0])readPhoto(f.files[0])};
  var sh=root.querySelector('#rtshare');sh.disabled=!D;sh.onclick=share;
  var bx=root.querySelector('#rtex');if(bx)bx.onclick=delDay;
  root.querySelector('#rtme').onchange=function(e){ME=e.target.value;try{localStorage.setItem('retenYo',ME)}catch(x){}draw()};
  root.querySelector('#rtdate').onchange=function(e){if(e.target.value){pick(e.target.value);msg='';draw()}};
  root.querySelectorAll('[data-rtd]').forEach(function(b){b.onclick=function(){var p=sel.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]+(+b.dataset.rtd));pick(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));msg='';draw()}});
  root.querySelectorAll('[data-rtk]').forEach(function(b){b.onclick=function(){pick(b.dataset.rtk);msg='';draw()}});
  if(!D)return;
  root.querySelector('.rtform').addEventListener('change',function(e){var p=e.target.dataset.rtp;if(!p)return;setPath(p,e.target.value);save();var po=root.querySelector('.rtposter');po.innerHTML=svg();var fm=root.querySelector('.rtform');var sy=window.scrollY;fm.innerHTML=form()+'<div class="rtfoot"><button type="button" class="ghost" id="rtex">Borrar este día</button></div>';fm.querySelector('#rtex').onclick=delDay;window.scrollTo(0,sy)})}
var delArm=false;function delDay(e){if(!delArm){delArm=true;e.target.textContent='Pulsa otra vez para borrar';setTimeout(function(){delArm=false;var b=root&&root.querySelector('#rtex');if(b)b.textContent='Borrar este día'},3000);return}delArm=false;delete ST[sel];D=null;try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(x){}msg='';draw()}
window.RETEN={mount:function(el){root=el;draw()}};
})();
(function(){var r=document.getElementById('retenRoot');if(r&&window.RETEN)window.RETEN.mount(r)})();
