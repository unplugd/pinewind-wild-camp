// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Diablo-Style 2.5D Isometric Realistic Pixel Engine
// 6등신 리얼 인체 비례 · 2:1 아이소메트릭 입체 투영 · 45도 방향성 장그림자 ·
// 일본/글로벌 매니악 기어 · 유니모그/캠퍼밴 실내 차박 컷어웨이 · 5막 연애 시네마틱
// ============================================================================
(function () {
  'use strict';

  const P = 1.5;

  function px(ctx, x, y, w, h, color, p = P) {
    ctx.fillStyle = color;
    ctx.fillRect(x * p, y * p, w * p, h * p);
  }

  function hash2d(x, y) {
    let n = Math.imul((x | 0) * 374761393 + (y | 0) * 668265263, 1274126177);
    n = n ^ (n >>> 13);
    return (n >>> 0) / 4294967296;
  }

  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  function bayer(x, y) {
    return BAYER4[(y | 0) & 3][(x | 0) & 3] / 16;
  }

  // 디아블로풍 45도 대각선 지면 투사 그림자 헬퍼
  function drawIsoCastShadow(ctx, rx, ry, heightSkew) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 8, 0.46)';
    ctx.beginPath();
    ctx.ellipse(heightSkew * 0.42, 4, rx, ry, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 6, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 3, rx * 0.72, ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  class NojiSpriteRenderer {
    constructor() {
      this.tentCache = new Map();
      this.treeCache = new Map();
      this.rockCache = new Map();
      this.vehicleCache = new Map();
    }

    // ========================================================================
    // 텐트 원단 PBR풍 명암 & 매니악 패턴 샘플러 (다이니마/블랙카모/나바호/홀로그램)
    // ========================================================================
    _sampleSkinColor(skin, gx, gy, shadeLevel) {
      const pat = skin.pattern || 'solid';
      const d = bayer(gx, gy) - 0.5;
      let col = skin.base;

      if (pat === 'camo') {
        const v = Math.sin(gx * 0.19 + gy * 0.13) + Math.cos(gx * 0.11 - gy * 0.23) * 0.85 + d * 0.24;
        if (v > 0.70) col = skin.light;
        else if (v > 0.04) col = skin.base;
        else if (v > -0.62) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'multicam') {
        const v = Math.sin(gx * 0.25 + Math.sin(gy * 0.20) * 1.5) + Math.cos(gy * 0.16) + d * 0.26;
        if (v > 0.80) col = skin.light;
        else if (v > -0.10) col = skin.base;
        else if (v > -0.78) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'snow_camo') {
        // 다이니마 DCF 특유의 미세 격자 섬유 결 표현
        const grid = (gx % 5 === 0 || gy % 5 === 0) ? 0.12 : 0;
        const v = shadeLevel + grid + d * 0.25;
        if (v > 0.28) return skin.light;
        if (v < -0.25) return skin.shade;
        return skin.base;
      } else if (pat === 'navajo') {
        const band = ((gy % 24) + 24) % 24;
        if (band === 8 || band === 16) return skin.accent;
        if (band === 9 || band === 15) return (gx % 4 < 2) ? skin.light : skin.accent;
        if (band >= 10 && band <= 14) {
          const dx = Math.abs((((gx % 14) + 14) % 14) - 7);
          const dy = Math.abs(band - 12);
          if (dx + dy <= 2) return skin.accent2 || '#23535e';
          if (dx + dy === 3) return '#dfd2b8';
          return skin.accent;
        }
        if (shadeLevel < -0.3) return skin.shade;
        if (shadeLevel > 0.3) return skin.light;
        return skin.base;
      } else if (pat === 'starlight') {
        const h = hash2d(gx, gy);
        if (h > 0.985) return '#fff3bf';
        if (h > 0.968) return skin.accent;
        if (shadeLevel < -0.28) return skin.shade;
        if (shadeLevel > 0.28) return skin.light;
        return d > 0.25 ? skin.light : skin.base;
      } else if (pat === 'galactic') {
        const h = hash2d(gx, gy);
        if (h > 0.984) return '#ffffff';
        const wave = Math.sin(gx * 0.15 + gy * 0.11) + Math.cos(gx * 0.09 - gy * 0.18);
        if (wave + d * 0.5 > 0.72) return skin.light;
        if (wave + d * 0.5 < -0.76) return skin.accent;
        return shadeLevel < -0.22 ? skin.shade : skin.base;
      }

      if (shadeLevel < -0.40) return skin.shade;
      if (shadeLevel < -0.12) return d < 0 ? skin.shade : col;
      if (shadeLevel > 0.42) return skin.light;
      if (shadeLevel > 0.14) return d > 0 ? skin.light : col;
      return col;
    }

    // ========================================================================
    // 1. 아이소메트릭 3D 명암 텐트·쉘터 7종 4방향(상·하·좌·우) 캐시!
    //    rot: 0=남(정면), 1=동(우측면 입구), 2=북(후면 방풍벽), 3=서(좌측면 입구)
    // ========================================================================
    _getTentCanvas(gearId, skinId, glowOn, rot = 0) {
      const rNorm = (((rot || 0) % 4) + 4) % 4;
      const key = `${gearId}_${skinId}_${glowOn ? 1 : 0}_r${rNorm}`;
      if (this.tentCache.has(key)) return this.tentCache.get(key);

      const skinObj = window.NojiData.TENT_SKINS.find((s) => s.id === skinId) || window.NojiData.TENT_SKINS[0];
      const skin = (gearId === 'zpacks_duplex' && skinId === 'sand_tan')
        ? { base: '#7f9489', shade: '#53635b', light: '#b8ccc1', accent: '#2b3630', pattern: 'snow_camo' }
        : skinObj;

      const W = 176;
      const H = 120;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const setDot = (x, y, col) => {
        const ix = x | 0;
        const iy = y | 0;
        if (ix >= 0 && ix < W && iy >= 0 && iy < H) {
          g.fillStyle = col;
          g.fillRect(ix, iy, 1, 1);
        }
      };

      const drawLine = (x0, y0, x1, y1, col) => {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= steps; i++) {
          const t = steps === 0 ? 0 : i / steps;
          setDot(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), col);
        }
      };

      const fillTriIso = (x0, y0, x1, y1, x2, y2, shadeBias) => {
        const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
        const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
        const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
        const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
        const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
        if (Math.abs(denom) < 0.001) return;
        for (let py = minY; py <= maxY; py++) {
          for (let pxX = minX; pxX <= maxX; pxX++) {
            const w1 = ((y1 - y2) * (pxX - x2) + (x2 - x1) * (py - y2)) / denom;
            const w2 = ((y2 - y0) * (pxX - x2) + (x0 - x2) * (py - y2)) / denom;
            const w3 = 1 - w1 - w2;
            if (w1 >= -0.005 && w2 >= -0.005 && w3 >= -0.005) {
              const edge = Math.min(w1, w2, w3) < 0.022;
              if (edge) setDot(pxX, py, '#171614');
              else setDot(pxX, py, this._sampleSkinColor(skin, pxX, py, shadeBias - (py - minY) * 0.003));
            }
          }
        }
      };

      // 도어/전실 개구부 렌더링 헬퍼 (방향에 따라 정면·우측면·좌측면 배치)
      const drawDoorOpening = (doorCx, topY, botY, maxHalfW, skewX = 0) => {
        for (let y = topY; y <= botY; y++) {
          const t = (y - topY) / Math.max(1, botY - topY);
          const hw = Math.round(2 + Math.pow(t, 0.88) * maxHalfW);
          const mid = Math.round(doorCx + t * skewX);
          for (let x = mid - hw; x <= mid + hw; x++) {
            if (y > botY - 3) setDot(x, y, '#4a3d31');
            else if (glowOn) {
              const warmCore = Math.hypot(x - mid, y - (topY + (botY - topY) * 0.62)) < maxHalfW * 0.68;
              setDot(x, y, warmCore ? '#ffe291' : (((x + y) & 1) ? '#e3a246' : '#b57428'));
            } else {
              setDot(x, y, '#1c1815');
            }
          }
          setDot(mid - hw, y, '#2b2622');
          setDot(mid + hw, y, '#2b2622');
        }
      };

      // 북향(rot=2)일 때 후면 스톰 벤틸레이션 후드 & 센터 심라인 디테일
      const drawRearStormDetail = (midX, topY, botY) => {
        drawLine(midX, topY + 4, midX, botY + 2, '#1d1a17');
        for (let vy = topY + 18; vy <= topY + 25; vy++) {
          const vw = Math.round(4 + (vy - topY - 18) * 0.9);
          for (let vx = midX - vw; vx <= midX + vw; vx++) {
            setDot(vx, vy, vy === topY + 25 && glowOn ? '#d99b43' : this._sampleSkinColor(skin, vx, vy, -0.28));
          }
        }
        drawLine(midX, botY - 8, midX, botY + 8, '#9e2a20');
      };

      const cx = 88;
      const baseY = 104;
      const sideSign = rNorm === 1 ? 1 : (rNorm === 3 ? -1 : 0);

      if (gearId === 'zane_zeku_m') {
        if (rNorm === 0 || rNorm === 2) {
          fillTriIso(cx, 18, cx - 68, baseY - 10, cx - 28, baseY + 6, 0.36);
          fillTriIso(cx, 18, cx - 28, baseY + 6, cx + 24, baseY + 8, rNorm === 2 ? -0.08 : 0.05);
          fillTriIso(cx, 18, cx + 24, baseY + 8, cx + 68, baseY - 8, -0.42);
          if (rNorm === 0) drawDoorOpening(cx - 2, 54, baseY + 6, 20, 0);
          else drawRearStormDetail(cx - 1, 20, baseY + 5);
        } else {
          // 동/서 측면 뷰: 익스텐션 A프레임이 좌/우로 날렵하게 돌출된 비대칭 실루엣!
          const apexX = cx - sideSign * 8;
          const frontTip = cx + sideSign * 66;
          const rearTip = cx - sideSign * 64;
          fillTriIso(apexX, 18, rearTip, baseY - 8, cx - sideSign * 6, baseY + 7, sideSign > 0 ? 0.34 : -0.34);
          fillTriIso(apexX, 18, cx - sideSign * 6, baseY + 7, cx + sideSign * 42, 48, sideSign > 0 ? 0.14 : 0.22);
          fillTriIso(cx + sideSign * 42, 48, cx - sideSign * 6, baseY + 7, frontTip, baseY + 2, sideSign > 0 ? -0.22 : 0.30);
          drawDoorOpening(cx + sideSign * 30, 54, baseY + 3, 15, sideSign * 8);
        }
      } else if (gearId === 'sabbatical_mg') {
        if (rNorm === 0) {
          fillTriIso(cx + 4, 16, cx - 64, baseY - 12, cx - 30, baseY + 4, 0.32);
          fillTriIso(cx + 4, 16, cx + 32, baseY + 4, cx + 66, baseY - 10, -0.42);
          fillTriIso(cx + 4, 16, cx - 36, 48, cx + 28, 50, 0.45);
          fillTriIso(cx - 36, 48, cx - 30, baseY + 4, cx + 28, 50, 0.08);
          fillTriIso(cx + 28, 50, cx - 30, baseY + 4, cx + 32, baseY + 4, -0.18);
          drawDoorOpening(cx - 2, 54, baseY + 4, 19, 0);
          drawLine(cx - 36, 48, cx - 40, baseY + 5, '#1e1d1b');
          drawLine(cx + 28, 50, cx + 34, baseY + 5, '#1e1d1b');
        } else if (rNorm === 2) {
          // 북향(후면): 원폴 후면 3각 벨 라인이 카메라를 향하고 전면 터널 어닝은 북쪽으로 뻗음
          fillTriIso(cx, 16, cx - 64, baseY - 6, cx - 18, baseY + 7, 0.34);
          fillTriIso(cx, 16, cx - 18, baseY + 7, cx + 18, baseY + 7, -0.06);
          fillTriIso(cx, 16, cx + 18, baseY + 7, cx + 64, baseY - 6, -0.42);
          drawRearStormDetail(cx, 18, baseY + 5);
        } else {
          // 동/서 측면 뷰: 전면 터널 브릿지 어닝이 좌/우로 대담하게 뻗어 나온 측면 명품 실루엣!
          const poleX = cx - sideSign * 16;
          const tunnelTopX = cx + sideSign * 44;
          const tunnelBotX = cx + sideSign * 66;
          const rearBotX = cx - sideSign * 62;
          fillTriIso(poleX, 16, rearBotX, baseY - 6, cx - sideSign * 8, baseY + 6, sideSign > 0 ? 0.35 : -0.35);
          fillTriIso(poleX, 16, cx - sideSign * 8, baseY + 6, tunnelTopX, 46, 0.16);
          fillTriIso(tunnelTopX, 46, cx - sideSign * 8, baseY + 6, tunnelBotX, baseY + 3, sideSign > 0 ? -0.25 : 0.28);
          drawDoorOpening(cx + sideSign * 38, 52, baseY + 3, 14, sideSign * 10);
          drawLine(tunnelTopX, 46, tunnelBotX, baseY + 4, '#1e1d1b');
        }
      } else if (gearId === 'zpacks_duplex') {
        if (rNorm === 0 || rNorm === 2) {
          fillTriIso(cx - 18, 28, cx - 62, baseY - 6, cx - 8, baseY + 8, 0.38);
          fillTriIso(cx - 18, 28, cx + 22, 30, cx - 8, baseY + 8, rNorm === 2 ? -0.05 : 0.12);
          fillTriIso(cx + 22, 30, cx - 8, baseY + 8, cx + 58, baseY - 4, -0.32);
          if (rNorm === 0) {
            drawLine(cx - 8, 34, cx - 8, baseY + 9, '#adb5bd');
            drawLine(cx + 22, 30, cx + 24, baseY - 2, '#6c757d');
            drawDoorOpening(cx - 8, 56, baseY + 6, 15, 0);
          } else {
            drawLine(cx - 18, 28, cx - 38, baseY + 6, '#9e2a20');
            drawRearStormDetail(cx + 2, 30, baseY + 5);
          }
        } else {
          // 동/서 측면: A프레임 박공(Gable) 단면과 트레킹 폴 지지대가 선명하게 보이는 하이커 뷰
          const peakX = cx + sideSign * 6;
          fillTriIso(peakX, 26, cx - 56, baseY + 2, cx + 4, baseY + 8, 0.35);
          fillTriIso(peakX, 26, cx + 4, baseY + 8, cx + 58, baseY + 1, -0.32);
          drawDoorOpening(cx + sideSign * 18, 50, baseY + 4, 15, sideSign * 6);
          drawLine(cx + sideSign * 18, 32, cx + sideSign * 18, baseY + 5, '#ced4da');
        }
      } else if (gearId === 'tipi_tent') {
        fillTriIso(cx, 14, cx - 64, baseY - 8, cx - 22, baseY + 6, 0.34);
        fillTriIso(cx, 14, cx - 22, baseY + 6, cx + 20, baseY + 6, rNorm === 2 ? -0.08 : 0.02);
        fillTriIso(cx, 14, cx + 20, baseY + 6, cx + 64, baseY - 8, -0.45);
        g.fillStyle = '#1d1a17';
        g.fillRect(cx - 7, 13, 14, 6);
        // 회전 방향에 따른 연통 잭 패치 및 출입문 위치 이동
        const jackX = rNorm === 0 ? cx + 14 : (rNorm === 1 ? cx - 18 : (rNorm === 2 ? cx - 20 : cx + 12));
        g.fillStyle = '#38332e';
        g.fillRect(jackX, 44, 7, 7);
        if (rNorm === 0) drawDoorOpening(cx, 52, baseY + 5, 17, 0);
        else if (rNorm === 1) drawDoorOpening(cx + 26, 54, baseY + 1, 13, 10);
        else if (rNorm === 3) drawDoorOpening(cx - 26, 54, baseY + 1, 13, -10);
        else drawRearStormDetail(cx, 20, baseY + 5);
      } else if (gearId === 'bell_tent') {
        const roofTop = 20;
        const wallTop = 68;
        const halfW = 66;
        for (let y = roofTop; y <= wallTop; y++) {
          const t = (y - roofTop) / (wallTop - roofTop);
          const hw = Math.round(3 + Math.pow(t, 0.92) * (halfW - 3));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            setDot(x, y, this._sampleSkinColor(skin, x, y, -rel * 0.65));
          }
          setDot(cx - hw, y, '#1c1915');
          setDot(cx + hw, y, '#1c1915');
        }
        for (let y = wallTop + 1; y <= baseY + 4; y++) {
          const curve = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((y - wallTop) / 48, 2))) * 2);
          const hw = halfW - 3 + curve;
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / halfW;
            setDot(x, y, this._sampleSkinColor(skin, x, y, -rel * 0.55 - 0.15));
          }
          setDot(cx - hw, y, '#1c1915');
          setDot(cx + hw, y, '#1c1915');
        }
        const winOffsets = rNorm === 2 ? [-40, 0, 40] : (rNorm === 1 ? [-34, -4] : (rNorm === 3 ? [4, 34] : [-38, 38]));
        winOffsets.forEach((ox) => {
          for (let wy = 84; wy <= 95; wy++) {
            const ww = Math.round(Math.sqrt(Math.max(0, 96 - (wy - 95) ** 2)));
            for (let wx = cx + ox - ww; wx <= cx + ox + ww; wx++) {
              setDot(wx, wy, glowOn ? (((wx + wy) & 1) ? '#ffd678' : '#b87f2e') : '#24201b');
            }
          }
        });
        if (rNorm === 0) drawDoorOpening(cx, 52, baseY + 4, 18, 0);
        else if (rNorm === 1) drawDoorOpening(cx + 34, 54, baseY + 2, 14, 8);
        else if (rNorm === 3) drawDoorOpening(cx - 34, 54, baseY + 2, 14, -8);
        else drawRearStormDetail(cx, 24, baseY + 4);
      } else if (gearId === 'dome_shelter' || gearId === 'atlas_dome') {
        const radX = 72;
        const radY = 68;
        for (let y = baseY - radY; y <= baseY + 4; y++) {
          const dy = (baseY - y) / radY;
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, dy), 1.9) * 0.90)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const nx = (x - cx) / radX;
            const ny = -dy;
            const ndotl = (-nx * 0.65 - ny * 0.45) - 0.12;
            setDot(x, y, this._sampleSkinColor(skin, x, y, ndotl));
          }
          setDot(cx - hw, y, '#141714');
          setDot(cx + hw, y, '#141714');
        }
        for (let x = cx - 66; x <= cx + 66; x++) {
          const t = (x - cx) / 66;
          const yA = Math.round(38 + t * t * 65);
          const yB = Math.round(48 + (t - 0.28) * (t - 0.28) * 48);
          const yC = Math.round(48 + (t + 0.28) * (t + 0.28) * 48);
          [yA, yB, yC].forEach((py) => {
            if (py >= baseY - radY + 4 && py <= baseY + 3) {
              setDot(x, py, '#141618');
              setDot(x, py + 1, '#25292e');
            }
          });
        }
        if (rNorm === 0) drawDoorOpening(cx, 62, baseY + 4, 17, 0);
        else if (rNorm === 1) drawDoorOpening(cx + 34, 64, baseY + 2, 14, 7);
        else if (rNorm === 3) drawDoorOpening(cx - 34, 64, baseY + 2, 14, -7);
        else {
          // 북향 아틀라스 후면 루프 벤틸레이션 캡
          g.fillStyle = '#1f2421';
          g.fillRect(cx - 14, 42, 28, 6);
        }
      } else {
        // 힐레베르그 알락 2 (4방향 회전 지원!)
        const radX = (rNorm === 1 || rNorm === 3) ? 62 : 56;
        const radY = 52;
        for (let y = baseY - radY; y <= baseY + 4; y++) {
          const dy = Math.max(0, (baseY - y) / radY);
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - dy * dy * 0.92)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const nx = (x - cx) / radX;
            const ndotl = (-nx * 0.68 + dy * 0.35) - 0.08;
            setDot(x, y, this._sampleSkinColor(skin, x, y, ndotl));
          }
          setDot(cx - hw, y, '#171513');
          setDot(cx + hw, y, '#171513');
        }
        for (let x = cx - (radX - 6); x <= cx + (radX - 6); x++) {
          const t = (x - cx) / (radX - 6);
          const py1 = Math.round(52 + t * t * 52);
          if (py1 <= baseY + 3) {
            setDot(x, py1, '#16181a');
            setDot(x, py1 + 1, '#2b2f33');
          }
        }
        if (rNorm === 0) drawDoorOpening(cx, 68, baseY + 4, 15, 0);
        else if (rNorm === 1) drawDoorOpening(cx + 26, 68, baseY + 2, 13, 6);
        else if (rNorm === 3) drawDoorOpening(cx - 26, 68, baseY + 2, 13, -6);
        else drawRearStormDetail(cx, 54, baseY + 3);
        g.fillStyle = '#b02a21';
        g.fillRect(cx + (rNorm === 3 ? 18 : -24), 82, 4, 2);
      }

      // 팽팽한 가이라인 & 단조 펙
      drawLine(24, baseY - 12, 8, baseY + 4, '#9e2a20');
      drawLine(W - 25, baseY - 12, W - 9, baseY + 4, '#7a2018');
      g.fillStyle = '#adb5bd';
      g.fillRect(7, baseY + 3, 2, 3);
      g.fillRect(W - 9, baseY + 3, 2, 3);

      this.tentCache.set(key, c);
      return c;
    }

    // ========================================================================
    // 2. 매니악 개라지 브랜드 & 실존 캠핑 장비 4방향(상·하·좌·우) 도트 렌더링!
    // ========================================================================
    drawPlacedGear(ctx, world, g, infoOrTime, maybeTime) {
      let info = infoOrTime;
      let time = maybeTime;
      if (typeof infoOrTime === 'number' || !infoOrTime) {
        time = typeof infoOrTime === 'number' ? infoOrTime : 0;
        info = world.getGearInfo(g.gearId);
      }
      if (!info) return;

      const rot = (((g.rot || 0) % 4) + 4) % 4; // 0:남(하), 1:동(우), 2:북(상), 3:서(좌)
      const isNight = world.isNightTime();
      const sleepingHere = world.state.player.pose === 'sleep' && world.state.player.seatedUid === g.uid;
      const skinId = g.skinId || world.state.activeTentSkin || 'sand_tan';

      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));
      ctx.imageSmoothingEnabled = false;

      // 디아블로풍 45도 사선 장그림자
      const rxShadow = (rot === 1 || rot === 3) && (info.id === 'wood_table' || info.id === 'windscreen')
        ? info.radius * 0.72
        : info.radius * 1.12;
      const ryShadow = (rot === 1 || rot === 3) && (info.id === 'wood_table' || info.id === 'windscreen')
        ? info.radius * 0.68
        : info.radius * 0.44;
      drawIsoCastShadow(ctx, rxShadow, ryShadow, info.category === 'shelter' ? 36 : 14);

      if (info.category === 'shelter') {
        const bmp = this._getTentCanvas(info.id, skinId, isNight || sleepingHere, rot);
        const dw = Math.round(bmp.width * P);
        const dh = Math.round(bmp.height * P);
        ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 22), dw, dh);

        if (sleepingHere) {
          const zOff = (time * 14) % 22;
          ctx.font = 'bold 12px "Pretendard", sans-serif';
          ctx.fillStyle = `rgba(235, 220, 185, ${1 - zOff / 22})`;
          ctx.fillText('Zzz...', 18, -dh * 0.55 - zOff);
        }
        ctx.restore();
        return;
      }

      // 4방향 체어 공통 도트 렌더러 (0:정면, 1:우측면, 2:후면 등받이, 3:좌측면)
      const drawChair4Dir = (cfg) => {
        if (cfg.rocker) {
          const rock = Math.sin(time * 2.3) * 0.035;
          ctx.rotate(rock);
        }
        if (rot === 0) {
          // ⬇ 남쪽(정면): 등받이 안쪽 + 앞으로 돌출된 좌판 + 양쪽 암레스트
          px(ctx, -9, -1, 2, 6, cfg.legL);
          px(ctx, 7, -1, 2, 6, cfg.legR);
          if (cfg.rocker) px(ctx, -11, 4, 22, 2, '#adb5bd');
          px(ctx, -10, -cfg.h, 20, cfg.h - 4, cfg.edge);
          px(ctx, -9, -cfg.h + 1, 11, cfg.h - 8, cfg.seatHi);
          px(ctx, 2, -cfg.h + 1, 7, cfg.h - 8, cfg.seatShade);
          if (cfg.stripe) px(ctx, -2, -cfg.h + 1, 4, cfg.h - 8, cfg.stripe);
          // 앞으로 펼쳐진 좌판
          px(ctx, -10, -7, 20, 5, cfg.seatShade);
          px(ctx, -9, -8, 18, 4, cfg.seatHi);
          if (cfg.arm) {
            px(ctx, -12, -12, 3, 6, cfg.arm);
            px(ctx, 9, -12, 3, 6, cfg.armShade || cfg.arm);
          }
          if (cfg.accent) px(ctx, -3, -cfg.h + 1, 6, 1, cfg.accent);
        } else if (rot === 2) {
          // ⬆ 북쪽(후면): 등받이 뒷면 프레임·몰리 웨빙·월넛 가로대가 정면으로 보임!
          px(ctx, -9, -2, 2, 7, cfg.legL);
          px(ctx, 7, -2, 2, 7, cfg.legR);
          if (cfg.rocker) px(ctx, -11, 4, 22, 2, '#868e96');
          if (cfg.arm) {
            px(ctx, -12, -13, 3, 4, cfg.arm);
            px(ctx, 9, -13, 3, 4, cfg.armShade || cfg.arm);
          }
          px(ctx, -10, -cfg.h, 20, cfg.h - 2, cfg.edge);
          px(ctx, -9, -cfg.h + 1, 10, cfg.h - 4, cfg.backMain || cfg.seatShade);
          px(ctx, 1, -cfg.h + 1, 8, cfg.h - 4, cfg.backDark || cfg.edge);
          // 후면 스파인 프레임 또는 벨크로/월넛 디테일
          px(ctx, -1, -cfg.h + 2, 2, cfg.h - 4, cfg.legL);
          px(ctx, -6, -cfg.h + 5, 12, 2, cfg.accent || cfg.legR);
        } else {
          // ➡ 동쪽(rot=1) / ⬅ 서쪽(rot=3): 등받이와 좌판이 좌우 측면 실루엣으로 선명히 구분!
          const s = rot === 1 ? 1 : -1;
          const backX = s > 0 ? -10 : 5;
          const seatX = s > 0 ? -8 : -9;
          px(ctx, -8, -1, 2, 6, cfg.legL);
          px(ctx, 6, -1, 2, 6, cfg.legR);
          if (cfg.rocker) px(ctx, -13, 4, 26, 2, '#adb5bd');
          // 경사진 측면 등받이 기둥
          px(ctx, backX, -cfg.h, 5, cfg.h - 2, cfg.edge);
          px(ctx, backX + 1, -cfg.h + 1, 3, cfg.h - 4, s > 0 ? cfg.seatHi : cfg.seatShade);
          // 수평 좌판
          px(ctx, seatX, -9, 17, 5, cfg.edge);
          px(ctx, seatX + 1, -9, 15, 3, cfg.seatHi);
          if (cfg.stripe) px(ctx, seatX + 5, -9, 4, 3, cfg.stripe);
          if (cfg.arm) {
            px(ctx, -7, -14, 14, 2, cfg.arm);
            if (cfg.brass) px(ctx, s > 0 ? -8 : 6, -9, 2, 2, '#e6b845');
          }
        }
      };

      switch (info.id) {
        case 'low_chair':
          drawChair4Dir({
            h: 20, legL: '#384047', legR: '#212529', edge: '#1a1c1f',
            seatHi: '#9c886b', seatShade: '#6e5f49', backMain: '#594d3b', backDark: '#3b3327',
            accent: '#38b6ff'
          });
          break;
        case 'kermit_chair':
          drawChair4Dir({
            h: 22, legL: '#4a2b16', legR: '#2e1a0d', edge: '#29170b',
            seatHi: '#9e8460', seatShade: '#786346', backMain: '#6e5a3f', backDark: '#473927',
            stripe: '#8c3123', arm: '#6e4223', armShade: '#4f2e18', accent: '#59341b', brass: true
          });
          break;
        case 'snowpeak_low30':
          drawChair4Dir({
            h: 24, legL: '#868e96', legR: '#495057', edge: '#262420',
            seatHi: '#4f4b3e', seatShade: '#36332a', backMain: '#38352c', backDark: '#24221c',
            arm: '#cfa86b', armShade: '#9e7e4d'
          });
          break;
        case 'coleman_lay':
          drawChair4Dir({
            h: 27, legL: '#2b3035', legR: '#181a1d', edge: '#1b2418',
            seatHi: '#495c40', seatShade: '#2f3d29', backMain: '#33422d', backDark: '#20291c',
            arm: '#2b3035', armShade: '#1a1d20', accent: '#5c7350'
          });
          break;
        case 'helinox_savannah':
          drawChair4Dir({
            h: 28, legL: '#868e96', legR: '#495057', edge: '#16181c',
            seatHi: '#3e4552', seatShade: '#262b33', backMain: '#252a33', backDark: '#171a20',
            arm: '#2b3038', rocker: true, accent: '#adb5bd'
          });
          break;
        case 'camping_cot':
        case 'hammock': {
          // 4방향 야전침대 (0/2: SW-NE 사선 + 베개 좌/우 전환, 1/3: NW-SE 직교 사선 + 베개 상/하 전환!)
          [-18, 0, 18].forEach((lx) => px(ctx, lx, 0, 2, 5, '#181a1d'));
          ctx.fillStyle = '#6e5c42';
          ctx.beginPath();
          if (rot === 0 || rot === 2) {
            ctx.moveTo(-40, -5); ctx.lineTo(28, -14); ctx.lineTo(40, -4); ctx.lineTo(-28, 5);
          } else {
            ctx.moveTo(-40, -13); ctx.lineTo(-26, -21); ctx.lineTo(40, -3); ctx.lineTo(26, 5);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#292218';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // 회전 방향에 따른 택티컬 필로우(베개) 위치
          if (rot === 0) px(ctx, -24, -8, 9, 4, '#434f3a');
          else if (rot === 2) px(ctx, 16, -12, 9, 4, '#434f3a');
          else if (rot === 1) px(ctx, -26, -16, 9, 4, '#434f3a');
          else px(ctx, 16, -5, 9, 4, '#434f3a');
          break;
        }

        // --- 매니악 화로대 & 난로 4종 (4방향 회전 지원!) ---
        case 'solo_firepit': {
          const stOffsets = [[18, -6], [-26, -6], [-26, -12], [18, -12]];
          const [sx, sy] = stOffsets[rot];
          px(ctx, sx, sy, 10, 9, '#3d2817');
          px(ctx, sx, sy, 5, 9, '#543821');
          px(ctx, sx, sy - 2, 10, 2, '#bfa078');
          px(ctx, sx + 4, sy - 10, 2, 9, '#734a28');
          px(ctx, sx + 2, sy - 7, 5, 3, '#adb5bd');

          const pkX = rot === 1 || rot === 2 ? 12 : -24;
          px(ctx, pkX, 4, 12, 1, '#495057');
          px(ctx, pkX - 3, 4, 4, 2, '#8c5832');

          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-16, 7); ctx.lineTo(13, -10);
          ctx.moveTo(16, 7); ctx.lineTo(-13, -10);
          ctx.stroke();
          if (rot === 0 || rot === 2) {
            px(ctx, -14, -7, 28, 4, '#868e96');
            px(ctx, -14, -8, 16, 2, '#ced4da');
            px(ctx, -11, -11, 22, 4, '#3d2616');
          } else {
            px(ctx, -10, -10, 20, 7, '#868e96');
            px(ctx, -10, -11, 10, 2, '#ced4da');
            px(ctx, -7, -12, 14, 5, '#3d2616');
          }
          if (g.lit) {
            px(ctx, -7, -8, 14, 2, '#ff4500');
            this._drawPixelFlame(ctx, 0, -18, Math.min(1.15, 0.55 + (g.fuel || 40) / 95), g.flameType || 'warm', time);
          }
          break;
        }
        case 'sanzoku_mouncol': {
          if (g.lit) {
            ctx.fillStyle = 'rgba(255, 130, 40, 0.25)';
            for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
              const ang = a + rot * 0.4;
              ctx.fillRect(Math.cos(ang) * 28 - 3, 4 + Math.sin(ang) * 12, 6, 3);
            }
          }
          px(ctx, -13, -1, 2, 8, '#1a1918');
          px(ctx, rot % 2 === 0 ? 0 : -3, 1, 2, 8, '#1a1918');
          px(ctx, 12, -1, 2, 8, '#1a1918');
          px(ctx, -16, -15, 32, 15, '#1f1d1b');
          px(ctx, -15, -14, 16, 13, '#2e2b28');
          const patCol = g.lit ? '#ff922b' : '#121110';
          const shift = (rot - 1) * 2;
          [-10 + shift, -3 + shift, 4 + shift, 9].forEach((ox) => {
            if (ox >= -13 && ox <= 11) {
              px(ctx, ox, -10, 3, 1, patCol);
              px(ctx, ox + 1, -12, 1, 5, patCol);
            }
          });
          if (g.lit) {
            this._drawPixelFlame(ctx, 0, -21, Math.min(1.25, 0.60 + (g.fuel || 50) / 90), g.flameType || 'warm', time);
          }
          break;
        }
        case 'hex_firepit': {
          px(ctx, -14, -17, 28, 19, '#6c757d');
          px(ctx, -13, -16, 15, 17, '#ced4da');
          px(ctx, 2, -16, 11, 17, '#868e96');
          px(ctx, -14, -18, 28, 2, '#f1f3f5');
          for (let hx = -11 + (rot % 2); hx <= 10; hx += 4) {
            px(ctx, hx, -2, 2, 1, '#212529');
            px(ctx, hx, -15, 2, 1, g.lit ? '#ffd43b' : '#343a40');
          }
          if (g.lit) {
            this._drawPixelFlame(ctx, 0, -23, Math.min(1.3, 0.65 + (g.fuel || 50) / 90), g.flameType || 'warm', time);
          }
          break;
        }
        case 'wood_stove': {
          // 위너웰 노마드 뷰 M 화목난로 (4방향 회전: 측면 내열창·전면 화구·연통 위치 회전!)
          const bodyW = (rot === 1 || rot === 3) ? 24 : 32;
          const halfB = Math.floor(bodyW / 2);
          px(ctx, -halfB + 2, 0, 2, 6, '#6c757d');
          px(ctx, halfB - 4, 0, 2, 6, '#495057');
          px(ctx, -halfB - 5, -18, bodyW + 10, 2, '#adb5bd'); // 워밍 랙
          px(ctx, -halfB, -21, bodyW, 21, '#343a40');
          px(ctx, -halfB + 1, -20, Math.ceil(bodyW * 0.55), 19, '#5c646b');

          if (rot === 0) {
            // 남향: 대형 측면 내열 유리창 정면 노출 + 우측 연통
            px(ctx, -12, -15, 16, 9, g.lit ? '#ff6b1a' : '#1b1e21');
            if (g.lit) {
              px(ctx, -9, -13, 10, 5, '#ffd43b');
              px(ctx, -6, -11, 4, 3, '#ffffff');
            }
            px(ctx, -9, -28, 7, 7, '#a85824');
            px(ctx, 7, -80, 4, 59, '#6c757d');
            px(ctx, 7, -80, 2, 59, '#ced4da');
            px(ctx, 6, -84, 6, 4, '#343a40');
          } else if (rot === 2) {
            // 북향: 스테인리스 후면 방열판 + 좌측 연통
            px(ctx, -10, -16, 20, 11, '#495057');
            px(ctx, 3, -28, 7, 7, '#a85824');
            px(ctx, -10, -80, 4, 59, '#6c757d');
            px(ctx, -10, -80, 2, 59, '#ced4da');
            px(ctx, -11, -84, 6, 4, '#343a40');
          } else {
            // 동향(rot=1) / 서향(rot=3): 전면 원형 유리 화구 도어 + 후방 연통
            const s = rot === 1 ? 1 : -1;
            const doorX = s > 0 ? 1 : -9;
            const pipeX = s > 0 ? -8 : 5;
            px(ctx, doorX, -15, 8, 9, g.lit ? '#ff6b1a' : '#1b1e21');
            if (g.lit) px(ctx, doorX + 2, -13, 4, 5, '#ffd43b');
            px(ctx, s > 0 ? 2 : -8, -28, 6, 7, '#a85824');
            px(ctx, pipeX, -80, 4, 59, '#6c757d');
            px(ctx, pipeX, -80, 2, 59, '#ced4da');
            px(ctx, pipeX - 1, -84, 6, 4, '#343a40');
          }
          break;
        }

        case 'wood_table': {
          // 스노우피크 IGT 블랙 + 소토 ST-310 + 탄 컬러 YETI 툰드라 45 (4방향 배치!)
          if (rot === 0 || rot === 2) {
            const flip = rot === 2 ? -1 : 1;
            const tblX = flip > 0 ? -24 : -16;
            const clrX = flip > 0 ? 19 : -37;
            px(ctx, tblX + 2, -6, 2, 11, '#212529');
            px(ctx, tblX + 36, -6, 2, 11, '#212529');
            px(ctx, tblX, -15, 40, 7, '#1e2124');
            px(ctx, tblX + (flip > 0 ? 2 : 14), -16, 24, 6, '#9e7c4f');
            px(ctx, tblX + (flip > 0 ? 27 : 2), -15, 11, 4, '#495057');
            px(ctx, tblX + 12, -22, 4, 6, '#3b2b20');
            // YETI 쿨러
            px(ctx, clrX, -12, 18, 13, '#8c7658');
            px(ctx, clrX, -13, 18, 4, '#cbb28c');
            if (rot === 0) {
              px(ctx, clrX + 3, -9, 2, 4, '#1a1c1e');
              px(ctx, clrX + 13, -9, 2, 4, '#1a1c1e');
              px(ctx, clrX + 6, -7, 6, 2, '#f8f9fa');
            } else {
              px(ctx, clrX + 3, -10, 12, 2, '#495057'); // 후면 힌지
            }
          } else {
            // 동/서 세로(남-북 축) IGT 키친 배치!
            px(ctx, -11, -4, 2, 10, '#212529');
            px(ctx, 9, -4, 2, 10, '#212529');
            px(ctx, -12, -24, 24, 20, '#1e2124');
            px(ctx, -10, -23, 20, 11, '#9e7c4f');
            px(ctx, -8, -11, 16, 5, '#495057');
            px(ctx, rot === 1 ? -4 : 1, -28, 4, 6, '#3b2b20');
            const cyOff = rot === 1 ? 5 : -34;
            px(ctx, -9, cyOff, 18, 11, '#8c7658');
            px(ctx, -9, cyOff - 1, 18, 3, '#cbb28c');
            px(ctx, -2, cyOff + 4, 5, 2, '#f8f9fa');
          }
          break;
        }
        case 'windscreen': {
          // 미니멀웍스 울타리 진막 캔버스 윈드스크린 (상·하·좌·우 4방향 방풍벽!)
          ctx.fillStyle = '#384034';
          ctx.strokeStyle = '#1e241b';
          ctx.lineWidth = 1.5;
          if (rot === 0) {
            [-26, 0, 26].forEach((pxX) => px(ctx, pxX, -24, 2, 28, '#868e96'));
            ctx.beginPath();
            ctx.moveTo(-39, 5); ctx.lineTo(-39, -28); ctx.lineTo(0, -35); ctx.lineTo(39, -28); ctx.lineTo(39, 5); ctx.lineTo(0, -2);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
          } else if (rot === 2) {
            [-26, 0, 26].forEach((pxX) => px(ctx, pxX, -22, 2, 28, '#868e96'));
            ctx.fillStyle = '#495443';
            ctx.beginPath();
            ctx.moveTo(-39, -2); ctx.lineTo(-39, -34); ctx.lineTo(0, -26); ctx.lineTo(39, -34); ctx.lineTo(39, -2); ctx.lineTo(0, 6);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
          } else {
            const s = rot === 1 ? 1 : -1;
            ctx.fillStyle = s > 0 ? '#495443' : '#333b2f';
            ctx.beginPath();
            ctx.moveTo(-16 * s, -40);
            ctx.lineTo(14 * s, -22);
            ctx.lineTo(14 * s, 10);
            ctx.lineTo(-16 * s, -8);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            px(ctx, -11 * s, -28, 2, 24, '#868e96');
            px(ctx, 9 * s, -15, 2, 25, '#868e96');
          }
          break;
        }
        case 'miyabi_38': {
          ctx.strokeStyle = '#212529';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -8); ctx.lineTo(-6, 4);
          ctx.moveTo(0, -8); ctx.lineTo(6, 4);
          ctx.moveTo(0, -8); ctx.lineTo((rot - 1.5) * 1.5, 5);
          ctx.stroke();
          px(ctx, -3, -21, 6, 13, '#1c1e21');
          px(ctx, -2, -19, 4, 9, '#ffdf80');
          px(ctx, -1 + (rot === 1 ? 1 : (rot === 3 ? -1 : 0)), -17, 2, 5, '#ffffff');
          break;
        }
        case 'brass_lantern': {
          // 산조쿠 쇼크(Shock) 단조 행어 + 이와타덴키 호롱 (4방향 회전!)
          const dirSign = rot === 3 ? -1 : (rot === 1 ? 1 : (rot === 2 ? -0.5 : 0.5));
          const poleX = rot === 3 ? 3 : -4;
          const lantX = rot === 3 ? -10 : (rot === 0 ? -1 : (rot === 2 ? -2 : 3));
          px(ctx, poleX, -44, 2, 48, '#1d1e21');
          if (rot === 1 || rot === 3) {
            const s = rot === 1 ? 1 : -1;
            px(ctx, poleX - (s > 0 ? 6 : -2), -40, 6, 2, '#1d1e21');
            px(ctx, s > 0 ? poleX : poleX - 10, -44, 12, 2, '#1d1e21');
          } else {
            px(ctx, -7, -41, 14, 2, '#1d1e21');
          }
          px(ctx, lantX + 3, -42, 1, 4, '#495057');
          if (rot === 2) {
            // 북향 시 철제 폴대가 호롱 앞에 서 있는 레이어링 표현
            px(ctx, lantX, -38, 7, 3, '#b8862d');
            px(ctx, lantX, -35, 7, 9, '#f59f00');
            px(ctx, lantX + 1, -34, 5, 7, '#ffe066');
            px(ctx, lantX, -26, 7, 3, '#8c621f');
            px(ctx, -1, -44, 2, 48, '#1d1e21');
          } else {
            px(ctx, lantX, -38, 7, 3, '#b8862d');
            px(ctx, lantX, -35, 7, 9, '#f59f00');
            px(ctx, lantX + 1, -34, 5, 7, '#ffe066');
            px(ctx, lantX + 2 + Math.round(dirSign * 0.5), -32, 3, 3, '#ffffff');
            px(ctx, lantX, -26, 7, 3, '#8c621f');
          }
          break;
        }
        case 'petromax_hk500': {
          px(ctx, -7, -9, 14, 8, '#a67b21');
          px(ctx, -5, -8, 8, 6, '#e0b445');
          // 회전 각도에 따라 붉은 압력 게이지 노브 위치 이동
          if (rot !== 2) {
            const gx = rot === 0 ? 0 : (rot === 1 ? 4 : -6);
            px(ctx, gx, -7, 2, 3, '#c92a2a');
          }
          px(ctx, -5, -22, 10, 13, '#fff9db');
          px(ctx, -3, -20, 6, 9, '#ffffff');
          px(ctx, -12, -25, 24, 3, '#cfa034');
          px(ctx, -5, -31, 10, 5, '#8c6818');
          break;
        }
        case 'string_garland': {
          // 네루디자인 후타마타 & 에디슨 스트링 가랜드 (가로형 vs 세로 대각선형!)
          if (rot === 0 || rot === 2) {
            px(ctx, -36, -54, 2, 58, '#4a3320');
            px(ctx, 34, -54, 2, 58, '#4a3320');
            ctx.strokeStyle = 'rgba(215, 198, 168, 0.78)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-53, -78); ctx.quadraticCurveTo(0, -54, 53, -78);
            ctx.stroke();
            for (let i = -4; i <= 4; i++) {
              const lx = i * 12;
              const ly = -66 + (16 - i * i) * 0.48;
              ctx.fillStyle = (i + rot) % 2 === 0 ? '#ffe599' : '#f5b855';
              ctx.beginPath();
              ctx.arc(lx, ly + 1, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            const s = rot === 1 ? 1 : -1;
            px(ctx, -16 * s, -68, 2, 56, '#4a3320');
            px(ctx, 14 * s, -46, 2, 54, '#4a3320');
            ctx.strokeStyle = 'rgba(215, 198, 168, 0.78)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-24 * s, -98); ctx.quadraticCurveTo(0, -64, 22 * s, -66);
            ctx.stroke();
            for (let i = -3; i <= 3; i++) {
              const t = (i + 3) / 6;
              const lx = (-22 * (1 - t) + 20 * t) * s;
              const ly = -94 * (1 - t) - 64 * t + Math.sin(t * Math.PI) * 12;
              ctx.fillStyle = i % 2 === 0 ? '#ffe599' : '#f5b855';
              ctx.beginPath();
              ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          break;
        }
        case 'telescope': {
          // 빅센 천체망원경 4방향 밤하늘 지향 각도!
          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -24); ctx.lineTo(-14, 8);
          ctx.moveTo(0, -24); ctx.lineTo(14, 8);
          ctx.moveTo(0, -24); ctx.lineTo(0, 10);
          ctx.stroke();
          ctx.save();
          ctx.translate(0, -26);
          if (rot === 2 || rot === 3) ctx.scale(-1, 1);
          const tilt = (rot === 0 || rot === 3) ? -0.35 : -0.68;
          ctx.rotate(tilt);
          px(ctx, -12, -4, 26, 6, '#e9ecef');
          px(ctx, 13, -5, 5, 8, '#1a1d20');
          px(ctx, 14, -4, 2, 6, '#3bc9db');
          ctx.restore();
          break;
        }
        case 'alien_lantern': {
          const floatY = Math.sin(time * 3.2) * 4;
          px(ctx, -6, -3, 12, 3, '#212529');
          ctx.save();
          ctx.translate(0, Math.round(-28 + floatY));
          ctx.strokeStyle = 'rgba(185, 103, 255, 0.72)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 5, Math.sin(time * 2) * 0.35 + rot * 0.78, 0, Math.PI * 2);
          ctx.stroke();
          px(ctx, -5, -5, 10, 10, '#2bb890');
          px(ctx, -3, -3, 6, 6, '#c3fae8');
          ctx.restore();
          break;
        }
        case 'rtx5090_rig': {
          const rgbCol = Math.floor(time * 4) % 2 === 0 ? '#74b816' : '#2bb890';
          if (rot === 0 || rot === 2) {
            px(ctx, -16, -8, 32, 8, '#181a1d');
            px(ctx, -14, -18, 28, 11, '#2b3035');
            if (rot === 0) {
              px(ctx, -13, -17, 11, 9, '#121416');
              px(ctx, 2, -17, 11, 9, '#121416');
            } else {
              px(ctx, -12, -16, 24, 7, '#343a40'); // 후면 백플레이트
            }
            px(ctx, -12, -19, 24, 2, rgbCol);
          } else {
            px(ctx, -9, -8, 18, 10, '#181a1d');
            px(ctx, -7, -20, 14, 13, '#2b3035');
            px(ctx, -5, -18, 10, 9, '#121416');
            px(ctx, -6, -21, 12, 2, rgbCol);
          }
          break;
        }
        default:
          break;
      }

      ctx.restore();
    }

    _drawPixelFlame(ctx, x, y, scale, flameType, time) {
      const f1 = Math.sin(time * 15) * 1.5;
      const f2 = Math.cos(time * 21) * 1.2;
      let cBase = '#b82814', cOuter = '#e85912', cMid = '#f5a623', cCore = '#fff4bd';
      if (flameType === 'gold') {
        cBase = '#c95f00'; cOuter = '#f08c00'; cMid = '#ffd43b'; cCore = '#ffffff';
      } else if (flameType === 'ocean') {
        cBase = '#0b5e6e'; cOuter = '#1098ad'; cMid = '#38d9a9'; cCore = '#e6fcf5';
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      px(ctx, -8, 1, 16, 5, cBase);
      px(ctx, -6, -4, 12, 7, cOuter);
      px(ctx, -4 + f1 * 0.5, -10, 8, 7, cOuter);
      px(ctx, -2 + f1, -16 + f2, 4, 7, cOuter);
      px(ctx, -4, -2, 8, 6, cMid);
      px(ctx, -2 + f2 * 0.5, -9, 4, 8, cMid);
      px(ctx, -2, 0, 4, 4, cCore);
      ctx.restore();
    }

    // 8방향 인덱스(0:S, 1:SE, 2:E, 3:NE, 4:N, 5:NW, 6:W, 7:SW) -> 5종 해부학 뷰 + 좌우 대칭 해석
    _resolveDir8(dir, fallbackFacing = 1) {
      const d = typeof dir === 'number'
        ? (((Math.round(dir) % 8) + 8) % 8)
        : (fallbackFacing < 0 ? 6 : 2);
      switch (d) {
        case 0: return { d, view: 'S', flipX: 1 };
        case 1: return { d, view: 'SE', flipX: 1 };
        case 2: return { d, view: 'E', flipX: 1 };
        case 3: return { d, view: 'NE', flipX: 1 };
        case 4: return { d, view: 'N', flipX: 1 };
        case 5: return { d, view: 'NE', flipX: -1 };
        case 6: return { d, view: 'E', flipX: -1 };
        case 7: return { d, view: 'SE', flipX: -1 };
        default: return { d: 0, view: 'S', flipX: 1 };
      }
    }

    // ========================================================================
    // 3. 디아블로풍 6등신 8방향 다각도 리얼 주인공 (정면·3/4앞·측면·3/4뒤·완전뒷모습!)
    // ========================================================================
    drawProtagonist(ctx, world, time) {
      const pl = world.state.player;
      if (pl.inJeep) return;

      const isWalk = pl.pose === 'walk';
      const isSit = pl.pose === 'sit';
      const isChop = pl.pose === 'chop' || (world.axeSwingTimer && world.axeSwingTimer > 0);
      const isFish = pl.pose === 'fish';
      const hurtFlash = (world.hurtFlashTimer || 0) > 0 && Math.floor(time * 20) % 2 === 0;

      const { view, flipX } = this._resolveDir8(pl.dir, pl.facing || 1);
      const isBack = view === 'N' || view === 'NE';

      const stride = isWalk ? Math.sin(time * 9.8) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 9.8)) * 1.4 : 0;
      const breath = Math.sin(time * 2.2) > 0.2 ? 0 : 0.5;
      const nearWarm = world.hasLitFire() || world.isNightTime();

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, isSit ? 16 : 13, 5.5, 22);

      ctx.save();
      ctx.scale(flipX, 1);
      if (hurtFlash) ctx.globalAlpha = 0.7;

      const oy = -Math.round(bob);
      const C = {
        ao: '#101214',
        hairDark: '#161419',
        hairMid: '#29242e',
        hairHi: nearWarm ? '#b87642' : '#433b4a',
        skinShadow: '#9e7256',
        skinMid: hurtFlash ? '#e07a7a' : '#cca082',
        skinHi: '#e6bfa3',
        jacketAO: '#161d26',
        jacketShade: '#232f3d',
        jacketMain: hurtFlash ? '#8c3236' : '#354659',
        jacketHi: '#4f657d',
        jacketRim: nearWarm ? '#d98e4c' : '#6c85a1',
        packShade: '#2e271d',
        packMain: '#4a3f2f',
        packHi: '#63543e',
        pantsAO: '#2b241b',
        pantsShade: '#4a3f31',
        pantsMain: '#695a46',
        pantsHi: '#85735b',
        bootSole: '#12100e',
        bootShade: '#2e2016',
        bootMain: '#4a3322',
        bootLace: '#a83629'
      };

      if (isSit) {
        if (view === 'S') {
          // ⬇ 정면 착석 (무릎과 부츠가 정면 카메라를 향함 + 시에라컵 파지)
          px(ctx, -6, -15, 5, 11, C.pantsMain);
          px(ctx, 1, -15, 5, 11, C.pantsShade);
          px(ctx, -5, -14, 2, 9, C.pantsHi);
          px(ctx, -6, -4, 5, 4, C.bootMain);
          px(ctx, 1, -4, 5, 4, C.bootShade);
          px(ctx, -6, -1, 5, 2, C.bootSole);
          px(ctx, 1, -1, 5, 2, C.bootSole);
          px(ctx, -7, -36 + breath, 14, 21, C.jacketAO);
          px(ctx, -6, -35 + breath, 12, 19, C.jacketMain);
          px(ctx, -5, -34 + breath, 4, 15, C.jacketHi);
          px(ctx, 0, -35 + breath, 1, 18, C.jacketAO); // 중앙 지퍼
          px(ctx, -8, -33 + breath, 3, 10, C.jacketHi);
          px(ctx, 5, -33 + breath, 3, 9, C.jacketShade);
          px(ctx, 2, -28 + breath, 5, 6, '#adb5bd');
          px(ctx, 3, -27 + breath, 2, 4, '#dee2e6');
        } else if (view === 'N') {
          // ⬆ 후면 착석 (의자 등받이 너머로 보이는 뒷모습 어깨·후드·뒷머리!)
          px(ctx, -6, -14, 5, 9, C.pantsAO);
          px(ctx, 1, -14, 5, 9, C.pantsAO);
          px(ctx, -7, -36 + breath, 14, 21, C.jacketAO);
          px(ctx, -6, -35 + breath, 12, 19, C.jacketShade);
          px(ctx, -5, -35 + breath, 5, 17, C.jacketMain);
          px(ctx, -5, -37 + breath, 10, 3, C.jacketAO); // 스톰 후드 칼라
          px(ctx, 6, -32 + breath, 3, 8, C.jacketShade);
          px(ctx, 8, -29 + breath, 4, 5, '#adb5bd');
        } else {
          // ➡ / ⬅ 측면 착석
          px(ctx, -6, -15, 11, 5, C.pantsShade);
          px(ctx, -5, -16, 11, 4, C.pantsMain);
          px(ctx, 4, -16, 5, 12, C.pantsMain);
          px(ctx, 4, -16, 2, 12, C.pantsHi);
          px(ctx, 6, -10, 3, 6, C.pantsShade);
          px(ctx, 4, -4, 9, 4, C.bootMain);
          px(ctx, 4, -1, 10, 2, C.bootSole);
          px(ctx, 7, -4, 2, 1, C.bootLace);
          px(ctx, -7, -36 + breath, 13, 21, C.jacketAO);
          px(ctx, -6, -35 + breath, 11, 19, C.jacketMain);
          px(ctx, -6, -35 + breath, 4, 19, C.jacketShade);
          px(ctx, 0, -34 + breath, 4, 16, C.jacketHi);
          px(ctx, 4, -34 + breath, 1, 15, C.jacketRim);
          px(ctx, -1, -30 + breath, 9, 4, C.jacketHi);
          px(ctx, 7, -29 + breath, 3, 3, C.skinMid);
          px(ctx, 10, -31 + breath, 5, 6, '#adb5bd');
          px(ctx, 11, -30 + breath, 2, 4, '#dee2e6');
        }
      } else if (view === 'S') {
        // --- [정면 S] 양어깨 대칭 재킷 · 양팔 교차 스윙 · 수직 원근 보행 다리 ---
        const lLift = stride > 0 ? 1.5 : -2.2;
        const rLift = stride < 0 ? 1.5 : -2.2;
        // 어깨 뒤로 살짝 보이는 백팩 상단 침낭 매트 롤
        px(ctx, -7, -47 + oy + breath, 14, 4, '#6e5236');
        // 양다리 (수직 보행 원근감)
        px(ctx, -6, -24 + oy, 5, 11, C.pantsMain);
        px(ctx, -6, -13 + oy + lLift, 5, 9, stride >= 0 ? C.pantsHi : C.pantsShade);
        px(ctx, -6, -5 + oy + lLift, 5, 4, C.bootMain);
        px(ctx, -6, -1 + oy + lLift, 5, 2, C.bootSole);

        px(ctx, 1, -24 + oy, 5, 11, C.pantsShade);
        px(ctx, 1, -13 + oy + rLift, 5, 9, stride < 0 ? C.pantsHi : C.pantsShade);
        px(ctx, 1, -5 + oy + rLift, 5, 4, C.bootShade);
        px(ctx, 1, -1 + oy + rLift, 5, 2, C.bootSole);

        // 대칭 마운틴 재킷 몸통 & 중앙 방수 지퍼 & 양쪽 배낭 멜빵
        px(ctx, -7, -45 + oy + breath, 14, 21, C.jacketAO);
        px(ctx, -6, -44 + oy + breath, 12, 19, C.jacketMain);
        px(ctx, -6, -44 + oy + breath, 5, 15, C.jacketHi);
        px(ctx, 0, -44 + oy + breath, 1, 19, C.jacketAO);
        px(ctx, -5, -44 + oy + breath, 2, 13, C.packShade);
        px(ctx, 3, -44 + oy + breath, 2, 13, C.packShade);
        px(ctx, -3, -39 + oy + breath, 6, 1, '#d4a84f');
        px(ctx, -5, -47 + oy + breath, 10, 3, C.jacketShade);
        // 왼팔
        const lArmY = Math.round(-stride * 2.5);
        px(ctx, -9, -43 + oy + lArmY, 3, 14, C.jacketHi);
        px(ctx, -9, -29 + oy + lArmY, 3, 3, C.skinHi);
      } else if (view === 'N') {
        // --- [완전 뒷모습 N] 등 한가운데 메고 있는 사보타 부시크래프트 백팩 & 뒷머리! ---
        const lLift = stride > 0 ? -2.2 : 1.2;
        const rLift = stride < 0 ? -2.2 : 1.2;
        px(ctx, -6, -24 + oy, 5, 11, C.pantsAO);
        px(ctx, -6, -13 + oy + lLift, 5, 9, C.pantsShade);
        px(ctx, -6, -5 + oy + lLift, 5, 4, C.bootShade);
        px(ctx, -6, -1 + oy + lLift, 5, 2, C.bootSole);

        px(ctx, 1, -24 + oy, 5, 11, C.pantsAO);
        px(ctx, 1, -13 + oy + rLift, 5, 9, C.pantsShade);
        px(ctx, 1, -5 + oy + rLift, 5, 4, C.bootShade);
        px(ctx, 1, -1 + oy + rLift, 5, 2, C.bootSole);

        // 양팔 & 등판 재킷
        const lArmY = Math.round(stride * 2.5);
        const rArmY = Math.round(-stride * 2.5);
        px(ctx, -9, -43 + oy + lArmY, 3, 14, C.jacketMain);
        px(ctx, -9, -29 + oy + lArmY, 3, 3, C.skinShadow);
        px(ctx, 6, -43 + oy + rArmY, 3, 14, C.jacketShade);
        px(ctx, 6, -29 + oy + rArmY, 3, 3, C.skinShadow);

        px(ctx, -7, -45 + oy + breath, 14, 21, C.jacketAO);
        px(ctx, -6, -44 + oy + breath, 12, 19, C.jacketShade);
        px(ctx, -6, -44 + oy + breath, 5, 19, C.jacketMain);
        px(ctx, -5, -47 + oy + breath, 10, 3, C.jacketAO);

        // 정중앙 풀 디테일 부시크래프트 백팩 + 상단 블랭킷 롤 + 가죽 버클 스트랩 + 시에라컵
        px(ctx, -7, -46 + oy + breath, 14, 4, '#6e5236');
        px(ctx, -6, -42 + oy + breath, 12, 17, C.packShade);
        px(ctx, -5, -41 + oy + breath, 10, 15, C.packMain);
        px(ctx, -5, -41 + oy + breath, 4, 14, C.packHi);
        px(ctx, -4, -42 + oy + breath, 1, 15, '#261b12');
        px(ctx, 3, -42 + oy + breath, 1, 15, '#261b12');
        px(ctx, -4, -34 + oy + breath, 1, 2, '#d4a84f');
        px(ctx, 3, -34 + oy + breath, 1, 2, '#d4a84f');
        px(ctx, 6, -37 + oy + breath, 2, 8, C.packShade); // 사이드 파우치
      } else if (view === 'NE') {
        // --- [3/4 대각선 뒷모습 NE/NW] 사선 백팩 등판 + 뒷덜미·머리카락 (얼굴 비노출!) ---
        const lSwing = stride * 4.2;
        const rSwing = -stride * 4.2;
        const lLift = stride > 0.15 ? -2 : 0;
        const rLift = stride < -0.15 ? -2 : 0;

        px(ctx, -4 + lSwing * 0.6, -24 + oy, 5, 11, C.pantsAO);
        px(ctx, -4 + lSwing, -13 + oy + lLift, 5, 9, C.pantsShade);
        px(ctx, -4 + lSwing, -5 + oy + lLift, 7, 4, C.bootShade);
        px(ctx, -4 + lSwing, -1 + oy + lLift, 7, 2, C.bootSole);

        px(ctx, 1 + rSwing * 0.6, -24 + oy, 5, 11, C.pantsShade);
        px(ctx, 1 + rSwing, -13 + oy + rLift, 5, 9, C.pantsMain);
        px(ctx, 1 + rSwing, -5 + oy + rLift, 7, 4, C.bootMain);
        px(ctx, 1 + rSwing, -1 + oy + rLift, 7, 2, C.bootSole);

        px(ctx, -7, -45 + oy + breath, 13, 21, C.jacketAO);
        px(ctx, -6, -44 + oy + breath, 11, 19, C.jacketShade);
        px(ctx, 1, -43 + oy + breath, 4, 17, C.jacketMain);
        px(ctx, -4, -47 + oy + breath, 9, 3, C.jacketAO);

        // 대각선 3/4 사보타 백팩 (등 위쪽에 입체적으로 얹힘!)
        px(ctx, -9, -46 + oy + breath, 11, 3, '#6e5236');
        px(ctx, -9, -43 + oy + breath, 10, 17, C.packShade);
        px(ctx, -8, -42 + oy + breath, 8, 15, C.packMain);
        px(ctx, -8, -42 + oy + breath, 3, 14, C.packHi);
        px(ctx, -3, -35 + oy + breath, 1, 2, '#d4a84f');
      } else {
        // --- [3/4 대각선 앞 SE/SW 및 순수 측면 E/W] ---
        const isDiag = view === 'SE';
        const lSwing = stride * (isDiag ? 4.4 : 5.5);
        const rSwing = -stride * (isDiag ? 4.4 : 5.5);
        const lLift = stride > 0.15 ? -2 : 0;
        const rLift = stride < -0.15 ? -2 : 0;

        // 사보타 백팩 측면 실루엣
        const pkX = isDiag ? -9 : -10;
        px(ctx, pkX, -42 + oy + breath, isDiag ? 5 : 6, 17, C.packShade);
        px(ctx, pkX + 1, -41 + oy + breath, 4, 15, C.packMain);
        px(ctx, pkX, -45 + oy + breath, 6, 3, '#6e5236');

        // 뒷다리
        px(ctx, -4 + lSwing * 0.6, -24 + oy, 5, 11, C.pantsAO);
        px(ctx, -4 + lSwing, -13 + oy + lLift, 5, 9, C.pantsShade);
        px(ctx, -4 + lSwing, -5 + oy + lLift, 8, 4, C.bootShade);
        px(ctx, -4 + lSwing, -1 + oy + lLift, 9, 2, C.bootSole);

        // 앞다리
        px(ctx, 0 + rSwing * 0.6, -24 + oy, 6, 11, C.pantsShade);
        px(ctx, 1 + rSwing * 0.6, -24 + oy, 4, 10, C.pantsMain);
        px(ctx, 2 + rSwing * 0.6, -17 + oy, 3, 3, C.pantsHi);
        px(ctx, 0 + rSwing, -13 + oy + rLift, 5, 9, C.pantsMain);
        px(ctx, 1 + rSwing, -13 + oy + rLift, 2, 8, C.pantsHi);
        px(ctx, 0 + rSwing, -5 + oy + rLift, 8, 4, C.bootMain);
        px(ctx, 4 + rSwing, -5 + oy + rLift, 2, 2, C.bootLace);
        px(ctx, 0 + rSwing, -1 + oy + rLift, 9, 2, C.bootSole);

        // 뒷팔
        const bArm = -stride * 4;
        px(ctx, (isDiag ? -7 : -6) + bArm, -42 + oy, 4, 14, C.jacketShade);
        px(ctx, (isDiag ? -7 : -6) + bArm, -28 + oy, 3, 3, C.skinShadow);

        // 상체 재킷
        px(ctx, -7, -45 + oy + breath, 14, 10, C.jacketAO);
        px(ctx, -6, -36 + oy + breath, 12, 13, C.jacketAO);
        px(ctx, -6, -44 + oy + breath, 12, 20, C.jacketMain);
        px(ctx, -6, -44 + oy + breath, 4, 20, C.jacketShade);
        px(ctx, -1, -43 + oy + breath, 5, 10, C.jacketHi);
        px(ctx, 5, -43 + oy + breath, 1, 18, C.jacketRim);
        if (isDiag) {
          px(ctx, 2, -44 + oy + breath, 1, 19, C.jacketAO); // 3/4 사선 지퍼 라인
          px(ctx, 4, -44 + oy + breath, 1, 12, C.packShade);
        }
        px(ctx, -3, -44 + oy + breath, 2, 13, C.packShade);
        px(ctx, 2, -39 + oy + breath, 1, 1, '#d4a84f');
        px(ctx, -5, -47 + oy + breath, 10, 3, C.jacketShade);
        px(ctx, -3, -47 + oy + breath, 6, 2, C.jacketHi);
      }

      // --- 6등신 다각도 머리 (정면 양눈 / 3/4 두 눈 / 측면 외눈 / 3/4뒤·정후면 뒷머리!) ---
      const hy = (isSit ? -38 : -47) + oy + breath;
      px(ctx, -2, hy - 1, 4, 3, C.skinShadow);
      if (view === 'N' || (isSit && view === 'N')) {
        px(ctx, -5, hy - 12, 10, 10, C.hairDark);
        px(ctx, -4, hy - 13, 8, 3, C.hairMid);
        px(ctx, -2, hy - 12, 4, 2, C.hairHi);
      } else if (view === 'NE') {
        px(ctx, -4, hy - 10, 8, 9, C.skinShadow);
        px(ctx, 2, hy - 8, 2, 5, C.skinMid); // 귀·턱선 옆모습만 살짝 노출
        px(ctx, -5, hy - 12, 10, 9, C.hairDark);
        px(ctx, -3, hy - 13, 7, 3, C.hairMid);
        px(ctx, 0, hy - 12, 3, 2, C.hairHi);
      } else if (view === 'S') {
        px(ctx, -4, hy - 10, 8, 9, C.skinShadow);
        px(ctx, -3, hy - 10, 6, 8, C.skinMid);
        px(ctx, -1, hy - 9, 2, 5, C.skinHi);
        // 정면 양쪽 눈
        px(ctx, -3, hy - 6, 2, 2, C.ao);
        px(ctx, 1, hy - 6, 2, 2, C.ao);
        px(ctx, -3, hy - 6, 1, 1, '#e9ecef');
        px(ctx, 1, hy - 6, 1, 1, '#e9ecef');
        px(ctx, -5, hy - 12, 10, 4, C.hairDark);
        px(ctx, -3, hy - 13, 6, 2, C.hairMid);
        px(ctx, -1, hy - 12, 3, 2, C.hairHi);
      } else if (view === 'SE') {
        px(ctx, -4, hy - 10, 8, 9, C.skinShadow);
        px(ctx, -3, hy - 10, 7, 8, C.skinMid);
        px(ctx, 0, hy - 9, 3, 5, C.skinHi);
        // 3/4 대각선 두 눈 (가까운 눈 2px + 먼 쪽 눈 1px!)
        px(ctx, -1, hy - 6, 2, 2, C.ao);
        px(ctx, -1, hy - 6, 1, 1, '#e9ecef');
        px(ctx, 3, hy - 6, 1, 2, C.ao);
        px(ctx, -5, hy - 12, 10, 4, C.hairDark);
        px(ctx, -5, hy - 9, 2, 5, C.hairDark);
        px(ctx, -3, hy - 13, 7, 2, C.hairMid);
        px(ctx, 0, hy - 12, 4, 2, C.hairHi);
      } else {
        // 순수 측면 E/W
        px(ctx, -4, hy - 10, 8, 9, C.skinShadow);
        px(ctx, -3, hy - 10, 7, 8, C.skinMid);
        px(ctx, 0, hy - 9, 4, 5, C.skinHi);
        px(ctx, 1, hy - 7, 3, 1, C.hairDark);
        px(ctx, 2, hy - 6, 2, 2, C.ao);
        px(ctx, 2, hy - 6, 1, 1, '#e9ecef');
        px(ctx, -5, hy - 12, 10, 4, C.hairDark);
        px(ctx, -5, hy - 9, 3, 6, C.hairDark);
        px(ctx, -3, hy - 13, 7, 2, C.hairMid);
        px(ctx, 0, hy - 12, 4, 2, C.hairHi);
      }

      // 앞팔 & 도구 액션 (모든 각도 자연스러운 호환)
      if (world.guitarTimer && world.guitarTimer > 0 && !isBack) {
        const strumY = Math.round(Math.sin(time * 24) * 1.2);
        px(ctx, -4, -35 + oy, 15, 6, '#8c5523');
        px(ctx, -3, -34 + oy, 12, 4, '#b87638');
        px(ctx, 2, -33 + oy, 2, 2, '#1c140d');
        px(ctx, 10, -37 + oy, 10, 2, '#4a2c12');
        px(ctx, 1, -36 + oy + strumY, 4, 3, C.skinHi);
      } else if (!isSit) {
        if (isChop) {
          const swingProg = world.axeSwingTimer ? (1 - world.axeSwingTimer / 0.32) : ((time * 4.5) % 1);
          const ang = -1.15 + Math.sin(swingProg * Math.PI) * 2.2;
          const isGold = Boolean(world.state.ownedGear.golden_axe);
          ctx.save();
          ctx.translate((view === 'S' ? 5 : 2) * P, (-40 + oy) * P);
          ctx.rotate(ang);
          px(ctx, 0, -2, 8, 4, C.jacketHi);
          px(ctx, 7, -2, 3, 3, C.skinHi);
          px(ctx, 8, -15, 2, 19, '#784c28');
          px(ctx, 9, -16, 7, 6, isGold ? '#d49b1a' : '#2b3035');
          px(ctx, 15, -17, 2, 8, isGold ? '#fff3bf' : '#dee2e6');
          ctx.restore();
        } else if (isFish) {
          const rodEndX = view === 'S' || view === 'N' ? 16 : 50;
          const rodEndY = view === 'N' ? -96 : (view === 'S' ? -72 : -84);
          px(ctx, 2, -39 + oy, 7, 4, C.jacketHi);
          px(ctx, 7, -38 + oy, 3, 3, C.skinHi);
          ctx.strokeStyle = '#b5895a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(9, (-37 + oy) * P);
          ctx.lineTo(15, (-42 + oy) * P);
          ctx.stroke();
          ctx.strokeStyle = '#495057';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(15, (-42 + oy) * P);
          ctx.quadraticCurveTo((15 + rodEndX) * 0.5, rodEndY - 12, rodEndX, rodEndY);
          ctx.stroke();
        } else if (pl.flashlightOn && (pl.flashlightBattery || 0) > 0) {
          if (view === 'N') {
            px(ctx, 5, -40 + oy, 4, 4, '#181a1d');
          } else if (view === 'S') {
            px(ctx, 5, -39 + oy, 4, 6, C.jacketShade);
            px(ctx, 5, -34 + oy, 4, 4, '#fff3bf');
          } else {
            px(ctx, -1, -39 + oy, 9, 4, C.jacketHi);
            px(ctx, 7, -39 + oy, 3, 3, C.skinHi);
            px(ctx, 9, -39 + oy, 7, 3, '#181a1d');
            px(ctx, 15, -40 + oy, 2, 5, '#fff3bf');
          }
        } else if (view === 'S') {
          const rArmY = Math.round(stride * 2.5);
          px(ctx, 6, -43 + oy + rArmY, 3, 14, C.jacketShade);
          px(ctx, 6, -29 + oy + rArmY, 3, 3, C.skinMid);
        } else if (view === 'NE') {
          const fArm = stride * 3;
          px(ctx, 4, -42 + oy - fArm * 0.4, 3, 13, C.jacketMain);
          px(ctx, 4, -29 + oy - fArm * 0.4, 3, 3, C.skinShadow);
        } else if (view !== 'N') {
          const fArm = stride * 4;
          px(ctx, -1 + fArm, -42 + oy, 4, 14, C.jacketHi);
          px(ctx, 0 + fArm, -28 + oy, 3, 3, C.skinMid);
        }
      }

      ctx.restore();

      if ((pl.hp ?? 100) < 100) {
        const hpRatio = Math.max(0, (pl.hp ?? 100) / 100);
        ctx.fillStyle = 'rgba(0,0,0,0.78)';
        ctx.fillRect(-20, -94, 40, 5);
        ctx.fillStyle = hpRatio > 0.4 ? '#51cf66' : '#e03131';
        ctx.fillRect(-19, -93, Math.round(38 * hpRatio), 3);
      }

      if (world.chopTask.active) {
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, -96, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fcc419';
        ctx.beginPath();
        ctx.arc(0, -96, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.chopTask.progress);
        ctx.stroke();
      }

      if (window.NojiMultiplayer && window.NojiMultiplayer.localChat.timer > 0 && !window.NojiRenderer?.zenMode) {
        this._drawSpeechPill(ctx, `💬 ${window.NojiMultiplayer.localChat.text}`, -116, '#ffd43b');
      }

      ctx.restore();
    }

    _drawSpeechPill(ctx, text, yTop, borderCol = '#74c0fc') {
      ctx.save();
      ctx.font = 'bold 11.5px "Pretendard", sans-serif';
      const w = Math.min(280, Math.max(68, text.length * 10.6 + 18));
      ctx.fillStyle = 'rgba(12, 16, 22, 0.90)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(-w / 2, yTop, w, 22, 8);
      } else {
        ctx.rect(-w / 2, yTop, w, 22);
      }
      ctx.fill();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = '#fff9db';
      ctx.textAlign = 'center';
      ctx.fillText(text, 0, yTop + 15);
      ctx.restore();
    }

    // ========================================================================
    // 3-B. 실시간 P2P 멀티플레이 친구 캠퍼 (8방향 도트 캐릭터 + 머리 위 말풍선 + 친구 주차 차량!)
    // ========================================================================
    drawRemotePeer(ctx, world, peer, time) {
      if (!peer || peer.inJeep) return;
      const rx = typeof peer.renderX === 'number' ? peer.renderX : (peer.x || 1525);
      const ry = typeof peer.renderY === 'number' ? peer.renderY : (peer.y || 990);
      const isWalk = Math.hypot(peer.vx || 0, peer.vy || 0) > 6 || peer.pose === 'walk';
      const isSit = peer.pose === 'sit';
      const stride = isWalk ? Math.sin(time * 10.5 + 1.2) : 0;
      const oy = isWalk ? -Math.round(Math.abs(stride) * 1.4) : 0;
      const { view, flipX } = this._resolveDir8(peer.dir, peer.facing || 1);

      ctx.save();
      ctx.translate(Math.round(rx), Math.round(ry));
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, 13, 5.5, 22);

      // 친구 캠퍼 전용 버건디·와인 고어텍스 파카 & 카키 카고 팬츠 팔레트
      const C = {
        jacketDark: '#521b24',
        jacketMain: '#8a2d3b',
        jacketHi: '#b54354',
        pantsDark: '#363b2c',
        pantsMid: '#4f5740',
        boot: '#4a321f',
        skinMid: '#e2b696',
        skinHi: '#f2ccb0',
        beanie: '#2b4c3f',
        beanieHi: '#3f6e5b'
      };

      ctx.save();
      ctx.scale(flipX, 1);

      if (isSit) {
        px(ctx, -5, -16, 10, 6, C.pantsMid);
        px(ctx, 2, -15, 4, 11, C.pantsDark);
        px(ctx, 3, -4, 7, 4, C.boot);
        px(ctx, -6, -36, 12, 20, C.jacketDark);
        px(ctx, -5, -35, 10, 18, C.jacketMain);
        px(ctx, -2, -34, 6, 14, C.jacketHi);
      } else if (view === 'S') {
        const lLift = stride > 0 ? 1.5 : -1.5;
        const rLift = stride < 0 ? 1.5 : -1.5;
        px(ctx, -5, -22 + oy + lLift, 4, 18, C.pantsMid);
        px(ctx, 1, -22 + oy + rLift, 4, 18, C.pantsDark);
        px(ctx, -5, -4 + oy + lLift, 4, 4, C.boot);
        px(ctx, 1, -4 + oy + rLift, 4, 4, C.boot);
        px(ctx, -7, -43 + oy, 14, 21, C.jacketDark);
        px(ctx, -6, -42 + oy, 12, 19, C.jacketMain);
        px(ctx, -3, -41 + oy, 6, 17, C.jacketHi);
        px(ctx, -9, -41 + oy - stride * 2, 2, 13, C.jacketMain);
        px(ctx, 7, -41 + oy + stride * 2, 2, 13, C.jacketDark);
      } else if (view === 'N' || view === 'NE') {
        const lLift = stride > 0 ? -1.5 : 1.5;
        const rLift = stride < 0 ? -1.5 : 1.5;
        px(ctx, -5, -22 + oy + lLift, 4, 18, C.pantsDark);
        px(ctx, 1, -22 + oy + rLift, 4, 18, C.pantsDark);
        px(ctx, -5, -4 + oy + lLift, 4, 4, C.boot);
        px(ctx, 1, -4 + oy + rLift, 4, 4, C.boot);
        px(ctx, -7, -43 + oy, 14, 21, C.jacketDark);
        px(ctx, -6, -42 + oy, 12, 19, C.jacketMain);
        // 등 뒤 탄(Tan) 미스터리렌치 백팩!
        const bpX = view === 'N' ? -5 : -6;
        px(ctx, bpX, -40 + oy, 10, 14, '#7a5c38');
        px(ctx, bpX + 1, -39 + oy, 8, 12, '#9c784c');
      } else {
        const lx = stride * 4.5;
        px(ctx, -3 + lx, -22 + oy, 4, 18, C.pantsDark);
        px(ctx, 1 - lx, -22 + oy, 4, 18, C.pantsMid);
        px(ctx, -3 + lx, -4 + oy, 7, 4, C.boot);
        px(ctx, 1 - lx, -4 + oy, 7, 4, C.boot);
        px(ctx, -8, -40 + oy, 5, 13, '#7a5c38');
        px(ctx, -6, -43 + oy, 12, 21, C.jacketDark);
        px(ctx, -5, -42 + oy, 10, 19, C.jacketMain);
        px(ctx, -1, -41 + oy, 5, 17, C.jacketHi);
        if (peer.flashlightOn) {
          px(ctx, 1, -38 + oy, 8, 4, C.jacketHi);
          px(ctx, 8, -38 + oy, 6, 3, '#181a1d');
          px(ctx, 13, -39 + oy, 2, 5, '#fff3bf');
        } else {
          px(ctx, 0 + stride * 3, -40 + oy, 4, 13, C.jacketHi);
          px(ctx, 1 + stride * 3, -27 + oy, 3, 3, C.skinMid);
        }
      }

      // 머리 & 아웃도어 니트 비니 모자
      const hy = (isSit ? -37 : -44) + oy;
      if (view === 'N') {
        px(ctx, -4, hy - 10, 8, 8, '#2b1e16');
      } else if (view === 'S') {
        px(ctx, -4, hy - 9, 8, 8, C.skinHi);
        px(ctx, -3, hy - 6, 2, 2, '#181a1d');
        px(ctx, 1, hy - 6, 2, 2, '#181a1d');
      } else {
        px(ctx, -4, hy - 9, 8, 8, C.skinMid);
        px(ctx, 0, hy - 8, 4, 6, C.skinHi);
        if (view !== 'NE') px(ctx, 2, hy - 6, 2, 2, '#181a1d');
      }
      px(ctx, -5, hy - 13, 10, 5, C.beanie);
      px(ctx, -4, hy - 14, 8, 3, C.beanieHi);

      ctx.restore();

      if (!window.NojiRenderer?.zenMode) {
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.textAlign = 'center';
        ctx.fillText(`👥 ${peer.nick}`, 1, -89);
        ctx.fillStyle = '#74c0fc';
        ctx.fillText(`👥 ${peer.nick}`, 0, -90);

        if (peer.chatTimer > 0 && peer.chatText) {
          this._drawSpeechPill(ctx, `💬 ${peer.chatText}`, -118, '#74c0fc');
        }
      }

      ctx.restore();
    }

    drawRemotePeerVehicle(ctx, world, peer, idx, time) {
      if (!peer) return;
      const baseJeep = world.jeep || { x: 1180, y: 982 };
      const vx = baseJeep.x + 128 - idx * 120;
      const vy = baseJeep.y - 82 - idx * 32;
      const vehId = peer.activeVehicle || 'jeep_xj';
      const vehRot = (((peer.vehicleRot || 0) % 4) + 4) % 4;
      const isUnimog = vehId === 'unimog_u5023';
      const vehInfo = (window.NojiData.VEHICLES || []).find((v) => v.id === vehId) || { name: '오프로더' };

      ctx.save();
      ctx.translate(vx, vy);
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, isUnimog ? 132 : 102, isUnimog ? 44 : 34, isUnimog ? 42 : 30);
      const bmp = this._getVehicleCanvas(vehId, Boolean(peer.inJeep), vehRot);
      const dw = Math.round(bmp.width * P);
      const dh = Math.round(bmp.height * P);
      ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 36), dw, dh);

      if (!window.NojiRenderer?.zenMode) {
        const labelY = isUnimog ? -162 : -122;
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#a5d8ff';
        ctx.textAlign = 'center';
        const vShort = vehInfo.name.split('(')[0].trim();
        ctx.fillText(
          peer.inJeep ? `👥 [${peer.nick}] ${vShort} 탑승 중` : `🚙 [${peer.nick}]의 ${vShort}`,
          0,
          labelY
        );
        if (peer.inJeep && peer.chatTimer > 0 && peer.chatText) {
          this._drawSpeechPill(ctx, `💬 ${peer.chatText}`, labelY - 30, '#74c0fc');
        }
      }

      ctx.restore();
    }

    // ========================================================================
    // 4. 6등신 8방향 다각도 히로인 「한서연」 & 「아이 하늘이」 (정면·대각선·측면·뒷모습!)
    // ========================================================================
    drawSeoyeon(ctx, world, entity, time) {
      if (!entity || world.state.player.inJeep) return;
      const isWalk = Math.hypot(entity.vx || 0, entity.vy || 0) > 4;
      const isSit = entity.pose === 'sit';
      const stride = isWalk ? Math.sin(time * 9.6) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 9.6)) * 1.2 : 0;
      const oy = -Math.round(bob);
      const fam = world.state.family || {};
      const { view, flipX } = this._resolveDir8(entity.dir, entity.facing || -1);
      const sway = Math.round(Math.sin(time * 4.5) * 1);

      ctx.save();
      ctx.translate(Math.round(entity.x), Math.round(entity.y));
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, 12, 5, 20);

      ctx.save();
      ctx.scale(flipX, 1);

      if (isSit) {
        if (view === 'S') {
          px(ctx, -5, -15, 10, 6, '#414d36');
          px(ctx, -4, -9, 3, 6, '#262a2e');
          px(ctx, 1, -9, 3, 6, '#1f2326');
          px(ctx, -5, -4, 4, 4, '#543622');
          px(ctx, 1, -4, 4, 4, '#472d1c');
          px(ctx, -6, -34, 12, 19, '#8c6220');
          px(ctx, -5, -33, 10, 17, '#ba8530');
          px(ctx, -5, -33, 10, 5, '#dfd6c5');
          px(ctx, 2, -28, 4, 4, '#ced4da');
        } else if (view === 'N') {
          px(ctx, -6, -34, 12, 19, '#734f17');
          px(ctx, -5, -33, 10, 17, '#9e6f25');
          px(ctx, -5, -34, 10, 4, '#cfc5b2');
        } else {
          px(ctx, -5, -15, 10, 5, '#414d36');
          px(ctx, 3, -15, 4, 11, '#262a2e');
          px(ctx, 4, -4, 7, 4, '#543622');
          px(ctx, -6, -34, 11, 19, '#8c6220');
          px(ctx, -5, -33, 9, 17, '#ba8530');
          px(ctx, -5, -33, 9, 5, '#dfd6c5');
          px(ctx, 0, -28, 7, 3, '#cfa046');
          px(ctx, 8, -29, 5, 4, '#ced4da');
        }
      } else if (view === 'S') {
        // 정면 서연: 대칭 투톤 파카 + 가슴 정중앙 라이카 M 필름카메라 + 양다리 보행
        const lLift = stride > 0 ? 1.2 : -1.8;
        const rLift = stride < 0 ? 1.2 : -1.8;
        px(ctx, -4, -21 + oy + lLift, 3, 17, '#2b3036');
        px(ctx, 1, -21 + oy + rLift, 3, 17, '#1f2326');
        px(ctx, -4, -4 + oy + lLift, 4, 4, '#5e3d27');
        px(ctx, 1, -4 + oy + rLift, 4, 4, '#4f3320');
        px(ctx, -6, -25 + oy, 12, 9, '#3e4a34');
        px(ctx, -5, -25 + oy, 10, 8, '#536346');
        px(ctx, -6, -42 + oy, 12, 18, '#734f17');
        px(ctx, -5, -41 + oy, 10, 16, '#b8832c');
        px(ctx, -5, -41 + oy, 10, 5, '#ded5c3');
        // 정면 중앙 라이카 카메라 & 양팔
        px(ctx, -3, -32 + oy, 6, 4, '#1a1c1e');
        px(ctx, -3, -32 + oy, 6, 1, '#ced4da');
        px(ctx, -1, -31 + oy, 2, 2, '#adb5bd');
        px(ctx, -8, -40 + oy - stride * 2, 2, 12, '#cfa046');
        px(ctx, 6, -40 + oy + stride * 2, 2, 12, '#9e6f25');
      } else if (view === 'N' || view === 'NE') {
        // 뒷모습/3/4뒤 서연: 코튼 카메라 데이팩 + 흔들리는 포니테일 뒷머리!
        const lLift = stride > 0 ? -1.8 : 1.0;
        const rLift = stride < 0 ? -1.8 : 1.0;
        px(ctx, -4, -21 + oy + lLift, 3, 17, '#1f2326');
        px(ctx, 1, -21 + oy + rLift, 3, 17, '#1f2326');
        px(ctx, -4, -4 + oy + lLift, 4, 4, '#4f3320');
        px(ctx, 1, -4 + oy + rLift, 4, 4, '#4f3320');
        px(ctx, -6, -25 + oy, 12, 9, '#3e4a34');
        px(ctx, -6, -42 + oy, 12, 18, '#734f17');
        px(ctx, -5, -41 + oy, 10, 16, '#9e6f25');
        px(ctx, -5, -41 + oy, 10, 5, '#cfc5b2');
        // 등 뒤 카키 캔버스 카메라 백팩
        const bpX = view === 'N' ? -5 : -6;
        px(ctx, bpX, -39 + oy, 9, 12, '#4a5240');
        px(ctx, bpX + 1, -38 + oy, 7, 10, '#626b55');
        px(ctx, bpX + 2, -34 + oy, 5, 2, '#8c5832');
      } else {
        // 3/4 앞(SE/SW) & 측면(E/W)
        const lx = stride * 4.5;
        px(ctx, -3 + lx, -21 + oy, 3, 17, '#1f2326');
        px(ctx, 1 - lx, -21 + oy, 3, 17, '#2b3036');
        px(ctx, -3 + lx, -4 + oy, 7, 4, '#4f3320');
        px(ctx, 1 - lx, -4 + oy, 7, 4, '#5e3d27');
        px(ctx, -6, -25 + oy, 11, 9, '#3e4a34');
        px(ctx, -5, -25 + oy, 8, 8, '#536346');
        px(ctx, -6, -42 + oy, 12, 18, '#734f17');
        px(ctx, -5, -41 + oy, 10, 16, '#b8832c');
        px(ctx, -5, -41 + oy, 10, 5, '#ded5c3');
        px(ctx, -5, -41 + oy, 3, 16, '#875e1c');
        px(ctx, -2, -40 + oy, 1, 9, '#362316');
        px(ctx, -1, -32 + oy, 6, 4, '#1a1c1e');
        px(ctx, -1, -32 + oy, 6, 1, '#ced4da');
        px(ctx, 2, -31 + oy, 2, 2, '#adb5bd');
        px(ctx, 0, -38 + oy, 4, 12, '#cfa046');
        px(ctx, 1, -26 + oy, 2, 3, '#e0b899');
      }

      // 서연 다각도 얼굴 & 포니테일
      const hy = (isSit ? -35 : -43) + oy;
      px(ctx, -2, hy - 1, 3, 2, '#b88e70');
      if (view === 'N') {
        px(ctx, -4, hy - 11, 9, 9, '#362117');
        px(ctx, -3, hy - 12, 7, 3, '#523324');
        px(ctx, -1, hy - 8, 3, 2, '#b83939'); // 빨간 머리끈
        px(ctx, -2 + sway, hy - 6, 4, 8, '#42291d'); // 중앙에서 살랑이는 포니테일!
      } else if (view === 'NE') {
        px(ctx, -4, hy - 11, 8, 9, '#362117');
        px(ctx, 2, hy - 8, 2, 5, '#e3ba9b');
        px(ctx, -5, hy - 9, 2, 2, '#b83939');
        px(ctx, -7 + sway, hy - 8, 3, 8, '#42291d');
      } else if (view === 'S') {
        px(ctx, -3, hy - 9, 7, 8, '#f2cdb0');
        px(ctx, -2, hy - 6, 1, 2, '#18151c');
        px(ctx, 2, hy - 6, 1, 2, '#18151c');
        px(ctx, -4, hy - 11, 9, 4, '#362117');
        px(ctx, -2, hy - 12, 6, 2, '#523324');
        px(ctx, 4, hy - 8 + sway, 3, 6, '#42291d');
      } else {
        px(ctx, -3, hy - 9, 7, 8, '#e3ba9b');
        px(ctx, 0, hy - 8, 4, 6, '#f2cdb0');
        px(ctx, view === 'SE' ? 0 : 1, hy - 6, 2, 2, '#18151c');
        px(ctx, view === 'SE' ? 0 : 1, hy - 6, 1, 1, '#ffffff');
        if (view === 'SE') px(ctx, 3, hy - 6, 1, 2, '#18151c');
        px(ctx, -4, hy - 11, 9, 4, '#362117');
        px(ctx, -2, hy - 12, 6, 2, '#523324');
        px(ctx, -7, hy - 9 + sway, 3, 7, '#42291d');
        px(ctx, -5, hy - 9, 1, 2, '#b83939');
      }

      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        const aff = Math.round(fam.affection || 0);
        const stageTag = fam.married ? '💍 아내 한서연' : (fam.storyChapter >= 3 ? `❤️ 연인 한서연 (${aff}%)` : `💛 한서연 (${aff}%)`);
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#f2d9c9';
        ctx.textAlign = 'center';
        ctx.fillText(stageTag, 0, -88);
      }

      ctx.restore();
    }

    drawChildHaneul(ctx, world, child, time) {
      if (!child || world.state.player.inJeep) return;
      const isWalk = Math.hypot(child.vx || 0, child.vy || 0) > 4;
      const stride = isWalk ? Math.sin(time * 12) : 0;
      const oy = isWalk ? -Math.round(Math.abs(stride) * 1.5) : 0;
      const { view, flipX } = this._resolveDir8(child.dir, child.facing || 1);

      ctx.save();
      ctx.translate(Math.round(child.x), Math.round(child.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 9, 4, 14);

      ctx.save();
      ctx.scale(flipX, 1);
      const sx = stride * 3;
      if (view === 'S') {
        px(ctx, -3, -13 + oy + sx * 0.4, 3, 10, '#343a40');
        px(ctx, 1, -13 + oy - sx * 0.4, 3, 10, '#495057');
        px(ctx, -3, -3 + oy + sx * 0.4, 3, 3, '#5c3a21');
        px(ctx, 1, -3 + oy - sx * 0.4, 3, 3, '#5c3a21');
        px(ctx, -5, -27 + oy, 10, 14, '#bf393b');
        px(ctx, -3, -34 + oy, 6, 7, '#ebbfa0');
        px(ctx, -2, -31 + oy, 1, 2, '#18151c');
        px(ctx, 1, -31 + oy, 1, 2, '#18151c');
      } else if (view === 'N' || view === 'NE') {
        px(ctx, -3, -13 + oy - sx * 0.4, 3, 10, '#343a40');
        px(ctx, 1, -13 + oy + sx * 0.4, 3, 10, '#343a40');
        px(ctx, -3, -3 + oy - sx * 0.4, 3, 3, '#5c3a21');
        px(ctx, 1, -3 + oy + sx * 0.4, 3, 3, '#5c3a21');
        px(ctx, -5, -27 + oy, 10, 14, '#9e2a2b');
        px(ctx, -4, -25 + oy, 8, 10, '#2b4470'); // 등 정중앙 유아용 파란 배낭!
        px(ctx, -3, -34 + oy, 6, 7, '#362117');
      } else {
        px(ctx, -3 + sx, -13 + oy, 3, 10, '#343a40');
        px(ctx, 1 - sx, -13 + oy, 3, 10, '#495057');
        px(ctx, -3 + sx, -3 + oy, 5, 3, '#5c3a21');
        px(ctx, 1 - sx, -3 + oy, 5, 3, '#5c3a21');
        px(ctx, -7, -25 + oy, 4, 9, '#2b4470');
        px(ctx, -4, -27 + oy, 9, 14, '#9e2a2b');
        px(ctx, -3, -26 + oy, 7, 12, '#bf393b');
        px(ctx, -3, -34 + oy, 6, 7, '#ebbfa0');
        px(ctx, 1, -31 + oy, 1, 2, '#18151c');
      }
      // 유아용 사파리 탐험 모자
      px(ctx, -5, -35 + oy, 10, 2, '#bfa060');
      px(ctx, -3, -38 + oy, 6, 3, '#d4b572');
      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#e9d8a6';
        ctx.textAlign = 'center';
        ctx.fillText('🌱 하늘이', 0, -64);
      }
      ctx.restore();
    }

    // ========================================================================
    // 5. 엔드컨텐츠 #3: 진짜 3D Z-버퍼 -> 2:1 아이소메트릭 픽셀 래스터라이저 차량 4종!
    //    (지프 XJ · 폭스바겐 T1 · 디펜더 110 · 유니모그 U5023 · 4방향 주차 회전 완벽 지원!)
    // ========================================================================
    _getVehicleCanvas(vehId, inVehicle, vehRot = 0) {
      const rot = (((vehRot || 0) % 4) + 4) % 4;
      const key = `${vehId}_${inVehicle ? 1 : 0}_r${rot}`;
      if (this.vehicleCache.has(key)) return this.vehicleCache.get(key);

      const isUnimog = vehId === 'unimog_u5023';
      const W = isUnimog ? 248 : 208;
      const H = isUnimog ? 156 : 128;
      const cx = W >> 1;
      const cy = isUnimog ? 102 : 84;

      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const img = g.createImageData(W, H);
      const data = img.data;
      const zBuf = new Float32Array(W * H);
      zBuf.fill(-1e9);
      const partBuf = new Uint8Array(W * H);

      const SX = 0.88;
      const SY = 0.44;
      const SZ = 0.90;

      const toUV = (lx, ly) => {
        if (rot === 0) return [lx, ly];
        if (rot === 1) return [-ly, lx];
        if (rot === 2) return [-lx, -ly];
        return [ly, -lx];
      };

      // 사전 파싱된 4단계 PBR 디더링 팔레트 [심연그늘, 중간그늘, 기본색, 하이라이트]
      const PAL = {
        chassis: [[14, 16, 19], [22, 25, 30], [34, 38, 45], [54, 60, 70]],
        blackTrim: [[12, 14, 16], [20, 23, 27], [32, 36, 42], [52, 58, 66]],
        rubber: [[13, 14, 17], [22, 24, 29], [34, 37, 44], [50, 54, 63]],
        alloyRim: [[45, 50, 56], [78, 85, 94], [122, 131, 142], [178, 188, 198]],
        ivoryRim: [[125, 118, 104], [170, 162, 145], [212, 204, 186], [242, 236, 222]],
        chrome: [[90, 98, 108], [142, 152, 165], [202, 212, 224], [248, 252, 255]],
        headlight: [[195, 175, 110], [230, 212, 145], [252, 242, 192], [255, 255, 240]],
        rallyYellow: [[165, 125, 20], [212, 168, 32], [245, 208, 56], [255, 240, 140]],
        amber: [[140, 68, 12], [192, 102, 18], [235, 142, 32], [255, 192, 85]],
        taillight: [[105, 18, 18], [158, 28, 28], [212, 42, 42], [255, 105, 95]],
        glassDay: [[14, 20, 28], [22, 32, 45], [34, 49, 68], [66, 92, 120]],
        glassLit: [[135, 78, 22], [188, 118, 36], [235, 172, 68], [255, 226, 148]],
        solar: [[14, 24, 42], [22, 38, 66], [32, 56, 94], [56, 90, 140]],
        redCan: [[96, 22, 18], [138, 32, 26], [178, 44, 36], [216, 74, 62]],
        pelican: [[36, 44, 32], [52, 63, 46], [70, 84, 62], [94, 110, 84]],
        // 차량별 전용 바디 페인트 팔레트
        jeepOlive: [[30, 40, 27], [46, 61, 42], [68, 88, 62], [98, 122, 89]],
        vwSage: [[34, 54, 44], [52, 80, 66], [74, 110, 92], [104, 145, 124]],
        vwIvory: [[138, 130, 114], [178, 169, 150], [216, 207, 188], [244, 238, 224]],
        vwTent: [[112, 95, 68], [148, 128, 94], [184, 161, 122], [214, 192, 154]],
        defSand: [[88, 74, 46], [128, 108, 68], [168, 143, 92], [204, 178, 122]],
        uniCab: [[24, 28, 33], [38, 44, 52], [56, 65, 76], [82, 94, 108]],
        uniShell: [[46, 52, 58], [70, 78, 86], [98, 108, 118], [134, 146, 158]]
      };

      const glassPal = inVehicle ? PAL.glassLit : PAL.glassDay;

      const plotVoxel = (lx, ly, lz, nx, ny, nz, pal, partId, zBias = 0, isGlass = false) => {
        const [u, v] = toUV(lx, ly);
        const sx = Math.round(cx + (u - v) * SX);
        const sy = Math.round(cy + (u + v) * SY - lz * SZ);
        if (sx < 1 || sx >= W - 1 || sy < 1 || sy >= H - 1) return;

        const depth = u + v + lz + zBias;
        const idx = sy * W + sx;
        if (depth < zBuf[idx]) return;

        zBuf[idx] = depth;
        partBuf[idx] = partId;

        const [nu, nv] = toUV(nx, ny);
        const sunDot = nu * (-0.40) + nv * 0.52 + nz * 0.75;
        const dither = (bayer(sx, sy) - 0.5) * 0.28;
        const vLit = sunDot + dither;

        let stop = vLit > 0.52 ? 3 : (vLit > 0.12 ? 2 : (vLit > -0.26 ? 1 : 0));
        if (isGlass && !inVehicle && ((sx + sy * 2) % 14) < 3 && sunDot > -0.2) {
          stop = 3; // 유리창 사선 하늘 반사광!
        }

        const rgb = pal[stop];
        const p4 = idx << 2;
        data[p4] = rgb[0];
        data[p4 + 1] = rgb[1];
        data[p4 + 2] = rgb[2];
        data[p4 + 3] = 255;
      };

      // 3D 테이퍼드 육면체(Frustum) 표면 래스터라이저 (휠하우스 아치 컷아웃 + 표면 커스텀 셰이더 지원!)
      const drawFrustum = (cfg) => {
        const {
          bx0, bx1, by0, by1, z0,
          tx0 = bx0, tx1 = bx1, ty0 = by0, ty1 = by1, z1,
          pal, partId = 1, wells = null, shader = null
        } = cfg;

        const dz = Math.max(0.5, z1 - z0);
        const step = 0.40;

        const inWell = (x, y, z) => {
          if (!wells || Math.abs(y) < Math.max(Math.abs(by1), Math.abs(ty1)) - 4.2) return false;
          for (let i = 0; i < wells.length; i++) {
            const w = wells[i];
            if (Math.hypot(x - w.x, (z - w.z) * 1.05) < w.r) return true;
          }
          return false;
        };

        const emit = (x, y, z, nx, ny, nz, face) => {
          if (wells && (face === '+y' || face === '-y') && inWell(x, y, z)) {
            // 휠하우스 내부 어두운 이너펜더 깊이감 표현
            plotVoxel(x, y * 0.82, z, 0, y > 0 ? 1 : -1, -0.4, PAL.chassis, 2, -2.5, false);
            return;
          }
          let curPal = pal;
          let isGlass = false;
          let bias = 0;
          if (shader) {
            const ov = shader(x, y, z, face);
            if (ov) {
              if (ov.skip) return;
              if (ov.pal) curPal = ov.pal;
              if (ov.glass) isGlass = true;
              if (ov.bias) bias = ov.bias;
            }
          }
          plotVoxel(x, y, z, nx, ny, nz, curPal, partId, bias, isGlass);
        };

        // 1) 상판 (+z) & 하판 (-z)
        for (let x = tx0; x <= tx1 + 0.01; x += step) {
          for (let y = ty0; y <= ty1 + 0.01; y += step) {
            emit(x, y, z1, 0, 0, 1, '+z');
          }
        }
        for (let x = bx0; x <= bx1 + 0.01; x += step * 1.2) {
          for (let y = by0; y <= by1 + 0.01; y += step * 1.2) {
            emit(x, y, z0, 0, 0, -1, '-z');
          }
        }

        // 2) 좌우 측면 (+y, -y) 및 전후면 (+x, -x)
        const zSteps = Math.max(2, Math.ceil(dz / step));
        const nySlopeP = -(ty1 - by1) / dz;
        const lenYP = Math.hypot(1, nySlopeP);
        const nySlopeN = (ty0 - by0) / dz;
        const lenYN = Math.hypot(1, nySlopeN);

        const nxSlopeP = -(tx1 - bx1) / dz;
        const lenXP = Math.hypot(1, nxSlopeP);
        const nxSlopeN = (tx0 - bx0) / dz;
        const lenXN = Math.hypot(1, nxSlopeN);

        for (let iz = 0; iz <= zSteps; iz++) {
          const t = iz / zSteps;
          const z = z0 + dz * t;
          const x0 = bx0 + (tx0 - bx0) * t;
          const x1 = bx1 + (tx1 - bx1) * t;
          const y0 = by0 + (ty0 - by0) * t;
          const y1 = by1 + (ty1 - by1) * t;

          for (let x = x0; x <= x1 + 0.01; x += step) {
            emit(x, y1, z, 0, 1 / lenYP, nySlopeP / lenYP, '+y');
            emit(x, y0, z, 0, -1 / lenYN, nySlopeN / lenYN, '-y');
          }
          for (let y = y0; y <= y1 + 0.01; y += step) {
            emit(x1, y, z, 1 / lenXP, 0, nxSlopeP / lenXP, '+x');
            emit(x0, y, z, -1 / lenXN, 0, nxSlopeN / lenXN, '-x');
          }
        }
      };

      // 3D 원통형 오프로드 타이어 & 휠 림 래스터라이저 (y축 회전축 주행 타이어 + x축 후면 스페어 타이어)
      const drawWheel3D = (wx, wy, wz, r, width, rimType = 'alloy', axis = 'y') => {
        const halfW = width * 0.5;
        const angStep = 1 / Math.max(10, r * 2.3);

        if (axis === 'y') {
          // 외주 머드 트레드 표면
          for (let a = 0; a < Math.PI * 2; a += angStep) {
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            const lug = Math.sin(a * 14) > 0 ? 0.35 : 0;
            const trR = r + lug;
            for (let y = wy - halfW; y <= wy + halfW + 0.01; y += 0.42) {
              plotVoxel(wx + ca * trR, y, wz + sa * trR, ca, 0, sa, lug > 0 ? PAL.rubber : PAL.blackTrim, 4, 0.2);
            }
          }
          // 양쪽 타이어 사이드월 & 휠 림 디스크
          [-halfW, halfW].forEach((sideOff) => {
            const ny = sideOff > 0 ? 1 : -1;
            const yPlane = wy + sideOff;
            for (let dx = -r; dx <= r; dx += 0.40) {
              for (let dz = -r; dz <= r; dz += 0.40) {
                const d = Math.hypot(dx, dz);
                if (d > r) continue;
                let pal = PAL.rubber;
                if (d < r * 0.60) {
                  if (rimType === 'vw') {
                    pal = d < r * 0.34 ? PAL.chrome : PAL.ivoryRim;
                  } else if (rimType === 'defender') {
                    pal = (d > r * 0.36 && d < r * 0.48 && Math.sin(Math.atan2(dz, dx) * 6) > 0.2) ? PAL.blackTrim : PAL.defSand;
                  } else if (rimType === 'portal') {
                    pal = d < r * 0.28 ? PAL.uniCab : (d < r * 0.42 ? PAL.alloyRim : PAL.blackTrim);
                  } else {
                    const spoke = Math.sin(Math.atan2(dz, dx) * 5) > 0.15;
                    pal = d < r * 0.20 ? PAL.blackTrim : (spoke ? PAL.alloyRim : PAL.chassis);
                  }
                }
                plotVoxel(wx + dx, yPlane, wz + dz, dx * 0.04, ny, dz * 0.04, pal, 4, 0.25);
              }
            }
          });
        } else {
          // 후면 테일게이트 거치형 스페어 타이어 (x축 법선)
          for (let a = 0; a < Math.PI * 2; a += angStep) {
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            for (let x = wx - halfW; x <= wx + halfW + 0.01; x += 0.42) {
              plotVoxel(x, wy + ca * r, wz + sa * r, 0, ca, sa, PAL.rubber, 5, 0.3);
            }
          }
          [-halfW, halfW].forEach((sideOff) => {
            const nx = sideOff > 0 ? 1 : -1;
            for (let dy = -r; dy <= r; dy += 0.42) {
              for (let dz = -r; dz <= r; dz += 0.42) {
                const d = Math.hypot(dy, dz);
                if (d > r) continue;
                const pal = d < r * 0.54 ? (rimType === 'defender' ? PAL.defSand : PAL.alloyRim) : PAL.rubber;
                plotVoxel(wx + sideOff, wy + dy, wz + dz, nx, 0, 0, pal, 5, 0.35);
              }
            }
          });
        }
      };

      // ======================================================================
      // 차종별 정밀 3D 모델링 데이터
      // ======================================================================
      if (isUnimog) {
        // --- 1. 메르세데스-벤츠 유니모그 U5023 극지 원정 모터홈 ---
        const wells = [{ x: -28, z: 13.5, r: 15.2 }, { x: 32, z: 13.5, r: 15.2 }];
        // 고상형 포털 액슬 하부 프레임 & 연료탱크/공구함
        drawFrustum({ bx0: -50, bx1: 48, by0: -14, by1: 14, z0: 9.5, z1: 16, pal: PAL.chassis, partId: 1 });
        drawFrustum({ bx0: -8, bx1: 12, by0: -20.5, by1: 20.5, z0: 11, z1: 18, pal: PAL.blackTrim, partId: 2 });

        // 후방 익스페디션 아머드 거주 쉘 (Habitation Box)
        drawFrustum({
          bx0: -52, bx1: 10, by0: -22, by1: 22, z0: 16,
          tx0: -51, tx1: 10, ty0: -21.2, ty1: 21.2, z1: 48,
          pal: PAL.uniShell,
          partId: 3,
          wells,
          shader: (x, y, z, face) => {
            // 모서리 블랙 알루미늄 프로파일 몰딩 아머!
            const nearEdgeX = x < -50.2 || x > 8.4;
            const nearEdgeY = Math.abs(y) > 20.2;
            const nearEdgeZ = z < 17.5 || z > 46.5;
            if ((nearEdgeX && nearEdgeY) || (nearEdgeZ && (nearEdgeX || nearEdgeY))) {
              return { pal: PAL.blackTrim };
            }
            if (face === '+z') {
              // 루프 대용량 단결정 태양광 솔라패널 2기 & 채광 스카이라이트
              if (((x > -46 && x < -22) || (x > -18 && x < 5)) && Math.abs(y) < 15) {
                const grid = (Math.abs(Math.round(x)) % 6 === 0) || (Math.abs(Math.round(y)) % 6 === 0);
                return { pal: grid ? PAL.alloyRim : PAL.solar, bias: 0.2 };
              }
              return null;
            }
            if (face === '+y' || face === '-y') {
              // 이중 아틱 원정 창문 2개 + 우측 출입 도어 & 스토리지 해치
              const isWin1 = x > -44 && x < -28 && z > 31 && z < 41;
              const isWin2 = x > -13 && x < 3 && z > 31 && z < 41;
              if (isWin1 || isWin2) {
                const frame = x < -43 || (x > -29 && x < -28) || (x > -13 && x < -12) || x > 2 || z < 32 || z > 40;
                return frame ? { pal: PAL.blackTrim, bias: 0.2 } : { pal: glassPal, glass: true, bias: 0.15 };
              }
              if (y > 0 && x > -25 && x < -16 && z > 19 && z < 41) {
                const doorEdge = x < -24.2 || x > -16.8 || z > 40.2 || z < 19.8;
                if (doorEdge) return { pal: PAL.blackTrim, bias: 0.15 };
              }
              if (z > 18 && z < 24 && x > -46 && x < -32) {
                const hatch = x < -45.3 || x > -32.7 || z < 18.7 || z > 23.3;
                if (hatch) return { pal: PAL.blackTrim };
              }
            }
            if (face === '-x') {
              if (z < 19.5 && Math.abs(y) > 13 && Math.abs(y) < 19) return { pal: PAL.taillight, bias: 0.2 };
              if (y > 12 && y < 17 && z > 22 && z < 45 && Math.round(z) % 4 === 0) return { pal: PAL.blackTrim, bias: 0.25 }; // 루프 사다리
            }
            return null;
          }
        });

        // 전방 유니모그 U5023 고기동 캡 (Cab + Sloped Short Nose)
        drawFrustum({
          bx0: 12, bx1: 35, by0: -20, by1: 20, z0: 15,
          tx0: 12, tx1: 32, ty0: -18.2, ty1: 18.2, z1: 40,
          pal: PAL.uniCab,
          partId: 6,
          wells,
          shader: (x, y, z, face) => {
            if (face === '+x' && z > 27 && z < 37.5 && Math.abs(y) < 15.8) {
              if (Math.abs(y) < 0.8) return { pal: PAL.blackTrim, bias: 0.2 };
              return { pal: glassPal, glass: true, bias: 0.2 };
            }
            if ((face === '+y' || face === '-y') && x > 16 && x < 31 && z > 27 && z < 37) {
              return { pal: glassPal, glass: true, bias: 0.15 };
            }
            return null;
          }
        });

        // 유니모그 경사 쇼트 보닛 & 벤츠 삼각별 전면 그릴
        drawFrustum({
          bx0: 33, bx1: 50, by0: -19.5, by1: 19.5, z0: 15,
          tx0: 32, tx1: 48, ty0: -17.5, ty1: 17.5, z1: 27.5,
          pal: PAL.uniCab,
          partId: 7,
          wells,
          shader: (x, y, z, face) => {
            if (face === '+x') {
              if (Math.hypot(y, z - 21.5) < 3.2) return { pal: PAL.chrome, bias: 0.3 }; // 삼각별 크롬 엠블럼!
              if (z > 16.5 && z < 20.5 && Math.abs(y) > 12 && Math.abs(y) < 17.5) return { pal: PAL.headlight, bias: 0.3 };
              if (Math.abs(y) < 12 && z > 17 && z < 25) return { pal: Math.round(z) % 2 === 0 ? PAL.blackTrim : PAL.chassis, bias: 0.15 };
            }
            return null;
          }
        });

        // 전방 헤비듀티 스틸 불바 윈치 범퍼 & 도강용 하이 스노클
        drawFrustum({ bx0: 49, bx1: 53, by0: -20.5, by1: 20.5, z0: 11, z1: 18.5, pal: PAL.blackTrim, partId: 8 });
        drawFrustum({ bx0: 10.2, bx1: 12.8, by0: 19.5, by1: 22, z0: 22, z1: 49, pal: PAL.blackTrim, partId: 9 });

        // 초대형 46인치 미쉐린 XZL 포털 액슬 타이어 4륜 + 후면 트윈 스페어 타이어!
        drawWheel3D(-28, -18.5, 13.5, 13.5, 8.0, 'portal', 'y');
        drawWheel3D(32, -18.5, 13.5, 13.5, 8.0, 'portal', 'y');
        drawWheel3D(-28, 18.5, 13.5, 13.5, 8.0, 'portal', 'y');
        drawWheel3D(32, 18.5, 13.5, 13.5, 8.0, 'portal', 'y');
        drawWheel3D(-53.5, -8.5, 31, 8.2, 4.8, 'portal', 'x');
        drawWheel3D(-53.5, 8.5, 31, 8.2, 4.8, 'portal', 'x');
      } else if (vehId === 'vw_t1') {
        // --- 2. 1967 폭스바겐 T1 웨스트팔리아 스플릿 윈도우 클래식 캠퍼밴 ---
        const wells = [{ x: -23, z: 9.2, r: 10.6 }, { x: 23, z: 9.2, r: 10.6 }];
        drawFrustum({ bx0: -38, bx1: 38, by0: -14, by1: 14, z0: 6.5, z1: 10, pal: PAL.chassis, partId: 1 });
        // 전후 아이보리 크롬 범퍼
        drawFrustum({ bx0: 39, bx1: 42.5, by0: -18.5, by1: 18.5, z0: 7.5, z1: 11, pal: PAL.vwIvory, partId: 2 });
        drawFrustum({ bx0: -42.5, bx1: -39, by0: -18.5, by1: 18.5, z0: 7.5, z1: 11, pal: PAL.vwIvory, partId: 2 });

        // 하단 세이지 그린 & 전면 V자 클래식 바디 (z: 9..22)
        drawFrustum({
          bx0: -40, bx1: 40.5, by0: -18, by1: 18, z0: 9,
          tx0: -40, tx1: 40.5, ty0: -18, ty1: 18, z1: 22,
          pal: PAL.vwSage,
          partId: 3,
          wells,
          shader: (x, y, z, face) => {
            if (face === '+x') {
              // 아이코닉 전면 V-패널 투톤 분할선 & 원형 헤드라이트 & VW 엠블럼 하단!
              const zV = 12.5 + Math.abs(y) * 0.52;
              if (Math.hypot(Math.abs(y) - 12.5, z - 14.2) < 3.1) return { pal: PAL.headlight, bias: 0.3 };
              if (Math.hypot(Math.abs(y) - 13.0, z - 18.8) < 1.5) return { pal: PAL.amber, bias: 0.3 };
              if (Math.abs(z - zV) < 1.0) return { pal: PAL.chrome, bias: 0.25 };
              if (z > zV) {
                if (Math.hypot(y, z - 21.2) < 3.4) return { pal: PAL.chrome, bias: 0.3 };
                return { pal: PAL.vwIvory };
              }
            }
            if (face === '+y' || face === '-y') {
              if (z > 20.8) return { pal: PAL.chrome, bias: 0.15 }; // 벨트라인 몰딩!
            }
            if (face === '-x') {
              if (z > 12.5 && z < 16 && Math.abs(y) > 12 && Math.abs(y) < 15.5) return { pal: PAL.taillight, bias: 0.25 };
              if (z > 15 && z < 19.5 && Math.abs(y) < 9 && Math.round(z * 1.5) % 2 === 0) return { pal: PAL.chassis };
            }
            return null;
          }
        });

        // 상단 크림 아이보리 캐빈 & 스플릿 윈드실드 & 4연장 캠퍼 루버창 (z: 22..34)
        drawFrustum({
          bx0: -40, bx1: 40.5, by0: -18, by1: 18, z0: 22,
          tx0: -37, tx1: 36.5, ty0: -15.5, ty1: 15.5, z1: 34,
          pal: PAL.vwIvory,
          partId: 5,
          shader: (x, y, z, face) => {
            if (face === '+x') {
              if (Math.hypot(y, z - 21.2) < 3.4) return { pal: PAL.chrome, bias: 0.3 };
              // 2분할 사파리 스플릿 윈드실드!
              if (z > 23.5 && z < 31.8 && Math.abs(y) > 1.0 && Math.abs(y) < 14.5) {
                return { pal: glassPal, glass: true, bias: 0.2 };
              }
            }
            if (face === '+y' || face === '-y') {
              const win = (x > -35 && x < -24) || (x > -21 && x < -10) || (x > -7 && x < 6) || (x > 9 && x < 21) || (x > 24 && x < 35);
              if (win && z > 23.5 && z < 31.5) {
                return { pal: glassPal, glass: true, bias: 0.15 };
              }
            }
            if (face === '-x' && z > 24 && z < 31 && Math.abs(y) < 11.5) {
              return { pal: glassPal, glass: true, bias: 0.15 };
            }
            return null;
          }
        });

        // 웨스트팔리아 팝업 루프 텐트 (탄 컬러 주름 캔버스 + 화이트 파이버글라스 팝업 상판!)
        drawFrustum({
          bx0: -24, bx1: 14, by0: -12.5, by1: 12.5, z0: 34,
          tx0: -23, tx1: 13, ty0: -12, ty1: 12, z1: 40,
          pal: PAL.vwTent,
          partId: 6
        });
        drawFrustum({ bx0: -25, bx1: 15, by0: -13.5, by1: 13.5, z0: 40, z1: 42, pal: PAL.vwIvory, partId: 7 });

        // 클래식 화이트월/아이보리 스틸 휠 + 크롬 돔 허브캡 4륜
        drawWheel3D(-23, -16.2, 9.2, 9.2, 5.2, 'vw', 'y');
        drawWheel3D(23, -16.2, 9.2, 9.2, 5.2, 'vw', 'y');
        drawWheel3D(-23, 16.2, 9.2, 9.2, 5.2, 'vw', 'y');
        drawWheel3D(23, 16.2, 9.2, 9.2, 5.2, 'vw', 'y');
      } else if (vehId === 'defender_110') {
        // --- 3. 랜드로버 디펜더 110 카멜트로피 사파리 오버랜더 ---
        const wells = [{ x: -26, z: 10.8, r: 12.4 }, { x: 28, z: 10.8, r: 12.4 }];
        drawFrustum({ bx0: -41, bx1: 42, by0: -14, by1: 14, z0: 7.5, z1: 12, pal: PAL.chassis, partId: 1 });
        // 전방 스틸 윈치 범퍼 & 후방 크로스멤버 범퍼
        drawFrustum({ bx0: 42, bx1: 45.5, by0: -18.5, by1: 18.5, z0: 9, z1: 14.5, pal: PAL.blackTrim, partId: 2 });
        drawFrustum({ bx0: -45, bx1: -42, by0: -18.5, by1: 18.5, z0: 9.5, z1: 13.5, pal: PAL.blackTrim, partId: 2 });

        // 사파리 샌드 알루미늄 하부 바디 & 블랙 체크플레이트 보닛!
        drawFrustum({
          bx0: -43, bx1: 43, by0: -18.5, by1: 18.5, z0: 10.5,
          tx0: -43, tx1: 42.5, ty0: -18.5, ty1: 18.5, z1: 22.5,
          pal: PAL.defSand,
          partId: 3,
          wells,
          shader: (x, y, z, face) => {
            if (face === '+z' && x > 16) {
              // 디펜더 상징: 보닛 및 좌우 윙탑 블랙 다이아몬드 체크플레이트!
              if (Math.abs(y) > 12 || (x > 19 && x < 40 && Math.abs(y) < 10)) {
                return { pal: PAL.blackTrim, bias: 0.15 };
              }
            }
            if (face === '+x') {
              if (Math.abs(y) < 9.5 && z > 12.5 && z < 20.5) {
                return { pal: Math.round(z) % 2 === 0 ? PAL.blackTrim : PAL.chassis, bias: 0.2 };
              }
              if (Math.hypot(Math.abs(y) - 13.5, z - 16.8) < 2.8) return { pal: PAL.headlight, bias: 0.3 };
              if (Math.hypot(Math.abs(y) - 15.8, z - 13.5) < 1.3) return { pal: PAL.amber, bias: 0.3 };
            }
            if (face === '-x' && z > 13 && z < 17.5 && Math.abs(y) > 14) {
              return { pal: PAL.taillight, bias: 0.25 };
            }
            if ((face === '+y' || face === '-y') && z < 12.5) return { pal: PAL.blackTrim };
            return null;
          }
        });

        // 각진 스테이션 왜건 캐빈 & 알파인 루프라이트 창 (z: 22.5..35)
        drawFrustum({
          bx0: -43, bx1: 17, by0: -18.2, by1: 18.2, z0: 22.5,
          tx0: -42, tx1: 13.5, ty0: -16.5, ty1: 16.5, z1: 35,
          pal: PAL.defSand,
          partId: 5,
          shader: (x, y, z, face) => {
            if (face === '+x' && z > 24 && z < 33 && Math.abs(y) < 14.8) {
              return { pal: glassPal, glass: true, bias: 0.2 };
            }
            if (face === '+y' || face === '-y') {
              const sideWin = (x > -40 && x < -25) || (x > -21 && x < -7) || (x > -3 && x < 11);
              if (sideWin && z > 24 && z < 32) return { pal: glassPal, glass: true, bias: 0.15 };
              // 루프 숄더 알파인 라이트 창!
              if (z > 33.2 && z < 34.6 && ((x > -38 && x < -24) || (x > -19 && x < -6))) {
                return { pal: glassPal, glass: true, bias: 0.2 };
              }
            }
            if (face === '-x' && z > 24.5 && z < 32.5 && Math.abs(y) < 8) {
              return { pal: glassPal, glass: true, bias: 0.15 };
            }
            return null;
          }
        });

        // 카멜트로피 풀 스틸 루프랙 + 4연장 랠리 서치라이트 + A필러 도강 스노클!
        drawFrustum({
          bx0: -40, bx1: 14, by0: -16.5, by1: 16.5, z0: 35.5, z1: 38,
          pal: PAL.blackTrim,
          partId: 6,
          shader: (x, y, z, face) => {
            if (face === '+z' && x > -36 && x < 8 && Math.abs(y) < 13.5) {
              return { pal: PAL.defSand }; // 원정 장비 수납 플로어
            }
            return null;
          }
        });
        [-11, -3.8, 3.8, 11].forEach((ly) => {
          drawFrustum({ bx0: 13.5, bx1: 16, by0: ly - 2, by1: ly + 2, z0: 37.5, z1: 41, pal: PAL.rallyYellow, partId: 7 });
        });
        drawFrustum({ bx0: 14.5, bx1: 17, by0: 17.8, by1: 20.2, z0: 22, z1: 39, pal: PAL.blackTrim, partId: 8 });

        // 울프 스틸 오프로드 타이어 4륜 + 후면 도어 스페어 타이어!
        drawWheel3D(-26, -16.8, 10.8, 10.8, 6.2, 'defender', 'y');
        drawWheel3D(28, -16.8, 10.8, 10.8, 6.2, 'defender', 'y');
        drawWheel3D(-26, 16.8, 10.8, 10.8, 6.2, 'defender', 'y');
        drawWheel3D(28, 16.8, 10.8, 10.8, 6.2, 'defender', 'y');
        drawWheel3D(-44.5, 0, 21.5, 9.2, 5.0, 'defender', 'x');
      } else {
        // --- 4. 기본 1996 지프 체로키 XJ 클래식 4x4 오버랜더 ---
        const wells = [{ x: -24, z: 10.2, r: 11.8 }, { x: 26, z: 10.2, r: 11.8 }];
        drawFrustum({ bx0: -38, bx1: 39, by0: -14, by1: 14, z0: 7, z1: 11.5, pal: PAL.chassis, partId: 1 });
        // 전후 블랙 오프로드 스틸 범퍼
        drawFrustum({ bx0: 40, bx1: 43.5, by0: -18.5, by1: 18.5, z0: 8.5, z1: 13, pal: PAL.blackTrim, partId: 2 });
        drawFrustum({ bx0: -42.5, bx1: -39, by0: -18.5, by1: 18.5, z0: 9, z1: 13, pal: PAL.blackTrim, partId: 2 });

        // 블랙 부시와커 오버펜더 플레어 4개
        [-24, 26].forEach((wx) => {
          drawFrustum({ bx0: wx - 11.5, bx1: wx + 11.5, by0: -19.4, by1: 19.4, z0: 11, tx0: wx - 9, tx1: wx + 9, ty0: -18.6, ty1: 18.6, z1: 18.5, pal: PAL.blackTrim, partId: 2, wells });
        });

        // 포레스트 올리브 각진 XJ 하부 바디 & 보닛 & 7슬롯 전면 그릴!
        drawFrustum({
          bx0: -40, bx1: 41, by0: -18, by1: 18, z0: 10.5,
          tx0: -39.5, tx1: 40, ty0: -17.6, ty1: 17.6, z1: 21.5,
          pal: PAL.jeepOlive,
          partId: 3,
          wells,
          shader: (x, y, z, face) => {
            if ((face === '+y' || face === '-y') && z < 13) return { pal: PAL.blackTrim }; // 하단 블랙 가니쉬
            if (face === '+x') {
              // 지프 XJ 상징: 사각 헤드라이트 + 코너 앰버 턴시그널 + 중앙 7슬롯 블랙 그릴!!
              if (z > 15 && z < 19.5 && Math.abs(y) > 10.5 && Math.abs(y) < 15.8) return { pal: PAL.headlight, bias: 0.3 };
              if (z > 12.8 && z < 15 && Math.abs(y) > 11 && Math.abs(y) < 16) return { pal: PAL.amber, bias: 0.3 };
              if (Math.abs(y) <= 10.5 && z > 13.5 && z < 19.8) {
                const slot = Math.round((y + 10.5) * 0.68) % 2 === 0;
                return { pal: slot ? PAL.chassis : PAL.blackTrim, bias: 0.2 };
              }
            }
            if (face === '-x') {
              // 후면 XJ 수직 레드/앰버 테일램프!
              if (Math.abs(y) > 13.2 && Math.abs(y) < 17.2 && z > 13.5 && z < 20.5) {
                return { pal: z > 18 ? PAL.amber : PAL.taillight, bias: 0.25 };
              }
            }
            return null;
          }
        });

        // XJ 각진 그린하우스 캐빈 (경사진 윈드실드 + 3분할 측면 유리창 + D필러!)
        drawFrustum({
          bx0: -39, bx1: 17, by0: -17.5, by1: 17.5, z0: 21.5,
          tx0: -34, tx1: 8.5, ty0: -15.0, ty1: 15.0, z1: 32,
          pal: PAL.jeepOlive,
          partId: 5,
          shader: (x, y, z, face) => {
            if (face === '+x' && z > 22.5 && z < 30.8 && Math.abs(y) < 14.0) {
              return { pal: glassPal, glass: true, bias: 0.2 };
            }
            if (face === '-x' && z > 23 && z < 30.5 && Math.abs(y) < 13.0) {
              return { pal: glassPal, glass: true, bias: 0.15 };
            }
            if (face === '+y' || face === '-y') {
              const w1 = x > -35 && x < -22;
              const w2 = x > -19 && x < -7;
              const w3 = x > -4 && x < 10.5;
              if ((w1 || w2 || w3) && z > 22.5 && z < 30.2) {
                return { pal: glassPal, glass: true, bias: 0.15 };
              }
            }
            return null;
          }
        });

        // 스틸 루프 바스켓 + 올리브 펠리칸 하드케이스 + 레드 스틸 제리캔!
        drawFrustum({ bx0: -31, bx1: 5, by0: -13.5, by1: 13.5, z0: 32.5, z1: 35, pal: PAL.blackTrim, partId: 6 });
        drawFrustum({ bx0: -28, bx1: -9, by0: -11, by1: 2, z0: 34, z1: 38.5, pal: PAL.pelican, partId: 7 });
        drawFrustum({ bx0: -6, bx1: 3, by0: 3.5, by1: 11, z0: 34, z1: 39.5, pal: PAL.redCan, partId: 8 });

        // BFGoodrich 머드테레인 4륜 타이어!
        drawWheel3D(-24, -16.4, 10.2, 10.2, 6.2, 'alloy', 'y');
        drawWheel3D(26, -16.4, 10.2, 10.2, 6.2, 'alloy', 'y');
        drawWheel3D(-24, 16.4, 10.2, 10.2, 6.2, 'alloy', 'y');
        drawWheel3D(26, 16.4, 10.2, 10.2, 6.2, 'alloy', 'y');
      }

      // ======================================================================
      // 외곽선 실루엣 AO & 파츠 경계 크리즈 음영 후처리 (디아블로풍 선명한 도트 마감!)
      // ======================================================================
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const idx = y * W + x;
          if (partBuf[idx] === 0) {
            if (partBuf[idx - 1] || partBuf[idx + 1] || partBuf[idx - W] || partBuf[idx + W]) {
              const p4 = idx << 2;
              data[p4] = 12;
              data[p4 + 1] = 14;
              data[p4 + 2] = 17;
              data[p4 + 3] = 235;
            }
          } else {
            const zc = zBuf[idx];
            const dzMax = Math.max(
              partBuf[idx - 1] ? zc - zBuf[idx - 1] : 0,
              partBuf[idx - W] ? zc - zBuf[idx - W] : 0
            );
            if (dzMax > 6.5) {
              const p4 = idx << 2;
              data[p4] = (data[p4] * 0.68) | 0;
              data[p4 + 1] = (data[p4 + 1] * 0.68) | 0;
              data[p4 + 2] = (data[p4 + 2] * 0.68) | 0;
            }
          }
        }
      }

      g.putImageData(img, 0, 0);
      this.vehicleCache.set(key, c);
      return c;
    }

    drawJeepXJ(ctx, world, time) {
      const jeep = world.jeep;
      if (!jeep) return;
      const inJeep = Boolean(world.state.player.inJeep);
      const bearAlert = world.threat && world.threat.type === 'bear';
      const vehId = world.state.activeVehicle || 'jeep_xj';
      const vehRot = (((world.state.vehicleRot || 0) % 4) + 4) % 4;
      const vehInfo = window.NojiData.VEHICLES.find((v) => v.id === vehId) || window.NojiData.VEHICLES[0];

      ctx.save();
      ctx.translate(Math.round(jeep.x), Math.round(jeep.y));
      ctx.imageSmoothingEnabled = false;

      const isUnimog = vehId === 'unimog_u5023';
      drawIsoCastShadow(ctx, isUnimog ? 132 : 102, isUnimog ? 44 : 34, isUnimog ? 42 : 30);

      if (bearAlert && !inJeep) {
        const pulse = 0.5 + Math.sin(time * 8) * 0.35;
        ctx.strokeStyle = `rgba(255, 196, 70, ${pulse})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(0, 8, (isUnimog ? 138 : 110) + Math.sin(time * 8) * 5, 36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const bmp = this._getVehicleCanvas(vehId, inJeep, vehRot);
      const scale = P;
      const dw = Math.round(bmp.width * scale);
      const dh = Math.round(bmp.height * scale);
      ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 36), dw, dh);

      const og = world.state.ownedGear || {};
      if (og.jeep_awning) {
        // 차량 주차 회전(vehRot)에 맞춰 자연스럽게 배치되는 ARB 사이드 어닝!
        const awSide = (vehRot === 1 || vehRot === 3) ? 1 : -1;
        ctx.save();
        ctx.scale(awSide < 0 ? 1 : -1, 1);
        ctx.fillStyle = 'rgba(128, 114, 88, 0.86)';
        ctx.beginPath();
        ctx.moveTo(-64, -56); ctx.lineTo(36, -68); ctx.lineTo(62, -26); ctx.lineTo(-44, -14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#24201a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        px(ctx, -28, -10, 1.5, 26, '#1a1c1e');
        px(ctx, 36, -18, 1.5, 28, '#1a1c1e');
        ctx.restore();
      }

      if (!window.NojiRenderer.zenMode) {
        const labelY = isUnimog ? -164 : -124;
        if (inJeep) {
          ctx.font = 'bold 12.5px "Pretendard", sans-serif';
          ctx.fillStyle = '#ffe599';
          ctx.textAlign = 'center';
          ctx.fillText(`🔒 ${vehInfo.name.split('(')[0].trim()} 안전 탑승 중`, 0, labelY);
        } else if (bearAlert) {
          ctx.font = 'bold 13.5px "Pretendard", sans-serif';
          ctx.fillStyle = '#ffdf6b';
          ctx.textAlign = 'center';
          ctx.fillText('🚐 [즉시 차량으로 달려가 문을 잠그세요!!]', 0, labelY);
        } else if (vehInfo.hasInterior && Math.hypot(world.state.player.x - jeep.x, world.state.player.y - jeep.y) < 180) {
          ctx.font = 'bold 12px "Pretendard", sans-serif';
          ctx.fillStyle = '#e9d8a6';
          ctx.textAlign = 'center';
          ctx.fillText(`🚐 ${vehInfo.name.split('(')[0].trim()} [실내 차박 라운지 입장]`, 0, labelY);
        }
      }

      ctx.restore();
    }

    // ========================================================================
    // 6. 디아블로 키아로스쿠로(Chiaroscuro) 고밀도 숲 나무 & 각면 암석
    // ========================================================================
    _getTreeBitmaps(type, season) {
      const key = `${type}_${season}`;
      if (this.treeCache.has(key)) return this.treeCache.get(key);

      const W = 120;
      const H = 156;
      const trunkC = document.createElement('canvas');
      trunkC.width = W; trunkC.height = H;
      const tCtx = trunkC.getContext('2d');
      tCtx.imageSmoothingEnabled = false;

      const canopyC = document.createElement('canvas');
      canopyC.width = W; canopyC.height = H;
      const cCtx = canopyC.getContext('2d');
      cCtx.imageSmoothingEnabled = false;

      const cx = 60;
      const baseY = 144;

      const setT = (x, y, col) => {
        if (x >= 0 && x < W && y >= 0 && y < H) {
          tCtx.fillStyle = col;
          tCtx.fillRect(x | 0, y | 0, 1, 1);
        }
      };
      const setC = (x, y, col) => {
        if (x >= 0 && x < W && y >= 0 && y < H) {
          cCtx.fillStyle = col;
          cCtx.fillRect(x | 0, y | 0, 1, 1);
        }
      };

      const isBirch = type === 'birch';
      const trunkTop = (type === 'pine' || type === 'coastal_pine' || type === 'snow_fir') ? 52 : 68;

      for (let y = trunkTop; y <= baseY; y++) {
        const t = (y - trunkTop) / (baseY - trunkTop);
        const flare = t > 0.76 ? Math.pow((t - 0.76) / 0.24, 2) * 9 : 0;
        const hw = Math.round((isBirch ? 3.8 : 5.8) + t * (isBirch ? 2.0 : 3.4) + flare);
        const midX = Math.round(cx + Math.sin(t * 2.8) * 1.6);

        for (let x = midX - hw; x <= midX + hw; x++) {
          const rel = (x - midX) / Math.max(1, hw);
          const grain = hash2d(x, y >> 1);
          if (isBirch) {
            const knot = ((y * 7 + x) % 17 === 0 && Math.abs(rel) < 0.65);
            if (knot) setT(x, y, '#1c1a18');
            else if (rel > 0.35) setT(x, y, '#8f8a80'); // 우측 진한 그늘!
            else if (rel < -0.35) setT(x, y, '#e8e4dc');
            else setT(x, y, grain > 0.55 ? '#cfc9be' : '#b8b2a6');
          } else {
            if (rel > 0.45) setT(x, y, '#1c130c');
            else if (rel < -0.35) setT(x, y, grain > 0.45 ? '#5e4029' : '#4a3220');
            else setT(x, y, grain > 0.5 ? '#382517' : '#2b1c11');
          }
        }
      }

      if (type === 'pine' || type === 'coastal_pine' || type === 'snow_fir') {
        const pal = type === 'snow_fir'
          ? ['#0d1717', '#162626', '#223b3a', '#345452', '#4d7370']
          : ['#0c170f', '#14291b', '#1f3d28', '#2e5438', '#45734e'];
        const hasSnow = type === 'snow_fir' || season === '겨울';
        const tiers = [
          { y: 106, w: 48, h: 20 },
          { y: 89, w: 42, h: 19 },
          { y: 73, w: 36, h: 18 },
          { y: 57, w: 29, h: 17 },
          { y: 42, w: 22, h: 16 },
          { y: 27, w: 14, h: 16 }
        ];
        tiers.forEach((tr) => {
          for (let dy = -tr.h; dy <= 5; dy++) {
            const prog = (dy + tr.h) / (tr.h + 5);
            const span = Math.round(2 + prog * tr.w);
            for (let dx = -span; dx <= span; dx++) {
              const jag = Math.sin(dx * 0.95 + tr.y) * 2.2 + (hash2d(dx + cx, dy + tr.y) - 0.5) * 2.5;
              if (dy > 1 + jag) continue;
              const pxX = cx + dx;
              const pxY = tr.y + dy;
              // 디아블로식 좌상단 태양광 -> 우하단 깊은 심연 그늘!
              const light = (-dx / Math.max(1, span)) * 0.38 + (-dy / tr.h) * 0.52 + (bayer(pxX, pxY) - 0.5) * 0.35;
              if (hasSnow && dy < -tr.h * 0.34 + Math.sin(dx * 0.45) * 2.0) {
                setC(pxX, pxY, dx < 0 ? '#e6eff5' : '#b0c2cc');
              } else if (light > 0.44) setC(pxX, pxY, pal[4]);
              else if (light > 0.20) setC(pxX, pxY, pal[3]);
              else if (light > -0.04) setC(pxX, pxY, pal[2]);
              else if (light > -0.28) setC(pxX, pxY, pal[1]);
              else setC(pxX, pxY, pal[0]);
            }
          }
        });
      } else {
        let pal = ['#0e1a10', '#182e1c', '#26452b', '#39613e', '#527d56'];
        if (season === '봄') {
          pal = type === 'maple'
            ? ['#3d1d27', '#663344', '#8f4d62', '#b87087', '#dbb0be']
            : ['#142612', '#234220', '#355e30', '#4c7d44', '#6b9e60'];
        } else if (season === '가을') {
          if (type === 'maple') pal = ['#2e0b08', '#591610', '#87241a', '#b53b28', '#d9653b'];
          else if (type === 'birch') pal = ['#3d280b', '#694613', '#96681d', '#c28d2b', '#e0b243'];
          else pal = ['#2e1d0c', '#4f3216', '#734920', '#96632d', '#b88040'];
        } else if (season === '겨울') {
          pal = ['#222b30', '#38464d', '#54666e', '#8598a1', '#c7d6de'];
        }

        const puffs = [
          { ox: -24, oy: 80, r: 19 }, { ox: 24, oy: 78, r: 19 }, { ox: 0, oy: 76, r: 22 },
          { ox: -30, oy: 63, r: 18 }, { ox: 28, oy: 62, r: 18 }, { ox: -14, oy: 52, r: 21 },
          { ox: 15, oy: 51, r: 21 }, { ox: 0, oy: 36, r: 22 }, { ox: -9, oy: 27, r: 15 }
        ];
        puffs.forEach((pf) => {
          for (let dy = -pf.r - 2; dy <= pf.r + 2; dy++) {
            for (let dx = -pf.r - 2; dx <= pf.r + 2; dx++) {
              const ang = Math.atan2(dy, dx);
              const ruffle = Math.sin(ang * 7 + pf.ox) * 2.2 + Math.cos(ang * 11 - pf.oy) * 1.4;
              const d = Math.hypot(dx, dy);
              if (d > pf.r + ruffle) continue;
              const pxX = cx + pf.ox + dx;
              const pxY = pf.oy + dy;
              if (d > pf.r - 1.8 && hash2d(pxX * 3, pxY * 3) > 0.58) continue;
              const sun = (-dy / pf.r) * 0.52 + (-dx / pf.r) * 0.36 + (bayer(pxX, pxY) - 0.5) * 0.38;
              const idx = sun < -0.35 ? 0 : (sun < -0.10 ? 1 : (sun < 0.18 ? 2 : (sun < 0.44 ? 3 : 4)));
              setC(pxX, pxY, pal[idx]);
            }
          }
        });
      }

      const entry = { trunkC, canopyC, W, H };
      this.treeCache.set(key, entry);
      return entry;
    }

    drawPixelTree(ctx, world, t, season, time) {
      const wind = (world.state.weather === 'breeze' ? 3.2 : 1.3) * t.scale;
      const sway = Math.sin(time * 1.4 + t.swayPhase) * wind;
      const bmps = this._getTreeBitmaps(t.type, season);
      const scale = P * t.scale;
      const dw = Math.round(bmps.W * scale);
      const dh = Math.round(bmps.H * scale);

      ctx.save();
      ctx.translate(Math.round(t.x), Math.round(t.y));
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, 44 * t.scale, 17 * t.scale, 48 * t.scale);

      const ox = Math.round(-dw / 2);
      const oy = Math.round(-dh + 16 * t.scale);
      ctx.drawImage(bmps.trunkC, ox, oy, dw, dh);
      ctx.drawImage(bmps.canopyC, Math.round(ox + sway), oy, dw, dh);
      ctx.restore();
    }

    _getRockCanvas(variant, mode) {
      const key = `${variant}_${mode}`;
      if (this.rockCache.has(key)) return this.rockCache.get(key);

      const W = 60;
      const H = 44;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const cx = 30, cy = 27, rx = 23, ry = 14;
      for (let y = 4; y < H - 2; y++) {
        for (let x = 3; x < W - 3; x++) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / (y < cy ? ry * 1.2 : ry * 0.72);
          const ang = Math.atan2(dy, dx);
          const crag = Math.sin(ang * 5 + variant * 2.1) * 0.12 + Math.cos(ang * 8 - variant) * 0.06;
          const distR = Math.hypot(dx, dy);
          if (distR > 1.0 + crag) continue;

          const crack = Math.abs((x - cx) * 0.48 + (y - cy) * 0.82 - Math.sin(x * 0.4) * 2.2) < 0.55 && distR < 0.78;
          const facet = (-dy * 0.55 - dx * 0.38) + (bayer(x, y) - 0.5) * 0.25;

          let col = '#434a4d';
          if (distR > 0.92 + crag || crack) col = '#1c2022';
          else if (facet > 0.34) col = '#7a848a';
          else if (facet > 0.08) col = '#5a6368';
          else if (facet < -0.20) col = '#2c3133';

          if (mode === 'moss' && dy < -0.15 + Math.sin(x * 0.5) * 0.18) {
            col = bayer(x, y) > 0.45 ? '#3e6135' : '#284222';
          } else if (mode === 'snow' && dy < -0.12 + Math.cos(x * 0.45) * 0.16) {
            col = dx < 0 ? '#dce6ed' : '#9fb0ba';
          }
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }
      this.rockCache.set(key, c);
      return c;
    }

    drawPixelRock(ctx, r) {
      const variant = Math.abs(Math.round(r.x + r.y)) % 4;
      const mode = r.snowy ? 'snow' : (r.mossy ? 'moss' : 'plain');
      const bmp = this._getRockCanvas(variant, mode);
      const scale = (r.r / 26) * P;
      const dw = Math.round(bmp.width * scale);
      const dh = Math.round(bmp.height * scale);

      ctx.save();
      ctx.translate(Math.round(r.x), Math.round(r.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, dw * 0.44, dh * 0.24, 16);
      ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 10), dw, dh);
      ctx.restore();
    }

    // ========================================================================
    // 7. 자연 채집물 · 야생동물 · 야간 멧돼지/반달가슴곰 · 캠핑견 초코 · UFO · 산신령
    // ========================================================================
    drawForageNode(ctx, world, f, time) {
      const item = window.NojiData.ITEMS[f.itemId];
      if (!item) return;
      const near = Math.hypot(world.state.player.x - f.x, world.state.player.y - f.y) < 95;

      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 10, 4, 4);

      if (near && !window.NojiRenderer.zenMode) {
        ctx.strokeStyle = 'rgba(218, 185, 115, 0.78)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 2, 15, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const id = f.itemId;
      if (id === 'twig' || id === 'driftwood' || id === 'oak_log' || id === 'birch_log') {
        const c1 = id === 'birch_log' ? '#cfc9be' : (id === 'driftwood' ? '#8c8478' : '#543822');
        const c2 = id === 'birch_log' ? '#a8a296' : '#382415';
        px(ctx, -8, -4, 16, 4, c2);
        px(ctx, -8, -5, 15, 2, c1);
      } else if (id === 'shiitake' || id === 'neungi_mushroom') {
        px(ctx, -2, -5, 3, 5, '#cfc2ad');
        px(ctx, -6, -9, 11, 5, id === 'neungi_mushroom' ? '#36271f' : '#6e3f24');
        px(ctx, -5, -10, 7, 2, '#8c5432');
      } else {
        px(ctx, -5, -7, 10, 6, '#2d4f28');
        px(ctx, -3, -9, 6, 4, '#46733e');
        if (id === 'wild_berry') px(ctx, -1, -7, 2, 2, '#a82424');
        if (id === 'coffee_herb') px(ctx, -1, -9, 2, 2, '#e6d59e');
      }

      if (near && !window.NojiRenderer.zenMode) {
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#e6d5b8';
        ctx.textAlign = 'center';
        ctx.fillText(item.name, 0, -18);
      }
      ctx.restore();
    }

    drawWildlife(ctx, w, time) {
      const info = window.NojiData.WILDLIFE[w.id];
      if (!info) return;

      ctx.save();
      ctx.translate(Math.round(w.x), Math.round(w.y));
      ctx.imageSmoothingEnabled = false;

      if (w.id === 'firefly') {
        const fy = -14 + Math.sin(time * 3.2 + w.life) * 6;
        const glow = 0.4 + Math.sin(time * 5.5 + w.life) * 0.38;
        ctx.fillStyle = `rgba(170, 240, 110, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, fy, 6, 0, Math.PI * 2);
        ctx.fill();
        px(ctx, -1, fy / P, 1.5, 1.5, '#f4ffd9');
        ctx.restore();
        return;
      }

      const hopY = Math.abs(Math.sin(w.hop || 0)) * 3;
      drawIsoCastShadow(ctx, 11, 4.5, 8);

      ctx.save();
      ctx.translate(0, -Math.round(hopY));
      ctx.scale(w.facing || 1, 1);

      const id = w.id;
      if (id === 'water_deer' || id === 'roe_deer' || id === 'mountain_goat') {
        const fur = id === 'mountain_goat' ? '#5e5c58' : '#8c5d36';
        const hi = id === 'mountain_goat' ? '#7d7a75' : '#ad7649';
        px(ctx, -7, -8, 2, 8, '#4a311c');
        px(ctx, 5, -8, 2, 8, '#4a311c');
        px(ctx, -8, -16, 16, 8, fur);
        px(ctx, -6, -16, 12, 3, hi);
        px(ctx, 5, -24, 4, 10, fur);
        px(ctx, 6, -26, 6, 4, hi);
        px(ctx, 5, -29, 2, 3, fur);
      } else if (id === 'fox' || id === 'white_fox') {
        const main = id === 'white_fox' ? '#cfdbe3' : '#a6491e';
        px(ctx, -13, -11, 7, 4, main);
        px(ctx, -5, -5, 2, 5, '#1f1815');
        px(ctx, 4, -5, 2, 5, '#1f1815');
        px(ctx, -6, -12, 12, 7, main);
        px(ctx, 5, -16, 6, 5, main);
      } else if (id === 'otter') {
        px(ctx, -13, -5, 7, 3, '#36271d');
        px(ctx, -7, -9, 13, 6, '#473326');
        px(ctx, 5, -12, 5, 5, '#594030');
      } else {
        const cBody = id === 'kingfisher' ? '#147a87' : (id === 'seagull' ? '#dee2e6' : '#6e4f36');
        px(ctx, -4, -9, 8, 6, cBody);
        px(ctx, 3, -10, 3, 2, '#d99126');
      }
      ctx.restore();

      if (!window.NojiRenderer.zenMode && !w.observed) {
        ctx.font = 'bold 10.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#e6c875';
        ctx.textAlign = 'center';
        ctx.fillText('NEW', 0, -32 - hopY);
      }
      ctx.restore();
    }

    drawThreat(ctx, world, time) {
      const th = world.threat;
      if (!th || !th.active) return;
      const isBear = th.type === 'bear';
      const runCycle = Math.sin(time * (th.charging ? 22 : 12));
      const hop = Math.abs(runCycle) * 2.8;

      ctx.save();
      ctx.translate(Math.round(th.x), Math.round(th.y));
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, isBear ? 40 : 25, isBear ? 14 : 9, isBear ? 32 : 18);

      ctx.save();
      ctx.scale(th.facing || 1, 1);

      if (!isBear) {
        const ls = Math.round(runCycle * 4.5);
        px(ctx, -15 + ls, -9 - hop, 4, 10, '#171210');
        px(ctx, -7 - ls, -9 - hop, 4, 10, '#241b18');
        px(ctx, 6 - ls, -9 - hop, 4, 10, '#171210');
        px(ctx, 12 + ls, -9 - hop, 4, 10, '#241b18');
        px(ctx, -20, -25 - hop, 36, 17, '#241b17');
        px(ctx, -16, -23 - hop, 28, 12, '#382a24');
        px(ctx, 12, -24 - hop, 13, 13, '#291f1b');
        px(ctx, 23, -18 - hop, 5, 6, '#4f3a34');
        px(ctx, 25, -18 - hop, 2, 5, '#e9e2d0'); // 날카로운 상아 엄니
        px(ctx, 19, -20 - hop, 2, 2, '#d92b2b');
      } else {
        const ls = Math.round(runCycle * 5);
        px(ctx, -24 + ls, -14 - hop, 10, 16, '#0f0e12');
        px(ctx, -10 - ls, -13 - hop, 10, 16, '#18161c');
        px(ctx, 8 - ls, -14 - hop, 10, 16, '#0f0e12');
        px(ctx, 18 + ls, -13 - hop, 10, 16, '#18161c');
        px(ctx, -30, -44 - hop, 54, 31, '#141217');
        px(ctx, -25, -41 - hop, 44, 24, '#211e26');
        px(ctx, 17, -30 - hop, 7, 4, '#e6dfd3'); // 가슴 반달 무늬
        px(ctx, 20, -26 - hop, 5, 5, '#e6dfd3');
        px(ctx, 19, -46 - hop, 18, 18, '#17151c');
        px(ctx, 34, -39 - hop, 8, 8, '#5c473a');
        px(ctx, 35, -32 - hop, 5, 2, '#e9ecef');
        px(ctx, 30, -42 - hop, 2, 2, '#ff3b30');
      }
      ctx.restore();

      if (!isBear) {
        const bw = 52;
        const ratio = Math.max(0, th.hp / th.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(-bw / 2, -58, bw, 6);
        ctx.fillStyle = '#d9483b';
        ctx.fillRect(-bw / 2 + 1, -57, Math.round((bw - 2) * ratio), 4);
      } else {
        ctx.font = 'bold 12.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#ff6b6b';
        ctx.textAlign = 'center';
        ctx.fillText('🐻 반달가슴곰 [즉시 차량 대피!!]', 0, -90);
      }
      ctx.restore();
    }

    drawNPCCamp(ctx, world, time) {
      const npc = world.npcVisit;
      if (!npc || !npc.active) return;
      const isHeroine = npc.isHeroine;
      const info = isHeroine
        ? { name: '한서연', coatColor: '#b8832c', coatLight: '#ded5c3', hatColor: '#362117' }
        : (window.NojiData.NPCS.find((n) => n.id === npc.npcId) || window.NojiData.NPCS[0]);

      ctx.save();
      ctx.translate(Math.round(npc.x), Math.round(npc.y));
      ctx.imageSmoothingEnabled = false;

      const bmp = this._getTentCanvas(isHeroine ? 'zane_zeku_m' : 'zpacks_duplex', isHeroine ? 'sand_tan' : 'forest_olive', true);
      ctx.drawImage(bmp, -162, -120, Math.round(bmp.width * 1.2), Math.round(bmp.height * 1.2));

      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
        px(ctx, Math.round(Math.cos(a) * 8), Math.round(3 + Math.sin(a) * 4), 3, 2, '#495057');
      }
      this._drawPixelFlame(ctx, 0, 2, 0.72, 'warm', time);
      px(ctx, 18, 1, 18, 6, '#4a311d');
      px(ctx, -38, 1, 18, 6, '#4a311d');

      if (isHeroine) {
        const dPlayer = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
        const hDir = dPlayer < 160
          ? world.vecToDir8(world.state.player.x - (npc.x - 42), world.state.player.y - (npc.y + 5))
          : 2;
        ctx.restore();
        this.drawSeoyeon(ctx, world, { x: npc.x - 42, y: npc.y + 5, facing: 1, dir: hDir, pose: 'sit', vx: 0, vy: 0 }, time);
        return;
      }

      const d = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
      const npcDir = d < 150
        ? world.vecToDir8(world.state.player.x - (npc.x - 42), world.state.player.y - (npc.y + 4))
        : 2;
      const { view: nView, flipX: nFlip } = this._resolveDir8(npcDir, 1);

      ctx.save();
      ctx.translate(-42, 4);
      ctx.scale(nFlip, 1);
      if (nView === 'S') {
        px(ctx, -5, -13, 4, 9, '#343a40');
        px(ctx, 1, -13, 4, 9, '#2b3035');
        px(ctx, -5, -4, 4, 4, '#2e2016');
        px(ctx, 1, -4, 4, 4, '#2e2016');
        px(ctx, -6, -32, 12, 19, info.coatColor);
        px(ctx, -3, -30, 6, 12, info.coatLight);
        px(ctx, -3, -41, 7, 8, '#d4a988');
        px(ctx, -2, -38, 1, 2, '#18151c');
        px(ctx, 2, -38, 1, 2, '#18151c');
      } else if (nView === 'N' || nView === 'NE') {
        px(ctx, -6, -32, 12, 19, info.coatColor);
        px(ctx, -3, -41, 7, 8, '#2b211a');
      } else {
        px(ctx, -5, -13, 10, 6, '#343a40');
        px(ctx, 3, -6, 7, 4, '#2e2016');
        px(ctx, -6, -32, 11, 19, info.coatColor);
        px(ctx, -2, -30, 6, 11, info.coatLight);
        px(ctx, -3, -41, 7, 8, '#d4a988');
        px(ctx, 2, -38, 1, 2, '#18151c');
      }
      px(ctx, -5, -44, 10, 3, info.hatColor);
      ctx.restore();

      if (d < 320 && !window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#e6d5b8';
        ctx.textAlign = 'center';
        ctx.fillText(`🏕️ ${info.name}`, 0, -88);
      }
      ctx.restore();
    }

    drawViewpointLandmark(ctx, world, time) {
      const vp = world.viewpoint;
      if (!vp) return;
      const d = Math.hypot(world.state.player.x - vp.x, world.state.player.y - vp.y);

      ctx.save();
      ctx.translate(Math.round(vp.x), Math.round(vp.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 34, 13, 18);

      px(ctx, -24, -5, 48, 10, '#3d2817');
      for (let sx = -22; sx <= 18; sx += 6) px(ctx, sx, -4, 4, 8, '#593c24');
      px(ctx, -23, -17, 2, 13, '#2e1d10');
      px(ctx, 21, -17, 2, 13, '#2e1d10');
      px(ctx, -24, -17, 48, 2, '#6e4b2e');

      px(ctx, 28, -3, 9, 4, '#495057');
      px(ctx, 29, -6, 7, 3, '#6c757d');
      px(ctx, 31, -9, 4, 3, '#adb5bd');

      if (!window.NojiRenderer.zenMode) {
        const bob = Math.sin(time * 2.6) * 2.5;
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = d < 170 ? '#f0c456' : '#dee2e6';
        ctx.textAlign = 'center';
        ctx.fillText(`📸 ${vp.title}`, 0, -48 + bob);
      }
      ctx.restore();
    }

    drawTreasureNode(ctx, world, time) {
      const tr = world.treasureSpot;
      if (!tr || !tr.active) return;

      if (!tr.uncovered) {
        if (world.detectorOn && Math.hypot(world.state.player.x - tr.x, world.state.player.y - tr.y) < 230) {
          const pulse = (time * 2.2) % 1;
          ctx.save();
          ctx.strokeStyle = `rgba(240, 196, 86, ${1 - pulse})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(tr.x, tr.y, 8 + pulse * 24, 4 + pulse * 12, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        return;
      }

      ctx.save();
      ctx.translate(Math.round(tr.x), Math.round(tr.y));
      ctx.imageSmoothingEnabled = false;

      const glowA = 0.28 + Math.sin(time * 4.5) * 0.16;
      ctx.fillStyle = `rgba(240, 196, 86, ${glowA})`;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const id = tr.treasureId;
      if (id === 'rtx_5090') {
        px(ctx, -10, -10, 20, 11, '#141618');
        px(ctx, -10, -10, 20, 2, '#66a80f');
        px(ctx, -6, -6, 12, 4, '#343a40');
      } else if (id === 'lost_wallet') {
        px(ctx, -7, -7, 14, 8, '#3d2314');
        px(ctx, -4, -9, 8, 2, '#d9b23b');
      } else if (id === 'gold_ring') {
        px(ctx, -4, -6, 8, 6, '#e09f1f');
        px(ctx, -2, -4, 4, 2, '#242e1e');
        px(ctx, -1, -8, 2, 2, '#ffffff');
      } else if (id === 'wild_ginseng') {
        px(ctx, -1, -7, 2, 7, '#345e2d');
        px(ctx, -6, -9, 12, 3, '#497d40');
        px(ctx, -1, -11, 3, 2, '#c92a2a');
      } else {
        px(ctx, -6, -8, 12, 9, '#222538');
        px(ctx, -4, -7, 7, 5, '#3bc9db');
      }
      ctx.restore();
    }

    drawCampDog(ctx, dog, isStray, time) {
      if (!dog) return;
      const isSleep = dog.pose === 'sleep';
      const isWalk = !isSleep && Math.hypot(dog.vx || 0, dog.vy || 0) > 4;
      const hop = isWalk ? Math.abs(Math.sin(time * 13)) * 1.8 : 0;
      const { view, flipX } = this._resolveDir8(dog.dir, dog.facing || 1);
      const wag = Math.round(Math.sin(time * 14) * 1.6);

      ctx.save();
      ctx.translate(Math.round(dog.x), Math.round(dog.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 11, 4.5, 8);

      ctx.save();
      ctx.scale(flipX, 1);
      if (isSleep) {
        px(ctx, -8, -7, 16, 8, '#9e642b');
        px(ctx, -6, -8, 11, 5, '#b87838');
      } else {
        const oy = -Math.round(hop);
        const st = isWalk ? Math.round(Math.sin(time * 13) * 2.5) : 0;
        if (view === 'S') {
          // 정면 초코: 두 눈·까만 코·빨간 스카프·앞발 보행!
          px(ctx, -5, -6 + oy + st * 0.4, 3, 6, '#875320');
          px(ctx, 2, -6 + oy - st * 0.4, 3, 6, '#875320');
          px(ctx, -6, -14 + oy, 12, 9, '#b87838');
          px(ctx, -4, -12 + oy, 8, 6, '#dfd3c0');
          if (!isStray) px(ctx, -4, -14 + oy, 8, 2, '#a82828');
          px(ctx, -5, -20 + oy, 10, 7, '#b87838');
          px(ctx, -6, -22 + oy, 3, 3, '#875320');
          px(ctx, 3, -22 + oy, 3, 3, '#875320');
          px(ctx, -3, -17 + oy, 1, 2, '#18151c');
          px(ctx, 2, -17 + oy, 1, 2, '#18151c');
          px(ctx, -1, -15 + oy, 2, 2, '#18151c');
        } else if (view === 'N' || view === 'NE') {
          // 뒷모습 초코: 복슬복슬 살랑이는 꼬리 & 뒷귀!
          px(ctx, -5, -6 + oy - st * 0.4, 3, 6, '#875320');
          px(ctx, 2, -6 + oy + st * 0.4, 3, 6, '#875320');
          px(ctx, -6, -14 + oy, 12, 9, '#9e642b');
          px(ctx, -4, -20 + oy, 8, 7, '#9e642b');
          px(ctx, -5, -22 + oy, 2, 3, '#6e4218');
          px(ctx, 3, -22 + oy, 2, 3, '#6e4218');
          px(ctx, -2 + wag, -16 + oy, 4, 6, '#cfa063'); // 살랑거리는 복슬 꼬리!
        } else {
          px(ctx, -10, -14 + oy + wag * 0.4, 4, 5, '#9e642b');
          px(ctx, -6 + st, -6 + oy, 2, 6, '#875320');
          px(ctx, 5 - st, -6 + oy, 2, 6, '#875320');
          px(ctx, -7, -13 + oy, 15, 8, '#b87838');
          px(ctx, 3, -11 + oy, 5, 5, '#dfd3c0');
          if (!isStray) px(ctx, 2, -13 + oy, 4, 2, '#a82828');
          px(ctx, 4, -19 + oy, 8, 7, '#b87838');
          px(ctx, 4, -22 + oy, 2, 3, '#875320');
          px(ctx, 8, -22 + oy, 2, 3, '#875320');
          px(ctx, 8, -17 + oy, 1, 2, '#18151c');
        }
      }
      ctx.restore();

      if (!window.NojiRenderer.zenMode && isStray) {
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#f0c456';
        ctx.textAlign = 'center';
        ctx.fillText('🐕 유기견 초코 [구조하기]', 0, -38);
      }
      ctx.restore();
    }

    drawUFOEvent(ctx, world, time) {
      const ufo = world.ufoEvent;
      if (!ufo || !ufo.active) return;

      ctx.save();
      ctx.translate(Math.round(ufo.x), Math.round(ufo.y));
      ctx.imageSmoothingEnabled = false;
      const hoverY = Math.sin(time * 3.0) * 5;

      const beamGrad = ctx.createLinearGradient(0, -68 + hoverY, 0, 24);
      beamGrad.addColorStop(0, 'rgba(43, 184, 144, 0.44)');
      beamGrad.addColorStop(1, 'rgba(43, 184, 144, 0.02)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-12, -66 + hoverY); ctx.lineTo(12, -66 + hoverY); ctx.lineTo(40, 24); ctx.lineTo(-40, 24);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(0, Math.round(-72 + hoverY));
      px(ctx, -14, -14, 28, 10, '#4ea898');
      px(ctx, -32, -6, 64, 7, '#495057');
      px(ctx, -38, -3, 76, 4, '#868e96');
      for (let i = -3; i <= 3; i++) {
        px(ctx, i * 10 - 1, -2, 3, 2, (i + Math.floor(time * 8)) % 2 === 0 ? '#38d9a9' : '#b359c9');
      }
      ctx.restore();

      const shiver = Math.round(Math.sin(time * 26) * 0.8);
      ctx.save();
      ctx.translate(Math.round(ufo.alienX - ufo.x + shiver), Math.round(ufo.alienY - ufo.y));
      drawIsoCastShadow(ctx, 10, 4, 12);
      px(ctx, -7, -20, 14, 17, '#868e96');
      px(ctx, -5, -19, 10, 14, '#ced4da');
      px(ctx, -7, -33, 14, 13, '#52b896');
      px(ctx, -5, -29, 4, 5, '#0b0e12');
      px(ctx, 1, -29, 4, 5, '#0b0e12');
      ctx.restore();
      ctx.restore();
    }

    drawMountainSpirit(ctx, world, time) {
      const sp = world.spiritEvent;
      if (!sp || !sp.active) return;
      ctx.save();
      ctx.translate(Math.round(sp.x), Math.round(sp.y));
      ctx.imageSmoothingEnabled = false;
      const floatY = Math.sin(time * 2.4) * 3.5;
      ctx.fillStyle = 'rgba(180, 215, 230, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, Math.round(floatY));
      px(ctx, -9, -34, 18, 32, '#ced4da');
      px(ctx, -7, -33, 14, 28, '#e9ecef');
      px(ctx, -5, -44, 10, 10, '#d4a988');
      px(ctx, -4, -36, 8, 12, '#f1f3f5');
      px(ctx, -16, -34, 5, 5, '#e6b845');
      px(ctx, 12, -34, 5, 5, '#dee2e6');
      ctx.restore();
      ctx.restore();
    }

    // ========================================================================
    // 8. 엔드컨텐츠 #3 하이라이트: 오프로드 캠핑카 / 유니모그 실내 차박 인테리어 컷어웨이 씬!
    // ========================================================================
    drawCamperInterior(canvas, world, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 520
      const H = canvas.height; // 290
      ctx.imageSmoothingEnabled = false;

      const s = world.state;
      const mods = s.interiorModules || {};
      const vehId = s.activeVehicle || 'vw_t1';
      const isNight = world.isNightTime();
      const isDawn = world.isDawnMistTime();
      const weather = s.weather;

      // 1) 디아블로풍 어두운 외부 배경 & 따뜻한 원목/방음 캐빈 벽체 대비!
      ctx.fillStyle = '#0c0e12';
      ctx.fillRect(0, 0, W, H);

      // 캐빈 내부 천장 & 티크/월넛 우드 슬랫 벽면
      ctx.fillStyle = vehId === 'unimog_u5023' ? '#26292e' : '#2e241b';
      ctx.fillRect(24, 18, W - 48, 168);
      for (let wy = 24; wy < 184; wy += 10) {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(24, wy, W - 48, 1);
      }

      // 캐빈 원목 마루 바닥 (원근 사다리꼴 플랭크)
      ctx.fillStyle = '#3b2819';
      ctx.fillRect(24, 184, W - 48, H - 200);
      for (let fx = 36; fx < W - 36; fx += 28) {
        ctx.fillStyle = 'rgba(15, 10, 6, 0.35)';
        ctx.fillRect(fx, 184, 2, H - 200);
      }

      // 2) 중앙 대형 파노라마 차창 (창밖 실시간 날씨: 비·눈·별밤·새벽 물안개 라이브 연출!!)
      const winX = 166, winY = 38, winW = 188, winH = 92;
      ctx.fillStyle = '#14171a';
      ctx.fillRect(winX - 5, winY - 5, winW + 10, winH + 10);

      const skyGrad = ctx.createLinearGradient(0, winY, 0, winY + winH);
      if (isNight) {
        skyGrad.addColorStop(0, '#070b17');
        skyGrad.addColorStop(1, '#18243d');
      } else if (isDawn) {
        skyGrad.addColorStop(0, '#2b3a59');
        skyGrad.addColorStop(1, '#cfa07e');
      } else {
        skyGrad.addColorStop(0, '#2c5378');
        skyGrad.addColorStop(1, '#6b96b8');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(winX, winY, winW, winH);

      // 창밖 원경 침엽수 실루엣
      ctx.fillStyle = isNight ? '#0a1017' : '#1b2b20';
      for (let tx = winX; tx < winX + winW; tx += 16) {
        const th = 22 + (tx % 19);
        ctx.beginPath();
        ctx.moveTo(tx, winY + winH);
        ctx.lineTo(tx + 8, winY + winH - th);
        ctx.lineTo(tx + 16, winY + winH);
        ctx.fill();
      }

      // 창밖 별빛 / 차창을 타고 흐르는 빗방울 / 쌓이는 함박눈!
      if (weather === 'rain') {
        ctx.strokeStyle = 'rgba(195, 220, 245, 0.58)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 22; i++) {
          const rx = winX + ((i * 37 + Math.floor(time * 24)) % (winW - 6));
          const ry = winY + ((i * 29 + Math.floor(time * 95)) % (winH - 12));
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 2, ry + 10);
          ctx.stroke();
        }
      } else if (weather === 'snow' || s.currentSpotId === 'daegwallyeong_snow') {
        ctx.fillStyle = '#f1f5f9';
        for (let i = 0; i < 24; i++) {
          const sx = winX + ((i * 41 + Math.sin(time + i) * 8) % (winW - 4));
          const sy = winY + ((i * 23 + time * 26) % (winH - 4));
          ctx.fillRect(sx, sy, 3, 3);
        }
        ctx.fillRect(winX, winY + winH - 4, winW, 4); // 창틀에 소복이 쌓인 눈!
      } else if (isNight) {
        ctx.fillStyle = '#fff3bf';
        for (let i = 0; i < 18; i++) {
          ctx.fillRect(winX + ((i * 43) % (winW - 4)), winY + ((i * 19) % 48), 2, 2);
        }
      }

      // 3) 실내 커스텀 모듈 렌더링 (구매한 모듈이 실제로 차 안에 하나씩 채워짐!)
      // (A) 페르시안 러그 & 덴마크 황동 선박 벽등
      if (mods.brass_cabin_lamp) {
        ctx.fillStyle = '#6e2b23';
        ctx.fillRect(148, 212, 216, 48);
        ctx.strokeStyle = '#cfa052';
        ctx.strokeRect(154, 216, 204, 40);
        // 좌우 황동 벽등 & 따뜻한 앰버 광원
        [136, 374].forEach((lx) => {
          ctx.fillStyle = '#d4a338';
          ctx.fillRect(lx, 56, 10, 14);
          ctx.fillStyle = '#fff3bf';
          ctx.fillRect(lx + 2, 59, 6, 8);
        });
      }

      // (B) 좌측 북미산 월넛 평탄화 침상 & 구스 베딩 (기본 매트 또는 업그레이드 침상)
      ctx.fillStyle = mods.walnut_bed ? '#4a2e19' : '#343a40';
      ctx.fillRect(36, 156, 128, 86);
      ctx.fillStyle = mods.walnut_bed ? '#d9cdb8' : '#6c757d';
      ctx.fillRect(42, 148, 116, 42);
      ctx.fillStyle = mods.walnut_bed ? '#8c5835' : '#495057';
      ctx.fillRect(42, 168, 116, 36); // 블랭킷

      // (C) 큐빅 미니 그리즐리 선박용 주물 화목난로!
      if (mods.cubic_stove) {
        ctx.fillStyle = '#495057';
        ctx.fillRect(386, 18, 8, 118); // 스텐 단열 연통
        ctx.fillStyle = '#1c1e21';
        ctx.fillRect(372, 132, 36, 44);
        ctx.fillStyle = '#ff6b1a';
        ctx.fillRect(380, 142, 20, 18); // 난로 화구 불꽃!
        const fl = Math.floor(time * 8) % 3;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(384 + fl, 146, 10, 10);
      }

      // (D) 원목 갤리 싱크대 & 라마르조코 리네아 미니 에스프레소 머신!
      ctx.fillStyle = '#422c1b';
      ctx.fillRect(416, 146, 74, 92);
      if (mods.espresso_galley) {
        ctx.fillStyle = '#ced4da';
        ctx.fillRect(428, 114, 42, 32); // 크롬 에스프레소 머신 바디
        ctx.fillStyle = '#c92a2a';
        ctx.fillRect(432, 118, 8, 4);
        ctx.fillStyle = '#212529';
        ctx.fillRect(444, 130, 8, 10); // 포타필터 추출구
        if (Math.floor(time * 3) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(446, 104, 3, 8);
        }
      }

      // (E) 진공관 오디오 & LP 턴테이블 선반
      if (mods.vinyl_audio) {
        ctx.fillStyle = '#3b2618';
        ctx.fillRect(46, 86, 68, 10);
        ctx.fillStyle = '#181a1d';
        ctx.fillRect(52, 74, 32, 12);
        ctx.fillStyle = '#ff922b'; // 진공관 앰프 불빛!
        ctx.fillRect(92, 76, 4, 8);
        ctx.fillRect(99, 76, 4, 8);
      }

      // (F) 스타링크 & 듀얼모니터 RTX 5090 오프그리드 데스크!
      if (mods.starlink_desk) {
        ctx.fillStyle = '#212529';
        ctx.fillRect(268, 142, 86, 46);
        ctx.fillStyle = '#1864ab';
        ctx.fillRect(272, 112, 36, 24); // 좌측 모니터
        ctx.fillRect(312, 112, 36, 24); // 우측 모니터
        ctx.fillStyle = '#74b816';
        ctx.fillRect(342, 148, 10, 26); // RTX 5090 본체 LED!
      }

      // 4) 실내에서 커피 잔을 들고 차창 밖을 감상하는 주인공 & 가족!
      px(ctx, 132, 126, 10, 18, '#354659', 1.5);
      px(ctx, 134, 116, 7, 9, '#cca082', 1.5);
      px(ctx, 133, 113, 9, 4, '#1d1924', 1.5);
      px(ctx, 143, 128, 5, 5, '#dee2e6', 1.5); // 에스프레소 잔

      if (world.isSeoyeonPresent()) {
        px(ctx, 158, 128, 9, 17, '#b8832c', 1.5);
        px(ctx, 159, 119, 7, 8, '#e3ba9b', 1.5);
        px(ctx, 158, 116, 9, 4, '#362117', 1.5);
      }
      if (s.family.hasDog) {
        px(ctx, 142, 152, 14, 7, '#b87838', 1.5); // 러그 위에서 잠든 초코!
      }

      // 실내 따뜻한 비네팅 조명 효과
      const vig = ctx.createRadialGradient(W / 2, H / 2, 70, W / 2, H / 2, 310);
      vig.addColorStop(0, 'rgba(255, 195, 110, 0.08)');
      vig.addColorStop(1, 'rgba(5, 7, 10, 0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    // ========================================================================
    // 9. 5막 드라마틱 하트 이벤트 컷신 & 웨딩 & ICU & 전망대 파노라마
    // ========================================================================
    drawHeartEventScene(canvas, chapterNum, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 480
      const H = canvas.height; // 250
      ctx.imageSmoothingEnabled = false;

      // 챕터별 분위기 배경
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      if (chapterNum === 1) {
        grad.addColorStop(0, '#0f1722'); grad.addColorStop(1, '#1d2b36'); // 빗속의 밤
      } else if (chapterNum === 2) {
        grad.addColorStop(0, '#2a3b59'); grad.addColorStop(1, '#c99778'); // 새벽 물안개 전망대
      } else if (chapterNum === 3) {
        grad.addColorStop(0, '#07090f'); grad.addColorStop(1, '#141a26'); // 칠흑의 밤 후레쉬 구출!
      } else {
        grad.addColorStop(0, '#0d1329'); grad.addColorStop(1, '#2a2344'); // 은하수 반지함 프러포즈!
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#18211a';
      ctx.fillRect(0, 175, W, 75);

      if (chapterNum === 1) {
        // 비 내리는 타프 아래 모닥불과 커피 건네기
        this._drawPixelFlame(ctx, W / 2, 176, 1.3, 'warm', time);
        ctx.strokeStyle = 'rgba(180, 210, 240, 0.45)';
        for (let i = 0; i < 35; i++) {
          const rx = (i * 47 + time * 90) % W;
          const ry = (i * 31 + time * 260) % 185;
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 14); ctx.stroke();
        }
      } else if (chapterNum === 3) {
        // 어둠을 가르는 후레쉬 광선 줄기 연출!
        const beam = ctx.createLinearGradient(160, 145, 340, 155);
        beam.addColorStop(0, 'rgba(255, 248, 205, 0.55)');
        beam.addColorStop(1, 'rgba(255, 248, 205, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(175, 142); ctx.lineTo(350, 110); ctx.lineTo(350, 185); ctx.closePath();
        ctx.fill();
      } else if (chapterNum === 4) {
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 4 === 0 ? '#ffe599' : '#ffffff';
          ctx.fillRect((i * 73) % W, (i * 37) % 145, 2, 2);
        }
        // 반짝이는 수제 자작나무 반지함
        ctx.fillStyle = '#d9c5a0';
        ctx.fillRect(234, 142, 12, 10);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(238, 139, 4, 4);
      }

      // 주인공 & 서연 6등신 실루엣 대면 연출
      px(ctx, 132, 92, 9, 26, '#354659', 1.6);
      px(ctx, 133, 82, 7, 9, '#cca082', 1.6);
      px(ctx, 162, 95, 8, 24, '#b8832c', 1.6);
      px(ctx, 163, 86, 6, 8, '#e3ba9b', 1.6);
    }

    drawWeddingScene(canvas, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      const S = 2;
      ctx.imageSmoothingEnabled = false;

      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.65);
      sky.addColorStop(0, '#101226');
      sky.addColorStop(0.55, '#2b203b');
      sky.addColorStop(1, '#6e4246');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#243626';
      ctx.fillRect(0, H * 0.62, W, H * 0.38);

      [28, 66, 404, 442].forEach((bx) => {
        ctx.fillStyle = '#dedad2';
        ctx.fillRect(bx, 12, 11, 162);
        ctx.fillStyle = '#262422';
        ctx.fillRect(bx + 2, 48, 5, 2);
        ctx.fillRect(bx + 4, 92, 5, 2);
      });

      ctx.strokeStyle = '#e6c875';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(36, 44); ctx.quadraticCurveTo(W / 2, 88, W - 36, 44);
      ctx.stroke();
      for (let i = 1; i <= 11; i++) {
        const lx = 36 + ((W - 72) * i) / 12;
        const t = (i / 12 - 0.5) * 2;
        const ly = 66 - t * t * 22;
        ctx.fillStyle = (i + Math.floor(time * 4)) % 2 === 0 ? '#fff3bf' : '#f0b465';
        ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, Math.PI * 2); ctx.fill();
      }

      const bmp = this._getTentCanvas('bell_tent', 'pendleton_navajo', true);
      ctx.drawImage(bmp, Math.round(W / 2 - 115), 62, 230, 148);

      px(ctx, 108, 74, 8, 28, '#283347', S);
      px(ctx, 109, 64, 6, 9, '#d4a988', S);
      px(ctx, 124, 76, 10, 26, '#f5efe6', S);
      px(ctx, 126, 66, 6, 9, '#e3ba9b', S);
    }

    drawICUScene(canvas, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      const S = 3;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0e1620';
      ctx.fillRect(0, 0, W, H);
      px(ctx, 112, 12, 36, 26, '#232f3b', S);
      px(ctx, 114, 14, 32, 20, '#06120e', S);
      ctx.strokeStyle = '#38d976';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let sx = 0; sx < 92; sx++) {
        const phase = ((sx + time * 58) % 36) / 36;
        let dy = 0;
        if (phase > 0.48 && phase < 0.56) dy = -16;
        else if (phase >= 0.56 && phase < 0.62) dy = 8;
        const wx = 115 * S + sx;
        const wy = 25 * S + dy;
        if (sx === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      px(ctx, 38, 56, 72, 6, '#cfdbe6', S);
      px(ctx, 45, 44, 11, 8, '#d4a988', S);
      px(ctx, 45, 43, 11, 3, '#f1f5f9', S);
      px(ctx, 56, 50, 40, 7, '#e2ebf2', S);
    }

    drawScenicVista(canvas, world, time, overridePhoto) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      ctx.imageSmoothingEnabled = false;

      const spotId = overridePhoto ? overridePhoto.spotId : world.state.currentSpotId;
      const tod = overridePhoto ? overridePhoto.timeOfDay : world.state.timeOfDay;
      const weather = overridePhoto ? overridePhoto.weather : world.state.weather;
      const withSeoyeon = overridePhoto ? overridePhoto.withSeoyeon : world.isSeoyeonPresent();

      const isNight = tod >= 19.2 || tod < 5.2;
      const isDawn = tod >= 5.2 && tod <= 8.2;
      const isSunset = tod >= 16.5 && tod < 19.2;

      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.68);
      if (isNight) {
        sky.addColorStop(0, '#060914'); sky.addColorStop(0.6, '#131b36'); sky.addColorStop(1, '#222f4d');
      } else if (isDawn) {
        sky.addColorStop(0, '#1e2b4a'); sky.addColorStop(0.55, '#7a5266'); sky.addColorStop(1, '#dfb48c');
      } else if (isSunset) {
        sky.addColorStop(0, '#1d1733'); sky.addColorStop(0.5, '#8c3434'); sky.addColorStop(1, '#d98238');
      } else {
        sky.addColorStop(0, '#244d75'); sky.addColorStop(0.6, '#4d7da6'); sky.addColorStop(1, '#a6c7de');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      if (isNight) {
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = i % 5 === 0 ? '#ffe599' : 'rgba(255,255,255,0.65)';
          ctx.fillRect((i * 89 + 13) % W, (i * 53 + 7) % 140, 1.5, 1.5);
        }
      }

      const mCols = spotId === 'daegwallyeong_snow'
        ? ['#6c7d8c', '#95a7b5', '#cfdce6']
        : ['#243342', '#1c2b33', '#15241e'];

      [0, 1, 2].forEach((layer) => {
        ctx.fillStyle = mCols[layer];
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) {
          const mh = 98 + layer * 24 + Math.sin(x * 0.012 + layer * 1.9) * (22 - layer * 4);
          ctx.lineTo(x, mh);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      });

      if (spotId === 'gangneung_ridge' || isDawn || weather === 'mist') {
        for (let i = 0; i < 14; i++) {
          const cx = ((i * 52 + time * 7) % (W + 80)) - 40;
          ctx.fillStyle = 'rgba(220, 230, 240, 0.38)';
          ctx.beginPath(); ctx.ellipse(cx, 155 + (i % 3) * 9, 46, 11, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      ctx.fillStyle = '#141c16';
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, 198); ctx.lineTo(310, 208); ctx.lineTo(W, 234); ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      px(ctx, 84, 82, 7, 22, '#2d3b4d', 2);
      px(ctx, 85, 75, 5, 7, '#1d1924', 2);
      if (withSeoyeon) {
        px(ctx, 95, 85, 6, 20, '#9e6f24', 2);
        px(ctx, 96, 78, 5, 7, '#362117', 2);
      }
    }

    // ========================================================================
    // 10. 알박기 유령 텐트 · 민폐족(소음·시비·패싸움) · 텐트 방화 화염 · 112 경찰 & 유치장 씬!
    // ========================================================================
    drawNuisanceCamp(ctx, world, time) {
      const ev = world.nuisanceEvent;
      if (!ev || !ev.active) return;

      ctx.save();
      ctx.translate(Math.round(ev.x), Math.round(ev.y));
      ctx.imageSmoothingEnabled = false;

      const burnProg = ev.burning ? Math.min(1, (ev.burnTimer || 0) / 5.2) : 0;
      const collapseY = Math.round(burnProg * 28);

      drawIsoCastShadow(ctx, 72, 26, 28);

      if (ev.burnedToAsh) {
        // 전소된 검은 잿더미 & 부러진 폴대 잔해
        ctx.fillStyle = 'rgba(18, 18, 18, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 58, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        px(ctx, -28, -4, 56, 6, '#212529');
        px(ctx, -14, -8, 28, 4, '#495057');
        px(ctx, -8, -2, 16, 3, '#ff4500');
      } else if (ev.mode === 'albakgi') {
        // --- 6개월 방치된 흉물 블루/그레이 폐타프 알박기 유령 텐트 + 벽돌·쓰레기·경고 팻말! ---
        const cLeft = ev.burning ? '#2b2520' : '#264973';
        const cRight = ev.burning ? '#1a1614' : '#18304d';
        const cTarp = ev.burning ? '#382c24' : '#5c6770';

        ctx.fillStyle = cLeft;
        ctx.beginPath();
        ctx.moveTo(-4, -58 + collapseY);
        ctx.lineTo(-68, 4);
        ctx.lineTo(-8, 14);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = cRight;
        ctx.beginPath();
        ctx.moveTo(-4, -58 + collapseY);
        ctx.lineTo(-8, 14);
        ctx.lineTo(66, 2);
        ctx.closePath();
        ctx.fill();

        // 덕지덕지 덮어놓은 찢어진 방수포 조각
        ctx.fillStyle = cTarp;
        ctx.beginPath();
        ctx.moveTo(-18, -44 + collapseY);
        ctx.lineTo(28, -32 + collapseY);
        ctx.lineTo(38, -8 + collapseY * 0.5);
        ctx.lineTo(-28, -14 + collapseY * 0.5);
        ctx.closePath();
        ctx.fill();

        // 시멘트 벽돌(블록) 알박기 추 & 검정 쓰레기봉투 & 삐뚤어진 '내 자리임' 팻말!
        px(ctx, -46, 2, 10, 6, '#868e96');
        px(ctx, 36, 1, 10, 6, '#6c757d');
        px(ctx, 22, 6, 9, 8, '#181a1d');
        px(ctx, -32, -16, 2, 22, '#5c3c20');
        px(ctx, -40, -24, 18, 9, '#d9c5a0');
        px(ctx, -38, -21, 14, 2, '#c92a2a');
      } else {
        // --- 눈 아픈 형광 마젠타·라임 민폐족 텐트 + 블루투스 파티 스피커 & 맥주캔 난장판! ---
        const drawGarishTent = (ox, oy, mainL, mainR) => {
          ctx.fillStyle = ev.burning ? '#2e211b' : mainL;
          ctx.beginPath();
          ctx.moveTo(ox, oy - 54 + collapseY);
          ctx.lineTo(ox - 54, oy + 4);
          ctx.lineTo(ox, oy + 14);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = ev.burning ? '#1a1310' : mainR;
          ctx.beginPath();
          ctx.moveTo(ox, oy - 54 + collapseY);
          ctx.lineTo(ox, oy + 14);
          ctx.lineTo(ox + 54, oy + 4);
          ctx.closePath();
          ctx.fill();

          // 형광 라인
          ctx.strokeStyle = ev.burning ? '#ff6b1a' : '#a9e34b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox - 52, oy + 3);
          ctx.lineTo(ox, oy - 53 + collapseY);
          ctx.lineTo(ox + 52, oy + 3);
          ctx.stroke();
        };

        if (ev.mode === 'brawl') {
          drawGarishTent(-38, -6, '#ae3ec9', '#702482');
          drawGarishTent(38, -4, '#d9480f', '#8c2d09');
        } else {
          drawGarishTent(0, -4, '#c2255c', '#7a1538');
        }

        // 번쩍이는 네온 RGB 블루투스 대형 스피커 & 널브러진 빈 캔들!
        const rgb = Math.floor(time * 8) % 2 === 0 ? '#ff007f' : '#00f5d4';
        px(ctx, 16, 4, 9, 13, '#181a1d');
        px(ctx, 18, 6, 5, 4, rgb);
        px(ctx, 18, 11, 5, 4, rgb);
        // 널브러진 빈 캔
        px(ctx, -18, 12, 3, 4, '#ffd43b');
        px(ctx, 6, 15, 4, 3, '#ced4da');
        px(ctx, 29, 12, 3, 4, '#51cf66');

        if (!ev.burning && ev.mode === 'loud' && !window.NojiRenderer.zenMode) {
          const beat = Math.sin(time * 14) * 3;
          ctx.font = 'bold 14px sans-serif';
          ctx.fillStyle = '#ffec99';
          ctx.fillText('🎶', 26, -8 + beat);
          ctx.fillText('🔊', 42, -16 - beat);
        }
      }

      // 🔥 텐트 불지르기 화염 폭풍 렌더링!!
      if (ev.burning && !ev.burnedToAsh) {
        this._drawPixelFlame(ctx, -22, 4, 1.45, 'warm', time * 1.3);
        this._drawPixelFlame(ctx, 20, 2, 1.50, 'gold', time * 1.1 + 1);
        this._drawPixelFlame(ctx, 0, -14 + collapseY * 0.5, 1.85, 'warm', time * 1.4 + 2);
        this._drawPixelFlame(ctx, -10, -28 + collapseY, 1.35, 'warm', time + 3);
        this._drawPixelFlame(ctx, 12, -24 + collapseY, 1.30, 'gold', time + 4);
      }

      if (!window.NojiRenderer.zenMode) {
        const prof = window.NojiData.NUISANCE_PROFILES[ev.mode] || window.NojiData.NUISANCE_PROFILES.loud;
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = ev.burning ? '#ff922b' : '#ffa8a8';
        ctx.textAlign = 'center';
        ctx.fillText(
          ev.burning ? '🔥 불타오르는 중!!' : `${prof.badge} · [클릭/Space 참교육 · B 불지르기]`,
          0,
          -96
        );
      }

      ctx.restore();

      // --- 민폐족 캠퍼 캐릭터들 렌더링 (8방향 다각도 + 패싸움 먼지구름 + 말풍선!) ---
      if (ev.mode === 'brawl' && !ev.burning && ev.campers.length >= 2) {
        const mx = (ev.campers[0].x + ev.campers[1].x) * 0.5;
        const my = (ev.campers[0].y + ev.campers[1].y) * 0.5 - 32;
        ctx.save();
        ctx.translate(Math.round(mx), Math.round(my));
        const puffR = 16 + Math.sin(time * 18) * 5;
        ctx.fillStyle = 'rgba(225, 218, 205, 0.65)';
        ctx.beginPath();
        ctx.arc(-8, 0, puffR, 0, Math.PI * 2);
        ctx.arc(9, -4, puffR * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(Math.floor(time * 8) % 2 === 0 ? '💥' : '💢', 0, -8);
        ctx.restore();
      }

      (ev.campers || []).forEach((c) => {
        const isMove = Math.hypot(c.vx || 0, c.vy || 0) > 4 || c.state === 'brawl' || c.state === 'panic';
        const stride = isMove ? Math.sin(time * (c.state === 'panic' ? 18 : 11)) : 0;
        const oy = isMove ? -Math.round(Math.abs(stride) * 1.8) : 0;
        const { view, flipX } = this._resolveDir8(c.dir, c.facing || 1);

        ctx.save();
        ctx.translate(Math.round(c.x), Math.round(c.y));
        ctx.imageSmoothingEnabled = false;
        drawIsoCastShadow(ctx, 13, 5.5, 20);

        ctx.save();
        ctx.scale(flipX, 1);
        const lx = stride * 4.5;
        // 슬리퍼 & 트레이닝 바지
        px(ctx, -4 + lx * 0.6, -22 + oy, 4, 18, c.pants);
        px(ctx, 1 - lx * 0.6, -22 + oy, 4, 18, c.pants);
        px(ctx, -4 + lx * 0.6, -3 + oy, 6, 3, '#f8f9fa'); // 삼선 슬리퍼!
        px(ctx, 1 - lx * 0.6, -3 + oy, 6, 3, '#f8f9fa');
        // 화려한 형광/원색 민폐 점퍼
        px(ctx, -6, -42 + oy, 12, 20, '#181a1d');
        px(ctx, -5, -41 + oy, 10, 18, c.coat);
        if (view === 'S') {
          px(ctx, -2, -40 + oy, 4, 8, '#ffd43b'); // 금목걸이 디테일!
        }
        // 당황(panic) 시 두 팔 만세 허우적거림!
        if (c.state === 'panic') {
          const wave = Math.round(Math.sin(time * 22) * 2);
          px(ctx, -8, -52 + oy + wave, 3, 12, c.coat);
          px(ctx, 5, -52 + oy - wave, 3, 12, c.coat);
        } else {
          px(ctx, 2 + stride * 3, -39 + oy, 4, 12, c.coat);
        }
        // 머리 & 뒤로 돌려쓴 삐딱한 캡모자
        if (view === 'N' || view === 'NE') {
          px(ctx, -4, -51 + oy, 8, 9, '#212529');
        } else {
          px(ctx, -3, -50 + oy, 7, 8, '#d9a482');
          px(ctx, 1, -48 + oy, 2, 2, '#141618');
          if (view === 'S') px(ctx, -2, -48 + oy, 2, 2, '#141618');
        }
        px(ctx, -5, -53 + oy, 10, 3, '#212529');
        px(ctx, -7, -51 + oy, 4, 2, '#fcc419'); // 뒤로 쓴 모자 챙!
        ctx.restore();

        if (!window.NojiRenderer.zenMode) {
          ctx.font = 'bold 11.5px "Pretendard", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffc9c9';
          ctx.fillText(`💢 ${c.name}`, 0, -86);

          if (c.speech && (c.speechTimer > 0 || ev.burning)) {
            ctx.font = 'bold 11.5px "Pretendard", sans-serif';
            const tw = Math.min(240, c.speech.length * 11 + 18);
            ctx.fillStyle = 'rgba(15, 18, 22, 0.86)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2, -114, tw, 22, 8);
            ctx.fill();
            ctx.strokeStyle = ev.burning ? '#ff6b6b' : '#fcc419';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#fff9db';
            ctx.fillText(c.speech, 0, -99);
          }
        }
        ctx.restore();
      });
    }

    drawPoliceEvent(ctx, world, time) {
      const pol = world.policeEvent;
      if (!pol || !pol.active) return;

      const redPhase = Math.floor(time * 10) % 2 === 0;

      // 1) 대한민국 112 산악순찰차 (아이소메트릭 화이트·네이비·옐로우 폴리스 SUV + 적청 경광등!)
      ctx.save();
      ctx.translate(Math.round(pol.carX), Math.round(pol.carY));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 68, 24, 24);

      ctx.save();
      ctx.scale(pol.carX >= pol.targetX ? -1 : 1, 1);
      // 차체 하부 네이비 & 상부 화이트 투톤
      px(ctx, -34, -18, 68, 12, '#182b49');
      px(ctx, -32, -28, 62, 11, '#f8f9fa');
      px(ctx, -32, -19, 62, 3, '#fcc419'); // 경찰 노란 시인성 띠!
      px(ctx, -20, -40, 38, 13, '#f1f3f5');
      px(ctx, -16, -38, 13, 9, '#1e293b');
      px(ctx, 0, -38, 14, 9, '#1e293b');
      // 루프 적·청 경광등 바!!
      px(ctx, -7, -45, 7, 4, redPhase ? '#ff2b2b' : '#661111');
      px(ctx, 0, -45, 7, 4, redPhase ? '#112a66' : '#2b7bff');
      // 타이어
      px(ctx, -24, -9, 12, 10, '#141618');
      px(ctx, 14, -9, 12, 10, '#141618');
      px(ctx, -21, -6, 6, 4, '#adb5bd');
      px(ctx, 17, -6, 6, 4, '#adb5bd');
      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = redPhase ? '#ff8787' : '#74c0fc';
        ctx.textAlign = 'center';
        ctx.fillText('🚓 112 산악순찰대 출동!!', 0, -76);
      }
      ctx.restore();

      // 2) 출동한 제복 경찰관 (형광 조끼 + 정모 + 붉은 신호 경광봉!)
      const stride = pol.phase === 'arriving' ? Math.sin(time * 15) : 0;
      const oy = -Math.round(Math.abs(stride) * 1.6);
      const { view, flipX } = this._resolveDir8(pol.dir, pol.facing || 1);

      ctx.save();
      ctx.translate(Math.round(pol.officerX), Math.round(pol.officerY));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 12, 5, 20);

      ctx.save();
      ctx.scale(flipX, 1);
      px(ctx, -4 + stride * 4, -22 + oy, 4, 18, '#141e30');
      px(ctx, 1 - stride * 4, -22 + oy, 4, 18, '#1b2840');
      px(ctx, -4 + stride * 4, -4 + oy, 6, 4, '#101214');
      px(ctx, 1 - stride * 4, -4 + oy, 6, 4, '#101214');
      // 네이비 경찰 근무복 + 형광 옐로우 조끼
      px(ctx, -6, -42 + oy, 12, 20, '#182842');
      px(ctx, -5, -40 + oy, 10, 13, '#d8f527');
      px(ctx, -5, -34 + oy, 10, 2, '#dee2e6'); // 반사 띠
      if (view !== 'N' && view !== 'NE') {
        px(ctx, -3, -50 + oy, 7, 8, '#deb392');
        px(ctx, 1, -48 + oy, 2, 2, '#101214');
      } else {
        px(ctx, -3, -50 + oy, 7, 8, '#1c1e24');
      }
      // 경찰 정모 & 금장 흉장 + 붉은 신호 경광봉
      px(ctx, -5, -54 + oy, 10, 4, '#142138');
      px(ctx, 0, -54 + oy, 2, 2, '#ffd43b');
      px(ctx, 5, -39 + oy, 3, 4, '#deb392');
      px(ctx, 7, -49 + oy, 2, 11, redPhase ? '#ff3b30' : '#ff8787');
      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#a5d8ff';
        ctx.textAlign = 'center';
        ctx.fillText('👮 관할 파출소 경사', 0, -88);
      }
      ctx.restore();
    }

    // ========================================================================
    // 11. 관할 산악파출소 유치장 입감 & 조서 작성 시네마틱 씬 (#police-canvas 480x270)
    // ========================================================================
    drawPoliceStationScene(canvas, cause, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 480
      const H = canvas.height; // 270
      ctx.imageSmoothingEnabled = false;

      // 1) 파출소 실내 벽면 & 바닥 타일
      ctx.fillStyle = '#1b222c';
      ctx.fillRect(0, 0, W, 192);
      ctx.fillStyle = '#252d38';
      ctx.fillRect(0, 128, W, 64);
      ctx.fillStyle = '#161a20';
      ctx.fillRect(0, 192, W, 78);

      // 2) 뒷벽 반투명 방범창 너머로 번갈아 깜빡이는 순찰차 적·청 경광등 불빛!
      const redPulse = Math.sin(time * 7) > 0;
      ctx.fillStyle = redPulse ? 'rgba(255, 55, 55, 0.35)' : 'rgba(55, 130, 255, 0.35)';
      ctx.fillRect(268, 26, 92, 52);
      ctx.strokeStyle = '#343f4f';
      ctx.lineWidth = 3;
      ctx.strokeRect(268, 26, 92, 52);
      for (let wx = 286; wx < 355; wx += 18) {
        ctx.fillStyle = '#2b3442';
        ctx.fillRect(wx, 26, 3, 52);
      }

      // 파출소 벽시계 & 준법캠핑 표어 액자
      ctx.fillStyle = '#e9ecef';
      ctx.beginPath(); ctx.arc(412, 48, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#212529'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(412, 48); ctx.lineTo(412 + Math.cos(time) * 10, 48 + Math.sin(time) * 10);
      ctx.stroke();

      // 3) 좌측 유치장(보호실) 내부: 나무 벤치에 풀이 죽어 앉아 있는 주인공!
      ctx.fillStyle = '#12171f';
      ctx.fillRect(18, 24, 196, 174);
      // 벤치
      ctx.fillStyle = '#4a321f';
      ctx.fillRect(34, 156, 156, 12);
      ctx.fillRect(44, 168, 8, 26);
      ctx.fillRect(172, 168, 8, 26);

      // 유치장 안에 고개 숙이고 앉은 주인공 (어깨 축 처진 디테일)
      const sigh = Math.round(Math.sin(time * 2.2) * 1.5);
      px(ctx, 48, 72 + sigh, 14, 19, '#354659', 2);
      px(ctx, 51, 88, 5, 10, '#695a46', 2);
      px(ctx, 57, 88, 5, 10, '#4a3f31', 2);
      px(ctx, 50, 63 + sigh, 9, 9, '#cca082', 2);
      px(ctx, 49, 60 + sigh, 11, 4, '#161419', 2);

      // 철창 창살 (주인공 앞을 가로막는 묵직한 강철 창살!)
      for (let bx = 22; bx <= 212; bx += 19) {
        ctx.fillStyle = '#495057';
        ctx.fillRect(bx, 22, 5, 178);
        ctx.fillStyle = '#868e96';
        ctx.fillRect(bx, 22, 2, 178);
      }
      ctx.fillStyle = '#343a40';
      ctx.fillRect(18, 22, 200, 6);
      ctx.fillRect(18, 104, 200, 5);
      ctx.fillRect(18, 194, 200, 6);

      // 4) 우측 형사 조서 데스크 & 압수품 박스(도끼·파이어스틸!) & 제복 경찰관
      if (cause !== 'axe_npc') {
        // 철창 밖에서 억울하다고 손가락질하는 민폐 캠퍼(혹은 그을린 진상)!
        px(ctx, 122, 68, 11, 20, cause === 'arson_caught' ? '#343a40' : '#82c91e', 2);
        px(ctx, 124, 59, 8, 9, '#d9a482', 2);
        px(ctx, 123, 56, 9, 3, '#f8f9fa', 2); // 머리 붕대!
      }

      // 조서 책상 & 모니터 & [압수품] 투명 보관함
      ctx.fillStyle = '#5c432c';
      ctx.fillRect(256, 152, 196, 48);
      ctx.fillStyle = '#3d2b1c';
      ctx.fillRect(262, 162, 184, 38);

      // 모니터 화면
      ctx.fillStyle = '#212529';
      ctx.fillRect(348, 112, 46, 34);
      ctx.fillStyle = '#74c0fc';
      ctx.fillRect(352, 116, 38, 26);
      ctx.fillRect(367, 146, 8, 6);

      // 책상 위 [압수품: 도끼 / 파이어스틸] 박스!
      ctx.fillStyle = 'rgba(222, 226, 230, 0.25)';
      ctx.fillRect(272, 130, 48, 22);
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(272, 130, 48, 22);
      ctx.fillStyle = '#784c28';
      ctx.fillRect(280, 142, 26, 4); // 압수된 도끼 자루
      ctx.fillStyle = '#dee2e6';
      ctx.fillRect(302, 136, 9, 11); // 압수된 도끼날!

      // 조서를 타이핑하는 담당 경찰관
      px(ctx, 202, 58, 12, 18, '#182842', 2);
      px(ctx, 203, 60, 10, 11, '#d8f527', 2);
      px(ctx, 204, 49, 8, 9, '#deb392', 2);
      px(ctx, 202, 45, 11, 4, '#142138', 2);

      // 상단 파출소 명패
      ctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
      ctx.fillRect(248, 220, 214, 30);
      ctx.font = 'bold 12.5px "Pretendard", sans-serif';
      ctx.fillStyle = '#ffd43b';
      ctx.textAlign = 'center';
      ctx.fillText('📋 강원 산악파출소 · 피의자 진술조서 작성 중', 355, 240);
    }
  }

  window.NojiSprites = new NojiSpriteRenderer();
})();
