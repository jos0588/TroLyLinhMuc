// Single account and connection control. Token is deliberately memory-only.
function statusLine(){
 const offline=!navigator.onLine,pending=Object.keys(out).length,ready=!!initialPlan()
 const state=offline?'offline':token&&!needsDrive&&online&&!syncError&&!busy?'online':'error'
 const description=offline?'OFFLINE':busy?'Đang đồng bộ':state==='online'?'Đã kết nối Drive':needsDrive?'Cần cấp quyền Drive':!token?'Chưa kết nối Drive':'Lỗi kết nối Drive'
 const slot=$('network')||$('queue')||$('sync')
 if(slot){
  if(!slot.querySelector('details'))slot.innerHTML='<details class="connection"><summary><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="#0F9D58" d="M8 2h8L8 16H0z"/><path fill="#F4B400" d="M16 2l8 14h-8L8 2z"/><path fill="#4285F4" d="M0 16h24l-4 6H4z"/></svg><i class="connection-dot"></i><span class="account-email"></span></summary><div role="status"></div></details>'
  const badge=slot.firstElementChild;badge.dataset.state=state
  badge.querySelector('.account-email').textContent=email||'Google Drive'
  badge.querySelector('summary').title=description+' · '+email
  badge.querySelector('summary').setAttribute('aria-label',description+' · '+email+' · Xem chi tiết')
  const p=initialPlan(),v=allPlans()[0],n=roster().filter(s=>s.gender==='Nam').length
  const last=Object.values(db).filter(x=>x.id.startsWith('a:')&&x.payload.final).sort((a,b)=>b.at-a.at)[0]
  const newest=Object.values(meta).sort((a,b)=>Date.parse(b.createdTime)-Date.parse(a.createdTime))[0]
  const row=(k,val)=>'<div class="row stat"><b>'+k+'</b><span>'+val+'</span></div>'
  badge.querySelector('div').innerHTML='<strong>'+esc(email||'Google Drive')+'</strong><p class="connection-state">'+esc(description)+'</p>'+
   '<p>Internet: '+(offline?'Mất kết nối':'Có kết nối')+' · '+pending+' mục chờ sao lưu</p>'+
   '<p>'+esc(syncError|| (ready?'Có thể chia lịch, điểm danh, thống kê và xuất file trên máy.':'Cần đăng nhập và khởi tạo dữ liệu.'))+'</p>'+
   '<p>'+ (state==='online'?'Tự động sao lưu khi thay đổi.':'Dữ liệu lưu trên máy; tự gửi khi có mạng và quyền Drive còn hiệu lực.')+'</p>'+
   (newest?.createdTime?'<p>Sao lưu gần nhất: '+esc(new Date(newest.createdTime).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}))+'</p>':'')+
   (ready?row('DANH SÁCH','<b class=boy>'+n+' nam</b> · <b class=girl>'+(roster().length-n)+' nữ</b>')+row('LỊCH BẬN',esc(p.busyAt?fmt(p.busyAt):'Chưa cập nhật'))+row('LỊCH GIÚP LỄ',p.jobs.length?'Tháng '+v.when.slice(5,7)+'/'+v.when.slice(0,4):'Chưa chia')+row('ĐIỂM DANH',last?fmt(last.when):'CHƯA THỰC HIỆN'):'')+
   (profile?'<button class="wide" onclick="reconnect()">'+(needsDrive?'Cấp quyền Drive':!token?'Kết nối Drive':'Đồng bộ lại')+'</button>':'')+
   (page==='home'&&profile?'<button class="wide" onclick="switchData('+(!demo)+')">'+(demo?'Dùng dữ liệu thật':'Thử dữ liệu mẫu')+'</button><button class="wide" onclick="logout()">Đăng xuất</button>':'')
 }
 if($('samplePlan'))$('samplePlan').hidden=!sample()
}
document.addEventListener('click',e=>{for(const badge of document.querySelectorAll('.connection[open]'))if(!badge.contains(e.target))badge.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const badge of document.querySelectorAll('.connection[open]'))badge.open=false})
