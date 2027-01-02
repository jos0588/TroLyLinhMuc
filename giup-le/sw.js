const cacheName='ql-ls-503-1'
const files='quan-ly.html calendar.js status.js ql.js ql.css attendance.js planner.html bridge.js scope.js index.html storage.js xlsx.js tailwind.js about.html privacy.html terms.html policy.css app.webmanifest icon192.png icon512.png'.split(' ')
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'}))))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(let k of await caches.keys())if(k.startsWith('ql-ls-')&&k!==cacheName)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 let path=e.request.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
 if(!files.includes(path))return
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(new URL(path,self.registration.scope)))||fetch(e.request)))
})
