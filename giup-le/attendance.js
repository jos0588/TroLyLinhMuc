let mode,day,stats,opened,back,focusId,start,end,period,filter,subject,clock
const titles=()=>db.titles?.payload??['LỄ CN 07:30','HỌP LỄ SINH'],labels=['Có mặt','Vắng không phép','Vắng có phép']
const order=(a,b)=>(a.d+a.t).localeCompare(b.d+b.t)
const activityKind=r=>r.k===0?0:r.k===2?2:r.category===1?1:!/(LỄ|LE)\s*(CN|CHÚA NHẬT|THIẾU NHI)/i.test(r.title)?2:1
const kindTitle=['LỊCH GIÚP LỄ','LỄ THIẾU NHI','HỌP LỄ SINH']
const schedules=()=>Object.values(db).filter(v=>v.id.startsWith('s:')).sort((a,b)=>a.at-b.at)
function allRecords(){
 let map=new Map()
 for(let v of schedules())for(let j of v.payload.jobs){
 let id='a:'+j.d+':'+j.t
 map.set(id,{id,base:{...j,k:0,title:'Phiên giúp lễ',marks:{}}})}
 for(let v of Object.values(db))if(v.id.startsWith('a:')&&!v.payload.discarded)map.set(v.id,v.payload)
 return [...map.values()].map(x=>({...x,r:x.draft||x.final||x.base})).filter(x=>x.r).sort((a,b)=>order(a.r,b.r))
}
function records(){return allRecords().filter(x=>mode===-1||activityKind(x.r)===mode)}
const due=r=>r.d+'T'+r.t<=vn(),count=(r,s)=>r.list.filter(a=>(r.marks[a.id]||0)===s).length
let view='dashboard',week='',statsBack='dashboard'
function begin(){
 if(demo&&!schedules().length&&initialPlan()?.jobs.length){let p=allPlans()[0];put('s:'+p.when,{jobs:p.payload.jobs,roster:roster().map(person)},p.when)}
 clock=date();start=clock.slice(0,8)+'01';end=clock;filter=0;period=0;subject='';mode=-1;view='dashboard';stats=false;focusId=null;back=null;render()
}
function change(i){
 mode=i;day=date();stats=false;opened=back=focusId=null;subject='';view='history';week=weekOf(date());render()
}
function weekOf(d){let dt=new Date(d+'T00:00Z');dt.setUTCDate(dt.getUTCDate()-(dt.getUTCDay()+6)%7);return dt.toISOString().slice(0,10)}
function plusDays(d,n){return new Date(Date.parse(d+'T00:00Z')+n*86400000).toISOString().slice(0,10)}
function enterRecord(id){view='record';focusId=id;day=lookup(id).r.d;render()}
function nextSession(){let x=allRecords().filter(x=>activityKind(x.r)===0&&due(x.r)&&(!x.final||x.draft));return x.filter(x=>x.r.d===date()).at(-1)||x.at(-1)}
function continueSession(){mode=0;let x=nextSession();if(x)enterRecord(x.id);else change(0)}
function fresh(k=mode){
 mode=k;let prev=records().filter(x=>x.draft).at(-1)
 if(prev)return enterRecord(prev.id)
 const list=roster().length?roster():schedules().at(-1)?.payload.roster||[]
 if(!list.length)return notify('Nhập danh sách lễ sinh trước.')
 let cn=k===1,d=date();if(cn){let dt=new Date(d+'T12:00Z');d=plusDays(d,-dt.getUTCDay())}
 let id='a:'+crypto.randomUUID(),t=cn?'07:30':vn().slice(11,16)
 let draft={d,t,title:cn?'LỄ CN 07:30':'HỌP LỄ SINH',list:list.map(person),k,category:k,marks:{}}
 if(put(id,{id,draft},draft.d,8000))enterRecord(id)
}
async function importSchedule(file){
 if(!file||busy)return notify('Đang đồng bộ. Vui lòng thử lại.')
 if(file.size>50000000)return notify('File quá lớn.')
 const box=document.createElement('iframe');box.hidden=true
 let imported
 try{
 if(/\.xlsx$/i.test(file.name)){
 await new Promise((ok,no)=>{let timer=setTimeout(no,20000);box.onload=()=>{clearTimeout(timer);ok()};box.src='planner.html#seed';document.body.append(box)})
 const w=box.contentWindow
 const bytes=await file.arrayBuffer(),book=w.XLSX.read(new Uint8Array(bytes),{type:'array'})
 if(!book.Sheets._CHIA_LICH&&!book.Sheets._SAO_LUU)throw Error('Chọn file Excel lịch giúp lễ đã xuất từ CHIA LỊCH.')
 const p=w.seedPlan(bytes);imported={when:p.when,payload:{jobs:p.payload.jobs,roster:p.payload.data.servers.map(person)}}
 }else{
 const raw=JSON.parse(await file.text())
 if(raw.format==='QLLS'&&raw.version===5){let p=raw.records.filter(x=>x.id?.startsWith('s:')||x.id?.startsWith('p:')).sort((a,b)=>b.at-a.at)[0]
 if(p?.id.startsWith('p:')){repairCalendar(p.payload);imported={when:p.when,payload:{jobs:p.payload.jobs,roster:p.payload.data.servers.map(person)}}}
 else imported=p
 }else if(raw.v===1&&raw.id?.startsWith('s:'))imported=raw
 else if(raw.v===1&&raw.id?.startsWith('p:')){repairCalendar(raw.payload);imported={when:raw.when,payload:{jobs:raw.payload.jobs,roster:raw.payload.data.servers.map(person)}}}
 }
 if(!imported?.payload?.jobs?.length)throw Error('File không có lịch giúp lễ đã chia.')
 const {when,payload}=imported,id='s:'+when
 if(!valid({v:1,id,when,at:Date.now(),rev:'verify',payload},id))throw Error('File không hợp lệ.')
 if(demo!==payload.roster.every(p=>String(p.id).startsWith('sample')))throw Error('Dữ liệu mẫu và dữ liệu thật cần nhập riêng.')
 const overlaps=schedules().some(v=>v.payload.jobs.some(j=>payload.jobs.some(k=>k.d===j.d&&k.t===j.t)))
 if(overlaps&&!confirm('Đã có lịch trùng phiên. Cập nhật lịch nhập; kết quả điểm danh và bản nháp cũ vẫn giữ nguyên?'))return
 if(put(id,payload,when)){notify('Đã nhập '+payload.jobs.length+' phiên giúp lễ.');mode=0;view='dashboard';render()}
 }catch(e){notify(e.message||'File không hợp lệ. Vui lòng chọn lại.')}
 finally{box.remove()}
}
function lookup(id){return records().find(x=>x.id===id)}
function storeDraft(x,r,delay=4000){return put(x.id,{id:x.id,draft:r,final:x.final,conflict:x.conflict},r.d||date(),delay)}
function mark(id,i){
 let x=lookup(id);if(!x||!due(x.r)||x.final&&!x.draft)return
 let r=structuredClone(x.r),a=r.list[i]
 r.marks[a.id]=((r.marks[a.id]||0)+1)%3;storeDraft(x,r);render()
}
function edit(id){let x=lookup(id);if(storeDraft(x,structuredClone(x.final)))enterRecord(id)}
function cancel(id){
 let x=lookup(id)
 if(x.final)put(id,{id,final:x.final},x.final.d)
 else put(id,{id,discarded:true},x.r.d||date())
 focusId=null;view='history';render()
}
function complete(id){
 let x=lookup(id),r=structuredClone(x.r)
 if(!r.title.trim()||!r.d||!r.t)return notify('Cần ngày, giờ và tiêu đề.')
 if(!due(r))return notify('Chưa đến giờ điểm danh.')
 r.title=r.title.trim()
 if(mode&&records().some(y=>y.id!==id&&y.r.d===r.d&&y.r.t===r.t&&norm(y.r.title)===norm(r.title))&&!confirm('Đã có buổi cùng ngày, giờ và tiêu đề. Vẫn lưu thành buổi riêng?'))return
 if(mode&&!titles().some(t=>norm(t)===norm(r.title))&&(!x.final||x.final.title!==r.title))put('titles',[...titles(),r.title])
 if(!put(id,{id,final:r,conflict:x.conflict},r.d))return
 focusId=null
 if(back)return goBack()
 view='dashboard';render();if(!navigator.onLine||!token)notify('Chưa sao lưu Drive. Đã lưu trên thiết bị.')
}
function update(id,k,v){
 let x=lookup(id),r=structuredClone(x.r);r[k]=v
 if(!v&&k!=='title')return render()
 storeDraft(x,r);if(k!=='title')render()
}
function selectTitle(id,i){let t=titles()[i];update(id,'title',t);if(t==='LỄ CN 07:30')update(id,'t','07:30');render()}
function forget(i){
 let t=titles()[i];if(!confirm('Gỡ “'+t+'” khỏi gợi ý? Lịch sử vẫn được giữ.'))return
 put('titles',titles().filter((_,j)=>j!==i));let x=lookup(focusId);if(x?.draft&&!x.final&&x.r.title===t)update(x.id,'title','');render()
}
function grid(x){
 let r=x.r,lock=!due(r)||x.final&&!x.draft
 return `<div class="grid ${mode?'roster':'few'}">${r.list.map((p,i)=>{
 let v=r.marks[p.id]||0
 return `<button aria-label="${esc(p.name)} · ${labels[v]}" class="${v?['','red','orange'][v]:p.gender==='Nam'?'boy':'girl'} ${back&&opened===p.id?'flag':''}" onclick="mark('${x.id}',${i})" ${lock?'disabled':''}>${esc(p.name)}${!mode&&v?'<small>'+['','BỎ PHIÊN','ĐỔI PHIÊN'][v]+'</small>':''}</button>`}).join('')}</div>
 <div class=legend><small>${count(r,0)}/${r.list.length} có mặt</small><small>🔴 ${count(r,1)} không phép</small><small>🟠 ${count(r,2)} có phép</small></div>
 ${!due(r)?'<p>Chưa đến giờ</p>':lock?`<div class=tools><button onclick="edit('${x.id}')">Mở khóa để sửa</button></div>`:`<button class="go wide" onclick="complete('${x.id}')">Hoàn tất điểm danh</button>`}
 ${x.draft?`<button class=wide onclick="cancel('${x.id}')">${x.final?'Hủy chỉnh sửa':'Bỏ bản nháp'}</button>`:''}`
}
function fields(x){
 let r=x.r
 return `<div class=fields>${[['d','Ngày','date'],['t','Giờ','time'],['title','Tiêu đề','text']].map(([k,l,t])=>`<label>${l}<input type=${t} maxlength=80 value="${esc(r[k])}" on${k==='title'?'input':'change'}="update('${x.id}','${k}',this.value)"></label>`).join('')}</div>
 <div class=pick>${titles().map((t,i)=>`<span><button onclick="selectTitle('${x.id}',${i})">${esc(t)}</button><button aria-label="Xóa gợi ý ${esc(t)}" onclick="forget(${i})">×</button></span>`).join('')}</div>`
}
function card(x){
 let {id,r,draft,final}=x,open=focusId===id,future=!due(r),done=final&&!draft
 let info=future?'Chưa đến giờ':done?count(r,0)+'/'+r.list.length+' có mặt':draft?'Bản nháp':'Chưa điểm danh'
 return `<article class="${mode?'entry':''} ${open?'expanded':''}" id="${id}"><button class="${mode?'brief':'head'} ${future?'later':done?'past':open?'active':'miss'}" ${future&&!mode?'disabled':''} onclick="focusId=${open?-1:"'"+id+"'"};render()">
 ${mode?`<strong>${esc(r.title)||'Buổi mới'}</strong><span>${fmt(r.d)} · ${r.t}</span>`:`<i>${future?'–':done?'✓':open?'●':'!'}</i><strong>${r.t}</strong>`}<span>${info}</span></button>
 ${open?`<div class=body>${mode?(draft?fields(x):'<h3>'+esc(r.title)+'</h3>'):''}${grid(x)}</div>`:''}</article>`
}
function dashboard(){
 const all=allRecords(),today=all.filter(x=>activityKind(x.r)===0&&x.r.d===date()),done=today.filter(x=>x.final&&!x.draft).length,next=nextSession(),future=all.find(x=>activityKind(x.r)===0&&!due(x.r)),has=schedules().length
 const line=k=>{let x=all.filter(x=>activityKind(x.r)===k&&x.final).at(-1);return x?fmt(x.final.d)+' · '+count(x.final,0)+'/'+x.final.list.length+' có mặt':'CHƯA THỰC HIỆN'}
 return `<div class="att-dashboard"><section class="att-card service"><div class="row"><h2>▦ LỊCH GIÚP LỄ</h2><button class="minor" onclick="change(0)">Lịch sử ›</button></div><div class="row"><span>${has?'Hôm nay · '+done+'/'+today.length+' phiên hoàn tất':'Chưa nhập lịch giúp lễ'}</span>${next?'<b>'+fmt(next.r.d)+' · '+next.r.t+'</b>':future?'<b>Tiếp theo '+fmt(future.r.d)+' · '+future.r.t+'</b>':''}</div>
 ${next?`<div class="preview-names">${next.r.list.map(p=>'<span class="'+(next.r.marks[p.id]===1?'red':next.r.marks[p.id]===2?'orange':p.gender==='Nam'?'boy':'girl')+'">'+esc(p.name)+'</span>').join('')}</div><button class="primary-att" onclick="continueSession()">TIẾP TỤC ĐIỂM DANH</button><button class="minor" onclick="$('scheduleFile').click()">+ LỊCH GIÚP LỄ</button>`:has?`<p class="done-att">${today.length&&done===today.length?'✓ ĐÃ HOÀN TẤT HÔM NAY':'Không có phiên đến giờ chưa điểm danh'}</p><button class="primary-att" onclick="$('scheduleFile').click()">+ LỊCH GIÚP LỄ</button>`:`<button class="primary-att" onclick="$('scheduleFile').click()">+ LỊCH GIÚP LỄ</button>`}
 <input id="scheduleFile" type="file" accept=".xlsx,.json" hidden onchange="importSchedule(this.files[0]);this.value=''"></section>
 <div class="activity-pair">${[1,2].map(k=>`<section class="att-card activity${k}"><h2>${k===1?'✦':'☷'} ${kindTitle[k]}</h2><p>${line(k)}</p><button class="primary-att" onclick="fresh(${k})">${all.some(x=>activityKind(x.r)===k&&x.draft)?'TIẾP TỤC':'+ BUỔI MỚI'}</button><button class="minor" onclick="change(${k})">Lịch sử ›</button></section>`).join('')}</div></div>
 <button class="wide report" onclick="mode=-1;stats=true;view='stats';back=null;render()">THỐNG KÊ THEO TÊN　›</button>`
}
function shiftWeek(n){week=plusDays(week,n*7);render()}
function weekly(){
 const rows=records(),today=date()
 return `<div class="row week-nav"><button onclick="shiftWeek(-1)">‹</button><label>Tuần ${fmt(week)} – ${fmt(plusDays(week,6))}<input aria-label="Chọn ngày" type="date" value="${week}" onchange="week=weekOf(this.value);render()"></label><button onclick="shiftWeek(1)">›</button></div><button class="minor" onclick="week=weekOf(date());render()">Tuần này</button>
 <div class="week-list">${Array.from({length:7},(_,i)=>{let d=plusDays(week,i),items=rows.filter(x=>x.r.d===d)
 return `<div class="week-day ${d===today?'today':''}"><div class="day-title"><b>${i===6?'CN':'T'+(i+2)}</b><small>${fmt(d).slice(0,5)}</small></div><div class="slots ${i===6?'sunday':''}">${items.map(x=>{let r=x.r,future=!due(r);return `<button id="${x.id}" class="slot ${future?'future':x.final&&!x.draft?'finished':'unfinished'}" ${future?'disabled':''} onclick="enterRecord('${x.id}')"><strong>${r.t} <small>${future?'Chưa tới':x.final&&!x.draft?'✓':x.draft?'Nháp':'Chưa DD'}</small></strong><span class="slot-names">${r.list.map(p=>`<span class="${future?'':r.marks[p.id]===1?'red':r.marks[p.id]===2?'orange':p.gender==='Nam'?'boy':'girl'}">${esc(p.name)}</span>`).join('')}</span></button>`}).join('')||'<small class="no-slots">Không có lịch</small>'}</div></div>`}).join('')}</div>`
}
function history(){
 return `<h2 class="subheading">${kindTitle[mode]}</h2>`+(mode===0?weekly():`<button class="wide go" onclick="fresh()">+ BUỔI MỚI</button><div class="stack">${records().slice().reverse().map(x=>`<button class="brief history-row" onclick="enterRecord('${x.id}')"><strong>${esc(x.r.title)||'Buổi mới'}</strong><span>${fmt(x.r.d)} · ${x.r.t}</span><b>${x.final?count(x.final,0)+'/'+x.final.list.length+' có mặt':'Bản nháp'}</b></button>`).join('')||'<p class="no-slots">Chưa có buổi điểm danh.</p>'}</div>`)
}
function jump(id){back={y:scrollY,mode};let x=allRecords().find(x=>x.id===id);mode=activityKind(x.r);stats=false;enterRecord(id)}
function goBack(){let y=back.y;mode=back.mode;back=null;stats=true;view='stats';render();scrollTo(0,y)}
function range(i){
 period=+i;let d=new Date(date()+'T00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
 if(period<3){start=[date().slice(0,8)+'01',d.toISOString().slice(0,10),date()][period];end=date()}render()
}
function report(){
 let all=records().map(x=>({id:x.id,r:x.final||x.r,done:!!x.final})),subjects=[...new Set(all.map(x=>norm(x.r.title)).filter(Boolean))]
 let chosen=all.filter(({r})=>due(r)&&r.d>=start&&r.d<=end&&(!subject||norm(r.title)===subject)),done=chosen.filter(x=>x.done)
 let rows=new Map()
 for(let {id,r} of done.sort((a,b)=>order(a.r,b.r)))for(let p of r.list){
 let x=rows.get(p.id)||{c:[0,0,0],list:[]},s=r.marks[p.id]||0
 x.p=p;x.c[s]++;x.list.unshift({id,r,s});rows.set(p.id,x)}
 let arr=[...rows.values()].filter(x=>!filter||(filter===3?!x.c[1]&&!x.c[2]:x.c[filter])).sort((a,b)=>b.c[1]-a.c[1]||b.c[2]-a.c[2]||a.p.name.localeCompare(b.p.name,'vi'))
 let opts=(a,v)=>a.map((t,i)=>`<option value="${i}" ${i===v?'selected':''}>${esc(t)}</option>`).join('')
 window.expandRow=i=>{let k=arr[i].p.id;opened=opened===k?null:k;render()}
 return `<section><div class=tools><select aria-label="Loại điểm danh" onchange="mode=+this.value;subject='';opened=null;render()"><option value=-1 ${mode===-1?'selected':''}>Tất cả hoạt động</option>${kindTitle.map((t,i)=>`<option value=${i} ${i===mode?'selected':''}>${t}</option>`).join('')}</select><select onchange="range(this.value)">${opts(['Tháng này','Tuần này','Hôm nay','Tùy chọn'],period)}</select><select onchange="filter=+this.value;render()">${opts(['Tất cả','Vắng không phép','Vắng có phép','Có mặt đầy đủ'],filter)}</select>
 ${mode?`<select onchange="subject=this.value;render()"><option value="">Tất cả tiêu đề</option>${subjects.map(t=>`<option ${subject===t?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}</div>
 <div class=tools><input type=date value="${start}" max="${end}" onchange="if(this.value&&this.validity.valid){period=3;start=this.value}render()">→<input type=date value="${end}" min="${start}" max="${date()}" onchange="if(this.value&&this.validity.valid){period=3;end=this.value}render()"></div>
 <h3>${done.length}/${chosen.length} ${mode===0?'phiên':'buổi / phiên'} đã hoàn tất</h3><small>KP · Không phép　CP · Có phép</small>
 <div class=line><b>Tên</b><b>Có mặt</b><b>KP</b><b>CP</b></div>
 ${arr.map(({p,c,list},i)=>`<button class=line onclick="expandRow(${i})"><span class=${p.gender==='Nam'?'boy':'girl'}>${opened===p.id?'−':'+'} ${esc(p.name)}</span>${c.map(v=>'<span>'+v+'</span>').join('')}</button>${opened===p.id?'<div class=detail>'+list.map(({id,r,s})=>`<button onclick="jump('${id}')"><span>${fmt(r.d)}${activityKind(r)===1?'':' · '+r.t} · ${esc(kindTitle[activityKind(r)])}</span><span>${labels[s]} ›</span></button>`).join('')+'</div>':''}`).join('')||'<p>Chưa có kết quả phù hợp.</p>'}</section>`
}
function render(){
 const x=view==='record'?lookup(focusId):null
 app.innerHTML=`<div class="row account"><button class="backlink" onclick="home()">‹ Quản lý lễ sinh</button><span id="queue"></span></div><div class="row"><h1 class="headline">ĐIỂM DANH <small>v5.03</small></h1><button class="minor" onclick="exportFile()">Xuất file</button></div>
 ${sample()?'<div class="sampleTag">ĐANG SỬ DỤNG DỮ LIỆU MẪU</div>':''}
 ${view==='dashboard'?dashboard():`<button class="backlink" onclick="${back?'goBack()':view==='record'?'view=\'history\';week=weekOf(day);render()':'begin()'}">‹ ${back?'Thống kê':view==='record'?'Lịch sử':'Điểm danh'}</button>`+
 (view==='stats'?report():view==='history'?history():x?`<section class="record-card"><div class=row><h2>${esc(kindTitle[mode])}</h2><strong>${fmt(x.r.d)} · ${x.r.t}</strong></div>${mode&&x.draft?fields(x):''}${mode&&x.final&&!x.draft?'<h3>'+esc(x.r.title)+'</h3>':''}${grid(x)}</section>`:'<section>Không tìm thấy phiên.</section>')}`
 statusLine()
}
setInterval(()=>{if(page==='att'&&view==='dashboard'&&!document.activeElement.matches('input,select')&&!document.querySelector('.connection[open]'))render()},30000)
