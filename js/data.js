// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Real-World Gear, Skins, Family & World DB
// 모든 장비는 실존 명품 캠핑 기어 모델 기반 · 히로인 연애/결혼/육아 미션 수록
// ============================================================================
(function () {
  'use strict';

  const SPOTS = [
    {
      id: 'hongcheon_river',
      name: '홍천 소나무 자갈강변',
      subtitle: '새벽 물안개와 여울 소리, 솔향기가 머무는 첫 노지',
      unlockLevel: 1,
      unlockHarmony: 0,
      seed: 1042,
      waterType: 'river',
      treeTypes: ['pine', 'oak'],
      groundPalette: {
        grass: '#45633b',
        grassAlt: '#3b5733',
        grassHighlight: '#5b7d4c',
        dirt: '#78654d',
        pebble: '#87867f',
        sand: '#b0a289',
        waterDeep: '#1f4459',
        waterShallow: '#35687d'
      },
      weatherWeights: { clear: 40, breeze: 22, mist: 16, rain: 15, starfall: 7, snow: 0 },
      baseTemp: 18,
      foragePool: ['twig', 'oak_log', 'pinecone', 'pebble', 'wild_mugwort', 'wild_berry', 'shiitake'],
      fishPool: ['minnow', 'crucian', 'mandarin_fish', 'marsh_snail', 'sweetfish'],
      wildlifePool: ['sparrow', 'squirrel', 'firefly', 'water_deer', 'otter', 'owl'],
      ambientPreset: { fire: 0.65, water: 0.45, wind: 0.35, rain: 0.5, nature: 0.45, music: 0.3 },
      viewpoint: {
        x: 2320,
        y: 440,
        title: '홍천 강변 굽이 절벽 전망대',
        vistaDesc: '발아래 에메랄드빛 홍천강 물굽이와 겹겹이 펼쳐진 강원도 산그리메가 한눈에 내려다보이는 절경 포인트입니다.'
      },
      desc: '넓은 강변 자갈밭과 우거진 소나무 숲이 어우러진 대표적인 노지입니다. 새벽녘이면 강물 위로 자욱한 물안개가 피어올라 몽환적인 풍경을 선사합니다.'
    },
    {
      id: 'inje_birch',
      name: '인제 속삭이는 자작나무 숲',
      subtitle: '하얀 수피 사이로 스며드는 햇살과 숲속 호수 물안개',
      unlockLevel: 2,
      unlockHarmony: 15,
      seed: 2088,
      waterType: 'pond',
      treeTypes: ['birch', 'pine'],
      groundPalette: {
        grass: '#4c663f',
        grassAlt: '#415936',
        grassHighlight: '#668253',
        dirt: '#6e5a43',
        pebble: '#969288',
        sand: '#a6977c',
        waterDeep: '#244c54',
        waterShallow: '#3d6f78'
      },
      weatherWeights: { clear: 35, breeze: 24, mist: 20, rain: 14, starfall: 7, snow: 0 },
      baseTemp: 15,
      foragePool: ['twig', 'birch_log', 'birch_bark', 'shiitake', 'neungi_mushroom', 'wild_berry', 'coffee_herb'],
      fishPool: ['minnow', 'crucian', 'rainbow_trout', 'marsh_snail'],
      wildlifePool: ['sparrow', 'squirrel', 'fox', 'owl', 'roe_deer', 'firefly'],
      ambientPreset: { fire: 0.65, water: 0.2, wind: 0.55, rain: 0.5, nature: 0.6, music: 0.35 },
      viewpoint: {
        x: 2340,
        y: 430,
        title: '원대리 순백 자작나무 언덕 마루',
        vistaDesc: '수만 그루의 하얀 자작나무 숲 바다 위로 황금빛 빛내림과 숲속 호수가 반짝이는 숨 막히는 비경입니다.'
      },
      desc: '순백의 자작나무 기둥이 끝없이 이어진 숲속 비경입니다. 천연 착화제인 자작나무 껍질과 능이버섯이 자라며 감성 스몰웨딩 명소로도 손꼽힙니다.'
    },
    {
      id: 'yeongwol_valley',
      name: '영월 이끼바위 깊은 계곡',
      subtitle: '옥빛 계류 위로 피어나는 새벽 운무와 산천어',
      unlockLevel: 3,
      unlockHarmony: 35,
      seed: 3177,
      waterType: 'valley',
      treeTypes: ['oak', 'maple', 'pine'],
      groundPalette: {
        grass: '#385c3f',
        grassAlt: '#2f4f35',
        grassHighlight: '#4e7854',
        dirt: '#665745',
        pebble: '#707674',
        sand: '#918f84',
        waterDeep: '#194b50',
        waterShallow: '#32767a'
      },
      weatherWeights: { clear: 30, breeze: 18, mist: 24, rain: 22, starfall: 6, snow: 0 },
      baseTemp: 14,
      foragePool: ['twig', 'oak_log', 'pebble', 'wild_mugwort', 'shiitake', 'neungi_mushroom', 'sweet_potato_wild'],
      fishPool: ['marsh_snail', 'minnow', 'mountain_trout', 'mandarin_fish', 'sweetfish'],
      wildlifePool: ['otter', 'firefly', 'water_deer', 'kingfisher', 'owl', 'squirrel'],
      ambientPreset: { fire: 0.65, water: 0.65, wind: 0.3, rain: 0.55, nature: 0.5, music: 0.3 },
      viewpoint: {
        x: 2380,
        y: 460,
        title: '동강 어라연 기암절벽 전망 바위',
        vistaDesc: '깎아지른 기암괴석 협곡 사이로 비취색 소(沼)와 2단 폭포가 쏟아지는 영월 최고의 절경입니다.'
      },
      desc: '맑은 옥빛 계곡물이 이끼 낀 거대 바위 사이를 흐르는 깊은 오지입니다. 타프 아래서 즐기는 우중캠핑의 운치가 일품입니다.'
    },
    {
      id: 'taean_beach',
      name: '태안 해송 모래해변',
      subtitle: '파도 소리와 붉은 서해 노을, 유목 모닥불의 낭만',
      unlockLevel: 4,
      unlockHarmony: 60,
      seed: 4290,
      waterType: 'beach',
      treeTypes: ['coastal_pine'],
      groundPalette: {
        grass: '#536940',
        grassAlt: '#475b36',
        grassHighlight: '#6b8254',
        dirt: '#968465',
        pebble: '#999283',
        sand: '#d4c29c',
        waterDeep: '#1b4363',
        waterShallow: '#38749e'
      },
      weatherWeights: { clear: 44, breeze: 28, mist: 10, rain: 10, starfall: 8, snow: 0 },
      baseTemp: 19,
      foragePool: ['driftwood', 'pinecone', 'clam', 'twig', 'pebble', 'wild_mugwort'],
      fishPool: ['clam', 'goby', 'black_porgy', 'flounder', 'sea_bass'],
      wildlifePool: ['seagull', 'sand_crab', 'fox', 'otter', 'sparrow'],
      ambientPreset: { fire: 0.65, water: 0.7, wind: 0.45, rain: 0.45, nature: 0.35, music: 0.35 },
      viewpoint: {
        x: 2360,
        y: 1120,
        title: '할미할아비바위 서해 낙조 갯바위',
        vistaDesc: '수평선 너머 두 바위섬 사이로 붉은 태양과 은하수가 바다를 물들이는 서해안 제1경입니다.'
      },
      desc: '해송 방풍림 바로 앞 고운 모래사장에 박지를 구축하는 해변 노지입니다. 유목의 청록빛 불꽃과 바지락 해루질, 감성돔 바다낚시를 즐겨보세요.'
    },
    {
      id: 'gangneung_ridge',
      name: '강릉 안반데기 은하수 능선',
      subtitle: '발아래 운해가 깔리고 별똥별이 쏟아지는 구름 위 고원',
      unlockLevel: 5,
      unlockHarmony: 95,
      seed: 5512,
      waterType: 'pond',
      treeTypes: ['pine', 'birch'],
      groundPalette: {
        grass: '#436144',
        grassAlt: '#39543a',
        grassHighlight: '#5b7d59',
        dirt: '#695b4a',
        pebble: '#807f85',
        sand: '#a69c87',
        waterDeep: '#1f3957',
        waterShallow: '#365b82'
      },
      weatherWeights: { clear: 38, breeze: 24, mist: 16, rain: 6, starfall: 16, snow: 0 },
      baseTemp: 11,
      foragePool: ['twig', 'pinecone', 'oak_log', 'coffee_herb', 'wild_berry', 'sweet_potato_wild'],
      fishPool: ['crucian', 'rainbow_trout', 'golden_carp'],
      wildlifePool: ['roe_deer', 'owl', 'fox', 'mountain_goat', 'firefly', 'sparrow'],
      ambientPreset: { fire: 0.7, water: 0.15, wind: 0.6, rain: 0.4, nature: 0.45, music: 0.4 },
      viewpoint: {
        x: 2350,
        y: 390,
        title: '멍에전망대 해발 1,100m 운해 능선',
        vistaDesc: '구름 바다 위로 풍력발전기가 천천히 돌고 밤이면 머리 위로 은하수 아치가 걸리는 천상의 뷰포인트입니다.'
      },
      desc: '해발 1,100m 구름 위 고원 박지입니다. 밤이면 은하수가 손에 잡힐 듯 쏟아지며 연인·가족과 별자리를 관측하기 가장 아름다운 곳입니다.'
    },
    {
      id: 'daegwallyeong_snow',
      name: '대관령 고요한 설산 박지',
      subtitle: '함박눈 내리는 침엽수림과 위너웰 화목난로 연기의 설중캠핑',
      unlockLevel: 6,
      unlockHarmony: 140,
      seed: 6890,
      waterType: 'snowstream',
      treeTypes: ['snow_fir', 'birch'],
      groundPalette: {
        grass: '#d8e3e8',
        grassAlt: '#c9d6dc',
        grassHighlight: '#edf4f7',
        dirt: '#98a4ab',
        pebble: '#8a979f',
        sand: '#e3edf2',
        waterDeep: '#1f3c52',
        waterShallow: '#426b85'
      },
      weatherWeights: { clear: 28, breeze: 16, mist: 12, rain: 0, starfall: 12, snow: 32 },
      baseTemp: -3,
      foragePool: ['twig', 'birch_log', 'oak_log', 'birch_bark', 'pinecone', 'coffee_herb'],
      fishPool: ['smelt', 'mountain_trout', 'rainbow_trout', 'golden_carp'],
      wildlifePool: ['white_fox', 'mountain_goat', 'owl', 'roe_deer', 'squirrel'],
      ambientPreset: { fire: 0.8, water: 0.25, wind: 0.55, rain: 0.3, nature: 0.25, music: 0.4 },
      viewpoint: {
        x: 2360,
        y: 420,
        title: '선자령 백두대간 상고대 설원 정상',
        vistaDesc: '끝없이 펼쳐진 순백의 눈꽃 능선 너머 동해 바다까지 시야가 트이는 겨울 백패커의 성지입니다.'
      },
      desc: '순백의 설원 위에서 화목난로 연통 연기를 피워 올리는 동계 설중캠핑의 끝판왕 노지입니다.'
    }
  ];

  // 자원 및 식재료
  const ITEMS = {
    twig: { id: 'twig', name: '마른 잔가지', icon: '🪵', category: 'fuel', fuelValue: 10, desc: '피코그릴이나 화로 초기 착화에 쓰는 마른 나뭇가지입니다.' },
    oak_log: { id: 'oak_log', name: '참나무 원목', icon: '🌳', category: 'material', desc: '그란포스 도끼로 패면 화력이 오래가는 참나무 장작이 됩니다.' },
    birch_log: { id: 'birch_log', name: '자작나무 원목', icon: '🪵', category: 'material', desc: '밝은 황금빛 불꽃과 은은한 향을 내는 고급 자작나무 통나무입니다.' },
    firewood: { id: 'firewood', name: '참나무 장작', icon: '🔥', category: 'fuel', fuelValue: 34, flameType: 'warm', desc: '단단히 건조되어 숯불이 오래 유지되는 정통 캠핑 장작입니다.' },
    birch_firewood: { id: 'birch_firewood', name: '자작나무 장작', icon: '✨', category: 'fuel', fuelValue: 30, flameType: 'gold', desc: '황금빛 불꽃과 감성적인 향기를 내뿜는 프리미엄 장작입니다.' },
    driftwood: { id: 'driftwood', name: '바다 유목', icon: '🌊', category: 'fuel', fuelValue: 28, flameType: 'ocean', desc: '바다 미네랄이 스며들어 신비로운 청록색 오로라 불꽃이 일렁입니다.' },
    birch_bark: { id: 'birch_bark', name: '자작나무 껍질', icon: '📜', category: 'tinder', fuelValue: 14, desc: '유분이 풍부해 젖은 날씨에도 단번에 불이 붙는 천연 부싯깃입니다.' },
    featherstick: { id: 'featherstick', name: '페더스틱', icon: '🪶', category: 'tinder', fuelValue: 18, desc: '모라나이프로 장작 모서리를 꽃잎처럼 얇게 깎아 만든 착화제입니다.' },
    pinecone: { id: 'pinecone', name: '마른 솔방울', icon: '🌰', category: 'tinder', fuelValue: 12, flameType: 'spark', desc: '송진 덕분에 타닥타닥 경쾌한 불티를 피우며 잘 탑니다.' },
    pebble: { id: 'pebble', name: '강변 자연석', icon: '🪨', category: 'material', desc: '돌화로 바람막이나 박지 정리에 쓰이는 강돌입니다.' },
    charcoal: { id: 'charcoal', name: '백탄 참숯 잔불', icon: '⚫', category: 'fuel', fuelValue: 25, desc: '장작이 연소된 뒤 남아 고기 굽기에 최적인 은은한 참숯입니다.' },

    wild_mugwort: { id: 'wild_mugwort', name: '야생 참쑥', icon: '🌿', category: 'food', desc: '향긋한 차로 우리거나 해장국에 넣는 봄·가을 산야초입니다.' },
    wild_berry: { id: 'wild_berry', name: '야생 산딸기', icon: '🫐', category: 'food', desc: '숲길 덤불에서 딴 상큼달콤한 자연 간식입니다.' },
    shiitake: { id: 'shiitake', name: '참나무 표고버섯', icon: '🍄', category: 'food', desc: '고기 못지않은 식감과 깊은 향을 지닌 자연산 버섯입니다.' },
    neungi_mushroom: { id: 'neungi_mushroom', name: '자연산 능이버섯', icon: '🍄', category: 'food', desc: '깊은 산속에서만 만날 수 있는 귀한 보양 버섯입니다.' },
    sweet_potato_wild: { id: 'sweet_potato_wild', name: '밤고구마', icon: '🍠', category: 'food', desc: '화로 숯불 속에 호일로 감싸 구워 먹는 달콤한 고구마입니다.' },
    coffee_herb: { id: 'coffee_herb', name: '고산 야생 캐모마일', icon: '🌼', category: 'food', desc: '마음을 차분하게 가라앉히는 은은한 꽃향기 허브입니다.' },

    coffee_bean: { id: 'coffee_bean', name: '게이샤 핸드드립 원두', icon: '🫘', category: 'pantry', price: 8, desc: '칼리타 동드립포트로 새벽 물안개 속에서 내리는 스페셜티 원두입니다.' },
    ramen_pack: { id: 'ramen_pack', name: '노지 봉지라면', icon: '🍜', category: 'pantry', price: 10, desc: '스노우피크 티탄 코펠에 끓여 먹으면 천상의 맛인 캠핑 필수품입니다.' },
    pork_belly: { id: 'pork_belly', name: '두툼한 칼집 삼겹살', icon: '🥩', category: 'pantry', price: 18, desc: '스켑슐트 무쇠 팬 위에서 지글지글 구워내는 노지 만찬입니다.' },
    marshmallow: { id: 'marshmallow', name: '점보 마시멜로 & 통밀크래커', icon: '🍡', category: 'pantry', price: 7, desc: '연인이나 아이와 함께 불꽃에 구워 스모어를 만드는 달콤한 간식입니다.' },
    sweet_potato: { id: 'sweet_potato', name: '호일 군고구마 세트', icon: '🍠', category: 'pantry', price: 8, desc: '잔불에 묻어두면 꿀이 배어 나오는 캠핑 별미입니다.' },
    shrimp_garlic: { id: 'shrimp_garlic', name: '블랙타이거 새우 & 마늘오일', icon: '🦐', category: 'pantry', price: 20, desc: '감바스 알 아히요를 위한 근사한 캠핑 밀키트입니다.' },
    mulled_spice: { id: 'mulled_spice', name: '시나몬 오렌지 뱅쇼 키트', icon: '🍷', category: 'pantry', price: 16, desc: '추운 밤 모닥불 앞에서 함께 나누기 좋은 뱅쇼 재료입니다.' },
    battery_pack: { id: 'battery_pack', name: '21700 리튬 충전지', icon: '🔋', category: 'pantry', price: 6, desc: '오라이트 전술 후레쉬 배터리를 즉시 100% 완충합니다.' },
    boar_meat: { id: 'boar_meat', name: '야생 멧돼지 뒷다리살', icon: '🍖', category: 'food', desc: '밤의 멧돼지를 그란포스 도끼로 물리치고 얻은 쫄깃한 특식 고기입니다.' },

    minnow: { id: 'minnow', name: '여울 피라미', icon: '🐟', category: 'fish', desc: '맑은 강여울을 떼 지어 달리는 은빛 민물고기입니다.' },
    crucian: { id: 'crucian', name: '토종 참붕어', icon: '🐟', category: 'fish', desc: '수초 그늘에서 찌를 묵직하게 올리는 정겨운 어종입니다.' },
    sweetfish: { id: 'sweetfish', name: '청정 은어', icon: '🐟', category: 'fish', desc: '수박 향이 감도는 1급수 하천의 귀한 물고기입니다.' },
    mandarin_fish: { id: 'mandarin_fish', name: '황쏘가리', icon: '🐠', category: 'fish', desc: '여울 바위 틈에 숨어 사는 민물 생태계의 제왕입니다.' },
    mountain_trout: { id: 'mountain_trout', name: '계곡 산천어', icon: '🐟', category: 'fish', desc: '선명한 파마크 무늬를 지닌 냉수성 계류 어종입니다.' },
    rainbow_trout: { id: 'rainbow_trout', name: '무지개송어', icon: '🐟', category: 'fish', desc: '시마노 계류대를 활처럼 휘게 만드는 당찬 손맛의 송어입니다.' },
    marsh_snail: { id: 'marsh_snail', name: '영월 청정 다슬기', icon: '🐚', category: 'fish', desc: '차갑고 맑은 바위 밑에서 주운 초록빛 다슬기입니다.' },
    clam: { id: 'clam', name: '태안 갯벌 바지락', icon: '🦪', category: 'fish', desc: '해변 물가에서 캔 속이 꽉 찬 자연산 바지락입니다.' },
    goby: { id: 'goby', name: '모래해변 망둥어', icon: '🐟', category: 'fish', desc: '밀물 때 활발한 입질을 보여주는 정겨운 바닷고기입니다.' },
    black_porgy: { id: 'black_porgy', name: '은빛 감성돔', icon: '🐠', category: 'fish', desc: '바다 노지 낚시꾼의 로망이라 불리는 명품 어종입니다.' },
    flounder: { id: 'flounder', name: '자연산 도다리', icon: '🐟', category: 'fish', desc: '모래 바닥에 몸을 숨겼다 올라온 담백한 횟감·구이감입니다.' },
    sea_bass: { id: 'sea_bass', name: '서해 따오기 농어', icon: '🐟', category: 'fish', desc: '파도 포말 속에서 묵직하게 차고 나가는 대물 바닷고기입니다.' },
    smelt: { id: 'smelt', name: '대관령 은빙어', icon: '🐟', category: 'fish', desc: '얼음장 같은 겨울 계류에서 건져 올린 투명한 은빛 빙어입니다.' },
    golden_carp: { id: 'golden_carp', name: '전설의 황금잉어', icon: '✨', category: 'fish', desc: '새벽 물안개가 자욱한 시간에만 모습을 드러내는 영물입니다.' }
  };

  // ==========================================================================
  // 텐트 스킨 카탈로그 (실제 카모플라주 및 감성 아웃도어 패턴 도트 구현)
  // ==========================================================================
  const TENT_SKINS = [
    {
      id: 'sand_tan',
      name: '코요테 샌드 탄 (오리지널)',
      price: 0,
      defaultOwned: true,
      icon: '🏜️',
      base: '#c99b68',
      shade: '#9c7347',
      light: '#dfc59f',
      accent: '#a83b2d',
      pattern: 'solid',
      desc: '힐레베르그·노르디스크 특유의 자연 친화적인 클래식 샌드 탄 컬러입니다.'
    },
    {
      id: 'woodland_camo',
      name: 'M81 우드랜드 부시 카모',
      price: 45,
      defaultOwned: false,
      icon: '🌿',
      base: '#5e6b4c',
      shade: '#3b4530',
      light: '#8c7d5b',
      accent: '#272922',
      pattern: 'camo',
      desc: '타이틀 화면의 티피 텐트처럼 깊은 숲속에 완벽히 녹아드는 4색 우드랜드 카모플라주 스킨입니다.'
    },
    {
      id: 'multicam_tactical',
      name: '멀티캠 택티컬 아리드',
      price: 55,
      defaultOwned: false,
      icon: '🪖',
      base: '#a69674',
      shade: '#6e654b',
      light: '#cfc3a6',
      accent: '#4a543b',
      pattern: 'multicam',
      desc: '헬리녹스 택티컬 라인 감성의 정밀 도트 멀티캠 위장 패턴입니다.'
    },
    {
      id: 'forest_olive',
      name: '스칸디나비아 딥 포레스트 그린',
      price: 35,
      defaultOwned: false,
      icon: '🌲',
      base: '#39543e',
      shade: '#263b2a',
      light: '#527358',
      accent: '#d9483b',
      pattern: 'solid',
      desc: '북유럽 원정대 텐트의 시그니처 짙은 그린 원단과 강렬한 레드 가이라인 배색입니다.'
    },
    {
      id: 'pendleton_navajo',
      name: '펜들턴 나바호 에스닉 디자인',
      price: 70,
      defaultOwned: false,
      icon: '🧶',
      base: '#d9cdb8',
      shade: '#b5a48b',
      light: '#ede5d5',
      accent: '#b84632',
      accent2: '#2e6b78',
      pattern: 'navajo',
      desc: '아이보리 코튼 원단 위에 청록·테라코타 다이아몬드 자카드 직조 무늬를 수놓은 감성 디자인 스킨입니다.'
    },
    {
      id: 'alpine_snow_camo',
      name: '멀티캠 알파인 설상 카모',
      price: 65,
      defaultOwned: false,
      icon: '❄️',
      base: '#dde6eb',
      shade: '#adbcc4',
      light: '#f5f9fc',
      accent: '#6f808a',
      pattern: 'snow_camo',
      desc: '대관령 설산 설중캠핑에 최적인 순백·애쉬그레이 동계 설상 위장 패턴입니다.'
    },
    {
      id: 'midnight_constellation',
      name: '미드나잇 성좌 리미티드 스킨',
      price: 95,
      defaultOwned: false,
      icon: '🌌',
      base: '#28334f',
      shade: '#1a2238',
      light: '#3e4d73',
      accent: '#f5d278',
      pattern: 'starlight',
      desc: '깊은 밤하늘 색 원단에 황금빛 별자리 패턴이 은은하게 수놓아진 최고급 한정판 디자인 스킨입니다.'
    },
    {
      id: 'galactic_ufo',
      name: '제타 성운 UFO 홀로그램 스킨',
      price: 150,
      defaultOwned: false,
      icon: '🛸',
      base: '#1f3a52',
      shade: '#141f36',
      light: '#38d9a9',
      accent: '#da77f2',
      pattern: 'galactic',
      desc: '불시착한 외계인 백패커에게 따뜻한 음식을 대접하면 선물 받는 초희귀 오로라 홀로그램 텐트 스킨입니다!'
    }
  ];

  // ==========================================================================
  // 100% 실존 명품 캠핑 기어 라인업 (텐트·실존 체어 5종·화로·랜턴·타프·도구)
  // ==========================================================================
  const GEAR = [
    // --- 실존 텐트 4종 ---
    {
      id: 'alpine_tent',
      name: '힐레베르그 알락 2 (Hilleberg Allak 2)',
      category: 'shelter',
      placeable: true,
      radius: 52,
      warmthAura: 16,
      rainProof: true,
      price: 0,
      defaultOwned: true,
      color: '#c99b68',
      icon: '⛺',
      desc: '백패커들의 드림 텐트! 3폴 외골격 지오데식 구조와 루프 벤틸레이션 캡까지 도트로 정교하게 재현한 사계절 자립식 돔텐트입니다.'
    },
    {
      id: 'tipi_tent',
      name: '텐티피 지르콘 9 CP (Tentipi Zirkon 9 CP)',
      category: 'shelter',
      placeable: true,
      radius: 66,
      warmthAura: 24,
      comfortBonus: 24,
      rainProof: true,
      price: 95,
      defaultOwned: false,
      color: '#8c7d5b',
      icon: '⛺',
      desc: '타이틀 화면에 등장한 스웨덴 정통 원뿔형 면혼방 티피 텐트입니다! 우드랜드 카모 스킨을 입히면 부시크래프트 감성이 극대화됩니다.'
    },
    {
      id: 'bell_tent',
      name: '노르디스크 아스가르드 12.6 (Nordisk Asgard)',
      category: 'shelter',
      placeable: true,
      radius: 72,
      warmthAura: 26,
      comfortBonus: 30,
      rainProof: true,
      price: 125,
      defaultOwned: false,
      color: '#dfd4bc',
      icon: '🎪',
      desc: '북극곰 감성의 아이코닉 레거시 코튼 벨텐트입니다. A프레임 출입구와 반달 하단 메쉬창이 있어 가족 캠핑에도 넉넉합니다.'
    },
    {
      id: 'atlas_dome',
      name: '힐레베르그 아틀라스 밀스펙 (Hilleberg Atlas)',
      category: 'shelter',
      placeable: true,
      radius: 82,
      warmthAura: 34,
      comfortBonus: 38,
      rainProof: true,
      price: 185,
      defaultOwned: false,
      color: '#4e5e44',
      icon: '🏕️',
      desc: '극지 원정대 베이스캠프용 거대 지오데식 돔 쉘터입니다. 압도적인 존재감과 최고의 보온·방풍 성능을 자랑합니다.'
    },

    // --- 실존 캠핑 의자 5종 ---
    {
      id: 'low_chair',
      name: '헬리녹스 체어원 (Helinox Chair One)',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 26,
      comfortBonus: 14,
      price: 0,
      defaultOwned: true,
      color: '#c4b093',
      icon: '🪑',
      desc: 'DAC 시그니처 하늘색 알루미늄 합금 폴대와 립스탑 시트로 이루어진 초경량 백패킹 체어의 대명사입니다.'
    },
    {
      id: 'kermit_chair',
      name: '커밋체어 월넛 탄 (Kermit Chair Walnut)',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 28,
      comfortBonus: 20,
      price: 42,
      defaultOwned: false,
      color: '#8c5835',
      icon: '🪑',
      desc: '수제 아메리칸 다크 월넛 원목 아치 프레임과 황동 브라켓, 1000D 코듀라 원단이 어우러진 클래식 감성 체어입니다.'
    },
    {
      id: 'snowpeak_low30',
      name: '스노우피크 로우체어 30 (Snow Peak Low Chair 30)',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 30,
      comfortBonus: 24,
      price: 52,
      defaultOwned: false,
      color: '#6e6854',
      icon: '🪑',
      desc: '결 고운 대나무(뱀부) 집성목 암레스트와 안정적인 크로스 다리 구조로 장시간 불멍에도 허리가 편안한 명품 로우체어입니다.'
    },
    {
      id: 'coleman_lay',
      name: '콜맨 3단 리클라이닝 레이체어 (Coleman Lay Chair)',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 32,
      comfortBonus: 26,
      price: 58,
      defaultOwned: false,
      color: '#526348',
      icon: '💺',
      desc: '높은 하이백 등받이를 뒤로 젖혀 밤하늘 별멍과 낮잠을 동시에 즐길 수 있는 올리브 리클라이너 체어입니다.'
    },
    {
      id: 'helinox_savannah',
      name: '헬리녹스 사바나체어 & 락킹풋 (Savannah Rocking)',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 34,
      comfortBonus: 34,
      price: 78,
      defaultOwned: false,
      color: '#3b4248',
      icon: '🪑',
      desc: '폭신한 헤드레스트 베개와 하단 락킹풋 러너가 장착되어 살랑살랑 흔들의자처럼 불멍을 즐기는 최상위 체어입니다.'
    },

    // --- 실존 화로대 & 화목난로 3종 ---
    {
      id: 'solo_firepit',
      name: '피코그릴 398 초경량 화로대 (Picogrill 398)',
      category: 'fire',
      placeable: true,
      radius: 30,
      warmthAura: 28,
      price: 0,
      defaultOwned: true,
      color: '#adb5bd',
      icon: '🔥',
      desc: '스위스 설계 초경량 접이식 스테인리스 화구판과 X자 와이어 프레임으로 통나무를 그대로 얹어 태우는 명품 백패킹 화로입니다.'
    },
    {
      id: 'hex_firepit',
      name: '스노우피크 스텐 화로대 L 풀세트 (Snow Peak Fireplace L)',
      category: 'fire',
      placeable: true,
      radius: 36,
      warmthAura: 42,
      fuelEfficiency: 1.25,
      price: 72,
      defaultOwned: false,
      color: '#ced4da',
      icon: '🔥',
      desc: '평생 쓴다는 두꺼운 역피라미드 스테인리스 본체와 숯불 베이스 플레이트, 그릴 브릿지가 결합된 정통 화로대입니다.'
    },
    {
      id: 'wood_stove',
      name: '위너웰 노마드 뷰 화목난로 M (Winnerwell Nomad View)',
      category: 'fire',
      placeable: true,
      radius: 36,
      warmthAura: 65,
      fuelEfficiency: 1.45,
      rainProofSelf: true,
      price: 135,
      defaultOwned: false,
      color: '#495057',
      icon: '♨️',
      desc: '측면 대형 내열 세라믹 유리창으로 일렁이는 불꽃을 감상하며 비·눈 속에서도 꺼지지 않는 304 스텐 화목난로입니다.'
    },

    // --- 실존 타프 · 테이블 · 코트 · 랜턴 ---
    {
      id: 'hexa_tarp',
      name: '힐레베르그 타프 20 XP (Hilleberg Tarp 20 XP)',
      category: 'tarp',
      placeable: true,
      radius: 120,
      coverRadius: 155,
      rainProof: true,
      price: 48,
      defaultOwned: false,
      color: '#526947',
      icon: '⛱️',
      desc: '케블라급 인열강도의 실리콘 코팅 원단 타프입니다. 아래에 화로대와 체어를 두면 우중캠핑 시 빗물을 완벽히 막아줍니다!'
    },
    {
      id: 'recta_tarp',
      name: '노르디스크 카리 20 면타프 (Nordisk Kari 20)',
      category: 'tarp',
      placeable: true,
      radius: 145,
      coverRadius: 190,
      rainProof: true,
      price: 92,
      defaultOwned: false,
      color: '#dfd5c0',
      icon: '🏕️',
      desc: '짙은 그늘과 아늑한 빗소리를 만들어주는 대형 테크니컬 코튼 렉타 타프입니다. 온 가족 의자와 테이블을 모두 품어줍니다.'
    },
    {
      id: 'wood_table',
      name: '스노우피크 IGT 원액션 뱀부 테이블 (IGT Bamboo)',
      category: 'furniture',
      placeable: true,
      radius: 38,
      comfortBonus: 16,
      cookingBonus: 0.2,
      price: 46,
      defaultOwned: false,
      color: '#b88b54',
      icon: '🪵',
      desc: '대나무 상판에 플랫버너 모듈과 칼리타 동드립포트, 티타늄 시에라컵이 세팅된 하이엔드 키친 테이블입니다.'
    },
    {
      id: 'hammock',
      name: '헬리녹스 택티컬 코트원 컨버터블 (Helinox Cot One)',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 44,
      comfortBonus: 26,
      price: 62,
      defaultOwned: false,
      color: '#8c7a5b',
      icon: '🛌',
      desc: '텐션 레버 시스템으로 팽팽한 침대 감각을 구현한 코요테 탄 야전침대입니다. 낮잠과 밤하늘 별멍에 최고입니다.'
    },
    {
      id: 'windscreen',
      name: '미니멀웍스 진회색 캔버스 진막 윈드스크린',
      category: 'fire',
      placeable: true,
      radius: 42,
      windBlock: true,
      price: 38,
      defaultOwned: false,
      color: '#576154',
      icon: '🛡️',
      desc: '화로대 뒤편 칼바람을 막아 복사열을 모아주고 장작 연소 효율을 30% 높여주는 대형 면 혼방 진막입니다.'
    },
    {
      id: 'brass_lantern',
      name: '베어본즈 레일로드 랜턴 (Barebones Railroad Bronze)',
      category: 'light',
      placeable: true,
      radius: 18,
      lightRadius: 215,
      warmthAura: 6,
      comfortBonus: 12,
      price: 34,
      defaultOwned: false,
      color: '#8c6239',
      icon: '🏮',
      desc: '빈티지 철도원 와이어 가드 속 에디슨 나선형 필라멘트가 따뜻한 호박색 빛을 비추는 감성 랜턴입니다.'
    },
    {
      id: 'petromax_hk500',
      name: '페트로막스 HK500 황동 등유랜턴 (Petromax HK500)',
      category: 'light',
      placeable: true,
      radius: 20,
      lightRadius: 310,
      warmthAura: 16,
      comfortBonus: 22,
      price: 85,
      defaultOwned: false,
      color: '#e6b84c',
      icon: '💡',
      desc: '400CP의 압도적인 광량과 황동 압력 탱크·반사갓을 자랑하는 독일제 가압식 등유랜턴의 전설입니다.'
    },
    {
      id: 'string_garland',
      name: '콜맨 루미에르 인디고 호롱 & 에디슨 스트링 조명',
      category: 'light',
      placeable: true,
      radius: 52,
      lightRadius: 250,
      comfortBonus: 20,
      price: 52,
      defaultOwned: false,
      color: '#ffd98e',
      icon: '✨',
      desc: '우드 타프 폴대에 걸린 따뜻한 에디슨 벌브 스트링과 라탄 워머 가스 호롱이 박지 전체를 로맨틱하게 밝힙니다.'
    },
    {
      id: 'telescope',
      name: '빅센 포르타 II 굴절 천체망원경 (Vixen Porta II A80Mf)',
      category: 'special',
      placeable: true,
      radius: 24,
      starBonus: 1.5,
      price: 90,
      defaultOwned: false,
      color: '#f2f4f7',
      icon: '🔭',
      desc: '하얀 경통과 미세동 삼각대를 갖춘 정통 천체망원경입니다. 연인·아이와 함께 별자리와 성운을 관측할 때 큰 보너스를 줍니다.'
    },

    // --- 실존 명품 휴대 도구 5종 ---
    {
      id: 'bush_knife',
      name: '모라나이프 가버그 풀탱 스텐 (Morakniv Garberg)',
      category: 'tool',
      placeable: false,
      price: 32,
      defaultOwned: false,
      icon: '🗡️',
      desc: '스웨덴제 3.2mm 풀탱 스칸디 그라인드 부시크래프트 나이프입니다. 페더스틱 제작이 해금되고 채집 수확량이 늘어납니다.'
    },
    {
      id: 'hultafors_axe',
      name: '그란포스 브룩스 스몰 포레스트 액스 (Gränsfors Bruk)',
      category: 'tool',
      placeable: false,
      price: 62,
      defaultOwned: false,
      icon: '🪓',
      desc: '장인의 이니셜이 각인된 스웨덴 수제 단조 도끼입니다. 장작 수확량이 늘어나고 야간 멧돼지에게 2배의 도끼 타격을 입힙니다!'
    },
    {
      id: 'cast_griddle',
      name: '스켑슐트 무쇠 팬 & 칼리타 동드립 세트 (Skeppshult & Kalita)',
      category: 'tool',
      placeable: false,
      price: 56,
      defaultOwned: false,
      icon: '🍳',
      desc: '스웨덴 통주물 팬과 수제 동드립포트로 모든 캠핑 요리와 커피의 회복량·호감도 선물 효과가 25% 상승합니다.'
    },
    {
      id: 'tactical_flashlight',
      name: '오라이트 시커 4 프로 4600루멘 (Olight Seeker 4 Pro)',
      category: 'tool',
      placeable: false,
      price: 44,
      defaultOwned: false,
      icon: '🔦',
      desc: '칠흑 같은 노지 밤을 대낮처럼 가르는 4600루멘 대구경 전술 후레쉬입니다. 조사 거리 +45%, 배터리 소모 50% 감소!'
    },
    {
      id: 'pro_rod',
      name: '시마노 카디프 네이티브 스페셜 계류대 (Shimano Cardiff)',
      category: 'tool',
      placeable: false,
      price: 65,
      defaultOwned: false,
      icon: '🎣',
      desc: '코르크 그립과 우드 릴시트가 빛나는 명품 계류·바다 루어대입니다. 입질 대기가 단축되고 산천어·감성돔·황금잉어 확률이 상승합니다.'
    },
    {
      id: 'martin_guitar',
      name: '마틴 백패커 트래블 통기타 (Martin Backpacker)',
      category: 'tool',
      placeable: false,
      price: 0,
      defaultOwned: true,
      icon: '🎸',
      desc: '슬림한 원목 바디로 백패커들에게 사랑받는 실존 여행용 어쿠스틱 기타입니다. 모닥불 앞에서 연주해 평온·호감도를 채우고 반딧불이를 불러모읍니다!'
    },
    {
      id: 'sony_radio',
      name: '소니 ICF-5900 스카이센서 단파 라디오 (Sony ICF-5900)',
      category: 'tool',
      placeable: false,
      price: 0,
      defaultOwned: true,
      icon: '📻',
      desc: '아날로그 튜닝 다이얼로 심야 FM, 산악 기상청, 노지 분실물 방송, 그리고 미확인 심우주 외계 신호까지 수신하는 명기 라디오입니다.'
    },
    {
      id: 'metal_detector',
      name: '마인랩 뱅퀴시 540 금속탐지기 (Minelab Vanquish 540)',
      category: 'tool',
      placeable: false,
      price: 36,
      defaultOwned: false,
      icon: '📡',
      desc: '수풀과 모래 밑에 묻힌 24K 금반지, 분실 지갑, 운석, 심지어 누군가 숨겨둔 RTX 5090까지 거리별 비프음으로 정밀 추적합니다!'
    },
    {
      id: 'jeep_awning',
      name: '아르보레아 지프 사이드 어닝 & 황동 LED바 (Jeep Awning)',
      category: 'tool',
      placeable: false,
      price: 64,
      defaultOwned: false,
      icon: '🚙',
      desc: '내 1996 지프 체로키 XJ 루프랙 옆으로 270도 감성 카키 어닝과 따뜻한 LED 바를 펼쳐 차박 라운지를 완성합니다! (차량 주변 우중 보호 & 온기 증가)'
    },
    {
      id: 'jeep_rooftop',
      name: '아이캠퍼 스카이캠프 3.0 루프탑 텐트 (iKamper Skycamp)',
      category: 'tool',
      placeable: false,
      price: 110,
      defaultOwned: false,
      icon: '🏕️',
      desc: '지프 체로키 지붕 위에 장착되는 하드쉘 확장형 루프탑 텐트와 사다리입니다! 박지 품격과 가족 캠핑 안락함이 대폭 상승합니다.'
    },
    {
      id: 'jeep_inverter',
      name: '에코플로우 델타 프로 3600Wh 파워뱅크 (EcoFlow Delta Pro)',
      category: 'tool',
      placeable: false,
      price: 54,
      defaultOwned: false,
      icon: '⚡',
      desc: '220V 고출력 인버터 내장 인산철 파워뱅크입니다! 후레쉬 자동 무선 충전은 물론, 노지에서 주운 RTX 5090까지 풀로드 구동시킵니다!'
    },
    {
      id: 'alien_lantern',
      name: '제타 성운 반중력 플라즈마 오브 랜턴',
      category: 'light',
      placeable: true,
      radius: 22,
      lightRadius: 350,
      warmthAura: 20,
      comfortBonus: 32,
      price: 0,
      defaultOwned: false,
      color: '#38d9a9',
      icon: '🛸',
      desc: '길 잃은 외계인 백패커가 보답으로 주고 간 미지의 반중력 구체 랜턴입니다. 공중에 둥둥 떠서 신비로운 민트·오로라 빛으로 밤을 밝힙니다!'
    },
    {
      id: 'rtx5090_rig',
      name: '지프 인버터 직결 GeForce RTX 5090 난방·채굴 리그',
      category: 'light',
      placeable: true,
      radius: 24,
      lightRadius: 195,
      warmthAura: 35,
      comfortBonus: 25,
      price: 0,
      defaultOwned: false,
      color: '#74b816',
      icon: '🖥️',
      desc: '산속에서 발굴한 RTX 5090을 파워뱅크에 직결한 괴물 캠핑 난방기(?)입니다! 600W 풀로드 온기로 영하의 밤을 훈훈하게 데우며 주기적으로 평온 포인트를 채굴합니다!'
    },
    {
      id: 'golden_axe',
      name: '산신령의 황금 그란포스 명장 도끼',
      category: 'tool',
      placeable: false,
      price: 0,
      defaultOwned: false,
      icon: '✨',
      desc: '새벽 물안개 속 산신령에게 정직함을 인정받아 하사받은 전설의 순금 도끼입니다. 원목 채집량 3배 & 야간 멧돼지를 단 한 방에 물리칩니다!'
    }
  ];

  // 캠핑 요리 & 드립커피 레시피 15종
  const RECIPES = [
    {
      id: 'pour_over_coffee',
      name: '칼리타 핸드드립 게이샤 모닝커피',
      icon: '☕',
      needFire: true,
      ingredients: { coffee_bean: 1 },
      warmth: 22,
      satiety: 8,
      serenity: 24,
      xp: 14,
      desc: '가느다란 동드립포트 물줄기로 원두 빵을 부풀려 내린 향기로운 모닝 커피입니다.'
    },
    {
      id: 'mugwort_tea',
      name: '시에라컵 야생 참쑥 온차',
      icon: '🍵',
      needFire: true,
      ingredients: { wild_mugwort: 2 },
      warmth: 24,
      satiety: 6,
      serenity: 20,
      xp: 12,
      desc: '직접 채집한 참쑥을 티타늄 시에라컵에 우려내어 몸속까지 포근해지는 차입니다.'
    },
    {
      id: 'floral_tea',
      name: '안반데기 고산 캐모마일 베리 티',
      icon: '🌼',
      needFire: true,
      ingredients: { coffee_herb: 1, wild_berry: 1 },
      warmth: 20,
      satiety: 10,
      serenity: 30,
      xp: 18,
      desc: '고산 야생화와 산딸기를 띄운 달콤하고 향긋한 힐링 티입니다.'
    },
    {
      id: 'roasted_sweet_potato',
      name: '피코그릴 참숯 호일 군고구마',
      icon: '🍠',
      needFire: true,
      ingredients: { sweet_potato: 1 },
      altIngredients: { sweet_potato_wild: 1 },
      warmth: 20,
      satiety: 30,
      serenity: 18,
      xp: 14,
      desc: '참숯 잔불 속에 푹 구워 반으로 갈라 호호 불어 먹는 꿀고구마입니다.'
    },
    {
      id: 'campfire_smore',
      name: '모닥불 골든 마시멜로 스모어',
      icon: '🍡',
      needFire: true,
      ingredients: { marshmallow: 1 },
      warmth: 12,
      satiety: 22,
      serenity: 26,
      xp: 12,
      desc: '아이와 연인이 가장 좋아하는 겉바속촉 달콤한 모닥불 스모어입니다.'
    },
    {
      id: 'rainy_ramen',
      name: '스노우피크 티탄코펠 우중 라면',
      icon: '🍜',
      needFire: true,
      ingredients: { ramen_pack: 1 },
      warmth: 30,
      satiety: 42,
      serenity: 25,
      xp: 16,
      rainBonus: 1.35,
      desc: '힐레베르그 타프 위로 빗방울 떨어질 때 후루룩 먹는 노지 최고의 소울푸드입니다.'
    },
    {
      id: 'griddle_pork',
      name: '스켑슐트 무쇠팬 통삼겹 & 표고구이',
      icon: '🥓',
      needFire: true,
      ingredients: { pork_belly: 1, shiitake: 1 },
      warmth: 26,
      satiety: 58,
      serenity: 34,
      xp: 24,
      desc: '무쇠 팬 위에서 지글지글 익어가는 칼집 삼겹살과 자연산 표고버섯 만찬입니다.'
    },
    {
      id: 'skewered_fish',
      name: '강변 직화 계류어 소금꼬치구이',
      icon: '🐟',
      needFire: true,
      anyFish: ['minnow', 'crucian', 'sweetfish', 'mountain_trout', 'rainbow_trout', 'smelt'],
      warmth: 22,
      satiety: 44,
      serenity: 28,
      xp: 22,
      desc: '방금 낚은 신선한 민물고기를 화로 가장자리에 꽂아 원적외선 복사열로 구워냈습니다.'
    },
    {
      id: 'neungi_hotpot',
      name: '자작나무 숲 자연산 능이버섯 전골',
      icon: '🍲',
      needFire: true,
      ingredients: { neungi_mushroom: 1, wild_mugwort: 1 },
      warmth: 38,
      satiety: 48,
      serenity: 38,
      xp: 30,
      desc: '진한 산속 보양 국물이 보글보글 끓어오르는 프리미엄 버섯 전골입니다.'
    },
    {
      id: 'snail_soup',
      name: '영월 맑은 다슬기 참쑥 해장국',
      icon: '🥣',
      needFire: true,
      ingredients: { marsh_snail: 2, wild_mugwort: 1 },
      warmth: 32,
      satiety: 40,
      serenity: 30,
      xp: 25,
      desc: '새벽 물안개 보며 한 숟갈 뜨면 속이 확 풀리는 시원한 다슬기 국입니다.'
    },
    {
      id: 'clam_steamed',
      name: '태안 바지락 화이트와인 버터술찜',
      icon: '🦪',
      needFire: true,
      ingredients: { clam: 2 },
      warmth: 28,
      satiety: 42,
      serenity: 35,
      xp: 26,
      desc: '해변 노을 아래 입을 벌린 바지락 국물이 일품인 감성 안주입니다.'
    },
    {
      id: 'gambas',
      name: '별밤 무쇠스킬렛 감바스 알 아히요',
      icon: '🦐',
      needFire: true,
      ingredients: { shrimp_garlic: 1 },
      warmth: 24,
      satiety: 46,
      serenity: 36,
      xp: 24,
      desc: '마늘 향 가득한 올리브오일에 통새우가 보글거리는 연인 동행 인기 메뉴입니다.'
    },
    {
      id: 'sea_fish_steak',
      name: '해변 자연산 감성돔 숯불구이',
      icon: '🐠',
      needFire: true,
      anyFish: ['black_porgy', 'flounder', 'sea_bass', 'goby'],
      warmth: 26,
      satiety: 54,
      serenity: 38,
      xp: 30,
      desc: '직접 낚은 자연산 바닷고기를 백탄 참숯 위에 노릇하게 구운 일품 요리입니다.'
    },
    {
      id: 'winter_vin_chaud',
      name: '위너웰 난로 위 시나몬 뱅쇼',
      icon: '🍷',
      needFire: true,
      ingredients: { mulled_spice: 1, wild_berry: 1 },
      warmth: 48,
      satiety: 20,
      serenity: 40,
      xp: 28,
      desc: '화목난로 상판 위에서 은은하게 데워 언 손을 녹여주는 로맨틱한 겨울 음료입니다.'
    },
    {
      id: 'boar_bbq',
      name: '참숯 직화 야생 멧돼지 통바비큐',
      icon: '🍖',
      needFire: true,
      ingredients: { boar_meat: 1 },
      warmth: 38,
      satiety: 68,
      serenity: 42,
      xp: 35,
      desc: '밤의 멧돼지를 도끼로 물리치고 얻은 귀한 고기를 두툼하게 썰어 구운 특식입니다.'
    }
  ];

  // ==========================================================================
  // 여자 노지 캠퍼 히로인 「한서연」 & 커플 동행 미션 & 결혼 후 아이 교육 미션!
  // ==========================================================================
  const HEROINE = {
    id: 'seoyeon',
    name: '한서연',
    title: '필름카메라를 든 솔로 백패커',
    marriedTitle: '든든한 평생의 캠핑 단짝 · 아내',
    childName: '하늘이',
    stages: [
      { min: 0, label: '우연한 노지 이웃', desc: '가끔 먼 숲가에 홀로 텐트를 치고 장작이나 커피를 나눠주는 친절한 여성 백패커' },
      { min: 40, label: '설레는 동행 캠퍼', desc: '다른 노지로 떠날 때 지프 조수석에 함께 타고 따라와 같은 박지에서 캠핑을 즐기는 사이!' },
      { min: 75, label: '깊어진 연인 예감', desc: '모닥불 앞 눈빛만 봐도 마음이 통하는 특별한 사이 (100% 달성 시 프러포즈 & 결혼 가능!)' },
      { min: 100, label: '평생의 반려자', desc: '자작나무 숲 스몰웨딩으로 부부가 되어 아이에게 자연과 캠핑을 가르쳐주는 따뜻한 가족' }
    ],
    coupleMissions: [
      {
        id: 'cm_coffee',
        title: '둘이서 새벽 물안개 드립커피 타임',
        desc: '서연이와 함께 있을 때 [칼리타 핸드드립 게이샤 모닝커피] 1잔 내리기',
        type: 'cook',
        target: 'pour_over_coffee',
        affectionReward: 18,
        pointsReward: 25
      },
      {
        id: 'cm_dinner',
        title: '모닥불 로맨틱 노지 만찬 대접하기',
        desc: '서연이와 함께 있을 때 [무쇠팬 통삼겹] 또는 [감바스] 또는 [시나몬 뱅쇼] 요리하기',
        type: 'cook_any',
        targets: ['griddle_pork', 'gambas', 'winter_vin_chaud'],
        affectionReward: 20,
        pointsReward: 30
      },
      {
        id: 'cm_travel',
        title: '지프 조수석에 태우고 새 노지로 동행 여행',
        desc: '호감도 40% 이상에서 전국 노지 지도로 다른 캠핑 스팟에 서연이와 함께 이동하기',
        type: 'travel_together',
        affectionReward: 22,
        pointsReward: 35
      },
      {
        id: 'cm_star',
        title: '나란히 앉아 밤하늘 별자리 찾기',
        desc: '서연이와 함께 있는 밤에 밤하늘 별자리 관측 성공하기',
        type: 'stargaze',
        affectionReward: 20,
        pointsReward: 30
      }
    ],
    childMissions: [
      {
        id: 'kid_fire',
        step: 1,
        title: '[아빠·엄마의 자연학교 1교시] 파이어스틸로 모닥불 피우기',
        desc: '하늘이가 지켜보는 앞에서 화로대에 장작이나 페더스틱을 넣어 불 지피기!',
        kidDialogue: '“우와아!! 아빠 손에서 반짝 불꽃이 튀더니 따뜻한 모닥불이 됐어요!!”',
        pointsReward: 30
      },
      {
        id: 'kid_smore',
        step: 2,
        title: '[자연학교 2교시] 달콤한 마시멜로 스모어 구워주기',
        desc: '모닥불 위에서 하늘이가 제일 좋아하는 [모닥불 골든 마시멜로 스모어] 또는 [군고구마] 만들기!',
        kidDialogue: '“호호 불어서 먹으니까 세상에서 제일 달콤해요! 엄마 아빠 최고!!”',
        pointsReward: 35
      },
      {
        id: 'kid_fish',
        step: 3,
        title: '[자연학교 3교시] 여울가 첫 물고기 낚시 가르쳐주기',
        desc: '하늘이와 함께 물가에서 물고기를 1마리 낚아 올리기!',
        kidDialogue: '“잡았다아!! 은빛 비늘이 반짝거려요! 내가 뜰채로 도와줬죠?!”',
        pointsReward: 40
      },
      {
        id: 'kid_star',
        step: 4,
        title: '[자연학교 4교시] 밤하늘 별자리 이야기 들려주기',
        desc: '맑은 밤하늘에서 하늘이와 함께 별자리 관측하기!',
        kidDialogue: '“저기 국자 모양 별이 북두칠성이구나! 나도 커서 엄마 아빠 같은 멋진 캠퍼 될래요!”',
        pointsReward: 40
      },
      {
        id: 'kid_lnt',
        step: 5,
        title: '[자연학교 졸업반] 머문 자리 흔적 남기지 않기 (클린 캠핑 LNT)',
        desc: '박지 주변의 숯재나 흔적을 깨끗이 치우거나 클린 정리 실천하기!',
        kidDialogue: '“우리가 머문 자리는 처음보다 더 깨끗하게! 다람쥐랑 수달아 안녕, 또 놀러 올게!”',
        pointsReward: 60
      }
    ]
  };

  // 멀찍이 떨어진 곳에서 간헐적으로 마주치는 일반 이웃 노지 캠퍼 NPC 4인
  const NPCS = [
    {
      id: 'minsu',
      name: '백패커 민수',
      title: '힐레베르그 유저 · 산악 백패커',
      icon: '🎒',
      tentColor: '#3d5943',
      coatColor: '#3d6b58',
      coatLight: '#568f77',
      hatColor: '#2d3640',
      greeting: '반가워요! 능선 넘어오다 경치가 너무 좋아서 알락 피칭했습니다. 따뜻한 드립커피 한 잔 같이 하실래요?',
      talkLines: [
        '밤에는 오라이트 후레쉬[F] 없이는 한 치 앞도 안 보이니까 배터리를 늘 챙기세요. 지프 시거잭에서도 충전되더라고요!',
        '새벽 5시~8시 사이에 물가로 내려가 보세요. 강물 위로 피어오르는 새벽 물안개가 정말 장관입니다.'
      ],
      foodName: '지리산 흑돼지 육포 & 티탄코펠 수제비',
      drinkName: '칼리타 핸드드립 에티오피아 커피',
      giftItem: 'coffee_bean'
    },
    {
      id: 'eunjeong',
      name: '오지 여행가 은정',
      title: '전국 비경을 기록하는 에세이 작가',
      icon: '🏕️',
      tentColor: '#9e6b4b',
      coatColor: '#b85d43',
      coatLight: '#d67b60',
      hatColor: '#dfd1b8',
      greeting: '어머, 건너편에 베어본즈 불빛이 예쁘게 보이길래 반가웠어요! 적당히 거리가 있어 서로 조용하니 참 좋네요.',
      talkLines: [
        '밤에 멧돼지 만나면 그란포스 도끼로 쫓아낼 수 있는데, 반달가슴곰이 나오면 절대 싸우지 말고 무조건 지프(🚙)로 뛰세요!!',
        '가끔 노란 마운틴 파카 입은 여성 백패커 서연 씨 보셨나요? 마음씨도 따뜻하고 진짜 베테랑 노지 캠퍼랍니다!'
      ],
      foodName: '보글보글 부산 어묵탕 & 구운 가래떡',
      drinkName: '따뜻한 시나몬 뱅쇼 한 잔',
      giftItem: 'battery_pack'
    },
    {
      id: 'park',
      name: '여울 강태공 박씨',
      title: '시마노 계류대를 쓰는 30년 차 노지인',
      icon: '🎣',
      tentColor: '#546e61',
      coatColor: '#6b5e49',
      coatLight: '#877860',
      hatColor: '#485442',
      greeting: '허허, 젊은 캠퍼 양반 반갑구먼! 방금 여울에서 건진 놈들로 매운탕 올렸는데 한 사발 같이 하시게.',
      talkLines: [
        '머문 자리를 티끌 없이 치워두면(LNT) 수달이나 귀한 산짐승들이 경계를 풀고 찾아온다네.',
        '커밋체어나 스노우피크 로우체어 하나 장만해 두면 몇 시간을 앉아 불멍해도 허리가 아주 편하지!'
      ],
      foodName: '양은냄비 얼큰 민물매운탕',
      drinkName: '구수한 장작불 결명자·옥수수차',
      giftItem: 'ramen_pack'
    },
    {
      id: 'doyun',
      name: '부시크래프터 도윤',
      title: '모라나이프로 쿠크사 컵을 깎는 장인',
      icon: '🪵',
      tentColor: '#5e6b4c',
      coatColor: '#7a5236',
      coatLight: '#996a49',
      hatColor: '#36271e',
      greeting: '참나무 장작 타는 냄새가 좋아서 인사드립니다. 직접 깎은 자작나무 쿠크사 컵에 온차 한 잔 드릴게요.',
      talkLines: [
        '텐티피에 우드랜드 카모 스킨을 입혀두면 진짜 정통 부시크래프트 야영장 느낌이 살아납니다.',
        '페트로막스 HK500 황동 랜턴을 켜면 밤에도 사이트 주변이 대낮처럼 포근해지죠.'
      ],
      foodName: '참나무 훈연 통베이컨 & 표고구이',
      drinkName: '솔잎 향 가득한 온차 & 피트 위스키 한 모금',
      giftItem: 'firewood'
    }
  ];

  // 평화로운 야생동물 13종
  const WILDLIFE = {
    sparrow: { id: 'sparrow', name: '산참새', icon: '🐦', time: 'day', rarity: 1, desc: '아침 햇살과 함께 박지 주변을 종종걸음으로 산책하는 작은 새입니다.' },
    squirrel: { id: 'squirrel', name: '청설모와 다람쥐', icon: '🐿️', time: 'day', rarity: 1, desc: '솔방울을 볼 가득 물고 소나무 줄기를 오르내리는 숲의 이웃입니다.' },
    firefly: { id: 'firefly', name: '청정 반딧불이', icon: '✨', time: 'night', rarity: 2, desc: '깨끗한 물가 밤공기 속을 초록빛 별처럼 유영하는 밤의 요정입니다.' },
    water_deer: { id: 'water_deer', name: '새벽 물안개 아기 고라니', icon: '🦌', time: 'dawn_dusk', rarity: 2, desc: '물안개 피는 새벽 강가에 조심스럽게 물을 마시러 내려온 온순한 친구입니다.' },
    otter: { id: 'otter', name: '1급수 여울 수달', icon: '🦦', time: 'any', rarity: 3, desc: '청정 여울에서만 만날 수 있는 반가운 손님입니다. 클린 캠퍼의 박지를 좋아합니다.' },
    owl: { id: 'owl', name: '깊은숲 수리부엉이', icon: '🦉', time: 'night', rarity: 2, desc: '모닥불 타닥거리는 밤, 먼 나뭇가지 위에서 부엉— 하고 낮게 인사합니다.' },
    fox: { id: 'fox', name: '붉은 숲여우', icon: '🦊', time: 'dawn_dusk', rarity: 3, desc: '호기심 어린 눈빛으로 베어본즈 불빛을 멀리서 바라보다 쉬어갑니다.' },
    roe_deer: { id: 'roe_deer', name: '자작나무 숲 노루', icon: '🦌', time: 'day', rarity: 3, desc: '하얀 자작나무 기둥 사이를 우아하게 거니는 숲의 주인입니다.' },
    kingfisher: { id: 'kingfisher', name: '비취빛 물총새', icon: '🐦', time: 'day', rarity: 3, desc: '계곡 이끼 바위 위에서 보석처럼 반짝이는 청록색 깃털을 뽐냅니다.' },
    seagull: { id: 'seagull', name: '서해 갈매기', icon: '🕊️', time: 'day', rarity: 1, desc: '해풍을 타고 유유히 태안 해변 하늘을 활공합니다.' },
    sand_crab: { id: 'sand_crab', name: '모래해변 달랑게', icon: '🦀', time: 'any', rarity: 2, desc: '파도가 빠진 젖은 모래사장 위를 옆걸음으로 재빠르게 달립니다.' },
    mountain_goat: { id: 'mountain_goat', name: '고원 산양', icon: '🐐', time: 'dawn_dusk', rarity: 4, desc: '구름 능선과 바위 절벽을 지키는 신비롭고 고고한 천연기념물 산양입니다.' },
    white_fox: { id: 'white_fox', name: '대관령 눈여우', icon: '🦊', time: 'night', rarity: 5, desc: '함박눈 내리는 고요한 설산 밤에만 기적처럼 찾아오는 순백의 손님입니다.' }
  };

  // 밤하늘 별자리 12종
  const STARS = [
    { id: 'ursa_major', name: '북두칠성', season: 'all', points: [[0.18,0.28],[0.25,0.25],[0.31,0.29],[0.38,0.33],[0.40,0.42],[0.49,0.44],[0.52,0.34]], desc: '노지 캠퍼와 아이에게 언제나 북쪽 하늘의 길잡이가 되어주는 일곱 별입니다.' },
    { id: 'cassiopeia', name: '카시오페이아자리', season: 'all', points: [[0.62,0.20],[0.67,0.28],[0.73,0.23],[0.79,0.31],[0.85,0.24]], desc: '은하수 한가운데서 선명한 W 모양으로 빛나는 밤하늘의 여왕입니다.' },
    { id: 'cygnus', name: '백조자리 (데네브)', season: '여름', points: [[0.48,0.18],[0.50,0.28],[0.52,0.39],[0.41,0.29],[0.60,0.27]], desc: '여름 은하수 강물 위를 날개 펼쳐 날아가는 십자 모양의 별자리입니다.' },
    { id: 'lyra', name: '거문고자리 (직녀성)', season: '여름', points: [[0.33,0.18],[0.36,0.24],[0.40,0.25],[0.38,0.31],[0.34,0.30]], desc: '푸른빛 일등성 베가가 반짝이며 잔잔한 밤하늘의 선율을 들려줍니다.' },
    { id: 'orion', name: '오리온자리', season: '겨울', points: [[0.42,0.20],[0.54,0.22],[0.46,0.34],[0.49,0.34],[0.52,0.34],[0.43,0.47],[0.55,0.46]], desc: '겨울 화목난로 연통 위로 가장 당당하고 화려하게 떠오르는 삼태성입니다.' },
    { id: 'taurus', name: '황소자리와 플레이아데스', season: '겨울', points: [[0.24,0.34],[0.30,0.38],[0.34,0.42],[0.30,0.45],[0.25,0.49],[0.19,0.24]], desc: '붉은 알데바란과 오밀조밀 모인 좀생이별 성단이 보석처럼 빛납니다.' },
    { id: 'leo', name: '봄의 사자자리', season: '봄', points: [[0.58,0.34],[0.54,0.27],[0.59,0.22],[0.64,0.25],[0.63,0.33],[0.74,0.36],[0.79,0.32]], desc: '따뜻한 봄바람이 불기 시작할 때 동쪽 능선 위로 떠오르는 별자리입니다.' },
    { id: 'virgo', name: '처녀자리 (스피카)', season: '봄', points: [[0.26,0.42],[0.33,0.38],[0.40,0.41],[0.46,0.48],[0.39,0.32],[0.47,0.35]], desc: '봄밤 호수 위에 맑은 진주빛을 드리우는 스피카가 인상적입니다.' },
    { id: 'pegasus', name: '가을의 페가수스 대사각형', season: '가을', points: [[0.38,0.24],[0.54,0.23],[0.55,0.39],[0.39,0.40],[0.31,0.18],[0.62,0.45]], desc: '선선한 단풍철 깊어진 밤하늘 한복판을 넓게 수놓는 사각형 별자리입니다.' },
    { id: 'andromeda', name: '안드로메다 성운길', season: '가을', points: [[0.55,0.39],[0.63,0.35],[0.71,0.31],[0.79,0.26],[0.65,0.28]], desc: '도시 불빛 없는 깊은 노지에서만 육안으로 희미한 은하 빛무리를 볼 수 있습니다.' },
    { id: 'pleiades_shower', name: '은하수 유성우의 밤', season: 'all', special: 'starfall', points: [[0.22,0.19],[0.35,0.15],[0.50,0.14],[0.66,0.17],[0.78,0.22]], desc: '별똥별이 머리 위를 스쳐 지나갈 때 가족의 소원을 담아 기록한 특별한 밤입니다.' },
    { id: 'winter_diamond', name: '설산 겨울 대삼각형', season: '겨울', points: [[0.42,0.20],[0.35,0.48],[0.58,0.44],[0.42,0.20]], desc: '시리도록 맑은 영하의 밤공기 속에서 다이아몬드처럼 투명하게 빛나는 별들입니다.' }
  ];

  const MASTERIES = [
    { id: 'bushcraft', name: '부시크래프트', icon: '🪓', desc: '모라나이프·그란포스 도끼 채집 및 장작 효율 상승' },
    { id: 'cooking', name: '노지 미식가', icon: '🍳', desc: '스켑슐트·칼리타 요리 및 드립커피 회복량 상승' },
    { id: 'fishing', name: '계류·해변 강태공', icon: '🎣', desc: '시마노 낚시 입질 속도 및 대물 발견 확률 상승' },
    { id: 'nature', name: '자연 교감', icon: '🦌', desc: '야생동물 방문 및 빅센 천체 관측 보너스 상승' },
    { id: 'lnt', name: '클린 캠퍼 (LNT)', icon: '🌱', desc: '흔적 남기지 않기 실천으로 자연 친화도 획득량 상승' }
  ];

  const SEASONS = ['봄', '여름', '가을', '겨울'];

  const WEATHER_INFO = {
    clear: { name: '맑음', icon: '☀️', nightIcon: '🌙', desc: '별과 햇살이 선명한 쾌청한 날씨' },
    breeze: { name: '솔바람', icon: '🍃', nightIcon: '🍃', desc: '나뭇잎과 타프 자락이 기분 좋게 흔들리는 산들바람' },
    mist: { name: '자욱한 물안개', icon: '🌫️', nightIcon: '🌫️', desc: '수면 위로 몽환적인 안개가 짙게 피어오르는 날씨' },
    rain: { name: '우중캠핑 (보슬비)', icon: '🌧️', nightIcon: '🌧️', desc: '힐레베르그·카리 타프 위로 빗방울이 토독거리는 감성 우중' },
    starfall: { name: '은하수 유성우', icon: '🌠', nightIcon: '🌠', desc: '구름 한 점 없이 별똥별이 쏟아지는 밤' },
    snow: { name: '설중캠핑 (함박눈)', icon: '❄️', nightIcon: '❄️', desc: '세상이 고요해질 만큼 포근히 내려앉는 눈' }
  };

  // ==========================================================================
  // 기상천외 노지 초희귀 발굴물 & 양심 선택 이벤트 DB (RTX 5090 · 돈지갑 · 금반지 · 산삼 · 운석)
  // ==========================================================================
  const TREASURES = [
    {
      id: 'rtx_5090',
      name: '방수 펠리칸 백에 숨겨진 GeForce RTX 5090 FE',
      icon: '🖥️',
      rarity: 5,
      headline: '헐?! 수풀 바위 틈에서 미개봉 [GeForce RTX 5090 파운더스 에디션] 박스를 발견했습니다!!',
      desc: '방수 지퍼백 안쪽에 쪽지가 붙어 있습니다: "여보 미안해... 보너스 탄 걸로 몰래 샀어. 다음 주 솔로캠핑 와서 챙겨갈게..." 어떡할까요?!',
      optionHonest: {
        label: '📢 라디오 분실물 방송으로 유부남 주인 찾아 돌려주기',
        sub: '눈물 흘리는 주인 캠퍼의 사례금 (+120 평온 P · 서연 호감도 +22% · 통삼겹 2팩 선물!)'
      },
      optionKeep: {
        label: '🔌 내 박지 에코플로우/지프 인버터에 꽂아 난방 & 채굴기로 쓰기!',
        sub: '설치형 기어 [RTX 5090 난방·채굴 리그] 영구 획득! (풀로드 발열 난방 + 자동 포인트 채굴!)'
      }
    },
    {
      id: 'lost_wallet',
      name: '오만원권이 두툼하게 든 악어가죽 돈지갑',
      icon: '👛',
      rarity: 4,
      headline: '자갈밭 사이에서 오만원권 다발이 꽉 찬 두툼한 가죽 돈지갑을 주웠습니다!',
      desc: '안에는 신분증과 가족사진, 현금 다발이 들어 있습니다. 아무도 보는 사람이 없는 고요한 노지... 당신의 선택은?',
      optionHonest: {
        label: '🚔 관할 파출소 유실물 센터에 정직하게 신고하기',
        sub: '뿌듯한 선행! 지갑 주인의 감사 편지 & 사례금 (+95 평온 P · 서연 호감도 +18% · 자연친화도 +20)'
      },
      optionKeep: {
        label: '🤫 "주운 사람이 임자지..." 슬쩍 비상금으로 챙기기',
        sub: '즉시 +70 평온 P 획득! (단, 모닥불을 볼 때마다 양심이 살짝 콕콕 찔려 평온도 -12)'
      }
    },
    {
      id: 'gold_ring',
      name: '낙엽 아래 반짝이는 24K 순금 쌍가락지 (금반지)',
      icon: '💍',
      rarity: 4,
      headline: '흙 속에서 영롱한 황금빛을 내뿜는 묵직한 [24K 순금 반지]를 발견했습니다!',
      desc: '반지 안쪽에 "백년해로 1984"라는 정겨운 각인이 새겨져 있습니다. 계곡물에 손 씻다 흘리신 걸까요?',
      optionHonest: {
        label: '💌 마을 이장님·분실물 센터를 통해 어르신 부부 찾아드리기',
        sub: '노부부의 감동 사례 (+110 평온 P · 서연 호감도 +25% · 게이샤 원두 3봉 선물!)'
      },
      optionKeep: {
        label: '💰 읍내 금은방 시세로 현금화하기',
        sub: '즉시 +78 평온 P 획득! (평온도 -10)'
      }
    },
    {
      id: 'wild_ginseng',
      name: '백 년 묵은 심마니 천종산삼',
      icon: '🌿',
      rarity: 5,
      headline: '심봤다아—!! 깊은 숲 그늘 이끼 아래서 영험한 [백 년 묵은 천종산삼]을 발견했습니다!!',
      desc: '은은한 산삼 향기가 온 숲에 퍼집니다. 그 자리에서 달여 마시거나 가족 보양식으로 나눌 수 있습니다!',
      optionHonest: {
        label: '🍵 가족·연인과 함께 경건하게 달여 마시기',
        sub: '체력·온기·포만·평온 100% 완충 + 서연 호감도 +15% + 평온 +85 P!'
      },
      optionKeep: {
        label: '🏺 약초 도감 등록 & 귀한 산삼주 담그기',
        sub: '평온 +95 P + 자연친화도 +25 획득!'
      }
    },
    {
      id: 'star_meteorite',
      name: '은하수에서 떨어진 영롱한 별똥별 운석 조각',
      icon: '☄️',
      rarity: 5,
      headline: '땅이 살짝 움푹 패인 자리에서 푸른 오로라 빛이 감도는 [별똥별 운석 조각]을 주웠습니다!',
      desc: '만지면 미세한 우주 진동이 느껴집니다. 밤하늘 어딘가의 외계 문명이 이 신호를 추적하고 있을지도 모릅니다!',
      optionHonest: {
        label: '🛸 하늘을 향해 운석 파동 신호 보내기 (외계인 캠퍼 호출!)',
        sub: '평온 +75 P + 오늘 밤 숲가에 [길 잃은 외계인 UFO] 즉시 출현!!'
      },
      optionKeep: {
        label: '✨ 천문 도감에 전설 표본으로 소장하기',
        sub: '평온 +95 P + 별자리 관측 숙련도 대폭 상승!'
      }
    }
  ];

  // ==========================================================================
  // 소니 ICF-5900 아날로그 단파 라디오 주파수 채널 4종
  // ==========================================================================
  const RADIO_CHANNELS = [
    {
      id: 'fm_cozy',
      freq: '89.1 MHz',
      name: '솔바람 심야 캠핑 FM',
      icon: '🎵',
      desc: '잔잔한 통기타 선율과 전국 솔로 캠퍼들의 엽서 사연이 흘러나옵니다. (청취 시 평온 회복)'
    },
    {
      id: 'am_lost',
      freq: '96.3 MHz',
      name: '강원·충남 노지 분실물 레이더 방송',
      icon: '📢',
      desc: '누군가 노지에 흘리고 간 금반지·돈지갑·비상금 RTX 5090의 대략적인 방위 힌트를 알려줍니다!'
    },
    {
      id: 'wx_noaa',
      freq: '104.5 MHz',
      name: '산악 기상청 & 물안개 예보관',
      icon: '🌤️',
      desc: '현재 고도의 기압골을 분석해 다가올 날씨와 새벽 물안개·은하수 유성우 관측 적기를 안내합니다.'
    },
    {
      id: 'sw_alien',
      freq: '133.7 MHz',
      name: '미확인 심우주 괴전파 대역',
      icon: '🛸',
      desc: '치지직... 삐리리... 밤하늘 너머 외계 탐사선과 교신하여 길 잃은 외계인 UFO 착륙을 유도합니다!'
    }
  ];

  window.NojiData = {
    SPOTS,
    ITEMS,
    TENT_SKINS,
    GEAR,
    RECIPES,
    HEROINE,
    NPCS,
    WILDLIFE,
    STARS,
    MASTERIES,
    SEASONS,
    WEATHER_INFO,
    TREASURES,
    RADIO_CHANNELS
  };
})();
