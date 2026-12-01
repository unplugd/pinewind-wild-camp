// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Commercial Mobile 2.5D Isometric World Engine
// 듀얼 재화(골드·보석) 밸런스 · 캠퍼 의뢰 & 납품 경제 · 개라지 추첨(Gacha) ·
// 유니모그/캠퍼밴 실내 차박 인테리어 · 스타듀밸리식 5막 드라마틱 연애/결혼 서사
// ============================================================================
(function () {
  'use strict';

  const SAVE_KEY = 'pinewind_noji_save_v1';
  const WORLD_W = 2800;
  const WORLD_H = 1850;
  const CAMP_CENTER = { x: 1420, y: 920 };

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

  // 8방향 캐릭터 각도 매핑: 0=S(남/정면), 1=SE, 2=E(동/우), 3=NE, 4=N(북/뒷모습), 5=NW, 6=W(서/좌), 7=SW
  function vecToDir8(dx, dy) {
    if (Math.hypot(dx, dy) < 0.001) return 0;
    const ang = Math.atan2(dy, dx);
    const norm = (((Math.PI * 0.5 - ang) / (Math.PI * 0.25)) % 8 + 8) % 8;
    return Math.round(norm) % 8;
  }

  const ROT_LABELS = ['⬇ 남쪽(하)', '➡ 동쪽(우)', '⬆ 북쪽(상)', '⬅ 서쪽(좌)'];
  const VEH_ROT_LABELS = ['↘ 남동향(우하)', '↙ 남서향(좌하)', '↖ 북서향(후면뷰)', '↗ 북동향(후면뷰)'];

  class NojiWorld {
    constructor() {
      this.width = WORLD_W;
      this.height = WORLD_H;
      this.campCenter = CAMP_CENTER;
      this.state = this._createDefaultState();
      this._ensureActiveQuests();

      this.jeep = { x: CAMP_CENTER.x - 290, y: CAMP_CENTER.y + 28 };
      this.trees = [];
      this.rocks = [];
      this.forageNodes = [];
      this.cleanNodes = [];
      this.wildlifeEntities = [];
      this.floatingTexts = [];
      this.footprints = [];

      // 동행 중인 히로인 서연 & 아이 하늘이 & 캠핑 반려견 초코 런타임 엔티티
      this.seoyeonEntity = null;
      this.childEntity = null;
      this.dogEntity = null;

      // 절경 전망대 · 보물/분실물 · 심야 UFO · 유기견 · 물안개 산신령 이벤트 상태
      this.viewpoint = null;
      this.vistaState = { active: false };
      this.interiorState = { active: false };
      this.offroadState = { active: false };
      this.mpSharedLayout = null;
      this.heartEventState = { active: false, chapterData: null };
      this.treasureSpot = null;
      this.pendingTreasure = null;
      this.detectorOn = false;
      this.ufoEvent = null;
      this.strayDogEvent = null;
      this.spiritEvent = null;

      // 야간 맹수 습격 미션
      this.threat = null;
      this.axeSwingTimer = 0;
      this.guitarTimer = 0;
      this.hurtFlashTimer = 0;
      this.screenShake = 0;

      // 시네마틱 상태
      this.icuState = { active: false, cause: 'boar' };
      this.policeStationState = { active: false, cause: 'axe_nuisance' };
      this.weddingState = { active: false };

      // 간헐적 원거리 이웃 캠퍼 NPC · 알박기 텐트 & 민폐족 · 112 경찰 출동 이벤트!
      this.npcVisit = null;
      this.nuisanceEvent = null;
      this.policeEvent = null;

      this.fishing = {
        active: false,
        phase: 'idle',
        bobberX: 0,
        bobberY: 0,
        timer: 0,
        fishId: null,
        gaugePos: 0.5,
        gaugeDir: 1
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
        forageSpawn: 22,
        wildlifeSpawn: 10,
        weatherRoll: 115,
        autoSave: 15,
        aiThink: 1.5,
        serenityTick: 4.0,
        footprint: 0,
        nightThreat: 38,
        npcSpawn: 16,
        heroineHelp: 25,
        detectorBeep: 0,
        rtxMine: 20,
        specialEvent: 28,
        dogSniff: 20,
        guitarCooldown: 0,
        adDroneCooldown: 0,
        nuisanceSpawn: 26
      };

      this._remindedFlashlightTonight = false;
      this._heroineActionCooldowns = { talk: 0, gift: 0, dine: 0 };

      // UI 콜백
      this.onNotify = null;
      this.onJournal = null;
      this.onICU = null;
      this.onPoliceStation = null;
      this.onOpenNuisance = null;
      this.onWedding = null;
      this.onHeartEvent = null;
      this.onOpenInterior = null;
      this.onOpenNPC = null;
      this.onOpenHeroine = null;
      this.onOpenVista = null;
      this.onOpenTreasure = null;
      this.onOpenUFO = null;
      this.onOpenSpirit = null;
    }

    _createDefaultState() {
      const ownedGear = {};
      window.NojiData.GEAR.forEach((g) => {
        if (g.defaultOwned) ownedGear[g.id] = 1;
      });

      const ownedSkins = {};
      window.NojiData.TENT_SKINS.forEach((sk) => {
        if (sk.defaultOwned) ownedSkins[sk.id] = true;
      });

      const ownedVehicles = {};
      window.NojiData.VEHICLES.forEach((v) => {
        if (v.defaultOwned) ownedVehicles[v.id] = true;
      });

      return {
        version: 5,
        createdAt: Date.now(),
        lastSavedAt: Date.now(),

        day: 1,
        seasonIndex: 2,
        dayInSeason: 1,
        timeOfDay: 5.85, // 새벽녘 물안개가 피어오르는 감성 아침(05:51)으로 시작!
        timeSpeed: 1.0,
        weather: 'clear',

        currentSpotId: 'hongcheon_river',
        unlockedSpots: ['hongcheon_river'],

        level: 1,
        xp: 0,
        // 상용화 듀얼 재화 경제 (캠핑 골드 🪙 + 솔방울 보석 💎)
        gold: 480,
        gems: 150,
        serenityPoints: 480, // 레거시 호환 미러
        harmony: 5,
        cleanCount: 0,

        // 상용화 패스 · 개라지 추첨 천장 · 캠퍼 의뢰 게시판
        gachaPity: 0,
        clubPassActive: false,
        royalPassActive: false,
        starterPackBought: false,
        quests: [],
        questsCompletedCount: 0,

        stats: {
          warmth: 84,
          satiety: 82,
          serenity: 88
        },

        masteryXp: {
          bushcraft: 0,
          cooking: 0,
          fishing: 0,
          nature: 0,
          lnt: 0
        },

        inventory: {
          twig: 5,
          firewood: 4,
          pinecone: 2,
          coffee_bean: 3,
          sweet_potato: 2,
          ramen_pack: 2,
          marshmallow: 2,
          pork_belly: 1,
          shiitake: 1,
          battery_pack: 2
        },

        ownedGear,
        ownedSkins,
        activeTentSkin: 'sand_tan',

        // 엔드컨텐츠 #3: 오프로드 드림카 & 유니모그 차고 + 실내 차박 모듈
        ownedVehicles,
        activeVehicle: 'jeep_xj',
        vehicleRot: 0,
        interiorModules: {},

        // 아이소메트릭 박지 기본 레이아웃 (힐레베르그 알락2 + 피코그릴398 + 헬리녹스 체어원)
        spotLayouts: {
          hongcheon_river: [
            { uid: 'init_tent', gearId: 'alpine_tent', x: CAMP_CENTER.x + 15, y: CAMP_CENTER.y - 95, rot: 0, skinId: 'sand_tan' },
            { uid: 'init_fire', gearId: 'solo_firepit', x: CAMP_CENTER.x + 55, y: CAMP_CENTER.y + 38, rot: 0, fuel: 62, lit: true, flameType: 'warm' },
            { uid: 'init_chair', gearId: 'low_chair', x: CAMP_CENTER.x - 45, y: CAMP_CENTER.y + 32, rot: 1 }
          ]
        },

        // 히로인 한서연 5막 드라마틱 서사 · 결혼 · 아이 교육 · 반려견 초코 상태
        family: {
          metSeoyeon: false,
          affection: 0,
          storyChapter: 0, // 0 -> 1막 -> 2막(동행) -> 3막(연인) -> 4막(반지함 프러포즈) -> 결혼!
          lastTalkDay: 0,
          lastGiftDay: 0,
          lastDineDay: 0,
          ringCrafted: false,
          companionActive: false,
          married: false,
          hasChild: false,
          hasDog: false,
          dogName: '초코',
          coupleMissionsDone: {},
          childStep: 1,
          childGraduated: false
        },

        // 절경 뷰포인트 필름 사진첩 & 보물 발견 도감
        photoAlbum: [],
        vistasSeen: {},
        treasuresFound: {},

        player: {
          x: CAMP_CENTER.x - 10,
          y: CAMP_CENTER.y + 62,
          targetX: null,
          targetY: null,
          facing: 1,
          dir: 0,
          pose: 'stand',
          seatedUid: null,
          holding: 'mug',
          autoCozy: false,
          hp: 100,
          flashlightOn: false,
          flashlightBattery: 100,
          aimAngle: 0,
          inJeep: false
        },

        compendium: {
          fish: {},
          recipes: {},
          wildlife: {},
          stars: {},
          spotsVisited: { hongcheon_river: true }
        },

        journal: [
          {
            day: 1,
            season: '가을',
            spot: '홍천 소나무 자갈강변',
            text: '물안개가 피어오르는 새벽 강변에 지프를 세우고 힐레베르그 알락 텐트와 피코그릴 화로를 펼쳤다.',
            timeStr: '05:51'
          }
        ],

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

    addGold(amount) {
      this.state.gold = Math.max(0, Math.round((this.state.gold || 0) + amount));
      this.state.serenityPoints = this.state.gold;
      return this.state.gold;
    }

    spendGold(amount) {
      if ((this.state.gold || 0) < amount) return false;
      this.state.gold = Math.max(0, Math.round(this.state.gold - amount));
      this.state.serenityPoints = this.state.gold;
      return true;
    }

    addGems(amount) {
      this.state.gems = Math.max(0, Math.round((this.state.gems || 0) + amount));
      return this.state.gems;
    }

    spendGems(amount) {
      if ((this.state.gems || 0) < amount) return false;
      this.state.gems = Math.max(0, Math.round(this.state.gems - amount));
      return true;
    }

    // ========================================================================
    // 저장 / 불러오기 (구버전 세이브 v1~v4 -> v5 상용화 경제 자동 마이그레이션 포함)
    // ========================================================================
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const def = this._createDefaultState();
          const prevVer = parsed.version || 1;
          const wasOldScale = prevVer < 3;

          this.state = Object.assign(def, parsed);
          this.state.version = 5;
          this.state.stats = Object.assign(def.stats, parsed.stats || {});
          this.state.masteryXp = Object.assign(def.masteryXp, parsed.masteryXp || {});
          this.state.inventory = Object.assign({}, parsed.inventory || def.inventory);
          this.state.ownedGear = Object.assign(def.ownedGear, parsed.ownedGear || {});
          this.state.ownedSkins = Object.assign(def.ownedSkins, parsed.ownedSkins || {});
          this.state.ownedVehicles = Object.assign(def.ownedVehicles, parsed.ownedVehicles || {});
          this.state.interiorModules = Object.assign({}, parsed.interiorModules || {});
          this.state.family = Object.assign(def.family, parsed.family || {});
          this.state.family.coupleMissionsDone = Object.assign({}, parsed.family?.coupleMissionsDone || {});
          this.state.photoAlbum = Array.isArray(parsed.photoAlbum) ? parsed.photoAlbum : [];
          this.state.vistasSeen = Object.assign({}, parsed.vistasSeen || {});
          this.state.treasuresFound = Object.assign({}, parsed.treasuresFound || {});
          this.state.compendium = Object.assign(def.compendium, parsed.compendium || {});
          this.state.player = Object.assign(def.player, parsed.player || {});
          this.state.player.pose = 'stand';
          this.state.player.inJeep = false;
          this.state.player.dir = typeof this.state.player.dir === 'number' ? ((this.state.player.dir % 8) + 8) % 8 : 0;
          this.state.vehicleRot = typeof parsed.vehicleRot === 'number' ? ((parsed.vehicleRot % 4) + 4) % 4 : 0;
          this.state.player.hp = clamp(this.state.player.hp ?? 100, 35, 100);
          this.state.player.flashlightBattery = clamp(this.state.player.flashlightBattery ?? 100, 0, 100);
          this.state.player.targetX = null;
          this.state.player.targetY = null;

          // v1~v4 세이브 -> v5 듀얼 재화 및 5막 서사 자연 마이그레이션
          if (prevVer < 5) {
            const migratedGold = clamp(Math.round((parsed.serenityPoints || 45) * 10), 480, 15000);
            this.state.gold = typeof parsed.gold === 'number' ? parsed.gold : migratedGold;
            this.state.gems = typeof parsed.gems === 'number' ? parsed.gems : 150;
            this.state.serenityPoints = this.state.gold;
            if (this.state.family.married) {
              this.state.family.storyChapter = 4;
              this.state.family.ringCrafted = true;
            } else if (this.state.family.companionActive) {
              this.state.family.storyChapter = Math.max(2, this.state.family.storyChapter || 0);
            }
          } else {
            this.state.serenityPoints = this.state.gold;
          }

          if (wasOldScale) {
            this.state.player.x = CAMP_CENTER.x - 10;
            this.state.player.y = CAMP_CENTER.y + 62;
            Object.keys(this.state.spotLayouts || {}).forEach((spId) => {
              const arr = this.state.spotLayouts[spId] || [];
              arr.forEach((g) => {
                g.x = CAMP_CENTER.x + (g.x - 880) * 1.75;
                g.y = CAMP_CENTER.y + (g.y - 610) * 1.65;
                if (g.gearId === 'car_rooftop') g.gearId = 'atlas_dome';
              });
            });
          }

          if (parsed.audioMix && window.NojiAudio) {
            Object.assign(window.NojiAudio.userMix, parsed.audioMix);
          }

          const elapsedMin = Math.floor((Date.now() - (parsed.lastSavedAt || Date.now())) / 60000);
          if (elapsedMin >= 10) {
            const offlineGold = Math.min(180, Math.floor(elapsedMin * 1.5));
            if (offlineGold > 0) {
              this.addGold(offlineGold);
              setTimeout(() => {
                this.notify(`🌲 자리를 비운 동안 박지 정산 보너스가 도착했습니다 (+${offlineGold}G)`);
              }, 900);
            }
          }
        }
      } catch (e) {
        console.warn('세이브 로드 실패, 기본 상태로 시작합니다:', e);
      }

      this._ensureActiveQuests();
      this.buildSpotWorld(this.state.currentSpotId);
    }

    save() {
      try {
        this.state.lastSavedAt = Date.now();
        this.state.serenityPoints = this.state.gold;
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
      this._ensureActiveQuests();
      this.threat = null;
      this.npcVisit = null;
      this.nuisanceEvent = null;
      this.policeEvent = null;
      this.ufoEvent = null;
      this.spiritEvent = null;
      this.strayDogEvent = null;
      this.pendingTreasure = null;
      this.vistaState.active = false;
      this.interiorState.active = false;
      this.offroadState = { active: false };
      this.mpSharedLayout = null;
      this.heartEventState = { active: false, chapterData: null };
      this.icuState.active = false;
      this.policeStationState = { active: false, cause: 'axe_nuisance' };
      this.weddingState.active = false;
      this.buildSpotWorld(this.state.currentSpotId);
      this.notify('🌱 새로운 노지캠핑 여정을 시작합니다.');
    }

    // ========================================================================
    // 지형 & 물가 판정 (2800 x 1850 DNF 스케일 지형)
    // ========================================================================
    getCurrentSpot() {
      return window.NojiData.SPOTS.find((s) => s.id === this.state.currentSpotId) || window.NojiData.SPOTS[0];
    }

    getPlacedGearList() {
      if (this.mpSharedLayout && Array.isArray(this.mpSharedLayout)) {
        return this.mpSharedLayout;
      }
      const id = this.state.currentSpotId;
      if (!this.state.spotLayouts[id]) this.state.spotLayouts[id] = [];
      return this.state.spotLayouts[id];
    }

    // 멀티플레이 접속 시 방장(또는 상대방)의 노지·시간·날씨·설치된 텐트/모닥불을 한 화면에 완벽 동기화!
    applyMultiplayerCampSync(sync, isHostSelf = false) {
      if (!sync || typeof sync !== 'object') return;
      const targetSpot = sync.spotId;
      if (targetSpot && targetSpot !== this.state.currentSpotId) {
        const valid = (window.NojiData.SPOTS || []).some((s) => s.id === targetSpot);
        if (valid) {
          this.state.currentSpotId = targetSpot;
          if (!this.state.unlockedSpots.includes(targetSpot)) {
            this.state.unlockedSpots.push(targetSpot);
          }
          this.interiorState.active = false;
          this.vistaState.active = false;
          this.buildSpotWorld(targetSpot);
          if (window.NojiRenderer) {
            window.NojiRenderer.groundCacheKey = '';
          }
        }
      }
      if (typeof sync.timeOfDay === 'number') {
        this.state.timeOfDay = sync.timeOfDay;
      }
      if (sync.weather) {
        this.state.weather = sync.weather;
      }
      if (typeof sync.seasonIndex === 'number') {
        this.state.seasonIndex = sync.seasonIndex;
      }
      if (Array.isArray(sync.placedGear)) {
        const cloned = JSON.parse(JSON.stringify(sync.placedGear));
        if (isHostSelf) {
          this.state.spotLayouts[this.state.currentSpotId] = cloned;
          this.mpSharedLayout = null;
        } else {
          this.mpSharedLayout = cloned;
        }
      }
    }

    getWaterFactor(x, y) {
      const spot = this.getCurrentSpot();
      const wt = spot.waterType;

      if (wt === 'river' || wt === 'snowstream') {
        const shoreY = 1210 + Math.sin(x * 0.0028) * 95 + Math.cos(x * 0.006) * 36 - (x - 1420) * 0.06;
        return (y - shoreY) / 135;
      }
      if (wt === 'beach') {
        const shoreY = 1245 + Math.sin(x * 0.0024) * 58 + Math.sin(x * 0.008) * 20;
        return (y - shoreY) / 150;
      }
      if (wt === 'valley') {
        const streamCenterX = 1980 + Math.sin(y * 0.0036) * 145;
        const streamHalfW = 165 + Math.sin(y * 0.006) * 40;
        const dStream = (streamHalfW - Math.abs(x - streamCenterX)) / 95;
        const dPool = (245 - dist(x, y, 1850, 1050)) / 110;
        return Math.max(dStream, dPool);
      }
      if (wt === 'pond') {
        const dx = (x - 1920) / 360;
        const dy = (y - 1140) / 235;
        const ell = 1.0 - Math.sqrt(dx * dx + dy * dy) + Math.sin(x * 0.007 + y * 0.007) * 0.06;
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
        if (wf > -0.38) return 'pebble';
        if (wf > -0.62) return 'sand';
      }
      if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 260) return 'dirt';
      return 'grass';
    }

    isWalkable(x, y) {
      if (x < 100 || x > this.width - 100 || y < 130 || y > this.height - 90) return false;
      const wf = this.getWaterFactor(x, y);
      if (wf > 0.14) return false;
      for (let i = 0; i < this.rocks.length; i++) {
        const r = this.rocks[i];
        if (dist(x, y, r.x, r.y) < r.r * 1.05) return false;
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
      this.threat = null;
      this.npcVisit = null;
      this.nuisanceEvent = null;
      this.policeEvent = null;
      this.ufoEvent = null;
      this.spiritEvent = null;
      this.strayDogEvent = null;
      this.state.player.inJeep = false;
      this.cancelFishing();

      this.jeep = { x: CAMP_CENTER.x - 295, y: CAMP_CENTER.y + 24 };
      while (this.getWaterFactor(this.jeep.x, this.jeep.y) > -0.3 && this.jeep.y > 380) {
        this.jeep.y -= 45;
      }

      // 각 노지별 고유 절경 전망대(Scenic Viewpoint) 위치 확정
      const vpCfg = spot.viewpoint || { x: 2320, y: 440, title: `${spot.name} 비경 전망대`, vistaDesc: spot.desc };
      let vpX = vpCfg.x;
      let vpY = vpCfg.y;
      while (this.getWaterFactor(vpX, vpY) > 0.02 && vpY > 240) {
        vpY -= 40;
      }
      this.viewpoint = {
        x: vpX,
        y: vpY,
        title: vpCfg.title,
        vistaDesc: vpCfg.vistaDesc
      };

      const treeCount = spot.waterType === 'beach' ? 58 : 96;
      for (let i = 0; i < treeCount * 4 && this.trees.length < treeCount; i++) {
        const tx = 140 + rng() * (this.width - 280);
        const ty = 155 + rng() * (this.height - 290);
        const wf = this.getWaterFactor(tx, ty);

        if (wf > -0.32) continue;
        if (spot.waterType === 'beach' && wf > -0.95) continue;
        if (dist(tx, ty, CAMP_CENTER.x, CAMP_CENTER.y) < 330) continue;
        if (dist(tx, ty, this.jeep.x, this.jeep.y) < 190) continue;
        if (dist(tx, ty, this.viewpoint.x, this.viewpoint.y) < 150) continue;

        let tooClose = false;
        for (const t of this.trees) {
          if (dist(tx, ty, t.x, t.y) < 128) {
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
          scale: 0.92 + rng() * 0.36,
          swayPhase: rng() * Math.PI * 2,
          woodLeft: 3
        });
      }

      const rockCount = spot.waterType === 'valley' ? 32 : 18;
      for (let i = 0; i < rockCount * 3 && this.rocks.length < rockCount; i++) {
        const rx = 140 + rng() * (this.width - 280);
        const ry = 160 + rng() * (this.height - 290);
        const wf = this.getWaterFactor(rx, ry);
        if (wf > 0.32) continue;
        if (dist(rx, ry, CAMP_CENTER.x, CAMP_CENTER.y) < 290) continue;
        if (dist(rx, ry, this.jeep.x, this.jeep.y) < 170) continue;
        if (dist(rx, ry, this.viewpoint.x, this.viewpoint.y) < 130) continue;

        this.rocks.push({
          x: rx,
          y: ry,
          r: 22 + rng() * 20,
          mossy: spot.waterType === 'valley' || spot.id === 'inje_birch',
          snowy: spot.id === 'daegwallyeong_snow'
        });
      }

      // 줍줍 피로도 완전 제거: 바닥 채집물은 숲 가장자리 자연 군락 5개만 깔끔하게 생성!
      for (let i = 0; i < 5; i++) this._spawnForageNode();
      for (let i = 0; i < 4; i++) this._spawnWildlife();

      // 맵 어딘가에 숨겨진 초희귀 분실물/보물(RTX 5090, 돈지갑, 금반지, 산삼, 운석) 1개 배치!
      this._spawnTreasureSpot();

      // 동행 중인 서연이 & 결혼 후 아이 하늘이 & 반려견 초코 위치 동기화
      this._syncFamilyEntities();

      // 아직 반려견이 없으면 45% 확률로 숲가에 유기견 초코 첫 만남 이벤트 대기
      if (!this.state.family.hasDog && Math.random() < 0.45) {
        this.spawnStrayDog(true);
      }

      this.timers.npcSpawn = 12 + Math.random() * 14;

      if (!this.isWalkable(this.state.player.x, this.state.player.y)) {
        this.state.player.x = CAMP_CENTER.x;
        this.state.player.y = CAMP_CENTER.y + 50;
      }
    }

    _syncFamilyEntities() {
      const fam = this.state.family;
      if (fam.companionActive || fam.married) {
        this.seoyeonEntity = {
          x: CAMP_CENTER.x + 115,
          y: CAMP_CENTER.y + 36,
          vx: 0,
          vy: 0,
          facing: -1,
          dir: 7,
          seatedUid: null,
          pose: 'stand',
          aiTimer: 2.0
        };
      } else {
        this.seoyeonEntity = null;
      }

      if (fam.married && fam.hasChild) {
        this.childEntity = {
          x: CAMP_CENTER.x + 35,
          y: CAMP_CENTER.y + 82,
          vx: 0,
          vy: 0,
          facing: -1,
          dir: 0,
          aiTimer: 1.5
        };
      } else {
        this.childEntity = null;
      }

      if (fam.hasDog) {
        this.dogEntity = {
          x: CAMP_CENTER.x - 75,
          y: CAMP_CENTER.y + 68,
          vx: 0,
          vy: 0,
          facing: 1,
          dir: 1,
          pose: 'stand',
          aiTimer: 1.8
        };
      } else {
        this.dogEntity = null;
      }
    }

    // ========================================================================
    // 상용화 경제 1: 캠퍼 의뢰 게시판(Quests) · 직거래 납품 · 개라지 추첨(Gacha) · 스토어
    // ========================================================================
    _ensureActiveQuests() {
      if (!Array.isArray(this.state.quests)) this.state.quests = [];
      const templates = window.NojiData.QUEST_TEMPLATES || [];
      while (this.state.quests.length < 3 && templates.length > 0) {
        const usedIds = new Set(this.state.quests.map((q) => q.templateId));
        const pool = templates.filter((t) => !usedIds.has(t.id));
        const pick = (pool.length > 0 ? pool : templates)[Math.floor(Math.random() * (pool.length > 0 ? pool.length : templates.length))];
        this.state.quests.push({
          uid: 'quest_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          templateId: pick.id,
          type: pick.type,
          target: pick.target || null,
          targets: pick.targets || null,
          title: pick.title,
          desc: pick.desc,
          progress: 0,
          goal: pick.goal || 1,
          gold: pick.gold || 240,
          gems: pick.gems || 10
        });
      }
    }

    _progressQuests(eventType, detailId, amount = 1) {
      this._ensureActiveQuests();
      let newlyCompleted = false;
      this.state.quests.forEach((q) => {
        if (q.progress >= q.goal) return;
        let matched = false;
        if (q.type === 'cook' && eventType === 'cook' && detailId === q.target) matched = true;
        else if (q.type === 'cook_meat' && eventType === 'cook' && (q.targets || []).includes(detailId)) matched = true;
        else if (q.type === 'fish_any' && eventType === 'fish') matched = true;
        else if (q.type === 'photo' && eventType === 'photo') matched = true;
        else if (q.type === 'lnt_or_fire' && (eventType === 'lnt' || eventType === 'fire')) matched = true;
        else if (q.type === 'star_or_guitar' && (eventType === 'stargaze' || eventType === 'guitar')) matched = true;

        if (matched) {
          q.progress = Math.min(q.goal, q.progress + amount);
          if (q.progress >= q.goal) newlyCompleted = true;
        }
      });

      if (newlyCompleted) {
        window.NojiAudio.playSfx('discover');
        this.notify('📋 [캠퍼 의뢰 달성!] 하단 [📋 의뢰·납품]에서 캠핑 골드와 보석 보상을 수령하세요!');
      }
    }

    claimQuestReward(questUid) {
      const idx = (this.state.quests || []).findIndex((q) => q.uid === questUid);
      if (idx === -1) return false;
      const q = this.state.quests[idx];
      if (q.progress < q.goal) {
        this.notify('아직 의뢰 목표를 모두 달성하지 못했습니다.');
        return false;
      }

      const clubMult = this.state.clubPassActive ? 1.35 : 1.0;
      const royalMult = this.state.royalPassActive ? 2 : 1;
      const goldGain = Math.round(q.gold * clubMult);
      const gemGain = Math.round(q.gems * royalMult);

      this.state.quests.splice(idx, 1);
      this.state.questsCompletedCount = (this.state.questsCompletedCount || 0) + 1;
      this.addGold(goldGain);
      this.addGems(gemGain);
      this.gainXp(22);
      this._ensureActiveQuests();

      window.NojiAudio.playSfx('discover');
      this.notify(`🪙 의뢰 정산 완료! [+${goldGain}G · +${gemGain}💎] 획득! 새 의뢰가 도착했습니다.`);
      this.save();
      return { goldGain, gemGain };
    }

    sellItem(itemId, qty = 1) {
      const info = window.NojiData.ITEMS[itemId];
      if (!info || !info.sellPrice) return false;
      const have = this.state.inventory[itemId] || 0;
      const count = Math.min(have, Math.max(1, qty));
      if (count <= 0) return false;

      const cookBonus = 1 + (this.getMasteryLevel('cooking') - 1) * 0.05;
      const totalGold = Math.round(info.sellPrice * count * cookBonus);
      this.useItem(itemId, count);
      this.addGold(totalGold);
      window.NojiAudio.playSfx('pickup');
      this.notify(`🪙 [${info.name} x${count}] 산장 직거래 납품 완료! (+${totalGold}G)`);
      return totalGold;
    }

    sellAllFish() {
      let totalGold = 0;
      let soldCount = 0;
      Object.keys(this.state.inventory).forEach((itemId) => {
        const info = window.NojiData.ITEMS[itemId];
        const qty = this.state.inventory[itemId] || 0;
        if (info && info.category === 'fish' && qty > 0 && info.sellPrice) {
          totalGold += Math.round(info.sellPrice * qty);
          soldCount += qty;
          delete this.state.inventory[itemId];
        }
      });
      if (soldCount === 0) {
        this.notify('🐟 현재 배낭에 납품할 물고기가 없습니다. 여울에서 손맛 낚시를 즐겨보세요!');
        return 0;
      }
      this.addGold(totalGold);
      window.NojiAudio.playSfx('discover');
      this.notify(`🐟 신선 어종 ${soldCount}마리 일괄 납품 정산! (+${totalGold}G 획득)`);
      this.save();
      return totalGold;
    }

    // 개라지 브랜드 리미티드 추첨 드랍 (1회 100💎 / 10회 900💎 · 천장 30회 SSR 확정!)
    rollGarageDrop(count = 1) {
      const pullCount = count === 10 ? 10 : 1;
      const cost = pullCount === 10 ? 900 : 100;
      if ((this.state.gems || 0) < cost) {
        this.notify(`💎 솔방울 보석이 부족합니다! (필요: ${cost}💎 / 보유: ${this.state.gems || 0}💎)`);
        return null;
      }

      this.spendGems(cost);
      const pool = window.NojiData.GARAGE_DROPS || [];
      const ssrPool = pool.filter((d) => d.rarity === 'SSR');
      const srPlusPool = pool.filter((d) => d.rarity === 'SR' || d.rarity === 'SSR');
      const totalWeight = pool.reduce((acc, d) => acc + d.weight, 0);

      const pickWeighted = (list) => {
        const wSum = list.reduce((a, b) => a + b.weight, 0);
        let r = Math.random() * wSum;
        for (const entry of list) {
          r -= entry.weight;
          if (r <= 0) return entry;
        }
        return list[list.length - 1];
      };

      const results = [];
      let gotSrOrBetter = false;

      for (let i = 0; i < pullCount; i++) {
        this.state.gachaPity = (this.state.gachaPity || 0) + 1;
        let drawn = null;
        if (this.state.gachaPity >= 30) {
          drawn = pickWeighted(ssrPool);
          this.state.gachaPity = 0;
        } else if (pullCount === 10 && i === 9 && !gotSrOrBetter) {
          drawn = pickWeighted(srPlusPool);
        } else {
          let r = Math.random() * totalWeight;
          for (const entry of pool) {
            r -= entry.weight;
            if (r <= 0) {
              drawn = entry;
              break;
            }
          }
          if (!drawn) drawn = pool[0];
        }

        if (drawn.rarity === 'SSR') this.state.gachaPity = 0;
        if (drawn.rarity === 'SR' || drawn.rarity === 'SSR') gotSrOrBetter = true;

        let isNew = false;
        let refundGold = 0;

        if (drawn.type === 'skin') {
          if (!this.state.ownedSkins[drawn.id]) {
            this.state.ownedSkins[drawn.id] = true;
            isNew = true;
          } else {
            refundGold = 650;
            this.addGold(refundGold);
          }
        } else {
          const gInfo = this.getGearInfo(drawn.id);
          const curOwned = this.state.ownedGear[drawn.id] || 0;
          if (curOwned === 0) {
            this.state.ownedGear[drawn.id] = 1;
            isNew = true;
          } else if (gInfo && gInfo.placeable && curOwned < 3) {
            this.state.ownedGear[drawn.id] = curOwned + 1;
          } else {
            refundGold = 650;
            this.addGold(refundGold);
          }
        }

        results.push({
          id: drawn.id,
          name: drawn.name,
          rarity: drawn.rarity,
          type: drawn.type,
          isNew,
          refundGold
        });
      }

      window.NojiAudio.playSfx('discover');
      const best = results.find((r) => r.rarity === 'SSR') || results.find((r) => r.rarity === 'SR') || results[0];
      this.addJournal(`[개라지 리미티드 추첨] ${pullCount}회 응모 결과 [${best.rarity}] ${best.name} 당첨!`);
      this.notify(`🎲 개라지 추첨 당첨! [${best.rarity}] ${best.name}${pullCount > 1 ? ` 외 ${pullCount - 1}종` : ''} 획득!`);
      this.save();
      return results;
    }

    purchaseStorePackage(pkgId) {
      const pkg = (window.NojiData.STORE_PACKAGES || []).find((p) => p.id === pkgId);
      if (!pkg) return false;

      if (pkg.id === 'ad_supply_drone') {
        if (this.timers.adDroneCooldown > 0) {
          this.notify(`🚁 보급 드론 재충전 중입니다 (${Math.ceil(this.timers.adDroneCooldown)}초 후 재호출 가능)`);
          return false;
        }
        this.timers.adDroneCooldown = pkg.cooldownSec || 90;
        this.addGold(pkg.goldReward || 220);
        this.addGems(pkg.gemReward || 15);
        this.addItem('coffee_bean', 1);
        window.NojiAudio.playSfx('discover');
        this.notify(`🚁 산악 보급 드론 도착! [+${pkg.goldReward}G · +${pkg.gemReward}💎 · 게이샤 원두 +1] 지급!`);
        this.save();
        return true;
      }

      if (pkg.id === 'club_pass_monthly' && this.state.clubPassActive) {
        this.notify('🌲 이미 [솔바람 오지 클럽 월정액 패스] 혜택이 활성화되어 있습니다!');
        return false;
      }
      if (pkg.id === 'season_royal_pass' && this.state.royalPassActive) {
        this.notify('👑 이미 [로얄 오버랜더 시즌 패스]가 활성화되어 있습니다!');
        return false;
      }
      if (pkg.id === 'starter_garage_pack' && this.state.starterPackBought) {
        this.notify('🎒 입문 스타터 패키지는 계정당 1회만 구매할 수 있습니다.');
        return false;
      }

      if (pkg.id === 'club_pass_monthly') this.state.clubPassActive = true;
      if (pkg.id === 'season_royal_pass') this.state.royalPassActive = true;
      if (pkg.id === 'starter_garage_pack') this.state.starterPackBought = true;

      if (pkg.goldReward) this.addGold(pkg.goldReward);
      if (pkg.gemReward) this.addGems(pkg.gemReward);
      if (pkg.unlockSkin) {
        this.state.ownedSkins[pkg.unlockSkin] = true;
        this.applyTentSkin(pkg.unlockSkin);
      }
      if (pkg.unlockGear) {
        this.state.ownedGear[pkg.unlockGear] = Math.max(1, this.state.ownedGear[pkg.unlockGear] || 0);
      }

      window.NojiAudio.playSfx('discover');
      this.addJournal(`스토어에서 [${pkg.name}] 상품을 수령했다.`);
      this.notify(`🛍️ [${pkg.name}] 수령 완료! (+${pkg.goldReward || 0}G · +${pkg.gemReward || 0}💎)`);
      this.save();
      return true;
    }

    // ========================================================================
    // 엔드컨텐츠 #3: 오프로드 드림카(유니모그/디펜더/T1) 차고 & 실내 차박 인테리어!
    // ========================================================================
    getActiveVehicleInfo() {
      const id = this.state.activeVehicle || 'jeep_xj';
      return (window.NojiData.VEHICLES || []).find((v) => v.id === id) || window.NojiData.VEHICLES[0];
    }

    buyVehicle(vehId, useGems = false) {
      const v = (window.NojiData.VEHICLES || []).find((x) => x.id === vehId);
      if (!v) return false;
      if (this.state.ownedVehicles[vehId]) {
        return this.selectVehicle(vehId);
      }

      if (useGems) {
        if (!v.gemPrice || !this.spendGems(v.gemPrice)) {
          this.notify(`💎 솔방울 보석이 부족합니다. (필요: ${v.gemPrice}💎 / 보유: ${this.state.gems}💎)`);
          return false;
        }
      } else {
        if (!this.spendGold(v.price)) {
          this.notify(`🪙 캠핑 골드가 부족합니다. (필요: ${v.price.toLocaleString()}G / 보유: ${this.state.gold.toLocaleString()}G)`);
          return false;
        }
      }

      this.state.ownedVehicles[vehId] = true;
      this.selectVehicle(vehId);
      window.NojiAudio.playSfx('discover');
      this.addJournal(`드림 오프로더 [${v.name}]의 차키를 손에 넣었다!! 이제 언제든 실내 차박 라운지를 즐길 수 있다.`);
      this.notify(`${v.icon} 축하합니다!! [${v.name}] 출고 완료! 차량에 다가가 실내 차박 뷰를 체험해보세요!`);
      this.save();
      return true;
    }

    selectVehicle(vehId) {
      if (!this.state.ownedVehicles[vehId]) return false;
      const v = (window.NojiData.VEHICLES || []).find((x) => x.id === vehId);
      this.state.activeVehicle = vehId;
      window.NojiAudio.playSfx('carLock');
      this.notify(`${v ? v.icon : '🚐'} 출동 차량을 [${v ? v.name : vehId}](으)로 변경했습니다!`);
      this.save();
      return true;
    }

    buyInteriorModule(modId) {
      const mod = (window.NojiData.INTERIOR_MODULES || []).find((m) => m.id === modId);
      if (!mod) return false;
      if (this.state.interiorModules[modId]) {
        this.notify('이미 시공 완료된 실내 차박 모듈입니다.');
        return false;
      }
      if (!this.spendGold(mod.price)) {
        this.notify(`🪙 캠핑 골드가 부족합니다. (필요: ${mod.price.toLocaleString()}G / 보유: ${this.state.gold.toLocaleString()}G)`);
        return false;
      }
      this.state.interiorModules[modId] = true;
      window.NojiAudio.playSfx('discover');
      this.addJournal(`캠퍼밴 실내에 [${mod.name}] 모듈을 커스텀 시공했다!`);
      this.notify(`🛠️ [${mod.name}] 실내 시공 완료! 차박 인테리어가 한층 더 럭셔리해졌습니다!`);
      this.save();
      return true;
    }

    enterCamperInterior() {
      const v = this.getActiveVehicleInfo();
      if (!v || !v.hasInterior) {
        this.notify('🚙 구형 지프 XJ는 기본 시트 구조입니다. [폭스바겐 T1 · 디펜더 110 · 유니모그 U5023]을 출고하면 실내 차박 라운지가 열립니다!');
        return false;
      }
      this.state.player.inJeep = true;
      this.state.player.flashlightBattery = 100;
      this.state.player.targetX = null;
      this.state.player.targetY = null;
      this.interiorState.active = true;
      window.NojiAudio.playSfx('carLock');
      if (this.onOpenInterior) this.onOpenInterior();
      return true;
    }

    exitCamperInterior() {
      this.interiorState.active = false;
      const p = this.state.player;
      p.inJeep = false;
      p.pose = 'stand';
      if (this.jeep) {
        p.x = this.jeep.x + 28;
        p.y = this.jeep.y + 54;
      }
      window.NojiAudio.playSfx('place');
    }

    interiorBrewEspresso() {
      const hasGalley = Boolean(this.state.interiorModules.espresso_galley);
      this.state.stats.warmth = 100;
      this.state.stats.serenity = 100;
      this.state.stats.satiety = clamp(this.state.stats.satiety + (hasGalley ? 26 : 14), 0, 100);
      this.state.player.hp = 100;
      window.NojiAudio.playSfx('cook');
      this._progressQuests('cook', 'pour_over_coffee', 1);
      if (this.isSeoyeonPresent() && !this.state.family.married) {
        this.gainAffection(hasGalley ? 5 : 3, '차창 밖 풍경을 보며 따뜻한 차박 에스프레소를 나누었습니다');
      } else {
        this.notify(
          hasGalley
            ? '☕ 라마르조코 리네아 미니에서 진한 황금빛 크레마 에스프레소를 추출했습니다! (온기·평온 100%)'
            : '☕ 차박 주전자로 따뜻한 모닝 커피를 내려 마셨습니다!'
        );
      }
      return true;
    }

    // ========================================================================
    // 텐트 스킨 구매 및 적용 시스템 (골드 & 개라지 한정 보석 스킨 지원)
    // ========================================================================
    buyTentSkin(skinId, useGems = false) {
      const skin = window.NojiData.TENT_SKINS.find((s) => s.id === skinId);
      if (!skin) return false;
      if (this.state.ownedSkins[skinId]) {
        return this.applyTentSkin(skinId);
      }

      const mustUseGems = useGems || (skin.price === 0 && skin.gemPrice > 0);
      if (mustUseGems) {
        if (!skin.gemPrice || !this.spendGems(skin.gemPrice)) {
          this.notify(`💎 솔방울 보석이 부족합니다. (필요: ${skin.gemPrice}💎 / 보유: ${this.state.gems}💎)`);
          return false;
        }
      } else {
        if (!this.spendGold(skin.price)) {
          this.notify(`🪙 캠핑 골드가 부족합니다. (필요: ${skin.price.toLocaleString()}G / 보유: ${this.state.gold.toLocaleString()}G)`);
          return false;
        }
      }

      this.state.ownedSkins[skinId] = true;
      this.applyTentSkin(skinId);
      window.NojiAudio.playSfx('discover');
      this.addJournal(`감성 텐트 스킨 [${skin.name}]을(를) 새로 장만해 텐트에 입혔다.`);
      return true;
    }

    applyTentSkin(skinId) {
      if (!this.state.ownedSkins[skinId]) return false;
      const skin = window.NojiData.TENT_SKINS.find((s) => s.id === skinId);
      this.state.activeTentSkin = skinId;
      this.getPlacedGearList().forEach((g) => {
        const info = this.getGearInfo(g.gearId);
        if (info && info.category === 'shelter') {
          g.skinId = skinId;
        }
      });
      window.NojiAudio.playSfx('place');
      this.notify(`🎨 내 박지의 텐트 스킨을 [${skin ? skin.name : skinId}](으)로 적용했습니다!`);
      return true;
    }

    // ========================================================================
    // 여자 노지 캠퍼 히로인 「한서연」 · 스타듀밸리식 5막 드라마틱 서사 시스템!
    // ========================================================================
    _spawnNPCCamp(forceHeroine) {
      if (this.npcVisit && this.npcVisit.active && !forceHeroine) return;
      const fam = this.state.family;

      const spawnSeoyeon = forceHeroine || (!fam.companionActive && !fam.married && Math.random() < 0.42);
      const npcs = window.NojiData.NPCS;
      const chosen = npcs[Math.floor(Math.random() * npcs.length)];

      for (let tries = 0; tries < 40; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 640 + Math.random() * 210;
        const nx = CAMP_CENTER.x + Math.cos(ang) * r;
        const ny = CAMP_CENTER.y + Math.sin(ang) * r * 0.72;

        if (nx < 260 || nx > this.width - 260 || ny < 240 || ny > this.height - 220) continue;
        if (this.getWaterFactor(nx, ny) > -0.38) continue;
        if (dist(nx, ny, this.jeep.x, this.jeep.y) < 340) continue;
        if (this.trees.some((t) => dist(nx, ny, t.x, t.y) < 90)) continue;

        const dirLabel = nx > CAMP_CENTER.x ? '동쪽' : '서쪽';

        if (spawnSeoyeon) {
          fam.metSeoyeon = true;
          this.npcVisit = {
            active: true,
            isHeroine: true,
            npcId: 'seoyeon',
            x: nx,
            y: ny,
            life: 210
          };
          const totalWood = (this.state.inventory.firewood || 0) + (this.state.inventory.twig || 0);
          if (totalWood < 3) {
            this.addItem('firewood', 3);
            this.notify(`💛 ${dirLabel} 숲가에 다큐 사진작가 백패커 [한서연]님이 텐트를 쳤습니다! "불씨가 약해 보여 장작 3개 두고 가요!"`);
          } else {
            this.notify(`💛 ${dirLabel} 강변 숲가에 라이카 필름카메라를 든 [한서연]님이 박지를 폈습니다! 다가가 인사해보세요.`);
          }
        } else {
          this.npcVisit = {
            active: true,
            isHeroine: false,
            npcId: chosen.id,
            x: nx,
            y: ny,
            life: 175,
            talked: false,
            ateTogether: false,
            drankTogether: false
          };
          this.notify(`🏕️ 멀찍이 떨어진 ${dirLabel} 숲가에 이웃 캠퍼 [${chosen.name}]님이 박지를 폈습니다.`);
        }
        return;
      }
    }

    _updateFamilyAI(dt) {
      const p = this.state.player;
      const fam = this.state.family;

      Object.keys(this._heroineActionCooldowns).forEach((k) => {
        if (this._heroineActionCooldowns[k] > 0) {
          this._heroineActionCooldowns[k] = Math.max(0, this._heroineActionCooldowns[k] - dt);
        }
      });

      if (this.seoyeonEntity) {
        const sy = this.seoyeonEntity;
        sy.aiTimer -= dt;

        if (this.threat && this.threat.active && this.threat.type === 'boar' && this.timers.heroineHelp <= 0) {
          this.timers.heroineHelp = 14;
          this.threat.stunTimer = 1.6;
          this.spawnFloatingText(sy.x, sy.y - 96, '🔔 서연의 베어벨 & 섬광 지원! (멧돼지 경직!)', '#ffe58f');
          this.notify('💛 서연님이 호루라기와 랜턴 섬광으로 멧돼지의 시선을 끌어 경직시켰습니다! 지금 도끼로 공격하세요!');
        }
        if (this.timers.heroineHelp > 0) this.timers.heroineHelp -= dt;

        if (sy.aiTimer <= 0) {
          sy.aiTimer = 3.2 + Math.random() * 2.8;
          const freeChair = this.getPlacedGearList().find((g) => {
            const info = this.getGearInfo(g.gearId);
            return info && info.isChair && g.uid !== p.seatedUid;
          });

          if (freeChair && Math.random() < 0.65) {
            const d = dist(sy.x, sy.y, freeChair.x, freeChair.y);
            if (d < 16) {
              const rot = (((freeChair.rot || 0) % 4) + 4) % 4;
              sy.x = freeChair.x;
              sy.y = freeChair.y + (rot === 2 ? -2 : 4);
              sy.vx = 0;
              sy.vy = 0;
              sy.pose = 'sit';
              sy.seatedUid = freeChair.uid;
              sy.dir = (rot * 2) % 8;
              sy.facing = rot === 3 ? -1 : 1;
            } else {
              sy.pose = 'stand';
              sy.seatedUid = null;
              sy.vx = ((freeChair.x - sy.x) / d) * 115;
              sy.vy = ((freeChair.y - sy.y) / d) * 115;
              sy.dir = vecToDir8(sy.vx, sy.vy);
              sy.facing = sy.vx >= 0 ? 1 : -1;
            }
          } else {
            sy.pose = 'stand';
            sy.seatedUid = null;
            const targetX = CAMP_CENTER.x + (Math.random() * 180 - 60);
            const targetY = CAMP_CENTER.y + (Math.random() * 110 - 20);
            const d = dist(sy.x, sy.y, targetX, targetY);
            if (d > 24 && Math.random() < 0.55) {
              sy.vx = ((targetX - sy.x) / d) * 95;
              sy.vy = ((targetY - sy.y) / d) * 95;
              sy.dir = vecToDir8(sy.vx, sy.vy);
              sy.facing = sy.vx >= 0 ? 1 : -1;
            } else {
              sy.vx = 0;
              sy.vy = 0;
              sy.dir = vecToDir8(p.x - sy.x, p.y - sy.y);
              sy.facing = p.x >= sy.x ? 1 : -1;
            }
          }
        }

        if (sy.pose !== 'sit' && Math.hypot(sy.vx, sy.vy) > 1) {
          const nx = sy.x + sy.vx * dt;
          const ny = sy.y + sy.vy * dt;
          if (this.isWalkable(nx, ny)) {
            sy.x = nx;
            sy.y = ny;
          } else {
            sy.vx = 0;
            sy.vy = 0;
          }
        }
      }

      if (this.childEntity && fam.hasChild) {
        const ch = this.childEntity;
        ch.aiTimer -= dt;
        const dDad = dist(ch.x, ch.y, p.x, p.y);

        if (dDad > 175) {
          ch.vx = ((p.x - ch.x) / dDad) * 165;
          ch.vy = ((p.y - ch.y) / dDad) * 165;
          ch.dir = vecToDir8(ch.vx, ch.vy);
          ch.facing = ch.vx >= 0 ? 1 : -1;
        } else if (ch.aiTimer <= 0) {
          ch.aiTimer = 2.2 + Math.random() * 2.5;
          if (Math.random() < 0.5) {
            ch.vx = 0;
            ch.vy = 0;
            ch.dir = vecToDir8(p.x - ch.x, p.y - ch.y);
            ch.facing = p.x >= ch.x ? 1 : -1;
          } else {
            const ang = Math.random() * Math.PI * 2;
            ch.vx = Math.cos(ang) * 75;
            ch.vy = Math.sin(ang) * 75;
            ch.dir = vecToDir8(ch.vx, ch.vy);
            ch.facing = ch.vx >= 0 ? 1 : -1;
          }
        }

        if (Math.hypot(ch.vx, ch.vy) > 1) {
          const nx = ch.x + ch.vx * dt;
          const ny = ch.y + ch.vy * dt;
          if (this.isWalkable(nx, ny)) {
            ch.x = nx;
            ch.y = ny;
          } else {
            ch.vx = 0;
            ch.vy = 0;
          }
        }
      }

      if (this.dogEntity && fam.hasDog) {
        const dg = this.dogEntity;
        dg.aiTimer -= dt;
        this.timers.dogSniff -= dt;

        const dOwner = dist(dg.x, dg.y, p.x, p.y);
        if (dOwner > 195) {
          dg.pose = 'walk';
          dg.vx = ((p.x - 36 - dg.x) / dOwner) * 195;
          dg.vy = ((p.y + 22 - dg.y) / dOwner) * 195;
          dg.dir = vecToDir8(dg.vx, dg.vy);
          dg.facing = dg.vx >= 0 ? 1 : -1;
        } else if (this.timers.dogSniff <= 0 && this.treasureSpot && this.treasureSpot.active && !this.treasureSpot.uncovered) {
          this.timers.dogSniff = 28 + Math.random() * 14;
          const dxT = this.treasureSpot.x - dg.x;
          const dyT = this.treasureSpot.y - dg.y;
          const dT = Math.hypot(dxT, dyT);
          dg.dir = vecToDir8(dxT, dyT);
          dg.facing = dxT >= 0 ? 1 : -1;
          if (dT < 170) {
            this.treasureSpot.uncovered = true;
            window.NojiAudio.playSfx('dogBark');
            this.spawnFloatingText(dg.x, dg.y - 48, '🐕 멍멍!! 초코가 땅속 보물을 파냈어요!!', '#ffe066');
            this.notify('🐕 초코가 앞발로 흙을 파헤쳐 반짝이는 보물/분실물을 찾아냈습니다!!');
          } else {
            dg.vx = (dxT / dT) * 125;
            dg.vy = (dyT / dT) * 125;
            dg.dir = vecToDir8(dg.vx, dg.vy);
            dg.aiTimer = 2.2;
            window.NojiAudio.playSfx('dogBark');
            const dirStr = `${dyT < -80 ? '북' : (dyT > 80 ? '남' : '')}${dxT < -80 ? '서' : (dxT > 80 ? '동' : '')}` || '근처';
            this.spawnFloatingText(dg.x, dg.y - 46, `🐕 킁킁! (${dirStr}쪽 냄새 추적!)`, '#ffd8a8');
          }
        } else if (dg.aiTimer <= 0) {
          dg.aiTimer = 2.4 + Math.random() * 3.0;
          const litFire = this.getPlacedGearList().find((g) => this.getGearInfo(g.gearId)?.category === 'fire' && g.lit);
          if (litFire && dist(p.x, p.y, litFire.x, litFire.y) < 170 && Math.random() < 0.48) {
            dg.vx = 0;
            dg.vy = 0;
            dg.pose = 'sleep';
          } else if (Math.random() < 0.45) {
            dg.vx = 0;
            dg.vy = 0;
            dg.pose = 'stand';
            dg.dir = vecToDir8(p.x - dg.x, p.y - dg.y);
            dg.facing = p.x >= dg.x ? 1 : -1;
          } else {
            dg.pose = 'walk';
            const ang = Math.random() * Math.PI * 2;
            dg.vx = Math.cos(ang) * 90;
            dg.vy = Math.sin(ang) * 90;
            dg.dir = vecToDir8(dg.vx, dg.vy);
            dg.facing = dg.vx >= 0 ? 1 : -1;
          }
        }

        if (dg.pose !== 'sleep' && Math.hypot(dg.vx, dg.vy) > 1) {
          const nx = dg.x + dg.vx * dt;
          const ny = dg.y + dg.vy * dt;
          if (this.isWalkable(nx, ny)) {
            dg.x = nx;
            dg.y = ny;
          } else {
            dg.vx = 0;
            dg.vy = 0;
          }
        }
      }
    }

    // 챕터별 호감도 상한 게이트 (스토리 컷신을 감상해야 다음 막으로 호감도가 개방되어 극적 몰입감 유지!)
    _getAffectionCapForChapter() {
      const ch = this.state.family.storyChapter || 0;
      if (ch === 0) return 28;
      if (ch === 1) return 55;
      if (ch === 2) return 82;
      if (ch === 3) return 96;
      return 100;
    }

    gainAffection(amount, reasonText, bypassCap = false) {
      const fam = this.state.family;
      fam.metSeoyeon = true;
      const cap = bypassCap ? 100 : this._getAffectionCapForChapter();
      const prev = fam.affection || 0;
      fam.affection = clamp(Math.max(prev, Math.min(cap, prev + amount)), 0, 100);

      const nextStatus = this.getNextHeartChapterStatus();
      if (nextStatus && nextStatus.ready) {
        this.notify(`🎬 [서연 드라마 에피소드 개방!] '${nextStatus.chapter.title}' 조건 달성! [💕 인연·가족]에서 컷신을 감상하세요!`);
      } else if (fam.affection >= cap && cap < 100) {
        this.notify(`💛 ${reasonText || '서연님과 가까워졌습니다'} (호감도 ${fam.affection}% · 다음 스토리 막을 개방해보세요!)`);
      } else if (reasonText) {
        this.notify(`💛 ${reasonText} (서연 호감도 ${fam.affection}%)`);
      }
    }

    getNextHeartChapterStatus() {
      const fam = this.state.family;
      const chapters = window.NojiData.HEROINE.heartChapters || [];
      const idx = fam.storyChapter || 0;
      if (idx >= chapters.length) return null;

      const ch = chapters[idx];
      const s = this.state;
      const missing = [];

      if ((fam.affection || 0) < ch.reqAffection) missing.push(`호감도 ${ch.reqAffection}% (현재 ${Math.round(fam.affection || 0)}%)`);
      if (ch.reqDay && s.day < ch.reqDay) missing.push(`${ch.reqDay}일차 이상 (현재 ${s.day}일차)`);
      if (ch.reqPhotos && (s.photoAlbum || []).length < ch.reqPhotos) missing.push(`절경 필름 사진 ${ch.reqPhotos}장 촬영`);
      if (ch.reqLevel && s.level < ch.reqLevel) missing.push(`캠퍼 Lv.${ch.reqLevel} 달성`);
      if (ch.reqRingBox && !fam.ringCrafted && !(s.inventory.proposal_ring_box > 0)) {
        missing.push('자작나무 수제 각인 반지함 제작 필요');
      }

      return {
        chapter: ch,
        ready: missing.length === 0,
        missing
      };
    }

    craftProposalRingBox() {
      const fam = this.state.family;
      if (fam.ringCrafted || (this.state.inventory.proposal_ring_box || 0) > 0) {
        this.notify('💍 이미 세상에 단 하나뿐인 [자작나무 수제 각인 반지함]을 완성했습니다!');
        return true;
      }
      if (!this.state.ownedGear.bush_knife) {
        this.notify('🗡️ 반지함을 정교하게 조각하려면 기어샵의 [헬레 테마가미 나이프]가 필요합니다.');
        return false;
      }
      if ((this.state.inventory.birch_log || 0) < 2) {
        this.notify('🪵 [자작나무 원목 2개]가 필요합니다. 인제 자작나무 숲이나 설원에서 벌목하거나 보급받으세요!');
        return false;
      }
      const hasGoldRingRelic = Boolean(this.state.treasuresFound.gold_ring);
      if (!hasGoldRingRelic && (this.state.gold || 0) < 800) {
        this.notify('🪙 순금 반지 세공 비용 800G(또는 노지 24K 금반지 발굴 기록)가 필요합니다.');
        return false;
      }

      this.useItem('birch_log', 2);
      if (!hasGoldRingRelic) this.spendGold(800);
      this.addItem('proposal_ring_box', 1);
      fam.ringCrafted = true;

      window.NojiAudio.playSfx('discover');
      this.addJournal('모닥불 불빛 아래 헬레 나이프로 하얀 자작나무 원목을 밤새 깎아 서연에게 줄 [수제 각인 반지함]을 완성했다.');
      this.notify('💍 [자작나무 수제 각인 반지함] 제작 성공!! 이제 제4막 프러포즈 에피소드를 진행할 수 있습니다!');
      this.save();
      return true;
    }

    triggerNextHeartChapter() {
      const status = this.getNextHeartChapterStatus();
      if (!status) return false;
      if (!status.ready) {
        this.notify(`🔒 조건 미달성: ${status.missing.join(' · ')}`);
        return false;
      }

      const fam = this.state.family;
      const ch = status.chapter;
      fam.storyChapter = ch.chapter;

      if (ch.chapter === 1) {
        this.addGold(350);
        fam.affection = Math.max(fam.affection, 25);
        this.addJournal(`[연애 제1막] 빗속에서 꺼진 스토브 대신 건넨 커피 한 잔으로 한서연과 서로의 이름을 나누었다.`);
      } else if (ch.chapter === 2) {
        fam.companionActive = true;
        if (this.npcVisit && this.npcVisit.isHeroine) this.npcVisit = null;
        this._syncFamilyEntities();
        this.addGems(30);
        fam.affection = Math.max(fam.affection, 50);
        this.addJournal(`[연애 제2막] 새벽 물안개 전망대에서 상처를 나눈 뒤, 서연이 내 차량 조수석에 타고 전국 노지를 함께 여행하기로 했다!`);
      } else if (ch.chapter === 3) {
        this.addGems(50);
        fam.affection = Math.max(fam.affection, 78);
        this.addJournal(`[연애 제3막] 칠흑 같은 밤 숲길에서 발목을 삐끗한 서연을 후레쉬 불빛으로 구출하고 정식 연인이 되었다!`);
      } else if (ch.chapter === 4) {
        fam.affection = 100;
        this.addJournal(`[연애 제4막] 쏟아지는 은하수 아래 직접 깎은 자작나무 반지함을 건네며 프러포즈했고, 서연이 눈물로 승낙했다!`);
      }

      this.heartEventState = { active: true, chapterData: ch };
      window.NojiAudio.playSfx('discover');
      if (this.onHeartEvent) this.onHeartEvent(ch);
      this.save();
      return ch;
    }

    closeHeartEvent() {
      this.heartEventState = { active: false, chapterData: null };
    }

    isSeoyeonPresent() {
      return Boolean(this.seoyeonEntity) || Boolean(this.npcVisit && this.npcVisit.active && this.npcVisit.isHeroine);
    }

    interactHeroine() {
      const p = this.state.player;
      if (this.seoyeonEntity) {
        p.dir = vecToDir8(this.seoyeonEntity.x - p.x, this.seoyeonEntity.y - p.y);
        p.facing = this.seoyeonEntity.x >= p.x ? 1 : -1;
        if (this.seoyeonEntity.pose !== 'sit') {
          this.seoyeonEntity.dir = vecToDir8(p.x - this.seoyeonEntity.x, p.y - this.seoyeonEntity.y);
          this.seoyeonEntity.facing = p.x >= this.seoyeonEntity.x ? 1 : -1;
        }
      } else if (this.npcVisit && this.npcVisit.isHeroine) {
        p.x = this.npcVisit.x + 48;
        p.y = this.npcVisit.y + 6;
        p.facing = -1;
        p.dir = 6;
        p.pose = 'sit';
      }
      if (this.onOpenHeroine) this.onOpenHeroine();
    }

    giveHeroineGift(itemId) {
      const fam = this.state.family;
      if (!this.isSeoyeonPresent()) {
        this.notify('현재 서연님이 박지에 없습니다. 먼저 무전기로 초대해보세요!');
        return null;
      }
      if (fam.lastGiftDay === this.state.day) {
        this.notify('🎁 오늘은 이미 서연님에게 마음을 담은 선물을 건넸습니다. (텐트/차박 숙면 후 다음 날 다시 선물 가능)');
        return '“오늘 주신 선물만으로도 마음이 벅차요! 내일 아침에 또 이야기 나눠요 😊”';
      }
      const info = window.NojiData.ITEMS[itemId];
      if (!info || (this.state.inventory[itemId] || 0) <= 0) {
        this.notify('선물할 아이템이 배낭에 없습니다.');
        return null;
      }

      this.useItem(itemId, 1);
      fam.lastGiftDay = this.state.day;
      const isFav = (window.NojiData.HEROINE.favoriteGifts || []).includes(itemId);
      const gain = isFav ? 11 : 5;
      window.NojiAudio.playSfx(isFav ? 'discover' : 'pickup');
      this.gainAffection(gain, isFav ? `취향 저격 선물 [${info.name}]에 서연님이 감동했습니다!` : `[${info.name}] 선물을 정성껏 건넸습니다`);

      return isFav
        ? `“세상에... 제가 제일 좋아하는 [${info.name}]이잖아요!! 제 취향을 어떻게 이렇게 꼭 기억해 주셨어요? 너무 감동이에요 💕”`
        : `“저를 생각해서 챙겨주신 [${info.name}], 소중히 간직할게요. 고마워요!”`;
    }

    heroineAction(type) {
      const fam = this.state.family;
      const curDay = this.state.day;

      if (type === 'talk') {
        if (fam.lastTalkDay === curDay && !fam.married) {
          return '“오늘 나눈 진솔한 이야기들을 모닥불 보면서 곱씹어보고 있어요. 내일 또 깊은 이야기 들려주세요 😊” (깊은 대화 호감도는 하루 1회 상승합니다)';
        }
        fam.lastTalkDay = curDay;
        if (!fam.married) {
          this.gainAffection(7, `${curDay}일차 진솔한 모닥불 대화를 나누었습니다`);
        }
        window.NojiAudio.playSfx('pickup');
        if (fam.married) {
          return '“여보, 우리 가족이 함께 빗소리 들으며 캠핑할 수 있어서 매일이 영화 같은 날들이에요 💕”';
        }
        if ((fam.storyChapter || 0) >= 3) {
          return '“어둠 속에서 당신이 비춰준 후레쉬 불빛을 평생 잊지 못할 거예요. 이제 당신 없는 노지는 상상도 안 돼요.”';
        }
        if ((fam.storyChapter || 0) >= 2) {
          return '“당신 차 조수석에 앉아 창밖 산능선을 찍을 때가 가장 설레요. 다음엔 또 어디로 떠나볼까요?”';
        }
        return '“처음엔 낯선 분이라 조심스러웠는데, 조용히 불씨를 돌보시는 모습이 참 믿음직스러워요.”';
      }

      if (type === 'dine') {
        if (fam.lastDineDay === curDay) {
          return '“오늘 함께 마신 커피 향기가 아직도 입안에 은은하게 남아 있어요 ☕ (티타임은 하루 1회)”';
        }
        fam.lastDineDay = curDay;
        this.state.stats.satiety = clamp(this.state.stats.satiety + 36, 0, 100);
        this.state.stats.warmth = clamp(this.state.stats.warmth + 30, 0, 100);
        this.state.stats.serenity = 100;
        window.NojiAudio.playSfx('cheers');
        if (!fam.married) {
          this.gainAffection(6, '서연님과 시에라컵을 부딪히며 따뜻한 티타임을 가졌습니다');
        }
        return '“따뜻한 시에라컵 온기가 손끝까지 전해지네요. 오늘 하루 중 제일 평화로운 순간이에요 ☕💛”';
      }

      if (type === 'wedding') {
        if ((fam.storyChapter || 0) < 4 || fam.affection < 100 || fam.married) {
          this.notify('💍 결혼식을 올리려면 [제1막~제4막 스토리 이벤트]와 [수제 자작나무 반지함 프러포즈]를 먼저 완료해야 합니다!');
          return null;
        }
        this.triggerWeddingCeremony();
        return '자작나무 숲 스몰웨딩 결혼식을 시작합니다!';
      }

      if (type === 'start_child') {
        if (!fam.married || fam.hasChild) return null;
        fam.hasChild = true;
        fam.childStep = 1;
        this._syncFamilyEntities();
        window.NojiAudio.playSfx('discover');
        this.addJournal('서연과 결혼 후 눈에 넣어도 안 아픈 아이 [하늘이]와 함께 첫 가족 노지캠핑을 나왔다! 하나씩 자연과 캠핑을 가르쳐주자.');
        this.notify('👶 귀여운 아이 [하늘이]와 함께하는 첫 가족 노지캠핑이 시작되었습니다! [자연학교 1교시: 모닥불 피우기]에 도전해보세요!');
        return '“아빠 엄마! 하늘이도 모닥불 피우는 거랑 낚시하는 거 빨리 배워보고 싶어요!! 🌱”';
      }

      return null;
    }

    _checkCoupleAndChildMissions(eventType, detailId) {
      const fam = this.state.family;

      if (this.isSeoyeonPresent() && !fam.married) {
        window.NojiData.HEROINE.coupleMissions.forEach((m) => {
          if (fam.coupleMissionsDone[m.id]) return;
          let matched = false;
          if (m.type === 'cook' && eventType === 'cook' && detailId === m.target) matched = true;
          if (m.type === 'cook_any' && eventType === 'cook' && m.targets.includes(detailId)) matched = true;
          if (m.type === 'travel_together' && eventType === 'travel' && fam.companionActive) matched = true;
          if (m.type === 'stargaze' && eventType === 'stargaze') matched = true;

          if (matched) {
            fam.coupleMissionsDone[m.id] = true;
            const gReward = m.goldReward || m.pointsReward || 320;
            this.addGold(gReward);
            window.NojiAudio.playSfx('discover');
            this.addJournal(`[서연과의 동행 미션 달성] ${m.title} — 잊지 못할 둘만의 노지 추억이 쌓였다.`);
            this.gainAffection(m.affectionReward, `커플 미션 [${m.title}] 달성! (+${gReward}G)`);
          }
        });
      }

      if (fam.married && fam.hasChild && !fam.childGraduated) {
        const curMission = window.NojiData.HEROINE.childMissions.find((cm) => cm.step === fam.childStep);
        if (!curMission) return;

        let cleared = false;
        if (curMission.id === 'kid_fire' && eventType === 'fire') cleared = true;
        if (curMission.id === 'kid_smore' && eventType === 'cook' && ['campfire_smore', 'roasted_sweet_potato'].includes(detailId)) cleared = true;
        if (curMission.id === 'kid_fish' && eventType === 'fish') cleared = true;
        if (curMission.id === 'kid_star' && eventType === 'stargaze') cleared = true;
        if (curMission.id === 'kid_lnt' && eventType === 'lnt') cleared = true;

        if (cleared) {
          const gReward = curMission.goldReward || curMission.pointsReward || 450;
          this.addGold(gReward);
          this.state.harmony += 12;
          window.NojiAudio.playSfx('discover');

          if (this.childEntity) {
            this.spawnFloatingText(this.childEntity.x, this.childEntity.y - 95, `🎉 자연학교 ${curMission.step}교시 수료!`, '#ffe066');
          }
          this.addJournal(`${curMission.title} 완료! 하늘이: ${curMission.kidDialogue}`);

          if (fam.childStep >= 5) {
            fam.childGraduated = true;
            fam.childStep = 6;
            this.state.ownedSkins.midnight_constellation = true;
            this.addGems(80);
            this.notify('🏆 [아이 캠핑 자연학교 전 과정 수료!!] 특별 보상으로 [미드나잇 아스트랄 골드 스킨]과 +80💎이 해금되었습니다!');
          } else {
            fam.childStep += 1;
            const nextM = window.NojiData.HEROINE.childMissions.find((cm) => cm.step === fam.childStep);
            this.notify(`🌱 하늘이 교육 성공! ${curMission.kidDialogue} (+${gReward}G) → 다음 미션: ${nextM ? nextM.title : ''}`);
          }
        }
      }
    }

    triggerWeddingCeremony() {
      const fam = this.state.family;
      fam.married = true;
      fam.companionActive = true;
      fam.storyChapter = Math.max(4, fam.storyChapter || 4);
      this.state.ownedGear.bell_tent = Math.max(1, this.state.ownedGear.bell_tent || 0);
      this.state.ownedSkins.pendleton_navajo = true;
      this.addGold(1200);
      this.addGems(100);

      this._syncFamilyEntities();
      this.weddingState.active = true;

      window.NojiAudio.playSfx('cheers');
      setTimeout(() => window.NojiAudio.playSfx('discover'), 350);

      this.addJournal('자작나무 숲 가랜드 불빛 아래서 한서연과 백년가약을 맺었다! 이웃 캠퍼들이 노르디스크 아스가르드 벨텐트와 나탈디자인 나바호 스킨을 결혼 선물로 주었다.');

      if (this.onWedding) {
        this.onWedding();
      }
    }

    // ========================================================================
    // 일반 이웃 캠퍼 NPC 교류
    // ========================================================================
    interactNPC() {
      if (!this.npcVisit || !this.npcVisit.active) return;
      if (this.npcVisit.isHeroine) {
        this.interactHeroine();
        return;
      }
      const p = this.state.player;
      p.x = this.npcVisit.x + 54;
      p.y = this.npcVisit.y + 8;
      p.facing = -1;
      p.dir = 6;
      p.pose = 'sit';
      if (this.onOpenNPC) this.onOpenNPC(this.npcVisit);
    }

    npcDoAction(actionType) {
      if (!this.npcVisit || !this.npcVisit.active || this.npcVisit.isHeroine) return null;
      const info = window.NojiData.NPCS.find((n) => n.id === this.npcVisit.npcId);
      if (!info) return null;

      if (actionType === 'talk') {
        const line = info.talkLines[Math.floor(Math.random() * info.talkLines.length)];
        if (!this.npcVisit.talked) {
          this.npcVisit.talked = true;
          this.addGold(35);
          this.gainMastery('nature', 12);
          this.gainXp(10);
          window.NojiAudio.playSfx('pickup');
        }
        return line;
      }

      if (actionType === 'eat') {
        if (this.npcVisit.ateTogether) return null;
        this.npcVisit.ateTogether = true;
        this.state.stats.satiety = clamp(this.state.stats.satiety + 42, 0, 100);
        this.state.stats.warmth = clamp(this.state.stats.warmth + 24, 0, 100);
        this.state.stats.serenity = clamp(this.state.stats.serenity + 28, 0, 100);
        this.addGold(65);
        this.gainMastery('cooking', 16);
        this.gainXp(20);

        if (info.giftItem) this.addItem(info.giftItem, 2);
        const giftName = window.NojiData.ITEMS[info.giftItem]?.name || '보급품';
        window.NojiAudio.playSfx('cook');
        this.spawnFloatingText(this.npcVisit.x, this.npcVisit.y - 68, `🍲 ${info.foodName} 함께 식사!`, '#ffe299');
        this.addJournal(`[${info.name}]님과 모닥불에 둘러앉아 [${info.foodName}]을(를) 나눠 먹었다.`);
        return `[${info.foodName}]을(를) 맛있게 나눠 먹었습니다! 답례로 [${giftName} 2개]와 +65G를 받았습니다.`;
      }

      if (actionType === 'drink') {
        if (this.npcVisit.drankTogether) return null;
        this.npcVisit.drankTogether = true;
        this.state.stats.warmth = clamp(this.state.stats.warmth + 36, 0, 100);
        this.state.stats.serenity = clamp(this.state.stats.serenity + 35, 0, 100);
        this.state.player.hp = 100;
        this.addGold(75);
        this.gainXp(22);

        window.NojiAudio.playSfx('cheers');
        this.spawnFloatingText(this.npcVisit.x, this.npcVisit.y - 68, `🥂 짠—! (${info.drinkName})`, '#ffd88a');
        this.addJournal(`[${info.name}]님과 모닥불 앞에서 [${info.drinkName}] 잔을 기울였다.`);
        return `모닥불 앞에서 [${info.drinkName}] 잔을 기울이며 깊은 정취를 나누었습니다! (+75G)`;
      }
      return null;
    }

    // ========================================================================
    // 야간 멧돼지 & 반달가슴곰 습격 미션 + 지프 대피 + 중환자실(ICU)
    // ========================================================================
    spawnNightThreat(forcedType) {
      if (this.threat && this.threat.active) return;
      if (this.icuState.active || this.weddingState.active) return;

      const p = this.state.player;
      const type = forcedType || (Math.random() < 0.64 ? 'boar' : 'bear');

      const angToJeep = Math.atan2(this.jeep.y - p.y, this.jeep.x - p.x);
      let sx = p.x + 520;
      let sy = p.y;

      for (let tries = 0; tries < 25; tries++) {
        const ang = angToJeep + Math.PI + (Math.random() - 0.5) * 2.0;
        const distSpawn = type === 'bear' ? 580 : 510;
        const tx = clamp(p.x + Math.cos(ang) * distSpawn, 160, this.width - 160);
        const ty = clamp(p.y + Math.sin(ang) * distSpawn, 180, this.height - 150);
        if (this.isWalkable(tx, ty) && dist(tx, ty, p.x, p.y) > 380) {
          sx = tx;
          sy = ty;
          break;
        }
      }

      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
      }
      if (this.fishing.active) this.cancelFishing();

      this.threat = {
        active: true,
        type,
        x: sx,
        y: sy,
        facing: p.x >= sx ? 1 : -1,
        hp: type === 'boar' ? 3 : 999,
        maxHp: type === 'boar' ? 3 : 999,
        lifeTimer: type === 'boar' ? 28 : 34,
        stunTimer: 0,
        windup: 0,
        charging: false,
        chargeCooldown: 2.2,
        outsideJeepTimer: 0
      };

      this.screenShake = type === 'bear' ? 0.65 : 0.32;

      if (type === 'boar') {
        window.NojiAudio.playSfx('boarSnort');
        this.notify('🐗 [야간 돌발 미션: 멧돼지 습격!] 도끼[Space/클릭]로 맞서 싸우거나 멀리(또는 🚙지프로) 도망치세요!!');
      } else {
        window.NojiAudio.playSfx('bearRoar');
        this.notify('🐻 [비상 경보: 반달가슴곰 출현!!] 도끼 불가!! 무조건 내 지프 차량(🚙)으로 달려가 탑승하세요!!');
      }
    }

    _updateThreat(dt) {
      if (!this.threat || !this.threat.active) return;
      const th = this.threat;
      const p = this.state.player;

      th.lifeTimer -= dt;

      if (p.inJeep) {
        th.outsideJeepTimer += dt;
        const dJeep = dist(th.x, th.y, this.jeep.x, this.jeep.y);
        if (dJeep > 155) {
          const dx = (this.jeep.x - th.x) / dJeep;
          const dy = (this.jeep.y - th.y) / dJeep;
          th.x += dx * 135 * dt;
          th.y += dy * 135 * dt;
          th.facing = dx >= 0 ? 1 : -1;
        }
        if (th.outsideJeepTimer >= 2.8) {
          const wasBear = th.type === 'bear';
          th.active = false;
          this.threat = null;
          const goldReward = wasBear ? 140 : 65;
          this.addGold(goldReward);
          this.gainXp(wasBear ? 26 : 15);
          window.NojiAudio.playSfx('discover');
          const vName = this.getActiveVehicleInfo().name.split('(')[0].trim();
          if (wasBear) {
            this.addJournal(`한밤중 반달가슴곰이 박지에 나타났으나 [${vName}] 문을 잠그고 대피해 구사일생했다!`);
            this.notify(`🚐 차 문을 단단히 잠가 반달가슴곰이 산속으로 물러갔습니다! 생존 보너스 (+${goldReward}G)`);
          } else {
            this.notify(`🚐 차량 안으로 대피해 멧돼지가 숲으로 사라졌습니다! (+${goldReward}G)`);
          }
        }
        return;
      }

      if (th.type === 'bear' && p.pose === 'walk' && dist(p.x, p.y, this.jeep.x, this.jeep.y) < 104) {
        this.interactJeep();
        return;
      }

      const dPlayer = dist(th.x, th.y, p.x, p.y);
      if (th.type === 'boar' && (dPlayer > 860 || th.lifeTimer <= 0)) {
        th.active = false;
        this.threat = null;
        this.addGold(55);
        this.gainXp(14);
        window.NojiAudio.playSfx('discover');
        this.notify('🐗 야생 멧돼지를 무사히 따돌렸습니다! (+55G)');
        return;
      }

      if (th.type === 'bear' && th.lifeTimer <= 0) {
        th.active = false;
        this.threat = null;
        this.notify('🐻 반달가슴곰이 어둠 속으로 물러갔습니다.');
        return;
      }

      if (th.stunTimer > 0) {
        th.stunTimer -= dt;
        return;
      }

      if (th.type === 'boar') {
        th.chargeCooldown -= dt;
        if (!th.charging && th.windup <= 0 && th.chargeCooldown <= 0 && dPlayer < 360) {
          th.windup = 0.48;
          window.NojiAudio.playSfx('boarSnort');
        }
        if (th.windup > 0) {
          th.windup -= dt;
          if (th.windup <= 0) {
            th.charging = true;
            th.chargeTimer = 0.85;
          }
          return;
        }
        if (th.charging) {
          th.chargeTimer -= dt;
          if (th.chargeTimer <= 0) {
            th.charging = false;
            th.chargeCooldown = 2.6;
          }
        }
      }

      const spd = th.type === 'bear' ? 195 : (th.charging ? 285 : 168);
      if (dPlayer > 1) {
        const dx = (p.x - th.x) / dPlayer;
        const dy = (p.y - th.y) / dPlayer;
        th.facing = dx >= 0 ? 1 : -1;
        const nx = th.x + dx * spd * dt;
        const ny = th.y + dy * spd * dt;
        if (this.isWalkable(nx, ny)) {
          th.x = nx;
          th.y = ny;
        } else {
          th.x += dx * spd * 0.6 * dt;
          th.y += dy * spd * 0.6 * dt;
        }
      }

      const hitRadius = th.type === 'bear' ? 68 : 54;
      if (dPlayer < hitRadius && this.hurtFlashTimer <= 0) {
        const dmg = th.type === 'bear' ? 55 : 35;
        p.hp = Math.max(0, (p.hp ?? 100) - dmg);
        this.hurtFlashTimer = 1.15;
        this.screenShake = 0.55;
        th.charging = false;
        th.chargeCooldown = 2.2;
        window.NojiAudio.playSfx('hit');

        if (dPlayer > 0.1) {
          const kx = p.x + ((p.x - th.x) / dPlayer) * 58;
          const ky = p.y + ((p.y - th.y) / dPlayer) * 58;
          if (this.isWalkable(kx, ky)) {
            p.x = kx;
            p.y = ky;
          }
        }

        this.spawnFloatingText(
          p.x,
          p.y - 96,
          th.type === 'bear' ? `💥 곰 습격!! (-${dmg} HP)` : `💥 멧돼지 돌진! (-${dmg} HP)`,
          '#ff5252'
        );

        if (p.hp <= 0) {
          this.triggerICUHospitalization(th.type);
        }
      }
    }

    attackThreatWithAxe() {
      const p = this.state.player;
      if (p.inJeep || this.icuState.active || this.policeStationState.active) return false;

      this.axeSwingTimer = 0.32;
      window.NojiAudio.playSfx('chop');

      // 도끼를 휘두를 때 근처에 민폐족이나 이웃 캠퍼가 서 있으면 실수로(또는 홧김에) 타격 -> 경찰 출동!
      if (this._checkHumanHitByAxe()) return true;

      if (!this.threat || !this.threat.active) return false;
      const th = this.threat;
      p.dir = vecToDir8(th.x - p.x, th.y - p.y);
      p.facing = th.x >= p.x ? 1 : -1;

      const d = dist(p.x, p.y, th.x, th.y);
      if (d > 148) {
        this.spawnFloatingText(p.x, p.y - 96, '🪓 조금 더 가까이에서 휘두르세요!', '#e0d6c3');
        return true;
      }

      if (th.type === 'bear') {
        window.NojiAudio.playSfx('bearRoar');
        this.screenShake = 0.4;
        this.spawnFloatingText(th.x, th.y - 110, '🛡️ 도끼가 안 통합니다!! 🚙지프로 뛰세요!!', '#ff6b6b');
        this.notify('🐻 반달가슴곰에게는 도끼가 통하지 않습니다!! 무조건 지프 차량(🚙)으로 도망치세요!!');
        return true;
      }

      const hasGoldAxe = Boolean(this.state.ownedGear.golden_axe);
      const dmg = hasGoldAxe ? 3 : (this.state.ownedGear.hultafors_axe ? 2 : 1);
      th.hp -= dmg;
      th.stunTimer = 0.85;
      th.charging = false;
      this.screenShake = 0.25;
      window.NojiAudio.playSfx('boarSnort');

      if (d > 0.1) {
        const bx = th.x + ((th.x - p.x) / d) * 88;
        const by = th.y + ((th.y - p.y) / d) * 88;
        if (this.isWalkable(bx, by)) {
          th.x = bx;
          th.y = by;
        }
      }

      this.spawnFloatingText(
        th.x,
        th.y - 88,
        hasGoldAxe ? `✨ 산신령 금도끼 일격필살!! (-${dmg})` : `🪓 오노 케즈루 도끼 강타! (-${dmg})`,
        '#ffd166'
      );

      if (th.hp <= 0) {
        th.active = false;
        this.threat = null;
        this.addItem('boar_meat', 2);
        this.addGold(120);
        this.gainMastery('bushcraft', 24);
        this.gainXp(25);
        window.NojiAudio.playSfx('discover');
        this.spawnFloatingText(p.x, p.y - 104, '🏆 멧돼지 퇴치! (+바비큐육 x2 · +120G)', '#ffe58f');
        this.addJournal('한밤중 박지를 습격한 야생 멧돼지를 도끼로 물리치고 바비큐용 고기를 얻었다!');
        this.notify('🐗 도끼로 야생 멧돼지를 물리쳤습니다! [야생 멧돼지 바비큐육 2개] & [+120G] 획득!');
      }
      return true;
    }

    interactJeep() {
      const p = this.state.player;
      const vehInfo = this.getActiveVehicleInfo();
      const shortName = vehInfo.name.split('(')[0].trim();

      if (p.inJeep) {
        if (this.threat && this.threat.active && this.threat.type === 'bear') {
          this.notify('🐻 아직 차 바로 밖에 반달가슴곰이 있습니다! 잠시만 기다리면 물러갑니다!');
          return;
        }
        if (this.interiorState.active) {
          this.exitCamperInterior();
        } else {
          p.inJeep = false;
          p.pose = 'stand';
          p.x = this.jeep.x + 28;
          p.y = this.jeep.y + 54;
          window.NojiAudio.playSfx('place');
        }
        this.notify(`${vehInfo.icon} [${shortName}] 문을 열고 다시 노지로 나왔습니다.`);
        return;
      }

      const neededCharge = (p.flashlightBattery ?? 100) < 99;
      p.flashlightBattery = 100;
      p.inJeep = true;
      p.targetX = null;
      p.targetY = null;
      window.NojiAudio.playSfx('carLock');

      if (this.threat && this.threat.active) {
        const withFam = this.seoyeonEntity ? '가족과 함께 ' : '';
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 110, `🔒 철컥! ${shortName} 도어 잠금 완료!`, '#a3f7b5');
        this.notify(`${vehInfo.icon} ${withFam}[${shortName}] 안으로 재빨리 대피해 문을 잠갔습니다! 밖의 맹수가 곧 물러갑니다...`);
        return;
      }

      // 엔드컨텐츠 #3: 캠퍼밴 / 디펜더 / 유니모그는 탑승 시 [실내 원목 차박 인테리어 뷰]로 입장!
      if (vehInfo.hasInterior) {
        this.enterCamperInterior();
        this.notify(`${vehInfo.icon} [${shortName}] 실내 차박 라운지에 입장했습니다! 창밖 풍경과 실내 커스텀을 즐겨보세요.`);
      } else {
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 106, '🔋 후레쉬 100% 완충 & 지프 탑승', '#ffe599');
        this.notify(
          neededCharge
            ? '🚙 지프 시거잭으로 후레쉬 배터리를 100% 완충했습니다! ([Space]로 하차)'
            : '🚙 1996 지프 체로키 XJ에 탑승했습니다. ([⛺ 기어·차고]에서 캠퍼밴·유니모그를 해금하면 실내 차박 뷰가 열립니다!)'
        );
      }
    }

    triggerICUHospitalization(causeType) {
      this.threat = null;
      this.cancelFishing();
      this.chopTask.active = false;
      this.interiorState.active = false;
      this.state.player.targetX = null;
      this.state.player.targetY = null;
      this.state.player.pose = 'stand';
      this.state.player.inJeep = false;

      this.icuState = { active: true, cause: causeType };
      const beastName = causeType === 'bear' ? '야생 반달가슴곰' : '야간 야생 멧돼지';
      this.addJournal(`한밤중에 마주친 [${beastName}]을(를) 피하지 못해 중환자실에 입원했다... 온몸에 통깁스를 감았다.`);
      if (this.onICU) this.onICU(causeType);
    }

    dischargeFromICU() {
      this.icuState.active = false;
      const s = this.state;
      const copay = Math.min(s.gold || 0, 120);
      this.spendGold(copay);

      s.day += 1;
      s.timeOfDay = 7.2;
      s.player.hp = 100;
      s.player.flashlightBattery = 100;
      s.player.flashlightOn = false;
      s.player.x = this.jeep.x + 40;
      s.player.y = this.jeep.y + 48;
      s.player.pose = 'stand';
      s.stats.warmth = 90;
      s.stats.satiety = 86;
      s.stats.serenity = 80;

      window.NojiAudio.playSfx('discover');
      this.notify(`🏥 무사히 퇴원하여 ${s.day}일차 아침 박지로 복귀했습니다! (응급 치료비 ${copay}G · 후레쉬 100% 완충)`);
      this.save();
    }

    toggleFlashlight() {
      const p = this.state.player;
      if (!p.flashlightOn && (p.flashlightBattery || 0) <= 0) {
        if ((this.state.inventory.battery_pack || 0) > 0) {
          this.useBatteryPack();
          p.flashlightOn = true;
          window.NojiAudio.playSfx('flashlight');
          return true;
        }
        this.notify('🪫 후레쉬 배터리가 방전되었습니다! 내 지프 차량(🚙)으로 가거나 건전지를 교체하세요.');
        return false;
      }
      p.flashlightOn = !p.flashlightOn;
      window.NojiAudio.playSfx('flashlight');
      return p.flashlightOn;
    }

    useBatteryPack() {
      if ((this.state.inventory.battery_pack || 0) <= 0) {
        this.notify('🔋 보유 중인 21700 충전지가 없습니다. 지프 차량(🚙)에서도 무료 충전이 가능합니다!');
        return false;
      }
      this.useItem('battery_pack', 1);
      this.state.player.flashlightBattery = 100;
      window.NojiAudio.playSfx('pickup');
      this.notify('🔋 새 리튬 충전지를 교체해 후레쉬 배터리가 100% 충전되었습니다!');
      return true;
    }

    // ========================================================================
    // 메인 시뮬레이션 루프
    // ========================================================================
    update(dt) {
      if (this.icuState.active || this.policeStationState.active || this.offroadState?.active || this.weddingState.active || this.vistaState.active || this.heartEventState.active) return;

      const s = this.state;
      const p = s.player;

      if (this.axeSwingTimer > 0) this.axeSwingTimer = Math.max(0, this.axeSwingTimer - dt);
      if (this.guitarTimer > 0) this.guitarTimer = Math.max(0, this.guitarTimer - dt);
      if (this.timers.guitarCooldown > 0) this.timers.guitarCooldown = Math.max(0, this.timers.guitarCooldown - dt);
      if (this.timers.adDroneCooldown > 0) this.timers.adDroneCooldown = Math.max(0, this.timers.adDroneCooldown - dt);
      if (this.hurtFlashTimer > 0) this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

      const wasNight = this.isNightTime();
      const hoursDelta = (dt * 0.04) * s.timeSpeed;
      const prevHour = Math.floor(s.timeOfDay);
      s.timeOfDay += hoursDelta;

      if (s.timeOfDay >= 24) {
        s.timeOfDay -= 24;
        s.day += 1;
        s.dayInSeason += 1;
        this._remindedFlashlightTonight = false;
        if (s.dayInSeason > 5) {
          s.dayInSeason = 1;
          s.seasonIndex = (s.seasonIndex + 1) % 4;
          const seasonName = this.getSeasonName();
          this.addJournal(`계절이 바뀌어 노지에 [${seasonName}]의 기운이 찾아왔다.`);
          this.notify(`🍂 계절 변화: 이제 노지에 [${seasonName}]이 찾아왔습니다!`);
        }
        this._rollWeather();
      }

      const isNight = this.isNightTime();
      if (!wasNight && isNight && !this._remindedFlashlightTonight) {
        this._remindedFlashlightTonight = true;
        if (!p.flashlightOn) {
          this.notify('🌑 칠흑 같은 밤이 내려앉았습니다! [F] 키 또는 상단 [🔦 후레쉬] 버튼으로 앞길을 비추세요.');
        }
      }

      if (prevHour === 4 && Math.floor(s.timeOfDay) === 5) {
        this.notify(`🌫️ 새벽녘 강가와 수면 위로 몽환적인 아침 물안개가 피어오릅니다.`);
      }

      if (p.inJeep) {
        p.flashlightBattery = Math.min(100, (p.flashlightBattery ?? 100) + dt * 25);
        p.hp = Math.min(100, (p.hp ?? 100) + dt * 12);
      } else {
        if (s.ownedGear.jeep_inverter && this.jeep && dist(p.x, p.y, this.jeep.x, this.jeep.y) < 340) {
          p.flashlightBattery = Math.min(100, (p.flashlightBattery ?? 100) + dt * 6);
        } else if (p.flashlightOn) {
          const drain = s.ownedGear.tactical_flashlight ? 0.35 : 0.72;
          p.flashlightBattery = Math.max(0, (p.flashlightBattery ?? 100) - drain * dt);
          if (p.flashlightBattery <= 0) {
            p.flashlightOn = false;
            this.notify('🪫 후레쉬 배터리가 다 닳았습니다! 지프(🚙)에서 충전하거나 건전지를 교체하세요.');
          }
        }
      }

      if (!this.threat && (p.hp ?? 100) < 100) {
        p.hp = Math.min(100, (p.hp ?? 100) + dt * 3.5);
      }

      // 화로 연소 (아내 서연이가 동행 중이면 불씨가 꺼지기 직전 가끔 잔가지를 보태줌!)
      const gearList = this.getPlacedGearList();
      let activeFireHeat = 0;
      let maxFireNormalized = 0;

      gearList.forEach((placed) => {
        const gInfo = this.getGearInfo(placed.gearId);
        if (!gInfo || gInfo.category !== 'fire' || !placed.lit) return;

        const protectedRain = gInfo.rainProofSelf || this.isCoveredByTarp(placed.x, placed.y);
        const hasWindscreen = this._hasNearbyGear(placed.x, placed.y, 'windscreen', 155);

        let burnRate = 0.40 * (gInfo.fuelEfficiency ? 1 / gInfo.fuelEfficiency : 1);
        if (hasWindscreen) burnRate *= 0.72;
        if ((s.weather === 'rain' || s.weather === 'snow') && !protectedRain) burnRate *= 2.5;

        placed.fuel = Math.max(0, (placed.fuel || 0) - burnRate * dt);
        if (placed.fuel <= 5 && s.family.married && Math.random() < dt * 0.4) {
          placed.fuel = 42;
          this.spawnFloatingText(placed.x, placed.y - 54, '💕 서연이 장작을 보탰어요!', '#ffd6e0');
        }

        if (placed.fuel <= 0) {
          placed.lit = false;
          this.addItem('charcoal', 1);
          if (this.cleanNodes.length < 3 && Math.random() < 0.55) {
            this.cleanNodes.push({
              uid: 'clean_' + Date.now(),
              name: '식은 숯재 흔적',
              x: placed.x + (Math.random() * 54 - 27),
              y: placed.y + 28 + Math.random() * 18
            });
          }
          this.notify('🔥 화로의 장작이 다 타올라 참숯 잔불이 남았습니다.');
        } else {
          const d = dist(p.x, p.y, placed.x, placed.y);
          const norm = clamp(placed.fuel / 100, 0.15, 1.0);
          if (norm > maxFireNormalized) maxFireNormalized = norm;
          if (d < 320) {
            activeFireHeat += (gInfo.warmthAura || 28) * (1 - d / 350) * (0.5 + norm * 0.5);
          }
        }
      });

      // RTX 5090 리그 & 캠퍼밴 스타링크 데스크 온기/연산 수익 시너지
      const rtxRig = gearList.find((g) => g.gearId === 'rtx5090_rig');
      const inStarlinkCabin = this.interiorState.active && Boolean(s.interiorModules?.starlink_desk);
      if (rtxRig || inStarlinkCabin) {
        if (rtxRig && dist(p.x, p.y, rtxRig.x, rtxRig.y) < 300) activeFireHeat += 32;
        this.timers.rtxMine -= dt;
        if (this.timers.rtxMine <= 0) {
          this.timers.rtxMine = 20;
          this.addGold(28);
          if (rtxRig && !this.interiorState.active) {
            this.spawnFloatingText(rtxRig.x, rtxRig.y - 44, '🖥️ RTX 5090 연산 정산! (+28G · 난방 가동중)', '#94d82d');
          }
        }
      }
      gearList.forEach((g) => {
        if (g.gearId === 'alien_lantern' && dist(p.x, p.y, g.x, g.y) < 280) {
          activeFireHeat += 18;
        }
      });

      // 마인랩 금속탐지기 실시간 거리 비프 레이더!
      if (this.detectorOn && this.treasureSpot && this.treasureSpot.active) {
        const dTr = dist(p.x, p.y, this.treasureSpot.x, this.treasureSpot.y);
        if (!this.treasureSpot.uncovered && dTr < 115) {
          this.treasureSpot.uncovered = true;
          window.NojiAudio.playSfx('discover');
          this.spawnFloatingText(this.treasureSpot.x, this.treasureSpot.y - 36, '📡 삐비비빅!! 보물 발견!!', '#ffd43b');
          this.notify('📡 금속탐지기가 강렬하게 반응하여 숨겨진 보물/분실물을 찾아냈습니다!! [Space / 우측 터치]로 확인하세요!');
        } else {
          this.timers.detectorBeep -= dt;
          if (this.timers.detectorBeep <= 0) {
            const interval = clamp(dTr / 480, 0.16, 1.45);
            this.timers.detectorBeep = interval;
            window.NojiAudio.playSfx(dTr < 260 ? 'detectorFast' : 'detectorSlow');
          }
        }
      }

      // UFO / 산신령 / 유기견 돌발 이벤트 타이머 및 수명 관리
      if (this.ufoEvent && this.ufoEvent.active) {
        this.ufoEvent.life -= dt;
        if (this.ufoEvent.life <= 0) {
          this.ufoEvent = null;
          this.notify('🛸 수리를 마친 소형 UFO가 밤하늘 별빛 속으로 조용히 사라졌습니다.');
        }
      }
      if (this.spiritEvent && this.spiritEvent.active) {
        this.spiritEvent.life -= dt;
        if (this.spiritEvent.life <= 0) {
          this.spiritEvent = null;
        }
      }

      this.timers.specialEvent -= dt;
      if (this.timers.specialEvent <= 0) {
        this.timers.specialEvent = 34 + Math.random() * 25;
        if (!this.ufoEvent && (s.timeOfDay >= 0.4 && s.timeOfDay <= 4.3) && Math.random() < 0.35) {
          this.spawnUFOEvent();
        } else if (!this.spiritEvent && !s.ownedGear.golden_axe && this.getDawnMistIntensity() > 0.5 && this.getWaterFactor(p.x, p.y) > -0.7 && Math.random() < 0.42) {
          this.spawnSpiritEvent();
        } else if (!s.family.hasDog && !this.strayDogEvent && Math.random() < 0.38) {
          this.spawnStrayDog(false);
        }
      }

      this._updatePlayer(dt);
      this._updateFamilyAI(dt);
      this._updateThreat(dt);
      this._updateNuisanceAndPolice(dt);
      this._updateFishing(dt);
      this._updateChopTask(dt);
      this._updateWildlife(dt);

      if (isNight && !this.threat && !(window.NojiRenderer && window.NojiRenderer.zenMode) && !p.autoCozy) {
        const prevT = this.timers.nightThreat;
        this.timers.nightThreat -= dt;
        // 반려견 초코가 있으면 맹수 출현 4.5초 전에 먼저 짖어서 경고!
        if (s.family.hasDog && this.dogEntity && prevT > 4.5 && this.timers.nightThreat <= 4.5) {
          window.NojiAudio.playSfx('dogBark');
          this.spawnFloatingText(this.dogEntity.x, this.dogEntity.y - 46, '🐕 월월!! 숲속 맹수 접근 경보!!', '#ff922b');
          this.notify('🐕 반려견 [초코]가 어두운 숲을 향해 사납게 짖으며 경고합니다! 지프(🚙) 위치를 미리 확인하세요!');
        }
        if (this.timers.nightThreat <= 0) {
          this.timers.nightThreat = 58 + Math.random() * 35;
          this.spawnNightThreat();
        }
      }

      if (this.npcVisit && this.npcVisit.active) {
        this.npcVisit.life -= dt;
        if (this.npcVisit.life <= 0) {
          const name = this.npcVisit.isHeroine
            ? '한서연'
            : (window.NojiData.NPCS.find((n) => n.id === this.npcVisit.npcId)?.name || '이웃 캠퍼');
          this.npcVisit = null;
          this.timers.npcSpawn = 55 + Math.random() * 40;
          this.notify(`👋 멀찍이 머물던 [${name}]님이 인사를 남기고 다음 노지로 떠났습니다.`);
        }
      } else {
        this.timers.npcSpawn -= dt;
        if (this.timers.npcSpawn <= 0) {
          this.timers.npcSpawn = 45 + Math.random() * 35;
          this._spawnNPCCamp(false);
        }
      }

      const envTemp = this.getAmbientTemperature();
      const underCover = this.isCoveredByTarp(p.x, p.y);
      const inShelter = p.pose === 'sleep' || p.inJeep || this.interiorState.active;
      const cabinStoveBonus = (this.interiorState.active && s.interiorModules?.cubic_stove) ? 45 : 0;

      let targetWarmth = clamp(50 + (envTemp - 8) * 1.8 + activeFireHeat + cabinStoveBonus + (underCover ? 8 : 0) + (inShelter ? 28 : 0), 22, 100);
      if (s.weather === 'rain' && !underCover && !inShelter) targetWarmth -= 14;
      if (s.weather === 'snow' && !underCover && !inShelter) targetWarmth -= 20;

      s.stats.warmth += (targetWarmth - s.stats.warmth) * dt * 0.06;
      s.stats.satiety = clamp(s.stats.satiety - dt * 0.08, 15, 100);

      const comfortAura = this._calculateSiteComfort();
      const familyBonus = (s.family.companionActive ? 8 : 0) + (s.family.hasChild ? 8 : 0);
      const vinylMult = (this.interiorState.active && s.interiorModules?.vinyl_audio) ? 1.8 : 1.0;
      const nuisancePenalty = (this.nuisanceEvent && this.nuisanceEvent.active && !this.nuisanceEvent.burning)
        ? (this.nuisanceEvent.mode === 'albakgi' ? 12 : 26)
        : 0;
      const serenityTarget = clamp(58 + comfortAura * 0.45 + familyBonus + (activeFireHeat > 8 || cabinStoveBonus > 0 ? 18 : 0) - this.cleanNodes.length * 6 - nuisancePenalty, 18, 100);
      s.stats.serenity += (serenityTarget - s.stats.serenity) * dt * 0.08 * vinylMult;

      // 상용화 경제 개편: 가만히 서 있기만 해도 돈이 무한정 쌓이던 현상 제거! (불멍 시 평온도·경험치만 소량 회복, 골드는 의뢰·납품·탐험으로 획득!)
      this.timers.serenityTick -= dt;
      if (this.timers.serenityTick <= 0) {
        this.timers.serenityTick = 5.0;
        if (activeFireHeat > 5 || p.pose === 'sit' || p.pose === 'sleep' || this.interiorState.active) {
          this.gainXp(2);
        }
      }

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

      for (let i = this.footprints.length - 1; i >= 0; i--) {
        this.footprints[i].alpha -= dt * 0.09;
        if (this.footprints[i].alpha <= 0) this.footprints.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= dt * 28;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      if (window.NojiAudio) {
        const spot = this.getCurrentSpot();
        const waterNear = clamp(1.0 - Math.abs(this.getWaterFactor(p.x, p.y)) * 0.65, 0.15, 1.0);
        window.NojiAudio.update(dt, {
          fire: maxFireNormalized,
          rain: s.weather === 'rain' ? 0.95 : 0,
          underTarp: underCover || inShelter ? 1.0 : 0.0,
          wind: s.weather === 'breeze' ? 0.85 : (spot.id === 'gangneung_ridge' ? 0.6 : 0.3),
          water: waterNear,
          isBeach: spot.waterType === 'beach',
          isNight,
          snow: s.weather === 'snow' || spot.id === 'daegwallyeong_snow' ? 0.8 : 0
        });
      }
    }

    _updatePlayer(dt) {
      const p = this.state.player;
      if (p.inJeep) return;

      const keys = window.NojiInput ? window.NojiInput.keys : {};
      let mx = 0, my = 0;
      if (keys.KeyW || keys.ArrowUp) my -= 1;
      if (keys.KeyS || keys.ArrowDown) my += 1;
      if (keys.KeyA || keys.ArrowLeft) mx -= 1;
      if (keys.KeyD || keys.ArrowRight) mx += 1;

      if (window.NojiInput && (window.NojiInput.joyX || window.NojiInput.joyY)) {
        mx += window.NojiInput.joyX;
        my += window.NojiInput.joyY;
      }

      // DNF 스케일에 맞춘 시원시원하고 자연스러운 이동 속도
      const speed = this.threat ? 245 : 220;

      if (Math.hypot(mx, my) > 0.05) {
        p.targetX = null;
        p.targetY = null;
        if (p.pose === 'sit' || p.pose === 'sleep') {
          p.pose = 'stand';
          p.seatedUid = null;
        }
        if (this.fishing.active) this.cancelFishing();
        if (this.chopTask.active) this.chopTask.active = false;

        const len = Math.hypot(mx, my);
        if (!window.NojiInput?.mouseMovedRecently) {
          p.aimAngle = Math.atan2(my, mx);
        }
        this._tryMovePlayer(p.x + (mx / len) * speed * dt, p.y + (my / len) * speed * dt, mx, my);
      } else if (p.targetX !== null && p.targetY !== null) {
        const d = dist(p.x, p.y, p.targetX, p.targetY);
        if (d < 12) {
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
          if (!window.NojiInput?.mouseMovedRecently) {
            p.aimAngle = Math.atan2(dy, dx);
          }
          const moved = this._tryMovePlayer(p.x + dx * speed * dt, p.y + dy * speed * dt, dx, dy);
          if (!moved) {
            p.targetX = null;
            p.targetY = null;
            p.pose = 'stand';
            this._pendingArriveCallback = null;
          }
        }
      } else {
        if (p.pose === 'walk') p.pose = 'stand';
        if (p.flashlightOn && p.pose === 'stand') {
          p.dir = vecToDir8(Math.cos(p.aimAngle || 0), Math.sin(p.aimAngle || 0));
          p.facing = Math.cos(p.aimAngle || 0) >= 0 ? 1 : -1;
        }
        if (p.autoCozy && !this.threat) this._updateAutoCozyAI(dt);
      }

      if (p.pose === 'walk') {
        this.timers.footprint -= dt;
        if (this.timers.footprint <= 0) {
          this.timers.footprint = 0.22;
          const tType = this.getTerrainType(p.x, p.y);
          if (tType === 'sand' || tType === 'pebble' || this.getCurrentSpot().id === 'daegwallyeong_snow') {
            this.footprints.push({ x: p.x, y: p.y + 12, alpha: 0.55 });
          }
        }
      }
    }

    _tryMovePlayer(nx, ny, dirX, dirY = 0) {
      const p = this.state.player;
      if (Math.hypot(dirX, dirY) > 0.05) {
        p.dir = vecToDir8(dirX, dirY);
      }
      if (dirX < -0.05) p.facing = -1;
      if (dirX > 0.05) p.facing = 1;

      if (this.isWalkable(nx, ny)) {
        p.x = nx; p.y = ny; p.pose = 'walk';
        return true;
      }
      if (this.isWalkable(nx, p.y)) {
        p.x = nx; p.pose = 'walk';
        return true;
      }
      if (this.isWalkable(p.x, ny)) {
        p.y = ny; p.pose = 'walk';
        return true;
      }
      return false;
    }

    _updateAutoCozyAI(dt) {
      if (this.fishing.active || this.chopTask.active || this.placement.active) return;
      this.timers.aiThink -= dt;
      if (this.timers.aiThink > 0) return;
      this.timers.aiThink = 3.2 + Math.random() * 2.5;

      const s = this.state;
      const p = s.player;
      const gearList = this.getPlacedGearList();

      if (this.cleanNodes.length > 0) {
        const cn = this.cleanNodes[0];
        this.movePlayerTo(cn.x, cn.y, () => this.cleanSiteNode(cn.uid));
        return;
      }

      const firepit = gearList.find((g) => this.getGearInfo(g.gearId)?.category === 'fire');
      if (firepit && (!firepit.lit || (firepit.fuel || 0) < 35)) {
        const hasFuel = this.getBestFuelInInventory();
        if (hasFuel) {
          this.movePlayerTo(firepit.x - 42, firepit.y + 10, () => this.tendFire(firepit.uid));
          return;
        } else if (this.forageNodes.length > 0) {
          const fuelNode = this.forageNodes.find((n) => ['twig', 'pinecone', 'driftwood', 'birch_bark'].includes(n.itemId)) || this.forageNodes[0];
          this.movePlayerTo(fuelNode.x, fuelNode.y, () => this.collectForage(fuelNode.uid));
          return;
        }
      }

      if (s.stats.satiety < 58 && firepit && firepit.lit) {
        const cookable = window.NojiData.RECIPES.find((r) => this.canCookRecipe(r.id));
        if (cookable) {
          this.movePlayerTo(firepit.x - 42, firepit.y + 12, () => this.cookRecipe(cookable.id));
          return;
        }
      }

      const chair = gearList.find((g) => this.getGearInfo(g.gearId)?.isChair);
      if (p.pose !== 'sit' && chair && Math.random() < 0.68) {
        this.movePlayerTo(chair.x, chair.y + 6, () => this.sitOnGear(chair.uid));
      } else if (p.pose === 'sit' && Math.random() < 0.22 && this.forageNodes.length > 0) {
        p.pose = 'stand';
        p.seatedUid = null;
        const nearNode = this.forageNodes[Math.floor(Math.random() * this.forageNodes.length)];
        this.movePlayerTo(nearNode.x, nearNode.y, () => this.collectForage(nearNode.uid));
      }
    }

    movePlayerTo(tx, ty, onArrive) {
      const p = this.state.player;
      if (p.inJeep) {
        this.interactJeep();
        if (p.inJeep) return;
      }
      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
      }
      if (this.fishing.active) this.cancelFishing();
      p.targetX = clamp(tx, 110, this.width - 110);
      p.targetY = clamp(ty, 140, this.height - 100);
      this._pendingArriveCallback = onArrive || null;
    }

    // ========================================================================
    // 주변 상호작용
    // ========================================================================
    interactNearest() {
      const p = this.state.player;

      if (p.inJeep) {
        this.interactJeep();
        return;
      }

      if (this.threat && this.threat.active && dist(p.x, p.y, this.jeep.x, this.jeep.y) < 140) {
        this.interactJeep();
        return;
      }

      if (this.threat && this.threat.active && dist(p.x, p.y, this.threat.x, this.threat.y) < 165) {
        this.attackThreatWithAxe();
        return;
      }

      if (this.fishing.active) {
        if (this.fishing.phase === 'bite') this.reelInFish();
        else {
          this.cancelFishing();
          this.notify('🎣 낚싯대를 거두었습니다.');
        }
        return;
      }

      // 0.8) 알박기 텐트 또는 민폐족 캠퍼 상호작용 (참교육·불지르기·112 신고!)
      if (this.nuisanceEvent && this.nuisanceEvent.active && !this.nuisanceEvent.burning) {
        if (this.isNearNuisance(p.x, p.y, 145)) {
          this.interactNuisance();
          return;
        }
      }

      // 1) 심야 UFO 불시착 & 길 잃은 외계인 캠퍼 상호작용!
      if (this.ufoEvent && this.ufoEvent.active && dist(p.x, p.y, this.ufoEvent.alienX, this.ufoEvent.alienY) < 130) {
        this.interactUFO();
        return;
      }

      // 2) 새벽 물안개 산신령 금도끼·은도끼 상호작용!
      if (this.spiritEvent && this.spiritEvent.active && dist(p.x, p.y, this.spiritEvent.x, this.spiritEvent.y) < 135) {
        this.interactSpirit();
        return;
      }

      // 3) 유기견 초코 구조 상호작용!
      if (this.strayDogEvent && this.strayDogEvent.active && dist(p.x, p.y, this.strayDogEvent.x, this.strayDogEvent.y) < 120) {
        this.adoptStrayDog();
        return;
      }

      // 4) 발견된 초희귀 분실물/보물 (RTX 5090 · 돈지갑 · 금반지 · 산삼 · 운석) 줍기!
      if (this.treasureSpot && this.treasureSpot.active && dist(p.x, p.y, this.treasureSpot.x, this.treasureSpot.y) < 105) {
        this.interactTreasure();
        return;
      }

      // 5) 절경 전망대(Scenic Viewpoint) 감상!
      if (this.viewpoint && dist(p.x, p.y, this.viewpoint.x, this.viewpoint.y) < 125) {
        this.openScenicVista();
        return;
      }

      if (dist(p.x, p.y, this.jeep.x, this.jeep.y) < 130) {
        this.interactJeep();
        return;
      }

      // 동행 중인 서연이 근처 상호작용
      if (this.seoyeonEntity && dist(p.x, p.y, this.seoyeonEntity.x, this.seoyeonEntity.y) < 105) {
        this.interactHeroine();
        return;
      }

      // 원거리 캠퍼(또는 솔로 백패커 시절 서연이) 근처 상호작용
      if (this.npcVisit && this.npcVisit.active && dist(p.x, p.y, this.npcVisit.x, this.npcVisit.y) < 140) {
        this.interactNPC();
        return;
      }

      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
        return;
      }

      const nearClean = this.cleanNodes.find((c) => dist(p.x, p.y, c.x, c.y) < 90);
      if (nearClean) {
        this.cleanSiteNode(nearClean.uid);
        return;
      }

      const nearWild = this.wildlifeEntities.find((w) => !w.interacted && dist(p.x, p.y, w.x, w.y) < 115);
      if (nearWild) {
        this.observeWildlife(nearWild.uid);
        return;
      }

      const nearForage = this.forageNodes.find((f) => dist(p.x, p.y, f.x, f.y) < 90);
      if (nearForage) {
        this.collectForage(nearForage.uid);
        return;
      }

      const gearList = this.getPlacedGearList();
      let closestGear = null;
      let minGD = 105;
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

      if (this.canFishAt(p.x, p.y)) {
        this.startFishing();
        return;
      }

      const nearTree = this.trees.find((t) => dist(p.x, p.y, t.x, t.y) < 110);
      if (nearTree) {
        this.startChopTree(nearTree);
        return;
      }

      if (this.threat && this.threat.active) {
        this.attackThreatWithAxe();
        return;
      }

      // 화로 근처에서 빈손 액션 시 감성 통기타 코드 한 소절 연주!
      if (this.hasLitFire() && dist(p.x, p.y, CAMP_CENTER.x + 40, CAMP_CENTER.y + 30) < 220) {
        this.strumCampGuitar();
        return;
      }

      this.notify('🌿 절경 전망대(📸), 라디오 주파수(📻), 통기타 연주(🎸), 모닥불·낚시를 즐겨보세요!');
    }

    _spawnForageNode() {
      // 줍줍 피로도 개선: 최대 5개의 자연스러운 숲 가장자리 군락만 유지!
      if (this.forageNodes.length >= 5) return;
      const spot = this.getCurrentSpot();
      const pool = spot.foragePool;
      const itemId = pool[Math.floor(Math.random() * pool.length)];

      for (let tries = 0; tries < 25; tries++) {
        const x = 160 + Math.random() * (this.width - 320);
        const y = 180 + Math.random() * (this.height - 320);
        const wf = this.getWaterFactor(x, y);

        if (itemId === 'clam' || itemId === 'driftwood') {
          if (wf < -0.55 || wf > 0.1) continue;
        } else if (wf > -0.15) {
          continue;
        }
        if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 190) continue;
        if (dist(x, y, this.jeep.x, this.jeep.y) < 130) continue;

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
      const isDawnDusk = (this.state.timeOfDay >= 5 && this.state.timeOfDay <= 8.5) ||
        (this.state.timeOfDay >= 17 && this.state.timeOfDay <= 20);

      const candidates = spot.wildlifePool.filter((wid) => {
        const w = window.NojiData.WILDLIFE[wid];
        if (!w) return false;
        if (w.time === 'night' && !isNight) return false;
        if (w.time === 'day' && isNight) return false;
        if (w.time === 'dawn_dusk' && !isDawnDusk && Math.random() < 0.6) return false;
        if (w.rarity >= 3 && this.cleanNodes.length > 2) return false;
        return true;
      });

      if (!candidates.length) return;
      const wid = candidates[Math.floor(Math.random() * candidates.length)];
      const info = window.NojiData.WILDLIFE[wid];

      for (let tries = 0; tries < 20; tries++) {
        const x = 220 + Math.random() * (this.width - 440);
        const y = 220 + Math.random() * (this.height - 420);
        const wf = this.getWaterFactor(x, y);
        if (wid === 'otter' || wid === 'sand_crab' || wid === 'kingfisher') {
          if (wf < -0.45 || wf > 0.12) continue;
        } else if (wf > -0.05) {
          continue;
        }
        if (dist(x, y, this.state.player.x, this.state.player.y) < 220) continue;

        this.wildlifeEntities.push({
          uid: 'wild_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          id: wid,
          x,
          y,
          vx: 0,
          vy: 0,
          facing: Math.random() < 0.5 ? -1 : 1,
          life: 50 + Math.random() * 55,
          moveTimer: 1 + Math.random() * 3,
          observed: Boolean(this.state.compendium.wildlife[wid]),
          interacted: false,
          hop: 0
        });

        if (!this.state.compendium.wildlife[wid] && info.rarity >= 3) {
          this.notify(`🦌 박지 근처에 희귀한 손님 [${info.name}]이(가) 조용히 찾아왔습니다!`);
        }
        return;
      }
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
      this.spawnFloatingText(node.x, node.y - 24, `${itemInfo.icon} ${itemInfo.name} +${qty}`, '#f3e5ab');
    }

    startChopTree(tree) {
      if (this.chopTask.active) return;
      // 벌목하려고 도끼를 치켜들었을 때 바로 옆에 민폐족/캠퍼가 바짝 붙어 있으면 실수로 타격!!
      if (this._checkHumanHitByAxe(74)) return;
      this.chopTask.active = true;
      this.chopTask.targetTree = tree;
      this.chopTask.progress = 0;
      this.state.player.pose = 'chop';
      this.state.player.dir = vecToDir8(tree.x - this.state.player.x, tree.y - this.state.player.y);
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
        const hasGoldAxe = Boolean(this.state.ownedGear.golden_axe);
        const qty = hasGoldAxe ? 4 : (hasProAxe ? 3 : 2);
        this.addItem(logId, qty);
        if (isBirch && Math.random() < 0.65) this.addItem('birch_bark', 2);
        this.gainMastery('bushcraft', 16);
        this.gainXp(12);
        const item = window.NojiData.ITEMS[logId];
        this.spawnFloatingText(this.state.player.x, this.state.player.y - 90, `🪓 ${item.name} +${qty}`, '#ffd280');
      }
    }

    splitLogsToFirewood(logType) {
      if ((this.state.inventory[logType] || 0) < 1) {
        this.notify('🪵 팰 수 있는 원목이 없습니다. 숲의 나무에서 원목을 먼저 구해보세요!');
        return false;
      }
      this.useItem(logType, 1);
      const outId = logType === 'birch_log' ? 'birch_firewood' : 'firewood';
      const hasGoldAxe = Boolean(this.state.ownedGear.golden_axe);
      const hasProAxe = Boolean(this.state.ownedGear.hultafors_axe);
      const count = hasGoldAxe ? 8 : (hasProAxe ? 6 : 4);
      this.addItem(outId, count);
      this.gainMastery('bushcraft', 14);
      this.gainXp(10);
      window.NojiAudio.playSfx('chop');
      const outInfo = window.NojiData.ITEMS[outId];
      this.spawnFloatingText(this.state.player.x, this.state.player.y - 88, `🪓 ${outInfo.name} +${count}`, '#ffb76b');
      this.notify(`🪓 시원한 도끼질 한 번에 [${outInfo.name} ${count}개]를 넉넉히 쪼갰습니다!`);
      return true;
    }

    carveFeatherstick() {
      if (!this.state.ownedGear.bush_knife) {
        this.notify('🗡️ 페더스틱을 깎으려면 [헬레 테마가미 나이프]가 필요합니다.');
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
      this.notify('🪶 헬레 테마가미 나이프로 얇고 고운 [수제 페더스틱 2개]를 깎았습니다!');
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
        this.notify('🪵 화로에 넣을 장작이나 잔가지가 없습니다!');
        return;
      }

      const item = window.NojiData.ITEMS[fuelId];
      this.useItem(fuelId, 1);

      const wasLit = Boolean(placed.lit);
      placed.lit = true;
      placed.fuel = clamp((placed.fuel || 0) + (item.fuelValue || 20), 0, 100);
      if (item.flameType) placed.flameType = item.flameType;
      else if (!placed.flameType) placed.flameType = 'warm';

      this.gainMastery('bushcraft', 9);
      this.gainXp(8);
      this._progressQuests('fire', fuelId, 1);
      this._checkCoupleAndChildMissions('fire', fuelId);

      if (!wasLit) {
        window.NojiAudio.playSfx('spark');
        setTimeout(() => window.NojiAudio.playSfx('fireLight'), 120);
        this.spawnFloatingText(placed.x, placed.y - 52, '🔥 파이어스틸 착화 성공!', '#ff9d5c');
        this.notify(`🔥 파이어스틸 불꽃으로 [${gInfo.name}]에 따뜻한 불을 지폈습니다!`);
      } else {
        window.NojiAudio.playSfx('fireLight');
        this.spawnFloatingText(placed.x, placed.y - 52, `🔥 ${item.name} 투입 (${Math.round(placed.fuel)}%)`, '#ffc278');
      }
      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastCampSync(false);
      }
    }

    interactPlacedGear(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const gInfo = this.getGearInfo(placed.gearId);
      if (!gInfo) return;

      if (gInfo.category === 'fire') {
        this.tendFire(uid);
      } else if (gInfo.isChair) {
        this.sitOnGear(uid);
      } else if (gInfo.category === 'shelter') {
        if (this.threat && this.threat.active && this.threat.type === 'bear') {
          this.notify('⚠️ 천 텐트로는 곰을 막을 수 없습니다!! 내 오프로드 지프 차량(🚙)으로 뛰세요!!');
          return;
        }
        this.restInShelter(uid);
      } else if (gInfo.id === 'telescope') {
        if (window.NojiUI) window.NojiUI.openStargazingModal();
      } else if (gInfo.id === 'wood_table') {
        if (window.NojiUI) window.NojiUI.openModal('cook');
      } else {
        this.notify(`${gInfo.icon} [${gInfo.name}]이(가) 박지의 품격을 높여주고 있습니다.`);
      }
    }

    sitOnGear(uid) {
      if (this.threat && this.threat.active) return;
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const gInfo = this.getGearInfo(placed.gearId);
      const p = this.state.player;
      const rot = (((placed.rot || 0) % 4) + 4) % 4;
      p.x = placed.x;
      p.y = placed.y + (rot === 2 ? -2 : 4);
      p.dir = (rot * 2) % 8;
      p.facing = rot === 3 ? -1 : 1;
      p.pose = 'sit';
      p.holding = 'mug';
      p.seatedUid = uid;
      window.NojiAudio.playSfx('place');
      this.spawnFloatingText(p.x, p.y - 96, `☕ ${gInfo ? gInfo.name.split('(')[0].trim() : '체어'} 불멍 휴식`, '#ffe3a3');
    }

    restInShelter(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const p = this.state.player;
      p.x = placed.x;
      p.y = placed.y + 12;
      p.pose = 'sleep';
      p.seatedUid = uid;
      window.NojiAudio.playSfx('place');
      this.state.stats.warmth = clamp(this.state.stats.warmth + 18, 0, 100);
      this.state.stats.serenity = clamp(this.state.stats.serenity + 12, 0, 100);
      this.spawnFloatingText(p.x, p.y - 92, '⛺ 텐트 속 아늑한 휴식', '#ffd996');
      this.notify('⛺ 텐트 안 에어매트 위에 누워 자연의 소리를 듣습니다. (이동 키를 누르면 밖으로 나옵니다)');
    }

    sleepUntilMorning() {
      if (this.threat && this.threat.active) {
        this.notify('⚠️ 먼저 밖의 야생동물 위협에서 벗어나야 잠들 수 있습니다!');
        return false;
      }
      const s = this.state;
      s.day += 1;
      s.dayInSeason += 1;
      if (s.dayInSeason > 5) {
        s.dayInSeason = 1;
        s.seasonIndex = (s.seasonIndex + 1) % 4;
      }
      s.timeOfDay = 5.8; // 물안개가 피어오르는 새벽녘 05:48 기상!
      this._remindedFlashlightTonight = false;
      s.stats.warmth = 98;
      s.stats.serenity = 98;
      s.stats.satiety = clamp(s.stats.satiety - 10, 35, 100);
      s.player.hp = 100;
      s.player.flashlightBattery = 100;
      if (!this.interiorState.active) {
        s.player.pose = 'stand';
        s.player.inJeep = false;
      }
      this._rollWeather();

      let passMsg = '';
      if (s.clubPassActive) {
        this.addGems(40);
        passMsg = ' · 🌲클럽패스 아침 보석 +40💎 지급!';
      }

      const sleepPlace = this.interiorState.active ? this.getActiveVehicleInfo().name.split('(')[0].trim() : '텐트';
      this.addJournal(`${s.day}일차 새벽, [${sleepPlace}]에서 숙면한 뒤 물안개 피어오르는 아침을 맞이했다.`);
      window.NojiAudio.playSfx('discover');
      this.notify(`🌅 포근히 숙면하고 ${s.day}일차 새벽 05:48 물안개 아침에 눈을 떴습니다!${passMsg}`);
      this.save();
      return true;
    }

    hasLitFire() {
      if (this.interiorState.active && (this.state.interiorModules?.espresso_galley || this.state.interiorModules?.cubic_stove)) {
        return true;
      }
      return this.getPlacedGearList().some((g) => {
        const info = this.getGearInfo(g.gearId);
        return info && info.category === 'fire' && g.lit && (g.fuel || 0) > 2;
      });
    }

    canCookRecipe(recipeId) {
      const r = window.NojiData.RECIPES.find((x) => x.id === recipeId);
      if (!r) return false;
      if (r.needFire && !this.hasLitFire()) return false;
      if (r.anyFish) return r.anyFish.some((fid) => (this.state.inventory[fid] || 0) >= 1);
      if (r.ingredients) {
        const mainOk = Object.entries(r.ingredients).every(([k, cnt]) => (this.state.inventory[k] || 0) >= cnt);
        if (mainOk) return true;
      }
      if (r.altIngredients) {
        return Object.entries(r.altIngredients).every(([k, cnt]) => (this.state.inventory[k] || 0) >= cnt);
      }
      return false;
    }

    cookRecipe(recipeId, forDelivery = false) {
      const r = window.NojiData.RECIPES.find((x) => x.id === recipeId);
      if (!r) return false;
      if (r.needFire && !this.hasLitFire()) {
        this.notify('🔥 먼저 화로대나 위너웰 난로에 불을 피워주세요!');
        return false;
      }
      if (!this.canCookRecipe(recipeId)) {
        this.notify('🥕 요리에 필요한 식재료가 부족합니다.');
        return false;
      }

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
      let mult = 1 + (hasGriddle ? 0.30 : 0) + (hasTable ? 0.2 : 0) + (cookLv - 1) * 0.08;
      if (r.rainBonus && (this.state.weather === 'rain' || this.state.weather === 'snow')) mult *= r.rainBonus;

      const isFirst = !this.state.compendium.recipes[r.id];
      this.state.compendium.recipes[r.id] = (this.state.compendium.recipes[r.id] || 0) + 1;

      this.gainMastery('cooking', 18);
      this.gainXp(r.xp + (isFirst ? 15 : 0));
      this._progressQuests('cook', r.id, 1);
      this._checkCoupleAndChildMissions('cook', r.id);
      window.NojiAudio.playSfx('cook');

      if (forDelivery) {
        const deliveryGold = Math.round((r.sellBonus || 120) * (1 + (hasGriddle ? 0.20 : 0) + (cookLv - 1) * 0.06));
        this.addGold(deliveryGold);
        if (isFirst) this.addGems(10);
        this.spawnFloatingText(this.state.player.x, this.state.player.y - 96, `📦 ${r.name} 납품! (+${deliveryGold}G)`, '#ffd43b');
        this.notify(`📦 산장 테이크아웃 납품 완료! [${r.name}] 정산금 +${deliveryGold}G${isFirst ? ' · 첫 레시피 +10💎' : ''} 획득!`);
        return true;
      }

      const wGain = Math.round(r.warmth * mult);
      const satGain = Math.round(r.satiety * mult);
      const serGain = Math.round(r.serenity * mult);

      this.state.stats.warmth = clamp(this.state.stats.warmth + wGain, 0, 100);
      this.state.stats.satiety = clamp(this.state.stats.satiety + satGain, 0, 100);
      this.state.stats.serenity = clamp(this.state.stats.serenity + serGain, 0, 100);
      this.state.player.hp = Math.min(100, (this.state.player.hp ?? 100) + 25);

      const firstGold = isFirst ? 110 : 0;
      if (firstGold > 0) {
        this.addGold(firstGold);
        this.addGems(8);
      }

      // 서연이가 곁에 있을 때 함께 식사하면 소폭 호감도 상승 (급격한 폭등 방지를 위해 +3~4%로 밸런싱!)
      if (this.isSeoyeonPresent() && !this.state.family.married) {
        this.gainAffection(hasGriddle ? 4 : 3, `[${r.name}] 향기에 서연님이 미소 짓습니다`);
      }

      this.spawnFloatingText(
        this.state.player.x,
        this.state.player.y - 96,
        `${r.icon} ${r.name} 완성!${isFirst ? ` (+${firstGold}G · +8💎)` : ''}`,
        '#ffe099'
      );

      if (isFirst) {
        this.addJournal(`모닥불 위에서 처음으로 [${r.name}]을(를) 완성했다.`);
        this.notify(`🍳 첫 요리 도감 등록! [${r.name}] 완성 (+${firstGold}G · +8💎)`);
      } else {
        this.notify(`${r.icon} 따뜻한 [${r.name}]을(를) 맛있게 즐겼습니다!`);
      }

      if (this.cleanNodes.length < 3 && Math.random() < 0.35) {
        this.cleanNodes.push({
          uid: 'clean_' + Date.now(),
          name: '식사 후 정리할 흔적',
          x: this.state.player.x + (Math.random() * 60 - 30),
          y: this.state.player.y + 24
        });
      }
      return true;
    }

    canFishAt(x, y) {
      const wf = this.getWaterFactor(x, y);
      return wf > -0.58 && wf <= 0.16;
    }

    startFishing() {
      const p = this.state.player;
      let bestX = p.x;
      let bestY = p.y + 120;
      let bestWf = -99;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const tx = p.x + Math.cos(a) * 135;
        const ty = p.y + Math.sin(a) * 135;
        const wf = this.getWaterFactor(tx, ty);
        if (wf > bestWf) {
          bestWf = wf;
          bestX = tx;
          bestY = ty;
        }
      }

      if (bestWf < 0.05) {
        this.notify('🎣 물가에 조금만 더 가까이 다가가 시마노 낚싯대를 드리워보세요!');
        return false;
      }

      p.pose = 'fish';
      p.dir = vecToDir8(bestX - p.x, bestY - p.y);
      p.facing = bestX >= p.x ? 1 : -1;
      const hasProRod = Boolean(this.state.ownedGear.pro_rod);
      const fishLv = this.getMasteryLevel('fishing');
      const waitSec = Math.max(2.5, (5.2 + Math.random() * 4.5) - (hasProRod ? 2.0 : 0) - (fishLv - 1) * 0.35);

      this.fishing = {
        active: true,
        phase: 'waiting',
        bobberX: bestX,
        bobberY: bestY,
        timer: waitSec,
        fishId: null
      };

      window.NojiAudio.playSfx('splash');
      this.spawnFloatingText(bestX, bestY - 18, '🎣 찌 드리우기...', '#a8e6ff');
      this.notify('🎣 수면 위로 찌를 드리웠습니다. 찌가 잠기면 [클릭] 또는 [Space]로 챔질하세요!');
      return true;
    }

    _updateFishing(dt) {
      if (!this.fishing.active) return;
      this.fishing.timer -= dt;

      if (this.fishing.phase === 'bite') {
        this.fishing.gaugePos += (this.fishing.gaugeDir || 1) * dt * 1.65;
        if (this.fishing.gaugePos >= 1) {
          this.fishing.gaugePos = 1;
          this.fishing.gaugeDir = -1;
        } else if (this.fishing.gaugePos <= 0) {
          this.fishing.gaugePos = 0;
          this.fishing.gaugeDir = 1;
        }
      }

      if (this.fishing.phase === 'waiting' && this.fishing.timer <= 0) {
        this.fishing.phase = 'bite';
        this.fishing.timer = 3.8;
        this.fishing.gaugePos = 0.12;
        this.fishing.gaugeDir = 1;
        window.NojiAudio.playSfx('bite');
        this.spawnFloatingText(this.fishing.bobberX, this.fishing.bobberY - 28, '❗ 입질!! 황금 구간에 맞춰 챔질하세요!', '#ffdf6b');

        if (this.state.player.autoCozy) {
          setTimeout(() => {
            if (this.fishing.active && this.fishing.phase === 'bite') this.reelInFish();
          }, 450);
        }
      } else if (this.fishing.phase === 'bite' && this.fishing.timer <= 0) {
        this.fishing.phase = 'waiting';
        this.fishing.timer = 4.0 + Math.random() * 3.5;
        this.spawnFloatingText(this.fishing.bobberX, this.fishing.bobberY - 18, '💧 물고기가 미끼만 건드리고 갔네요...', '#cde6f5');
      }
    }

    reelInFish() {
      if (!this.fishing.active || this.fishing.phase !== 'bite') return;
      const spot = this.getCurrentSpot();
      const pool = spot.fishPool.slice();
      const hasProRod = Boolean(this.state.ownedGear.pro_rod);
      const isDawnMist = this.isDawnMistTime() || this.state.weather === 'mist';
      const gp = this.fishing.gaugePos ?? 0.5;
      const isPerfect = gp >= 0.34 && gp <= 0.68;

      if ((isDawnMist || hasProRod || isPerfect) && Math.random() < (isPerfect ? 0.32 : 0.12) && !pool.includes('golden_carp')) {
        pool.push('golden_carp');
      }

      const fishId = isPerfect ? pool[pool.length - 1] : pool[Math.floor(Math.random() * pool.length)];
      const item = window.NojiData.ITEMS[fishId];

      this.addItem(fishId, 1);
      const isFirst = !this.state.compendium.fish[fishId];
      this.state.compendium.fish[fishId] = (this.state.compendium.fish[fishId] || 0) + 1;

      const catchGold = (isFirst ? 90 : 0) + (isPerfect ? 25 : 0);
      if (catchGold > 0) this.addGold(catchGold);
      if (isFirst) this.addGems(8);
      this.gainMastery('fishing', isPerfect ? 26 : 18);
      this.gainXp((isFirst ? 24 : 12) + (isPerfect ? 10 : 0));

      this._progressQuests('fish', fishId, 1);
      this._checkCoupleAndChildMissions('fish', fishId);

      window.NojiAudio.playSfx(isFirst || isPerfect ? 'discover' : 'splash');
      this.spawnFloatingText(
        this.state.player.x,
        this.state.player.y - 88,
        `${isPerfect ? '🎯 대물 손맛!! ' : ''}${item.icon} ${item.name} (시세 ${item.sellPrice}G)`,
        isPerfect ? '#ffd43b' : '#9ef0ff'
      );

      if (isFirst) {
        this.addJournal(`${spot.name} 물가에서 처음으로 [${item.name}]을(를) 낚아 올렸다!`);
        this.notify(`🎣 새 어종 도감 등록! [${item.name}] 획득 (도감 보너스 +${catchGold}G · +8💎 · 납품가 ${item.sellPrice}G)`);
      } else {
        this.notify(`🎣 손맛 좋게 [${item.name}]을(를) 낚았습니다! (배낭/의뢰창에서 ${item.sellPrice}G에 납품 가능)`);
      }
      this.cancelFishing();
    }

    cancelFishing() {
      this.fishing.active = false;
      this.fishing.phase = 'idle';
      if (this.state.player.pose === 'fish') this.state.player.pose = 'stand';
    }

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
            w.vx = 0; w.vy = 0;
          } else {
            const ang = Math.random() * Math.PI * 2;
            const spd = w.id === 'firefly' ? 26 : 38;
            w.vx = Math.cos(ang) * spd;
            w.vy = Math.sin(ang) * spd;
            if (Math.abs(w.vx) > 2) w.facing = w.vx > 0 ? 1 : -1;
          }
        }
        const nx = w.x + w.vx * dt;
        const ny = w.y + w.vy * dt;
        if (this.isWalkable(nx, ny)) {
          w.x = nx; w.y = ny;
        } else {
          w.vx = -w.vx; w.vy = -w.vy;
        }
        if (Math.hypot(w.vx, w.vy) > 1) w.hop += dt * 8;
      }
    }

    observeWildlife(uid) {
      const w = this.wildlifeEntities.find((x) => x.uid === uid);
      if (!w) return;
      const info = window.NojiData.WILDLIFE[w.id];
      if (!info) return;

      if (w.interacted) {
        this.spawnFloatingText(w.x, w.y - 34, '💚 평화롭게 쉬는 중', '#c9f5c4');
        this.notify(`🐾 이미 반갑게 인사를 나눈 [${info.name}]입니다.`);
        return;
      }

      w.interacted = true;
      const isFirst = !this.state.compendium.wildlife[w.id];
      this.state.compendium.wildlife[w.id] = (this.state.compendium.wildlife[w.id] || 0) + 1;
      w.observed = true;

      const goldGain = isFirst ? 110 : 15;
      this.addGold(goldGain);
      if (isFirst) this.addGems(8);
      this.state.harmony += isFirst ? 6 : 2;
      this.gainMastery('nature', 20);
      this.gainXp(isFirst ? 28 : 10);

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(w.x, w.y - 36, `💚 ${info.name} 교감 (+${goldGain}G)`, '#b8f5b1');

      if (isFirst) {
        this.addJournal(`야생의 [${info.name}]와(과) 조용히 눈인사를 나누고 일지에 기록했다.`);
        this.notify(`🦌 야생동물 도감 새 기록! [${info.name}] (+${goldGain}G · +8💎 · 자연친화도 +6)`);
      } else {
        this.notify(`${info.icon} [${info.name}]와(과) 눈인사를 나누었습니다 (+${goldGain}G).`);
      }
    }

    discoverConstellation(starId) {
      const star = window.NojiData.STARS.find((s) => s.id === starId);
      if (!star) return false;
      const isFirst = !this.state.compendium.stars[starId];
      this._progressQuests('stargaze', starId, 1);
      this._checkCoupleAndChildMissions('stargaze', starId);

      if (!isFirst) {
        this.notify(`✨ 밤하늘에서 [${star.name}]이(가) 고요히 빛나고 있습니다.`);
        return true;
      }
      this.state.compendium.stars[starId] = 1;

      const hasScope = this.getPlacedGearList().some((g) => g.gearId === 'telescope');
      const goldGain = Math.round(120 * (hasScope ? 1.5 : 1));
      this.addGold(goldGain);
      this.addGems(10);
      this.state.harmony += 5;
      this.gainMastery('nature', 18);
      this.gainXp(26);

      window.NojiAudio.playSfx('discover');
      this.addJournal(`밤하늘을 올려다보며 [${star.name}]의 별빛을 관측했다.`);
      this.notify(`🌌 별자리 도감 등록! [${star.name}] 관측 성공 (+${goldGain}G · +10💎)`);
      return true;
    }

    cleanSiteNode(uid) {
      const idx = this.cleanNodes.findIndex((c) => c.uid === uid);
      if (idx === -1) return;
      const node = this.cleanNodes[idx];
      this.cleanNodes.splice(idx, 1);

      const lntLv = this.getMasteryLevel('lnt');
      const harmonyGain = 4 + lntLv;
      const goldGain = 25 + lntLv * 5;

      this.state.cleanCount += 1;
      this.state.harmony += harmonyGain;
      this.addGold(goldGain);
      this.gainMastery('lnt', 22);
      this.gainXp(14);
      this._progressQuests('lnt', 'clean', 1);
      this._checkCoupleAndChildMissions('lnt', 'clean');

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(node.x, node.y - 32, `🌱 클린 노지 실천! (친화도 +${harmonyGain} · +${goldGain}G)`, '#9ef7a7');
      this.notify(`🌱 [${node.name}]을(를) 깨끗이 정리했습니다! (자연친화도 +${harmonyGain} · +${goldGain}G)`);
    }

    cleanAllSiteLitter() {
      if (this.cleanNodes.length === 0) {
        this._progressQuests('lnt', 'clean', 1);
        this._checkCoupleAndChildMissions('lnt', 'clean');
        this.notify('✨ 현재 박지가 티끌 하나 없이 깨끗한 클린 캠핑 상태입니다!');
        return;
      }
      while (this.cleanNodes.length > 0) {
        this.cleanSiteNode(this.cleanNodes[0].uid);
      }
    }

    // ========================================================================
    // 실존 명품 & 일본·글로벌 매니악 개라지 기어 구매, 배치 & 동행 이동
    // ========================================================================
    getGearInfo(gearId) {
      return window.NojiData.GEAR.find((g) => g.id === gearId);
    }

    getPlacedCount(gearId) {
      return this.getPlacedGearList().filter((g) => g.gearId === gearId).length;
    }

    buyGear(gearId, useGems = false) {
      const g = this.getGearInfo(gearId);
      if (!g) return false;
      const owned = this.state.ownedGear[gearId] || 0;
      if (!g.placeable && owned >= 1) {
        this.notify('이미 보유 중인 하이엔드 캠핑 도구입니다.');
        return false;
      }

      if (useGems) {
        if (!g.gemPrice || !this.spendGems(g.gemPrice)) {
          this.notify(`💎 솔방울 보석이 부족합니다. (필요: ${g.gemPrice}💎 / 보유: ${this.state.gems}💎)`);
          return false;
        }
      } else {
        if (!this.spendGold(g.price)) {
          this.notify(`🪙 캠핑 골드가 부족합니다. (필요: ${g.price.toLocaleString()}G / 보유: ${this.state.gold.toLocaleString()}G)`);
          return false;
        }
      }

      this.state.ownedGear[gearId] = owned + 1;
      window.NojiAudio.playSfx('discover');
      this.addJournal(`로망이던 캠핑 기어 [${g.name}]을(를) 장만했다.`);
      this.notify(`${g.icon} [${g.name}] 구매 완료!`);
      this.save();
      return true;
    }

    buyPantryItem(itemId) {
      const item = window.NojiData.ITEMS[itemId];
      if (!item || !item.price) return false;
      if (!this.spendGold(item.price)) {
        this.notify(`🪙 캠핑 골드가 부족합니다. (필요: ${item.price}G / 보유: ${this.state.gold}G)`);
        return false;
      }
      this.addItem(itemId, 2);
      window.NojiAudio.playSfx('pickup');
      this.notify(`${item.icon} [${item.name} 2개]를 쿨러에 보충했습니다!`);
      return true;
    }

    getRotLabel(rot) {
      return ROT_LABELS[(((rot || 0) % 4) + 4) % 4];
    }

    getVehicleRotLabel(rot) {
      return VEH_ROT_LABELS[(((rot ?? this.state.vehicleRot ?? 0) % 4) + 4) % 4];
    }

    vecToDir8(dx, dy) {
      return vecToDir8(dx, dy);
    }

    rotatePlacement(delta = 1) {
      if (!this.placement.active) return 0;
      this.placement.rot = (((this.placement.rot || 0) + delta) % 4 + 4) % 4;
      window.NojiAudio.playSfx('pickup');
      const label = this.getRotLabel(this.placement.rot);
      this.spawnFloatingText(this.placement.x, this.placement.y - 54, `🔄 배치 방향: ${label}`, '#ffe066');
      return this.placement.rot;
    }

    rotatePlacedGear(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return false;
      const info = this.getGearInfo(placed.gearId);
      placed.rot = (((placed.rot || 0) + 1) % 4 + 4) % 4;

      // 의자에 주인공 또는 서연이가 앉아 있는 경우 착석 방향과 레이어 즉시 동기화!
      const p = this.state.player;
      if (p.pose === 'sit' && p.seatedUid === uid) {
        p.dir = (placed.rot * 2) % 8;
        p.facing = placed.rot === 3 ? -1 : 1;
        p.y = placed.y + (placed.rot === 2 ? -2 : 4);
      }
      if (this.seoyeonEntity && this.seoyeonEntity.pose === 'sit' && this.seoyeonEntity.seatedUid === uid) {
        this.seoyeonEntity.dir = (placed.rot * 2) % 8;
        this.seoyeonEntity.facing = placed.rot === 3 ? -1 : 1;
        this.seoyeonEntity.y = placed.y + (placed.rot === 2 ? -2 : 4);
      }

      window.NojiAudio.playSfx('place');
      const label = this.getRotLabel(placed.rot);
      const shortName = info ? info.name.split('(')[0].trim() : '장비';
      this.spawnFloatingText(placed.x, placed.y - 52, `🔄 ${shortName}: ${label}`, '#ffe066');
      this.notify(`🔄 [${shortName}] 방향을 [${label}](으)로 회전했습니다!`);
      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastCampSync(false);
      }
      this.save();
      return true;
    }

    rotateVehicle() {
      this.state.vehicleRot = (((this.state.vehicleRot || 0) + 1) % 4 + 4) % 4;
      const vInfo = this.getActiveVehicleInfo();
      const label = this.getVehicleRotLabel(this.state.vehicleRot);
      window.NojiAudio.playSfx('carLock');
      if (this.jeep) {
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 108, `🔄 주차 방향: ${label}`, '#ffe066');
      }
      this.notify(`🚙 [${vInfo.name.split('(')[0].trim()}] 주차 방향을 [${label}](으)로 변경했습니다!`);
      this.save();
      return this.state.vehicleRot;
    }

    rotateNearestObject() {
      if (this.placement.active) {
        this.rotatePlacement(1);
        return true;
      }
      const p = this.state.player;
      let closest = null;
      let minD = 120;
      this.getPlacedGearList().forEach((g) => {
        const d = dist(p.x, p.y, g.x, g.y);
        if (d < minD) {
          minD = d;
          closest = g;
        }
      });
      if (closest) {
        return this.rotatePlacedGear(closest.uid);
      }
      if (this.jeep && dist(p.x, p.y, this.jeep.x, this.jeep.y) < 165) {
        this.rotateVehicle();
        return true;
      }
      this.notify('🔄 설치된 기구나 차량 가까이에서 [R] 키(또는 [⛺ 기어·차고] 회전 버튼)를 누르면 상·하·좌·우로 회전합니다!');
      return false;
    }

    startPlacement(gearId) {
      const g = this.getGearInfo(gearId);
      if (!g || !g.placeable) return false;
      const owned = this.state.ownedGear[gearId] || 0;
      const placed = this.getPlacedCount(gearId);
      if (owned <= placed) {
        this.notify('배치 가능한 여분 장비가 없습니다.');
        return false;
      }
      this.placement = {
        active: true,
        gearId,
        x: this.state.player.x + 70,
        y: this.state.player.y,
        rot: 0,
        valid: true
      };
      return true;
    }

    canPlaceGearAt(gearId, x, y) {
      const g = this.getGearInfo(gearId);
      if (!g) return false;
      if (x < 130 || x > this.width - 130 || y < 160 || y > this.height - 110) return false;
      if (this.getWaterFactor(x, y) > -0.06) return false;
      if (dist(x, y, this.jeep.x, this.jeep.y) < 125) return false;

      const isOverheadTarp = g.id === 'hexa_tarp' || g.id === 'recta_tarp';
      if (!isOverheadTarp) {
        for (const r of this.rocks) {
          if (dist(x, y, r.x, r.y) < r.r + g.radius * 0.55) return false;
        }
        for (const t of this.trees) {
          if (dist(x, y, t.x, t.y) < 34 + g.radius * 0.45) return false;
        }
        for (const pg of this.getPlacedGearList()) {
          const pInfo = this.getGearInfo(pg.gearId);
          const pgOverhead = pInfo && (pInfo.id === 'hexa_tarp' || pInfo.id === 'recta_tarp');
          if (pInfo && !pgOverhead) {
            if (dist(x, y, pg.x, pg.y) < (pInfo.radius + g.radius) * 0.52) return false;
          }
        }
      }
      return true;
    }

    confirmPlacement() {
      if (!this.placement.active) return false;
      const { gearId, x, y, rot } = this.placement;
      if (!this.canPlaceGearAt(gearId, x, y)) {
        this.notify('⚠️ 물 위나 지프 차량·바위·다른 장비와 너무 가까운 곳에는 설치할 수 없습니다.');
        return false;
      }
      const gInfo = this.getGearInfo(gearId);
      const entry = {
        uid: 'gear_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        gearId,
        x,
        y,
        rot: (((rot || 0) % 4) + 4) % 4
      };
      if (gInfo.category === 'shelter') {
        entry.skinId = this.state.activeTentSkin || 'sand_tan';
      }
      if (gInfo.category === 'fire') {
        entry.lit = false;
        entry.fuel = 0;
        entry.flameType = 'warm';
      }
      this.getPlacedGearList().push(entry);
      this.placement.active = false;
      window.NojiAudio.playSfx('place');
      this.spawnFloatingText(x, y - 48, `${gInfo.icon} ${gInfo.name.split('(')[0].trim()} 피칭! (${this.getRotLabel(entry.rot)})`, '#d7f7b5');
      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastCampSync(false);
      }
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
      if (this.seoyeonEntity && this.seoyeonEntity.seatedUid === uid) {
        this.seoyeonEntity.pose = 'stand';
        this.seoyeonEntity.seatedUid = null;
      }
      window.NojiAudio.playSfx('pickup');
      this.notify(`🎒 [${info ? info.name : '장비'}]을(를) 접어 수납했습니다.`);
      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastCampSync(false);
      }
      return true;
    }

    travelToSpot(spotId, packCurrentGear) {
      const target = window.NojiData.SPOTS.find((s) => s.id === spotId);
      if (!target) return false;

      if (this.state.level < target.unlockLevel || this.state.harmony < target.unlockHarmony) {
        this.notify(`🔒 해금 조건: 캠퍼 레벨 ${target.unlockLevel} & 자연친화도 ${target.unlockHarmony}`);
        return false;
      }

      if (packCurrentGear) {
        const curList = this.getPlacedGearList();
        if (curList.length > 0 && this.cleanNodes.length === 0) {
          this.state.harmony += 8;
          this.addGold(60);
          this.gainMastery('lnt', 25);
          this.notify('🌱 클린 철수(LNT) 보너스! (자연친화도 +8, +60G)');
        }
        this.state.spotLayouts[this.state.currentSpotId] = [];
      }

      this.state.currentSpotId = spotId;
      if (!this.state.unlockedSpots.includes(spotId)) this.state.unlockedSpots.push(spotId);

      if (!this.state.spotLayouts[spotId] || this.state.spotLayouts[spotId].length === 0) {
        const autoLayout = [];
        const tentId = ['atlas_dome', 'bell_tent', 'tipi_tent', 'sabbatical_mg', 'zane_zeku_m', 'zpacks_duplex', 'alpine_tent'].find((id) => (this.state.ownedGear[id] || 0) > 0);
        const fireId = ['wood_stove', 'sanzoku_mouncol', 'hex_firepit', 'solo_firepit'].find((id) => (this.state.ownedGear[id] || 0) > 0);
        const chairIds = ['helinox_savannah', 'kermit_chair', 'snowpeak_low30', 'coleman_lay', 'low_chair'].filter((id) => (this.state.ownedGear[id] || 0) > 0);
        const tarpId = ['recta_tarp', 'hexa_tarp'].find((id) => (this.state.ownedGear[id] || 0) > 0);

        if (tarpId) autoLayout.push({ uid: 'auto_tarp_' + Date.now(), gearId: tarpId, x: CAMP_CENTER.x + 25, y: CAMP_CENTER.y - 10, rot: 0 });
        if (tentId) autoLayout.push({ uid: 'auto_tent_' + Date.now(), gearId: tentId, x: CAMP_CENTER.x + 10, y: CAMP_CENTER.y - 98, rot: 0, skinId: this.state.activeTentSkin });
        if (fireId) autoLayout.push({ uid: 'auto_fire_' + Date.now(), gearId: fireId, x: CAMP_CENTER.x + 55, y: CAMP_CENTER.y + 38, rot: 0, fuel: 58, lit: true, flameType: 'warm' });
        if (chairIds[0]) autoLayout.push({ uid: 'auto_chair1_' + Date.now(), gearId: chairIds[0], x: CAMP_CENTER.x - 45, y: CAMP_CENTER.y + 32, rot: 1 });
        if (chairIds[1] && (this.state.family.companionActive || this.state.family.married)) {
          autoLayout.push({ uid: 'auto_chair2_' + Date.now(), gearId: chairIds[1], x: CAMP_CENTER.x + 140, y: CAMP_CENTER.y + 32, rot: 3 });
        }
        this.state.spotLayouts[spotId] = autoLayout;
      }

      this.interiorState.active = false;
      this.state.player.x = CAMP_CENTER.x - 10;
      this.state.player.y = CAMP_CENTER.y + 62;
      this.state.player.pose = 'stand';
      this.state.player.inJeep = false;
      this.state.player.flashlightBattery = 100;
      this.state.player.targetX = null;
      this.state.player.targetY = null;

      this._rollWeather();
      this.buildSpotWorld(spotId);
      this._checkCoupleAndChildMissions('travel', spotId);

      const vShort = this.getActiveVehicleInfo().name.split('(')[0].trim();
      const famText = this.state.family.hasChild
        ? `아내 서연, 아이 하늘이와 [${vShort}]에 몸을 싣고 `
        : (this.state.family.companionActive ? `한서연 님과 나란히 [${vShort}]를 타고 ` : `[${vShort}]를 몰고 `);

      if (!this.state.compendium.spotsVisited[spotId]) {
        this.state.compendium.spotsVisited[spotId] = true;
        this.addGold(250);
        this.addGems(20);
        this.addJournal(`${famText}새로운 노지 [${target.name}]에 도착해 사이트를 피칭했다. (첫 개척 보너스 +250G · +20💎)`);
        this.notify(`🗺️ 새 노지 첫 개척! [${target.name}] 도착 (+250G · +20💎)`);
      } else if (this.state.family.companionActive) {
        this.notify(`🚐 ${famText}[${target.name}]에 도착했습니다!`);
      }

      window.NojiAudio.playSfx('discover');
      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastCampSync(true);
      }
      this.save();
      return true;
    }

    // ========================================================================
    // 환경 조회 헬퍼 (새벽녘 물안개 판정 포함!)
    // ========================================================================
    isDawnMistTime() {
      return this.state.timeOfDay >= 4.5 && this.state.timeOfDay <= 8.5;
    }

    getDawnMistIntensity() {
      let base = 0;
      const t = this.state.timeOfDay;
      if (t >= 4.5 && t <= 8.5) {
        // 06:15 전후에 가장 짙고 몽환적인 새벽 물안개 피크!
        base = Math.sin(((t - 4.5) / 4.0) * Math.PI);
      }
      if (this.state.weather === 'mist') {
        base = Math.max(base, 0.88);
      }
      return clamp(base, 0, 1);
    }

    isCoveredByTarp(x, y) {
      if (this.state.ownedGear.jeep_awning && this.jeep && dist(x, y, this.jeep.x + 15, this.jeep.y + 42) <= 165) {
        return true;
      }
      return this.getPlacedGearList().some((g) => {
        const info = this.getGearInfo(g.gearId);
        if (!info) return false;
        if (info.category === 'tarp') return dist(x, y, g.x, g.y) <= (info.coverRadius || 155);
        if (info.category === 'shelter') return dist(x, y, g.x, g.y) <= (info.radius || 56) + 20;
        return false;
      });
    }

    _hasNearbyGear(x, y, gearId, radius) {
      return this.getPlacedGearList().some((g) => g.gearId === gearId && dist(x, y, g.x, g.y) <= radius);
    }

    _calculateSiteComfort() {
      let sum = this.getActiveVehicleInfo()?.comfortBonus || 10;
      if (this.state.ownedGear.jeep_awning) sum += 18;
      if (this.state.ownedGear.jeep_rooftop) sum += 26;
      if (this.state.family.hasDog) sum += 12;
      sum += Object.keys(this.state.interiorModules || {}).length * 8;
      this.getPlacedGearList().forEach((g) => {
        const info = this.getGearInfo(g.gearId);
        if (info && info.comfortBonus) sum += info.comfortBonus;
      });
      return Math.min(100, sum);
    }

    // ========================================================================
    // 절경 전망대 · 보물/RTX5090/금반지 · 심야 UFO · 유기견 · 산신령 · 라디오 · 통기타
    // ========================================================================
    openScenicVista() {
      this.vistaState.active = true;
      this.state.player.pose = 'stand';
      const spot = this.getCurrentSpot();
      const timeBand = this.isDawnMistTime()
        ? 'dawn'
        : (this.isNightTime() ? 'night' : (this.state.timeOfDay >= 16.5 ? 'sunset' : 'day'));
      const vistaKey = `${spot.id}_${timeBand}`;
      if (!this.state.vistasSeen[vistaKey]) {
        this.state.vistasSeen[vistaKey] = true;
        this.addGold(180);
        this.addGems(10);
        this.state.stats.serenity = 100;
        this.gainXp(25);
        window.NojiAudio.playSfx('discover');
        this.addJournal(`[${spot.name}]의 숨겨진 명소 '${this.viewpoint?.title}'에 올라 압도적인 절경을 감상했다! (+180G · +10💎)`);
      }
      if (this.onOpenVista) this.onOpenVista();
    }

    closeScenicVista() {
      this.vistaState.active = false;
    }

    takeVistaPhoto() {
      const spot = this.getCurrentSpot();
      const vp = this.viewpoint || { title: spot.name };
      window.NojiAudio.playSfx('cameraShutter');

      const photo = {
        id: 'photo_' + Date.now(),
        spotId: spot.id,
        spotName: spot.name,
        title: vp.title,
        day: this.state.day,
        season: this.getSeasonName(),
        timeOfDay: this.state.timeOfDay,
        timeStr: this.formatTime(),
        weather: this.state.weather,
        withSeoyeon: this.isSeoyeonPresent(),
        withChild: Boolean(this.state.family.hasChild),
        withDog: Boolean(this.state.family.hasDog)
      };

      const isFirstSpotPhoto = !(this.state.photoAlbum || []).some((p) => p.spotId === spot.id);
      this.state.photoAlbum.unshift(photo);
      if (this.state.photoAlbum.length > 24) this.state.photoAlbum.pop();

      this._progressQuests('photo', spot.id, 1);
      if (isFirstSpotPhoto) {
        this.addGold(120);
      }

      if (this.isSeoyeonPresent() && !this.state.family.married) {
        this.gainAffection(5, '절경 전망대에서 서연님과 35mm 필름 기념사진을 남겼습니다');
      } else {
        this.notify(`📸 찰칵! [${vp.title}] 필름 사진이 사진첩에 저장되었습니다!${isFirstSpotPhoto ? ' (명소 첫 촬영 +120G)' : ''}`);
      }
      this.save();
      return photo;
    }

    _spawnTreasureSpot(forcedId) {
      const pool = window.NojiData.TREASURES;
      const chosen = forcedId
        ? (pool.find((t) => t.id === forcedId) || pool[0])
        : pool[Math.floor(Math.random() * pool.length)];

      for (let tries = 0; tries < 35; tries++) {
        const x = 220 + Math.random() * (this.width - 440);
        const y = 220 + Math.random() * (this.height - 420);
        if (!this.isWalkable(x, y)) continue;
        if (this.getWaterFactor(x, y) > -0.05) continue;
        if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 320) continue;
        if (dist(x, y, this.jeep.x, this.jeep.y) < 220) continue;

        this.treasureSpot = {
          active: true,
          treasureId: chosen.id,
          x,
          y,
          // 가끔은 산책하다 맨눈으로도 반짝임이 보이도록 38% 노출 (강제 소환 시 즉시 노출!)
          uncovered: Boolean(forcedId) || Math.random() < 0.38
        };
        return;
      }
    }

    toggleMetalDetector() {
      if (!this.state.ownedGear.metal_detector) {
        this.notify('📡 [⛺ 기어·스킨] 상점에서 [마인랩 뱅퀴시 금속탐지기]를 먼저 구매해보세요! (또는 반려견 초코·라디오 96.3MHz 활용)');
        return false;
      }
      this.detectorOn = !this.detectorOn;
      window.NojiAudio.playSfx(this.detectorOn ? 'detectorFast' : 'flashlight');
      if (this.detectorOn) {
        if (!this.treasureSpot || !this.treasureSpot.active) this._spawnTreasureSpot();
        const read = this.getDetectorReading();
        this.notify(`📡 금속탐지기 스캔 ON! 현재 신호 거리 약 ${read.meters}m (${read.dirLabel})`);
      } else {
        this.notify('📡 금속탐지기 전원을 껐습니다.');
      }
      return this.detectorOn;
    }

    getDetectorReading() {
      if (!this.treasureSpot || !this.treasureSpot.active) {
        return { active: false, meters: 0, dirLabel: '신호 없음' };
      }
      const p = this.state.player;
      const dx = this.treasureSpot.x - p.x;
      const dy = this.treasureSpot.y - p.y;
      const d = Math.hypot(dx, dy);
      const meters = Math.max(1, Math.round(d / 28));
      const ns = dy < -70 ? '북' : (dy > 70 ? '남' : '');
      const ew = dx < -70 ? '서' : (dx > 70 ? '동' : '');
      const dirLabel = (ns + ew) ? `${ns + ew}쪽` : '발밑 코앞!!';
      return { active: true, distPx: d, meters, dirLabel, uncovered: this.treasureSpot.uncovered };
    }

    interactTreasure() {
      if (!this.treasureSpot || !this.treasureSpot.active) return false;
      this.treasureSpot.uncovered = true;
      const tData = window.NojiData.TREASURES.find((t) => t.id === this.treasureSpot.treasureId) || window.NojiData.TREASURES[0];
      this.pendingTreasure = tData;
      window.NojiAudio.playSfx('discover');
      if (this.onOpenTreasure) this.onOpenTreasure(tData);
      return true;
    }

    resolveTreasureChoice(choice) {
      const tData = this.pendingTreasure;
      if (!tData) return null;
      this.pendingTreasure = null;
      if (this.treasureSpot) this.treasureSpot.active = false;
      this.treasureSpot = null;

      this.state.treasuresFound[tData.id] = (this.state.treasuresFound[tData.id] || 0) + 1;
      const s = this.state;
      let resultMsg = '';

      if (tData.id === 'rtx_5090') {
        if (choice === 'honest') {
          this.addGold(1200);
          this.addGems(35);
          s.harmony += 18;
          this.addItem('pork_belly', 2);
          if (!s.family.married) this.gainAffection(8, '비상금 RTX 5090을 주인에게 돌려준 미담에 서연님이 감탄합니다');
          this.addJournal('수풀에 숨겨져 있던 미개봉 RTX 5090을 주인 유부남 캠퍼에게 무사히 돌려주었다! 눈물의 사례금을 받았다.');
          resultMsg = '😭 유부남 캠퍼가 눈물을 흘리며 사례금 [+1,200G · +35💎]와 [통삼겹 2팩]을 안겨주었습니다!!';
        } else {
          s.ownedGear.rtx5090_rig = (s.ownedGear.rtx5090_rig || 0) + 1;
          const rx = CAMP_CENTER.x - 125;
          const ry = CAMP_CENTER.y - 32;
          if (this.canPlaceGearAt('rtx5090_rig', rx, ry)) {
            this.getPlacedGearList().push({ uid: 'rtx_' + Date.now(), gearId: 'rtx5090_rig', x: rx, y: ry, rot: 0 });
          }
          this.addJournal('산속에서 발굴한 GeForce RTX 5090을 내 박지 파워뱅크에 직결했다! 텐트 안이 후끈후끈하고 골드가 채굴된다.');
          resultMsg = '🖥️ [RTX 5090 난방·연산 리그]가 내 박지에 설치되었습니다! (풀로드 발열 난방 + 주기적 자동 골드 연산!)';
        }
      } else if (tData.id === 'lost_wallet') {
        if (choice === 'honest') {
          this.addGold(850);
          this.addGems(25);
          s.harmony += 20;
          s.stats.serenity = 100;
          if (!s.family.married) this.gainAffection(7, '돈지갑을 정직하게 신고한 모습에 서연님이 반했습니다');
          this.addJournal('노지에서 주운 두툼한 오만원권 돈지갑을 파출소에 신고해 주인에게 돌려드리고 감사 사례금을 받았다.');
          resultMsg = '🚔 지갑 주인분이 거듭 감사 인사를 전하며 사례금 [+850G · +25💎]를 보내왔습니다!';
        } else {
          this.addGold(1100);
          s.harmony = Math.max(0, s.harmony - 5);
          s.stats.serenity = clamp(s.stats.serenity - 18, 20, 100);
          this.addJournal('두툼한 지갑을 슬쩍 비상금으로 챙겼다... 모닥불을 볼 때마다 양심이 콕콕 찔린다.');
          resultMsg = '🤫 비상금 [+1,100G]를 챙겼습니다! (단, 양심의 가책으로 평온도 -18 & 자연친화도 -5)';
        }
      } else if (tData.id === 'gold_ring') {
        if (choice === 'honest') {
          this.addGold(950);
          this.addGems(30);
          s.harmony += 25;
          this.addItem('coffee_bean', 2);
          if (!s.family.married) this.gainAffection(9, '어르신 부부의 결혼반지를 찾아드린 따뜻한 마음에 서연님이 감동했습니다');
          this.addJournal('흙 속에서 찾은 24K 순금 결혼반지를 노부부에게 돌려드렸다. 평생 잊지 못할 따뜻한 인연이 되었다.');
          resultMsg = '💍 어르신 부부가 손을 꼭 잡고 고마워하시며 사례금 [+950G · +30💎]와 [게이샤 원두 2봉]을 주셨습니다!';
        } else {
          this.addGold(900);
          s.stats.serenity = clamp(s.stats.serenity - 10, 20, 100);
          this.addJournal('노지에서 주운 24K 순금 반지를 금괴 세공 재료 및 시세로 확보했다.');
          resultMsg = '💰 순금 반지를 확보해 [+900G] 및 프러포즈 반지함 세공 재료를 마련했습니다!';
        }
      } else if (tData.id === 'wild_ginseng') {
        s.stats.warmth = 100;
        s.stats.satiety = 100;
        s.stats.serenity = 100;
        s.player.hp = 100;
        if (choice === 'honest') {
          this.addGold(500);
          if (!s.family.married) this.gainAffection(8, '귀한 백 년 천종산삼 차를 서연님과 함께 나누었습니다');
          resultMsg = '🍵 백 년 묵은 천종산삼 기운으로 모든 컨디션이 100% 회복되고 [+500G]를 얻었습니다!!';
        } else {
          this.addGold(1350);
          this.addGems(20);
          s.harmony += 15;
          resultMsg = '🌿 약재상 경매 출품 대성공!! [+1,350G · +20💎]를 획득했습니다!';
        }
        this.addJournal('깊은 숲 이끼 바위 밑에서 백 년 묵은 천종산삼을 캐는 행운을 누렸다!');
      } else if (tData.id === 'star_meteorite') {
        if (choice === 'honest') {
          this.addGold(450);
          this.spawnUFOEvent();
          resultMsg = '🛸 운석 파동 신호에 응답해 숲 너머 공터에 [미확인 UFO와 외계인 캠퍼]가 착륙했습니다!! (+450G)';
        } else {
          this.addGold(1250);
          this.addGems(25);
          this.gainMastery('nature', 45);
          resultMsg = '☄️ 천문 박물관에 희귀 운석 표본을 출품해 [+1,250G · +25💎]를 얻었습니다!';
        }
        this.addJournal('푸른 오로라 빛을 머금은 별똥별 운석 조각을 발견했다.');
      }

      window.NojiAudio.playSfx('discover');
      this.notify(resultMsg);
      // 다음 탐험을 위해 새 위치에 다른 숨겨진 보물 조용히 준비
      setTimeout(() => {
        if (!this.treasureSpot) this._spawnTreasureSpot();
      }, 800);
      this.save();
      return resultMsg;
    }

    // --- 심야 UFO 불시착 & 길 잃은 외계인 백패커 👽 ---
    spawnUFOEvent() {
      if (this.ufoEvent && this.ufoEvent.active) return true;
      for (let tries = 0; tries < 30; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const ux = clamp(CAMP_CENTER.x + Math.cos(ang) * 460, 260, this.width - 260);
        const uy = clamp(CAMP_CENTER.y + Math.sin(ang) * 310, 250, this.height - 240);
        if (!this.isWalkable(ux, uy) || this.getWaterFactor(ux, uy) > -0.2) continue;

        this.ufoEvent = {
          active: true,
          x: ux,
          y: uy,
          alienX: ux - 38,
          alienY: uy + 32,
          life: 210,
          helped: false
        };
        window.NojiAudio.playSfx('ufoHum');
        const dir = ux > CAMP_CENTER.x ? '동쪽' : '서쪽';
        this.notify(`🛸 [미확인 비행물체 착륙!!] ${dir} 숲 공터에 초록빛 광선과 함께 UFO가 불시착했습니다! 은박 담요를 두른 외계인이 추위에 떨고 있어요!`);
        return true;
      }
      return false;
    }

    interactUFO() {
      if (!this.ufoEvent || !this.ufoEvent.active) return;
      if (this.onOpenUFO) this.onOpenUFO();
    }

    resolveAlienAction(mode) {
      if (!this.ufoEvent || !this.ufoEvent.active) return null;
      const s = this.state;

      if (mode === 'ramen' && (s.inventory.ramen_pack || 0) > 0) {
        this.useItem('ramen_pack', 1);
      } else if (mode === 'smore' && (s.inventory.marshmallow || 0) > 0) {
        this.useItem('marshmallow', 1);
      }

      s.ownedGear.alien_lantern = (s.ownedGear.alien_lantern || 0) + 1;
      s.ownedSkins.galactic_ufo = true;
      this.addGold(500);
      this.addGems(40);
      s.player.flashlightBattery = 100;

      const lx = CAMP_CENTER.x + 92;
      const ly = CAMP_CENTER.y - 36;
      if (this.getPlacedCount('alien_lantern') === 0 && this.canPlaceGearAt('alien_lantern', lx, ly)) {
        this.getPlacedGearList().push({ uid: 'alien_' + Date.now(), gearId: 'alien_lantern', x: lx, y: ly, rot: 0 });
      }

      const ux = this.ufoEvent.x;
      const uy = this.ufoEvent.y;
      this.ufoEvent = null;

      window.NojiAudio.playSfx('ufoHum');
      setTimeout(() => window.NojiAudio.playSfx('discover'), 250);
      this.spawnFloatingText(ux, uy - 64, '👽 "삐리리! 지구의 라면과 마시멜로는 최고다!!"', '#38d9a9');
      this.addJournal('한밤중 불시착한 외계인 백패커에게 따뜻한 모닥불과 음식을 나눠주고 [반중력 플라즈마 랜턴]과 [UFO 홀로그램 텐트 스킨]을 선물 받았다!!');
      const msg = '🛸 감동한 외계인이 [반중력 플라즈마 오브 랜턴] + [제타 성운 홀로그램 스킨] + [+500G · +40💎]를 선물하고 귀환했습니다!!';
      this.notify(msg);
      this.save();
      return msg;
    }

    // --- 유기견 「초코」 구조 & 입양 ---
    spawnStrayDog(silent) {
      if (this.state.family.hasDog || (this.strayDogEvent && this.strayDogEvent.active)) return false;
      const dx = CAMP_CENTER.x + 215;
      const dy = CAMP_CENTER.y + 75;
      this.strayDogEvent = { active: true, x: dx, y: dy };
      if (!silent) {
        window.NojiAudio.playSfx('dogBark');
        this.notify('🐕 박지 근처 수풀에서 배고픈 아기 시바·진도 믹스견 [초코]가 꼬리를 살랑이며 바라봅니다! 다가가 밥을 줘보세요!');
      }
      return true;
    }

    adoptStrayDog() {
      if (!this.strayDogEvent || !this.strayDogEvent.active) return false;
      this.strayDogEvent = null;
      this.state.family.hasDog = true;
      this._syncFamilyEntities();
      this.addGold(200);
      this.addGems(15);
      this.state.harmony += 15;
      window.NojiAudio.playSfx('dogBark');
      setTimeout(() => window.NojiAudio.playSfx('discover'), 200);
      this.spawnFloatingText(CAMP_CENTER.x - 60, CAMP_CENTER.y + 30, '🐕 캠핑 반려견 [초코] 가족 합류!!', '#ffd43b');
      this.addJournal('추위에 떨던 귀여운 강아지 [초코]에게 따뜻한 밥을 내어주자 평생의 캠핑 단짝 반려견이 되었다!');
      this.notify('🐕 [초코]가 캠핑 가족이 되었습니다! 이제 땅속 금반지·RTX 5090 냄새를 추적해주고 밤 맹수도 미리 짖어 알려줍니다!');
      this.save();
      return true;
    }

    // --- 새벽 물안개 산신령 금도끼·은도끼 이벤트 ---
    spawnSpiritEvent() {
      if (this.spiritEvent && this.spiritEvent.active) return true;
      const p = this.state.player;
      let sx = CAMP_CENTER.x + 180;
      let sy = 1170;
      for (let y = 320; y < this.height - 180; y += 35) {
        const wf = this.getWaterFactor(p.x + 80, y);
        if (wf >= -0.25 && wf <= 0.08) {
          sx = clamp(p.x + 80, 220, this.width - 220);
          sy = y;
          break;
        }
      }
      this.spiritEvent = { active: true, x: sx, y: sy, life: 160 };
      window.NojiAudio.playSfx('spiritChime');
      this.notify('🌫️✨ 물안개 피어오르는 수면 위로 신비로운 [백발 산신령]이 금도끼와 은도끼를 들고 나타났습니다!!');
      return true;
    }

    interactSpirit() {
      if (!this.spiritEvent || !this.spiritEvent.active) return;
      if (this.onOpenSpirit) this.onOpenSpirit();
    }

    resolveSpiritChoice(choice) {
      if (!this.spiritEvent) return null;
      this.spiritEvent = null;
      if (choice === 'honest') {
        this.state.ownedGear.golden_axe = 1;
        this.addGold(600);
        this.addGems(30);
        this.state.harmony += 20;
        window.NojiAudio.playSfx('spiritChime');
        this.addJournal('새벽 물안개 속 산신령에게 정직하게 대답하여 전설의 [황금 다마스커스 명장 도끼]를 하사받았다!');
        const msg = '✨ "허허허, 참으로 정직한 노지 캠퍼로구나!!" 산신령님이 [황금 다마스커스 명장 도끼]와 [+600G · +30💎]를 하사하셨습니다! (원목 3배 · 멧돼지 일격 퇴치!)';
        this.notify(msg);
        this.save();
        return msg;
      }
      this.state.stats.serenity = clamp(this.state.stats.serenity - 8, 20, 100);
      const msg = '🌩️ "네 이놈!! 욕심이 과하구나, 자연을 겸손히 아끼거라!!" 산신령님이 안개와 함께 사라지셨습니다...';
      this.notify(msg);
      return msg;
    }

    // --- 모닥불 마틴 트래블 통기타 버스킹 ---
    strumCampGuitar() {
      window.NojiAudio.playSfx('guitarStrum');
      this.guitarTimer = 2.6;
      const p = this.state.player;
      this.spawnFloatingText(p.x, p.y - 88, '🎸 ♪ ♫ 감성 통기타 선율~', '#ffe066');

      if (this.timers.guitarCooldown <= 0) {
        this.timers.guitarCooldown = 14;
        this.state.stats.serenity = clamp(this.state.stats.serenity + 16, 0, 100);
        this.state.stats.warmth = clamp(this.state.stats.warmth + 8, 0, 100);
        this.gainXp(10);
        this._progressQuests('guitar', 'martin_guitar', 1);
        if (this.isSeoyeonPresent() && !this.state.family.married) {
          this.gainAffection(3, '모닥불 앞 감미로운 기타 연주에 서연님이 눈을 감고 귀 기울입니다');
        } else {
          this.notify('🎸 모닥불 타닥임 위로 어쿠스틱 통기타 선율이 포근하게 퍼집니다.');
        }
        if (this.isNightTime() && this.wildlifeEntities.length < 6) {
          this.wildlifeEntities.push({
            uid: 'ff_' + Date.now(),
            id: 'firefly',
            x: p.x + (Math.random() * 140 - 70),
            y: p.y + (Math.random() * 90 - 45),
            vx: 12,
            vy: -8,
            facing: 1,
            life: 45,
            moveTimer: 2,
            observed: true,
            interacted: false,
            hop: 0
          });
        }
      }
      return true;
    }

    // --- 소니 ICF-5900 단파 라디오 주파수 수신 ---
    tuneRadio(channelId) {
      window.NojiAudio.playSfx('radioStatic');
      if (channelId === 'fm_cozy') {
        setTimeout(() => window.NojiAudio.playSfx('guitarStrum'), 180);
        this.state.stats.serenity = clamp(this.state.stats.serenity + 14, 0, 100);
        return '🎵 [89.1 MHz 솔바람 FM] "오늘 밤도 전국 노지에서 불멍 중인 캠퍼 여러분, 평안한 밤 되세요..." 잔잔한 통기타 엽서 사연에 마음이 포근해집니다! (평온 회복)';
      }
      if (channelId === 'am_lost') {
        if (!this.treasureSpot || !this.treasureSpot.active) this._spawnTreasureSpot();
        const tInfo = window.NojiData.TREASURES.find((t) => t.id === this.treasureSpot.treasureId);
        const read = this.getDetectorReading();
        return `📢 [96.3 MHz 분실물 방송] "긴급 제보입니다! 현재 계신 박지 기준 [${read.dirLabel} 약 ${read.meters}m] 지점 수풀/모래 근처에 [${tInfo ? tInfo.name : '귀중품'}]이(가) 묻혀 있다는 소식입니다!!"`;
      }
      if (channelId === 'wx_noaa') {
        const wInfo = window.NojiData.WEATHER_INFO[this.state.weather] || window.NojiData.WEATHER_INFO.clear;
        const mistTip = this.isDawnMistTime()
          ? '현재 물가에 자욱한 새벽 물안개가 끼어 있어 황금잉어와 산신령 조우 확률이 높습니다!'
          : '새벽 05:00~08:00 사이 물가로 가시면 환상적인 새벽 물안개와 산신령을 만날 수 있습니다.';
        return `🌤️ [104.5 MHz 산악 기상청] 현재 기온 ${this.getAmbientTemperature()}°C · 기상 [${wInfo.name}]. ${mistTip}`;
      }
      if (channelId === 'sw_alien') {
        this.spawnUFOEvent();
        return '🛸 [133.7 MHz 미확인 심우주 대역] "치지직... 삐리리... 지구 캠퍼의 모닥불 좌표를 수신했다..." 헉!! 방금 숲 너머 공터에 진짜 소형 UFO가 착륙했습니다!!';
      }
      return '📻 지지직... 다이얼을 돌려 주파수를 맞춰보세요.';
    }

    getSeasonName() {
      return window.NojiData.SEASONS[this.state.seasonIndex % 4];
    }

    isNightTime() {
      return this.state.timeOfDay >= 19.3 || this.state.timeOfDay < 5.4;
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
            if (wInfo) this.notify(`${wInfo.icon} 날씨 변화: ${wInfo.name} — ${wInfo.desc}`);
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

    // ========================================================================
    // 알박기 유령 텐트 · 민폐족(소음·시비·패싸움) · 불지르기(방화) · 112 경찰 출동 & 유치장!
    // ========================================================================
    isNearNuisance(x, y, maxDist = 145) {
      if (!this.nuisanceEvent || !this.nuisanceEvent.active) return false;
      if (dist(x, y, this.nuisanceEvent.x, this.nuisanceEvent.y) < maxDist) return true;
      return (this.nuisanceEvent.campers || []).some((c) => dist(x, y, c.x, c.y) < maxDist - 15);
    }

    spawnNuisanceEvent(forcedMode) {
      if (this.policeStationState.active || this.icuState.active || this.weddingState.active) return null;
      const modes = ['albakgi', 'loud', 'heckle', 'brawl'];
      const mode = forcedMode || modes[Math.floor(Math.random() * modes.length)];

      let nx = CAMP_CENTER.x + 360;
      let ny = CAMP_CENTER.y - 60;
      for (let tries = 0; tries < 35; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 340 + Math.random() * 190;
        const tx = clamp(CAMP_CENTER.x + Math.cos(ang) * r, 240, this.width - 240);
        const ty = clamp(CAMP_CENTER.y + Math.sin(ang) * r * 0.72, 220, this.height - 200);
        if (this.getWaterFactor(tx, ty) > -0.32) continue;
        if (dist(tx, ty, this.jeep.x, this.jeep.y) < 230) continue;
        if (dist(tx, ty, CAMP_CENTER.x, CAMP_CENTER.y) < 250) continue;
        nx = tx;
        ny = ty;
        break;
      }

      const campers = [];
      if (mode === 'loud') {
        campers.push({
          id: 'nuis_1',
          name: '뽕짝 박부장',
          x: nx - 34,
          y: ny + 18,
          vx: 0,
          vy: 0,
          dir: 0,
          facing: 1,
          coat: '#82c91e',
          pants: '#212529',
          state: 'loud',
          speech: '🔊 쿵짝쿵짝~!! 내 나이가 어때서~!! 🎶',
          speechTimer: 5.5
        });
      } else if (mode === 'heckle') {
        campers.push({
          id: 'nuis_1',
          name: '텃세 최사장',
          x: nx - 28,
          y: ny + 22,
          vx: 0,
          vy: 0,
          dir: 0,
          facing: -1,
          coat: '#e03131',
          pants: '#343a40',
          state: 'heckle',
          speech: '어이 거기! 내가 찜한 명당에 텐트 쳤네?! 💢',
          speechTimer: 6.0
        });
      } else if (mode === 'brawl') {
        campers.push(
          {
            id: 'nuis_a',
            name: '뽕짝 박부장',
            x: nx - 28,
            y: ny + 24,
            vx: 0,
            vy: 0,
            dir: 2,
            facing: 1,
            coat: '#82c91e',
            pants: '#212529',
            state: 'brawl',
            speech: '야!! 내 알박기 줄에 왜 걸려 넘어져?! 💥',
            speechTimer: 5.5
          },
          {
            id: 'nuis_b',
            name: '텃세 최사장',
            x: nx + 28,
            y: ny + 24,
            vx: 0,
            vy: 0,
            dir: 6,
            facing: -1,
            coat: '#e03131',
            pants: '#343a40',
            state: 'brawl',
            speech: '새벽부터 스피커 안 꺼?! 한판 붙어!! 💢',
            speechTimer: 5.5
          }
        );
      }

      this.nuisanceEvent = {
        active: true,
        mode,
        x: nx,
        y: ny,
        burning: false,
        burnedToAsh: false,
        burnTimer: 0,
        arsonByPlayer: false,
        scoldCount: 0,
        brawlElapsed: 0,
        chatTimer: 4.2,
        life: 220,
        campers
      };

      const dirLabel = nx >= CAMP_CENTER.x ? '동쪽' : '서쪽';
      if (mode === 'albakgi') {
        this.notify(`⛺ [${dirLabel} 불법 알박기 발견!] 수개월간 방치된 흉물 [알박기 유령 텐트]가 명당을 점령하고 있습니다! 다가가 불태우거나[B] 철거하세요!`);
      } else if (mode === 'heckle') {
        window.NojiAudio.playSfx('boarSnort');
        this.notify(`💢 [민폐족 시비 발생!] ${dirLabel} 박지의 진상 캠퍼 [최사장]이 우리 사이트로 걸어와 시비를 걸기 시작합니다!!`);
      } else if (mode === 'brawl') {
        window.NojiAudio.playSfx('hit');
        this.notify(`💥 [민폐족끼리 패싸움 발발!] ${dirLabel} 숲가에서 진상 캠퍼 둘이 소음·자리 문제로 멱살잡이 싸움을 벌이고 있습니다!!`);
      } else {
        window.NojiAudio.playSfx('radioStatic');
        this.notify(`🔊 [소음 민폐족 출현!] ${dirLabel} 숲가에서 풀볼륨 블루투스 스피커를 틀어 평온도가 하락하고 있습니다! 혼내주거나 불태워버리세요!`);
      }
      return this.nuisanceEvent;
    }

    interactNuisance() {
      if (!this.nuisanceEvent || !this.nuisanceEvent.active) return false;
      const p = this.state.player;
      const target = this.nuisanceEvent.campers[0] || this.nuisanceEvent;
      p.dir = vecToDir8(target.x - p.x, target.y - p.y);
      p.facing = target.x >= p.x ? 1 : -1;
      if (this.onOpenNuisance) this.onOpenNuisance(this.nuisanceEvent);
      return true;
    }

    scoldNuisance() {
      const ev = this.nuisanceEvent;
      if (!ev || !ev.active || ev.burning) return false;

      if (ev.mode === 'albakgi') {
        this.nuisanceEvent = null;
        this.addGold(140);
        this.state.harmony += 10;
        this.state.stats.serenity = clamp(this.state.stats.serenity + 30, 0, 100);
        this.gainMastery('lnt', 24);
        window.NojiAudio.playSfx('discover');
        this.addJournal('군청 단속반에 위치 좌표를 전송하고 방치된 불법 알박기 유령 텐트를 합법 철거했다.');
        this.notify('🧹 불법 알박기 유령 텐트를 깔끔하게 철거·수거했습니다! (클린 포상금 +140G · 자연친화도 +10)');
        return 'cleared';
      }

      ev.scoldCount = (ev.scoldCount || 0) + 1;
      // 첫 참교육 시 30% 확률로 적반하장 반발 -> 한 번 더 혼내주거나 불지르기/112 신고 유도!
      if (ev.scoldCount === 1 && ev.mode !== 'brawl' && Math.random() < 0.30) {
        const c0 = ev.campers[0];
        if (c0) {
          c0.state = 'heckle';
          c0.speech = '뭐야?! 네가 이 노지 주인이야?! 시비 걸지 마!! 💢';
          c0.speechTimer = 6.5;
        }
        window.NojiAudio.playSfx('hit');
        this.spawnFloatingText(ev.x, ev.y - 72, '💢 적반하장!! 말을 안 듣습니다!', '#ff6b6b');
        this.notify('💢 민폐 캠퍼가 적반하장으로 맞섭니다! 한 번 더 강하게 참교육하거나, 112 신고 / 🔥텐트 불지르기로 응징하세요!');
        return 'resisted';
      }

      // 통쾌한 팩폭 & 고광량 서치라이트 참교육 성공!
      const rewardGold = ev.mode === 'brawl' ? 220 : 180;
      this.addGold(rewardGold);
      this.state.harmony += 8;
      this.state.stats.serenity = clamp(this.state.stats.serenity + 38, 0, 100);
      this.gainXp(22);
      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(this.state.player.x, this.state.player.y - 96, `😤 참교육 완승!! (+${rewardGold}G · 평온 회복!)`, '#ffe066');
      this.addJournal('고성방가와 쓰레기 투기를 일삼던 민폐 캠퍼들을 산림보호법과 정론으로 단호하게 혼내주어 쫓아냈다!');
      this.notify(`😤 통쾌한 참교육 성공!! 민폐 캠퍼들이 "죄송합니다!!"라며 헐레벌떡 짐을 싸서 도망갔습니다! (+${rewardGold}G · 자연친화도 +8)`);
      this.nuisanceEvent = null;
      return 'cleared';
    }

    burnNuisanceTent(fromRemote = false) {
      const ev = this.nuisanceEvent;
      if (!ev || !ev.active) {
        if (!fromRemote) this.notify('🔥 현재 불태울 알박기 텐트나 민폐족 텐트가 주변에 없습니다.');
        return false;
      }
      if (ev.burning) {
        if (!fromRemote) this.notify('🔥 이미 텐트가 활활 불타오르고 있습니다!!');
        return false;
      }

      const p = this.state.player;
      if (!fromRemote) {
        p.dir = vecToDir8(ev.x - p.x, ev.y - p.y);
        p.facing = ev.x >= p.x ? 1 : -1;
      }

      ev.burning = true;
      ev.burnTimer = 0;
      ev.arsonByPlayer = !fromRemote;
      this.screenShake = 0.35;
      this.state.stats.serenity = clamp(this.state.stats.serenity + 48, 0, 100);

      window.NojiAudio.playSfx('spark');
      window.NojiAudio.playSfx('torchRoar');

      if (!fromRemote && window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastAction('burn_tent');
      }

      if (ev.mode === 'albakgi') {
        this.spawnFloatingText(ev.x, ev.y - 78, '🔥 화르륵!! 알박기 유령 텐트 소각 시작!!', '#ff922b');
        this.notify('🔥 6개월 방치된 흉물 [알박기 유령 텐트]에 파이어스틸 불꽃을 당겼습니다!! 속이 뻥 뚫리게 타오릅니다!!');
      } else {
        ev.campers.forEach((c) => {
          c.state = 'panic';
          c.speech = '으아아악!! 내 텐트 불탄다!! 112 신고해!! 😱🔥';
          c.speechTimer = 8.0;
        });
        this.spawnFloatingText(ev.x, ev.y - 84, '🔥 민폐족 텐트 방화!! (🚓 112 순찰차 출동!!)', '#ff5252');
        this.notify('🔥 민폐족 텐트에 불을 질렀습니다!! 진상들이 비명을 지르며 112에 신고했습니다! 🚓경찰 도착 전에 멀리 도망치거나 차 안으로 숨으세요!!');
        this.spawnPoliceDispatch('arson_investigate', ev.x, ev.y);
      }
      return true;
    }

    reportNuisanceToPolice() {
      const ev = this.nuisanceEvent;
      if (!ev || !ev.active) {
        this.notify('🚓 현재 신고할 민폐 캠퍼나 불법 알박기 현장이 없습니다.');
        return false;
      }
      if (this.policeEvent && this.policeEvent.active) {
        this.notify('🚓 이미 112 순찰차가 현장으로 긴급 출동 중입니다!');
        return false;
      }
      window.NojiAudio.playSfx('radioStatic');
      window.NojiAudio.playSfx('siren');
      this.spawnPoliceDispatch('report_nuisance', ev.x, ev.y);
      this.notify('🚓 112 산악순찰대에 불법 알박기·고성방가 민폐족을 신고했습니다! 잠시 후 순찰차가 도착합니다!');
      return true;
    }

    // 언제든 도끼 휘두르기 ([X] 키 또는 버튼) — 사람(민폐족·이웃 NPC)을 맞추면 즉시 경찰 출동 & 경찰서행!!
    swingAxe() {
      const p = this.state.player;
      if (p.inJeep || this.icuState.active || this.policeStationState.active) return false;
      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
      }

      this.axeSwingTimer = 0.34;
      window.NojiAudio.playSfx('chop');

      if (this._checkHumanHitByAxe(96)) return true;

      if (this.threat && this.threat.active && dist(p.x, p.y, this.threat.x, this.threat.y) < 155) {
        return this.attackThreatWithAxe();
      }

      const nearTree = this.trees.find((t) => dist(p.x, p.y, t.x, t.y) < 95);
      if (nearTree) {
        this.startChopTree(nearTree);
        return true;
      }

      this.spawnFloatingText(p.x, p.y - 88, '🪓 휙—! (주변에 사람 조심!)', '#dee2e6');
      return true;
    }

    _checkHumanHitByAxe(hitRadius = 92) {
      const p = this.state.player;
      if (this.policeEvent && this.policeEvent.reason === 'axe_arrest') return true;

      // 1) 민폐족 캠퍼를 도끼로 때렸을 때!
      if (this.nuisanceEvent && this.nuisanceEvent.active && this.nuisanceEvent.campers.length > 0) {
        const hitCamper = this.nuisanceEvent.campers.find((c) => dist(p.x, p.y, c.x, c.y) < hitRadius);
        if (hitCamper) {
          p.dir = vecToDir8(hitCamper.x - p.x, hitCamper.y - p.y);
          p.facing = hitCamper.x >= p.x ? 1 : -1;
          hitCamper.state = 'panic';
          hitCamper.speech = '으아악!! 사, 사람 살려!! 도끼로 때렸어!! 112!! 😱';
          hitCamper.speechTimer = 6.0;
          const d = Math.max(1, dist(p.x, p.y, hitCamper.x, hitCamper.y));
          hitCamper.x += ((hitCamper.x - p.x) / d) * 42;
          hitCamper.y += ((hitCamper.y - p.y) / d) * 28;

          this.screenShake = 0.55;
          window.NojiAudio.playSfx('hit');
          window.NojiAudio.playSfx('siren');
          this.spawnFloatingText(hitCamper.x, hitCamper.y - 86, '💥 도끼 타격 사고!! 🚓 112 경찰 긴급체포 출동!!', '#ff4d4f');
          this.notify('🚔 헉!! 민폐 캠퍼에게 도끼를 휘둘렀습니다!! 112 순찰차가 사이렌을 울리며 즉시 체포하러 출동합니다!!');
          this.spawnPoliceDispatch('axe_arrest', p.x, p.y, 'axe_nuisance');
          return true;
        }
      }

      // 2) 일반 선량한 이웃 캠퍼(NPC)를 실수로 도끼로 때렸을 때!
      if (this.npcVisit && this.npcVisit.active && !this.npcVisit.isHeroine) {
        const npcX = this.npcVisit.x - 42;
        const npcY = this.npcVisit.y + 4;
        if (dist(p.x, p.y, npcX, npcY) < hitRadius - 8) {
          this.screenShake = 0.55;
          window.NojiAudio.playSfx('hit');
          window.NojiAudio.playSfx('siren');
          this.spawnFloatingText(npcX, npcY - 84, '😱 헉!! 이웃 캠퍼 오인 도끼질!! 🚓 112 출동!!', '#ff4d4f');
          this.notify('🚔 아뿔싸!! 실수로 선량한 옆 캠퍼에게 도끼를 휘둘러 112 경찰이 긴급 출동했습니다!!');
          this.spawnPoliceDispatch('axe_arrest', p.x, p.y, 'axe_npc');
          return true;
        }
      }
      return false;
    }

    spawnPoliceDispatch(reason, targetX, targetY, arrestCause = 'axe_nuisance') {
      const p = this.state.player;
      const fromRight = targetX > CAMP_CENTER.x;
      const startX = clamp(targetX + (fromRight ? 340 : -340), 160, this.width - 160);
      const startY = clamp(targetY - 120, 180, this.height - 160);

      this.policeEvent = {
        active: true,
        reason,
        arrestCause,
        carX: startX,
        carY: startY,
        officerX: startX,
        officerY: startY + 18,
        targetX,
        targetY,
        dir: fromRight ? 6 : 2,
        facing: fromRight ? -1 : 1,
        phase: 'arriving',
        timer: 0,
        sirenTick: 0,
        suspectPlayer: reason === 'axe_arrest' || reason === 'arson_investigate'
      };
      if (reason === 'axe_arrest') {
        // 도끼 폭행은 현행범 긴급출동으로 빠르게 도착
        this.policeEvent.carX = clamp(p.x + (fromRight ? 210 : -210), 150, this.width - 150);
        this.policeEvent.carY = clamp(p.y - 60, 170, this.height - 140);
        this.policeEvent.officerX = this.policeEvent.carX;
        this.policeEvent.officerY = this.policeEvent.carY + 16;
      }
      return this.policeEvent;
    }

    _updateNuisanceAndPolice(dt) {
      const p = this.state.player;

      // 1) 알박기 & 민폐족 자동 스폰 타이머
      if (!this.nuisanceEvent && !this.policeEvent && !this.threat && !(window.NojiRenderer && window.NojiRenderer.zenMode)) {
        this.timers.nuisanceSpawn -= dt;
        if (this.timers.nuisanceSpawn <= 0) {
          this.timers.nuisanceSpawn = 68 + Math.random() * 45;
          this.spawnNuisanceEvent();
        }
      }

      // 2) 민폐족 시비 · 패싸움 · 텐트 화재 진행
      if (this.nuisanceEvent && this.nuisanceEvent.active) {
        const ev = this.nuisanceEvent;
        ev.life -= dt;
        ev.chatTimer -= dt;

        if (ev.burning) {
          ev.burnTimer += dt;
          ev.campers.forEach((c) => {
            const ang = (ev.burnTimer * 5.5) + (c.id === 'nuis_b' ? Math.PI : 0);
            c.vx = Math.cos(ang) * 95;
            c.vy = Math.sin(ang) * 55;
            const nx = c.x + c.vx * dt;
            const ny = c.y + c.vy * dt;
            if (this.isWalkable(nx, ny)) {
              c.x = nx;
              c.y = ny;
            }
            c.dir = vecToDir8(c.vx, c.vy);
            c.facing = c.vx >= 0 ? 1 : -1;
          });

          if (ev.burnTimer >= 5.2 && !ev.burnedToAsh) {
            ev.burnedToAsh = true;
            if (ev.mode === 'albakgi') {
              this.addGold(150);
              this.state.harmony += 6;
              this.state.stats.serenity = 100;
              window.NojiAudio.playSfx('discover');
              this.spawnFloatingText(ev.x, ev.y - 68, '🔥 알박기 유령 텐트 완전 소각!! (통쾌함 MAX · +150G)', '#ffd43b');
              this.addJournal('강변 명당을 무단 점령하던 불법 알박기 텐트를 불태워 흔적도 없이 정의구현했다!');
              this.notify('🔥 흉물스럽던 알박기 텐트가 한 줌의 재가 되어 사라졌습니다!! 평온도가 100%로 회복되고 숨겨진 비상금 +150G를 발견했습니다!');
              this.nuisanceEvent = null;
            } else {
              this.spawnFloatingText(ev.x, ev.y - 64, '💨 민폐족 텐트 전소! 순찰차가 현장 도착 임박!!', '#ffa94d');
            }
          }
        } else {
          // 평상시 민폐족 AI (시비 걸기 / 자기들끼리 싸우기 / 소음 공해)
          const prof = window.NojiData.NUISANCE_PROFILES[ev.mode] || window.NojiData.NUISANCE_PROFILES.loud;
          if (ev.chatTimer <= 0) {
            ev.chatTimer = 4.5 + Math.random() * 2.5;
            if (ev.mode === 'brawl' && ev.campers.length >= 2) {
              ev.campers[0].speech = prof.linesA[Math.floor(Math.random() * prof.linesA.length)];
              ev.campers[0].speechTimer = 4.0;
              ev.campers[1].speech = prof.linesB[Math.floor(Math.random() * prof.linesB.length)];
              ev.campers[1].speechTimer = 4.0;
              if (dist(p.x, p.y, ev.x, ev.y) < 420) window.NojiAudio.playSfx('hit');
            } else if (ev.campers[0] && prof.lines) {
              ev.campers[0].speech = prof.lines[Math.floor(Math.random() * prof.lines.length)];
              ev.campers[0].speechTimer = 4.2;
            }
          }

          if (ev.mode === 'brawl') {
            ev.brawlElapsed += dt;
            if (ev.campers.length >= 2) {
              const lunge = Math.sin(ev.brawlElapsed * 9) * 10;
              ev.campers[0].x = ev.x - 22 + lunge;
              ev.campers[1].x = ev.x + 22 - lunge;
              ev.campers[0].dir = 2;
              ev.campers[0].facing = 1;
              ev.campers[1].dir = 6;
              ev.campers[1].facing = -1;
            }
            // 둘이 계속 싸우면 16초 뒤 자동으로 112 경찰이 출동해서 둘 다 연행!
            if (ev.brawlElapsed >= 16 && !this.policeEvent) {
              window.NojiAudio.playSfx('siren');
              this.notify('🚓 민폐 캠퍼들의 난투극 소리에 인근 주민 신고로 112 순찰차가 자동 출동했습니다!!');
              this.spawnPoliceDispatch('brawl_dispatch', ev.x, ev.y);
            }
          } else if (ev.campers[0] && ev.campers[0].state === 'heckle' && !p.inJeep) {
            // 우리 캠프의 주인공 앞으로 걸어와서 시비 걸기!
            const c = ev.campers[0];
            const goalX = p.x + (ev.x >= p.x ? 56 : -56);
            const goalY = p.y + 8;
            const dG = dist(c.x, c.y, goalX, goalY);
            if (dG > 14 && dist(goalX, goalY, CAMP_CENTER.x, CAMP_CENTER.y) < 480) {
              c.vx = ((goalX - c.x) / dG) * 105;
              c.vy = ((goalY - c.y) / dG) * 105;
              const nx = c.x + c.vx * dt;
              const ny = c.y + c.vy * dt;
              if (this.isWalkable(nx, ny)) {
                c.x = nx;
                c.y = ny;
              }
              c.dir = vecToDir8(c.vx, c.vy);
              c.facing = c.vx >= 0 ? 1 : -1;
            } else {
              c.vx = 0;
              c.vy = 0;
              c.dir = vecToDir8(p.x - c.x, p.y - c.y);
              c.facing = p.x >= c.x ? 1 : -1;
            }
          }

          ev.campers.forEach((c) => {
            if (c.speechTimer > 0) c.speechTimer = Math.max(0, c.speechTimer - dt);
          });

          if (ev.life <= 0 && !this.policeEvent) {
            this.nuisanceEvent = null;
          }
        }
      }

      // 3) 112 순찰차 및 경찰관 출동 시퀀스
      if (this.policeEvent && this.policeEvent.active) {
        const pol = this.policeEvent;
        pol.timer += dt;
        pol.sirenTick += dt;

        if (pol.reason === 'axe_arrest') {
          pol.targetX = p.x;
          pol.targetY = p.y;
        }

        if (pol.phase === 'arriving') {
          const carGoalX = pol.targetX + (pol.carX >= pol.targetX ? 78 : -78);
          const carGoalY = pol.targetY + 18;
          const dCar = dist(pol.carX, pol.carY, carGoalX, carGoalY);
          if (dCar > 12) {
            pol.carX += ((carGoalX - pol.carX) / dCar) * 240 * dt;
            pol.carY += ((carGoalY - pol.carY) / dCar) * 240 * dt;
          }

          const dOff = dist(pol.officerX, pol.officerY, pol.targetX, pol.targetY);
          const offSpd = pol.reason === 'axe_arrest' ? 270 : 185;
          if (dOff > 26) {
            const dx = (pol.targetX - pol.officerX) / dOff;
            const dy = (pol.targetY - pol.officerY) / dOff;
            pol.officerX += dx * offSpd * dt;
            pol.officerY += dy * offSpd * dt;
            pol.dir = vecToDir8(dx, dy);
            pol.facing = dx >= 0 ? 1 : -1;
          } else {
            pol.phase = 'acting';
            pol.timer = 0;
            window.NojiAudio.playSfx('whistle');

            if (pol.reason === 'axe_arrest') {
              this.triggerPoliceBooking(pol.arrestCause || 'axe_nuisance');
              return;
            }
            if (pol.reason === 'arson_investigate') {
              const dSuspect = dist(p.x, p.y, pol.targetX, pol.targetY);
              if (!p.inJeep && dSuspect < 235) {
                this.triggerPoliceBooking('arson_caught');
                return;
              }
              this.spawnFloatingText(pol.officerX, pol.officerY - 82, '🚓 "방화 용의자가 도주했군! 민폐 야영객들도 전원 해산!"', '#74c0fc');
              this.notify('🚓 경찰 도착 전에 현장을 멀리 벗어나 체포를 피했습니다!! 경찰이 잔불을 끄고 민폐족들도 함께 퇴거시켰습니다!');
              this.nuisanceEvent = null;
            } else if (pol.reason === 'report_nuisance') {
              this.addGold(160);
              this.state.harmony += 10;
              this.state.stats.serenity = clamp(this.state.stats.serenity + 34, 0, 100);
              window.NojiAudio.playSfx('discover');
              this.spawnFloatingText(pol.officerX, pol.officerY - 82, '🚓 "고성방가·알박기 현행 단속! 즉시 철수하세요!" (+160G)', '#74c0fc');
              this.addJournal('112 산악순찰대 신고로 고성방가 민폐 캠퍼들을 합법 단속하고 공익 신고 포상금을 받았다.');
              this.notify('🚓 출동한 경찰관이 민폐족들에게 과태료를 부과하고 강제 철수시켰습니다! (공익 신고 포상 +160G · 친화도 +10)');
              this.nuisanceEvent = null;
            } else if (pol.reason === 'brawl_dispatch') {
              this.state.stats.serenity = clamp(this.state.stats.serenity + 25, 0, 100);
              this.spawnFloatingText(pol.officerX, pol.officerY - 82, '🚓 "삐익—! 두 분 다 쌍방폭행으로 파출소 동행합니다!"', '#74c0fc');
              this.notify('🚓 경찰이 패싸움하던 민폐 캠퍼 둘을 나란히 순찰차에 태워 연행해 갔습니다! 박지에 다시 평화가 찾아왔습니다.');
              this.nuisanceEvent = null;
            }
          }
        } else {
          if (pol.timer >= 2.6) {
            this.policeEvent = null;
          }
        }
      }
    }

    triggerPoliceBooking(causeType = 'axe_nuisance') {
      this.policeEvent = null;
      this.nuisanceEvent = null;
      this.threat = null;
      this.cancelFishing();
      this.chopTask.active = false;
      this.interiorState.active = false;
      this.state.player.targetX = null;
      this.state.player.targetY = null;
      this.state.player.pose = 'stand';
      this.state.player.inJeep = false;

      this.policeStationState = { active: true, cause: causeType };
      window.NojiAudio.playSfx('whistle');

      const logMap = {
        axe_nuisance: '시비를 걸어오던 민폐 캠퍼에게 홧김에(혹은 실수로) 도끼를 휘둘렀다가 112 순찰차에 실려 산악파출소 유치장 신세를 졌다...',
        axe_npc: '장작을 패려다 실수로 옆 캠퍼 앞에서 도끼를 휘둘러 파출소에서 밤새 경위서와 반성문을 썼다...',
        arson_caught: '민폐족의 텐트에 파이어스틸로 불을 질렀다가 미처 도망치지 못하고 현행범으로 붙잡혀 파출소 조사를 받았다...'
      };
      this.addJournal(logMap[causeType] || logMap.axe_nuisance);
      if (this.onPoliceStation) this.onPoliceStation(causeType);
    }

    releaseFromPoliceStation() {
      this.policeStationState.active = false;
      const s = this.state;
      const fine = Math.min(s.gold || 0, 180);
      this.spendGold(fine);

      s.day += 1;
      s.timeOfDay = 8.0;
      s.player.hp = 100;
      s.player.flashlightOn = false;
      s.player.x = this.jeep.x + 42;
      s.player.y = this.jeep.y + 50;
      s.player.dir = 0;
      s.player.pose = 'stand';
      s.stats.warmth = 85;
      s.stats.satiety = 75;
      s.stats.serenity = 78;

      window.NojiAudio.playSfx('discover');
      this.notify(`🚔 밤새 반성문 3장을 꽉 채워 쓰고 벌금·합의금(${fine}G) 납부 후 ${s.day}일차 아침 08:00에 훈방 조치되었습니다!`);
      this.save();
    }

    gainXp(amount) {
      this.state.xp += amount;
      while (this.state.xp >= this.getXpNeeded()) {
        this.state.xp -= this.getXpNeeded();
        this.state.level += 1;
        const lvGold = 250 + this.state.level * 30;
        const lvGems = this.state.royalPassActive ? 40 : 20;
        this.addGold(lvGold);
        this.addGems(lvGems);
        window.NojiAudio.playSfx('discover');
        this.notify(`🎉 캠퍼 레벨 Lv.${this.state.level} 달성! 레벨업 보상으로 [+${lvGold}G · +${lvGems}💎]를 받았습니다!`);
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
        life: 2.0
      });
    }

    notify(msg) {
      if (this.onNotify) this.onNotify(msg);
    }
  }

  window.NojiWorld = new NojiWorld();
})();
