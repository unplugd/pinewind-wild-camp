// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - 2.5D Off-Road Overlanding Driving Mini-Game
// 구입한 차량(지프 XJ · 폭스바겐 T1 · 디펜더 110 · 유니모그 U5023) 실주행 물리 엔진!
// 코스: ⛰️오르막내리막 언덕 -> 🪵통나무 코스 -> 🌉계곡 출렁다리 -> 泥진흙탕(구형 삼성 SM5 조난!) -> 🏁정상 피니시
// ============================================================================
(function () {
  'use strict';

  const COURSE_LEN = 3320;
  const START_X = 110;

  const VEH_SPECS = {
    jeep_xj: {
      id: 'jeep_xj',
      shortName: '96 지프 체로키 XJ',
      accel: 255,
      maxSpeed: 265,
      mudGrip: 0.56,
      climbPower: 0.96,
      wheelR: 12,
      wheelBase: 54,
      clearance: 15,
      rewardMult: 1.0
    },
    vw_t1: {
      id: 'vw_t1',
      shortName: '67 폭스바겐 T1 캠퍼',
      accel: 235,
      maxSpeed: 248,
      mudGrip: 0.52,
      climbPower: 0.90,
      wheelR: 11,
      wheelBase: 52,
      clearance: 14,
      rewardMult: 1.2
    },
    defender_110: {
      id: 'defender_110',
      shortName: '디펜더 110 카멜트로피',
      accel: 305,
      maxSpeed: 298,
      mudGrip: 0.82,
      climbPower: 1.22,
      wheelR: 13.5,
      wheelBase: 58,
      clearance: 18,
      rewardMult: 1.35
    },
    unimog_u5023: {
      id: 'unimog_u5023',
      shortName: '벤츠 유니모그 U5023',
      accel: 355,
      maxSpeed: 320,
      mudGrip: 0.97,
      climbPower: 1.48,
      wheelR: 17,
      wheelBase: 64,
      clearance: 23,
      rewardMult: 1.6
    }
  };

  // 구간 2 통나무 장애물 배치 좌표
  const LOG_OBSTACLES = [
    { x: 815, r: 7.5 }, { x: 862, r: 8.5 }, { x: 912, r: 7.5 },
    { x: 978, r: 9.0 }, { x: 1024, r: 8.5 }, { x: 1072, r: 9.5 },
    { x: 1145, r: 8.0 }, { x: 1192, r: 9.5 }, { x: 1240, r: 8.5 },
    { x: 1305, r: 9.5 }, { x: 1352, r: 8.5 }, { x: 1396, r: 8.0 }
  ];

  // 구간 4 진흙탕 옆 구형 삼성 SM5(SM520) 조난 위치!
  const SM5_X = 2445;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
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

      this.particles = [];
      this.floatingMsgs = [];
      this.time = 0;
      this.elapsed = 0;
      this.sfxTimer = 0;
      this.sm5Rescued = false;
      this.towRopeTimer = 0;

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
        this.trigger4WDLockAndTow();
      });

      document.getElementById('btn-offroad-boost')?.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.audio?.init();
        this.trigger4WDLockAndTow();
      }, { passive: false });

      document.getElementById('btn-offroad-retry')?.addEventListener('click', () => {
        this.audio?.init();
        this.resetRun(this.car.vehId);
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
          else this.trigger4WDLockAndTow();
        } else if (e.code === 'KeyR' && !e.repeat) {
          e.preventDefault();
          this.resetRun(this.car.vehId);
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

    open(vehId) {
      if (!this.world) return;
      this.ui?.closeModal();
      const chosen = vehId || this.world.state.activeVehicle || 'jeep_xj';
      this.active = true;
      if (this.world.offroadState) this.world.offroadState.active = true;

      const overlay = document.getElementById('offroad-overlay');
      overlay?.classList.remove('hidden');

      this._renderVehicleSelector(chosen);
      this.resetRun(chosen);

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
            this.resetRun(vid);
          }
        });
      });
    }

    resetRun(vehId) {
      const spec = VEH_SPECS[vehId] || VEH_SPECS.jeep_xj;
      this.finished = false;
      this.elapsed = 0;
      this.sm5Rescued = false;
      this.towRopeTimer = 0;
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

      const resBanner = document.getElementById('offroad-result-banner');
      resBanner?.classList.add('hidden');
      this._updateStatusBar();
    }

    // ========================================================================
    // 지형 높이 함수 (언덕 -> 통나무 -> 계곡 출렁다리 -> 진흙탕 -> 바위 클라이밍)
    // ========================================================================
    getZoneInfo(x) {
      if (x < 750) return { id: 'hills', name: '⛰️ 제1구간: 급경사 자갈 고개 코스' };
      if (x < 1430) return { id: 'logs', name: '🪵 제2구간: 통나무 범퍼 장애물 코스' };
      if (x < 2080) return { id: 'bridge', name: '🌉 제3구간: 아찔한 협곡 출렁다리 코스' };
      if (x < 2840) return { id: 'mud', name: '泥 제4구간: 진흙탕 수렁 코스 (구형 SM5 조난 구간!)' };
      return { id: 'summit', name: '🏁 최종구간: 정상 바위 클라이밍 & 피니시!' };
    }

    getMudFactor(x) {
      if (x < 2120 || x > 2800) return 0;
      if (x < 2190) return (x - 2120) / 70;
      if (x > 2730) return (2800 - x) / 70;
      return 1.0;
    }

    isOnBridge(x) {
      return x >= 1470 && x <= 2030;
    }

    // 자연 지면 (출렁다리 아래 협곡 바닥 포함)
    getRawGroundY(x) {
      if (x < 200) return 226;

      // 1구간: 오르락내리락 자갈 고개 (200 ~ 750)
      if (x < 750) {
        const t = (x - 200) / 550;
        const env = Math.sin(t * Math.PI);
        const hill = -Math.sin(t * Math.PI * 3.0) * 44 * env - Math.sin(t * Math.PI * 7) * 8 * env;
        return 226 + hill;
      }

      // 2구간: 통나무 숲길 평지 + 잔굴곡 (750 ~ 1430)
      if (x < 1430) {
        return 226 + Math.sin((x - 750) * 0.025) * 3.5;
      }

      // 3구간: 계곡 협곡 & 출렁다리 (1430 ~ 2080)
      if (x < 1480) {
        return 226 - ((x - 1430) / 50) * 20; // 다리 진입 경사로 (226 -> 206)
      }
      if (x <= 2020) {
        return 296 + Math.sin(x * 0.05) * 4; // 협곡 아래 급류 바닥!
      }
      if (x < 2080) {
        return 206 + ((x - 2020) / 60) * 20; // 다리 진출 경사로 (206 -> 226)
      }

      // 4구간: 질척거리는 진흙탕 수렁 분지 (2080 ~ 2840)
      if (x < 2840) {
        const mf = this.getMudFactor(x);
        const rut = Math.sin(x * 0.055) * 4.2 * mf + Math.cos(x * 0.11) * 2.2 * mf;
        return 226 + mf * 14 + rut;
      }

      // 5구간: 정상 바위 오르막 클라이밍 & 피니시 고원 (2840 ~ 3500)
      if (x < 3230) {
        const t = (x - 2840) / 390;
        const climb = -Math.pow(t, 0.9) * 52 + Math.sin(t * Math.PI * 6) * 5 * (1 - t * 0.5);
        return 226 + climb;
      }
      return 174;
    }

    // 실제 타이어가 밟고 지나가는 유효 노면 높이 (통나무 볼록 아치 + 출렁다리 하중 처짐 반영!)
    getSurfaceY(x) {
      // 출렁다리 상판 처리
      if (x >= 1475 && x <= 2025) {
        const spanT = (x - 1475) / 550;
        const catenary = Math.sin(spanT * Math.PI) * 15;
        const carDist = Math.abs((this.car?.x || 0) - x);
        const liveSag = carDist < 120 ? (1 - carDist / 120) * 6.5 * Math.sin(spanT * Math.PI) : 0;
        const plankBump = Math.abs(Math.sin(x * 0.28)) * 1.4;
        return 206 + catenary + liveSag + plankBump;
      }

      let gy = this.getRawGroundY(x);

      // 통나무 코스 볼록 원통 충돌 엔벨로프
      if (x > 790 && x < 1420) {
        for (let i = 0; i < LOG_OBSTACLES.length; i++) {
          const lg = LOG_OBSTACLES[i];
          const dx = x - lg.x;
          const effR = lg.r + 5;
          if (Math.abs(dx) < effR) {
            const lift = Math.sqrt(effR * effR - dx * dx) * 0.92;
            gy = Math.min(gy, 226 - lift);
          }
        }
      }

      return gy;
    }

    trigger4WDLockAndTow() {
      if (!this.active || this.finished) return;
      const c = this.car;

      // 구형 삼성 SM5 조난 현장(SM5_X) 근처에서 누르면 견인 로프로 구난 응원 보너스 발동!!
      if (!this.sm5Rescued && Math.abs(c.x - SM5_X) < 235) {
        this.sm5Rescued = true;
        this.towRopeTimer = 2.4;
        this.world?.addGold(150);
        this.audio?.playSfx('hornTow');
        this.spawnMsg(SM5_X, 138, '🆘 구형 SM5 윈치 견인 구조 성공!! (+150G 사례금!)', '#ffe066');
      }

      if (c.diffLockCd <= 0) {
        c.diffLockTimer = 3.2;
        c.diffLockCd = 5.2;
        c.vx = Math.max(c.vx + 72, 145);
        this.audio?.playSfx('engineRev');
        this.spawnMsg(c.x, c.y - 46, '⚡ 4WD 디퍼렌셜 락 & 로우기어 가동!!', '#ffd43b');
      } else {
        this.audio?.playSfx('hornTow');
      }
    }

    spawnMsg(x, y, text, color) {
      this.floatingMsgs.push({ x, y, text, color: color || '#ffffff', life: 2.0 });
    }

    // ========================================================================
    // 실시간 오프로드 서스펜션 · 경사 토크 · 진흙 저항 물리 업데이트
    // ========================================================================
    update(dt) {
      this.time += dt;
      if (this.towRopeTimer > 0) this.towRopeTimer = Math.max(0, this.towRopeTimer - dt);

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
      const lockBoost = c.diffLockTimer > 0 ? 1.45 : 1.0;
      const mudSink = mud * (1.12 - spec.mudGrip) * (c.diffLockTimer > 0 ? 4 : 11);

      const gRearY = this.getSurfaceY(rearWX) + mudSink;
      const gFrontY = this.getSurfaceY(frontWX) + mudSink;

      const targetSlopePitch = Math.atan2(gFrontY - gRearY, Math.max(18, frontWX - rearWX));
      const targetCenterY = (gRearY + gFrontY) * 0.5 - spec.wheelR - spec.clearance;

      // 지면 접촉 및 코일 스프링 서스펜션 반발력
      if (c.y >= targetCenterY - 3) {
        c.grounded = true;
        const pen = c.y - targetCenterY;
        c.vy += (-pen * 68 - c.vy * 11.5) * dt;
        if (c.y > targetCenterY + 5) {
          c.y = targetCenterY + 5;
          if (c.vy > 0) c.vy *= 0.2;
        }

        // 노면 기울기 복원 토크 + 통나무/요철 충격 피칭
        const pitchErr = targetSlopePitch - c.pitch;
        c.angVel += (pitchErr * 34 - c.angVel * 7.5) * dt;

        c.frontComp = clamp((c.y + sinP * halfWB + spec.wheelR + spec.clearance - gFrontY) * 0.65, -5, 8);
        c.rearComp = clamp((c.y - sinP * halfWB + spec.wheelR + spec.clearance - gRearY) * 0.65, -5, 8);
      } else {
        c.grounded = false;
        c.vy += 430 * dt; // 중력
        c.angVel *= (1 - 1.5 * dt);
        c.frontComp *= 0.85;
        c.rearComp *= 0.85;
      }

      // 플레이어 가속 / 브레이크 / 차체 밸런스 제어
      const slopeGrade = Math.sin(targetSlopePitch); // 오르막일 때 음수(gFrontY < gRearY)
      if (c.grounded) {
        // 경사면 중력 가감속 (오르막일 때 뒤로 밀리는 힘!)
        c.vx += slopeGrade * (215 / spec.climbPower) * dt;
      }

      if (this.controls.gas) {
        const effMudGrip = clamp(spec.mudGrip + (c.diffLockTimer > 0 ? 0.38 : 0), 0.35, 1.0);
        const mudSpeedCap = mud > 0.2 ? spec.maxSpeed * (0.36 + effMudGrip * 0.64) : spec.maxSpeed;
        const driveForce = spec.accel * (mud > 0.2 ? (0.48 + effMudGrip * 0.62) : 1.0) * lockBoost;
        if (c.vx < mudSpeedCap) {
          c.vx += driveForce * dt;
        }
        if (c.grounded) c.angVel -= 0.9 * dt; // 급가속 시 프론트 살짝 들림(윌리 감성!)

        this.sfxTimer -= dt;
        if (this.sfxTimer <= 0) {
          this.sfxTimer = mud > 0.3 ? 0.16 : 0.24;
          this.audio?.playSfx(mud > 0.3 ? 'mudSplash' : 'engineRev');
        }

        // 흙먼지 / 진흙 물보라 파티클 방출!
        if (c.grounded && Math.random() < dt * (mud > 0.2 ? 42 : 22)) {
          this.particles.push({
            x: rearWX - 6,
            y: gRearY - 3,
            vx: -60 - Math.random() * 85,
            vy: -45 - Math.random() * (mud > 0.2 ? 95 : 55),
            size: mud > 0.2 ? (3 + Math.random() * 3.5) : (2 + Math.random() * 2.5),
            col: mud > 0.2 ? '#4a321f' : (this.isOnBridge(c.x) ? '#8c6239' : '#8d7b65'),
            life: 0.45 + Math.random() * 0.35
          });
        }
      } else if (this.controls.brake) {
        if (c.vx > 15) {
          c.vx -= 340 * dt;
          if (c.grounded) c.angVel += 0.8 * dt; // 브레이크 노즈다이브!
        } else {
          c.vx = Math.max(-110, c.vx - 165 * dt);
        }
      } else {
        // 자연 감속
        c.vx *= (1 - 1.35 * dt);
      }

      // 진흙탕 점성 저항 & 차체 하부 진흙 묻음 연출
      if (mud > 0.05 && c.grounded) {
        const bogDrag = mud * (1.15 - spec.mudGrip) * (c.diffLockTimer > 0 ? 0.45 : 2.35);
        c.vx *= Math.max(0.2, 1 - bogDrag * dt);
        c.mudCoat = Math.min(1, c.mudCoat + dt * 0.35 * Math.abs(c.vx) * 0.02);
      }

      // 공중/지상 차체 피칭 수동 밸런스 조작
      if (this.controls.leanUp) c.angVel += 3.6 * dt;
      if (this.controls.leanDown) c.angVel -= 3.6 * dt;

      c.x = Math.max(60, c.x + c.vx * dt);
      c.y += c.vy * dt;
      c.pitch += c.angVel * dt;
      c.wheelAngle += (c.vx * dt) / Math.max(8, spec.wheelR) * (mud > 0.3 && this.controls.gas ? 1.85 : 1.0);

      // 전복(뒤집힘) 발생 시 윈치 자동 구난 복원!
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

      // 피니시 결승선 통과!!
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

      const timeBonus = this.elapsed < 32 ? 140 : (this.elapsed < 48 ? 80 : 30);
      const goldEarned = Math.round((240 + timeBonus) * spec.rewardMult);
      const gemsEarned = this.elapsed < 38 ? 20 : 12;

      if (this.world) {
        this.world.addGold(goldEarned);
        this.world.addGems(gemsEarned);
        this.world.gainXp(32);
        this.world.state.stats.serenity = Math.min(100, this.world.state.stats.serenity + 25);
        this.world.addJournal(`[오프로드 험로 챌린지 완주!] ${spec.shortName}로 진흙탕(구형 SM5 조난지)과 통나무·출렁다리를 ${this.elapsed.toFixed(1)}초 만에 주파했다! (+${goldEarned}G · +${gemsEarned}💎)`);
        this.world.save();
      }

      this.audio?.playSfx('discover');
      const resBanner = document.getElementById('offroad-result-banner');
      const resText = document.getElementById('offroad-result-text');
      if (resBanner && resText) {
        const sm5Note = this.sm5Rescued ? ' · 🆘구형 SM5 견인 완료(+150G 기지급!)' : '';
        resText.innerHTML = `🏆 <strong>[${spec.shortName}] 험로 완주 성공!!</strong> (${this.elapsed.toFixed(1)}초) — 보상: <strong>🪙 +${goldEarned}G · 💎 +${gemsEarned}</strong>${sm5Note}`;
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
        timerEl.textContent = `⏱️ ${this.elapsed.toFixed(1)}s · ${kmh} km/h · 진행 ${pct}%`;
      }

      const boostBtn = document.getElementById('btn-offroad-boost');
      if (boostBtn) {
        const nearSm5 = !this.sm5Rescued && Math.abs(this.car.x - SM5_X) < 235;
        if (nearSm5) {
          boostBtn.textContent = '🆘 SM5 견인+4WD락 [Space]';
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
    // 디아블로·픽셀 감성 2.5D 패럴랙스 오프로드 코스 & 구형 삼성 SM5 & 차량 렌더링!
    // ========================================================================
    render() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      const W = this.canvas.width;   // 640
      const H = this.canvas.height;  // 320
      ctx.imageSmoothingEnabled = false;

      const camX = clamp(this.car.x - 175, 0, COURSE_LEN - W + 220);

      // 1) 황혼/가을 노지 하늘 그라데이션 & 원경 백두대간 산그리메 패럴랙스
      const sky = ctx.createLinearGradient(0, 0, 0, 220);
      sky.addColorStop(0, '#1c2d42');
      sky.addColorStop(0.55, '#415d73');
      sky.addColorStop(1, '#c9976b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 원경 산맥 2겹 패럴랙스
      [
        { speed: 0.15, baseY: 148, amp: 28, col: '#26384a' },
        { speed: 0.32, baseY: 176, amp: 20, col: '#1f3028' }
      ].forEach((m, idx) => {
        ctx.fillStyle = m.col;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let sx = 0; sx <= W; sx += 12) {
          const wx = sx + camX * m.speed;
          const my = m.baseY + Math.sin(wx * 0.008 + idx * 2) * m.amp + Math.cos(wx * 0.019) * (m.amp * 0.45);
          ctx.lineTo(sx, my);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      });

      // 중경 침엽수림 나무 실루엣
      for (let tx = 60; tx < COURSE_LEN + 300; tx += 92) {
        if (tx > 1470 && tx < 2030) continue; // 협곡 구간 제외
        const sx = Math.round(tx - camX * 0.72);
        if (sx < -40 || sx > W + 40) continue;
        const treeBaseY = 198 + Math.sin(tx * 0.3) * 8;
        ctx.fillStyle = '#142419';
        ctx.fillRect(sx - 3, treeBaseY - 26, 6, 32);
        ctx.fillStyle = (tx % 184 === 0) ? '#2b4730' : '#1d3623';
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

      // 2) 제3구간 계곡 협곡 아래 에메랄드 급류 & 폭포 물보라
      if (camX + W > 1450 && camX < 2060) {
        ctx.fillStyle = '#154c66';
        ctx.fillRect(1475, 254, 550, 70);
        ctx.fillStyle = '#247ba0';
        for (let rx = 1480; rx < 2020; rx += 26) {
          const wave = Math.sin(this.time * 7 + rx * 0.1) * 6;
          ctx.fillRect(rx + wave, 258 + (rx % 3) * 8, 16, 3);
          ctx.fillStyle = 'rgba(235, 250, 255, 0.7)';
          ctx.fillRect(rx - wave, 254, 12, 2);
          ctx.fillStyle = '#247ba0';
        }
      }

      // 3) 🌟 제4구간 특별 연출: 진흙탕 옆에 깊숙이 빠져버린 [구형 삼성 SM5 (SM520)] & 당황하는 운전자!!
      if (camX + W > SM5_X - 240 && camX < SM5_X + 260) {
        this._drawStuckSamsungSM5(ctx, SM5_X, 224);
      }

      // 4) 기본 산악 흙·바위 단면 지형 폴리곤
      ctx.fillStyle = '#2b2118';
      ctx.beginPath();
      ctx.moveTo(camX, H);
      for (let wx = Math.floor(camX / 6) * 6; wx <= camX + W + 12; wx += 6) {
        ctx.lineTo(wx, this.getRawGroundY(wx));
      }
      ctx.lineTo(camX + W + 12, H);
      ctx.closePath();
      ctx.fill();

      // 지형 상단 표토 레이어 (자갈길 / 잔디 / 진흙 수렁 / 바위산 구분!)
      for (let wx = Math.floor(camX / 6) * 6; wx <= camX + W + 6; wx += 6) {
        if (wx >= 1480 && wx <= 2020) continue; // 협곡 구간 생략
        const gy = Math.round(this.getRawGroundY(wx));
        const mf = this.getMudFactor(wx);
        if (mf > 0.25) {
          // 찐득찐득한 진흙 수렁 표면 & 물웅덩이 광택
          ctx.fillStyle = '#3b2414';
          ctx.fillRect(wx, gy - 2, 7, 14);
          ctx.fillStyle = ((wx >> 3) + Math.floor(this.time * 4)) % 3 === 0 ? '#6e4e32' : '#4f321d';
          ctx.fillRect(wx, gy - 2, 7, 4);
        } else if (wx >= 2840) {
          // 암벽 바위 질감
          ctx.fillStyle = '#5c646b';
          ctx.fillRect(wx, gy - 2, 7, 10);
          ctx.fillStyle = '#868e96';
          ctx.fillRect(wx, gy - 2, 7, 3);
        } else {
          // 흙길 & 풀숲 가장자리
          ctx.fillStyle = '#634b35';
          ctx.fillRect(wx, gy, 7, 9);
          ctx.fillStyle = '#496b36';
          ctx.fillRect(wx, gy - 3, 7, 4);
        }
      }

      // 5) 제2구간 통나무 범퍼 장애물 렌더링
      LOG_OBSTACLES.forEach((lg) => {
        if (lg.x < camX - 30 || lg.x > camX + W + 30) return;
        const ly = Math.round(226 - lg.r * 0.55);
        ctx.fillStyle = '#3d2514';
        ctx.beginPath();
        ctx.arc(lg.x, ly, lg.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cfa872'; // 나무 나이테 단면!
        ctx.beginPath();
        ctx.arc(lg.x + 2, ly - 1, lg.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6e4726';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // 6) 제3구간 계곡 출렁 통나무 다리(Suspension Bridge) 렌더링!
      if (camX + W > 1450 && camX < 2060) {
        // 양쪽 교각 기둥
        ctx.fillStyle = '#4a321d';
        ctx.fillRect(1472, 162, 10, 68);
        ctx.fillRect(2020, 162, 10, 68);

        // 현수교 메인 로프 케이블
        ctx.strokeStyle = '#cbb28c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(1477, 166);
        for (let bx = 1480; bx <= 2025; bx += 18) {
          ctx.lineTo(bx, this.getSurfaceY(bx) - 24);
        }
        ctx.lineTo(2025, 166);
        ctx.stroke();

        // 수직 행어 로프 & 개별 출렁이는 나무 판자들!
        for (let bx = 1480; bx <= 2020; bx += 14) {
          const py = Math.round(this.getSurfaceY(bx));
          if (bx % 28 === 0) {
            ctx.strokeStyle = 'rgba(203, 178, 140, 0.65)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx + 5, py - 24);
            ctx.lineTo(bx + 5, py);
            ctx.stroke();
          }
          ctx.fillStyle = (bx / 14) % 2 === 0 ? '#78502b' : '#5e3d1f';
          ctx.fillRect(bx, py - 2, 12, 6);
          ctx.fillStyle = '#9c6f44';
          ctx.fillRect(bx, py - 2, 12, 2);
        }
      }

      // 7) 구간 안내 나무 이정표 & 정상 피니시 결승 아치!
      const signs = [
        { x: 215, label: '⛰️ 급경사 언덕' },
        { x: 775, label: '🪵 통나무 코스' },
        { x: 1452, label: '🌉 출렁다리 주의' },
        { x: 2105, label: '泥 진흙수렁 (일반승용차 진입금지!)' },
        { x: 2850, label: '🧗 바위 클라이밍' }
      ];
      signs.forEach((sg) => {
        if (sg.x < camX - 80 || sg.x > camX + W + 80) return;
        const sy = Math.round(this.getRawGroundY(sg.x));
        ctx.fillStyle = '#4a321d';
        ctx.fillRect(sg.x - 2, sy - 34, 4, 34);
        ctx.fillStyle = '#e9d8a6';
        ctx.fillRect(sg.x - 46, sy - 48, 92, 16);
        ctx.strokeStyle = '#3d2817';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sg.x - 46, sy - 48, 92, 16);
        ctx.font = 'bold 9.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#21180d';
        ctx.textAlign = 'center';
        ctx.fillText(sg.label, sg.x, sy - 37);
      });

      // 피니시 결승선 아치
      if (COURSE_LEN > camX - 80 && COURSE_LEN < camX + W + 100) {
        const fy = Math.round(this.getRawGroundY(COURSE_LEN));
        ctx.fillStyle = '#4a321d';
        ctx.fillRect(COURSE_LEN - 28, fy - 78, 6, 78);
        ctx.fillRect(COURSE_LEN + 22, fy - 78, 6, 78);
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(COURSE_LEN - 34, fy - 86, 68, 18);
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff9db';
        ctx.textAlign = 'center';
        ctx.fillText('🏁 FINISH 노지 정상', COURSE_LEN, fy - 73);
      }

      // 견인 로프 연출 (구형 SM5 구조 시!)
      if (this.towRopeTimer > 0) {
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(this.car.x - 22, this.car.y + 4);
        ctx.quadraticCurveTo((this.car.x + SM5_X) * 0.5, 226, SM5_X - 18, 220);
        ctx.stroke();
      }

      // 8) 플레이어의 구입 오프로드 차량 실주행 렌더링!
      this._drawDrivingVehicle(ctx);

      // 9) 진흙 물보라 & 흙먼지 파티클
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        ctx.fillStyle = pt.col;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.size), Math.ceil(pt.size));
      }

      // 플로팅 알림 텍스트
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
    // 🌟 진흙탕 코스 명장면: 진흙에 푹 빠져 오도 가도 못하는 [구형 삼성 SM5 (SM520)] & 당황하는 운전자!
    // ========================================================================
    _drawStuckSamsungSM5(ctx, x, baseY) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(baseY));

      const blinkOn = Math.floor(this.time * 4.5) % 2 === 0;
      const wheelSpin = this.time * 18;
      const rescued = this.sm5Rescued;

      // 1) 진흙 웅덩이에 앞코가 박혀 기울어진 1세대 구형 르노삼성 SM5 (SM520 샴페인 실버 세단!)
      ctx.save();
      ctx.translate(0, rescued ? -5 : 4);
      ctx.rotate(rescued ? -0.02 : 0.14); // 앞범퍼가 진흙 수렁에 처박힌 각도!

      // 구형 SM5 특유의 길고 매끈한 90년대 후반 정통 3박스 세단 실루엣 (실버/샴페인 메탈릭)
      ctx.fillStyle = '#adb5bd';
      ctx.fillRect(-44, -15, 88, 13); // 하부 도어/트렁크/보닛 라인
      ctx.fillStyle = '#dee2e6';
      ctx.fillRect(-42, -16, 84, 4);  // 벨트라인 하이라이트

      // 루프 & A/B/C 필러 세단 그린하우스
      ctx.fillStyle = '#ced4da';
      ctx.beginPath();
      ctx.moveTo(-26, -16);
      ctx.lineTo(-15, -28);
      ctx.lineTo(14, -28);
      ctx.lineTo(27, -16);
      ctx.closePath();
      ctx.fill();

      // 측면 앞/뒤 유리창 (진한 틴팅)
      ctx.fillStyle = '#212d3b';
      ctx.beginPath();
      ctx.moveTo(-22, -17); ctx.lineTo(-13, -26); ctx.lineTo(-1, -26); ctx.lineTo(-1, -17);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, -17); ctx.lineTo(2, -26); ctx.lineTo(13, -26); ctx.lineTo(23, -17);
      ctx.closePath();
      ctx.fill();

      // 구형 SM5 상징 디테일: 크롬 몰딩, 눈물형 멀티리플렉터 헤드램프, 후면 일자형 적색 리어램프, SM520 엠블럼!
      ctx.fillStyle = '#495057';
      ctx.fillRect(-43, -9, 86, 2); // 클래식 사이드 크롬 가니쉬!
      // 전면 헤드라이트 & 깜빡이는 주황색 비상등(하저드 램프)!
      ctx.fillStyle = '#fff9db';
      ctx.fillRect(39, -14, 5, 4);
      if (blinkOn) {
        ctx.fillStyle = '#ff922b';
        ctx.fillRect(36, -14, 4, 4);  // 앞 비상등 깜빡!
        ctx.fillRect(-44, -14, 4, 4); // 뒤 비상등 깜빡!
        ctx.fillRect(14, -12, 3, 2);  // 휀더 사이드 리피터 깜빡!
      }
      ctx.fillStyle = '#c92a2a';
      ctx.fillRect(-44, -11, 4, 3); // 구형 SM5 리어 테일램프

      // 헛돌며 진흙을 튕겨내는 앞바퀴(전륜구동 FF!) & 반쯤 파묻힌 뒷바퀴
      [-26, 26].forEach((wx, idx) => {
        ctx.fillStyle = '#181a1d';
        ctx.beginPath();
        ctx.arc(wx, -3, 8.5, 0, Math.PI * 2);
        ctx.fill();
        // 구형 SM5 순정 다발 알루미늄 휠 캡 회전!
        ctx.strokeStyle = '#ced4da';
        ctx.lineWidth = 1.5;
        const ang = idx === 1 && !rescued ? wheelSpin : 0;
        ctx.beginPath();
        ctx.moveTo(wx + Math.cos(ang) * 5, -3 + Math.sin(ang) * 5);
        ctx.lineTo(wx - Math.cos(ang) * 5, -3 - Math.sin(ang) * 5);
        ctx.moveTo(wx - Math.sin(ang) * 5, -3 + Math.cos(ang) * 5);
        ctx.lineTo(wx + Math.sin(ang) * 5, -3 - Math.cos(ang) * 5);
        ctx.stroke();
      });

      // 차체 하단에 잔뜩 튀어 묻은 진흙 얼룩!
      ctx.fillStyle = '#4a2f1b';
      ctx.fillRect(-36, -6, 76, 5);
      ctx.fillRect(16, -9, 18, 4);

      // 보닛 위 과열 수증기 모락모락 연출!
      if (!rescued) {
        const steamY = (this.time * 18) % 16;
        ctx.fillStyle = `rgba(240, 244, 248, ${0.65 - steamY / 24})`;
        ctx.beginPath();
        ctx.arc(34, -20 - steamY, 4 + steamY * 0.25, 0, Math.PI * 2);
        ctx.fill();

        // 헛도는 앞바퀴에서 뒤로 튀는 진흙 파편!
        for (let m = 0; m < 4; m++) {
          const mp = ((this.time * 9 + m * 0.25) % 1);
          ctx.fillStyle = '#3b2414';
          ctx.fillRect(22 - mp * 24, -4 - Math.sin(mp * Math.PI) * 12, 3, 3);
        }
      }
      ctx.restore();

      // 차체 아래쪽을 덮고 있는 깊고 질척한 진흙 둔덕(파묻힘 강조!)
      ctx.fillStyle = '#3b2414';
      ctx.beginPath();
      ctx.ellipse(4, 9, 54, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#54351e';
      ctx.fillRect(-40, 4, 84, 4);

      // 2) 차 옆 진흙탕에 발이 빠진 채 두 팔을 흔들며 패닉에 빠진 구형 SM5 운전자!
      const ux = -62;
      const uy = 4;
      const panicJump = rescued ? Math.abs(Math.sin(this.time * 8)) * 3 : Math.abs(Math.sin(this.time * 16)) * 2.5;
      const armWave = Math.sin(this.time * (rescued ? 10 : 22)) * 5;

      ctx.save();
      ctx.translate(ux, uy - Math.round(panicJump));
      // 진흙에 반쯤 잠긴 정장 바지 다리
      ctx.fillStyle = '#2b3035';
      ctx.fillRect(-5, -14, 4, 14);
      ctx.fillRect(1, -14, 4, 14);
      // 하늘색/흰색 와이셔츠 + 정장 조끼 아저씨 상체
      ctx.fillStyle = '#e7f5ff';
      ctx.fillRect(-6, -30, 12, 16);
      ctx.fillStyle = '#343a40';
      ctx.fillRect(-5, -29, 4, 14);
      ctx.fillRect(1, -29, 4, 14);
      ctx.fillStyle = '#c92a2a';
      ctx.fillRect(-1, -28, 2, 10); // 빨간 넥타이!

      // 양팔 번쩍 들고 허우적거리는 패닉 모션!
      ctx.fillStyle = '#e7f5ff';
      ctx.fillRect(-10, -38 + armWave * 0.5, 4, 12);
      ctx.fillRect(6, -38 - armWave * 0.5, 4, 12);
      ctx.fillStyle = '#ebbfa0';
      ctx.fillRect(-10, -40 + armWave * 0.5, 3, 3);
      ctx.fillRect(7, -40 - armWave * 0.5, 3, 3);

      // 얼굴 & 안경 & 땀방울 삐질삐질(💦)!
      ctx.fillStyle = '#ebbfa0';
      ctx.fillRect(-4, -39, 8, 9);
      ctx.fillStyle = '#181a1d';
      ctx.fillRect(-5, -42, 10, 4); // 가르마 머리
      ctx.fillRect(-3, -36, 3, 2);  // 안경테 좌
      ctx.fillRect(1, -36, 3, 2);   // 안경테 우

      if (!rescued) {
        const sweatOff = (this.time * 12) % 6;
        ctx.fillStyle = '#74c0fc';
        ctx.fillRect(-8 - sweatOff * 0.5, -38 + sweatOff, 2, 3);
        ctx.fillRect(7 + sweatOff * 0.5, -37 + sweatOff, 2, 3);
      }
      ctx.restore();

      // 3) 구형 SM5 차주 리얼 당황 말풍선 & 차량 라벨!
      let bubble = '';
      const distCar = this.car.x - x;
      if (rescued) {
        bubble = '“우와아!! 4륜구동 구세주님 덕분에 살았습니다!! 감사합니다!! 😭🙏”';
      } else if (distCar > 35) {
        bubble = '“우와악!! 저 오프로드 차는 이 진흙탕을 그냥 뚫고 가네?! 부럽다!! 😱💦”';
      } else if (Math.floor(this.time * 0.6) % 2 === 0) {
        bubble = '“으아아악!! 내 구형 SM5 진흙에 완전히 빠졌어!! 앞바퀴만 헛돌아요!! 😭💦”';
      } else {
        bubble = '“내비가 지름길이랬는데!! 렉카도 못 들어온대요!! [Space]로 좀 끌어주세요!!”';
      }

      ctx.font = 'bold 10.5px "Pretendard", sans-serif';
      const bw = Math.min(315, bubble.length * 9.8 + 16);
      ctx.fillStyle = 'rgba(12, 16, 22, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-24 - bw / 2, -68, bw, 20, 7);
      ctx.fill();
      ctx.strokeStyle = rescued ? '#51cf66' : '#ffd43b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#fff9db';
      ctx.textAlign = 'center';
      ctx.fillText(bubble, -24, -54);

      ctx.font = 'bold 9.5px "Pretendard", sans-serif';
      ctx.fillStyle = '#dee2e6';
      ctx.fillText('🚗 조난당한 구형 삼성 SM520 (2WD 승용)', 6, -34);

      ctx.restore();
    }

    // ========================================================================
    // 구입한 4종 오프로드 드림카 주행 스프라이트 (독립 서스펜션 휠 트래블 + 회전 타이어!)
    // ========================================================================
    _drawDrivingVehicle(ctx) {
      const c = this.car;
      const spec = VEH_SPECS[c.vehId] || VEH_SPECS.jeep_xj;
      const halfWB = spec.wheelBase * 0.5;

      ctx.save();
      ctx.translate(Math.round(c.x), Math.round(c.y));
      ctx.rotate(c.pitch);

      // 하부 액슬 & 코일 스프링 서스펜션 암
      const fWheelY = spec.clearance - c.frontComp;
      const rWheelY = spec.clearance - c.rearComp;

      ctx.strokeStyle = '#212529';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-halfWB + 6, 4); ctx.lineTo(-halfWB, rWheelY);
      ctx.moveTo(halfWB - 6, 4); ctx.lineTo(halfWB, fWheelY);
      ctx.stroke();

      // 붉은 오프로드 폭스/빌슈타인 코일오버 쇼바 디테일!
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-halfWB + 2, 2); ctx.lineTo(-halfWB, rWheelY - 4);
      ctx.moveTo(halfWB - 2, 2); ctx.lineTo(halfWB, fWheelY - 4);
      ctx.stroke();

      // 차종별 정밀 측면 2.5D 픽셀 바디
      if (c.vehId === 'unimog_u5023') {
        // 메르세데스-벤츠 유니모그 U5023 모터홈
        ctx.fillStyle = '#181b1f';
        ctx.fillRect(-44, -4, 86, 8); // 포털 액슬 고상 섀시
        // 후방 아머드 거주 쉘 + 솔라패널 + 아틱 이중창
        ctx.fillStyle = '#636c75';
        ctx.fillRect(-46, -38, 56, 34);
        ctx.strokeStyle = '#1c1f24';
        ctx.lineWidth = 2;
        ctx.strokeRect(-46, -38, 56, 34);
        ctx.fillStyle = '#20385c';
        ctx.fillRect(-42, -41, 46, 3); // 루프 솔라패널
        ctx.fillStyle = '#f2b84b';
        ctx.fillRect(-38, -30, 16, 10);
        ctx.fillRect(-14, -30, 14, 10);
        // 후면 스페어 타이어
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(-52, -32, 6, 18);
        // 전방 건메탈 고기동 캡 + 스노클 + 불바
        ctx.fillStyle = '#384047';
        ctx.fillRect(12, -32, 20, 28);
        ctx.fillRect(30, -20, 16, 16);
        ctx.fillStyle = '#25354a';
        ctx.fillRect(16, -29, 13, 11);
        ctx.fillStyle = '#141618';
        ctx.fillRect(10, -44, 3, 24); // 도강 하이 스노클!
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(44, -15, 4, 5);
      } else if (c.vehId === 'vw_t1') {
        // 1967 폭스바겐 T1 웨스트팔리아 투톤 캠퍼밴
        // 팝업 웨스트팔리아 루프 텐트
        ctx.fillStyle = '#bfa982';
        ctx.fillRect(-24, -35, 36, 8);
        ctx.fillStyle = '#f5efe1';
        ctx.fillRect(-26, -38, 40, 4);
        // 상단 크림 아이보리 캐빈 & 4연장 캠퍼창
        ctx.fillStyle = '#ded6c4';
        ctx.fillRect(-38, -27, 76, 14);
        ctx.fillStyle = '#25354a';
        [-33, -19, -5, 10, 24].forEach((wx) => ctx.fillRect(wx, -25, 10, 9));
        // 하단 세이지 그린 클래식 바디 & 크롬 몰딩 & 아이보리 범퍼
        ctx.fillStyle = '#4c705e';
        ctx.fillRect(-38, -13, 76, 15);
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(-38, -14, 76, 2);
        ctx.fillRect(-41, -3, 6, 4);
        ctx.fillRect(36, -3, 6, 4);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(36, -10, 4, 5);
      } else if (c.vehId === 'defender_110') {
        // 랜드로버 디펜더 110 카멜트로피 사파리
        // 풀 스틸 루프랙 & 랠리 서치라이트
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(-38, -34, 56, 4);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(17, -36, 4, 5);
        // 사파리 샌드 각진 바디 + 블랙 체크플레이트 보닛 + 스노클
        ctx.fillStyle = '#ab925e';
        ctx.fillRect(-40, -30, 58, 16);
        ctx.fillRect(-40, -14, 82, 16);
        ctx.fillStyle = '#212529';
        ctx.fillRect(18, -15, 23, 3); // 체크플레이트 보닛 상판
        ctx.fillRect(16, -36, 3, 22); // 도강 스노클
        ctx.fillRect(-45, -24, 5, 16); // 후면 스페어타이어
        ctx.fillStyle = '#25354a';
        [-36, -20, -4].forEach((wx) => ctx.fillRect(wx, -27, 12, 10));
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(40, -10, 4, 5);
      } else {
        // 기본 1996 지프 체로키 XJ 4x4 오버랜더
        // 루프 바스켓 + 펠리칸 박스 + 제리캔
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(-30, -31, 40, 3);
        ctx.fillStyle = '#46593f';
        ctx.fillRect(-26, -36, 18, 5);
        ctx.fillStyle = '#c92a2a';
        ctx.fillRect(-5, -37, 8, 6);
        // 포레스트 올리브 XJ 각진 캐빈 & 3분할 측면 유리창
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
        ctx.fillRect(-39, -2, 78, 4); // 하단 로커 가드 & 오버펜더
        ctx.fillStyle = '#25354a';
        ctx.fillRect(-32, -25, 11, 9);
        ctx.fillRect(-18, -25, 11, 9);
        ctx.fillRect(-4, -25, 13, 9);
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(36, -11, 4, 5);
        ctx.fillStyle = '#e03131';
        ctx.fillRect(-39, -12, 3, 7);
      }

      // 진흙탕 통과 시 차체 하단에 리얼하게 묻는 진흙 레이어!
      if (c.mudCoat > 0.08) {
        ctx.fillStyle = `rgba(68, 42, 22, ${Math.min(0.85, c.mudCoat)})`;
        ctx.fillRect(-36, -3, 72, 5);
      }

      // 4WD 디퍼렌셜 락 가동 시 휠 오라 이펙트
      const drawSpinningTire = (wx, wy) => {
        ctx.save();
        ctx.translate(wx, wy);
        if (c.diffLockTimer > 0) {
          ctx.strokeStyle = 'rgba(255, 212, 59, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, spec.wheelR + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(c.wheelAngle);
        // 머드 타이어 러그 트레드
        ctx.fillStyle = '#16181b';
        ctx.beginPath();
        ctx.arc(0, 0, spec.wheelR, 0, Math.PI * 2);
        ctx.fill();
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
          ctx.fillStyle = '#2b3036';
          ctx.fillRect(Math.cos(a) * (spec.wheelR - 2) - 1.5, Math.sin(a) * (spec.wheelR - 2) - 1.5, 3, 3);
        }
        // 휠 림 스포크 회전 시각화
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
    }
  }

  window.NojiOffroad = new NojiOffroadGame();
})();
