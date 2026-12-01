'use strict';
globalThis.CupReportView=(()=>{
  const {escape:e,icon}=Atelier,{pct,lift}=CupReport;
  const btn=(act,t,id='')=>'<button class="soft" data-cup="'+act+'" data-value="'+e(id)+'">'+t+'</button>';
  function table(headers,rows){return '<div class="cup-tablewrap"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
  function view(record,a,api){
    const {lookup,photo}=api,{run,play}=record,ch=lookup(play.result[0]);
    const bar=(r,value,max,label)=>'<div class="taste-bar"><span>'+e(r.key)+'</span><progress max="'+max+'" value="'+value+'"></progress><b>'+label+'</b></div>';
    const metric=(name,val)=>'<div><small>'+name+'</small><b>'+val+'</b></div>';
    const nameFor=r=>lookup(a.outfits.find(x=>lookup(x.key).cid===r.key).key).name;
    const rows=items=>items.map(r=>[e(r.key),r.seen,r.won,pct(r.won,r.seen),lift(r).toFixed(2)+'×',a.reliable(r)?'집계 가능':'표본 부족']);
    let html='<section class="report-lead"><div class="report-winner">'+photo(ch)+'</div><div><span class="cup-eyebrow">'+icon('medal')+' 취향 칭호</span><h2>'+e(a.title)+'</h2><p>'+e(a.summary)+'</p><small>이번 우승 · '+e(ch.name+' / '+ch.theme)+'</small></div></section>';
    html+='<div class="cup-metrics">'+metric('직접 선택',a.choices+'회')+metric('예선 / 순위 결정',a.phase.qual.games+' / '+a.phase.rank.games)+metric('재비교 일관성',a.repeat?pct(a.agree,a.repeat):'재비교 없음')+metric(a.casual?'상위권 캐릭터':'테마 다양성',a.casual?new Set(play.result.map(id=>lookup(id).cid)).size+'명':pct(a.entropy,1))+'</div>';
    if(!a.casual){
      const rs=a.themes.filter(r=>r.seen),mx=Math.max(1,...rs.map(lift));
      html+='<div class="report-columns"><section class="panel cup-section"><h3>테마별 선호도</h3><p class="cup-muted">무작위로 골랐을 때의 기대치를 1배로 둡니다. '+(a.best?'표본 기준을 충족한 선두는 '+e(a.best.key)+'입니다.':'아직 표본이 부족합니다.')+'</p>'+rs.slice(0,8).map(r=>bar(r,lift(r),mx,lift(r).toFixed(2)+'×')).join('')+'</section>';
      html+='<section class="panel cup-section"><h3>TOP '+run.top+' 테마 구성</h3><p class="cup-muted">상위권 점유율 / 전체 참가 의상 중 비중</p>'+a.themes.filter(r=>r.places).sort((a,b)=>b.places-a.places).map(r=>bar(r,r.places,a.places,pct(r.places,a.places)+' / '+pct(r.entries,a.entries))).join('')+'</section></div>';
      html+='<details class="cup-details"><summary>모든 테마의 선택률과 분석 신뢰도</summary><p>노출 5회 이상, 무작위 기대 선택 1.5회 이상을 집계 기준으로 사용합니다. 보정값은 선택 수를 후보별 1/경기 인원 합계로 나눕니다. 다양성은 테마별 선택 분포의 정규화 엔트로피입니다.</p>'+table(['테마','등장','선택','선택률','보정','표본'],rows(a.themes))+'</details>';
      for(const [key,label] of [['qual','예선'],['rank','순위 결정전']]){const s=a.phase[key];html+='<details class="cup-details"><summary>'+label+' 선택 기록 · '+s.games+'경기</summary>'+table(['테마','등장','선택','선택률','보정','표본'],rows([...s.themes.values()]))+'</details>';}
    }else html+='<section class="panel cup-section"><h3>사복 취향의 근거</h3><p>현재 사복에는 검증된 스타일 태그가 충분하지 않아 캐릭터와 실제 비교 승패를 집계합니다. 여러 회차의 우승과 상위권 진입 기록은 명예의 전당에서 볼 수 있습니다.</p></section>';
    html+='<section class="panel cup-section"><h3>자주 선택한 캐릭터</h3>'+table(['캐릭터','선택 / 등장','보정 선택률','TOP 진입'],[...a.characters].sort((x,y)=>y.won-x.won||y.places-x.places).slice(0,5).map(r=>[e(nameFor(r)),r.won+' / '+r.seen,lift(r).toFixed(2)+'×',r.places]))+'</section>';
    html+='<details class="cup-details"><summary>의상별 직접 비교 승률 · '+a.outfits.length+'벌</summary><p>승자가 이긴 상대만 셉니다. 같은 조에서 함께 탈락한 의상끼리의 우열은 집계하지 않습니다.</p>'+table(['의상','승 / 비교','승률','선택'],a.outfits.map(r=>[e(lookup(r.key).name+' · '+lookup(r.key).theme),r.wins+' / '+r.duels,pct(r.wins,r.duels),r.won]))+'</details>';
    return html;
  }
  function hall(records,api){
    if(!records.length)return '<p class="cup-empty">이 부문에서 대회를 마치면 첫 기록이 생깁니다.</p>';
    const {lookup}=api,a=CupReport.analyze(records,lookup);
    const sections=[['캐릭터별 기록',a.characters,r=>lookup(a.outfits.find(x=>lookup(x.key).cid===r.key).key).name],['의상별 기록',a.outfits,r=>lookup(r.key).name+' · '+lookup(r.key).theme]];
    const often=[...a.outfits].sort((a,b)=>b.won-a.won)[0];
    return '<div class="cup-metrics">'+[['완료한 대회',records.length+'회'],['누적 선택',a.choices+'회'],['재비교 일관성',a.repeat?pct(a.agree,a.repeat)+' ('+a.agree+'/'+a.repeat+')':'재비교 없음']].map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div><p>최다 선택 · <b>'+e(lookup(often.key).name+' / '+lookup(often.key).theme)+'</b> ('+often.won+'회)</p>'+sections.map(([title,rs,name])=>'<details class="cup-details"><summary>'+title+' · 우승과 반복 상위권</summary>'+table(['대상','우승','TOP 진입','선택'],[...rs].filter(r=>r.places||r.won).sort((a,b)=>b.crowns-a.crowns||b.places-a.places||b.won-a.won).map(r=>[e(name(r)),r.crowns,r.places,r.won]))+'</details>').join('')+
    '<details class="cup-details"><summary>테마별 누적 선택률</summary>'+table(['테마','선택 / 등장','선택률','보정'],a.themes.map(r=>[e(r.key),r.won+' / '+r.seen,pct(r.won,r.seen),lift(r).toFixed(2)+'×']))+'</details>';
  }
  return {view,hall,btn};
})();
