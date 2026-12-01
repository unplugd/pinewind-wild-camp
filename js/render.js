// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Diablo-Style 2.5D Isometric Realistic Renderer
// 2:1 아이소메트릭 지형 입체 릴리프 · 1.5px 세밀 디더링 · 키아로스쿠로 대기 비네팅 ·
// 새벽녘 물안개 · 야간 칠흑 후레쉬 콘 라이트맵 · 아이소메트릭 배치 그리드
// ============================================================================
(function () {
  'use strict';

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mixRgb(c1, c2, t) {
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * t),
      Math.round(c1[1] + (c2[1] - c1[1]) * t),
      Math.round(c1[2] + (c2[2] - c1[2]) * t)
    ];
  }

  function packAbgr(rgb) {
    return (255 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0];
  }

  const BAYER4 = [
    0 / 16,  8 / 16,  2 / 16, 10 / 16,
    12 / 16, 4 / 16, 14 / 16,  6 / 16,
    3 / 16, 11 / 16,  1 / 16,  9 / 16,
    15 / 16, 7 / 16, 13 / 16,  5 / 16
  ];

  class NojiRenderer {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;

      // 고정 1.0 클로즈업 2.5D 시점 (확대/축소 제거)
      this.cam = {
        x: 1420,
        y: 890,
        zoom: 1.0
      };

      // 초고밀도 도트 지형 버퍼 (1866 x 1233 -> 1.5px 세밀 픽셀 매핑!)
      this.groundCanvas = document.createElement('canvas');
      this.groundCanvas.width = 1866;
      this.groundCanvas.height = 1233;
      this.groundKey = '';

      // 야간 다중 광원 & 후레쉬 콘 라이트맵
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');

      // 물가 전용 새벽 물안개 뱅크
      this.waterMistNodes = [];
      this.waterMistSpotKey = '';

      this.particles = [];
      this.weatherParticles = [];
      this.ripples = [];
      this.touchPulses = [];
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

    spawnTouchFeedback(sx, sy) {
      this.touchPulses.push({ x: sx, y: sy, life: 0.28, maxLife: 0.28 });
    }

    // ========================================================================
    // 1.5px 초고밀도 Bayer 디더링 지형 텍스처 빌드 (기존 6px 사각 블록 -> 1.5px 세밀 픽셀!)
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
      const rawPal = spot.groundPalette;
      const cc = world.campCenter;

      let cGrass = hexToRgb(rawPal.grass);
      let cGrassAlt = hexToRgb(rawPal.grassAlt);
      let cGrassHi = hexToRgb(rawPal.grassHighlight || '#5c804d');
      const cDirt = hexToRgb(rawPal.dirt);
      const cDirtDark = mixRgb(cDirt, [28, 22, 16], 0.22);
      const cSand = hexToRgb(rawPal.sand);
      const cSandShade = mixRgb(cSand, cDirt, 0.28);
      const cPebble = hexToRgb(rawPal.pebble);
      const cPebbleDark = mixRgb(cPebble, [30, 34, 38], 0.26);
      const cWaterShallow = hexToRgb(rawPal.waterShallow);
      const cWaterDeep = hexToRgb(rawPal.waterDeep);
      const cWaterAbyss = mixRgb(cWaterDeep, [12, 26, 38], 0.32);

      if (spot.id !== 'daegwallyeong_snow') {
        if (season === '봄') {
          cGrass = mixRgb(cGrass, [64, 92, 48], 0.28);
          cGrassAlt = mixRgb(cGrassAlt, [46, 68, 35], 0.28);
          cGrassHi = mixRgb(cGrassHi, [92, 128, 66], 0.30);
        } else if (season === '가을') {
          cGrass = mixRgb(cGrass, [86, 74, 40], 0.38);
          cGrassAlt = mixRgb(cGrassAlt, [64, 54, 30], 0.38);
          cGrassHi = mixRgb(cGrassHi, [118, 98, 50], 0.38);
        } else if (season === '겨울') {
          cGrass = mixRgb(cGrass, [172, 186, 196], 0.68);
          cGrassAlt = mixRgb(cGrassAlt, [146, 160, 172], 0.68);
          cGrassHi = [212, 224, 232];
        }
      }

      const pGrass = packAbgr(cGrass);
      const pGrassAlt = packAbgr(cGrassAlt);
      const pGrassHi = packAbgr(cGrassHi);
      const pDirt = packAbgr(cDirt);
      const pDirtDark = packAbgr(cDirtDark);
      const pDirtBevel = packAbgr(mixRgb(cDirt, [168, 148, 118], 0.14));
      const pSand = packAbgr(cSand);
      const pSandShade = packAbgr(cSandShade);
      const pPebble = packAbgr(cPebble);
      const pPebbleDark = packAbgr(cPebbleDark);
      const pWaterShallow = packAbgr(cWaterShallow);
      const pWaterMid = packAbgr(mixRgb(cWaterShallow, cWaterDeep, 0.52));
      const pWaterDeep = packAbgr(cWaterDeep);
      const pWaterAbyss = packAbgr(cWaterAbyss);

      const W = gc.width;
      const H = gc.height;
      const scaleX = world.width / W;
      const scaleY = world.height / H;

      if (typeof gctx.createImageData === 'function') {
        const img = gctx.createImageData(W, H);
        const buf = new Uint32Array(img.data.buffer);
        const isBeach = spot.waterType === 'beach';

        for (let gy = 0; gy < H; gy++) {
          const wy = gy * scaleY;
          const rowOff = gy * W;
          const by = (gy & 3) << 2;

          for (let gx = 0; gx < W; gx++) {
            const wx = gx * scaleX;
            const dither = BAYER4[by | (gx & 3)] - 0.5;
            const wf = world.getWaterFactor(wx, wy);
            const n1 = Math.sin(wx * 0.018 + wy * 0.014) * 0.5 + Math.cos(wx * 0.011 - wy * 0.021) * 0.5;
            const nFine = Math.sin(wx * 0.085 - wy * 0.075) * 0.22;
            // 2:1 아이소메트릭 사선 지면 결 (디아블로식 미세 석재·토양 입체 릴리프)
            const isoFacet = (((gx + gy * 2) % 18 === 0) || (((gx - gy * 2) % 18 + 18) % 18 === 0));

            let pix = pGrass;
            if (wf > 0.56 + dither * 0.10) {
              pix = (n1 + dither * 0.6 > 0.22) ? pWaterAbyss : pWaterDeep;
            } else if (wf > 0.24 + dither * 0.09) {
              pix = pWaterMid;
            } else if (wf > 0.0 + dither * 0.06) {
              pix = pWaterShallow;
            } else if (isBeach && wf > -0.95 + dither * 0.12) {
              pix = (n1 + nFine + dither * 0.5 > 0.12) ? pSand : pSandShade;
            } else if (wf > -0.36 + dither * 0.08) {
              pix = (n1 + nFine + dither * 0.6 > 0.05) ? pPebble : pPebbleDark;
            } else if (wf > -0.58 + dither * 0.10) {
              pix = (wf + dither * 0.18 > -0.47) ? pSand : pGrassAlt;
            } else {
              const dxC = wx - cc.x;
              const dyC = wy - cc.y;
              // 2:1 아이소메트릭 마름모 비율로 박지 다짐토 영역 형성!
              const dCamp = Math.hypot(dxC * 0.86, dyC * 1.18);
              const dirtR = 235 + n1 * 28;
              if (dCamp < dirtR) {
                const tDirt = (dCamp - 120) / 118 + dither * 0.42;
                if (isoFacet && dither > 0.1) pix = pDirtDark;
                else if (tDirt < 0.25) pix = (nFine + dither * 0.4 > 0.12) ? pDirtBevel : pDirtDark;
                else if (tDirt < 0.72) pix = pDirt;
                else pix = pGrassAlt;
              } else {
                const vGrass = n1 + nFine + dither * 0.55 - (isoFacet ? 0.10 : 0);
                if (vGrass > 0.36) pix = pGrassHi;
                else if (vGrass > -0.08) pix = pGrass;
                else pix = pGrassAlt;
              }
            }

            buf[rowOff + gx] = pix;
          }
        }
        gctx.putImageData(img, 0, 0);
      } else {
        gctx.fillStyle = rawPal.grass;
        gctx.fillRect(0, 0, W, H);
      }

      // 14,000개의 세밀한 1~2px 도트 잔디잎 결, 강자갈 음영, 솔잎, 야생화 디테일!
      const grassTipHex = `rgb(${cGrassHi[0]},${cGrassHi[1]},${cGrassHi[2]})`;
      const grassBaseHex = `rgb(${cGrassAlt[0]},${cGrassAlt[1]},${cGrassAlt[2]})`;

      for (let i = 0; i < 14500; i++) {
        const gx = (i * 313 + 29) % (W - 4);
        const gy = (i * 521 + 71) % (H - 4);
        const wx = gx * scaleX;
        const wy = gy * scaleY;
        const wf = world.getWaterFactor(wx, wy);
        if (wf > -0.02) continue;

        if (wf > -0.39) {
          // 세밀한 3톤 입체 조약돌 도트
          gctx.fillStyle = '#3e403d';
          gctx.fillRect(gx, gy + 1, 3, 2);
          gctx.fillStyle = (i % 3 === 0) ? '#b2afa6' : ((i % 2 === 0) ? '#8a8880' : '#6e6d67');
          gctx.fillRect(gx, gy, 3, 2);
          gctx.fillStyle = 'rgba(255,255,255,0.30)';
          gctx.fillRect(gx, gy, 1, 1);
        } else if (spot.id !== 'daegwallyeong_snow' && season !== '겨울') {
          const dCamp = Math.hypot(wx - cc.x, wy - cc.y);
          if (dCamp < 190) {
            // 박지 마사토 잔돌 디테일
            if (i % 5 === 0) {
              gctx.fillStyle = 'rgba(40,30,20,0.32)';
              gctx.fillRect(gx, gy, 2, 1);
            }
            continue;
          }
          if (i % 34 === 0) {
            // 앙증맞은 도트 들꽃 & 토끼풀
            gctx.fillStyle = '#365e32';
            gctx.fillRect(gx, gy + 1, 3, 2);
            gctx.fillStyle = season === '봄' ? '#ffc2d4' : (season === '가을' ? '#f08c2e' : '#fff3b0');
            gctx.fillRect(gx + 1, gy, 1, 1);
            gctx.fillRect(gx, gy + 1, 1, 1);
            gctx.fillRect(gx + 2, gy + 1, 1, 1);
          } else {
            // 1px 마이크로 풀잎 포기 (어두운 뿌리 + 밝은 잎끝)
            gctx.fillStyle = grassBaseHex;
            gctx.fillRect(gx, gy + 2, 3, 1);
            gctx.fillStyle = grassTipHex;
            gctx.fillRect(gx, gy, 1, 2);
            gctx.fillRect(gx + 2, gy + 1, 1, 2);
          }
        }
      }

      this._buildWaterMistNodes(world);
    }

    _buildWaterMistNodes(world) {
      if (this.waterMistSpotKey === world.state.currentSpotId && this.waterMistNodes.length > 0) return;
      this.waterMistSpotKey = world.state.currentSpotId;
      this.waterMistNodes = [];

      for (let i = 0; i < 180 && this.waterMistNodes.length < 36; i++) {
        const wx = 120 + ((i * 331) % (world.width - 240));
        const wy = 160 + ((i * 277 + 91) % (world.height - 240));
        const wf = world.getWaterFactor(wx, wy);
        if (wf >= -0.55 && wf <= 0.88) {
          this.waterMistNodes.push({
            baseX: wx,
            baseY: wy,
            rx: 150 + (i % 5) * 40,
            ry: 52 + (i % 4) * 16,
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
      let targetCamY = (p.inJeep && world.jeep ? world.jeep.y : p.y) - 34;

      // 멀티플레이 연결 시 두 친구가 캠프 주변에 함께 있으면 두 사람이 한 화면에 같이 예쁘게 잡히도록 공동 카메라 프레이밍!
      if (!this.zenMode && !p.inJeep && window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        const sameSpotPeer = window.NojiMultiplayer.getPeerList().find(
          (pr) => !pr.spotId || pr.spotId === world.state.currentSpotId
        );
        if (sameSpotPeer) {
          const prx = typeof sameSpotPeer.renderX === 'number' ? sameSpotPeer.renderX : sameSpotPeer.x;
          const pry = typeof sameSpotPeer.renderY === 'number' ? sameSpotPeer.renderY : sameSpotPeer.y;
          const distPeer = Math.hypot(prx - p.x, pry - p.y);
          if (distPeer < 560) {
            targetCamX = p.x * 0.64 + prx * 0.36;
            targetCamY = (p.y * 0.64 + pry * 0.36) - 34;
          }
        }
      }

      if (this.zenMode) {
        const fire = world.getPlacedGearList().find((g) => world.getGearInfo(g.gearId)?.category === 'fire' && g.lit);
        const cx = fire ? (fire.x * 0.6 + p.x * 0.4) : p.x;
        const cy = fire ? (fire.y * 0.6 + p.y * 0.4) : p.y;
        targetCamX = cx + Math.sin(this.time * 0.18) * 28;
        targetCamY = cy - 30 + Math.cos(this.time * 0.14) * 12;
      }

      const halfW = this.width / 2;
      const halfH = this.height / 2;
      targetCamX = Math.max(halfW, Math.min(world.width - halfW, targetCamX));
      targetCamY = Math.max(halfH, Math.min(world.height - halfH, targetCamY));
      if (halfW * 2 >= world.width) targetCamX = world.width / 2;
      if (halfH * 2 >= world.height) targetCamY = world.height / 2;

      this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 6.0);
      this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 6.0);

      const shakeX = world.screenShake > 0 ? (Math.random() - 0.5) * 16 * world.screenShake : 0;
      const shakeY = world.screenShake > 0 ? (Math.random() - 0.5) * 16 * world.screenShake : 0;

      this._updateParticles(world, dt);

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = '#141d18';
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.save();
      ctx.translate(Math.round(this.width / 2 + shakeX - this.cam.x), Math.round(this.height / 2 + shakeY - this.cam.y));

      // 1) 1.5px 세밀 디더링 도트 지형
      ctx.drawImage(this.groundCanvas, 0, 0, world.width, world.height);

      // 2) 수면 잔물결 · 파도 포말 · 낚시 찌
      this._drawWaterEffects(ctx, world);

      // 3) 새벽녘 물가 하층 물안개
      this._drawDawnWaterMist(ctx, world, 0.65);

      // 4) 발자국 & 타프 바닥 그늘
      this._drawGroundOverlays(ctx, world);

      // 5) 2.5D 깊이 정렬(Y-Sort) 오브젝트
      this._drawYSortedEntities(ctx, world);

      // 6) 새벽녘 물가 상층 물안개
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

      // 10) 야간 칠흑 어둠 & 오라이트 후레쉬 콘 & 랜턴/화로 조명 패스
      this._drawLightingPass(ctx, world);

      // 11) 디아블로풍 다크 키아로스쿠로 대기 비네팅 + 날씨 연출 + 모바일 우측 터치 액션 리플 + 멀티 친구 방향 레이더
      this._drawAtmosphericVignette(ctx);
      this._drawWeatherScreenOverlay(ctx);
      this._drawTouchPulses(ctx);
      this._drawMultiplayerRadar(ctx, world);

      ctx.restore();
    }

    _drawMultiplayerRadar(ctx, world) {
      if (this.zenMode || !window.NojiMultiplayer || !window.NojiMultiplayer.isConnected()) return;
      const peers = window.NojiMultiplayer.getPeerList();
      peers.forEach((pr) => {
        if (pr.spotId && pr.spotId !== world.state.currentSpotId) return;
        const rx = typeof pr.renderX === 'number' ? pr.renderX : (pr.x || 1525);
        const ry = typeof pr.renderY === 'number' ? pr.renderY : (pr.y || 990);
        const scr = this.worldToScreen(rx, ry - 44);
        const padX = 88;
        const padY = 82;
        if (scr.x >= 28 && scr.x <= this.width - 28 && scr.y >= 58 && scr.y <= this.height - 68) {
          return; // 이미 한 화면 안에 잘 보이고 있음!
        }

        const cx = this.width * 0.5;
        const cy = this.height * 0.5;
        const ang = Math.atan2(scr.y - cy, scr.x - cx);
        const bx = Math.max(padX, Math.min(this.width - padX, scr.x));
        const by = Math.max(padY, Math.min(this.height - padY, scr.y));
        const distM = Math.max(1, Math.round(Math.hypot(rx - world.state.player.x, ry - world.state.player.y) * 0.08));
        const arrow = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang))
          ? (Math.cos(ang) > 0 ? '▶' : '◀')
          : (Math.sin(ang) > 0 ? '▼' : '▲');
        const label = `👥 ${pr.nick} (${distM}m ${arrow}) [T 합류]`;

        ctx.save();
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        const bw = Math.min(220, label.length * 9.2 + 20);
        ctx.fillStyle = 'rgba(12, 22, 36, 0.92)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(bx - bw / 2, by - 13, bw, 26, 13);
        } else {
          ctx.rect(bx - bw / 2, by - 13, bw, 26);
        }
        ctx.fill();
        ctx.strokeStyle = '#74c0fc';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#e7f5ff';
        ctx.textAlign = 'center';
        ctx.fillText(label, bx, by + 4);
        ctx.restore();
      });
    }

    _drawAtmosphericVignette(ctx) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const maxR = Math.hypot(cx, cy);
      const grad = ctx.createRadialGradient(cx, cy, maxR * 0.42, cx, cy, maxR * 1.02);
      grad.addColorStop(0, 'rgba(6, 8, 10, 0)');
      grad.addColorStop(0.72, 'rgba(6, 8, 10, 0.16)');
      grad.addColorStop(1, 'rgba(4, 6, 9, 0.44)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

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
      // 세밀한 도트 수면 윤슬 반짝임
      for (let i = 0; i < 85; i++) {
        const wx = ((i * 271 + Math.floor(this.time * 18 * (spot.waterType === 'river' ? 1.2 : 0.4))) % (world.width - 200)) + 100;
        const wy = ((i * 193) % (world.height - 180)) + 90;
        const wf = world.getWaterFactor(wx, wy);
        if (wf <= 0.04) continue;

        const waveOffset = Math.sin(this.time * 2.1 + i) * 12;
        const alpha = 0.18 + Math.sin(this.time * 1.9 + i * 1.7) * 0.09;
        ctx.fillStyle = isSunset
          ? `rgba(255, 186, 115, ${alpha * 1.6})`
          : (isNight ? `rgba(190, 222, 255, ${alpha})` : `rgba(255, 255, 255, ${alpha})`);
        ctx.fillRect(Math.round(wx + waveOffset - 10), Math.round(wy), 20, 1.5);
        ctx.fillRect(Math.round(wx + waveOffset - 4), Math.round(wy + 3), 9, 1.5);
      }

      if (spot.waterType === 'beach') {
        const surfShift = Math.sin(this.time * 1.15) * 14;
        ctx.strokeStyle = 'rgba(255, 252, 242, 0.42)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 80; x <= world.width - 80; x += 24) {
          const sy = 1252 + Math.sin(x * 0.0024) * 58 + Math.sin(x * 0.008) * 20 + surfShift;
          if (x === 80) ctx.moveTo(x, sy);
          else ctx.lineTo(x, sy);
        }
        ctx.stroke();
      }

      for (const rp of this.ripples) {
        ctx.strokeStyle = `rgba(225, 245, 255, ${rp.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.50, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 8방향 주인공의 시마노 낚싯대 끝단과 정확히 이어지는 낚싯줄 & 도트 찌
      if (world.fishing.active) {
        const p = world.state.player;
        const bx = world.fishing.bobberX;
        const by = world.fishing.bobberY + (world.fishing.phase === 'bite' ? Math.sin(this.time * 28) * 6 + 3 : Math.sin(this.time * 3.5) * 2.5);

        ctx.strokeStyle = 'rgba(240, 248, 255, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const pd = (((Math.round(p.dir ?? 0) % 8) + 8) % 8);
        const rodFlip = pd >= 5 ? -1 : 1;
        const rodTipX = (pd === 0 || pd === 4) ? p.x + 16 : p.x + rodFlip * 50;
        const rodTipY = pd === 4 ? p.y - 96 : (pd === 0 ? p.y - 72 : p.y - 84);
        ctx.moveTo(rodTipX, rodTipY);
        ctx.quadraticCurveTo((rodTipX + bx) * 0.5, Math.min(rodTipY, by) + 28, bx, by);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(bx - 3), Math.round(by - 3), 6, 5);
        ctx.fillStyle = '#ff4d3d';
        ctx.fillRect(Math.round(bx - 3), Math.round(by - 6), 6, 3);
        ctx.fillStyle = '#212529';
        ctx.fillRect(Math.round(bx - 1), Math.round(by - 9), 2, 3);

        if (world.fishing.phase === 'bite') {
          ctx.strokeStyle = 'rgba(255, 223, 107, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bx, by + 2, 15 + Math.sin(this.time * 16) * 4, 8, 0, 0, Math.PI * 2);
          ctx.stroke();

          // 손맛 텐션 타이밍 게이지 바 (황금 구간 0.34 ~ 0.68!)
          const barW = 64;
          const barH = 8;
          const gx = Math.round(bx - barW / 2);
          const gy = Math.round(by - 26);
          ctx.fillStyle = 'rgba(12, 18, 24, 0.85)';
          ctx.fillRect(gx - 2, gy - 2, barW + 4, barH + 4);
          ctx.fillStyle = '#3b4a59';
          ctx.fillRect(gx, gy, barW, barH);
          // 중앙 대물 황금 스위트스팟 구간
          ctx.fillStyle = '#fcc419';
          ctx.fillRect(Math.round(gx + barW * 0.34), gy, Math.round(barW * 0.34), barH);
          // 왕복 핀 커서
          const pinX = Math.round(gx + (world.fishing.gaugePos ?? 0.5) * (barW - 3));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(pinX, gy - 2, 3, barH + 4);
        }
      }
      ctx.restore();
    }

    _drawGroundOverlays(ctx, world) {
      for (const fp of world.footprints) {
        ctx.fillStyle = `rgba(35, 30, 24, ${fp.alpha * 0.36})`;
        ctx.fillRect(Math.round(fp.x - 3), Math.round(fp.y - 1.5), 6, 3);
      }

      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || (info.id !== 'hexa_tarp' && info.id !== 'recta_tarp')) return;
        const rot = (((g.rot || 0) % 4) + 4) % 4;
        ctx.fillStyle = 'rgba(12, 18, 14, 0.22)';
        ctx.beginPath();
        const rx = (rot === 1 || rot === 3) ? info.coverRadius * 0.62 : info.coverRadius * 0.88;
        const ry = (rot === 1 || rot === 3) ? info.coverRadius * 0.68 : info.coverRadius * 0.50;
        ctx.ellipse(g.x, g.y + 14, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      const p = world.state.player;
      // 금속탐지기 스캔 방향 레이더 아크 표시!
      if (world.detectorOn && !p.inJeep && world.treasureSpot && world.treasureSpot.active) {
        const ang = Math.atan2(world.treasureSpot.y - p.y, world.treasureSpot.x - p.x);
        const d = Math.hypot(world.treasureSpot.x - p.x, world.treasureSpot.y - p.y);
        const hot = d < 220;
        ctx.save();
        ctx.strokeStyle = hot ? 'rgba(255, 212, 59, 0.88)' : 'rgba(56, 217, 169, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 28 + Math.sin(this.time * 8) * 3, ang - 0.48, ang + 0.48);
        ctx.stroke();
        ctx.restore();
      }

      if (p.targetX !== null && p.targetY !== null) {
        ctx.strokeStyle = 'rgba(255, 236, 179, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.targetX, p.targetY, 13 + Math.sin(this.time * 5) * 2.5, 7, 0, 0, Math.PI * 2);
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
        list.push({ y: f.y, draw: () => sprites.drawForageNode(ctx, world, f, this.time) });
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

      if (world.nuisanceEvent && world.nuisanceEvent.active) {
        list.push({ y: world.nuisanceEvent.y, draw: () => sprites.drawNuisanceCamp(ctx, world, this.time) });
      }

      if (world.policeEvent && world.policeEvent.active) {
        list.push({ y: world.policeEvent.officerY, draw: () => sprites.drawPoliceEvent(ctx, world, this.time) });
      }

      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.id === 'hexa_tarp' || info.id === 'recta_tarp') {
          list.push({ y: g.y + 62, draw: () => this._drawRealTarp(ctx, world, g, info) });
        } else {
          list.push({ y: g.y, draw: () => sprites.drawPlacedGear(ctx, world, g, info, this.time) });
        }
      });

      const season = world.getSeasonName();
      world.trees.forEach((t) => {
        list.push({ y: t.y, draw: () => sprites.drawPixelTree(ctx, world, t, season, this.time) });
      });

      world.wildlifeEntities.forEach((w) => {
        list.push({ y: w.y, draw: () => sprites.drawWildlife(ctx, w, this.time) });
      });

      if (world.threat && world.threat.active) {
        list.push({ y: world.threat.y, draw: () => sprites.drawThreat(ctx, world, this.time) });
      }

      if (world.viewpoint) {
        list.push({
          y: world.viewpoint.y,
          draw: () => sprites.drawViewpointLandmark(ctx, world, this.time)
        });
      }

      if (world.treasureSpot && world.treasureSpot.active) {
        list.push({
          y: world.treasureSpot.y,
          draw: () => sprites.drawTreasureNode(ctx, world, this.time)
        });
      }

      if (world.ufoEvent && world.ufoEvent.active) {
        list.push({
          y: world.ufoEvent.alienY,
          draw: () => sprites.drawUFOEvent(ctx, world, this.time)
        });
      }

      if (world.spiritEvent && world.spiritEvent.active) {
        list.push({
          y: world.spiritEvent.y,
          draw: () => sprites.drawMountainSpirit(ctx, world, this.time)
        });
      }

      if (world.strayDogEvent && world.strayDogEvent.active) {
        list.push({
          y: world.strayDogEvent.y,
          draw: () => sprites.drawCampDog(ctx, world.strayDogEvent, true, this.time)
        });
      }

      if (world.dogEntity) {
        list.push({
          y: world.dogEntity.y,
          draw: () => sprites.drawCampDog(ctx, world.dogEntity, false, this.time)
        });
      }

      if (world.seoyeonEntity) {
        list.push({
          y: world.seoyeonEntity.y,
          draw: () => sprites.drawSeoyeon(ctx, world, world.seoyeonEntity, this.time)
        });
      }

      if (world.childEntity) {
        list.push({
          y: world.childEntity.y,
          draw: () => sprites.drawChildHaneul(ctx, world, world.childEntity, this.time)
        });
      }

      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        const peers = window.NojiMultiplayer.getPeerList();
        const baseJeep = world.jeep || { x: 1180, y: 982 };
        peers.forEach((pr, idx) => {
          if (!pr.spotId || pr.spotId === world.state.currentSpotId) {
            const vehY = baseJeep.y - 82 - idx * 32;
            list.push({
              y: vehY,
              draw: () => sprites.drawRemotePeerVehicle(ctx, world, pr, idx, this.time)
            });
            if (!pr.inJeep) {
              const py = typeof pr.renderY === 'number' ? pr.renderY : (pr.y || 990);
              list.push({
                y: py,
                draw: () => sprites.drawRemotePeer(ctx, world, pr, this.time)
              });
            }
          }
        });
      }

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

    _drawRealTarp(ctx, world, g, info, previewAlpha = null) {
      const p = world.state.player;
      const under = Math.hypot(p.x - g.x, p.y - g.y) < info.coverRadius * 0.9;
      const alpha = previewAlpha !== null ? previewAlpha : (under ? 0.38 : 0.90);
      const rot = (((g.rot || 0) % 4) + 4) % 4;
      const w = info.id === 'recta_tarp' ? 286 : 238;
      const roofY = -126;
      const poleCol = info.id === 'recta_tarp' ? '#6e5233' : '#9c2626';

      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));

      if (rot === 0 || rot === 2) {
        ctx.strokeStyle = 'rgba(205, 62, 50, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-w * 0.52, roofY + 26); ctx.lineTo(-w * 0.66, 20);
        ctx.moveTo(w * 0.52, roofY + 26); ctx.lineTo(w * 0.66, 20);
        ctx.moveTo(0, roofY - 12); ctx.lineTo(0, 26);
        ctx.stroke();

        ctx.fillStyle = poleCol;
        ctx.fillRect(Math.round(-w * 0.48), roofY + 14, 4, -roofY);
        ctx.fillRect(Math.round(w * 0.48 - 4), roofY + 14, 4, -roofY);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = info.color;
        ctx.beginPath();
        ctx.moveTo(0, roofY - (rot === 2 ? 22 : 14));
        ctx.lineTo(-w * 0.56, roofY + 30);
        ctx.lineTo(0, roofY + (rot === 2 ? 66 : 74));
        ctx.lineTo(w * 0.56, roofY + 30);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(10, 12, 14, 0.24)';
        ctx.beginPath();
        ctx.moveTo(0, roofY - (rot === 2 ? 22 : 14));
        ctx.lineTo(0, roofY + (rot === 2 ? 66 : 74));
        ctx.lineTo(w * 0.56, roofY + 30);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(18, 18, 16, 0.48)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // 동/서 회전(rot=1, 3): 남-북 리지라인 폴대 + 좌우 날개 슬로프 피칭!
        const s = rot === 1 ? 1 : -1;
        ctx.strokeStyle = 'rgba(205, 62, 50, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-w * 0.44, roofY + 38); ctx.lineTo(-w * 0.56, 22);
        ctx.moveTo(w * 0.44, roofY + 38); ctx.lineTo(w * 0.56, 22);
        ctx.stroke();

        ctx.fillStyle = poleCol;
        ctx.fillRect(-6 * s, roofY - 12, 4, -roofY + 2);
        ctx.fillRect(4 * s, roofY + 58, 4, -roofY - 38);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = info.color;
        ctx.beginPath();
        ctx.moveTo(-6 * s, roofY - 22);
        ctx.lineTo(-w * 0.44, roofY + 36);
        ctx.lineTo(6 * s, roofY + 76);
        ctx.lineTo(w * 0.44, roofY + 24);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(10, 12, 14, 0.26)';
        ctx.beginPath();
        ctx.moveTo(-6 * s, roofY - 22);
        ctx.lineTo(6 * s, roofY + 76);
        ctx.lineTo(w * 0.44, roofY + 24);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(18, 18, 16, 0.48)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawCleanNode(ctx, c) {
      ctx.save();
      ctx.translate(Math.round(c.x), Math.round(c.y));
      ctx.fillStyle = 'rgba(46, 41, 34, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#868e96';
      ctx.fillRect(-5, -1, 4, 3);
      ctx.fillStyle = '#adb5bd';
      ctx.fillRect(1, 0, 5, 2);

      ctx.strokeStyle = 'rgba(158, 247, 167, 0.88)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 3, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (!this.zenMode) {
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#c8f7cb';
        ctx.textAlign = 'center';
        ctx.fillText('🧹 클린 정리', 0, -13);
      }
      ctx.restore();
    }

    _drawPlacementPreview(ctx, world) {
      const pl = world.placement;
      const info = world.getGearInfo(pl.gearId);
      if (!info) return;
      const valid = world.canPlaceGearAt(pl.gearId, pl.x, pl.y);
      const rot = (((pl.rot || 0) % 4) + 4) % 4;
      const isOverheadTarp = info.id === 'hexa_tarp' || info.id === 'recta_tarp';

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));

      // 디아블로 2:1 아이소메트릭 마름모 배치 격자 렌더링!
      const r = isOverheadTarp ? info.coverRadius * 0.85 : info.radius + 14;
      const isoW = r * 1.15;
      const isoH = r * 0.58;

      ctx.strokeStyle = valid ? 'rgba(218, 178, 92, 0.35)' : 'rgba(255, 92, 92, 0.35)';
      ctx.lineWidth = 1;
      for (let g = -2; g <= 2; g++) {
        const off = g * 0.35;
        ctx.beginPath();
        ctx.moveTo(-isoW + off * isoW, off * isoH);
        ctx.lineTo(off * isoW, -isoH + off * isoH);
        ctx.moveTo(off * isoW, -isoH + off * isoH);
        ctx.lineTo(isoW + off * isoW, off * isoH);
        ctx.stroke();
      }

      ctx.fillStyle = valid ? 'rgba(139, 201, 138, 0.22)' : 'rgba(255, 82, 82, 0.28)';
      ctx.strokeStyle = valid ? 'rgba(232, 192, 104, 0.92)' : 'rgba(255, 110, 110, 0.94)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -isoH + 4);
      ctx.lineTo(isoW, 4);
      ctx.lineTo(0, isoH + 4);
      ctx.lineTo(-isoW, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 상·하·좌·우 정면 방향 화살표 마커 표시
      const dirOffsets = [[0, isoH + 14], [isoW + 14, 4], [0, -isoH - 8], [-isoW - 14, 4]];
      const dirArrows = ['⬇', '➡', '⬆', '⬅'];
      const [ax, ay] = dirOffsets[rot];
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = '#ffe066';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dirArrows[rot], ax, ay);
      ctx.restore();

      // 실제 회전된 기구 도트 스프라이트 실시간 프리뷰!
      ctx.save();
      ctx.globalAlpha = valid ? 0.84 : 0.48;
      const previewEntry = {
        uid: '__preview__',
        gearId: pl.gearId,
        x: pl.x,
        y: pl.y,
        rot,
        skinId: world.state.activeTentSkin || 'sand_tan',
        lit: info.category === 'fire',
        fuel: 45,
        flameType: 'warm'
      };
      if (isOverheadTarp) {
        this._drawRealTarp(ctx, world, previewEntry, info, valid ? 0.65 : 0.35);
      } else if (window.NojiSprites) {
        window.NojiSprites.drawPlacedGear(ctx, world, previewEntry, info, this.time);
      }
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));
      ctx.font = 'bold 13px "Pretendard", sans-serif';
      ctx.fillStyle = valid ? '#fff3d6' : '#ffa8a8';
      ctx.textAlign = 'center';
      ctx.fillText(
        valid ? `설치 확정 (클릭/터치) · 방향: ${world.getRotLabel(rot)} [R 회전]` : '⚠️ 설치 불가 지형',
        0,
        info.category === 'shelter' ? -136 : -54
      );
      ctx.restore();
    }

    _drawFloatingTexts(ctx, world) {
      ctx.save();
      ctx.font = 'bold 14px "Pretendard", "Apple SD Gothic Neo", sans-serif';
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
          const rot = (((g.rot || 0) % 4) + 4) % 4;
          const stovePipeX = rot === 0 ? 13 : (rot === 2 ? -13 : (rot === 1 ? -10 : 10));
          this.particles.push({
            x: g.x + (isStove ? stovePipeX : (Math.random() * 16 - 8)),
            y: g.y + (isStove ? -125 : -26),
            vx: (Math.random() - 0.35) * 18,
            vy: -30 - Math.random() * 22,
            size: isStove ? (4.5 + Math.random() * 4.5) : (2 + Math.random() * 2),
            life: 1.4 + Math.random() * 0.8,
            maxLife: 2.2,
            type: isStove || Math.random() < 0.42 ? 'smoke' : 'spark',
            flameType: g.flameType || 'warm'
          });
        }
      });

      // 🔥 알박기·민폐 텐트 방화 시 치솟는 매연 & 불티 파티클!
      if (world.nuisanceEvent && world.nuisanceEvent.active && world.nuisanceEvent.burning && !world.nuisanceEvent.burnedToAsh && Math.random() < dt * 28) {
        this.particles.push({
          x: world.nuisanceEvent.x + (Math.random() * 64 - 32),
          y: world.nuisanceEvent.y - 24 - Math.random() * 26,
          vx: (Math.random() - 0.3) * 28,
          vy: -48 - Math.random() * 36,
          size: Math.random() < 0.55 ? (6 + Math.random() * 6) : (2.5 + Math.random() * 2.5),
          life: 1.5 + Math.random() * 0.9,
          maxLife: 2.4,
          type: Math.random() < 0.55 ? 'smoke' : 'spark',
          flameType: 'warm'
        });
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.type === 'smoke') pt.size += dt * 5.2;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.touchPulses.length - 1; i >= 0; i--) {
        this.touchPulses[i].life -= dt;
        if (this.touchPulses[i].life <= 0) this.touchPulses.splice(i, 1);
      }

      if (world.state.weather === 'rain' && Math.random() < dt * 20) {
        const rx = this.cam.x + (Math.random() - 0.5) * this.width;
        const ry = this.cam.y + (Math.random() - 0.5) * this.height;
        if (world.getWaterFactor(rx, ry) > 0.05) {
          this.ripples.push({ x: rx, y: ry, r: 2.5, alpha: 0.65 });
        }
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += dt * 26;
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
          ctx.fillStyle = `rgba(218, 225, 232, ${a * 0.24})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = pt.flameType === 'ocean'
            ? `rgba(130, 255, 230, ${a})`
            : `rgba(255, 212, 110, ${a})`;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.max(1.5, pt.size), Math.max(1.5, pt.size));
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

      const vehRot = (((world.state.vehicleRot || 0) % 4) + 4) % 4;
      const vehFrontVecs = [
        { fx: 68, fy: 26, ang: 0.44, tx: -68, ty: -30 },
        { fx: -68, fy: 26, ang: Math.PI - 0.44, tx: 68, ty: -30 },
        { fx: -68, fy: -30, ang: -Math.PI + 0.44, tx: 68, ty: 26 },
        { fx: 68, fy: -30, ang: -0.44, tx: -68, ty: 26 }
      ];
      const vf = vehFrontVecs[vehRot];

      if (p.inJeep && world.jeep) {
        punchLight(world.jeep.x, world.jeep.y - 22, 145, 0.94);
        punchCone(world.jeep.x + vf.fx, world.jeep.y - 16 + vf.fy, vf.ang, 560, 0.48, 0.99);
        warmGlows.push({ x: world.jeep.x, y: world.jeep.y - 22, r: 115, col: '255, 215, 130', a: 0.22 });
      } else if (p.flashlightOn && (p.flashlightBattery || 0) > 0) {
        const beamRange = hasTacLight ? 600 : 420;
        const spread = hasTacLight ? 0.54 : 0.42;
        punchLight(p.x, p.y - 38, 52, 0.78);
        punchCone(p.x + Math.cos(p.aimAngle || 0) * 14, p.y - 46 + Math.sin(p.aimAngle || 0) * 8, p.aimAngle || 0, beamRange, spread, 0.99);
      } else {
        punchLight(p.x, p.y - 28, 34, 0.24);
      }

      if (world.jeep && !p.inJeep) {
        punchLight(world.jeep.x + vf.tx, world.jeep.y - 18 + vf.ty, 48, 0.50);
        warmGlows.push({ x: world.jeep.x + vf.tx, y: world.jeep.y - 18 + vf.ty, r: 38, col: '255, 110, 55', a: 0.24 });
        if (world.state.ownedGear.jeep_awning) {
          punchLight(world.jeep.x - 12, world.jeep.y - 24, 215, 0.94);
          warmGlows.push({ x: world.jeep.x - 12, y: world.jeep.y - 24, r: 175, col: '255, 215, 130', a: 0.22 });
        }
      }

      if (world.ufoEvent && world.ufoEvent.active) {
        punchLight(world.ufoEvent.x, world.ufoEvent.y - 24, 290, 0.98);
        warmGlows.push({ x: world.ufoEvent.x, worldY: world.ufoEvent.y - 24, y: world.ufoEvent.y - 24, r: 230, col: '56, 217, 169', a: 0.28 });
      }

      if (world.spiritEvent && world.spiritEvent.active) {
        punchLight(world.spiritEvent.x, world.spiritEvent.y - 20, 195, 0.96);
        warmGlows.push({ x: world.spiritEvent.x, y: world.spiritEvent.y - 20, r: 155, col: '165, 243, 252', a: 0.26 });
      }

      world.getPlacedGearList().forEach((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info) return;
        if (info.category === 'fire' && g.lit) {
          const flicker = 1 + Math.sin(this.time * 11 + g.x) * 0.04;
          const r = (240 + (g.fuel || 50) * 1.15) * flicker;
          punchLight(g.x, g.y - 14, r, 0.97);
          warmGlows.push({
            x: g.x,
            y: g.y - 14,
            r: r * 0.85,
            col: g.flameType === 'ocean' ? '80, 240, 210' : '255, 172, 82',
            a: 0.23
          });
        } else if (info.category === 'light') {
          const r = info.lightRadius || 210;
          punchLight(g.x, g.y - 26, r, 0.96);
          const lCol = g.gearId === 'alien_lantern'
            ? '56, 217, 169'
            : (g.gearId === 'rtx5090_rig' ? '130, 201, 30' : '255, 212, 125');
          warmGlows.push({ x: g.x, y: g.y - 26, r: r * 0.82, col: lCol, a: 0.23 });
        } else if (info.category === 'shelter' && tint.alpha > 0.4) {
          punchLight(g.x, g.y - 14, 86, 0.65);
          warmGlows.push({ x: g.x, y: g.y - 14, r: 70, col: '255, 210, 125', a: 0.14 });
        }
      });

      if (world.npcVisit && world.npcVisit.active) {
        punchLight(world.npcVisit.x, world.npcVisit.y, 210, 0.95);
        warmGlows.push({ x: world.npcVisit.x, y: world.npcVisit.y, r: 170, col: '255, 180, 90', a: 0.22 });
      }

      if (world.nuisanceEvent && world.nuisanceEvent.active) {
        const nev = world.nuisanceEvent;
        if (nev.burning && !nev.burnedToAsh) {
          punchLight(nev.x, nev.y - 22, 330, 0.99);
          warmGlows.push({ x: nev.x, y: nev.y - 22, r: 280, col: '255, 115, 35', a: 0.36 });
        } else if (nev.mode !== 'albakgi') {
          punchLight(nev.x, nev.y - 10, 175, 0.90);
          const raveCol = Math.floor(this.time * 8) % 2 === 0 ? '255, 45, 145' : '35, 240, 210';
          warmGlows.push({ x: nev.x, y: nev.y - 10, r: 145, col: raveCol, a: 0.24 });
        }
      }

      if (world.policeEvent && world.policeEvent.active) {
        const pol = world.policeEvent;
        const isRed = Math.floor(this.time * 10) % 2 === 0;
        punchLight(pol.carX, pol.carY - 24, 290, 0.98);
        punchLight(pol.officerX, pol.officerY - 24, 150, 0.92);
        warmGlows.push({
          x: pol.carX,
          y: pol.carY - 28,
          r: 250,
          col: isRed ? '255, 50, 50' : '50, 135, 255',
          a: 0.34
        });
      }

      if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
        const peers = window.NojiMultiplayer.getPeerList();
        const baseJeep = world.jeep || { x: 1180, y: 982 };
        peers.forEach((pr, idx) => {
          if (pr.spotId && pr.spotId !== world.state.currentSpotId) return;
          const rx = typeof pr.renderX === 'number' ? pr.renderX : (pr.x || 1525);
          const ry = typeof pr.renderY === 'number' ? pr.renderY : (pr.y || 990);
          if (pr.inJeep) {
            const pvx = baseJeep.x + 128 - idx * 120;
            const pvy = baseJeep.y - 82 - idx * 32;
            punchLight(pvx, pvy - 20, 140, 0.92);
            warmGlows.push({ x: pvx, y: pvy - 20, r: 110, col: '255, 215, 130', a: 0.20 });
          } else if (pr.flashlightOn) {
            punchLight(rx, ry - 38, 48, 0.75);
            punchCone(
              rx + Math.cos(pr.aimAngle || 0) * 14,
              ry - 46 + Math.sin(pr.aimAngle || 0) * 8,
              pr.aimAngle || 0,
              430,
              0.44,
              0.96
            );
          } else {
            punchLight(rx, ry - 28, 32, 0.22);
          }
        });
      }

      world.wildlifeEntities.forEach((w) => {
        if (w.id === 'firefly') punchLight(w.x, w.y - 14, 52, 0.74);
      });

      lctx.restore();

      ctx.drawImage(this.lightCanvas, 0, 0, this.width, this.height);

      if (!p.inJeep && p.flashlightOn && (p.flashlightBattery || 0) > 0 && tint.alpha > 0.25) {
        const srcScr = this.worldToScreen(p.x + p.facing * 20, p.y - 46);
        const beamR = hasTacLight ? 580 : 400;
        const spread = hasTacLight ? 0.50 : 0.38;
        const ang = p.aimAngle || 0;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bGrad = ctx.createRadialGradient(srcScr.x, srcScr.y, 5, srcScr.x, srcScr.y, beamR);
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

      if (world.threat && world.threat.active && tint.alpha > 0.5) {
        const th = world.threat;
        const eyeY = th.type === 'bear' ? th.y - 66 : th.y - 32;
        const eyeX = th.x + (th.facing || 1) * (th.type === 'bear' ? 48 : 30);
        const scr = this.worldToScreen(eyeX, eyeY);
        ctx.save();
        ctx.fillStyle = '#ff3824';
        ctx.shadowColor = '#ff3824';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(scr.x - 3, scr.y, 3, 0, Math.PI * 2);
        ctx.arc(scr.x + 3, scr.y, 3, 0, Math.PI * 2);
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
      const pScr = this.worldToScreen(p.x, p.y - 52);

      const indX = pScr.x + Math.cos(ang) * 82;
      const indY = pScr.y + Math.sin(ang) * 82;

      ctx.save();
      ctx.translate(indX, indY);
      ctx.fillStyle = world.threat.type === 'bear' ? 'rgba(185, 38, 38, 0.95)' : 'rgba(205, 148, 56, 0.92)';
      ctx.beginPath();
      ctx.roundRect(-56, -14, 112, 26, 13);
      ctx.fill();
      ctx.font = 'bold 12px "Pretendard", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const vLabel = world.state.activeVehicle === 'unimog_u5023' ? '🚛 유니모그'
        : (world.state.activeVehicle === 'defender_110' ? '🚙 디펜더'
          : (world.state.activeVehicle === 'vw_t1' ? '🚐 캠퍼밴' : '🚙 지프'));
      ctx.fillText(`${vLabel} ${Math.round(d / 28)}m`, 0, -1);
      ctx.restore();
    }

    _drawWeatherScreenOverlay(ctx) {
      ctx.save();
      for (const wp of this.weatherParticles) {
        if (wp.mode === 'rain') {
          ctx.strokeStyle = 'rgba(200, 224, 245, 0.50)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(wp.x, wp.y);
          ctx.lineTo(wp.x - 4, wp.y + 18);
          ctx.stroke();
        } else if (wp.mode === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), Math.round(3 * wp.spd), Math.round(3 * wp.spd));
        } else if (wp.mode === 'petal') {
          ctx.fillStyle = 'rgba(255, 205, 220, 0.82)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 4, 3);
        } else if (wp.mode === 'leaf') {
          ctx.fillStyle = 'rgba(222, 112, 46, 0.80)';
          ctx.fillRect(Math.round(wp.x), Math.round(wp.y), 5, 3);
        }
      }
      ctx.restore();
    }

    _drawTouchPulses(ctx) {
      if (!this.touchPulses.length) return;
      ctx.save();
      for (const tp of this.touchPulses) {
        const prog = 1 - tp.life / tp.maxLife;
        const r = 12 + prog * 28;
        const alpha = (1 - prog) * 0.65;
        ctx.strokeStyle = `rgba(255, 214, 112, ${alpha})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  window.NojiRenderer = new NojiRenderer();
})();
