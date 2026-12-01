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
    // 1. 아이소메트릭 3D 명암 텐트·쉘터 7종 캐시 (제인아츠 제쿠M · 사바티컬 · 지팩스 · 아틀라스 등!)
    // ========================================================================
    _getTentCanvas(gearId, skinId, glowOn) {
      const key = `${gearId}_${skinId}_${glowOn ? 1 : 0}`;
      if (this.tentCache.has(key)) return this.tentCache.get(key);

      const skinObj = window.NojiData.TENT_SKINS.find((s) => s.id === skinId) || window.NojiData.TENT_SKINS[0];
      // Zpacks Duplex 기본 착용 시 반투명 올리브-큐벤 톤 자동 보정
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

      const cx = 88;
      const baseY = 104;

      if (gearId === 'zane_zeku_m') {
        // 제인아츠 제쿠 M (아이소메트릭 다면체 기하학 윙 패널!)
        fillTriIso(cx, 18, cx - 68, baseY - 10, cx - 28, baseY + 6, 0.36);  // 좌측 밝은 경사면
        fillTriIso(cx, 18, cx - 28, baseY + 6, cx + 24, baseY + 8, 0.05);   // 전면 익스텐션 프레임 면
        fillTriIso(cx, 18, cx + 24, baseY + 8, cx + 68, baseY - 8, -0.42);  // 우측 깊은 그림자 경사면
        // 전면 A형 익스텐션 개구부 & 따뜻한 내부 조명
        for (let y = 54; y <= baseY + 6; y++) {
          const t = (y - 54) / (baseY + 6 - 54);
          const hw = Math.round(t * 21);
          for (let x = cx - 2 - hw; x <= cx - 2 + hw; x++) {
            if (y > baseY) setDot(x, y, '#4a3d31');
            else setDot(x, y, glowOn ? (((x + y) & 1) ? '#f0b859' : '#c98832') : '#1c1917');
          }
          setDot(cx - 2 - hw, y, '#2b2824');
          setDot(cx - 2 + hw, y, '#2b2824');
        }
      } else if (gearId === 'sabbatical_mg') {
        // 사바티컬 모닝글로리 TC (돌출된 전면 터널 어닝 프론트 + 원폴 후면!)
        fillTriIso(cx + 4, 16, cx - 64, baseY - 12, cx - 30, baseY + 4, 0.32);
        fillTriIso(cx + 4, 16, cx + 32, baseY + 4, cx + 66, baseY - 10, -0.42);
        // 돌출 프론트 브릿지 폴 지붕
        fillTriIso(cx + 4, 16, cx - 36, 48, cx + 28, 50, 0.45);
        fillTriIso(cx - 36, 48, cx - 30, baseY + 4, cx + 28, 50, 0.08);
        fillTriIso(cx + 28, 50, cx - 30, baseY + 4, cx + 32, baseY + 4, -0.18);
        for (let y = 54; y <= baseY + 4; y++) {
          const hw = Math.round(((y - 54) / 54) * 20);
          for (let x = cx - 2 - hw; x <= cx - 2 + hw; x++) {
            setDot(x, y, glowOn ? (Math.hypot(x - cx, y - 82) < 14 ? '#ffe08c' : '#b87d32') : '#1f1b18');
          }
        }
        drawLine(cx - 36, 48, cx - 40, baseY + 5, '#1e1d1b');
        drawLine(cx + 28, 50, cx + 34, baseY + 5, '#1e1d1b');
      } else if (gearId === 'zpacks_duplex') {
        // 지팩스 듀플렉스 DCF (트레킹 폴 2개 지지 리지라인 + 반투명 큐벤 내부 투과광!)
        fillTriIso(cx - 18, 28, cx - 62, baseY - 6, cx - 8, baseY + 8, 0.38);
        fillTriIso(cx - 18, 28, cx + 22, 30, cx - 8, baseY + 8, 0.12);
        fillTriIso(cx + 22, 30, cx - 8, baseY + 8, cx + 58, baseY - 4, -0.32);
        // 카본 트레킹 폴 2개 노출 디테일
        drawLine(cx - 8, 34, cx - 8, baseY + 9, '#adb5bd');
        drawLine(cx + 22, 30, cx + 24, baseY - 2, '#6c757d');
        if (glowOn) {
          // 반투명 다이니마 원단 너머로 은은하게 번지는 내부 랜턴 빛!
          for (let y = 58; y <= 96; y++) {
            for (let x = cx - 24; x <= cx + 18; x++) {
              if (Math.hypot(x - cx + 2, y - 80) < 18 && ((x + y) & 1) === 0) {
                setDot(x, y, '#ffe599');
              }
            }
          }
        }
      } else if (gearId === 'tipi_tent') {
        // 사보타 하우 4 / 텐티피 지르콘 CP (중후한 원뿔 부시크래프트 티피 + 연통 홀잭!)
        fillTriIso(cx, 14, cx - 64, baseY - 8, cx - 22, baseY + 6, 0.34);
        fillTriIso(cx, 14, cx - 22, baseY + 6, cx + 20, baseY + 6, 0.02);
        fillTriIso(cx, 14, cx + 20, baseY + 6, cx + 64, baseY - 8, -0.45);
        g.fillStyle = '#1d1a17';
        g.fillRect(cx - 7, 13, 14, 6);
        // 화목난로 내열 연통 잭 패치
        g.fillStyle = '#38332e';
        g.fillRect(cx + 14, 44, 7, 7);
        for (let y = 52; y <= baseY + 5; y++) {
          const hw = Math.round(((y - 52) / 56) * 18);
          for (let x = cx - hw; x <= cx + hw; x++) {
            if (y > baseY) setDot(x, y, (x + y) % 3 === 0 ? '#7a2e22' : '#9c8567');
            else setDot(x, y, glowOn ? (Math.hypot(x - cx, y - 78) < 12 ? '#ffd97d' : '#a66b29') : '#1c1714');
          }
        }
      } else if (gearId === 'bell_tent') {
        // 노르디스크 아스가르드 12.6 (아이소메트릭 코튼 벨 루프 + 원통 측벽 + 반달 메쉬창)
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
        [-36, 36].forEach((ox) => {
          for (let wy = 84; wy <= 95; wy++) {
            const ww = Math.round(Math.sqrt(Math.max(0, 110 - (wy - 95) ** 2)));
            for (let wx = cx + ox - ww; wx <= cx + ox + ww; wx++) {
              setDot(wx, wy, glowOn ? (((wx + wy) & 1) ? '#ffd678' : '#b87f2e') : '#24201b');
            }
          }
        });
        for (let y = 52; y <= baseY + 4; y++) {
          const dw = Math.round(((y - 52) / 56) * 19);
          for (let x = cx - dw; x <= cx + dw; x++) {
            setDot(x, y, glowOn ? '#e6a84c' : '#261f19');
          }
          setDot(cx - dw, y, '#868e96');
          setDot(cx + dw, y, '#495057');
        }
      } else if (gearId === 'dome_shelter' || gearId === 'atlas_dome') {
        // 힐레베르그 아틀라스 밀스펙 (거대 지오데식 반구 입체 명암 + 외골격 DAC 슬리브)
        const radX = 72;
        const radY = 68;
        for (let y = baseY - radY; y <= baseY + 4; y++) {
          const dy = (baseY - y) / radY;
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, dy), 1.9) * 0.90)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const nx = (x - cx) / radX;
            const ny = -dy;
            // 좌상단 태양광 내적 명암!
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
        for (let y = 62; y <= baseY + 4; y++) {
          const t = (baseY + 4 - y) / 42;
          const dw = Math.round(18 * Math.sqrt(Math.max(0, 1 - t * t * 0.85)));
          for (let x = cx - dw; x <= cx + dw; x++) {
            setDot(x, y, glowOn ? (Math.abs(x - cx) < 8 ? '#ffe599' : '#bf8434') : '#1c1e21');
          }
        }
      } else {
        // 기본 힐레베르그 알락 2 (아이소메트릭 3D 곡면 셰이딩 + 3폴 슬리브)
        const radX = 56;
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
        for (let x = cx - 50; x <= cx + 50; x++) {
          const t = (x - cx) / 50;
          const py1 = Math.round(52 + t * t * 52);
          if (py1 <= baseY + 3) {
            setDot(x, py1, '#16181a');
            setDot(x, py1 + 1, '#2b2f33');
          }
        }
        for (let y = 68; y <= baseY + 4; y++) {
          const t = (y - 68) / 36;
          const dw = Math.round(5 + Math.sin(t * Math.PI * 0.7) * 15);
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 3) setDot(x, y, '#a65d24');
            else setDot(x, y, glowOn ? (((x + y) & 1) ? '#ffd678' : '#b87d32') : '#211d19');
          }
        }
        g.fillStyle = '#b02a21';
        g.fillRect(cx - 24, 82, 4, 2);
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
    // 2. 매니악 개라지 브랜드 & 실존 캠핑 장비 아이소메트릭 도트 렌더링
    // ========================================================================
    drawPlacedGear(ctx, world, g, infoOrTime, maybeTime) {
      let info = infoOrTime;
      let time = maybeTime;
      if (typeof infoOrTime === 'number' || !infoOrTime) {
        time = typeof infoOrTime === 'number' ? infoOrTime : 0;
        info = world.getGearInfo(g.gearId);
      }
      if (!info) return;

      const isNight = world.isNightTime();
      const sleepingHere = world.state.player.pose === 'sleep' && world.state.player.seatedUid === g.uid;
      const skinId = g.skinId || world.state.activeTentSkin || 'sand_tan';

      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));
      ctx.imageSmoothingEnabled = false;

      // 디아블로풍 45도 사선 장그림자
      drawIsoCastShadow(ctx, info.radius * 1.12, info.radius * 0.44, info.category === 'shelter' ? 36 : 14);

      if (info.category === 'shelter') {
        const bmp = this._getTentCanvas(info.id, skinId, isNight || sleepingHere);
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

      switch (info.id) {
        case 'low_chair': {
          // 헬리녹스 택티컬 체어원 (2:1 아이소메트릭 3/4 사선 뷰)
          px(ctx, -9, -2, 2, 6, '#384047');
          px(ctx, 6, -1, 2, 6, '#212529');
          px(ctx, -5, 0, 10, 1, '#38b6ff');
          px(ctx, -11, -19, 20, 16, '#1a1c1f');
          px(ctx, -10, -18, 12, 14, '#9c886b'); // 밝은 좌측면
          px(ctx, 2, -17, 6, 13, '#6e5f49');    // 그늘진 우측면
          px(ctx, -2, -17, 4, 1, '#38b6ff');
          break;
        }
        case 'kermit_chair': {
          // 커밋체어 월넛 + BGO/나탈 스트라이프 시트 (아이소메트릭 각도)
          px(ctx, -11, -22, 2, 26, '#3d2312');
          px(ctx, 8, -21, 2, 26, '#29170b');
          px(ctx, -10, -24, 19, 2, '#59341b');
          px(ctx, -13, -12, 4, 2, '#6e4223');
          px(ctx, 8, -11, 4, 2, '#4f2e18');
          px(ctx, -8, -20, 16, 9, '#9e8460');
          px(ctx, -4, -20, 4, 9, '#8c3123'); // 나탈 레트로 센터 스트라이프!
          px(ctx, -8, -9, 16, 5, '#786346');
          px(ctx, -11, -8, 2, 2, '#e6b845'); // 황동 브라켓 광택
          px(ctx, 8, -7, 2, 2, '#c2952d');
          break;
        }
        case 'snowpeak_low30': {
          px(ctx, -10, -3, 2, 8, '#868e96');
          px(ctx, 8, -2, 2, 8, '#495057');
          px(ctx, -10, -25, 20, 20, '#262420');
          px(ctx, -9, -24, 12, 17, '#4f4b3e');
          px(ctx, 3, -23, 6, 16, '#36332a');
          px(ctx, -13, -12, 4, 2, '#cfa86b'); // 대나무 암레스트
          px(ctx, 9, -11, 4, 2, '#9e7e4d');
          break;
        }
        case 'coleman_lay': {
          px(ctx, -10, -3, 2, 8, '#1f2224');
          px(ctx, 8, -2, 2, 8, '#141618');
          px(ctx, -11, -28, 22, 23, '#222b1e');
          px(ctx, -10, -27, 13, 6, '#495c40');
          px(ctx, -10, -20, 13, 13, '#3b4a34');
          px(ctx, 3, -26, 7, 19, '#293324');
          break;
        }
        case 'helinox_savannah': {
          const rock = Math.sin(time * 2.3) * 0.035;
          ctx.rotate(rock);
          px(ctx, -13, 3, 26, 2, '#adb5bd');
          px(ctx, -12, -29, 24, 24, '#16181c');
          px(ctx, -10, -28, 14, 6, '#3e4552');
          px(ctx, -10, -20, 14, 13, '#2b3038');
          px(ctx, 4, -27, 6, 20, '#1d2026');
          break;
        }
        case 'camping_cot':
        case 'hammock': {
          // 아이소메트릭 사선 야전침대 (헬리녹스 택티컬 코트원)
          [-20, 0, 18].forEach((lx) => px(ctx, lx, 0, 2, 5, '#181a1d'));
          ctx.fillStyle = '#6e5c42';
          ctx.beginPath();
          ctx.moveTo(-42, -6); ctx.lineTo(28, -14); ctx.lineTo(42, -4); ctx.lineTo(-28, 4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#292218';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          px(ctx, -23, -9, 9, 4, '#434f3a');
          break;
        }

        // --- 매니악 화로대 & 난로 4종 ---
        case 'solo_firepit': {
          // 피코그릴 398 + 아시모크래프트 부지깽이 + 참나무 그루터기
          px(ctx, 18, -6, 10, 9, '#3d2817');
          px(ctx, 18, -6, 5, 9, '#543821');
          px(ctx, 18, -8, 10, 2, '#bfa078');
          px(ctx, 22, -16, 2, 9, '#734a28');
          px(ctx, 20, -13, 5, 3, '#adb5bd');
          // 아시모크래프트 부지깽이
          px(ctx, -22, 4, 12, 1, '#495057');
          px(ctx, -25, 4, 4, 2, '#8c5832');

          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-18, 7); ctx.lineTo(13, -10);
          ctx.moveTo(18, 7); ctx.lineTo(-13, -10);
          ctx.stroke();
          px(ctx, -14, -7, 28, 4, '#868e96');
          px(ctx, -14, -8, 16, 2, '#ced4da');
          px(ctx, -11, -11, 22, 4, '#3d2616');
          if (g.lit) {
            px(ctx, -8, -8, 16, 2, '#ff4500');
            this._drawPixelFlame(ctx, 0, -18, Math.min(1.15, 0.55 + (g.fuel || 40) / 95), g.flameType || 'warm', time);
          }
          break;
        }
        case 'sanzoku_mouncol': {
          // 산조쿠마운틴 마운콜 오르테가 흑피철 화로 (밤에 바닥과 몸통에 오르테가 문양 발광!!)
          if (g.lit) {
            ctx.fillStyle = 'rgba(255, 130, 40, 0.25)';
            for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
              ctx.fillRect(Math.cos(a) * 28 - 3, 4 + Math.sin(a) * 12, 6, 3);
            }
          }
          // 스파이크 철제 다리 3개
          px(ctx, -13, -1, 2, 8, '#1a1918');
          px(ctx, 0, 1, 2, 8, '#1a1918');
          px(ctx, 12, -1, 2, 8, '#1a1918');
          // 묵직한 원통형 흑피철 바디
          px(ctx, -16, -15, 32, 15, '#1f1d1b');
          px(ctx, -15, -14, 16, 13, '#2e2b28');
          // 타공된 오르테가 기하학 문양 (불 켜지면 선명한 호박빛 투과!)
          const patCol = g.lit ? '#ff922b' : '#121110';
          [-10, -3, 4, 10].forEach((ox) => {
            px(ctx, ox, -10, 3, 1, patCol);
            px(ctx, ox + 1, -12, 1, 5, patCol);
          });
          if (g.lit) {
            this._drawPixelFlame(ctx, 0, -21, Math.min(1.25, 0.60 + (g.fuel || 50) / 90), g.flameType || 'warm', time);
          }
          break;
        }
        case 'hex_firepit': {
          // 솔로스토브 레인저 2.0 (브러쉬드 스텐 원통 + 상단 2차 연소 에어홀 링!)
          px(ctx, -14, -17, 28, 19, '#6c757d');
          px(ctx, -13, -16, 15, 17, '#ced4da');
          px(ctx, 2, -16, 11, 17, '#868e96');
          px(ctx, -14, -18, 28, 2, '#f1f3f5');
          for (let hx = -11; hx <= 10; hx += 4) {
            px(ctx, hx, -2, 2, 1, '#212529');
            px(ctx, hx, -15, 2, 1, g.lit ? '#ffd43b' : '#343a40');
          }
          if (g.lit) {
            this._drawPixelFlame(ctx, 0, -23, Math.min(1.3, 0.65 + (g.fuel || 50) / 90), g.flameType || 'warm', time);
          }
          break;
        }
        case 'wood_stove': {
          // 위너웰 노마드 뷰 M 화목난로
          px(ctx, -14, 0, 2, 6, '#6c757d');
          px(ctx, 12, 0, 2, 6, '#495057');
          px(ctx, -21, -18, 42, 2, '#adb5bd');
          px(ctx, -16, -21, 32, 21, '#343a40');
          px(ctx, -15, -20, 18, 19, '#5c646b');
          px(ctx, -12, -15, 16, 9, g.lit ? '#ff6b1a' : '#1b1e21');
          if (g.lit) {
            px(ctx, -9, -13, 10, 5, '#ffd43b');
            px(ctx, -6, -11, 4, 3, '#ffffff');
          }
          px(ctx, -9, -28, 7, 7, '#a85824'); // 구리 포트
          px(ctx, 7, -80, 4, 59, '#6c757d');
          px(ctx, 7, -80, 2, 59, '#ced4da');
          px(ctx, 6, -84, 6, 4, '#343a40');
          break;
        }

        case 'wood_table': {
          // 스노우피크 IGT 블랙 + 소토 ST-310 + 옆에 놓인 탄 컬러 YETI 툰드라 45 하드쿨러!
          px(ctx, -22, -6, 2, 11, '#212529');
          px(ctx, 14, -6, 2, 11, '#212529');
          px(ctx, -24, -15, 40, 7, '#1e2124'); // IGT 블랙 레일
          px(ctx, -22, -16, 24, 6, '#9e7c4f'); // 월넛/뱀부 유닛
          px(ctx, 3, -15, 11, 4, '#495057');   // 소토 ST-310 버너
          px(ctx, -12, -22, 4, 6, '#3b2b20');  // 코만단테 C40 그라인더!
          // 우측 YETI 툰드라 45 로토몰드 하드쿨러 (아이코닉 T-래치 고무 잠금쇠 디테일!)
          px(ctx, 19, -12, 18, 13, '#8c7658');
          px(ctx, 19, -13, 18, 4, '#cbb28c');
          px(ctx, 22, -9, 2, 4, '#1a1c1e'); // 예티 T-래치
          px(ctx, 32, -9, 2, 4, '#1a1c1e');
          px(ctx, 25, -7, 6, 2, '#f8f9fa'); // YETI 명판
          break;
        }
        case 'windscreen': {
          [-26, 0, 26].forEach((pxX) => px(ctx, pxX, -24, 2, 28, '#868e96'));
          ctx.fillStyle = '#384034';
          ctx.beginPath();
          ctx.moveTo(-39, 5); ctx.lineTo(-39, -30); ctx.lineTo(0, -36); ctx.lineTo(39, -30); ctx.lineTo(39, 5); ctx.lineTo(0, -1);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'miyabi_38': {
          // 38explore 미야비(38灯) + 제로레기 미니 삼각대
          ctx.strokeStyle = '#212529';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -8); ctx.lineTo(-6, 4);
          ctx.moveTo(0, -8); ctx.lineTo(6, 4);
          ctx.moveTo(0, -8); ctx.lineTo(0, 5);
          ctx.stroke();
          px(ctx, -3, -21, 6, 13, '#1c1e21');
          px(ctx, -2, -19, 4, 9, '#ffdf80');
          px(ctx, -1, -17, 2, 5, '#ffffff');
          break;
        }
        case 'brass_lantern': {
          // 산조쿠마운틴 쇼크(Shock) 사슴뿔 단조 행어 + 이와타덴키 크러쉬아이스 앰버 호롱!
          px(ctx, -4, -44, 2, 48, '#1d1e21');
          px(ctx, -10, -40, 6, 2, '#1d1e21'); // 보조 뿔 후크
          px(ctx, -4, -44, 12, 2, '#1d1e21');
          px(ctx, 6, -42, 1, 4, '#495057');
          // 보석처럼 다각 커팅된 크러쉬아이스 앰버 글로브!
          px(ctx, 3, -38, 7, 3, '#b8862d');
          px(ctx, 3, -35, 7, 9, '#f59f00');
          px(ctx, 4, -34, 5, 7, '#ffe066');
          px(ctx, 5, -32, 3, 3, '#ffffff');
          px(ctx, 3, -26, 7, 3, '#8c621f');
          break;
        }
        case 'petromax_hk500': {
          px(ctx, -7, -9, 14, 8, '#a67b21');
          px(ctx, -5, -8, 8, 6, '#e0b445');
          px(ctx, 4, -7, 2, 3, '#c92a2a');
          px(ctx, -5, -22, 10, 13, '#fff9db');
          px(ctx, -3, -20, 6, 9, '#ffffff');
          px(ctx, -12, -25, 24, 3, '#cfa034');
          px(ctx, -5, -31, 10, 5, '#8c6818');
          break;
        }
        case 'string_garland': {
          // 네루디자인 후타마타 황동 쌍호롱 + 에디슨 스트링 가랜드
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
            ctx.fillStyle = i % 2 === 0 ? '#ffe599' : '#f5b855';
            ctx.beginPath();
            ctx.arc(lx, ly + 1, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'telescope': {
          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -24); ctx.lineTo(-14, 8);
          ctx.moveTo(0, -24); ctx.lineTo(14, 8);
          ctx.moveTo(0, -24); ctx.lineTo(0, 10);
          ctx.stroke();
          ctx.save();
          ctx.translate(0, -26);
          ctx.rotate(-0.52);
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
          ctx.ellipse(0, 0, 14, 5, Math.sin(time * 2) * 0.35, 0, Math.PI * 2);
          ctx.stroke();
          px(ctx, -5, -5, 10, 10, '#2bb890');
          px(ctx, -3, -3, 6, 6, '#c3fae8');
          ctx.restore();
          break;
        }
        case 'rtx5090_rig': {
          px(ctx, -16, -8, 32, 8, '#181a1d');
          px(ctx, -14, -18, 28, 11, '#2b3035');
          px(ctx, -13, -17, 11, 9, '#121416');
          px(ctx, 2, -17, 11, 9, '#121416');
          const rgbCol = Math.floor(time * 4) % 2 === 0 ? '#74b816' : '#2bb890';
          px(ctx, -12, -19, 24, 2, rgbCol);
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

    // ========================================================================
    // 3. 디아블로풍 6등신 리얼 인체 비례 주인공 (~84px · 짙은 명암 & 사선 장그림자!)
    // ========================================================================
    drawProtagonist(ctx, world, time) {
      const pl = world.state.player;
      if (pl.inJeep) return;

      const isWalk = pl.pose === 'walk';
      const isSit = pl.pose === 'sit';
      const isChop = pl.pose === 'chop' || (world.axeSwingTimer && world.axeSwingTimer > 0);
      const isFish = pl.pose === 'fish';
      const hurtFlash = (world.hurtFlashTimer || 0) > 0 && Math.floor(time * 20) % 2 === 0;

      const stride = isWalk ? Math.sin(time * 9.8) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 9.8)) * 1.4 : 0;
      const breath = Math.sin(time * 2.2) > 0.2 ? 0 : 0.5;
      const nearWarm = world.hasLitFire() || world.isNightTime();

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));
      ctx.imageSmoothingEnabled = false;

      // 디아블로풍 길게 뻗는 사선 발밑 그림자
      drawIsoCastShadow(ctx, isSit ? 16 : 13, 5.5, 22);

      ctx.save();
      ctx.scale(pl.facing || 1, 1);
      if (hurtFlash) ctx.globalAlpha = 0.7;

      const oy = -Math.round(bob);
      // 디아블로풍 사실적 저채도·고명암비 아웃도어 팔레트 (두꺼운 만화 테두리 제거!)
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
        // 6등신 착석 포즈 (길고 사실적인 허벅지·무릎·종아리 비율)
        px(ctx, -6, -15, 11, 5, C.pantsShade);
        px(ctx, -5, -16, 11, 4, C.pantsMain);
        px(ctx, 4, -16, 5, 12, C.pantsMain);
        px(ctx, 4, -16, 2, 12, C.pantsHi);
        px(ctx, 6, -10, 3, 6, C.pantsShade);
        px(ctx, 4, -4, 9, 4, C.bootMain);
        px(ctx, 4, -1, 10, 2, C.bootSole);
        px(ctx, 7, -4, 2, 1, C.bootLace);

        // 슬림하고 탄탄한 상체 마운틴 재킷
        px(ctx, -7, -36 + breath, 13, 21, C.jacketAO);
        px(ctx, -6, -35 + breath, 11, 19, C.jacketMain);
        px(ctx, -6, -35 + breath, 4, 19, C.jacketShade);
        px(ctx, 0, -34 + breath, 4, 16, C.jacketHi);
        px(ctx, 4, -34 + breath, 1, 15, C.jacketRim);

        // 팔 & 티타늄 시에라 머그
        px(ctx, -1, -30 + breath, 9, 4, C.jacketHi);
        px(ctx, 7, -29 + breath, 3, 3, C.skinMid);
        px(ctx, 10, -31 + breath, 5, 6, '#adb5bd');
        px(ctx, 11, -30 + breath, 2, 4, '#dee2e6');
      } else {
        // --- 6등신 리얼 성인 보행/기립 해부학 (총 56유닛 = 84px, 머리 9유닛, 상체 21유닛, 다리 26유닛!) ---
        const lSwing = stride * 5.5;
        const rSwing = -stride * 5.5;
        const lLift = stride > 0.15 ? -2 : 0;
        const rLift = stride < -0.15 ? -2 : 0;

        // 사보타 부시크래프트 백팩 & 상단 매트 롤
        px(ctx, -10, -42 + oy + breath, 6, 17, C.packShade);
        px(ctx, -9, -41 + oy + breath, 4, 15, C.packMain);
        px(ctx, -10, -45 + oy + breath, 6, 3, '#6e5236');

        // 뒷다리 (허벅지 + 무릎 관절 음영 + 종아리 + 대너 부츠)
        px(ctx, -4 + lSwing * 0.6, -24 + oy, 5, 11, C.pantsAO);
        px(ctx, -4 + lSwing, -13 + oy + lLift, 5, 9, C.pantsShade);
        px(ctx, -4 + lSwing, -5 + oy + lLift, 8, 4, C.bootShade);
        px(ctx, -4 + lSwing, -1 + oy + lLift, 9, 2, C.bootSole);

        // 앞다리 (입체 주름 & 무릎 하이라이트 & 부츠 슈레이스)
        px(ctx, 0 + rSwing * 0.6, -24 + oy, 6, 11, C.pantsShade);
        px(ctx, 1 + rSwing * 0.6, -24 + oy, 4, 10, C.pantsMain);
        px(ctx, 2 + rSwing * 0.6, -17 + oy, 3, 3, C.pantsHi); // 무릎 입체감
        px(ctx, 0 + rSwing, -13 + oy + rLift, 5, 9, C.pantsMain);
        px(ctx, 1 + rSwing, -13 + oy + rLift, 2, 8, C.pantsHi);
        px(ctx, 0 + rSwing, -5 + oy + rLift, 8, 4, C.bootMain);
        px(ctx, 4 + rSwing, -5 + oy + rLift, 2, 2, C.bootLace);
        px(ctx, 0 + rSwing, -1 + oy + rLift, 9, 2, C.bootSole);

        // 뒷팔
        const bArm = -stride * 4;
        px(ctx, -6 + bArm, -42 + oy, 4, 14, C.jacketShade);
        px(ctx, -6 + bArm, -28 + oy, 3, 3, C.skinShadow);

        // 역삼각형 아이소메트릭 상체 재킷 (어깨 폭 14 -> 허리 11 자연스러운 실루엣 + 주름 명암)
        px(ctx, -7, -45 + oy + breath, 14, 10, C.jacketAO);
        px(ctx, -6, -36 + oy + breath, 12, 13, C.jacketAO);
        px(ctx, -6, -44 + oy + breath, 12, 20, C.jacketMain);
        px(ctx, -6, -44 + oy + breath, 4, 20, C.jacketShade); // 등쪽 깊은 음영
        px(ctx, -1, -43 + oy + breath, 5, 10, C.jacketHi);    // 가슴 상단 채광
        px(ctx, 5, -43 + oy + breath, 1, 18, C.jacketRim);    // 모닥불 림라이트
        // 배낭 숄더 하네스 스트랩 & 체스트 버클
        px(ctx, -3, -44 + oy + breath, 2, 13, C.packShade);
        px(ctx, 2, -39 + oy + breath, 1, 1, '#d4a84f');
        // 하이넥 스톰 칼라
        px(ctx, -5, -47 + oy + breath, 10, 3, C.jacketShade);
        px(ctx, -3, -47 + oy + breath, 6, 2, C.jacketHi);
      }

      // --- 6등신 사실적 소두(Small Realistic Head: 8x10 유닛) & 턱선/광대 명암 ---
      const hy = (isSit ? -38 : -47) + oy + breath;
      px(ctx, -2, hy - 1, 4, 3, C.skinShadow); // 목
      px(ctx, -4, hy - 10, 8, 9, C.skinShadow);
      px(ctx, -3, hy - 10, 7, 8, C.skinMid);
      px(ctx, 0, hy - 9, 4, 5, C.skinHi); // 이마·콧날 하이라이트
      // 깊이감 있는 눈매 (만화 왕눈이 탈피 -> 디아블로풍 절제된 리얼 눈매)
      px(ctx, 1, hy - 7, 3, 1, C.hairDark);
      px(ctx, 2, hy - 6, 2, 2, C.ao);
      px(ctx, 2, hy - 6, 1, 1, '#e9ecef');
      // 단정하고 입체적인 헤어 실루엣
      px(ctx, -5, hy - 12, 10, 4, C.hairDark);
      px(ctx, -5, hy - 9, 3, 6, C.hairDark);
      px(ctx, -3, hy - 13, 7, 2, C.hairMid);
      px(ctx, 0, hy - 12, 4, 2, C.hairHi);

      // 앞팔 & 도구 액션
      if (world.guitarTimer && world.guitarTimer > 0) {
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
          ctx.translate(2, (-40 + oy) * P);
          ctx.rotate(ang);
          px(ctx, 0, -2, 8, 4, C.jacketHi);
          px(ctx, 7, -2, 3, 3, C.skinHi);
          // 오노 케즈루 다각형 우드 핸들 & 단조 도끼날
          px(ctx, 8, -15, 2, 19, '#784c28');
          px(ctx, 9, -16, 7, 6, isGold ? '#d49b1a' : '#2b3035');
          px(ctx, 15, -17, 2, 8, isGold ? '#fff3bf' : '#dee2e6');
          ctx.restore();
        } else if (isFish) {
          px(ctx, 0, -39 + oy, 8, 4, C.jacketHi);
          px(ctx, 7, -38 + oy, 3, 3, C.skinHi);
          ctx.strokeStyle = '#b5895a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(11, (-37 + oy) * P);
          ctx.lineTo(20, (-42 + oy) * P);
          ctx.stroke();
          ctx.strokeStyle = '#495057';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(20, (-42 + oy) * P);
          ctx.quadraticCurveTo(36, (-58 + oy) * P, 50, -84);
          ctx.stroke();
        } else if (pl.flashlightOn && (pl.flashlightBattery || 0) > 0) {
          px(ctx, -1, -39 + oy, 9, 4, C.jacketHi);
          px(ctx, 7, -39 + oy, 3, 3, C.skinHi);
          px(ctx, 9, -39 + oy, 7, 3, '#181a1d');
          px(ctx, 15, -40 + oy, 2, 5, '#fff3bf');
        } else {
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

      ctx.restore();
    }

    // ========================================================================
    // 4. 6등신 리얼 인체 비례 히로인 「한서연」 & 「아이 하늘이」 (디아블로풍 명암 도트)
    // ========================================================================
    drawSeoyeon(ctx, world, entity, time) {
      if (!entity || world.state.player.inJeep) return;
      const isWalk = Math.hypot(entity.vx || 0, entity.vy || 0) > 4;
      const isSit = entity.pose === 'sit';
      const stride = isWalk ? Math.sin(time * 9.6) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 9.6)) * 1.2 : 0;
      const oy = -Math.round(bob);
      const fam = world.state.family || {};

      ctx.save();
      ctx.translate(Math.round(entity.x), Math.round(entity.y));
      ctx.imageSmoothingEnabled = false;

      drawIsoCastShadow(ctx, 12, 5, 20);

      ctx.save();
      ctx.scale(entity.facing || -1, 1);

      if (isSit) {
        px(ctx, -5, -15, 10, 5, '#414d36');
        px(ctx, 3, -15, 4, 11, '#262a2e');
        px(ctx, 4, -4, 7, 4, '#543622');
        px(ctx, -6, -34, 11, 19, '#8c6220');
        px(ctx, -5, -33, 9, 17, '#ba8530');
        px(ctx, -5, -33, 9, 5, '#dfd6c5');
        px(ctx, 0, -28, 7, 3, '#cfa046');
        px(ctx, 8, -29, 5, 4, '#ced4da');
      } else {
        const lx = stride * 4.5;
        // 슬림한 레깅스 각선미 & 트레킹 부츠
        px(ctx, -3 + lx, -21 + oy, 3, 17, '#1f2326');
        px(ctx, 1 - lx, -21 + oy, 3, 17, '#2b3036');
        px(ctx, -3 + lx, -4 + oy, 7, 4, '#4f3320');
        px(ctx, 1 - lx, -4 + oy, 7, 4, '#5e3d27');
        // 롱 아웃도어 랩스커트
        px(ctx, -6, -25 + oy, 11, 9, '#3e4a34');
        px(ctx, -5, -25 + oy, 8, 8, '#536346');

        // 머스타드 & 샌드 투톤 파카 + 라이카 M 필름카메라
        px(ctx, -6, -42 + oy, 12, 18, '#734f17');
        px(ctx, -5, -41 + oy, 10, 16, '#b8832c');
        px(ctx, -5, -41 + oy, 10, 5, '#ded5c3');
        px(ctx, -5, -41 + oy, 3, 16, '#875e1c');
        // 가죽 스트랩 & 실버 라이카 바디
        px(ctx, -2, -40 + oy, 1, 9, '#362316');
        px(ctx, -1, -32 + oy, 6, 4, '#1a1c1e');
        px(ctx, -1, -32 + oy, 6, 1, '#ced4da');
        px(ctx, 2, -31 + oy, 2, 2, '#adb5bd');
        // 팔
        px(ctx, 0, -38 + oy, 4, 12, '#cfa046');
        px(ctx, 1, -26 + oy, 2, 3, '#e0b899');
      }

      // 6등신 단아한 얼굴 & 포니테일
      const hy = (isSit ? -35 : -43) + oy;
      px(ctx, -2, hy - 1, 3, 2, '#b88e70');
      px(ctx, -3, hy - 9, 7, 8, '#e3ba9b');
      px(ctx, 0, hy - 8, 4, 6, '#f2cdb0');
      px(ctx, 1, hy - 6, 2, 2, '#18151c');
      px(ctx, 1, hy - 6, 1, 1, '#ffffff');
      const sway = Math.round(Math.sin(time * 4.5) * 1);
      px(ctx, -4, hy - 11, 9, 4, '#362117');
      px(ctx, -2, hy - 12, 6, 2, '#523324');
      px(ctx, -7, hy - 9 + sway, 3, 7, '#42291d');
      px(ctx, -5, hy - 9, 1, 2, '#b83939');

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

      ctx.save();
      ctx.translate(Math.round(child.x), Math.round(child.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 9, 4, 14);

      ctx.save();
      ctx.scale(child.facing || 1, 1);
      const sx = stride * 3;
      px(ctx, -3 + sx, -13 + oy, 3, 10, '#343a40');
      px(ctx, 1 - sx, -13 + oy, 3, 10, '#495057');
      px(ctx, -3 + sx, -3 + oy, 5, 3, '#5c3a21');
      px(ctx, 1 - sx, -3 + oy, 5, 3, '#5c3a21');
      px(ctx, -7, -25 + oy, 4, 9, '#2b4470');
      px(ctx, -4, -27 + oy, 9, 14, '#9e2a2b');
      px(ctx, -3, -26 + oy, 7, 12, '#bf393b');
      px(ctx, -3, -34 + oy, 6, 7, '#ebbfa0');
      px(ctx, 1, -31 + oy, 1, 2, '#18151c');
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
    // 5. 엔드컨텐츠 #3: 2:1 아이소메트릭 오프로드 차량 4종 (지프 XJ · 폭스바겐 T1 · 디펜더 110 · 유니모그 U5023!)
    // ========================================================================
    _getVehicleCanvas(vehId, inVehicle) {
      const key = `${vehId}_${inVehicle ? 1 : 0}`;
      if (this.vehicleCache.has(key)) return this.vehicleCache.get(key);

      const isUnimog = vehId === 'unimog_u5023';
      const W = isUnimog ? 236 : 196;
      const H = isUnimog ? 148 : 114;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const poly = (pts, col, strokeCol) => {
        g.fillStyle = col;
        g.beginPath();
        pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
        g.closePath();
        g.fill();
        if (strokeCol) {
          g.strokeStyle = strokeCol;
          g.lineWidth = 1;
          g.stroke();
        }
      };

      const drawIsoWheel = (wx, wy, r) => {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const d = Math.hypot(dx * 1.08, dy);
            if (d <= r) {
              if (d > r - 2.6) {
                const lug = Math.sin(Math.atan2(dy, dx) * 14) > -0.25;
                if (lug || d < r - 1.2) {
                  g.fillStyle = '#121316';
                  g.fillRect(wx + dx, wy + dy, 1, 1);
                }
              } else if (d > r * 0.48) {
                g.fillStyle = d > r * 0.72 ? '#1f2126' : '#2c2f36';
                g.fillRect(wx + dx, wy + dy, 1, 1);
              } else {
                g.fillStyle = d < 2.5 ? '#181a1d' : '#7a828a';
                g.fillRect(wx + dx, wy + dy, 1, 1);
              }
            }
          }
        }
      };

      const winCol = inVehicle ? '#f0b859' : '#1d2633';
      const winHi = inVehicle ? '#ffe8a3' : '#35465c';

      if (isUnimog) {
        // --- 메르세데스-벤츠 유니모그 U5023 극지 원정 모터홈 (2:1 아이소메트릭 거대 3D 투영!) ---
        // 1) 후방 아머드 익스페디션 거주 쉘 (Habitation Box) - 상판 / 좌측면(밝음) / 전면·우측(어두움)
        poly([[32, 26], [134, 8], [174, 24], [72, 42]], '#8c9499', '#1c1f22'); // 루프 상판 + 태양광 패널
        poly([[52, 25], [122, 13], [142, 21], [72, 33]], '#1e2938');            // 루프 솔라셀 어레이!
        poly([[32, 26], [72, 42], [72, 98], [32, 82]], '#4d5459', '#181a1d');   // 후면 장갑벽 + 스페어타이어
        poly([[72, 42], [174, 24], [174, 82], [72, 98]], '#687075', '#181a1d'); // 주 측면 쉘 바디!
        // 거주 쉘 듀얼 아틱 윈도우 2개 (차박 중 따뜻한 호박색 불빛!)
        poly([[86, 50], [116, 45], [116, 64], [86, 69]], winCol, '#16181a');
        poly([[128, 42], [156, 37], [156, 56], [128, 61]], winCol, '#16181a');
        poly([[88, 52], [95, 51], [95, 65], [88, 66]], winHi);
        // 측면 출입문 & 전동 스텝 사다리 & 수납 스토리지 해치
        poly([[104, 68], [122, 65], [122, 90], [104, 93]], '#52595e', '#1c1f22');

        // 2) 전방 유니모그 U5023 고기동 캡 & 하이 스노클 & 스틸 불바 윈치!
        poly([[166, 38], [198, 32], [218, 46], [186, 52]], '#454c52', '#16181a'); // 캡 루프
        poly([[166, 38], [186, 52], [186, 86], [166, 82]], '#383e42', '#16181a'); // 캡 도어
        poly([[186, 52], [224, 58], [224, 84], [186, 86]], '#2b3034', '#141618'); // 각진 보닛 & 전면 그릴!
        poly([[170, 44], [184, 53], [184, 67], [170, 62]], winCol, '#141618');    // 운전석 창
        poly([[186, 42], [212, 48], [218, 58], [186, 54]], winCol, '#141618');    // 전면 방탄 윈드실드!
        // 벤츠 삼각별 크롬 엠블럼 & 프로젝션 헤드램프 & 흡기 스노클
        g.fillStyle = '#dee2e6';
        g.fillRect(206, 68, 4, 4);
        g.fillStyle = '#fff3bf';
        g.fillRect(190, 72, 6, 4);
        g.fillRect(216, 70, 5, 4);
        g.fillStyle = '#181a1d';
        g.fillRect(168, 22, 3, 28); // 우뚝 솟은 도강용 스노클!

        // 3) 하부 포털 액슬 섀시 & 초대형 46인치 미쉐린 XZL 머드 타이어!
        poly([[42, 84], [222, 78], [222, 92], [42, 98]], '#16181b');
        drawIsoWheel(78, 98, 21);
        drawIsoWheel(184, 92, 21);
        drawIsoWheel(38, 62, 14); // 후면 거치 스페어 타이어
      } else if (vehId === 'vw_t1') {
        // --- 1967 폭스바겐 T1 웨스트팔리아 클래식 캠퍼밴 (아이보리 & 세이지그린 투톤 아이소메트릭!) ---
        // 팝업 웨스트팔리아 캔버스 루프 텐트
        poly([[52, 22], [118, 12], [142, 24], [76, 32]], '#f2ead8', '#2b2620');
        poly([[56, 30], [134, 22], [136, 34], [54, 40]], '#bfa982', '#3d3529');
        // 상단 크림 아이보리 캐빈
        poly([[36, 40], [134, 28], [168, 42], [72, 54]], '#ede6d6', '#262420');
        poly([[36, 40], [72, 54], [72, 72], [36, 62]], '#cfc6b4', '#262420');
        poly([[72, 54], [168, 42], [170, 62], [72, 72]], '#e3dccb', '#262420');
        // 하단 세이지 그린 클래식 바디 & 전면 V자 라인!
        poly([[36, 62], [72, 72], [72, 92], [36, 80]], '#3f594a', '#1b2620');
        poly([[72, 72], [146, 62], [146, 84], [72, 92]], '#527360', '#1b2620');
        poly([[146, 46], [172, 44], [174, 80], [146, 84]], '#466352', '#1b2620');
        // 스플릿 사파리 윈드실드 & 측면 루버 창문들
        poly([[78, 56], [102, 53], [102, 66], [78, 69]], winCol, '#262420');
        poly([[108, 52], [136, 49], [136, 62], [108, 65]], winCol, '#262420');
        poly([[148, 48], [168, 46], [168, 58], [148, 60]], winCol, '#262420');
        // 원형 크롬 헤드라이트 2개 & 폭스바겐 전면 엠블럼!
        g.fillStyle = '#fff3bf';
        g.fillRect(150, 68, 5, 5);
        g.fillRect(166, 66, 5, 5);
        g.fillStyle = '#dee2e6';
        g.fillRect(159, 60, 4, 4);
        drawIsoWheel(68, 88, 14);
        drawIsoWheel(136, 82, 14);
      } else if (vehId === 'defender_110') {
        // --- 랜드로버 디펜더 110 카멜트로피 사파리 오버랜더 (2:1 아이소메트릭!) ---
        // 카멜트로피 풀 스틸 루프랙 & 4연장 랠리 서치라이트
        poly([[38, 26], [128, 16], [154, 26], [64, 36]], '#1c1e21', '#101214');
        for (let lx = 132; lx <= 150; lx += 6) {
          g.fillStyle = '#ffe066';
          g.fillRect(lx, 22, 4, 4);
        }
        // 사파리 샌드 알루미늄 각진 캐빈
        poly([[36, 34], [128, 22], [156, 34], [64, 46]], '#ccb27e', '#242018');
        poly([[36, 34], [64, 46], [64, 88], [36, 76]], '#8f7b54', '#1f1b14');
        poly([[64, 46], [142, 36], [142, 82], [64, 88]], '#b89e6c', '#1f1b14');
        // 블랙 체크플레이트 보닛 & 전면 디펜더 그릴
        poly([[142, 52], [178, 56], [178, 78], [142, 82]], '#9e875b', '#1f1b14');
        poly([[138, 48], [162, 44], [178, 56], [142, 54]], '#26282b', '#141618');
        // 알파인 루프라이트 창 & 측면 유리창 + 스노클
        poly([[70, 50], [98, 46], [98, 60], [70, 64]], winCol, '#1c1e21');
        poly([[104, 45], [132, 42], [132, 56], [104, 59]], winCol, '#1c1e21');
        poly([[134, 36], [154, 34], [160, 48], [138, 50]], winCol, '#1c1e21');
        g.fillStyle = '#181a1d';
        g.fillRect(137, 22, 3, 28); // 도강 스노클
        g.fillStyle = '#fff3bf';
        g.fillRect(150, 64, 5, 5);
        g.fillRect(170, 62, 5, 5);
        drawIsoWheel(66, 86, 16);
        drawIsoWheel(146, 80, 16);
      } else {
        // --- 기본 1996 지프 체로키 XJ 올리브 오프로더 (2:1 아이소메트릭 3D 투영!) ---
        // 루프랙 바스켓 + 펠리칸 박스 + 레드 제리캔
        poly([[44, 28], [116, 20], [138, 29], [66, 38]], '#1c1e22', '#101214');
        poly([[54, 20], [84, 17], [92, 22], [62, 26]], '#3d4736', '#181c16');
        poly([[96, 19], [110, 18], [114, 23], [100, 25]], '#9e2e22', '#1c1414');

        // XJ 캐빈 루프 & 측면/전면 유리창
        poly([[38, 36], [118, 26], [144, 37], [64, 47]], '#5c6e52', '#1a1f18');
        poly([[68, 49], [94, 46], [94, 60], [68, 63]], winCol, '#181a1d');
        poly([[98, 45], [124, 42], [124, 56], [98, 59]], winCol, '#181a1d');
        poly([[124, 38], [144, 37], [152, 52], [128, 55]], winCol, '#181a1d');

        // 올리브 메탈릭 바디 측면 + 보닛 + 7슬롯 전면 그릴!
        poly([[34, 44], [64, 47], [64, 86], [34, 76]], '#364230', '#161a14');
        poly([[64, 62], [136, 54], [136, 82], [64, 88]], '#495940', '#161a14');
        poly([[128, 54], [152, 52], [178, 60], [152, 64]], '#586b4e', '#161a14'); // 보닛 상판
        poly([[136, 62], [152, 64], [152, 82], [136, 82]], '#495940');
        poly([[152, 64], [178, 60], [178, 76], [152, 80]], '#222629', '#121416'); // 7슬롯 그릴 & 프론트 범퍼!
        for (let gx = 157; gx <= 171; gx += 2) {
          g.fillStyle = '#111315';
          g.fillRect(gx, 64, 1, 8);
        }
        g.fillStyle = '#fff3bf';
        g.fillRect(153, 66, 4, 4);
        g.fillRect(173, 63, 4, 4);
        g.fillStyle = '#e03131';
        g.fillRect(35, 58, 3, 8);

        drawIsoWheel(64, 86, 15);
        drawIsoWheel(140, 80, 15);
      }

      this.vehicleCache.set(key, c);
      return c;
    }

    drawJeepXJ(ctx, world, time) {
      const jeep = world.jeep;
      if (!jeep) return;
      const inJeep = Boolean(world.state.player.inJeep);
      const bearAlert = world.threat && world.threat.type === 'bear';
      const vehId = world.state.activeVehicle || 'jeep_xj';
      const vehInfo = window.NojiData.VEHICLES.find((v) => v.id === vehId) || window.NojiData.VEHICLES[0];

      ctx.save();
      ctx.translate(Math.round(jeep.x), Math.round(jeep.y));
      ctx.imageSmoothingEnabled = false;

      const isUnimog = vehId === 'unimog_u5023';
      drawIsoCastShadow(ctx, isUnimog ? 128 : 98, isUnimog ? 38 : 28, isUnimog ? 46 : 32);

      if (bearAlert && !inJeep) {
        const pulse = 0.5 + Math.sin(time * 8) * 0.35;
        ctx.strokeStyle = `rgba(255, 196, 70, ${pulse})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(0, 8, (isUnimog ? 136 : 108) + Math.sin(time * 8) * 5, 34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const bmp = this._getVehicleCanvas(vehId, inJeep);
      const scale = P;
      const dw = Math.round(bmp.width * scale);
      const dh = Math.round(bmp.height * scale);
      ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 36), dw, dh);

      const og = world.state.ownedGear || {};
      if (og.jeep_awning) {
        ctx.save();
        ctx.fillStyle = 'rgba(128, 114, 88, 0.86)';
        ctx.beginPath();
        ctx.moveTo(-64, -56); ctx.lineTo(44, -68); ctx.lineTo(72, -26); ctx.lineTo(-42, -14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#24201a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        px(ctx, -28, -10, 1.5, 26, '#1a1c1e');
        px(ctx, 44, -18, 1.5, 28, '#1a1c1e');
        ctx.restore();
      }

      if (!window.NojiRenderer.zenMode) {
        const labelY = isUnimog ? -156 : -116;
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
        ctx.restore();
        this.drawSeoyeon(ctx, world, { x: npc.x - 42, y: npc.y + 5, facing: 1, pose: 'sit', vx: 0, vy: 0 }, time);
        return;
      }

      ctx.save();
      ctx.translate(-42, 4);
      px(ctx, -5, -13, 10, 6, '#343a40');
      px(ctx, 3, -6, 7, 4, '#2e2016');
      px(ctx, -6, -32, 11, 19, info.coatColor);
      px(ctx, -2, -30, 6, 11, info.coatLight);
      px(ctx, -3, -41, 7, 8, '#d4a988');
      px(ctx, -4, -44, 9, 3, info.hatColor);
      ctx.restore();

      const d = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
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

      ctx.save();
      ctx.translate(Math.round(dog.x), Math.round(dog.y));
      ctx.imageSmoothingEnabled = false;
      drawIsoCastShadow(ctx, 11, 4.5, 8);

      ctx.save();
      ctx.scale(dog.facing || 1, 1);
      if (isSleep) {
        px(ctx, -8, -7, 16, 8, '#9e642b');
        px(ctx, -6, -8, 11, 5, '#b87838');
      } else {
        const oy = -Math.round(hop);
        const st = isWalk ? Math.round(Math.sin(time * 13) * 2.5) : 0;
        px(ctx, -10, -14 + oy, 4, 5, '#9e642b');
        px(ctx, -6 + st, -6 + oy, 2, 6, '#875320');
        px(ctx, 5 - st, -6 + oy, 2, 6, '#875320');
        px(ctx, -7, -13 + oy, 15, 8, '#b87838');
        px(ctx, 3, -11 + oy, 5, 5, '#dfd3c0');
        if (!isStray) px(ctx, 2, -13 + oy, 4, 2, '#a82828');
        px(ctx, 4, -19 + oy, 8, 7, '#b87838');
        px(ctx, 4, -22 + oy, 2, 3, '#875320');
        px(ctx, 8, -22 + oy, 2, 3, '#875320');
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
  }

  window.NojiSprites = new NojiSpriteRenderer();
})();
