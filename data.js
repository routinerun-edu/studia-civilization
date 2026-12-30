// 게임 규칙 데이터. 비용과 능력치를 바꾸려면 이 파일만 고치면 됩니다.
// [기획서] 표시는 기획서 MVP 3.0의 값, [기존 게임] 표시는 ChatGPT로 만든 버전에서 가져온 값,
// [제안] 표시는 새로 정한 값입니다.

// [기획서] 시대와 누적 성장 기준
const ERAS = [
  { name: '석기시대', at: 0, hall: 'stone', guard: 'village' },
  { name: '고대 문명', at: 240, hall: 'ancient', guard: 'shield' },
  { name: '중세시대', at: 500, hall: 'medieval', guard: 'castle' },
  { name: '산업시대', at: 850, hall: 'industrial', guard: 'engineer' },
  { name: '현대시대', at: 1250, hall: 'modern', guard: 'radar' },
  { name: '미래시대', at: 1800, hall: 'future', guard: 'robot' },
];

const START_POINTS = 120; // [기획서]
const WEEK_GOAL = 30;     // [기획서] 주간 공부 목표
const CUP_NEED = 15;      // 주간 대회 참가 기준의 최댓값. 이번 주에 할 공부의 절반을 하면 됩니다(cupNeed). 기획서는 23개
const MAX_TURN = 10;      // [기획서]

// [기획서] 미션 보상. study 항목만 주간 공부 달성률에 들어갑니다.
// by: 'me'는 학생이 일정에서 고르는 과목, 'teacher'는 선생님이 내 줄 때만 나오는 공부입니다. 독서는 언제든 더 할 수 있습니다.
const MISSIONS = [
  { id: 'attend', name: '출석하기', p: 10, kind: 'attend', art: 'decor/flag' },
  { id: 'math', name: '수학', p: 30, kind: 'study', by: 'me', art: 'tech/gear' },
  { id: 'english', name: '영어', p: 30, kind: 'study', by: 'me', art: 'tech/worldlib' },
  { id: 'korean', name: '국어', p: 30, kind: 'study', by: 'me', art: 'tech/writing' },
  { id: 'ebs', name: 'EBS 및 탐구', p: 30, kind: 'study', by: 'teacher', art: 'tech/compass' },
  { id: 'reading', name: '독서', p: 20, kind: 'study', art: 'building/library' },
  { id: 'review', name: '숙제·오답 복습', p: 20, kind: 'study', by: 'teacher', art: 'tech/paper' },
  { id: 'wake', name: '스스로 일어나기', p: 10, kind: 'habit', art: 'tech/signal' },
  { id: 'desk', name: '책상 정리', p: 10, kind: 'habit', art: 'tech/gather' },
  { id: 'pack', name: '내일 준비물 챙기기', p: 10, kind: 'habit', art: 'tech/rescue' },
];

// 마음 온도. 높고 낮음에 좋고 나쁨이 없도록 날씨처럼 부르고, 점수나 보상과 연결하지 않습니다.
const MOODS = [[0, '꽁꽁 얼었어요'], [20, '서늘해요'], [40, '포근해요'], [60, '따뜻해요'], [80, '뜨거워요']];
const MOOD_WHY = [['study', '공부'], ['friend', '친구'], ['family', '가족'], ['body', '몸 상태'], ['play', '놀이'], ['etc', '다른 일']];

// 선생님 섬의 이름과 소개. 여기만 고치면 화면 전체가 바뀝니다.
const TEACHER_ISLE = '아스테리아';
const TEACHER_ISLE_LINE = '별의 씨앗이 문명으로 자라는 섬';

// 종족 특성은 [초등 문명게임 기획안] 03장과 디자인 리뉴얼안. 종족에 따른 점수 차이는 없습니다.
const TRIBES = [
  { id: 'solar', name: '솔라족', title: '태양의 건축가', buddy: '해롱이', land: '사막과 오아시스', good: ['건축', '수학', '자원 생산'], line: '한 번 시작한 일은 끝까지! 커다란 피라미드도 벽돌 하나부터 쌓아요.', model: '고대 이집트', lost: '하늘까지 쌓는 법을 적은 설계도', hello: '벽돌 하나면 충분해! 나랑 첫 줄부터 쌓자.' },
  { id: 'athena', name: '아테나족', title: '지혜의 탐구자', buddy: '루', land: '푸른 지중해 해안', good: ['독서', '철학', '연구'], line: '왜 그럴까? 궁금한 게 생기면 책을 펴고 끝까지 알아봐요.', model: '고대 그리스', lost: '대도서관의 마지막 책 한 권', hello: '마지막 장이 비어 있어. 네가 써 줄래?' },
  { id: 'hanul', name: '한울족', title: '창조의 발명가', buddy: '봄이', land: '산과 폭포, 벚꽃 계곡', good: ['언어', '발명', '문화'], line: '한글도 측우기도 우리가! 모두에게 도움이 되는 것을 만들어요.', model: '우리나라 조선', lost: '모두가 함께 부르던 노래의 노랫말', hello: '첫 글자가 뭐였더라? 같이 찾아보자!' },
  { id: 'nordic', name: '노르딕족', title: '개척의 탐험가', buddy: '설이', land: '설산과 오로라', good: ['탐험', '개척', '도전'], line: '눈보라가 불어도 괜찮아! 아무도 가 보지 않은 바다로 떠나요.', model: '북유럽', lost: '바다 끝까지 그린 지도', hello: '지도가 없으면 우리가 그리면 되지!' },
  { id: 'terra', name: '테라족', title: '미래의 과학자', buddy: '토리', land: '수정 광산과 빛나는 숲', good: ['과학', '공학', '기술 연구'], line: '실험은 틀려도 재미있어! 신비한 수정으로 새 기술을 찾아요.', model: '미래 과학 문명', lost: '수정에 불을 켜는 방법', hello: '백 번 틀려도 괜찮아. 백한 번째가 있어!' },
];

// 처음 여는 이야기 네 컷 [사용자 확정 2026-12-30]. 한 줄씩 줄을 바꿔 보여 주고, 그림은 story.js에 있습니다.
// lost는 종족이 잃어버린 것, hello는 종족을 고른 뒤 조수의 첫인사입니다.
const TALE = [
  ['아주 먼 옛날, 별 하나가 바다에 내려와', '배움의 섬 아스테리아가 되었어요.'],
  ['사람들이 “왜?”라고 묻지 않자', '먹구름이 몰려오고 빛이 꺼졌어요.'],
  ['박사숲 선생님은 마지막 별씨앗들을', '오늘까지 소중히 지켜 왔어요.'],
  ['궁금한 게 많은 당신에게', '별씨앗을 드릴게요.', '어서 오세요, 문명의 주인님!'],
];

// 체험용 따라 하기 안내. 조수가 하는 말입니다. {b}는 지을 건물, {t}는 연구할 기술의 이름입니다.
const TOUR = {
  walk: '문명의 주인님, 초록 땅을 콕 눌러 보세요. 제가 달려갈게요!',
  study: '공부를 마치면 포인트를 받아요. 먼저 공부를 눌러 볼까요?',
  attend: '오늘 게임에 왔으니 출석하기를 눌러요. 10P를 받아요!',
  shop: '포인트가 모였어요! 이제 건설을 눌러 건물을 지어 봐요.',
  town: '마을 건물부터 볼까요?',
  buy: '{b}부터 지어 볼까요? 콕 눌러 주세요.',
  put: '노랗게 빛나는 터를 눌러요. 알아서 놓기를 눌러도 좋아요.',
  tech: '이번에는 연구예요. 새로운 기술을 배우면 문명이 똑똑해져요!',
  pick: '첫 연구는 {t}! 눌러 보세요.',
  learn: '여기를 누르면 연구가 끝나요.',
  world: '이제 도시 밖으로 나가 볼까요? 월드맵을 눌러요.',
  isle: '별빛 대륙이에요. 공부한 만큼 땅을 넓히다가 친구도 만나요. 바다 위 아스테리아를 눌러 볼까요?',
  teacher: '박사숲 선생님의 섬이에요. 오늘 공부를 모두 마친 날에는 선생님과 결전을 할 수 있어요!',
};

// 건설비는 [기존 게임]. 연구소의 필요 기술만 중세시대에 지을 수 있도록 나침반으로 바꿨습니다 [제안]
const BUILDINGS = [
  { id: 'farm', max: 3, zone: 'farm', era: 0, cost: 90, desc: '농부가 곡식을 길러요.', pair: '우물이 있으면 수비대 체력 +3' },
  { id: 'fire', max: 2, zone: 'life', era: 0, cost: 40, desc: '주민들이 불가에 모여 이야기를 나눠요.' },
  { id: 'hut', max: 3, zone: 'life', era: 0, cost: 60, desc: '주민들이 모여 사는 집이에요.' },
  { id: 'well', max: 2, zone: 'farm', era: 0, cost: 110, desc: '농장에 맑은 물을 대요.', pair: '농장이 있으면 수비대 체력 +3' },
  { id: 'library', max: 2, zone: 'study', era: 1, cost: 150, need: 'writing', desc: '연구원이 책을 읽고 기록해요.' },
  { id: 'temple', max: 1, zone: 'study', era: 1, cost: 180, desc: '마을의 역사를 기리는 신전이에요.' },
  { id: 'wall', max: 1, zone: 'guard', era: 1, cost: 220, need: 'metal', desc: '수비대가 머물며 마을을 지켜요.', effect: '방어 +2', pair: '연구소가 있으면 공격 +1' },
  { id: 'mill', max: 2, zone: 'farm', era: 2, cost: 240, need: 'metal', desc: '바람의 힘으로 곡식을 빻아요.' },
  { id: 'lab', max: 2, zone: 'study', era: 2, cost: 300, need: 'compass', desc: '연구원이 새로운 것을 발명해요.', pair: '수호 요새가 있으면 공격 +1' },
  { id: 'train', max: 2, zone: 'out', era: 3, cost: 370, need: 'steam', desc: '먼 마을까지 물건을 실어 날라요.' },
  { id: 'power', max: 1, zone: 'out', era: 4, cost: 480, need: 'energy', desc: '온 마을에 밤낮으로 전기를 보내요.' },
  { id: 'rocket', max: 1, zone: 'out', era: 5, cost: 650, need: 'ai', desc: '우주에서 지구를 관찰해요.' },
  // 수비대 건물 [제안]
  { id: 'beacon', max: 1, zone: 'guard', era: 0, cost: 70, need: 'signal', name: '봉화대', desc: '불빛으로 위험을 미리 알려요.', effect: '체력 +2' },
  { id: 'smith', max: 1, zone: 'guard', era: 1, cost: 160, need: 'metal', name: '대장간', desc: '도구를 단단하게 두드려요.', effect: '공격 +1' },
  { id: 'stable', max: 1, zone: 'guard', era: 1, cost: 150, need: 'horse', name: '기마 훈련소', desc: '말과 함께 빠르게 달려요.', effect: '특수 공격 +1' },
  { id: 'rampart', max: 1, zone: 'guard', era: 2, cost: 220, need: 'fort', name: '성벽 망루', desc: '높은 곳에서 마을을 살펴요.', effect: '방어 +1' },
  { id: 'depot', max: 1, zone: 'guard', era: 3, cost: 260, need: 'supply', name: '보급소', desc: '필요한 물건을 가득 쌓아 둬요.', effect: '체력 +3' },
  { id: 'tower', max: 1, zone: 'guard', era: 4, cost: 320, need: 'radio', name: '통신탑', desc: '수비대가 서로 바로 연락해요.', effect: '체력 +4' },
  { id: 'hangar', max: 1, zone: 'guard', era: 5, cost: 450, need: 'robot', name: '로봇 격납고', desc: '로봇 친구들이 쉬고 정비해요.', effect: '공격 +1' },
];

// 마을 사람 [사용자 확정 2026-12-28]. from은 나오는 건물, techs는 1~5단계로 자라는 연구, looks는 단계마다의 그림입니다.
// 기술자는 산업시대부터 나와서 1, 2단계가 없습니다.
const JOBS = [
  { id: 'guard', name: '수비대', line: '마을을 지켜요', from: ['wall'], techs: ['guard', 'fort', 'engineer', 'radar', 'robot'], looks: ['guard1', 'guard2', 'guard3', 'guard4', 'guard5'] },
  { id: 'rush', name: '돌격대', line: '앞으로 나가 공격해요', from: ['stable'], techs: ['horse', 'supply', 'rescue', 'air', 'shield'], looks: ['rush1', 'rush2', 'rush3', 'rush4', 'rush5'] },
  { id: 'bow', name: '궁수대', line: '멀리서 공격해요', from: ['rampart'], techs: ['horse', 'supply', 'rescue', 'air', 'shield'], looks: ['bow1', 'bow2', 'bow3', 'bow4', 'bow5'] },
  { id: 'farmer', name: '농부', line: '곡식을 길러요', from: ['farm', 'mill'], techs: ['water', 'gear', 'steam', 'energy', 'ai'], looks: ['farmer', 'farmer', 'farmer3', 'farmer3', 'farmer5'] },
  { id: 'scholar', name: '연구원', line: '새 기술을 찾아요', from: ['library', 'lab'], techs: ['writing', 'print', 'school', 'net', 'ai'], looks: ['scholar', 'scholar', 'scholar3', 'scholar3', 'scholar5'] },
  { id: 'tech', name: '기술자', line: '기계를 고쳐요', from: ['train', 'power', 'rocket'], techs: [null, null, 'steam', 'energy', 'ai'], looks: [null, null, 'tech3', 'tech3', 'tech5'] },
];
// 건물에서 일할 주민의 수. 여기 없는 건물은 주민이 없어도 됩니다.
const CREW = { farm: 1, mill: 1, library: 1, lab: 1, wall: 2, stable: 2, rampart: 2, train: 1, power: 1, rocket: 1 };
const HUT_PEOPLE = 4; // 오두막 한 채에 사는 주민 [사용자 확정]
const HALL_PEOPLE = 2; // 본부에 사는 주민. 시대마다 한 명씩 늘어납니다.

// 수비대 장비 [제안]. 단계마다 [시대, 비용]이고, 한 단계마다 stat이 add만큼 좋아집니다.
// look은 1~5단계의 [이름, 그림]입니다. 능력치는 그대로이고 모습만 시대에 맞춰 바뀝니다.
const GEARS = [
  { id: 'axe', look: [['튼튼 도끼', 'gear/axe'], ['강철 도끼', 'gear/atk2'], ['톱니 망치', 'gear/atk3'], ['튼튼 망치', 'gear/atk4'], ['별빛 망치', 'gear/atk5']], stat: 'atk', add: 1, effect: '공격 +1', lv: [[0, 60], [2, 150], [4, 280]] },
  { id: 'buckler', look: [['둥근 방패', 'gear/buckler'], ['기사 방패', 'gear/def2'], ['톱니 방패', 'gear/def3'], ['투명 방패', 'gear/def4'], ['별빛 방패', 'gear/def5']], stat: 'def', add: 1, effect: '방어 +1', lv: [[0, 60], [2, 150], [4, 280]] },
  { id: 'lunch', name: '든든 도시락', art: 'gear/lunch', stat: 'hp', add: 1, effect: '체력 +1', lv: [[0, 30], [1, 60], [2, 100]] },
  { id: 'helmet', name: '안전모', art: 'gear/helmet', stat: 'hp', add: 2, effect: '체력 +2', lv: [[1, 80], [3, 160], [5, 280]] },
  { id: 'banner', name: '응원 깃발', art: 'gear/banner', stat: 'special', add: 1, effect: '특수 공격 +1', lv: [[1, 80], [3, 160], [5, 280]] },
  { id: 'scope', name: '망원경', art: 'gear/scope', stat: 'dodge', add: 2, effect: '처음 맞는 피해 -2', lv: [[1, 70], [2, 120], [3, 180]] },
  { id: 'bag', name: '구급 가방', art: 'gear/bag', stat: 'heal', add: 1, effect: '방어할 때 체력 1 회복', lv: [[2, 140], [4, 260]] },
];

// 비용은 [기획서]. 성벽 공학의 선행 기술(정찰·방패 대형·바퀴·금속 가공)도 [기획서],
// 나머지 선행 관계(pre)는 [기존 게임]이며 궤도 도시·로봇 수비대·별빛 보호막만 [제안]
const TECHS = [
  { id: 'gather', era: 0, area: 0, cost: 20, desc: '숲에서 먹을거리를 찾아 모아요.' },
  { id: 'field', era: 0, area: 0, cost: 35, pre: ['gather'], desc: '씨앗을 심고 가꿔서 거둬요.' },
  { id: 'stone', era: 0, area: 1, cost: 25, desc: '돌을 다듬어 도구를 만들어요.' },
  { id: 'wheel', era: 0, area: 1, cost: 60, desc: '무거운 짐을 굴려서 옮겨요.' },
  { id: 'scout', era: 0, area: 2, cost: 30, desc: '주변을 살펴 안전한 길을 찾아요.', effect: '방패 대형을 여는 연구' },
  { id: 'signal', era: 0, area: 2, cost: 40, desc: '불과 연기로 멀리 소식을 보내요.', effect: '기마 정찰을 여는 연구' },

  { id: 'writing', era: 1, area: 0, cost: 80, pre: ['field'], desc: '생각과 약속을 글로 남겨요.' },
  { id: 'law', era: 1, area: 0, cost: 60, pre: ['writing'], desc: '함께 지킬 규칙을 정해요.' },
  { id: 'metal', era: 1, area: 1, cost: 100, pre: ['wheel'], desc: '금속을 달구어 단단한 도구를 만들어요.' },
  { id: 'water', era: 1, area: 1, cost: 65, pre: ['field', 'wheel'], desc: '먼 곳의 물을 마을까지 끌어와요.' },
  { id: 'guard', era: 1, area: 2, cost: 50, pre: ['scout'], desc: '방패를 나란히 맞대어 서로 지켜요.', effect: '방어 +1' },
  { id: 'horse', era: 1, area: 2, cost: 60, pre: ['signal'], desc: '말을 타고 빠르게 소식을 전해요.', effect: '일반 공격 +1' },

  { id: 'paper', era: 2, area: 0, cost: 80, pre: ['writing'], desc: '가볍고 오래가는 종이를 만들어요.' },
  { id: 'print', era: 2, area: 0, cost: 100, pre: ['paper'], desc: '같은 책을 여러 권 찍어 나눠요.' },
  { id: 'gear', era: 2, area: 1, cost: 90, pre: ['metal'], desc: '톱니가 맞물려 힘을 전해요.' },
  { id: 'compass', era: 2, area: 1, cost: 90, pre: ['water'], desc: '바다에서도 방향을 알 수 있어요.' },
  { id: 'fort', era: 2, area: 2, cost: 90, pre: ['guard', 'metal'], desc: '튼튼한 성벽을 쌓는 방법이에요.', effect: '최대 체력 +4' },
  { id: 'supply', era: 2, area: 2, cost: 95, pre: ['horse', 'compass'], desc: '필요한 물건을 제때 날라요.', effect: '시작 기력 +1' },

  { id: 'post', era: 3, area: 0, cost: 100, pre: ['print'], desc: '편지로 먼 마을과 이어져요.' },
  { id: 'school', era: 3, area: 0, cost: 125, pre: ['post', 'law'], desc: '누구나 다닐 수 있는 학교예요.' },
  { id: 'steam', era: 3, area: 1, cost: 160, pre: ['gear'], desc: '끓는 물의 힘으로 기계를 움직여요.' },
  { id: 'dynamite', era: 3, area: 1, cost: 180, pre: ['steam'], desc: '산을 뚫어 길과 터널을 만들어요.' },
  { id: 'engineer', era: 3, area: 2, cost: 120, pre: ['fort', 'steam'], desc: '다리와 길을 고치는 전문가들이에요.', effect: '공격 +1' },
  { id: 'rescue', era: 3, area: 2, cost: 130, pre: ['supply'], desc: '다친 친구를 빠르게 도와요.', effect: '방어할 때 체력 1 회복' },

  { id: 'radio', era: 4, area: 0, cost: 145, pre: ['post'], desc: '선 없이도 목소리를 보내요.' },
  { id: 'net', era: 4, area: 0, cost: 170, pre: ['radio', 'chip'], desc: '전 세계의 지식이 이어져요.' },
  { id: 'energy', era: 4, area: 1, cost: 230, pre: ['steam'], desc: '큰 에너지를 안전하게 다뤄요.' },
  { id: 'chip', era: 4, area: 1, cost: 185, pre: ['energy'], desc: '작은 칩이 빠르게 계산해요.' },
  { id: 'radar', era: 4, area: 2, cost: 165, pre: ['engineer', 'radio'], desc: '전파로 멀리 있는 것을 찾아요.', effect: '최대 체력 +4' },
  { id: 'air', era: 4, area: 2, cost: 185, pre: ['rescue', 'energy'], desc: '하늘에서 구조와 수비를 도와요.', effect: '특수 공격 +2' },

  { id: 'archive', era: 5, area: 0, cost: 195, pre: ['net', 'school'], desc: '모든 배움을 안전하게 보관해요.' },
  { id: 'worldlib', era: 5, area: 0, cost: 230, pre: ['archive'], desc: '세계의 책을 함께 읽어요.' },
  { id: 'ai', era: 5, area: 1, cost: 300, pre: ['chip', 'net'], desc: '똑똑한 로봇과 우주를 탐험해요.' },
  { id: 'orbit', era: 5, area: 1, cost: 260, pre: ['ai'], desc: '우주에 떠 있는 도시를 세워요.' },
  { id: 'robot', era: 5, area: 2, cost: 230, pre: ['radar', 'ai'], desc: '로봇 친구가 마을을 지켜요.', effect: '공격 +1' },
  { id: 'shield', era: 5, area: 2, cost: 260, pre: ['air', 'archive'], desc: '별빛으로 온 마을을 감싸요.', effect: '방어 +1' },
];
const AREAS = ['생활·문화', '과학·산업', '군사·방어'];

// 능력치와 행동 순서는 [기획서]. 마을 모습과 대회 기본 점수(cup)는 [제안]
const FRIENDS = [
  { id: 'snow', name: '눈꽃용사', tribe: 'nordic', era: 0, hp: 26, atk: 5, def: 4, order: ['atk', 'def', 'atk'], cup: 50, line: '우리 마을 모닥불은 언제나 따뜻해!',
    town: ['fire', 'hut', 'farm'] },
  { id: 'sun', name: '햇살왕', tribe: 'solar', era: 1, hp: 29, atk: 6, def: 4, order: ['atk', 'atk', 'def'], cup: 57, line: '피라미드 꼭대기에서 해돋이를 봤어!',
    town: ['farm', 'well', 'library', 'temple', 'hut', 'smith'] },
  { id: 'moon', name: '달빛별', tribe: 'athena', era: 2, hp: 32, atk: 6, def: 5, order: ['def', 'atk', 'atk'], cup: 63, line: '밤마다 연구소에서 별자리를 기록해.',
    town: ['mill', 'lab', 'wall', 'library', 'farm', 'well', 'stable'] },
  { id: 'star', name: '별빛탐험가', tribe: 'terra', era: 3, hp: 35, atk: 7, def: 5, order: ['atk', 'atk', 'atk', 'def'], cup: 69, line: '기차를 타고 새로운 땅을 찾는 중이야!',
    town: ['train', 'wall', 'mill', 'lab', 'library', 'temple', 'farm', 'smith', 'rampart'] },
];

// 주간 대회의 선택 전략 [제안]. 선택지: [행동, 관련 기술, 알맞은 정도(2~4점), 이유]
const EVENTS = [
  { q: '비가 오지 않아 밭이 말라 가요.', c: [['물길을 만들어 물을 끌어온다', 'water', 4, '원인인 물 부족을 바로 해결했어요.'], ['물을 아껴 쓰는 규칙을 정한다', 'law', 3, '남은 물을 오래 쓸 수 있어요.'], ['망원경으로 비구름을 찾는다', 'scout', 2, '구름을 찾아도 비가 올지는 몰라요.']] },
  { q: '옆 마을에서 다친 사람이 생겼대요.', c: [['구조대를 보낸다', 'rescue', 4, '도움이 필요한 사람에게 바로 갔어요.'], ['필요한 물건을 수레로 보낸다', 'supply', 3, '치료에 쓸 물건이 도착했어요.'], ['위로 편지를 쓴다', 'post', 2, '마음은 전했지만 치료는 늦어졌어요.']] },
  { q: '친구들이 서로 먼저 놀이터를 쓰겠다고 다퉈요.', c: [['모두 함께 규칙을 만든다', 'law', 4, '함께 정한 약속은 오래 지켜져요.'], ['이용 시간표를 적어 붙인다', 'writing', 3, '차례를 누구나 볼 수 있어요.'], ['수비대가 놀이터를 지킨다', 'guard', 2, '다툼은 멈췄지만 이유는 남았어요.']] },
  { q: '중요한 책이 한 권뿐이라 모두 읽기 어려워요.', c: [['책을 여러 권 인쇄한다', 'print', 4, '모두가 자기 책을 갖게 됐어요.'], ['종이에 나누어 옮겨 적는다', 'paper', 3, '느리지만 책이 늘어났어요.'], ['책을 창고에 안전하게 둔다', 'metal', 2, '책은 안전하지만 읽을 수 없어요.']] },
  { q: '안개가 짙어서 배가 길을 잃었어요.', c: [['봉화를 피워 위치를 알린다', 'signal', 4, '불빛을 보고 배가 돌아왔어요.'], ['나침반으로 방향을 찾게 한다', 'compass', 3, '방향은 알지만 항구가 안 보여요.'], ['말을 타고 바닷가를 달린다', 'horse', 2, '바다까지는 갈 수 없었어요.']] },
  { q: '무거운 돌을 언덕 위로 옮겨야 해요.', c: [['바퀴 달린 수레에 싣는다', 'wheel', 4, '적은 힘으로 옮길 수 있어요.'], ['돌을 작게 나누어 나른다', 'stone', 3, '여러 번 오가야 하지만 가능해요.'], ['먹을거리를 모아 힘을 낸다', 'gather', 2, '힘은 나지만 돌은 여전히 무거워요.']] },
  { q: '겨울에 먹을 음식이 모자랄 것 같아요.', c: [['봄에 심을 씨앗과 밭을 준비한다', 'field', 3, '다음 해는 든든하지만 당장은 부족해요.'], ['가을에 미리 모아 창고에 쌓는다', 'gather', 4, '겨울이 오기 전에 준비를 마쳤어요.'], ['높은 성벽을 쌓는다', 'fort', 2, '성벽은 음식을 늘려 주지 않아요.']] },
  { q: '먼 도시의 친구와 함께 숙제를 하고 싶어요.', c: [['무선 통신으로 이야기한다', 'radio', 4, '바로 묻고 답할 수 있어요.'], ['편지를 주고받는다', 'post', 3, '며칠 걸리지만 생각을 나눴어요.'], ['깃발을 흔들어 신호를 보낸다', 'signal', 2, '숙제 내용을 전하기는 어려워요.']] },
];

// 하루 공부 6개를 모두 마치면 하루 한 번 겨루는 선생님 문명 [사용자 요청, 능력치는 제안]
// 능력치는 아이의 시대와 수비대에 맞춰 늘어나므로 어느 시대에서도 겨룰 만합니다.
// 늦게 합류하는 예시 친구 [제안]. 빈 지역에 한 명씩 들어오고, 그때마다 대륙 옆에 새 지역이 붙습니다.
const NEWCOMERS = [
  { id: 'dandelion', name: '민들레왕', tribe: 'hanul', cup: 44, line: '늦게 왔지만 우리 도시도 금방 자랄 거야!' },
  { id: 'pebble', name: '조약돌대장', tribe: 'solar', cup: 46, line: '작은 돌부터 하나씩 쌓는 중이야!' },
  { id: 'wave', name: '파도소리', tribe: 'athena', cup: 45, line: '바닷가에서 책을 읽으면 정말 좋아.' },
  { id: 'polar', name: '북극별', tribe: 'nordic', cup: 43, line: '눈길에 첫 발자국을 찍었어!' },
  { id: 'comet', name: '꼬마혜성', tribe: 'terra', cup: 47, line: '수정에서 반짝이는 소리가 나!' },
  { id: 'maple', name: '단풍잎', tribe: 'hanul', cup: 44, line: '뒷산에 나무를 잔뜩 심을 거야.' },
].map(f => ({ era: 0, hp: 24, atk: 5, def: 4, order: ['atk', 'def', 'atk'], town: ['fire', 'hut'], late: true, ...f }));

// 도시의 구역과 건물 터 [제안]. 숫자는 터의 한가운데 자리이며, 도시 한가운데는 (12, 12)입니다.
const ZONES = [
  { id: 'study', name: '연구 구역', at: [5, 5], lots: [[6.4, 3], [3, 6.4], [3, 3], [9.7, 3.2], [3.2, 9.7]] },
  { id: 'guard', name: '훈련 구역', at: [19.6, 10], lots: [[13.9, 3.4], [16.4, 3.4], [18.9, 3.4], [21.4, 3.4], [24.1, 2.9], [24.1, 5.3], [24.1, 7.7], [24.1, 10.1]] },
  { id: 'life', name: '생활 구역', at: [5.2, 24.4], lots: [[7, 15], [3.4, 15], [7, 18.6], [3.4, 18.6], [3.4, 22]] },
  { id: 'farm', name: '농사 구역', at: [20.4, 20.4], lots: [[18.4, 15], [15, 18.4], [18.4, 18.4], [22, 15], [15, 22], [22, 18.4], [18.4, 22]] },
  { id: 'out', name: '성문 밖', at: [29, 12], era: 3, lots: [[27.6, 8.2], [27.6, 16], [27.6, 4], [27.6, 20.2]] },
];

// 대륙과 땅 넓히기 [제안]
const PLOT_COST = 150;      // 누적 성장이 이만큼 늘 때마다 개척 깃발 하나
const LATE_COST = 75;       // 늦게 온 문명은 고향 땅을 다 채울 때까지 이만큼마다 하나
const HOME_PLOTS = 12;      // 다른 문명이 가질 수 없는 고향 땅
const MIN_REGIONS = 6;      // 처음 대륙의 지역 수. 빈 지역은 언제나 하나 이상 남겨 둡니다.
const TOWER_TOP = 7;        // 합동 기념비의 층수
const PACE = { snow: 60, sun: 95, moon: 115, star: 140 }; // 예시 친구가 하루에 자라는 점수
const PACE_NEW = 110;
const LANDMARKS = [
  { id: 'wood', name: '울창한 숲' }, { id: 'bloom', name: '꽃밭' }, { id: 'peak', name: '높은 언덕' },
  { id: 'lake', name: '맑은 호수' }, { id: 'mine', name: '수정 광산' }, { id: 'ruin', name: '옛 문명의 유적' },
];
const GARDENS = [
  { id: 'flowers', name: '꽃밭', art: 'decor/flowers' }, { id: 'lighthouse', name: '작은 등대', art: 'decor/lighthouse' }, { id: 'flag', name: '축제 깃발', art: 'decor/flag' },
];

const TEACHER = { id: 'teacher', name: '박사숲 선생님', tribe: 'teacher', era: 5, hp: 24, atk: 5, def: 5, order: ['atk', 'def', 'atk', 'atk'], line: '오늘 공부를 모두 마친 문명의 주인님을 기다리고 있었어요.' };

// 종족 선택 전 종족 성향 질문 [제안]. 다섯 종족이 세 번씩 나오며 정답은 없습니다.
const QUIZ = [
  { q: '새 땅에 막 도착했어요. 무엇부터 할까요?', a: [['튼튼한 집을 지을 자리를 고른다', 'solar'], ['땅의 가장 먼 곳까지 걸어가 본다', 'nordic'], ['반짝이는 돌을 주워 관찰한다', 'terra']] },
  { q: '마을에 새 건물을 하나 선물 받는다면?', a: [['모든 책이 모인 대도서관', 'athena'], ['하늘에 닿을 듯한 피라미드', 'solar'], ['글자와 발명품을 만드는 집현전', 'hanul']] },
  { q: '어려운 문제를 만나면 나는?', a: [['책이나 자료에서 단서를 찾는다', 'athena'], ['안 해 본 방법으로 일단 도전한다', 'nordic'], ['여러 가지로 실험해 본다', 'terra']] },
  { q: '친구들과 놀 때 나는 주로?', a: [['새로운 놀이나 이야기를 만든다', 'hanul'], ['가 보지 않은 길로 친구들을 이끈다', 'nordic'], ['블록과 모래로 크게 쌓아 올린다', 'solar']] },
  { q: '먼 훗날, 내 문명은 어떻게 기억될까요?', a: [['우주까지 날아간 문명', 'terra'], ['가장 지혜로운 문명', 'athena'], ['아름다운 문화를 꽃피운 문명', 'hanul']] },
];
// 예시 친구는 성장 점수가 이만큼 늘 때마다 한 단계씩 훈련합니다 [제안]
const TRAIN_STEP = 400, TRAIN_TOP = 5;
const HELP_GOAL = 200, HELP_STEP = 10; // [기존 게임] 한 달 도움 200P면 지식등대 점등

// 주민이 "문명의 주인님"에게 하는 이야기. {n}은 도시 이름으로 바뀝니다.
const TALK = {
  farmer: ['문명의 주인님, 오늘은 밀이 한 뼘이나 자랐어요!', '주인님이 공부하시면 밭에도 힘이 나요.', '땀이 나지만 즐거워요. 곧 수확이에요!'],
  soldier: ['하나, 둘! 문명의 주인님을 위해 훈련 중입니다!', '방어 자세부터 다시! 도시는 저희가 지키겠습니다.', '군사 연구를 해 주시면 더 튼튼해질 거예요!'],
  scholar: ['문명의 주인님, 새로운 걸 알아낼 것 같아요!', '이 책 다음 장이 궁금해서 잠이 안 와요.', '다음에는 어떤 기술을 연구할까요?'],
  rush: ['돌격대, 준비됐어요! 맨 앞은 저희에게 맡기세요.', '오늘은 달리기를 열 바퀴나 했어요!'],
  bow: ['멀리 있는 과녁도 한 번에 맞힐 수 있어요!', '궁수대는 뒤에서 모두를 지켜 줘요.'],
  tech: ['기계가 잘 돌아가는지 살펴보는 중이에요.', '나사 하나까지 꼼꼼하게! 그래야 안전해요.'],
  water: ['맑은 물 왔어요! 밭에 물 주러 가는 길이에요.', '우물을 지어 주셔서 농사가 쉬워졌어요.'],
  villager: ['문명의 주인님, {n}에 살게 되어 기뻐요!', '오늘 밤에는 모두 모여 옛이야기를 들을 거예요.', '주인님, 오늘 하루는 어떠셨어요?'],
  allDone: ['오늘 공부를 모두 마치셨다면서요? 마을에 소문이 다 났어요!', '역시 우리 문명의 주인님! 모두 자랑스러워해요.'],
  some: ['벌써 공부를 시작하셨네요! 마을이 반짝반짝해졌어요.', '주인님이 하나 배울 때마다 우리 도시도 자라요.'],
  none: ['문명의 주인님, 오늘은 무엇을 배우실 거예요?', '쉬엄쉬엄 하셔도 돼요. 저희가 기다릴게요.'],
};

// 과목별 문명 능력 [초등 문명게임 기획안 05장]. 목표는 한 주에 다섯 번입니다.
const ABILITIES = [
  { id: 'math', name: '수리력', from: '수학', use: '건축과 생산' },
  { id: 'korean', name: '문해력', from: '국어', use: '교육과 기록' },
  { id: 'english', name: '외교력', from: '영어', use: '교역과 교류' },
  { id: 'ebs', name: '기술력', from: 'EBS 및 탐구', use: '발명과 에너지' },
  { id: 'reading', name: '문화력', from: '독서', use: '문화유산' },
  { id: 'review', name: '전략력', from: '숙제·오답 복습', use: '위기 대응' },
];
