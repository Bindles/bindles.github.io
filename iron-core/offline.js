const key='iron-practice-29547a366daa';
const assets=['./index.html',...['style.css','site.js','programs.json','programs.wasm','showcase.js','core.js','labs.js','snapshot.json','prism.wasm'].map(x=>'./'+x+'?v=29547a366daa')];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(key);
  await cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('iron-practice-')&&k!==key)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{
    const cache=await caches.open(key);
    if(e.request.mode==='navigate'){
      try{return await fetch(e.request);}
      catch{return await cache.match('./index.html');}
    }
    return await cache.match(e.request)||fetch(e.request);
  })());
});
