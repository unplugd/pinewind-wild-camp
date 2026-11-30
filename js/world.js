// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - World Simulation, Map & State Engine
// ============================================================================
(function () {
  'use strict';

  const SAVE_KEY = 'pinewind_noji_save_v1';
  const WORLD_W = 1800;
  const WORLD_H = 1300;
  const CAMP_CENTER = { x: 880, y: 610 };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  class NojiWorld {
    constructor() {
      this.width = WORLD_W;
      this.height = WORLD_H;
      this.state = this._createDefaultState();

      // 런타임 전용 (저장 불필요 또는 재생성)
      this.trees = [];
      this.rocks = [];
      this.forageNodes = [];
      this.cleanNodes = []; // LNT 정리 대상 (재/낙엽/흔적)
      this.wildlifeEntities = [];
      this.floatingTexts = [];
      this.footprints = [];

      // 액션 상태
      this.fishing = {
        active: false,
        phase: 'idle', // casting | waiting | bite | caught
        bobberX: 0,
        bobberY: 0,
        timer: 0,
        fishId: null
      };

      this.placement = {
        active: false,
        gearId: null,
        x: CAMP_CENTER.x,
        y: CAMP_CENTER.y,
        rot: 0,
        valid: true
      };

      this.chopTask = {
        active: false,
        targetTree: null,
        progress: 0
      };

      this.timers = {
        forageSpawn: 8,
        wildlifeSpawn: 10,
        weatherRoll: 110,
        autoSave: 15,
        aiThink: 1.5,
        serenityTick: 2.0,
        footprint: 0
      };

      this.onNotify = null; // UI 토스트 콜백
      this.onJournal = null; // 일지 갱신 콜백
    }

    _createDefaultState() {
      const ownedGear = {};
      window.NojiData.GEAR.forEach((g) => {
        if (g.defaultOwned) ownedGear[g.id] = 1;
      });

      return {
        version: 1,
        createdAt: Date.now(),
        lastSavedAt: Date.now(),

        // 시간 & 계절 & 날씨
        day: 1,
        seasonIndex: 2, // 가을 노지 감성으로 첫 시작! (봄0, 여름1, 가을2, 겨울3)
        dayInSeason: 1, // 5일마다 계절 변화
        timeOfDay: 17.2, // 황금빛 노을 매직아워 (17시 12분) 시작
        timeSpeed: 1.0, // 0.35(실시간급 느림) | 1.0(잔잔한 기본) | 2.5(빠름)
        weather: 'clear',

        // 현재 노지 스팟
        currentSpotId: 'hongcheon_river',
        unlockedSpots: ['hongcheon_river'],

        // 캠퍼 성장 & 화폐
        level: 1,
        xp: 0,
        serenityPoints: 35, // 평온 포인트 (기어·보급 해금 재화)
        harmony: 5, // 자연 친화도 (LNT & 자연 교감)
        cleanCount: 0,

        // 컨디션 (0 ~ 100, 패널티 없이 버프 중심)
        stats: {
          warmth: 84,
          satiety: 80,
          serenity: 88
        },

        // 숙련도 경험치
        masteryXp: {
          bushcraft: 0,
          cooking: 0,
          fishing: 0,
          nature: 0,
          lnt: 0
        },

        // 인벤토리 (첫 캠핑을 바로 즐길 수 있는 넉넉한 기본 보급)
        inventory: {
          twig: 5,
          firewood: 4,
          pinecone: 2,
          coffee_bean: 3,
          sweet_potato: 2,
          ramen_pack: 2,
          marshmallow: 2,
          pork_belly: 1,
          shiitake: 1
        },

        ownedGear,

        // 스팟별 배치된 장비 레이아웃
        spotLayouts: {
          hongcheon_river: [
            { uid: 'init_tent', gearId: 'alpine_tent', x: 825, y: 555, rot: 0 },
            { uid: 'init_fire', gearId: 'solo_firepit', x: 895, y: 618, rot: 0, fuel: 52, lit: true, flameType: 'warm' },
            { uid: 'init_chair', gearId: 'low_chair', x: 852, y: 614, rot: 0 }
          ]
        },

        // 플레이어 위치 & 상태
        player: {
          x: 865,
          y: 635,
          targetX: null,
          targetY: null,
          facing: 1, // -1 left, 1 right
          pose: 'stand', // stand | walk | sit | sleep | fish | chop | cook
          seatedUid: null,
          holding: 'mug', // none | mug | rod | axe
          autoCozy: false
        },

        // 도감 기록
        compendium: {
          fish: {},
          recipes: {},
          wildlife: {},
          stars: {},
          spotsVisited: { hongcheon_river: true }
        },

        // 감성 캠핑 일지
        journal: [
          {
            day: 1,
            season: '가을',
            spot: '홍천 소나무 자갈강변',
            text: '노을이 내려앉는 홍천 자갈강변에 첫 사이트를 펼쳤다. 솔바람 소리와 모닥불 온기가 마음을 차분하게 적신다.',
            timeStr: '17:12'
          }
        ],

        // 오디오 믹서 저장값
        audioMix: {
          master: 0.75,
          fire: 0.80,
          rain: 0.75,
          wind: 0.55,
          water: 0.60,
          nature: 0.60,
          music: 0.45
        }
      };
    }

    // ========================================================================
    // 저장 / 불러오기 / 오프라인 평온 보상
    // ========================================================================
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const def = this._createDefaultState();
          this.state = Object.assign(def, parsed);
          this.state.stats = Object.assign(def.stats, parsed.stats || {});
          this.state.masteryXp = Object.assign(def.masteryXp, parsed.masteryXp || {});
          this.state.inventory = Object.assign({}, parsed.inventory || def.inventory);
          this.state.ownedGear = Object.assign(def.ownedGear, parsed.ownedGear || {});
          this.state.compendium = Object.assign(def.compendium, parsed.compendium || {});
          this.state.player = Object.assign(def.player, parsed.player || {});
          this.state.player.pose = 'stand';
          this.state.player.targetX = null;
          this.state.player.targetY = null;

          if (parsed.audioMix && window.NojiAudio) {
            Object.assign(window.NojiAudio.userMix, parsed.audioMix);
          }

          // 오프라인 동안 쌓인 잔잔한 평온 포인트 (최대 60포인트)
          const elapsedMin = Math.floor((Date.now() - (parsed.lastSavedAt || Date.now())) / 60000);
          if (elapsedMin >= 3) {
            const bonus = Math.min(60, Math.floor(elapsedMin * 0.8));
            if (bonus > 0) {
              this.state.serenityPoints += bonus;
              setTimeout(() => {
                this.notify(`🌲 자리를 비운 ${elapsedMin}분 동안 고요한 자연의 기운이 쌓였습니다 (+${bonus} 평온 포인트)`);
              }, 900);
            }
          }
        }
      } catch (e) {
        console.warn('세이브 로드 실패, 기본 상태로 시작합니다:', e);
      }

      this.buildSpotWorld(this.state.currentSpotId);
    }

    save() {
      try {
        this.state.lastSavedAt = Date.now();
        if (window.NojiAudio) {
          this.state.audioMix = Object.assign({}, window.NojiAudio.userMix);
        }
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
      } catch (e) {
        console.warn('세이브 저장 실패:', e);
      }
    }

    exportSaveJson() {
      this.save();
      return JSON.stringify(this.state, null, 2);
    }

    importSaveJson(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed.day !== 'number') {
        throw new Error('유효한 솔바람 노지 세이브 파일이 아닙니다.');
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
      this.load();
      this.notify('📂 캠핑 기록을 성공적으로 불러왔습니다.');
    }

    resetSave() {
      localStorage.removeItem(SAVE_KEY);
      this.state = this._createDefaultState();
      this.buildSpotWorld(this.state.currentSpotId);
      this.notify('🌱 새로운 노지캠핑 여정을 시작합니다.');
    }

    // ========================================================================
    // 스팟 지형 & 자연 오브젝트 절차적 생성
    // ========================================================================
    getCurrentSpot() {
      return window.NojiData.SPOTS.find((s) => s.id === this.state.currentSpotId) || window.NojiData.SPOTS[0];
    }

    getPlacedGearList() {
      const id = this.state.currentSpotId;
      if (!this.state.spotLayouts[id]) {
        this.state.spotLayouts[id] = [];
      }
      return this.state.spotLayouts[id];
    }

    // 특정 좌표의 수심/지형 판정 (0 이하 육지, 0 초과 물)
    getWaterFactor(x, y) {
      const spot = this.getCurrentSpot();
      const wt = spot.waterType;

      if (wt === 'river' || wt === 'snowstream') {
        // 남동쪽을 부드럽게 감싸 흐르는 강변
        const shoreY = 795 + Math.sin(x * 0.0042) * 68 + Math.cos(x * 0.009) * 24 - (x - 900) * 0.08;
        return (y - shoreY) / 95;
      }
      if (wt === 'beach') {
        // 남쪽 전체가 완만한 모래해변과 서해 바다
        const shoreY = 825 + Math.sin(x * 0.0035) * 42 + Math.sin(x * 0.011) * 14;
        return (y - shoreY) / 110;
      }
      if (wt === 'valley') {
        // 동쪽 계곡 줄기 + 깊은 소(Pool)
        const streamCenterX = 1220 + Math.sin(y * 0.005) * 95;
        const streamHalfW = 105 + Math.sin(y * 0.009) * 28;
        const dStream = (streamHalfW - Math.abs(x - streamCenterX)) / 65;
        const dPool = (155 - dist(x, y, 1140, 690)) / 75;
        return Math.max(dStream, dPool);
      }
      if (wt === 'pond') {
        // 우측 남단의 고요한 숲속 호수/연못
        const dx = (x - 1165) / 230;
        const dy = (y - 760) / 155;
        const ell = 1.0 - Math.sqrt(dx * dx + dy * dy) + Math.sin(x * 0.01 + y * 0.01) * 0.06;
        return ell * 1.6;
      }
      return -1;
    }

    getTerrainType(x, y) {
      const wf = this.getWaterFactor(x, y);
      const spot = this.getCurrentSpot();
      if (wf > 0.42) return 'water_deep';
      if (wf > 0.0) return 'water_shallow';
      if (spot.waterType === 'beach') {
        if (wf > -0.95) return 'sand';
      } else {
        if (wf > -0.36) return 'pebble';
        if (wf > -0.58) return 'sand';
      }
      // 캠프 중심부 자연스러운 흙/자갈 박지 느낌
      if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 135) return 'dirt';
      return 'grass';
    }

    isWalkable(x, y) {
      if (x < 70 || x > this.width - 70 || y < 80 || y > this.height - 70) return false;
      const wf = this.getWaterFactor(x, y);
      // 얕은 물가(발목 수심 0.14)까지는 해루질/낚시를 위해 걸어 들어갈 수 있음!
      if (wf > 0.14) return false;
      for (let i = 0; i < this.rocks.length; i++) {
        const r = this.rocks[i];
        if (dist(x, y, r.x, r.y) < r.r * 0.72) return false;
      }
      return true;
    }

    buildSpotWorld(spotId) {
      const spot = window.NojiData.SPOTS.find((s) => s.id === spotId) || window.NojiData.SPOTS[0];
      const rng = mulberry32(spot.seed);

      this.trees = [];
      this.rocks = [];
      this.forageNodes = [];
      this.cleanNodes = [];
      this.wildlifeEntities = [];
      this.footprints = [];
      this.cancelFishing();

      // 1) 나무 숲 생성 (캠프 중앙 박지와 물속은 비워둠)
      const treeCount = spot.waterType === 'beach' ? 68 : 115;
      for (let i = 0; i < treeCount * 3 && this.trees.length < treeCount; i++) {
        const tx = 90 + rng() * (this.width - 180);
        const ty = 95 + rng() * (this.height - 190);
        const wf = this.getWaterFactor(tx, ty);

        if (wf > -0.28) continue; // 물가 바로 위는 시야 확보
        if (spot.waterType === 'beach' && wf > -0.92) continue; // 해변 백사장 위는 비워둠
        if (dist(tx, ty, CAMP_CENTER.x, CAMP_CENTER.y) < 195) continue; // 메인 박지 공터 확보

        let tooClose = false;
        for (const t of this.trees) {
          if (dist(tx, ty, t.x, t.y) < 62) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const tType = spot.treeTypes[Math.floor(rng() * spot.treeTypes.length)];
        this.trees.push({
          id: 'tree_' + i,
          type: tType,
          x: tx,
          y: ty,
          scale: 0.82 + rng() * 0.44,
          swayPhase: rng() * Math.PI * 2,
          woodLeft: 3
        });
      }

      // 2) 자연 바위 & 이끼석 생성
      const rockCount = spot.waterType === 'valley' ? 38 : 22;
      for (let i = 0; i < rockCount * 3 && this.rocks.length < rockCount; i++) {
        const rx = 100 + rng() * (this.width - 200);
        const ry = 110 + rng() * (this.height - 200);
        const wf = this.getWaterFactor(rx, ry);
        if (wf > 0.35) continue;
        if (dist(rx, ry, CAMP_CENTER.x, CAMP_CENTER.y) < 175) continue;

        this.rocks.push({
          x: rx,
          y: ry,
          r: 16 + rng() * 18,
          mossy: spot.waterType === 'valley' || spot.id === 'inje_birch',
          snowy: spot.id === 'daegwallyeong_snow'
        });
      }

      // 3) 초기 채집물 스폰
      for (let i = 0; i < 20; i++) {
        this._spawnForageNode();
      }

      // 4) 초기 야생동물 2~3마리 스폰
      for (let i = 0; i < 3; i++) {
        this._spawnWildlife();
      }

      // 플레이어가 물속에 있지 않도록 안전 보정
      if (!this.isWalkable(this.state.player.x, this.state.player.y)) {
        this.state.player.x = CAMP_CENTER.x;
        this.state.player.y = CAMP_CENTER.y + 20;
      }
    }

    _spawnForageNode() {
      if (this.forageNodes.length >= 26) return;
      const spot = this.getCurrentSpot();
      const pool = spot.foragePool;
      const itemId = pool[Math.floor(Math.random() * pool.length)];

      for (let tries = 0; tries < 25; tries++) {
        const x = 120 + Math.random() * (this.width - 240);
        const y = 130 + Math.random() * (this.height - 240);
        const wf = this.getWaterFactor(x, y);

        // 조개나 유목은 물가 근처에 스폰!
        if (itemId === 'clam' || itemId === 'driftwood') {
          if (wf < -0.55 || wf > 0.1) continue;
        } else {
          if (wf > -0.15) continue;
        }
        if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 110) continue;

        this.forageNodes.push({
          uid: 'forage_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          itemId,
          x,
          y,
          bob: Math.random() * Math.PI * 2
        });
        return;
      }
    }

    _spawnWildlife() {
      if (this.wildlifeEntities.length >= 5) return;
      const spot = this.getCurrentSpot();
      const isNight = this.isNightTime();
      const isDawnDusk = (this.state.timeOfDay >= 5 && this.state.timeOfDay <= 8) ||
        (this.state.timeOfDay >= 17 && this.state.timeOfDay <= 20);

      // 시간대 및 클린 캠핑 자연친화도에 맞는 동물 필터링
      const candidates = spot.wildlifePool.filter((wid) => {
        const w = window.NojiData.WILDLIFE[wid];
        if (!w) return false;
        if (w.time === 'night' && !isNight) return false;
        if (w.time === 'day' && isNight) return false;
        if (w.time === 'dawn_dusk' && !isDawnDusk && Math.random() < 0.65) return false;
        // 쓰레기/재가 방치되어 있으면 희귀 동물 방문 감소
        if (w.rarity >= 3 && this.cleanNodes.length > 2) return false;
        return true;
      });

      if (!candidates.length) return;
      const wid = candidates[Math.floor(Math.random() * candidates.length)];
      const info = window.NojiData.WILDLIFE[wid];

      for (let tries = 0; tries < 20; tries++) {
        const x = 160 + Math.random() * (this.width - 320);
        const y = 160 + Math.random() * (this.height - 320);
        const wf = this.getWaterFactor(x, y);
        if (wid === 'otter' || wid === 'sand_crab' || wid === 'kingfisher') {
          if (wf < -0.45 || wf > 0.12) continue;
        } else if (wf > -0.05) {
          continue;
        }
        if (dist(x, y, this.state.player.x, this.state.player.y) < 150) continue;

        this.wildlifeEntities.push({
          uid: 'wild_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          id: wid,
          x,
          y,
          vx: 0,
          vy: 0,
          facing: Math.random() < 0.5 ? -1 : 1,
          life: 45 + Math.random() * 55,
          moveTimer: 1 + Math.random() * 3,
          observed: Boolean(this.state.compendium.wildlife[wid]),
          hop: 0
        });

        if (!this.state.compendium.wildlife[wid] && info.rarity >= 3) {
          this.notify(`🦌 박지 근처에 희귀한 손님 [${info.name}]이(가) 조용히 찾아왔습니다! 클릭하여 관찰해보세요.`);
        }
        return;
      }
    }

    // ========================================================================
    // 메인 시뮬레이션 업데이트 루프
    // ========================================================================
    update(dt) {
      const s = this.state;

      // 1) 시간 및 계절 진행 (기본 1.0 배속에서 현실 1초 = 게임 약 2.4분 -> 하루 10분으로 아주 잔잔함!)
      const hoursDelta = (dt * 0.04) * s.timeSpeed;
      const prevHour = Math.floor(s.timeOfDay);
      s.timeOfDay += hoursDelta;

      if (s.timeOfDay >= 24) {
        s.timeOfDay -= 24;
        s.day += 1;
        s.dayInSeason += 1;
        if (s.dayInSeason > 5) {
          s.dayInSeason = 1;
          s.seasonIndex = (s.seasonIndex + 1) % 4;
          const seasonName = this.getSeasonName();
          this.addJournal(`계절이 바뀌어 노지에 [${seasonName}]의 기운이 찾아왔다.`);
          this.notify(`🍂 계절 변화: 이제 노지에 [${seasonName}]이 찾아왔습니다!`);
        }
        this._rollWeather();
      }

      // 새벽 6시 아침 맞이 알림
      if (prevHour === 5 && Math.floor(s.timeOfDay) === 6) {
        this.notify(`🌅 ${s.day}일차 상쾌한 노지의 아침이 밝았습니다.`);
      }

      // 2) 화로대 & 난로 연소 시뮬레이션
      const gearList = this.getPlacedGearList();
      let activeFireHeat = 0;
      let maxFireNormalized = 0;

      gearList.forEach((placed) => {
        const gInfo = this.getGearInfo(placed.gearId);
        if (!gInfo || gInfo.category !== 'fire' || !placed.lit) return;

        const protectedRain = gInfo.rainProofSelf || this.isCoveredByTarp(placed.x, placed.y);
        const hasWindscreen = this._hasNearbyGear(placed.x, placed.y, 'windscreen', 95);

        let burnRate = 0.42 * (gInfo.fuelEfficiency ? 1 / gInfo.fuelEfficiency : 1);
        if (hasWindscreen) burnRate *= 0.72;
        if ((s.weather === 'rain' || s.weather === 'snow') && !protectedRain) {
          burnRate *= 2.6;
        }

        placed.fuel = Math.max(0, (placed.fuel || 0) - burnRate * dt);
        if (placed.fuel <= 0) {
          placed.lit = false;
          this.addItem('charcoal', 1);
          // 간혹 정리할 숯재 흔적 생성 (LNT 컨텐츠)
          if (this.cleanNodes.length < 3 && Math.random() < 0.55) {
            this.cleanNodes.push({
              uid: 'clean_' + Date.now(),
              name: '식은 숯재 흔적',
              x: placed.x + (Math.random() * 34 - 17),
              y: placed.y + 18 + Math.random() * 14
            });
          }
          this.notify('🔥 화로의 장작이 다 타올라 참숯 잔불이 남았습니다.');
        } else {
          const d = dist(s.player.x, s.player.y, placed.x, placed.y);
          const norm = clamp(placed.fuel / 100, 0.15, 1.0);
          if (norm > maxFireNormalized) maxFireNormalized = norm;
          if (d < 190) {
            activeFireHeat += (gInfo.warmthAura || 28) * (1 - d / 210) * (0.5 + norm * 0.5);
          }
        }
      });

      // 3) 플레이어 이동 & 액션 처리
      this._updatePlayer(dt);
      this._updateFishing(dt);
      this._updateChopTask(dt);
      this._updateWildlife(dt);

      // 4) 컨디션 완만한 변화 & 불멍 평온 포인트 획득
      const envTemp = this.getAmbientTemperature();
      const underCover = this.isCoveredByTarp(s.player.x, s.player.y);
      const inShelter = s.player.pose === 'sleep';

      let targetWarmth = clamp(50 + (envTemp - 8) * 1.8 + activeFireHeat + (underCover ? 8 : 0) + (inShelter ? 28 : 0), 22, 100);
      if (s.weather === 'rain' && !underCover && !inShelter) targetWarmth -= 14;
      if (s.weather === 'snow' && !underCover && !inShelter) targetWarmth -= 20;

      s.stats.warmth += (targetWarmth - s.stats.warmth) * dt * 0.06;
      s.stats.satiety = clamp(s.stats.satiety - dt * 0.085, 15, 100);

      // 불멍/휴식 시 평온도 상승
      const comfortAura = this._calculateSiteComfort();
      const serenityTarget = clamp(58 + comfortAura * 0.45 + (activeFireHeat > 8 ? 18 : 0) - this.cleanNodes.length * 6, 30, 100);
      s.stats.serenity += (serenityTarget - s.stats.serenity) * dt * 0.08;

      // 주기적인 평온 포인트 적립 (불멍 & 우중캠핑 타프 시너지!)
      this.timers.serenityTick -= dt;
      if (this.timers.serenityTick <= 0) {
        this.timers.serenityTick = 4.0;
        if (activeFireHeat > 5 || s.player.pose === 'sit' || s.player.pose === 'sleep') {
          let gain = 1;
          if (s.player.pose === 'sit' && activeFireHeat > 10) gain += 1; // 의자에 앉아 불멍 보너스!
          if ((s.weather === 'rain' || s.weather === 'snow') && underCover && activeFireHeat > 8) {
            gain += 1; // 우중/설중 타프 불멍 로망 보너스!
          }
          if (this.isCozyFlow()) gain += 1;
          s.serenityPoints += gain;
          this.gainXp(2);
        }
      }

      // 5) 스폰 및 날씨 타이머
      this.timers.forageSpawn -= dt;
      if (this.timers.forageSpawn <= 0) {
        this.timers.forageSpawn = 11 + Math.random() * 7;
        this._spawnForageNode();
      }

      this.timers.wildlifeSpawn -= dt;
      if (this.timers.wildlifeSpawn <= 0) {
        this.timers.wildlifeSpawn = 14 + Math.random() * 10;
        this._spawnWildlife();
      }

      this.timers.weatherRoll -= dt;
      if (this.timers.weatherRoll <= 0) {
        this.timers.weatherRoll = 125 + Math.random() * 60;
        this._rollWeather();
      }

      this.timers.autoSave -= dt;
      if (this.timers.autoSave <= 0) {
        this.timers.autoSave = 20;
        this.save();
      }

      // 발자국 수명 업데이트
      for (let i = this.footprints.length - 1; i >= 0; i--) {
        this.footprints[i].alpha -= dt * 0.09;
        if (this.footprints[i].alpha <= 0) this.footprints.splice(i, 1);
      }

      // 플로팅 텍스트 업데이트
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= dt * 22;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      // 오디오 엔진에 실시간 환경 전달
      if (window.NojiAudio) {
        const spot = this.getCurrentSpot();
        const waterNear = clamp(1.0 - Math.abs(this.getWaterFactor(s.player.x, s.player.y)) * 0.65, 0.15, 1.0);
        window.NojiAudio.update(dt, {
          fire: maxFireNormalized,
          rain: s.weather === 'rain' ? 0.95 : 0,
          underTarp: underCover || inShelter ? 1.0 : 0.0,
          wind: s.weather === 'breeze' ? 0.85 : (spot.id === 'gangneung_ridge' ? 0.6 : 0.3),
          water: waterNear,
          isBeach: spot.waterType === 'beach',
          isNight: this.isNightTime(),
          snow: s.weather === 'snow' || spot.id === 'daegwallyeong_snow' ? 0.8 : 0
        });
      }
    }

    _updatePlayer(dt) {
      const p = this.state.player;
      const keys = window.NojiInput ? window.NojiInput.keys : {};

      let mx = 0;
      let my = 0;
      if (keys.KeyW || keys.ArrowUp) my -= 1;
      if (keys.KeyS || keys.ArrowDown) my += 1;
      if (keys.KeyA || keys.ArrowLeft) mx -= 1;
      if (keys.KeyD || keys.ArrowRight) mx += 1;

      if (window.NojiInput && (window.NojiInput.joyX || window.NojiInput.joyY)) {
        mx += window.NojiInput.joyX;
        my += window.NojiInput.joyY;
      }

      const speed = 138;

      if (Math.hypot(mx, my) > 0.05) {
        // 수동 이동 시 앉기/수면/낚시 해제
        p.targetX = null;
        p.targetY = null;
        if (p.pose === 'sit' || p.pose === 'sleep') {
          p.pose = 'stand';
          p.seatedUid = null;
        }
        if (this.fishing.active) this.cancelFishing();
        if (this.chopTask.active) this.chopTask.active = false;

        const len = Math.hypot(mx, my);
        const nx = p.x + (mx / len) * speed * dt;
        const ny = p.y + (my / len) * speed * dt;
        this._tryMovePlayer(nx, ny, mx);
      } else if (p.targetX !== null && p.targetY !== null) {
        const d = dist(p.x, p.y, p.targetX, p.targetY);
        if (d < 8) {
          p.targetX = null;
          p.targetY = null;
          if (p.pose === 'walk') p.pose = 'stand';
          if (this._pendingArriveCallback) {
            const cb = this._pendingArriveCallback;
            this._pendingArriveCallback = null;
            cb();
          }
        } else {
          const dx = (p.targetX - p.x) / d;
          const dy = (p.targetY - p.y) / d;
          const moved = this._tryMovePlayer(p.x + dx * speed * dt, p.y + dy * speed * dt, dx);
          if (!moved) {
            p.targetX = null;
            p.targetY = null;
            p.pose = 'stand';
            this._pendingArriveCallback = null;
          }
        }
      } else {
        if (p.pose === 'walk') p.pose = 'stand';
        if (p.autoCozy) {
          this._updateAutoCozyAI(dt);
        }
      }

      // 모래/눈밭 발자국 생성
      if (p.pose === 'walk') {
        this.timers.footprint -= dt;
        if (this.timers.footprint <= 0) {
          this.timers.footprint = 0.24;
          const tType = this.getTerrainType(p.x, p.y);
          if (tType === 'sand' || tType === 'pebble' || this.getCurrentSpot().id === 'daegwallyeong_snow') {
            this.footprints.push({ x: p.x, y: p.y + 10, alpha: 0.55 });
          }
        }
      }
    }

    _tryMovePlayer(nx, ny, dirX) {
      const p = this.state.player;
      if (dirX < -0.05) p.facing = -1;
      if (dirX > 0.05) p.facing = 1;

      if (this.isWalkable(nx, ny)) {
        p.x = nx;
        p.y = ny;
        p.pose = 'walk';
        return true;
      }
      if (this.isWalkable(nx, p.y)) {
        p.x = nx;
        p.pose = 'walk';
        return true;
      }
      if (this.isWalkable(p.x, ny)) {
        p.y = ny;
        p.pose = 'walk';
        return true;
      }
      return false;
    }

    // ========================================================================
    // 자동 유유자적 모드 (Auto-Cozy AI: 켜두기만 해도 알아서 힐링 야영!)
    // ========================================================================
    _updateAutoCozyAI(dt) {
      if (this.fishing.active || this.chopTask.active || this.placement.active) return;
      this.timers.aiThink -= dt;
      if (this.timers.aiThink > 0) return;
      this.timers.aiThink = 3.2 + Math.random() * 2.5;

      const s = this.state;
      const p = s.player;
      const gearList = this.getPlacedGearList();

      // 1) 정리할 흔적(LNT)이 있으면 먼저 깔끔하게 정리
      if (this.cleanNodes.length > 0) {
        const cn = this.cleanNodes[0];
        this.movePlayerTo(cn.x, cn.y, () => this.cleanSiteNode(cn.uid));
        return;
      }

      // 2) 화로가 꺼져 있거나 연료가 부족하면 불 지피기 / 잔가지 채집
      const firepit = gearList.find((g) => this.getGearInfo(g.gearId)?.category === 'fire');
      if (firepit && (!firepit.lit || (firepit.fuel || 0) < 35)) {
        const hasFuel = this.getBestFuelInInventory();
        if (hasFuel) {
          this.movePlayerTo(firepit.x - 24, firepit.y + 8, () => {
            this.tendFire(firepit.uid);
          });
          return;
        } else if (this.forageNodes.length > 0) {
          const fuelNode = this.forageNodes.find((n) => ['twig', 'pinecone', 'driftwood', 'birch_bark'].includes(n.itemId)) || this.forageNodes[0];
          this.movePlayerTo(fuelNode.x, fuelNode.y, () => this.collectForage(fuelNode.uid));
          return;
        }
      }

      // 3) 출출하고 불이 켜져 있으면 간단한 간식/커피 내리기
      if (s.stats.satiety < 58 && firepit && firepit.lit) {
        const cookable = window.NojiData.RECIPES.find((r) => this.canCookRecipe(r.id));
        if (cookable) {
          this.movePlayerTo(firepit.x - 26, firepit.y + 10, () => {
            this.cookRecipe(cookable.id);
          });
          return;
        }
      }

      // 4) 가끔 주변 채집 또는 릴렉스 체어에 앉아 커피 마시며 불멍
      const chair = gearList.find((g) => ['low_chair', 'hammock'].includes(g.gearId));
      if (p.pose !== 'sit' && chair && Math.random() < 0.68) {
        this.movePlayerTo(chair.x, chair.y + 4, () => {
          this.sitOnGear(chair.uid);
        });
      } else if (p.pose === 'sit' && Math.random() < 0.22 && this.forageNodes.length > 0) {
        p.pose = 'stand';
        p.seatedUid = null;
        const nearNode = this.forageNodes[Math.floor(Math.random() * this.forageNodes.length)];
        this.movePlayerTo(nearNode.x, nearNode.y, () => this.collectForage(nearNode.uid));
      }
    }

    movePlayerTo(tx, ty, onArrive) {
      const p = this.state.player;
      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
      }
      if (this.fishing.active) this.cancelFishing();
      p.targetX = clamp(tx, 80, this.width - 80);
      p.targetY = clamp(ty, 90, this.height - 80);
      this._pendingArriveCallback = onArrive || null;
    }

    // ========================================================================
    // 핵심 캠핑 액티비티 (채집, 장작 패기, 불 피우기, 요리, 낚시, 별관측, LNT)
    // ========================================================================
    interactNearest() {
      const p = this.state.player;

      // 낚시 중 입질 상태면 즉시 챔질!
      if (this.fishing.active) {
        if (this.fishing.phase === 'bite') {
          this.reelInFish();
        } else {
          this.cancelFishing();
          this.notify('🎣 낚싯대를 거두었습니다.');
        }
        return;
      }

      // 앉아 있거나 텐트 안이면 일어나기
      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
        return;
      }

      // 1) 근처 LNT 흔적 정리
      const nearClean = this.cleanNodes.find((c) => dist(p.x, p.y, c.x, c.y) < 58);
      if (nearClean) {
        this.cleanSiteNode(nearClean.uid);
        return;
      }

      // 2) 근처 야생동물 관찰
      const nearWild = this.wildlifeEntities.find((w) => dist(p.x, p.y, w.x, w.y) < 85);
      if (nearWild) {
        this.observeWildlife(nearWild.uid);
        return;
      }

      // 3) 근처 채집물 줍기
      const nearForage = this.forageNodes.find((f) => dist(p.x, p.y, f.x, f.y) < 58);
      if (nearForage) {
        this.collectForage(nearForage.uid);
        return;
      }

      // 4) 근처 배치 기어 상호작용 (화로, 의자, 텐트, 망원경)
      const gearList = this.getPlacedGearList();
      let closestGear = null;
      let minGD = 68;
      gearList.forEach((g) => {
        const d = dist(p.x, p.y, g.x, g.y);
        if (d < minGD) {
          minGD = d;
          closestGear = g;
        }
      });

      if (closestGear) {
        this.interactPlacedGear(closestGear.uid);
        return;
      }

      // 5) 물가 근처면 노지 낚시 시작!
      if (this.canFishAt(p.x, p.y)) {
        this.startFishing();
        return;
      }

      // 6) 근처 나무에서 장작/통나무 얻기
      const nearTree = this.trees.find((t) => dist(p.x, p.y, t.x, t.y) < 68);
      if (nearTree) {
        this.startChopTree(nearTree);
        return;
      }

      this.notify('🌿 주변의 채집물, 나무, 화로대, 물가를 클릭하거나 다가가 [Space]를 눌러보세요.');
    }

    collectForage(uid) {
      const idx = this.forageNodes.findIndex((f) => f.uid === uid);
      if (idx === -1) return;
      const node = this.forageNodes[idx];
      this.forageNodes.splice(idx, 1);

      const hasKnife = Boolean(this.state.ownedGear.bush_knife);
      const bushLv = this.getMasteryLevel('bushcraft');
      let qty = 1;
      if ((hasKnife || bushLv >= 2) && Math.random() < 0.45) qty += 1;

      this.addItem(node.itemId, qty);
      const itemInfo = window.NojiData.ITEMS[node.itemId];
      this.gainMastery('bushcraft', 8);
      this.gainXp(6);
      window.NojiAudio.playSfx('pickup');
      this.spawnFloatingText(node.x, node.y - 14, `${itemInfo.icon} ${itemInfo.name} +${qty}`, '#f3e5ab');
    }

    startChopTree(tree) {
      if (this.chopTask.active) return;
      this.chopTask.active = true;
      this.chopTask.targetTree = tree;
      this.chopTask.progress = 0;
      this.state.player.pose = 'chop';
      this.state.player.facing = tree.x >= this.state.player.x ? 1 : -1;
      window.NojiAudio.playSfx('chop');
    }

    _updateChopTask(dt) {
      if (!this.chopTask.active) return;
      const hasProAxe = Boolean(this.state.ownedGear.hultafors_axe);
      const speed = hasProAxe ? 1.15 : 0.75;
      const prevStep = Math.floor(this.chopTask.progress * 3);
      this.chopTask.progress += dt * speed;
      const newStep = Math.floor(this.chopTask.progress * 3);

      if (newStep > prevStep && this.chopTask.progress < 1) {
        window.NojiAudio.playSfx('chop');
      }

      if (this.chopTask.progress >= 1) {
        const tree = this.chopTask.targetTree;
        this.chopTask.active = false;
        this.state.player.pose = 'stand';
        window.NojiAudio.playSfx('chop');

        const isBirch = tree && tree.type === 'birch';
        const logId = isBirch ? 'birch_log' : 'oak_log';
        const qty = hasProAxe ? 2 : 1;
        this.addItem(logId, qty);
        if (isBirch && Math.random() < 0.5) {
          this.addItem('birch_bark', 1);
        }
        this.gainMastery('bushcraft', 14);
        this.gainXp(10);
        const item = window.NojiData.ITEMS[logId];
        this.spawnFloatingText(this.state.player.x, this.state.player.y - 28, `🪓 ${item.name} +${qty}`, '#ffd280');
      }
    }

    // 통나무를 패서 장작 만들기 & 페더스틱 깎기 (부시크래프트 제작)
    splitLogsToFirewood(logType) {
      if ((this.state.inventory[logType] || 0) < 1) {
        this.notify('🪵 팰 수 있는 통나무가 없습니다. 숲의 나무에서 통나무를 먼저 구해보세요!');
        return false;
      }
      this.useItem(logType, 1);
      const outId = logType === 'birch_log' ? 'birch_firewood' : 'firewood';
      const hasProAxe = Boolean(this.state.ownedGear.hultafors_axe);
      const count = hasProAxe ? 3 : 2;
      this.addItem(outId, count);
      this.gainMastery('bushcraft', 12);
      this.gainXp(9);
      window.NojiAudio.playSfx('chop');
      const outInfo = window.NojiData.ITEMS[outId];
      this.spawnFloatingText(this.state.player.x, this.state.player.y - 26, `🪓 ${outInfo.name} +${count}`, '#ffb76b');
      this.notify(`🪓 통나무를 경쾌하게 쪼개어 [${outInfo.name} ${count}개]를 만들었습니다!`);
      return true;
    }

    carveFeatherstick() {
      if (!this.state.ownedGear.bush_knife) {
        this.notify('🗡️ 페더스틱을 깎으려면 [풀탱 부시크래프트 나이프]가 필요합니다.');
        return false;
      }
      const src = (this.state.inventory.firewood || 0) > 0 ? 'firewood' : ((this.state.inventory.birch_firewood || 0) > 0 ? 'birch_firewood' : null);
      if (!src) {
        this.notify('🪵 깎을 장작이 부족합니다.');
        return false;
      }
      this.useItem(src, 1);
      this.addItem('featherstick', 2);
      this.gainMastery('bushcraft', 15);
      this.gainXp(10);
      window.NojiAudio.playSfx('pickup');
      this.notify('🪶 장작 결을 따라 얇고 고운 [페더스틱 2개]를 깎았습니다! 비 오는 날에도 단번에 불이 붙습니다.');
      return true;
    }

    getBestFuelInInventory() {
      const order = ['firewood', 'birch_firewood', 'driftwood', 'charcoal', 'featherstick', 'birch_bark', 'pinecone', 'twig'];
      return order.find((id) => (this.state.inventory[id] || 0) > 0) || null;
    }

    tendFire(uid, specificFuelId) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const gInfo = this.getGearInfo(placed.gearId);
      if (!gInfo || gInfo.category !== 'fire') return;

      const fuelId = specificFuelId || this.getBestFuelInInventory();
      if (!fuelId || (this.state.inventory[fuelId] || 0) <= 0) {
        this.notify('🪵 화로에 넣을 장작이나 잔가지가 없습니다! 주변 숲에서 나뭇가지를 주워보세요.');
        return;
      }

      const item = window.NojiData.ITEMS[fuelId];
      this.useItem(fuelId, 1);

      const wasLit = Boolean(placed.lit);
      placed.lit = true;
      placed.fuel = clamp((placed.fuel || 0) + (item.fuelValue || 20), 0, 100);
      if (item.flameType) {
        placed.flameType = item.flameType;
      } else if (!placed.flameType) {
        placed.flameType = 'warm';
      }

      this.gainMastery('bushcraft', 9);
      this.gainXp(8);

      if (!wasLit) {
        window.NojiAudio.playSfx('spark');
        setTimeout(() => window.NojiAudio.playSfx('fireLight'), 120);
        this.spawnFloatingText(placed.x, placed.y - 26, '🔥 파이어스틸 착화 성공!', '#ff9d5c');
        this.notify(`🔥 파이어스틸 불꽃으로 [${gInfo.name}]에 따뜻한 불을 지폈습니다!`);
      } else {
        window.NojiAudio.playSfx('fireLight');
        this.spawnFloatingText(placed.x, placed.y - 26, `🔥 ${item.name} 투입 (${Math.round(placed.fuel)}%)`, '#ffc278');
      }
    }

    interactPlacedGear(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const gInfo = this.getGearInfo(placed.gearId);
      if (!gInfo) return;

      if (gInfo.category === 'fire') {
        this.tendFire(uid);
      } else if (gInfo.id === 'low_chair' || gInfo.id === 'hammock') {
        this.sitOnGear(uid);
      } else if (gInfo.category === 'shelter') {
        this.restInShelter(uid);
      } else if (gInfo.id === 'telescope') {
        if (window.NojiUI) window.NojiUI.openStargazingModal();
      } else if (gInfo.id === 'wood_table') {
        if (window.NojiUI) window.NojiUI.openModal('cook');
      } else {
        this.notify(`${gInfo.icon} [${gInfo.name}]이(가) 박지를 든든하게 지켜주고 있습니다.`);
      }
    }

    sitOnGear(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const p = this.state.player;
      p.x = placed.x;
      p.y = placed.y + 3;
      p.pose = 'sit';
      p.holding = 'mug';
      p.seatedUid = uid;
      window.NojiAudio.playSfx('place');
      this.spawnFloatingText(p.x, p.y - 32, '☕ 불멍 휴식 중...', '#ffe3a3');
    }

    restInShelter(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const p = this.state.player;
      p.x = placed.x;
      p.y = placed.y + 8;
      p.pose = 'sleep';
      p.seatedUid = uid;
      window.NojiAudio.playSfx('place');

      // 밤 시간대에 텐트에 들어가면 아늑하게 휴식하며 온기 회복 (원하면 UI에서 아침 맞이 가능)
      this.state.stats.warmth = clamp(this.state.stats.warmth + 18, 0, 100);
      this.state.stats.serenity = clamp(this.state.stats.serenity + 12, 0, 100);
      this.spawnFloatingText(p.x, p.y - 36, '⛺ 텐트 속 포근한 휴식', '#ffd996');
      this.notify('⛺ 텐트 안 침낭 속에 누워 풀벌레와 바람 소리를 듣습니다. (이동 키를 누르면 밖으로 나옵니다)');
    }

    sleepUntilMorning() {
      const s = this.state;
      s.day += s.timeOfDay > 6.5 ? 1 : 0;
      s.timeOfDay = 6.3;
      s.stats.warmth = 95;
      s.stats.serenity = 96;
      s.player.pose = 'stand';
      this._rollWeather();
      this.addJournal(`${s.day}일차 새벽, 텐트 지퍼를 열자 맑은 아침 공기와 새소리가 반겨주었다.`);
      window.NojiAudio.playSfx('discover');
      this.notify(`🌅 포근하게 숙면하고 ${s.day}일차 상쾌한 새벽 6시 18분에 눈을 떴습니다!`);
    }

    // ========================================================================
    // 캠핑 요리 & 핸드드립 커피
    // ========================================================================
    hasLitFire() {
      return this.getPlacedGearList().some((g) => {
        const info = this.getGearInfo(g.gearId);
        return info && info.category === 'fire' && g.lit && (g.fuel || 0) > 2;
      });
    }

    canCookRecipe(recipeId) {
      const r = window.NojiData.RECIPES.find((x) => x.id === recipeId);
      if (!r) return false;
      if (r.needFire && !this.hasLitFire()) return false;

      if (r.anyFish) {
        return r.anyFish.some((fid) => (this.state.inventory[fid] || 0) >= 1);
      }
      if (r.ingredients) {
        const mainOk = Object.entries(r.ingredients).every(([k, cnt]) => (this.state.inventory[k] || 0) >= cnt);
        if (mainOk) return true;
      }
      if (r.altIngredients) {
        return Object.entries(r.altIngredients).every(([k, cnt]) => (this.state.inventory[k] || 0) >= cnt);
      }
      return false;
    }

    cookRecipe(recipeId) {
      const r = window.NojiData.RECIPES.find((x) => x.id === recipeId);
      if (!r) return false;
      if (r.needFire && !this.hasLitFire()) {
        this.notify('🔥 먼저 화로대나 화목난로에 불을 피워주세요!');
        return false;
      }
      if (!this.canCookRecipe(recipeId)) {
        this.notify('🥕 요리에 필요한 식재료가 부족합니다.');
        return false;
      }

      // 재료 차감
      if (r.anyFish) {
        const fid = r.anyFish.find((id) => (this.state.inventory[id] || 0) >= 1);
        this.useItem(fid, 1);
      } else if (r.ingredients && Object.entries(r.ingredients).every(([k, cnt]) => (this.state.inventory[k] || 0) >= cnt)) {
        Object.entries(r.ingredients).forEach(([k, cnt]) => this.useItem(k, cnt));
      } else if (r.altIngredients) {
        Object.entries(r.altIngredients).forEach(([k, cnt]) => this.useItem(k, cnt));
      }

      const hasGriddle = Boolean(this.state.ownedGear.cast_griddle);
      const hasTable = this.getPlacedGearList().some((g) => g.gearId === 'wood_table');
      const cookLv = this.getMasteryLevel('cooking');
      let mult = 1 + (hasGriddle ? 0.25 : 0) + (hasTable ? 0.15 : 0) + (cookLv - 1) * 0.08;
      if (r.rainBonus && (this.state.weather === 'rain' || this.state.weather === 'snow')) {
        mult *= r.rainBonus;
      }

      const wGain = Math.round(r.warmth * mult);
      const satGain = Math.round(r.satiety * mult);
      const serGain = Math.round(r.serenity * mult);

      this.state.stats.warmth = clamp(this.state.stats.warmth + wGain, 0, 100);
      this.state.stats.satiety = clamp(this.state.stats.satiety + satGain, 0, 100);
      this.state.stats.serenity = clamp(this.state.stats.serenity + serGain, 0, 100);

      const isFirst = !this.state.compendium.recipes[r.id];
      this.state.compendium.recipes[r.id] = (this.state.compendium.recipes[r.id] || 0) + 1;

      const pts = isFirst ? 12 : 5;
      this.state.serenityPoints += pts;
      this.gainMastery('cooking', 18);
      this.gainXp(r.xp + (isFirst ? 15 : 0));

      window.NojiAudio.playSfx('cook');
      this.spawnFloatingText(
        this.state.player.x,
        this.state.player.y - 34,
        `${r.icon} ${r.name} 완성! (+${pts} 평온)`,
        '#ffe099'
      );

      if (isFirst) {
        this.addJournal(`모닥불 위에서 처음으로 [${r.name}]을(를) 만들어 맛보았다. 잊지 못할 노지의 맛이다.`);
        this.notify(`🍳 첫 요리 도감 등록! [${r.name}] 완성 (+${pts} 평온 포인트)`);
      } else {
        this.notify(`${r.icon} 따뜻한 [${r.name}]을(를) 즐겼습니다! (포만감 +${satGain}, 온기 +${wGain})`);
      }

      // 간혹 정리할 빈 봉지/설거지 흔적 발생 -> 클린 캠핑 유도
      if (this.cleanNodes.length < 3 && Math.random() < 0.35) {
        this.cleanNodes.push({
          uid: 'clean_' + Date.now(),
          name: '식사 후 정리할 흔적',
          x: this.state.player.x + (Math.random() * 40 - 20),
          y: this.state.player.y + 18
        });
      }

      return true;
    }

    // ========================================================================
    // 노지 낚시 & 해루질
    // ========================================================================
    canFishAt(x, y) {
      const wf = this.getWaterFactor(x, y);
      return wf > -0.55 && wf <= 0.16;
    }

    startFishing() {
      const p = this.state.player;
      // 가장 가까운 수면 방향 찾기
      let bestX = p.x;
      let bestY = p.y + 70;
      let bestWf = -99;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const tx = p.x + Math.cos(a) * 82;
        const ty = p.y + Math.sin(a) * 82;
        const wf = this.getWaterFactor(tx, ty);
        if (wf > bestWf) {
          bestWf = wf;
          bestX = tx;
          bestY = ty;
        }
      }

      if (bestWf < 0.05) {
        this.notify('🎣 물가에 조금만 더 가까이 다가가 낚싯대를 드리워보세요!');
        return false;
      }

      p.pose = 'fish';
      p.facing = bestX >= p.x ? 1 : -1;
      const hasProRod = Boolean(this.state.ownedGear.pro_rod);
      const fishLv = this.getMasteryLevel('fishing');
      const waitSec = Math.max(2.5, (5.5 + Math.random() * 5.0) - (hasProRod ? 2.0 : 0) - (fishLv - 1) * 0.35);

      this.fishing = {
        active: true,
        phase: 'waiting',
        bobberX: bestX,
        bobberY: bestY,
        timer: waitSec,
        fishId: null
      };

      window.NojiAudio.playSfx('splash');
      this.spawnFloatingText(bestX, bestY - 12, '🎣 찌 드리우기...', '#a8e6ff');
      this.notify('🎣 잔잔한 수면 위로 찌를 드리웠습니다. 찌가 톡톡 잠기면 [클릭] 또는 [Space]로 챔질하세요!');
      return true;
    }

    _updateFishing(dt) {
      if (!this.fishing.active) return;
      this.fishing.timer -= dt;

      if (this.fishing.phase === 'waiting' && this.fishing.timer <= 0) {
        this.fishing.phase = 'bite';
        this.fishing.timer = 3.2; // 넉넉한 3.2초 입질 타이밍!
        window.NojiAudio.playSfx('bite');
        this.spawnFloatingText(this.fishing.bobberX, this.fishing.bobberY - 18, '❗ 입질이다! [클릭 / Space]', '#ffdf6b');

        // 자동 유유자적 모드일 때는 자동으로 낚아 올림
        if (this.state.player.autoCozy) {
          setTimeout(() => {
            if (this.fishing.active && this.fishing.phase === 'bite') {
              this.reelInFish();
            }
          }, 450);
        }
      } else if (this.fishing.phase === 'bite' && this.fishing.timer <= 0) {
        // 놓쳐도 다시 부드럽게 다음 입질 대기 (스트레스 제로!)
        this.fishing.phase = 'waiting';
        this.fishing.timer = 4.0 + Math.random() * 3.5;
        this.spawnFloatingText(this.fishing.bobberX, this.fishing.bobberY - 14, '💧 물고기가 미끼만 건드리고 갔네요...', '#cde6f5');
      }
    }

    reelInFish() {
      if (!this.fishing.active || this.fishing.phase !== 'bite') return;
      const spot = this.getCurrentSpot();
      const pool = spot.fishPool.slice();
      const hasProRod = Boolean(this.state.ownedGear.pro_rod);

      // 새벽 물안개/프로 낚싯대 시 전설의 황금잉어 확률 보너스
      if ((this.state.weather === 'mist' || hasProRod) && Math.random() < 0.08 && !pool.includes('golden_carp')) {
        pool.push('golden_carp');
      }

      const fishId = pool[Math.floor(Math.random() * pool.length)];
      const item = window.NojiData.ITEMS[fishId];

      this.addItem(fishId, 1);
      const isFirst = !this.state.compendium.fish[fishId];
      this.state.compendium.fish[fishId] = (this.state.compendium.fish[fishId] || 0) + 1;

      const pts = isFirst ? 10 : 4;
      this.state.serenityPoints += pts;
      this.gainMastery('fishing', 18);
      this.gainXp(isFirst ? 24 : 12);

      window.NojiAudio.playSfx(isFirst ? 'discover' : 'splash');
      this.spawnFloatingText(
        this.state.player.x,
        this.state.player.y - 34,
        `${item.icon} ${item.name} 낚음! (+${pts} 평온)`,
        '#9ef0ff'
      );

      if (isFirst) {
        this.addJournal(`${spot.name} 물가에서 처음으로 [${item.name}]을(를) 낚아 올렸다!`);
        this.notify(`🎣 새 어종 도감 등록! [${item.name}] 획득 (+${pts} 평온 포인트)`);
      } else {
        this.notify(`🎣 손맛 좋게 [${item.name}]을(를) 낚았습니다!`);
      }

      this.cancelFishing();
    }

    cancelFishing() {
      this.fishing.active = false;
      this.fishing.phase = 'idle';
      if (this.state.player.pose === 'fish') {
        this.state.player.pose = 'stand';
      }
    }

    // ========================================================================
    // 야생동물 교감 & 별자리 관측 & 클린 캠핑 (LNT)
    // ========================================================================
    _updateWildlife(dt) {
      for (let i = this.wildlifeEntities.length - 1; i >= 0; i--) {
        const w = this.wildlifeEntities[i];
        w.life -= dt;
        w.moveTimer -= dt;
        if (w.life <= 0) {
          this.wildlifeEntities.splice(i, 1);
          continue;
        }
        if (w.moveTimer <= 0) {
          w.moveTimer = 2.0 + Math.random() * 3.5;
          if (Math.random() < 0.45) {
            w.vx = 0;
            w.vy = 0;
          } else {
            const ang = Math.random() * Math.PI * 2;
            const spd = w.id === 'firefly' ? 18 : 26;
            w.vx = Math.cos(ang) * spd;
            w.vy = Math.sin(ang) * spd;
            if (Math.abs(w.vx) > 2) w.facing = w.vx > 0 ? 1 : -1;
          }
        }
        const nx = w.x + w.vx * dt;
        const ny = w.y + w.vy * dt;
        if (this.isWalkable(nx, ny)) {
          w.x = nx;
          w.y = ny;
        } else {
          w.vx = -w.vx;
          w.vy = -w.vy;
        }
        if (Math.hypot(w.vx, w.vy) > 1) {
          w.hop += dt * 8;
        }
      }
    }

    observeWildlife(uid) {
      const w = this.wildlifeEntities.find((x) => x.uid === uid);
      if (!w) return;
      const info = window.NojiData.WILDLIFE[w.id];
      if (!info) return;

      const isFirst = !this.state.compendium.wildlife[w.id];
      this.state.compendium.wildlife[w.id] = (this.state.compendium.wildlife[w.id] || 0) + 1;
      w.observed = true;

      const pts = isFirst ? 15 : 4;
      this.state.serenityPoints += pts;
      this.state.harmony += isFirst ? 6 : 2;
      this.gainMastery('nature', 20);
      this.gainXp(isFirst ? 28 : 10);

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(w.x, w.y - 28, `📸 ${info.name} 교감 (+${pts} 평온)`, '#b8f5b1');

      if (isFirst) {
        this.addJournal(`숨을 죽이고 지켜보던 중 야생의 [${info.name}]와(과) 눈이 마주쳤다. 소중한 순간을 일지에 남겼다.`);
        this.notify(`🦌 야생동물 도감 새 기록! [${info.name}] (+${pts} 평온, 자연친화도 +6)`);
      } else {
        this.notify(`${info.icon} [${info.name}]이(가) 평화롭게 머물다 갑니다.`);
      }
    }

    discoverConstellation(starId) {
      const star = window.NojiData.STARS.find((s) => s.id === starId);
      if (!star) return false;
      const isFirst = !this.state.compendium.stars[starId];
      this.state.compendium.stars[starId] = (this.state.compendium.stars[starId] || 0) + 1;

      const hasScope = this.getPlacedGearList().some((g) => g.gearId === 'telescope');
      const pts = Math.round((isFirst ? 16 : 5) * (hasScope ? 1.4 : 1));
      this.state.serenityPoints += pts;
      this.state.harmony += isFirst ? 5 : 1;
      this.gainMastery('nature', 18);
      this.gainXp(isFirst ? 26 : 9);

      window.NojiAudio.playSfx('discover');
      if (isFirst) {
        this.addJournal(`깊은 밤하늘을 올려다보며 [${star.name}]의 별빛을 선명하게 관측했다.`);
        this.notify(`🌌 별자리 도감 등록! [${star.name}] 관측 성공 (+${pts} 평온 포인트)`);
      } else {
        this.notify(`✨ 밤하늘에서 [${star.name}]이(가) 잔잔하게 빛납니다 (+${pts} 평온 포인트)`);
      }
      return true;
    }

    cleanSiteNode(uid) {
      const idx = this.cleanNodes.findIndex((c) => c.uid === uid);
      if (idx === -1) return;
      const node = this.cleanNodes[idx];
      this.cleanNodes.splice(idx, 1);

      const lntLv = this.getMasteryLevel('lnt');
      const harmonyGain = 4 + lntLv;
      const pts = 6 + lntLv;

      this.state.cleanCount += 1;
      this.state.harmony += harmonyGain;
      this.state.serenityPoints += pts;
      this.gainMastery('lnt', 22);
      this.gainXp(14);

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(node.x, node.y - 20, `🌱 클린 노지 실천! (친화도 +${harmonyGain})`, '#9ef7a7');
      this.notify(`🌱 [${node.name}]을(를) 깨끗이 정리했습니다! 머문 자리가 더욱 아름다워집니다. (자연친화도 +${harmonyGain})`);
    }

    cleanAllSiteLitter() {
      if (this.cleanNodes.length === 0) {
        this.notify('✨ 현재 박지가 티끌 하나 없이 깨끗한 클린 캠핑 상태입니다!');
        return;
      }
      while (this.cleanNodes.length > 0) {
        this.cleanSiteNode(this.cleanNodes[0].uid);
      }
    }

    // ========================================================================
    // 기어 구매, 자유 배치 & 스팟 이동
    // ========================================================================
    getGearInfo(gearId) {
      return window.NojiData.GEAR.find((g) => g.id === gearId);
    }

    getPlacedCount(gearId) {
      return this.getPlacedGearList().filter((g) => g.gearId === gearId).length;
    }

    buyGear(gearId) {
      const g = this.getGearInfo(gearId);
      if (!g) return false;
      const owned = this.state.ownedGear[gearId] || 0;
      if (!g.placeable && owned >= 1) {
        this.notify('이미 보유 중인 캠핑 도구입니다.');
        return false;
      }
      if (this.state.serenityPoints < g.price) {
        this.notify(`평온 포인트가 부족합니다. (필요: ${g.price}P / 보유: ${this.state.serenityPoints}P)`);
        return false;
      }

      this.state.serenityPoints -= g.price;
      this.state.ownedGear[gearId] = owned + 1;
      window.NojiAudio.playSfx('discover');
      this.addJournal(`새로운 캠핑 장비 [${g.name}]을(를) 장만했다. 다음 세팅이 설렌다.`);
      this.notify(`${g.icon} [${g.name}] 해금 완료! ${g.placeable ? '사이트 배치 메뉴에서 원하는 곳에 설치해보세요.' : '이제 영구 효과가 적용됩니다!'}`);
      return true;
    }

    buyPantryItem(itemId) {
      const item = window.NojiData.ITEMS[itemId];
      if (!item || !item.price) return false;
      if (this.state.serenityPoints < item.price) {
        this.notify(`평온 포인트가 부족합니다. (필요: ${item.price}P)`);
        return false;
      }
      this.state.serenityPoints -= item.price;
      this.addItem(itemId, 2);
      window.NojiAudio.playSfx('pickup');
      this.notify(`${item.icon} [${item.name} 2개]를 캠핑 아이스박스에 보충했습니다!`);
      return true;
    }

    startPlacement(gearId) {
      const g = this.getGearInfo(gearId);
      if (!g || !g.placeable) return false;
      const owned = this.state.ownedGear[gearId] || 0;
      const placed = this.getPlacedCount(gearId);
      if (owned <= placed) {
        this.notify('배치 가능한 여분 장비가 없습니다. 이미 설치된 장비를 회수하거나 추가 구매하세요.');
        return false;
      }
      this.placement = {
        active: true,
        gearId,
        x: this.state.player.x + 40,
        y: this.state.player.y,
        rot: 0,
        valid: true
      };
      return true;
    }

    canPlaceGearAt(gearId, x, y) {
      const g = this.getGearInfo(gearId);
      if (!g) return false;
      if (x < 90 || x > this.width - 90 || y < 100 || y > this.height - 90) return false;
      if (this.getWaterFactor(x, y) > -0.05) return false;

      // 나무/바위 충돌 체크 (타프는 높이 치므로 나무와 약간 가까워도 허용!)
      if (g.category !== 'tarp') {
        for (const r of this.rocks) {
          if (dist(x, y, r.x, r.y) < r.r + g.radius * 0.6) return false;
        }
        for (const t of this.trees) {
          if (dist(x, y, t.x, t.y) < 22 + g.radius * 0.5) return false;
        }
        // 다른 비-타프 가구와 과도한 겹침 방지
        for (const pg of this.getPlacedGearList()) {
          const pInfo = this.getGearInfo(pg.gearId);
          if (pInfo && pInfo.category !== 'tarp') {
            if (dist(x, y, pg.x, pg.y) < (pInfo.radius + g.radius) * 0.58) return false;
          }
        }
      }
      return true;
    }

    confirmPlacement() {
      if (!this.placement.active) return false;
      const { gearId, x, y, rot } = this.placement;
      if (!this.canPlaceGearAt(gearId, x, y)) {
        this.notify('⚠️ 물 위나 바위·다른 장비와 너무 가까운 곳에는 설치할 수 없습니다.');
        return false;
      }
      const gInfo = this.getGearInfo(gearId);
      const entry = {
        uid: 'gear_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        gearId,
        x,
        y,
        rot
      };
      if (gInfo.category === 'fire') {
        entry.lit = false;
        entry.fuel = 0;
        entry.flameType = 'warm';
      }
      this.getPlacedGearList().push(entry);
      this.placement.active = false;
      window.NojiAudio.playSfx('place');
      this.spawnFloatingText(x, y - 24, `${gInfo.icon} ${gInfo.name} 설치!`, '#d7f7b5');
      return true;
    }

    removePlacedGear(uid) {
      const list = this.getPlacedGearList();
      const idx = list.findIndex((g) => g.uid === uid);
      if (idx === -1) return false;
      const removed = list[idx];
      const info = this.getGearInfo(removed.gearId);
      list.splice(idx, 1);
      if (this.state.player.seatedUid === uid) {
        this.state.player.pose = 'stand';
        this.state.player.seatedUid = null;
      }
      window.NojiAudio.playSfx('pickup');
      this.notify(`🎒 [${info ? info.name : '장비'}]을(를) 깔끔하게 접어 배낭에 수납했습니다.`);
      return true;
    }

    travelToSpot(spotId, packCurrentGear) {
      const target = window.NojiData.SPOTS.find((s) => s.id === spotId);
      if (!target) return false;

      if (this.state.level < target.unlockLevel || this.state.harmony < target.unlockHarmony) {
        this.notify(`🔒 아직 해금 조건이 부족합니다! (캠퍼 레벨 ${target.unlockLevel} & 자연친화도 ${target.unlockHarmony} 필요)`);
        return false;
      }

      // 클린 철수 보너스 및 장비 이동 패킹
      if (packCurrentGear) {
        const curList = this.getPlacedGearList();
        const hadGear = curList.length > 0;
        const wasClean = this.cleanNodes.length === 0;
        if (hadGear && wasClean) {
          this.state.harmony += 8;
          this.state.serenityPoints += 10;
          this.gainMastery('lnt', 25);
          this.notify('🌱 흔적 없는 클린 철수(LNT) 보너스! (자연친화도 +8, 평온 +10P)');
        }
        // 현재 스팟 장비를 회수하여 새 스팟에 기본 사이트가 없으면 자동 세팅 도와주기
        this.state.spotLayouts[this.state.currentSpotId] = [];
      }

      this.state.currentSpotId = spotId;
      if (!this.state.unlockedSpots.includes(spotId)) {
        this.state.unlockedSpots.push(spotId);
      }

      // 새 스팟 첫 방문 시 보유한 기본 텐트·화로·의자 자동 설치 편의 지원
      if (!this.state.spotLayouts[spotId] || this.state.spotLayouts[spotId].length === 0) {
        const autoLayout = [];
        const tentId = ['car_rooftop', 'bell_tent', 'alpine_tent'].find((id) => (this.state.ownedGear[id] || 0) > this.getPlacedCount(id));
        const fireId = ['wood_stove', 'hex_firepit', 'solo_firepit'].find((id) => (this.state.ownedGear[id] || 0) > 0);
        const chairId = (this.state.ownedGear.low_chair || 0) > 0 ? 'low_chair' : null;
        const tarpId = ['recta_tarp', 'hexa_tarp'].find((id) => (this.state.ownedGear[id] || 0) > 0);

        if (tarpId) autoLayout.push({ uid: 'auto_tarp_' + Date.now(), gearId: tarpId, x: CAMP_CENTER.x - 10, y: CAMP_CENTER.y - 10, rot: 0 });
        if (tentId) autoLayout.push({ uid: 'auto_tent_' + Date.now(), gearId: tentId, x: CAMP_CENTER.x - 58, y: CAMP_CENTER.y - 45, rot: 0 });
        if (fireId) autoLayout.push({ uid: 'auto_fire_' + Date.now(), gearId: fireId, x: CAMP_CENTER.x + 15, y: CAMP_CENTER.y + 12, rot: 0, fuel: 45, lit: true, flameType: 'warm' });
        if (chairId) autoLayout.push({ uid: 'auto_chair_' + Date.now(), gearId: chairId, x: CAMP_CENTER.x - 28, y: CAMP_CENTER.y + 8, rot: 0 });
        this.state.spotLayouts[spotId] = autoLayout;
      }

      this.state.player.x = CAMP_CENTER.x - 10;
      this.state.player.y = CAMP_CENTER.y + 32;
      this.state.player.pose = 'stand';
      this.state.player.targetX = null;
      this.state.player.targetY = null;

      this._rollWeather();
      this.buildSpotWorld(spotId);

      if (!this.state.compendium.spotsVisited[spotId]) {
        this.state.compendium.spotsVisited[spotId] = true;
        this.addJournal(`새로운 노지 [${target.name}]에 도착해 사이트를 구축했다. ${target.subtitle}.`);
      }

      window.NojiAudio.playSfx('discover');
      this.save();
      return true;
    }

    // ========================================================================
    // 유틸리티 & 상태 조회 헬퍼
    // ========================================================================
    isCoveredByTarp(x, y) {
      return this.getPlacedGearList().some((g) => {
        const info = this.getGearInfo(g.gearId);
        if (!info) return false;
        if (info.category === 'tarp') {
          return dist(x, y, g.x, g.y) <= (info.coverRadius || 75);
        }
        if (info.category === 'shelter') {
          return dist(x, y, g.x, g.y) <= (info.radius || 32) + 12;
        }
        return false;
      });
    }

    _hasNearbyGear(x, y, gearId, radius) {
      return this.getPlacedGearList().some((g) => g.gearId === gearId && dist(x, y, g.x, g.y) <= radius);
    }

    _calculateSiteComfort() {
      let sum = 0;
      this.getPlacedGearList().forEach((g) => {
        const info = this.getGearInfo(g.gearId);
        if (info && info.comfortBonus) sum += info.comfortBonus;
      });
      return Math.min(75, sum);
    }

    getSeasonName() {
      return window.NojiData.SEASONS[this.state.seasonIndex % 4];
    }

    isNightTime() {
      return this.state.timeOfDay >= 19.3 || this.state.timeOfDay < 5.6;
    }

    getAmbientTemperature() {
      const spot = this.getCurrentSpot();
      const seasonOffset = [0, 7, -2, -10][this.state.seasonIndex % 4];
      const dayCurve = Math.sin(((this.state.timeOfDay - 5) / 24) * Math.PI * 2) * 5.5;
      const weatherOffset = this.state.weather === 'rain' ? -3 : (this.state.weather === 'snow' ? -6 : 0);
      return Math.round(spot.baseTemp + seasonOffset + dayCurve + weatherOffset);
    }

    isCozyFlow() {
      const st = this.state.stats;
      return st.warmth >= 70 && st.satiety >= 65 && st.serenity >= 75;
    }

    _rollWeather() {
      const spot = this.getCurrentSpot();
      const weights = Object.assign({}, spot.weatherWeights);
      if (this.getSeasonName() === '겨울') {
        weights.snow = (weights.snow || 0) + 28;
        weights.rain = Math.max(0, (weights.rain || 0) - 12);
      }
      const total = Object.values(weights).reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      for (const [k, w] of Object.entries(weights)) {
        r -= w;
        if (r <= 0) {
          if (this.state.weather !== k) {
            this.state.weather = k;
            const wInfo = window.NojiData.WEATHER_INFO[k];
            if (wInfo) {
              this.notify(`${wInfo.icon} 날씨 변화: ${wInfo.name} — ${wInfo.desc}`);
            }
          }
          return;
        }
      }
    }

    addItem(itemId, count) {
      this.state.inventory[itemId] = (this.state.inventory[itemId] || 0) + count;
    }

    useItem(itemId, count) {
      if ((this.state.inventory[itemId] || 0) < count) return false;
      this.state.inventory[itemId] -= count;
      if (this.state.inventory[itemId] <= 0) delete this.state.inventory[itemId];
      return true;
    }

    getXpNeeded() {
      return 60 + (this.state.level - 1) * 45;
    }

    gainXp(amount) {
      this.state.xp += amount;
      while (this.state.xp >= this.getXpNeeded()) {
        this.state.xp -= this.getXpNeeded();
        this.state.level += 1;
        this.state.serenityPoints += 20;
        window.NojiAudio.playSfx('discover');
        this.notify(`🎉 캠퍼 레벨 ${this.state.level} 달성! 보상으로 평온 포인트 +20P를 받았습니다!`);
      }
    }

    gainMastery(track, amount) {
      this.state.masteryXp[track] = (this.state.masteryXp[track] || 0) + amount;
    }

    getMasteryLevel(track) {
      const xp = this.state.masteryXp[track] || 0;
      return 1 + Math.floor(Math.sqrt(xp / 45));
    }

    formatTime() {
      const h = Math.floor(this.state.timeOfDay) % 24;
      const m = Math.floor((this.state.timeOfDay - Math.floor(this.state.timeOfDay)) * 60);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    addJournal(text) {
      const entry = {
        day: this.state.day,
        season: this.getSeasonName(),
        spot: this.getCurrentSpot().name,
        text,
        timeStr: this.formatTime()
      };
      this.state.journal.unshift(entry);
      if (this.state.journal.length > 60) this.state.journal.pop();
      if (this.onJournal) this.onJournal(entry);
    }

    spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color: color || '#ffffff',
        life: 1.9
      });
    }

    notify(msg) {
      if (this.onNotify) this.onNotify(msg);
    }
  }

  window.NojiWorld = new NojiWorld();
})();
