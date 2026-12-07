const CACHE='kik-dec26b-'+new URL(self.registration.scope).pathname;
self.addEventListener('install', e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./index.html','./stats-config.js','./stats.js','./report.html','./report-core.js','./report-labels.js','./manifest.webmanifest','./img/app-192.png','./img/app-512.png'])).then(()=>self.skipWaiting()))});
// Старые версии кеша (другое имя для той же папки) удаляем, чтобы они не копились в браузере.
self.addEventListener('activate', e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kik-')&&k.endsWith(new URL(self.registration.scope).pathname)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope)||(!u.pathname.includes('/img/')&&!u.pathname.endsWith('.js')&&e.request.mode!=='navigate'))return;
 // Страницу игры всегда сверяем с сервером (а не берём из кеша браузера на 10 минут) — так обновления видны сразу.
 const req=e.request.mode==='navigate'?new Request(u.href,{cache:'no-cache',credentials:'same-origin'}):e.request;
 e.respondWith((async()=>{const c=await caches.open(CACHE);
  try{const r=await fetch(req);if(r.ok)await c.put(e.request,r.clone());return r}
  catch(err){const r=await c.match(e.request)||(e.request.mode==='navigate'&&await c.match('./index.html'));if(r)return r;throw err}
 })());
});

