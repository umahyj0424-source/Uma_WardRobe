'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const {icon,escape:e}=Atelier;
  const {standard,matches,searchKey,themeFor}=WardrobeDB;
  const key='uma-wardrobe:v0.2:'+location.pathname.replace(/\/index\.html$/,'/');
  const pageSize=20;
  let db,legacyLabels,state,page=1,scope='',certainty='all',query='',view='edit',busy=false,canSave=true,timer;
  let downloads=[],folderImages=new Map();
  const active=()=>state.groups.find(g=>g.id===state.active);
  const lookup=id=>db.byId.get(id) || {id,name:'목록에서 사라진 의상',theme:id,status:'unresolved',paths:[],search:id};
  const selectedGroups=()=>state.groups.map((g,i)=>({...g,rank:i+1})).filter(g=>!state.hideIncomplete || g.picks.length===g.limit);
  const fullTitle=()=>state.title.trim() || '나의 의상 컬렉션';
  const source=path=>folderImages.get(path) || './data/'+path;
  const pending=x=>['unresolved','provisional'].includes(x.status);
  const statusLabel=x=>x.status==='provisional'?'잠정':x.status==='unresolved'?'미확정':x.status==='casual'?'사복':'확정';
  const pad=n=>String(n).padStart(2,'0');
  const blankGroup=(name,scope=name,limit=3)=>({id:'theme:'+name,name,scope,limit,picks:[]});
  function presetGroups(preset) {
    const names=preset==='light'?['일반 승부복','사복','핼러윈','여름','웨딩']:preset==='complete'?db.themes:standard;
    return names.map(name=>blankGroup(name,name,preset==='complete'?Math.min(3,Math.max(1,db.items.filter(x=>matches(x,name)).length)):3));
  }
  function fresh() {
    const groups=presetGroups('standard');
    return {v:2,themeRevision:2,preset:'standard',groups,active:groups[0].id,title:'나의 의상 컬렉션',columns:2,hideIncomplete:false};
  }
  function migrateThemes(saved) {
    // Keep every ranked group. Multiple old scopes can point to one new wardrobe theme.
    const owners = new Map();
    const nextTheme = g => themeFor(g.id.slice('theme:'.length));
    const builtins = saved.groups.filter(g => g.id.startsWith('theme:'));
    for (const g of builtins) {
      const theme = nextTheme(g);
      if (!owners.has(theme) || g.id === 'theme:' + theme) owners.set(theme, g);
    }
    const current = saved.groups.find(g => g.id === saved.active);
    for (const g of saved.groups) {
      g.scope = themeFor(g.scope);
      if (g.id === 'legacy-theme:축제' && g.name === '준대제 (축제)') g.name = '축제 (기존 축제)';
      if (!g.id.startsWith('theme:')) continue;
      const previous = g.id;
      const name = previous.slice('theme:'.length);
      const theme = nextTheme(g);
      const primary = owners.get(theme) === g;
      g.id = primary ? 'theme:' + theme : 'legacy-theme:' + name;
      if (g.name === name) g.name = primary ? theme : theme + ' (' + name + ')';
    }
    if (current) saved.active = current.id;
    if (builtins.length > owners.size && saved.preset === 'complete') saved.preset = 'custom';
  }
  function restore(){
    state=fresh();
    try{
      const raw=localStorage.getItem(key);if(!raw)return;
      const s=JSON.parse(raw);
      if(s.v!==2 || !Array.isArray(s.groups) || !s.groups.length)throw new Error();
      const seen=new Set();
      const groups=s.groups.flatMap(g=>{
        if(!g || typeof g.id!=='string' || !g.id || typeof g.name!=='string' || !g.name.trim() || seen.has(g.id))return [];
        seen.add(g.id);
        const limit=Math.min(10,Math.max(1,Math.trunc(Number(g.limit))||3));
        const picks=[...new Set((Array.isArray(g.picks)?g.picks:[]).filter(id=>typeof id==='string'))].slice(0,limit);
        return [{id:g.id,name:g.name.slice(0,48),scope:typeof g.scope==='string'?g.scope:'*',limit,picks}];
      });
      if(!groups.length)throw new Error();
      state={...state,groups,active:groups.some(g=>g.id===s.active)?s.active:groups[0].id,
        preset:['standard','light','complete','custom'].includes(s.preset)?s.preset:'custom',title:String(s.title??'').slice(0,48),
        columns:[1,2,3].includes(Number(s.columns))?Number(s.columns):2,hideIncomplete:s.hideIncomplete===true};
      if ((s.themeRevision || 0) < 2) {
        migrateThemes(state);
        persist();
      }
    } catch(err){if(err.name==='SecurityError'){canSave=false;}else toast('저장 내용을 복원할 수 없어 기본 프리셋을 열었습니다.');}
  }
  function saved(){
    $('saveStatus').innerHTML=icon(canSave?'save':'info')+ (canSave?'자동 저장':'저장 불가');
    $('saveStatus').title=canSave?'이 브라우저에 저장합니다.':'브라우저에서 로컬 저장을 허용해야 이어할 수 있습니다.';
  }
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(state));canSave=true;}catch{if(canSave)toast('브라우저 저장 공간을 사용할 수 없습니다.');canSave=false;}
    saved();
  }
  function toast(message){
    $('notice').textContent=message;$('notice').classList.add('on');clearTimeout(timer);timer=setTimeout(()=>$('notice').classList.remove('on'),3000);
  }
  function modal(title,html){$('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;if(!$('modal').open)$('modal').showModal();}
  function close(){if(!busy)$('modal').close();}
  function homeScope(){scope=active().scope;query='';certainty='all';page=1;}
  function stepTo(id){
    if(!state.groups.some(g=>g.id===id))return;
    state.active=id;homeScope();persist();draw();$('editor').querySelector('.rail').classList.remove('open');railLabel();
  }
  function railLabel(){const open=document.querySelector('.rail').classList.contains('open');$('railButton').textContent=open?'목록 접기':'목록 열기';$('railButton').setAttribute('aria-expanded',String(open));}
  function btn(action,id,label,img,disabled=false){
    return '<button data-act="'+action+'" data-id="'+e(id)+'" aria-label="'+e(label)+'" title="'+e(label)+'"'+(disabled?' disabled':'')+'>'+icon(img)+'</button>';
  }
  function renderRail(){
    const total=state.groups.reduce((n,g)=>n+g.limit,0),filled=state.groups.reduce((n,g)=>n+g.picks.length,0);
    $('groupCount').textContent=state.groups.length;$('progress').textContent=filled+' / '+total;$('progressBar').max=total;$('progressBar').value=filled;
    $('groupList').innerHTML=state.groups.map((g,i)=>'<div class="group-row '+(g.id===state.active?'active':'')+'"><button class="group-select" data-act="group" data-id="'+e(g.id)+'" aria-pressed="'+(g.id===state.active)+'"><b>'+pad(i+1)+'</b><span>'+e(g.name)+'</span><small>'+g.picks.length+'/'+g.limit+'</small></button><div class="arrows">'+
      btn('group-up',g.id,g.name+' 컨셉 위로','up',!i)+btn('group-down',g.id,g.name+' 컨셉 아래로','down',i===state.groups.length-1)+'</div></div>').join('');
    $('preset').value=state.preset;
  }
  function photo(item,lazy=false,anonymous=false){
    const placeholder='<span class="placeholder">'+icon('hanger')+'<small>이미지 없음</small></span>';
    return '<div class="photo">'+placeholder+(item.paths.length?'<img class="loading" alt="'+e(anonymous?'비교할 의상':item.name+' '+item.theme)+'" '+(lazy?'loading="lazy" ':'')+'decoding="async" data-image-id="'+e(item.id)+'" data-at="0" src="'+e(source(item.paths[0]))+'">':'')+'</div>';
  }
  document.addEventListener('load',ev=>{const img=ev.target;if(img.tagName==='IMG' && img.dataset.imageId){img.className='loaded';img.parentElement?.classList.add('has-img');}},true);
  document.addEventListener('error',ev=>{
    const img=ev.target;if(img.tagName!=='IMG' || !img.dataset.imageId || !db)return;
    const item=lookup(img.dataset.imageId),at=Number(img.dataset.at)+1;
    img.parentElement?.classList.remove('has-img');
    if(at<item.paths.length){img.className='loading';img.dataset.at=at;img.src=source(item.paths[at]);}else img.remove();
  },true);
  function renderSlots(){
    const g=active(),index=state.groups.indexOf(g);
    $('rankKicker').textContent='컨셉 '+pad(index+1)+'위';$('groupName').textContent=g.name;
    $('stepNumber').textContent=(index+1)+' / '+state.groups.length;
    document.querySelector('[data-act=prev]').disabled=index===0;document.querySelector('[data-act=next]').disabled=index===state.groups.length-1;
    $('slots').innerHTML=Array.from({length:g.limit},(_,i)=>{
      const id=g.picks[i];
      if(!id)return '<button class="slot empty" data-act="find" aria-label="'+(i+1)+'위 후보 찾기"><span class="slot-num">'+pad(i+1)+'</span><span class="slot-mark">'+icon('plus')+'의상 선택</span></button>';
      const item=lookup(id);
      return '<div class="slot filled"><div class="slot-thumb">'+photo(item)+'</div><div class="slot-info"><small>'+pad(i+1)+'위</small><strong>'+e(item.name)+'</strong><div class="arrows">'+btn('pick-up',id,item.name+' 의상 순위 올리기','left',!i)+btn('pick-down',id,item.name+' 의상 순위 내리기','right',i===g.picks.length-1)+btn('remove',id,item.name+' 선택 해제','x')+'</div></div></div>';
    }).join('');
  }
  function scopeOptions(current){
    const opts=new Map([['*','전체 의상'],['@alt','추가 옷갈 전체'],...db.themes.map(t=>[t,t])]);
    if(!opts.has(current))opts.set(current,current);
    return [...opts].map(([v,n])=>'<option value="'+e(v)+'" '+(v===current?'selected':'')+'>'+e(n)+'</option>').join('');
  }
  function renderGallery(){
    const g=active(),q=searchKey(query);
    const items=db.items.filter(x=>matches(x,scope) && (!q||x.search.includes(q)) && (certainty==='all'||(certainty==='review'?pending(x):!pending(x))));
    const last=Math.max(1,Math.ceil(items.length/pageSize));page=Math.min(page,last);
    $('candidateCount').textContent=items.length;$('search').value=query;$('certainty').value=certainty;
    $('scope').innerHTML=scopeOptions(scope);
    $('gallery').innerHTML=items.slice((page-1)*pageSize,page*pageSize).map(item=>{
      const rank=g.picks.indexOf(item.id),selected=rank!==-1;
      const detail=[item.name,item.theme,statusLabel(item),item.ja,item.card?'카드 '+item.card:'',item.dress?'의상 '+item.dress:''].filter(Boolean).join(' · ');
      return '<button class="look '+(selected?'selected':'')+'" data-act="pick" data-id="'+e(item.id)+'" aria-pressed="'+selected+'" title="'+e(detail)+'"><span class="look-plate">'+photo(item,true)+'<span class="pickmark">'+(selected?icon('check'):icon('plus'))+'</span></span><span class="caption"><strong>'+e(item.name)+'</strong><span class="theme">'+e(item.theme)+(pending(item)?'<span class="badge">'+statusLabel(item)+'</span>':'')+'</span></span></button>';
    }).join('') || '<div class="empty-msg">조건에 맞는 의상이 없습니다.<br><button class="soft" data-act="clear-filter">전체 의상 보기</button></div>';
    $('pages').innerHTML=last>1?btn('page-prev','','이전 후보 페이지','left',page===1)+'<span>'+page+' / '+last+'</span>'+btn('page-next','','다음 후보 페이지','right',page===last):'';
  }
  function draw(){renderRail();renderSlots();renderGallery();if(view==='result')renderResults();}
  function renderResults(){
    const groups=selectedGroups();
    $('resultTitle').value=state.title;$('columns').value=state.columns;$('hideIncomplete').checked=state.hideIncomplete;
    $('previewTitle').textContent=fullTitle();$('resultCount').textContent='컨셉 '+groups.length+'개 · 선택 의상 '+groups.reduce((n,g)=>n+g.picks.length,0)+'개';
    $('resultGrid').style.setProperty('--cols',state.columns);
    $('resultGrid').innerHTML=groups.map(g=>'<article class="result-card" style="--accent:'+Atelier.color(g.scope)+'"><div class="result-head"><h3><b>'+pad(g.rank)+'</b>'+e(g.name)+'</h3><small>'+g.picks.length+' / '+g.limit+'</small></div><div class="result-picks">'+
      (g.picks.map((id,i)=>{const item=lookup(id);return '<div class="result-item">'+photo(item,true)+'<strong>'+(i+1)+'위 · '+e(item.name)+'</strong><small>'+e(item.theme)+(pending(item)?' · 미확정':'')+'</small></div>';}).join('') || '<p class="empty-msg">선택한 의상 없음</p>')+'</div></article>').join('') || '<p class="empty-result">완성된 컨셉이 없습니다. 미완성 컨셉을 포함하거나 의상을 더 골라주세요.</p>';
  }
  function setView(next){
    view=next;$('editor').hidden=next!=='edit';$('results').hidden=next!=='result';
    $('editTab').setAttribute('aria-current',next==='edit'?'page':'false');$('resultTab').setAttribute('aria-current',next==='result'?'page':'false');
    const ranking=next==='edit'||next==='result';
    $('rankingSub').hidden=!ranking;document.querySelector('.mast-actions').hidden=!ranking;document.querySelector('.hero').hidden=!ranking;
    $('cupView').hidden=next!=='cup';$('reportView').hidden=next!=='report';
    for(const [id,on] of [['rankingTab',ranking],['cupTab',next==='cup'],['reportTab',next==='report']]) $(id).setAttribute('aria-current',on?'page':'false');
    if(next==='result')renderResults();
    WardrobeCup.show(next);
  }
  function changePreset(value){
    if(value==='custom'){state.preset='custom';persist();draw();openSettings(true);return;}
    const groups=presetGroups(value);
    for(const g of groups){const old=state.groups.find(x=>x.id===g.id);if(old)g.picks=old.picks.slice(0,g.limit);}
    const lost=state.groups.reduce((n,old)=>n+old.picks.length-(groups.find(g=>g.id===old.id)?.picks.length||0),0);
    const removed=state.groups.some(old=>!groups.some(g=>g.id===old.id));
    if((removed||lost) && !confirm('프리셋 구성을 적용할까요? 제외된 컨셉과 선택 '+lost+'개가 현재 랭킹에서 빠집니다.')){$('preset').value=state.preset;return;}
    const oldActive=state.active;state.groups=groups;state.preset=value;
    stepTo(groups.find(g=>g.id===oldActive)?.id||groups[0].id);
  }
  function openSettings(add=false){
    const g=active();
    modal(add?'컨셉 추가':'컨셉 설정','<form id="groupForm"><label class="form-label">컨셉 이름<input required maxlength="48" name="name" type="text" value="'+(add?'':e(g.name))+'" placeholder="예: 비 오는 날의 외출"></label><label class="form-label">기본 후보 필터<select name="scope">'+scopeOptions(add?'*':g.scope)+'</select></label><label class="form-label">선택 슬롯 (1–10)<input required type="number" min="1" max="10" step="1" name="limit" value="'+(add?3:g.limit)+'"></label><div class="dialog-actions">'+(!add?'<button class="danger" type="button" data-act="delete-group">컨셉 삭제</button>':'')+'<button class="primary" type="submit">'+(add?'추가':'적용')+'</button></div></form>');
    const form=$('groupForm');
    form.addEventListener('submit',ev=>{
      ev.preventDefault();const name=form.elements.name.value.trim(),limit=Number(form.elements.limit.value);
      if(!name){form.elements.name.focus();return;}
      if(!add && g.picks.length>limit && !confirm((limit+1)+'위 이하의 선택 '+(g.picks.length-limit)+'개를 지울까요?'))return;
      const target=add?{id:'custom:'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),picks:[]}:g;
      Object.assign(target,{name,limit,scope:form.elements.scope.value,picks:target.picks.slice(0,limit)});
      if(add)state.groups.push(target);state.preset='custom';close();stepTo(target.id);
    });
  }
  function showReview(){
    const tally=s=>db.items.filter(x=>x.status===s).length;
    modal('의상 매핑 검수','<div class="stats"><span>테마 확정 '+tally('mapped')+'</span><span>잠정 '+tally('provisional')+'</span><span>미확정 '+tally('unresolved')+'</span><span>사복 '+tally('casual')+'</span></div><p>승부복은 캐릭터 ID와 실제 의상 ID를 함께 조회합니다. ‘잠정’은 원본 후보에 포함되며 캐릭터별 의상 순서와 카드 순서가 일치한 경우입니다. 출시일이 있는 카드는 날짜 순서도 대조합니다.</p><p>검수표에서 실제 카드 ID, 의상 ID, 가능한 원본 인덱스, 대표 이미지 경로를 확인할 수 있습니다.</p><label class="form-label">미확정 카드 대조<input type="search" id="reviewQuery" placeholder="캐릭터명 또는 카드·의상 ID"></label><div id="reviewRows" aria-live="polite"></div><a class="review-file" href="./data/mapping-review.csv" download>v0.3 매핑 검수표 다운로드 (CSV)</a><div class="dialog-actions"><button class="soft" data-act="only-review">미확정 의상 보기</button></div>');
    $('reviewQuery').oninput=ev=>{
      const q=searchKey(ev.target.value);
      if(!q){$('reviewRows').textContent='';return;}
      const rows=db.items.filter(x=>pending(x) && x.search.includes(q));
      $('reviewRows').innerHTML='<small>'+rows.length+'건'+(rows.length>8?' · 처음 8건 표시':'')+'</small>'+
        rows.slice(0,8).map(x=>'<article class="review-row"><strong>'+e(x.name)+' · '+e(x.theme)+' <span class="badge">'+statusLabel(x)+'</span></strong><p>카드 '+e(x.card)+' → 의상 '+e(x.dress)+'</p><p>'+e(x.ja||x.en||'카드명 미기록')+' · '+e(x.date||'출시일 미기록')+'</p><p>원본 후보 '+x.candidates.map(idx=>e(idx+' '+(legacyLabels.get(idx)||''))).join(' / ')+'</p></article>').join('');
    };
  }
  function discardDownloads(){downloads.forEach(URL.revokeObjectURL);downloads=[];}
  async function startExport(){
    if(busy)return;
    const groups=selectedGroups();if(!groups.length){toast('내보낼 컨셉이 없습니다. 미완성 컨셉 제외 설정을 확인하세요.');return;}
    const local=location.protocol==='file:';
    modal('PNG 결과 저장','<p>「'+e(fullTitle())+'」 · '+state.columns+'열 · 컨셉 '+groups.length+'개</p>'+
      (local?'<p class="status-note">파일을 직접 열었다면 이미지 폴더를 선택해 PNG에 원본을 담을 수 있습니다. 로컬 서버와 GitHub Pages에서는 자동으로 읽습니다.</p><label class="form-label">원본 images 폴더 (선택)<input type="file" id="folderInput" webkitdirectory multiple></label><p id="folderStatus" class="status-note">'+(folderImages.size?folderImages.size+'개 파일 연결됨':'')+'</p>':'')+
      '<div class="dialog-actions"><button class="primary" data-act="make-png">'+icon('download')+'PNG 만들기</button></div>');
    if(local)$('folderInput').onchange=ev=>{$('folderStatus').textContent=linkFolder(ev.target.files)+'개 이미지 경로가 목록과 일치합니다.';draw();};
  }
  function linkFolder(files){
    const known=new Set(db.items.flatMap(x=>x.paths)),newPaths=new Map();
    for(const file of files){
      const parts=file.webkitRelativePath.split('/'),candidate='images/'+parts.slice(-3).join('/');
      if(known.has(candidate) && !newPaths.has(candidate))newPaths.set(candidate,URL.createObjectURL(file));
    }
    folderImages.forEach(URL.revokeObjectURL);folderImages=newPaths;return newPaths.size;
  }
  async function makePng(){
    if(busy)return;busy=true;discardDownloads();modal('PNG 생성 중','<p id="exportStat">이미지를 불러오는 중입니다.</p>');$('modal').querySelector('[data-act=close]').disabled=true;
    try{
      const {files,missing}=await WardrobePNG.render({title:fullTitle(),columns:state.columns,groups:selectedGroups(),lookup,source,
        onProgress:(n,total)=>{$('exportStat').textContent='선택 이미지 확인 중 · '+n+' / '+total;}});
      const links=files.map(f=>{const url=URL.createObjectURL(f.blob);downloads.push(url);return '<a class="download-file" href="'+url+'" download="'+e(f.name)+'">'+e(f.name)+' 다운로드</a>';});
      modal('PNG 저장 준비 완료','<p>'+ (missing.length?'고유 의상 '+missing.length+'종의 이미지를 읽을 수 없어 해당 칸에 ‘이미지 없음’을 표시했습니다.':'선택한 의상 이미지를 모두 확인했습니다.')+'</p>'+
        (missing.length?'<details><summary>누락 의상 확인</summary><p>'+missing.map(id=>e(lookup(id).name+' · '+lookup(id).theme+' ('+id+')')).join('<br>')+'</p></details>':'')+(files.length>1?'<p>긴 결과를 '+files.length+'장의 PNG로 나눴습니다.</p>':'')+links.join(''));
    } catch(err){modal('PNG 생성 오류','<p>'+e(err.message)+'</p>');}
    finally{busy=false;$('modal').querySelector('[data-act=close]').disabled=false;}
  }
  function pick(id,remove=false){
    const g=active(),i=g.picks.indexOf(id);
    if(i!==-1){g.picks.splice(i,1);}
    else if(remove || !db.byId.has(id))return;
    else if(g.picks.length===g.limit){toast('슬롯이 모두 찼습니다. 선택을 해제하거나 컨셉 설정에서 슬롯을 늘려주세요.');return;}
    else g.picks.push(id);
    persist();draw();
  }
  function reorder(arr,index,delta){
    const next=index+delta;if(index<0||next<0||next>=arr.length)return false;
    [arr[index],arr[next]]=[arr[next],arr[index]];return true;
  }
  document.addEventListener('click',ev=>{
    const button=ev.target.closest('[data-act]');if(!button||button.disabled||!state)return;
    const a=button.dataset.act,id=button.dataset.id,g=active(),n=state.groups.indexOf(g);
    if(a==='group')stepTo(id);
    else if(a==='group-up'||a==='group-down'){
      if(reorder(state.groups,state.groups.findIndex(row=>row.id===id),a==='group-up'?-1:1)){state.preset='custom';persist();draw();}
    }else if(a==='pick-up'||a==='pick-down'){if(reorder(g.picks,g.picks.indexOf(id),a==='pick-up'?-1:1)){persist();draw();}}
    else if(a==='pick'||a==='remove')pick(id,a==='remove');
    else if(a==='prev'||a==='next'){const dest=state.groups[n+(a==='prev'?-1:1)];if(dest)stepTo(dest.id);}
    else if(a==='page-prev'||a==='page-next'){page+=a==='page-prev'?-1:1;renderGallery();document.querySelector('.collection').scrollIntoView({block:'start'});}
    else if(a==='rail'){document.querySelector('.rail').classList.toggle('open');railLabel();}
    else if(a==='find'){$('search').focus();$('search').scrollIntoView({block:'nearest'});}
    else if(a==='add'||a==='settings')openSettings(a==='add');
    else if(a==='delete-group'){
      if(state.groups.length<2){toast('마지막 컨셉은 유지해야 합니다. 먼저 새 컨셉을 추가하세요.');return;}
      if(confirm('「'+g.name+'」 컨셉과 이 컨셉의 선택을 삭제할까요?')){state.groups.splice(n,1);state.preset='custom';close();stepTo(state.groups[Math.min(n,state.groups.length-1)].id);}
    }else if(a==='reset'){if(confirm('모든 컨셉 순위와 의상 선택을 초기화할까요?')){state=fresh();homeScope();persist();draw();toast('기본 스탠다드 프리셋으로 초기화했습니다.');}}
    else if(a==='view')setView(id);
    else if(a==='close')close();
    else if(a==='review')showReview();
    else if(a==='clear-filter'||a==='only-review'){scope='*';query='';page=1;certainty=a==='only-review'?'review':'all';close();renderGallery();}
    else if(a==='export')startExport();
    else if(a==='make-png')makePng();
    if(ev.detail===0 && !button.isConnected){
      const replacement=[...document.querySelectorAll('[data-act]')].find(el=>el.dataset.act===a && el.dataset.id===id && !el.disabled);
      replacement?.focus({preventScroll:true});
    }
  });
  $('modal').addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
  $('modal').addEventListener('close',()=>{if(!busy)discardDownloads();});
  $('search').oninput=ev=>{query=ev.target.value;page=1;renderGallery();};
  $('scope').onchange=ev=>{scope=ev.target.value;page=1;renderGallery();};
  $('certainty').onchange=ev=>{certainty=ev.target.value;page=1;renderGallery();};
  $('preset').onchange=ev=>changePreset(ev.target.value);
  $('resultTitle').oninput=ev=>{state.title=ev.target.value;persist();$('previewTitle').textContent=fullTitle();};
  $('columns').onchange=ev=>{state.columns=Number(ev.target.value);persist();renderResults();};
  $('hideIncomplete').onchange=ev=>{state.hideIncomplete=ev.target.checked;persist();renderResults();};
  async function init(){
    document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));Atelier.hero();
    try{
      let data;
      if(location.protocol==='file:'){
        await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='./data/catalog-local.js';s.onload=ok;s.onerror=()=>fail(new Error('로컬용 메타데이터를 읽을 수 없습니다.'));document.head.append(s);});data=window.UMA_LOCAL_CATALOG;
      }else{
        const r=await fetch('./data/catalog.json');if(!r.ok)throw new Error('catalog.json 응답 '+r.status);data=await r.json();
      }
      db=WardrobeDB.build(data);legacyLabels=new Map(data.costumes.map(x=>[String(x.costume_index),x.costume_label]));restore();homeScope();draw();saved();WardrobeCup.init({db,lookup,photo,source,setView,toast,linkFolder});setView('edit');$('boot').hidden=true;
    }catch(err){$('boot').textContent='의상 목록을 열 수 없습니다. data 폴더의 메타데이터를 확인하고 새로고침하세요. ('+err.message+')';}
  }
  init();
})();
