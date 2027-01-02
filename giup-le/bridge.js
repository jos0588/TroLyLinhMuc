addEventListener('load',()=>{
 if(!parent.space)return;
 if(cellStartup.pending&&plannerStore.status==='old')cellChooseStartup('keep');
 if(plannerStore.locked)return;
 let initial=parent.initialPlan();
 if(initial){restoreHistory(JSON.stringify(initial.data));undoStack.length=redoStack.length=0;historyCurrent=captureHistory();fourGo(initial.step||0)}
 let last=initial||!servers.length||servers.every(s=>String(s.id).startsWith('sample'))?captureHistory():'',step=currentStep;
 window.snapshot=(manual=false)=>{
 if(g.running||plannerStore.locked||cellStartup.pending)return false;
 let next=captureHistory();
 if(last===next&&step===currentStep&&!manual)return true;
 let data=JSON.parse(next), roster=data.servers;
 if(!roster.length)return false;
 let jobs=g.frozen?g.jobs().map(j=>({d:j.date,t:j.time,ids:j.ids})).filter(j=>j.ids.length):[];
 if(parent.acceptPlan(data,jobs,currentStep,manual,step!==currentStep||!!g.frozen&&currentStep===4)){
 last=next;step=currentStep;return true}return false
 };
 setInterval(()=>snapshot(),850);
 addEventListener('pagehide',()=>snapshot());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)snapshot()});
 document.addEventListener('click',()=>setTimeout(()=>snapshot(),80));
 document.addEventListener('change',()=>setTimeout(()=>snapshot(),80));
});
