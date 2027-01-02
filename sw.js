const V="nomina-v83",F=["./","index.html","cuadrante.html","escalas.html","bup.html","bup.html?rev","revision.html","vehiculos.js","nube.js","three.min.js","OrbitControls.js","reten.js","datos.enc","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
/* Red primero, pero si tarda más de 3 s se abre la copia guardada: la app nunca se queda esperando. */
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;
 const same=new URL(e.request.url).origin===location.origin;if(!same)return;
 if(new URL(e.request.url).pathname.endsWith("datos.enc")){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put("datos.enc",c))}return r}).catch(()=>caches.match("datos.enc")));return}
 const net=fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r});
 const cached=()=>caches.match(e.request).then(m=>m||caches.match("index.html"));
 const slow=new Promise(res=>setTimeout(()=>cached().then(m=>res(m||net)),3000));
 e.respondWith(Promise.race([net.catch(()=>cached()),slow]).then(r=>r||net))});
