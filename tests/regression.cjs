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
T.supplyBag(run,'b').scoutScroll=1;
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
for(const key of ['inventorA','inventorB','druidA','druidB'])for(const variant of ['face','bust','figure'])assert.ok(fs.existsSync(path.join(game,'img',`art-${key}-${variant}.webp`)));
for(const key of Object.keys(D.Economy.PETS))assert.ok(fs.existsSync(path.join(game,'img',`pet-${key}.webp`)));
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

