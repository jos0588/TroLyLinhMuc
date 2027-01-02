// Single account and connection control. Token is deliberately memory-only.
function statusLine(){
 const offline=!navigator.onLine,pending=Object.keys(out).length,ready=!!initialPlan()
 const state=offline?'offline':token&&!needsDrive&&online&&!syncError&&!busy?'online':'error'
 const description=offline?'OFFLINE':busy?'Đang đồng bộ':state==='online'?'Đã kết nối Drive':needsDrive?'Cần cấp quyền Drive':!token?'Chưa kết nối Drive':'Lỗi kết nối Drive'
 const slot=$(page==='plan'?'sync':page==='att'?'queue':'network')
 if(slot){
  if(!slot.querySelector('details'))slot.innerHTML='<details class="connection"><summary><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="#0F9D58" d="M8 2h8L8 16H0z"/><path fill="#F4B400" d="M16 2l8 14h-8L8 2z"/><path fill="#4285F4" d="M0 16h24l-4 6H4z"/></svg><i class="connection-dot"></i><span class="account-email"></span></summary><div role="status"></div></details>'
  const badge=slot.firstElementChild;badge.dataset.state=state
  badge.querySelector('.account-email').textContent=email||'Google Drive'
  badge.querySelector('summary').title=description+' · '+email
  badge.querySelector('summary').setAttribute('aria-label',description+' · '+email+' · Xem chi tiết')
  const sync=page==='home'&&$('homeSync')
  if(sync){
   sync.disabled=offline||busy
   sync.textContent=offline?'Offline':busy?'Đang đồng bộ…':needsDrive||!token?'Kết nối Drive':state==='online'?'Đồng bộ':'Thử lại'
   sync.title=description
   $('cloudCheck').style.display=state==='online'?'':'none'
   sync.closest('section').dataset.state=state
  }
  const newest=Object.values(meta).sort((a,b)=>Date.parse(b.createdTime)-Date.parse(a.createdTime))[0]
  badge.querySelector('div').innerHTML='<strong>'+esc(email||'Google Drive')+'</strong><p class="connection-state">'+esc(description)+'</p>'+
   (profile&&!offline?'<button class="wide drive-action" onclick="reconnect()" '+(busy?'disabled':'')+'>'+(busy?'ĐANG ĐỒNG BỘ':needsDrive||!token?'KẾT NỐI DRIVE':state==='online'?'ĐỒNG BỘ NGAY':'THỬ LẠI')+'</button>':'')+
   '<p>Internet: '+(offline?'Mất kết nối':'Có kết nối')+' · '+pending+' mục chờ sao lưu</p>'+
   '<p>'+esc(syncError|| (ready?'Có thể chia lịch, điểm danh, thống kê và xuất file trên máy.':'Cần đăng nhập và khởi tạo dữ liệu.'))+'</p>'+
   '<p>'+ (state==='online'?'Tự động sao lưu khi thay đổi.':'Dữ liệu lưu trên máy; tự gửi khi có mạng và quyền Drive còn hiệu lực.')+'</p>'+
   (newest?.createdTime?'<p>Sao lưu gần nhất: '+esc(new Date(newest.createdTime).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}))+'</p>':'')+
   (sync?(ready?'<button class="wide" onclick="exportFile()">↓ XUẤT FILE</button>':'<a href="index.html">Chia lịch trên thiết bị</a>')+'<small id="cacheState"></small>':'')+
   (page==='home'&&profile?'<button class="wide" onclick="switchData('+(!demo)+')">'+(demo?'Dùng dữ liệu thật':'Thử dữ liệu mẫu')+'</button><button class="wide" onclick="logout()">Đăng xuất</button>':'')
  if(sync)showCache()
 }
 if($('samplePlan'))$('samplePlan').hidden=!sample()
}
document.addEventListener('click',e=>{for(const badge of document.querySelectorAll('.connection[open]'))if(!badge.contains(e.target))badge.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const badge of document.querySelectorAll('.connection[open]'))badge.open=false})
