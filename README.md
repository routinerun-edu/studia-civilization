# 스터디아: 문명의 시작 (Claude 버전)

설치나 빌드 없이 `index.html`을 웹 서버에 올리면 실행됩니다. GitHub Pages나 Firebase Hosting에도 이 폴더를 그대로 올리면 됩니다.

| 파일 | 하는 일 |
| --- | --- |
| `data.js` | 비용, 능력치, 종족, 질문, 대사, 선생님 섬 이름. 숫자와 글은 여기만 고치면 됩니다. |
| `game.js` | 포인트, 건설, 연구, 대전, 대회 규칙과 저장 |
| `online.js` | 로그인과 기록 저장(파이어베이스). 서버 규칙은 `firestore.rules` |
| `village.js` | 공통 그림 도구, 주민, 움직이는 무대 |
| `city.js` | 내 도시와 친구 도시 그리기, 조수 움직이기(`sendBuddy`, `routeTo`, `moveBuddy`). `WIDE`는 건물 사이를 벌리는 배율이고 저장된 자리 번호는 바꾸지 않습니다 |
| `isle.js` | 선생님 섬. 건물 자리 `ISLE_TOWN`, 집과 나무 `ISLE_DECOR`, 구역 이름 `ISLE_SIGNS`, 큰길 `ISLE_ROADS`. 그리기는 `drawCity`를 함께 씁니다 |
| `sound.js`, `assets/sound/` | 배경 음악 4곡과 효과음 18개. 음악은 `sound.music(이름)`, 효과음은 `ui.js`의 `play(이름)`으로 냅니다. 소리를 고칠 때는 `tools/sound/make.py`의 악보를 바꾸고 `python3 tools/sound/make.py 이름`을 실행합니다. 음악의 길이를 바꾸면 `sound.js`의 `LONG`도 고칩니다 |
| `people.js` | 마을 사람 규칙. 주민 수, 일하는 건물, 연구로 자라는 단계. 표는 `data.js`의 `JOBS`, `CREW` |
| `record.js` | 공부 일정, 하루·주간·월간 기록, 다음 목표 |
| `fight.js` | 친구 대전 장면의 동작 |
| `star.js` | 미니 별빛 결전 규칙과 가이드(`guidePlans`, `adviseStar`). 땅, 점수, 턴 수는 `MINI`, 정하는 시간은 `PLAN_TIME`(첫 턴 90초, 그다음 60초), 선생님이 봐주는 정도는 `TEACHER_DIZZY`(클수록 쉬움) |
| `quest.js` | 땅따먹기 말고 다른 결전 세 가지의 규칙: 마을 지키기(guard), 대장 괴물 잡기(boss), 보물 나르기(carry). 요일은 `BATTLE_WEEK`, 먹구름은 `CLOUDS`와 `WAVES`, 어려운 정도는 `HARD`와 대장의 `hp`, 보물 나르기는 star.js의 `CARRY_DIZZY` |
| `mini.js` | 미니 별빛 결전 화면. 주사위, 정하기, 스타트, 차례로 보여 주기. 먹구름과 효과 그림은 `assets.js`의 `MOTION`(sheet/58~79)에 있고, 단추와 안내에 쓰는 작은 그림은 `assets/battle` |
| `world.js` | 대륙 지도 그리기 |
| `kit.js` | 이어 붙이는 성벽 |
| `story.js` | 처음 여는 네 컷 이야기의 그림 배치. 글은 `data.js`의 `TALE`, 조수의 첫인사는 `TRIBES`의 `hello` |
| `tour.js` | 처음 체험하는 아이가 눌러 보며 배우는 여섯 단계 안내의 움직임. 아이디 없이 새로 시작할 때와 첫 화면에서 예시 도시를 체험할 때 나옵니다. 말은 `data.js`의 `TOUR`, 단계는 `ui.js`의 `tourSteps` |
| `ui.js` | 화면과 버튼 |
| `assets.js`, `assets/` | 그림의 이름, 기준점, 움직임 시간표 |
| `guide/` | 선생님용 가이드 사이트(`/guide/`). 게임의 숫자나 화면, 되는 기능이 바뀌면 함께 고칩니다 |
| `tools/simulate.js` | 학생 유형별 8주 시뮬레이션 (`node tools/simulate.js`) |

대륙의 규칙은 `game.js`의 "대륙" 부분에, 숫자(깃발 150P, 늦게 온 친구 75P, 고향 땅 12구역)와 도시의 터는 `data.js`에 있습니다. 친구가 늘면 빈 지역이 대륙 옆에 하나씩 자동으로 붙습니다. 지금 친구들은 모두 예시입니다.

기록은 언제나 기기(localStorage)에 먼저 저장되고, 로그인한 학생의 기록은 8초쯤 뒤 파이어베이스에 올라갑니다. 포인트는 아이의 기기에서 계산하므로 서버가 다시 확인하지는 않습니다.

## 로그인과 저장
- 학생은 스스로 가입할 수 없습니다. 아이디는 영문 소문자와 숫자 3~20자이고, 파이어베이스에는 `아이디@studia.invalid`로 저장됩니다. 아이디에 이름이나 전화번호를 넣지 않습니다.
- 기록은 Firestore의 `saves/{uid}` 한 곳에 `body`(저장 기록 전체를 글자로 바꾼 것), `growth`, `rev`, `device`, `at`으로 들어갑니다.
- `rev`는 저장할 때마다 1씩 커집니다. 다른 기기가 먼저 저장했으면 서버가 거절하고, 게임이 아이에게 어느 문명을 이어 갈지 묻습니다.
- 규칙을 고치면 `firestore.rules`를 바꾸고 파이어베이스 콘솔에도 똑같이 게시합니다.

본문 글꼴 SUIT는 OFL 라이선스입니다 (`SUIT-LICENSE.txt`).

## 수비대 키우기

- 건물은 `data.js`의 `BUILDINGS`(`zone: 'guard'`), 장비는 `GEARS`에서 고칩니다. `max`는 지을 수 있는 수이고, 한 구역의 `max` 합은 `ZONES`의 터 수를 넘지 않아야 합니다.
- 상대의 세기는 `game.js`의 `foeStats`에서 정합니다.

## 지피티 그림 (2026-12-28 적용)
- `assets/home, land, monument, gear`와 `assets/building`의 수비대 건물: 받은 시트를 512×512 한 칸씩 자른 그림입니다. 처음 필요할 때 불러옵니다.
- `assets/sheet/번호.webp`: 1024×1024에 네 칸이 든 움직이는 그림. 시간표와 크기는 `assets.js`의 `MOTION`, 그리기는 `village.js`의 `frameAt`과 `motion`입니다.
- 돌격대와 궁수대(28~33, 46~49번)는 대전과 훈련장에 나옵니다. 농부, 연구원, 기술자의 새 모습은 50~55번, 공격과 방어 장비는 `gear/atk2~5`, `gear/def2~5`입니다. 수비대 본부와 별 훈장은 아직 쓰지 않습니다.
- 조수 동작(34~43번)과 번개 토끼 선생님 동작(81, 82번. 2026-12-30에 거북이 44, 45번을 대신함): `MOTION`의 `go-종족`(걷기), `hi-종족`(서기, 인사, 뛰기, 착지). 재생은 `village.js`의 `buddyFrame`, `act`이고, 공부·건설·연구를 마치면 `ui.js`의 `cheer`가 한 번 기뻐하게 합니다.

## 기록과 관리자 페이지 준비
- 학생이 고르는 과목은 국어, 영어, 수학입니다(`data.js`의 `by: 'me'`). EBS와 숙제(`by: 'teacher'`)는 `s.tasks`에 `{ id, kind: 'ebs' | 'review', text, day }`가 있는 날에만 나오고, 마친 것의 id는 `s.did`에 남습니다. 서버를 붙이면 `s.tasks`를 채웁니다.
- 마음 온도는 `s.moods[날짜] = { t: 0~100, why }`이고 석 달 동안 둡니다. `why`의 목록은 `data.js`의 `MOOD_WHY`입니다. 점수나 보상과 연결하지 않습니다. `reportOf(s)`에 `moods`와 `tasks`가 함께 들어 있습니다.
- 주간 대회 참가 기준은 이번 주에 할 공부의 절반입니다(`cupNeed`, 5개 이상 15개 이하).
- 대회 화면의 이길 확률은 `cupChance`가 실제 대회 점수 규칙으로 모든 경우를 세어 구합니다. 규칙을 바꾸면 함께 고칩니다.
- 하루 기록은 `s.log`(마친 과목)와 `s.days`(`p` 성장, `b` 지은 건물, `t` 마친 연구, `l` 넓힌 땅, `e` 새 시대)에 있습니다.
- 처음 시작한 날(`s.start`)부터 15일째에 1~7일, 22일째에 8~14일의 하루 기록을 `s.weeks`(월요일 날짜), `s.months`(`2026-12`) 합계로 옮기고 지웁니다. 합계는 지우지 않습니다.
- `reportOf(s)`는 학생 한 명의 이름, 일정, 하루·주간·월간 기록을 한 묶음으로 돌려줍니다. Firebase를 붙일 때 이 모양 그대로 올리면 관리자 페이지와 학부모 화면에서 읽을 수 있습니다.
- `s.plan`은 과목마다 공부할 요일(월 0 ~ 일 6)입니다. 선생님이 정해 줄 때도 같은 모양을 쓰면 됩니다.
