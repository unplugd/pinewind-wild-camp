// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - High-Definition Fine Pixel-Art Renderer
// 1.5px 세밀 도트 그리드 · 캐릭터 0.75배 정밀 스케일 · 실존 캠핑 장비 & 자연 고디테일 도트
// ============================================================================
(function () {
  'use strict';

  const P = 1.5; // 세밀하고 촘촘한 마이크로 도트 단위 (기존 3px 대비 면적 1/4 세밀화!)

  function px(ctx, x, y, w, h, color, p = P) {
    ctx.fillStyle = color;
    ctx.fillRect(x * p, y * p, w * p, h * p);
  }

  function hash2d(x, y) {
    let n = Math.imul((x | 0) * 374761393 + (y | 0) * 668265263, 1274126177);
    n = n ^ (n >>> 13);
    return (n >>> 0) / 4294967296;
  }

  // 4x4 Bayer 디더링 매트릭스 (도트 그라데이션 & 패브릭/수피 질감 표현용)
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  function bayer(x, y) {
    return BAYER4[((y | 0) & 3)][((x | 0) & 3)] / 16;
  }

  class NojiSpriteRenderer {
    constructor() {
      this.tentCache = new Map();
      this.treeCache = new Map();
      this.rockCache = new Map();
      this.jeepCache = new Map();
    }

    // ========================================================================
    // 텐트 스킨 세밀 도트 패브릭 샘플러 (우드랜드 카모, 멀티캠, 나바호, 설상카모, 별자리)
    // ========================================================================
    _sampleSkinColor(skin, gx, gy, shadeLevel) {
      const pat = skin.pattern || 'solid';
      const d = bayer(gx, gy) - 0.5;
      let col = skin.base;

      if (pat === 'camo') {
        const v = Math.sin(gx * 0.19 + gy * 0.13) + Math.cos(gx * 0.11 - gy * 0.23) * 0.85 + d * 0.22;
        if (v > 0.72) col = skin.light;
        else if (v > 0.04) col = skin.base;
        else if (v > -0.64) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'multicam') {
        const v = Math.sin(gx * 0.26 + Math.sin(gy * 0.21) * 1.5) + Math.cos(gy * 0.16) + d * 0.25;
        if (v > 0.82) col = skin.light;
        else if (v > -0.08) col = skin.base;
        else if (v > -0.78) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'snow_camo') {
        const v = Math.sin(gx * 0.18 - gy * 0.16) + Math.cos(gx * 0.13 + gy * 0.21) + d * 0.2;
        if (v > 0.48) col = skin.light;
        else if (v > -0.45) col = skin.base;
        else if (v > -1.05) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'navajo') {
        const band = ((gy % 24) + 24) % 24;
        if (band === 8 || band === 16) {
          return skin.accent;
        }
        if (band === 9 || band === 15) {
          return (gx % 4 < 2) ? skin.light : skin.accent;
        }
        if (band >= 10 && band <= 14) {
          const dx = Math.abs((((gx % 14) + 14) % 14) - 7);
          const dy = Math.abs(band - 12);
          if (dx + dy <= 2) return skin.accent2 || '#2e6b78';
          if (dx + dy === 3) return '#fff3d6';
          return skin.accent;
        }
        if (shadeLevel < -0.35) return d < -0.1 ? '#7d5f41' : skin.shade;
        if (shadeLevel > 0.35) return d > 0.1 ? '#e8d2b0' : skin.light;
        return skin.base;
      } else if (pat === 'starlight') {
        const h = hash2d(gx, gy);
        if (h > 0.984) return '#ffffff';
        if (h > 0.968) return skin.accent;
        if (shadeLevel < -0.3) return skin.shade;
        if (shadeLevel > 0.3) return skin.light;
        return d > 0.28 ? skin.light : skin.base;
      } else if (pat === 'galactic') {
        const h = hash2d(gx, gy);
        if (h > 0.982) return '#ffffff';
        const wave = Math.sin(gx * 0.16 + gy * 0.12) + Math.cos(gx * 0.09 - gy * 0.19);
        if (wave + d * 0.5 > 0.72) return skin.light; // 민트 오로라
        if (wave + d * 0.5 < -0.78) return skin.accent; // 바이올렛 홀로그램
        return shadeLevel < -0.25 ? skin.shade : skin.base;
      }

      // 기본 솔리드 원단도 립스탑 직조 결 & 명암 디더링 반영
      if (shadeLevel < -0.42) return skin.shade;
      if (shadeLevel < -0.15) return d < 0 ? skin.shade : col;
      if (shadeLevel > 0.42) return skin.light;
      if (shadeLevel > 0.15) return d > 0 ? skin.light : col;
      return col;
    }

    // ========================================================================
    // 1. 실존 명품 텐트 4종 × 7종 스킨 초정밀 도트 캐시 (168x114 텍셀 · P=1.5)
    // ========================================================================
    _getTentCanvas(gearId, skinId, glowOn) {
      const key = `${gearId}_${skinId}_${glowOn ? 1 : 0}`;
      if (this.tentCache.has(key)) return this.tentCache.get(key);

      const skin = window.NojiData.TENT_SKINS.find((s) => s.id === skinId) || window.NojiData.TENT_SKINS[0];
      const W = 168;
      const H = 114;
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

      const cx = 84;
      const baseY = 102;

      if (gearId === 'tipi_tent') {
        // 텐티피 지르콘 9 CP (8폭 원뿔 재봉선 + 상단 벤틸레이션 카울 + 우드 폴 크라운 + 이너 러그)
        const topY = 16;
        const halfBase = 64;
        for (let y = topY; y <= baseY; y++) {
          const t = (y - topY) / (baseY - topY);
          const scallop = Math.sin(t * Math.PI) * 1.2;
          const hw = Math.round(4 + t * (halfBase - 4) - scallop * 0.4);
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            const panelSeam = Math.abs(rel - (-0.52)) < 0.018 || Math.abs(rel - 0.52) < 0.018 || Math.abs(rel) < 0.012;
            if (panelSeam && y > topY + 6) {
              setDot(x, y, skin.shade);
            } else {
              const fold = Math.sin(rel * Math.PI * 4) * 0.08;
              setDot(x, y, this._sampleSkinColor(skin, x, y, rel * 0.75 + fold));
            }
          }
          setDot(cx - hw, y, '#1b191e');
          setDot(cx + hw, y, '#1b191e');
        }
        // 하단 스커트 & 펙 루프
        for (let x = cx - halfBase; x <= cx + halfBase; x++) {
          setDot(x, baseY + 1, '#26221e');
          if (x % 16 === 0) setDot(x, baseY + 2, '#d4af37');
        }
        // 상단 벤틸레이션 캡 & 나무 폴 크라운
        for (let i = -3; i <= 3; i++) {
          drawLine(cx + i * 2, 16, cx + i * 3, 5 + Math.abs(i), '#8c623d');
        }
        g.fillStyle = '#292421';
        g.fillRect(cx - 8, 14, 16, 6);
        g.fillStyle = '#473e38';
        g.fillRect(cx - 6, 15, 12, 2);

        // 전면 개방 삼각 도어 & 나바호 러그 & 황동 랜턴
        for (let y = 50; y <= baseY; y++) {
          const dw = Math.round(((y - 50) / (baseY - 50)) * 22);
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 8) {
              const pat = ((x + y) % 4 === 0) ? '#c94f38' : (((x - y) % 5 === 0) ? '#2e6b78' : '#e6d2b5');
              setDot(x, y, pat);
            } else {
              const distGlow = Math.hypot(x - cx, y - 72);
              if (glowOn) {
                setDot(x, y, distGlow < 9 ? '#fff4bd' : (distGlow < 18 ? '#ffcf70' : '#cc8b3c'));
              } else {
                setDot(x, y, distGlow < 12 ? '#45372d' : '#2e241e');
              }
            }
          }
          // 양옆 말아 묶은 도어 롤업 플랩 & 토글 매듭
          for (let r = 1; r <= 3; r++) {
            setDot(cx - dw - r, y, r === 2 ? skin.light : skin.shade);
            setDot(cx + dw + r, y, r === 2 ? skin.light : skin.shade);
          }
          if (y % 12 === 0) {
            setDot(cx - dw - 2, y, '#cf3a2b');
            setDot(cx + dw + 2, y, '#cf3a2b');
          }
        }
        // 센터 우드폴 & 걸린 황동 랜턴
        g.fillStyle = '#6e492b';
        g.fillRect(cx - 1, 52, 2, 43);
        g.fillStyle = glowOn ? '#ffffff' : '#adb5bd';
        g.fillRect(cx - 2, 68, 5, 6);
        g.fillStyle = '#b8862d';
        g.fillRect(cx - 3, 67, 7, 2);
      } else if (gearId === 'bell_tent') {
        // 노르디스크 아스가르드 12.6 (벨 루프 패널 + 스캘럽 처마 + 반달 메쉬창 2개 + A프레임 도어)
        const roofTop = 20;
        const wallTop = 70;
        const halfW = 68;
        for (let y = roofTop; y <= wallTop; y++) {
          const t = (y - roofTop) / (wallTop - roofTop);
          const curveT = Math.pow(t, 0.92);
          const hw = Math.round(3 + curveT * (halfW - 3));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            const seam = Math.abs(rel - (-0.45)) < 0.015 || Math.abs(rel - 0.45) < 0.015;
            setDot(x, y, seam ? skin.shade : this._sampleSkinColor(skin, x, y, rel * 0.7));
          }
          setDot(cx - hw, y, '#26211c');
          setDot(cx + hw, y, '#26211c');
        }
        // 수직 코튼 사이드 월
        for (let y = wallTop + 1; y <= baseY; y++) {
          for (let x = cx - halfW + 3; x <= cx + halfW - 3; x++) {
            const rel = (x - cx) / halfW;
            setDot(x, y, this._sampleSkinColor(skin, x, y, rel * 0.5 - 0.12));
          }
          setDot(cx - halfW + 3, y, '#26211c');
          setDot(cx + halfW - 3, y, '#26211c');
        }
        // 처마 물결(스캘럽) 오버행 & 그림자 라인
        for (let x = cx - halfW + 1; x <= cx + halfW - 1; x++) {
          const wave = Math.round(Math.sin(x * 0.35) * 1);
          setDot(x, wallTop + wave, '#241f1a');
          setDot(x, wallTop + wave + 1, 'rgba(0,0,0,0.35)');
        }
        // 좌우 시그니처 반달 메쉬창 (격자 도트 디테일!)
        [-38, 38].forEach((ox) => {
          for (let wy = 83; wy <= 94; wy++) {
            const ww = Math.round(Math.sqrt(Math.max(0, 115 - (wy - 94) ** 2)));
            for (let wx = cx + ox - ww; wx <= cx + ox + ww; wx++) {
              const mesh = ((wx + wy) & 1) === 0;
              if (glowOn) setDot(wx, wy, mesh ? '#ffe299' : '#e6ab4c');
              else setDot(wx, wy, mesh ? '#3d3730' : '#2b2621');
            }
            setDot(cx + ox - ww, wy, '#544a3d');
            setDot(cx + ox + ww, wy, '#544a3d');
          }
        });
        // 중앙 스틸 A폴 삼각 출입구
        for (let y = 52; y <= baseY; y++) {
          const dw = Math.round(((y - 52) / (baseY - 52)) * 21);
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 6) setDot(x, y, (x + y) % 3 === 0 ? '#8c633e' : '#cfa97e');
            else setDot(x, y, glowOn ? (((x + y) & 1) ? '#ffe6a3' : '#f2bd61') : '#382e25');
          }
          setDot(cx - dw, y, '#adb5bd');
          setDot(cx - dw - 1, y, '#495057');
          setDot(cx + dw, y, '#adb5bd');
          setDot(cx + dw + 1, y, '#495057');
        }
        // 상단 스틸 스피어 캡
        g.fillStyle = '#adb5bd';
        g.fillRect(cx - 1, 13, 3, 7);
      } else if (gearId === 'dome_shelter' || gearId === 'atlas_dome') {
        // 힐레베르그 아틀라스 (거대 지오데식 멀티폴 크로스 슬리브 + 전실 베스티블 + 루프 캡)
        const radX = 70;
        const radY = 66;
        for (let y = baseY - radY; y <= baseY; y++) {
          const dy = (baseY - y) / radY;
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - Math.pow(dy, 1.92) * 0.90)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            setDot(x, y, this._sampleSkinColor(skin, x, y, rel * 0.72 - dy * 0.1));
          }
          setDot(cx - hw, y, '#1a1f1a');
          setDot(cx + hw, y, '#1a1f1a');
        }
        // 지오데식 6폴 교차 블랙 DAC 슬리브 & 클립 도트!
        for (let x = cx - 64; x <= cx + 64; x++) {
          const t = (x - cx) / 64;
          const yA = Math.round(38 + t * t * 63);
          const yB = Math.round(48 + (t - 0.28) * (t - 0.28) * 46);
          const yC = Math.round(48 + (t + 0.28) * (t + 0.28) * 46);
          [yA, yB, yC].forEach((py) => {
            if (py >= baseY - radY + 3 && py <= baseY) {
              setDot(x, py, '#1d2024');
              setDot(x, py + 1, '#2f343a');
            }
          });
        }
        // 상단 지오데식 루프 커버 후드
        for (let y = 34; y <= 43; y++) {
          const hw = 14 + (y - 34) * 2;
          for (let x = cx - hw; x <= cx + hw; x++) {
            setDot(x, y, y === 43 ? '#1a1f1a' : skin.light);
          }
        }
        // 전면 아치형 원정대 도어
        for (let y = 60; y <= baseY; y++) {
          const t = (baseY - y) / 42;
          const dw = Math.round(19 * Math.sqrt(Math.max(0, 1 - t * t * 0.85)));
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 5) setDot(x, y, '#495057');
            else setDot(x, y, glowOn ? (Math.abs(x - cx) < 8 ? '#fff0b3' : '#f0b859') : '#26292c');
          }
          setDot(cx - dw, y, '#181a1c');
          setDot(cx + dw, y, '#181a1c');
        }
      } else {
        // 기본 텐트: 힐레베르그 알락 2 (3폴 자립식 크로스 돔 + 루프 벤틸 후드 + 메쉬 이너 & 침낭 디테일!)
        const radX = 58;
        const radY = 54;
        for (let y = baseY - radY; y <= baseY; y++) {
          const dy = (baseY - y) / radY;
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - dy * dy * 0.92)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            setDot(x, y, this._sampleSkinColor(skin, x, y, rel * 0.72));
          }
          setDot(cx - hw, y, '#1c1a18');
          setDot(cx + hw, y, '#1c1a18');
        }
        // 알락 시그니처 3폴 교차 외골격 슬리브 & 플라스틱 후크 클립
        for (let x = cx - 52; x <= cx + 52; x++) {
          const t = (x - cx) / 52;
          const py1 = Math.round(48 + t * t * 53);
          const py2 = Math.round(54 + (t - 0.22) * (t - 0.22) * 44);
          if (py1 <= baseY) {
            setDot(x, py1, '#1e2022');
            setDot(x, py1 + 1, '#34383c');
            if (x % 9 === 0) setDot(x, py1 - 1, '#111315');
          }
          if (py2 >= 50 && py2 <= baseY) {
            setDot(x, py2, '#25282b');
          }
        }
        // 상단 삼각 벤틸레이션 후드 캡
        for (let y = 45; y <= 53; y++) {
          const hw = 18 - Math.abs(y - 49) * 2;
          for (let x = cx - hw; x <= cx + hw; x++) {
            setDot(x, y, y === 53 ? '#1c1a18' : skin.light);
          }
        }
        // 개방된 전실 & 노란 힐레베르그 이너텐트 메쉬 & 구스다운 침낭 디테일!
        for (let y = 65; y <= baseY; y++) {
          const t = (y - 65) / (baseY - 65);
          const dw = Math.round(6 + Math.sin(t * Math.PI * 0.68) * 17);
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 6) {
              // 써머레스트 에어매트 & 구스 침낭 퀼팅
              setDot(x, y, (x % 4 === 0) ? '#b56524' : '#e68a38');
            } else if (glowOn) {
              const mesh = ((x + y) & 1) === 0;
              setDot(x, y, mesh ? '#ffe49c' : '#ebba5b');
            } else {
              setDot(x, y, ((x + y) & 1) === 0 ? '#40382e' : '#302a23');
            }
          }
          setDot(cx - dw, y, '#1c1a18');
          setDot(cx + dw, y, '#1c1a18');
        }
        // 힐레베르그 레드 가죽 로고 패치
        g.fillStyle = '#d93829';
        g.fillRect(cx - 26, 79, 4, 3);
        g.fillStyle = '#ffffff';
        g.fillRect(cx - 25, 80, 2, 1);
      }

      // 좌우 팽팽한 케블라 레드 가이라인 & 스토퍼 & 골드 알루미늄 V펙
      drawLine(24, baseY - 14, 9, baseY + 2, '#cf3a2b');
      drawLine(28, baseY - 24, 14, baseY + 1, '#b02e21');
      drawLine(W - 25, baseY - 14, W - 10, baseY + 2, '#cf3a2b');
      drawLine(W - 29, baseY - 24, W - 15, baseY + 1, '#b02e21');
      g.fillStyle = '#e6c24c';
      g.fillRect(8, baseY + 1, 2, 3);
      g.fillRect(13, baseY, 2, 3);
      g.fillRect(W - 10, baseY + 1, 2, 3);
      g.fillRect(W - 15, baseY, 2, 3);

      this.tentCache.set(key, c);
      return c;
    }

    // ========================================================================
    // 2. 실존 캠핑 장비 전체 초정밀 도트 렌더링 (P = 1.5 · 0.75배 캐릭터와 완벽 비례!)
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

      // 자연스러운 다단 접지 그림자
      ctx.fillStyle = 'rgba(8, 12, 10, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 7, info.radius * 1.02, info.radius * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();

      if (info.category === 'shelter') {
        const bmp = this._getTentCanvas(info.id, skinId, isNight || sleepingHere);
        const dw = Math.round(bmp.width * P);
        const dh = Math.round(bmp.height * P);
        ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 18), dw, dh);

        if (sleepingHere) {
          const zOff = (time * 16) % 22;
          ctx.font = 'bold 13px "Pretendard", sans-serif';
          ctx.fillStyle = `rgba(255, 240, 195, ${1 - zOff / 22})`;
          ctx.fillText('Zzz...', 18, -dh * 0.55 - zOff);
        }
        ctx.restore();
        return;
      }

      switch (info.id) {
        // --- 실존 캠핑 의자 5종 + 야전침대 (P=1.5 세밀 도트!) ---
        case 'low_chair': {
          // 헬리녹스 체어원 (DAC 시안블루 알루미늄 합금 프레임 + 립스탑 버킷 시트 + 사이드 메쉬)
          // 고무 풋캡 & DAC 시안블루 X-허브 다리
          px(ctx, -10, 3, 2, 2, '#1a1d20');
          px(ctx, 8, 3, 2, 2, '#1a1d20');
          px(ctx, -9, -3, 2, 6, '#38b6ff');
          px(ctx, 7, -3, 2, 6, '#38b6ff');
          px(ctx, -6, -1, 12, 2, '#228be6');
          px(ctx, -2, -2, 4, 3, '#1c1f24'); // 센터 몰드 허브
          // 버킷 시트 외곽 바인딩 & 코요테 탄 원단
          px(ctx, -13, -21, 26, 18, '#23262b');
          px(ctx, -12, -20, 24, 16, '#c4ae8e');
          px(ctx, -11, -18, 22, 6, '#b59d7c');
          // 좌우 통기성 메쉬 도트 디테일
          for (let my = -16; my <= -9; my += 2) {
            px(ctx, -10, my, 3, 1, '#6e6252');
            px(ctx, 7, my, 3, 1, '#6e6252');
          }
          px(ctx, -7, -15, 14, 8, '#a68f6f');
          // 헬리녹스 블루 로고 탭
          px(ctx, -3, -19, 6, 2, '#38b6ff');
          px(ctx, -1, -19, 2, 1, '#ffffff');
          break;
        }
        case 'kermit_chair': {
          // 커밋체어 월넛 탄 (수제 다크 월넛 아치 프레임 + 황동 브라켓 리벳 + 1000D 코듀라 탄 캔버스)
          // 뒷다리 & 앞다리 월넛 원목
          px(ctx, -12, -24, 3, 29, '#4a2c17');
          px(ctx, -11, -24, 1, 28, '#6e4425');
          px(ctx, 9, -24, 3, 29, '#4a2c17');
          px(ctx, 10, -24, 1, 28, '#6e4425');
          // 상단 시그니처 아치형 우드 탑바!
          px(ctx, -11, -26, 22, 3, '#5c381e');
          px(ctx, -9, -27, 18, 2, '#784b2a');
          // 아메리칸 월넛 평팔걸이
          px(ctx, -15, -13, 5, 3, '#6e4425');
          px(ctx, -15, -14, 5, 1, '#8c5a34');
          px(ctx, 10, -13, 5, 3, '#6e4425');
          px(ctx, 10, -14, 5, 1, '#8c5a34');
          // 팽팽한 코듀라 등받이 & 좌판 분리 캔버스
          px(ctx, -9, -22, 18, 10, '#cbb089');
          px(ctx, -9, -22, 4, 10, '#b59972');
          px(ctx, -9, -9, 18, 6, '#ab8f68');
          // 반짝이는 황동 하드웨어 브라켓 & 리벳!
          px(ctx, -12, -8, 3, 3, '#f0c44d');
          px(ctx, 9, -8, 3, 3, '#f0c44d');
          px(ctx, -12, -13, 2, 2, '#ffd966');
          px(ctx, 10, -13, 2, 2, '#ffd966');
          break;
        }
        case 'snowpeak_low30': {
          // 스노우피크 로우체어 30 (실버 알루미늄 크로스 프레임 + 결 고운 대나무 암레스트 + 카키 브라운 캔버스)
          px(ctx, -11, -4, 2, 9, '#adb5bd');
          px(ctx, 9, -4, 2, 9, '#adb5bd');
          px(ctx, -9, -1, 18, 1, '#868e96');
          // 하이백 카키 캔버스 등받이 & 주름 음영
          px(ctx, -11, -28, 22, 22, '#544f3f');
          px(ctx, -10, -27, 20, 19, '#736d58');
          px(ctx, -8, -25, 16, 7, '#827b64');
          px(ctx, -8, -16, 16, 7, '#635e4b');
          // 적층 대나무(뱀부) 원목 팔걸이
          px(ctx, -14, -13, 5, 3, '#cfa86b');
          px(ctx, -14, -14, 5, 1, '#ebd098');
          px(ctx, 9, -13, 5, 3, '#cfa86b');
          px(ctx, 9, -14, 5, 1, '#ebd098');
          break;
        }
        case 'coleman_lay': {
          // 콜맨 3단 리클라이닝 레이체어 (올리브 그린 하이백 3단 쿠션 + 블랙 프레임 + 우드 암레스트)
          px(ctx, -11, -4, 3, 9, '#25282b');
          px(ctx, 8, -4, 3, 9, '#25282b');
          px(ctx, -12, -31, 24, 25, '#34422d');
          px(ctx, -11, -30, 22, 7, '#586e4e'); // 헤드레스트 쿠션단
          px(ctx, -11, -22, 22, 8, '#4c6143'); // 허리 서포트단
          px(ctx, -11, -13, 22, 6, '#3f5237'); // 시트단
          px(ctx, -14, -13, 4, 3, '#6e472b');
          px(ctx, 10, -13, 4, 3, '#6e472b');
          px(ctx, -3, -29, 6, 2, '#d9483b'); // 콜맨 레드 로고 패치
          break;
        }
        case 'helinox_savannah': {
          // 헬리녹스 사바나체어 & 락킹풋 (곡선 실버 락킹 러너 + 퀼팅 헤드 필로우 + 컵홀더)
          const rock = Math.sin(time * 2.4) * 0.038;
          ctx.rotate(rock);
          // 유선형 알루미늄 락킹풋 러너 바
          px(ctx, -14, 3, 28, 2, '#dee2e6');
          px(ctx, -16, 2, 3, 2, '#adb5bd');
          px(ctx, 13, 2, 3, 2, '#adb5bd');
          px(ctx, -10, -4, 2, 7, '#38b6ff');
          px(ctx, 8, -4, 2, 7, '#38b6ff');
          // 윙백 하이 시트 & 헤드레스트 베개
          px(ctx, -13, -32, 26, 26, '#1f2329');
          px(ctx, -11, -31, 22, 7, '#49515e');
          px(ctx, -9, -30, 18, 4, '#5c6675'); // 폭신한 네크 필로우
          px(ctx, -11, -22, 22, 14, '#323842');
          px(ctx, -8, -20, 16, 10, '#282d36');
          // 사이드 메쉬 컵홀더 디테일
          px(ctx, 13, -14, 4, 5, '#2b3038');
          px(ctx, 13, -14, 4, 1, '#38b6ff');
          break;
        }
        case 'camping_cot':
        case 'hammock': {
          // 헬리녹스 택티컬 코트원 컨버터블 야전침대 (3쌍 레버락 레그 + 코요테 탄 텐션 원단 + 몰리 웨빙)
          [-22, -1, 20].forEach((lx) => {
            px(ctx, lx, 0, 3, 6, '#1f2226');
            px(ctx, lx + 1, 1, 1, 4, '#495057');
          });
          px(ctx, -28, -9, 56, 9, '#5e5038');
          px(ctx, -27, -10, 54, 7, '#a8926e');
          // 코트 측면 몰리(MOLLE) 웨빙 루프 스티치
          for (let wx = -24; wx <= 20; wx += 6) {
            px(ctx, wx, -3, 4, 2, '#473c29');
          }
          // 택티컬 올리브 캠핑 필로우 & 침낭 블랭킷
          px(ctx, -25, -13, 11, 5, '#4d5942');
          px(ctx, -24, -13, 9, 3, '#647356');
          px(ctx, -10, -10, 34, 6, '#8c7756');
          break;
        }

        // --- 실존 화로대 & 화목난로 3종 (세밀한 금속 질감 + 통나무 숯불 디테일!) ---
        case 'solo_firepit': {
          // 피코그릴 398 + 옆 통나무 장작패기 그루터기 & 박힌 그란포스 손도끼
          // 1) 우측 참나무 그루터기 & 나이테 & 박힌 도끼
          px(ctx, 20, -7, 11, 10, '#593c24');
          px(ctx, 20, -7, 3, 10, '#3d2817');
          px(ctx, 28, -6, 2, 9, '#734f32');
          px(ctx, 20, -9, 11, 3, '#d9b384'); // 밝은 나이테 단면
          px(ctx, 23, -8, 5, 1, '#ab8356');
          // 비스듬히 찍혀 있는 손도끼
          px(ctx, 24, -14, 5, 4, '#cfd8dc');
          px(ctx, 24, -11, 5, 1, '#ffffff');
          px(ctx, 26, -19, 2, 8, '#8c5a32');

          // 2) 피코그릴 스텐 와이어 X-프레임 다리
          ctx.strokeStyle = '#ced4da';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-20, 8); ctx.lineTo(14, -11);
          ctx.moveTo(20, 8); ctx.lineTo(-14, -11);
          ctx.moveTo(-17, 9); ctx.lineTo(17, 9);
          ctx.stroke();

          // 3) 초박형 접이식 스텐 V-화구판 & 타공 슬릿
          px(ctx, -15, -8, 30, 4, '#adb5bd');
          px(ctx, -13, -5, 26, 3, '#868e96');
          px(ctx, -15, -9, 30, 1, '#dee2e6');

          // 4) 쪼개 얹은 참나무 장작 & 벌건 숯불 크랙
          px(ctx, -13, -12, 24, 4, '#4f331d');
          px(ctx, -12, -12, 22, 1, '#754d2e');
          px(ctx, -8, -15, 17, 4, '#634126');
          if (g.lit) {
            px(ctx, -9, -9, 18, 2, '#ff4d1a');
            px(ctx, -5, -10, 10, 2, '#ffd43b');
            this._drawPixelFlame(ctx, 0, -20, Math.min(1.18, 0.55 + (g.fuel || 40) / 95), g.flameType || 'warm', time);
          }
          break;
        }
        case 'hex_firepit': {
          // 스노우피크 스텐 화로대 L 풀세트 (주물 베이스 플레이트 + 역피라미드 4면 스텐 + 통풍구 불빛 + 그릴 브릿지)
          px(ctx, -19, 2, 38, 3, '#2b3035');
          px(ctx, -17, 1, 34, 2, '#495057');
          // 역피라미드 스테인리스 본체 (좌우 명암 분리로 3D 입체감!)
          ctx.fillStyle = '#adb5bd';
          ctx.beginPath();
          ctx.moveTo(-29, -20); ctx.lineTo(0, -22); ctx.lineTo(0, 2); ctx.lineTo(-15, 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ced4da';
          ctx.beginPath();
          ctx.moveTo(0, -22); ctx.lineTo(29, -20); ctx.lineTo(15, 2); ctx.lineTo(0, 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#495057';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-29, -20); ctx.lineTo(29, -20); ctx.lineTo(15, 2); ctx.lineTo(-15, 2); ctx.closePath();
          ctx.moveTo(0, -22); ctx.lineTo(0, 2);
          ctx.stroke();

          // 2열 타공 에어홀 (점화 시 불꽃 투과 발광!)
          const holeCol = g.lit ? '#ff922b' : '#343a40';
          [-11, -6, -2, 3, 8].forEach((hx) => {
            px(ctx, hx, -9, 2, 2, holeCol);
            px(ctx, hx + 1, -5, 2, 1, holeCol);
          });
          // 상단 스텐 그릴 브릿지 바
          px(ctx, -19, -15, 38, 1, '#dee2e6');
          px(ctx, -12, -17, 24, 4, '#54361f');
          if (g.lit) {
            px(ctx, -10, -14, 20, 2, '#ff591f');
            this._drawPixelFlame(ctx, 0, -25, Math.min(1.3, 0.65 + (g.fuel || 50) / 90), g.flameType || 'warm', time);
          }
          break;
        }
        case 'wood_stove': {
          // 위너웰 노마드 뷰 화목난로 M (접이식 다리 + 사이드 워밍랙 + 내열 뷰잉 글래스 + 칼리타 동포트 + 긴 연통)
          px(ctx, -14, 0, 2, 6, '#868e96');
          px(ctx, 12, 0, 2, 6, '#868e96');
          // 양옆 스테인리스 건조 선반(워밍 랙)
          px(ctx, -22, -18, 44, 2, '#ced4da');
          // 304 스텐 난로 본체
          px(ctx, -17, -21, 34, 21, '#495057');
          px(ctx, -16, -20, 32, 19, '#6c757d');
          px(ctx, -16, -20, 32, 2, '#adb5bd');
          // 전면 원형 댐퍼 도어 & 측면 대형 내열 세라믹 유리창!
          px(ctx, 9, -14, 5, 9, '#495057');
          px(ctx, 11, -11, 2, 3, '#dee2e6'); // 도어 잠금 핸들
          px(ctx, -13, -16, 19, 11, '#212529');
          px(ctx, -12, -15, 17, 9, g.lit ? '#ff6b1a' : '#2b3035');
          if (g.lit) {
            const fl = Math.round(Math.sin(time * 14) * 1.5);
            px(ctx, -10 + fl, -13, 12, 6, '#ffd43b');
            px(ctx, -7, -11, 6, 4, '#ffffff');
          }
          // 난로 상판 위 구리 드립 주전자 & 수증기
          px(ctx, -10, -28, 7, 7, '#c96f32');
          px(ctx, -9, -27, 4, 5, '#eb9852');
          px(ctx, -11, -29, 9, 2, '#8c491d');
          px(ctx, -3, -26, 3, 2, '#c96f32'); // 주전자 수구
          if (g.lit && Math.floor(time * 4) % 2 === 0) {
            px(ctx, 0, -31, 2, 3, 'rgba(255,250,240,0.65)');
          }
          // 4단 결합 스테인리스 굴뚝 연통 & 메쉬 스파크 어레스터
          px(ctx, 7, -78, 5, 57, '#868e96');
          px(ctx, 8, -78, 2, 57, '#dee2e6');
          [-64, -50, -36].forEach((cy) => px(ctx, 7, cy, 5, 1, '#495057'));
          px(ctx, 6, -83, 7, 5, '#495057');
          break;
        }

        // --- 스노우피크 IGT 테이블 · 윈드스크린 · 페트로막스 · 베어본즈 · 가랜드 · 망원경 ---
        case 'wood_table': {
          // 스노우피크 IGT 원액션 뱀부 테이블 (3유닛 알루미늄 프레임 + 대나무 상판 + 플랫버너 + 칼리타 드립 서버)
          px(ctx, -21, -6, 2, 11, '#adb5bd');
          px(ctx, 19, -6, 2, 11, '#adb5bd');
          px(ctx, -24, -15, 48, 8, '#495057'); // IGT 블랙/실버 알루미늄 레일
          px(ctx, -23, -16, 46, 7, '#d9b578'); // 적층 대나무 우드 상판
          px(ctx, -23, -16, 46, 1, '#f0d49c');
          // 1유닛 매립형 스노우피크 플랫버너 GS-450R 화구 & 오덕트
          px(ctx, -19, -15, 14, 5, '#343a40');
          px(ctx, -17, -14, 10, 3, '#868e96');
          px(ctx, -14, -13, 4, 1, '#4dabf7'); // 파란 가스 불꽃 링
          // 우측 대나무 상판 위 칼리타 유리 서버 & 동 드리퍼 & 티타늄 시에라컵
          px(ctx, 2, -22, 6, 6, 'rgba(45, 28, 18, 0.92)');
          px(ctx, 3, -26, 5, 4, '#d97e38');
          px(ctx, 12, -20, 6, 4, '#ced4da');
          px(ctx, 13, -19, 4, 2, '#6f4e37');
          break;
        }
        case 'windscreen': {
          // 미니멀웍스 진막 캔버스 윈드스크린 (3폴 + 올리브 코튼 캔버스 + 가이라인)
          [-26, 0, 26].forEach((pxX) => {
            px(ctx, pxX, -24, 2, 28, '#adb5bd');
          });
          ctx.fillStyle = '#4f5949';
          ctx.beginPath();
          ctx.moveTo(-39, 5);
          ctx.lineTo(-39, -31);
          ctx.lineTo(0, -37);
          ctx.lineTo(39, -31);
          ctx.lineTo(39, 5);
          ctx.lineTo(0, -1);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#2f362b';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          break;
        }
        case 'brass_lantern': {
          // 베어본즈 레일로드 앤틱 브론즈 랜턴 + 단조 랜턴 행어 폴
          px(ctx, -3, -38, 2, 42, '#3d2e22');
          px(ctx, -3, -38, 10, 2, '#3d2e22');
          px(ctx, 5, -36, 1, 3, '#868e96');
          // 철도 랜턴 가드 케이지 & 앤틱 브론즈 갓 & 에디슨 필라멘트
          px(ctx, 1, -33, 9, 3, '#543a24');
          px(ctx, 3, -30, 5, 7, '#ffe082');
          px(ctx, 4, -29, 3, 5, '#ffffff');
          px(ctx, 2, -27, 7, 1, '#543a24'); // 유리 보호 철망
          px(ctx, 1, -23, 9, 3, '#422d1b');
          break;
        }
        case 'petromax_hk500': {
          // 페트로막스 HK500 황동 가압식 등유랜턴 (폴리쉬드 브라스 탱크 + 압력계 + 와이드 리플렉터 갓 + 백열 맨틀)
          px(ctx, -7, -9, 14, 8, '#c9972c');
          px(ctx, -5, -8, 9, 6, '#f2c957');
          px(ctx, 4, -7, 2, 3, '#e03131'); // 레드 예열 토치 레버
          px(ctx, -6, -6, 2, 2, '#dee2e6'); // 압력 게이지
          // 내열 유리 글로브 & 눈부신 가압 맨틀
          px(ctx, -5, -22, 10, 13, '#fff9db');
          px(ctx, -3, -20, 6, 9, '#ffffff');
          // 상단 황동 와이드 반사갓(톱 리플렉터) & 벤틸 캡
          px(ctx, -12, -25, 24, 3, '#e6b845');
          px(ctx, -10, -26, 20, 2, '#ffd970');
          px(ctx, -5, -31, 10, 5, '#b88622');
          break;
        }
        case 'string_garland': {
          // 우드 폴대 에디슨 데이지체인 스트링 가랜드 조명
          px(ctx, -36, -54, 3, 58, '#6e4c30');
          px(ctx, -35, -54, 1, 58, '#946846');
          px(ctx, 34, -54, 3, 58, '#6e4c30');
          px(ctx, 35, -54, 1, 58, '#946846');
          ctx.strokeStyle = 'rgba(235, 220, 190, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-53, -79);
          ctx.quadraticCurveTo(0, -54, 53, -79);
          ctx.stroke();
          for (let i = -4; i <= 4; i++) {
            const lx = i * 12;
            const ly = -66 + (16 - i * i) * 0.48;
            // 삼각 오색 가랜드 플래그 + 온백색 에디슨 전구
            ctx.fillStyle = i % 2 === 0 ? '#d96b43' : '#52796f';
            ctx.beginPath();
            ctx.moveTo(lx - 4, ly - 1);
            ctx.lineTo(lx + 4, ly - 1);
            ctx.lineTo(lx, ly + 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = i % 2 === 0 ? '#fff3bf' : '#ffd470';
            ctx.beginPath();
            ctx.arc(lx, ly + 1, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'telescope': {
          // 빅센 포르타 II 화이트 굴절 천체망원경 (알루미늄 삼각대 + 경위대 미동 핸들 + 파인더스코프)
          ctx.strokeStyle = '#ced4da';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, -24); ctx.lineTo(-14, 8);
          ctx.moveTo(0, -24); ctx.lineTo(14, 8);
          ctx.moveTo(0, -24); ctx.lineTo(0, 10);
          ctx.stroke();
          px(ctx, -3, -20, 6, 4, '#343a40'); // 포르타 경위대 마운트 헤드
          ctx.save();
          ctx.translate(0, -26);
          ctx.rotate(-0.52);
          px(ctx, -12, -4, 26, 6, '#f8f9fa');
          px(ctx, -12, -1, 26, 2, '#dee2e6');
          px(ctx, -4, -7, 8, 2, '#495057'); // 상단 파인더스코프!
          px(ctx, 13, -5, 5, 8, '#212529'); // 듀실드 대물렌즈 후드
          px(ctx, 14, -4, 2, 6, '#3bc9db'); // 멀티코팅 렌즈 반사광
          px(ctx, -15, -3, 4, 4, '#343a40'); // 천정미러 & 아이피스
          ctx.restore();
          break;
        }
        case 'alien_lantern': {
          // 제타 성운 반중력 플라즈마 오브 랜턴 (공중 부양 + 오로라 링)
          const floatY = Math.sin(time * 3.2) * 4;
          px(ctx, -6, -3, 12, 3, '#2b303a');
          px(ctx, -4, -4, 8, 1, '#38d9a9');
          ctx.save();
          ctx.translate(0, Math.round(-28 + floatY));
          ctx.strokeStyle = 'rgba(218, 119, 242, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 5, Math.sin(time * 2) * 0.35, 0, Math.PI * 2);
          ctx.stroke();
          px(ctx, -5, -5, 10, 10, '#38d9a9');
          px(ctx, -3, -3, 6, 6, '#c3fae8');
          px(ctx, -1, -1, 2, 2, '#ffffff');
          ctx.restore();
          break;
        }
        case 'rtx5090_rig': {
          // 방수 펠리칸 오픈벤치 + GeForce RTX 5090 파운더스 에디션 채굴·동계난방 리그!
          px(ctx, -16, -8, 32, 8, '#212529'); // 펠리칸 방수 베이스 케이스
          px(ctx, -14, -18, 28, 11, '#343a40'); // 거대 3슬롯 알루미늄 슈라우드!
          px(ctx, -13, -17, 11, 9, '#181a1d'); // 좌측 블로워 팬
          px(ctx, 2, -17, 11, 9, '#181a1d'); // 우측 블로워 팬
          const spin = Math.floor(time * 18) % 2;
          px(ctx, -9 + spin, -14, 4, 3, '#495057');
          px(ctx, 6 - spin, -14, 4, 3, '#495057');
          // 시그니처 GEFORCE RTX 그린/RGB LED 바!
          const rgbCol = Math.floor(time * 4) % 2 === 0 ? '#82c91e' : '#38d9a9';
          px(ctx, -12, -19, 24, 2, rgbCol);
          // 12VHPWR 전원 케이블 & 열기 아지랑이
          px(ctx, 0, -23, 2, 4, '#f59f00');
          if (Math.floor(time * 5) % 2 === 0) {
            px(ctx, -6, -25, 2, 3, 'rgba(255, 180, 100, 0.55)');
            px(ctx, 5, -27, 2, 3, 'rgba(255, 180, 100, 0.45)');
          }
          break;
        }
        default:
          break;
      }

      ctx.restore();
    }

    _drawPixelFlame(ctx, x, y, scale, flameType, time) {
      const f1 = Math.sin(time * 15) * 1.6;
      const f2 = Math.cos(time * 22) * 1.3;

      let cBase = '#d9381e';
      let cOuter = '#ff6b1a';
      let cMid = '#ffb833';
      let cCore = '#fff8c4';

      if (flameType === 'gold') {
        cBase = '#e67700'; cOuter = '#ffa929'; cMid = '#ffe066'; cCore = '#ffffff';
      } else if (flameType === 'ocean') {
        cBase = '#0b7285'; cOuter = '#15aabf'; cMid = '#38d9a9'; cCore = '#e6fcf5';
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      px(ctx, -8, 1, 16, 5, cBase);
      px(ctx, -7, -3, 14, 7, cOuter);
      px(ctx, -5 + f1 * 0.5, -9, 10, 7, cOuter);
      px(ctx, -3 + f1, -15 + f2, 6, 7, cOuter);
      px(ctx, -1 + f1 * 1.2, -19 + f2, 2, 5, cOuter);
      px(ctx, -5, -1, 10, 6, cMid);
      px(ctx, -3 + f2 * 0.5, -8, 6, 8, cMid);
      px(ctx, -1 + f1 * 0.6, -13, 3, 5, cMid);
      px(ctx, -3, 1, 6, 4, cCore);
      px(ctx, -2, -4, 4, 6, cCore);
      ctx.restore();
    }

    // ========================================================================
    // 3. 주인공 고밀도 도트 (신장 ~85px = 기존 대비 정확히 0.75배 · 57단 세밀 픽셀!)
    // ========================================================================
    drawProtagonist(ctx, world, time) {
      const pl = world.state.player;
      if (pl.inJeep) return;

      const isWalk = pl.pose === 'walk';
      const isSit = pl.pose === 'sit';
      const isChop = pl.pose === 'chop' || (world.axeSwingTimer && world.axeSwingTimer > 0);
      const isFish = pl.pose === 'fish';
      const hurtFlash = (world.hurtFlashTimer || 0) > 0 && Math.floor(time * 20) % 2 === 0;

      const stride = isWalk ? Math.sin(time * 10.5) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 10.5)) * 1.8 : 0;
      const breath = Math.sin(time * 2.4) > 0.25 ? 0 : 0.6;
      const nearWarm = world.hasLitFire() || world.isNightTime();

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));
      ctx.imageSmoothingEnabled = false;

      // 0.75배 캐릭터 비례 접지 그림자
      ctx.fillStyle = 'rgba(8, 10, 15, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, 5, isSit ? 18 : 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(pl.facing || 1, 1);
      if (hurtFlash) ctx.globalAlpha = 0.72;

      const oy = -Math.round(bob);
      const C = {
        ink: '#17141f',
        hairDark: '#1d1826',
        hairMid: '#312a3d',
        hairLight: '#4e435e',
        hairRim: nearWarm ? '#e89854' : '#736687',
        skin: hurtFlash ? '#ff9999' : '#f4c9a6',
        skinMid: '#e0b08b',
        skinShade: '#c4916e',
        parkaDark: '#263147',
        parkaYoke: '#1f293d', // 시에라 60/40 어퍼 숄더 배색
        parkaMain: hurtFlash ? '#ad4246' : '#435678',
        parkaLight: '#637ba3',
        parkaRim: nearWarm ? '#f0af6e' : '#94add6',
        cord: '#eee4d0',
        packDark: '#473c2c',
        packMain: '#695840',
        pantsMain: '#9e886b',
        pantsShade: '#736047',
        pantsLight: '#bba384',
        bootWelt: '#1c1510',
        bootMain: '#573d2a',
        bootHigh: '#75533a',
        bootLace: '#d64535'
      };

      if (isSit) {
        // --- 체어 착석 고디테일 포즈 (50단 세밀 픽셀) ---
        // 허벅지 & 무릎 주름 & 종아리
        px(ctx, -8, -14, 15, 7, C.pantsShade);
        px(ctx, -7, -15, 14, 6, C.pantsMain);
        px(ctx, 4, -16, 7, 11, C.pantsLight);
        px(ctx, 5, -8, 6, 7, C.pantsShade);
        // 대너 부츠 & 비브람 밑창 & 레드 슈레이스 3땀
        px(ctx, 5, -2, 11, 5, C.bootMain);
        px(ctx, 6, -2, 5, 2, C.bootHigh);
        px(ctx, 8, -2, 1, 1, C.bootLace);
        px(ctx, 10, -1, 1, 1, C.bootLace);
        px(ctx, 5, 2, 12, 2, C.bootWelt);

        // 상체 60/40 마운틴 파카
        px(ctx, -10, -35 + breath, 19, 21, C.ink);
        px(ctx, -9, -34 + breath, 17, 19, C.parkaMain);
        px(ctx, -9, -34 + breath, 17, 6, C.parkaYoke);
        px(ctx, -9, -34 + breath, 5, 19, C.parkaDark);
        px(ctx, 0, -28 + breath, 7, 12, C.parkaLight);
        px(ctx, 4, -33 + breath, 2, 16, C.parkaRim);
        // 하이넥 후드 카라 & 황동 스냅단추
        px(ctx, -10, -37 + breath, 15, 4, C.parkaDark);
        px(ctx, -8, -37 + breath, 11, 2, C.parkaLight);
        px(ctx, 3, -31 + breath, 1, 1, '#f5c856');
        px(ctx, 3, -26 + breath, 1, 1, '#f5c856');

        // 팔 & 스노우피크 티타늄 더블월 머그 450 & 김 모락모락
        px(ctx, -2, -27 + breath, 10, 5, C.parkaLight);
        px(ctx, -2, -23 + breath, 9, 1, C.parkaDark);
        px(ctx, 7, -26 + breath, 4, 4, C.skin);
        px(ctx, 11, -29 + breath, 7, 8, '#ced4da');
        px(ctx, 12, -28 + breath, 3, 6, '#e9ecef');
        px(ctx, 11, -29 + breath, 7, 1, '#868e96');
        px(ctx, 10, -27 + breath, 2, 4, '#adb5bd'); // 머그 손잡이
        if (Math.floor(time * 3) % 2 === 0) {
          px(ctx, 13, -34, 1, 4, 'rgba(255,248,235,0.68)');
          px(ctx, 16, -37, 1, 4, 'rgba(255,248,235,0.45)');
        }
      } else {
        const lLegX = Math.round(stride * 4.5);
        const rLegX = Math.round(-stride * 4.5);
        const lLegY = stride > 0.2 ? -2 : 0;
        const rLegY = stride < -0.2 ? -2 : 0;

        // 등 뒤 부시크래프트 캔버스 백팩 & 상단 블랭킷 롤!
        px(ctx, -13, -36 + oy + breath, 6, 15, C.ink);
        px(ctx, -12, -35 + oy + breath, 5, 13, C.packMain);
        px(ctx, -12, -30 + oy + breath, 5, 7, C.packDark);
        px(ctx, -11, -31 + oy + breath, 2, 3, '#d4a348'); // 황동 버클
        px(ctx, -13, -39 + oy + breath, 6, 4, '#8c623d'); // 롤매트

        // 뒷다리
        px(ctx, -7 + lLegX, -17 + oy + lLegY, 7, 12, C.pantsShade);
        px(ctx, -7 + lLegX, -6 + oy + lLegY, 10, 5, C.bootMain);
        px(ctx, -7 + lLegX, -1 + oy + lLegY, 11, 2, C.bootWelt);

        // 앞다리 (건빵 카고 포켓 플랩 + 무릎 입체 주름 + 대너 레드 슈레이스 부츠)
        px(ctx, 0 + rLegX, -17 + oy + rLegY, 8, 12, C.ink);
        px(ctx, 1 + rLegX, -17 + oy + rLegY, 6, 11, C.pantsMain);
        px(ctx, 2 + rLegX, -14 + oy + rLegY, 5, 5, C.pantsLight);
        px(ctx, 2 + rLegX, -14 + oy + rLegY, 5, 1, C.pantsShade); // 포켓 덮개 라인
        px(ctx, 4 + rLegX, -13 + oy + rLegY, 1, 1, '#e6c89c'); // 포켓 단추
        // 대너 부츠 디테일
        px(ctx, 0 + rLegX, -6 + oy + rLegY, 11, 5, C.bootMain);
        px(ctx, 1 + rLegX, -5 + oy + rLegY, 5, 3, C.bootHigh);
        px(ctx, 5 + rLegX, -6 + oy + rLegY, 1, 1, C.bootLace);
        px(ctx, 6 + rLegX, -5 + oy + rLegY, 2, 1, C.bootLace);
        px(ctx, 7 + rLegX, -4 + oy + rLegY, 1, 1, C.bootLace);
        px(ctx, 0 + rLegX, -1 + oy + rLegY, 12, 2, C.bootWelt);

        // 뒷팔
        const backArmX = Math.round(-stride * 3.5);
        px(ctx, -9 + backArmX, -35 + oy, 5, 13, C.parkaDark);
        px(ctx, -9 + backArmX, -22 + oy, 4, 4, C.skinShade);

        // 상체 슬레이트 블루 60/40 마운틴 파카 (숄더 요크 · 플랩 포켓 · 황동 스냅단추 3개 · 후드 스트링)
        px(ctx, -9, -39 + oy + breath, 19, 23, C.ink);
        px(ctx, -8, -38 + oy + breath, 17, 21, C.parkaMain);
        px(ctx, -8, -38 + oy + breath, 17, 6, C.parkaYoke);
        px(ctx, -8, -38 + oy + breath, 5, 21, C.parkaDark);
        px(ctx, -1, -32 + oy + breath, 8, 8, C.parkaLight);
        px(ctx, 6, -37 + oy + breath, 2, 18, C.parkaRim);
        // 전면 거싯 포켓 & 스냅 단추열
        px(ctx, -3, -26 + oy + breath, 8, 7, C.parkaDark);
        px(ctx, -2, -25 + oy + breath, 7, 5, C.parkaMain);
        px(ctx, 4, -35 + oy + breath, 1, 1, '#f5c856');
        px(ctx, 4, -30 + oy + breath, 1, 1, '#f5c856');
        px(ctx, 4, -25 + oy + breath, 1, 1, '#f5c856');
        // 아이보리 후드 드로스트링 & 가죽 코드락
        px(ctx, 2, -37 + oy + breath, 1, 6, C.cord);
        px(ctx, 6, -37 + oy + breath, 1, 6, C.cord);
        px(ctx, 2, -33 + oy + breath, 1, 2, '#8c5a32');
        px(ctx, 6, -33 + oy + breath, 1, 2, '#8c5a32');
        // 입체 하이넥 후드 카라
        px(ctx, -9, -41 + oy + breath, 16, 4, C.parkaDark);
        px(ctx, -7, -41 + oy + breath, 12, 2, C.parkaLight);
      }

      // --- 세밀한 18x19 도트 얼굴 & 레이어드 헤어 ---
      const hy = (isSit ? -38 : -42) + oy + breath;
      px(ctx, -3, hy + 1, 6, 3, C.skinShade); // 목 음영
      px(ctx, -8, hy - 14, 17, 15, C.ink);
      px(ctx, -6, hy - 12, 14, 12, C.skin);
      px(ctx, -6, hy - 12, 3, 12, C.skinMid);
      px(ctx, -7, hy - 8, 2, 4, C.skinMid); // 귀 디테일
      px(ctx, 6, hy - 5, 2, 2, '#e89b89'); // 볼 혈색

      const blink = Math.sin(time * 0.9) > 0.97;
      if (blink) {
        px(ctx, 2, hy - 7, 4, 1, C.ink);
      } else {
        px(ctx, 1, hy - 10, 5, 1, C.hairMid); // 또렷한 눈썹
        px(ctx, 2, hy - 8, 3, 4, C.ink); // 눈동자
        px(ctx, 3, hy - 8, 1, 2, '#ffffff'); // 상단 하이라이트 안광!
        px(ctx, 3, hy - 5, 2, 1, '#5c4b6e'); // 하단 홍채 결
      }
      px(ctx, 3, hy - 2, 2, 1, C.skinShade); // 잔잔한 입매

      // 세밀한 결이 살아있는 아웃도어 레이어드 헤어
      px(ctx, -9, hy - 17, 19, 6, C.hairDark);
      px(ctx, -11, hy - 14, 6, 10, C.hairDark);
      px(ctx, -12, hy - 11, 2, 5, C.hairDark); // 뒷머리 삐침 결
      px(ctx, -7, hy - 19, 14, 3, C.hairMid);
      px(ctx, -3, hy - 20, 7, 2, C.hairMid);
      px(ctx, -2, hy - 17, 9, 4, C.hairLight);
      px(ctx, 0, hy - 13, 3, 3, C.hairDark); // 앞머리 갈라짐
      px(ctx, 4, hy - 13, 4, 3, C.hairMid);
      px(ctx, 7, hy - 16, 3, 5, C.hairRim); // 모닥불 림라이트!

      // --- 앞팔 & 실존 캠핑 툴 액션 (그란포스/황금 도끼 · 마틴 통기타 · 시마노 낚싯대 · 오라이트 후레쉬) ---
      if (world.guitarTimer && world.guitarTimer > 0) {
        // 마틴 백패커 슬림 원목 트래블 통기타 연주 포즈!
        const strumY = Math.round(Math.sin(time * 24) * 1.5);
        px(ctx, -5, -29 + oy, 18, 7, '#b5763a'); // 스프루스/마호가니 바디
        px(ctx, -4, -28 + oy, 15, 5, '#db9953');
        px(ctx, 2, -27 + oy, 3, 3, '#2b1d12'); // 사운드홀
        px(ctx, 12, -31 + oy, 11, 2, '#5c3a1e'); // 기타 넥 & 헤드
        px(ctx, 2, -31 + oy + strumY, 6, 4, C.skin); // 스트로크 오른손
      } else if (!isSit) {
        if (isChop) {
          const swingProg = world.axeSwingTimer ? (1 - world.axeSwingTimer / 0.32) : ((time * 4.5) % 1);
          const ang = -1.15 + Math.sin(swingProg * Math.PI) * 2.2;
          const isGold = Boolean(world.state.ownedGear.golden_axe);
          ctx.save();
          ctx.translate(4, (-32 + oy) * P);
          ctx.rotate(ang);
          px(ctx, 0, -3, 9, 5, C.parkaLight);
          px(ctx, 8, -3, 4, 4, C.skin);
          px(ctx, 9, -16, 3, 20, '#8c5a32'); // 히코리 곡선 자루
          px(ctx, 10, -16, 1, 18, '#b07648');
          px(ctx, 11, -17, 8, 7, isGold ? '#e6a817' : '#495057');
          px(ctx, 17, -18, 3, 9, isGold ? '#fff3bf' : '#e9ecef');
          ctx.restore();

          if (world.axeSwingTimer && world.axeSwingTimer > 0.06) {
            ctx.strokeStyle = isGold ? 'rgba(255, 224, 102, 0.95)' : 'rgba(255, 240, 190, 0.85)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(12, -32, 32, -0.95, 1.05);
            ctx.stroke();
          }
        } else if (isFish) {
          px(ctx, 0, -32 + oy, 9, 5, C.parkaLight);
          px(ctx, 8, -31 + oy, 4, 4, C.skin);
          // 시마노 카디프 코르크 그립 & 스피닝 릴 & 휘어진 카본 블랭크
          ctx.strokeStyle = '#d4a672';
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(12, (-30 + oy) * P);
          ctx.lineTo(22, (-36 + oy) * P);
          ctx.stroke();
          px(ctx, 12, -32 + oy, 3, 3, '#ced4da'); // 시마노 스텔라 실버 릴!
          ctx.strokeStyle = '#3b4248';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(22, (-36 + oy) * P);
          ctx.quadraticCurveTo(38, (-56 + oy) * P, 50, -84);
          ctx.stroke();
        } else if (pl.flashlightOn && (pl.flashlightBattery || 0) > 0) {
          px(ctx, -1, -32 + oy, 10, 5, C.parkaLight);
          px(ctx, 8, -32 + oy, 4, 4, C.skin);
          px(ctx, 11, -32 + oy, 8, 4, '#212529'); // 오라이트 시커 4 프로 본체
          px(ctx, 14, -31 + oy, 1, 1, '#38d9a9'); // 배터리 인디케이터 그린 LED!
          px(ctx, 18, -33 + oy, 3, 6, '#fff6b8'); // 대구경 광학 베젤
        } else {
          const frontArmX = Math.round(stride * 3.5);
          px(ctx, -1 + frontArmX, -34 + oy, 6, 13, C.parkaLight);
          px(ctx, -1 + frontArmX, -22 + oy, 4, 1, C.parkaDark);
          px(ctx, 0 + frontArmX, -21 + oy, 4, 4, C.skin);
        }
      }

      ctx.restore();

      if ((pl.hp ?? 100) < 100) {
        const hpRatio = Math.max(0, (pl.hp ?? 100) / 100);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(-22, -95, 44, 6);
        ctx.fillStyle = hpRatio > 0.4 ? '#7be382' : '#ff5252';
        ctx.fillRect(-20, -93, Math.round(40 * hpRatio), 3);
      }

      if (world.chopTask.active) {
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -98, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, -98, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.chopTask.progress);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ========================================================================
    // 4. 여성 노지 캠퍼 히로인 「한서연」 & 「아이 하늘이」 (0.75배 스케일 · P=1.5 세밀 도트!)
    // ========================================================================
    drawSeoyeon(ctx, world, entity, time) {
      if (!entity || world.state.player.inJeep) return;
      const isWalk = Math.hypot(entity.vx || 0, entity.vy || 0) > 4;
      const isSit = entity.pose === 'sit';
      const stride = isWalk ? Math.sin(time * 10) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 10)) * 1.5 : 0;
      const oy = -Math.round(bob);
      const married = Boolean(world.state.family?.married);

      ctx.save();
      ctx.translate(Math.round(entity.x), Math.round(entity.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(8, 10, 15, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 14, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(entity.facing || -1, 1);

      // 하체 (카키 플리츠 아웃도어 스커트 + 차콜 레깅스 + 레드 슈레이스 대너 부츠)
      if (isSit) {
        px(ctx, -7, -14, 14, 7, '#586649');
        px(ctx, -6, -14, 11, 5, '#70825d');
        px(ctx, 4, -15, 5, 10, '#343a40');
        px(ctx, 5, -6, 9, 5, '#6e4730');
        px(ctx, 8, -6, 2, 1, '#e03131');
        px(ctx, 5, -1, 10, 1, '#211813');
      } else {
        const lx = Math.round(stride * 3.8);
        px(ctx, -6 + lx, -14 + oy, 4, 9, '#2c3136');
        px(ctx, 1 - lx, -14 + oy, 4, 9, '#394047');
        px(ctx, -6 + lx, -6 + oy, 9, 5, '#6e4730');
        px(ctx, 1 - lx, -6 + oy, 9, 5, '#6e4730');
        px(ctx, 5 - lx, -6 + oy, 2, 1, '#e03131');
        px(ctx, -6 + lx, -1 + oy, 9, 1, '#211813');
        px(ctx, 1 - lx, -1 + oy, 9, 1, '#211813');
        // 주름 결이 살아있는 아웃도어 랩스커트
        px(ctx, -9, -20 + oy, 18, 7, '#526144');
        px(ctx, -8, -20 + oy, 15, 6, '#6f825c');
        px(ctx, -4, -19 + oy, 1, 5, '#526144');
        px(ctx, 1, -19 + oy, 1, 5, '#526144');
      }

      // 상체 (머스타드 옐로우 & 크림 아이보리 투톤 마운틴 파카 + 빈티지 필름카메라)
      const topY = isSit ? -33 : -36 + oy;
      px(ctx, -9, topY, 18, 17, '#1c1922');
      px(ctx, -8, topY + 1, 16, 15, '#db9d39');
      px(ctx, -8, topY + 1, 16, 5, '#f5ede0'); // 아이보리 어퍼 배색
      px(ctx, -8, topY + 1, 4, 15, '#b57c22');
      px(ctx, 3, topY + 4, 1, 1, '#fff3bf'); // 스냅 버튼
      px(ctx, 3, topY + 9, 1, 1, '#fff3bf');
      // 대각선 가죽 스트랩 & 클래식 실버 35mm 필름카메라 + 렌즈 경통!
      px(ctx, -4, topY + 2, 2, 9, '#4a3222');
      px(ctx, -2, topY + 6, 2, 5, '#4a3222');
      px(ctx, -1, topY + 9, 7, 5, '#212529');
      px(ctx, -1, topY + 9, 7, 1, '#ced4da'); // 실버 상판
      px(ctx, 2, topY + 11, 3, 3, '#adb5bd'); // 원형 렌즈 링
      px(ctx, 3, topY + 12, 1, 1, '#4dabf7'); // 코팅 렌즈 반사!

      // 팔 & 시에라컵
      px(ctx, 1, topY + 6, 8, 4, '#ebb14d');
      px(ctx, 8, topY + 7, 3, 3, '#f7d2b5');
      if (isSit) {
        px(ctx, 11, topY + 5, 6, 4, '#dee2e6');
        px(ctx, 12, topY + 4, 4, 1, '#868e96');
      }

      // 얼굴 & 반묶음 웨이브 밤갈색 포니테일 (세밀한 속눈썹·안광·포니테일 컬!)
      const hy = topY - 2;
      px(ctx, -7, hy - 13, 15, 14, '#1c1922');
      px(ctx, -5, hy - 11, 12, 11, '#f7d4b8');
      px(ctx, -5, hy - 11, 2, 11, '#e3ba9b');
      px(ctx, 4, hy - 4, 3, 2, '#f59898'); // 수줍은 뺨 홍조
      // 반짝이는 눈동자 & 속눈썹
      px(ctx, 1, hy - 9, 4, 1, '#4a2e20');
      px(ctx, 2, hy - 7, 3, 3, '#1c1922');
      px(ctx, 3, hy - 7, 1, 1, '#ffffff');
      px(ctx, 3, hy - 2, 2, 1, '#d98a82');

      // 밤갈색 레이어드 헤어 & 흔들리는 웨이브 포니테일
      const tailSway = Math.round(Math.sin(time * 5) * 1.5);
      px(ctx, -8, hy - 16, 17, 5, '#4a2e20');
      px(ctx, -6, hy - 18, 12, 3, '#69422e');
      px(ctx, -3, hy - 16, 7, 2, '#82533b'); // 엔젤링 헤어 광택
      px(ctx, -8, hy - 12, 4, 10, '#4a2e20');
      px(ctx, -10, hy - 13, 3, 3, '#e04f4f'); // 코랄 레드 헤어 스크런치!
      px(ctx, -13, hy - 12 + tailSway, 4, 8, '#593726');
      px(ctx, -14, hy - 7 + tailSway, 3, 4, '#4a2e20');
      px(ctx, 1, hy - 12, 6, 3, '#593726'); // 시스루 앞머리 결
      px(ctx, 5, hy - 10, 2, 5, '#4a2e20'); // 애교머리

      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        const aff = Math.round(world.state.family?.affection || 0);
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe3eb';
        ctx.textAlign = 'center';
        ctx.fillText(
          married ? '💕 아내 한서연' : `💛 한서연 (호감도 ${aff}%)`,
          0,
          -90
        );
      }

      ctx.restore();
    }

    drawChildHaneul(ctx, world, child, time) {
      if (!child || world.state.player.inJeep) return;
      const isWalk = Math.hypot(child.vx || 0, child.vy || 0) > 4;
      const hop = isWalk ? Math.abs(Math.sin(time * 13)) * 2.2 : 0;
      const stride = isWalk ? Math.sin(time * 13) : 0;

      ctx.save();
      ctx.translate(Math.round(child.x), Math.round(child.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(8, 10, 15, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(child.facing || 1, 1);

      const oy = -Math.round(hop);
      const sx = Math.round(stride * 3);
      // 앙증맞은 트레킹화 & 바지
      px(ctx, -5 + sx, -9 + oy, 4, 7, '#495057');
      px(ctx, 1 - sx, -9 + oy, 4, 7, '#343a40');
      px(ctx, -5 + sx, -3 + oy, 6, 3, '#7a4d2b');
      px(ctx, 1 - sx, -3 + oy, 6, 3, '#7a4d2b');

      // 미니 키즈 백팩 & 노란 발포매트 롤
      px(ctx, -10, -21 + oy, 5, 9, '#364fc7');
      px(ctx, -9, -20 + oy, 3, 7, '#4c6ef5');
      px(ctx, -10, -24 + oy, 5, 3, '#ffd43b');

      // 퀼팅 레드 패딩 조끼 & 네이비 플리스 소매
      px(ctx, -6, -22 + oy, 13, 13, '#1c1922');
      px(ctx, -5, -21 + oy, 11, 11, '#e03131');
      px(ctx, -5, -17 + oy, 11, 1, '#b02525'); // 패딩 퀼팅 재봉선
      px(ctx, -5, -13 + oy, 11, 1, '#b02525');
      px(ctx, 1, -19 + oy, 6, 4, '#2b3856');
      px(ctx, 6, -18 + oy, 3, 3, '#f7d4b6');

      // 동글동글 귀여운 얼굴 & 키즈 사파리 버킷햇
      px(ctx, -6, -33 + oy, 12, 11, '#1c1922');
      px(ctx, -5, -32 + oy, 10, 9, '#f7d4b6');
      px(ctx, 3, -26 + oy, 2, 2, '#ff8787'); // 발그레한 볼
      px(ctx, 2, -29 + oy, 2, 3, '#1c1922');
      px(ctx, 2, -29 + oy, 1, 1, '#ffffff');
      // 챙 넓은 키즈 탐험 모자 & 초록 리본 띠
      px(ctx, -9, -34 + oy, 18, 2, '#d9b362');
      px(ctx, -6, -39 + oy, 12, 5, '#f0cf85');
      px(ctx, -6, -35 + oy, 12, 2, '#2f9e44');

      // 손에 꼭 쥔 마시멜로 나뭇가지 꼬치!
      px(ctx, 7, -18 + oy, 6, 1, '#8c5e38');
      px(ctx, 13, -20 + oy, 3, 3, '#fff5f5');
      px(ctx, 14, -20 + oy, 1, 2, '#ffe3e3');

      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff3bf';
        ctx.textAlign = 'center';
        ctx.fillText('🌱 아이 하늘이', 0, -67);
      }

      ctx.restore();
    }

    // ========================================================================
    // 5. 1996 올리브 지프 체로키 XJ 초정밀 도트 캐시 (172x88 텍셀 · 0.75배 캐릭터 비례!)
    // ========================================================================
    _getJeepCanvas(inJeep) {
      const key = inJeep ? 'jeep_in' : 'jeep_out';
      if (this.jeepCache.has(key)) return this.jeepCache.get(key);

      const W = 176;
      const H = 94;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const fill = (x, y, w, h, col) => {
        g.fillStyle = col;
        g.fillRect(x, y, w, h);
      };

      const ox = 88;
      const oy = 72;

      // 1) 익스페디션 스틸 루프랙 바스켓 + 펠리칸 카고박스 + 레드 제리캔 + 어닝 롤
      fill(ox - 54, oy - 62, 82, 4, '#1c1e24');
      for (let sx = ox - 50; sx <= ox + 24; sx += 6) {
        fill(sx, oy - 58, 2, 4, '#2b2e36'); // 루프랙 마운트 브라켓
      }
      fill(ox - 50, oy - 59, 74, 2, '#9c7148'); // 우드 데크 슬랫
      // 국방색 펠리칸 하드케이스 & 실버 래치 잠금쇠
      fill(ox - 46, oy - 71, 30, 9, '#3e4a37');
      fill(ox - 45, oy - 70, 28, 3, '#53634a');
      fill(ox - 39, oy - 67, 2, 3, '#ced4da');
      fill(ox - 24, oy - 67, 2, 3, '#ced4da');
      // 비상용 레드 스틸 제리캔 (X자 보강 프레스 각인!)
      fill(ox - 12, oy - 70, 13, 8, '#a63022');
      fill(ox - 11, oy - 69, 11, 6, '#cc3e2e');
      fill(ox - 9, oy - 68, 7, 4, '#96281b');
      fill(ox + 5, oy - 68, 18, 6, '#c7b293'); // 사이드 어닝 케이스

      // 2) 각진 XJ 캐빈 루프 & A/B/C/D 필러
      fill(ox - 60, oy - 54, 94, 23, '#1b1e1a');
      fill(ox - 59, oy - 53, 92, 21, '#4a5942');
      fill(ox - 58, oy - 54, 88, 3, '#849677'); // 루프 상단 하이라이트

      // 3분할 측면 유리창 (웨더스트립 고무 몰딩 + 대각선 하늘 반사광 / 실내 대피 실루엣)
      const winBg = inJeep ? '#ffcf70' : '#262d40';
      const winHi = inJeep ? '#fff3c4' : '#455170';
      const wins = [
        [ox - 55, 25],
        [ox - 26, 25],
        [ox + 3, 24]
      ];
      wins.forEach(([wx, ww], idx) => {
        fill(wx - 1, oy - 49, ww + 2, 16, '#17191f');
        fill(wx, oy - 48, ww, 14, winBg);
        if (inJeep && idx === 2) {
          // 운전석에 안전하게 대피한 주인공 실루엣!
          fill(wx + 8, oy - 45, 8, 7, '#342c3d');
          fill(wx + 6, oy - 38, 12, 4, '#27222e');
        } else {
          fill(wx + 3, oy - 47, 4, 11, winHi);
          fill(wx + 9, oy - 47, 2, 11, winHi);
        }
      });

      // 3) 클래식 각진 올리브 XJ 바디 & 프론트 보닛 후드 & 벨트라인
      fill(ox - 68, oy - 32, 136, 24, '#181c18');
      fill(ox - 67, oy - 31, 134, 22, '#57694d');
      fill(ox - 67, oy - 31, 98, 4, '#7c8f70'); // 상단 숄더 벨트라인 광택
      fill(ox + 31, oy - 30, 36, 19, '#687a5c'); // 길게 뻗은 XJ 보닛
      fill(ox + 31, oy - 31, 35, 3, '#889c7b');
      // 도어 분할 파팅 라인 & 블랙 도어 핸들 & 키홀 & 사이드미러
      fill(ox - 28, oy - 49, 1, 38, '#2b3327');
      fill(ox + 1, oy - 49, 1, 38, '#2b3327');
      fill(ox + 29, oy - 49, 1, 38, '#2b3327');
      fill(ox - 23, oy - 26, 6, 2, '#1a1c20');
      fill(ox + 5, oy - 26, 6, 2, '#1a1c20');
      fill(ox + 12, oy - 26, 1, 1, '#ced4da');
      fill(ox + 25, oy - 36, 6, 5, '#1a1c20'); // 사각 오프로드 사이드미러

      // 하단 매트블랙 사이드 클래딩 몰딩 & 락슬라이더 스텝바
      fill(ox - 65, oy - 16, 128, 5, '#252926');
      fill(ox - 68, oy - 10, 136, 7, '#1b1d22');
      // 전후방 오프로드 스틸 범퍼 & 레드 견인 고리(리커버리 샤클)!
      fill(ox - 72, oy - 11, 7, 8, '#14161a');
      fill(ox + 65, oy - 11, 8, 8, '#14161a');
      fill(ox + 71, oy - 7, 3, 3, '#e03131');

      // 리어 3색 테일램프 & 프론트 사각 헤드라이트 + 앰버 코너램프 + 7슬롯 그릴 엣지
      fill(ox - 68, oy - 29, 3, 6, '#f59f00');
      fill(ox - 68, oy - 23, 3, 8, '#e03131');
      fill(ox + 65, oy - 28, 3, 8, inJeep ? '#ffffff' : '#fff3bf');
      fill(ox + 65, oy - 20, 3, 4, '#f59f00');

      // 부시워커 볼트온 오버펜더 아치
      fill(ox - 55, oy - 18, 28, 12, '#1c1e24');
      fill(ox + 26, oy - 18, 28, 12, '#1c1e24');
      for (let rx = -52; rx <= -30; rx += 5) fill(ox + rx, oy - 17, 1, 1, '#868e96');
      for (let rx = 29; rx <= 51; rx += 5) fill(ox + rx, oy - 17, 1, 1, '#868e96');

      // 4) 대구경 BFGoodrich 머드테레인 깍두기 트레드 타이어 & 5스포크 알로이 휠!
      [ox - 41, ox + 40].forEach((wx) => {
        const wy = oy + 2;
        for (let dy = -16; dy <= 16; dy++) {
          for (let dx = -16; dx <= 16; dx++) {
            const distR = Math.hypot(dx, dy);
            if (distR <= 16.2) {
              if (distR > 13.5) {
                // 머드 타이어 바깥 톱니 트레드 블록!
                const ang = Math.atan2(dy, dx);
                const lug = Math.sin(ang * 14) > -0.2;
                if (lug || distR < 15.0) fill(wx + dx, wy + dy, 1, 1, '#19181e');
              } else if (distR > 8.2) {
                fill(wx + dx, wy + dy, 1, 1, distR > 11.5 ? '#2b2933' : '#383642');
              } else if (distR > 6.8) {
                fill(wx + dx, wy + dy, 1, 1, '#868e96'); // 비드락 림
              } else {
                const spoke = Math.sin(Math.atan2(dy, dx) * 5) > 0.15;
                fill(wx + dx, wy + dy, 1, 1, distR < 2.3 ? '#212529' : (spoke ? '#dee2e6' : '#495057'));
              }
            }
          }
        }
      });

      this.jeepCache.set(key, c);
      return c;
    }

    drawJeepXJ(ctx, world, time) {
      const jeep = world.jeep;
      if (!jeep) return;
      const inJeep = Boolean(world.state.player.inJeep);
      const bearAlert = world.threat && world.threat.type === 'bear';

      ctx.save();
      ctx.translate(Math.round(jeep.x), Math.round(jeep.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(8, 10, 14, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 104, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      if (bearAlert && !inJeep) {
        const pulse = 0.5 + Math.sin(time * 8) * 0.35;
        ctx.strokeStyle = `rgba(255, 214, 102, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 10, 114 + Math.sin(time * 8) * 5, 34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const bmp = this._getJeepCanvas(inJeep);
      const dw = Math.round(bmp.width * P);
      const dh = Math.round(bmp.height * P);
      ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 28), dw, dh);

      const og = world.state.ownedGear || {};

      // 1) 아이캠퍼 스카이캠프 3.0 확장형 루프탑 텐트 + 사다리 튜닝!
      if (og.jeep_rooftop) {
        px(ctx, -46, -104, 72, 28, '#2b2d30');
        px(ctx, -44, -102, 68, 24, '#bfa882'); // 코튼 캔버스 본체
        px(ctx, -46, -106, 52, 5, '#1a1c1e'); // 블랙 유광 하드쉘 뚜껑!
        px(ctx, -28, -96, 22, 12, world.isNightTime() ? '#ffd980' : '#3d3830'); // 스카이뷰 메쉬창
        // 알루미늄 텔레스코픽 사다리
        ctx.strokeStyle = '#ced4da';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(22, -76 * P); ctx.lineTo(38, 18);
        ctx.moveTo(30, -76 * P); ctx.lineTo(46, 18);
        ctx.stroke();
      }

      // 2) 아르보레아 사이드 어닝 & 황동 LED 바 튜닝!
      if (og.jeep_awning) {
        ctx.save();
        ctx.fillStyle = 'rgba(186, 166, 130, 0.88)';
        ctx.beginPath();
        ctx.moveTo(-78, -68);
        ctx.lineTo(36, -68);
        ctx.lineTo(54, -22);
        ctx.lineTo(-92, -22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3b3328';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // 어닝 전면 폴대 2개 & 따뜻한 황동 LED 바
        px(ctx, -60, -15, 2, 33, '#212529');
        px(ctx, 34, -15, 2, 33, '#212529');
        px(ctx, -56, -16, 88, 2, '#ffe599');
        ctx.restore();
      }

      // 3) 에코플로우 델타 프로 3600Wh 파워뱅크 유닛!
      if (og.jeep_inverter) {
        px(ctx, -74, -2, 16, 13, '#212529');
        px(ctx, -73, -1, 14, 4, '#495057');
        px(ctx, -70, 2, 8, 4, '#22b8cf'); // 청록 LCD 잔량 스크린!
      }

      if (inJeep) {
        ctx.font = 'bold 13px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe599';
        ctx.textAlign = 'center';
        ctx.fillText('🔒 지프 내부 안전 대피 중 (우측 터치 / Space 하차)', 0, og.jeep_rooftop ? -168 : -112);
      } else if (bearAlert) {
        ctx.font = 'bold 14px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffdf6b';
        ctx.textAlign = 'center';
        ctx.fillText('🚙 [여기로 달려가 탑승하세요!!]', 0, og.jeep_rooftop ? -168 : -112);
      }

      ctx.restore();
    }

    // ========================================================================
    // 6. 초정밀 수피·잎사귀 도트 숲 나무 & 이끼 바위 캐시 렌더러 (사각형 블록 완전 탈피!)
    // ========================================================================
    _getTreeBitmaps(type, season) {
      const key = `${type}_${season}`;
      if (this.treeCache.has(key)) return this.treeCache.get(key);

      const W = 116;
      const H = 148;
      // 기둥(trunk) 레이어와 흔들리는 수관(canopy) 레이어를 분리 캐싱해 부드러운 바람 흔들림 구현!
      const trunkC = document.createElement('canvas');
      trunkC.width = W; trunkC.height = H;
      const tCtx = trunkC.getContext('2d');
      tCtx.imageSmoothingEnabled = false;

      const canopyC = document.createElement('canvas');
      canopyC.width = W; canopyC.height = H;
      const cCtx = canopyC.getContext('2d');
      cCtx.imageSmoothingEnabled = false;

      const cx = 58;
      const baseY = 138;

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

      // 1) 뿌리 & 수피 결이 살아있는 기둥 + 뻗어나온 나뭇가지 렌더링
      const isBirch = type === 'birch';
      const trunkTop = (type === 'pine' || type === 'coastal_pine' || type === 'snow_fir') ? 54 : 68;

      for (let y = trunkTop; y <= baseY; y++) {
        const t = (y - trunkTop) / (baseY - trunkTop);
        const flare = t > 0.78 ? Math.pow((t - 0.78) / 0.22, 2) * 8 : 0;
        const hw = Math.round((isBirch ? 4.2 : 6.2) + t * (isBirch ? 2.2 : 3.5) + flare);
        const curve = isBirch ? Math.sin(t * 3.2) * 1.5 : Math.sin(t * 2.4) * 1.2;
        const midX = Math.round(cx + curve);

        for (let x = midX - hw; x <= midX + hw; x++) {
          const rel = (x - midX) / Math.max(1, hw);
          const grain = hash2d(x, y >> 1);
          if (isBirch) {
            // 자작나무 순백 수피 & 가로 검은 옹이 결!
            const knot = ((y * 7 + x) % 19 === 0 && Math.abs(rel) < 0.65) || (y % 13 === 0 && rel < -0.1 && rel > -0.7);
            if (knot) setT(x, y, '#292624');
            else if (rel < -0.45) setT(x, y, '#b8b2a6');
            else if (rel > 0.35) setT(x, y, '#f5f2eb');
            else setT(x, y, grain > 0.6 ? '#e8e4dc' : '#dbd6cc');
          } else {
            // 적송/참나무 깊은 수피 골 & 햇빛 테두리
            if (Math.abs(rel) > 0.84) setT(x, y, '#261910');
            else if (rel < -0.3) setT(x, y, grain > 0.55 ? '#47301f' : '#382517');
            else if (rel > 0.35) setT(x, y, grain > 0.45 ? '#7d5638' : '#69472e');
            else setT(x, y, grain > 0.5 ? '#5c3e28' : '#4f3522');
          }
        }
      }

      // 좌우로 뻗은 굵은 주가지
      if (!isBirch || season !== '여름') {
        for (let i = 0; i < 18; i++) {
          setT(cx - 3 - i, 82 - Math.floor(i * 0.65), isBirch ? '#dbd6cc' : '#4a3220');
          setT(cx - 3 - i, 83 - Math.floor(i * 0.65), isBirch ? '#b8b2a6' : '#362315');
          setT(cx + 3 + i, 78 - Math.floor(i * 0.58), isBirch ? '#e8e4dc' : '#5c3e28');
          setT(cx + 3 + i, 79 - Math.floor(i * 0.58), isBirch ? '#b8b2a6' : '#362315');
        }
      }

      // 2) 풍성한 유기적 잎사귀 클러스터 수관 도트 렌더링!
      if (type === 'pine' || type === 'coastal_pine' || type === 'snow_fir') {
        const cShadow = type === 'snow_fir' ? '#172b2b' : '#162e1f';
        const cDark = type === 'snow_fir' ? '#213d3c' : '#20422c';
        const cMid = type === 'snow_fir' ? '#2f5754' : '#2f5e3e';
        const cLight = type === 'snow_fir' ? '#43736f' : '#447d54';
        const cTip = type === 'snow_fir' ? '#5e918c' : '#609c6d';
        const hasSnow = type === 'snow_fir' || season === '겨울';

        // 6단 솔잎 부채꼴 레이어 (끝단이 세밀한 바늘잎 톱니로 갈라지는 진짜 침엽수 도트!)
        const tiers = [
          { y: 102, w: 46, h: 19 },
          { y: 86, w: 41, h: 18 },
          { y: 71, w: 35, h: 17 },
          { y: 56, w: 29, h: 16 },
          { y: 42, w: 22, h: 15 },
          { y: 28, w: 14, h: 16 }
        ];
        tiers.forEach((tr) => {
          for (let dy = -tr.h; dy <= 5; dy++) {
            const prog = (dy + tr.h) / (tr.h + 5);
            const span = Math.round(2 + prog * tr.w);
            for (let dx = -span; dx <= span; dx++) {
              const needleJagged = Math.sin(dx * 0.9 + tr.y) * 2.2 + (hash2d(dx + cx, dy + tr.y) - 0.5) * 2.4;
              if (dy > 1 + needleJagged) continue;
              const pxX = cx + dx;
              const pxY = tr.y + dy;
              const n = hash2d(pxX, pxY) + bayer(pxX, pxY) * 0.35;
              const lightBias = (dx / Math.max(1, span)) * 0.25 - (dy / tr.h) * 0.55;

              if (hasSnow && dy < -tr.h * 0.32 + Math.sin(dx * 0.45) * 2.2) {
                setC(pxX, pxY, dy < -tr.h * 0.55 ? '#ffffff' : '#d8e8f0');
              } else if (lightBias + n * 0.4 > 0.52) {
                setC(pxX, pxY, cTip);
              } else if (lightBias + n * 0.4 > 0.28) {
                setC(pxX, pxY, cLight);
              } else if (lightBias + n * 0.4 > 0.02) {
                setC(pxX, pxY, cMid);
              } else if (dy > -1) {
                setC(pxX, pxY, cShadow);
              } else {
                setC(pxX, pxY, cDark);
              }
            }
          }
        });
      } else {
        // 활엽수(참나무, 자작나무, 단풍나무) 5단계 명암 잎사귀 구름 다발!
        let pal = ['#1a331e', '#274d2c', '#396b3f', '#528c57', '#74b077'];
        if (season === '봄') {
          if (type === 'maple') pal = ['#7a3b4e', '#a85870', '#d6839b', '#f2b6c8', '#ffe3ec'];
          else pal = ['#254722', '#396932', '#528c46', '#72b062', '#99cf86'];
        } else if (season === '가을') {
          if (type === 'maple') pal = ['#54140e', '#852118', '#bd3728', '#e85b38', '#ffa24d'];
          else if (type === 'birch') pal = ['#664312', '#94661b', '#c48f29', '#ebb93b', '#ffe066'];
          else pal = ['#4d3014', '#754a1f', '#a1692c', '#c98a3e', '#e6ad5c'];
        } else if (season === '겨울') {
          pal = ['#3c4b52', '#566970', '#7c9199', '#b8cad1', '#f0f7fa'];
        }

        const puffs = [
          { ox: -24, oy: 78, r: 18 },
          { ox: 24, oy: 76, r: 18 },
          { ox: 0, oy: 74, r: 21 },
          { ox: -30, oy: 62, r: 17 },
          { ox: 28, oy: 61, r: 17 },
          { ox: -14, oy: 52, r: 21 },
          { ox: 15, oy: 51, r: 20 },
          { ox: 0, oy: 36, r: 22 },
          { ox: -10, oy: 28, r: 15 },
          { ox: 11, oy: 29, r: 15 }
        ];

        puffs.forEach((pf) => {
          const pcx = cx + pf.ox;
          const pcy = pf.oy;
          for (let dy = -pf.r - 2; dy <= pf.r + 2; dy++) {
            for (let dx = -pf.r - 2; dx <= pf.r + 2; dx++) {
              const ang = Math.atan2(dy, dx);
              const ruffle = Math.sin(ang * 7 + pf.ox) * 2.1 + Math.cos(ang * 11 - pf.oy) * 1.4;
              const d = Math.hypot(dx, dy);
              if (d > pf.r + ruffle) continue;

              const pxX = pcx + dx;
              const pxY = pcy + dy;
              // 잎사귀 끝부분 자연스러운 투각(하늘 비침 구멍)
              if (d > pf.r - 1.8 && hash2d(pxX * 3, pxY * 3) > 0.62) continue;

              const sun = (-dy / pf.r) * 0.55 + (dx / pf.r) * 0.25 + (bayer(pxX, pxY) - 0.5) * 0.42;
              let idx = 2;
              if (sun < -0.35) idx = 0;
              else if (sun < -0.08) idx = 1;
              else if (sun < 0.22) idx = 2;
              else if (sun < 0.48) idx = 3;
              else idx = 4;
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
      const wind = (world.state.weather === 'breeze' ? 3.8 : 1.6) * t.scale;
      const sway = Math.sin(time * 1.5 + t.swayPhase) * wind;
      const bmps = this._getTreeBitmaps(t.type, season);

      const scale = P * t.scale;
      const dw = Math.round(bmps.W * scale);
      const dh = Math.round(bmps.H * scale);

      ctx.save();
      ctx.translate(Math.round(t.x), Math.round(t.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(8, 12, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(6, 6, 38 * t.scale, 15 * t.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const ox = Math.round(-dw / 2);
      const oy = Math.round(-dh + 15 * scale / P);
      ctx.drawImage(bmps.trunkC, ox, oy, dw, dh);
      ctx.drawImage(bmps.canopyC, Math.round(ox + sway), oy, dw, dh);

      ctx.restore();
    }

    // ========================================================================
    // 화강암·현무암 각면 균열 & 이끼 디테일 바위 캐시
    // ========================================================================
    _getRockCanvas(variant, mode) {
      const key = `${variant}_${mode}`;
      if (this.rockCache.has(key)) return this.rockCache.get(key);

      const W = 58;
      const H = 42;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const cx = 29;
      const cy = 26;
      const rx = 22;
      const ry = 14;

      for (let y = 4; y < H - 2; y++) {
        for (let x = 3; x < W - 3; x++) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / (y < cy ? ry * 1.18 : ry * 0.72);
          const ang = Math.atan2(dy, dx);
          const crag = Math.sin(ang * 5 + variant * 2.1) * 0.11 + Math.cos(ang * 8 - variant) * 0.06;
          const distR = Math.hypot(dx, dy);
          if (distR > 1.0 + crag) continue;

          if (distR > 0.92 + crag) {
            g.fillStyle = '#25292b';
            g.fillRect(x, y, 1, 1);
            continue;
          }

          // 암석 크랙 균열선 & 다면체 광원 셰이딩
          const crack = Math.abs((x - cx) * 0.45 + (y - cy) * 0.85 - Math.sin(x * 0.4) * 2.2) < 0.55 && distR < 0.75;
          const facet = (-dy * 0.58 - dx * 0.28) + (bayer(x, y) - 0.5) * 0.25;

          let col = '#667075';
          if (crack) col = '#343a3d';
          else if (facet > 0.34) col = '#9ea8ad';
          else if (facet > 0.10) col = '#7f8a8f';
          else if (facet < -0.22) col = '#444b4f';

          if (mode === 'moss' && dy < -0.15 + Math.sin(x * 0.5) * 0.18) {
            col = bayer(x, y) > 0.45 ? '#5d9451' : '#406e38';
          } else if (mode === 'snow' && dy < -0.12 + Math.cos(x * 0.45) * 0.16) {
            col = dy < -0.45 ? '#ffffff' : '#dceaf2';
          }

          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }

      // 주변 작은 조약돌 2개 디테일
      g.fillStyle = '#565e63';
      g.fillRect(6, 33, 5, 3);
      g.fillRect(46, 34, 4, 3);
      g.fillStyle = '#8c969c';
      g.fillRect(7, 33, 3, 1);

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

      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(2, 5, dw * 0.42, dh * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 10), dw, dh);
      ctx.restore();
    }

    // ========================================================================
    // 7. 세밀한 도트 채집물 & 야생동물 렌더러 (이모지 대신 순수 픽셀아트 도트로 통일!)
    // ========================================================================
    drawForageNode(ctx, world, f, time) {
      const item = window.NojiData.ITEMS[f.itemId];
      if (!item) return;
      const near = Math.hypot(world.state.player.x - f.x, world.state.player.y - f.y) < 95;
      const bobY = Math.sin(time * 2.5 + (f.bob || 0)) * 1.5;

      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (near && !window.NojiRenderer.zenMode) {
        ctx.strokeStyle = 'rgba(255, 236, 168, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 3, 16, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(0, Math.round(bobY));
      const id = f.itemId;

      if (id === 'twig' || id === 'driftwood') {
        const c1 = id === 'driftwood' ? '#a89f91' : '#734d2e';
        const c2 = id === 'driftwood' ? '#cfc7b8' : '#996b45';
        px(ctx, -8, -3, 16, 2, c1);
        px(ctx, -6, -4, 12, 1, c2);
        px(ctx, -2, -6, 5, 2, c1);
        px(ctx, 3, -2, 5, 2, c1);
      } else if (id === 'pinecone') {
        px(ctx, -4, -8, 8, 8, '#4a2f1b');
        px(ctx, -3, -10, 6, 2, '#634127');
        px(ctx, -3, -7, 2, 2, '#825838');
        px(ctx, 1, -7, 2, 2, '#825838');
        px(ctx, -1, -4, 3, 2, '#825838');
      } else if (id === 'birch_bark') {
        px(ctx, -7, -5, 14, 5, '#e8e2d5');
        px(ctx, -6, -6, 11, 2, '#ffffff');
        px(ctx, -4, -4, 3, 1, '#2b2825');
        px(ctx, 2, -3, 2, 1, '#2b2825');
      } else if (id === 'shiitake' || id === 'neungi_mushroom') {
        const cap = id === 'neungi_mushroom' ? '#4a372c' : '#8c5230';
        const capHi = id === 'neungi_mushroom' ? '#6e5344' : '#b56e45';
        px(ctx, -2, -5, 4, 5, '#ede2cf');
        px(ctx, -6, -9, 12, 5, cap);
        px(ctx, -4, -10, 8, 2, capHi);
        px(ctx, -2, -8, 2, 1, '#f5e6d3');
        px(ctx, 2, -7, 1, 1, '#f5e6d3');
      } else if (id === 'wild_berry') {
        px(ctx, -6, -6, 12, 6, '#2f6e36');
        px(ctx, -4, -8, 8, 4, '#438c4b');
        px(ctx, -3, -6, 2, 2, '#e03131');
        px(ctx, 1, -7, 2, 2, '#ff4d4d');
        px(ctx, 0, -4, 2, 2, '#c92a2a');
      } else if (id === 'clam' || id === 'marsh_snail') {
        const col = id === 'marsh_snail' ? '#2c3d35' : '#dfd6c7';
        px(ctx, -5, -5, 10, 5, col);
        px(ctx, -3, -7, 6, 2, id === 'marsh_snail' ? '#435c50' : '#f7f2e8');
      } else {
        // 참쑥 / 야생 허브 / 더덕 새싹
        px(ctx, -1, -5, 2, 5, '#3b6e33');
        px(ctx, -6, -8, 5, 3, '#529447');
        px(ctx, 1, -9, 5, 3, '#69b05b');
        px(ctx, -2, -11, 4, 4, '#7ec46e');
        if (id === 'coffee_herb') px(ctx, -1, -12, 3, 2, '#fff3bf');
      }
      ctx.restore();

      if (near && !window.NojiRenderer.zenMode) {
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff3cf';
        ctx.textAlign = 'center';
        ctx.fillText(item.name, 0, -20);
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
        const glow = 0.45 + Math.sin(time * 5.5 + w.life) * 0.4;
        ctx.fillStyle = `rgba(182, 255, 120, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, fy, 7, 0, Math.PI * 2);
        ctx.fill();
        px(ctx, -1, fy / P, 2, 2, '#f4ffd9');
        ctx.restore();
        return;
      }

      const hopY = Math.abs(Math.sin(w.hop || 0)) * 3.5;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, -Math.round(hopY));
      ctx.scale(w.facing || 1, 1);

      const id = w.id;
      if (id === 'water_deer' || id === 'roe_deer' || id === 'mountain_goat') {
        const fur = id === 'mountain_goat' ? '#7a7772' : '#b87d4b';
        const furHi = id === 'mountain_goat' ? '#9e9b95' : '#d69965';
        // 가는 네 다리 & 몸통 & 목 & 귀 & 흰 꼬리
        px(ctx, -7, -7, 2, 7, '#6e492a');
        px(ctx, -3, -7, 2, 7, '#875b36');
        px(ctx, 4, -7, 2, 7, '#6e492a');
        px(ctx, 7, -7, 2, 7, '#875b36');
        px(ctx, -8, -15, 17, 9, fur);
        px(ctx, -6, -15, 13, 4, furHi);
        px(ctx, -10, -14, 2, 4, '#ffffff'); // 하얀 엉덩이 반점
        px(ctx, 6, -23, 5, 10, fur);
        px(ctx, 7, -26, 7, 5, furHi);
        px(ctx, 6, -29, 2, 3, fur); // 쫑긋한 귀
        if (id === 'mountain_goat') px(ctx, 8, -31, 2, 3, '#2b2a29'); // 산양 뿔
        px(ctx, 11, -25, 1, 1, '#1a1718');
        px(ctx, 13, -24, 1, 1, '#261f1d');
      } else if (id === 'fox' || id === 'white_fox') {
        const main = id === 'white_fox' ? '#eef5fa' : '#d9652b';
        const shade = id === 'white_fox' ? '#cbd9e3' : '#a84719';
        // 풍성한 여우 꼬리 + 뾰족 귀 + 하얀 가슴털
        px(ctx, -14, -12, 8, 5, main);
        px(ctx, -16, -11, 3, 3, '#ffffff');
        px(ctx, -5, -5, 2, 5, '#2b211c');
        px(ctx, 4, -5, 2, 5, '#2b211c');
        px(ctx, -6, -12, 13, 7, main);
        px(ctx, -5, -12, 9, 2, shade);
        px(ctx, 4, -11, 4, 5, '#ffffff');
        px(ctx, 5, -17, 7, 6, main);
        px(ctx, 6, -20, 2, 3, shade);
        px(ctx, 9, -20, 2, 3, shade);
        px(ctx, 9, -15, 1, 1, '#1a1718');
        px(ctx, 12, -14, 1, 1, '#1a1718');
      } else if (id === 'otter') {
        // 1급수 수달 (매끈한 암갈색 유선형 몸통 & 긴 꼬리 & 하얀 수염 볼)
        px(ctx, -14, -5, 8, 3, '#4a3528');
        px(ctx, -7, -9, 14, 6, '#5c4232');
        px(ctx, -5, -9, 10, 2, '#785843');
        px(ctx, 5, -13, 6, 6, '#5c4232');
        px(ctx, 8, -10, 4, 3, '#e6d7c3');
        px(ctx, 9, -12, 1, 1, '#141210');
      } else if (id === 'squirrel') {
        // 도토리 든 청설모/다람쥐 & 말아 올린 큰 꼬리
        px(ctx, -8, -13, 5, 9, '#8c532b');
        px(ctx, -9, -11, 3, 6, '#b06d3c');
        px(ctx, -3, -9, 7, 7, '#a66332');
        px(ctx, 0, -13, 5, 5, '#bd743e');
        px(ctx, 1, -15, 2, 2, '#73421f');
        px(ctx, 3, -11, 1, 1, '#1a1718');
        px(ctx, 5, -8, 2, 2, '#5c3c20');
      } else if (id === 'sand_crab') {
        px(ctx, -5, -6, 10, 5, '#d95b38');
        px(ctx, -8, -8, 3, 3, '#f0754f');
        px(ctx, 5, -8, 3, 3, '#f0754f');
        px(ctx, -2, -8, 1, 2, '#1a1718');
        px(ctx, 2, -8, 1, 2, '#1a1718');
      } else {
        // 산참새 / 물총새 / 갈매기 / 수리부엉이
        const cBody = id === 'kingfisher' ? '#1598a8' : (id === 'seagull' ? '#f1f5f9' : (id === 'owl' ? '#6e5239' : '#9c6f4b'));
        const cBelly = id === 'kingfisher' ? '#e86f2c' : '#f5ede0';
        const hBody = id === 'owl' ? 11 : 7;
        px(ctx, -2, -3, 1, 3, '#8c5e38');
        px(ctx, 1, -3, 1, 3, '#8c5e38');
        px(ctx, -5, -3 - hBody, 9, hBody, cBody);
        px(ctx, -1, -2 - hBody + 2, 5, hBody - 2, cBelly);
        px(ctx, 2, -5 - hBody, 2, 2, '#1a1718');
        px(ctx, 4, -4 - hBody, 3, 2, '#f59f00');
      }

      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        if (!w.observed) {
          ctx.font = 'bold 11px "Pretendard", sans-serif';
          ctx.fillStyle = '#ffe999';
          ctx.textAlign = 'center';
          ctx.fillText('✨NEW', 0, -34 - hopY);
        } else if (w.interacted) {
          ctx.font = '12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('💚', 0, -32 - hopY);
        }
      }
      ctx.restore();
    }

    // ========================================================================
    // 8. 야간 야생 멧돼지 & 반달가슴곰 초정밀 도트 (P=1.5 털 질감 & 근육 명암!)
    // ========================================================================
    drawThreat(ctx, world, time) {
      const th = world.threat;
      if (!th || !th.active) return;
      const isBear = th.type === 'bear';
      const runCycle = Math.sin(time * (th.charging ? 22 : 12));
      const hop = Math.abs(runCycle) * 3;

      ctx.save();
      ctx.translate(Math.round(th.x), Math.round(th.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.ellipse(0, 8, isBear ? 42 : 27, isBear ? 14 : 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(th.facing || 1, 1);

      if (!isBear) {
        // 야생 멧돼지 (갈기 털 톱니 + 근육질 어깨 + 굽 다리 + 흰 어금니 엄니!)
        const ls = Math.round(runCycle * 4.5);
        px(ctx, -16 + ls, -9 - hop, 5, 11, '#211815');
        px(ctx, -8 - ls, -9 - hop, 5, 11, '#2e221e');
        px(ctx, 7 - ls, -9 - hop, 5, 11, '#211815');
        px(ctx, 13 + ls, -9 - hop, 5, 11, '#2e221e');

        px(ctx, -21, -26 - hop, 39, 19, '#332621');
        px(ctx, -18, -24 - hop, 32, 14, '#473630');
        px(ctx, -12, -22 - hop, 22, 9, '#5c463e');
        // 등줄기 뻣뻣한 갈기 톱니 도트
        for (let bx = -17; bx <= 12; bx += 4) {
          px(ctx, bx, -30 - hop, 3, 4, '#1f1613');
        }
        // 머리 & 주둥이 & 날카로운 상아 엄니 & 붉은 눈
        px(ctx, 13, -25 - hop, 14, 14, '#362823');
        px(ctx, 25, -19 - hop, 6, 7, '#6e5049');
        px(ctx, 29, -18 - hop, 2, 4, '#241917');
        px(ctx, 24, -15 - hop, 5, 2, '#f7efe0');
        px(ctx, 27, -19 - hop, 2, 5, '#ffffff');
        px(ctx, 20, -21 - hop, 3, 2, '#ff3b30');
        px(ctx, 14, -29 - hop, 4, 4, '#261c18');
      } else {
        // 압도적인 지리산·설악 반달가슴곰 (두툼한 어깨 혹 + 털 결 명암 + 가슴 반달 무늬 + 발톱!)
        const ls = Math.round(runCycle * 5);
        px(ctx, -26 + ls, -14 - hop, 11, 17, '#16141a');
        px(ctx, -11 - ls, -13 - hop, 11, 17, '#232029');
        px(ctx, 8 - ls, -14 - hop, 11, 17, '#16141a');
        px(ctx, 19 + ls, -13 - hop, 11, 17, '#232029');
        // 날카로운 흰 곰 발톱
        px(ctx, 29 + ls, 2 - hop, 3, 2, '#dee2e6');

        // 육중한 몸통 & 등 근육 혹
        px(ctx, -32, -45 - hop, 58, 33, '#1c1921');
        px(ctx, -28, -42 - hop, 50, 27, '#282430');
        px(ctx, -18, -49 - hop, 32, 8, '#332e3d');
        px(ctx, -20, -39 - hop, 36, 18, '#302b3a');
        // 선명한 흰색 V자 반달 가슴 무늬!
        px(ctx, 18, -31 - hop, 8, 4, '#f7f1e6');
        px(ctx, 22, -27 - hop, 6, 6, '#ffffff');

        // 곰 머리 & 둥근 귀 & 갈색 주둥이 & 송곳니
        px(ctx, 20, -47 - hop, 19, 19, '#1e1b24');
        px(ctx, 21, -52 - hop, 6, 6, '#2f2b38');
        px(ctx, 31, -52 - hop, 6, 6, '#2f2b38');
        px(ctx, 36, -40 - hop, 9, 9, '#7d614f');
        px(ctx, 43, -40 - hop, 3, 3, '#121014');
        px(ctx, 37, -33 - hop, 6, 3, '#ffffff');
        px(ctx, 32, -43 - hop, 3, 2, '#ff4500');
      }

      ctx.restore();

      if (!isBear) {
        const bw = 56;
        const ratio = Math.max(0, th.hp / th.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(-bw / 2, -62, bw, 7);
        ctx.fillStyle = '#ff6b4a';
        ctx.fillRect(-bw / 2 + 2, -60, Math.round((bw - 4) * ratio), 3);
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffd6cc';
        ctx.textAlign = 'center';
        ctx.fillText('🐗 야생 멧돼지 [도끼 공격!]', 0, -69);
      } else {
        ctx.font = 'bold 13.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#ff6b6b';
        ctx.textAlign = 'center';
        ctx.fillText('🐻 반달가슴곰!! [무조건 🚙지프로 도망!!]', 0, -96);
      }

      ctx.restore();
    }

    // ========================================================================
    // 9. 이웃 캠퍼 NPC 미니 박지 (0.75배 캐릭터 스케일 · P=1.5 세밀 도트!)
    // ========================================================================
    drawNPCCamp(ctx, world, time) {
      const npc = world.npcVisit;
      if (!npc || !npc.active) return;
      const isHeroine = npc.isHeroine;
      const info = isHeroine
        ? { name: '한서연', coatColor: '#d99b38', coatLight: '#f2ead8', hatColor: '#4a2e20' }
        : (window.NojiData.NPCS.find((n) => n.id === npc.npcId) || window.NojiData.NPCS[0]);

      ctx.save();
      ctx.translate(Math.round(npc.x), Math.round(npc.y));
      ctx.imageSmoothingEnabled = false;

      // 실존 힐레베르그 알락 스타일 백패킹 텐트
      const bmp = this._getTentCanvas('alpine_tent', isHeroine ? 'pendleton_navajo' : 'forest_olive', true);
      ctx.drawImage(bmp, -168, -124, Math.round(bmp.width * 1.25), Math.round(bmp.height * 1.25));

      // 돌담 모닥불 & 부시크래프트 삼각대 스텐 주전자
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
        px(ctx, Math.round(Math.cos(a) * 9), Math.round(3 + Math.sin(a) * 4), 4, 3, '#6c757d');
        px(ctx, Math.round(Math.cos(a) * 9), Math.round(2 + Math.sin(a) * 4), 3, 1, '#adb5bd');
      }
      ctx.strokeStyle = '#868e96';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, 7); ctx.lineTo(0, -24);
      ctx.moveTo(14, 7); ctx.lineTo(0, -24);
      ctx.stroke();
      this._drawPixelFlame(ctx, 0, 2, 0.78, 'warm', time);

      // 통나무 벤치 2개 (수피 & 나이테 단면 디테일)
      px(ctx, 20, 1, 20, 7, '#5c3d24');
      px(ctx, 20, 0, 20, 2, '#9c6e46');
      px(ctx, -40, 1, 20, 7, '#5c3d24');
      px(ctx, -40, 0, 20, 2, '#9c6e46');

      if (isHeroine) {
        ctx.restore();
        this.drawSeoyeon(ctx, world, { x: npc.x - 44, y: npc.y + 5, facing: 1, pose: 'sit', vx: 0, vy: 0 }, time);
        ctx.save();
        ctx.translate(Math.round(npc.x), Math.round(npc.y));
        const dH = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
        if (dH < 340 && !window.NojiRenderer.zenMode) {
          ctx.font = 'bold 12.5px "Pretendard", sans-serif';
          ctx.fillStyle = '#ffe9b3';
          ctx.textAlign = 'center';
          ctx.fillText('💛 백패커 한서연 — [다가가 대화·식사 나누기]', 0, -96);
        }
        ctx.restore();
        return;
      }

      // 0.75배 스케일 일반 캠퍼 NPC 착석 도트
      ctx.save();
      ctx.translate(-44, 4);
      px(ctx, -6, -12, 13, 7, '#495057');
      px(ctx, 4, -5, 9, 4, '#3b2a1e');
      px(ctx, -9, -30, 15, 18, info.coatColor);
      px(ctx, -4, -28, 9, 10, info.coatLight);
      px(ctx, -6, -42, 12, 11, '#f0c4a0');
      px(ctx, 3, -38, 2, 3, '#1c1824');
      px(ctx, 3, -38, 1, 1, '#ffffff');
      px(ctx, -8, -46, 16, 5, info.hatColor);
      px(ctx, 7, -24, 6, 6, '#dee2e6');
      ctx.restore();

      const d = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
      if (d < 340 && !window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe9b3';
        ctx.textAlign = 'center';
        ctx.fillText(`🏕️ ${info.name} — [같이 먹고 마시기]`, 0, -92);
      }

      ctx.restore();
    }

    // ========================================================================
    // 10. 자작나무 숲 스몰웨딩 & 중환자실(ICU) 시네마틱 픽셀 씬 (세밀 도트 업그레이드!)
    // ========================================================================
    drawWeddingScene(canvas, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width; // 480
      const H = canvas.height; // 270
      const S = 2;
      ctx.imageSmoothingEnabled = false;

      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.65);
      sky.addColorStop(0, '#181633');
      sky.addColorStop(0.55, '#3b284d');
      sky.addColorStop(1, '#8c5356');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 밤하늘 잔별
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#fff3bf' : 'rgba(255,255,255,0.65)';
        ctx.fillRect((i * 97) % W, (i * 41) % Math.floor(H * 0.52), 2, 2);
      }

      ctx.fillStyle = '#345237';
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
      ctx.fillStyle = '#486e4b';
      ctx.fillRect(0, H * 0.62, W, 6);

      // 자작나무 기둥 숲
      [28, 66, 404, 442].forEach((bx) => {
        ctx.fillStyle = '#ebe7df';
        ctx.fillRect(bx, 12, 12, 162);
        ctx.fillStyle = '#c9c4ba';
        ctx.fillRect(bx, 12, 3, 162);
        ctx.fillStyle = '#2d2a27';
        ctx.fillRect(bx + 2, 46, 6, 2);
        ctx.fillRect(bx + 4, 88, 6, 2);
        ctx.fillRect(bx + 1, 126, 5, 2);
      });

      // 스트링 가랜드 전구
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(36, 44);
      ctx.quadraticCurveTo(W / 2, 90, W - 36, 44);
      ctx.stroke();
      for (let i = 1; i <= 11; i++) {
        const lx = 36 + ((W - 72) * i) / 12;
        const t = (i / 12 - 0.5) * 2;
        const ly = 67 - t * t * 23;
        ctx.fillStyle = (i + Math.floor(time * 4)) % 2 === 0 ? '#fff3bf' : '#ffc078';
        ctx.beginPath();
        ctx.arc(lx, ly, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 배경 노르디스크 아스가르드 벨텐트 (나바호 스킨)
      const bmp = this._getTentCanvas('bell_tent', 'pendleton_navajo', true);
      ctx.drawImage(bmp, Math.round(W / 2 - 115), 62, 230, 148);

      // 플라워 웨딩 우드 아치
      px(ctx, 96, 48, 3, 52, '#8c5e38', S);
      px(ctx, 141, 48, 3, 52, '#8c5e38', S);
      px(ctx, 94, 45, 52, 4, '#528249', S);
      [98, 106, 114, 122, 130, 138].forEach((fx, idx) => {
        px(ctx, fx, 44, 4, 4, idx % 2 === 0 ? '#ffccd5' : '#fff3bf', S);
      });

      // 신랑 주인공 & 신부 한서연 세밀 도트
      px(ctx, 107, 86, 7, 16, '#2b3856', S);
      px(ctx, 106, 73, 10, 14, '#3b4b6b', S);
      px(ctx, 113, 75, 3, 2, '#e03131', S);
      px(ctx, 107, 63, 9, 10, '#f2c6a2', S);
      px(ctx, 113, 67, 2, 2, '#1c1824', S);
      px(ctx, 106, 59, 11, 5, '#221d2b', S);

      px(ctx, 124, 83, 13, 19, '#fff9f2', S);
      px(ctx, 126, 73, 9, 11, '#ffffff', S);
      px(ctx, 126, 63, 9, 10, '#f7d2b5', S);
      px(ctx, 127, 67, 2, 2, '#1c1824', S);
      px(ctx, 125, 59, 11, 5, '#593726', S);
      px(ctx, 132, 61, 8, 15, 'rgba(255,255,255,0.68)', S);
      px(ctx, 119, 79, 5, 5, '#ff8787', S);
      px(ctx, 120, 83, 3, 3, '#528249', S);

      const hy = 108 + Math.sin(time * 4) * 4;
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💍', W / 2, hy);

      for (let i = 0; i < 26; i++) {
        const pxX = ((i * 73 + time * 30) % W);
        const pxY = ((i * 47 + time * 42) % H);
        ctx.fillStyle = i % 2 === 0 ? '#ffd6e0' : '#fff3bf';
        ctx.fillRect(pxX, pxY, 3, 3);
      }
    }

    drawICUScene(canvas, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      const S = 3;

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#131d29';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1b2a38';
      ctx.fillRect(0, 0, W, H * 0.68);
      ctx.fillStyle = '#16222e';
      ctx.fillRect(0, H * 0.68, W, H * 0.32);

      px(ctx, 18, 10, 34, 32, '#0c1322', S);
      px(ctx, 17, 9, 36, 2, '#3a4e63', S);
      px(ctx, 17, 41, 36, 3, '#3a4e63', S);
      px(ctx, 34, 10, 2, 32, '#3a4e63', S);
      px(ctx, 43, 15, 5, 5, '#fff0b8', S);

      px(ctx, 112, 12, 36, 26, '#2b3947', S);
      px(ctx, 114, 14, 32, 20, '#071410', S);
      px(ctx, 127, 38, 6, 24, '#3d4d5c', S);

      ctx.strokeStyle = '#3dff7e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let sx = 0; sx < 92; sx++) {
        const phase = ((sx + time * 58) % 36) / 36;
        let dy = 0;
        if (phase > 0.42 && phase < 0.47) dy = -4;
        else if (phase >= 0.47 && phase < 0.51) dy = 5;
        else if (phase >= 0.51 && phase < 0.57) dy = -18;
        else if (phase >= 0.57 && phase < 0.62) dy = 8;
        else if (phase >= 0.68 && phase < 0.78) dy = -5;
        const wx = 115 * S + sx;
        const wy = 25 * S + dy;
        if (sx === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#3dff7e';
      ctx.fillText('HR 96', 116 * S, 19 * S);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillText('SpO2 98%', 116 * S, 32 * S);

      px(ctx, 60, 14, 1, 56, '#8fa3b5', S);
      px(ctx, 56, 14, 9, 1, '#8fa3b5', S);
      px(ctx, 55, 16, 5, 10, '#cbeeff', S);
      const dropY = 27 + Math.floor((time * 4) % 5);
      px(ctx, 57, dropY, 1, 2, '#ffffff', S);

      px(ctx, 98, 8, 2, 22, '#607487', S);
      px(ctx, 98, 28, 1, 16, '#c2d1de', S);
      px(ctx, 36, 42, 4, 30, '#7e92a6', S);
      px(ctx, 108, 48, 4, 24, '#7e92a6', S);
      px(ctx, 38, 56, 72, 6, '#dce6f0', S);
      px(ctx, 38, 62, 72, 4, '#516578', S);
      px(ctx, 41, 50, 14, 6, '#ffffff', S);

      px(ctx, 44, 44, 11, 8, '#221c2b', S);
      px(ctx, 46, 46, 10, 7, '#f0c4a0', S);
      px(ctx, 45, 43, 11, 4, '#f5f8fa', S);
      px(ctx, 51, 44, 2, 2, '#e85d5d', S);
      px(ctx, 52, 48, 2, 1, '#1c1824', S);
      px(ctx, 54, 49, 4, 4, 'rgba(180, 235, 255, 0.78)', S);

      px(ctx, 55, 51, 16, 6, '#7cb5d9', S);
      px(ctx, 64, 51, 34, 7, '#e8f1f7', S);
      px(ctx, 58, 52, 11, 4, '#ffffff', S);
      px(ctx, 86, 47, 7, 5, '#ffffff', S);
      px(ctx, 91, 43, 11, 5, '#f2f6fa', S);
      px(ctx, 99, 40, 5, 6, '#ffffff', S);
      px(ctx, 103, 41, 2, 3, '#f0c4a0', S);
    }

    // ========================================================================
    // 11. 절경 전망대 이정표 · 초희귀 분실물(RTX5090/금반지/지갑) · 반려견 초코 · UFO · 산신령
    // ========================================================================
    drawViewpointLandmark(ctx, world, time) {
      const vp = world.viewpoint;
      if (!vp) return;
      const d = Math.hypot(world.state.player.x - vp.x, world.state.player.y - vp.y);

      ctx.save();
      ctx.translate(Math.round(vp.x), Math.round(vp.y));
      ctx.imageSmoothingEnabled = false;

      // 나무 전망 데크 발판 & 소원 돌탑 + 국립공원 우드 이정표!
      px(ctx, -26, -6, 52, 12, '#5c3e26');
      for (let sx = -24; sx <= 20; sx += 6) {
        px(ctx, sx, -5, 5, 10, '#825938');
      }
      // 안전 통나무 난간
      px(ctx, -25, -18, 3, 14, '#4a311d');
      px(ctx, 22, -18, 3, 14, '#4a311d');
      px(ctx, -26, -18, 52, 2, '#996b45');

      // 우측 정겨운 소원 돌탑 (Cairn)
      px(ctx, 30, -3, 10, 5, '#6c757d');
      px(ctx, 31, -7, 8, 4, '#868e96');
      px(ctx, 32, -10, 6, 3, '#adb5bd');
      px(ctx, 34, -12, 3, 2, '#dee2e6');

      // 좌측 우드 표지판
      px(ctx, -34, -30, 3, 28, '#5c3d24');
      px(ctx, -42, -32, 20, 8, '#7a5230');
      px(ctx, -40, -30, 16, 4, '#e9d8b8');

      if (!window.NojiRenderer.zenMode) {
        const bob = Math.sin(time * 3) * 3;
        ctx.font = 'bold 12.5px "Pretendard", sans-serif';
        ctx.fillStyle = d < 180 ? '#ffe066' : '#f8f9fa';
        ctx.textAlign = 'center';
        ctx.fillText(`📸 ${vp.title}`, 0, -56 + bob);
        if (d < 160) {
          ctx.font = '11.5px "Pretendard", sans-serif';
          ctx.fillStyle = '#ffd8a8';
          ctx.fillText('[Space / 우측 터치로 절경 감상 & 사진 촬영]', 0, -40 + bob);
        }
      }

      ctx.restore();
    }

    drawTreasureNode(ctx, world, time) {
      const tr = world.treasureSpot;
      if (!tr || !tr.active) return;

      // 아직 땅속에 묻혀 있는 경우: 금속탐지기가 켜져 있고 220px 이내일 때만 희미한 파동 표시
      if (!tr.uncovered) {
        if (world.detectorOn && Math.hypot(world.state.player.x - tr.x, world.state.player.y - tr.y) < 230) {
          const pulse = (time * 2.2) % 1;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 212, 59, ${1 - pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(tr.x, tr.y, 8 + pulse * 26, 4 + pulse * 13, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        return;
      }

      ctx.save();
      ctx.translate(Math.round(tr.x), Math.round(tr.y));
      ctx.imageSmoothingEnabled = false;

      // 황금빛 후광 서클
      const glowA = 0.35 + Math.sin(time * 5) * 0.2;
      ctx.fillStyle = `rgba(255, 215, 70, ${glowA})`;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const id = tr.treasureId;
      if (id === 'rtx_5090') {
        // 미개봉 GeForce RTX 5090 파운더스 블랙&그린 박스!
        px(ctx, -11, -11, 22, 12, '#181a1d');
        px(ctx, -11, -11, 22, 3, '#74b816'); // NVIDIA 시그니처 그린 띠!
        px(ctx, -7, -6, 14, 4, '#495057');
        px(ctx, -2, -5, 4, 2, '#94d82d');
      } else if (id === 'lost_wallet') {
        // 두툼한 가죽 지갑 & 삐져나온 오만원권 신사임당 노란 지폐!
        px(ctx, -8, -8, 16, 9, '#4a2c18');
        px(ctx, -7, -7, 14, 7, '#6e4225');
        px(ctx, -5, -10, 10, 3, '#f2c94c'); // 오만원권 다발!
        px(ctx, 3, -5, 2, 2, '#ffd43b'); // 금장 버클
      } else if (id === 'gold_ring') {
        // 반짝이는 24K 순금 반지!
        px(ctx, -5, -7, 10, 7, '#f59f00');
        px(ctx, -3, -5, 6, 3, '#3b5733');
        px(ctx, -4, -8, 8, 2, '#ffe066');
        px(ctx, -1, -10, 3, 3, '#ffffff'); // 보석/금광 스파클
      } else if (id === 'wild_ginseng') {
        // 빨간 열매 달린 천종산삼(오엽삼)!
        px(ctx, -1, -8, 2, 8, '#407a38');
        px(ctx, -8, -10, 16, 4, '#58a64e');
        px(ctx, -2, -13, 4, 3, '#e03131'); // 진홍빛 산삼 열매(딸)!
      } else {
        // 푸른 오로라 운석 조각
        px(ctx, -7, -9, 14, 10, '#2b2d42');
        px(ctx, -5, -8, 9, 6, '#4cc9f0');
        px(ctx, -2, -6, 4, 3, '#f72585');
      }

      // 반짝이는 별빛 스파클 도트
      const sp = Math.floor(time * 6) % 3;
      px(ctx, -12 + sp * 9, -15 - (sp % 2) * 3, 2, 2, '#ffffff');

      if (!window.NojiRenderer.zenMode) {
        const tInfo = window.NojiData.TREASURES.find((x) => x.id === id);
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe066';
        ctx.textAlign = 'center';
        ctx.fillText(`✨ ${tInfo ? tInfo.name.split(' ').slice(-2).join(' ') : '수상한 발견물'}!`, 0, -26);
      }

      ctx.restore();
    }

    drawCampDog(ctx, dog, isStray, time) {
      if (!dog) return;
      const isSleep = dog.pose === 'sleep';
      const isWalk = !isSleep && Math.hypot(dog.vx || 0, dog.vy || 0) > 4;
      const hop = isWalk ? Math.abs(Math.sin(time * 14)) * 2.2 : 0;
      const wag = Math.round(Math.sin(time * 16) * 2);

      ctx.save();
      ctx.translate(Math.round(dog.x), Math.round(dog.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(8, 10, 14, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(dog.facing || 1, 1);

      if (isSleep) {
        // 화로 옆에서 동그랗게 몸을 말고 잠든 초코!
        px(ctx, -9, -8, 18, 9, '#c9823b');
        px(ctx, -7, -9, 13, 6, '#e09b52');
        px(ctx, 3, -7, 6, 5, '#f7e6cf');
        px(ctx, 5, -5, 2, 1, '#1c1922');
      } else {
        const oy = -Math.round(hop);
        // 말아 올린 복슬복슬 시바·진도 꼬리 살랑살랑!
        px(ctx, -12, -16 + oy + wag * 0.4, 5, 6, '#c9823b');
        px(ctx, -13, -15 + oy + wag * 0.4, 3, 4, '#f7e6cf');
        // 네 다리
        const st = isWalk ? Math.round(Math.sin(time * 14) * 3) : 0;
        px(ctx, -7 + st, -6 + oy, 3, 7, '#b5712e');
        px(ctx, -2 - st, -6 + oy, 3, 7, '#d99148');
        px(ctx, 4 - st, -6 + oy, 3, 7, '#b5712e');
        px(ctx, 7 + st, -6 + oy, 3, 7, '#d99148');
        // 포동포동 황구 몸통 & 하얀 가슴털 & 빨간 캠핑 스카프(입양 후!)
        px(ctx, -8, -14 + oy, 17, 9, '#d99148');
        px(ctx, -6, -14 + oy, 12, 3, '#c47b35');
        px(ctx, 4, -12 + oy, 6, 6, '#f7e6cf');
        if (!isStray) {
          px(ctx, 3, -14 + oy, 5, 3, '#e03131'); // 귀여운 레드 반다나 스카프!
        }
        // 머리 & 쫑긋 삼각 귀 & 까만 코
        px(ctx, 4, -21 + oy, 9, 8, '#d99148');
        px(ctx, 8, -18 + oy, 6, 5, '#f7e6cf');
        px(ctx, 4, -25 + oy, 3, 4, '#b5712e');
        px(ctx, 9, -25 + oy, 3, 4, '#b5712e');
        px(ctx, 9, -19 + oy, 2, 2, '#18161a');
        px(ctx, 13, -18 + oy, 2, 2, '#18161a');
      }

      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 11.5px "Pretendard", sans-serif';
        ctx.fillStyle = isStray ? '#ffd43b' : '#ffe8cc';
        ctx.textAlign = 'center';
        ctx.fillText(isStray ? '🐕 배고픈 강아지 [밥 주기!]' : '🐕 반려견 초코', 0, -44);
      }

      ctx.restore();
    }

    drawUFOEvent(ctx, world, time) {
      const ufo = world.ufoEvent;
      if (!ufo || !ufo.active) return;

      ctx.save();
      ctx.translate(Math.round(ufo.x), Math.round(ufo.y));
      ctx.imageSmoothingEnabled = false;

      const hoverY = Math.sin(time * 3.0) * 6;

      // 에메랄드 트랙터 빔 광선!
      const beamGrad = ctx.createLinearGradient(0, -68 + hoverY, 0, 26);
      beamGrad.addColorStop(0, 'rgba(56, 217, 169, 0.50)');
      beamGrad.addColorStop(1, 'rgba(56, 217, 169, 0.04)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-14, -66 + hoverY);
      ctx.lineTo(14, -66 + hoverY);
      ctx.lineTo(44, 24);
      ctx.lineTo(-44, 24);
      ctx.closePath();
      ctx.fill();

      // 공중 부양 소형 원반형 UFO 본체 & 투명 돔!
      ctx.save();
      ctx.translate(0, Math.round(-72 + hoverY));
      px(ctx, -16, -15, 32, 11, '#74ebd5');
      px(ctx, -12, -17, 24, 9, '#c3fae8');
      px(ctx, -34, -6, 68, 8, '#868e96');
      px(ctx, -40, -3, 80, 5, '#ced4da');
      px(ctx, -26, 2, 52, 4, '#495057');
      // 회전하는 네온 림 라이트!
      for (let i = -3; i <= 3; i++) {
        const on = (i + Math.floor(time * 8)) % 2 === 0;
        px(ctx, i * 10 - 2, -2, 4, 3, on ? '#38d9a9' : '#da77f2');
      }
      ctx.restore();

      // 은박 보온담요를 두르고 부들부들 떠는 귀여운 그레이 외계인 백패커 👽!
      const shiver = Math.round(Math.sin(time * 28) * 1);
      ctx.save();
      ctx.translate(Math.round(ufo.alienX - ufo.x + shiver), Math.round(ufo.alienY - ufo.y));
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 바스락거리는 은박 비상 보온담요 망토
      px(ctx, -8, -20, 16, 17, '#adb5bd');
      px(ctx, -6, -19, 12, 14, '#e9ecef');
      px(ctx, -3, -17, 5, 11, '#ffffff');
      // 초록빛 외계인 손 & 커다란 머리 & 까만 아몬드 눈!
      px(ctx, -4, -3, 3, 4, '#63e6be');
      px(ctx, 2, -3, 3, 4, '#63e6be');
      px(ctx, -9, -35, 18, 15, '#63e6be');
      px(ctx, -7, -37, 14, 4, '#96f2d7');
      // 왕방울 검은 눈동자 + 별빛 반사광
      px(ctx, -7, -30, 5, 6, '#101419');
      px(ctx, 2, -30, 5, 6, '#101419');
      px(ctx, -6, -29, 2, 2, '#ffffff');
      px(ctx, 3, -29, 2, 2, '#ffffff');

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#96f2d7';
        ctx.textAlign = 'center';
        ctx.fillText('👽 불시착한 외계인 캠퍼 [음식·불 나눠주기!]', 0, -64);
      }
      ctx.restore();

      ctx.restore();
    }

    drawMountainSpirit(ctx, world, time) {
      const sp = world.spiritEvent;
      if (!sp || !sp.active) return;

      ctx.save();
      ctx.translate(Math.round(sp.x), Math.round(sp.y));
      ctx.imageSmoothingEnabled = false;

      const floatY = Math.sin(time * 2.4) * 4;
      // 신비로운 물안개 구름 받침대
      ctx.fillStyle = 'rgba(225, 245, 255, 0.58)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, Math.round(floatY));
      // 도포 자락 & 긴 백수염 & 금도끼·은도끼!
      px(ctx, -11, -32, 22, 30, '#e9ecef');
      px(ctx, -9, -31, 18, 26, '#ffffff');
      px(ctx, -11, -22, 22, 3, '#3bc9db'); // 옥빛 도포 띠
      px(ctx, -6, -44, 12, 12, '#f2c6a2');
      px(ctx, -5, -35, 10, 13, '#f8f9fa'); // 풍성한 흰 수염!
      px(ctx, -8, -48, 16, 5, '#dee2e6'); // 상투관
      // 왼손의 번쩍이는 금도끼 & 오른손의 은도끼!
      px(ctx, -18, -34, 2, 14, '#8c5a32');
      px(ctx, -22, -35, 6, 6, '#ffd43b');
      px(ctx, 16, -34, 2, 14, '#8c5a32');
      px(ctx, 16, -35, 6, 6, '#e9ecef');
      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff3bf';
        ctx.textAlign = 'center';
        ctx.fillText('🌫️ 물안개 산신령 — "이 금도끼가 네 도끼냐?"', 0, -84 + floatY);
      }
      ctx.restore();
    }

    // ========================================================================
    // 12. 절경 전망대 풀스크린 와이드 파노라마 도트 시네마틱 (480x260 · 실시간 시간/날씨/동행 반영!)
    // ========================================================================
    drawScenicVista(canvas, world, time, overridePhoto) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 480
      const H = canvas.height; // 260
      ctx.imageSmoothingEnabled = false;

      const spotId = overridePhoto ? overridePhoto.spotId : world.state.currentSpotId;
      const tod = overridePhoto ? overridePhoto.timeOfDay : world.state.timeOfDay;
      const weather = overridePhoto ? overridePhoto.weather : world.state.weather;
      const withSeoyeon = overridePhoto ? overridePhoto.withSeoyeon : world.isSeoyeonPresent();
      const withChild = overridePhoto ? overridePhoto.withChild : Boolean(world.state.family?.hasChild);
      const withDog = overridePhoto ? overridePhoto.withDog : Boolean(world.state.family?.hasDog);

      const isNight = tod >= 19.2 || tod < 5.2;
      const isDawn = tod >= 5.2 && tod <= 8.2;
      const isSunset = tod >= 16.5 && tod < 19.2;

      // 1) 시간대별 파노라마 하늘 그라데이션
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.68);
      if (isNight) {
        sky.addColorStop(0, '#090d1f');
        sky.addColorStop(0.55, '#192247');
        sky.addColorStop(1, '#2b3a63');
      } else if (isDawn) {
        sky.addColorStop(0, '#2c3e6b');
        sky.addColorStop(0.55, '#9c6b82');
        sky.addColorStop(1, '#ffd8a8');
      } else if (isSunset) {
        sky.addColorStop(0, '#2c224a');
        sky.addColorStop(0.5, '#b84a4a');
        sky.addColorStop(1, '#ffa94d');
      } else {
        sky.addColorStop(0, '#3378b8');
        sky.addColorStop(0.6, '#74b3e3');
        sky.addColorStop(1, '#d0ebff');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 별밤 은하수 & 유성 / 일출·노을 태양
      if (isNight) {
        for (let i = 0; i < 95; i++) {
          const sx = (i * 89 + 13) % W;
          const sy = (i * 53 + 7) % Math.floor(H * 0.56);
          const tw = (i + Math.floor(time * 3)) % 4 === 0;
          ctx.fillStyle = tw ? '#fff9db' : 'rgba(255,255,255,0.68)';
          ctx.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
        }
        // 은하수 아치 성운
        ctx.fillStyle = 'rgba(165, 195, 255, 0.14)';
        for (let x = 0; x < W; x += 4) {
          const my = 32 + Math.sin(x * 0.009) * 28;
          ctx.fillRect(x, my, 4, 34);
        }
        // 보름달
        ctx.fillStyle = '#fff3bf';
        ctx.beginPath();
        ctx.arc(386, 48, 17, 0, Math.PI * 2);
        ctx.fill();
      } else if (isDawn || isSunset) {
        ctx.fillStyle = isDawn ? '#ffe8a3' : '#ff6b4a';
        ctx.beginPath();
        ctx.arc(isDawn ? 350 : 140, 108, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2) 6대 노지 스팟별 시그니처 원경 파노라마!
      if (spotId === 'taean_beach') {
        // 서해 수평선 & 할미할아비 쌍바위섬 & 윤슬 바닷물결
        ctx.fillStyle = isNight ? '#132742' : (isSunset ? '#5e2c4d' : '#1f5e8a');
        ctx.fillRect(0, 118, W, 90);
        for (let y = 122; y < 195; y += 5) {
          const shimmerW = 48 - (y - 122) * 0.3;
          const sx = (isDawn ? 350 : (isSunset ? 140 : 240)) + Math.sin(time * 2 + y) * 8;
          ctx.fillStyle = isSunset ? 'rgba(255, 175, 95, 0.65)' : 'rgba(255, 245, 200, 0.45)';
          ctx.fillRect(Math.round(sx - shimmerW / 2), y, Math.round(shimmerW), 2);
        }
        // 할미·할아비 바위섬 실루엣
        ctx.fillStyle = '#292736';
        ctx.fillRect(118, 92, 28, 30);
        ctx.fillRect(124, 82, 16, 12);
        ctx.fillRect(156, 98, 20, 24);
      } else {
        // 다중 레이어 강원 산그리메 능선
        const mCols = spotId === 'daegwallyeong_snow'
          ? ['#8fa3b5', '#b8cad6', '#e6f0f5']
          : (isNight ? ['#162038', '#1e2d47', '#253952'] : ['#4a6580', '#3d596b', '#2f4d46']);

        [0, 1, 2].forEach((layer) => {
          ctx.fillStyle = mCols[layer];
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 8) {
            const mh = 96 + layer * 24 + Math.sin(x * 0.012 + layer * 1.9) * (22 - layer * 4) + Math.cos(x * 0.027 - layer) * 10;
            ctx.lineTo(x, mh);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fill();
        });

        if (spotId === 'hongcheon_river' || spotId === 'yeongwol_valley') {
          // 협곡 사이로 굽이치는 에메랄드 강물!
          ctx.fillStyle = isNight ? '#244b6b' : '#3899a6';
          for (let y = 136; y < 205; y += 2) {
            const rx = 245 + Math.sin(y * 0.075) * 65;
            const rw = 26 + (y - 136) * 1.1;
            ctx.fillRect(Math.round(rx - rw / 2), y, Math.round(rw), 2);
          }
        }

        if (spotId === 'inje_birch') {
          // 원경에 빼곡히 빛나는 순백 자작나무 군락
          for (let bx = 24; bx < W - 24; bx += 11) {
            ctx.fillStyle = '#edeae4';
            ctx.fillRect(bx, 138 + (bx % 5) * 4, 2, 26);
            ctx.fillStyle = isSunset ? '#f08c2e' : '#74b843';
            ctx.fillRect(bx - 3, 132 + (bx % 5) * 4, 8, 9);
          }
        }

        if (spotId === 'gangneung_ridge' || isDawn || weather === 'mist') {
          // 발아래 굽이치는 운해(구름 바다) + 안반데기 풍력발전기!
          for (let i = 0; i < 16; i++) {
            const cx = ((i * 52 + time * 8) % (W + 80)) - 40;
            const cy = 152 + (i % 3) * 10;
            ctx.fillStyle = isNight ? 'rgba(180, 200, 235, 0.30)' : 'rgba(255, 250, 245, 0.62)';
            ctx.beginPath();
            ctx.ellipse(cx, cy, 48, 12, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (spotId === 'gangneung_ridge') {
            [110, 290, 365].forEach((tx, idx) => {
              ctx.fillStyle = '#f1f3f5';
              ctx.fillRect(tx, 108, 3, 38);
              const rot = time * 1.6 + idx;
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.6;
              for (let b = 0; b < 3; b++) {
                const a = rot + (b * Math.PI * 2) / 3;
                ctx.beginPath();
                ctx.moveTo(tx + 1.5, 109);
                ctx.lineTo(tx + 1.5 + Math.cos(a) * 16, 109 + Math.sin(a) * 16);
                ctx.stroke();
              }
            });
          }
        }
      }

      // 3) 전경 전망 절벽 바위 & 뒷모습으로 나란히 서서 절경을 바라보는 주인공·서연·하늘이·초코!
      ctx.fillStyle = spotId === 'daegwallyeong_snow' ? '#cfdce3' : '#263329';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 198);
      ctx.lineTo(295, 206);
      ctx.lineTo(345, 228);
      ctx.lineTo(W, 234);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // 주인공 뒷모습 (절벽 위에서 머그컵 들고 감상)
      const S = 2;
      px(ctx, 84, 92, 8, 12, '#2a354d', S);
      px(ctx, 84, 83, 8, 10, '#46587a', S);
      px(ctx, 85, 77, 6, 6, '#221d2b', S);

      if (withSeoyeon) {
        px(ctx, 96, 93, 7, 11, '#586649', S);
        px(ctx, 96, 85, 7, 9, '#db9d39', S);
        px(ctx, 97, 79, 6, 6, '#4a2e20', S);
      }
      if (withChild) {
        px(ctx, 74, 96, 6, 8, '#e03131', S);
        px(ctx, 73, 91, 8, 4, '#f0cf85', S);
      }
      if (withDog) {
        px(ctx, 107, 98, 7, 6, '#d99148', S);
        px(ctx, 112, 95, 4, 4, '#d99148', S);
      }
    }
  }

  window.NojiSprites = new NojiSpriteRenderer();
})();
