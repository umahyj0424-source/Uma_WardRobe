// Optional maintainer command after replacing data/catalog.json with a crawler export.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const dataDir = path.join(__dirname, '..', 'data');
require('../js/database.js');
const data = JSON.parse(fs.readFileSync(path.join(dataDir, 'catalog.json'), 'utf8').replace(/^\uFEFF/, ''));
const {items} = globalThis.WardrobeDB.build(data);
// Unresolved crawler rows have no card_id. Use the same validated association as the UI.
const cardForIndex = new Map(items.filter(x => x.index && x.card).map(x => [x.index, x.card]));
let changed = false;
for (const costume of data.costumes) {
  const card = cardForIndex.get(String(costume.costume_index));
  const theme = globalThis.WardrobeDB.themeFor(costume.costume_label, card);
  if (theme !== costume.costume_label) {
    costume.costume_label = theme;
    changed = true;
  }
}
const headers = ['선택 키','캐릭터 ID','캐릭터','실제 카드 ID','실제 의상 ID','카드명 JA','출시일 JP','표시 테마','테마 상태','연결 근거','연결 또는 제안 인덱스','원본 후보 인덱스','대표 이미지 경로'];
const rows = items.map(x => [x.id, x.cid, x.name, x.card, x.dress, x.ja, x.date, x.theme, x.status, x.method, x.index, x.candidates.join('|'), x.paths[0] || '']);
const quote = value => '"' + String(value).replaceAll('"','""') + '"';
function write(name, contents) {
  const dest = path.join(dataDir, name);
  const temporary = dest + '.tmp-' + process.pid;
  fs.writeFileSync(temporary, contents, {encoding:'utf8', flag:'wx'});
  fs.renameSync(temporary, dest);
}
if (changed) write('catalog.json', JSON.stringify(data));
write('catalog-local.js', 'window.UMA_LOCAL_CATALOG=' + JSON.stringify(data) + ';\n');
write('mapping-review.csv', '\uFEFF' + [headers,...rows].map(row => row.map(quote).join(',')).join('\n') + '\n');
console.log(items.length + '개 의상의 로컬 실행 데이터와 검수표를 갱신했습니다.');
