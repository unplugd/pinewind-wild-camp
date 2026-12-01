// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - 2.5D DNF-Scale World, Romance & Family Sim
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

  class NojiWorld {
    constructor() {
      this.width = WORLD_W;
      this.height = WORLD_H;
      this.campCenter = CAMP_CENTER;
      this.state = this._createDefaultState();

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
      this.weddingState = { active: false };

      // 간헐적 원거리 이웃 캠퍼 NPC
      this.npcVisit = null;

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
        serenityTick: 2.0,
        footprint: 0,
        nightThreat: 32,
        npcSpawn: 16,
        heroineHelp: 25,
        detectorBeep: 0,
        rtxMine: 14,
        specialEvent: 26,
        dogSniff: 20,
        guitarCooldown: 0
      };

      this._remindedFlashlightTonight = false;
      this._heroineActionCooldowns = { talk: 0, gift: 0, dine: 0 };

      // UI 콜백
      this.onNotify = null;
      this.onJournal = null;
      this.onICU = null;
      this.onWedding = null;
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

      return {
        version: 3,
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
        serenityPoints: 45,
        harmony: 5,
        cleanCount: 0,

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
          marshmallow: 3,
          pork_belly: 1,
          shiitake: 1,
          battery_pack: 2
        },

        ownedGear,
        ownedSkins,
        activeTentSkin: 'sand_tan',

        // DNF 스케일 박지 기본 레이아웃 (힐레베르그 알락2 + 피코그릴398 + 헬리녹스 체어원)
        spotLayouts: {
          hongcheon_river: [
            { uid: 'init_tent', gearId: 'alpine_tent', x: CAMP_CENTER.x + 15, y: CAMP_CENTER.y - 95, rot: 0, skinId: 'sand_tan' },
            { uid: 'init_fire', gearId: 'solo_firepit', x: CAMP_CENTER.x + 55, y: CAMP_CENTER.y + 38, rot: 0, fuel: 62, lit: true, flameType: 'warm' },
            { uid: 'init_chair', gearId: 'low_chair', x: CAMP_CENTER.x - 45, y: CAMP_CENTER.y + 32, rot: 0 }
          ]
        },

        // 히로인 한서연 인연 · 결혼 · 아이 교육 · 반려견 초코 상태
        family: {
          metSeoyeon: false,
          affection: 0,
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

    // ========================================================================
    // 저장 / 불러오기 (구버전 좌표 자동 마이그레이션 포함)
    // ========================================================================
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const def = this._createDefaultState();
          const wasOldScale = (parsed.version || 1) < 3;

          this.state = Object.assign(def, parsed);
          this.state.version = 3;
          this.state.stats = Object.assign(def.stats, parsed.stats || {});
          this.state.masteryXp = Object.assign(def.masteryXp, parsed.masteryXp || {});
          this.state.inventory = Object.assign({}, parsed.inventory || def.inventory);
          this.state.ownedGear = Object.assign(def.ownedGear, parsed.ownedGear || {});
          this.state.ownedSkins = Object.assign(def.ownedSkins, parsed.ownedSkins || {});
          this.state.family = Object.assign(def.family, parsed.family || {});
          this.state.family.coupleMissionsDone = Object.assign({}, parsed.family?.coupleMissionsDone || {});
          this.state.photoAlbum = Array.isArray(parsed.photoAlbum) ? parsed.photoAlbum : [];
          this.state.vistasSeen = Object.assign({}, parsed.vistasSeen || {});
          this.state.treasuresFound = Object.assign({}, parsed.treasuresFound || {});
          this.state.compendium = Object.assign(def.compendium, parsed.compendium || {});
          this.state.player = Object.assign(def.player, parsed.player || {});
          this.state.player.pose = 'stand';
          this.state.player.inJeep = false;
          this.state.player.hp = clamp(this.state.player.hp ?? 100, 35, 100);
          this.state.player.flashlightBattery = clamp(this.state.player.flashlightBattery ?? 100, 0, 100);
          this.state.player.targetX = null;
          this.state.player.targetY = null;

          // 구버전(1800x1300) 세이브 좌표를 DNF 스케일(2800x1850) 박지로 자연스럽게 이전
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
      this.threat = null;
      this.npcVisit = null;
      this.ufoEvent = null;
      this.spiritEvent = null;
      this.strayDogEvent = null;
      this.pendingTreasure = null;
      this.vistaState.active = false;
      this.icuState.active = false;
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
      const id = this.state.currentSpotId;
      if (!this.state.spotLayouts[id]) this.state.spotLayouts[id] = [];
      return this.state.spotLayouts[id];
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
          pose: 'stand',
          aiTimer: 1.8
        };
      } else {
        this.dogEntity = null;
      }
    }

    // ========================================================================
    // 텐트 스킨 구매 및 적용 시스템
    // ========================================================================
    buyTentSkin(skinId) {
      const skin = window.NojiData.TENT_SKINS.find((s) => s.id === skinId);
      if (!skin) return false;
      if (this.state.ownedSkins[skinId]) {
        return this.applyTentSkin(skinId);
      }
      if (this.state.serenityPoints < skin.price) {
        this.notify(`평온 포인트가 부족합니다. (필요: ${skin.price}P / 보유: ${this.state.serenityPoints}P)`);
        return false;
      }
      this.state.serenityPoints -= skin.price;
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
    // 여자 노지 캠퍼 히로인 「한서연」 · 동행 · 결혼 · 아이 교육 시스템!
    // ========================================================================
    _spawnNPCCamp(forceHeroine) {
      if (this.npcVisit && this.npcVisit.active) return;
      const fam = this.state.family;

      // 아직 동행 전(호감도 40 미만)이면 42% 확률(또는 강제 호출 시)로 여자 노지 캠퍼 한서연 등장!
      const spawnSeoyeon = forceHeroine || (!fam.companionActive && !fam.married && Math.random() < 0.42);
      const npcs = window.NojiData.NPCS;
      const chosen = npcs[Math.floor(Math.random() * npcs.length)];

      for (let tries = 0; tries < 40; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 640 + Math.random() * 210; // 너무 가깝지 않은 호젓한 거리!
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
          // 장작이 부족할 때 서연이가 장작을 챙겨주는 따뜻한 이벤트!
          const totalWood = (this.state.inventory.firewood || 0) + (this.state.inventory.twig || 0);
          if (totalWood < 3) {
            this.addItem('firewood', 3);
            this.notify(`💛 ${dirLabel} 숲가에 여성 백패커 [한서연]님이 텐트를 쳤습니다! "불씨가 약해 보여 참나무 장작 3개 두고 가요!"`);
          } else {
            this.notify(`💛 ${dirLabel} 강변 숲가에 필름카메라를 든 여성 노지 캠퍼 [한서연]님이 박지를 폈습니다! 다가가 인사해보세요.`);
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

      // 1) 동행/결혼 중인 한서연 AI
      if (this.seoyeonEntity) {
        const sy = this.seoyeonEntity;
        sy.aiTimer -= dt;

        // 밤에 멧돼지가 가까이 오면 서연이가 호루라기/섬광으로 멧돼지를 잠시 경직시켜 도와줌!
        if (this.threat && this.threat.active && this.threat.type === 'boar' && this.timers.heroineHelp <= 0) {
          this.timers.heroineHelp = 14;
          this.threat.stunTimer = 1.6;
          this.spawnFloatingText(sy.x, sy.y - 96, '🔔 서연의 베어벨 & 섬광 지원! (멧돼지 경직!)', '#ffe58f');
          this.notify('💛 서연님이 호루라기와 랜턴 섬광으로 멧돼지의 시선을 끌어 경직시켰습니다! 지금 도끼로 공격하세요!');
        }
        if (this.timers.heroineHelp > 0) this.timers.heroineHelp -= dt;

        if (sy.aiTimer <= 0) {
          sy.aiTimer = 3.2 + Math.random() * 2.8;
          // 플레이어가 앉아 있지 않은 여분 의자가 있으면 앉아서 커피/불멍!
          const freeChair = this.getPlacedGearList().find((g) => {
            const info = this.getGearInfo(g.gearId);
            return info && info.isChair && g.uid !== p.seatedUid;
          });

          if (freeChair && Math.random() < 0.65) {
            const d = dist(sy.x, sy.y, freeChair.x, freeChair.y);
            if (d < 16) {
              sy.x = freeChair.x;
              sy.y = freeChair.y + 4;
              sy.vx = 0;
              sy.vy = 0;
              sy.pose = 'sit';
              const fire = this.getPlacedGearList().find((f) => this.getGearInfo(f.gearId)?.category === 'fire');
              sy.facing = fire && fire.x < sy.x ? -1 : 1;
            } else {
              sy.pose = 'stand';
              sy.vx = ((freeChair.x - sy.x) / d) * 115;
              sy.vy = ((freeChair.y - sy.y) / d) * 115;
              sy.facing = sy.vx >= 0 ? 1 : -1;
            }
          } else {
            sy.pose = 'stand';
            const targetX = CAMP_CENTER.x + (Math.random() * 180 - 60);
            const targetY = CAMP_CENTER.y + (Math.random() * 110 - 20);
            const d = dist(sy.x, sy.y, targetX, targetY);
            if (d > 24 && Math.random() < 0.55) {
              sy.vx = ((targetX - sy.x) / d) * 95;
              sy.vy = ((targetY - sy.y) / d) * 95;
              sy.facing = sy.vx >= 0 ? 1 : -1;
            } else {
              sy.vx = 0;
              sy.vy = 0;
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

      // 2) 아이 「하늘이」 AI (엄마·아빠 근처를 총총걸음으로 따라다니며 자연 관찰!)
      if (this.childEntity && fam.hasChild) {
        const ch = this.childEntity;
        ch.aiTimer -= dt;
        const dDad = dist(ch.x, ch.y, p.x, p.y);

        if (dDad > 175) {
          // 아빠가 걸어가면 뒤를 쫄래쫄래 따라감!
          ch.vx = ((p.x - ch.x) / dDad) * 165;
          ch.vy = ((p.y - ch.y) / dDad) * 165;
          ch.facing = ch.vx >= 0 ? 1 : -1;
        } else if (ch.aiTimer <= 0) {
          ch.aiTimer = 2.2 + Math.random() * 2.5;
          if (Math.random() < 0.5) {
            ch.vx = 0;
            ch.vy = 0;
            ch.facing = p.x >= ch.x ? 1 : -1;
          } else {
            const ang = Math.random() * Math.PI * 2;
            ch.vx = Math.cos(ang) * 75;
            ch.vy = Math.sin(ang) * 75;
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

      // 3) 구조한 캠핑 반려견 「초코」 AI (보물 냄새 추적 · 맹수 조기 경보 · 화로 옆 낮잠!)
      if (this.dogEntity && fam.hasDog) {
        const dg = this.dogEntity;
        dg.aiTimer -= dt;
        this.timers.dogSniff -= dt;

        const dOwner = dist(dg.x, dg.y, p.x, p.y);
        if (dOwner > 195) {
          dg.pose = 'walk';
          dg.vx = ((p.x - 36 - dg.x) / dOwner) * 195;
          dg.vy = ((p.y + 22 - dg.y) / dOwner) * 195;
          dg.facing = dg.vx >= 0 ? 1 : -1;
        } else if (this.timers.dogSniff <= 0 && this.treasureSpot && this.treasureSpot.active && !this.treasureSpot.uncovered) {
          this.timers.dogSniff = 28 + Math.random() * 14;
          const dxT = this.treasureSpot.x - dg.x;
          const dyT = this.treasureSpot.y - dg.y;
          const dT = Math.hypot(dxT, dyT);
          dg.facing = dxT >= 0 ? 1 : -1;
          if (dT < 170) {
            this.treasureSpot.uncovered = true;
            window.NojiAudio.playSfx('dogBark');
            this.spawnFloatingText(dg.x, dg.y - 48, '🐕 멍멍!! 초코가 땅속 보물을 파냈어요!!', '#ffe066');
            this.notify('🐕 초코가 앞발로 흙을 파헤쳐 반짝이는 보물/분실물을 찾아냈습니다!!');
          } else {
            dg.vx = (dxT / dT) * 125;
            dg.vy = (dyT / dT) * 125;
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
            dg.facing = p.x >= dg.x ? 1 : -1;
          } else {
            dg.pose = 'walk';
            const ang = Math.random() * Math.PI * 2;
            dg.vx = Math.cos(ang) * 90;
            dg.vy = Math.sin(ang) * 90;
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

    gainAffection(amount, reasonText) {
      const fam = this.state.family;
      fam.metSeoyeon = true;
      const prev = fam.affection || 0;
      fam.affection = clamp(prev + amount, 0, 100);

      if (prev < 40 && fam.affection >= 40 && !fam.companionActive) {
        fam.companionActive = true;
        if (this.npcVisit && this.npcVisit.isHeroine) {
          this.npcVisit = null;
        }
        this._syncFamilyEntities();
        this.addJournal('한서연 씨와 마음이 가까워져 이제 같은 박지에서 동행 캠핑을 즐기기로 했다! 다른 캠핑장에 갈 때도 함께 떠나기로 약속했다.');
        this.notify('💕 [동행 캠핑 해금!] 서연님과의 호감도가 40%를 넘어 이제 내 박지에서 함께 캠핑하고 다음 노지로도 같이 이동합니다!');
      } else if (prev < 100 && fam.affection >= 100 && !fam.married) {
        this.notify('💍 [호감도 100% 달성!] 한서연님에게 마음을 고백하고 노지 스몰웨딩 결혼식을 올릴 수 있습니다! 서연님을 클릭해보세요!');
      } else if (reasonText) {
        this.notify(`💛 ${reasonText} (서연 호감도 ${fam.affection}%)`);
      }
    }

    isSeoyeonPresent() {
      return Boolean(this.seoyeonEntity) || Boolean(this.npcVisit && this.npcVisit.active && this.npcVisit.isHeroine);
    }

    interactHeroine() {
      const p = this.state.player;
      if (this.seoyeonEntity) {
        p.facing = this.seoyeonEntity.x >= p.x ? 1 : -1;
      } else if (this.npcVisit && this.npcVisit.isHeroine) {
        p.x = this.npcVisit.x + 48;
        p.y = this.npcVisit.y + 6;
        p.facing = -1;
        p.pose = 'sit';
      }
      if (this.onOpenHeroine) this.onOpenHeroine();
    }

    heroineAction(type) {
      const fam = this.state.family;
      if (type === 'talk') {
        if (this._heroineActionCooldowns.talk > 0) {
          return '“모닥불 소리 들으면서 가만히 앉아만 있어도 참 행복하네요 😊” (잠시 후 다시 깊은 대화를 나눌 수 있습니다)';
        }
        this._heroineActionCooldowns.talk = 10;
        this.gainAffection(12, '서연님과 따뜻한 노지 이야기를 나누었습니다');
        this.state.serenityPoints += 8;
        window.NojiAudio.playSfx('pickup');
        if (fam.married) {
          return '“여보, 우리 하늘이랑 이렇게 맑은 공기 마시며 캠핑할 수 있어서 매일매일이 선물 같아요 💕”';
        }
        if (fam.affection >= 75) {
          return '“당신 옆자리 커밋체어에 앉아 있을 때가 세상에서 제일 포근해요. 평생 이렇게 같이 다닐 수 있다면 얼마나 좋을까요?”';
        }
        if (fam.affection >= 40) {
          return '“지프 조수석에 앉아 다음 노지로 달릴 때 바람 냄새가 너무 좋아요! 오늘은 같이 맛있는 거 해 먹어요!”';
        }
        return '“혼자 백패킹 다닐 땐 밤에 멧돼지 소리만 나도 무서웠는데, 근처에 계셔주니 정말 든든해요!”';
      }

      if (type === 'dine') {
        if (this._heroineActionCooldowns.dine > 0) {
          return '“방금 같이 먹은 음식 덕분에 아직 배도 마음도 든든해요! ☕”';
        }
        this._heroineActionCooldowns.dine = 14;
        this.state.stats.satiety = clamp(this.state.stats.satiety + 38, 0, 100);
        this.state.stats.warmth = clamp(this.state.stats.warmth + 30, 0, 100);
        this.state.stats.serenity = 100;
        this.state.serenityPoints += 14;
        this.addItem('coffee_bean', 1);
        window.NojiAudio.playSfx('cheers');
        this.gainAffection(16, '서연님과 시에라컵을 부딪히며 따뜻한 식사와 커피를 나누었습니다');
        return '“직접 내려주신 커피랑 따뜻한 요리 정말 최고예요! 답례로 제가 아끼던 게이샤 원두도 나눠드릴게요 ☕💛”';
      }

      if (type === 'wedding') {
        if (fam.affection < 100 || fam.married) return null;
        this.triggerWeddingCeremony();
        return '결혼식을 시작합니다!';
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

      // 1) 커플 동행 미션 체크 (서연이가 함께 있을 때)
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
            this.state.serenityPoints += m.pointsReward;
            window.NojiAudio.playSfx('discover');
            this.addJournal(`[서연과의 동행 미션 달성] ${m.title} — 잊지 못할 둘만의 노지 추억이 쌓였다.`);
            this.gainAffection(m.affectionReward, `커플 미션 [${m.title}] 달성! (+${m.pointsReward}P)`);
          }
        });
      }

      // 2) 아이 「하늘이」 자연학교 5단계 캠핑 교육 미션 체크!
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
          this.state.serenityPoints += curMission.pointsReward;
          this.state.harmony += 10;
          window.NojiAudio.playSfx('discover');

          if (this.childEntity) {
            this.spawnFloatingText(this.childEntity.x, this.childEntity.y - 95, `🎉 자연학교 ${curMission.step}교시 수료!`, '#ffe066');
          }
          this.addJournal(`${curMission.title} 완료! 하늘이: ${curMission.kidDialogue}`);

          if (fam.childStep >= 5) {
            fam.childGraduated = true;
            fam.childStep = 6;
            // 졸업 특별 보상으로 미드나잇 성좌 한정판 텐트 스킨 증정!
            this.state.ownedSkins.midnight_constellation = true;
            this.notify('🏆 [아이 캠핑 자연학교 전 과정 수료!!] 하늘이가 어엿한 주니어 노지 캠퍼로 성장했습니다! 특별 보상으로 [미드나잇 성좌 텐트 스킨]이 해금되었습니다!');
          } else {
            fam.childStep += 1;
            const nextM = window.NojiData.HEROINE.childMissions.find((cm) => cm.step === fam.childStep);
            this.notify(`🌱 하늘이 교육 성공! ${curMission.kidDialogue} (+${curMission.pointsReward}P) → 다음 미션: ${nextM ? nextM.title : ''}`);
          }
        }
      }
    }

    triggerWeddingCeremony() {
      const fam = this.state.family;
      fam.married = true;
      fam.companionActive = true;
      // 결혼 축하 선물로 노르디스크 아스가르드 면 벨텐트 & 나바호 스킨 증정!
      this.state.ownedGear.bell_tent = Math.max(1, this.state.ownedGear.bell_tent || 0);
      this.state.ownedSkins.pendleton_navajo = true;
      this.state.serenityPoints += 50;

      this._syncFamilyEntities();
      this.weddingState.active = true;

      window.NojiAudio.playSfx('cheers');
      setTimeout(() => window.NojiAudio.playSfx('discover'), 350);

      this.addJournal('자작나무 숲 가랜드 불빛 아래서 한서연과 백년가약을 맺었다! 이웃 캠퍼들이 노르디스크 벨텐트와 나바호 스킨을 결혼 선물로 주었다.');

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
          this.state.serenityPoints += 6;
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
        this.state.serenityPoints += 12;
        this.gainMastery('cooking', 16);
        this.gainXp(20);

        if (info.giftItem) this.addItem(info.giftItem, 2);
        const giftName = window.NojiData.ITEMS[info.giftItem]?.name || '보급품';
        window.NojiAudio.playSfx('cook');
        this.spawnFloatingText(this.npcVisit.x, this.npcVisit.y - 68, `🍲 ${info.foodName} 함께 식사!`, '#ffe299');
        this.addJournal(`[${info.name}]님과 모닥불에 둘러앉아 [${info.foodName}]을(를) 나눠 먹었다.`);
        return `[${info.foodName}]을(를) 맛있게 나눠 먹었습니다! 답례로 [${giftName} 2개]도 선물 받았습니다.`;
      }

      if (actionType === 'drink') {
        if (this.npcVisit.drankTogether) return null;
        this.npcVisit.drankTogether = true;
        this.state.stats.warmth = clamp(this.state.stats.warmth + 36, 0, 100);
        this.state.stats.serenity = clamp(this.state.stats.serenity + 35, 0, 100);
        this.state.player.hp = 100;
        this.state.serenityPoints += 15;
        this.gainXp(22);

        window.NojiAudio.playSfx('cheers');
        this.spawnFloatingText(this.npcVisit.x, this.npcVisit.y - 68, `🥂 짠—! (${info.drinkName})`, '#ffd88a');
        this.addJournal(`[${info.name}]님과 모닥불 앞에서 [${info.drinkName}] 잔을 기울였다.`);
        return `모닥불 앞에서 [${info.drinkName}] 잔을 기울이며 깊은 정취를 나누었습니다! (+15 평온 P)`;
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
          const pts = wasBear ? 30 : 15;
          this.state.serenityPoints += pts;
          this.gainXp(wasBear ? 26 : 15);
          window.NojiAudio.playSfx('discover');
          if (wasBear) {
            this.addJournal('한밤중 반달가슴곰이 박지에 나타났으나 지프 문을 잠그고 대피해 구사일생했다!');
            this.notify(`🚙 차 문을 단단히 잠가 반달가슴곰이 산속으로 물러갔습니다! 생존 미션 성공! (+${pts} 평온 P)`);
          } else {
            this.notify(`🚙 지프 안으로 대피해 멧돼지가 숲으로 사라졌습니다! (+${pts} 평온 P)`);
          }
        }
        return;
      }

      if (th.type === 'bear' && p.pose === 'walk' && dist(p.x, p.y, this.jeep.x, this.jeep.y) < 98) {
        this.interactJeep();
        return;
      }

      const dPlayer = dist(th.x, th.y, p.x, p.y);
      if (th.type === 'boar' && (dPlayer > 860 || th.lifeTimer <= 0)) {
        th.active = false;
        this.threat = null;
        this.state.serenityPoints += 15;
        this.gainXp(14);
        window.NojiAudio.playSfx('discover');
        this.notify('🐗 야생 멧돼지를 무사히 따돌렸습니다! (+15 평온 P)');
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
      if (p.inJeep || this.icuState.active) return false;

      this.axeSwingTimer = 0.32;
      window.NojiAudio.playSfx('chop');

      if (!this.threat || !this.threat.active) return false;
      const th = this.threat;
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
        hasGoldAxe ? `✨ 산신령 금도끼 일격필살!! (-${dmg})` : `🪓 그란포스 도끼 강타! (-${dmg})`,
        '#ffd166'
      );

      if (th.hp <= 0) {
        th.active = false;
        this.threat = null;
        this.addItem('boar_meat', 2);
        this.state.serenityPoints += 25;
        this.gainMastery('bushcraft', 24);
        this.gainXp(25);
        window.NojiAudio.playSfx('discover');
        this.spawnFloatingText(p.x, p.y - 104, '🏆 멧돼지 퇴치! (+멧돼지 뒷다리살 x2)', '#ffe58f');
        this.addJournal('한밤중 박지를 습격한 야생 멧돼지를 도끼로 물리치고 바비큐용 고기를 얻었다!');
        this.notify('🐗 도끼로 야생 멧돼지를 물리쳤습니다! [야생 멧돼지 뒷다리살 2개] & [+25 평온 P] 획득!');
      }
      return true;
    }

    interactJeep() {
      const p = this.state.player;
      if (p.inJeep) {
        if (this.threat && this.threat.active && this.threat.type === 'bear') {
          this.notify('🐻 아직 차 바로 밖에 반달가슴곰이 있습니다! 잠시만 기다리면 물러갑니다!');
          return;
        }
        p.inJeep = false;
        p.pose = 'stand';
        p.x = this.jeep.x + 25;
        p.y = this.jeep.y + 52;
        window.NojiAudio.playSfx('place');
        this.notify('🚙 지프 문을 열고 다시 노지로 나왔습니다.');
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
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 110, '🔒 철컥! 지프 도어 잠금 완료!', '#a3f7b5');
        this.notify(`🚙 ${withFam}지프 안으로 재빨리 대피해 문을 잠갔습니다! 밖의 맹수가 곧 물러갑니다...`);
      } else {
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 106, '🔋 후레쉬 100% 완충 & 지프 탑승', '#ffe599');
        this.notify(
          neededCharge
            ? '🚙 지프 시거잭으로 오라이트 후레쉬 배터리를 100% 완충했습니다! ([Space]로 하차)'
            : '🚙 든든한 구형 지프 체로키에 탑승했습니다. ([Space]로 하차)'
        );
      }
    }

    triggerICUHospitalization(causeType) {
      this.threat = null;
      this.cancelFishing();
      this.chopTask.active = false;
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
      const copay = Math.min(s.serenityPoints, 10);
      s.serenityPoints -= copay;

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
      this.notify(`🏥 무사히 퇴원하여 ${s.day}일차 물안개 아침 박지로 복귀했습니다! (치료비 ${copay}P · 후레쉬 100% 완충)`);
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
      if (this.icuState.active || this.weddingState.active || this.vistaState.active) return;

      const s = this.state;
      const p = s.player;

      if (this.axeSwingTimer > 0) this.axeSwingTimer = Math.max(0, this.axeSwingTimer - dt);
      if (this.guitarTimer > 0) this.guitarTimer = Math.max(0, this.guitarTimer - dt);
      if (this.timers.guitarCooldown > 0) this.timers.guitarCooldown = Math.max(0, this.timers.guitarCooldown - dt);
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

      // RTX 5090 리그 & 반중력 플라즈마 랜턴 온기/채굴 시너지
      const rtxRig = gearList.find((g) => g.gearId === 'rtx5090_rig');
      if (rtxRig) {
        if (dist(p.x, p.y, rtxRig.x, rtxRig.y) < 300) activeFireHeat += 32;
        this.timers.rtxMine -= dt;
        if (this.timers.rtxMine <= 0) {
          this.timers.rtxMine = 14;
          s.serenityPoints += 3;
          this.spawnFloatingText(rtxRig.x, rtxRig.y - 44, '🖥️ RTX 5090 풀로드 채굴! (+3P · 동계 난방중)', '#94d82d');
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
      const inShelter = p.pose === 'sleep' || p.inJeep;

      let targetWarmth = clamp(50 + (envTemp - 8) * 1.8 + activeFireHeat + (underCover ? 8 : 0) + (inShelter ? 28 : 0), 22, 100);
      if (s.weather === 'rain' && !underCover && !inShelter) targetWarmth -= 14;
      if (s.weather === 'snow' && !underCover && !inShelter) targetWarmth -= 20;

      s.stats.warmth += (targetWarmth - s.stats.warmth) * dt * 0.06;
      s.stats.satiety = clamp(s.stats.satiety - dt * 0.08, 15, 100);

      const comfortAura = this._calculateSiteComfort();
      const familyBonus = (s.family.companionActive ? 8 : 0) + (s.family.hasChild ? 8 : 0);
      const serenityTarget = clamp(58 + comfortAura * 0.45 + familyBonus + (activeFireHeat > 8 ? 18 : 0) - this.cleanNodes.length * 6, 30, 100);
      s.stats.serenity += (serenityTarget - s.stats.serenity) * dt * 0.08;

      this.timers.serenityTick -= dt;
      if (this.timers.serenityTick <= 0) {
        this.timers.serenityTick = 4.0;
        if (activeFireHeat > 5 || p.pose === 'sit' || p.pose === 'sleep') {
          let gain = 1;
          if (p.pose === 'sit' && activeFireHeat > 10) gain += 1;
          if ((s.weather === 'rain' || s.weather === 'snow') && underCover && activeFireHeat > 8) gain += 1;
          if (this.isCozyFlow()) gain += 1;
          s.serenityPoints += gain;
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
        this._tryMovePlayer(p.x + (mx / len) * speed * dt, p.y + (my / len) * speed * dt, mx);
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

    _tryMovePlayer(nx, ny, dirX) {
      const p = this.state.player;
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
        this.notify('🗡️ 페더스틱을 깎으려면 [모라나이프 가버그]가 필요합니다.');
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
      this.notify('🪶 모라나이프로 얇고 고운 [페더스틱 2개]를 깎았습니다!');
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
      p.x = placed.x;
      p.y = placed.y + 4;
      const fire = this.getPlacedGearList().find((f) => this.getGearInfo(f.gearId)?.category === 'fire');
      if (fire) p.facing = fire.x >= p.x ? 1 : -1;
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
        return;
      }
      const s = this.state;
      s.day += s.timeOfDay > 6.5 ? 1 : 0;
      s.timeOfDay = 5.8; // 물안개가 피어오르는 새벽녘 05:48 기상!
      this._remindedFlashlightTonight = false;
      s.stats.warmth = 95;
      s.stats.serenity = 96;
      s.player.hp = 100;
      s.player.pose = 'stand';
      s.player.inJeep = false;
      this._rollWeather();
      this.addJournal(`${s.day}일차 새벽, 텐트 지퍼를 열자 물가 위로 신비로운 아침 물안개가 피어오르고 있었다.`);
      window.NojiAudio.playSfx('discover');
      this.notify(`🌅 포근히 숙면하고 ${s.day}일차 새벽 05:48 물안개 피는 아침에 눈을 떴습니다!`);
    }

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

    cookRecipe(recipeId) {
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
      let mult = 1 + (hasGriddle ? 0.25 : 0) + (hasTable ? 0.2 : 0) + (cookLv - 1) * 0.08;
      if (r.rainBonus && (this.state.weather === 'rain' || this.state.weather === 'snow')) mult *= r.rainBonus;

      const wGain = Math.round(r.warmth * mult);
      const satGain = Math.round(r.satiety * mult);
      const serGain = Math.round(r.serenity * mult);

      this.state.stats.warmth = clamp(this.state.stats.warmth + wGain, 0, 100);
      this.state.stats.satiety = clamp(this.state.stats.satiety + satGain, 0, 100);
      this.state.stats.serenity = clamp(this.state.stats.serenity + serGain, 0, 100);
      this.state.player.hp = Math.min(100, (this.state.player.hp ?? 100) + 25);

      const isFirst = !this.state.compendium.recipes[r.id];
      this.state.compendium.recipes[r.id] = (this.state.compendium.recipes[r.id] || 0) + 1;

      const pts = isFirst ? 12 : 5;
      this.state.serenityPoints += pts;
      this.gainMastery('cooking', 18);
      this.gainXp(r.xp + (isFirst ? 15 : 0));

      // 서연이가 곁에 있을 때 요리하면 호감도 자연 상승!
      if (this.isSeoyeonPresent() && !this.state.family.married) {
        this.gainAffection(hasGriddle ? 8 : 6, `[${r.name}] 향기에 서연님이 미소 짓습니다`);
      }
      this._checkCoupleAndChildMissions('cook', r.id);

      window.NojiAudio.playSfx('cook');
      this.spawnFloatingText(this.state.player.x, this.state.player.y - 96, `${r.icon} ${r.name} 완성! (+${pts} 평온)`, '#ffe099');

      if (isFirst) {
        this.addJournal(`모닥불 위에서 처음으로 [${r.name}]을(를) 완성했다.`);
        this.notify(`🍳 첫 요리 도감 등록! [${r.name}] 완성 (+${pts} 평온 포인트)`);
      } else {
        this.notify(`${r.icon} 따뜻한 [${r.name}]을(를) 즐겼습니다!`);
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

      const basePts = isFirst ? 12 : 5;
      const pts = isPerfect ? basePts * 2 : basePts;
      this.state.serenityPoints += pts;
      this.gainMastery('fishing', isPerfect ? 26 : 18);
      this.gainXp((isFirst ? 24 : 12) + (isPerfect ? 10 : 0));

      this._checkCoupleAndChildMissions('fish', fishId);

      window.NojiAudio.playSfx(isFirst || isPerfect ? 'discover' : 'splash');
      this.spawnFloatingText(
        this.state.player.x,
        this.state.player.y - 88,
        `${isPerfect ? '🎯 대물 손맛!! ' : ''}${item.icon} ${item.name} (+${pts}P)`,
        isPerfect ? '#ffd43b' : '#9ef0ff'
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

      const pts = isFirst ? 15 : 4;
      this.state.serenityPoints += pts;
      this.state.harmony += isFirst ? 6 : 2;
      this.gainMastery('nature', 20);
      this.gainXp(isFirst ? 28 : 10);

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(w.x, w.y - 36, `💚 ${info.name} 교감 (+${pts} 평온)`, '#b8f5b1');

      if (isFirst) {
        this.addJournal(`야생의 [${info.name}]와(과) 조용히 눈인사를 나누고 일지에 기록했다.`);
        this.notify(`🦌 야생동물 도감 새 기록! [${info.name}] (+${pts} 평온, 자연친화도 +6)`);
      } else {
        this.notify(`${info.icon} [${info.name}]와(과) 눈인사를 나누었습니다 (+${pts} 평온).`);
      }
    }

    discoverConstellation(starId) {
      const star = window.NojiData.STARS.find((s) => s.id === starId);
      if (!star) return false;
      const isFirst = !this.state.compendium.stars[starId];
      this._checkCoupleAndChildMissions('stargaze', starId);

      if (!isFirst) {
        this.notify(`✨ 밤하늘에서 [${star.name}]이(가) 고요히 빛나고 있습니다.`);
        return true;
      }
      this.state.compendium.stars[starId] = 1;

      const hasScope = this.getPlacedGearList().some((g) => g.gearId === 'telescope');
      const pts = Math.round(16 * (hasScope ? 1.5 : 1));
      this.state.serenityPoints += pts;
      this.state.harmony += 5;
      this.gainMastery('nature', 18);
      this.gainXp(26);

      window.NojiAudio.playSfx('discover');
      this.addJournal(`밤하늘을 올려다보며 [${star.name}]의 별빛을 관측했다.`);
      this.notify(`🌌 별자리 도감 등록! [${star.name}] 관측 성공 (+${pts} 평온 포인트)`);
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
      this._checkCoupleAndChildMissions('lnt', 'clean');

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(node.x, node.y - 32, `🌱 클린 노지 실천! (친화도 +${harmonyGain})`, '#9ef7a7');
      this.notify(`🌱 [${node.name}]을(를) 깨끗이 정리했습니다! (자연친화도 +${harmonyGain})`);
    }

    cleanAllSiteLitter() {
      if (this.cleanNodes.length === 0) {
        this._checkCoupleAndChildMissions('lnt', 'clean');
        this.notify('✨ 현재 박지가 티끌 하나 없이 깨끗한 클린 캠핑 상태입니다!');
        return;
      }
      while (this.cleanNodes.length > 0) {
        this.cleanSiteNode(this.cleanNodes[0].uid);
      }
    }

    // ========================================================================
    // 실존 장비 구매, 배치 & 동행 이동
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
        this.notify('이미 보유 중인 명품 캠핑 도구입니다.');
        return false;
      }
      if (this.state.serenityPoints < g.price) {
        this.notify(`평온 포인트가 부족합니다. (필요: ${g.price}P / 보유: ${this.state.serenityPoints}P)`);
        return false;
      }

      this.state.serenityPoints -= g.price;
      this.state.ownedGear[gearId] = owned + 1;
      window.NojiAudio.playSfx('discover');
      this.addJournal(`로망이던 실존 캠핑 기어 [${g.name}]을(를) 장만했다.`);
      this.notify(`${g.icon} [${g.name}] 해금 완료!`);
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
      this.notify(`${item.icon} [${item.name} 2개]를 보충했습니다!`);
      return true;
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

      if (g.category !== 'tarp') {
        for (const r of this.rocks) {
          if (dist(x, y, r.x, r.y) < r.r + g.radius * 0.55) return false;
        }
        for (const t of this.trees) {
          if (dist(x, y, t.x, t.y) < 34 + g.radius * 0.45) return false;
        }
        for (const pg of this.getPlacedGearList()) {
          const pInfo = this.getGearInfo(pg.gearId);
          if (pInfo && pInfo.category !== 'tarp') {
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
        rot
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
      this.spawnFloatingText(x, y - 48, `${gInfo.icon} ${gInfo.name.split('(')[0].trim()} 피칭!`, '#d7f7b5');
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
      this.notify(`🎒 [${info ? info.name : '장비'}]을(를) 접어 수납했습니다.`);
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
          this.state.serenityPoints += 10;
          this.gainMastery('lnt', 25);
          this.notify('🌱 클린 철수(LNT) 보너스! (자연친화도 +8, 평온 +10P)');
        }
        this.state.spotLayouts[this.state.currentSpotId] = [];
      }

      this.state.currentSpotId = spotId;
      if (!this.state.unlockedSpots.includes(spotId)) this.state.unlockedSpots.push(spotId);

      if (!this.state.spotLayouts[spotId] || this.state.spotLayouts[spotId].length === 0) {
        const autoLayout = [];
        const tentId = ['atlas_dome', 'bell_tent', 'tipi_tent', 'alpine_tent'].find((id) => (this.state.ownedGear[id] || 0) > 0);
        const fireId = ['wood_stove', 'hex_firepit', 'solo_firepit'].find((id) => (this.state.ownedGear[id] || 0) > 0);
        const chairIds = ['helinox_savannah', 'kermit_chair', 'snowpeak_low30', 'coleman_lay', 'low_chair'].filter((id) => (this.state.ownedGear[id] || 0) > 0);
        const tarpId = ['recta_tarp', 'hexa_tarp'].find((id) => (this.state.ownedGear[id] || 0) > 0);

        if (tarpId) autoLayout.push({ uid: 'auto_tarp_' + Date.now(), gearId: tarpId, x: CAMP_CENTER.x + 25, y: CAMP_CENTER.y - 10, rot: 0 });
        if (tentId) autoLayout.push({ uid: 'auto_tent_' + Date.now(), gearId: tentId, x: CAMP_CENTER.x + 10, y: CAMP_CENTER.y - 98, rot: 0, skinId: this.state.activeTentSkin });
        if (fireId) autoLayout.push({ uid: 'auto_fire_' + Date.now(), gearId: fireId, x: CAMP_CENTER.x + 55, y: CAMP_CENTER.y + 38, rot: 0, fuel: 58, lit: true, flameType: 'warm' });
        if (chairIds[0]) autoLayout.push({ uid: 'auto_chair1_' + Date.now(), gearId: chairIds[0], x: CAMP_CENTER.x - 45, y: CAMP_CENTER.y + 32, rot: 0 });
        if (chairIds[1] && (this.state.family.companionActive || this.state.family.married)) {
          autoLayout.push({ uid: 'auto_chair2_' + Date.now(), gearId: chairIds[1], x: CAMP_CENTER.x + 140, y: CAMP_CENTER.y + 32, rot: 0 });
        }
        this.state.spotLayouts[spotId] = autoLayout;
      }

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

      const famText = this.state.family.hasChild
        ? '아내 서연, 아이 하늘이와 함께 '
        : (this.state.family.companionActive ? '한서연 님과 나란히 지프를 타고 ' : '오프로드 지프를 몰고 ');

      if (!this.state.compendium.spotsVisited[spotId]) {
        this.state.compendium.spotsVisited[spotId] = true;
        this.addJournal(`${famText}새로운 노지 [${target.name}]에 도착해 사이트를 피칭했다.`);
      } else if (this.state.family.companionActive) {
        this.notify(`🚙 ${famText}[${target.name}]에 도착했습니다!`);
      }

      window.NojiAudio.playSfx('discover');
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
      let sum = 0;
      if (this.state.ownedGear.jeep_awning) sum += 18;
      if (this.state.ownedGear.jeep_rooftop) sum += 26;
      if (this.state.family.hasDog) sum += 12;
      this.getPlacedGearList().forEach((g) => {
        const info = this.getGearInfo(g.gearId);
        if (info && info.comfortBonus) sum += info.comfortBonus;
      });
      return Math.min(95, sum);
    }

    // ========================================================================
    // v4 신규 컨텐츠: 절경 전망대 · 보물/RTX5090/금반지 · 심야 UFO · 유기견 · 산신령 · 라디오 · 통기타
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
        this.state.serenityPoints += 30;
        this.state.stats.serenity = 100;
        this.gainXp(25);
        window.NojiAudio.playSfx('discover');
        this.addJournal(`[${spot.name}]의 숨겨진 명소 '${this.viewpoint?.title}'에 올라 압도적인 절경을 감상했다! (+30P)`);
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

      this.state.photoAlbum.unshift(photo);
      if (this.state.photoAlbum.length > 24) this.state.photoAlbum.pop();

      this.state.serenityPoints += 12;
      if (this.isSeoyeonPresent() && !this.state.family.married) {
        this.gainAffection(10, '절경 전망대에서 서연님과 35mm 필름 기념사진을 남겼습니다');
      } else {
        this.notify(`📸 찰칵! [${vp.title}] 필름 사진이 사진첩에 저장되었습니다! (+12 평온 P)`);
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
          s.serenityPoints += 120;
          s.harmony += 18;
          this.addItem('pork_belly', 2);
          if (!s.family.married) this.gainAffection(22, '비상금 RTX 5090을 주인에게 돌려준 미담에 서연님이 감탄합니다');
          this.addJournal('수풀에 숨겨져 있던 미개봉 RTX 5090을 주인 유부남 캠퍼에게 무사히 돌려주었다! 눈물의 사례금을 받았다.');
          resultMsg = '😭 유부남 캠퍼가 눈물을 흘리며 사례금 [+120P]와 [두툼한 통삼겹 2팩]을 안겨주었습니다!!';
        } else {
          s.ownedGear.rtx5090_rig = (s.ownedGear.rtx5090_rig || 0) + 1;
          const rx = CAMP_CENTER.x - 125;
          const ry = CAMP_CENTER.y - 32;
          if (this.canPlaceGearAt('rtx5090_rig', rx, ry)) {
            this.getPlacedGearList().push({ uid: 'rtx_' + Date.now(), gearId: 'rtx5090_rig', x: rx, y: ry, rot: 0 });
          }
          this.addJournal('산속에서 발굴한 GeForce RTX 5090을 내 박지 파워뱅크에 직결했다! 텐트 안이 후끈후끈하고 포인트가 채굴된다.');
          resultMsg = '🖥️ [RTX 5090 난방·채굴 리그]가 내 박지에 설치되었습니다! (풀로드 발열 난방 + 주기적 자동 포인트 채굴!)';
        }
      } else if (tData.id === 'lost_wallet') {
        if (choice === 'honest') {
          s.serenityPoints += 95;
          s.harmony += 20;
          s.stats.serenity = 100;
          if (!s.family.married) this.gainAffection(18, '돈지갑을 정직하게 신고한 모습에 서연님이 반했습니다');
          this.addJournal('노지에서 주운 두툼한 오만원권 돈지갑을 파출소에 신고해 주인에게 돌려드리고 감사 사례금을 받았다.');
          resultMsg = '🚔 지갑 주인분이 거듭 감사 인사를 전하며 사례금 [+95P]를 보내왔습니다! 마음이 한결 맑아집니다.';
        } else {
          s.serenityPoints += 70;
          s.stats.serenity = clamp(s.stats.serenity - 12, 20, 100);
          this.addJournal('두툼한 지갑을 슬쩍 비상금으로 챙겼다... 모닥불을 볼 때마다 양심이 살짝 콕콕 찔린다.');
          resultMsg = '🤫 비상금 [+70P]를 챙겼습니다! (단, 양심이 살짝 찔려 평온도가 조금 내려갔습니다...)';
        }
      } else if (tData.id === 'gold_ring') {
        if (choice === 'honest') {
          s.serenityPoints += 110;
          s.harmony += 25;
          this.addItem('coffee_bean', 3);
          if (!s.family.married) this.gainAffection(25, '어르신 부부의 결혼반지를 찾아드린 따뜻한 마음에 서연님이 깊이 감동했습니다');
          this.addJournal('흙 속에서 찾은 24K 순금 결혼반지를 노부부에게 돌려드렸다. 평생 잊지 못할 따뜻한 인연이 되었다.');
          resultMsg = '💍 어르신 부부가 손을 꼭 잡고 고마워하시며 사례금 [+110P]와 [게이샤 원두 3봉]을 주셨습니다!';
        } else {
          s.serenityPoints += 78;
          s.stats.serenity = clamp(s.stats.serenity - 10, 20, 100);
          this.addJournal('노지에서 주운 24K 순금 반지를 금은방 시세로 바꿨다.');
          resultMsg = '💰 순금 반지를 환전해 [+78P]를 얻었습니다!';
        }
      } else if (tData.id === 'wild_ginseng') {
        s.stats.warmth = 100;
        s.stats.satiety = 100;
        s.stats.serenity = 100;
        s.player.hp = 100;
        if (choice === 'honest') {
          s.serenityPoints += 85;
          if (!s.family.married) this.gainAffection(15, '귀한 백 년 천종산삼 차를 서연님과 함께 나누었습니다');
          resultMsg = '🍵 백 년 묵은 천종산삼 기운으로 모든 컨디션이 100% 회복되고 [+85P]를 얻었습니다!!';
        } else {
          s.serenityPoints += 95;
          s.harmony += 25;
          resultMsg = '🌿 심봤다!! 약초 도감 등록과 함께 [+95P · 자연친화도 +25]를 획득했습니다!';
        }
        this.addJournal('깊은 숲 이끼 바위 밑에서 백 년 묵은 천종산삼을 캐는 행운을 누렸다!');
      } else if (tData.id === 'star_meteorite') {
        if (choice === 'honest') {
          s.serenityPoints += 75;
          this.spawnUFOEvent();
          resultMsg = '🛸 운석 파동 신호에 응답해 숲 너머 공터에 [미확인 UFO와 외계인 캠퍼]가 착륙했습니다!!';
        } else {
          s.serenityPoints += 95;
          this.gainMastery('nature', 45);
          resultMsg = '☄️ 영롱한 별똥별 운석 표본을 소장해 [+95P]와 자연 숙련도를 얻었습니다!';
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
      s.serenityPoints += 85;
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
      const msg = '🛸 감동한 외계인이 [반중력 플라즈마 오브 랜턴] + [제타 성운 UFO 텐트 스킨] + [+85P]를 선물하고 별빛 속으로 귀환했습니다!!';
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
      this.state.serenityPoints += 35;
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
        this.state.serenityPoints += 85;
        this.state.harmony += 20;
        window.NojiAudio.playSfx('spiritChime');
        this.addJournal('새벽 물안개 속 산신령에게 정직하게 대답하여 전설의 [황금 그란포스 명장 도끼]를 하사받았다!');
        const msg = '✨ "허허허, 참으로 정직한 노지 캠퍼로구나!!" 산신령님이 [황금 그란포스 명장 도끼]와 [+85P]를 하사하셨습니다! (원목 3배 · 멧돼지 일격 퇴치!)';
        this.notify(msg);
        this.save();
        return msg;
      }
      this.state.stats.serenity = clamp(this.state.stats.serenity - 8, 20, 100);
      const msg = '🌩️ "네 이놈!! 욕심이 과하구나, 줍줍 대신 자연을 아끼거라!!" 산신령님이 안개와 함께 사라지셨습니다...';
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
        this.timers.guitarCooldown = 9;
        this.state.stats.serenity = clamp(this.state.stats.serenity + 16, 0, 100);
        this.state.stats.warmth = clamp(this.state.stats.warmth + 8, 0, 100);
        this.state.serenityPoints += 10;
        this.gainXp(12);
        if (this.isSeoyeonPresent() && !this.state.family.married) {
          this.gainAffection(7, '모닥불 앞 감미로운 기타 연주에 서연님이 눈을 감고 귀 기울입니다');
        } else {
          this.notify('🎸 모닥불 타닥임 위로 어쿠스틱 통기타 선율이 포근하게 퍼집니다 (+10 평온 P)');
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
        life: 2.0
      });
    }

    notify(msg) {
      if (this.onNotify) this.onNotify(msg);
    }
  }

  window.NojiWorld = new NojiWorld();
})();
