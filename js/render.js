// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - DNF-Scale Close-Up 2.5D Renderer
// 확대/축소 없는 고정 클로즈업 2.5D 시점 · 새벽녘 물가 물안개 · 실존 기어 렌더링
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

      // 확대/축소 기능 제거 -> 고정 클로즈업 2.5D 카메라
      this.cam = {
        x: 1420,
        y: 890,
        zoom: 1.0
      };

      // 고해상도 도트 지형 캐시 (1400 x 925 -> 2배 픽셀 매핑 2800 x 1850)
      this.groundCanvas = document.createElement('canvas');
      this.groundCanvas.width = 1400;
      this.groundCanvas.height = 925;
      this.groundKey = '';

      // 야간 다중 광원 & 후레쉬 콘 라이트맵
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');

      // 물가 전용 새벽 물안개 뱅크 캐시
      this.waterMistNodes = [];
      this.waterMistSpotKey = '';

      this.particles = [];
      this.weatherParticles = [];
      this.ripples = [];
      this.time = 0;
      this.zenMode = false;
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

      this.lightCanvas.width = Math.max(360, Math.floor(this.width * 0.5));
      this.lightCanvas.height = Math.max(200, Math.floor(this.height * 0.5));
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.width / 2) + this.cam.x,
        y: (sy - this.height / 2) + this.cam.y
      };
    }

    worldToScreen(wx, wy) {
      return {
        x: (wx - this.cam.x) + this.width / 2,
        y: (wy - this.cam.y) + this.height / 2
      };
    }

    // ========================================================================
    // 정교한 도트 지형 텍스처 빌드 (풀잎 결, 자갈밭, 모래, 들꽃 디더링)
    // ========================================================================
    _ensureGroundCache(world) {
      const season = world.getSeasonName();
      const key = `${world.state.currentSpotId}_${season}`;
      if (this.groundKey === key) return;
      this.groundKey = key;

      const gc = this.groundCanvas;
      const gctx = gc.getContext('2d');
      gctx.imageSmoothingEnabled = false;

      const spot = world.getCurrentSpot();
      const pal = Object.assign({}, spot.groundPalette);
      const cc = world.campCenter;

      if (spot.id !== 'daegwallyeong_snow') {
        if (season === '봄') {
          pal.grass = lerpColor(pal.grass, '#5b8744', 0.35);
          pal.grassAlt = lerpColor(pal.grassAlt, '#4e7539', 0.35);
        } else if (season === '가을') {
          pal.grass = lerpColor(pal.grass, '#6e6538', 0.42);
          pal.grassAlt = lerpColor(pal.grassAlt, '#5e552f', 0.42);
        } else if (season === '겨울') {
          pal.grass = lerpColor(pal.grass, '#bdcbd1', 0.68);
          pal.grassAlt = lerpColor(pal.grassAlt, '#aebdc4', 0.68);
        }
      }

      const step = 3;
      for (let gy = 0; gy < gc.height; gy += step) {
        for (let gx = 0; gx < gc.width; gx += step) {
          const wx = gx * 2;
          const wy = gy * 2;
          const wf = world.getWaterFactor(wx, wy);
          const n1 = Math.sin(wx * 0.021 + wy * 0.015) * 0.5 + Math.cos(wx * 0.013 - wy * 0.023) * 0.5;
          const n2 = ((gx * 73 ^ gy * 139) & 15) / 15 - 0.5;

          let col = pal.grass;
          if (wf > 0.48) {
            col = n2 > 0.25 ? lerpColor(pal.waterDeep, '#153042', 0.25) : pal.waterDeep;
          } else if (wf > 0.0) {
            col = lerpColor(pal.waterShallow, pal.waterDeep, Math.min(1, wf / 0.48));
          } else if (spot.waterType === 'beach' && wf > -0.95) {
            col = n1 + n2 * 0.3 > 0.15 ? pal.sand : lerpColor(pal.sand, pal.dirt, 0.2);
          } else if (wf > -0.38) {
            col = n1 + n2 * 0.4 > 0.1 ? pal.pebble : lerpColor(pal.pebble, pal.sand, 0.32);
          } else if (wf > -0.60) {
            col = n1 > 0 ? pal.sand : lerpColor(pal.sand, pal.grass, 0.48);
          } else {
            const dCamp = Math.hypot(wx - cc.x, wy - cc.y);
            if (dCamp < 245 + n1 * 34) {
              col = lerpColor(pal.dirt, pal.grass, Math.max(0, (dCamp - 125) / 145));
            } else {
              col = (n1 + n2 * 0.35) > 0.1 ? pal.grass : pal.grassAlt;
            }
          }
          gctx.fillStyle = col;
          gctx.fillRect(gx, gy, step, step);
        }
      }

      // 풍성한 도트 잔디 포기와 강변 조약돌, 낙엽, 들꽃 디테일
      for (let i = 0; i < 4200; i++) {
        const gx = (i * 227 + 19) % gc.width;
        const gy = (i * 389 + 53) % gc.height;
        const wx = gx * 2;
        const wy = gy * 2;
        const wf = world.getWaterFactor(wx, wy);
        if (wf > -0.04) continue;

        if (wf > -0.40) {
          // 입체 강자갈 도트 (명암 2톤!)
          gctx.fillStyle = i % 3 === 0 ? '#a8a59d' : '#63625d';
          gctx.fillRect(gx, gy, 3, 2);
          gctx.fillStyle = 'rgba(255,255,255,0.22)';
          gctx.fillRect(gx, gy, 2, 1);
        } else if (spot.id !== 'daegwallyeong_snow' && season !== '겨울') {
          if (i % 17 === 0) {
            // 야생화 & 클로버 도트
            gctx.fillStyle = season === '봄' ? '#ffd6e3' : (season === '가을' ? '#e89b3c' : '#fff3b0');
            gctx.fillRect(gx, gy, 2, 2);
            gctx.fillStyle = '#3b6636';
            gctx.fillRect(gx, gy + 2, 2, 1);
          } else {
            // 도트 풀잎 결 (DNF 잔디 질감!)
            gctx.fillStyle = pal.grassHighlight || '#5c804d';
            gctx.fillRect(gx, gy, 1, 3);
            gctx.fillRect(gx + 2, gy + 1, 1, 2);
          }
        }
      }

      // 물가 전용 새벽 물안개 앵커 포인트 생성
      this._buildWaterMistNodes(world);
    }

    _buildWaterMistNodes(world) {
      if (this.waterMistSpotKey === world.state.currentSpotId && this.waterMistNodes.length > 0) return;
      this.waterMistSpotKey = world.state.currentSpotId;
      this.waterMistNodes = [];

      // 수면 바로 위와 물가 자갈밭 경계(wf: -0.55 ~ +0.85)에만 물안개 뱅크 배치!
      for (let i = 0; i < 180 && this.waterMistNodes.length < 36; i++) {
        const wx = 120 + ((i * 331) % (world.width - 240));
        const wy = 160 + ((i * 277 + 91) % (world.height - 240));
        const wf = world.getWaterFactor(wx, wy);
        if (wf >= -0.55 && wf <= 0.88) {
          this.waterMistNodes.push({
            baseX: wx,
            baseY: wy,
            rx: 155 + (i % 5) * 42,
            ry: 54 + (i % 4) * 18,
            speed: 12 + (i % 4) * 6,
            phase: i * 0.9
          });
        }
      }
    }

    // ========================================================================
    // 메인 렌더링 파이프라인
    // ========================================================================
    render(world, dt) {
      if (!this.ctx) return;
      this.time += dt;
      this._ensureGroundCache(world);

      const p = world.state.player;
      let targetCamX = p.inJeep && world.jeep ? world.jeep.x : p.x;
      let targetCamY = (p.inJeep && world.jeep ? world.jeep.y : p.y) - 42;

      if (this.zenMode) {
        const fire = world.getPlacedGearList().find((g) => world.getGearInfo(g.gearId)?.category === 'fire' && g.lit);
        const cx = fire ? (fire.x * 0.6 + p.x * 0.4) : p.x;
        const cy = fire ? (fire.y * 0.6 + p.y * 0.4) : p.y;
        targetCamX = cx + Math.sin(this.time * 0.18) * 32;
        targetCamY = cy - 36 + Math.cos(this.time * 0.14) * 14;
      }

      const halfW = this.width / 2;
      const halfH = this.height / 2;
      targetCamX = Math.max(halfW, Math.min(world.width - halfW, targetCamX));
      targetCamY = Math.max(halfH, Math.min(world.height - halfH, targetCamY));
      if (halfW * 2 >= world.width) targetCamX = world.width / 2;
      if (halfH * 2 >= world.height) targetCamY = world.height / 2;

      this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 6.0);
      this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 6.0);

      const shakeX = world.screenShake > 0 ? (Math.random() - 0.5) * 18 * world.screenShake : 0;
      const shakeY = world.screenShake > 0 ? (Math.random() - 0.5) * 18 * world.screenShake : 0;

      this._updateParticles(world, dt);

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = '#141d18';
      ctx.fillRect(0, 0, this.width, this.height);

      // 월드 공간 진입 (고정 1:1 클로즈업 2.5D 시점)
      ctx.save();
      ctx.translate(Math.round(this.width / 2 + shakeX - this.cam.x), Math.round(this.height / 2 + shakeY - this.cam.y));

      // 1) 고디테일 도트 지형 베이스
      ctx.drawImage(this.groundCanvas, 0, 0, world.width, world.height);

      // 2) 수면 물결 · 파도 포말 · 낚시 찌
      this._drawWaterEffects(ctx, world);

      // 3) 새벽녘 물가 전용 하층 물안개 (수면 바로 위로 깔리는 안개!)
      this._drawDawnWaterMist(ctx, world, 0.65);

      // 4) 발자국 & 타프 바닥 그늘
      this._drawGroundOverlays(ctx, world);

      // 5) 2.5D 깊이 정렬(Y-Sort) 오브젝트 (지프, 실존 기어, 주인공, 서연, 하늘이, 숲 나무, 맹수)
      this._drawYSortedEntities(ctx, world);

      // 6) 새벽녘 물가 상층 물안개 (발목과 바위 사이로 스며드는 입체 안개!)
      this._drawDawnWaterMist(ctx, world, 0.42);

      // 7) 모닥불 불티 & 난로 연기 파티클
      this._drawWorldParticles(ctx);

      // 8) 배치 프리뷰
      if (world.placement.active) {
        this._drawPlacementPreview(ctx, world);
      }

      // 9) 플로팅 텍스트
      this._drawFloatingTexts(ctx, world);

      ctx.restore();

      // 10) 칠흑 같은 야간 어둠 & 후레쉬 부채꼴 광선 & 페트로막스/화로 난색 조명 패스
      this._drawLightingPass(ctx, world);

      // 11) 비·눈·단풍잎·꽃잎 날씨 연출
      this._drawWeatherScreenOverlay(ctx, world);

      ctx.restore();
    }

    // ========================================================================
    // 새벽녘(04:30 ~ 08:30) 및 안개 날씨 시 물가 주변에 피어오르는 입체 물안개!
    // ========================================================================
    _drawDawnWaterMist(ctx, world, layerScale) {
      const intensity = world.getDawnMistIntensity();
      if (intensity <= 0.02 || !this.waterMistNodes.length) return;

      const alphaBase = intensity * 0.30 * layerScale;
      ctx.save();
      for (let i = 0; i < this.waterMistNodes.length; i++) {
        const m = this.waterMistNodes[i];
        const driftX = Math.sin(this.time * 0.22 + m.phase) * 55 + ((this.time * m.speed) % 140) - 70;
        const driftY = Math.cos(this.time * 0.18 + m.phase) * 14;
        const mx = m.baseX + driftX;
        const my = m.baseY + driftY;

        // 화면 밖 컬링
        if (mx + m.rx < this.cam.x - this.width * 0.6 || mx - m.rx > this.cam.x + this.width * 0.6) continue;
        if (my + m.ry < this.cam.y - this.height * 0.6 || my - m.ry > this.cam.y + this.height * 0.6) continue;

        const pulse = 0.82 + Math.sin(this.time * 0.6 + m.phase) * 0.18;
        const grad = ctx.createRadialGradient(mx, my, m.ry * 0.15, mx, my, m.rx);
        grad.addColorStop(0, `rgba(232, 244, 252, ${alphaBase * pulse})`);
        grad.addColorStop(0.55, `rgba(215, 234, 246, ${alphaBase * 0.55 * pulse})`);
        grad.addColorStop(1, 'rgba(215, 234, 246, 0)');

        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1, m.ry / m.rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawWaterEffects(ctx, world) {
      const spot = world.getCurrentSpot();
      const isNight = world.isNightTime();
      const isSunset = world.state.timeOfDay >= 16.8 && world.state.timeOfDay <= 19.2;

      ctx.save();
      for (let i = 0; i < 65; i++) {
        const wx = ((i * 271 + Math.floor(this.time * 18 * (spot.waterType === 'river' ? 1.2 : 0.4))) % (world.width - 200)) + 100;
        const wy = ((i * 193) % (world.height - 180)) + 90;
        const wf = world.getWaterFactor(wx, wy);
        if (wf <= 0.05) continue;

        const waveOffset = Math.sin(this.time * 2.1 + i) * 14;
        const alpha = 0.16 + Math.sin(this.time * 1.8 + i * 1.7) * 0.08;
        ctx.fillStyle = isSunset
          ? `rgba(255, 186, 115, ${alpha * 1.6})`
          : (isNight ? `rgba(190, 222, 255, ${alpha})` : `rgba(255, 255, 255, ${alpha})`);
        ctx.fillRect(Math.round(wx + waveOffset - 16), Math.round(wy), 32, 3);
      }

      if (spot.waterType === 'beach') {
        const surfShift = Math.sin(this.time * 1.15) * 16;
        ctx.strokeStyle = 'rgba(255, 252, 242, 0.38)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let x = 80; x <= world.width - 80; x += 36) {
          const sy = 1255 + Math.sin(x * 0.0024) * 58 + Math.sin(x * 0.008) * 20 + surfShift;
          if (x === 80) ctx.moveTo(x, sy);
          else ctx.lineTo(x, sy);
        }
        ctx.stroke();
      }

      for (const rp of this.ripples) {
        ctx.strokeStyle = `rgba(225, 245, 255, ${rp.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 시마노 낚싯줄 & 도트 찌
      if (world.fishing.active) {
        const p = world.state.player;
        const bx = world.fishing.bobberX;
        const by = world.fishing.bobberY + (world.fishing.phase === 'bite' ? Math.sin(this.time * 28) * 7 + 4 : Math.sin(this.time * 3.5) * 3);

        ctx.strokeStyle = 'rgba(240, 248, 255, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const rodTipX = p.x + p.facing * 62;
        const rodTipY = p.y - 126;
        ctx.moveTo(rodTipX, rodTipY);
        ctx.quadraticCurveTo((rodTipX + bx) * 0.5, Math.min(rodTipY, by) + 32, bx, by);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(bx - 5), Math.round(by - 4), 10, 8);
        ctx.fillStyle = '#ff4d3d';
        ctx.fillRect(Math.round(bx - 5), Math.round(by - 8), 10, 5);

        if (world.fishing.phase === 'bite') {
          ctx.strokeStyle = 'rgba(255, 223, 107, 0.9)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(bx, by + 2, 18 + Math.sin(this.time * 16) * 5, 10, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawGroundOverlays(ctx, world) {
      for (const fp of world.footprints) {
        ctx.fillStyle = `rgba(35, 30, 24, ${fp.alpha * 0.38})`;
        ctx.fillRect(Math.round(fp.x - 4), Math.round(fp.y - 2), 8, 4);
      }

      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || info.category !== 'tarp') return;
        ctx.fillStyle = 'rgba(12, 18, 14, 0.22)';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y + 18, info.coverRadius * 0.94, info.coverRadius * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      const p = world.state.player;
      if (p.targetX !== null && p.targetY !== null) {
        ctx.strokeStyle = 'rgba(255, 236, 179, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.targetX, p.targetY, 16 + Math.sin(this.time * 5) * 3, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // ========================================================================
    // 2.5D Y-Sorting 렌더링
    // ========================================================================
    _drawYSortedEntities(ctx, world) {
      const list = [];
      const sprites = window.NojiSprites;

      world.rocks.forEach((r) => {
        list.push({ y: r.y, draw: () => sprites.drawPixelRock(ctx, r) });
      });

      world.forageNodes.forEach((f) => {
        list.push({ y: f.y, draw: () => this._drawForageNode(ctx, world, f) });
      });

      world.cleanNodes.forEach((c) => {
        list.push({ y: c.y, draw: () => this._drawCleanNode(ctx, c) });
      });

      if (world.jeep) {
        list.push({ y: world.jeep.y, draw: () => sprites.drawJeepXJ(ctx, world, this.time) });
      }

      if (world.npcVisit && world.npcVisit.active) {
        list.push({ y: world.npcVisit.y, draw: () => sprites.drawNPCCamp(ctx, world, this.time) });
      }

      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'tarp') {
          list.push({ y: g.y + 72, draw: () => this._drawRealTarp(ctx, world, g, info) });
        } else {
          list.push({ y: g.y, draw: () => sprites.drawPlacedGear(ctx, world, g, info, this.time) });
        }
      });

      const season = world.getSeasonName();
      world.trees.forEach((t) => {
        list.push({ y: t.y, draw: () => sprites.drawPixelTree(ctx, world, t, season, this.time) });
      });

      world.wildlifeEntities.forEach((w) => {
        list.push({ y: w.y, draw: () => this._drawWildlife(ctx, w) });
      });

      if (world.threat && world.threat.active) {
        list.push({ y: world.threat.y, draw: () => sprites.drawThreat(ctx, world, this.time) });
      }

      // 동행/결혼 중인 한서연
      if (world.seoyeonEntity) {
        list.push({
          y: world.seoyeonEntity.y,
          draw: () => sprites.drawSeoyeon(ctx, world, world.seoyeonEntity, this.time)
        });
      }

      // 결혼 후 함께 캠핑하는 아이 하늘이
      if (world.childEntity) {
        list.push({
          y: world.childEntity.y,
          draw: () => sprites.drawChildHaneul(ctx, world, world.childEntity, this.time)
        });
      }

      // 고디테일 주인공
      if (world.state.player.pose !== 'sleep') {
        list.push({
          y: world.state.player.y,
          draw: () => sprites.drawProtagonist(ctx, world, this.time)
        });
      }

      list.sort((a, b) => a.y - b.y);
      for (let i = 0; i < list.length; i++) {
        list[i].draw();
      }
    }

    _drawRealTarp(ctx, world, g, info) {
      const p = world.state.player;
      const under = Math.hypot(p.x - g.x, p.y - g.y) < info.coverRadius * 0.9;
      const alpha = under ? 0.42 : 0.88;
      const w = info.id === 'recta_tarp' ? 340 : 285;
      const roofY = -148;

      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));

      // 레드 가이라인 스트링 & 타프 폴대
      ctx.strokeStyle = 'rgba(220, 65, 55, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, roofY + 12); ctx.lineTo(-w * 0.65, 22);
      ctx.moveTo(w * 0.5, roofY + 12); ctx.lineTo(w * 0.65, 22);
      ctx.stroke();

      ctx.fillStyle = info.id === 'recta_tarp' ? '#8c6239' : '#b02a2a'; // 노르디스크 우드폴 vs 힐레베르그 레드폴!
      ctx.fillRect(Math.round(-w * 0.49), roofY, 6, -roofY + 16);
      ctx.fillRect(Math.round(w * 0.49 - 6), roofY, 6, -roofY + 16);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = info.color;
      ctx.beginPath();
      if (info.id === 'recta_tarp') {
        ctx.moveTo(-w * 0.52, roofY);
        ctx.lineTo(w * 0.52, roofY);
        ctx.lineTo(w * 0.58, roofY + 86);
        ctx.lineTo(-w * 0.58, roofY + 86);
      } else {
        ctx.moveTo(-w * 0.5, roofY + 6);
        ctx.quadraticCurveTo(0, roofY - 18, w * 0.5, roofY + 6);
        ctx.lineTo(w * 0.58, roofY + 68);
        ctx.quadraticCurveTo(0, roofY + 84, -w * 0.58, roofY + 68);
      }
      ctx.closePath();
      ctx.fill();

      // 리지라인 보강 웨빙 디테일
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    _drawForageNode(ctx, world, f) {
      const item = window.NojiData.ITEMS[f.itemId];
      if (!item) return;
      const near = Math.hypot(world.state.player.x - f.x, world.state.player.y - f.y) < 105;
      const bobY = Math.sin(this.time * 2.5 + f.bob) * 3;

      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (near && !this.zenMode) {
        ctx.strokeStyle = 'rgba(255, 236, 168, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 5, 24, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.font = '28px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.icon, 0, -8 + bobY);
      ctx.restore();
    }

    _drawCleanNode(ctx, c) {
      ctx.save();
      ctx.translate(Math.round(c.x), Math.round(c.y));
      ctx.fillStyle = 'rgba(50, 45, 38, 0.68)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(158, 247, 167, 0.88)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (!this.zenMode) {
        ctx.font = 'bold 13px "Pretendard", sans-serif';
        ctx.fillStyle = '#c8f7cb';
        ctx.textAlign = 'center';
        ctx.fillText('🧹 클린 정리', 0, -16);
      }
      ctx.restore();
    }

    _drawWildlife(ctx, w) {
      const info = window.NojiData.WILDLIFE[w.id];
      if (!info) return;

      ctx.save();
      ctx.translate(Math.round(w.x), Math.round(w.y));

      if (w.id === 'firefly') {
        const glow = 0.45 + Math.sin(this.time * 5 + w.life) * 0.4;
        ctx.fillStyle = `rgba(182, 255, 120, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, -16 + Math.sin(this.time * 3) * 7, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2ffd9';
        ctx.fillRect(-2, Math.round(-18 + Math.sin(this.time * 3) * 7), 4, 4);
      } else {
        const hopY = Math.abs(Math.sin(w.hop)) * 6;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.scale(w.facing, 1);
        ctx.font = '34px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(info.icon, 0, -14 - hopY);
        ctx.restore();

        if (!this.zenMode) {
          if (!w.observed) {
            ctx.font = 'bold 12px "Pretendard", sans-serif';
            ctx.fillStyle = '#ffe999';
            ctx.textAlign = 'center';
            ctx.fillText('✨NEW', 0, -40 - hopY);
          } else if (w.interacted) {
            ctx.font = '13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('💚', 0, -38 - hopY);
          }
        }
      }
      ctx.restore();
    }

    _drawPlacementPreview(ctx, world) {
      const pl = world.placement;
      const info = world.getGearInfo(pl.gearId);
      if (!info) return;
      const valid = world.canPlaceGearAt(pl.gearId, pl.x, pl.y);

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));

      const r = info.category === 'tarp' ? info.coverRadius : info.radius + 14;
      ctx.fillStyle = valid ? 'rgba(144, 238, 144, 0.22)' : 'rgba(255, 99, 99, 0.28)';
      ctx.strokeStyle = valid ? 'rgba(175, 255, 175, 0.88)' : 'rgba(255, 120, 120, 0.92)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, r, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '36px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.icon, 0, -16);

      ctx.font = 'bold 14px "Pretendard", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(valid ? '클릭하여 피칭/설치 (ESC 취소)' : '설치 불가 위치', 0, -48);
      ctx.restore();
    }

    _drawFloatingTexts(ctx, world) {
      ctx.save();
      ctx.font = 'bold 15px "Pretendard", "Apple SD Gothic Neo", sans-serif';
      ctx.textAlign = 'center';
      for (const ft of world.floatingTexts) {
        const a = Math.min(1, ft.life);
        ctx.fillStyle = `rgba(0,0,0,${a * 0.65})`;
        ctx.fillText(ft.text, ft.x + 1, ft.y + 2);
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = a;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    // ========================================================================
    // 파티클 & 조명 패스 (칠흑 같은 밤 + 오라이트 후레쉬 부채꼴 빔)
    // ========================================================================
    _updateParticles(world, dt) {
      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'fire' && g.lit && Math.random() < dt * 11) {
          const isStove = info.id === 'wood_stove';
          this.particles.push({
            x: g.x + (isStove ? 18 : (Math.random() * 20 - 10)),
            y: g.y + (isStove ? -162 : -32),
            vx: (Math.random() - 0.35) * 20,
            vy: -34 - Math.random() * 24,
            size: isStove ? (6 + Math.random() * 6) : (3 + Math.random() * 3),
            life: 1.5 + Math.random() * 0.9,
            maxLife: 2.3,
            type: isStove || Math.random() < 0.42 ? 'smoke' : 'spark',
            flameType: g.flameType || 'warm'
          });
        }
      });

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.type === 'smoke') pt.size += dt * 6.5;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      if (world.state.weather === 'rain' && Math.random() < dt * 20) {
        const rx = this.cam.x + (Math.random() - 0.5) * this.width;
        const ry = this.cam.y + (Math.random() - 0.5) * this.height;
        if (world.getWaterFactor(rx, ry) > 0.05) {
          this.ripples.push({ x: rx, y: ry, r: 3, alpha: 0.65 });
        }
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += dt * 30;
        rp.alpha -= dt * 0.65;
        if (rp.alpha <= 0) this.ripples.splice(i, 1);
      }

      const wType = world.state.weather;
      const season = world.getSeasonName();
      let desiredCount = 0;
      let mode = 'none';

      if (wType === 'rain') { desiredCount = 105; mode = 'rain'; }
      else if (wType === 'snow') { desiredCount = 85; mode = 'snow'; }
      else if (season === '가을' || season === '봄' || wType === 'breeze') {
        desiredCount = 24;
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
      if (this.weatherParticles.length > desiredCount) this.weatherParticles.length = desiredCount;

      for (const wp of this.weatherParticles) {
        wp.mode = mode;
        if (mode === 'rain') {
          wp.x -= dt * 130 * wp.spd;
          wp.y += dt * 620 * wp.spd;
        } else if (mode === 'snow') {
          wp.x += Math.sin(this.time * 1.5 + wp.phase) * dt * 28;
          wp.y += dt * 72 * wp.spd;
        } else {
          wp.x += (32 + Math.sin(this.time + wp.phase) * 20) * dt;
          wp.y += dt * 40 * wp.spd;
        }
        if (wp.y > this.height + 15) { wp.y = -12; wp.x = Math.random() * (this.width + 120); }
        if (wp.x < -20) wp.x = this.width + 15;
        if (wp.x > this.width + 20) wp.x = -15;
      }
    }

    _drawWorldParticles(ctx) {
      for (const pt of this.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        if (pt.type === 'smoke') {
          ctx.fillStyle = `rgba(218, 225, 232, ${a * 0.25})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = pt.flameType === 'ocean'
            ? `rgba(130, 255, 230, ${a})`
            : `rgba(255, 212, 110, ${a})`;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.round(pt.size), Math.round(pt.size));
        }
      }
    }

    _getAmbientTint(timeOfDay, weather) {
      let r = 8, g = 11, b = 22, a = 0;

      if (timeOfDay >= 5.0 && timeOfDay < 7.3) {
        const t = (timeOfDay - 5.0) / 2.3;
        r = Math.round(lerp(18, 235, t));
        g = Math.round(lerp(28, 218, t));
        b = Math.round(lerp(56, 200, t));
        a = lerp(0.76, 0.05, t);
      } else if (timeOfDay >= 7.3 && timeOfDay < 16.5) {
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
          a = lerp(0.24, 0.955, t2);
        }
      } else {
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
        const lr = radiusWorld * sxRatio;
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

      const punchCone = (wx, wy, angle, rangeWorld, halfSpread, strength) => {
        const scr = this.worldToScreen(wx, wy);
        const lx = scr.x * sxRatio;
        const ly = scr.y * syRatio;
        const lr = rangeWorld * sxRatio;

        [
          { multSpread: 1.28, multAlpha: 0.35 },
          { multSpread: 1.08, multAlpha: 0.65 },
          { multSpread: 0.88, multAlpha: 1.0 }
        ].forEach((layer) => {
          const grad = lctx.createRadialGradient(lx, ly, 3, lx, ly, lr);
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

      if (p.inJeep && world.jeep) {
        punchLight(world.jeep.x, world.jeep.y - 26, 155, 0.94);
        punchCone(world.jeep.x + 98, world.jeep.y - 22, 0.05, 580, 0.48, 0.99);
        warmGlows.push({ x: world.jeep.x, y: world.jeep.y - 26, r: 125, col: '255, 215, 130', a: 0.22 });
      } else if (p.flashlightOn && (p.flashlightBattery || 0) > 0) {
        const beamRange = hasTacLight ? 620 : 435;
        const spread = hasTacLight ? 0.54 : 0.42;
        punchLight(p.x, p.y - 48, 62, 0.78);
        punchCone(p.x + p.facing * 18, p.y - 58, p.aimAngle || 0, beamRange, spread, 0.99);
      } else {
        punchLight(p.x, p.y - 36, 40, 0.24);
      }

      if (world.jeep && !p.inJeep) {
        punchLight(world.jeep.x - 102, world.jeep.y - 24, 52, 0.50);
        warmGlows.push({ x: world.jeep.x - 102, y: world.jeep.y - 24, r: 42, col: '255, 110, 55', a: 0.24 });
      }

      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'fire' && g.lit) {
          const flicker = 1 + Math.sin(this.time * 11 + g.x) * 0.04;
          const r = (255 + (g.fuel || 50) * 1.2) * flicker;
          punchLight(g.x, g.y - 16, r, 0.97);
          warmGlows.push({
            x: g.x,
            y: g.y - 16,
            r: r * 0.85,
            col: g.flameType === 'ocean' ? '80, 240, 210' : '255, 172, 82',
            a: 0.23
          });
        } else if (info.category === 'light') {
          const r = info.lightRadius || 220;
          punchLight(g.x, g.y - 32, r, 0.96);
          warmGlows.push({ x: g.x, y: g.y - 32, r: r * 0.82, col: '255, 212, 125', a: 0.22 });
        } else if (info.category === 'shelter' && tint.alpha > 0.4) {
          punchLight(g.x, g.y - 16, 95, 0.65);
          warmGlows.push({ x: g.x, y: g.y - 16, r: 78, col: '255, 210, 125', a: 0.14 });
        }
      });

      if (world.npcVisit && world.npcVisit.active) {
        punchLight(world.npcVisit.x, world.npcVisit.y, 225, 0.95);
        warmGlows.push({ x: world.npcVisit.x, y: world.npcVisit.y, r: 180, col: '255, 180, 90', a: 0.22 });
      }

      world.wildlifeEntities.forEach((w) => {
        if (w.id === 'firefly') punchLight(w.x, w.y - 16, 56, 0.74);
      });

      lctx.restore();

      ctx.drawImage(this.lightCanvas, 0, 0, this.width, this.height);

      // 오라이트 후레쉬 볼류메트릭 빛줄기
      if (!p.inJeep && p.flashlightOn && (p.flashlightBattery || 0) > 0 && tint.alpha > 0.25) {
        const srcScr = this.worldToScreen(p.x + p.facing * 24, p.y - 60);
        const beamR = hasTacLight ? 600 : 415;
        const spread = hasTacLight ? 0.50 : 0.38;
        const ang = p.aimAngle || 0;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bGrad = ctx.createRadialGradient(srcScr.x, srcScr.y, 6, srcScr.x, srcScr.y, beamR);
        bGrad.addColorStop(0, 'rgba(255, 250, 220, 0.24)');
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

      if (tint.alpha > 0.18 && warmGlows.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const gl of warmGlows) {
          const scr = this.worldToScreen(gl.x, gl.y);
          const grad = ctx.createRadialGradient(scr.x, scr.y, 6, scr.x, scr.y, gl.r);
          grad.addColorStop(0, `rgba(${gl.col}, ${gl.a})`);
          grad.addColorStop(1, `rgba(${gl.col}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(scr.x, scr.y, gl.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 어둠 속 멧돼지/곰 붉은 안광
      if (world.threat && world.threat.active && tint.alpha > 0.5) {
        const th = world.threat;
        const eyeY = th.type === 'bear' ? th.y - 84 : th.y - 38;
        const eyeX = th.x + (th.facing || 1) * (th.type === 'bear' ? 62 : 38);
        const scr = this.worldToScreen(eyeX, eyeY);
        ctx.save();
        ctx.fillStyle = '#ff3824';
        ctx.shadowColor = '#ff3824';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(scr.x - 4, scr.y, 3.5, 0, Math.PI * 2);
        ctx.arc(scr.x + 4, scr.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this._drawBearCompass(ctx, world);
    }

    _drawBearCompass(ctx, world) {
      if (!world.threat || !world.threat.active || world.state.player.inJeep || !world.jeep) return;
      const p = world.state.player;
      const d = Math.hypot(world.jeep.x - p.x, world.jeep.y - p.y);
      const ang = Math.atan2(world.jeep.y - p.y, world.jeep.x - p.x);
      const pScr = this.worldToScreen(p.x, p.y - 68);

      const indX = pScr.x + Math.cos(ang) * 92;
      const indY = pScr.y + Math.sin(ang) * 92;

      ctx.save();
      ctx.translate(indX, indY);
      ctx.fillStyle = world.threat.type === 'bear' ? 'rgba(255, 65, 65, 0.94)' : 'rgba(232, 176, 84, 0.90)';
      ctx.beginPath();
      ctx.roundRect(-54, -15, 108, 28, 14);
      ctx.fill();
      ctx.font = 'bold 13px "Pretendard", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🚙 지프 ${Math.round(d / 28)}m`, 0, -1);
      ctx.restore();
    }

    _drawWeatherScreenOverlay(ctx, world) {
      ctx.save();
      for (const wp of this.weatherParticles) {
        if (wp.mode === 'rain') {
          ctx.strokeStyle = 'rgba(200, 224, 245, 0.50)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(wp.x, wp.y);
          ctx.lineTo(wp.x - 5, wp.y + 20);
          ctx.stroke();
        } else if (wp.mode === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), Math.round(3.5 * wp.spd), Math.round(3.5 * wp.spd));
        } else if (wp.mode === 'petal') {
          ctx.fillStyle = 'rgba(255, 205, 220, 0.82)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 5, 4);
        } else if (wp.mode === 'leaf') {
          ctx.fillStyle = 'rgba(222, 112, 46, 0.80)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 6, 4);
        }
      }
      ctx.restore();
    }
  }

  window.NojiRenderer = new NojiRenderer();
})();
