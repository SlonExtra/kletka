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

