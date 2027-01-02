const $=id=>document.getElementById(id),app=$('app'),frame=$('frame'),plan=$('plan')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const vn=(ms=Date.now())=>new Date(ms+25200000).toISOString().slice(0,19),date=()=>vn().slice(0,10),fmt=d=>d.split('-').reverse().join('/'),norm=s=>s.trim().replace(/\s+/g,' ').normalize('NFC').toUpperCase()
const cloud='https://www.googleapis.com/drive/v3/files',defaultClientId='801609302687-5lemvom6ppqi45tqk30a0g3cukdkpfde.apps.googleusercontent.com'
var space='',token='',email='',db={},out={},meta={},folders={},online=true,busy=false,page='login',counter=0
let toastTimer,delays={},profile='',client
function notify(s){clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=s;toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function signIn(){
 app.innerHTML=`<a href="../">‹ Trợ lý Linh mục</a><div class="row heading501"><h1 class="headline">QUẢN LÝ LỄ SINH <small>v5.04</small></h1><span id="network"></span></div><section><h3>Google Drive</h3><p>Đăng nhập để mở danh sách, lịch và kết quả điểm danh của tài khoản.</p>
 <button class="wide go" onclick="login()">Đăng nhập Google</button></section><section><a href="index.html">Chia lịch giúp lễ 5.04 trên thiết bị</a></section>`
}
let demo=false,expiresAt=0
let syncError='',needsDrive=false,readFailed=false
const grantMessage='Chưa có quyền Google Drive. Bấm “Cấp quyền Drive”, chọn đúng tài khoản và cho phép truy cập các tệp của ứng dụng.'
function login(consent=false,afterConnect=null){
 if(!window.google?.accounts?.oauth2){
 if(!navigator.onLine)return notify('Cần mạng để đăng nhập Google.')
 let script=document.createElement('script');script.src='https://accounts.google.com/gsi/client'
 script.onload=()=>notify('Đã kết nối. Vui lòng bấm đăng nhập lại.');script.onerror=()=>notify('Chưa tải được Google. Hãy thử lại.')
 document.head.append(script);return
 }
 client=google.accounts.oauth2.initTokenClient({client_id:defaultClientId,scope:'openid email https://www.googleapis.com/auth/drive.file',include_granted_scopes:false,error_callback:()=>{statusLine();notify('Không mở được đăng nhập Google')},callback:async r=>{
 if(!r.access_token){statusLine();return notify('Chưa được cấp quyền Google.')}
 try{
 let u=await api('https://www.googleapis.com/oauth2/v3/userinfo',{},r.access_token)
 if(!u.sub||!u.email||profile&&profile!==u.sub)throw Error('Vui lòng dùng đúng tài khoản ban đầu.')
 expiresAt=Date.now()+Number(r.expires_in||3600)*1000;token=r.access_token;profile=u.sub;email=u.email
 needsDrive=typeof r.scope==='string'&&!r.scope.split(/\s+/).includes('https://www.googleapis.com/auth/drive.file')
 if(!space){space='ql100:'+profile+':';try{read();remember()}catch{space='';throw Error('Dữ liệu trên máy chưa đọc được. Không ghi đè.')}await refresh();home()}else{if(afterConnect&&!needsDrive)return await afterConnect();await refresh();if(page==='att')render();else if(page!=='plan')home()}
 }catch(e){notify(e.message)}
 }})
 client.requestAccessToken(consent?{prompt:'consent',login_hint:email}:email?{prompt:'',login_hint:email}:{})
}
function read(){let local=JSON.parse(localStorage[space+'state']||'{}');db=local.db||{};out=local.out||{};meta=local.meta||{};counter=local.counter||0;for(const v of allPlans())repairCalendar(v.payload)}
function persist(){
 try{let k=space+'state';if((JSON.parse(localStorage[k]||'{}').counter||0)!==counter)throw Error('Dữ liệu mới ở thẻ khác. Hãy tải lại trang trước khi sửa.')
 localStorage[k]=JSON.stringify({db,out,meta,counter:counter+1});counter++;return true}
 catch(e){alert('Không lưu được trên thiết bị. '+e.message);return false}
}
function put(id,payload,when=date(),delay=0){
 let value={v:1,id,when,payload,at:Date.now(),rev:crypto.randomUUID()}
 if(!valid(value,id)){notify('Dữ liệu chưa hợp lệ. Chưa lưu thay đổi.');return false}
 let prior=db[id],pending=out[id];db[id]=value;out[id]=value.rev;clearTimeout(delays[id])
 if(!persist()){if(prior)db[id]=prior;else delete db[id];if(pending)out[id]=pending;else delete out[id];return false}statusLine()
 delays[id]=setTimeout(flush,delay);return true
}
async function api(url,opt={},auth=token){
 let res
 try{res=await fetch(url,{signal:AbortSignal.timeout(30000),...opt,headers:{Authorization:'Bearer '+auth,...opt.headers}})}
 catch{throw Error('Không kết nối được với Google. Kiểm tra mạng rồi thử lại.')}
 if(!res.ok){
 let err=(await res.json().catch(()=>({})))?.error
 let reason=err?.details?.find(d=>d.reason)?.reason||err?.errors?.[0]?.reason||err?.status||''
 let msg='Google Drive · '+res.status+' '+reason
 if(res.status===401){token='';msg='Phiên đã hết hạn. Vui lòng đăng nhập lại.'}
 if(res.status===403&&/ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficientPermissions|insufficient authentication scopes/i.test(reason+' '+err?.message)){needsDrive=true;msg=grantMessage}
 if(/SERVICE_DISABLED|accessNotConfigured/.test(reason))msg='Google Drive API chưa sẵn sàng cho dự án QuanLyLeSinh (403).'
 if(/storageQuotaExceeded/.test(reason))msg='Drive hết dung lượng. Hãy giải phóng dung lượng rồi đồng bộ lại.'
 throw Object.assign(Error(msg),{status:res.status})
 }
 return res.json()
}
async function list(q){
 let files=[],next=''
 do{let p=new URLSearchParams({q:'trashed=false and '+q,pageSize:100,fields:'nextPageToken,incompleteSearch,files(id,name,appProperties,createdTime)'})
 if(next)p.set('pageToken',next)
 let x=await api(cloud+'?'+p);if(x.incompleteSearch||!Array.isArray(x.files))throw Error('Drive chưa trả về danh sách đầy đủ. Hãy thử lại.');files.push(...x.files);next=x.nextPageToken}while(next)
 return files.sort((a,b)=>Date.parse(b.createdTime)-Date.parse(a.createdTime))
}
async function folder(v){
 let pid='root'
 for(let n of [demo?'QUẢN LÝ LỄ SINH - MẪU':'QUẢN LÝ LỄ SINH',v.id.startsWith('p:')?'CHIA LỊCH':'ĐIỂM DANH',v.when.slice(0,4),v.when.slice(5,7)]){
 let k=pid+n;if(!folders[k]){
 let mimeType='application/vnd.google-apps.folder',f=(await list("'"+pid+"' in parents and name='"+n+"' and mimeType='"+mimeType+"'"))[0]
 folders[k]=(f||await api(cloud,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:n,mimeType,parents:[pid]})})).id}
 pid=folders[k]}
 return pid
}
function check(v,id){
 if(v?.v!==1||v.id!==id||!/^\d{4}-\d\d-\d\d$/.test(v.when)||!Number.isFinite(v.at)||!v.rev)return false
 let x=v.payload
 if(/^p:\d{4}-\d\d$/.test(id))return x?.data?.servers?.length&&x.data.parish?.config&&Array.isArray(x.jobs)&&x.data.servers.every(s=>typeof s.name==='string'&&!/[<>]/.test(s.name)&&s.id!=null)
 if(/^s:\d{4}-\d\d-\d\d$/.test(id))return x?.jobs?.length&&Array.isArray(x.roster)
 if(id==='titles')return Array.isArray(x)&&x.every(t=>typeof t==='string')
 return /^a:[\w:-]+$/.test(id)&&x?.id===id&&[x.draft,x.final].filter(Boolean).every(r=>Array.isArray(r.list)&&r.list.length&&/^\d{4}-\d\d-\d\d$/.test(r.d)&&/^\d\d:\d\d$/.test(r.t))
}
async function refresh(){
 if(busy)return
 busy=true;statusLine()
 try{
 if(needsDrive)throw Error(grantMessage)
 if(!token)throw Error('Vui lòng đăng nhập lại.')
 const seen=new Set(),bad=new Set(),updates=[]
 for(const f of await list("appProperties has { key='ql' and value='"+(demo?'501demo':'100')+"' }")){
  const id=f.appProperties?.key
  if(!/^(p:|s:|titles$|a:)/.test(id)||seen.has(id)||out[id])continue
  if(meta[id]?.id===f.id&&valid(db[id],id)){seen.add(id);continue}
  let v
  try{v=await api(cloud+'/'+f.id+'?alt=media')}catch(e){if(!(e instanceof SyntaxError)&&e.status!==404)throw e}
  if(id.startsWith('p:'))repairCalendar(v?.payload)
  if(!valid(v,id)||f.appProperties.rev&&f.appProperties.rev!==v.rev){bad.add(id);continue}
  seen.add(id);updates.push([id,v,f])
 }
 if([...bad].some(id=>!seen.has(id)))throw Error('Có bản sao lưu hỏng. Giữ dữ liệu trên máy, chưa khởi tạo mới.')
 if(bad.size)notify('Đã dùng bản hợp lệ trước đó vì bản mới bị lỗi.')
 for(const [id,v,f] of updates)if(!out[id]){db[id]=v;meta[id]=f}
 online=persist()
 readFailed=!online;syncError=online?'':'Không lưu được trên thiết bị. Kiểm tra dung lượng hoặc đóng các thẻ khác và tải lại.'
 }catch(e){readFailed=true;online=false;syncError=e.message;notify(syncError)}
 finally{busy=false;statusLine();if(online)flush()}
}
async function upload(v){
 let pid=await folder(v),stamp=vn().replaceAll('-','.').replace('T','_').replaceAll(':','.'),name='AUTOSAVE_'+stamp+'.json'
 let history=(await list("appProperties has { key='key' and value='"+v.id+"' } and appProperties has { key='ql' and value='"+(demo?'501demo':'100')+"' }")),previous=history[0]
 if(previous?.appProperties.rev===v.rev)return previous
 let other=previous&&previous.id!==meta[v.id]?.id&&previous.appProperties.done==='true'
 if(other&&v.id.startsWith('a:')&&!v.payload.final){
 let prior=await api(cloud+'/'+previous.id+'?alt=media')
 if(!valid(prior,v.id)||!prior.payload.final)throw Error('Cần tải lại buổi điểm danh')
 v.payload.final=prior.payload.final;v.payload.conflict=previous.name
 }
 let done=v.id.startsWith('a:')&&!!v.payload.final&&!v.payload.draft
 let conflict=!!(previous&&previous.id!==meta[v.id]?.id||v.payload.conflict)
 let info={name,parents:[pid],appProperties:{ql:demo?'501demo':'100',key:v.id,rev:v.rev,done:String(done),...(conflict&&previous?{preserve:previous.id}:{}),retention:conflict||done||v.payload.final||v.id.startsWith('s:')?'keep':v.id.startsWith("p:")?"plan":"draft"}}
 let boundary='ql'+crypto.randomUUID(),body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(info)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify(v)+'\r\n--'+boundary+'--'
 let file=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,appProperties,createdTime',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})
 if(!file.id||file.appProperties?.rev!==v.rev)throw Error('Chưa xác nhận được tệp trên Drive')
 if(!conflict&&history.length&&!v.id.startsWith('s:'))try{await prune(history,file,v)}catch{notify('Giữ lại bản cũ vì chưa kiểm tra được Drive.')}
 let warning=done&&conflict
 if(warning)alert('ĐÃ SAO LƯU. Lưu ý: ĐÃ CÓ SẴN FILE ĐIỂM DANH '+(v.payload.conflict||previous?.name||''))
 else notify('Đã sao lưu · '+file.name+(conflict?' · Đã giữ cả hai bản.':''))
 return file
}
async function flush(){
 if(busy||readFailed||needsDrive||!token||!navigator.onLine||!Object.keys(out).length)return
 busy=true;statusLine()
 try{for(let id of Object.keys(out)){
 let v=db[id];if(!valid(v,id))throw Error('Chưa sao lưu: dữ liệu chưa hợp lệ')
 let f=await upload(v);meta[id]=f;if(out[id]===v.rev)delete out[id];if(!persist())throw Error('Chưa lưu được trạng thái đồng bộ trên máy.')
 }if(!readFailed)syncError='';online=!readFailed}
 catch(e){online=false;syncError=e.message;notify(e.message+' · Đang chờ sao lưu')}
 finally{busy=false;statusLine();if(page==='home')home();if(online&&Object.keys(out).length)setTimeout(flush,1500)}
}
function syncLabel(){
 let pending=Object.keys(out).length?' · Chờ sao lưu':''
 return (!navigator.onLine?'Ngoại tuyến · Lưu trên máy':needsDrive?'Cần cấp quyền Drive':!token?'Đang dùng dữ liệu trên máy':busy?'Đang đồng bộ':!online?'Chưa đồng bộ':pending?'Đã lưu trên máy':'Đã đồng bộ')+pending
}
async function refreshPending(){
 busy=true;statusLine()
 try{await list("appProperties has { key='ql' and value='"+(demo?'501demo':'100')+"' }");readFailed=false}
 catch(e){syncError=e.message}
 finally{busy=false;statusLine();if(!readFailed)flush()}
}
function resume(){
 statusLine()
 if(!space||busy||page==='init'||!navigator.onLine)return
 if(page==='home'&&token&&!needsDrive)reconnect()
 else if(readFailed&&token&&!needsDrive&&Object.keys(out).length)refreshPending();else flush()
}
addEventListener('offline',statusLine);addEventListener('online',resume)
addEventListener('focus',()=>{if(Object.keys(out).length)resume()})
setInterval(()=>{if(readFailed&&page==='home')resume();else if(readFailed&&navigator.onLine&&token&&!needsDrive&&Object.keys(out).length&&!busy)refreshPending();else flush()},30000)

function allPlans(){return Object.values(db).filter(v=>v.id.startsWith('p:')).sort((a,b)=>b.at-a.at)}
function initialPlan(){return allPlans()[0]?.payload}
function roster(){return initialPlan()?.data.servers||[]}
function acceptPlan(data,jobs,step,immediate){
 let ss=data.servers,prev=initialPlan(),when=data.parish.config.start
 if(!/^\d{4}-\d\d-\d\d$/.test(when))return false;
 if(!ss.length||ss.some(s=>!s.name.trim()||/[<>]/.test(s.name)||!['Nam','Nữ'].includes(s.gender))||new Set(ss.map(s=>norm(s.name))).size!==ss.length||new Set(ss.map(s=>s.id)).size!==ss.length){notify('Kiểm tra tên trùng, tên trống hoặc giới tính.');return false}
 let id='p:'+when.slice(0,7),old=db[id]?.payload
 let busyAt=prev&&JSON.stringify(prev.data.busyMap)===JSON.stringify(data.busyMap)?prev.busyAt:date()
 let ids=new Map(ss.map(s=>[s.id,s]))
 let slots=jobs.map(j=>({d:j.d,t:j.t,list:j.ids.map(k=>ids.get(k)).filter(Boolean).map(person)}))
 if(!slots.length)slots=rebuildJobs(data);if(!slots.length&&old?.jobs.length&&old.data.parish.config.start===when)slots=old.jobs;slots=slots.filter(j=>j.list.length)
 return put(id,{data,jobs:slots,busyAt,step},when,immediate?0:6000)
}
function person(s){return {id:String(s.id),name:s.name,gender:s.gender}}
function home(){
 if(page==='plan'&&frame.contentWindow.g?.running)return notify('Vui lòng đợi chia lịch hoàn tất.')
 if(page==='plan'){if(frame.contentWindow.snapshot?.()===false&&!confirm('Chưa thể lưu thay đổi này. Vẫn rời trang?'))return;frame.src='about:blank'}
 page='home';plan.hidden=true;app.hidden=false;let p=initialPlan(),n=roster().filter(s=>s.gender==='Nam').length
 let v=allPlans()[0],last=Object.values(db).filter(x=>x.id.startsWith('a:')&&x.payload.final).sort((a,b)=>b.at-a.at)[0]
 let row=(label,value,item,pending=false)=>`<div class="row stat"><b><i>${!item?'○':pending||out[item.id]||!meta[item.id]?'◷':'✓'}</i> ${label}</b><span>${value}</span></div>`
 let icon=path=>`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="8" width="36" height="35" rx="6"/><path d="${path}"/></svg>`
 if(!p&&online&&token&&!busy&&!readFailed&&navigator.onLine){if(demo){initialize();seed();return}return initialize()}
 app.innerHTML=`<div class="row account pa04"><a href="../">←　Trợ lý Linh mục</a><span id="network"></span></div>
 <h1 class="homeTitle">QUẢN LÝ LỄ SINH <small>v5.04</small></h1>
 ${sample()?'<p class="notice">ĐANG SỬ DỤNG DỮ LIỆU MẪU</p>':''}
 <div class="homeGrid"><div class=mainCards><button onclick="openModule('att')">${icon('M17 5h14v8H17z M15 26l7 6 12-13')}<span>ĐIỂM DANH<small>Phiên giúp lễ và sinh hoạt</small></span></button><button onclick="openModule('plan')">${icon('M16 4v9M32 4v9M6 19h36M17 26h2m10 0h2M17 34h2m10 0h2')}<span>CHIA LỊCH<small>Danh sách và lịch phục vụ</small></span></button></div>
 <section class="cloudBox"><div class="row"><button aria-controls="driveRows" aria-expanded="${driveOpen}" onclick="driveOpen=!driveOpen;$('driveRows').hidden=!driveOpen;this.setAttribute('aria-expanded',driveOpen)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 19a5 5 0 0 1-1-10 7 7 0 0 1 13.5 1A4.5 4.5 0 0 1 18 19Z"/><path id="cloudCheck" d="m9 12 2 2 4-4"/></svg>Google Drive</button><button id="homeSync" onclick="reconnect()"></button></div>
 <div id="driveRows" ${driveOpen?'':'hidden'}>
 ${row('Danh sách',p?'<b class=boy>'+n+' nam</b> · <b class=girl>'+(roster().length-n)+' nữ</b>':'Chưa có',v)}
 ${row('Lịch bận',p?.busyAt?esc(fmt(p.busyAt)):'Chưa cập nhật',v)}
 ${row('Lịch giúp lễ',p?.jobs.length?'Tháng '+v.when.slice(5,7)+'/'+v.when.slice(0,4):'Chưa chia',p?.jobs.length?v:null)}
 ${row('Điểm danh',last?fmt(last.when):'Chưa thực hiện',last,Object.keys(out).some(k=>k.startsWith('a:')))}
 </div></section></div>`
 statusLine()
}
function logout(){
 if(Object.keys(out).length&&!confirm('Còn dữ liệu chưa đồng bộ, sẽ lưu trên thiết bị đến lần đăng nhập tiếp theo. Đăng xuất?'))return
 if(busy)return notify('Đang đồng bộ. Vui lòng đợi.')
 localStorage.removeItem('ql-session');token='';location.reload()
}
async function reconnect(){if(busy)return;if(!navigator.onLine)return notify('Đang ngoại tuyến. Dữ liệu vẫn lưu trên máy.');if(needsDrive||!token)return login(needsDrive);await refresh();if(page==='home')home();else if(page==='att')render()}
async function openModule(which){
 if(busy)return notify('Đang đồng bộ, vui lòng đợi.')
 if(!initialPlan()){if(needsDrive||!token)return login(needsDrive);return initialize()}
 page='loading';app.innerHTML='<section>Đang kiểm tra dữ liệu mới nhất…</section>'
 if(token&&navigator.onLine)await refresh()
 if(!initialPlan()){home();return}
 if(which==='plan'){
 page='plan';app.hidden=true;plan.hidden=false;frame.src='planner.html';statusLine()
 }else{page='att';begin()}
}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})

let driveOpen=true,cacheReady=false
function sample(){return demo||roster().length>0&&roster().every(s=>String(s.id).startsWith('sample')&&/^[A-Z]\d+$/.test(s.name))}
function remember(){localStorage['ql-session']=JSON.stringify({profile,email,demo})}
function valid(v,id){
 try{
 if(typeof id!=="string"||!check(v,id)||!id||/"(?:__proto__|prototype|constructor)"\s*:/.test(JSON.stringify(v)))return false
 if(typeof v.when!=='string'||new Date(v.when).toISOString().slice(0,10)!==v.when)return false
 const x=v.payload,people=l=>Array.isArray(l)&&l.length&&l.every(p=>typeof p.name==='string'&&p.name.trim()&&!/[<>]/.test(p.name)&&/^[-\w]+$/.test(p.id)&&['Nam','Nữ'].includes(p.gender))
 const slot=r=>/^\d{4}-\d\d-\d\d$/.test(r.d)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.t)&&people(r.list)
 if(id.startsWith('p:')){
 let d=x.data,c=d.parish.config
 return Number.isInteger(x.step??0)&&(x.step??0)>=0&&(x.step??0)<=4&&['schedule','sundayMonthSchedule','afternoonMonthSchedule','morningMonthSchedule'].every(k=>d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k]))&&id==='p:'+v.when.slice(0,7)&&c.start===v.when&&[4,5].includes(c.weeks)&&['morning','evening','sunday','requests'].every(k=>Array.isArray(c[k]))&&d.busyMap&&people(d.servers)&&new Set(d.servers.map(p=>p.id)).size===d.servers.length&&x.jobs.every(slot)&&/^\d{4}-\d\d-\d\d$/.test(x.busyAt)
 }
 if(id.startsWith('s:'))return id==='s:'+v.when&&people(x.roster)&&x.jobs.every(slot)&&new Set(x.jobs.map(j=>j.d+':'+j.t)).size===x.jobs.length
 return id==='titles'||x.discarded===true||!!(x.draft||x.final)&&[x.draft,x.final].filter(Boolean).every(r=>slot(r)&&[0,1,2].includes(r.k)&&typeof r.title==='string'&&r.marks&&Object.values(r.marks).every(n=>[0,1,2].includes(n)))
 }catch{return false}
}
async function prune(history,file,v){
 const planKey=v.id.startsWith('p:'),keep=planKey?4:0
 const protectedIds=new Set(history.map(f=>f.appProperties.preserve).filter(Boolean))
 const eligible=history.filter(f=>!protectedIds.has(f.id)&&f.appProperties.key===v.id&&f.appProperties.retention===(planKey?'plan':'draft')&&f.appProperties.done==='false'&&/^AUTOSAVE_\d{4}\.\d\d\.\d\d_\d\d\.\d\d\.\d\d\.json$/.test(f.name)&&f.id!==file.id)
 if(eligible.length<=keep)return
 const verify=async f=>{const item=await api(cloud+'/'+f.id+'?alt=media');return valid(item,v.id)&&item.rev===f.appProperties.rev&&!item.payload.final&&!item.payload.conflict}
 let saved=await api(cloud+'/'+file.id+'?alt=media')
 if(saved.rev!==v.rev||!valid(saved,v.id)||JSON.stringify(saved)!==JSON.stringify(v))return
 for(const f of eligible.slice(0,keep))if(!await verify(f))return
 for(const f of eligible.slice(keep,keep+5)){
 if(!await verify(f))continue
 await api(cloud+'/'+f.id+'?fields=id,trashed',{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"trashed":true}'})
 }
}
function exportFile(){
 if(page==='plan'&&!frame.contentWindow.snapshot?.())return notify('Chờ chia lịch hoàn tất hoặc kiểm tra dữ liệu.')
 if(!initialPlan())return
 if(Object.entries(db).some(([id,v])=>!valid(v,id)))return notify('Có dữ liệu chưa hợp lệ. Kiểm tra trước khi xuất.')
 let records=Object.values(db).map(({v,id,when,at,payload})=>({v,id,when,at,payload}))
 let a=document.createElement('a')
 a.download='BACKUP_'+vn().replaceAll('-','.').replace('T','_').replaceAll(':','.')+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'QLLS',version:5,demo,records})],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function initialize(){
 page='init'
 app.innerHTML=`<a href="../">‹ Trợ lý Linh mục</a><div class="row heading501"><h1 class="headline">QUẢN LÝ LỄ SINH <small>v5.04</small></h1><span id="network"></span></div>
 <section class="setup"><h3>KHỞI TẠO DỮ LIỆU</h3><p>Drive chưa có bản chia lịch cho ${esc(email)}.</p>
 <p id="invalid" role="alert"></p>
 <input hidden type=file id="source" accept=".xlsx,.json" onchange="if(this.files[0])seed(this.files[0]);this.value=''">
 <button class="wide go" onclick="$('source').click()">NHẬP DỮ LIỆU CÓ SẴN</button>
 <small>Chọn bản sao lưu JSON hoặc Excel có dữ liệu khôi phục.</small>
 <button class="wide" onclick="switchData(true)">SỬ DỤNG DỮ LIỆU MẪU</button>
 <button onclick="logout()">Đăng xuất</button></section>`
 statusLine()
}
async function switchData(useDemo){
 if(busy)return notify('Vui lòng chờ đồng bộ hoàn tất.')
 if(!profile)return login()
 const canCloud=!!token&&!needsDrive&&navigator.onLine
 if(canCloud&&Object.keys(out).length)await flush()
 for(const timer of Object.values(delays))clearTimeout(timer)
 const previous={demo,space,db,out,meta,counter,folders}
 demo=useDemo;space=(demo?'qlDemo:':'ql100:')+profile+':';folders={}
 try{read()}catch{
  demo=previous.demo;space=previous.space;db=previous.db;out=previous.out;meta=previous.meta;counter=previous.counter;folders=previous.folders
  return notify('Không đọc được dữ liệu trên máy.')
 }
 page='loading';app.innerHTML='<section>Đang kiểm tra Drive…</section>'
 if(canCloud)await refresh();else online=false
 if(useDemo&&!initialPlan()&&!busy){
  initialize()
  await seed()
  if(!initialPlan()){demo=false;space='ql100:'+profile+':';read();remember();initialize();notify('Chưa tạo được lịch mẫu. Hãy thử lại.');return}
 }else home()
 remember()
}
async function seed(file){
 if(busy||page!=='init'||(!file&&!demo))return
 if((!token||needsDrive)&&!demo){login(needsDrive);return}
 busy=true;statusLine()
 let error=$('invalid'),box=document.createElement('iframe')
 error.textContent='Đang chuẩn bị…';box.hidden=true
 try{
 await new Promise((ok,no)=>{let timer=setTimeout(no,20000);box.onload=()=>{clearTimeout(timer);ok()};box.src='planner.html#seed';document.body.append(box)})
 const w=box.contentWindow
 if(!w.g?.validateSettingsState)throw Error('engine')
 let items
 if(!file){const p=w.seedPlan();items=[p,{v:1,id:'s:'+p.when,when:p.when,at:Date.now(),payload:{jobs:p.payload.jobs,roster:p.payload.data.servers.map(person)}}]}
 else{
 if(file.size>50000000)throw Error()
 if(/\.xlsx$/i.test(file.name))items=[w.seedPlan(await file.arrayBuffer())]
 else{
 const raw=JSON.parse(await file.text())
 if(raw.format==='QLLS'&&raw.version===5&&!raw.demo)items=raw.records
 else if(raw.v===1&&raw.id?.startsWith('p:'))items=[raw]
 else items=[w.seedPlan(null,raw)]
 }}
 const next={...db},queue={...out}
 if(!Array.isArray(items))throw Error()
 for(const item of items){
 let {v,id,when,payload,at}=item
 if(typeof id==='string'&&id.startsWith('p:'))repairCalendar(payload)
 const row={v,id,when,payload,at,rev:crypto.randomUUID()}
 if(next[id]||!valid(row,id))throw Error()
 if(id.startsWith('p:'))w.validatePlan(payload.data)
 next[id]=row;queue[id]=row.rev
 }
 if(!Object.keys(next).some(k=>k.startsWith('p:')))throw Error()
 if(token&&!needsDrive&&navigator.onLine){
 let live
 try{live=await list("appProperties has { key='ql' and value='"+(demo?'501demo':'100')+"' }")}
 catch(e){error.textContent='Chưa kiểm tra được Drive. '+e.message;return}
 if(live.some(f=>f.appProperties?.key?.startsWith('p:'))){busy=false;await refresh();home();return}
 }
 const old=[db,out];db=next;out=queue
 if(!persist()){[db,out]=old;throw Error('storage')}
 busy=false;home();await flush()
 }catch(e){error.textContent=e?.message==='storage'?'Không đủ bộ nhớ hoặc dữ liệu đã thay đổi.':!file||e?.message==='engine'?'Không thể tải bộ khởi tạo. Vui lòng thử lại.':'File không hợp lệ. Vui lòng chọn lại.'}
 finally{box.remove();if(page==='init')busy=false;statusLine()}
}
function showCache(){if($('cacheState'))$('cacheState').textContent=cacheReady?'Sẵn sàng dùng ngoại tuyến':'Chưa xác nhận bộ nhớ ngoại tuyến'}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{cacheReady=true;showCache()}).catch(showCache)
function boot(){
 try{
 const u=JSON.parse(localStorage['ql-session']||'null')
 if(u?.profile&&u.email){
 profile=u.profile;email=u.email;demo=!!u.demo;space=(demo?'qlDemo:':'ql100:')+profile+':';read()
 if(initialPlan()){online=false;home();return}
 demo=false;profile=email=space='';db={};out={};meta={};counter=0
 }
 }catch{space=profile=email='';notify('Không thể đọc dữ liệu trên thiết bị.')}
 signIn()
}
boot()
statusLine()
addEventListener('storage',e=>{
 if(e.key==='ql-session'&&e.oldValue!==e.newValue)location.reload()
})
setInterval(()=>{if(token&&Date.now()>=expiresAt){token='';statusLine();if(page==='home')home()}},15000)
