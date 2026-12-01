// Run with node tests/worldcup.test.cjs. No installed packages or network required.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');for(const name of ['database','worldcup-engine','style-report'])require(path.join(root,'js',name+'.js'));
const data=JSON.parse(fs.readFileSync(path.join(root,'data/catalog.json'),'utf8')),db=WardrobeDB.build(data),pools=CupEngine.pools(db);
const lookup=id=>db.byId.get(id);
assert.equal(pools.casual.length,136);assert.equal(pools.alt.length,140);assert.equal(db.themes.length,30);assert.equal(db.items.length,412);
assert.deepEqual(pools.alt.map(i=>i.id),db.items.filter(i=>i.category==='race_alt').map(i=>i.id));
const blind={items:db.items.map(x=>({...x,theme:'미확정',status:'unresolved',category:''}))};assert.deepEqual(CupEngine.pools(blind).alt.map(x=>x.id),pools.alt.map(x=>x.id));
assert.equal(db.items.filter(i=>i.theme==='축제').length,8);assert(!db.themes.includes('준대제'));
let seed=304;function random(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;}
const measurements=new Map();let total=0,worst=0,replays=0;
for(const div of ['casual','alt'])for(const n of [8,13,16,17,31,32,33,63,64,pools[div].length])for(const mode of ['four','duel'])for(const top of [8,16].filter(k=>k<=n))for(let trial=0;trial<7;trial++){
  const entrants=CupEngine.shuffle(pools[div].map(i=>i.id),random).slice(0,n);
  const pref=new Map(CupEngine.shuffle(entrants,random).map((id,i)=>[id,i]));
  const user=(a,b)=>pref.get(a)-pref.get(b);
  const run={v:1,id:'test',division:div,entrants,mode,top,choices:[]},p=CupEngine.open(run);
  while(p.game){
    const g=p.game,ids=g.ids;
    assert(ids.length>=2 && ids.length<=(mode==='four'?4:2));assert.equal(new Set(ids).size,ids.length);
    for(const a of ids)for(const b of ids)if(a!==b)assert(!p.ahead(a,b),'no forced or transitive re-comparisons');
    const win=trial===6?ids[Math.floor(random()*ids.length)]:[...ids].sort(user)[0];
    if(trial===0 && run.choices.length===4){
      const replay=CupEngine.open(JSON.parse(JSON.stringify(run)));assert.deepEqual(replay.game,g);replay.choose(win);
      assert.deepEqual(CupEngine.open({...run,choices:[...run.choices,win].slice(0,-1)}).game,g);replays++;
    }
    run.choices.push(win);p.choose(win);assert(run.choices.length<n+180,'terminates');
  }
  assert.equal(p.log.length,run.choices.length);assert.deepEqual(p.log.map(g=>g.win),run.choices);
  assert.equal(p.result.length,top);assert.deepEqual(new Set(p.result),new Set(p.finalists));assert.equal(new Set(p.result).size,top);
  assert.deepEqual(CupEngine.open(run).result,p.result);
  if(mode==='four'){
    for(let i=1;i<top;i++)assert(p.ahead(p.result[i-1],p.result[i]),'adjacent ranks have direct or transitive proof');
    if(trial!==6)assert.deepEqual(p.result,[...p.finalists].sort(user));
  }else{
    const final=p.bracket.at(-1).games[0];assert.equal(p.result[0],final.winner);assert.equal(p.result[1],final.ids.find(id=>id!==final.winner));
    if(trial!==6)assert.equal(p.result[0],[...entrants].sort(user)[0]);
    for(let size=2;size<top;size*=2){
      const round=p.bracket.find(s=>s.games.length===size && s.games.every(g=>g.ids.length===2));
      const band=round.games.map(g=>g.ids.find(x=>x!==g.winner));
      assert.deepEqual(new Set(p.result.slice(size,size*2)),new Set(band));
      for(let i=size+1;i<size*2;i++)assert(p.ahead(p.result[i-1],p.result[i]));
    }
  }
  const est=CupEngine.estimate(n,mode,top),diff=Math.abs(p.log.length-est.mid);worst=Math.max(worst,diff);
  assert(diff<=Math.max(10,Math.ceil(est.mid*.25)),'reasonable forecast');
  const r=CupReport.analyze([{run,play:p}],lookup);
  assert.equal(r.choices,p.log.length);assert.equal(r.phase.qual.games+r.phase.rank.games,r.choices);
  assert.equal(r.themes.reduce((s,x)=>s+x.won,0),r.choices);assert(Math.abs(r.themes.reduce((s,x)=>s+x.expected,0)-r.choices)<1e-7);
  assert.equal(r.themes.reduce((s,x)=>s+x.seen,0),p.log.reduce((s,g)=>s+g.ids.length,0));
  assert.equal(r.themes.reduce((s,x)=>s+x.places,0),top);
  assert.equal(r.title,CupReport.analyze([{run,play:p}],lookup).title);
  if(trial===0 && [16,32,64,136,140].includes(n))measurements.set([div,n,mode,top].join('/'),[est.mid,p.log.length]);
  total++;
}
// Hand-checked mixed-size events: A occurs in 2/3/4-way matches; losing candidates were never mutually compared.
const sample=['a','b','c','d'],testLookup=id=>({id,cid:id,name:id,theme:id==='a'?'웨딩':'여름'});
const events=[{ids:['a','b'],win:'a',phase:'qual'},{ids:['a','b','c'],win:'b',phase:'rank'},{ids:sample,win:'a',phase:'rank'}];
const synthetic={run:{entrants:sample,division:'alt'},play:{result:['a','b'],log:events}};
const s=CupReport.analyze([synthetic],testLookup),w=s.themes.find(x=>x.key==='웨딩');
assert.equal(w.seen,3);assert.equal(w.won,2);assert(Math.abs(w.expected-(1/2+1/3+1/4))<1e-9);
assert.equal(w.wins,4);assert.equal(w.duels,5);assert.equal(s.agree,0);assert.equal(s.repeat,2);
// A wedding-themed wardrobe receives repeated preferences even though a different
// theme won the final. A report title is determined by the whole event stream.
const titlePool=Array.from({length:8},(_,i)=>'look'+i);
const titleLookup=id=>({id,cid:id,name:id,theme:id==='look1'?'웨딩':'새로운 의상'});
const titleLog=Array.from({length:7},(_,i)=>({phase:'qual',ids:['look1','look'+(2+i%6)],win:'look1'}));
titleLog.push({phase:'rank',ids:['look0','look1'],win:'look0'});
const titleRecord={run:{entrants:titlePool,division:'alt'},play:{result:['look0','look1'],log:titleLog}};
assert.equal(CupReport.analyze([titleRecord],titleLookup).title,'지독한 순애파');
assert.equal(CupReport.analyze([{...titleRecord,run:{...titleRecord.run,division:'casual'}}],titleLookup).title,'사복 컬렉터');
const future=WardrobeDB.build({...data,style_tags:{'casual:1001':['스포티','스포티']}});
assert.deepEqual(future.byId.get('casual:1001').styleTags,['스포티']);
console.log(JSON.stringify({simulated:total,replayedUndo:replays,maxForecastError:worst,settings:Object.fromEntries(measurements)},null,2));
