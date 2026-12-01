'use strict';
globalThis.WardrobeDB = (() => {
  const standard = ['일반 승부복','사복','핼러윈','여름','웨딩','크리스마스','새해','무도회','밸런타인','축제','애니 콜라보','봄 감사제','서머 워크','가을'];
  const oldThemes = new Map([
    ['치어리더','봄 감사제'], ['운동회','봄 감사제'], ['전투 복장','봄 감사제'], ['퍼레이드','봄 감사제'],
    ['준대제','축제'], ['캠핑','서머 워크'], ['총대장','메인 스토리'], ['BLAZE','메인 스토리'],
    ['동화','메인 스토리'], ['5.5주년','탐험']
  ]);
  function themeFor(name, cardId) {
    if (name === '서머 워크' && ['103703','109902'].includes(String(cardId))) return '여름';
    return oldThemes.get(name) || name;
  }
  const label = name => name === '일반' ? '일반 승부복' : name;
  const string = value => String(value ?? '').trim();
  function group(rows, key) {
    const result = new Map();
    for (const row of rows) {
      const id = key(row);
      if (!result.has(id)) result.set(id, []);
      result.get(id).push(row);
    }
    return result;
  }
  const searchKey = value => string(value).normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, '');
  const searchAliases = new Map([
    ['1090', '비르시나'],
    ['1025', '맨해튼 카페'],
    ['1004', '마르젠스키'],
    ['1081', '에스포와르 시티 에스푸와르 시티']
  ]);
  function build(data) {
    for (const key of ['characters','costumes','game_cards','image_assets','mapping_candidates']) {
      if (!Array.isArray(data[key])) throw new Error('목록에 필요한 배열이 없습니다 (' + key + ').');
    }
    const playable = data.characters.filter(x => x.playability === 'playable');
    const cards = group(data.game_cards, x => string(x.character_id));
    const costumes = group(data.costumes, x => string(x.character_id));
    const edges = group(data.mapping_candidates, x => string(x.card_id));
    const images = data.image_assets.filter(x => {
      const path = string(x.local_path);
      return x.status === 'downloaded' && ['race','casual'].includes(x.asset_type) &&
        /^images\/\d+\/(race|casual)\/[a-f0-9]{64}\.(png|jpe?g|webp)$/i.test(path) &&
        path.split('/')[1] === string(x.character_id) && path.split('/')[2] === x.asset_type &&
        path.split('/')[3].split('.')[0] === string(x.local_sha256);
    }).sort((a,b) => Number(b.variant === 'stand') - Number(a.variant === 'stand') || string(a.local_path).localeCompare(string(b.local_path)));
    const race = group(images.filter(x => x.asset_type === 'race'), x => string(x.character_id)+'/'+string(x.game_dress_id));
    const casual = group(images.filter(x => x.asset_type === 'casual' && string(x.target_indices).split('|').includes(string(x.character_id)+'-casual')), x => string(x.character_id));
    // Optional curated annotations for future catalogs, keyed by the permanent outfit ID.
    const tags = data.style_tags || {};
    const items = [];
    for (const person of playable) {
      const cid = string(person.character_id), name = person.character_name_ko;
      const actual = [...(cards.get(cid) || [])].sort((a,b) => string(a.card_id).localeCompare(string(b.card_id), 'en', {numeric:true}));
      const legacy = [...(costumes.get(cid) || [])].sort((a,b) => Number(a.costume_order)-Number(b.costume_order));
      const dated = actual.map(x => x.release_date_jp).filter(Boolean);
      const orderConsistent = actual.length === legacy.length &&
        legacy.every((x,i) => Number(x.costume_order) === i+1 &&
          (x.game_id_status !== 'mapped' || string(x.card_id) === string(actual[i].card_id))) &&
        dated.every((date,i) => !i || date >= dated[i-1]);
      function add(id, kind, theme, status, assetList, fields) {
        const item = {id, cid, name, kind, theme, status, paths:[...new Set(assetList.map(x => x.local_path))], ...fields};
        if (Array.isArray(tags[id])) item.styleTags = [...new Set(tags[id].filter(x => typeof x === 'string' && x.trim()))];
        item.search = searchKey([name,person.character_name_en,person.character_name_ja,item.card,item.dress,item.en,item.ja,cid,theme,searchAliases.get(cid)].join(' '));
        items.push(item);
      }
      actual.forEach((card,i) => {
        const id = string(card.card_id), dress = string(card.game_dress_id);
        const relations = (edges.get(id) || []).filter(x => string(x.character_id) === cid && string(x.game_dress_id) === dress);
        const possible = new Set(relations.map(x => string(x.costume_index)));
        const mapped = legacy.find(x => x.game_id_status === 'mapped' && string(x.card_id) === id && string(x.game_dress_id) === dress);
        const guess = orderConsistent && legacy[i]?.game_id_status !== 'mapped' && possible.has(string(legacy[i]?.costume_index)) ? legacy[i] : null;
        const assoc = mapped || guess;
        add('card:'+id,'race',assoc ? label(themeFor(assoc.costume_label, id)) : '테마 미확정',mapped ? 'mapped' : guess ? 'provisional' : 'unresolved',
          dress ? race.get(cid+'/'+dress) || [] : [], {
            card:id, dress, en:string(card.card_name_en), ja:string(card.card_name_ja), date:string(card.release_date_jp),
            index:string(assoc?.costume_index), category:string(assoc?.category), candidates:[...possible],
            method:mapped ? string(mapped.match_method) : guess ? 'candidate_and_order' : 'no_safe_proposal'
          });
      });
      const looks = casual.get(cid) || [];
      add('casual:'+cid,'casual','사복','casual',looks, {card:'',dress:string(looks[0]?.game_dress_id),en:'',ja:'',date:'',index:'',category:'casual',candidates:[],method:'character_casual_target'});
    }
    const byId = new Map(items.map(x => [x.id,x]));
    if (!items.length || byId.size !== items.length) throw new Error('후보가 비어 있거나 실제 ID가 중복됩니다.');
    const themes = [...new Set(items.map(x => x.theme))];
    return {items, byId, themes:[...standard.filter(t => themes.includes(t)), ...themes.filter(t => !standard.includes(t)).sort((a,b) => a.localeCompare(b,'ko'))]};
  }
  const isAlt = x => x.kind === 'race' && Boolean(x.card) && x.card !== x.cid + '01';
  function matches(x, scope) {
    if (scope === '*') return true;
    if (scope === '@alt') return isAlt(x);
    return x.theme === scope;
  }
  return {build, standard, matches, isAlt, searchKey, themeFor};
})();
