'use strict';
globalThis.WardrobeDB = (() => {
  const standard = ['일반 승부복','사복','핼러윈','여름','웨딩','크리스마스','새해','무도회','밸런타인','축제','애니 콜라보','치어리더','서머 워크','가을'];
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
        item.search = searchKey([name,person.character_name_en,person.character_name_ja,item.card,item.dress,item.en,item.ja,cid,theme].join(' '));
        items.push(item);
      }
      actual.forEach((card,i) => {
        const id = string(card.card_id), dress = string(card.game_dress_id);
        const relations = (edges.get(id) || []).filter(x => string(x.character_id) === cid && string(x.game_dress_id) === dress);
        const possible = new Set(relations.map(x => string(x.costume_index)));
        const mapped = legacy.find(x => x.game_id_status === 'mapped' && string(x.card_id) === id && string(x.game_dress_id) === dress);
        const guess = orderConsistent && legacy[i]?.game_id_status !== 'mapped' && possible.has(string(legacy[i]?.costume_index)) ? legacy[i] : null;
        const assoc = mapped || guess;
        add('card:'+id,'race',assoc ? label(assoc.costume_label) : '테마 미확정',mapped ? 'mapped' : guess ? 'provisional' : 'unresolved',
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
  function matches(x, scope) {
    if (scope === '*') return true;
    if (scope === '@alt') return x.category === 'race_alt';
    return x.theme === scope;
  }
  return {build, standard, matches, searchKey};
})();
