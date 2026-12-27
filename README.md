# 스터디아: 문명의 시작 (Claude 버전)

설치나 빌드 없이 `index.html`을 웹 서버에 올리면 실행됩니다. GitHub Pages나 Firebase Hosting에도 이 폴더를 그대로 올리면 됩니다.

| 파일 | 하는 일 |
| --- | --- |
| `data.js` | 비용, 능력치, 종족, 질문, 대사, 선생님 섬 이름. 숫자와 글은 여기만 고치면 됩니다. |
| `game.js` | 포인트, 건설, 연구, 대전, 대회 규칙과 저장 |
| `village.js` | 공통 그림 도구, 주민, 움직이는 무대 |
| `city.js` | 내 도시와 친구 도시 그리기, 조수 움직이기(`sendBuddy`, `routeTo`, `moveBuddy`). `WIDE`는 건물 사이를 벌리는 배율이고 저장된 자리 번호는 바꾸지 않습니다 |
| `isle.js` | 선생님 섬. 건물 자리 `ISLE_TOWN`, 집과 나무 `ISLE_DECOR`, 구역 이름 `ISLE_SIGNS`, 큰길 `ISLE_ROADS`. 그리기는 `drawCity`를 함께 씁니다 |
| `world.js` | 대륙 지도 그리기 |
| `kit.js` | 이어 붙이는 성벽 |
| `ui.js` | 화면과 버튼 |
| `assets.js`, `assets/` | 그림의 이름, 기준점, 움직임 시간표 |
| `tools/simulate.js` | 학생 유형별 8주 시뮬레이션 (`node tools/simulate.js`) |

대륙의 규칙은 `game.js`의 "대륙" 부분에, 숫자(깃발 150P, 늦게 온 친구 75P, 고향 땅 12구역)와 도시의 터는 `data.js`에 있습니다. 친구가 늘면 빈 지역이 대륙 옆에 하나씩 자동으로 붙습니다. 지금 친구들은 모두 예시입니다.

기록은 브라우저의 localStorage에 저장됩니다. 저장은 `game.js`의 `store`에 모여 있어 Firebase로 바꿀 때 시작점이 됩니다. 이때 포인트 지급과 대회 참가 조건은 서버에서 다시 확인해야 합니다.

본문 글꼴 SUIT는 OFL 라이선스입니다 (`SUIT-LICENSE.txt`).

## 수비대 키우기

- 건물은 `data.js`의 `BUILDINGS`(`zone: 'guard'`), 장비는 `GEARS`에서 고칩니다. `max`는 지을 수 있는 수이고, 한 구역의 `max` 합은 `ZONES`의 터 수를 넘지 않아야 합니다.
- 상대의 세기는 `game.js`의 `foeStats`에서 정합니다.

## 지피티 그림 (2026-12-28 적용)
- `assets/home, land, monument, gear`와 `assets/building`의 수비대 건물: 받은 시트를 512×512 한 칸씩 자른 그림입니다. 처음 필요할 때 불러옵니다.
- `assets/sheet/번호.webp`: 1024×1024에 네 칸이 든 움직이는 그림. 시간표와 크기는 `assets.js`의 `MOTION`, 그리기는 `village.js`의 `frameAt`과 `motion`입니다.
- 돌격대와 궁수대(28~33번), 수비대 본부, 별 훈장은 설정의 부대 도감에서만 보입니다. 게임 규칙은 없습니다.
- 조수와 선생님 동작(34~45번): `MOTION`의 `go-종족`(걷기), `hi-종족`(서기, 인사, 뛰기, 착지). 재생은 `village.js`의 `buddyFrame`, `act`이고, 공부·건설·연구를 마치면 `ui.js`의 `cheer`가 한 번 기뻐하게 합니다.
