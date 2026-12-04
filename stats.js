(() => {
  'use strict';
  const version='2026.12', optKey='kik-stats-choice', tag='kik-stats-device';
  const uuid=()=>globalThis.crypto?.randomUUID?.() || 'd-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  let stateInfo=()=>({}), device, opening, flushing=false;
  const pref=()=>localStorage.getItem(optKey);
  function openDb() {
    if (opening) return opening;
    opening=new Promise((resolve,reject)=>{
      const r=indexedDB.open('kik-events-v1',1);
      r.onupgradeneeded=()=>{const s=r.result.createObjectStore('events',{keyPath:'id'});s.createIndex('pending','pending');};
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>{opening=null;reject(r.error);};
    });
    return opening;
  }
  async function use(mode,work) {
    const db=await openDb();
    return new Promise((resolve,reject)=>{const tx=db.transaction('events',mode), store=tx.objectStore('events');
      let result;const set=v=>result=v;
      work(store,set);tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
  }
  function all(){return use('readonly',(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result.sort((a,b)=>a.time-b.time));});}
  const allowed=new Set('session expedition door ability unavailable battle lift shop loot screen finish tutorial offer'.split(' '));
  async function log(type,data={},options={}) {
    if (pref()!=='yes' || !allowed.has(type))return;
    try {
      const ctx=stateInfo(); if(ctx.guest && !options.ui)return;
      device ||= localStorage.getItem(tag) || uuid();localStorage.setItem(tag,device);
      const e={id:options.id || uuid(),device,run:ctx.run || null,version,time:Date.now(),test:!!ctx.test,pending:1,type,data};
      await use('readwrite',s=>{const r=s.getKey(e.id);r.onsuccess=()=>{if(r.result===undefined)s.put(e);};});
    }catch{/* Отключённое хранилище не мешает играть. */}
  }
  async function flush(leaving=false) {
    const endpoint=window.KIK_STATS_ENDPOINT;
    if (!endpoint || pref()!=='yes' || flushing || !navigator.onLine)return;
    flushing=true;
    try {
      for(let i=0;i<10;i++) {
        const rows=await use('readonly',(s,set)=>{const r=s.index('pending').getAll(1,20);r.onsuccess=()=>set(r.result);});
        if(!rows?.length)break;
        const payload=JSON.stringify({events:rows.map(({pending,...e})=>e)});
        if(leaving) {navigator.sendBeacon?.(endpoint,new Blob([payload],{type:'text/plain;charset=UTF-8'}));break;}
        const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:payload,credentials:'omit',referrerPolicy:'no-referrer'});
        if(!resp.ok)break;
        const {accepted}=await resp.json();if(!Array.isArray(accepted)||!accepted.length)break;
        const ids=new Set(accepted);
        await use('readwrite',s=>rows.filter(r=>ids.has(r.id)).forEach(r=>s.put({...r,pending:0})));
      }
      // Отправленные события старше 30 дней больше не нужны: без чистки база в браузере растёт бесконечно.
      const old=Date.now()-30*864e5;
      await use('readwrite',s=>{const r=s.index('pending').openCursor(IDBKeyRange.only(0));r.onsuccess=()=>{const c=r.result;if(!c)return;if(c.value.time<old)c.delete();c.continue();};});
    }catch{/* До подтверждения запись остаётся в очереди. */}finally{flushing=false;}
  }
  function session(){return log('session',{device:matchMedia('(pointer:coarse)').matches?'touch':'desktop',width:innerWidth},{ui:true});}
  function enable(on){localStorage.setItem(optKey,on?'yes':'no');if(on)session().then(()=>flush());}
  async function download(){const rows=await all();const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='kletka-events.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  window.KIKStats={log,all,flush,enable,pref,session,download,configure:f=>{stateInfo=f;}};
  window.addEventListener('online',()=>flush());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush(true);});
  window.addEventListener('pagehide',()=>flush(true));
})();

