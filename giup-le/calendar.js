// Use the planner's own slot keys, including extra services and Saturday exceptions.
const dailyServices=(day,c=g.config)=>{let rows=(day===0?c.sunday.map((r,i)=>({...r,kind:'sunday',label:'Lễ '+(i+1),shift:'CN_'+r.time.replace(':','g'),key:r.time})):['morning','evening'].flatMap(k=>c[k].map((r,i)=>({...r,kind:k==='morning'?'morning':'afternoon',label:(k==='morning'?'Sáng':'Chiều')+(c[k].length>1?' '+(i+1):''),shift:i===0?'T'+(day+1)+(k==='morning'?'_Sang':'_Chieu'):'G_'+day+'_'+r.id,key:'T'+(day+1)+(i===0?'':'__'+r.id)}))));for(const q of c.requests.filter(r=>r.day===day)){if(q.type==='change'){const r=rows.find(r=>r.id===q.source);if(r)Object.assign(r,{time:q.time,people:q.people,special:true})}else rows.push({...q,kind:+q.time.slice(0,2)<12?'morning':'afternoon',label:'Lễ thêm',shift:'G_'+day+'_'+q.id,key:'T'+(day+1)+'__'+q.id,special:true})}rows.sort((a,b)=>a.time.localeCompare(b.time));const morning=rows.filter(r=>r.kind==='morning'||r.kind==='sunday'&&r.time<'12:00'),afternoon=rows.filter(r=>r.kind==='afternoon'||r.kind==='sunday'&&r.time>='12:00');const ordinal={};for(const r of rows){r.order=(ordinal[r.kind]||0)+1;ordinal[r.kind]=r.order;r.ruleKey=day+'|'+r.kind+'|'+r.order;r.firstMorning=r===morning[0];r.lastAfternoon=r===afternoon.at(-1);r.lastSunday=day===0&&r===rows.at(-1);if(day===0)r.label='Lễ '+r.order}return rows};
function walkSchedule(config,visit){
 const start=Date.parse(config.start+'T00:00:00Z')
 if(!Number.isFinite(start)||![4,5].includes(config.weeks))return
 for(let offset=0;offset<config.weeks*7;offset++){
  const dt=new Date(start+86400000*offset)
  for(const slot of dailyServices(dt.getUTCDay(),config)){
   visit(slot,1+Math.floor(offset/7),dt.toISOString().slice(0,10))
  }
 }
}
function rebuildJobs(data){
 const people=new Map(data.servers.map(s=>[String(s.id),s])),jobs=[]
 walkSchedule(data.parish.frozen||data.parish.config,(slot,week,d)=>{
  const assigned=data[slot.kind+'MonthSchedule']?.[week]?.[slot.key]
  if(!Array.isArray(assigned))return
  const list=assigned.map(id=>people.get(String(id))).filter(Boolean).map(person)
  if(list.length)jobs.push({d,t:slot.time,list})
 })
 return jobs
}
function repairCalendar(payload){
 if(!payload?.data?.parish)return
 try{
  const jobs=rebuildJobs(payload.data)
  if(jobs.length)payload.jobs=jobs
  else if(payload.jobs==null)payload.jobs=[]
 }catch{/* Retain the independent attendance snapshot if the legacy setup is unreadable. */}
}
function fillSample(data,today){
 const ref=new Date(today+'T00:00:00Z')
 ref.setUTCDate(ref.getUTCDate()-(ref.getUTCDay()+6)%7-7)
 const c=data.parish.config
 c.start=data.sundayStartDate=ref.toISOString().slice(0,10)
 data.sundayWeeksCount=c.weeks=4
 data.parish.frozen=JSON.parse(JSON.stringify(c))
 data.parish.signature=null
 for(const type of ['morning','afternoon','sunday'])data[type+'MonthSchedule']={}
 let turns=[0,0],groups=['Nam','Nữ'].map(g=>data.servers.filter(p=>p.gender===g))
 walkSchedule(c,(slot,week)=>{
  const days=data[slot.kind+'MonthSchedule'][week]??={}
  days[slot.key]=Array.from({length:slot.people},(_,i)=>{
   let k=i%2;return groups[k][turns[k]++%groups[k].length].id
  })
 })
}
