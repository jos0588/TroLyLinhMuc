addEventListener('load',()=>{
 if(!parent.space||location.hash==='#seed')return;
 if(cellStartup.pending&&plannerStore.status==='old')cellChooseStartup('keep');
 if(plannerStore.locked)return;
 let initial=parent.initialPlan();
 if(initial){restoreHistory(JSON.stringify(initial.data));undoStack.length=redoStack.length=0;historyCurrent=captureHistory();fourGo(initial.step||0)}
 let last=initial||!servers.length||servers.every(s=>String(s.id).startsWith('sample'))?captureHistory():'',step=currentStep;
 window.snapshot=()=>{
 if(g.running||plannerStore.locked||cellStartup.pending)return false;
 let next=captureHistory();
 if(last===next&&step===currentStep)return true;
 let data=JSON.parse(next), roster=data.servers;
 if(!roster.length)return false;
 let jobs=g.frozen?g.jobs().map(j=>({d:j.date,t:j.time,ids:j.ids})).filter(j=>j.ids.length):[];
 if(parent.acceptPlan(data,jobs,currentStep,step!==currentStep||!!g.frozen&&currentStep===4)){
 last=next;step=currentStep;return true}return false
 };
 setInterval(()=>snapshot(),850);
 addEventListener('pagehide',()=>snapshot());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)snapshot()});
 document.addEventListener('click',()=>setTimeout(()=>snapshot(),80));
 document.addEventListener('change',()=>setTimeout(()=>snapshot(),80));
});

window.validatePlan=d=>{
 const {config,frozen,signature}=d.parish
 const {servers,busyMap,defaultSlots,schedule,sundayMonthSchedule,afternoonMonthSchedule,morningMonthSchedule,morningTargetCounts,sundayArchive}=d
 g.validateSettingsState({servers,busyMap,defaultSlots,config,calendar:{schedule,sundayMonthSchedule,afternoonMonthSchedule,morningMonthSchedule,morningTargetCounts,sundayArchive,frozen:frozen??null,signature:signature??null}})
}
window.seedPlan=(bytes,raw)=>{
 if(location.hash!=='#seed')throw Error()
 if(bytes){
 const book=XLSX.read(new Uint8Array(bytes),{type:'array'})
 const sheet=book.Sheets._CHIA_LICH||book.Sheets._SAO_LUU
 if(sheet){
 const rows=XLSX.utils.sheet_to_json(sheet,{header:1,raw:true})
 raw=JSON.parse(rows.slice(book.Sheets._CHIA_LICH?1:2).map((r,i)=>{if(r[0]!==i||typeof r[1]!=='string')throw Error();return r[1]}).join(''))
 }else g.applySettingsBackup(g.readSettingsBackup(book))
 }
 if(raw!==undefined){
 let d
 if(raw?.format==='PARISH_CALENDAR_3612'){d=raw.state;validatePlan(d)}
 else if(raw?.format==='SAO_LUU_CAI_DAT_V1'&&raw.version===1)g.applySettingsBackup(raw.state)
 else d=validateBackup(raw)
 if(d)restoreHistory(JSON.stringify(d))
 }
 const data=JSON.parse(captureHistory())
 if(!bytes&&raw===undefined){
 data.busyMap={};data.servers=JSON.parse(JSON.stringify(INITIAL_SERVERS))
 data.servers[2].name='C11'
 data.parish.frozen=null;data.parish.signature=null
 }
 validatePlan(data)
 const when=data.parish.config.start,ids=new Map(data.servers.map(s=>[s.id,s]))
 const jobs=data.parish.frozen?g.jobs().map(j=>({d:j.date,t:j.time,list:j.ids.map(id=>ids.get(id)).filter(Boolean).map(parent.person)})).filter(j=>j.list.length):[]
 return {v:1,id:'p:'+when.slice(0,7),when,at:Date.now(),payload:{data,jobs,step:0,busyAt:new Date(Date.now()+25200000).toISOString().slice(0,10)}}
}
