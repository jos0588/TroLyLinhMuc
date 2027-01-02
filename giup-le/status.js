// The network, Google authorization and pending local edits are separate signals.
function statusLine(){
 const offline=!navigator.onLine,pending=Object.keys(out).length
 const failed=!offline&&(needsDrive||!!token&&(!online||!!syncError)&&!busy)
 const state=offline?'offline':failed?'error':'online'
 const text=offline?'OFFLINE':failed?'LỖI DRIVE':'ONLINE'
 const reason=offline?'Đã ngắt kết nối mạng.':needsDrive?'Chưa được cấp quyền Drive.':!token?'Chưa kết nối Drive.':busy?'Đang đồng bộ…':syncError||(!online?'Chưa đồng bộ được.':pending?'Đang chờ sao lưu.':'Đã đồng bộ với Google Drive.')
 const ready=!!initialPlan()
 const options=ready?'Có thể chia lịch, điểm danh, xem thống kê và xuất tệp trên máy.':offline?'Cần tải dữ liệu lần đầu khi có mạng.':'Đăng nhập Google và nạp dữ liệu để bắt đầu.'
 const hint=!ready?'':offline?'Khi có mạng, ứng dụng sẽ tự gửi thay đổi nếu quyền Drive còn hiệu lực.':!token||needsDrive?'Về trang chính và kết nối Drive để gửi và nhận dữ liệu.':failed?'Thay đổi lưu trên máy. Thử đồng bộ lại ở trang chính.':'Tự sao lưu trên Drive khi có thay đổi.'
 const detail=[reason,options,hint,pending?pending+' mục đang chờ đồng bộ.':''].filter(Boolean)
 const slot=document.getElementById(page==='plan'?'sync':page==='att'?'queue':'network')
 if(slot){
  if(!slot.querySelector('details'))slot.innerHTML='<details class="connection"><summary><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20h.01"/><path class="slash" d="M2 2L22 22"/></svg><strong></strong></summary><div role="status"></div></details>'
  const badge=slot.firstElementChild
  badge.dataset.state=state
  badge.querySelector('strong').textContent=text+(pending?' · '+pending:!offline&&!token&&ready?' · !':'')
  badge.querySelector('summary').setAttribute('aria-label',text+' · '+reason+' Xem chi tiết')
  badge.querySelector('div').innerHTML=detail.map(t=>'<p>'+esc(t)+'</p>').join('')
 }
 if($('cloudState'))$('cloudState').textContent=syncLabel()
 if($('samplePlan'))$('samplePlan').hidden=!sample()
}
document.addEventListener('click',e=>{for(const badge of document.querySelectorAll('.connection[open]'))if(!badge.contains(e.target))badge.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const badge of document.querySelectorAll('.connection[open]'))badge.open=false})
