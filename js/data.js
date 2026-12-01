// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Commercial Mobile Edition Data & Economy DB
// 디아블로풍 리얼 다크·자연 톤 팔레트 · 일본/글로벌 매니악 개라지 브랜드 ·
// 엔드컨텐츠 오프로드 캠핑카(유니모그) 실내 차박 · 5막 드라마틱 연애 서사 · 상용화 과금/밸런스
// ============================================================================
(function () {
  'use strict';

  // 디아블로풍 사실적 저채도·명암비 지형 팔레트 적용 전국 6대 노지
  const SPOTS = [
    {
      id: 'hongcheon_river',
      name: '홍천 소나무 자갈강변',
      subtitle: '짙은 적송 그림자와 새벽 물안개가 머무는 강변 야영지',
      unlockLevel: 1,
      unlockHarmony: 0,
      seed: 1042,
      waterType: 'river',
      treeTypes: ['pine', 'oak'],
      groundPalette: {
        grass: '#2d3b26',
        grassAlt: '#222e1c',
        grassHighlight: '#415236',
        dirt: '#4f4132',
        pebble: '#5d5c57',
        sand: '#7d725f',
        waterDeep: '#112633',
        waterShallow: '#214252'
      },
      weatherWeights: { clear: 38, breeze: 22, mist: 18, rain: 15, starfall: 7, snow: 0 },
      baseTemp: 17,
      foragePool: ['twig', 'oak_log', 'pinecone', 'pebble', 'wild_mugwort', 'wild_berry', 'shiitake'],
      fishPool: ['minnow', 'crucian', 'mandarin_fish', 'marsh_snail', 'sweetfish'],
      wildlifePool: ['sparrow', 'squirrel', 'firefly', 'water_deer', 'otter', 'owl'],
      ambientPreset: { fire: 0.65, water: 0.45, wind: 0.35, rain: 0.5, nature: 0.45, music: 0.3 },
      viewpoint: {
        x: 2320,
        y: 440,
        title: '홍천강 칼바위 굽이 절벽',
        vistaDesc: '검푸른 강물 위로 피어오르는 물안개와 겹겹이 잠긴 산맥의 중후한 능선이 펼쳐집니다.'
      },
      desc: '거친 강자갈밭과 묵직한 노송 군락이 어우러진 정통 노지입니다. 새벽녘 수면 위로 드리우는 물안개가 압권입니다.'
    },
    {
      id: 'inje_birch',
      name: '인제 원대리 자작나무 심림',
      subtitle: '창백한 하얀 수피와 짙은 이끼 숲의 신비로운 대비',
      unlockLevel: 3,
      unlockHarmony: 20,
      seed: 2088,
      waterType: 'pond',
      treeTypes: ['birch', 'pine'],
      groundPalette: {
        grass: '#2f3d28',
        grassAlt: '#24301e',
        grassHighlight: '#455739',
        dirt: '#4a3b2c',
        pebble: '#69665e',
        sand: '#786c58',
        waterDeep: '#142d33',
        waterShallow: '#254a52'
      },
      weatherWeights: { clear: 34, breeze: 24, mist: 21, rain: 14, starfall: 7, snow: 0 },
      baseTemp: 14,
      foragePool: ['twig', 'birch_log', 'birch_bark', 'shiitake', 'neungi_mushroom', 'wild_berry', 'coffee_herb'],
      fishPool: ['minnow', 'crucian', 'rainbow_trout', 'marsh_snail'],
      wildlifePool: ['sparrow', 'squirrel', 'fox', 'owl', 'roe_deer', 'firefly'],
      ambientPreset: { fire: 0.65, water: 0.2, wind: 0.55, rain: 0.5, nature: 0.6, music: 0.35 },
      viewpoint: {
        x: 2340,
        y: 430,
        title: '원대리 순백 자작나무 능선 마루',
        vistaDesc: '어두운 심림 속에서 수만 그루의 하얀 자작나무 기둥이 서늘한 빛내림을 받아 빛납니다.'
      },
      desc: '고요하고 깊은 백색 자작나무 원시림입니다. 자작나무 껍질 부싯깃과 귀한 능이버섯을 얻을 수 있습니다.'
    },
    {
      id: 'yeongwol_valley',
      name: '영월 어라연 암벽 협곡',
      subtitle: '검은 기암괴석과 옥빛 심연 계류가 흐르는 오지',
      unlockLevel: 5,
      unlockHarmony: 45,
      seed: 3177,
      waterType: 'valley',
      treeTypes: ['oak', 'maple', 'pine'],
      groundPalette: {
        grass: '#243828',
        grassAlt: '#1b2b1e',
        grassHighlight: '#36523b',
        dirt: '#453a2e',
        pebble: '#4f5453',
        sand: '#69675f',
        waterDeep: '#0f2e30',
        waterShallow: '#1f4f52'
      },
      weatherWeights: { clear: 28, breeze: 18, mist: 25, rain: 23, starfall: 6, snow: 0 },
      baseTemp: 13,
      foragePool: ['twig', 'oak_log', 'pebble', 'wild_mugwort', 'shiitake', 'neungi_mushroom', 'sweet_potato_wild'],
      fishPool: ['marsh_snail', 'minnow', 'mountain_trout', 'mandarin_fish', 'sweetfish'],
      wildlifePool: ['otter', 'firefly', 'water_deer', 'kingfisher', 'owl', 'squirrel'],
      ambientPreset: { fire: 0.65, water: 0.65, wind: 0.3, rain: 0.55, nature: 0.5, music: 0.3 },
      viewpoint: {
        x: 2380,
        y: 460,
        title: '동강 어라연 천길 단애 전망암',
        vistaDesc: '수직으로 깎아지른 검은 석회암 절벽 아래로 짙은 비취빛 급류가 소용돌이칩니다.'
      },
      desc: '험준한 바위 협곡 사이로 차가운 계류가 흐르는 상급자용 부시크래프트 박지입니다.'
    },
    {
      id: 'taean_beach',
      name: '태안 곰솔 검은모래 해변',
      subtitle: '거친 서해 파도와 해풍에 휜 해송림, 유목 불꽃',
      unlockLevel: 7,
      unlockHarmony: 75,
      seed: 4290,
      waterType: 'beach',
      treeTypes: ['coastal_pine'],
      groundPalette: {
        grass: '#354229',
        grassAlt: '#28331e',
        grassHighlight: '#495938',
        dirt: '#635642',
        pebble: '#666158',
        sand: '#9c8c6e',
        waterDeep: '#0f283d',
        waterShallow: '#224c6b'
      },
      weatherWeights: { clear: 42, breeze: 28, mist: 10, rain: 12, starfall: 8, snow: 0 },
      baseTemp: 18,
      foragePool: ['driftwood', 'pinecone', 'clam', 'twig', 'pebble', 'wild_mugwort'],
      fishPool: ['clam', 'goby', 'black_porgy', 'flounder', 'sea_bass'],
      wildlifePool: ['seagull', 'sand_crab', 'fox', 'otter', 'sparrow'],
      ambientPreset: { fire: 0.65, water: 0.7, wind: 0.45, rain: 0.45, nature: 0.35, music: 0.35 },
      viewpoint: {
        x: 2360,
        y: 1120,
        title: '할미할아비바위 검붉은 낙조 갯바위',
        vistaDesc: '거친 파도가 부서지는 암초 너머로 검붉은 태양이 수평선을 태우며 가라앉습니다.'
      },
      desc: '소금기 머금은 해풍과 파도 소리가 밤새 울려 퍼지는 오프로드 해변 박지입니다.'
    },
    {
      id: 'gangneung_ridge',
      name: '강릉 안반데기 천상 운해 능선',
      subtitle: '해발 1,100m 거센 산바람과 발아래 흐르는 구름 바다',
      unlockLevel: 9,
      unlockHarmony: 115,
      seed: 5512,
      waterType: 'pond',
      treeTypes: ['pine', 'birch'],
      groundPalette: {
        grass: '#2b3d2c',
        grassAlt: '#202e21',
        grassHighlight: '#3d543d',
        dirt: '#473e33',
        pebble: '#59585e',
        sand: '#756e5f',
        waterDeep: '#122236',
        waterShallow: '#223b57'
      },
      weatherWeights: { clear: 38, breeze: 24, mist: 16, rain: 6, starfall: 16, snow: 0 },
      baseTemp: 10,
      foragePool: ['twig', 'pinecone', 'oak_log', 'coffee_herb', 'wild_berry', 'sweet_potato_wild'],
      fishPool: ['crucian', 'rainbow_trout', 'golden_carp'],
      wildlifePool: ['roe_deer', 'owl', 'fox', 'mountain_goat', 'firefly', 'sparrow'],
      ambientPreset: { fire: 0.7, water: 0.15, wind: 0.6, rain: 0.4, nature: 0.45, music: 0.4 },
      viewpoint: {
        x: 2350,
        y: 390,
        title: '멍에전망대 해발 1,100m 고원 절벽',
        vistaDesc: '발아래 끝없는 운해가 파도처럼 밀려오고 머리 위로 장엄한 은하수가 가로지릅니다.'
      },
      desc: '구름보다 높은 백두대간 고원 능선입니다. 강풍을 버티는 하이엔드 쉘터와 난방 장비가 빛을 발합니다.'
    },
    {
      id: 'daegwallyeong_snow',
      name: '대관령 선자령 혹한 설원',
      subtitle: '영하의 눈보라와 화목난로 불빛만이 생존을 지키는 극동계 노지',
      unlockLevel: 12,
      unlockHarmony: 165,
      seed: 6890,
      waterType: 'snowstream',
      treeTypes: ['snow_fir', 'birch'],
      groundPalette: {
        grass: '#aebdc4',
        grassAlt: '#95a5ad',
        grassHighlight: '#d5e1e6',
        dirt: '#6d787d',
        pebble: '#5e6970',
        sand: '#bccad1',
        waterDeep: '#102230',
        waterShallow: '#264357'
      },
      weatherWeights: { clear: 26, breeze: 16, mist: 12, rain: 0, starfall: 12, snow: 34 },
      baseTemp: -6,
      foragePool: ['twig', 'birch_log', 'oak_log', 'birch_bark', 'pinecone', 'coffee_herb'],
      fishPool: ['smelt', 'mountain_trout', 'rainbow_trout', 'golden_carp'],
      wildlifePool: ['white_fox', 'mountain_goat', 'owl', 'roe_deer', 'squirrel'],
      ambientPreset: { fire: 0.8, water: 0.25, wind: 0.55, rain: 0.3, nature: 0.25, music: 0.4 },
      viewpoint: {
        x: 2360,
        y: 420,
        title: '선자령 백두대간 상고대 칼바람 봉우리',
        vistaDesc: '얼어붙은 상고대 설목 너머로 창백한 달빛과 동해의 수평선이 아득히 펼쳐집니다.'
      },
      desc: '유니모그 모터홈과 위너웰·사보타 화목난로가 진가를 발휘하는 최종 엔드게임 설원 박지입니다.'
    }
  ];

  // 자원 · 식재료 · 프러포즈 크래프팅 아이템 (현실적인 골드 시세 밸런싱)
  const ITEMS = {
    twig: { id: 'twig', name: '마른 잔가지', icon: '🪵', sellPrice: 8, category: 'fuel', fuelValue: 10, desc: '초기 불씨를 잡을 때 쓰는 마른 가지입니다.' },
    oak_log: { id: 'oak_log', name: '참나무 원목', icon: '🌳', sellPrice: 22, category: 'material', desc: '도끼로 쪼개면 화력이 묵직한 참나무 장작이 됩니다.' },
    birch_log: { id: 'birch_log', name: '자작나무 원목', icon: '🪵', sellPrice: 28, category: 'material', desc: '고급스러운 향과 밝은 불꽃을 내는 자작나무 원목입니다.' },
    firewood: { id: 'firewood', name: '참나무 장작', icon: '🔥', sellPrice: 12, category: 'fuel', fuelValue: 34, flameType: 'warm', desc: '건조가 잘 되어 잉걸불이 오래가는 정통 장작입니다.' },
    birch_firewood: { id: 'birch_firewood', name: '자작나무 장작', icon: '✨', sellPrice: 16, category: 'fuel', fuelValue: 32, flameType: 'gold', desc: '은은한 금빛 화염이 피어오르는 상급 장작입니다.' },
    driftwood: { id: 'driftwood', name: '바다 유목', icon: '🌊', sellPrice: 25, category: 'fuel', fuelValue: 28, flameType: 'ocean', desc: '염분 미네랄 반응으로 청록빛 불꽃이 일렁입니다.' },
    birch_bark: { id: 'birch_bark', name: '자작나무 수피', icon: '📜', sellPrice: 18, category: 'tinder', fuelValue: 15, desc: '비 오는 날에도 단번에 착화되는 천연 오일 수피입니다.' },
    featherstick: { id: 'featherstick', name: '수제 페더스틱', icon: '🪶', sellPrice: 24, category: 'tinder', fuelValue: 20, desc: '헬레/모라 나이프로 결을 살려 깎아낸 부시크래프트 착화제입니다.' },
    pinecone: { id: 'pinecone', name: '마른 솔방울', icon: '🌰', sellPrice: 10, category: 'tinder', fuelValue: 12, flameType: 'spark', desc: '송진 불티가 경쾌하게 튀며 타오릅니다.' },
    pebble: { id: 'pebble', name: '강변 자연석', icon: '🪨', sellPrice: 6, category: 'material', desc: '바람막이나 사이트 정돈에 쓰이는 자연석입니다.' },
    charcoal: { id: 'charcoal', name: '비장탄 참숯', icon: '⚫', sellPrice: 18, category: 'fuel', fuelValue: 26, desc: '연기 없이 강한 복사열을 내는 직화 요리용 숯불입니다.' },
    proposal_ring_box: { id: 'proposal_ring_box', name: '자작나무 수제 각인 반지함', icon: '💍', sellPrice: 500, category: 'special', desc: '자작나무 원목과 24K 금 세공으로 직접 깎아 만든 세상에 단 하나뿐인 프러포즈 반지입니다.' },

    wild_mugwort: { id: 'wild_mugwort', name: '야생 참쑥', icon: '🌿', sellPrice: 18, category: 'food', desc: '시에라컵에 우려내거나 전골에 넣는 향긋한 산야초입니다.' },
    wild_berry: { id: 'wild_berry', name: '야생 산딸기', icon: '🫐', sellPrice: 20, category: 'food', desc: '숲길 가시덤불에서 딴 새콤달콤한 열매입니다.' },
    shiitake: { id: 'shiitake', name: '참나무 표고버섯', icon: '🍄', sellPrice: 32, category: 'food', desc: '갓이 두툼해 구웠을 때 육즙이 가득한 자연산 표고입니다.' },
    neungi_mushroom: { id: 'neungi_mushroom', name: '자연산 능이버섯', icon: '🍄', sellPrice: 75, category: 'food', desc: '일 년에 며칠만 모습을 드러내는 최고급 산속 진미입니다.' },
    sweet_potato_wild: { id: 'sweet_potato_wild', name: '해남 밤고구마', icon: '🍠', sellPrice: 24, category: 'food', desc: '숯불 호일 구이에 최적인 달콤한 고구마입니다.' },
    coffee_herb: { id: 'coffee_herb', name: '고산 야생 캐모마일', icon: '🌼', sellPrice: 35, category: 'food', desc: '서연이 특히 좋아하는 은은한 고원 허브꽃입니다.' },

    coffee_bean: { id: 'coffee_bean', name: '파나마 게이샤 원두', icon: '🫘', price: 65, sellPrice: 35, category: 'pantry', desc: '코만단테 C40으로 분쇄해 내리는 플로럴 풍미의 스페셜티 원두입니다.' },
    ramen_pack: { id: 'ramen_pack', name: '노지 얼큰 봉지라면', icon: '🍜', price: 55, sellPrice: 28, category: 'pantry', desc: '우중·설중 캠핑에서 영혼을 달래주는 한 그릇입니다.' },
    pork_belly: { id: 'pork_belly', name: '숙성 두툼 통삼겹', icon: '🥩', price: 110, sellPrice: 55, category: 'pantry', desc: '무쇠 그리들 위에서 겉바속촉으로 구워내는 메인 바비큐입니다.' },
    marshmallow: { id: 'marshmallow', name: '아티산 마시멜로 & 비스킷', icon: '🍡', price: 48, sellPrice: 24, category: 'pantry', desc: '모닥불 잔불에 노릇하게 구워 스모어를 만듭니다.' },
    sweet_potato: { id: 'sweet_potato', name: '호일 군고구마 팩', icon: '🍠', price: 50, sellPrice: 25, category: 'pantry', desc: '화로 재 속에 묻어두면 꿀이 흐르는 간식입니다.' },
    shrimp_garlic: { id: 'shrimp_garlic', name: '감바스 블랙타이거 키트', icon: '🦐', price: 125, sellPrice: 60, category: 'pantry', desc: '엑스트라버진 올리브유와 통마늘, 새우로 구성된 감성 안주입니다.' },
    mulled_spice: { id: 'mulled_spice', name: '시나몬 오렌지 뱅쇼 키트', icon: '🍷', price: 115, sellPrice: 55, category: 'pantry', desc: '화목난로 위에서 데워 마시는 로맨틱 겨울 와인 키트입니다.' },
    battery_pack: { id: 'battery_pack', name: '21700 대용량 리튬배터리', icon: '🔋', price: 45, sellPrice: 20, category: 'pantry', desc: '후레쉬 및 전자장비를 즉시 100% 충전합니다.' },
    boar_meat: { id: 'boar_meat', name: '야생 멧돼지 바비큐육', icon: '🍖', sellPrice: 95, category: 'food', desc: '야간 멧돼지 습격을 물리치고 얻은 귀한 전리품 고기입니다.' },

    minnow: { id: 'minnow', name: '여울 피라미', icon: '🐟', sellPrice: 35, category: 'fish', desc: '맑은 여울을 가르는 날렵한 민물고기입니다.' },
    crucian: { id: 'crucian', name: '토종 참붕어', icon: '🐟', sellPrice: 48, category: 'fish', desc: '수초 사이에서 묵직한 찌올림을 주는 정겨운 어종입니다.' },
    sweetfish: { id: 'sweetfish', name: '1급수 청정 은어', icon: '🐟', sellPrice: 85, category: 'fish', desc: '은은한 수박 향이 감도는 고급 계류어입니다.' },
    mandarin_fish: { id: 'mandarin_fish', name: '영월 황쏘가리', icon: '🐠', sellPrice: 160, category: 'fish', desc: '깊은 바위 소에 서식하는 희귀 황금빛 쏘가리입니다.' },
    mountain_trout: { id: 'mountain_trout', name: '계곡 산천어', icon: '🐟', sellPrice: 115, category: 'fish', desc: '선명한 파마크 무늬가 아름다운 계류의 보석입니다.' },
    rainbow_trout: { id: 'rainbow_trout', name: '대물 무지개송어', icon: '🐟', sellPrice: 110, category: 'fish', desc: '카디프 루어대를 활처럼 휘게 만드는 당찬 손맛의 주인공입니다.' },
    marsh_snail: { id: 'marsh_snail', name: '동강 청정 다슬기', icon: '🐚', sellPrice: 40, category: 'fish', desc: '해장국 국물을 깊고 시원하게 내주는 다슬기입니다.' },
    clam: { id: 'clam', name: '태안 갯벌 바지락', icon: '🦪', sellPrice: 45, category: 'fish', desc: '술찜에 넣으면 감칠맛이 폭발하는 자연산 바지락입니다.' },
    goby: { id: 'goby', name: '서해 참망둥어', icon: '🐟', sellPrice: 42, category: 'fish', desc: '밀물 해변에서 손쉽게 만나는 정겨운 바닷고기입니다.' },
    black_porgy: { id: 'black_porgy', name: '갯바위 은빛 감성돔', icon: '🐠', sellPrice: 175, category: 'fish', desc: '바다 노지 낚시꾼들이 밤새 기다리는 최고의 대상어입니다.' },
    flounder: { id: 'flounder', name: '자연산 도다리', icon: '🐟', sellPrice: 120, category: 'fish', desc: '모래 바닥에서 묵직하게 올라오는 담백한 고급 어종입니다.' },
    sea_bass: { id: 'sea_bass', name: '파도 포말 따오기 농어', icon: '🐟', sellPrice: 155, category: 'fish', desc: '거친 파도 속에서 강렬한 바늘털이를 보여주는 대물입니다.' },
    smelt: { id: 'smelt', name: '선자령 투명 은빙어', icon: '🐟', sellPrice: 65, category: 'fish', desc: '얼음 계류에서만 낚이는 고소하고 투명한 겨울 어종입니다.' },
    golden_carp: { id: 'golden_carp', name: '영물 황금잉어', icon: '✨', sellPrice: 380, category: 'fish', desc: '새벽 물안개와 완벽한 챔질 타이밍에만 모습을 드러내는 전설 어종입니다!' }
  };

  // ==========================================================================
  // 텐트 스킨 (나탈디자인 레트로·네이버후드 다크카모·다이니마 DCF 등 매니악 라인업!)
  // ==========================================================================
  const TENT_SKINS = [
    {
      id: 'sand_tan',
      name: '밀리터리 코요테 탄 (Standard)',
      price: 0,
      gemPrice: 0,
      defaultOwned: true,
      icon: '🏜️',
      base: '#8f714e',
      shade: '#5e4830',
      light: '#b5946d',
      accent: '#8c2d23',
      pattern: 'solid',
      desc: '차분하고 중후한 저채도 샌드 탄 원단입니다. 어떤 숲 지형에도 자연스럽게 어우러집니다.'
    },
    {
      id: 'woodland_camo',
      name: 'M81 부시 우드랜드 카모',
      price: 950,
      gemPrice: 0,
      defaultOwned: false,
      icon: '🌿',
      base: '#465239',
      shade: '#293021',
      light: '#6e6246',
      accent: '#181a15',
      pattern: 'camo',
      desc: '깊은 침엽수림 그늘 속에 완벽히 위장되는 정통 4색 부시크래프트 카모플라주입니다.'
    },
    {
      id: 'multicam_tactical',
      name: 'NEIGHBORHOOD 다크 블랙카모 (한정판)',
      price: 0,
      gemPrice: 280,
      gachaPool: true,
      defaultOwned: false,
      icon: '🖤',
      base: '#2b2f33',
      shade: '#181b1e',
      light: '#454b52',
      accent: '#101214',
      pattern: 'multicam',
      desc: '일본 스트릿·아웃도어 콜라보 감성의 올블랙 어반 택티컬 카모 스킨입니다! (개라지 추첨 또는 💎 구매)'
    },
    {
      id: 'forest_olive',
      name: '사보타 핀란드 밀스펙 올리브드랍',
      price: 780,
      gemPrice: 0,
      defaultOwned: false,
      icon: '🌲',
      base: '#33422f',
      shade: '#1f291c',
      light: '#4b5e45',
      accent: '#a63329',
      pattern: 'solid',
      desc: '북유럽 군납 캔버스 특유의 거칠고 묵직한 올리브 드랍 원단입니다.'
    },
    {
      id: 'pendleton_navajo',
      name: 'NATAL DESIGN 레트로 스트라이프 & 나바호',
      price: 1650,
      gemPrice: 220,
      gachaPool: true,
      defaultOwned: false,
      icon: '🧶',
      base: '#b09f84',
      shade: '#7d6f59',
      light: '#cfc0a5',
      accent: '#9c3625',
      accent2: '#23535e',
      pattern: 'navajo',
      desc: '나탈디자인 & 펜들턴 감성의 빈티지 기하학 직조 패턴 스킨입니다.'
    },
    {
      id: 'alpine_snow_camo',
      name: '다이니마 DCF 화이트 반투명 큐벤 스킨',
      price: 2200,
      gemPrice: 260,
      gachaPool: true,
      defaultOwned: false,
      icon: '❄️',
      base: '#c7d4db',
      shade: '#8f9fa8',
      light: '#eaf2f7',
      accent: '#4e5d66',
      pattern: 'snow_camo',
      desc: 'Zpacks·HMG 특유의 바스락거리는 초경량 반투명 다이니마(큐벤 파이버) 원단 질감을 재현했습니다!'
    },
    {
      id: 'midnight_constellation',
      name: '미드나잇 아스트랄 골드 리미티드',
      price: 3200,
      gemPrice: 350,
      defaultOwned: false,
      icon: '🌌',
      base: '#1d253b',
      shade: '#111626',
      light: '#2f3b5c',
      accent: '#e0b85c',
      pattern: 'starlight',
      desc: '칠흑 같은 미드나잇 원단 위로 미세한 금박 성좌가 빛나는 마스터 캠퍼 전용 스킨입니다.'
    },
    {
      id: 'galactic_ufo',
      name: '제타 성운 이리데슨트 홀로그램 스킨',
      price: 0,
      gemPrice: 480,
      defaultOwned: false,
      icon: '🛸',
      base: '#192f42',
      shade: '#0e1829',
      light: '#2bb890',
      accent: '#b359c9',
      pattern: 'galactic',
      desc: '심야 UFO 외계인 백패커 이벤트 또는 프리미엄 컬렉션으로만 해금되는 초희귀 오로라 홀로그램 원단입니다!'
    }
  ];

  // ==========================================================================
  // 일본·글로벌 매니악 개라지 브랜드 & 하이엔드 실존 캠핑 기어 라인업!
  // ==========================================================================
  const GEAR = [
    // --- 텐트 & 쉘터 (7종: 기본 ~ 일본 개라지 ~ 미국 UL 다이니마 ~ 원정대 돔) ---
    {
      id: 'alpine_tent',
      name: '힐레베르그 알락 2 (Hilleberg Allak 2 · 스웨덴)',
      brand: 'HILLEBERG',
      category: 'shelter',
      placeable: true,
      radius: 52,
      warmthAura: 16,
      rainProof: true,
      price: 0,
      defaultOwned: true,
      color: '#8f714e',
      icon: '⛺',
      desc: '케론 원단과 3폴 외부 슬리브 지오데식 설계를 갖춘 전천후 솔로·듀오 알파인 돔텐트입니다.'
    },
    {
      id: 'zpacks_duplex',
      name: '지팩스 듀플렉스 DCF (Zpacks Duplex · 미국 UL)',
      brand: 'ZPACKS',
      category: 'shelter',
      placeable: true,
      radius: 54,
      warmthAura: 14,
      comfortBonus: 20,
      rainProof: true,
      price: 1450,
      defaultOwned: false,
      color: '#9eb0a8',
      icon: '⛺',
      desc: '무게 단 520g! 트레킹 폴 2개로 세우는 반투명 다이니마(큐벤) 소재로 미국 PCT 장거리 하이커들의 성배로 불립니다.'
    },
    {
      id: 'zane_zeku_m',
      name: '제인아츠 제쿠 M (ZANE ARTS ZEKU-M · 일본)',
      brand: 'ZANE ARTS',
      category: 'shelter',
      placeable: true,
      radius: 66,
      warmthAura: 22,
      comfortBonus: 28,
      rainProof: true,
      price: 2400,
      defaultOwned: false,
      color: '#8c806c',
      icon: '⛺',
      desc: '일본 나가노발 매니악 브랜드 제인아츠의 대표작! 익스텐션 프레임이 만들어내는 날렵한 비대칭 다각 실루엣이 예술입니다.'
    },
    {
      id: 'sabbatical_mg',
      name: '사바티컬 모닝글로리 TC (SABBATICAL · 일본 추첨제)',
      brand: 'SABBATICAL',
      category: 'shelter',
      placeable: true,
      radius: 68,
      warmthAura: 25,
      comfortBonus: 30,
      rainProof: true,
      price: 2850,
      gemPrice: 290,
      gachaPool: true,
      defaultOwned: false,
      color: '#b8a990',
      icon: '⛺',
      desc: '일본 현지에서도 추첨(Lottery)에 당첨되어야 살 수 있는 전설의 전면 어닝형 대담한 원폴 TC 쉘터입니다!'
    },
    {
      id: 'tipi_tent',
      name: '사보타 하우 4 & 텐티피 지르콘 CP (SAVOTTA / Tentipi)',
      brand: 'SAVOTTA',
      category: 'shelter',
      placeable: true,
      radius: 66,
      warmthAura: 28,
      comfortBonus: 26,
      rainProof: true,
      price: 3200,
      defaultOwned: false,
      color: '#5c5442',
      icon: '⛺',
      desc: '핀란드 군납 브랜드 사보타 & 스웨덴 텐티피 감성의 정통 부시크래프트 화목난로 호환 원뿔 티피입니다.'
    },
    {
      id: 'bell_tent',
      name: '노르디스크 아스가르드 12.6 (Nordisk Asgard · 덴마크)',
      brand: 'NORDISK',
      category: 'shelter',
      placeable: true,
      radius: 72,
      warmthAura: 28,
      comfortBonus: 34,
      rainProof: true,
      price: 4200,
      defaultOwned: false,
      color: '#bfb39b',
      icon: '🎪',
      desc: '두꺼운 테크니컬 코튼과 반달 벤틸레이션 창을 지닌 클래식 감성 캠핑의 정점 벨텐트입니다.'
    },
    {
      id: 'atlas_dome',
      name: '힐레베르그 아틀라스 밀스펙 (Hilleberg Atlas Military)',
      brand: 'HILLEBERG',
      category: 'shelter',
      placeable: true,
      radius: 82,
      warmthAura: 38,
      comfortBonus: 45,
      rainProof: true,
      price: 7800,
      gemPrice: 580,
      gachaPool: true,
      defaultOwned: false,
      color: '#3d4a35',
      icon: '🏕️',
      desc: '남극·북극 원정대와 특수부대가 사용하는 거대 모듈형 지오데식 돔 쉘터입니다. 박지의 제왕이라 불리는 끝판왕 텐트!'
    },

    // --- 실존 & 개라지 체어 5종 + 코트 ---
    {
      id: 'low_chair',
      name: '헬리녹스 택티컬 체어원 (Helinox Tactical Chair One)',
      brand: 'HELINOX',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 26,
      comfortBonus: 12,
      price: 0,
      defaultOwned: true,
      color: '#8f7d63',
      icon: '🪑',
      desc: 'DAC 알루미늄 합금 프레임과 몰리(MOLLE) 포켓을 갖춘 전 세계 백패커의 표준 체어입니다.'
    },
    {
      id: 'kermit_chair',
      name: '커밋체어 월넛 + BGO/나탈 커스텀 (Kermit Chair USA)',
      brand: 'KERMIT CHAIR',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 28,
      comfortBonus: 22,
      price: 1150,
      defaultOwned: false,
      color: '#6e4427',
      icon: '🪑',
      desc: '미국 테네시 수제 아메리칸 다크 월넛 프레임과 황동 브라켓, 1000D 코듀라 시트의 불멸의 클래식 체어입니다.'
    },
    {
      id: 'snowpeak_low30',
      name: '스노우피크 로우체어 30 블랙에디션 (Snow Peak · 일본)',
      brand: 'SNOW PEAK',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 30,
      comfortBonus: 25,
      price: 1380,
      defaultOwned: false,
      color: '#4f4b3e',
      icon: '🪑',
      desc: '일본 니가타 산조시 장인 정신이 깃든 대나무 적층 암레스트와 완벽한 요추 각도의 로우체어입니다.'
    },
    {
      id: 'coleman_lay',
      name: '카고컨테이너 / 콜맨 3단 리클라이닝 레이체어',
      brand: 'COLEMAN JP',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 32,
      comfortBonus: 28,
      price: 1550,
      defaultOwned: false,
      color: '#3d4a35',
      icon: '💺',
      desc: '등받이를 완전히 젖혀 밤하늘 은하수를 누워서 감상할 수 있는 하이백 리클라이너입니다.'
    },
    {
      id: 'helinox_savannah',
      name: 'H&O × 헬리녹스 사바나 락킹 커스텀 (H&O Garage)',
      brand: 'H&O × HELINOX',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 34,
      comfortBonus: 36,
      price: 2350,
      gemPrice: 240,
      gachaPool: true,
      defaultOwned: false,
      color: '#282c30',
      icon: '🪑',
      desc: '일본 개라지 브랜드 H&O 원목/알루미늄 락킹풋이 결합된 초프리미엄 흔들의자입니다.'
    },
    {
      id: 'hammock',
      name: '헬리녹스 택티컬 코트원 컨버터블 (Tactical Cot)',
      brand: 'HELINOX',
      category: 'furniture',
      isChair: true,
      placeable: true,
      radius: 40,
      comfortBonus: 26,
      price: 1750,
      defaultOwned: false,
      color: '#6e5f45',
      icon: '🛏️',
      desc: '강력한 텐션 레버 락으로 지면 냉기를 완벽히 차단하는 하이엔드 야전침대입니다.'
    },

    // --- 화로대 & 화목난로 (산조쿠마운틴 마운콜 · 솔로스토브 · 위너웰 추가!) ---
    {
      id: 'solo_firepit',
      name: '피코그릴 398 + 아시모크래프트 부지깽이 (Picogrill × asimocrafts)',
      brand: 'PICOGRILL',
      category: 'fire',
      placeable: true,
      radius: 30,
      warmthAura: 28,
      price: 0,
      defaultOwned: true,
      color: '#8d9499',
      icon: '🔥',
      desc: '스위스 초경량 접이식 스텐 화로대 옆에 아시모크래프트 우드그립 부지깽이와 장작 그루터기가 놓입니다.'
    },
    {
      id: 'sanzoku_mouncol',
      name: '산조쿠마운틴 마운콜 오르테가 흑피철 화로 (Sanzoku Mountain · 일본)',
      brand: 'SANZOKU MTN',
      category: 'fire',
      placeable: true,
      radius: 35,
      warmthAura: 44,
      fuelEfficiency: 1.30,
      comfortBonus: 26,
      price: 2150,
      gemPrice: 240,
      gachaPool: true,
      defaultOwned: false,
      color: '#2b2927',
      icon: '🔥',
      desc: '일본 매니악 개라지 기어의 상징! 무쇠 흑피철 원통에 타공된 오르테가 문양 사이로 밤마다 환상적인 불빛 문양이 비칩니다!'
    },
    {
      id: 'hex_firepit',
      name: '솔로스토브 레인저 2.0 & 스노우피크 화로 L',
      brand: 'SOLO STOVE',
      category: 'fire',
      placeable: true,
      radius: 36,
      warmthAura: 42,
      fuelEfficiency: 1.28,
      price: 1680,
      defaultOwned: false,
      color: '#adb5bd',
      icon: '🔥',
      desc: '이중벽 2차 연소 에어플로우 설계로 연기 없이 눈부신 플라즈마 불꽃 회오리를 피워 올립니다.'
    },
    {
      id: 'wood_stove',
      name: '위너웰 노마드 뷰 M 화목난로 (Winnerwell Nomad View)',
      brand: 'WINNERWELL',
      category: 'fire',
      placeable: true,
      radius: 38,
      warmthAura: 68,
      fuelEfficiency: 1.50,
      rainProofSelf: true,
      price: 3800,
      defaultOwned: false,
      color: '#495057',
      icon: '♨️',
      desc: '우중·설중에도 절대 꺼지지 않는 304 스테인리스 화목난로입니다. 내열 유리창 속 불꽃과 구리 주전자 스팀이 일품입니다.'
    },

    // --- 테이블 · 쿨러 · 타프 · 진막 ---
    {
      id: 'wood_table',
      name: '스노우피크 IGT 블랙 + 소토 ST-310 + 예티 툰드라 45',
      brand: 'SNOW PEAK × YETI',
      category: 'cooking',
      placeable: true,
      radius: 42,
      comfortBonus: 24,
      price: 1950,
      defaultOwned: false,
      color: '#8c6d46',
      icon: '🍱',
      desc: 'IGT 프레임에 매립된 버너, 코만단테 C40 핸드밀, 그리고 옆에 놓인 탄 컬러 YETI 툰드라 하드쿨러 풀세트입니다.'
    },
    {
      id: 'windscreen',
      name: '미니멀웍스 울타리 / 진막 캔버스 윈드스크린',
      brand: 'MINIMAL WORKS',
      category: 'tarp',
      placeable: true,
      radius: 46,
      coverRadius: 50,
      comfortBonus: 14,
      price: 890,
      defaultOwned: false,
      color: '#424a3d',
      icon: '🛡️',
      desc: '매서운 강바람을 막아 화로의 장작 소모율을 28% 절감시키고 프라이빗한 야영 분위기를 만듭니다.'
    },
    {
      id: 'hexa_tarp',
      name: '힐레베르그 타프 20 XP (Hilleberg Tarp 20 XP)',
      brand: 'HILLEBERG',
      category: 'tarp',
      placeable: true,
      radius: 32,
      coverRadius: 165,
      rainProof: true,
      comfortBonus: 18,
      price: 1850,
      defaultOwned: false,
      color: '#394a36',
      icon: '⛱️',
      desc: '케론 실리콘 코팅 원단으로 폭우와 폭설로부터 내 사이트와 화로대를 든든하게 보호합니다.'
    },
    {
      id: 'recta_tarp',
      name: 'HMG 울타미드 & 카리 20 익스페디션 타프 (Hyperlite / Nordisk)',
      brand: 'HYPERLITE MTN',
      category: 'tarp',
      placeable: true,
      radius: 36,
      coverRadius: 215,
      rainProof: true,
      comfortBonus: 26,
      price: 2950,
      defaultOwned: false,
      color: '#b8ad96',
      icon: '⛺',
      desc: '광활한 우중·설중 거실 공간을 만들어주는 최고급 대형 타프입니다.'
    },

    // --- 매니악 랜턴 & 천체망원경 (산조쿠 쇼크 행어 · 이와타덴키 · 38등 미야비 · 페트로막스) ---
    {
      id: 'miyabi_38',
      name: '38explore 미야비(38灯) + 골제로 마이크로 쉐이드',
      brand: '38explore × GOAL ZERO',
      category: 'light',
      placeable: true,
      radius: 18,
      lightRadius: 215,
      comfortBonus: 16,
      price: 620,
      defaultOwned: false,
      color: '#d9a441',
      icon: '🏮',
      desc: '일본 개라지 캠퍼들의 필수 소품! 미니 삼각대 위에 세워진 감성 레터링 38등(미야비) LED 랜턴입니다.'
    },
    {
      id: 'brass_lantern',
      name: '산조쿠마운틴 쇼크(Shock) 단조 행어 + 이와타덴키 크러쉬아이스 호롱',
      brand: 'SANZOKU × IWATADENKI',
      category: 'light',
      placeable: true,
      radius: 22,
      lightRadius: 265,
      warmthAura: 10,
      comfortBonus: 26,
      price: 1850,
      gemPrice: 210,
      gachaPool: true,
      defaultOwned: false,
      color: '#b8862d',
      icon: '🏮',
      desc: '짐승 뿔 모양의 산조쿠 쇼크 철제 폴대에 영롱한 보석 결정 같은 이와타덴키 앰버 글로브 오일랜턴이 매달린 로망 세팅!'
    },
    {
      id: 'petromax_hk500',
      name: '페트로막스 HK500 아미 브라스 (Petromax HK500 · 독일)',
      brand: 'PETROMAX',
      category: 'light',
      placeable: true,
      radius: 22,
      lightRadius: 330,
      warmthAura: 16,
      comfortBonus: 28,
      price: 2650,
      defaultOwned: false,
      color: '#d4a338',
      icon: '💡',
      desc: '쉬이익— 하는 가압 노즐 소리와 함께 400CP의 압도적인 백열광을 뿜어내는 황동 등유랜턴의 제왕입니다.'
    },
    {
      id: 'string_garland',
      name: '네루디자인웍스 후타마타(Futamata) 황동 트윈 가스호롱 & 가랜드',
      brand: 'neru design works',
      category: 'light',
      placeable: true,
      radius: 52,
      lightRadius: 260,
      comfortBonus: 24,
      price: 1650,
      defaultOwned: false,
      color: '#ffd98e',
      icon: '✨',
      desc: '수제 황동 Y자 분기관 위에 노르디스크/루미에르 쌍호롱과 에디슨 벌브 가랜드를 연결한 하이엔드 조명입니다.'
    },
    {
      id: 'telescope',
      name: '빅센 포르타 II A80Mf 굴절 천체망원경 (Vixen · 일본)',
      brand: 'VIXEN JAPAN',
      category: 'special',
      placeable: true,
      radius: 24,
      starBonus: 1.6,
      price: 2400,
      defaultOwned: false,
      color: '#e9ecef',
      icon: '🔭',
      desc: '미세동 삼각대와 대구경 아크로매틱 경통으로 밤하늘 성운과 별자리를 정밀 관측합니다.'
    },

    // --- 매니악 휴대 부시크래프트 & 낚시 도구 ---
    {
      id: 'bush_knife',
      name: '헬레 테마가미 컬리버치 나이프 (Helle Temagami · 노르웨이)',
      brand: 'HELLE NORWAY',
      category: 'tool',
      placeable: false,
      price: 780,
      defaultOwned: false,
      icon: '🗡️',
      desc: '생존 전문가 레스 스트라우드가 디자인한 노르웨이 수제 자작나무 원목 그립 삼중강 나이프! 페더스틱 및 프러포즈 반지함 조각이 해금됩니다.'
    },
    {
      id: 'hultafors_axe',
      name: '네루디자인웍스 오노 케즈루 수제 도끼 (neru design works Ono kezuru)',
      brand: 'neru design works',
      category: 'tool',
      placeable: false,
      price: 1850,
      gemPrice: 200,
      gachaPool: true,
      defaultOwned: false,
      icon: '🪓',
      desc: '장인이 직접 다듬은 다각형 우드 그립 결이 살아있는 일본 개라지 명품 손도끼! 원목·장작 수확량 증가 & 멧돼지 2배 타격!'
    },
    {
      id: 'cast_griddle',
      name: '스켑슐트 주물팬 & 코만단테 C40 니트로블레이드 풀세트',
      brand: 'SKEPPSHULT × COMANDANTE',
      category: 'tool',
      placeable: false,
      price: 1620,
      defaultOwned: false,
      icon: '🍳',
      desc: '스웨덴 통주물 팬과 독일 명품 핸드그라인더 코만단테 C40 조합으로 모든 요리·커피 회복량과 선물 만족도가 30% 상승합니다.'
    },
    {
      id: 'tactical_flashlight',
      name: '슈어파이어 / 오라이트 시커 4 프로 4600루멘 전술 라이트',
      brand: 'OLIGHT × SUREFIRE',
      category: 'tool',
      placeable: false,
      price: 1180,
      defaultOwned: false,
      icon: '🔦',
      desc: '칠흑 같은 심야 숲속을 가르는 4600루멘 전술 서치라이트입니다. 조사 거리 +45%, 배터리 효율 2배!'
    },
    {
      id: 'pro_rod',
      name: '시마노 카디프 네이티브 스페셜 + 스텔라 C2000S (Shimano Japan)',
      brand: 'SHIMANO',
      category: 'tool',
      placeable: false,
      price: 1950,
      defaultOwned: false,
      icon: '🎣',
      desc: '일본 계류 루어 낚시의 정점! 입질 대기 단축 및 황금잉어·산천어·감성돔 대물 확률이 대폭 상승합니다.'
    },
    {
      id: 'martin_guitar',
      name: '마틴 백패커 슬림 트래블 통기타 (Martin Backpacker)',
      brand: 'C.F. MARTIN',
      category: 'tool',
      placeable: false,
      price: 0,
      defaultOwned: true,
      icon: '🎸',
      desc: '모닥불 앞에서 서정적인 어쿠스틱 코드를 연주해 평온도를 회복하고 반딧불이를 유인합니다.'
    },
    {
      id: 'sony_radio',
      name: '소니 ICF-5900 스카이센서 단파 수신기 (Sony Vintage)',
      brand: 'SONY JAPAN',
      category: 'tool',
      placeable: false,
      price: 0,
      defaultOwned: true,
      icon: '📻',
      desc: '심야 FM, 기상청, 분실물 레이더, 미확인 외계 주파수까지 수신하는 빈티지 단파 라디오입니다.'
    },
    {
      id: 'metal_detector',
      name: '마인랩 뱅퀴시 540 프로 금속탐지기 (Minelab Australia)',
      brand: 'MINELAB',
      category: 'tool',
      placeable: false,
      price: 980,
      defaultOwned: false,
      icon: '📡',
      desc: '땅속에 묻힌 24K 금반지, 돈지갑, 운석, 비상금 RTX 5090을 정밀 거리 비프음으로 추적합니다.'
    },
    {
      id: 'jeep_awning',
      name: 'ARB / 아르보레아 270도 어닝 & 앰버 LED바',
      brand: 'ARB 4x4',
      category: 'tool',
      placeable: false,
      price: 1480,
      defaultOwned: false,
      icon: '🚙',
      desc: '차량 측면에 광활한 우중·설중 차박 어닝 라운지와 방충 앰버 조명을 펼칩니다.'
    },
    {
      id: 'jeep_rooftop',
      name: '아이캠퍼 스카이캠프 3.0 다크 하드쉘 루프탑 텐트',
      brand: 'iKAMPER',
      category: 'tool',
      placeable: false,
      price: 2800,
      defaultOwned: false,
      icon: '🏕️',
      desc: '차량 루프랙 위에 장착되는 프리미엄 하드쉘 루프탑 텐트입니다.'
    },
    {
      id: 'jeep_inverter',
      name: '에코플로우 델타 프로 3600Wh 인산철 파워뱅크',
      brand: 'ECOFLOW',
      category: 'tool',
      placeable: false,
      price: 1580,
      defaultOwned: false,
      icon: '⚡',
      desc: '차량 근처 후레쉬 자동 무선 충전 및 노지 RTX 5090 워크스테이션 구동을 지원합니다.'
    },

    // --- 이벤트/특수 전설 보상 기어 ---
    {
      id: 'alien_lantern',
      name: '제타 성운 반중력 플라즈마 오브',
      brand: 'ZETA TECH',
      category: 'light',
      placeable: true,
      radius: 22,
      lightRadius: 360,
      warmthAura: 22,
      comfortBonus: 36,
      price: 0,
      defaultOwned: false,
      color: '#38d9a9',
      icon: '🛸',
      desc: '외계인 백패커가 선물한 미지의 부양 광원입니다.'
    },
    {
      id: 'rtx5090_rig',
      name: '오프그리드 GeForce RTX 5090 난방·연산 리그',
      brand: 'NVIDIA FE',
      category: 'light',
      placeable: true,
      radius: 24,
      lightRadius: 200,
      warmthAura: 38,
      comfortBonus: 28,
      price: 0,
      defaultOwned: false,
      color: '#74b816',
      icon: '🖥️',
      desc: '600W 풀로드 발열로 혹한기 박지를 데우며 주기적으로 캠핑 골드를 연산해 냅니다!'
    },
    {
      id: 'golden_axe',
      name: '산신령의 황금 다마스커스 명장 도끼',
      brand: 'MYTHIC',
      category: 'tool',
      placeable: false,
      price: 0,
      defaultOwned: false,
      icon: '✨',
      desc: '물안개 산신령에게 정직함을 인정받은 전설 도끼! 원목 수확 3배 & 야간 멧돼지 일격 제압!'
    }
  ];

  // ==========================================================================
  // 엔드컨텐츠 #3: 오프로드 드림카 & 익스페디션 모터홈(유니모그) 차고 + 실내 차박 인테리어!
  // ==========================================================================
  const VEHICLES = [
    {
      id: 'jeep_xj',
      name: '1996 지프 체로키 XJ 오프로더 (Olive)',
      brand: 'JEEP USA',
      price: 0,
      gemPrice: 0,
      defaultOwned: true,
      hasInterior: false,
      comfortBonus: 10,
      icon: '🚙',
      desc: '각진 클래식 디자인의 든든한 입문용 4WD 오프로더입니다. 반달가슴곰 대피 및 후레쉬 충전을 지원합니다.'
    },
    {
      id: 'vw_t1',
      name: '폭스바겐 T1 웨스트팔리아 클래식 캠퍼밴 (1967)',
      brand: 'VOLKSWAGEN',
      price: 8900,
      gemPrice: 550,
      defaultOwned: false,
      hasInterior: true,
      comfortBonus: 35,
      icon: '🚐',
      desc: '감성 차박의 영원한 아이콘! 팝업 루프와 투톤 바디를 지녔으며, 탑승 시 아늑한 [실내 원목 차박 인테리어 뷰]로 들어갈 수 있습니다!'
    },
    {
      id: 'defender_110',
      name: '랜드로버 디펜더 110 카멜트로피 오버랜더',
      brand: 'LAND ROVER UK',
      price: 16500,
      gemPrice: 950,
      defaultOwned: false,
      hasInterior: true,
      comfortBonus: 50,
      icon: '🚙',
      desc: '전설의 사파리 샌드 컬러 알루미늄 바디와 스노클, 루프 케이지를 장착한 정통 영국 오버랜딩 머신! [실내 차박 캐빈]을 지원합니다.'
    },
    {
      id: 'unimog_u5023',
      name: '메르세데스-벤츠 유니모그 U5023 극지 원정 모터홈 (Endgame)',
      brand: 'MERCEDES-BENZ',
      price: 38000,
      gemPrice: 1980,
      defaultOwned: false,
      hasInterior: true,
      comfortBonus: 85,
      icon: '🚛',
      desc: '[최종 엔드컨텐츠 드림카] 포털 액슬 대구경 타이어와 방탄급 독립 거주 쉘을 얹은 지상 최강의 오프로드 캠핑카! 압도적 크기와 최고급 실내 라운지를 자랑합니다!'
    }
  ];

  // 차량 내부 차박 인테리어 커스텀 모듈 6종 (엔드컨텐츠 골드/보석 장기 성장 목표!)
  const INTERIOR_MODULES = [
    {
      id: 'walnut_bed',
      name: '북미산 블랙월넛 평탄화 침상 & 구스 베딩',
      price: 2400,
      icon: '🛏️',
      desc: '차량 실내에 결 고운 원목 침상과 포근한 침구를 시공합니다. (실내 휴식 시 체력·온기 즉시 회복)'
    },
    {
      id: 'cubic_stove',
      name: '큐빅 미니 그리즐리 선박용 주물 화목난로',
      price: 3600,
      icon: '🔥',
      desc: '차박 캐빈 벽면에 초소형 유리창 화목난로와 연통을 설치합니다! 눈보라 치는 대관령에서도 실내 온도 26°C 유지!'
    },
    {
      id: 'espresso_galley',
      name: '원목 갤리 싱크대 & 라마르조코 리네아 미니 에스프레소 머신',
      price: 4800,
      icon: '☕',
      desc: '비 내리는 차창을 바라보며 실내에서 최상급 크레마 에스프레소와 캠핑 요리를 바로 조리할 수 있습니다!'
    },
    {
      id: 'vinyl_audio',
      name: '진공관 앰프 & 아날로그 바이닐 LP 턴테이블',
      price: 3200,
      icon: '💿',
      desc: '차량 내부에서 따뜻한 LP 재즈와 창밖 빗소리가 어우러져 평온도 회복 속도가 2배 상승합니다.'
    },
    {
      id: 'starlink_desk',
      name: '스타링크 위성 안테나 & 듀얼모니터 RTX 5090 데스크',
      price: 6500,
      icon: '🖥️',
      desc: '오지 산속에서도 초고속 위성 통신과 게이밍/원격근무 환경을 구축해 실내 체류 중 자동 골드 수익이 발생합니다!'
    },
    {
      id: 'brass_cabin_lamp',
      name: '덴마크 빈티지 황동 선박 벽등 & 페르시안 러그',
      price: 1900,
      icon: '🏮',
      desc: '차박 실내 바닥에 중후한 수제 러그를 깔고 은은한 황동 선박 조명으로 디아블로풍 아늑한 명암을 완성합니다.'
    }
  ];

  // ==========================================================================
  // 개라지 브랜드 리미티드 추첨 드랍 (Gacha) & 모바일 상용화 스토어 패키지
  // ==========================================================================
  const GARAGE_DROPS = [
    { id: 'atlas_dome', type: 'gear', rarity: 'SSR', weight: 4, name: '힐레베르그 아틀라스 밀스펙' },
    { id: 'galactic_ufo', type: 'skin', rarity: 'SSR', weight: 4, name: '제타 성운 홀로그램 스킨' },
    { id: 'multicam_tactical', type: 'skin', rarity: 'SR', weight: 10, name: 'NEIGHBORHOOD 다크 블랙카모 스킨' },
    { id: 'sabbatical_mg', type: 'gear', rarity: 'SR', weight: 9, name: '사바티컬 모닝글로리 TC' },
    { id: 'sanzoku_mouncol', type: 'gear', rarity: 'SR', weight: 11, name: '산조쿠마운틴 마운콜 오르테가 화로' },
    { id: 'brass_lantern', type: 'gear', rarity: 'SR', weight: 11, name: '산조쿠 쇼크 + 이와타덴키 크러쉬아이스' },
    { id: 'helinox_savannah', type: 'gear', rarity: 'SR', weight: 10, name: 'H&O × 헬리녹스 사바나 락킹체어' },
    { id: 'hultafors_axe', type: 'gear', rarity: 'SR', weight: 11, name: '네루디자인웍스 오노 케즈루 도끼' },
    { id: 'pendleton_navajo', type: 'skin', rarity: 'R', weight: 15, name: 'NATAL DESIGN 레트로 스킨' },
    { id: 'alpine_snow_camo', type: 'skin', rarity: 'R', weight: 15, name: '다이니마 DCF 화이트 큐벤 스킨' }
  ];

  // 모바일 스토어 상용화 상품 구성 (실제 인앱결제 Google Play / App Store 영수증 연동 대응 구조)
  const STORE_PACKAGES = [
    {
      id: 'ad_supply_drone',
      type: 'ad',
      name: '🚁 무료 산악 보급 드론 호출 (보상형 광고)',
      priceLabel: '광고 시청 (무료)',
      goldReward: 220,
      gemReward: 15,
      cooldownSec: 90,
      desc: '30초 스폰서 영상을 시청하고 캠핑 골드 220G + 솔방울 보석 15💎 + 게이샤 원두를 즉시 보급받습니다.'
    },
    {
      id: 'club_pass_monthly',
      type: 'pass',
      name: '🌲 솔바람 오지 클럽 월정액 패스 (30일)',
      priceLabel: '₩5,900',
      goldReward: 1500,
      gemReward: 300,
      desc: '즉시 300💎 + 1,500G 지급! 매일 아침 보석 40💎 보급 & 의뢰 골드 보상 +35% 영구 버프 적용!'
    },
    {
      id: 'season_royal_pass',
      type: 'season',
      name: '👑 로얄 오버랜더 시즌 패스 해금',
      priceLabel: '₩11,000',
      goldReward: 3000,
      gemReward: 500,
      unlockSkin: 'multicam_tactical',
      desc: '즉시 [NEIGHBORHOOD 다크 블랙카모 스킨] + 500💎 + 3,000G 지급 및 시즌 레벨 보석 보상 2배!'
    },
    {
      id: 'starter_garage_pack',
      type: 'pack',
      name: '🎒 일본 개라지 입문 스타터 패키지 (1회 한정)',
      priceLabel: '₩3,300',
      goldReward: 1800,
      gemReward: 220,
      unlockGear: 'miyabi_38',
      desc: '[38explore 미야비 랜턴] 즉시 증정 + 개라지 추첨 2회분 보석(220💎) + 초기 정착금 1,800G!'
    },
    {
      id: 'gem_pouch',
      type: 'gem',
      name: '💎 솔방울 보석 주머니 (550개)',
      priceLabel: '₩6,600',
      goldReward: 500,
      gemReward: 550,
      desc: '개라지 브랜드 한정판 추첨 및 캠퍼밴 빠른 해금에 사용하는 프리미엄 보석입니다.'
    },
    {
      id: 'unimog_expedition_fund',
      type: 'gem',
      name: '🚛 유니모그 원정대 마스터 패키지 (2,200💎 + 15,000G)',
      priceLabel: '₩33,000',
      goldReward: 15000,
      gemReward: 2200,
      desc: '엔드컨텐츠 [메르세데스 유니모그 U5023 모터홈] 및 실내 풀커스텀을 단숨에 앞당기는 최고급 패키지입니다.'
    }
  ];

  // 일일·반복 캠퍼 의뢰 게시판 템플릿 (줍줍 대신 목적 있는 플레이로 골드·보석 수급!)
  const QUEST_TEMPLATES = [
    { id: 'q_coffee', type: 'cook', target: 'pour_over_coffee', goal: 1, gold: 240, gems: 10, title: '새벽 물안개 모닝 핸드드립', desc: '화로 위에서 [칼리타 핸드드립 게이샤 커피] 1잔 추출하기' },
    { id: 'q_fish', type: 'fish_any', goal: 2, gold: 320, gems: 15, title: '지역 산장 신선 계류어 납품', desc: '손맛 낚시로 물고기 아무 어종이나 2마리 낚아 올리기' },
    { id: 'q_vista', type: 'photo', goal: 1, gold: 280, gems: 15, title: '아웃도어 매거진 풍경 화보 의뢰', desc: '절경 전망대에 올라 [35mm 필름 사진] 1장 촬영하기' },
    { id: 'q_bbq', type: 'cook_meat', targets: ['griddle_pork', 'gambas', 'boar_bbq', 'rainy_ramen'], goal: 1, gold: 290, gems: 12, title: '모닥불 노지 미식 기록', desc: '통삼겹·감바스·라면·멧돼지 바비큐 중 1가지 요리 완성하기' },
    { id: 'q_lnt', type: 'lnt_or_fire', goal: 2, gold: 220, gems: 10, title: '모범 부시크래프터의 기본', desc: '화로에 장작 투입 또는 박지 클린(LNT) 정리 합산 2회 실천' },
    { id: 'q_star', type: 'star_or_guitar', goal: 1, gold: 250, gems: 12, title: '밤하늘과 통기타의 낭만', desc: '별자리 관측 또는 모닥불 마틴 통기타 연주 1회 즐기기' }
  ];

  // 캠핑 요리 & 드립커피 레시피 15종
  const RECIPES = [
    {
      id: 'pour_over_coffee',
      name: '코만단테 & 칼리타 게이샤 모닝 드립',
      icon: '☕',
      needFire: true,
      ingredients: { coffee_bean: 1 },
      warmth: 22,
      satiety: 8,
      serenity: 26,
      sellBonus: 95,
      xp: 16,
      desc: '갓 분쇄한 파나마 게이샤 원두에 가느다란 물줄기를 부어 추출한 스페셜티 커피입니다.'
    },
    {
      id: 'mugwort_tea',
      name: '티타늄 시에라컵 야생 참쑥차',
      icon: '🍵',
      needFire: true,
      ingredients: { wild_mugwort: 2 },
      warmth: 24,
      satiety: 6,
      serenity: 20,
      sellBonus: 65,
      xp: 14,
      desc: '직접 채집한 참쑥을 은은하게 우려내 몸속 한기를 녹여줍니다.'
    },
    {
      id: 'floral_tea',
      name: '안반데기 고산 캐모마일 베리 블렌딩',
      icon: '🌼',
      needFire: true,
      ingredients: { coffee_herb: 1, wild_berry: 1 },
      warmth: 20,
      satiety: 10,
      serenity: 32,
      sellBonus: 110,
      xp: 20,
      desc: '서연이 가장 좋아하는 향기로운 고원 야생화 블렌딩 티입니다.'
    },
    {
      id: 'roasted_sweet_potato',
      name: '비장탄 참숯 호일 군고구마',
      icon: '🍠',
      needFire: true,
      ingredients: { sweet_potato: 1 },
      altIngredients: { sweet_potato_wild: 1 },
      warmth: 22,
      satiety: 32,
      serenity: 18,
      sellBonus: 85,
      xp: 15,
      desc: '뜨거운 잉걸불 속에 묻어 속살이 황금빛 꿀처럼 익은 군고구마입니다.'
    },
    {
      id: 'campfire_smore',
      name: '모닥불 골든 마시멜로 스모어',
      icon: '🍡',
      needFire: true,
      ingredients: { marshmallow: 1 },
      warmth: 14,
      satiety: 22,
      serenity: 26,
      sellBonus: 80,
      xp: 14,
      desc: '겉은 바삭한 캐러멜 빛, 속은 사르르 녹는 달콤한 캠핑 디저트입니다.'
    },
    {
      id: 'rainy_ramen',
      name: '트란지아 반합 우중 얼큰 라면',
      icon: '🍜',
      needFire: true,
      ingredients: { ramen_pack: 1 },
      warmth: 32,
      satiety: 44,
      serenity: 26,
      sellBonus: 95,
      xp: 18,
      rainBonus: 1.4,
      desc: '타프 위로 빗소리 떨어질 때 후루룩 먹는 노지 불변의 소울푸드입니다.'
    },
    {
      id: 'griddle_pork',
      name: '스켑슐트 무쇠팬 통삼겹 & 자연산 표고구이',
      icon: '🥓',
      needFire: true,
      ingredients: { pork_belly: 1, shiitake: 1 },
      warmth: 28,
      satiety: 60,
      serenity: 36,
      sellBonus: 190,
      xp: 28,
      desc: '묵직한 스웨덴 무쇠 팬 위에서 돼지기름에 구워낸 통삼겹과 표고버섯 만찬입니다.'
    },
    {
      id: 'skewered_fish',
      name: '산조쿠 화로 직화 계류어 소금꼬치구이',
      icon: '🐟',
      needFire: true,
      anyFish: ['minnow', 'crucian', 'sweetfish', 'mountain_trout', 'rainbow_trout', 'smelt'],
      warmth: 24,
      satiety: 46,
      serenity: 30,
      sellBonus: 150,
      xp: 25,
      desc: '방금 낚은 신선한 민물고기에 굵은 천일염을 뿌려 참숯 복사열로 바삭하게 구웠습니다.'
    },
    {
      id: 'neungi_hotpot',
      name: '인제 심림 자연산 능이버섯 백숙전골',
      icon: '🍲',
      needFire: true,
      ingredients: { neungi_mushroom: 1, wild_mugwort: 1 },
      warmth: 40,
      satiety: 50,
      serenity: 40,
      sellBonus: 240,
      xp: 34,
      desc: '일 능이 이 표고라 불리는 깊고 진한 보양 전골입니다.'
    },
    {
      id: 'snail_soup',
      name: '동강 맑은 다슬기 참쑥 해장국',
      icon: '🥣',
      needFire: true,
      ingredients: { marsh_snail: 2, wild_mugwort: 1 },
      warmth: 34,
      satiety: 42,
      serenity: 30,
      sellBonus: 145,
      xp: 26,
      desc: '새벽 물안개 보며 한 숟갈 뜨면 속이 확 풀리는 푸른빛 해장국입니다.'
    },
    {
      id: 'clam_steamed',
      name: '태안 바지락 화이트와인 버터술찜',
      icon: '🦪',
      needFire: true,
      ingredients: { clam: 2 },
      warmth: 28,
      satiety: 44,
      serenity: 36,
      sellBonus: 155,
      xp: 28,
      desc: '해변 노을 아래 입을 벌린 바지락과 버터 갈릭 국물이 일품입니다.'
    },
    {
      id: 'gambas',
      name: '무쇠 스킬렛 감바스 알 아히요',
      icon: '🦐',
      needFire: true,
      ingredients: { shrimp_garlic: 1 },
      warmth: 26,
      satiety: 48,
      serenity: 38,
      sellBonus: 195,
      xp: 28,
      desc: '보글거리는 마늘 오일 향기가 캠핑장의 밤을 로맨틱하게 채웁니다.'
    },
    {
      id: 'sea_fish_steak',
      name: '서해 자연산 감성돔 비장탄 숯불구이',
      icon: '🐠',
      needFire: true,
      anyFish: ['black_porgy', 'flounder', 'sea_bass', 'goby'],
      warmth: 28,
      satiety: 56,
      serenity: 40,
      sellBonus: 230,
      xp: 34,
      desc: '바다 노지에서 건져 올린 대물 횟감 어종을 숯불 스테이크로 구웠습니다.'
    },
    {
      id: 'winter_vin_chaud',
      name: '위너웰 상판 위 시나몬 오렌지 뱅쇼',
      icon: '🍷',
      needFire: true,
      ingredients: { mulled_spice: 1, wild_berry: 1 },
      warmth: 50,
      satiety: 22,
      serenity: 42,
      sellBonus: 210,
      xp: 32,
      desc: '화목난로 위에서 은은하게 데워 언 손과 마음을 녹이는 겨울 와인입니다.'
    },
    {
      id: 'boar_bbq',
      name: '야생 멧돼지 통다리 참숯 로스트',
      icon: '🍖',
      needFire: true,
      ingredients: { boar_meat: 1 },
      warmth: 40,
      satiety: 70,
      serenity: 44,
      sellBonus: 260,
      xp: 40,
      desc: '한밤의 혈투 끝에 얻은 야생 멧돼지 고기를 허브와 함께 두툼하게 구워낸 특식입니다.'
    }
  ];

  // ==========================================================================
  // 스타듀밸리식 5막 드라마틱 연애·결혼 서사 시스템! (하루 1회 대화/선물 제한 + 극적 컷신 조건!)
  // ==========================================================================
  const HEROINE = {
    id: 'seoyeon',
    name: '한서연',
    title: '라이카 필름카메라를 든 다큐 사진작가 백패커',
    marriedTitle: '평생의 노지 반려자 · 아내',
    childName: '하늘이',
    favoriteGifts: ['coffee_bean', 'coffee_herb', 'neungi_mushroom', 'marshmallow'],
    stages: [
      { min: 0, label: '제0막 · 스쳐간 숲길 이웃', desc: '가끔 먼 숲가에 홀로 박지를 펴는 조용한 여성 백패커. 하루 한 번 진심 어린 대화와 취향 선물로 천천히 마음을 열어야 합니다.' },
      { min: 20, label: '제1막 · 비 내리는 밤의 온기', desc: '고장 난 스토브 대신 따뜻한 불씨를 나눠준 뒤 서로의 이름을 기억하게 된 사이.' },
      { min: 45, label: '제2막 · 새벽 물안개 동행인', desc: '아픔을 털어놓고 다음 노지로 향할 때 조수석에 함께 타기로 한 설레는 캠핑 파트너!' },
      { min: 70, label: '제3막 · 어둠 속 구출과 연인', desc: '한밤중 위기 속에서 서로의 진심을 확인하고 정식으로 교제를 시작한 깊은 연인!' },
      { min: 100, label: '제5막 · 영원한 베이스캠프(부부)', desc: '수제 자작나무 반지함 프러포즈와 자작나무 숲 스몰웨딩으로 맺어진 평생의 가족.' }
    ],
    // 드라마틱 5막 하트 이벤트 (단순 수치 100%가 아니라 각 막의 서사 조건과 날수를 거쳐야만 해금!)
    heartChapters: [
      {
        chapter: 1,
        reqAffection: 20,
        reqDay: 2,
        title: '제1막: 빗속에서 꺼져버린 스토브',
        badge: '🌧️ 첫 번째 인연 에피소드',
        sceneMood: 'rain_fire',
        story: '차가운 밤비 속에서 서연의 오래된 가솔린 버너가 고장 나 불이 꺼졌습니다. 당신이 말없이 건넨 코만단테 드립커피 한 잔과 장작불 온기에, 경계하던 그녀가 처음으로 환하게 웃으며 이름을 알려줍니다.',
        seoyeonQuote: '“사실... 혼자 다니다 보면 이런 밤이 제일 외로웠거든요. 건네주신 커피 향기, 평생 기억할 것 같아요.”',
        rewardDesc: '캠프 골드 +350G · 호감도 +5%'
      },
      {
        chapter: 2,
        reqAffection: 45,
        reqDay: 4,
        reqPhotos: 1,
        title: '제2막: 라이카 뷰파인더 너머의 상처',
        badge: '🌫️ 동행 해금 에피소드',
        sceneMood: 'dawn_vista',
        story: '절경 전망대에 함께 오른 새벽. 경쟁적인 서울 스튜디오 생활에 지쳐 카메라를 놓으려 했던 서연이 당신과 나란히 서서 물안개를 찍으며 다시 셔터를 누를 용기를 얻습니다.',
        seoyeonQuote: '“다음에 다른 노지로 떠나실 때... 저도 조수석에 따라가도 될까요? 당신 옆에서 찍는 풍경이 제일 따뜻해요.”',
        rewardDesc: '[서연 박지 합류 & 전국 노지 동행] 정식 해금! + 30💎'
      },
      {
        chapter: 3,
        reqAffection: 72,
        reqDay: 6,
        title: '제3막: 칠흑의 능선, 발목을 삐끗한 밤 (연인 발전!)',
        badge: '🔦 극적 구출 & 고백 에피소드',
        sceneMood: 'night_rescue',
        story: '해가 진 뒤 야생화 사진을 찍으러 갔던 서연이 멧돼지 울음소리에 놀라 어두운 바위길에서 발목을 접질렸습니다! 당신이 후레쉬 불빛으로 숲을 헤치고 달려가 그녀를 업고 박지로 돌아온 밤, 모닥불 앞에서 두 사람의 손이 포개집니다.',
        seoyeonQuote: '“어둠 속에서 당신 후레쉬 불빛이 보였을 때 눈물이 왈칵 났어요... 이제 캠핑 메이트 말고, 당신의 연인이 되고 싶어요.”',
        rewardDesc: '[정식 연인 관계 발전!] + 50💎 + 캠프 평온 영구 버프'
      },
      {
        chapter: 4,
        reqAffection: 90,
        reqDay: 8,
        reqLevel: 4,
        reqRingBox: true,
        title: '제4막: 은하수 아래 깎아 만든 자작나무 반지함',
        badge: '💍 프러포즈 준비 완료',
        sceneMood: 'star_ring',
        story: '여러 날의 계절을 함께 보내며 모닥불 옆에서 몰래 헬레 나이프로 자작나무 원목을 깎아 완성한 수제 반지함. 쏟아지는 별빛 아래서 반지함을 내밀자 서연이 두 손으로 입을 가리며 고개를 끄덕입니다!',
        seoyeonQuote: '“세상 어떤 명품 보석함보다... 당신 손끝 냄새가 배어 있는 이 나무 반지함이 좋아요. 우리, 자작나무 숲에서 결혼해요!”',
        rewardDesc: '[자작나무 숲 별빛 스몰웨딩] 결혼식 즉시 개방!!'
      }
    ],
    coupleMissions: [
      {
        id: 'cm_coffee',
        title: '새벽 물안개 게이샤 드립커피 대접',
        desc: '서연이 있을 때 [코만단테 & 칼리타 게이샤 모닝 드립] 추출하기',
        type: 'cook',
        target: 'pour_over_coffee',
        affectionReward: 8,
        goldReward: 320
      },
      {
        id: 'cm_dinner',
        title: '무쇠 그리들 노지 만찬 대접하기',
        desc: '서연과 함께 [무쇠팬 통삼겹] · [감바스] · [시나몬 뱅쇼] 중 1가지 요리하기',
        type: 'cook_any',
        targets: ['griddle_pork', 'gambas', 'winter_vin_chaud'],
        affectionReward: 10,
        goldReward: 420
      },
      {
        id: 'cm_travel',
        title: '드림카 조수석에 태우고 새 노지 개척',
        desc: '제2막 동행 해금 후 다른 노지 스팟으로 서연과 함께 이동하기',
        type: 'travel_together',
        affectionReward: 12,
        goldReward: 500
      },
      {
        id: 'cm_star',
        title: '나란히 밤하늘 별자리 관측하기',
        desc: '서연과 함께 있는 밤에 별자리 관측 성공하기',
        type: 'stargaze',
        affectionReward: 10,
        goldReward: 380
      }
    ],
    childMissions: [
      {
        id: 'kid_fire',
        step: 1,
        title: '[자연학교 1교시] 파이어스틸로 모닥불 피우기',
        desc: '아이 하늘이 앞에서 화로대에 장작·페더스틱을 넣어 불 지피기',
        kidDialogue: '“우와아! 아빠 손에서 불꽃이 튀더니 따뜻한 모닥불이 살아났어요!”',
        goldReward: 400
      },
      {
        id: 'kid_smore',
        step: 2,
        title: '[자연학교 2교시] 마시멜로 스모어 구워주기',
        desc: '모닥불 위에서 [골든 마시멜로 스모어] 또는 [군고구마] 요리하기',
        kidDialogue: '“겉은 바삭하고 속은 사르르 녹아요! 엄마 아빠 최고!!”',
        goldReward: 450
      },
      {
        id: 'kid_fish',
        step: 3,
        title: '[자연학교 3교시] 여울 첫 물고기 낚시 수업',
        desc: '하늘이와 함께 물가에서 물고기 1마리 낚아 올리기',
        kidDialogue: '“잡았다!! 은빛 비늘이 반짝거려요! 내가 뜰채로 도와줬죠?!”',
        goldReward: 550
      },
      {
        id: 'kid_star',
        step: 4,
        title: '[자연학교 4교시] 밤하늘 북두칠성 찾아주기',
        desc: '맑은 밤하늘에서 하늘이와 함께 별자리 관측하기',
        kidDialogue: '“저기 국자 모양 별이 북두칠성이구나! 절대 길 안 잃어버리겠어요!”',
        goldReward: 600
      },
      {
        id: 'kid_lnt',
        step: 5,
        title: '[자연학교 졸업] 흔적 남기지 않기 (클린 LNT)',
        desc: '박지 주변의 숯재 흔적을 깨끗이 클린 정리하기',
        kidDialogue: '“우리가 머문 자리는 처음보다 더 깨끗하게! 자연아 고마워!”',
        goldReward: 1000
      }
    ]
  };

  // 이웃 노지 캠퍼 NPC 4인
  const NPCS = [
    {
      id: 'minsu',
      name: 'UL 하이커 민수',
      title: 'Zpacks 다이니마 유저 · 백두대간 종주자',
      icon: '🎒',
      coatColor: '#314a3e',
      coatLight: '#466958',
      hatColor: '#222830',
      greeting: '반갑습니다! 큐벤 파이버 타프 치고 쉬던 중인데 따뜻한 드립커피 한 잔 나누실래요?',
      talkLines: [
        '요즘 일본 개라지 브랜드 산조쿠마운틴 화로나 이와타덴키 호롱은 구하기가 하늘의 별 따기라더군요!',
        '언젠가 돈을 모아서 메르세데스 유니모그 오프로드 모터홈을 끌고 선자령 설원에 들어가 보는 게 제 평생 꿈입니다.'
      ],
      foodName: '동결건조 비프 스튜 & 티탄코펠 수제비',
      drinkName: '코만단테 분쇄 에티오피아 내추럴 커피',
      giftItem: 'coffee_bean'
    },
    {
      id: 'eunjeong',
      name: '오버랜더 은정',
      title: '디펜더 차박 에세이스트',
      icon: '🚐',
      coatColor: '#7d3f2d',
      coatLight: '#9e543e',
      hatColor: '#b8aa91',
      greeting: '저 멀리 산조쿠 화로 불빛이 너무 운치 있어서 인사드리러 왔어요! 적당히 떨어진 거리감이 참 좋네요.',
      talkLines: [
        '캠퍼밴이나 유니모그를 장만하면 차 안에 원목 침상이랑 미니 화목난로를 두고 빗소리를 들으며 실내 차박을 즐길 수 있답니다!',
        '라이카 필름카메라 들고 다니는 서연 작가님 보셨나요? 하루아침에 마음을 여는 분은 아니지만 진심을 다하면 평생의 인연이 될 거예요.'
      ],
      foodName: '무쇠냄비 어묵전골 & 구운 가래떡',
      drinkName: '따뜻한 시나몬 오렌지 뱅쇼',
      giftItem: 'battery_pack'
    },
    {
      id: 'park',
      name: '계류 명인 박씨',
      title: '시마노 카디프 30년 외길 강태공',
      icon: '🎣',
      coatColor: '#4f4637',
      coatLight: '#6b604c',
      hatColor: '#364032',
      greeting: '허허, 반갑구먼! 방금 여울에서 건진 놈들로 매운탕 올렸는데 한 사발 같이 하시게.',
      talkLines: [
        '입질이 왔을 때 타이밍 바의 황금색 중앙 구간에 딱 맞춰 챔질하면 귀한 황금잉어나 대물이 올라온다네!',
        '낚은 물고기나 요리를 배낭/의뢰 게시판에 납품하면 제법 쏠쏠한 캠핑 자금을 모을 수 있지.'
      ],
      foodName: '얼큰 동강 민물매운탕',
      drinkName: '구수한 장작불 겨우살이 차',
      giftItem: 'ramen_pack'
    },
    {
      id: 'doyun',
      name: '개라지 마니아 도윤',
      title: '네루디자인 & 아시모크래프트 컬렉터',
      icon: '🪓',
      coatColor: '#543926',
      coatLight: '#704e36',
      hatColor: '#291e17',
      greeting: '오노 케즈루 도끼 결이 예사롭지 않네요! 직접 깎은 쿠크사 컵에 위스키 한 모금 나누시죠.',
      talkLines: [
        '진정한 프러포즈는 직접 헬레 나이프로 자작나무 원목을 깎아 만든 수제 반지함으로 하는 법이죠!',
        '개라지 추첨 드랍에서는 상점에서 돈 주고도 못 사는 다크 블랙카모 스킨이나 아틀라스 밀스펙이 나온답니다.'
      ],
      foodName: '참나무 훈연 통베이컨 & 표고구이',
      drinkName: '스모키 아일라 피트 위스키 한 모금',
      giftItem: 'firewood'
    }
  ];

  // 야생동물 13종
  const WILDLIFE = {
    sparrow: { id: 'sparrow', name: '산참새', icon: '🐦', time: 'day', rarity: 1, desc: '아침 이슬 맺힌 잔디 위를 종종걸음으로 거니는 작은 산새입니다.' },
    squirrel: { id: 'squirrel', name: '잣나무 청설모', icon: '🐿️', time: 'day', rarity: 1, desc: '솔방울을 품에 안고 고목 수피를 재빠르게 오르내립니다.' },
    firefly: { id: 'firefly', name: '청정 반딧불이', icon: '✨', time: 'night', rarity: 2, desc: '칠흑 같은 물가 어둠 속을 연둣빛 등불처럼 유영합니다.' },
    water_deer: { id: 'water_deer', name: '새벽 물안개 고라니', icon: '🦌', time: 'dawn_dusk', rarity: 2, desc: '안개 자욱한 강변에 조심스럽게 내려와 목을 축입니다.' },
    otter: { id: 'otter', name: '1급수 여울 수달', icon: '🦦', time: 'any', rarity: 3, desc: '깨끗하게 보존된 노지에만 찾아오는 반가운 손님입니다.' },
    owl: { id: 'owl', name: '깊은숲 수리부엉이', icon: '🦉', time: 'night', rarity: 2, desc: '장작 타는 밤, 중후한 울음소리로 숲의 깊이를 더해줍니다.' },
    fox: { id: 'fox', name: '야생 붉은여우', icon: '🦊', time: 'dawn_dusk', rarity: 3, desc: '호기심 어린 호박색 눈동자로 랜턴 불빛을 응시합니다.' },
    roe_deer: { id: 'roe_deer', name: '자작나무 숲 노루', icon: '🦌', time: 'day', rarity: 3, desc: '하얀 자작나무 기둥 사이를 고고하게 거니는 영물입니다.' },
    kingfisher: { id: 'kingfisher', name: '비취빛 물총새', icon: '🐦', time: 'day', rarity: 3, desc: '검은 협곡 바위 위에서 푸른 보석처럼 빛납니다.' },
    seagull: { id: 'seagull', name: '서해 괭이갈매기', icon: '🕊️', time: 'day', rarity: 1, desc: '거친 해풍을 타고 태안 수평선 위를 활공합니다.' },
    sand_crab: { id: 'sand_crab', name: '검은모래 달랑게', icon: '🦀', time: 'any', rarity: 2, desc: '젖은 백사장 위를 재빠르게 가로지릅니다.' },
    mountain_goat: { id: 'mountain_goat', name: '백두대간 산양', icon: '🐐', time: 'dawn_dusk', rarity: 4, desc: '험준한 절벽 능선을 지키는 천연기념물 산양입니다.' },
    white_fox: { id: 'white_fox', name: '선자령 설산 백여우', icon: '🦊', time: 'night', rarity: 5, desc: '눈보라 치는 대관령 심야에만 모습을 드러내는 전설의 설원 여우입니다.' }
  };

  const STARS = [
    { id: 'ursa_major', name: '북두칠성', season: 'all', points: [[0.18,0.28],[0.25,0.25],[0.31,0.29],[0.38,0.33],[0.40,0.42],[0.49,0.44],[0.52,0.34]], desc: '모든 야영자에게 북쪽 하늘의 이정표가 되어주는 일곱 별입니다.' },
    { id: 'cassiopeia', name: '카시오페이아자리', season: 'all', points: [[0.62,0.20],[0.67,0.28],[0.73,0.23],[0.79,0.31],[0.85,0.24]], desc: '은하수 한복판에서 선명한 W 형상으로 빛납니다.' },
    { id: 'cygnus', name: '백조자리 (데네브)', season: '여름', points: [[0.48,0.18],[0.50,0.28],[0.52,0.39],[0.41,0.29],[0.60,0.27]], desc: '여름 밤하늘 은하수를 따라 날개를 펼친 북십자성입니다.' },
    { id: 'lyra', name: '거문고자리 (직녀성)', season: '여름', points: [[0.33,0.18],[0.36,0.24],[0.40,0.25],[0.38,0.31],[0.34,0.30]], desc: '청백색 일등성 베가가 영롱하게 빛납니다.' },
    { id: 'orion', name: '오리온자리', season: '겨울', points: [[0.42,0.20],[0.54,0.22],[0.46,0.34],[0.49,0.34],[0.52,0.34],[0.43,0.47],[0.55,0.46]], desc: '동계 캠핑 화목난로 연통 위로 가장 웅장하게 떠오르는 별자리입니다.' },
    { id: 'taurus', name: '황소자리와 플레이아데스', season: '겨울', points: [[0.24,0.34],[0.30,0.38],[0.34,0.42],[0.30,0.45],[0.25,0.49],[0.19,0.24]], desc: '붉은 알데바란과 좀생이별 성단이 보석처럼 반짝입니다.' },
    { id: 'leo', name: '사자자리', season: '봄', points: [[0.58,0.34],[0.54,0.27],[0.59,0.22],[0.64,0.25],[0.63,0.33],[0.74,0.36],[0.79,0.32]], desc: '해빙기 봄바람과 함께 동쪽 능선 위로 솟아오릅니다.' },
    { id: 'virgo', name: '처녀자리 (스피카)', season: '봄', points: [[0.26,0.42],[0.33,0.38],[0.40,0.41],[0.46,0.48],[0.39,0.32],[0.47,0.35]], desc: '강물 위에 고요한 진주빛을 드리웁니다.' },
    { id: 'pegasus', name: '페가수스 대사각형', season: '가을', points: [[0.38,0.24],[0.54,0.23],[0.55,0.39],[0.39,0.40],[0.31,0.18],[0.62,0.45]], desc: '깊어가는 가을밤 천정을 넓게 수놓는 별자리입니다.' },
    { id: 'andromeda', name: '안드로메다 은하길', season: '가을', points: [[0.55,0.39],[0.63,0.35],[0.71,0.31],[0.79,0.26],[0.65,0.28]], desc: '빛공해 없는 오지에서만 육안으로 관측 가능한 성운입니다.' },
    { id: 'pleiades_shower', name: '페르세우스 유성우', season: 'all', special: 'starfall', points: [[0.22,0.19],[0.35,0.15],[0.50,0.14],[0.66,0.17],[0.78,0.22]], desc: '별똥별이 쏟아지는 밤에만 기록할 수 있는 귀한 성좌입니다.' },
    { id: 'winter_diamond', name: '겨울 대삼각형', season: '겨울', points: [[0.42,0.20],[0.35,0.48],[0.58,0.44],[0.42,0.20]], desc: '시린 설산 밤공기 속에서 다이아몬드처럼 투명하게 빛납니다.' }
  ];

  const MASTERIES = [
    { id: 'bushcraft', name: '부시크래프트', icon: '🪓', desc: '벌목·장작 수율 및 도끼 전투력 상승' },
    { id: 'cooking', name: '아웃도어 셰프', icon: '🍳', desc: '요리·드립커피 회복량 및 납품 골드 보너스 상승' },
    { id: 'fishing', name: '루어·계류 마스터', icon: '🎣', desc: '입질 단축 및 황금잉어·감성돔 확률 상승' },
    { id: 'nature', name: '오지 탐험가', icon: '🦌', desc: '희귀 동물·보물 발견 및 천체 관측 보상 상승' },
    { id: 'lnt', name: '클린 오버랜더 (LNT)', icon: '🌱', desc: '자연친화도 획득량 및 상위 노지 해금 가속' }
  ];

  const SEASONS = ['봄', '여름', '가을', '겨울'];

  const WEATHER_INFO = {
    clear: { name: '쾌청', icon: '☀️', nightIcon: '🌙', desc: '선명한 햇살과 깊은 그림자가 드리우는 날씨' },
    breeze: { name: '산들바람', icon: '🍃', nightIcon: '🍃', desc: '수풀과 타프 자락이 흔들리는 바람' },
    mist: { name: '짙은 운무·물안개', icon: '🌫️', nightIcon: '🌫️', desc: '수면 위로 몽환적인 안개가 피어오르는 날씨' },
    rain: { name: '우중캠핑 (강우)', icon: '🌧️', nightIcon: '🌧️', desc: '타프와 캠핑카 차창을 때리는 빗소리의 낭만' },
    starfall: { name: '은하수 유성우', icon: '🌠', nightIcon: '🌠', desc: '칠흑 같은 밤하늘에 별똥별이 떨어지는 밤' },
    snow: { name: '설중캠핑 (폭설)', icon: '❄️', nightIcon: '❄️', desc: '세상을 고요히 덮는 함박눈' }
  };

  // 기상천외 노지 초희귀 발굴물 & 양심 선택 이벤트 DB
  const TREASURES = [
    {
      id: 'rtx_5090',
      name: '방수 펠리칸 케이스 속 GeForce RTX 5090 FE',
      icon: '🖥️',
      rarity: 5,
      headline: '바위 틈 방수 케이스에서 미개봉 [GeForce RTX 5090 파운더스 에디션]을 발견했습니다!!',
      desc: '안쪽에 다급한 메모가 적혀 있습니다: "여보 미안해... 비상금 털어서 샀어. 다음 달 솔캠 와서 차에 실어 갈게..."',
      optionHonest: {
        label: '📢 라디오 분실물 방송으로 유부남 주인 찾아 돌려주기',
        sub: '눈물의 사례금 (+1,200G · +35💎 · 서연 호감도 +8% · 통삼겹 2팩!)'
      },
      optionKeep: {
        label: '🔌 내 박지/유니모그 파워뱅크에 직결해 난방 & 골드 채굴기로 가동!',
        sub: '[RTX 5090 난방·연산 리그] 영구 획득! (혹한기 발열 난방 + 주기적 골드 자동 채굴!)'
      }
    },
    {
      id: 'lost_wallet',
      name: '오만원권 다발이 든 코도반 가죽 지갑',
      icon: '👛',
      rarity: 4,
      headline: '자갈밭 풀숲에서 현금 다발이 두툼하게 든 가죽 돈지갑을 발견했습니다!',
      desc: '신분증과 가족사진, 빳빳한 오만원권이 가득합니다. 인적 없는 고요한 노지... 어떻게 하시겠습니까?',
      optionHonest: {
        label: '🚔 관할 파출소 유실물 센터에 정직하게 신고하기',
        sub: '정직한 사례금 (+850G · +25💎 · 서연 호감도 +7% · 자연친화도 +20)'
      },
      optionKeep: {
        label: '🤫 아무도 못 봤는데 비상금으로 슬쩍 챙기기',
        sub: '즉시 현금 +1,100G 획득! (단, 양심의 가책으로 평온도 -18 & 자연친화도 -5)'
      }
    },
    {
      id: 'gold_ring',
      name: '낙엽 아래 묻힌 24K 순금 쌍가락지 (금반지)',
      icon: '💍',
      rarity: 4,
      headline: '축축한 흙 속에서 묵직하게 빛나는 [24K 순금 반지]를 발굴했습니다!',
      desc: '안쪽에 "백년해로 1984" 각인이 새겨져 있습니다. 주인을 찾아드릴까요, 프러포즈 세공 재료·환전용으로 쓸까요?',
      optionHonest: {
        label: '💌 마을 이장님을 통해 노부부 주인 찾아드리기',
        sub: '감동의 사례 (+950G · +30💎 · 서연 호감도 +9% · 게이샤 원두 2봉!)'
      },
      optionKeep: {
        label: '💰 순금 시세 환전 및 프러포즈 반지 세공 금괴로 보관',
        sub: '즉시 +900G 획득 & 프러포즈 반지함 제작 재료 확보!'
      }
    },
    {
      id: 'wild_ginseng',
      name: '백 년 묵은 심마니 천종산삼',
      icon: '🌿',
      rarity: 5,
      headline: '심봤다—!! 이끼 낀 암벽 그늘 아래서 영험한 [천종산삼]을 발견했습니다!',
      desc: '진한 산삼 향기가 피어오릅니다. 직접 달여 마시거나 약재상 경매에 출품할 수 있습니다.',
      optionHonest: {
        label: '🍵 연인·가족과 함께 경건하게 달여 마시기',
        sub: '모든 컨디션·체력 100% 완충 + 서연 호감도 +8% + 500G!'
      },
      optionKeep: {
        label: '🏺 전통 약재 경매장에 출품하기',
        sub: '캠핑 골드 +1,350G + 20💎 획득!'
      }
    },
    {
      id: 'star_meteorite',
      name: '오색 자성을 띤 별똥별 운석 조각',
      icon: '☄️',
      rarity: 5,
      headline: '움푹 패인 크레이터 속에서 푸른 빛이 감도는 [운석 조각]을 주웠습니다!',
      desc: '단파 라디오 근처에 대면 공명음이 울립니다. 우주로 신호를 보낼까요?',
      optionHonest: {
        label: '🛸 심우주 공명 신호 발신하기 (외계인 UFO 즉시 유도!)',
        sub: '+450G + 오늘 밤 숲 공터에 [길 잃은 외계인 UFO] 즉시 착륙!!'
      },
      optionKeep: {
        label: '✨ 천문 박물관에 희귀 운석 표본 매각',
        sub: '캠핑 골드 +1,250G + 25💎 획득!'
      }
    }
  ];

  const RADIO_CHANNELS = [
    {
      id: 'fm_cozy',
      freq: '89.1 MHz',
      name: '솔바람 심야 어쿠스틱 FM',
      icon: '🎵',
      desc: '차분한 기타 선율과 오버랜더들의 밤 사연이 흘러나옵니다. (평온 회복)'
    },
    {
      id: 'am_lost',
      freq: '96.3 MHz',
      name: '전국 노지 유실물·특종 제보 방송',
      icon: '📢',
      desc: '현재 맵 어딘가에 묻힌 RTX 5090·금반지·돈지갑의 방위와 거리를 알려줍니다!'
    },
    {
      id: 'wx_noaa',
      freq: '104.5 MHz',
      name: '백두대간 산악 기상청',
      icon: '🌤️',
      desc: '현재 기온·기압골 분석 및 새벽 물안개·유성우 시간대를 예보합니다.'
    },
    {
      id: 'sw_alien',
      freq: '133.7 MHz',
      name: '미확인 심우주 비콘 대역',
      icon: '🛸',
      desc: '외계 탐사선과 교신하여 심야 UFO 불시착 이벤트를 유도합니다.'
    }
  ];

  const NUISANCE_PROFILES = {
    albakgi: {
      id: 'albakgi',
      title: '6개월 방치 불법 알박기 유령 텐트',
      badge: '⛺ 불법 알박기',
      desc: '벽돌과 쇠사슬로 명당을 독차지한 채 반년 넘게 방치되어 자연 경관을 해치고 있는 흉물 알박기 텐트입니다.',
      lines: ['[경고문: 내 자리임 건들면 고소함]', '삐걱... 펄럭펄럭... (방치된 폐타프 소리)']
    },
    loud: {
      id: 'loud',
      title: '풀볼륨 뽕짝 스피커 민폐족 [박부장]',
      badge: '🔊 소음 민폐족',
      desc: '네온 블루투스 파티 스피커로 계곡이 떠나가라 트로트·EDM을 틀어놓고 빈 캔을 어지럽히는 민폐 캠퍼입니다.',
      lines: [
        '🔊 쿵짝쿵짝~!! 내 나이가 어때서~!! 🎶',
        '하하하!! 노지에선 이 맛에 스피커 최대로 트는 거지!!',
        '어이~ 옆 텐트 너무 조용한 거 아냐?! 🎶'
      ]
    },
    heckle: {
      id: 'heckle',
      title: '명당 텃세 & 시비꾼 [최사장]',
      badge: '💢 시비 민폐족',
      desc: '우리 박지까지 슬리퍼 끌고 걸어와 자리세와 고기·장작을 요구하며 진상을 부리는 무개념 캠퍼입니다.',
      lines: [
        '어이 거기! 내가 찜해둔 명당에 명품 텐트 쳤네?!',
        '좋은 말 할 때 삼겹살이랑 장작 좀 내놔봐!',
        '신입 캠퍼가 어른한테 인사도 안 해?! 💢'
      ]
    },
    brawl: {
      id: 'brawl',
      title: '민폐족끼리 소음·알박기 패싸움 [박부장 vs 최사장]',
      badge: '💥 진상 패싸움',
      desc: '스피커 소음과 가이라인 침범 문제로 민폐 캠퍼 둘이 서로 멱살을 잡고 대판 싸우고 있습니다!',
      linesA: [
        '야!! 새벽부터 뽕짝 스피커 안 꺼?! 💥',
        '네 알박기 빨랫줄에 걸려 넘어졌잖아!!',
        '오늘 끝장을 보자 이 양심불량아!! 💢'
      ],
      linesB: [
        '뭐 임마?! 여긴 내 전용 박지야!! 💥',
        '네 텐트 연기가 내 쪽으로 다 오잖아!!',
        '쳐봐라 쳐봐!! 112 부른다?! 💢💨'
      ]
    }
  };

  window.NojiData = {
    SPOTS,
    ITEMS,
    TENT_SKINS,
    GEAR,
    VEHICLES,
    INTERIOR_MODULES,
    GARAGE_DROPS,
    STORE_PACKAGES,
    QUEST_TEMPLATES,
    RECIPES,
    HEROINE,
    NPCS,
    WILDLIFE,
    STARS,
    MASTERIES,
    SEASONS,
    WEATHER_INFO,
    TREASURES,
    RADIO_CHANNELS,
    NUISANCE_PROFILES
  };
})();
