'use strict';
globalThis.CupReport=(()=>{
  const newRow=key=>({key,seen:0,won:0,expected:0,duels:0,wins:0,entries:0,places:0,crowns:0});
  function entry(map,key){if(!map.has(key))map.set(key,newRow(key));return map.get(key);}
  const lift=r=>r.expected?r.won/r.expected:0;
  const strength=r=>(r.won+2)/(r.expected+2);
  const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
  const families=[
    ['트레센의 무도회 귀족',['무도회'],'무도회가 열릴 때마다 초대장을 챙기셨군요.'],
    ['지독한 순애파',['웨딩'],'이번 컬렉션에서는 버진 로드가 결승선까지 이어졌네요.'],
    ['한여름의 낭만주의자',['여름','서머 워크'],'달력을 넘겨도 옷장 속 계절은 한여름이네요.'],
    ['축제에 진심인 트레이너',['봄 감사제','축제'],'응원 소리가 들리는 의상에 먼저 손이 갔네요.'],
    ['달콤한 인생',['밸런타인'],'초콜릿 상자를 고르듯 밸런타인 룩을 골랐네요.'],
    ['한밤중의 마녀',['핼러윈'],'트레센의 핼러윈 파티에서 심사위원을 맡아도 되겠어요.'],
    ['겨울을 기다리는 사람',['크리스마스'],'첫눈보다 크리스마스 의상을 먼저 기다리는 편이군요.'],
    ['새해의 첫 주인공',['새해'],'새해 첫날의 화사함에 여러 번 표를 보냈네요.'],
    ['전설의 시작',['메인 스토리'],'옷 한 벌을 볼 때 그 장면까지 떠올리는 편인가 봐요.'],
    ['시나리오 수집가',["프로젝트 L'Arc",'대풍식제','U.A.F.','그랜드 라이브','The Twinkle Legends'],'다른 무대에서 달렸던 기억들이 상위권에 모였네요.'],
    ['가을빛 산책자',['가을'],'가을 룩을 고른 기록이 차곡차곡 쌓였네요.'],
    ['모험복 감정사',['탐험','무인도'],'모험을 떠날 준비가 된 룩에 점수를 줬네요.'],
    ['스팀펑크 재단사',['스팀펑크','메카'],'기계 장식이 돋보이는 두 테마에 눈길이 갔네요.'],
    ['환상 무대의 단골',['판타지'],'이번에는 판타지 무대의 의상들이 유독 오래 살아남았네요.']
  ];
  function analyze(records,lookup){
    const themes=new Map(),characters=new Map(),outfits=new Map(),pairs=new Map();
    const phase={qual:{games:0,themes:new Map()},rank:{games:0,themes:new Map()}};
    let choices=0,entries=0,places=0,repeat=0,agree=0;
    for(const {run,play} of records){
      const axes=id=>{const x=lookup(id);return [entry(themes,x.theme),entry(characters,x.cid),entry(outfits,id)];};
      for(const id of run.entrants){entries++;for(const r of axes(id))r.entries++;}
      for(const [i,id] of play.result.entries()){
        places++;for(const r of axes(id)){r.places++;if(i===0)r.crowns++;}
      }
      for(const game of play.log){
        const k=game.ids.length, section=phase[game.phase];choices++;section.games++;
        for(const id of game.ids){
          const won=id===game.win;
          for(const r of [...axes(id),entry(section.themes,lookup(id).theme)]){
            r.seen++;r.expected+=1/k;r.won+=Number(won);
            // Only winner-vs-each-loser is observed; losing options have no known order.
            r.duels+=won?k-1:1;if(won)r.wins+=k-1;
          }
          if(!won){const pair=[game.win,id].sort().join('|');if(pairs.has(pair)){repeat++;agree+=Number(pairs.get(pair)===game.win);}pairs.set(pair,game.win);}
        }
      }
    }
    const preference=(a,b)=>strength(b)-strength(a)||b.places-a.places||b.won-a.won||a.key.localeCompare(b.key,'ko');
    const rankedThemes=[...themes.values()].sort(preference);
    const chosen=rankedThemes.filter(r=>r.won>0);
    const entropy=choices&&themes.size>1?-chosen.reduce((v,r)=>{const p=r.won/choices;return v+p*Math.log(p);},0)/Math.log(themes.size):0;
    const sorted=m=>[...m.values()].sort(preference);
    const candidateShare=r=>r.entries/entries,topShare=r=>r.places/places;
    const reliable=r=>r.seen>=5 && r.expected>=1.5;
    const best=rankedThemes.find(r=>reliable(r)&&r.won>0);
    const chars=sorted(characters),looks=sorted(outfits);
    const champ=records[0]?.play.result[0];
    const casual=records.length>0 && records.every(({run})=>run.division==='casual');
    let title='트레센 의상 심사위원',summary='이번 표는 여러 의상에 나뉘었습니다. 다음 회차의 선택을 더하면 자주 돌아오는 테마가 보일 거예요.';
    if(casual && champ){
      title='사복 컬렉터';summary=lookup(champ).name+'의 사복이 이번 시상대의 주인공입니다. '+(chars[0]?lookup(looks.find(r=>lookup(r.key).cid===chars[0].key).key).name+'의 선택 기록도 함께 살펴보세요.':'다음 회차에는 어떤 사복이 올라올까요?');
    }else if(champ){
      const award=families.map(([name,labels,phrase])=>{
        const sum=newRow(name);
        for(const t of labels){const r=themes.get(t);if(r)for(const prop of ['seen','won','expected','places','entries'])sum[prop]+=r[prop];}
        const ratio=candidateShare(sum)?topShare(sum)/candidateShare(sum):0;
        return {name,phrase,sum,ratio,score:strength(sum)*Math.min(2,ratio)};
      }).filter(x=>reliable(x.sum)&&x.sum.won>=2&&x.sum.places>0&&strength(x.sum)>=1.12&&x.ratio>=1).sort((a,b)=>b.score-a.score);
      if(award.length){const f=award[0];title=f.name;summary=f.phrase+' 이 계열은 무작위 선택 기대치의 '+lift(f.sum).toFixed(2)+'배로 선택됐고 상위권에 '+f.sum.places+'벌을 올렸습니다.';}
      else if(entropy>=.72 && chosen.length>=5){title='트레센 패션 디렉터';summary=chosen.length+'개 테마가 한 표 이상 받았습니다. 한 계절만 담기엔 옷장이 조금 좁겠네요.';}
    }
    return {themes:rankedThemes,characters:chars,outfits:looks,phase,choices,entries,places,entropy,repeat,agree,best,title,summary,casual,reliable};
  }
  return {analyze,lift,strength,pct};
})();
