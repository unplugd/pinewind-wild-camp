// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - 2.5D Quarter-View Atmospheric Renderer
// ============================================================================
(function () {
  'use strict';

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerpColor(hex1, hex2, t) {
    const c1 = parseInt(hex1.slice(1), 16);
    const c2 = parseInt(hex2.slice(1), 16);
    const r = Math.round(lerp((c1 >> 16) & 255, (c2 >> 16) & 255, t));
    const g = Math.round(lerp((c1 >> 8) & 255, (c2 >> 8) & 255, t));
    const b = Math.round(lerp(c1 & 255, c2 & 255, t));
    return `rgb(${r},${g},${b})`;
  }

  class NojiRenderer {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;

      this.cam = {
        x: 880,
        y: 610,
        zoom: 1.05,
        targetZoom: 1.05
      };

      // 지형 캐시 캔버스
      this.groundCanvas = document.createElement('canvas');
      this.groundCanvas.width = 900;
      this.groundCanvas.height = 650;
      this.groundKey = '';

      // 야간 조명 마스크 캔버스
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');

      // 파티클 풀
      this.particles = [];
      this.weatherParticles = [];
      this.ripples = [];
      this.time = 0;

      this.zenMode = false;
      this.hoveredHint = null;
    }

    attach(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      if (!this.canvas) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';

      // 라이트맵은 절반 해상도로 부드러운 블룸 효과 확보 & 고성능 유지
      this.lightCanvas.width = Math.max(320, Math.floor(this.width * 0.5));
      this.lightCanvas.height = Math.max(180, Math.floor(this.height * 0.5));
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.width / 2) / this.cam.zoom + this.cam.x,
        y: (sy - this.height / 2) / this.cam.zoom + this.cam.y
      };
    }

    worldToScreen(wx, wy) {
      return {
        x: (wx - this.cam.x) * this.cam.zoom + this.width / 2,
        y: (wy - this.cam.y) * this.cam.zoom + this.height / 2
      };
    }

    adjustZoom(delta) {
      this.cam.targetZoom = Math.max(0.72, Math.min(1.5, this.cam.targetZoom + delta));
    }

    // ========================================================================
    // 정적 지형 텍스처 빌드 (스팟·계절 변경 시 1회만 생성하여 60fps 보장)
    // ========================================================================
    _ensureGroundCache(world) {
      const season = world.getSeasonName();
      const key = `${world.state.currentSpotId}_${season}`;
      if (this.groundKey === key) return;
      this.groundKey = key;

      const gc = this.groundCanvas;
      const gctx = gc.getContext('2d');
      const spot = world.getCurrentSpot();
      const pal = Object.assign({}, spot.groundPalette);

      // 계절별 잔디 색감 보정 (설산 제외)
      if (spot.id !== 'daegwallyeong_snow') {
        if (season === '봄') {
          pal.grass = lerpColor(pal.grass, '#638c4a', 0.35);
          pal.grassAlt = lerpColor(pal.grassAlt, '#587d42', 0.35);
        } else if (season === '가을') {
          pal.grass = lerpColor(pal.grass, '#756e40', 0.42);
          pal.grassAlt = lerpColor(pal.grassAlt, '#695f38', 0.42);
        } else if (season === '겨울') {
          pal.grass = lerpColor(pal.grass, '#b9c7cc', 0.65);
          pal.grassAlt = lerpColor(pal.grassAlt, '#aab9bf', 0.65);
        }
      }

      const step = 4; // 900x650 기준 4px 그리드 (월드 8px 해상도로 부드러운 자연 타일)
      for (let gy = 0; gy < gc.height; gy += step) {
        for (let gx = 0; gx < gc.width; gx += step) {
          const wx = gx * 2;
          const wy = gy * 2;
          const wf = world.getWaterFactor(wx, wy);
          const noise = Math.sin(wx * 0.031 + wy * 0.017) * 0.5 + Math.cos(wx * 0.019 - wy * 0.027) * 0.5;

          let col = pal.grass;
          if (wf > 0.48) {
            col = pal.waterDeep;
          } else if (wf > 0.0) {
            col = lerpColor(pal.waterShallow, pal.waterDeep, Math.min(1, wf / 0.48));
          } else if (spot.waterType === 'beach' && wf > -0.95) {
            col = noise > 0.2 ? pal.sand : lerpColor(pal.sand, pal.dirt, 0.22);
          } else if (wf > -0.35) {
            col = noise > 0.15 ? pal.pebble : lerpColor(pal.pebble, pal.sand, 0.35);
          } else if (wf > -0.56) {
            col = noise > 0 ? pal.sand : lerpColor(pal.sand, pal.grass, 0.45);
          } else {
            const dCamp = Math.hypot(wx - 880, wy - 610);
            if (dCamp < 145 + noise * 22) {
              col = lerpColor(pal.dirt, pal.grass, Math.max(0, (dCamp - 65) / 95));
            } else {
              col = noise > 0.12 ? pal.grass : pal.grassAlt;
            }
          }
          gctx.fillStyle = col;
          gctx.fillRect(gx, gy, step, step);
        }
      }

      // 잔잔한 자갈/들꽃/풀결 디테일 점묘 추가
      for (let i = 0; i < 1600; i++) {
        const gx = (i * 173) % gc.width;
        const gy = (i * 293 + 71) % gc.height;
        const wx = gx * 2;
        const wy = gy * 2;
        const wf = world.getWaterFactor(wx, wy);
        if (wf > -0.05) continue;

        if (wf > -0.38) {
          // 물가 조약돌 디테일
          gctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
          gctx.beginPath();
          gctx.ellipse(gx, gy, 2.2, 1.4, 0, 0, Math.PI * 2);
          gctx.fill();
        } else if (spot.id !== 'daegwallyeong_snow' && season !== '겨울') {
          if (i % 13 === 0) {
            // 야생 들꽃 점묘
            gctx.fillStyle = season === '봄' ? '#ffd7e2' : (season === '가을' ? '#f2c166' : '#fff4b8');
            gctx.fillRect(gx, gy, 2, 2);
          } else {
            gctx.fillStyle = 'rgba(255,255,255,0.05)';
            gctx.fillRect(gx, gy, 1.5, 3);
          }
        }
      }
    }

    // ========================================================================
    // 프레임 업데이트 & 렌더링
    // ========================================================================
    render(world, dt) {
      if (!this.ctx) return;
      this.time += dt;
      this._ensureGroundCache(world);

      // 카메라 부드러운 추적 (지프 탑승 중이면 지프 기준, 피격/포효 시 화면 흔들림 반영)
      const p = world.state.player;
      let targetCamX = p.inJeep && world.jeep ? world.jeep.x : p.x;
      let targetCamY = (p.inJeep && world.jeep ? world.jeep.y : p.y) - 14;

      if (this.zenMode) {
        const fire = world.getPlacedGearList().find((g) => world.getGearInfo(g.gearId)?.category === 'fire' && g.lit);
        const cx = fire ? (fire.x * 0.6 + p.x * 0.4) : p.x;
        const cy = fire ? (fire.y * 0.6 + p.y * 0.4) : p.y;
        targetCamX = cx + Math.sin(this.time * 0.18) * 22;
        targetCamY = cy - 12 + Math.cos(this.time * 0.14) * 10;
      }

      this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * Math.min(1, dt * 6);
      const halfW = (this.width / 2) / this.cam.zoom;
      const halfH = (this.height / 2) / this.cam.zoom;
      targetCamX = Math.max(halfW, Math.min(world.width - halfW, targetCamX));
      targetCamY = Math.max(halfH, Math.min(world.height - halfH, targetCamY));

      if (halfW * 2 >= world.width) targetCamX = world.width / 2;
      if (halfH * 2 >= world.height) targetCamY = world.height / 2;

      this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 5.5);
      this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 5.5);

      const shakeX = world.screenShake > 0 ? (Math.random() - 0.5) * 14 * world.screenShake : 0;
      const shakeY = world.screenShake > 0 ? (Math.random() - 0.5) * 14 * world.screenShake : 0;

      this._updateParticles(world, dt);

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 배경 여백 클리어
      ctx.fillStyle = '#1b2621';
      ctx.fillRect(0, 0, this.width, this.height);

      // 월드 좌표계 진입
      ctx.save();
      ctx.translate(this.width / 2 + shakeX, this.height / 2 + shakeY);
      ctx.scale(this.cam.zoom, this.cam.zoom);
      ctx.translate(-this.cam.x, -this.cam.y);

      // 1) 정적 지형 베이스 그리기
      ctx.drawImage(this.groundCanvas, 0, 0, world.width, world.height);

      // 2) 수면 물결 반짝임 & 파도 거품 & 낚시 파문
      this._drawWaterEffects(ctx, world);

      // 3) 발자국 & 타프 바닥 그림자 & 배치 프리뷰 범위
      this._drawGroundOverlays(ctx, world);

      // 4) Y-Sorting 입체 오브젝트 렌더링 (나무, 바위, 채집물, 장비, 동물, 캠퍼, 타프 지붕)
      this._drawYSortedEntities(ctx, world);

      // 5) 연기·불티·요리 김 월드 파티클
      this._drawWorldParticles(ctx);

      // 6) 배치 모드 고스트 프리뷰
      if (world.placement.active) {
        this._drawPlacementPreview(ctx, world);
      }

      // 7) 플로팅 텍스트
      this._drawFloatingTexts(ctx, world);

      ctx.restore();

      // 8) 낮/노을/밤 다중 광원 조명 패스 (모닥불·랜턴·텐트 창문 따뜻한 빛!)
      this._drawLightingPass(ctx, world);

      // 9) 비·눈·안개·낙엽·벚꽃·유성 스크린 날씨 연출
      this._drawWeatherScreenOverlay(ctx, world);

      ctx.restore();
    }

    // ========================================================================
    // 물결, 반사광, 발자국
    // ========================================================================
    _drawWaterEffects(ctx, world) {
      const spot = world.getCurrentSpot();
      const isNight = world.isNightTime();
      const isSunset = world.state.timeOfDay >= 16.8 && world.state.timeOfDay <= 19.2;

      ctx.save();
      // 잔잔한 물결 하이라이트 선
      for (let i = 0; i < 42; i++) {
        const wx = ((i * 197 + Math.floor(this.time * 14 * (spot.waterType === 'river' ? 1.2 : 0.4))) % (world.width - 160)) + 80;
        const wy = ((i * 131) % (world.height - 140)) + 70;
        const wf = world.getWaterFactor(wx, wy);
        if (wf <= 0.06) continue;

        const waveOffset = Math.sin(this.time * 2.1 + i) * 10;
        const alpha = (0.14 + Math.sin(this.time * 1.8 + i * 1.7) * 0.08);
        if (isSunset) {
          ctx.strokeStyle = `rgba(255, 186, 115, ${alpha * 1.5})`;
        } else if (isNight) {
          ctx.strokeStyle = `rgba(190, 222, 255, ${alpha * 1.1})`;
        } else {
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        }
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx + waveOffset - 14, wy);
        ctx.quadraticCurveTo(wx + waveOffset, wy - 2.5, wx + waveOffset + 14, wy);
        ctx.stroke();
      }

      // 해변 파도 흰 포말 라인
      if (spot.waterType === 'beach') {
        const surfShift = Math.sin(this.time * 1.15) * 12;
        ctx.strokeStyle = 'rgba(255, 252, 242, 0.32)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 60; x <= world.width - 60; x += 28) {
          const sy = 832 + Math.sin(x * 0.0035) * 42 + Math.sin(x * 0.011) * 14 + surfShift;
          if (x === 60) ctx.moveTo(x, sy);
          else ctx.lineTo(x, sy);
        }
        ctx.stroke();
      }

      // 수면 빗방울/찌 파문
      for (const rp of this.ripples) {
        ctx.strokeStyle = `rgba(225, 245, 255, ${rp.alpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 낚시 찌 & 낚싯줄
      if (world.fishing.active) {
        const p = world.state.player;
        const bx = world.fishing.bobberX;
        const by = world.fishing.bobberY + (world.fishing.phase === 'bite' ? Math.sin(this.time * 28) * 5 + 3 : Math.sin(this.time * 3.5) * 2);

        // 낚싯줄
        ctx.strokeStyle = 'rgba(240, 248, 255, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const rodTipX = p.x + p.facing * 26;
        const rodTipY = p.y - 26;
        ctx.moveTo(rodTipX, rodTipY);
        ctx.quadraticCurveTo((rodTipX + bx) * 0.5, Math.min(rodTipY, by) + 18, bx, by);
        ctx.stroke();

        // 빨강-하양 귀여운 찌
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff5747';
        ctx.beginPath();
        ctx.arc(bx, by - 2, 4.2, Math.PI, 0);
        ctx.fill();

        if (world.fishing.phase === 'bite') {
          ctx.strokeStyle = 'rgba(255, 223, 107, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bx, by + 2, 12 + Math.sin(this.time * 16) * 4, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawGroundOverlays(ctx, world) {
      // 모래/눈밭 발자국
      for (const fp of world.footprints) {
        ctx.fillStyle = `rgba(40, 35, 28, ${fp.alpha * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y, 3.2, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 설치된 타프의 아늑한 보호 반경 그림자 표시
      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || info.category !== 'tarp') return;
        ctx.fillStyle = 'rgba(18, 24, 18, 0.16)';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y + 10, info.coverRadius * 0.92, info.coverRadius * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 클릭 이동 목표 지점 마커
      const p = world.state.player;
      if (p.targetX !== null && p.targetY !== null) {
        ctx.strokeStyle = 'rgba(255, 236, 179, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.targetX, p.targetY, 10 + Math.sin(this.time * 5) * 2, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // ========================================================================
    // 2.5D 깊이 정렬 오브젝트 렌더링
    // ========================================================================
    _drawYSortedEntities(ctx, world) {
      const list = [];

      // 바위
      world.rocks.forEach((r) => {
        list.push({ y: r.y, draw: () => this._drawRock(ctx, r) });
      });

      // 채집물
      world.forageNodes.forEach((f) => {
        list.push({ y: f.y, draw: () => this._drawForageNode(ctx, world, f) });
      });

      // 클린 캠핑 흔적
      world.cleanNodes.forEach((c) => {
        list.push({ y: c.y, draw: () => this._drawCleanNode(ctx, c) });
      });

      // 내 오프로드 지프 체로키 XJ 차량 (곰 대피소 & 시거잭 충전소)
      if (world.jeep && window.NojiSprites) {
        list.push({ y: world.jeep.y, draw: () => window.NojiSprites.drawJeepXJ(ctx, world, this.time) });
      }

      // 간헐적 이웃 캠퍼 NPC 미니 박지
      if (world.npcVisit && world.npcVisit.active && window.NojiSprites) {
        list.push({ y: world.npcVisit.y, draw: () => window.NojiSprites.drawNPCCamp(ctx, world, this.time) });
      }

      // 설치된 장비
      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'tarp') {
          list.push({ y: g.y + 36, draw: () => this._drawTarp(ctx, world, g, info) });
        } else {
          list.push({ y: g.y, draw: () => this._drawPlacedGear(ctx, world, g, info) });
        }
      });

      // 나무
      const season = world.getSeasonName();
      world.trees.forEach((t) => {
        list.push({ y: t.y, draw: () => this._drawTree(ctx, world, t, season) });
      });

      // 평화로운 야생동물
      world.wildlifeEntities.forEach((w) => {
        list.push({ y: w.y, draw: () => this._drawWildlife(ctx, w) });
      });

      // 야간 맹수 위협 (멧돼지 / 반달가슴곰)
      if (world.threat && world.threat.active && window.NojiSprites) {
        list.push({ y: world.threat.y, draw: () => window.NojiSprites.drawThreat(ctx, world, this.time) });
      }

      // 고디테일 픽셀 주인공 캐릭터
      if (world.state.player.pose !== 'sleep') {
        list.push({
          y: world.state.player.y,
          draw: () => {
            if (window.NojiSprites) window.NojiSprites.drawProtagonist(ctx, world, this.time);
          }
        });
      }

      list.sort((a, b) => a.y - b.y);
      for (let i = 0; i < list.length; i++) {
        list[i].draw();
      }
    }

    _drawRock(ctx, r) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 5, r.r * 1.05, r.r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6d7375';
      ctx.beginPath();
      ctx.ellipse(0, 0, r.r, r.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#868d8f';
      ctx.beginPath();
      ctx.ellipse(-r.r * 0.18, -r.r * 0.18, r.r * 0.68, r.r * 0.45, -0.2, 0, Math.PI * 2);
      ctx.fill();

      if (r.mossy) {
        ctx.fillStyle = '#4f7a49';
        ctx.beginPath();
        ctx.ellipse(r.r * 0.1, -r.r * 0.22, r.r * 0.52, r.r * 0.28, 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (r.snowy) {
        ctx.fillStyle = '#eef6fa';
        ctx.beginPath();
        ctx.ellipse(0, -r.r * 0.24, r.r * 0.65, r.r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawTree(ctx, world, t, season) {
      const windStrength = world.state.weather === 'breeze' ? 4.5 : 2.0;
      const sway = Math.sin(this.time * 1.6 + t.swayPhase) * windStrength * t.scale;

      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.scale, t.scale);

      // 나무 그림자
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.beginPath();
      ctx.ellipse(6, 5, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // 기둥
      if (t.type === 'birch') {
        ctx.fillStyle = '#e8e4dc';
        ctx.fillRect(-4.5, -46, 9, 48);
        ctx.fillStyle = '#3d3a36';
        ctx.fillRect(-4.5, -34, 5, 2.5);
        ctx.fillRect(0.5, -22, 4, 2);
        ctx.fillRect(-4, -12, 6, 2.5);
      } else {
        ctx.fillStyle = '#59402c';
        ctx.fillRect(-5.5, -38, 11, 40);
      }

      // 수관 (종류 & 계절별 색감)
      if (t.type === 'pine' || t.type === 'coastal_pine' || t.type === 'snow_fir') {
        const baseCol = t.type === 'snow_fir' ? '#2f4f4d' : (t.type === 'coastal_pine' ? '#365e46' : '#2e573b');
        const midCol = t.type === 'snow_fir' ? '#3e6663' : '#3b6e4b';
        for (let layer = 0; layer < 3; layer++) {
          const ly = -28 - layer * 22;
          const lw = 30 - layer * 5;
          const ls = sway * (0.4 + layer * 0.3);
          ctx.fillStyle = layer === 2 ? midCol : baseCol;
          ctx.beginPath();
          ctx.moveTo(ls, ly - 32);
          ctx.lineTo(-lw + ls * 0.4, ly + 4);
          ctx.quadraticCurveTo(ls * 0.5, ly + 11, lw + ls * 0.4, ly + 4);
          ctx.closePath();
          ctx.fill();

          if (t.type === 'snow_fir' || season === '겨울') {
            ctx.fillStyle = 'rgba(240, 248, 255, 0.85)';
            ctx.beginPath();
            ctx.moveTo(ls, ly - 32);
            ctx.lineTo(-lw * 0.58 + ls * 0.5, ly - 10);
            ctx.quadraticCurveTo(ls * 0.5, ly - 5, lw * 0.58 + ls * 0.5, ly - 10);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else {
        // 활엽수 (참나무 / 단풍나무 / 자작나무 수관)
        let c1 = '#3d6e42';
        let c2 = '#508754';
        if (season === '봄') {
          c1 = t.type === 'maple' ? '#d98fa3' : '#588f4c';
          c2 = t.type === 'maple' ? '#f2b6c6' : '#73ab63';
        } else if (season === '가을') {
          if (t.type === 'maple') {
            c1 = '#b83c2a';
            c2 = '#e05a3a';
          } else if (t.type === 'birch') {
            c1 = '#c79632';
            c2 = '#e6b84c';
          } else {
            c1 = '#9c6830';
            c2 = '#bd833e';
          }
        } else if (season === '겨울') {
          c1 = '#73858a';
          c2 = '#b8cad1';
        }

        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.arc(-11 + sway * 0.6, -50, 20, 0, Math.PI * 2);
        ctx.arc(12 + sway * 0.6, -48, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(sway, -64, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawForageNode(ctx, world, f) {
      const item = window.NojiData.ITEMS[f.itemId];
      if (!item) return;
      const near = Math.hypot(world.state.player.x - f.x, world.state.player.y - f.y) < 72;
      const bobY = Math.sin(this.time * 2.5 + f.bob) * 2;

      ctx.save();
      ctx.translate(f.x, f.y);

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (near && !this.zenMode) {
        ctx.strokeStyle = 'rgba(255, 236, 168, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 3, 15, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.font = '18px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.icon, 0, -4 + bobY);
      ctx.restore();
    }

    _drawCleanNode(ctx, c) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = 'rgba(55, 50, 44, 0.6)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(158, 247, 167, 0.8)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 2, 15, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (!this.zenMode) {
        ctx.font = '11px sans-serif';
        ctx.fillStyle = '#c8f7cb';
        ctx.textAlign = 'center';
        ctx.fillText('🧹정리', 0, -10);
      }
      ctx.restore();
    }

    // ========================================================================
    // 감성 캠핑 기어 디테일 일러스트 렌더링
    // ========================================================================
    _drawTarp(ctx, world, g, info) {
      const p = world.state.player;
      const playerUnder = Math.hypot(p.x - g.x, p.y - g.y) < info.coverRadius * 0.85;
      const alpha = playerUnder ? 0.44 : 0.86;
      const w = info.id === 'recta_tarp' ? 148 : 124;
      const h = info.id === 'recta_tarp' ? 96 : 82;

      ctx.save();
      ctx.translate(g.x, g.y);

      // 양쪽 폴대 & 스트링 가이라인
      ctx.strokeStyle = 'rgba(220, 208, 185, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -36);
      ctx.lineTo(-w * 0.66, 12);
      ctx.moveTo(w * 0.5, -36);
      ctx.lineTo(w * 0.66, 12);
      ctx.stroke();

      ctx.strokeStyle = '#6e4e32';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, 8);
      ctx.lineTo(-w * 0.48, -42);
      ctx.moveTo(w * 0.48, 8);
      ctx.lineTo(w * 0.48, -42);
      ctx.stroke();

      // 타프 스킨 캐노피
      ctx.globalAlpha = alpha;
      ctx.fillStyle = info.color;
      ctx.beginPath();
      if (info.id === 'recta_tarp') {
        ctx.moveTo(-w * 0.52, -42);
        ctx.lineTo(w * 0.52, -42);
        ctx.lineTo(w * 0.58, -42 + h * 0.46);
        ctx.lineTo(-w * 0.58, -42 + h * 0.46);
      } else {
        // 헥사 타프 우아한 곡선
        ctx.moveTo(-w * 0.5, -42);
        ctx.quadraticCurveTo(0, -52, w * 0.5, -42);
        ctx.lineTo(w * 0.58, -14);
        ctx.quadraticCurveTo(0, -4, -w * 0.58, -14);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    _drawPlacedGear(ctx, world, g, info) {
      const isNight = world.isNightTime();
      const sleepingHere = world.state.player.pose === 'sleep' && world.state.player.seatedUid === g.uid;

      ctx.save();
      ctx.translate(g.x, g.y);

      // 공통 바닥 그림자
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 6, info.radius * 1.15, info.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      switch (info.id) {
        case 'alpine_tent': {
          // 백패킹 돔 텐트
          ctx.fillStyle = '#c9782e';
          ctx.beginPath();
          ctx.moveTo(-32, 6);
          ctx.quadraticCurveTo(-28, -36, 0, -38);
          ctx.quadraticCurveTo(28, -36, 32, 6);
          ctx.closePath();
          ctx.fill();

          // 이너 출입구 & 밤 내부 불빛
          ctx.fillStyle = (isNight || sleepingHere) ? '#ffcf75' : '#4a3a2c';
          ctx.beginPath();
          ctx.moveTo(-12, 6);
          ctx.quadraticCurveTo(0, -20, 12, 6);
          ctx.closePath();
          ctx.fill();

          // 크로스 폴대 라인
          ctx.strokeStyle = 'rgba(60, 35, 18, 0.45)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-30, 5);
          ctx.quadraticCurveTo(0, -44, 30, 5);
          ctx.stroke();
          break;
        }
        case 'bell_tent': {
          // 감성 코튼 벨텐트
          ctx.fillStyle = '#dfd4bc';
          ctx.beginPath();
          ctx.moveTo(-42, -4);
          ctx.lineTo(0, -52);
          ctx.lineTo(42, -4);
          ctx.lineTo(38, 10);
          ctx.lineTo(-38, 10);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#c7b99d';
          ctx.fillRect(-38, -4, 76, 14);

          // 벨텐트 삼각 문 & 창문
          ctx.fillStyle = (isNight || sleepingHere) ? '#ffd480' : '#574a3b';
          ctx.beginPath();
          ctx.moveTo(-13, 10);
          ctx.lineTo(0, -18);
          ctx.lineTo(13, 10);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'car_rooftop': {
          // 오프로드 SUV + 루프탑 텐트 & 어닝
          // 차체
          ctx.fillStyle = '#53665a';
          ctx.beginPath();
          ctx.roundRect(-48, -18, 72, 26, 6);
          ctx.fill();
          ctx.fillStyle = '#3f4f45';
          ctx.beginPath();
          ctx.roundRect(-34, -34, 48, 18, 5);
          ctx.fill();
          // 창문
          ctx.fillStyle = isNight ? '#ffe09e' : '#89a8b8';
          ctx.fillRect(-29, -31, 18, 11);
          ctx.fillRect(-7, -31, 17, 11);
          // 바퀴
          ctx.fillStyle = '#222624';
          ctx.beginPath();
          ctx.arc(-28, 9, 9, 0, Math.PI * 2);
          ctx.arc(6, 9, 9, 0, Math.PI * 2);
          ctx.fill();
          // 상단 루프탑 텐트
          ctx.fillStyle = '#d4bc94';
          ctx.beginPath();
          ctx.moveTo(-36, -35);
          ctx.lineTo(8, -58);
          ctx.lineTo(34, -35);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = (isNight || sleepingHere) ? '#ffd685' : '#524637';
          ctx.fillRect(4, -47, 14, 11);
          // 사다리
          ctx.strokeStyle = '#c2c8cc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(24, -35);
          ctx.lineTo(36, 10);
          ctx.moveTo(30, -35);
          ctx.lineTo(42, 10);
          ctx.stroke();
          break;
        }
        case 'solo_firepit':
        case 'hex_firepit': {
          const isHex = info.id === 'hex_firepit';
          // 화로 받침 다리 & 바디
          ctx.fillStyle = isHex ? '#3a3f42' : '#7b848a';
          ctx.beginPath();
          ctx.moveTo(-18, -4);
          ctx.lineTo(18, -4);
          ctx.lineTo(13, 7);
          ctx.lineTo(-13, 7);
          ctx.closePath();
          ctx.fill();

          // 장작 더미
          ctx.strokeStyle = '#5c3d24';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(-11, -3);
          ctx.lineTo(9, -9);
          ctx.moveTo(11, -3);
          ctx.lineTo(-9, -9);
          ctx.stroke();

          if (g.lit && (g.fuel || 0) > 0) {
            this._drawFlameShape(ctx, 0, -7, clamp((g.fuel || 40) / 85, 0.35, 1.15), g.flameType || 'warm');
          }
          break;
        }
        case 'wood_stove': {
          // 화목난로 & 연통 굴뚝
          ctx.fillStyle = '#33373b';
          ctx.beginPath();
          ctx.roundRect(-16, -20, 32, 22, 4);
          ctx.fill();
          // 다리
          ctx.strokeStyle = '#26292b';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-12, 2); ctx.lineTo(-14, 9);
          ctx.moveTo(12, 2); ctx.lineTo(14, 9);
          ctx.stroke();
          // 굴뚝 파이프
          ctx.fillStyle = '#484e54';
          ctx.fillRect(6, -64, 5.5, 45);
          // 내열 유리창 불꽃
          ctx.fillStyle = g.lit ? '#ff9f45' : '#232629';
          ctx.fillRect(-10, -14, 14, 9);
          if (g.lit) {
            ctx.fillStyle = '#fff0a6';
            ctx.fillRect(-7, -12, 8, 5);
          }
          break;
        }
        case 'low_chair': {
          ctx.strokeStyle = '#734f32';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-11, 6); ctx.lineTo(-9, -15);
          ctx.moveTo(11, 6); ctx.lineTo(9, -15);
          ctx.stroke();
          ctx.fillStyle = '#cbb799';
          ctx.beginPath();
          ctx.roundRect(-11, -16, 22, 16, 3);
          ctx.fill();
          break;
        }
        case 'wood_table': {
          ctx.fillStyle = '#9c6e44';
          ctx.beginPath();
          ctx.roundRect(-20, -12, 40, 14, 3);
          ctx.fill();
          ctx.strokeStyle = '#6e4b2c';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-15, 2); ctx.lineTo(-17, 9);
          ctx.moveTo(15, 2); ctx.lineTo(17, 9);
          ctx.stroke();
          // 테이블 위 드립 서버 & 머그컵 소품
          ctx.fillStyle = '#e8dfd1';
          ctx.fillRect(-8, -17, 6, 6);
          ctx.fillStyle = '#d49a45';
          ctx.fillRect(4, -18, 7, 7);
          break;
        }
        case 'windscreen': {
          ctx.fillStyle = '#5c6658';
          ctx.beginPath();
          ctx.moveTo(-26, 2);
          ctx.lineTo(-14, -16);
          ctx.lineTo(14, -16);
          ctx.lineTo(26, 2);
          ctx.lineTo(14, -2);
          ctx.lineTo(-14, -2);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'hammock': {
          ctx.strokeStyle = '#66482e';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-28, 6); ctx.lineTo(-22, -14);
          ctx.moveTo(28, 6); ctx.lineTo(22, -14);
          ctx.stroke();
          ctx.fillStyle = '#7d9461';
          ctx.beginPath();
          ctx.moveTo(-22, -12);
          ctx.quadraticCurveTo(0, 5, 22, -12);
          ctx.quadraticCurveTo(0, -3, -22, -12);
          ctx.fill();
          break;
        }
        case 'brass_lantern': {
          ctx.strokeStyle = '#5e462c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 7);
          ctx.lineTo(0, -22);
          ctx.lineTo(7, -22);
          ctx.stroke();
          ctx.fillStyle = '#e8b64b';
          ctx.beginPath();
          ctx.arc(7, -15, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff6c4';
          ctx.beginPath();
          ctx.arc(7, -15, 3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'string_garland': {
          ctx.strokeStyle = '#6b4c30';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-34, 6); ctx.lineTo(-34, -34);
          ctx.moveTo(34, 6); ctx.lineTo(34, -34);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(240, 225, 190, 0.7)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-34, -32);
          ctx.quadraticCurveTo(0, -20, 34, -32);
          ctx.stroke();
          for (let i = -3; i <= 3; i++) {
            const lx = i * 9.5;
            const ly = -26 + (1 - (i * i) / 10) * -1 + Math.abs(i) * -0.8 + 3;
            ctx.fillStyle = i % 2 === 0 ? '#ffe49e' : '#ffd180';
            ctx.beginPath();
            ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'telescope': {
          ctx.strokeStyle = '#6b4f33';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, -12); ctx.lineTo(-9, 7);
          ctx.moveTo(0, -12); ctx.lineTo(9, 7);
          ctx.moveTo(0, -12); ctx.lineTo(0, 8);
          ctx.stroke();
          ctx.strokeStyle = '#d9b15f';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-8, -9);
          ctx.lineTo(11, -22);
          ctx.stroke();
          break;
        }
        default:
          break;
      }

      // 텐트 안에서 자고 있을 때 귀여운 Zzz 표시
      if (sleepingHere) {
        const zOff = (this.time * 14) % 18;
        ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = `rgba(255, 240, 195, ${1 - zOff / 18})`;
        ctx.fillText('Zzz...', 12, -32 - zOff);
      }

      ctx.restore();
    }

    _drawFlameShape(ctx, x, y, scale, flameType) {
      const flicker1 = Math.sin(this.time * 14) * 2.5;
      const flicker2 = Math.cos(this.time * 19) * 2.0;

      let outer = '#ff6b2b';
      let inner = '#ffd45c';
      if (flameType === 'gold') {
        outer = '#ff9d2e';
        inner = '#fff394';
      } else if (flameType === 'ocean') {
        outer = '#1fb899';
        inner = '#9efce4';
      } else if (flameType === 'spark') {
        outer = '#ff5722';
        inner = '#ffe066';
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.moveTo(-11, 2);
      ctx.quadraticCurveTo(-12, -16, flicker1, -26 + flicker2);
      ctx.quadraticCurveTo(12, -16, 11, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.moveTo(-6, 2);
      ctx.quadraticCurveTo(-6, -10, flicker2 * 0.6, -17 + flicker1 * 0.5);
      ctx.quadraticCurveTo(6, -10, 6, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ========================================================================
    // 야생동물 & 캠퍼 캐릭터
    // ========================================================================
    _drawWildlife(ctx, w) {
      const info = window.NojiData.WILDLIFE[w.id];
      if (!info) return;

      ctx.save();
      ctx.translate(w.x, w.y);

      if (w.id === 'firefly') {
        const glow = 0.45 + Math.sin(this.time * 5 + w.life) * 0.4;
        ctx.fillStyle = `rgba(182, 255, 120, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, -10 + Math.sin(this.time * 3) * 5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2ffd9';
        ctx.beginPath();
        ctx.arc(0, -10 + Math.sin(this.time * 3) * 5, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const hopY = Math.abs(Math.sin(w.hop)) * 4;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.scale(w.facing, 1);
        ctx.font = '22px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(info.icon, 0, -8 - hopY);
        ctx.restore();

        if (!this.zenMode) {
          if (!w.observed) {
            ctx.font = 'bold 10px sans-serif';
            ctx.fillStyle = '#ffe999';
            ctx.textAlign = 'center';
            ctx.fillText('✨NEW', 0, -25 - hopY);
          } else if (w.interacted) {
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('💚', 0, -24 - hopY);
          }
        }
      }
      ctx.restore();
    }

    _drawPlayer(ctx, world) {
      const p = world.state.player;
      const season = world.getSeasonName();
      const walkBob = p.pose === 'walk' ? Math.abs(Math.sin(this.time * 11)) * 3.5 : 0;
      const breath = Math.sin(this.time * 2.6) * 0.8;

      ctx.save();
      ctx.translate(p.x, p.y);

      // 캐릭터 그림자
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(p.facing, 1);

      // 다리
      ctx.strokeStyle = '#3b4248';
      ctx.lineWidth = 4;
      if (p.pose === 'sit') {
        ctx.beginPath();
        ctx.moveTo(-3, -4); ctx.lineTo(7, 2);
        ctx.moveTo(2, -4); ctx.lineTo(10, 1);
        ctx.stroke();
      } else {
        const legSwing = p.pose === 'walk' ? Math.sin(this.time * 11) * 4 : 0;
        ctx.beginPath();
        ctx.moveTo(-3, -6); ctx.lineTo(-3 - legSwing, 4);
        ctx.moveTo(3, -6); ctx.lineTo(3 + legSwing, 4);
        ctx.stroke();
      }

      // 아웃도어 재킷/패딩 몸통 (계절에 따라 코디 변화!)
      const coatColor = season === '겨울' ? '#d96b43' : (season === '가을' ? '#b87d3e' : '#587d62');
      ctx.fillStyle = coatColor;
      ctx.beginPath();
      ctx.roundRect(-8, -22 - walkBob + breath, 16, 17, 5);
      ctx.fill();

      // 귀여운 얼굴
      ctx.fillStyle = '#f5d5b8';
      ctx.beginPath();
      ctx.arc(0, -29 - walkBob + breath, 8, 0, Math.PI * 2);
      ctx.fill();

      // 눈
      ctx.fillStyle = '#2d2926';
      ctx.beginPath();
      ctx.arc(3.2, -29 - walkBob + breath, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // 캠핑 버킷햇 / 겨울 비니 모자
      ctx.fillStyle = season === '겨울' ? '#cc4b37' : '#8c7250';
      ctx.beginPath();
      ctx.ellipse(0, -34 - walkBob + breath, 10.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -35 - walkBob + breath, 7.2, Math.PI, 0);
      ctx.fill();

      // 소품 (앉아 있을 때 따뜻한 커피 머그컵 / 낚시 중일 때 낚싯대 / 벌목 중 도끼)
      if (p.pose === 'sit') {
        ctx.fillStyle = '#f0e6d2';
        ctx.fillRect(7, -16, 6, 7);
        // 커피 김
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(10, -18 - (this.time * 8) % 6);
        ctx.lineTo(11, -23 - (this.time * 8) % 6);
        ctx.stroke();
      } else if (p.pose === 'fish') {
        ctx.strokeStyle = '#8c6239';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(5, -15);
        ctx.quadraticCurveTo(18, -26, 26, -26);
        ctx.stroke();
      } else if (p.pose === 'chop') {
        const swing = Math.sin(this.time * 18) * 0.8;
        ctx.save();
        ctx.translate(6, -16);
        ctx.rotate(swing);
        ctx.strokeStyle = '#7a5230';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(12, -10);
        ctx.stroke();
        ctx.fillStyle = '#b8c2c7';
        ctx.fillRect(10, -13, 5, 7);
        ctx.restore();
      }

      ctx.restore();

      // 벌목 진행 게이지 링
      if (world.chopTask.active) {
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -48, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, -48, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.chopTask.progress);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawPlacementPreview(ctx, world) {
      const pl = world.placement;
      const info = world.getGearInfo(pl.gearId);
      if (!info) return;
      const valid = world.canPlaceGearAt(pl.gearId, pl.x, pl.y);

      ctx.save();
      ctx.translate(pl.x, pl.y);

      const r = info.category === 'tarp' ? info.coverRadius : info.radius + 8;
      ctx.fillStyle = valid ? 'rgba(144, 238, 144, 0.22)' : 'rgba(255, 99, 99, 0.28)';
      ctx.strokeStyle = valid ? 'rgba(175, 255, 175, 0.85)' : 'rgba(255, 120, 120, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.icon, 0, -10);

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(valid ? '클릭하여 설치 (ESC 취소)' : '설치 불가 위치', 0, -32);
      ctx.restore();
    }

    _drawFloatingTexts(ctx, world) {
      ctx.save();
      ctx.font = 'bold 13px "Pretendard", "Apple SD Gothic Neo", sans-serif';
      ctx.textAlign = 'center';
      for (const ft of world.floatingTexts) {
        const a = Math.min(1, ft.life);
        ctx.fillStyle = `rgba(0,0,0,${a * 0.55})`;
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = a;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    // ========================================================================
    // 파티클 & 다중 광원 야간 조명 & 날씨 레이어
    // ========================================================================
    _updateParticles(world, dt) {
      // 모닥불 불티 & 굴뚝 연기 스폰
      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'fire' && g.lit && Math.random() < dt * 9) {
          const isStove = info.id === 'wood_stove';
          this.particles.push({
            x: g.x + (isStove ? 8 : (Math.random() * 12 - 6)),
            y: g.y + (isStove ? -64 : -18),
            vx: (Math.random() - 0.35) * 14,
            vy: -22 - Math.random() * 18,
            size: isStove ? (4 + Math.random() * 4) : (2 + Math.random() * 2.5),
            life: 1.4 + Math.random() * 0.9,
            maxLife: 2.2,
            type: isStove || Math.random() < 0.42 ? 'smoke' : 'spark',
            flameType: g.flameType || 'warm'
          });
        }
      });

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.type === 'smoke') pt.size += dt * 4.5;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // 수면 파문 업데이트
      if (world.state.weather === 'rain' && Math.random() < dt * 18) {
        const rx = this.cam.x + (Math.random() - 0.5) * (this.width / this.cam.zoom);
        const ry = this.cam.y + (Math.random() - 0.5) * (this.height / this.cam.zoom);
        if (world.getWaterFactor(rx, ry) > 0.05) {
          this.ripples.push({ x: rx, y: ry, r: 2, alpha: 0.6 });
        }
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += dt * 22;
        rp.alpha -= dt * 0.65;
        if (rp.alpha <= 0) this.ripples.splice(i, 1);
      }

      // 날씨 스크린 파티클 (비, 눈, 가을 낙엽, 봄 꽃잎)
      const wType = world.state.weather;
      const season = world.getSeasonName();
      let desiredCount = 0;
      let mode = 'none';

      if (wType === 'rain') {
        desiredCount = 95;
        mode = 'rain';
      } else if (wType === 'snow') {
        desiredCount = 80;
        mode = 'snow';
      } else if (season === '가을' || season === '봄' || wType === 'breeze') {
        desiredCount = 22;
        mode = season === '봄' ? 'petal' : 'leaf';
      }

      while (this.weatherParticles.length < desiredCount) {
        this.weatherParticles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          spd: 1 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
          mode
        });
      }
      if (this.weatherParticles.length > desiredCount) {
        this.weatherParticles.length = desiredCount;
      }

      for (const wp of this.weatherParticles) {
        wp.mode = mode;
        if (mode === 'rain') {
          wp.x -= dt * 120 * wp.spd;
          wp.y += dt * 560 * wp.spd;
        } else if (mode === 'snow') {
          wp.x += Math.sin(this.time * 1.5 + wp.phase) * dt * 26;
          wp.y += dt * 68 * wp.spd;
        } else {
          wp.x += (28 + Math.sin(this.time + wp.phase) * 18) * dt;
          wp.y += dt * 36 * wp.spd;
        }
        if (wp.y > this.height + 15) {
          wp.y = -12;
          wp.x = Math.random() * (this.width + 120);
        }
        if (wp.x < -20) wp.x = this.width + 15;
        if (wp.x > this.width + 20) wp.x = -15;
      }
    }

    _drawWorldParticles(ctx) {
      for (const pt of this.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        if (pt.type === 'smoke') {
          ctx.fillStyle = `rgba(215, 220, 225, ${a * 0.24})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = pt.flameType === 'ocean'
            ? `rgba(130, 255, 230, ${a})`
            : `rgba(255, 212, 110, ${a})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // ========================================================================
    // 시간대별 앰비언트 색감 & 모닥불/랜턴 라이트맵 패스
    // ========================================================================
    _getAmbientTint(timeOfDay, weather) {
      // 밤에 후레쉬나 모닥불이 없으면 진짜 노지처럼 거의 안 보이도록 깊은 어둠(0.95) 구현!
      let r = 8, g = 11, b = 22, a = 0;

      if (timeOfDay >= 5.0 && timeOfDay < 7.2) {
        const t = (timeOfDay - 5.0) / 2.2;
        r = Math.round(lerp(14, 255, t));
        g = Math.round(lerp(20, 210, t));
        b = Math.round(lerp(42, 175, t));
        a = lerp(0.82, 0.05, t);
      } else if (timeOfDay >= 7.2 && timeOfDay < 16.5) {
        r = 255; g = 248; b = 225;
        a = weather === 'rain' ? 0.24 : 0.02;
        if (weather === 'rain') { r = 42; g = 58; b = 74; }
      } else if (timeOfDay >= 16.5 && timeOfDay < 19.5) {
        const t = (timeOfDay - 16.5) / 3.0;
        if (t < 0.45) {
          r = 235; g = 135; b = 68;
          a = lerp(0.04, 0.24, t / 0.45);
        } else {
          const t2 = (t - 0.45) / 0.55;
          r = Math.round(lerp(150, 7, t2));
          g = Math.round(lerp(75, 10, t2));
          b = Math.round(lerp(72, 20, t2));
          a = lerp(0.24, 0.95, t2);
        }
      } else {
        // 칠흑 같은 노지 한밤중 (후레쉬·모닥불·랜턴 비추는 곳만 선명히 보임!)
        r = 6; g = 9; b = 18;
        a = weather === 'starfall' ? 0.92 : 0.955;
      }

      return { r, g, b, alpha: a };
    }

    _drawLightingPass(ctx, world) {
      const tint = this._getAmbientTint(world.state.timeOfDay, world.state.weather);
      if (tint.alpha <= 0.03) {
        this._drawBearCompass(ctx, world);
        return;
      }

      const lw = this.lightCanvas.width;
      const lh = this.lightCanvas.height;
      const lctx = this.lightCtx;
      const sxRatio = lw / this.width;
      const syRatio = lh / this.height;
      const p = world.state.player;

      lctx.save();
      lctx.clearRect(0, 0, lw, lh);
      lctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${tint.alpha})`;
      lctx.fillRect(0, 0, lw, lh);

      lctx.globalCompositeOperation = 'destination-out';

      const punchLight = (wx, wy, radiusWorld, strength) => {
        const scr = this.worldToScreen(wx, wy);
        const lx = scr.x * sxRatio;
        const ly = scr.y * syRatio;
        const lr = radiusWorld * this.cam.zoom * sxRatio;
        if (lx + lr < 0 || lx - lr > lw || ly + lr < 0 || ly - lr > lh) return;

        const grad = lctx.createRadialGradient(lx, ly, lr * 0.06, lx, ly, lr);
        grad.addColorStop(0, `rgba(0,0,0,${strength})`);
        grad.addColorStop(0.55, `rgba(0,0,0,${strength * 0.58})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(lx, ly, lr, 0, Math.PI * 2);
        lctx.fill();
      };

      // 부채꼴 후레쉬 광선 구멍 뚫기 (후레쉬 비추는 방향만 선명히 보임!)
      const punchCone = (wx, wy, angle, rangeWorld, halfSpread, strength) => {
        const scr = this.worldToScreen(wx, wy);
        const lx = scr.x * sxRatio;
        const ly = scr.y * syRatio;
        const lr = rangeWorld * this.cam.zoom * sxRatio;

        // 부드러운 외곽 페더링을 위해 3단계 부채꼴 중첩
        [
          { multSpread: 1.28, multAlpha: 0.35 },
          { multSpread: 1.08, multAlpha: 0.65 },
          { multSpread: 0.88, multAlpha: 1.0 }
        ].forEach((layer) => {
          const grad = lctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
          grad.addColorStop(0, `rgba(0,0,0,${strength * layer.multAlpha})`);
          grad.addColorStop(0.68, `rgba(0,0,0,${strength * 0.78 * layer.multAlpha})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = grad;
          lctx.beginPath();
          lctx.moveTo(lx, ly);
          lctx.arc(lx, ly, lr, angle - halfSpread * layer.multSpread, angle + halfSpread * layer.multSpread);
          lctx.closePath();
          lctx.fill();
        });
      };

      const warmGlows = [];
      const hasTacLight = Boolean(world.state.ownedGear.tactical_flashlight);

      // 1) 플레이어 시야: 후레쉬 OFF면 발밑 윤곽만 아주 희미하게 보여 거의 암흑!
      //    후레쉬 ON이면 가리키는 방향 부채꼴 영역을 환하게 비춤!
      if (p.inJeep && world.jeep) {
        // 지프 차 안 대피 시: 실내등 + 전방 강력한 듀얼 헤드라이트 빔!
        punchLight(world.jeep.x, world.jeep.y - 14, 95, 0.92);
        punchCone(world.jeep.x + 56, world.jeep.y - 10, 0.05, 390, 0.48, 0.98);
        warmGlows.push({ x: world.jeep.x, y: world.jeep.y - 16, r: 75, col: '255, 215, 130', a: 0.22 });
      } else if (p.flashlightOn && (p.flashlightBattery || 0) > 0) {
        const beamRange = hasTacLight ? 435 : 300;
        const spread = hasTacLight ? 0.54 : 0.42;
        punchLight(p.x, p.y - 18, 42, 0.78); // 손 주변 반사광
        punchCone(p.x + p.facing * 8, p.y - 24, p.aimAngle || 0, beamRange, spread, 0.99);
      } else {
        // 후레쉬가 꺼져 있으면 내 발끝 24px만 겨우 윤곽 감지 (진짜 노지의 어둠!)
        punchLight(p.x, p.y - 12, 26, 0.24);
      }

      // 지프 미등 은은한 위치 표시 (곰 출현 시 차를 찾을 수 있도록 희미한 호박색 미등)
      if (world.jeep && !p.inJeep) {
        punchLight(world.jeep.x - 56, world.jeep.y - 12, 34, 0.48);
        warmGlows.push({ x: world.jeep.x - 56, y: world.jeep.y - 12, r: 26, col: '255, 120, 60', a: 0.22 });
      }

      // 2) 설치 기어 광원 (화로, 화목난로, 등유랜턴, 가랜드, 텐트 무드등)
      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'fire' && g.lit) {
          const flicker = 1 + Math.sin(this.time * 11 + g.x) * 0.04;
          const r = (168 + (g.fuel || 50) * 0.85) * flicker;
          punchLight(g.x, g.y - 8, r, 0.97);
          warmGlows.push({
            x: g.x,
            y: g.y - 8,
            r: r * 0.85,
            col: g.flameType === 'ocean' ? '80, 240, 210' : '255, 172, 82',
            a: 0.22
          });
        } else if (info.category === 'light') {
          const r = info.lightRadius || 125;
          punchLight(g.x, g.y - 16, r, 0.95);
          warmGlows.push({ x: g.x, y: g.y - 16, r: r * 0.8, col: '255, 205, 115', a: 0.20 });
        } else if (info.category === 'shelter' && tint.alpha > 0.4) {
          punchLight(g.x, g.y - 6, 54, 0.62);
          warmGlows.push({ x: g.x, y: g.y - 6, r: 44, col: '255, 210, 125', a: 0.12 });
        }
      });

      // 3) 멀찍이 있는 이웃 캠퍼 NPC 모닥불 불빛
      if (world.npcVisit && world.npcVisit.active) {
        punchLight(world.npcVisit.x, world.npcVisit.y, 145, 0.94);
        warmGlows.push({ x: world.npcVisit.x, y: world.npcVisit.y, r: 115, col: '255, 180, 90', a: 0.20 });
      }

      // 4) 반딧불이 광원
      world.wildlifeEntities.forEach((w) => {
        if (w.id === 'firefly') {
          punchLight(w.x, w.y - 10, 38, 0.72);
        }
      });

      lctx.restore();

      // 메인 화면에 어둠 마스크 합성
      ctx.drawImage(this.lightCanvas, 0, 0, this.width, this.height);

      // 후레쉬 볼류메트릭 빛줄기 연출 (후레쉬 ON 시 공기 중 은은한 광선 콘 표시)
      if (!p.inJeep && p.flashlightOn && (p.flashlightBattery || 0) > 0 && tint.alpha > 0.25) {
        const srcScr = this.worldToScreen(p.x + p.facing * 12, p.y - 26);
        const beamR = (hasTacLight ? 420 : 285) * this.cam.zoom;
        const spread = hasTacLight ? 0.50 : 0.38;
        const ang = p.aimAngle || 0;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bGrad = ctx.createRadialGradient(srcScr.x, srcScr.y, 4, srcScr.x, srcScr.y, beamR);
        bGrad.addColorStop(0, 'rgba(255, 250, 220, 0.22)');
        bGrad.addColorStop(0.6, 'rgba(245, 245, 225, 0.08)');
        bGrad.addColorStop(1, 'rgba(245, 245, 225, 0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(srcScr.x, srcScr.y);
        ctx.arc(srcScr.x, srcScr.y, beamR, ang - spread, ang + spread);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 따뜻한 호박색 빛 번짐(Additive Warm Halo)
      if (tint.alpha > 0.18 && warmGlows.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const gl of warmGlows) {
          const scr = this.worldToScreen(gl.x, gl.y);
          const sr = gl.r * this.cam.zoom;
          const grad = ctx.createRadialGradient(scr.x, scr.y, 4, scr.x, scr.y, sr);
          grad.addColorStop(0, `rgba(${gl.col}, ${gl.a})`);
          grad.addColorStop(1, `rgba(${gl.col}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(scr.x, scr.y, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 어둠 속에서도 번뜩이는 멧돼지/곰의 붉은 안광 연출!!
      if (world.threat && world.threat.active && tint.alpha > 0.5) {
        const th = world.threat;
        const eyeY = th.type === 'bear' ? th.y - 44 : th.y - 22;
        const eyeX = th.x + (th.facing || 1) * (th.type === 'bear' ? 32 : 20);
        const scr = this.worldToScreen(eyeX, eyeY);
        ctx.save();
        ctx.fillStyle = '#ff3824';
        ctx.shadowColor = '#ff3824';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(scr.x - 3, scr.y, 2.6, 0, Math.PI * 2);
        ctx.arc(scr.x + 3, scr.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this._drawBearCompass(ctx, world);
    }

    _drawBearCompass(ctx, world) {
      // 곰/멧돼지 습격 시 내 지프 차량 방향과 거리를 알려주는 생존 나침반 표시
      if (!world.threat || !world.threat.active || world.state.player.inJeep || !world.jeep) return;
      const p = world.state.player;
      const d = Math.hypot(world.jeep.x - p.x, world.jeep.y - p.y);
      const ang = Math.atan2(world.jeep.y - p.y, world.jeep.x - p.x);
      const pScr = this.worldToScreen(p.x, p.y - 30);

      const indX = pScr.x + Math.cos(ang) * 58;
      const indY = pScr.y + Math.sin(ang) * 58;

      ctx.save();
      ctx.translate(indX, indY);
      ctx.fillStyle = world.threat.type === 'bear' ? 'rgba(255, 75, 75, 0.92)' : 'rgba(232, 176, 84, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-48, -13, 96, 24, 12);
      ctx.fill();
      ctx.font = 'bold 11.5px "Pretendard", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🚙 차 ${Math.round(d / 18)}m`, 0, -1);
      ctx.restore();
    }

    _drawWeatherScreenOverlay(ctx, world) {
      // 물안개 연출
      if (world.state.weather === 'mist' || (world.state.timeOfDay >= 5.0 && world.state.timeOfDay <= 7.5)) {
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const mx = ((this.time * (14 + i * 5) + i * 320) % (this.width + 500)) - 250;
          const my = this.height * (0.28 + i * 0.18);
          const grad = ctx.createRadialGradient(mx, my, 20, mx, my, 280);
          grad.addColorStop(0, 'rgba(225, 238, 245, 0.14)');
          grad.addColorStop(1, 'rgba(225, 238, 245, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, this.width, this.height);
        }
        ctx.restore();
      }

      // 비 / 눈 / 꽃잎 / 단풍잎 파티클
      ctx.save();
      for (const wp of this.weatherParticles) {
        if (wp.mode === 'rain') {
          ctx.strokeStyle = 'rgba(200, 224, 245, 0.48)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(wp.x, wp.y);
          ctx.lineTo(wp.x - 4, wp.y + 16);
          ctx.stroke();
        } else if (wp.mode === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.beginPath();
          ctx.arc(wp.x, wp.y, 2.4 * wp.spd, 0, Math.PI * 2);
          ctx.fill();
        } else if (wp.mode === 'petal') {
          ctx.fillStyle = 'rgba(255, 205, 220, 0.78)';
          ctx.beginPath();
          ctx.ellipse(wp.x, wp.y, 3.5, 2, wp.phase + this.time, 0, Math.PI * 2);
          ctx.fill();
        } else if (wp.mode === 'leaf') {
          ctx.fillStyle = 'rgba(218, 112, 48, 0.75)';
          ctx.beginPath();
          ctx.ellipse(wp.x, wp.y, 4, 2.2, wp.phase + this.time, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  window.NojiRenderer = new NojiRenderer();
})();
