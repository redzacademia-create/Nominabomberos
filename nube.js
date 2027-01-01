/* Nube del parque (Supabase): revisiones compartidas. Solo entra quien sabe la clave de la app. */
(function(){
const URL='https://xvuutwjviobicnuavsnt.supabase.co',KEY='sb_publishable_XMwqWLzrk3aOyBzbskC-gg_19utwVnS',PK='nube_pendientes';
const norm=p=>String(p||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,'');
const clave=()=>{try{return norm(localStorage.getItem('appClave'))}catch(e){return ''}};
const lsG=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},lsS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
async function rpc(fn,args){const r=await fetch(URL+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(Object.assign({clave:clave()},args))});
 const t=await r.text();if(!r.ok){let m=t;try{m=JSON.parse(t).message||t}catch(e){}throw new Error(m)}return t?JSON.parse(t):null}
let busy=false;
async function flush(){if(busy||!navigator.onLine)return;const q=lsG(PK,[]);if(!q.length)return;busy=true;
 try{while(q.length){await rpc('rv_guardar',{r:q[0]});q.shift();lsS(PK,q)}}catch(e){}finally{busy=false}}
function guardar(rec){const q=lsG(PK,[]).filter(x=>!(x.id===rec.id&&x.vehiculo===rec.vehiculo));q.push(rec);lsS(PK,q);return flush().then(()=>!lsG(PK,[]).some(x=>x.id===rec.id&&x.vehiculo===rec.vehiculo))}
const listar=(veh,desde,hasta)=>rpc('rv_listar',{veh:veh||null,desde:desde||null,hasta:hasta||null});
addEventListener('online',flush);setTimeout(flush,1500);

/* Calendario de revisiones de un vehículo */
const MES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const p2=n=>String(n).padStart(2,'0');
const css=`.ncal{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;margin-top:12px}
.ncal h2{font-size:22px;margin:0}.ncal .lead{margin:4px 0 0;color:var(--mut);font-size:14px}
.ncal .nav{display:flex;align-items:center;justify-content:space-between;margin:10px 0 6px}
.ncal .nav b{font:700 18px "Barlow Condensed",Barlow,sans-serif}.ncal .nav button{border:1px solid var(--line);background:var(--card2);border-radius:10px;width:40px;height:36px;font-size:18px}
.ncal .g{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.ncal .dw{font-size:11px;font-weight:700;color:var(--mut);text-align:center}
.ncal .d{position:relative;aspect-ratio:1;border:1px solid var(--line);border-radius:10px;background:var(--card2);font-weight:700;font-size:14px;display:grid;place-items:center;padding:0}
.ncal .d.e{visibility:hidden}.ncal .d.sel{box-shadow:0 0 0 3px #1d2433}.ncal .dh{font:700 17px "Barlow Condensed",Barlow,sans-serif;margin:14px 0 0;scroll-margin-top:70px}.ncal .d.hoy{outline:2px solid #d7261e;outline-offset:-2px}
.ncal .d.ok{background:#1f9d55;border-color:#1f9d55;color:#fff}.ncal .d.ko{background:#ffc400;border-color:#e0a100;color:#1a1500}.ncal .d.pa{background:light-dark(#dbeee2,#1c3a28);border-color:#1f9d55}
.ncal .d i{position:absolute;right:3px;top:1px;font-style:normal;font-size:10px;font-weight:800}
.ncal .st{margin-top:8px;font-size:13px;color:var(--mut)}.ncal .st.err{color:#b3261e}
.ncal .lg{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font-size:12px;color:var(--mut)}.ncal .lg span:before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px;background:var(--c)}
.ncal .day{margin-top:10px;display:grid;gap:6px}.ncal .it{border:1px solid var(--line);background:var(--card2);border-radius:12px;padding:10px 12px;font-size:14.5px}
.ncal .it b{font-weight:800}.ncal .it small{color:var(--mut)}.ncal .it pre{white-space:pre-wrap;font:13.5px/1.4 Barlow,sans-serif;margin:8px 0 0}
.ncal .it button{border:0;background:none;color:#d7261e;font-weight:700;padding:4px 0;font-size:13.5px}`;
function calendario(el,veh,nombre){if(!document.getElementById('ncalcss')){const s=document.createElement('style');s.id='ncalcss';s.textContent=css;document.head.appendChild(s)}
 const now=new Date();let y=now.getFullYear(),m=now.getMonth(),data=[],sel=null,state='';
 const hoy=now.getFullYear()+'-'+p2(now.getMonth()+1)+'-'+p2(now.getDate());
 async function load(){state='Cargando…';draw();const d0=y+'-'+p2(m+1)+'-01',d1=y+'-'+p2(m+1)+'-'+p2(new Date(y,m+1,0).getDate());
  try{await flush();data=await listar(veh,d0,d1)||[];state=''}catch(e){data=[];state=navigator.onLine?'No se pudo cargar: '+e.message:'Sin conexión: el calendario necesita internet.'}draw()}
 function draw(){const by={};data.forEach(r=>{(by[r.fecha]=by[r.fecha]||[]).push(r)});
  const first=(new Date(y,m,1).getDay()+6)%7,nd=new Date(y,m+1,0).getDate();let g='';['L','M','X','J','V','S','D'].forEach(w=>g+='<span class="dw">'+w+'</span>');
  for(let i=0;i<first;i++)g+='<span class="d e"></span>';
  for(let d=1;d<=nd;d++){const k=y+'-'+p2(m+1)+'-'+p2(d),rs=by[k]||[];let c='';if(rs.length){const full=rs.some(r=>r.ok+r.ko>=r.total&&r.total>0),ko=rs.some(r=>r.ko>0);c=ko?' ko':full?' ok':' pa'}
   g+='<button class="d'+c+(k===hoy?' hoy':'')+'" data-nd="'+k+'" aria-label="'+d+' de '+MES[m]+(rs.length?': '+rs.map(r=>r.bombero||'sin nombre').join(', '):'')+'">'+d+(rs.length>1?'<i>'+rs.length+'</i>':'')+'</button>'}
  let day='';if(sel&&by[sel]){day='<div class="day">'+by[sel].map(r=>'<div class="it"><b>'+esc(r.bombero||'Sin nombre')+'</b> <small>· '+new Date(r.actualizado).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})+' · '+r.ok+'/'+r.total+' correctos'+(r.ko?' · ⚠ '+r.ko+' incidencias':'')+'</small><br><button data-nv="'+esc(r.id)+'">Ver resumen</button><pre hidden>'+esc(r.resumen)+'</pre></div>').join('')+'</div>'}
  else if(sel)day='<div class="day"><div class="it"><small>'+sel.split('-').reverse().join('/')+': nadie revisó '+esc(nombre)+' ese día.</small></div></div>';
  const nrev=Object.keys(by).length;
  el.innerHTML='<div class="ncal"><h2>Calendario de revisiones</h2><p class="lead">Lo ve todo el parque: quién revisó '+esc(nombre)+' cada día. Toca un día para ver el detalle.</p><div class="nav"><button data-nm="-1" aria-label="Mes anterior">‹</button><b>'+MES[m]+' '+y+'</b><button data-nm="1" aria-label="Mes siguiente">›</button></div><div class="g">'+g+'</div><div class="lg"><span style="--c:#1f9d55">Completa</span><span style="--c:#ffc400">Con incidencias</span><span style="--c:light-dark(#dbeee2,#1c3a28)">A medias</span></div><p class="st'+(state&&state!=='Cargando…'?' err':'')+'">'+(state||(nrev?nrev+(nrev===1?' día revisado':' días revisados')+' este mes':'Sin revisiones guardadas este mes'))+'</p>'+day+'</div>'}
 el.addEventListener('click',e=>{const nm=e.target.closest('[data-nm]');if(nm){m+=+nm.dataset.nm;if(m<0){m=11;y--}if(m>11){m=0;y++}sel=null;load();return}
  const d=e.target.closest('[data-nd]');if(d){sel=sel===d.dataset.nd?null:d.dataset.nd;draw();return}
  const v=e.target.closest('[data-nv]');if(v){const pre=v.nextElementSibling;pre.hidden=!pre.hidden;v.textContent=pre.hidden?'Ver resumen':'Ocultar resumen'}});
 load();return{reload:load}}

/* Calendario general: un día concreto y quién revisó cada vehículo */
function calendarioDia(el,vehs){if(!document.getElementById('ncalcss')){const s=document.createElement('style');s.id='ncalcss';s.textContent=css;document.head.appendChild(s)}
 const now=new Date();let y=now.getFullYear(),m=now.getMonth(),data=[],state='';
 const hoy=now.getFullYear()+'-'+p2(now.getMonth()+1)+'-'+p2(now.getDate());let sel=hoy;
 const nom={};vehs.forEach(v=>nom[v[0]]=v[1]);
 async function load(){state='Cargando…';draw();const d0=y+'-'+p2(m+1)+'-01',d1=y+'-'+p2(m+1)+'-'+p2(new Date(y,m+1,0).getDate());
  try{await flush();data=await listar(null,d0,d1)||[];state=''}catch(e){data=[];state=navigator.onLine?'No se pudo cargar: '+e.message:'Sin conexión: el calendario necesita internet.'}draw()}
 function draw(){const by={};data.forEach(r=>{(by[r.fecha]=by[r.fecha]||[]).push(r)});
  const first=(new Date(y,m,1).getDay()+6)%7,nd=new Date(y,m+1,0).getDate();let g='';['L','M','X','J','V','S','D'].forEach(w=>g+='<span class="dw">'+w+'</span>');
  for(let i=0;i<first;i++)g+='<span class="d e"></span>';
  for(let d=1;d<=nd;d++){const k=y+'-'+p2(m+1)+'-'+p2(d),rs=by[k]||[],nv=new Set(rs.map(r=>r.vehiculo)).size,ko=rs.some(r=>r.ko>0);
   g+='<button class="d'+(nv?(ko?' ko':' ok'):'')+(k===hoy?' hoy':'')+(k===sel?' sel':'')+'" data-nd="'+k+'" aria-label="'+d+' de '+MES[m]+': '+nv+' vehículos revisados">'+d+(nv?'<i>'+nv+'</i>':'')+'</button>'}
  let day='';if(sel&&sel.slice(0,7)===y+'-'+p2(m+1)){const rs=by[sel]||[],gv={};rs.forEach(r=>{(gv[r.vehiculo]=gv[r.vehiculo]||[]).push(r)});
   const f=sel.split('-').reverse().join('/'),hechos=vehs.filter(v=>gv[v[0]]),falta=vehs.filter(v=>!gv[v[0]]&&v[2]!==false);
   day='<h3 class="dh">'+f+' · '+hechos.length+' de '+vehs.filter(v=>v[2]!==false).length+' revisados</h3><div class="day">'+(hechos.length?hechos.map(v=>gv[v[0]].map(r=>'<div class="it"><b>'+esc(v[1])+'</b> · '+esc(r.bombero||'Sin nombre')+' <small>· '+new Date(r.actualizado).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})+' · '+r.ok+'/'+r.total+(r.ko?' · ⚠ '+r.ko+' incidencias':(r.ok>=r.total?' ✓':' (a medias)'))+'</small><br><button data-nv>Ver resumen</button><pre hidden>'+esc(r.resumen)+'</pre></div>').join('')).join(''):'<div class="it"><small>Nadie guardó revisiones ese día.</small></div>')+
   (falta.length&&hechos.length?'<div class="it"><small><b>Sin revisar:</b> '+falta.map(v=>esc(v[1])).join(', ')+'</small></div>':'')+'</div>'}
  el.innerHTML='<div class="ncal"><h2>¿Quién revisó qué?</h2><p class="lead">Elige un día y verás quién revisó cada vehículo. El número es cuántos vehículos se revisaron.</p><div class="nav"><button data-nm="-1" aria-label="Mes anterior">‹</button><b>'+MES[m]+' '+y+'</b><button data-nm="1" aria-label="Mes siguiente">›</button></div><div class="g">'+g+'</div><div class="lg"><span style="--c:#1f9d55">Revisado</span><span style="--c:#ffc400">Alguna incidencia</span></div>'+(state?'<p class="st'+(state!=='Cargando…'?' err':'')+'">'+state+'</p>':'')+day+'</div>'}
 el.addEventListener('click',e=>{const nm=e.target.closest('[data-nm]');if(nm){m+=+nm.dataset.nm;if(m<0){m=11;y--}if(m>11){m=0;y++}sel=null;load();return}
  const d=e.target.closest('[data-nd]');if(d){sel=d.dataset.nd;draw();const h=el.querySelector('.dh');if(h)h.scrollIntoView({behavior:'smooth',block:'start'});return}
  const v=e.target.closest('[data-nv]');if(v){const pre=v.nextElementSibling;pre.hidden=!pre.hidden;v.textContent=pre.hidden?'Ver resumen':'Ocultar resumen'}});
 load();return{reload:load}}
function migrar(veh,hist){const f='nube_mig_'+veh;if(lsG(f,false)||!hist||!hist.length)return;const q=lsG(PK,[]);hist.forEach(h=>{if(!q.some(x=>x.id===h.id&&x.vehiculo===veh))q.push({id:h.id,vehiculo:veh,fecha:h.date,bombero:h.by||'',total:h.n||0,ok:h.ok||0,ko:h.ko||0,estado:{},notas:{},resumen:h.txt||''})});lsS(PK,q);lsS(f,true);flush()}
const rtGuardar=(fecha,datos,autor)=>rpc('rt_guardar',{fecha,datos,autor:autor||''});
const rtListar=(desde,hasta)=>rpc('rt_listar',{desde:desde||null,hasta:hasta||null});
window.NUBE={rtGuardar,rtListar,calendarioDia,migrar,guardar,listar,flush,calendario,pendientes:()=>lsG(PK,[]).length};
})();
