let mode,day,stats,opened,back,focusId,start,end,period,filter,subject,clock
const titles=()=>db.titles?.payload??['LỄ CN 07:30','HỌP LỄ SINH'],labels=['Có mặt','Vắng không phép','Vắng có phép']
const order=(a,b)=>(a.d+a.t).localeCompare(b.d+b.t)
function records(){
 let map=new Map()
 for(let v of allPlans().reverse())for(let j of v.payload.jobs){
 let id='a:'+j.d+':'+j.t
 map.set(id,{id,base:{...j,k:0,title:'Phiên giúp lễ',marks:{}}})}
 for(let v of Object.values(db))if(v.id.startsWith('a:')&&!v.payload.discarded)map.set(v.id,v.payload)
 return [...map.values()].map(x=>({...x,r:x.draft||x.final||x.base})).filter(x=>x.r&&x.r.k===mode).sort((a,b)=>order(a.r,b.r))
}
const due=r=>r.d+'T'+r.t<=vn(),count=(r,s)=>r.list.filter(a=>(r.marks[a.id]||0)===s).length
function begin(){
 clock=date();start=clock.slice(0,8)+'01';end=clock;filter=0;period=0;subject='';change(0)
}
function change(i){
 mode=i;day=date();stats=false;opened=back=focusId=null;subject=''
 if(i&&!records().length&&roster().length)return fresh()
 render()
}
function fresh(){
 if(!roster().length)return notify('Nhập danh sách trong CHIA LỊCH trước.')
 let cn=new Date(date()+'T12:00Z').getUTCDay()===0,id='a:'+crypto.randomUUID(),t=cn?'07:30':vn().slice(11,16)
 let draft={d:date(),t,title:titles().find(a=>a===(cn?'LỄ CN 07:30':'HỌP LỄ SINH'))||'',list:roster().map(person),k:1,marks:{}}
 focusId=id;put(id,{id,draft},draft.d,8000);render()
}
function lookup(id){return records().find(x=>x.id===id)}
function storeDraft(x,r,delay=4000){return put(x.id,{id:x.id,draft:r,final:x.final,conflict:x.conflict},r.d||date(),delay)}
function mark(id,i){
 let x=lookup(id);if(!x||!due(x.r)||x.final&&!x.draft)return
 let r=structuredClone(x.r),a=r.list[i]
 r.marks[a.id]=((r.marks[a.id]||0)+1)%3;storeDraft(x,r);render()
}
function edit(id){let x=lookup(id);storeDraft(x,structuredClone(x.final));focusId=id;render()}
function cancel(id){
 let x=lookup(id)
 if(x.final)put(id,{id,final:x.final},x.final.d)
 else put(id,{id,discarded:true},x.r.d||date())
 focusId=null;render()
}
function complete(id){
 let x=lookup(id),r=structuredClone(x.r)
 if(!r.title.trim()||!r.d||!r.t)return notify('Cần ngày, giờ và tiêu đề.')
 if(!due(r))return notify('Chưa đến giờ điểm danh.')
 r.title=r.title.trim()
 if(mode&&records().some(y=>y.id!==id&&y.r.d===r.d&&y.r.t===r.t&&norm(y.r.title)===norm(r.title))&&!confirm('Đã có buổi cùng ngày, giờ và tiêu đề. Vẫn lưu thành buổi riêng?'))return
 if(mode&&!titles().some(t=>norm(t)===norm(r.title))&&(!x.final||x.final.title!==r.title))put('titles',[...titles(),r.title])
 if(!put(id,{id,final:r,conflict:x.conflict},r.d))return
 focusId=mode?-1:null
 if(back)return goBack()
 render();if(!navigator.onLine||!token)notify('Chưa sao lưu Drive. Đã lưu trên thiết bị.')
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
 return `<button aria-label="${esc(p.name)} · ${labels[v]}" class="${v?['','red','orange'][v]:p.gender==='Nam'?'boy':'girl'} ${back&&opened===p.id?'flag':''}" onclick="mark('${x.id}',${i})" ${lock?'disabled':''}>${esc(p.name)}</button>`}).join('')}</div>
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
function move(n){let a=new Date(day+'T00:00Z');a.setUTCDate(a.getUTCDate()+n);pick(a.toISOString().slice(0,10))}
function pick(d){if(d){day=d;focusId=back=null;render()}}
function emptyDay(all){
 if(mode)return '<section>Chưa có buổi sinh hoạt.</section>'
 if(!all.length)return '<section>Chưa có phiên được phân công. Hãy kiểm tra lịch trong CHIA LỊCH.</section>'
 const dates=[...new Set(all.map(x=>x.r.d))]
 const nearest=dates.reduce((a,b)=>Math.abs(Date.parse(b)-Date.parse(day))<Math.abs(Date.parse(a)-Date.parse(day))?b:a)
 return `<section>Không có phiên ngày ${fmt(day)}.<p>Lịch đã nạp từ ${fmt(dates[0])} đến ${fmt(dates.at(-1))}.</p><button class="go" onclick="pick('${nearest}')">Xem ngày ${fmt(nearest)}</button></section>`
}
function daily(){
 let all=records(),rows=all.filter(x=>mode||x.r.d===day),missing=all.filter(x=>x.r.d<date()&&!x.final&&due(x.r))
 if(focusId===null)focusId=(mode?rows.filter(x=>x.draft):rows.filter(x=>due(x.r)&&(!x.final||x.draft))).pop()?.id??-1
 if(mode)rows.reverse().sort((a,b)=>Number(b.id===focusId)-Number(a.id===focusId)||Number(!!b.draft)-Number(!!a.draft))
 return (back?'<button class=wide onclick="goBack()">← Trở lại thống kê</button>':'')+
 (mode?'<button class="wide go" onclick="fresh()">＋ Điểm danh buổi mới</button>':`<div class=dates><button onclick="move(-1)">‹</button><label>${fmt(day)}<input type=date value="${day}" onchange="pick(this.value)" onclick="this.showPicker?.()"></label><button onclick="move(1)">›</button></div>
 ${day!==date()?'<button onclick="pick(date())">Hôm nay</button>':''}
 ${missing.length?`<details class=notice><summary>Còn ${missing.length} phiên trước hôm nay chưa điểm danh</summary>${missing.map(x=>`<button onclick="pick('${x.r.d}');focusId='${x.id}';render()">${fmt(x.r.d)} · ${x.r.t}</button>`).join('')}</details>`:''}`)+
 '<div class=stack>'+(rows.map(card).join('')||emptyDay(all))+'</div>'
}

function jump(id){back={y:scrollY};focusId=id;day=lookup(id).r.d;stats=false;render();$(id)?.scrollIntoView({block:'center'})}
function goBack(){let y=back.y;back=null;stats=true;render();scrollTo(0,y)}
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
 return `<section><div class=tools><select onchange="range(this.value)">${opts(['Tháng này','Tuần này','Hôm nay','Tùy chọn'],period)}</select><select onchange="filter=+this.value;render()">${opts(['Tất cả','Vắng không phép','Vắng có phép','Có mặt đầy đủ'],filter)}</select>
 ${mode?`<select onchange="subject=this.value;render()"><option value="">Tất cả tiêu đề</option>${subjects.map(t=>`<option ${subject===t?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}</div>
 <div class=tools><input type=date value="${start}" max="${end}" onchange="if(this.value&&this.validity.valid){period=3;start=this.value}render()">→<input type=date value="${end}" min="${start}" max="${date()}" onchange="if(this.value&&this.validity.valid){period=3;end=this.value}render()"></div>
 <h3>${done.length}/${chosen.length} ${mode?'buổi':'phiên'} đã hoàn tất</h3><small>KP · Không phép　CP · Có phép</small>
 <div class=line><b>Tên</b><b>Có mặt</b><b>KP</b><b>CP</b></div>
 ${arr.map(({p,c,list},i)=>`<button class=line onclick="expandRow(${i})"><span class=${p.gender==='Nam'?'boy':'girl'}>${opened===p.id?'−':'+'} ${esc(p.name)}</span>${c.map(v=>'<span>'+v+'</span>').join('')}</button>${opened===p.id?'<div class=detail>'+list.map(({id,r,s})=>`<button onclick="jump('${id}')"><span>${fmt(r.d)} · ${r.t} ${mode?esc(r.title):''}</span><span>${labels[s]} ›</span></button>`).join('')+'</div>':''}`).join('')||'<p>Chưa có kết quả phù hợp.</p>'}</section>`
}
function render(){
 app.innerHTML=`<header><div class="row acct"><button onclick="home()">‹ Trang chính</button><b>ĐIỂM DANH <small>v5.01</small></b><button onclick="exportFile()">Xuất file</button><span id=queue></span></div>${sample()?'<div class="sampleTag">ĐANG SỬ DỤNG DỮ LIỆU MẪU</div>':''}<nav>${['PHIÊN GIÚP LỄ','SINH HOẠT'].map((t,i)=>`<button class="${mode===i?'on':''}" onclick="change(${i})">${t}</button>`).join('')}</nav></header>
 ${stats?'<button class=wide onclick="stats=false;focusId=null;render()">← Điểm danh</button>'+report():daily()+'<button class="wide report" onclick="stats=true;back=null;render();scrollTo(0,0)">Thống kê theo tên　›</button>'}
 <footer><small>Trắng · Có mặt　Đỏ · Không phép　Cam · Có phép</small></footer>`
 statusLine()
}
setInterval(()=>{if(page!=='att'||document.activeElement.matches('input,select'))return
 if(clock!==date()){if(day===clock)day=date();if(end===clock)end=date();clock=date();focusId=null}
 if(!stats&&!mode){let next=records().filter(x=>x.r.d===day&&due(x.r)&&!x.final).pop()?.id
 if(next&&next!==window.lastDue){window.lastDue=next;if(!back&&!lookup(focusId)?.draft)focusId=next}render()}
},30000)

