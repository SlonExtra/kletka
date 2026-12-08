// Запуск из любой папки: node v2/tests/regression.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const game = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
const context = vm.createContext({console});
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
for (const script of scripts) {
  new vm.Script(script);
  if (!context.DND?.Tower) vm.runInContext(script, context);
}
const {Engine:E, DND:D} = context;
const T = D.Tower;
const source = {x:0,y:2}, target = {x:4,y:2};
const board = {grid:['.....','...#.','.....','.....','.....'],w:5,h:5};
assert.equal(E.coverSource(board, source, target), null, 'Стена в стороне от линии выстрела');
board.grid[2] = '...b.';
assert.equal(E.coverSource(board, source, target).x, 3, 'Укрытие на линии');
assert.equal(E.coverSource(board, {x:3,y:2}, target), null, 'Соседняя клетка');
board.grid=['.....','.....','...b.','.....','.....'];
assert.equal(E.coverSource(board,{x:1,y:1},{x:3,y:3}).x,3,'Луч касается угла ящика');
const testOpenAll=D.TEST_OPEN_ALL;D.TEST_OPEN_ALL=false; // проверяем обычное открытие башен, без режима теста
const run=T.newRun({seed:2345,players:[{pid:'a',name:'А'},{pid:'b',name:'Б'}],party:D.DEFAULT_PARTY.map((h,i)=>({...h,owner:i%2?'b':'a'})),difficulty:'tactician',bankHost:'a',base:T.newBase(),bases:{b:T.newBase()}});
const initial={a:run.base.gold,b:T.baseFor(run,'b').gold};
run.wallet.a=6;run.wallet.b=9;
T.supplyBag(run,'h1').scoutScroll=1; // сумки теперь у героев: h1 — герой игрока b
assert.equal(T.cargoOf(run).supplies.scoutScroll,1);
T.endExpedition(run,'win');
assert.equal(run.base.gold,initial.a+6);
assert.equal(T.baseFor(run,'b').gold,initial.b+9);
assert.equal(run.base.unlockedTower,1);
assert.equal(T.baseFor(run,'b').unlockedTower,1);
D.TEST_OPEN_ALL=testOpenAll;
if(D.TEST_OPEN_ALL){const fresh=T.newBase();assert.equal(fresh.unlockedTower,D.FIELD_TOWERS.length-1,'В тесте открыты все башни');assert.equal(fresh.kennel.owned.length,Object.keys(D.Economy.PETS).length,'В тесте открыты все питомцы');}
for(const m of Object.values(D.MAPS))assert.ok(!(m.edges||[]).some(e=>e.type==='door')&&!(m.objects||[]).some(o=>o.type==='lever'),'На картах нет дверей и рычагов: '+m.key);
const before=JSON.stringify(run.receipts);
T.endExpedition(run,'win');
assert.equal(JSON.stringify(run.receipts),before);
assert.equal(run.base.gold,initial.a+6);
// сумки по героям, общая куча этажа, надеть прямо из кучи
{const ECO=D.Economy;const r=T.newRun({seed:11,party:D.DEFAULT_PARTY.map(h=>({...h})),base:T.newBase()});
 assert.equal(Object.keys(r.bags).join(),'h0,h1,h2,h3','у каждого героя своя сумка');
 assert.equal(ECO.capacity(r,'h0'),12+(r.party[0].spec.pet==='donkey'?3:0),'12 клеток на героя');
 assert.equal(T.moveStock(r,'p1','take','supply','potionHealing',1,'h2'),null);assert.equal(r.provisions.h2.potionHealing,1,'зелье в сумке выбранного героя');
 assert.equal(T.moveStock(r,'p1','take','item','cloakProtection',1,'h1'),null);assert.equal(T.transfer(r,'p1','h1',0,'h3'),null);assert.equal(JSON.stringify(r.bags.h3),'["cloakProtection"]','передача между героями');
 T.depart(r);ECO.give(ECO.pile(r),'w1:longsword');const fi=r.party.findIndex(h=>h.spec.cls==='fighter');
 assert.equal(T.equipFromPile(r,fi,'w1:longsword','main','p1'),null);assert.equal(r.party[fi].spec.equip.main,'w1:longsword','надето прямо из кучи');
 assert.equal(ECO.ids(r.floorCache).includes('w1:longsword'),false);
 ECO.give(ECO.pile(r),'potionHealing');r.pending={type:'reward',options:[],taken:0};T.nextFloor(r);assert.equal(r.floorCache,undefined,'куча пропадает на следующем этаже');
 const o=T.newRun({seed:12,party:D.DEFAULT_PARTY.map(h=>({...h})),base:T.newBase()});o.economyVersion=1;o.bags={p1:['w1:longsword','cloakProtection']};o.provisions={p1:{potionHealing:2}};T.depart(o);T.migrate(o);
 assert.equal(o.economyVersion,2);assert.equal(ECO.ids(ECO.ownCargo(o,'p1')).length,4,'старая общая сумка разложена по героям');}
for(const key of ['inventorA','inventorB','druidA','druidB'])for(const variant of ['face','bust','figure'])assert.ok(fs.existsSync(path.join(game,'img',`art-${key}-${variant}.webp`)));
for(const key of Object.keys(D.Economy.PETS))assert.ok(fs.existsSync(path.join(game,'img',`pet-${key}.webp`)));
for(const key of Object.keys(D.Economy.PETS))for(const pose of ['happy','sad','scared','alarm','sleepy','celebrate','worried','trick','petted','resting'])assert.ok(fs.existsSync(path.join(game,'img',`pet-${key}-${pose}.webp`)),`pet-${key}-${pose}`);
for(const key of ['drowned','riverCrab','tideSerpent','emberSoul','forgeGolem','forgeExile','harpy','stormBird'])assert.ok(fs.existsSync(path.join(game,'img',`art-${key}-face.webp`)));
for(const match of html.matchAll(/url\(['"]?(img\/[\w.-]+)['"]?\)/g))assert.ok(fs.existsSync(path.join(game,match[1])),match[1]);
for(let i=0;i<D.FIELD_TOWERS.length;i++)assert.ok(fs.existsSync(path.join(game,'img',`tower-${i}.webp`)));
// Питомцы: отдыхающий питомец заменяется, а у остальных героев питомцы не «сдвигаются».
{const k={owned:['dog','turtle','cat','donkey'],rest:{dog:1}};
 assert.deepEqual(D.Economy.fitPets([{pet:'dog'},{pet:'turtle'},{pet:'cat'},{pet:'donkey'}],k),['none','turtle','cat','donkey']);
 assert.deepEqual(D.Economy.fitPets([{pet:'dog'},{pet:'turtle'},{pet:'turtle'}],k),['cat','turtle','donkey']);}
// Автопилот: проигранный бой на «Исследователе» переигрывается не больше двух раз, потом вылазка заканчивается.
{const r=T.newRun({seed:77,difficulty:Object.keys(T.DIFFICULTY).find(d=>T.DIFFICULTY[d].retry),party:[D.DEFAULT_PARTY[0]]});
 let guard=0,retries=0;
 while(!r.over&&guard++<400){const st=T.autoStep(r);if(st.stop)break;if(st.chest)T.openChest(r,st.chest);
  if(st.battle){const {state:b}=E.createBattle(st.battle);for(const u of b.units)if(u.team==='A'){u.hp=0;u.dead=true;}b.winner='B';T.finishBattle(r,b);retries++;}}
 assert.ok(r.over,'автопилот должен закончить вылазку');assert.ok(retries<=3,'не больше трёх попыток одного боя');}
console.log('Проверены скрипты, укрытия, иллюстрации, личные склады, выдача наград и открытие следующей башни.');

