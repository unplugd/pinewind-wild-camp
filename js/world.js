// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - World Simulation, Threats, NPCs & State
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

      // 런타임 전용 월드 오브젝트
      this.jeep = { x: CAMP_CENTER.x - 165, y: CAMP_CENTER.y + 18 };
      this.trees = [];
      this.rocks = [];
      this.forageNodes = [];
      this.cleanNodes = [];
      this.wildlifeEntities = [];
      this.floatingTexts = [];
      this.footprints = [];

      // 야간 맹수 습격 미션 상태 (멧돼지 / 반달가슴곰)
      this.threat = null;
      this.axeSwingTimer = 0;
      this.hurtFlashTimer = 0;
      this.screenShake = 0;

      // 중환자실(ICU) 입원 상태
      this.icuState = {
        active: false,
        cause: 'boar' // 'boar' | 'bear'
      };

      // 간헐적으로 멀찍이 찾아오는 이웃 캠퍼 NPC 상태
      this.npcVisit = null;

      // 낚시 & 배치 & 벌목 상태
      this.fishing = {
        active: false,
        phase: 'idle',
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
        footprint: 0,
        nightThreat: 22,
        npcSpawn: 18
      };

      this._remindedFlashlightTonight = false;

      // UI 콜백
      this.onNotify = null;
      this.onJournal = null;
      this.onICU = null;
      this.onOpenNPC = null;
    }

    _createDefaultState() {
      const ownedGear = {};
      window.NojiData.GEAR.forEach((g) => {
        if (g.defaultOwned) ownedGear[g.id] = 1;
      });

      return {
        version: 2,
        createdAt: Date.now(),
        lastSavedAt: Date.now(),

        day: 1,
        seasonIndex: 2,
        dayInSeason: 1,
        timeOfDay: 17.5, // 노을에서 곧 밤으로 넘어가는 감성 시간대
        timeSpeed: 1.0,
        weather: 'clear',

        currentSpotId: 'hongcheon_river',
        unlockedSpots: ['hongcheon_river'],

        level: 1,
        xp: 0,
        serenityPoints: 35,
        harmony: 5,
        cleanCount: 0,

        stats: {
          warmth: 84,
          satiety: 80,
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

        spotLayouts: {
          hongcheon_river: [
            { uid: 'init_tent', gearId: 'alpine_tent', x: 838, y: 552, rot: 0 },
            { uid: 'init_fire', gearId: 'solo_firepit', x: 898, y: 618, rot: 0, fuel: 55, lit: true, flameType: 'warm' },
            { uid: 'init_chair', gearId: 'low_chair', x: 855, y: 615, rot: 0 }
          ]
        },

        player: {
          x: 868,
          y: 636,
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
            text: '오프로드 지프를 세우고 자갈강변에 첫 박지를 펼쳤다. 밤이 깊어지면 후레쉬를 챙기고 산짐승도 조심해야겠다.',
            timeStr: '17:30'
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
    // 저장 / 불러오기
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
          this.state.player.inJeep = false;
          this.state.player.hp = clamp(this.state.player.hp ?? 100, 30, 100);
          this.state.player.flashlightBattery = clamp(this.state.player.flashlightBattery ?? 100, 0, 100);
          this.state.player.targetX = null;
          this.state.player.targetY = null;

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
      this.icuState.active = false;
      this.buildSpotWorld(this.state.currentSpotId);
      this.notify('🌱 새로운 노지캠핑 여정을 시작합니다.');
    }

    // ========================================================================
    // 지형 판정 & 스팟 빌드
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

    getWaterFactor(x, y) {
      const spot = this.getCurrentSpot();
      const wt = spot.waterType;

      if (wt === 'river' || wt === 'snowstream') {
        const shoreY = 795 + Math.sin(x * 0.0042) * 68 + Math.cos(x * 0.009) * 24 - (x - 900) * 0.08;
        return (y - shoreY) / 95;
      }
      if (wt === 'beach') {
        const shoreY = 825 + Math.sin(x * 0.0035) * 42 + Math.sin(x * 0.011) * 14;
        return (y - shoreY) / 110;
      }
      if (wt === 'valley') {
        const streamCenterX = 1220 + Math.sin(y * 0.005) * 95;
        const streamHalfW = 105 + Math.sin(y * 0.009) * 28;
        const dStream = (streamHalfW - Math.abs(x - streamCenterX)) / 65;
        const dPool = (155 - dist(x, y, 1140, 690)) / 75;
        return Math.max(dStream, dPool);
      }
      if (wt === 'pond') {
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
      if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 165) return 'dirt';
      return 'grass';
    }

    isWalkable(x, y) {
      if (x < 70 || x > this.width - 70 || y < 80 || y > this.height - 70) return false;
      const wf = this.getWaterFactor(x, y);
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
      this.threat = null;
      this.npcVisit = null;
      this.state.player.inJeep = false;
      this.cancelFishing();

      // 내 오프로드 지프 차량 주차 위치 설정 (항상 물 밖 안전한 캠프 서쪽 공터)
      this.jeep = { x: CAMP_CENTER.x - 162, y: CAMP_CENTER.y + 16 };
      while (this.getWaterFactor(this.jeep.x, this.jeep.y) > -0.25 && this.jeep.y > 260) {
        this.jeep.y -= 30;
      }

      const treeCount = spot.waterType === 'beach' ? 68 : 112;
      for (let i = 0; i < treeCount * 3 && this.trees.length < treeCount; i++) {
        const tx = 90 + rng() * (this.width - 180);
        const ty = 95 + rng() * (this.height - 190);
        const wf = this.getWaterFactor(tx, ty);

        if (wf > -0.28) continue;
        if (spot.waterType === 'beach' && wf > -0.92) continue;
        if (dist(tx, ty, CAMP_CENTER.x, CAMP_CENTER.y) < 195) continue;
        if (dist(tx, ty, this.jeep.x, this.jeep.y) < 95) continue;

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

      const rockCount = spot.waterType === 'valley' ? 36 : 20;
      for (let i = 0; i < rockCount * 3 && this.rocks.length < rockCount; i++) {
        const rx = 100 + rng() * (this.width - 200);
        const ry = 110 + rng() * (this.height - 200);
        const wf = this.getWaterFactor(rx, ry);
        if (wf > 0.35) continue;
        if (dist(rx, ry, CAMP_CENTER.x, CAMP_CENTER.y) < 175) continue;
        if (dist(rx, ry, this.jeep.x, this.jeep.y) < 95) continue;

        this.rocks.push({
          x: rx,
          y: ry,
          r: 16 + rng() * 18,
          mossy: spot.waterType === 'valley' || spot.id === 'inje_birch',
          snowy: spot.id === 'daegwallyeong_snow'
        });
      }

      for (let i = 0; i < 20; i++) this._spawnForageNode();
      for (let i = 0; i < 3; i++) this._spawnWildlife();

      // 잠시 후 멀찍이 이웃 캠퍼 NPC 등장 예약
      this.timers.npcSpawn = 12 + Math.random() * 14;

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

        if (itemId === 'clam' || itemId === 'driftwood') {
          if (wf < -0.55 || wf > 0.1) continue;
        } else if (wf > -0.15) {
          continue;
        }
        if (dist(x, y, CAMP_CENTER.x, CAMP_CENTER.y) < 110) continue;
        if (dist(x, y, this.jeep.x, this.jeep.y) < 75) continue;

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

      const candidates = spot.wildlifePool.filter((wid) => {
        const w = window.NojiData.WILDLIFE[wid];
        if (!w) return false;
        if (w.time === 'night' && !isNight) return false;
        if (w.time === 'day' && isNight) return false;
        if (w.time === 'dawn_dusk' && !isDawnDusk && Math.random() < 0.65) return false;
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
          interacted: false, // 스페이스바 무한 파밍 완벽 차단 플래그!
          hop: 0
        });

        if (!this.state.compendium.wildlife[wid] && info.rarity >= 3) {
          this.notify(`🦌 박지 근처에 희귀한 손님 [${info.name}]이(가) 조용히 찾아왔습니다!`);
        }
        return;
      }
    }

    // ========================================================================
    // 간헐적으로 멀찍이 나타나는 이웃 노지 캠퍼 NPC 스폰 & 교류
    // ========================================================================
    _spawnNPCCamp() {
      if (this.npcVisit && this.npcVisit.active) return;
      const npcs = window.NojiData.NPCS;
      const chosen = npcs[Math.floor(Math.random() * npcs.length)];

      // 내 박지 중심에서 너무 가깝지 않은 곳 (390 ~ 520px 거리) 탐색!
      for (let tries = 0; tries < 40; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 395 + Math.random() * 125;
        const nx = CAMP_CENTER.x + Math.cos(ang) * r;
        const ny = CAMP_CENTER.y + Math.sin(ang) * r * 0.78;

        if (nx < 160 || nx > this.width - 160 || ny < 160 || ny > this.height - 150) continue;
        if (this.getWaterFactor(nx, ny) > -0.35) continue;
        if (dist(nx, ny, this.jeep.x, this.jeep.y) < 220) continue;

        // 나무와 너무 겹치지 않는지 확인
        const hitTree = this.trees.some((t) => dist(nx, ny, t.x, t.y) < 48);
        if (hitTree) continue;

        const dirLabel = nx > CAMP_CENTER.x ? '동쪽' : '서쪽';
        this.npcVisit = {
          active: true,
          npcId: chosen.id,
          x: nx,
          y: ny,
          life: 165,
          talked: false,
          ateTogether: false,
          drankTogether: false
        };

        this.notify(`🏕️ 멀찍이 떨어진 ${dirLabel} 숲가에 이웃 캠퍼 [${chosen.name}]님이 조용히 박지를 폈습니다. 놀러 가 같이 먹고 마셔보세요!`);
        return;
      }
    }

    interactNPC() {
      if (!this.npcVisit || !this.npcVisit.active) return;
      const p = this.state.player;
      p.x = this.npcVisit.x + 34;
      p.y = this.npcVisit.y + 4;
      p.facing = -1;
      p.pose = 'sit';
      if (this.onOpenNPC) this.onOpenNPC(this.npcVisit);
    }

    npcDoAction(actionType) {
      if (!this.npcVisit || !this.npcVisit.active) return null;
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
        if (this.npcVisit.ateTogether) {
          this.notify('이미 함께 든든히 음식을 나눠 먹었습니다!');
          return null;
        }
        this.npcVisit.ateTogether = true;
        this.state.stats.satiety = clamp(this.state.stats.satiety + 42, 0, 100);
        this.state.stats.warmth = clamp(this.state.stats.warmth + 24, 0, 100);
        this.state.stats.serenity = clamp(this.state.stats.serenity + 28, 0, 100);
        this.state.serenityPoints += 12;
        this.gainMastery('cooking', 16);
        this.gainXp(20);

        if (info.giftItem) {
          this.addItem(info.giftItem, 2);
        }
        const giftName = window.NojiData.ITEMS[info.giftItem]?.name || '보급품';
        window.NojiAudio.playSfx('cook');
        this.spawnFloatingText(this.npcVisit.x, this.npcVisit.y - 38, `🍲 ${info.foodName} 함께 식사!`, '#ffe299');
        this.addJournal(`멀찍이 자리 잡은 [${info.name}]님과 모닥불에 둘러앉아 [${info.foodName}]을(를) 나눠 먹었다. 정으로 [${giftName}]도 챙겨주셨다.`);
        return `[${info.foodName}]을(를) 맛있게 나눠 먹었습니다! 답례로 [${giftName} 2개]도 선물 받았습니다.`;
      }

      if (actionType === 'drink') {
        if (this.npcVisit.drankTogether) {
          this.notify('이미 기분 좋게 따뜻한 잔을 나누었습니다!');
          return null;
        }
        this.npcVisit.drankTogether = true;
        this.state.stats.warmth = clamp(this.state.stats.warmth + 36, 0, 100);
        this.state.stats.serenity = clamp(this.state.stats.serenity + 35, 0, 100);
        this.state.player.hp = 100;
        this.state.serenityPoints += 15;
        this.gainXp(22);

        window.NojiAudio.playSfx('cheers');
        this.spawnFloatingText(this.npcVisit.x, this.npcVisit.y - 38, `🥂 짠—! (${info.drinkName})`, '#ffd88a');
        this.addJournal(`[${info.name}]님과 모닥불 불티를 바라보며 [${info.drinkName}] 잔을 부딪혔다. 노지에서만 느낄 수 있는 따뜻한 인연이다.`);
        return `모닥불 앞에서 [${info.drinkName}] 잔을 기울이며 깊은 밤의 정취를 나누었습니다! (+15 평온 P, 체력 완전 회복)`;
      }
      return null;
    }

    // ========================================================================
    // 야간 멧돼지 & 반달가슴곰 습격 미션 + 지프 대피 + 중환자실(ICU)
    // ========================================================================
    spawnNightThreat(forcedType) {
      if (this.threat && this.threat.active) return;
      if (this.icuState.active) return;

      const p = this.state.player;
      const type = forcedType || (Math.random() < 0.64 ? 'boar' : 'bear');

      // 플레이어와 지프 사이를 가로막지 않는 방향에서 등장하도록 스폰 각도 선정
      const angToJeep = Math.atan2(this.jeep.y - p.y, this.jeep.x - p.x);
      let sx = p.x + 340;
      let sy = p.y;

      for (let tries = 0; tries < 25; tries++) {
        // 지프 반대쪽 반원 위주로 등장해 공정한 도주 경로 보장
        const ang = angToJeep + Math.PI + (Math.random() - 0.5) * 2.1;
        const distSpawn = type === 'bear' ? 375 : 335;
        const tx = clamp(p.x + Math.cos(ang) * distSpawn, 110, this.width - 110);
        const ty = clamp(p.y + Math.sin(ang) * distSpawn, 120, this.height - 110);
        if (this.isWalkable(tx, ty) && dist(tx, ty, p.x, p.y) > 250) {
          sx = tx;
          sy = ty;
          break;
        }
      }

      // 수면/앉기/낚시 중이었다면 즉시 긴급 기상!
      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
      }
      if (this.fishing.active) this.cancelFishing();

      this.threat = {
        active: true,
        type, // 'boar' | 'bear'
        x: sx,
        y: sy,
        facing: p.x >= sx ? 1 : -1,
        hp: type === 'boar' ? 3 : 999,
        maxHp: type === 'boar' ? 3 : 999,
        lifeTimer: type === 'boar' ? 26 : 32,
        stunTimer: 0,
        windup: 0,
        charging: false,
        chargeCooldown: 2.2,
        outsideJeepTimer: 0
      };

      this.screenShake = type === 'bear' ? 0.65 : 0.32;

      if (type === 'boar') {
        window.NojiAudio.playSfx('boarSnort');
        this.notify('🐗 [야간 돌발 미션: 멧돼지 습격!] 도끼[Space/클릭]로 맞서 싸우거나 멀리(또는 🚙차로) 도망치세요!!');
      } else {
        window.NojiAudio.playSfx('bearRoar');
        this.notify('🐻 [비상 경보: 반달가슴곰 출현!!] 도끼가 통하지 않습니다!! 무조건 내 지프 차량(🚙)으로 달려가 탑승하세요!!');
      }
    }

    _updateThreat(dt) {
      if (!this.threat || !this.threat.active) return;
      const th = this.threat;
      const p = this.state.player;

      th.lifeTimer -= dt;

      // 플레이어가 지프 차 안에 안전하게 대피한 경우!
      if (p.inJeep) {
        th.outsideJeepTimer += dt;
        // 차 주변을 서성이다가 물러감
        const dJeep = dist(th.x, th.y, this.jeep.x, this.jeep.y);
        if (dJeep > 95) {
          const dx = (this.jeep.x - th.x) / dJeep;
          const dy = (this.jeep.y - th.y) / dJeep;
          th.x += dx * 85 * dt;
          th.y += dy * 85 * dt;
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
            this.addJournal('칠흑 같은 밤, 반달가슴곰이 박지에 나타났으나 간발의 차로 지프 문을 잠그고 대피해 구사일생했다!');
            this.notify(`🚙 차 문을 단단히 잠가 반달가슴곰이 포기하고 산속으로 돌아갔습니다! 생존 미션 성공! (+${pts} 평온 P)`);
          } else {
            this.notify(`🚙 차 안으로 대피해 멧돼지가 흥미를 잃고 숲으로 사라졌습니다! (+${pts} 평온 P)`);
          }
        }
        return;
      }

      // 곰 대피 중 플레이어가 차를 향해 달려와 문 바로 옆(56px 이내)에 닿으면 즉시 탑승!
      if (th.type === 'bear' && p.pose === 'walk' && dist(p.x, p.y, this.jeep.x, this.jeep.y) < 56) {
        this.interactJeep();
        return;
      }

      // 멧돼지 도주 성공 판정 (충분히 멀리 따돌리거나 시간 버티기 성공)
      const dPlayer = dist(th.x, th.y, p.x, p.y);
      if (th.type === 'boar' && (dPlayer > 560 || th.lifeTimer <= 0)) {
        th.active = false;
        this.threat = null;
        this.state.serenityPoints += 15;
        this.gainXp(14);
        window.NojiAudio.playSfx('discover');
        this.notify('🐗 야생 멧돼지를 무사히 따돌렸습니다! 미션 성공 (+15 평온 P)');
        return;
      }

      if (th.type === 'bear' && th.lifeTimer <= 0) {
        th.active = false;
        this.threat = null;
        this.notify('🐻 반달가슴곰이 어둠 속으로 물러갔습니다.');
        return;
      }

      // 넉백 기절 시간
      if (th.stunTimer > 0) {
        th.stunTimer -= dt;
        return;
      }

      // 돌진 패턴 (멧돼지)
      if (th.type === 'boar') {
        th.chargeCooldown -= dt;
        if (!th.charging && th.windup <= 0 && th.chargeCooldown <= 0 && dPlayer < 240) {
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

      // 플레이어 추격 이동
      const spd = th.type === 'bear' ? 124 : (th.charging ? 186 : 106);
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

      // 충돌 피격 판정
      const hitRadius = th.type === 'bear' ? 42 : 34;
      if (dPlayer < hitRadius && this.hurtFlashTimer <= 0) {
        const dmg = th.type === 'bear' ? 55 : 35;
        p.hp = Math.max(0, (p.hp ?? 100) - dmg);
        this.hurtFlashTimer = 1.15;
        this.screenShake = 0.55;
        th.charging = false;
        th.chargeCooldown = 2.2;
        window.NojiAudio.playSfx('hit');

        // 피격 넉백
        if (dPlayer > 0.1) {
          const kx = p.x + ((p.x - th.x) / dPlayer) * 38;
          const ky = p.y + ((p.y - th.y) / dPlayer) * 38;
          if (this.isWalkable(kx, ky)) {
            p.x = kx;
            p.y = ky;
          }
        }

        this.spawnFloatingText(
          p.x,
          p.y - 42,
          th.type === 'bear' ? `💥 곰 습격!! (-${dmg} HP)` : `💥 멧돼지 돌진! (-${dmg} HP)`,
          '#ff5252'
        );

        // 체력 0 도달 -> 중환자실(ICU) 입원 씬 발동!!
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
      if (d > 98) {
        this.spawnFloatingText(p.x, p.y - 36, '🪓 거리가 조금 멉니다!', '#e0d6c3');
        return true;
      }

      // 반달가슴곰은 도끼 공격 절대 불가 -> 무조건 차로 도망쳐야 함!
      if (th.type === 'bear') {
        window.NojiAudio.playSfx('bearRoar');
        this.screenShake = 0.4;
        this.spawnFloatingText(th.x, th.y - 48, '🛡️ 도끼가 안 통합니다!! 차(🚙)로 뛰세요!!', '#ff6b6b');
        this.notify('🐻 반달가슴곰에게는 도끼가 씨알도 안 먹힙니다!! 무조건 지프 차량(🚙)으로 도망치세요!!');
        return true;
      }

      // 야생 멧돼지 도끼 타격!
      const dmg = this.state.ownedGear.hultafors_axe ? 2 : 1;
      th.hp -= dmg;
      th.stunTimer = 0.82;
      th.charging = false;
      this.screenShake = 0.25;
      window.NojiAudio.playSfx('boarSnort');

      // 멧돼지 넉백
      if (d > 0.1) {
        const bx = th.x + ((th.x - p.x) / d) * 58;
        const by = th.y + ((th.y - p.y) / d) * 58;
        if (this.isWalkable(bx, by)) {
          th.x = bx;
          th.y = by;
        }
      }

      this.spawnFloatingText(th.x, th.y - 42, `🪓 도끼 강타! (-${dmg})`, '#ffd166');

      if (th.hp <= 0) {
        th.active = false;
        this.threat = null;
        this.addItem('boar_meat', 2);
        this.state.serenityPoints += 25;
        this.gainMastery('bushcraft', 24);
        this.gainXp(25);
        window.NojiAudio.playSfx('discover');
        this.spawnFloatingText(p.x, p.y - 46, '🏆 멧돼지 퇴치! (+야생 멧돼지고기 x2)', '#ffe58f');
        this.addJournal('한밤중 박지를 습격한 야생 멧돼지를 손도끼로 용감하게 물리쳤다! 전리품으로 멧돼지 고기를 얻었다.');
        this.notify('🐗 도끼로 야생 멧돼지를 물리쳤습니다! [야생 멧돼지 고기 2개] & [+25 평온 P] 획득!');
      }
      return true;
    }

    interactJeep() {
      const p = this.state.player;
      if (p.inJeep) {
        if (this.threat && this.threat.active && this.threat.type === 'bear') {
          this.notify('🐻 아직 차 바로 밖에 반달가슴곰이 있습니다! 곰이 물러갈 때까지 잠시만 기다리세요!');
          return;
        }
        p.inJeep = false;
        p.pose = 'stand';
        p.x = this.jeep.x + 12;
        p.y = this.jeep.y + 30;
        window.NojiAudio.playSfx('place');
        this.notify('🚙 지프 문을 열고 다시 노지로 나왔습니다.');
        return;
      }

      // 후레쉬 배터리 시거잭 자동 완충!
      const neededCharge = (p.flashlightBattery ?? 100) < 99;
      p.flashlightBattery = 100;

      if (this.threat && this.threat.active) {
        p.inJeep = true;
        p.targetX = null;
        p.targetY = null;
        window.NojiAudio.playSfx('carLock');
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 46, '🔒 철컥! 차 문 잠금 완료!', '#a3f7b5');
        this.notify('🚙 지프 안으로 재빨리 몸을 피하고 문을 잠갔습니다! 밖의 맹수가 곧 물러갑니다...');
      } else {
        p.inJeep = true;
        p.targetX = null;
        p.targetY = null;
        window.NojiAudio.playSfx('carLock');
        this.spawnFloatingText(this.jeep.x, this.jeep.y - 44, '🔋 후레쉬 100% 충전 & 차박 휴식', '#ffe599');
        this.notify(
          neededCharge
            ? '🚙 지프 운전석에 앉아 시거잭으로 후레쉬 배터리를 100% 완충했습니다! ([Space]로 하차)'
            : '🚙 든든한 내 오프로드 지프에 탑승했습니다. 곰이 나타나면 언제든 이곳으로 대피하세요! ([Space]로 하차)'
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

      this.icuState = {
        active: true,
        cause: causeType // 'boar' | 'bear'
      };

      const beastName = causeType === 'bear' ? '야생 반달가슴곰' : '야간 야생 멧돼지';
      this.addJournal(
        `한밤중에 마주친 [${beastName}]을(를) 제때 피하지 못해 응급 헬기에 실려 중환자실에 입원했다... 온몸에 깁스를 감고 천장만 바라보았다.`
      );

      if (this.onICU) {
        this.onICU(causeType);
      }
    }

    dischargeFromICU() {
      this.icuState.active = false;
      const s = this.state;
      const copay = Math.min(s.serenityPoints, 10);
      s.serenityPoints -= copay;

      // 다음 날 상쾌한 아침으로 복귀 + 컨디션 회복
      s.day += 1;
      s.timeOfDay = 7.5;
      s.player.hp = 100;
      s.player.flashlightBattery = 100;
      s.player.flashlightOn = false;
      s.player.x = this.jeep.x + 28;
      s.player.y = this.jeep.y + 26;
      s.player.pose = 'stand';
      s.stats.warmth = 90;
      s.stats.satiety = 86;
      s.stats.serenity = 80;

      window.NojiAudio.playSfx('discover');
      this.notify(
        `🏥 무사히 퇴원하여 ${s.day}일차 아침 박지로 복귀했습니다! (입원 본인부담금 ${copay}P · 후레쉬 100% 완충)`
      );
      this.save();
    }

    // ========================================================================
    // 후레쉬(Flashlight) 토글 & 건전지 교체
    // ========================================================================
    toggleFlashlight() {
      const p = this.state.player;
      if (!p.flashlightOn && (p.flashlightBattery || 0) <= 0) {
        if ((this.state.inventory.battery_pack || 0) > 0) {
          this.useBatteryPack();
          p.flashlightOn = true;
          window.NojiAudio.playSfx('flashlight');
          return true;
        }
        this.notify('🪫 후레쉬 배터리가 방전되었습니다! 내 지프 차량(🚙)으로 가거나 건전지팩을 보충하세요.');
        return false;
      }
      p.flashlightOn = !p.flashlightOn;
      window.NojiAudio.playSfx('flashlight');
      return p.flashlightOn;
    }

    useBatteryPack() {
      if ((this.state.inventory.battery_pack || 0) <= 0) {
        this.notify('🔋 보유 중인 리튬 건전지팩이 없습니다. 지프 차량(🚙)에서도 무료 충전이 가능합니다!');
        return false;
      }
      this.useItem('battery_pack', 1);
      this.state.player.flashlightBattery = 100;
      window.NojiAudio.playSfx('pickup');
      this.notify('🔋 새 리튬 건전지를 끼워 후레쉬 배터리가 100% 충전되었습니다!');
      return true;
    }

    // ========================================================================
    // 메인 시뮬레이션 업데이트 루프
    // ========================================================================
    update(dt) {
      if (this.icuState.active) return; // 중환자실 입원 중에는 월드 정지

      const s = this.state;
      const p = s.player;

      if (this.axeSwingTimer > 0) this.axeSwingTimer = Math.max(0, this.axeSwingTimer - dt);
      if (this.hurtFlashTimer > 0) this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

      // 1) 시간 및 계절 진행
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

      // 아침이 밝으면 밤 멧돼지는 숲으로 퇴각 & 체력 자연 회복
      if (prevHour === 5 && Math.floor(s.timeOfDay) === 6) {
        if (this.threat && this.threat.type === 'boar') {
          this.threat = null;
        }
        this.notify(`🌅 ${s.day}일차 상쾌한 노지의 아침이 밝았습니다.`);
      }

      // 후레쉬 배터리 소모 & 지프 내부 충전
      if (p.inJeep) {
        p.flashlightBattery = Math.min(100, (p.flashlightBattery ?? 100) + dt * 25);
        p.hp = Math.min(100, (p.hp ?? 100) + dt * 12);
      } else if (p.flashlightOn) {
        const drain = s.ownedGear.tactical_flashlight ? 0.35 : 0.72;
        p.flashlightBattery = Math.max(0, (p.flashlightBattery ?? 100) - drain * dt);
        if (p.flashlightBattery <= 0) {
          p.flashlightOn = false;
          this.notify('🪫 후레쉬 배터리가 모두 소모되어 불이 꺼졌습니다! 지프(🚙)에서 충전하거나 건전지를 교체하세요.');
        }
      }

      // 비전투 시 체력 완만한 자연 회복
      if (!this.threat && (p.hp ?? 100) < 100) {
        p.hp = Math.min(100, (p.hp ?? 100) + dt * 3.5);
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
          const d = dist(p.x, p.y, placed.x, placed.y);
          const norm = clamp(placed.fuel / 100, 0.15, 1.0);
          if (norm > maxFireNormalized) maxFireNormalized = norm;
          if (d < 190) {
            activeFireHeat += (gInfo.warmthAura || 28) * (1 - d / 210) * (0.5 + norm * 0.5);
          }
        }
      });

      // 3) 플레이어, 맹수 습격, 낚시, 벌목, 야생동물, 이웃 NPC 업데이트
      this._updatePlayer(dt);
      this._updateThreat(dt);
      this._updateFishing(dt);
      this._updateChopTask(dt);
      this._updateWildlife(dt);

      // 야간 맹수 스폰 타이머 (불멍 감상 Zen 모드가 아닐 때만 밤에 발동)
      if (isNight && !this.threat && !(window.NojiRenderer && window.NojiRenderer.zenMode) && !p.autoCozy) {
        this.timers.nightThreat -= dt;
        if (this.timers.nightThreat <= 0) {
          this.timers.nightThreat = 52 + Math.random() * 35;
          this.spawnNightThreat();
        }
      }

      // 간헐적 이웃 캠퍼 NPC 출현 & 퇴장
      if (this.npcVisit && this.npcVisit.active) {
        this.npcVisit.life -= dt;
        if (this.npcVisit.life <= 0) {
          const info = window.NojiData.NPCS.find((n) => n.id === this.npcVisit.npcId);
          this.npcVisit = null;
          this.timers.npcSpawn = 65 + Math.random() * 45;
          if (info) {
            this.notify(`👋 멀찍이 머물던 [${info.name}]님이 박지를 깔끔하게 정리하고 다음 여정으로 떠났습니다.`);
          }
        }
      } else {
        this.timers.npcSpawn -= dt;
        if (this.timers.npcSpawn <= 0) {
          this.timers.npcSpawn = 45 + Math.random() * 35;
          this._spawnNPCCamp();
        }
      }

      // 4) 컨디션 완만한 변화 & 불멍 평온 포인트
      const envTemp = this.getAmbientTemperature();
      const underCover = this.isCoveredByTarp(p.x, p.y);
      const inShelter = p.pose === 'sleep' || p.inJeep;

      let targetWarmth = clamp(50 + (envTemp - 8) * 1.8 + activeFireHeat + (underCover ? 8 : 0) + (inShelter ? 28 : 0), 22, 100);
      if (s.weather === 'rain' && !underCover && !inShelter) targetWarmth -= 14;
      if (s.weather === 'snow' && !underCover && !inShelter) targetWarmth -= 20;

      s.stats.warmth += (targetWarmth - s.stats.warmth) * dt * 0.06;
      s.stats.satiety = clamp(s.stats.satiety - dt * 0.085, 15, 100);

      const comfortAura = this._calculateSiteComfort();
      const serenityTarget = clamp(58 + comfortAura * 0.45 + (activeFireHeat > 8 ? 18 : 0) - this.cleanNodes.length * 6, 30, 100);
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

      for (let i = this.footprints.length - 1; i >= 0; i--) {
        this.footprints[i].alpha -= dt * 0.09;
        if (this.footprints[i].alpha <= 0) this.footprints.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= dt * 22;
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

      // 위기 상황에서는 아드레날린 질주 속도로 살짝 빨라짐!
      const speed = this.threat ? 152 : 140;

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
        // 키보드/조이스틱 이동 시 마우스를 최근에 안 움직였으면 이동 방향으로 후레쉬 각도 보정
        if (!window.NojiInput?.mouseMovedRecently) {
          p.aimAngle = Math.atan2(my, mx);
        }
        this._tryMovePlayer(p.x + (mx / len) * speed * dt, p.y + (my / len) * speed * dt, mx);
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
        if (p.autoCozy && !this.threat) {
          this._updateAutoCozyAI(dt);
        }
      }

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
          this.movePlayerTo(firepit.x - 24, firepit.y + 8, () => this.tendFire(firepit.uid));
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
          this.movePlayerTo(firepit.x - 26, firepit.y + 10, () => this.cookRecipe(cookable.id));
          return;
        }
      }

      const chair = gearList.find((g) => ['low_chair', 'hammock'].includes(g.gearId));
      if (p.pose !== 'sit' && chair && Math.random() < 0.68) {
        this.movePlayerTo(chair.x, chair.y + 4, () => this.sitOnGear(chair.uid));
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
      p.targetX = clamp(tx, 80, this.width - 80);
      p.targetY = clamp(ty, 90, this.height - 80);
      this._pendingArriveCallback = onArrive || null;
    }

    // ========================================================================
    // 주변 상호작용 우선순위 (차량 대피 / 맹수 도끼 공격 / NPC / 동물 1회 교감 등)
    // ========================================================================
    interactNearest() {
      const p = this.state.player;

      // 지프 탑승 중이면 하차 시도
      if (p.inJeep) {
        this.interactJeep();
        return;
      }

      // 지프 차량 바로 옆이고 맹수 위기 상황이거나 평상시 지프 근처일 때
      if (dist(p.x, p.y, this.jeep.x, this.jeep.y) < 88) {
        this.interactJeep();
        return;
      }

      // 야생 멧돼지/곰이 가까이 있을 때 Space를 누르면 즉시 도끼 휘두르기!
      if (this.threat && this.threat.active && dist(p.x, p.y, this.threat.x, this.threat.y) < 115) {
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

      // 이웃 캠퍼 NPC 근처면 모닥불 교류 창 열기!
      if (this.npcVisit && this.npcVisit.active && dist(p.x, p.y, this.npcVisit.x, this.npcVisit.y) < 95) {
        this.interactNPC();
        return;
      }

      if (p.pose === 'sit' || p.pose === 'sleep') {
        p.pose = 'stand';
        p.seatedUid = null;
        return;
      }

      const nearClean = this.cleanNodes.find((c) => dist(p.x, p.y, c.x, c.y) < 58);
      if (nearClean) {
        this.cleanSiteNode(nearClean.uid);
        return;
      }

      // 아직 인사 나누지 않은(!w.interacted) 동물만 Space 대상에 포함!
      const nearWild = this.wildlifeEntities.find((w) => !w.interacted && dist(p.x, p.y, w.x, w.y) < 85);
      if (nearWild) {
        this.observeWildlife(nearWild.uid);
        return;
      }

      const nearForage = this.forageNodes.find((f) => dist(p.x, p.y, f.x, f.y) < 58);
      if (nearForage) {
        this.collectForage(nearForage.uid);
        return;
      }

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

      if (this.canFishAt(p.x, p.y)) {
        this.startFishing();
        return;
      }

      const nearTree = this.trees.find((t) => dist(p.x, p.y, t.x, t.y) < 68);
      if (nearTree) {
        this.startChopTree(nearTree);
        return;
      }

      // 아무 오브젝트도 없지만 밤에 멧돼지가 멀리 있다면 허공 도끼 견제 스윙 가능
      if (this.threat && this.threat.active) {
        this.attackThreatWithAxe();
        return;
      }

      this.notify('🌿 주변의 채집물, 지프(🚙), 화로대, 물가, 이웃 캠퍼를 클릭하거나 [Space]를 눌러보세요.');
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
        if (isBirch && Math.random() < 0.5) this.addItem('birch_bark', 1);
        this.gainMastery('bushcraft', 14);
        this.gainXp(10);
        const item = window.NojiData.ITEMS[logId];
        this.spawnFloatingText(this.state.player.x, this.state.player.y - 28, `🪓 ${item.name} +${qty}`, '#ffd280');
      }
    }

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
      this.notify('🪶 장작 결을 따라 얇고 고운 [페더스틱 2개]를 깎았습니다!');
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
        this.notify(`${gInfo.icon} [${gInfo.name}]이(가) 박지를 든든하게 밝혀주고 있습니다.`);
      }
    }

    sitOnGear(uid) {
      if (this.threat && this.threat.active) return;
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      const p = this.state.player;
      p.x = placed.x;
      p.y = placed.y + 3;
      // 가장 가까운 화로 방향 바라보기
      const fire = this.getPlacedGearList().find((f) => this.getGearInfo(f.gearId)?.category === 'fire');
      if (fire) p.facing = fire.x >= p.x ? 1 : -1;
      p.pose = 'sit';
      p.holding = 'mug';
      p.seatedUid = uid;
      window.NojiAudio.playSfx('place');
      this.spawnFloatingText(p.x, p.y - 32, '☕ 불멍 휴식 중...', '#ffe3a3');
    }

    restInShelter(uid) {
      const placed = this.getPlacedGearList().find((g) => g.uid === uid);
      if (!placed) return;
      // 차박 루프탑 텐트는 차량처럼 곰 방어도 가능!
      if (placed.gearId === 'car_rooftop' && this.threat && this.threat.active) {
        this.interactJeep();
        return;
      }
      const p = this.state.player;
      p.x = placed.x;
      p.y = placed.y + 8;
      p.pose = 'sleep';
      p.seatedUid = uid;
      window.NojiAudio.playSfx('place');
      this.state.stats.warmth = clamp(this.state.stats.warmth + 18, 0, 100);
      this.state.stats.serenity = clamp(this.state.stats.serenity + 12, 0, 100);
      this.spawnFloatingText(p.x, p.y - 36, '⛺ 텐트 속 포근한 휴식', '#ffd996');
      this.notify('⛺ 텐트 안 침낭 속에 누워 바람 소리를 듣습니다. (이동 키를 누르면 밖으로 나옵니다)');
    }

    sleepUntilMorning() {
      if (this.threat && this.threat.active) {
        this.notify('⚠️ 먼저 밖의 야생동물 위협에서 벗어나야 잠들 수 있습니다!');
        return;
      }
      const s = this.state;
      s.day += s.timeOfDay > 6.5 ? 1 : 0;
      s.timeOfDay = 6.3;
      this._remindedFlashlightTonight = false;
      s.stats.warmth = 95;
      s.stats.serenity = 96;
      s.player.hp = 100;
      s.player.pose = 'stand';
      s.player.inJeep = false;
      this._rollWeather();
      this.addJournal(`${s.day}일차 새벽, 텐트 지퍼를 열자 맑은 아침 공기와 새소리가 반겨주었다.`);
      window.NojiAudio.playSfx('discover');
      this.notify(`🌅 포근하게 숙면하고 ${s.day}일차 상쾌한 새벽 6시 18분에 눈을 떴습니다!`);
    }

    // ========================================================================
    // 요리, 낚시, 동물 교감(1회 제한!), 별자리, LNT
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
        this.notify('🔥 먼저 화로대나 화목난로에 불을 피워주세요!');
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
      let mult = 1 + (hasGriddle ? 0.25 : 0) + (hasTable ? 0.15 : 0) + (cookLv - 1) * 0.08;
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

      window.NojiAudio.playSfx('cook');
      this.spawnFloatingText(this.state.player.x, this.state.player.y - 34, `${r.icon} ${r.name} 완성! (+${pts} 평온)`, '#ffe099');

      if (isFirst) {
        this.addJournal(`모닥불 위에서 처음으로 [${r.name}]을(를) 만들어 맛보았다.`);
        this.notify(`🍳 첫 요리 도감 등록! [${r.name}] 완성 (+${pts} 평온 포인트)`);
      } else {
        this.notify(`${r.icon} 따뜻한 [${r.name}]을(를) 즐겼습니다! (포만감 +${satGain}, 온기 +${wGain})`);
      }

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

    canFishAt(x, y) {
      const wf = this.getWaterFactor(x, y);
      return wf > -0.55 && wf <= 0.16;
    }

    startFishing() {
      const p = this.state.player;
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
      this.notify('🎣 수면 위로 찌를 드리웠습니다. 찌가 잠기면 [클릭] 또는 [Space]로 챔질하세요!');
      return true;
    }

    _updateFishing(dt) {
      if (!this.fishing.active) return;
      this.fishing.timer -= dt;

      if (this.fishing.phase === 'waiting' && this.fishing.timer <= 0) {
        this.fishing.phase = 'bite';
        this.fishing.timer = 3.2;
        window.NojiAudio.playSfx('bite');
        this.spawnFloatingText(this.fishing.bobberX, this.fishing.bobberY - 18, '❗ 입질이다! [클릭 / Space]', '#ffdf6b');

        if (this.state.player.autoCozy) {
          setTimeout(() => {
            if (this.fishing.active && this.fishing.phase === 'bite') this.reelInFish();
          }, 450);
        }
      } else if (this.fishing.phase === 'bite' && this.fishing.timer <= 0) {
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
      this.spawnFloatingText(this.state.player.x, this.state.player.y - 34, `${item.icon} ${item.name} 낚음! (+${pts} 평온)`, '#9ef0ff');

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
        if (Math.hypot(w.vx, w.vy) > 1) w.hop += dt * 8;
      }
    }

    // 동물 1마리당 방문 시 딱 1회만 교감 보상을 받도록 수정! (스페이스바 연타 버그 완벽 해결)
    observeWildlife(uid) {
      const w = this.wildlifeEntities.find((x) => x.uid === uid);
      if (!w) return;
      const info = window.NojiData.WILDLIFE[w.id];
      if (!info) return;

      if (w.interacted) {
        this.spawnFloatingText(w.x, w.y - 26, '💚 평화롭게 쉬는 중', '#c9f5c4');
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
      this.spawnFloatingText(w.x, w.y - 28, `💚 ${info.name} 교감 (+${pts} 평온)`, '#b8f5b1');

      if (isFirst) {
        this.addJournal(`숨을 죽이고 지켜보던 중 야생의 [${info.name}]와(과) 눈이 마주쳤다. 소중한 순간을 일지에 남겼다.`);
        this.notify(`🦌 야생동물 도감 새 기록! [${info.name}] (+${pts} 평온, 자연친화도 +6)`);
      } else {
        this.notify(`${info.icon} [${info.name}]와(과) 조용히 눈인사를 나누었습니다 (+${pts} 평온).`);
      }
    }

    discoverConstellation(starId) {
      const star = window.NojiData.STARS.find((s) => s.id === starId);
      if (!star) return false;
      const isFirst = !this.state.compendium.stars[starId];
      if (!isFirst) {
        this.notify(`✨ 밤하늘에서 이미 도감에 기록한 [${star.name}]이(가) 고요히 빛나고 있습니다.`);
        return true;
      }
      this.state.compendium.stars[starId] = 1;

      const hasScope = this.getPlacedGearList().some((g) => g.gearId === 'telescope');
      const pts = Math.round(16 * (hasScope ? 1.4 : 1));
      this.state.serenityPoints += pts;
      this.state.harmony += 5;
      this.gainMastery('nature', 18);
      this.gainXp(26);

      window.NojiAudio.playSfx('discover');
      this.addJournal(`깊은 밤하늘을 올려다보며 [${star.name}]의 별빛을 선명하게 관측했다.`);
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

      window.NojiAudio.playSfx('discover');
      this.spawnFloatingText(node.x, node.y - 20, `🌱 클린 노지 실천! (친화도 +${harmonyGain})`, '#9ef7a7');
      this.notify(`🌱 [${node.name}]을(를) 깨끗이 정리했습니다! (자연친화도 +${harmonyGain})`);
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
    // 기어 구매, 배치 & 스팟 이동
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
      this.addJournal(`새로운 캠핑 장비 [${g.name}]을(를) 장만했다.`);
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
      if (dist(x, y, this.jeep.x, this.jeep.y) < 72) return false;

      if (g.category !== 'tarp') {
        for (const r of this.rocks) {
          if (dist(x, y, r.x, r.y) < r.r + g.radius * 0.6) return false;
        }
        for (const t of this.trees) {
          if (dist(x, y, t.x, t.y) < 22 + g.radius * 0.5) return false;
        }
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
      this.notify(`🎒 [${info ? info.name : '장비'}]을(를) 접어 배낭에 수납했습니다.`);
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
        const tentId = ['car_rooftop', 'bell_tent', 'alpine_tent'].find((id) => (this.state.ownedGear[id] || 0) > this.getPlacedCount(id));
        const fireId = ['wood_stove', 'hex_firepit', 'solo_firepit'].find((id) => (this.state.ownedGear[id] || 0) > 0);
        const chairId = (this.state.ownedGear.low_chair || 0) > 0 ? 'low_chair' : null;
        const tarpId = ['recta_tarp', 'hexa_tarp'].find((id) => (this.state.ownedGear[id] || 0) > 0);

        if (tarpId) autoLayout.push({ uid: 'auto_tarp_' + Date.now(), gearId: tarpId, x: CAMP_CENTER.x + 10, y: CAMP_CENTER.y - 10, rot: 0 });
        if (tentId) autoLayout.push({ uid: 'auto_tent_' + Date.now(), gearId: tentId, x: CAMP_CENTER.x - 42, y: CAMP_CENTER.y - 48, rot: 0 });
        if (fireId) autoLayout.push({ uid: 'auto_fire_' + Date.now(), gearId: fireId, x: CAMP_CENTER.x + 22, y: CAMP_CENTER.y + 12, rot: 0, fuel: 48, lit: true, flameType: 'warm' });
        if (chairId) autoLayout.push({ uid: 'auto_chair_' + Date.now(), gearId: chairId, x: CAMP_CENTER.x - 22, y: CAMP_CENTER.y + 8, rot: 0 });
        this.state.spotLayouts[spotId] = autoLayout;
      }

      this.state.player.x = CAMP_CENTER.x - 6;
      this.state.player.y = CAMP_CENTER.y + 32;
      this.state.player.pose = 'stand';
      this.state.player.inJeep = false;
      this.state.player.flashlightBattery = 100;
      this.state.player.targetX = null;
      this.state.player.targetY = null;

      this._rollWeather();
      this.buildSpotWorld(spotId);

      if (!this.state.compendium.spotsVisited[spotId]) {
        this.state.compendium.spotsVisited[spotId] = true;
        this.addJournal(`오프로드 지프를 몰고 새로운 노지 [${target.name}]에 도착했다. ${target.subtitle}.`);
      }

      window.NojiAudio.playSfx('discover');
      this.save();
      return true;
    }

    // ========================================================================
    // 유틸리티
    // ========================================================================
    isCoveredByTarp(x, y) {
      return this.getPlacedGearList().some((g) => {
        const info = this.getGearInfo(g.gearId);
        if (!info) return false;
        if (info.category === 'tarp') return dist(x, y, g.x, g.y) <= (info.coverRadius || 75);
        if (info.category === 'shelter') return dist(x, y, g.x, g.y) <= (info.radius || 32) + 12;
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
        life: 1.9
      });
    }

    notify(msg) {
      if (this.onNotify) this.onNotify(msg);
    }
  }

  window.NojiWorld = new NojiWorld();
})();
