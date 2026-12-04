// Скрипт привязывается к Google-таблице. Один раз выполнить setupKik в редакторе,
 // затем развернуть как веб-приложение от имени владельца. URL /exec указать в stats-config.js.
function setupKik(){
  const book=SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('KIK_BOOK',book.getId());
  const tab=book.getSheetByName('events') || book.insertSheet('events');
  if(!tab.getLastRow())tab.appendRow(['id','json']);
}
function eventSheet(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('KIK_BOOK')).getSheetByName('events');}
function jsonOutput(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function doPost(e){
  const raw=e?.postData?.contents;if(!raw || raw.length>120000)return jsonOutput({accepted:[]});
  const rows=JSON.parse(raw).events;if(!Array.isArray(rows)||rows.length>25)return jsonOutput({accepted:[]});
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return jsonOutput({accepted:[]});
  try{
    const tab=eventSheet(),last=tab.getLastRow(),seen=new Set(last>1?tab.getRange(2,1,last-1,1).getValues().flat():[]);
    const add=[],accepted=[];
    for(const r of rows){
      if(!r|| !/^[a-zA-Z0-9:_|-]{5,170}$/.test(r.id)||!Number.isFinite(r.time)||!['session','expedition','door','ability','unavailable','battle','lift','shop','loot','screen','finish','tutorial','offer'].includes(r.type) || typeof r.data!=='object')continue;
      if(!seen.has(r.id)){const clean={id:r.id,version:r.version,device:r.device,run:r.run,test:!!r.test,time:r.time,type:r.type,data:r.data};add.push([r.id,JSON.stringify(clean)]);seen.add(r.id);}
      accepted.push(r.id);
    }
    if(add.length)tab.getRange(last+1,1,add.length,2).setValues(add);
    SpreadsheetApp.flush();return jsonOutput({accepted});
  } finally{lock.releaseLock();}
}
function doGet(e){
  const tab=eventSheet(),last=tab.getLastRow();
  const rows=last<2?[]:tab.getRange(2,2,last-1,1).getValues().flat().map(x=>JSON.parse(x));
  return jsonOutput(aggregateKik(rows,e?.parameter?.test==='1'));
}


// Одинаковые агрегаты для локального отчёта и общей таблицы.
function aggregateKik(rows,includeTests) {
  const counters={abilities:{},available:{},turns:{},doors:{},fallen:{},lifts:{},runs:{},tutorial:{},pets:{},shop:{},blocked:{}};
  const inc=(key,label,n=1)=>{const c=counters[key];c[label]=(c[label] || 0)+n;};
  const ids=new Set();let events=0,sessions=0;
  for (const e of rows) {
    if(!e || typeof e.id!=='string' || ids.has(e.id)||e.test&&!includeTests)continue;
    ids.add(e.id);events++;const d=e.data || {};
    if(e.type==='session')sessions++;
    if(e.type==='ability')inc('abilities',[d.cls,d.control,d.ability].join(' | '));
    if(e.type==='unavailable')inc('blocked',[d.ability,d.reason].join(' | '));
    if(e.type==='battle'){
      const groups=new Set(),abilities=new Set(); for(const h of (d.heroes||[])){groups.add(h.cls+' | '+h.control);for(const id of h.abilities||[])abilities.add([h.cls,h.control,id].join(' | '));} for(const k of groups)inc('turns',k);for(const k of abilities)inc('available',k);
      for(const cls of d.fallen||[])inc('fallen',d.floor+' | '+cls);
    }
    if(e.type==='door')inc('doors',d.floor+' | '+d.choice);
    if(e.type==='lift')inc('lifts',d.floor+' | '+d.choice);
    if(e.type==='finish')inc('runs',[d.difficulty,(d.party||[]).join('+'),d.result].join(' | '));
    if(e.type==='expedition')for(const pet of d.pets||[])if(pet)inc('pets',pet);
    if(e.type==='tutorial')inc('tutorial',d.step+' | '+d.outcome);
    if(e.type==='shop' || e.type==='loot')inc('shop',[d.action,d.item || '—',d.outcome].join(' | '));
  }
  return {events,sessions,...counters};
}

