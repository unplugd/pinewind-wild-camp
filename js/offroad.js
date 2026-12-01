// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - 2.5D Procedural Off-Road Overlanding Game (v2)
// - 3배 확장 대장정(10,000m 스케일) + 매 시작 시 랜덤 오프로드 코스 프로시저럴 생성!
// - 실화 반영 명장면: 진흙탕에 빠진 [검정색 뉴SM5]를 뒤에서 범퍼로 직접 밀어서 빼주기!!
// - 친구와 실시간 P2P 멀티플레이 동반 주행 (동일 랜덤 시드 코스 & 상대 차량 실시간 표시!)
// ============================================================================
(function () {
  'use strict';

  const COURSE_LEN = 9960; // 기존 3,320 -> 3배 확장 (9,960 유닛!)
  const START_X = 110;
  const BASE_Y = 226;

  const VEH_SPECS = {
    jeep_xj: {
      id: 'jeep_xj',
      shortName: '96 지프 체로키 XJ',
      accel: 265,
      maxSpeed: 278,
      mudGrip: 0.58,
      climbPower: 0.98,
      pushPower: 1.0,
      wheelR: 12,
      wheelBase: 54,
      clearance: 15,
      rewardMult: 1.0
    },
    vw_t1: {
      id: 'vw_t1',
      shortName: '67 폭스바겐 T1 캠퍼',
      accel: 245,
      maxSpeed: 260,
      mudGrip: 0.54,
      climbPower: 0.92,
      pushPower: 0.95,
      wheelR: 11,
      wheelBase: 52,
      clearance: 14,
      rewardMult: 1.2
    },
    defender_110: {
      id: 'defender_110',
      shortName: '디펜더 110 카멜트로피',
      accel: 315,
      maxSpeed: 310,
      mudGrip: 0.84,
      climbPower: 1.25,
      pushPower: 1.32,
      wheelR: 13.5,
      wheelBase: 58,
      clearance: 18,
      rewardMult: 1.35
    },
    unimog_u5023: {
      id: 'unimog_u5023',
      shortName: '벤츠 유니모그 U5023',
      accel: 365,
      maxSpeed: 335,
      mudGrip: 0.98,
      climbPower: 1.52,
      pushPower: 1.75,
      wheelR: 17,
      wheelBase: 64,
      clearance: 23,
      rewardMult: 1.6
    }
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function smoothstep(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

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

  class NojiOffroadGame {
    constructor() {
      this.active = false;
      this.finished = false;
      this.world = null;
      this.audio = null;
      this.ui = null;
      this.canvas = null;
      this.ctx = null;
      this.animFrame = null;
      this.lastNow = 0;

      this.controls = {
        gas: false,
        brake: false,
        leanUp: false,
        leanDown: false
      };

      this.courseSeed = 1001;
      this.segments = [];
      this.logObstacles = [];
      this.rockObstacles = [];

      // 실화 기반: 진흙에 빠진 검정색 [뉴SM5] 물리 상태!
      this.sm5 = {
        startX: 4800,
        x: 4800,
        goalX: 5060,
        vx: 0,
        pushingNow: false,
        rescued: false,
        shoulderOffsetY: 0
      };

      this.particles = [];
      this.floatingMsgs = [];
      this.time = 0;
      this.elapsed = 0;
      this.sfxTimer = 0;

      this.car = {
        vehId: 'jeep_xj',
        x: START_X,
        y: 190,
        vx: 0,
        vy: 0,
        pitch: 0,
        angVel: 0,
        wheelAngle: 0,
        frontComp: 0,
        rearComp: 0,
        mudCoat: 0,
        diffLockTimer: 0,
        diffLockCd: 0,
        grounded: true,
        flipRecoverTimer: 0
      };
    }

    init(world, audio, ui) {
      this.world = world;
      this.audio = audio;
      this.ui = ui;
      this.canvas = document.getElementById('offroad-canvas');
      if (this.canvas) {
        this.ctx = this.canvas.getContext('2d');
      }
      this._bindControls();
    }

    _bindControls() {
      const bindHold = (id, field) => {
        const el = document.getElementById(id);
        if (!el) return;
        const setOn = (e) => {
          if (e && e.cancelable) e.preventDefault();
          this.audio?.init();
          this.controls[field] = true;
          el.classList.add('pressed');
        };
        const setOff = (e) => {
          if (e && e.cancelable) e.preventDefault();
          this.controls[field] = false;
          el.classList.remove('pressed');
        };
        el.addEventListener('pointerdown', setOn);
        el.addEventListener('pointerup', setOff);
        el.addEventListener('pointerleave', setOff);
        el.addEventListener('pointercancel', setOff);
        el.addEventListener('touchstart', setOn, { passive: false });
        el.addEventListener('touchend', setOff, { passive: false });
        el.addEventListener('touchcancel', setOff, { passive: false });
      };

      bindHold('btn-offroad-brake', 'brake');
      bindHold('btn-offroad-gas', 'gas');

      document.getElementById('btn-offroad-boost')?.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio?.init();
        this.trigger4WDLock();
      });

      document.getElementById('btn-offroad-boost')?.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.audio?.init();
        this.trigger4WDLock();
      }, { passive: false });

      document.getElementById('btn-offroad-retry')?.addEventListener('click', () => {
        this.audio?.init();
        // 다시 출발 클릭 시 새로운 랜덤 코스로 생성! (멀티 연결 중이면 새 시드 브로드캐스트)
        const newSeed = (Date.now() ^ Math.floor(Math.random() * 999999)) >>> 0;
        this.resetRun(this.car.vehId, newSeed);
        if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
          window.NojiMultiplayer.broadcastOffroadStart(newSeed);
        }
      });

      document.getElementById('btn-offroad-close')?.addEventListener('click', () => {
        this.close();
      });

      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.controls.gas = true;
          e.preventDefault();
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.controls.brake = true;
          e.preventDefault();
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.controls.leanUp = true;
          e.preventDefault();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          this.controls.leanDown = true;
          e.preventDefault();
        } else if (e.code === 'Space' && !e.repeat) {
          e.preventDefault();
          if (this.finished) this.close();
          else this.trigger4WDLock();
        } else if (e.code === 'KeyR' && !e.repeat) {
          e.preventDefault();
          const newSeed = (Date.now() ^ Math.floor(Math.random() * 999999)) >>> 0;
          this.resetRun(this.car.vehId, newSeed);
          if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
            window.NojiMultiplayer.broadcastOffroadStart(newSeed);
          }
        } else if (e.code === 'Escape' && !e.repeat) {
          e.preventDefault();
          this.close();
        }
      });

      window.addEventListener('keyup', (e) => {
        if (!this.active) return;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.controls.gas = false;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.controls.brake = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') this.controls.leanUp = false;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') this.controls.leanDown = false;
      });
    }

    // ========================================================================
    // 매 판 랜덤 오프로드 10,000m 코스 생성기 (언덕·통나무·출렁다리·계곡도강·암반·진흙+검정 뉴SM5!)
    // ========================================================================
    generateCourse(seed) {
      this.courseSeed = (seed >>> 0) || 7777;
      const rng = mulberry32(this.courseSeed);

      // 12개 메인 랜덤 구간 풀 (반드시 언덕, 통나무, 출렁다리, 도강, 바위, 일반 진흙, 그리고 [검정 뉴SM5 진흙구간]이 모두 포함되도록 셔플!)
      const pool = [
        'hills', 'logs', 'bridge', 'ford', 'rocks',
        'mud', 'hills', 'logs', 'bridge', 'rocks', 'ford'
      ];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }

      // 검정 뉴SM5 진흙 구출 구간은 중반부(4~7번째 슬롯 중 랜덤!)에 배치하여 기대감 극대화!
      const sm5Slot = 3 + Math.floor(rng() * 4);
      pool.splice(sm5Slot, 0, 'mud_sm5');

      this.segments = [];
      this.logObstacles = [];
      this.rockObstacles = [];

      let curX = 240;
      const remainingSpan = COURSE_LEN - 540 - curX; // 마지막 540은 정상 바위 피니시 클라이밍!
      const weights = pool.map((type) => {
        if (type === 'mud_sm5') return 1.18;
        if (type === 'bridge') return 0.92 + rng() * 0.25;
        return 0.85 + rng() * 0.35;
      });
      const wSum = weights.reduce((a, b) => a + b, 0);

      for (let i = 0; i < pool.length; i++) {
        const type = pool[i];
        const segW = Math.round((weights[i] / wSum) * remainingSpan);
        const x0 = curX;
        const x1 = curX + segW;
        curX = x1;

        const seg = {
          type,
          x0,
          x1,
          amp: 34 + rng() * 24,
          freq: 2 + Math.floor(rng() * 3),
          sag: 12 + rng() * 8,
          name: this._getTypeTitle(type)
        };
        this.segments.push(seg);

        if (type === 'logs') {
          let lx = x0 + 55;
          while (lx < x1 - 55) {
            this.logObstacles.push({
              x: Math.round(lx),
              r: 7.0 + rng() * 3.2
            });
            lx += 42 + rng() * 28;
          }
        } else if (type === 'rocks') {
          let rx = x0 + 65;
          while (rx < x1 - 65) {
            this.rockObstacles.push({
              x: Math.round(rx),
              w: 22 + rng() * 16,
              h: 9 + rng() * 7.5
            });
            rx += 68 + rng() * 42;
          }
        } else if (type === 'mud_sm5') {
          // 진흙 수렁 한복판에 빠진 검정 뉴SM5 초기 위치와 탈출 목표 지점(단단한 흙길 초입)!
          const startPos = Math.round(x0 + segW * 0.36);
          const goalPos = Math.round(x1 - 36);
          this.sm5 = {
            segX0: x0,
            segX1: x1,
            startX: startPos,
            x: startPos,
            goalX: goalPos,
            vx: 0,
            pushingNow: false,
            rescued: false,
            shoulderOffsetY: 0
          };
        }
      }

      // 최종 구간: 정상 바위 클라이밍 & 피니시 고원
      this.segments.push({
        type: 'summit',
        x0: curX,
        x1: COURSE_LEN + 300,
        amp: 52,
        freq: 2,
        sag: 0,
        name: '🏁 최종구간: 정상 바위 클라이밍 & 피니시!'
      });
    }

    _getTypeTitle(type) {
      switch (type) {
        case 'hills': return '⛰️ 오르락내리락 급경사 자갈 고개';
        case 'logs': return '🪵 통나무 범퍼 연속 장애물 코스';
        case 'bridge': return '🌉 아찔한 협곡 출렁 나무다리';
        case 'ford': return '🌊 계곡 여울 도강(물길) 코스';
        case 'rocks': return '🪨 험준한 바위 암반 크롤링 코스';
        case 'mud': return '泥 깊은 진흙탕 수렁 돌파 코스';
        case 'mud_sm5': return '🚗 진흙탕 조난 현장: 검정 [뉴SM5]를 뒤에서 밀어 빼주세요!!';
        default: return '🏁 정상 노지 피니시';
      }
    }

    open(vehId, forcedSeed = null) {
      if (!this.world) return;
      this.ui?.closeModal();
      const chosen = vehId || this.world.state.activeVehicle || 'jeep_xj';
      this.active = true;
      if (this.world.offroadState) this.world.offroadState.active = true;

      const overlay = document.getElementById('offroad-overlay');
      overlay?.classList.remove('hidden');

      const seed = forcedSeed !== null
        ? (forcedSeed >>> 0)
        : ((Date.now() ^ Math.floor(Math.random() * 999999)) >>> 0);

      this._renderVehicleSelector(chosen);
      this.resetRun(chosen, seed);

      if (forcedSeed === null && window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        window.NojiMultiplayer.broadcastOffroadStart(seed);
      }

      this.lastNow = performance.now();
      const tick = (now) => {
        if (!this.active) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
        this.lastNow = now;
        this.update(dt);
        this.render();
        this.animFrame = requestAnimationFrame(tick);
      };
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      this.animFrame = requestAnimationFrame(tick);
    }

    close() {
      this.active = false;
      this.controls.gas = false;
      this.controls.brake = false;
      this.controls.leanUp = false;
      this.controls.leanDown = false;
      if (this.world && this.world.offroadState) {
        this.world.offroadState.active = false;
      }
      if (this.animFrame) {
        cancelAnimationFrame(this.animFrame);
        this.animFrame = null;
      }
      document.getElementById('offroad-overlay')?.classList.add('hidden');
      this.ui?.updateHUD();
    }

    _renderVehicleSelector(activeId) {
      const wrap = document.getElementById('offroad-veh-chips');
      if (!wrap || !this.world) return;
      const owned = this.world.state.ownedVehicles || { jeep_xj: true };
      const allVehs = window.NojiData.VEHICLES || [];

      wrap.innerHTML = allVehs.map((v) => {
        const isOwned = Boolean(owned[v.id]);
        const isSel = v.id === activeId;
        const spec = VEH_SPECS[v.id] || VEH_SPECS.jeep_xj;
        return `
          <button type="button" class="veh-chip ${isSel ? 'active' : ''} ${isOwned ? '' : 'locked'}" data-offveh="${v.id}" ${isOwned ? '' : 'disabled'}>
            ${v.icon} ${spec.shortName}${isOwned ? '' : ' 🔒미보유'}
          </button>
        `;
      }).join('');

      wrap.querySelectorAll('[data-offveh]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const vid = btn.getAttribute('data-offveh');
          if (this.world.state.ownedVehicles[vid]) {
            this.world.selectVehicle(vid);
            this._renderVehicleSelector(vid);
            // 차량 교체 시 현재 랜덤 코스를 유지한 채 출발선에서 재시승 가능
            this.resetRun(vid, this.courseSeed);
          }
        });
      });
    }

    resetRun(vehId, seed = null) {
      if (seed !== null || this.segments.length === 0) {
        this.generateCourse(seed !== null ? seed : ((Date.now() & 0xfffffff) || 12345));
      } else {
        // 기존 시드의 뉴SM5 위치만 원위치 초기화
        this.sm5.x = this.sm5.startX;
        this.sm5.vx = 0;
        this.sm5.pushingNow = false;
        this.sm5.rescued = false;
        this.sm5.shoulderOffsetY = 0;
      }

      const spec = VEH_SPECS[vehId] || VEH_SPECS.jeep_xj;
      this.finished = false;
      this.elapsed = 0;
      this.particles = [];
      this.floatingMsgs = [];

      this.car = {
        vehId: spec.id,
        x: START_X,
        y: this.getSurfaceY(START_X) - spec.wheelR - spec.clearance,
        vx: 0,
        vy: 0,
        pitch: 0,
        angVel: 0,
        wheelAngle: 0,
        frontComp: 0,
        rearComp: 0,
        mudCoat: 0,
        diffLockTimer: 0,
        diffLockCd: 0,
        grounded: true,
        flipRecoverTimer: 0
      };

      document.getElementById('offroad-result-banner')?.classList.add('hidden');
      this._updateStatusBar();
    }

    // ========================================================================
    // 랜덤 세그먼트 기반 연속 지형 함수
    // ========================================================================
    getSegmentAt(x) {
      for (let i = 0; i < this.segments.length; i++) {
        const s = this.segments[i];
        if (x >= s.x0 && x < s.x1) return s;
      }
      return this.segments[this.segments.length - 1] || null;
    }

    getZoneInfo(x) {
      if (x < 240) return { id: 'start', name: `🎲 랜덤 트레일 #${(this.courseSeed % 9000) + 1000} 출발! (총 3.0km)` };
      const seg = this.getSegmentAt(x);
      return seg ? { id: seg.type, name: seg.name } : { id: 'summit', name: '🏁 정상 피니시!' };
    }

    getMudFactor(x) {
      const seg = this.getSegmentAt(x);
      if (!seg || (seg.type !== 'mud' && seg.type !== 'mud_sm5')) return 0;
      const pad = 55;
      if (x < seg.x0 + pad) return clamp((x - seg.x0) / pad, 0, 1);
      if (x > seg.x1 - pad) return clamp((seg.x1 - x) / pad, 0, 1);
      return 1.0;
    }

    getFordFactor(x) {
      const seg = this.getSegmentAt(x);
      if (!seg || seg.type !== 'ford') return 0;
      const pad = 50;
      if (x < seg.x0 + pad) return clamp((x - seg.x0) / pad, 0, 1);
      if (x > seg.x1 - pad) return clamp((seg.x1 - x) / pad, 0, 1);
      return 1.0;
    }

    getBridgeSeg(x) {
      const seg = this.getSegmentAt(x);
      if (!seg || seg.type !== 'bridge') return null;
      if (x >= seg.x0 + 35 && x <= seg.x1 - 35) return seg;
      return null;
    }

    getRawGroundY(x) {
      if (x < 240) return BASE_Y;
      const seg = this.getSegmentAt(x);
      if (!seg) return 174;

      const span = Math.max(1, seg.x1 - seg.x0);
      const t = clamp((x - seg.x0) / span, 0, 1);
      const env = Math.sin(t * Math.PI);

      if (seg.type === 'hills') {
        const hill = -Math.sin(t * Math.PI * seg.freq) * seg.amp * env - Math.sin(t * Math.PI * (seg.freq * 2 + 1)) * 7 * env;
        return BASE_Y + hill;
      }
      if (seg.type === 'bridge') {
        if (x < seg.x0 + 40) return BASE_Y - smoothstep((x - seg.x0) / 40) * 18;
        if (x > seg.x1 - 40) return BASE_Y - smoothstep((seg.x1 - x) / 40) * 18;
        return 296 + Math.sin(x * 0.05) * 4; // 협곡 급류 바닥
      }
      if (seg.type === 'mud' || seg.type === 'mud_sm5') {
        const mf = this.getMudFactor(x);
        const rut = Math.sin(x * 0.055) * 3.8 * mf + Math.cos(x * 0.12) * 2.0 * mf;
        return BASE_Y + mf * 14 + rut;
      }
      if (seg.type === 'ford') {
        const ff = this.getFordFactor(x);
        return BASE_Y + ff * 16 + Math.sin(x * 0.08) * 2.2 * ff;
      }
      if (seg.type === 'rocks') {
        return BASE_Y - env * 12 + Math.sin(x * 0.04) * 5 * env;
      }
      if (seg.type === 'summit') {
        const climbLen = Math.max(120, COURSE_LEN - 110 - seg.x0);
        if (x < seg.x0 + climbLen) {
          const ct = (x - seg.x0) / climbLen;
          return BASE_Y - smoothstep(ct) * 52 + Math.sin(ct * Math.PI * 5) * 4 * (1 - ct);
        }
        return BASE_Y - 52;
      }
      return BASE_Y + Math.sin(x * 0.03) * 3 * env;
    }

    getSurfaceY(x) {
      const bSeg = this.getBridgeSeg(x);
      if (bSeg) {
        const b0 = bSeg.x0 + 35;
        const b1 = bSeg.x1 - 35;
        const bt = (x - b0) / Math.max(1, b1 - b0);
        const catenary = Math.sin(bt * Math.PI) * bSeg.sag;
        const carDist = Math.abs((this.car?.x || 0) - x);
        const liveSag = carDist < 120 ? (1 - carDist / 120) * 6.5 * Math.sin(bt * Math.PI) : 0;
        const plankBump = Math.abs(Math.sin(x * 0.28)) * 1.3;
        return (BASE_Y - 18) + catenary + liveSag + plankBump;
      }

      let gy = this.getRawGroundY(x);
      const seg = this.getSegmentAt(x);
      if (seg && seg.type === 'logs') {
        for (let i = 0; i < this.logObstacles.length; i++) {
          const lg = this.logObstacles[i];
          const dx = x - lg.x;
          const effR = lg.r + 4.8;
          if (Math.abs(dx) < effR) {
            const lift = Math.sqrt(effR * effR - dx * dx) * 0.90;
            gy = Math.min(gy, BASE_Y - lift);
          }
        }
      } else if (seg && seg.type === 'rocks') {
        for (let i = 0; i < this.rockObstacles.length; i++) {
          const rk = this.rockObstacles[i];
          const dx = Math.abs(x - rk.x);
          if (dx < rk.w) {
            const lift = Math.cos((dx / rk.w) * (Math.PI * 0.5)) * rk.h;
            gy -= lift;
          }
        }
      }
      return gy;
    }

    trigger4WDLock() {
      if (!this.active || this.finished) return;
      const c = this.car;
      if (c.diffLockCd <= 0) {
        c.diffLockTimer = 3.5;
        c.diffLockCd = 5.0;
        c.vx = Math.max(c.vx + 76, 150);
        this.audio?.playSfx('engineRev');
        this.spawnMsg(c.x, c.y - 48, '⚡ 4WD 디퍼렌셜 락 & 로우기어 최대 토크!!', '#ffd43b');
      } else {
        this.audio?.playSfx('hornTow');
      }
    }

    spawnMsg(x, y, text, color) {
      this.floatingMsgs.push({ x, y, text, color: color || '#ffffff', life: 2.2 });
    }

    // 멀티플레이 원격 플레이어가 뉴SM5를 더 앞으로 밀었을 때 동기화 반영
    syncRemoteSm5Progress(remoteSm5X, remoteRescued) {
      if (remoteRescued && !this.sm5.rescued) {
        this.sm5.x = this.sm5.goalX;
        this._completeSm5PushRescue(true);
      } else if (!this.sm5.rescued && typeof remoteSm5X === 'number' && remoteSm5X > this.sm5.x) {
        this.sm5.x = Math.min(this.sm5.goalX, remoteSm5X);
      }
    }

    _completeSm5PushRescue(fromCoop = false) {
      if (this.sm5.rescued) return;
      this.sm5.rescued = true;
      this.sm5.pushingNow = false;
      this.world?.addGold(260);
      this.world?.addGems(10);
      this.audio?.playSfx('discover');
      this.audio?.playSfx('hornTow');
      this.spawnMsg(
        this.sm5.x,
        132,
        fromCoop
          ? '🙌 친구와 협동해 검정 [뉴SM5] 밀어내기 구출 성공!! (+260G · +10💎)'
          : '🙌 검정 [뉴SM5] 뒤에서 밀어 진흙탕 탈출 성공!! (+260G · +10💎)',
        '#ffe066'
      );
    }

    // ========================================================================
    // 실시간 오프로드 물리 & [검정 뉴SM5 뒤에서 범퍼로 밀어 빼주기] 충돌 물리!
    // ========================================================================
    update(dt) {
      this.time += dt;

      for (let i = this.floatingMsgs.length - 1; i >= 0; i--) {
        this.floatingMsgs[i].y -= dt * 22;
        this.floatingMsgs[i].life -= dt;
        if (this.floatingMsgs[i].life <= 0) this.floatingMsgs.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      if (this.sm5.rescued && this.sm5.shoulderOffsetY > -14) {
        // 구출 완료된 검정 뉴SM5는 갓길 뒤쪽 레이어로 비켜 서서 비상등으로 감사 인사!
        this.sm5.shoulderOffsetY = Math.max(-14, this.sm5.shoulderOffsetY - dt * 24);
      }

      if (this.finished) return;

      this.elapsed += dt;
      const c = this.car;
      const spec = VEH_SPECS[c.vehId] || VEH_SPECS.jeep_xj;

      if (c.diffLockTimer > 0) c.diffLockTimer = Math.max(0, c.diffLockTimer - dt);
      if (c.diffLockCd > 0) c.diffLockCd = Math.max(0, c.diffLockCd - dt);

      const halfWB = spec.wheelBase * 0.5;
      const cosP = Math.cos(c.pitch);
      const sinP = Math.sin(c.pitch);

      const rearWX = c.x - cosP * halfWB;
      const frontWX = c.x + cosP * halfWB;

      const mud = this.getMudFactor(c.x);
      const ford = this.getFordFactor(c.x);
      const lockBoost = c.diffLockTimer > 0 ? 1.48 : 1.0;
      const mudSink = mud * (1.12 - spec.mudGrip) * (c.diffLockTimer > 0 ? 3.5 : 10.5);

      const gRearY = this.getSurfaceY(rearWX) + mudSink;
      const gFrontY = this.getSurfaceY(frontWX) + mudSink;

      const targetSlopePitch = Math.atan2(gFrontY - gRearY, Math.max(18, frontWX - rearWX));
      const targetCenterY = (gRearY + gFrontY) * 0.5 - spec.wheelR - spec.clearance;

      if (c.y >= targetCenterY - 3) {
        c.grounded = true;
        const pen = c.y - targetCenterY;
        c.vy += (-pen * 68 - c.vy * 11.5) * dt;
        if (c.y > targetCenterY + 5) {
          c.y = targetCenterY + 5;
          if (c.vy > 0) c.vy *= 0.2;
        }
        const pitchErr = targetSlopePitch - c.pitch;
        c.angVel += (pitchErr * 34 - c.angVel * 7.5) * dt;
        c.frontComp = clamp((c.y + sinP * halfWB + spec.wheelR + spec.clearance - gFrontY) * 0.65, -5, 8);
        c.rearComp = clamp((c.y - sinP * halfWB + spec.wheelR + spec.clearance - gRearY) * 0.65, -5, 8);
      } else {
        c.grounded = false;
        c.vy += 430 * dt;
        c.angVel *= (1 - 1.5 * dt);
        c.frontComp *= 0.85;
        c.rearComp *= 0.85;
      }

      const slopeGrade = Math.sin(targetSlopePitch);
      if (c.grounded) {
        c.vx += slopeGrade * (215 / spec.climbPower) * dt;
      }

      if (this.controls.gas) {
        const effMudGrip = clamp(spec.mudGrip + (c.diffLockTimer > 0 ? 0.40 : 0), 0.38, 1.0);
        const mudSpeedCap = mud > 0.2 ? spec.maxSpeed * (0.40 + effMudGrip * 0.60) : spec.maxSpeed;
        const driveForce = spec.accel * (mud > 0.2 ? (0.52 + effMudGrip * 0.58) : 1.0) * lockBoost;
        if (c.vx < mudSpeedCap) {
          c.vx += driveForce * dt;
        }
        if (c.grounded) c.angVel -= 0.85 * dt;

        this.sfxTimer -= dt;
        if (this.sfxTimer <= 0) {
          this.sfxTimer = (mud > 0.3 || ford > 0.3) ? 0.16 : 0.24;
          this.audio?.playSfx((mud > 0.3 || ford > 0.3) ? 'mudSplash' : 'engineRev');
        }

        if (c.grounded && Math.random() < dt * ((mud > 0.2 || ford > 0.2) ? 45 : 22)) {
          this.particles.push({
            x: rearWX - 6,
            y: gRearY - 3,
            vx: -60 - Math.random() * 85,
            vy: -45 - Math.random() * ((mud > 0.2 || ford > 0.2) ? 98 : 55),
            size: (mud > 0.2 || ford > 0.2) ? (3 + Math.random() * 3.5) : (2 + Math.random() * 2.5),
            col: ford > 0.2 ? '#a5d8ff' : (mud > 0.2 ? '#4a321f' : '#8d7b65'),
            life: 0.45 + Math.random() * 0.35
          });
        }
      } else if (this.controls.brake) {
        if (c.vx > 15) {
          c.vx -= 340 * dt;
          if (c.grounded) c.angVel += 0.8 * dt;
        } else {
          c.vx = Math.max(-115, c.vx - 165 * dt);
        }
      } else {
        c.vx *= (1 - 1.35 * dt);
      }

      if (mud > 0.05 && c.grounded) {
        const bogDrag = mud * (1.12 - spec.mudGrip) * (c.diffLockTimer > 0 ? 0.42 : 2.15);
        c.vx *= Math.max(0.25, 1 - bogDrag * dt);
        c.mudCoat = Math.min(1, c.mudCoat + dt * 0.35 * Math.abs(c.vx) * 0.02);
      } else if (ford > 0.2 && c.grounded) {
        // 계곡 도강 시 진흙 자연 세척!
        c.mudCoat = Math.max(0, c.mudCoat - dt * 0.6);
        c.vx *= (1 - 0.45 * dt);
      }

      if (this.controls.leanUp) c.angVel += 3.6 * dt;
      if (this.controls.leanDown) c.angVel -= 3.6 * dt;

      c.x = Math.max(60, c.x + c.vx * dt);
      c.y += c.vy * dt;
      c.pitch += c.angVel * dt;

      // ======================================================================
      // 🌟 핵심 실화 기믹: 진흙에 빠진 [검정색 뉴SM5] 뒤 범퍼를 내 차 앞범퍼로 직접 밀어서 빼주기!!
      // ======================================================================
      this.sm5.pushingNow = false;
      if (!this.sm5.rescued) {
        const carFrontBumper = c.x + 41;
        const sm5RearBumper = this.sm5.x - 45;
        if (carFrontBumper >= sm5RearBumper && c.x < this.sm5.x) {
          this.sm5.pushingNow = true;
          // 묵직한 범퍼 밀착 저항 + 내 차의 토크(및 4WD 락)로 검정 뉴SM5를 앞으로 밀어냄!
          const pushSpeed = Math.max(28, Math.min(c.vx * 0.72 * spec.pushPower * (c.diffLockTimer > 0 ? 1.35 : 1.0), 145));
          this.sm5.x += pushSpeed * dt;
          c.x = this.sm5.x - 86;
          c.vx = Math.min(c.vx, pushSpeed);

          if (Math.random() < dt * 32) {
            this.particles.push({
              x: this.sm5.x + 24,
              y: this.getRawGroundY(this.sm5.x) - 2,
              vx: -45 - Math.random() * 65,
              vy: -55 - Math.random() * 65,
              size: 3.5,
              col: '#3b2414',
              life: 0.45
            });
          }

          if (this.sm5.x >= this.sm5.goalX) {
            this._completeSm5PushRescue(false);
          }
        }
      }

      c.wheelAngle += (c.vx * dt) / Math.max(8, spec.wheelR) * (mud > 0.3 && this.controls.gas ? 1.85 : 1.0);

      if (Math.abs(c.pitch) > 1.38) {
        c.flipRecoverTimer += dt;
        if (c.flipRecoverTimer > 0.65) {
          c.flipRecoverTimer = 0;
          c.pitch = targetSlopePitch;
          c.angVel = 0;
          c.vx = 0;
          c.vy = -40;
          c.y = targetCenterY - 12;
          this.elapsed += 2.5;
          this.audio?.playSfx('carLock');
          this.spawnMsg(c.x, c.y - 48, '🔄 윈치 자동 구난 복구! (+2.5초 페널티)', '#ffa94d');
        }
      } else {
        c.flipRecoverTimer = 0;
      }

      if (c.x >= COURSE_LEN && !this.finished) {
        this._completeCourse();
      }

      this._updateStatusBar();
    }

    _completeCourse() {
      this.finished = true;
      this.controls.gas = false;
      this.controls.brake = false;
      const spec = VEH_SPECS[this.car.vehId] || VEH_SPECS.jeep_xj;

      const timeBonus = this.elapsed < 65 ? 240 : (this.elapsed < 95 ? 140 : 60);
      const goldEarned = Math.round((480 + timeBonus) * spec.rewardMult);
      const gemsEarned = this.elapsed < 75 ? 30 : 18;

      if (this.world) {
        this.world.addGold(goldEarned);
        this.world.addGems(gemsEarned);
        this.world.gainXp(48);
        this.world.state.stats.serenity = Math.min(100, this.world.state.stats.serenity + 30);
        this.world.addJournal(`[3km 랜덤 오프로드 완주!] ${spec.shortName}로 진흙에 빠진 검정 뉴SM5를 뒤에서 밀어 구출하고 ${this.elapsed.toFixed(1)}초 만에 정상에 올랐다! (+${goldEarned}G · +${gemsEarned}💎)`);
        this.world.save();
      }

      this.audio?.playSfx('discover');
      const resBanner = document.getElementById('offroad-result-banner');
      const resText = document.getElementById('offroad-result-text');
      if (resBanner && resText) {
        const sm5Note = this.sm5.rescued ? ' · 🚗검정 뉴SM5 밀어내기 구출(+260G·+10💎 완료!)' : '';
        resText.innerHTML = `🏆 <strong>[${spec.shortName}] 3.0km 랜덤 험로 완주!!</strong> (${this.elapsed.toFixed(1)}초) — 보상: <strong>🪙 +${goldEarned}G · 💎 +${gemsEarned}</strong>${sm5Note}`;
        resBanner.classList.remove('hidden');
      }
    }

    _updateStatusBar() {
      const pct = Math.min(100, Math.max(0, Math.round(((this.car.x - START_X) / (COURSE_LEN - START_X)) * 100)));
      const bar = document.getElementById('offroad-prog-fill');
      if (bar) bar.style.width = `${pct}%`;

      const zone = this.getZoneInfo(this.car.x);
      const zoneEl = document.getElementById('offroad-zone-label');
      if (zoneEl && zoneEl.textContent !== zone.name) zoneEl.textContent = zone.name;

      const timerEl = document.getElementById('offroad-time-label');
      if (timerEl) {
        const kmh = Math.round(Math.abs(this.car.vx) * 0.32);
        const distM = Math.min(3000, Math.max(0, Math.round(((this.car.x - START_X) / (COURSE_LEN - START_X)) * 3000)));
        timerEl.textContent = `⏱️ ${this.elapsed.toFixed(1)}s · ${kmh} km/h · ${distM}m / 3,000m (${pct}%)`;
      }

      const boostBtn = document.getElementById('btn-offroad-boost');
      if (boostBtn) {
        if (this.sm5.pushingNow && !this.sm5.rescued) {
          boostBtn.textContent = '💪 뉴SM5 미는 중! ⚡4WD 락 [Space]';
        } else if (this.car.diffLockTimer > 0) {
          boostBtn.textContent = '⚡ 4WD LOCK 가동중!';
        } else if (this.car.diffLockCd > 0) {
          boostBtn.textContent = `⚡ 4WD 쿨 (${Math.ceil(this.car.diffLockCd)}s)`;
        } else {
          boostBtn.textContent = '⚡ 4WD 락 부스트 [Space]';
        }
      }
    }

    // ========================================================================
    // 렌더링 (랜덤 10,000m 코스 + 검정 뉴SM5 뒤에서 밀어내기 + 친구 차량 멀티 동기화!)
    // ========================================================================
    render() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      const W = this.canvas.width;   // 640
      const H = this.canvas.height;  // 320
      ctx.imageSmoothingEnabled = false;

      const camX = clamp(this.car.x - 165, 0, COURSE_LEN - W + 240);

      // 1) 황혼 노지 하늘 & 원경 산그리메 패럴랙스
      const sky = ctx.createLinearGradient(0, 0, 0, 220);
      sky.addColorStop(0, '#18283d');
      sky.addColorStop(0.55, '#3b576e');
      sky.addColorStop(1, '#c9976b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      [
        { speed: 0.14, baseY: 146, amp: 28, col: '#243547' },
        { speed: 0.30, baseY: 175, amp: 20, col: '#1d2e26' }
      ].forEach((m, idx) => {
        ctx.fillStyle = m.col;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let sx = 0; sx <= W; sx += 12) {
          const wx = sx + camX * m.speed;
          const my = m.baseY + Math.sin(wx * 0.007 + idx * 2 + (this.courseSeed & 7)) * m.amp + Math.cos(wx * 0.018) * (m.amp * 0.45);
          ctx.lineTo(sx, my);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      });

      // 중경 침엽수림 패럴랙스
      for (let tx = 60; tx < COURSE_LEN + 300; tx += 96) {
        const sx = Math.round(tx - camX * 0.72);
        if (sx < -40 || sx > W + 40) continue;
        const treeBaseY = 198 + Math.sin(tx * 0.31) * 8;
        ctx.fillStyle = '#142419';
        ctx.fillRect(sx - 3, treeBaseY - 26, 6, 32);
        ctx.fillStyle = (tx % 192 === 0) ? '#2b4730' : '#1d3623';
        for (let tier = 0; tier < 3; tier++) {
          const tw = 22 - tier * 5;
          const ty = treeBaseY - 18 - tier * 13;
          ctx.beginPath();
          ctx.moveTo(sx, ty - 16);
          ctx.lineTo(sx - tw, ty + 4);
          ctx.lineTo(sx + tw, ty + 4);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(-Math.round(camX), 0);

      // 2) 협곡 출렁다리 아래 급류 & 여울 도강(ford) 수면 렌더링
      this.segments.forEach((seg) => {
        if (seg.x1 < camX - 40 || seg.x0 > camX + W + 40) return;
        if (seg.type === 'bridge') {
          ctx.fillStyle = '#154c66';
          ctx.fillRect(seg.x0 + 35, 254, seg.x1 - seg.x0 - 70, 70);
          for (let rx = seg.x0 + 42; rx < seg.x1 - 45; rx += 26) {
            const wave = Math.sin(this.time * 7 + rx * 0.1) * 6;
            ctx.fillStyle = '#247ba0';
            ctx.fillRect(rx + wave, 258 + (rx % 3) * 8, 16, 3);
            ctx.fillStyle = 'rgba(235, 250, 255, 0.7)';
            ctx.fillRect(rx - wave, 254, 12, 2);
          }
        }
      });

      // 구출 완료된 검정 뉴SM5는 갓길(배경 레이어)로 비켜서서 비상등 인사!
      if (this.sm5.rescued && camX + W > this.sm5.x - 160 && camX < this.sm5.x + 160) {
        this._drawBlackNewSM5(ctx);
      }

      // 3) 산악 지형 단면 폴리곤
      ctx.fillStyle = '#2b2118';
      ctx.beginPath();
      ctx.moveTo(camX, H);
      for (let wx = Math.floor(camX / 6) * 6; wx <= camX + W + 12; wx += 6) {
        ctx.lineTo(wx, this.getRawGroundY(wx));
      }
      ctx.lineTo(camX + W + 12, H);
      ctx.closePath();
      ctx.fill();

      // 표토 디테일 (자갈길 / 진흙 수렁 / 암반 / 여울 바닥)
      for (let wx = Math.floor(camX / 6) * 6; wx <= camX + W + 6; wx += 6) {
        if (this.getBridgeSeg(wx)) continue;
        const gy = Math.round(this.getRawGroundY(wx));
        const mf = this.getMudFactor(wx);
        const ff = this.getFordFactor(wx);
        const seg = this.getSegmentAt(wx);

        if (mf > 0.25) {
          ctx.fillStyle = '#3b2414';
          ctx.fillRect(wx, gy - 2, 7, 14);
          ctx.fillStyle = ((wx >> 3) + Math.floor(this.time * 4)) % 3 === 0 ? '#6e4e32' : '#4f321d';
          ctx.fillRect(wx, gy - 2, 7, 4);
        } else if (ff > 0.2) {
          ctx.fillStyle = '#5c6770';
          ctx.fillRect(wx, gy - 1, 7, 9);
        } else if (seg && (seg.type === 'rocks' || seg.type === 'summit')) {
          ctx.fillStyle = '#5c646b';
          ctx.fillRect(wx, gy - 2, 7, 10);
          ctx.fillStyle = '#868e96';
          ctx.fillRect(wx, gy - 2, 7, 3);
        } else {
          ctx.fillStyle = '#634b35';
          ctx.fillRect(wx, gy, 7, 9);
          ctx.fillStyle = '#496b36';
          ctx.fillRect(wx, gy - 3, 7, 4);
        }
      }

      // 여울 도강(ford) 반투명 물살 렌더링
      this.segments.forEach((seg) => {
        if (seg.type !== 'ford' || seg.x1 < camX - 20 || seg.x0 > camX + W + 20) return;
        ctx.fillStyle = 'rgba(36, 123, 160, 0.56)';
        ctx.fillRect(seg.x0 + 25, BASE_Y + 2, seg.x1 - seg.x0 - 50, 18);
        ctx.fillStyle = 'rgba(225, 248, 255, 0.72)';
        for (let rx = seg.x0 + 34; rx < seg.x1 - 38; rx += 28) {
          const shift = Math.sin(this.time * 6 + rx) * 6;
          ctx.fillRect(rx + shift, BASE_Y + 3, 14, 2);
        }
      });

      // 4) 통나무 장애물 & 암반 바위 장애물 & 출렁다리 렌더링
      this.logObstacles.forEach((lg) => {
        if (lg.x < camX - 30 || lg.x > camX + W + 30) return;
        const ly = Math.round(BASE_Y - lg.r * 0.55);
        ctx.fillStyle = '#3d2514';
        ctx.beginPath(); ctx.arc(lg.x, ly, lg.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cfa872';
        ctx.beginPath(); ctx.arc(lg.x + 2, ly - 1, lg.r * 0.62, 0, Math.PI * 2); ctx.fill();
      });

      this.rockObstacles.forEach((rk) => {
        if (rk.x < camX - 50 || rk.x > camX + W + 50) return;
        const gy = this.getRawGroundY(rk.x);
        ctx.fillStyle = '#495057';
        ctx.beginPath();
        ctx.moveTo(rk.x - rk.w, gy + 4);
        ctx.lineTo(rk.x - rk.w * 0.45, gy - rk.h);
        ctx.lineTo(rk.x + rk.w * 0.35, gy - rk.h * 0.88);
        ctx.lineTo(rk.x + rk.w, gy + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#868e96';
        ctx.fillRect(rk.x - rk.w * 0.4, gy - rk.h, rk.w * 0.7, 3);
      });

      this.segments.forEach((seg) => {
        if (seg.type !== 'bridge' || seg.x1 < camX - 40 || seg.x0 > camX + W + 40) return;
        const b0 = seg.x0 + 35;
        const b1 = seg.x1 - 35;
        ctx.fillStyle = '#4a321d';
        ctx.fillRect(b0 - 5, 162, 10, 68);
        ctx.fillRect(b1 - 5, 162, 10, 68);

        ctx.strokeStyle = '#cbb28c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b0, 166);
        for (let bx = b0 + 12; bx <= b1; bx += 18) {
          ctx.lineTo(bx, this.getSurfaceY(bx) - 24);
        }
        ctx.lineTo(b1, 166);
        ctx.stroke();

        for (let bx = b0 + 4; bx <= b1 - 12; bx += 14) {
          const py = Math.round(this.getSurfaceY(bx));
          if (((bx - b0) % 28) < 14) {
            ctx.strokeStyle = 'rgba(203, 178, 140, 0.65)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx + 5, py - 24); ctx.lineTo(bx + 5, py);
            ctx.stroke();
          }
          ctx.fillStyle = Math.floor((bx - b0) / 14) % 2 === 0 ? '#78502b' : '#5e3d1f';
          ctx.fillRect(bx, py - 2, 12, 6);
          ctx.fillStyle = '#9c6f44';
          ctx.fillRect(bx, py - 2, 12, 2);
        }
      });

      // 각 구간 초입 나무 표지판
      this.segments.forEach((seg) => {
        const sx = seg.x0 + 18;
        if (sx < camX - 90 || sx > camX + W + 90) return;
        const sy = Math.round(this.getRawGroundY(sx));
        ctx.fillStyle = '#4a321d';
        ctx.fillRect(sx - 2, sy - 34, 4, 34);
        ctx.fillStyle = seg.type === 'mud_sm5' ? '#ffe066' : '#e9d8a6';
        ctx.fillRect(sx - 52, sy - 48, 104, 16);
        ctx.strokeStyle = '#21180d';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(sx - 52, sy - 48, 104, 16);
        ctx.font = 'bold 9px "Pretendard", sans-serif';
        ctx.fillStyle = '#21180d';
        ctx.textAlign = 'center';
        const shortTag = seg.type === 'mud_sm5' ? '🚗 전방 검정 뉴SM5 조난!' : seg.name.replace(/^[^\s]+\s/, '').slice(0, 11);
        ctx.fillText(shortTag, sx, sy - 37);
      });

      // 피니시 결승 아치
      if (COURSE_LEN > camX - 80 && COURSE_LEN < camX + W + 100) {
        const fy = Math.round(this.getRawGroundY(COURSE_LEN));
        ctx.fillStyle = '#4a321d';
        ctx.fillRect(COURSE_LEN - 28, fy - 78, 6, 78);
        ctx.fillRect(COURSE_LEN + 22, fy - 78, 6, 78);
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(COURSE_LEN - 36, fy - 86, 72, 18);
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff9db';
        ctx.textAlign = 'center';
        ctx.fillText('🏁 3.0km 정상 완주!', COURSE_LEN, fy - 73);
      }

      // 5) 아직 진흙에 빠져 있는 [검정 뉴SM5]는 주행 트랙 레이어에 렌더링 (내 차가 뒤에서 직접 밀어줌!)
      if (!this.sm5.rescued && camX + W > this.sm5.x - 160 && camX < this.sm5.x + 160) {
        this._drawBlackNewSM5(ctx);
      }

      // 6) 멀티플레이 동반 주행 중인 친구 차량 실시간 렌더링!
      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        const peers = window.NojiMultiplayer.getPeerList();
        peers.forEach((pr) => {
          if (pr.offroad && pr.offroad.active) {
            this._drawVehicleSprite(ctx, {
              vehId: pr.offroad.vehId || 'jeep_xj',
              x: pr.offroad.x || START_X,
              y: pr.offroad.y || 195,
              pitch: pr.offroad.pitch || 0,
              wheelAngle: pr.offroad.wheelAngle || 0,
              frontComp: 0,
              rearComp: 0,
              mudCoat: 0.35,
              diffLockTimer: pr.offroad.diffLock ? 1 : 0
            }, pr.nick || '친구 캠퍼', true);
          }
        });
      }

      // 7) 내 오프로드 차량 렌더링
      this._drawVehicleSprite(ctx, this.car, null, false);

      // 8) 파티클 & 플로팅 메시지
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        ctx.fillStyle = pt.col;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.size), Math.ceil(pt.size));
      }

      ctx.font = 'bold 12px "Pretendard", sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floatingMsgs.length; i++) {
        const fm = this.floatingMsgs[i];
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillText(fm.text, fm.x + 1, fm.y + 1);
        ctx.fillStyle = fm.color;
        ctx.fillText(fm.text, fm.x, fm.y);
      }

      ctx.restore();
    }

    // ========================================================================
    // 🌟 실화 반영: 진흙탕에 빠진 검정색 [뉴SM5] & 트렁크 뒤에서 낑낑대며 같이 미는 차주!!
    // ========================================================================
    _drawBlackNewSM5(ctx) {
      const sm = this.sm5;
      const gy = this.getRawGroundY(sm.x) + sm.shoulderOffsetY;
      const blinkOn = Math.floor(this.time * 4.8) % 2 === 0;
      const wheelSpin = this.time * (sm.pushingNow ? 26 : 16);
      const rescued = sm.rescued;
      const pushPct = clamp(Math.round(((sm.x - sm.startX) / Math.max(1, sm.goalX - sm.startX)) * 100), 0, 100);

      ctx.save();
      ctx.translate(Math.round(sm.x), Math.round(gy));

      // 1) 검정색 르노삼성 [뉴SM5] (유려한 블랙 바디 + 크롬 윈도우 라인 + 날렵한 프로젝션 헤드램프 + LED 리어램프!)
      ctx.save();
      ctx.translate(0, rescued ? -7 : 3);
      ctx.rotate(rescued ? -0.02 : (sm.pushingNow ? 0.04 : 0.11));

      // 칠흑 유광 검정 세단 하부 바디 (#101216)
      ctx.fillStyle = '#101216';
      ctx.fillRect(-45, -16, 90, 14);
      // 뉴SM5 유광 벨트라인 반사 하이라이트 (#2b313b)
      ctx.fillStyle = '#2b313b';
      ctx.fillRect(-43, -16, 86, 3);

      // 뉴SM5 매끈한 루프라인 & 크롬 윈도우 몰딩
      ctx.fillStyle = '#16191f';
      ctx.beginPath();
      ctx.moveTo(-28, -16);
      ctx.lineTo(-15, -29);
      ctx.lineTo(15, -29);
      ctx.lineTo(29, -16);
      ctx.closePath();
      ctx.fill();

      // 크롬 윈도우 테두리 & 도어캐치 크롬 포인트!
      ctx.strokeStyle = '#ced4da';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-25, -17); ctx.lineTo(-14, -27); ctx.lineTo(14, -27); ctx.lineTo(26, -17);
      ctx.stroke();
      ctx.fillStyle = '#dee2e6';
      ctx.fillRect(-10, -13, 4, 1.5);
      ctx.fillRect(8, -13, 4, 1.5);
      ctx.fillRect(-43, -8, 86, 1.5); // 하단 크롬 몰딩

      // 선팅된 측면 유리창
      ctx.fillStyle = '#1e2938';
      ctx.beginPath();
      ctx.moveTo(-23, -17); ctx.lineTo(-13, -26); ctx.lineTo(-1, -26); ctx.lineTo(-1, -17);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, -17); ctx.lineTo(2, -26); ctx.lineTo(13, -26); ctx.lineTo(24, -17);
      ctx.closePath(); ctx.fill();

      // 뉴SM5 날렵한 프로젝션 헤드램프 & 후면 레드/클리어 면발광 테일램프 & 깜빡이는 비상등!
      ctx.fillStyle = '#e9ecef';
      ctx.fillRect(38, -15, 7, 4);
      ctx.fillStyle = '#e03131';
      ctx.fillRect(-45, -15, 6, 5);
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(-45, -12, 5, 2);
      if (blinkOn) {
        ctx.fillStyle = '#ff922b';
        ctx.fillRect(36, -15, 4, 4);
        ctx.fillRect(-45, -15, 4, 3);
        ctx.fillRect(16, -13, 3, 2);
      }

      // 앞바퀴 헛돌림 & 뒷바퀴 (뉴SM5 멀티스포크 실버 알로이 휠)
      [-27, 27].forEach((wx, idx) => {
        ctx.fillStyle = '#0b0c0e';
        ctx.beginPath(); ctx.arc(wx, -3, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#adb5bd';
        ctx.lineWidth = 1.5;
        const ang = (idx === 1 || sm.pushingNow) && !rescued ? wheelSpin : 0;
        ctx.beginPath();
        ctx.moveTo(wx + Math.cos(ang) * 5, -3 + Math.sin(ang) * 5);
        ctx.lineTo(wx - Math.cos(ang) * 5, -3 - Math.sin(ang) * 5);
        ctx.moveTo(wx - Math.sin(ang) * 5, -3 + Math.cos(ang) * 5);
        ctx.lineTo(wx + Math.sin(ang) * 5, -3 - Math.cos(ang) * 5);
        ctx.stroke();
      });

      // 검정 차체 하단에 진하게 튄 갈색 진흙 자국!
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(-38, -6, 78, 4);
      ctx.fillRect(14, -9, 18, 4);
      ctx.restore();

      // 진흙 수렁 둔덕 (구출 전에는 바퀴 하단이 파묻혀 있음)
      if (!rescued) {
        ctx.fillStyle = '#3b2414';
        ctx.beginPath();
        ctx.ellipse(2, 6, 52, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2) 뉴SM5 운전자 연출:
      //    - 내 차가 오기 전: 트렁크 바로 뒤(-52)에서 두 손으로 검정 뉴SM5 엉덩이를 죽어라 밀며 당황!
      //    - 내 차가 뒤에서 범퍼로 밀어줄 때: 차 옆(-20, -4)에서 같이 트렁크/필러를 밀며 으랏차차 응원!
      //    - 탈출 성공 후: 만세 부르며 환호!
      const driverX = rescued ? -56 : (sm.pushingNow ? -22 : -52);
      const driverY = rescued ? -6 - Math.abs(Math.sin(this.time * 9)) * 4 : 2;
      const lean = (!rescued && !sm.pushingNow) ? 0.25 : (sm.pushingNow ? 0.18 : 0);

      ctx.save();
      ctx.translate(driverX, Math.round(driverY));
      ctx.rotate(lean);
      // 바지 다리 (진흙 묻음)
      ctx.fillStyle = '#2b3035';
      ctx.fillRect(-5, -14, 4, 14);
      ctx.fillRect(1, -14, 4, 14);
      // 와이셔츠 상체
      ctx.fillStyle = '#e7f5ff';
      ctx.fillRect(-5, -29, 10, 15);
      ctx.fillStyle = '#343a40';
      ctx.fillRect(-4, -28, 8, 13);
      // 팔 동작 (구출 전엔 앞으로 뻗어 트렁크 밀기 / 구출 후엔 만세!)
      ctx.fillStyle = '#e7f5ff';
      if (rescued) {
        const wave = Math.sin(this.time * 14) * 3;
        ctx.fillRect(-9, -39 + wave, 3, 12);
        ctx.fillRect(6, -39 - wave, 3, 12);
      } else {
        ctx.fillRect(3, -27, 9, 4); // 트렁크 쪽으로 뻗어 미는 두 팔!
      }
      // 얼굴 & 땀방울(💦)
      ctx.fillStyle = '#ebbfa0';
      ctx.fillRect(-4, -37, 8, 8);
      ctx.fillStyle = '#181a1d';
      ctx.fillRect(-5, -40, 10, 4);
      if (!rescued) {
        const sw = (this.time * 12) % 6;
        ctx.fillStyle = '#74c0fc';
        ctx.fillRect(-8 - sw * 0.5, -36 + sw, 2, 3);
      }
      ctx.restore();

      // 3) 뒤에서 밀어내기 게이지 바 & 실화 감성 말풍선!
      if (!rescued && pushPct > 0) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
        ctx.fillRect(-44, -49, 88, 7);
        ctx.fillStyle = '#51cf66';
        ctx.fillRect(-43, -48, Math.round(86 * (pushPct / 100)), 5);
      }

      let bubble = '';
      if (rescued) {
        bubble = '“살았다아아!! 내 검정 뉴SM5 뒤에서 밀어줘서 진짜 고마워요!! 😭🙌”';
      } else if (sm.pushingNow) {
        bubble = `“오오오 밀린다 밀려!! 뒤에서 조금만 더 밀어줘요!! (${pushPct}%) 💪🔥”`;
      } else if (Math.floor(this.time * 0.65) % 2 === 0) {
        bubble = '“으아아악!! 내 검정 뉴SM5 진흙에 빠졌어!! 뒤에서 차로 좀 밀어줘!! 😭💦”';
      } else {
        bubble = '“앞바퀴만 헛돌고 안 빠져요!! 내 뒤 범퍼에 대고 쭉 밀어주세요!!”';
      }

      ctx.font = 'bold 10.5px "Pretendard", sans-serif';
      const bw = Math.min(325, bubble.length * 9.8 + 16);
      ctx.fillStyle = 'rgba(12, 16, 22, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -74, bw, 20, 7);
      ctx.fill();
      ctx.strokeStyle = rescued ? '#51cf66' : (sm.pushingNow ? '#ffa94d' : '#ffd43b');
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#fff9db';
      ctx.textAlign = 'center';
      ctx.fillText(bubble, 0, -60);

      ctx.font = 'bold 9.5px "Pretendard", sans-serif';
      ctx.fillStyle = '#f1f3f5';
      ctx.fillText('🚗 진흙에 빠진 검정 뉴SM5 (뒤에서 밀어서 구출!)', 0, -35);

      ctx.restore();
    }

    _drawVehicleSprite(ctx, c, peerLabel = null, isRemote = false) {
      const spec = VEH_SPECS[c.vehId] || VEH_SPECS.jeep_xj;
      const halfWB = spec.wheelBase * 0.5;

      ctx.save();
      ctx.translate(Math.round(c.x), Math.round(c.y));
      if (isRemote) ctx.globalAlpha = 0.82;

      ctx.save();
      ctx.rotate(c.pitch);

      const fWheelY = spec.clearance - (c.frontComp || 0);
      const rWheelY = spec.clearance - (c.rearComp || 0);

      ctx.strokeStyle = '#212529';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-halfWB + 6, 4); ctx.lineTo(-halfWB, rWheelY);
      ctx.moveTo(halfWB - 6, 4); ctx.lineTo(halfWB, fWheelY);
      ctx.stroke();

      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-halfWB + 2, 2); ctx.lineTo(-halfWB, rWheelY - 4);
      ctx.moveTo(halfWB - 2, 2); ctx.lineTo(halfWB, fWheelY - 4);
      ctx.stroke();

      if (c.vehId === 'unimog_u5023') {
        ctx.fillStyle = '#181b1f';
        ctx.fillRect(-44, -4, 86, 8);
        ctx.fillStyle = '#636c75';
        ctx.fillRect(-46, -38, 56, 34);
        ctx.strokeStyle = '#1c1f24';
        ctx.lineWidth = 2;
        ctx.strokeRect(-46, -38, 56, 34);
        ctx.fillStyle = '#20385c';
        ctx.fillRect(-42, -41, 46, 3);
        ctx.fillStyle = '#f2b84b';
        ctx.fillRect(-38, -30, 16, 10);
        ctx.fillRect(-14, -30, 14, 10);
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(-52, -32, 6, 18);
        ctx.fillStyle = '#384047';
        ctx.fillRect(12, -32, 20, 28);
        ctx.fillRect(30, -20, 16, 16);
        ctx.fillStyle = '#25354a';
        ctx.fillRect(16, -29, 13, 11);
        ctx.fillStyle = '#141618';
        ctx.fillRect(10, -44, 3, 24);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(44, -15, 4, 5);
      } else if (c.vehId === 'vw_t1') {
        ctx.fillStyle = '#bfa982';
        ctx.fillRect(-24, -35, 36, 8);
        ctx.fillStyle = '#f5efe1';
        ctx.fillRect(-26, -38, 40, 4);
        ctx.fillStyle = '#ded6c4';
        ctx.fillRect(-38, -27, 76, 14);
        ctx.fillStyle = '#25354a';
        [-33, -19, -5, 10, 24].forEach((wx) => ctx.fillRect(wx, -25, 10, 9));
        ctx.fillStyle = '#4c705e';
        ctx.fillRect(-38, -13, 76, 15);
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(-38, -14, 76, 2);
        ctx.fillRect(-41, -3, 6, 4);
        ctx.fillRect(36, -3, 6, 4);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(36, -10, 4, 5);
      } else if (c.vehId === 'defender_110') {
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(-38, -34, 56, 4);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(17, -36, 4, 5);
        ctx.fillStyle = '#ab925e';
        ctx.fillRect(-40, -30, 58, 16);
        ctx.fillRect(-40, -14, 82, 16);
        ctx.fillStyle = '#212529';
        ctx.fillRect(18, -15, 23, 3);
        ctx.fillRect(16, -36, 3, 22);
        ctx.fillRect(-45, -24, 5, 16);
        ctx.fillStyle = '#25354a';
        [-36, -20, -4].forEach((wx) => ctx.fillRect(wx, -27, 12, 10));
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(40, -10, 4, 5);
      } else {
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(-30, -31, 40, 3);
        ctx.fillStyle = '#46593f';
        ctx.fillRect(-26, -36, 18, 5);
        ctx.fillStyle = '#c92a2a';
        ctx.fillRect(-5, -37, 8, 6);
        ctx.fillStyle = '#46593f';
        ctx.beginPath();
        ctx.moveTo(-38, -13);
        ctx.lineTo(-34, -28);
        ctx.lineTo(12, -28);
        ctx.lineTo(20, -14);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-39, -14, 78, 15);
        ctx.fillStyle = '#1c1f24';
        ctx.fillRect(-39, -2, 78, 4);
        ctx.fillStyle = '#25354a';
        ctx.fillRect(-32, -25, 11, 9);
        ctx.fillRect(-18, -25, 11, 9);
        ctx.fillRect(-4, -25, 13, 9);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(36, -11, 4, 5);
        ctx.fillStyle = '#e03131';
        ctx.fillRect(-39, -12, 3, 7);
      }

      if ((c.mudCoat || 0) > 0.08) {
        ctx.fillStyle = `rgba(68, 42, 22, ${Math.min(0.85, c.mudCoat)})`;
        ctx.fillRect(-36, -3, 72, 5);
      }

      const drawSpinningTire = (wx, wy) => {
        ctx.save();
        ctx.translate(wx, wy);
        if ((c.diffLockTimer || 0) > 0) {
          ctx.strokeStyle = 'rgba(255, 212, 59, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, spec.wheelR + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(c.wheelAngle || 0);
        ctx.fillStyle = '#16181b';
        ctx.beginPath();
        ctx.arc(0, 0, spec.wheelR, 0, Math.PI * 2);
        ctx.fill();
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
          ctx.fillStyle = '#2b3036';
          ctx.fillRect(Math.cos(a) * (spec.wheelR - 2) - 1.5, Math.sin(a) * (spec.wheelR - 2) - 1.5, 3, 3);
        }
        ctx.fillStyle = c.vehId === 'vw_t1' ? '#f1f3f5' : (c.vehId === 'defender_110' ? '#ccb27e' : '#868e96');
        ctx.beginPath();
        ctx.arc(0, 0, spec.wheelR * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#181a1d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-spec.wheelR * 0.45, 0); ctx.lineTo(spec.wheelR * 0.45, 0);
        ctx.moveTo(0, -spec.wheelR * 0.45); ctx.lineTo(0, spec.wheelR * 0.45);
        ctx.stroke();
        ctx.restore();
      };

      drawSpinningTire(-halfWB, rWheelY);
      drawSpinningTire(halfWB, fWheelY);
      ctx.restore();

      if (peerLabel) {
        ctx.globalAlpha = 1;
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#74c0fc';
        ctx.textAlign = 'center';
        ctx.fillText(`👥 ${peerLabel}`, 0, -48);
      }

      ctx.restore();
    }
  }

  window.NojiOffroad = new NojiOffroadGame();
})();
