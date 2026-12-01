'use strict';
globalThis.CupEngine = (() => {
  function pools(db) {
    return {
      casual:db.items.filter(x=>x.kind==='casual'),
      // The game's base card is character ID + 01. This also works for cards without a legacy theme.
      alt:db.items.filter(WardrobeDB.isAlt)
    };
  }
  function shuffle(items, random=Math.random) {
    const result=[...items];
    for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
    return result;
  }
  function groups(list,count) {
    // Spread short groups/byes across the bracket; shuffled entrants occupy consecutive slots.
    return Array.from({length:count},(_,i)=>list.slice(Math.floor(i*list.length/count),Math.floor((i+1)*list.length/count)));
  }
  function mainTitle(n) {
    if(n===2)return '결승전';
    if(n===4)return '4강';
    return (2**Math.ceil(Math.log2(n)))+'강';
  }
  function open(run) {
    const {entrants,mode,top}=run;
    if(!Array.isArray(entrants)||![8,16].includes(top)||entrants.length<top||new Set(entrants).size!==entrants.length||!['four','duel'].includes(mode))throw Error('참가자 또는 대회 설정이 올바르지 않습니다.');
    const log=[], bracket=[], beats=new Map(), loads=new Map();
    let finalists=[];
    function ahead(a,b){return beats.get(a)?.has(b)||false;}
    function record(win,others){
      const lower=new Set();
      for(const x of others){lower.add(x);for(const y of beats.get(x)||[])lower.add(y);}
      for(const hi of entrants)if(hi===win || ahead(hi,win)){
        if(!beats.has(hi))beats.set(hi,new Set());
        for(const lo of lower)beats.get(hi).add(lo);
      }
    }
    function* match(ids,meta) {
      const win=yield {...meta,ids};
      const others=ids.filter(id=>id!==win);
      log.push({...meta,ids:[...ids],win});
      for(const id of ids)loads.set(id,(loads.get(id)||0)+1);
      record(win,others);
      return win;
    }
    function* exactOrder(list,arity,start) {
      const left=[...list],out=[];
      while(left.length){
        // Only incomparable maxima may be offered together. A unique maximum has a proof path to every remaining item.
        const heads=left.filter(b=>!left.some(a=>ahead(a,b)));
        if(!heads.length)throw Error('비교 기록을 정렬할 수 없습니다.');
        if(heads.length===1){
          const best=heads[0];out.push(best);left.splice(left.indexOf(best),1);continue;
        }
        heads.sort((a,b)=>(loads.get(a)||0)-(loads.get(b)||0));
        yield* match(heads.slice(0,arity),{phase:'rank',title:start===1?'TOP '+top+' 순위 결정전':start+'–'+(start+list.length-1)+'위 결정전',place:start+out.length});
      }
      return out;
    }
    function* round(list,count,title,phase) {
      const pairs=groups(list,count);
      const games=pairs.filter(ids=>ids.length>1).length;
      const tree={title,phase,games:pairs.map(ids=>({ids,winner:ids.length===1?ids[0]:null}))};
      bracket.push(tree);
      const winners=[],losers=[];let index=0;
      for(const game of tree.games){
        const ids=game.ids;
        if(ids.length>1)game.winner=yield* match(ids,{title,phase,index:++index,games});
        winners.push(game.winner);losers.push(...ids.filter(x=>x!==game.winner));
      }
      return {winners,losers};
    }
    function* play() {
      let list=[...entrants];
      if(mode==='four'){
        let r=1;
        while(list.length>top){
          const count=Math.max(top,Math.ceil(list.length/4));
          list=(yield* round(list,count,'예선 '+r+++'라운드','qual')).winners;
        }
        finalists=[...list];
        return yield* exactOrder(list,4,1);
      }
      const bands=[];
      while(list.length>1){
        if(list.length===top)finalists=[...list];
        const count=2**(Math.ceil(Math.log2(list.length))-1);
        const {winners,losers}=yield* round(list,count,mainTitle(list.length),list.length>top?'qual':'rank');
        if(list.length<=top)bands.unshift(losers);
        list=winners;
      }
      const order=[list[0]];
      for(const band of bands)order.push(...(yield* exactOrder(band,2,order.length+1)));
      return order;
    }
    const iterator=play();let step=iterator.next();
    function choose(id){
      if(step.done || !step.value.ids.includes(id))throw Error('현재 경기의 후보를 선택해 주세요.');
      step=iterator.next(id);
    }
    for(const win of run.choices||[])choose(win);
    return {choose,log,bracket,ahead,get finalists(){return finalists;},get game(){return step.done?null:step.value;},get result(){return step.done?step.value:null;}};
  }
  function sample(pool,n,mode,top,division) {
    const entrants=shuffle(pool.map(x=>x.id)).slice(0,n);
    if(entrants.length!==n)throw Error('참가 후보가 부족합니다.');
    return {v:1,id:globalThis.crypto?.randomUUID?.() || 'cup-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),division,mode,top,entrants,choices:[],started:new Date().toISOString()};
  }
  function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
  const estimates=new Map();
  function forecast(run, trials=7){
    const remaining=[];
    for(let i=0;i<trials;i++){
      const p=open(run),rand=rng(911+i*3917+run.entrants.length+run.choices.length);
      let n=0;
      while(p.game){const ids=p.game.ids;p.choose(ids[Math.floor(rand()*ids.length)]);n++;}
      remaining.push(n);
    }
    remaining.sort((a,b)=>a-b);
    return {low:remaining[0],mid:remaining[Math.floor(trials/2)],high:remaining.at(-1)};
  }
  function estimate(n,mode,top){
    const key=[n,mode,top].join('-');
    if(!estimates.has(key))estimates.set(key,forecast({entrants:Array.from({length:n},(_,i)=>i),mode,top,choices:[]},21));
    return estimates.get(key);
  }
  return {pools,shuffle,open,sample,forecast,estimate};
})();
