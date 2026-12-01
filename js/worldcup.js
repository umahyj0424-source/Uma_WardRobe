'use strict';
globalThis.WardrobeCup=(()=>{
  const {escape:e,icon}=Atelier,{btn}=CupReportView;
  const $=id=>document.getElementById(id);
  const names={casual:'사복',alt:'옷갈',four:'4지선다',duel:'클래식 1 대 1'};
  const date=t=>new Date(t).toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'});
  let api,pools,run=null,play=null,scene='setup',tab='edit',selected=null,filter='all',reportPage='analysis',locked=false,serial=0,anonymous=false;
  let options={division:'alt',mode:'four',n:32,top:8},lastActive=null,failed=false,syncError='',exportURL='',timer;
  const memo=new Map(),prefetched=new Set();
  const action=(key,text,val='',cl='soft',attrs='')=>'<button type="button" class="'+cl+'" data-cup="'+key+'" data-value="'+e(val)+'" '+attrs+'>'+text+'</button>';
  function optionsRow(key,values,selected,labels){
    return '<div class="cup-options">'+values.map((v,i)=>action('option',labels[i],key+'|'+v,'cup-option','aria-pressed="'+(selected===v)+'"')).join('')+'</div>';
  }
  function derived(raw){
    const saved=memo.get(raw.id);
    if(saved && saved.signature===JSON.stringify(raw))return saved.record;
    const record=CupStore.validate(raw,pools,true);
    memo.set(raw.id,{signature:JSON.stringify(raw),record});return record;
  }
  function records(){try{return CupStore.history().map(derived);}catch(err){failed=true;syncError=err.message;return [];}}
  function snapshot(){return JSON.stringify(CupStore.active());}
  function loadActive(){
    try{const raw=CupStore.active();lastActive=JSON.stringify(raw);run=raw;play=raw?CupStore.validate(raw,pools,false).play:null;anonymous=Boolean(raw?.hideNames);failed=false;syncError='';}
    catch(err){failed=true;syncError=err.message;run=null;play=null;}
  }
  function store(active){
    try{
      if(lastActive!==null && snapshot()!==lastActive){loadActive();scene=run?'play':'setup';api.toast('다른 탭의 진행 기록을 불러왔습니다.');return false;}
      CupStore.writeActive(active);lastActive=JSON.stringify(active);failed=false;syncError='';return true;
    }catch(err){failed=true;syncError=err.message;api.toast('저장 공간을 확인해 주세요. 현재 화면에 기록을 유지합니다.');return false;}
  }
  function finish(){
    if(!play?.result)return;
    run.finished=run.finished||new Date().toISOString();
    try{
      CupStore.add(run);selected=run.id;
      if(store(null)){scene='result';run=null;play=null;}
      else if(failed){scene='result';}
    }catch(err){failed=true;syncError=err.message;scene='result';selected=run.id;}
  }
  function recordForResult(list){
    if(run && play?.result && run.id===selected)return {run,play};
    return list.find(r=>r.run.id===selected)||list[0];
  }
  function localWarning(){return failed?'<p class="cup-warning">자동 저장을 확인해 주세요. '+e(syncError)+' '+(run?action('retry','저장 다시 시도'):'')+'</p>':'';}
  function init(a){
    api=a;pools=CupEngine.pools(a.db);loadActive();if(play?.result)finish();
    window.addEventListener('storage',ev=>{
      if(ev.key===CupStore.activeKey || ev.key===null){
        // Only the voting tab finalizes. A passive tab may receive the final vote and
        // the deletion of the active record as two separate storage events.
        const previous=run?.id;
        if(snapshot()!==lastActive){
          clearTimeout(timer);locked=false;loadActive();
          if(!run){const archived=previous&&records().some(r=>r.run.id===previous);
            if(archived){selected=previous;scene='result';}else scene='setup';
          }
        }
      }
      if(ev.key===null||ev.key===CupStore.activeKey||ev.key.startsWith(CupStore.prefix))render();
    });
    $('cupDialog').addEventListener('close',()=>{if(exportURL){URL.revokeObjectURL(exportURL);exportURL='';}});
  }
  function show(next){
    tab=next;
    if(next==='cup' && !locked && scene==='play' && !run)scene='setup';
    render();
  }
  function render(){
    if(!api || locked)return;
    document.body.classList.toggle('cup-playing',tab==='cup'&&scene==='play'&&!!play?.game);
    if(tab==='cup'){
      if(scene==='result')resultPage();else if(scene==='play' && play?.game)gamePage();else setup();
    }else if(tab==='report')report();
  }
  function estimateText(est){return est.low===est.high?est.mid+'회':'약 '+est.mid+'회';}
  function setup(){
    const pool=pools[options.division],n=Math.min(options.n==='all'?pool.length:options.n,pool.length),top=Math.min(n,options.top);
    const est=n>=8?CupEngine.estimate(n,options.mode,top):null;
    const sample=options.division==='alt'?(pool.find(x=>x.card==='109402')||pool[0]):pool[0];
    $('cupView').innerHTML=localWarning()+'<section class="cup-hero"><div><span class="cup-eyebrow">'+icon('cup')+' UMA WARDROBE v0.3</span><h1>The Grand <em>Fashion Cup</em></h1><p>당신의 취향에 왕관을.</p></div><div class="hero-look">'+(sample?api.photo(sample):'')+'</div></section>'+
      (run && play?.game?'<div class="cup-resume"><div><b>진행 중인 옷드컵</b><small>'+names[run.division]+' · '+names[run.mode]+' · '+run.choices.length+'회 선택</small></div>'+action('resume','이어하기','','primary')+'</div>':'')+
      '<section class="panel cup-setup"><div class="cup-section-head"><h2>대회 설정</h2><span>참가 후보 '+pool.length+'벌</span></div><div class="setup-grid">'+
      '<fieldset><legend>참가 부문</legend>'+optionsRow('division',['casual','alt'],options.division,['사복 · '+pools.casual.length,'옷갈 · '+pools.alt.length])+'</fieldset>'+
      '<fieldset><legend>진행 방식</legend>'+optionsRow('mode',['four','duel'],options.mode,['4지선다 옷드컵','클래식 1 대 1'])+'</fieldset>'+
      '<fieldset><legend>참가 의상 수</legend>'+optionsRow('n',[16,32,64,'all'].filter(v=>v==='all'||v<=pool.length),options.n,[16,32,64,'all'].filter(v=>v==='all'||v<=pool.length).map(v=>v==='all'?'전체 '+pool.length:v+'종'))+'</fieldset>'+
      '<fieldset><legend>최종 순위</legend>'+optionsRow('top',[8,16].filter(v=>v<=n),options.top,[8,16].filter(v=>v<=n).map(v=>'TOP '+v))+'</fieldset></div>'+
      '<div class="cup-launch"><div><strong>예상 선택 '+(est?estimateText(est):'—')+'</strong><small>'+ (options.mode==='four'?'예선을 통과한 의상끼리 비교해 개별 순위를 정합니다.':'결승 후 같은 라운드에서 탈락한 의상끼리 순위 결정전을 치릅니다.')+'</small></div>'+action('start',icon('cup')+' 대회 시작','','primary',est?'':'disabled')+'</div></section>';
  }
  function previewNext(){
    const game=play?.game;if(!game)return;
    const active=run;
    const upcoming=new Set();
    for(const id of game.ids){
      const next=CupEngine.open({...active,choices:[...active.choices,id]}).game;
      next?.ids.forEach(key=>upcoming.add(key));
    }
    for(const id of upcoming){const p=api.lookup(id).paths[0];if(!p||prefetched.has(p))continue;prefetched.add(p);const im=new Image();im.src=api.source(p);}
  }
  function gamePage(){
    const game=play.game;
    const remaining=CupEngine.forecast(run,3),count=run.choices.length;
    const gInfo=game.index?'이번 라운드 '+game.index+' / '+game.games+'경기 · 현재 포함 '+(game.games-game.index+1)+'경기 남음':game.place+'위 후보 비교';
    const token=++serial;
    $('cupView').innerHTML=localWarning()+'<section class="cup-arena"><div class="arena-head"><div><span class="cup-eyebrow">'+icon('cup')+' '+names[run.division]+' 부문 · '+names[run.mode]+'</span><h2>'+e(game.title)+'</h2></div><button class="soft" data-cup="pause">일시 중단</button></div>'+
      '<div class="cup-progress"><progress max="'+(count+remaining.mid)+'" value="'+count+'"></progress><div><span>'+gInfo+'</span><b>'+count+'회 선택 · '+estimateText(remaining)+' 남음</b></div></div>'+
      '<div class="cup-arena-grid '+(run.mode==='duel'?'duel':'four')+' n'+game.ids.length+'">'+game.ids.map((id,i)=>{
        const look=api.lookup(id),name=anonymous?'후보 '+(i+1):look.name;
        return '<div class="cup-entry"><button class="choose-look" type="button" data-cup="vote" data-value="'+e(id)+'" data-turn="'+token+'"><div class="arena-image">'+api.photo(look,false,anonymous)+'</div><span class="look-label"><strong>'+e(name)+'</strong><small>'+e(look.theme)+'</small></span></button>'+action('zoom',icon('zoom'),id,'zoom-look','aria-label="후보 '+(i+1)+' 확대"')+'</div>';
      }).join('')+(run.mode==='duel'?'<span class="vs">VS</span>':'')+'</div>'+
      '<div class="arena-tools">'+action('undo',icon('reset')+' 이전 선택 취소','','soft',count?'':'disabled')+
      action('names',anonymous?'이름 표시':'이름 숨기기','','soft','aria-pressed="'+anonymous+'"')+
      action('bracket',run.mode==='duel'?'대진표':'예선 대진')+action('restart','재시작')+'</div></section>';
    previewNext();
  }
  function dialog(title,html){
    $('cupDialogTitle').textContent=title;$('cupDialogBody').innerHTML=html;
    if(!$('cupDialog').open)$('cupDialog').showModal();
  }
  function bracketView(){
    const rows=play.bracket.map(round=>'<details class="cup-details" open><summary>'+e(round.title)+'</summary>'+round.games.map((g,i)=>{
      const label=id=>anonymous?'참가 '+(run.entrants.indexOf(id)+1):api.lookup(id).name+' · '+api.lookup(id).theme;
      return '<p><b>'+String(i+1).padStart(2,'0')+'</b> '+g.ids.map(id=>id===g.winner?'<strong>'+e(label(id))+' ✓</strong>':e(label(id))).join(' / ')+(g.ids.length===1?' · 부전승':'')+'</p>';
    }).join('')+'</details>').join('');
    const placement=play.log.filter(g=>g.place);
    const details=placement.map(g=>'<p>'+e(g.title)+' · '+e(anonymous?'참가 '+(run.entrants.indexOf(g.win)+1):api.lookup(g.win).name)+' 선택</p>').join('');
    dialog('이번 회차 대진표',rows+(details?'<details class="cup-details"><summary>추가 순위 비교 '+placement.length+'회</summary>'+details+'</details>':'')+'<p class="cup-muted">다음 라운드의 대진은 진출자가 정해지면 표시됩니다.</p>');
  }
  function vote(b,id){
    if(locked||!run||!play?.game||Number(b.dataset.turn)!==serial||!play.game.ids.includes(id))return;
    locked=true;
    if(!store({...run,choices:[...run.choices,id]}) && !failed){locked=false;render();return;}
    run.choices.push(id);play.choose(id);
    for(const node of $('cupView').querySelectorAll('.choose-look')){node.disabled=true;node.classList.add(node===b?'picked':'dropped');}
    $('cupLive').textContent=(anonymous?'선택한 의상':api.lookup(id).name)+' 선택';
    if(play.result)finish();
    timer=setTimeout(()=>{locked=false;render();},window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:120);
  }
  function start(fromCurrent=false){
    if(run?.choices.length&&!confirm('진행 중인 회차를 종료하고 새 대진으로 시작할까요?'))return;
    const settings=fromCurrent&&run?{division:run.division,mode:run.mode,n:run.entrants.length,top:run.top}:options;
    const pool=pools[settings.division],n=settings.n==='all'?pool.length:Math.min(settings.n,pool.length);
    const fresh=CupEngine.sample(pool,n,settings.mode,settings.top,settings.division);fresh.hideNames=anonymous;
    if(!store(fresh)&&!failed){render();return;}
    run=fresh;play=CupEngine.open(run);scene='play';render();
  }
  function resultPage(){
    const rec=recordForResult(records());if(!rec){scene='setup';setup();return;}
    const {run:r,play:p}=rec;selected=r.id;
    const card=(id,i)=>{
      const look=api.lookup(id);
      return '<article class="award-place place-'+i+'"><div class="award-photo">'+api.photo(look,true)+'<b>'+(i===1?icon('crown'):'')+i+'위</b></div><strong>'+e(look.name)+'</strong><small>'+e(look.theme)+'</small></article>';
    };
    $('cupView').innerHTML=localWarning()+'<section class="awards-sheet"><div class="awards-heading"><span class="award-laurel" aria-hidden="true">'+icon('laurel')+'</span><span class="cup-eyebrow">'+icon('crown')+' THE GRAND FASHION CUP</span><h1>옷드컵 시상식</h1><p>'+names[r.division]+' 부문 · '+names[r.mode]+' · '+r.entrants.length+'벌 · '+p.log.length+'회 선택 · '+date(r.finished)+'</p></div><div class="podium">'+[1,0,2].map(i=>card(p.result[i],i+1)).join('')+'</div><div class="award-grid">'+p.result.slice(3).map((id,i)=>card(id,i+4)).join('')+'</div><p class="cup-muted">'+(r.mode==='four'?'예선 통과자 기준 TOP '+r.top+'입니다. 대진이 바뀌면 결과도 달라질 수 있습니다.':'같은 라운드에서 패한 의상은 별도 순위 결정전으로 순위를 매겼습니다.')+'</p></section>'+
      '<div class="cup-actions">'+action('png','시상식 PNG','podium','primary')+action('to-report','취향 리포트 보기',r.id)+action('new','새 옷드컵')+action('undo-finish','마지막 선택 취소',r.id)+'</div>';
  }
  function headerTools(record){
    return '<div class="report-tabs">'+[['analysis','회차 분석'],['history','역대 기록'],['hall','명예의 전당']].map(([v,t])=>action('report-page',t,v,'cup-option','aria-pressed="'+(reportPage===v)+'"')).join('')+'</div><label class="report-filter">부문 <select id="cupDivisionFilter">'+[['all','전체 부문'],['alt','옷갈'],['casual','사복']].map(([v,t])=>'<option value="'+v+'" '+(filter===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
  }
  function report(){
    const list=records().filter(r=>filter==='all'||r.run.division===filter),rec=recordForResult(list);
    let content='';
    if(reportPage==='hall')content=CupReportView.hall(list,api);
    else if(reportPage==='history'){
      content='<div class="history-actions">'+btn('json-out','기록 JSON 내보내기')+'<label class="soft file-btn">JSON 가져오기<input id="cupImport" type="file" accept=".json,application/json"></label>'+btn('clear-history','전체 기록 초기화')+'</div>';
      content+=list.map(({run:r,play:p})=>'<article class="history-row"><div class="history-photo">'+api.photo(api.lookup(p.result[0]),true)+'</div><div><small>'+date(r.finished)+' · '+names[r.division]+' · '+names[r.mode]+'</small><strong>'+e(api.lookup(p.result[0]).name)+' 우승</strong><small>'+r.entrants.length+'벌 · TOP '+r.top+' · '+r.choices.length+'회 선택</small></div><div class="history-actions">'+btn('old-result','시상식',r.id)+btn('to-report','분석',r.id)+btn('remove-record','삭제',r.id)+'</div></article>').join('');
    }else if(rec){
      const {run:r}=rec;selected=r.id;
      content='<label class="choose-record">분석할 회차 <select id="cupRecord">'+list.map(q=>'<option value="'+e(q.run.id)+'" '+(r.id===q.run.id?'selected':'')+'>'+e(date(q.run.finished)+' · '+names[q.run.division]+' · '+api.lookup(q.play.result[0]).name+' · '+q.run.id.slice(0,6))+'</option>').join('')+'</select></label>'+
        CupReportView.view(rec,CupReport.analyze([rec],api.lookup),api)+'<div class="cup-actions">'+action('png','리포트 PNG','report','primary')+action('old-result','시상식 보기',r.id)+'</div>';
    }
    if(!list.length&&reportPage!=='hall')content+='<div class="cup-empty">'+icon('cup')+'<h3>아직 완료한 옷드컵이 없습니다</h3><p>대회를 마치면 선택 기록으로 취향 리포트를 만듭니다.</p>'+btn('new','옷드컵 열기')+'</div>';
    $('reportView').innerHTML=localWarning()+'<div class="report-heading"><span class="cup-eyebrow">THE GRAND FASHION CUP</span><h1>취향 리포트</h1></div><div class="report-controls">'+headerTools(rec)+'</div>'+content;
  }
  function openReport(id){
    selected=id;filter='all';reportPage='analysis';api.setView('report');
  }
  async function png(kind){
    const rec=recordForResult(records());if(!rec)return;
    const make=async()=>{
      dialog('PNG 만들기','<p>원본 의상을 불러오는 중입니다.</p>');
      try{
        const file=await CupPNG.render(kind,rec,CupReport.analyze([rec],api.lookup),api.lookup,api.source);
        if(!$('cupDialog').open)return;
        if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(file.blob);
        dialog('PNG 저장 준비 완료','<p>'+(file.missing.length?file.missing.length+'벌의 이미지를 읽지 못해 해당 칸에 표시했습니다.':'선택한 의상 이미지를 합성했습니다.')+'</p><a class="download-file" href="'+exportURL+'" download="'+e(file.name)+'">'+e(file.name)+' 다운로드</a>');
      }catch(err){dialog('PNG 저장 오류','<p>'+e(err.message)+'</p>');}
    };
    if(location.protocol==='file:'){
      dialog('원본 이미지 연결','<p>로컬 파일을 열었다면 images 폴더를 선택해 사진을 PNG에 담을 수 있습니다.</p><input id="cupFolder" type="file" webkitdirectory multiple><button id="cupMake" class="primary">PNG 만들기</button>');
      $('cupFolder').onchange=ev=>api.linkFolder(ev.target.files);$('cupMake').onclick=make;
    }else await make();
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-cup]');if(!b||!api)return;
    const a=b.dataset.cup,v=b.dataset.value;
    if(locked && !['dialog-close'].includes(a))return;
    try{
      if(a==='option'){const [k,x]=v.split('|');options[k]=['n','top'].includes(k)&&x!=='all'?Number(x):x;render();}
      if(a==='start'||a==='restart')start(a==='restart');
      if(a==='vote')vote(b,v);
      if(a==='zoom')dialog(anonymous?'의상 확대':api.lookup(v).name,'<div class="cup-zoom">'+api.photo(api.lookup(v),false,anonymous)+'</div><p>'+e(api.lookup(v).theme)+'</p>');
      if(a==='names'){anonymous=!anonymous;if(run){run.hideNames=anonymous;store(run);}render();}
      if(a==='bracket')bracketView();
      if(a==='dialog-close')$('cupDialog').close();
      if(a==='pause'||a==='resume'){scene=a==='pause'?'setup':'play';render();}
      if(a==='undo' && run?.choices.length){const next={...run,choices:run.choices.slice(0,-1)};if(store(next)||failed){run=next;play=CupEngine.open(run);}render();}
      if(a==='undo-finish'){
        if(run && run.id!==v && !confirm('진행 중인 대회를 교체하고 이 회차의 마지막 선택으로 돌아갈까요?'))return;
        const entry=recordForResult(records());if(!entry || entry.run.id!==v)return;
        const next={...entry.run,choices:entry.run.choices.slice(0,-1)};delete next.finished;
        if(store(next)){CupStore.remove(v);memo.delete(v);run=next;play=CupEngine.open(next);scene='play';}render();
      }
      if(a==='new'){scene='setup';api.setView('cup');}
      if(a==='to-report')openReport(v);
      if(a==='old-result'){selected=v;scene='result';api.setView('cup');}
      if(a==='report-page'){reportPage=v;render();}
      if(a==='png')png(v);
      if(a==='retry'){if(run && play?.result)finish();else if(run)store(run);render();}
      if(a==='json-out'){
        const file=new Blob([JSON.stringify({format:'UMA-WARDROBE-CUP/1',records:CupStore.history()},null,2)],{type:'application/json'});
        dialog('기록 JSON 내보내기','');if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(file);
        dialog('기록 JSON 내보내기','<a class="download-file" href="'+exportURL+'" download="UMA_FashionCup_history.json">전체 완료 기록 다운로드</a>');
      }
      if(a==='remove-record'&&confirm('이 회차의 결과와 선택 기록을 삭제할까요?')){CupStore.remove(v);memo.delete(v);render();}
      if(a==='clear-history'&&confirm('모든 부문의 완료 기록을 초기화할까요?')){for(const r of CupStore.history())CupStore.remove(r.id);memo.clear();selected=null;render();}
    }catch(err){api.toast(err.message);}
  });
  document.addEventListener('change',async ev=>{
    if(ev.target.id==='cupDivisionFilter'){filter=ev.target.value;selected=null;report();}
    if(ev.target.id==='cupRecord'){selected=ev.target.value;report();}
    if(ev.target.id==='cupImport' && ev.target.files[0]){
      try{const num=CupStore.importHistory(JSON.parse(await ev.target.files[0].text()),pools);api.toast(num+'개 회차를 추가했습니다.');report();}
      catch(err){api.toast('가져오기 실패 · '+err.message);}
    }
  });
  return {init,show};
})();
