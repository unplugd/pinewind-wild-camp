// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Core Game Database
// 노지캠핑의 모든 감성과 컨텐츠를 담은 데이터 정의
// ============================================================================
(function () {
  'use strict';

  const SPOTS = [
    {
      id: 'hongcheon_river',
      name: '홍천 소나무 자갈강변',
      subtitle: '잔잔한 여울 소리와 솔향기가 머무는 첫 노지',
      unlockLevel: 1,
      unlockHarmony: 0,
      seed: 1042,
      waterType: 'river', // river | valley | beach | pond | snowstream
      treeTypes: ['pine', 'oak'],
      groundPalette: {
        grass: '#4c6b42',
        grassAlt: '#44613b',
        dirt: '#7d6b52',
        pebble: '#8d8b84',
        sand: '#b5a88f',
        waterDeep: '#264e63',
        waterShallow: '#3b6f85'
      },
      weatherWeights: { clear: 42, breeze: 22, mist: 12, rain: 16, starfall: 8, snow: 0 },
      baseTemp: 18,
      foragePool: ['twig', 'oak_log', 'pinecone', 'pebble', 'wild_mugwort', 'wild_berry', 'shiitake'],
      fishPool: ['minnow', 'crucian', 'mandarin_fish', 'marsh_snail', 'sweetfish'],
      wildlifePool: ['sparrow', 'squirrel', 'firefly', 'water_deer', 'otter', 'owl'],
      ambientPreset: { fire: 0.65, water: 0.45, wind: 0.35, rain: 0.5, nature: 0.45, music: 0.3 },
      desc: '넓은 자갈밭과 우거진 소나무 그늘이 어우러진 대표적인 강변 노지입니다. 잔잔한 여울물 소리를 들으며 타프를 치고 첫 불멍을 시작하기에 가장 좋습니다.'
    },
    {
      id: 'inje_birch',
      name: '인제 속삭이는 자작나무 숲',
      subtitle: '하얀 나무기둥 사이로 스며드는 햇살과 피톤치드',
      unlockLevel: 2,
      unlockHarmony: 15,
      seed: 2088,
      waterType: 'pond',
      treeTypes: ['birch', 'pine'],
      groundPalette: {
        grass: '#516943',
        grassAlt: '#5e7348',
        dirt: '#735f48',
        pebble: '#9c988e',
        sand: '#a8997e',
        waterDeep: '#2b555c',
        waterShallow: '#43767d'
      },
      weatherWeights: { clear: 36, breeze: 26, mist: 18, rain: 14, starfall: 6, snow: 0 },
      baseTemp: 15,
      foragePool: ['twig', 'birch_log', 'birch_bark', 'shiitake', 'neungi_mushroom', 'wild_berry', 'coffee_herb'],
      fishPool: ['minnow', 'crucian', 'rainbow_trout', 'marsh_snail'],
      wildlifePool: ['sparrow', 'squirrel', 'fox', 'owl', 'roe_deer', 'firefly'],
      ambientPreset: { fire: 0.65, water: 0.2, wind: 0.55, rain: 0.5, nature: 0.6, music: 0.35 },
      desc: '은빛 자작나무 껍질이 바람에 사각거리는 깊은 숲속 박지입니다. 천연 착화제인 자작나무 껍질과 귀한 능이버섯을 얻을 수 있으며 숲속 동물들이 자주 찾아옵니다.'
    },
    {
      id: 'yeongwol_valley',
      name: '영월 이끼바위 깊은 계곡',
      subtitle: '시원한 물안개와 산천어가 노니는 비경 노지',
      unlockLevel: 3,
      unlockHarmony: 35,
      seed: 3177,
      waterType: 'valley',
      treeTypes: ['oak', 'maple', 'pine'],
      groundPalette: {
        grass: '#3d6344',
        grassAlt: '#35573b',
        dirt: '#6b5c49',
        pebble: '#747a78',
        sand: '#969489',
        waterDeep: '#1d5459',
        waterShallow: '#367d80'
      },
      weatherWeights: { clear: 32, breeze: 18, mist: 22, rain: 22, starfall: 6, snow: 0 },
      baseTemp: 14,
      foragePool: ['twig', 'oak_log', 'pebble', 'wild_mugwort', 'shiitake', 'neungi_mushroom', 'sweet_potato_wild'],
      fishPool: ['marsh_snail', 'minnow', 'mountain_trout', 'mandarin_fish', 'sweetfish'],
      wildlifePool: ['otter', 'firefly', 'water_deer', 'kingfisher', 'owl', 'squirrel'],
      ambientPreset: { fire: 0.65, water: 0.65, wind: 0.3, rain: 0.55, nature: 0.5, music: 0.3 },
      desc: '맑은 옥빛 계곡물이 이끼 낀 바위 사이를 흐르는 오지 박지입니다. 우중캠핑의 운치가 뛰어나며 1급수에만 사는 산천어와 다슬기를 만날 수 있습니다.'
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
        grass: '#5a6e46',
        grassAlt: '#4f623d',
        dirt: '#9c8a6b',
        pebble: '#9e9788',
        sand: '#d4c39e',
        waterDeep: '#1f4b6e',
        waterShallow: '#3d7ca6'
      },
      weatherWeights: { clear: 45, breeze: 28, mist: 8, rain: 11, starfall: 8, snow: 0 },
      baseTemp: 19,
      foragePool: ['driftwood', 'pinecone', 'clam', 'twig', 'pebble', 'wild_mugwort'],
      fishPool: ['clam', 'goby', 'black_porgy', 'flounder', 'sea_bass'],
      wildlifePool: ['seagull', 'sand_crab', 'fox', 'otter', 'sparrow'],
      ambientPreset: { fire: 0.65, water: 0.7, wind: 0.45, rain: 0.45, nature: 0.35, music: 0.35 },
      desc: '방풍림 해송 숲 바로 앞 고운 모래사장에 사이트를 구축할 수 있는 해변 노지입니다. 파도에 밀려온 유목으로 푸른빛 모닥불을 피우고 바지락 해루질과 바다낚시를 즐겨보세요.'
    },
    {
      id: 'gangneung_ridge',
      name: '강릉 구름언덕 은하수 능선',
      subtitle: '발아래 운해가 펼쳐지고 별똥별이 쏟아지는 고원',
      unlockLevel: 5,
      unlockHarmony: 95,
      seed: 5512,
      waterType: 'pond',
      treeTypes: ['pine', 'birch'],
      groundPalette: {
        grass: '#486649',
        grassAlt: '#557350',
        dirt: '#6e604f',
        pebble: '#85848a',
        sand: '#aba18c',
        waterDeep: '#233f5e',
        waterShallow: '#3a6087'
      },
      weatherWeights: { clear: 40, breeze: 24, mist: 14, rain: 6, starfall: 16, snow: 0 },
      baseTemp: 11,
      foragePool: ['twig', 'pinecone', 'oak_log', 'coffee_herb', 'wild_berry', 'sweet_potato_wild'],
      fishPool: ['crucian', 'rainbow_trout', 'golden_carp'],
      wildlifePool: ['roe_deer', 'owl', 'fox', 'mountain_goat', 'firefly', 'sparrow'],
      ambientPreset: { fire: 0.7, water: 0.15, wind: 0.6, rain: 0.4, nature: 0.45, music: 0.4 },
      desc: '해발 1,100m 고원 초지 위에 자리한 하늘 아래 첫 박지입니다. 밤이면 은하수와 유성우가 가장 선명하게 관측되며 차박과 별자리 관측의 성지입니다.'
    },
    {
      id: 'daegwallyeong_snow',
      name: '대관령 고요한 설산 박지',
      subtitle: '소복이 쌓이는 함박눈과 화목난로 연기의 설중캠핑',
      unlockLevel: 6,
      unlockHarmony: 140,
      seed: 6890,
      waterType: 'snowstream',
      treeTypes: ['snow_fir', 'birch'],
      groundPalette: {
        grass: '#d8e3e8',
        grassAlt: '#cad7de',
        dirt: '#9aa6ad',
        pebble: '#8c99a1',
        sand: '#e3edf2',
        waterDeep: '#224157',
        waterShallow: '#466f8a'
      },
      weatherWeights: { clear: 30, breeze: 16, mist: 10, rain: 0, starfall: 12, snow: 32 },
      baseTemp: -3,
      foragePool: ['twig', 'birch_log', 'oak_log', 'birch_bark', 'pinecone', 'coffee_herb'],
      fishPool: ['smelt', 'mountain_trout', 'rainbow_trout', 'golden_carp'],
      wildlifePool: ['white_fox', 'mountain_goat', 'owl', 'roe_deer', 'squirrel'],
      ambientPreset: { fire: 0.8, water: 0.25, wind: 0.55, rain: 0.3, nature: 0.25, music: 0.4 },
      desc: '순백의 설경 속에서 화목난로 굴뚝 연기를 피워 올리는 로망의 설중캠핑 노지입니다. 얼음물 빙어 낚시와 겨울 흰여우와의 조우가 기다립니다.'
    }
  ];

  // 자원 및 재료 데이터
  const ITEMS = {
    // 연료 & 부시크래프트
    twig: { id: 'twig', name: '마른 잔가지', icon: '🪵', category: 'fuel', fuelValue: 10, desc: '불씨를 처음 붙일 때 요긴한 마른 나뭇가지입니다.' },
    oak_log: { id: 'oak_log', name: '참나무 통나무', icon: '🌳', category: 'material', desc: '도끼로 패면 오래 타는 최상급 참나무 장작이 됩니다.' },
    birch_log: { id: 'birch_log', name: '자작나무 통나무', icon: '🪵', category: 'material', desc: '은은한 향과 밝은 불꽃을 내는 자작나무 원목입니다.' },
    firewood: { id: 'firewood', name: '참나무 장작', icon: '🔥', category: 'fuel', fuelValue: 34, flameType: 'warm', desc: '단단하게 잘 말라 숯불이 오래가는 정통 장작입니다.' },
    birch_firewood: { id: 'birch_firewood', name: '자작나무 장작', icon: '✨', category: 'fuel', fuelValue: 30, flameType: 'gold', desc: '밝은 황금빛 불꽃과 포근한 숲 향기를 피워냅니다.' },
    driftwood: { id: 'driftwood', name: '바다 유목', icon: '🌊', category: 'fuel', fuelValue: 28, flameType: 'ocean', desc: '바닷물 염분을 머금어 신비로운 청록빛 불꽃이 일렁입니다.' },
    birch_bark: { id: 'birch_bark', name: '자작나무 껍질', icon: '📜', category: 'tinder', fuelValue: 14, desc: '기름기를 머금어 비 오는 날에도 불이 잘 붙는 천연 착화제입니다.' },
    featherstick: { id: 'featherstick', name: '페더스틱', icon: '🪶', category: 'tinder', fuelValue: 18, desc: '나이프로 장작을 깃털처럼 얇게 깎아 만든 부시크래프트 착화제입니다.' },
    pinecone: { id: 'pinecone', name: '솔방울', icon: '🌰', category: 'tinder', fuelValue: 12, flameType: 'spark', desc: '화로에 넣으면 타닥타닥 경쾌한 불꽃을 튀기며 잘 탑니다.' },
    pebble: { id: 'pebble', name: '강변 자연석', icon: '🪨', category: 'material', desc: '돌화로 보강이나 부시크래프트 제작에 쓰이는 단단한 돌입니다.' },
    charcoal: { id: 'charcoal', name: '참숯 잔불', icon: '⚫', category: 'fuel', fuelValue: 25, desc: '모닥불이 타오른 뒤 남은 은은한 화력의 참숯입니다.' },

    // 채집 & 식재료
    wild_mugwort: { id: 'wild_mugwort', name: '향긋한 야생 쑥', icon: '🌿', category: 'food', desc: '따뜻한 차로 우리거나 국물 요리에 넣기 좋은 산야초입니다.' },
    wild_berry: { id: 'wild_berry', name: '산딸기', icon: '🫐', category: 'food', desc: '숲길에서 딴 새콤달콤한 야생 베리입니다.' },
    shiitake: { id: 'shiitake', name: '자연산 표고버섯', icon: '🍄', category: 'food', desc: '참나무 그늘에서 자란 쫄깃하고 향 깊은 버섯입니다.' },
    neungi_mushroom: { id: 'neungi_mushroom', name: '깊은산 능이버섯', icon: '🍄', category: 'food', desc: '일 능이이라 불리는 귀한 야생 버섯입니다.' },
    sweet_potato_wild: { id: 'sweet_potato_wild', name: '꿀고구마', icon: '🍠', category: 'food', desc: '장작불 숯불에 호일로 감싸 구우면 최고인 달콤한 고구마입니다.' },
    coffee_herb: { id: 'coffee_herb', name: '고원 야생화 잎', icon: '🌼', category: 'food', desc: '은은한 꽃향기가 나는 고산 허브 잎입니다.' },

    // 캠핑 보급 식재료 (캠퍼 배낭 기본/보급 상점에서 보충 가능)
    coffee_bean: { id: 'coffee_bean', name: '스페셜티 원두', icon: '🫘', category: 'pantry', price: 8, desc: '새벽 물안개 보며 핸드드립으로 내리는 신선한 원두입니다.' },
    ramen_pack: { id: 'ramen_pack', name: '캠핑 봉지라면', icon: '🍜', category: 'pantry', price: 10, desc: '밖에서 먹으면 세상에서 제일 맛있는 노지 필수품입니다.' },
    pork_belly: { id: 'pork_belly', name: '두툼한 삼겹살', icon: '🥩', category: 'pantry', price: 18, desc: '그리들 위에서 지글지글 구워 먹는 캠핑의 꽃입니다.' },
    marshmallow: { id: 'marshmallow', name: '마시멜로 & 크래커', icon: '🍡', category: 'pantry', price: 7, desc: '꼬치에 끼워 노릇하게 구워 스모어로 즐기는 달콤한 간식입니다.' },
    sweet_potato: { id: 'sweet_potato', name: '호일 군고구마감', icon: '🍠', category: 'pantry', price: 8, desc: '화로 잔불에 푹 익혀 호호 불어 먹는 겨울·가을 별미입니다.' },
    shrimp_garlic: { id: 'shrimp_garlic', name: '통새우 & 마늘 오일', icon: '🦐', category: 'pantry', price: 20, desc: '감바스 알 아히요와 해물 요리에 쓰이는 근사한 재료입니다.' },
    mulled_spice: { id: 'mulled_spice', name: '시나몬 & 과일 뱅쇼팩', icon: '🍷', category: 'pantry', price: 16, desc: '추운 밤 체온을 단숨에 높여주는 따뜻한 뱅쇼 재료입니다.' },
    battery_pack: { id: 'battery_pack', name: '리튬 건전지팩', icon: '🔋', category: 'pantry', price: 6, desc: '어두운 밤길을 밝히는 후레쉬 배터리를 즉시 100% 충전합니다. (지프 차에서도 충전 가능!)' },
    boar_meat: { id: 'boar_meat', name: '야생 멧돼지 고기', icon: '🍖', category: 'food', desc: '밤에 습격한 야생 멧돼지를 도끼로 물리치고 얻은 쫄깃한 특식 부위입니다.' },

    // 어패류 (낚시 & 해루질 결과물)
    minnow: { id: 'minnow', name: '강변 피라미', icon: '🐟', category: 'fish', desc: '맑은 여울을 떼 지어 헤엄치는 은빛 민물고기입니다.' },
    crucian: { id: 'crucian', name: '토종 붕어', icon: '🐟', category: 'fish', desc: '수초 그늘에서 찌를 묵직하게 올리는 정겨운 물고기입니다.' },
    sweetfish: { id: 'sweetfish', name: '은어', icon: '🐟', category: 'fish', desc: '수박 향이 은은하게 감도는 청정 하천의 귀족 어종입니다.' },
    mandarin_fish: { id: 'mandarin_fish', name: '황쏘가리', icon: '🐠', category: 'fish', desc: '여울 바위 틈에 사는 귀하고 멋진 민물의 제왕입니다.' },
    mountain_trout: { id: 'mountain_trout', name: '계곡 산천어', icon: '🐟', category: 'fish', desc: '차고 맑은 1급수 계곡에만 서식하는 선명한 파마크의 어종입니다.' },
    rainbow_trout: { id: 'rainbow_trout', name: '무지개송어', icon: '🐟', category: 'fish', desc: '묵직한 손맛과 고소한 육질을 자랑하는 송어입니다.' },
    marsh_snail: { id: 'marsh_snail', name: '청정 다슬기', icon: '🐚', category: 'fish', desc: '바위 밑에서 주운 초록빛 다슬기입니다. 해장국에 일품입니다.' },
    clam: { id: 'clam', name: '태안 바지락', icon: '🦪', category: 'fish', desc: '모래해변 해루질로 캔 속이 꽉 찬 신선한 조개입니다.' },
    goby: { id: 'goby', name: '모래무지 망둥어', icon: '🐟', category: 'fish', desc: '해변 가까이에서 입질이 활발한 정겨운 바닷고기입니다.' },
    black_porgy: { id: 'black_porgy', name: '은빛 감성돔', icon: '🐠', category: 'fish', desc: '바다 노지 낚시꾼들의 가슴을 뛰게 하는 명품 어종입니다.' },
    flounder: { id: 'flounder', name: '자연산 도다리', icon: '🐟', category: 'fish', desc: '모래 바닥에 숨어 있다 낚인 담백한 바닷고기입니다.' },
    sea_bass: { id: 'sea_bass', name: '해변 농어', icon: '🐟', category: 'fish', desc: '파도 치는 저녁 물때에 찾아오는 묵직한 대물입니다.' },
    smelt: { id: 'smelt', name: '얼음골 은빙어', icon: '🐟', category: 'fish', desc: '설산 찬물에서 낚아 올린 투명하고 고소한 겨울 빙어입니다.' },
    golden_carp: { id: 'golden_carp', name: '전설의 황금잉어', icon: '✨', category: 'fish', desc: '고요한 새벽 물안개 속에서만 모습을 드러내는 행운의 물고기입니다.' }
  };

  // 배치 가능한 캠핑 기어 & 보유 도구
  const GEAR = [
    // 기본 지급 기어
    {
      id: 'alpine_tent',
      name: '백패킹 알파인 돔텐트',
      category: 'shelter',
      placeable: true,
      radius: 26,
      warmthAura: 12,
      rainProof: true,
      price: 0,
      defaultOwned: true,
      color: '#d98a3c',
      icon: '⛺',
      desc: '가볍고 바람에 강한 1~2인용 백패킹 텐트입니다. 안에서 포근히 휴식하거나 잠들 수 있습니다.'
    },
    {
      id: 'solo_firepit',
      name: '미니 솔로 화로대',
      category: 'fire',
      placeable: true,
      radius: 16,
      warmthAura: 28,
      price: 0,
      defaultOwned: true,
      color: '#7a8288',
      icon: '🔥',
      desc: '지면 훼손 없이 안전하게 모닥불과 숯불 요리를 즐길 수 있는 접이식 화로대입니다.'
    },
    {
      id: 'low_chair',
      name: '감성 로우 릴렉스 체어',
      category: 'furniture',
      placeable: true,
      radius: 14,
      comfortBonus: 15,
      price: 0,
      defaultOwned: true,
      color: '#c4b093',
      icon: '🪑',
      desc: '모닥불 앞에 두고 앉아 커피를 마시며 한없이 불멍하기 좋은 캔버스 체어입니다.'
    },

    // 해금 가능한 사이트 배치 기어
    {
      id: 'hexa_tarp',
      name: '어반 샌드 헥사타프',
      category: 'tarp',
      placeable: true,
      radius: 62,
      coverRadius: 72,
      rainProof: true,
      price: 45,
      defaultOwned: false,
      color: '#cbb799',
      icon: '⛱️',
      desc: '넓은 그늘과 빗물 차단막을 만들어 줍니다. 타프 아래 화로대와 체어를 두면 비 오는 날에도 불이 꺼지지 않고 우중캠핑 감성이 배가됩니다!'
    },
    {
      id: 'brass_lantern',
      name: '황동 등유 호롱랜턴',
      category: 'light',
      placeable: true,
      radius: 10,
      lightRadius: 115,
      warmthAura: 6,
      comfortBonus: 10,
      price: 35,
      defaultOwned: false,
      color: '#e6b44c',
      icon: '🏮',
      desc: '밤의 노지를 따뜻한 호박색 빛으로 물들이는 클래식 황동 랜턴입니다.'
    },
    {
      id: 'wood_table',
      name: '원목 롤테이블',
      category: 'furniture',
      placeable: true,
      radius: 18,
      comfortBonus: 12,
      cookingBonus: 0.15,
      price: 40,
      defaultOwned: false,
      color: '#9c6f44',
      icon: '🪵',
      desc: '드립커피 도구와 플레이팅 요리를 올려두기 좋은 결 고운 원목 테이블입니다.'
    },
    {
      id: 'windscreen',
      name: '진회색 캔버스 윈드스크린',
      category: 'fire',
      placeable: true,
      radius: 22,
      windBlock: true,
      price: 38,
      defaultOwned: false,
      color: '#5c665a',
      icon: '🛡️',
      desc: '화로대 주변 바람을 막아 장작 연소 효율을 30% 높여주고 아늑한 프라이빗 공간을 만듭니다.'
    },
    {
      id: 'hammock',
      name: '숲속 우드 해먹',
      category: 'furniture',
      placeable: true,
      radius: 24,
      comfortBonus: 22,
      price: 55,
      defaultOwned: false,
      color: '#7d9461',
      icon: '🛌',
      desc: '살랑이는 나뭇잎 그림자 아래서 흔들리며 낮잠과 독서를 즐기는 해먹입니다.'
    },
    {
      id: 'string_garland',
      name: '별빛 스트링 가랜드 조명',
      category: 'light',
      placeable: true,
      radius: 26,
      lightRadius: 135,
      comfortBonus: 18,
      price: 50,
      defaultOwned: false,
      color: '#ffd98e',
      icon: '✨',
      desc: '은은한 전구 줄조명이 사이트 전체에 낭만적인 밤 분위기를 더해줍니다.'
    },
    {
      id: 'hex_firepit',
      name: '육각 무쇠 불멍 화로대',
      category: 'fire',
      placeable: true,
      radius: 20,
      warmthAura: 40,
      fuelEfficiency: 1.25,
      price: 75,
      defaultOwned: false,
      color: '#464b4f',
      icon: '🔥',
      desc: '불꽃 무늬 타공 사이로 일렁이는 불빛이 예술인 대형 무쇠 화로대입니다.'
    },
    {
      id: 'recta_tarp',
      name: '올리브 와이드 렉타타프',
      category: 'tarp',
      placeable: true,
      radius: 80,
      coverRadius: 96,
      rainProof: true,
      price: 90,
      defaultOwned: false,
      color: '#647352',
      icon: '🏕️',
      desc: '폭우와 폭설도 든든히 막아주는 광활한 면적의 사각 타프입니다.'
    },
    {
      id: 'bell_tent',
      name: '감성 코튼 벨텐트',
      category: 'shelter',
      placeable: true,
      radius: 36,
      warmthAura: 24,
      comfortBonus: 28,
      rainProof: true,
      price: 120,
      defaultOwned: false,
      color: '#ede3cf',
      icon: '🎪',
      desc: '면 혼방 원단의 숨 쉬는 쾌적함과 클래식한 실루엣을 갖춘 감성 노지의 로망 텐트입니다.'
    },
    {
      id: 'wood_stove',
      name: '굴뚝 화목난로',
      category: 'fire',
      placeable: true,
      radius: 18,
      warmthAura: 62,
      fuelEfficiency: 1.4,
      rainProofSelf: true,
      price: 135,
      defaultOwned: false,
      color: '#3b3e42',
      icon: '♨️',
      desc: '비나 눈에도 꺼지지 않으며 굴뚝으로 하얀 연기를 피워 올리는 동계 설중캠핑 끝판왕 난로입니다.'
    },
    {
      id: 'telescope',
      name: '황동 천체 망원경',
      category: 'special',
      placeable: true,
      radius: 14,
      starBonus: 1.5,
      price: 95,
      defaultOwned: false,
      color: '#d4aa59',
      icon: '🔭',
      desc: '밤하늘의 숨은 별자리와 유성우를 더욱 선명하게 관측할 수 있는 삼각대 망원경입니다.'
    },
    {
      id: 'car_rooftop',
      name: '오프로드 차박 & 루프탑 텐트',
      category: 'shelter',
      placeable: true,
      radius: 44,
      warmthAura: 30,
      comfortBonus: 35,
      rainProof: true,
      price: 190,
      defaultOwned: false,
      color: '#5f7367',
      icon: '🚙',
      desc: '어디든 달려가 도킹 어닝과 루프탑을 펼치는 노지 차박 캠퍼의 드림 세팅입니다.'
    },

    // 영구 업그레이드 도구 (배낭 보유형)
    {
      id: 'bush_knife',
      name: '풀탱 부시크래프트 나이프',
      category: 'tool',
      placeable: false,
      price: 30,
      defaultOwned: false,
      icon: '🗡️',
      desc: '장작을 깎아 착화력이 뛰어난 페더스틱을 만들 수 있고 채집 수확량이 증가합니다.'
    },
    {
      id: 'cast_griddle',
      name: '길들인 무쇠 그리들 & 드리퍼 세트',
      category: 'tool',
      placeable: false,
      price: 55,
      defaultOwned: false,
      icon: '🍳',
      desc: '고급 구이·전골 요리와 스페셜티 핸드드립 커피의 풍미와 회복 효과가 25% 상승합니다.'
    },
    {
      id: 'pro_rod',
      name: '수제 카본 계류·바다 겸용 낚싯대',
      category: 'tool',
      placeable: false,
      price: 65,
      defaultOwned: false,
      icon: '🎣',
      desc: '입질 대기 시간이 줄어들고 산천어·감성돔·황금잉어 같은 희귀 어종 확률이 크게 높아집니다.'
    },
    {
      id: 'hultafors_axe',
      name: '스웨덴 단조 명품 손도끼',
      category: 'tool',
      placeable: false,
      price: 60,
      defaultOwned: false,
      icon: '🪓',
      desc: '통나무 장작 수확량이 늘어나고, 밤에 나타나는 야생 멧돼지에게 2배의 도끼 타격을 입힙니다!'
    },
    {
      id: 'tactical_flashlight',
      name: '고출력 크리(CREE) 전술 후레쉬',
      category: 'tool',
      placeable: false,
      price: 42,
      defaultOwned: false,
      icon: '🔦',
      desc: '칠흑 같은 밤에도 훨씬 넓고 멀리까지 빛을 비추며 배터리 소모량이 절반으로 줄어듭니다.'
    }
  ];

  // 캠핑 요리 & 음료 레시피 16종
  const RECIPES = [
    {
      id: 'pour_over_coffee',
      name: '새벽 물안개 핸드드립 커피',
      icon: '☕',
      needFire: true,
      ingredients: { coffee_bean: 1 },
      warmth: 22,
      satiety: 8,
      serenity: 24,
      xp: 14,
      desc: '주전자 물줄기로 원두 빵을 부풀려 내린 향긋한 모닝 드립커피입니다.'
    },
    {
      id: 'mugwort_tea',
      name: '야생 쑥 & 솔잎 온차',
      icon: '🍵',
      needFire: true,
      ingredients: { wild_mugwort: 2 },
      warmth: 24,
      satiety: 6,
      serenity: 20,
      xp: 12,
      desc: '직접 채집한 야생 쑥을 우려내어 몸속까지 따뜻해지는 자연 차입니다.'
    },
    {
      id: 'floral_tea',
      name: '은하수 고원 야생화 차',
      icon: '🌼',
      needFire: true,
      ingredients: { coffee_herb: 1, wild_berry: 1 },
      warmth: 20,
      satiety: 10,
      serenity: 30,
      xp: 18,
      desc: '고산 꽃잎과 산딸기를 띄운 향기로운 힐링 티입니다.'
    },
    {
      id: 'roasted_sweet_potato',
      name: '장작불 호일 군고구마',
      icon: '🍠',
      needFire: true,
      ingredients: { sweet_potato: 1 },
      altIngredients: { sweet_potato_wild: 1 },
      warmth: 20,
      satiety: 30,
      serenity: 18,
      xp: 14,
      desc: '화로 잔불 숯 속에 묻어두었다가 반으로 갈라 호호 불어 먹는 달콤한 군고구마입니다.'
    },
    {
      id: 'campfire_smore',
      name: '모닥불 마시멜로 스모어',
      icon: '🍡',
      needFire: true,
      ingredients: { marshmallow: 1 },
      warmth: 12,
      satiety: 22,
      serenity: 26,
      xp: 12,
      desc: '꼬치에 끼워 겉은 바삭, 속은 사르르 녹인 마시멜로 디저트입니다.'
    },
    {
      id: 'rainy_ramen',
      name: '우중캠핑 꼬들 양은냄비 라면',
      icon: '🍜',
      needFire: true,
      ingredients: { ramen_pack: 1 },
      warmth: 30,
      satiety: 42,
      serenity: 25,
      xp: 16,
      rainBonus: 1.35,
      desc: '타프 위로 빗소리 내릴 때 호로록 먹는 얼큰한 노지 라면입니다. (비/눈 올 때 감성 보너스!)'
    },
    {
      id: 'griddle_pork',
      name: '무쇠그리들 통삼겹 & 버섯구이',
      icon: '🥓',
      needFire: true,
      ingredients: { pork_belly: 1, shiitake: 1 },
      warmth: 26,
      satiety: 58,
      serenity: 34,
      xp: 24,
      desc: '지글지글 익어가는 삼겹살 기름에 자연산 표고버섯까지 구워낸 캠핑 만찬입니다.'
    },
    {
      id: 'skewered_fish',
      name: '강변 직화 민물고기 소금구이',
      icon: '🐟',
      needFire: true,
      anyFish: ['minnow', 'crucian', 'sweetfish', 'mountain_trout', 'rainbow_trout', 'smelt'],
      warmth: 22,
      satiety: 44,
      serenity: 28,
      xp: 22,
      desc: '방금 낚아 올린 신선한 물고기에 굵은소금을 뿌려 장작불 복사로 노릇하게 구웠습니다.'
    },
    {
      id: 'neungi_hotpot',
      name: '자작나무 숲 능이버섯 전골',
      icon: '🍲',
      needFire: true,
      ingredients: { neungi_mushroom: 1, wild_mugwort: 1 },
      warmth: 38,
      satiety: 48,
      serenity: 38,
      xp: 30,
      desc: '깊고 진한 산속 버섯 향이 보글보글 피어오르는 보양 전골입니다.'
    },
    {
      id: 'snail_soup',
      name: '영월 맑은 다슬기 해장국',
      icon: '🥣',
      needFire: true,
      ingredients: { marsh_snail: 2, wild_mugwort: 1 },
      warmth: 32,
      satiety: 40,
      serenity: 30,
      xp: 25,
      desc: '계곡에서 직접 주운 다슬기와 쑥을 넣고 시원하게 끓여낸 아침 국물 요리입니다.'
    },
    {
      id: 'clam_steamed',
      name: '태안 바지락 버터술찜',
      icon: '🦪',
      needFire: true,
      ingredients: { clam: 2 },
      warmth: 28,
      satiety: 42,
      serenity: 35,
      xp: 26,
      desc: '해변 노을을 바라보며 입을 딱 벌린 조개 국물을 떠먹는 낭만 요리입니다.'
    },
    {
      id: 'gambas',
      name: '별밤 그리들 감바스 알 아히요',
      icon: '🦐',
      needFire: true,
      ingredients: { shrimp_garlic: 1 },
      warmth: 24,
      satiety: 46,
      serenity: 36,
      xp: 24,
      desc: '마늘 향 가득한 올리브오일에 통통한 새우가 보글거리는 감성 야식입니다.'
    },
    {
      id: 'sea_fish_steak',
      name: '해변 감성돔·바다생선 숯불구이',
      icon: '🐠',
      needFire: true,
      anyFish: ['black_porgy', 'flounder', 'sea_bass', 'goby'],
      warmth: 26,
      satiety: 54,
      serenity: 38,
      xp: 30,
      desc: '바다낚시로 직접 건져 올린 자연산 바닷고기를 참숯 위에 구운 최고의 별미입니다.'
    },
    {
      id: 'winter_vin_chaud',
      name: '설중캠핑 시나몬 뱅쇼',
      icon: '🍷',
      needFire: true,
      ingredients: { mulled_spice: 1, wild_berry: 1 },
      warmth: 48,
      satiety: 20,
      serenity: 40,
      xp: 28,
      desc: '함박눈 내리는 밤, 언 손을 녹여주는 달콤하고 향긋한 온기 한 잔입니다.'
    },
    {
      id: 'boar_bbq',
      name: '장작불 야생 멧돼지 통바비큐',
      icon: '🍖',
      needFire: true,
      ingredients: { boar_meat: 1 },
      warmth: 38,
      satiety: 68,
      serenity: 42,
      xp: 35,
      desc: '밤의 혈투 끝에 얻은 멧돼지 고기를 참숯 직화로 구워낸 야성미 넘치는 특식입니다.'
    }
  ];

  // 멀찍이 떨어진 곳에서 간헐적으로 마주치는 이웃 노지 캠퍼 NPC 4인
  const NPCS = [
    {
      id: 'minsu',
      name: '백패커 민수',
      title: '능선을 걷는 미니멀 백패커',
      icon: '🎒',
      tentColor: '#c99b38',
      coatColor: '#3d6b58',
      coatLight: '#568f77',
      hatColor: '#2d3640',
      greeting: '반가워요! 저쪽 능선 넘어오다 경치가 좋아서 조용히 텐트 쳤습니다. 모닥불 쬐며 같이 쉬어가실래요?',
      talkLines: [
        '밤에는 후레쉬[F] 없이는 한 치 앞도 안 보이니까 배터리를 늘 챙기세요. 차 시거잭에서도 충전되더라고요!',
        '새벽 물안개 낄 때 호수 쪽으로 가보면 못 보던 물고기가 수면 위로 올라오곤 합니다.'
      ],
      foodName: '지리산 흑돼지 육포 & 코펠 수제비',
      drinkName: '에티오피아 예가체프 핸드드립',
      giftItem: 'coffee_bean'
    },
    {
      id: 'eunjeong',
      name: '노지 여행가 은정',
      title: '전국 비경을 유랑하는 감성 캠퍼',
      icon: '🏕️',
      tentColor: '#9e6b4b',
      coatColor: '#b85d43',
      coatLight: '#d67b60',
      hatColor: '#dfd1b8',
      greeting: '어머, 저 건너편에 불빛이 보이길래 어느 분인가 했어요! 적당히 거리가 있어 서로 조용하니 참 좋네요.',
      talkLines: [
        '혹시 밤에 멧돼지 만나면 도끼로 쫓아낼 수 있는데, 반달가슴곰이 나오면 절대 싸우지 말고 무조건 차(🚙)로 뛰세요!!',
        '예전에 곰 피하려다 늦어서 중환자실 실려 간 캠퍼 얘기를 들었거든요... 차 위치 꼭 기억해두세요!'
      ],
      foodName: '보글보글 부산 어묵탕 & 구운 가래떡',
      drinkName: '따뜻한 시나몬 뱅쇼 한 잔',
      giftItem: 'battery_pack'
    },
    {
      id: 'park',
      name: '여울 강태공 박씨',
      title: '30년 경력의 베테랑 노지 낚시꾼',
      icon: '🎣',
      tentColor: '#546e61',
      coatColor: '#6b5e49',
      coatLight: '#877860',
      hatColor: '#485442',
      greeting: '허허, 젊은 캠퍼 양반 반갑구먼! 방금 여울에서 건진 놈들로 매운탕 올렸는데 한 사발 같이 하시게.',
      talkLines: [
        '머문 자리를 티끌 없이 치워두면(LNT) 수달이나 귀한 산짐승들이 경계를 풀고 찾아온다네.',
        '비 오는 날엔 타프 밑에서 빗소리 들으며 먹는 라면이 세상 산해진미 부럽지 않지!'
      ],
      foodName: '양은냄비 얼큰 민물매운탕',
      drinkName: '구수한 장작불 결명자·옥수수차',
      giftItem: 'ramen_pack'
    },
    {
      id: 'doyun',
      name: '우드카버 도윤',
      title: '나무 잔을 깎는 부시크래프터',
      icon: '🪵',
      tentColor: '#69784c',
      coatColor: '#7a5236',
      coatLight: '#996a49',
      hatColor: '#36271e',
      greeting: '장작 타는 냄새가 좋아서 인사드리러 왔습니다. 자작나무로 깎은 쿠크사 컵에 따뜻한 차 한 잔 드릴게요.',
      talkLines: [
        '태안 해변에서 주운 유목을 화로에 넣으면 파란빛 불꽃이 일렁여서 밤새 보게 되더라고요.',
        '스웨덴 단조 도끼를 장만하면 통나무도 잘 쪼개지고 밤 멧돼지도 단 두 방에 물러납니다.'
      ],
      foodName: '참나무 훈연 통베이컨 & 구운 버섯',
      drinkName: '솔잎 향 가득한 온차 & 싱글몰트 한 모금',
      giftItem: 'firewood'
    }
  ];

  // 평화로운 야생동물 손님 12종
  const WILDLIFE = {
    sparrow: { id: 'sparrow', name: '산참새', icon: '🐦', time: 'day', rarity: 1, desc: '아침 햇살과 함께 사이트 주변을 종종걸음으로 산책하는 작은 새입니다.' },
    squirrel: { id: 'squirrel', name: '청설모와 다람쥐', icon: '🐿️', time: 'day', rarity: 1, desc: '솔방울과 도토리를 볼 가득 물고 나무 위를 오르내리는 숲의 이웃입니다.' },
    firefly: { id: 'firefly', name: '청정 반딧불이', icon: '✨', time: 'night', rarity: 2, desc: '깨끗한 물가 밤공기 속을 초록빛 별처럼 유영하는 여름밤의 요정입니다.' },
    water_deer: { id: 'water_deer', name: '강변 아기 고라니', icon: '🦌', time: 'dawn_dusk', rarity: 2, desc: '물안개 피는 새벽 강가에 조심스럽게 물을 마시러 내려온 온순한 친구입니다.' },
    otter: { id: 'otter', name: '여울 수달', icon: '🦦', time: 'any', rarity: 3, desc: '1급수 여울에서만 만날 수 있는 반가운 손님입니다. 클린 캠퍼의 박지를 좋아합니다.' },
    owl: { id: 'owl', name: '깊은숲 수리부엉이', icon: '🦉', time: 'night', rarity: 2, desc: '모닥불 타닥거리는 밤, 먼 나뭇가지 위에서 부엉— 하고 낮게 인사합니다.' },
    fox: { id: 'fox', name: '붉은 숲여우', icon: '🦊', time: 'dawn_dusk', rarity: 3, desc: '호기심 어린 눈빛으로 랜턴 불빛을 멀리서 바라보다 조용히 쉬어갑니다.' },
    roe_deer: { id: 'roe_deer', name: '자작나무 노루', icon: '🦌', time: 'day', rarity: 3, desc: '하얀 나무기둥 사이를 우아하게 거니는 숲의 주인입니다.' },
    kingfisher: { id: 'kingfisher', name: '비취빛 물총새', icon: '🐦', time: 'day', rarity: 3, desc: '계곡 바위 위에서 보석처럼 반짝이는 청록색 깃털을 뽐냅니다.' },
    seagull: { id: 'seagull', name: '서해 갈매기', icon: '🕊️', time: 'day', rarity: 1, desc: '해풍을 타고 유유히 해변 하늘을 활공하는 바다의 동반자입니다.' },
    sand_crab: { id: 'sand_crab', name: '모래 달랑게', icon: '🦀', time: 'any', rarity: 2, desc: '파도가 빠진 젖은 모래사장 위를 옆걸음으로 재빠르게 달립니다.' },
    mountain_goat: { id: 'mountain_goat', name: '고원 산양', icon: '🐐', time: 'dawn_dusk', rarity: 4, desc: '구름 능선과 바위 절벽을 지키는 신비롭고 고고한 야생 산양입니다.' },
    white_fox: { id: 'white_fox', name: '대관령 눈여우', icon: '🦊', time: 'night', rarity: 5, desc: '함박눈 내리는 고요한 설산 밤에만 기적처럼 찾아오는 순백의 손님입니다.' }
  };

  // 밤하늘 별자리 12종
  const STARS = [
    { id: 'ursa_major', name: '북두칠성', season: 'all', points: [[0.18,0.28],[0.25,0.25],[0.31,0.29],[0.38,0.33],[0.40,0.42],[0.49,0.44],[0.52,0.34]], desc: '노지 캠퍼에게 언제나 북쪽 하늘의 길잡이가 되어주는 일곱 별입니다.' },
    { id: 'cassiopeia', name: '카시오페이아자리', season: 'all', points: [[0.62,0.20],[0.67,0.28],[0.73,0.23],[0.79,0.31],[0.85,0.24]], desc: '은하수 한가운데서 선명한 W 모양으로 빛나는 밤하늘의 여왕입니다.' },
    { id: 'cygnus', name: '백조자리 (데네브)', season: '여름', points: [[0.48,0.18],[0.50,0.28],[0.52,0.39],[0.41,0.29],[0.60,0.27]], desc: '여름 은하수 강물 위를 날개 펼쳐 날아가는 십자 모양의 별자리입니다.' },
    { id: 'lyra', name: '거문고자리 (직녀성)', season: '여름', points: [[0.33,0.18],[0.36,0.24],[0.40,0.25],[0.38,0.31],[0.34,0.30]], desc: '푸른빛 일등성 베가가 반짝이며 잔잔한 밤하늘의 선율을 들려줍니다.' },
    { id: 'orion', name: '오리온자리', season: '겨울', points: [[0.42,0.20],[0.54,0.22],[0.46,0.34],[0.49,0.34],[0.52,0.34],[0.43,0.47],[0.55,0.46]], desc: '겨울 장작불 위로 가장 당당하고 화려하게 떠오르는 세 개의 삼태성입니다.' },
    { id: 'taurus', name: '황소자리와 플레이아데스', season: '겨울', points: [[0.24,0.34],[0.30,0.38],[0.34,0.42],[0.30,0.45],[0.25,0.49],[0.19,0.24]], desc: '붉은 알데바란과 오밀조밀 모인 좀생이별 성단이 보석처럼 빛납니다.' },
    { id: 'leo', name: '봄의 사자자리', season: '봄', points: [[0.58,0.34],[0.54,0.27],[0.59,0.22],[0.64,0.25],[0.63,0.33],[0.74,0.36],[0.79,0.32]], desc: '따뜻한 봄바람이 불기 시작할 때 동쪽 능선 위로 떠오르는 별자리입니다.' },
    { id: 'virgo', name: '처녀자리 (스피카)', season: '봄', points: [[0.26,0.42],[0.33,0.38],[0.40,0.41],[0.46,0.48],[0.39,0.32],[0.47,0.35]], desc: '봄밤 호수 위에 맑은 진주빛을 드리우는 스피카가 인상적입니다.' },
    { id: 'pegasus', name: '가을의 페가수스 대사각형', season: '가을', points: [[0.38,0.24],[0.54,0.23],[0.55,0.39],[0.39,0.40],[0.31,0.18],[0.62,0.45]], desc: '선선한 단풍철 깊어진 밤하늘 한복판을 넓게 수놓는 사각형 별자리입니다.' },
    { id: 'andromeda', name: '안드로메다 성운길', season: '가을', points: [[0.55,0.39],[0.63,0.35],[0.71,0.31],[0.79,0.26],[0.65,0.28]], desc: '도시 불빛 없는 깊은 노지에서만 육안으로 희미한 은하 빛무리를 볼 수 있습니다.' },
    { id: 'pleiades_shower', name: '은하수 유성우의 밤', season: 'all', special: 'starfall', points: [[0.22,0.19],[0.35,0.15],[0.50,0.14],[0.66,0.17],[0.78,0.22]], desc: '별똥별이 머리 위를 스쳐 지나갈 때 캠퍼의 소원을 담아 기록한 특별한 밤입니다.' },
    { id: 'winter_diamond', name: '설산 겨울 대삼각형', season: '겨울', points: [[0.42,0.20],[0.35,0.48],[0.58,0.44],[0.42,0.20]], desc: '시리도록 맑은 영하의 밤공기 속에서 다이아몬드처럼 투명하게 빛나는 별들입니다.' }
  ];

  // 숙련도 트랙
  const MASTERIES = [
    { id: 'bushcraft', name: '부시크래프트', icon: '🪓', desc: '채집·장작 패기·불 피우기 효율 상승' },
    { id: 'cooking', name: '노지 미식가', icon: '🍳', desc: '요리·드립커피 포만감 및 평온 회복량 상승' },
    { id: 'fishing', name: '강태공의 여유', icon: '🎣', desc: '낚시 입질 속도 및 대물 발견 확률 상승' },
    { id: 'nature', name: '자연 교감', icon: '🦌', desc: '야생동물 방문 및 별자리 발견 확률 상승' },
    { id: 'lnt', name: '클린 캠퍼 (LNT)', icon: '🌱', desc: '흔적 남기지 않기 실천으로 자연 친화도 획득량 상승' }
  ];

  const SEASONS = ['봄', '여름', '가을', '겨울'];

  const WEATHER_INFO = {
    clear: { name: '맑음', icon: '☀️', nightIcon: '🌙', desc: '별과 햇살이 선명한 쾌청한 날씨' },
    breeze: { name: '솔바람', icon: '🍃', nightIcon: '🍃', desc: '나뭇잎이 기분 좋게 사각거리는 산들바람' },
    mist: { name: '물안개', icon: '🌫️', nightIcon: '🌫️', desc: '수면 위로 몽환적인 안개가 피어오르는 날씨' },
    rain: { name: '우중캠핑 (보슬비)', icon: '🌧️', nightIcon: '🌧️', desc: '타프 위로 토독토독 빗방울이 떨어지는 감성 우중' },
    starfall: { name: '은하수 유성우', icon: '🌠', nightIcon: '🌠', desc: '구름 한 점 없이 별똥별이 쏟아지는 밤' },
    snow: { name: '설중캠핑 (함박눈)', icon: '❄️', nightIcon: '❄️', desc: '세상이 고요해질 만큼 포근히 내려앉는 눈' }
  };

  window.NojiData = {
    SPOTS,
    ITEMS,
    GEAR,
    RECIPES,
    NPCS,
    WILDLIFE,
    STARS,
    MASTERIES,
    SEASONS,
    WEATHER_INFO
  };
})();
