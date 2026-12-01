'use strict';
globalThis.CupStore=(()=>{
  const scope='uma-wardrobe:cup-v1:'+location.pathname.replace(/\/index\.html$/,'/')+':';
  const activeKey=scope+'active',prefix=scope+'finished:';
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function validate(raw,pools,complete){
    if(!raw||raw.v!==1||!['casual','alt'].includes(raw.division)||!['four','duel'].includes(raw.mode)||![8,16].includes(raw.top)||
       typeof raw.id!=='string'||!/^[A-Za-z0-9-]{1,80}$/.test(raw.id)||!Number.isFinite(Date.parse(raw.started))||
       !Array.isArray(raw.entrants)||raw.entrants.length>pools[raw.division].length||
       !Array.isArray(raw.choices)||raw.choices.length>raw.entrants.length+180)throw Error('회차 형식 또는 대회 설정을 확인해 주세요.');
    const pool=new Set(pools[raw.division].map(x=>x.id));
    if(raw.entrants.some(id=>!pool.has(id)))throw Error('참가 부문에 없는 의상이 들어 있습니다.');
    const run={v:1,id:raw.id,division:raw.division,mode:raw.mode,top:raw.top,entrants:[...raw.entrants],choices:[...raw.choices],started:raw.started};
    const play=CupEngine.open(run);
    if(complete && (!play.result||!Number.isFinite(Date.parse(raw.finished))))throw Error('완료된 회차의 마지막 경기 또는 날짜가 누락됐습니다.');
    if(raw.finished && play.result)run.finished=raw.finished;
    return {run,play};
  }
  function active(){const s=localStorage.getItem(activeKey);return s?JSON.parse(s):null;}
  function writeActive(run){if(run)localStorage.setItem(activeKey,JSON.stringify(run));else localStorage.removeItem(activeKey);}
  function history(){
    const list=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);if(k?.startsWith(prefix))list.push(JSON.parse(localStorage.getItem(k)));
    }
    return list.sort((a,b)=>Date.parse(b.finished)-Date.parse(a.finished)||a.id.localeCompare(b.id));
  }
  function add(run){
    const key=prefix+run.id, before=localStorage.getItem(key);
    if(before){
      const saved=JSON.parse(before);
      if(!['v','id','division','mode','top','started','entrants','choices'].every(k=>same(run[k],saved[k])))
        throw Error('같은 회차에 다른 완료 기록이 있습니다. 기록을 먼저 내보내 주세요.');
      run.finished=saved.finished;
      return;
    }
    localStorage.setItem(key,JSON.stringify(run));
  }
  function remove(id){localStorage.removeItem(prefix+id);}
  function importHistory(value,pools){
    if(value?.format!=='UMA-WARDROBE-CUP/1'||!Array.isArray(value.records))throw Error('옷드컵 기록 JSON을 선택해 주세요.');
    const known=new Map(history().map(r=>[r.id,r])),pending=[];
    for(const raw of value.records){
      const {run}=validate(raw,pools,true);
      if(known.has(run.id)){
        if(!same(validate(known.get(run.id),pools,true).run,run))throw Error('동일한 회차 ID에 다른 기록이 있습니다.');
      }else{known.set(run.id,run);pending.push(run);}
    }
    const added=[];
    try{for(const r of pending){add(r);added.push(r.id);}}
    catch(err){for(const id of added)remove(id);throw err;}
    return added.length;
  }
  return {activeKey,prefix,active,writeActive,history,add,remove,validate,importHistory};
})();
