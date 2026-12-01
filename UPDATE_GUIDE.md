# v0.3 업데이트 적용 방법

## GitHub Desktop에서 배포하기

1. GitHub Desktop에서 `umahyj0424-source/Uma_WardRobe`를 선택하고 **Repository → Show in Explorer**로 저장소를 엽니다. macOS에서는 **Show in Finder**입니다.
2. `UMA_WARDROBE_v0.3_update.zip`을 풀고 **안에 있는 파일과 폴더**를 기존 `index.html`이 있는 위치에 복사합니다. 같은 이름의 파일은 교체하고 폴더는 병합합니다. 기존 `data/images/`는 그대로 둡니다. v0.2와 v0.2.1에 같은 ZIP을 적용합니다.
3. GitHub Desktop의 **Changes**에서 아래 파일을 확인합니다. 현재 설치 버전에 따라 이미 같은 내용인 파일은 변경 목록에서 빠집니다.
4. 요약에 `UMA WARDROBE v0.3 — The Grand Fashion Cup`을 입력하고 **Commit to main → Push origin**을 누릅니다. 현재 저장소의 Pages 배포 설정을 그대로 사용합니다.
5. 배포가 끝나면 기존 Pages 주소에서 새로고침합니다. 상단의 **v0.3**, **옷드컵**, **취향 리포트**를 확인하세요. 옷드컵의 참가 후보는 사복 136벌·옷갈 140벌이고, 랭킹의 축제 필터는 8벌입니다.

## 파일 목록

| 적용 | 저장소 기준 경로 |
|---|---|
| 교체 | `index.html`, `README.md` |
| 교체 | `js/app.js`, `js/database.js`, `js/design.js`, `js/export.js` |
| 교체 | `data/catalog.json`, `data/catalog-local.js`, `data/mapping-review.csv` |
| 교체 | `tools/refresh_metadata.cjs` |
| 추가 | `js/worldcup-engine.js`, `js/worldcup-store.js`, `js/worldcup.js`, `js/worldcup-export.js` |
| 추가 | `js/style-report.js`, `js/cup-report-view.js` |
| 추가 | `css/worldcup.css`, `css/style-report.css`, `tests/worldcup.test.cjs` |
| 추가 | `CHANGELOG.md`, `UPDATE_GUIDE.md`, `TEST_REPORT.md` |

원래의 `css/style.css` 및 `data/images/<캐릭터 ID>/race/`, `casual/` 이미지를 재사용합니다. npm 설치와 빌드, 메타데이터 재생성 없이 실행됩니다. 새 PC에서 이미지가 비어 있다면 보유한 `images` 폴더 속 캐릭터 번호 폴더를 `data/images/` 안에 복사하세요. 구체적인 파일명 예시는 README에 있습니다.

## 기존 기록과 백업

같은 브라우저에서 기존 사이트 주소를 사용하세요. 의상 랭킹은 기존의 `uma-wardrobe:v0.2:<경로>` 키를 사용하며, 첫 실행 시 통합 테마 이름과 후보 필터를 갱신합니다. 직접 정한 순위와 의상 선택 키, 슬롯 수, 사용자 지정 컨셉 이름은 유지합니다. 저장 중인 도메인이나 사이트 경로가 달라지면 브라우저가 다른 저장소를 사용합니다.

옷드컵은 `uma-wardrobe:cup-v1:<경로>:active`에 진행 회차를, `uma-wardrobe:cup-v1:<경로>:finished:<회차 ID>`에 완료 회차를 각각 저장합니다. **취향 리포트 → 역대 기록 → 기록 JSON 내보내기**로 완료 기록을 백업합니다. 가져오기는 완료 회차를 재생 검증한 뒤 기존 기록과 합칩니다. 같은 ID의 동일 기록은 한 번만 추가됩니다. 개별 삭제와 전체 기록 초기화는 옷드컵 완료 기록에 적용됩니다.
