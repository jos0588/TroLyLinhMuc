const $=id=>document.getElementById(id),app=$('app'),frame=$('frame'),plan=$('plan')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const vn=(ms=Date.now())=>new Date(ms+25200000).toISOString().slice(0,19),date=()=>vn().slice(0,10),fmt=d=>d.split('-').reverse().join('/'),norm=s=>s.trim().replace(/\s+/g,' ').normalize('NFC').toUpperCase()
const cloud='https://www.googleapis.com/drive/v3/files',defaultClientId='801609302687-5lemvom6ppqi45tqk30a0g3cukdkpfde.apps.googleusercontent.com'
var space='',token='',email='',db={},out={},meta={},folders={},online=true,busy=false,page='login',counter=0
let toastTimer,delays={},profile='',client
function notify(s){clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=s;toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function signIn(){
 app.innerHTML=`<header><h1>QUẢN LÝ LỄ SINH</h1><small>TRỢ LÝ LINH MỤC · v1.04</small></header><section><h3>Google Drive</h3><p>Đăng nhập để mở danh sách, lịch và kết quả điểm danh của tài khoản.</p>
 <button class="wide go" onclick="login()">Đăng nhập Google</button></section><section><a href="index.html">Chia lịch giúp lễ 4.00 trên thiết bị</a></section><footer><a href="../">‹ Trợ lý Linh mục</a></footer>`
}
let syncError='',needsDrive=false,readFailed=false
const grantMessage='Chưa có quyền Google Drive. Bấm “Cấp quyền Drive”, chọn đúng tài khoản và cho phép truy cập các tệp của ứng dụng.'
function login(consent=false){
 if(!window.google?.accounts?.oauth2)return notify('Chưa tải được Google. Kiểm tra mạng và thử lại.')
 client=google.accounts.oauth2.initTokenClient({client_id:defaultClientId,scope:'openid email https://www.googleapis.com/auth/drive.file',include_granted_scopes:false,error_callback:()=>notify('Không mở được đăng nhập Google'),callback:async r=>{
 if(!r.access_token)return notify('Chưa được cấp quyền Google.')
 try{
 let u=await api('https://www.googleapis.com/oauth2/v3/userinfo',{},r.access_token)
 if(!u.sub||!u.email||profile&&profile!==u.sub)throw Error('Vui lòng dùng đúng tài khoản ban đầu.')
 token=r.access_token;profile=u.sub;email=u.email
 needsDrive=typeof r.scope==='string'&&!r.scope.split(/\s+/).includes('https://www.googleapis.com/auth/drive.file')
 if(!space){space='ql100:'+profile+':';try{read()}catch{space='';throw Error('Dữ liệu trên máy chưa đọc được. Không ghi đè.')}await refresh();home()}else{await refresh();home()}
 }catch(e){notify(e.message)}
 }})
 client.requestAccessToken(consent?{prompt:'consent',login_hint:email}:{})
}
function read(){let local=JSON.parse(localStorage[space+'state']||'{}');db=local.db||{};out=local.out||{};meta=local.meta||{};counter=local.counter||0}
function persist(){
 try{let k=space+'state';if((JSON.parse(localStorage[k]||'{}').counter||0)!==counter)throw Error('Dữ liệu mới ở thẻ khác. Hãy tải lại trang trước khi sửa.')
 localStorage[k]=JSON.stringify({db,out,meta,counter:counter+1});counter++;return true}
 catch(e){alert('Không lưu được trên thiết bị. '+e.message);return false}
}
function put(id,payload,when=date(),manual=false,delay=0){
 let value={v:1,id,when,payload,at:Date.now(),rev:crypto.randomUUID(),manual}
 let prior=db[id],pending=out[id];db[id]=value;out[id]=value.rev;clearTimeout(delays[id])
 if(!persist()){if(prior)db[id]=prior;else delete db[id];if(pending)out[id]=pending;else delete out[id];return false}statusLine()
 delays[id]=setTimeout(flush,delay);return true
}
async function api(url,opt={},auth=token){
 let res
 try{res=await fetch(url,{...opt,headers:{Authorization:'Bearer '+auth,...opt.headers}})}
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
 for(let n of ['QUẢN LÝ LỄ SINH',v.id.startsWith('p:')?'CHIA LỊCH':'ĐIỂM DANH',v.when.slice(0,4),v.when.slice(5,7)]){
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
 if(id==='titles')return Array.isArray(x)&&x.every(t=>typeof t==='string')
 return /^a:[\w:-]+$/.test(id)&&x?.id===id&&[x.draft,x.final].filter(Boolean).every(r=>Array.isArray(r.list)&&r.list.length&&/^\d{4}-\d\d-\d\d$/.test(r.d)&&/^\d\d:\d\d$/.test(r.t))
}
async function refresh(){
 if(busy)return
 busy=true
 try{
 if(needsDrive)throw Error(grantMessage)
 if(!token)throw Error('Vui lòng đăng nhập lại.')
 let latest=new Map()
 for(let f of await list("appProperties has { key='ql' and value='100' }")){
 let a=f.appProperties;if(!latest.has(a.key))latest.set(a.key,f)}
 for(let [id,f] of latest){
 if(!/^(p:|titles$|a:)/.test(id)||out[id]||meta[id]?.id===f.id)continue
 let v=await api(cloud+'/'+f.id+'?alt=media')
 if(!check(v,id))throw Error('Bản lưu không hợp lệ. Giữ dữ liệu trên máy.')
 if(!db[id]||v.at>=db[id].at||v.payload.final&&!db[id].payload.final){db[id]=v;meta[id]=f}}
 online=persist()
 readFailed=!online;syncError=online?'':'Không lưu được trên thiết bị. Kiểm tra dung lượng hoặc đóng các thẻ khác và tải lại.'
 }catch(e){readFailed=true;online=false;syncError=e.message;notify(syncError)}
 finally{busy=false;if(online)flush()}
}
async function upload(v){
 let pid=await folder(v),stamp=vn().replaceAll('-','.').replace('T','_').replaceAll(':','.'),name=(v.manual?'MANUSAVE_':'AUTOSAVE_')+stamp+'.json'
 let previous=(await list("appProperties has { key='key' and value='"+v.id+"' } and appProperties has { key='ql' and value='100' }"))[0]
 if(previous?.appProperties.rev===v.rev)return previous
 let other=previous&&previous.id!==meta[v.id]?.id&&previous.appProperties.done==='true'
 if(other&&v.id.startsWith('a:')&&!v.payload.final){
 let prior=await api(cloud+'/'+previous.id+'?alt=media')
 if(!check(prior,v.id)||!prior.payload.final)throw Error('Cần tải lại buổi điểm danh')
 v.payload.final=prior.payload.final;v.payload.conflict=previous.name
 }
 let done=v.id.startsWith('a:')&&!!v.payload.final&&!v.payload.draft
 let info={name,parents:[pid],appProperties:{ql:'100',key:v.id,rev:v.rev,done:String(done)}}
 let boundary='ql'+crypto.randomUUID(),body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(info)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify(v)+'\r\n--'+boundary+'--'
 let file=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,appProperties,createdTime',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})
 if(!file.id||file.appProperties?.rev!==v.rev)throw Error('Chưa xác nhận được tệp trên Drive')
 let warning=done&&(other||v.payload.conflict)
 if(warning)alert('ĐÃ SAO LƯU. Lưu ý: ĐÃ CÓ SẴN FILE ĐIỂM DANH '+(v.payload.conflict||previous.name))
 else notify('Đã sao lưu · '+file.name)
 return file
}
async function flush(){
 if(busy||needsDrive||!token||!navigator.onLine||!Object.keys(out).length)return
 busy=true
 try{for(let id of Object.keys(out)){
 let v=db[id];if(!check(v,id))throw Error('Chưa sao lưu: dữ liệu chưa hợp lệ')
 let f=await upload(v);meta[id]=f;if(out[id]===v.rev)delete out[id];if(!persist())throw Error('Chưa lưu được trạng thái đồng bộ trên máy.')
 }if(!readFailed)syncError='';online=!readFailed}
 catch(e){online=false;syncError=e.message;notify(e.message+' · Đang chờ sao lưu')}
 finally{busy=false;statusLine();if(page==='home')home();if(online&&Object.keys(out).length)setTimeout(flush,1500)}
}
function statusLine(){if($('queue'))$('queue').textContent=Object.keys(out).length?'Chờ sao lưu':'';$('sync').textContent=Object.keys(out).length?'Chờ sao lưu':' '}
addEventListener('online',()=>flush());setInterval(flush,30000)

function allPlans(){return Object.values(db).filter(v=>v.id.startsWith('p:')).sort((a,b)=>b.at-a.at)}
function initialPlan(){return allPlans()[0]?.payload}
function roster(){return initialPlan()?.data.servers||[]}
function acceptPlan(data,jobs,step,manual,immediate){
 let ss=data.servers,prev=initialPlan(),when=data.parish.config.start
 if(!/^\d{4}-\d\d-\d\d$/.test(when))return false;
 if(!ss.length||ss.some(s=>!s.name.trim()||/[<>]/.test(s.name)||!['Nam','Nữ'].includes(s.gender))||new Set(ss.map(s=>norm(s.name))).size!==ss.length||new Set(ss.map(s=>s.id)).size!==ss.length){notify('Kiểm tra tên trùng, tên trống hoặc giới tính.');return false}
 let id='p:'+when.slice(0,7),old=db[id]?.payload
 let busyAt=prev&&JSON.stringify(prev.data.busyMap)===JSON.stringify(data.busyMap)?prev.busyAt:date()
 let ids=new Map(ss.map(s=>[s.id,s]))
 let slots=jobs.map(j=>({d:j.d,t:j.t,list:j.ids.map(k=>ids.get(k)).filter(Boolean).map(person)}))
 if(!slots.length&&old?.jobs.length)slots=old.jobs;slots=slots.filter(j=>j.list.length)
 return put(id,{data,jobs:slots,busyAt,step},when,manual,immediate?0:6000)
}
function person(s){return {id:String(s.id),name:s.name,gender:s.gender}}
function manualPlan(){if(!frame.contentWindow.snapshot?.(true))notify('Chưa có danh sách hợp lệ hoặc đang chia lịch.')}
function home(){
 if(page==='plan'&&frame.contentWindow.g?.running)return notify('Vui lòng đợi chia lịch hoàn tất.')
 if(page==='plan'){if(frame.contentWindow.snapshot?.()===false&&!confirm('Chưa thể lưu thay đổi này. Vẫn rời trang?'))return;frame.src='about:blank'}
 page='home';plan.hidden=true;app.hidden=false;let p=initialPlan(),n=roster().filter(s=>s.gender==='Nam').length
 let v=allPlans()[0],last=Object.values(db).filter(x=>x.id.startsWith('a:')&&x.payload.final).sort((a,b)=>b.at-a.at)[0]
 let row=(label,value,item,pending=false)=>`<div class="row stat"><b>${!item?'○':pending||out[item.id]||!meta[item.id]?'◷':'✅'} ${label}</b><span>${value}</span></div>`
 let icon=path=>`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="8" width="36" height="35" rx="6"/><path d="${path}"/></svg>`
 app.innerHTML=`<header><h1>QUẢN LÝ LỄ SINH</h1><div class="row acct"><span>${esc(email)}</span><button onclick="logout()">Đăng xuất</button></div></header>
 <section><div class=row><h3>Google Drive</h3><button onclick="reconnect()">${needsDrive?'Cấp quyền Drive':!token?'Đăng nhập lại':!online?'Thử lại':'Đồng bộ'}</button></div>
 <small>${syncError?esc(syncError):!token?'Hết phiên đăng nhập':!online||!navigator.onLine?'Chưa đồng bộ được':Object.keys(out).length?'Có dữ liệu chờ sao lưu':'Đã kiểm tra đồng bộ'}</small>
 ${!online&&!p?'<p class="notice">Chưa kiểm tra được bản sao lưu trên Drive. <a href="index.html" target="_blank" rel="noopener">Chia lịch 4.00 trên thiết bị</a> chỉ lưu trên máy, không tự đồng bộ.</p>':''}
 ${row('DANH SÁCH',p?'<b class=boy>'+n+' nam</b> · <b class=girl>'+(roster().length-n)+' nữ</b>':'Chưa có',v)}
 ${row('LỊCH BẬN',p?fmt(p.busyAt):'—',v)}
 ${row('LỊCH GIÚP LỄ',p?.jobs.length?'Tháng '+v.when.slice(5,7)+'/'+v.when.slice(0,4):'Chưa chia',p?.jobs.length?v:null)}
 ${row('ĐIỂM DANH',last?fmt(last.when):'—',last,Object.keys(out).some(k=>k.startsWith('a:')))}
 </section><div class=tiles><button onclick="openModule('att')">${icon('M17 5h14v8H17z M15 26l7 6 12-13')}ĐIỂM DANH</button><button onclick="openModule('plan')">${icon('M16 4v9M32 4v9M6 19h36M17 26h2m10 0h2M17 34h2m10 0h2')}CHIA LỊCH</button></div>
 <footer><a href="../">‹ Trợ lý Linh mục</a><small>v1.04</small></footer>`
}
function logout(){
 if(Object.keys(out).length&&!confirm('Còn dữ liệu chưa đồng bộ, sẽ lưu trên thiết bị đến lần đăng nhập tiếp theo. Đăng xuất?'))return
 if(busy)return notify('Đang đồng bộ. Vui lòng đợi.')
 token='';location.reload()
}
async function reconnect(){if(busy)return;if(needsDrive||!token)return login(needsDrive);await refresh();home()}
async function openModule(which){
 if(busy)return notify('Đang đồng bộ, vui lòng đợi.')
 if(which==='plan'&&!initialPlan()&&(needsDrive||!token))return login(needsDrive)
 page='loading';app.innerHTML='<section>Đang kiểm tra dữ liệu mới nhất…</section>'
 await refresh()
 if(which==='plan'){
 if(!initialPlan()&&!online){home();return notify(syncError||'Hãy thử đồng bộ lại hoặc dùng bản trên thiết bị.')}
 if(!initialPlan()&&localStorage.altar_state_v370&&!localStorage[space+'planner:altar_state_v370']&&confirm('Nhập một bản sao từ CHIA LỊCH 4.00 trên máy này vào '+email+'? Bản gốc vẫn được giữ.'))localStorage[space+'planner:altar_state_v370']=localStorage.altar_state_v370
 page='plan';app.hidden=true;plan.hidden=false;frame.src='planner.html';statusLine()
 }else{page='att';begin()}
}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
signIn()

