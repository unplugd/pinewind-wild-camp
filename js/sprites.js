// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - DNF-Scale 2.5D High-Detail Pixel Renderer
// 던전앤파이터급 큼직한 캐릭터 스케일과 실존 명품 캠핑 기어 도트 디테일 구현
// ============================================================================
(function () {
  'use strict';

  function px(ctx, x, y, w, h, color, p) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * p), Math.round(y * p), Math.round(w * p), Math.round(h * p));
  }

  function hash2d(x, y) {
    let n = Math.imul(x * 374761393 + y * 668265263, 1274126177);
    n = n ^ (n >>> 13);
    return (n >>> 0) / 4294967296;
  }

  class NojiSpriteRenderer {
    constructor() {
      this.tentCache = new Map();
    }

    // ========================================================================
    // 텐트 스킨 도트 컬러 샘플러 (우드랜드 카모, 멀티캠, 나바호, 설상카모, 별자리 등)
    // ========================================================================
    _sampleSkinColor(skin, gx, gy, shadeLevel) {
      // shadeLevel: -1 (그림자면), 0 (기본면), 1 (하이라이트면)
      const pat = skin.pattern || 'solid';
      let col = skin.base;

      if (pat === 'camo') {
        const v = Math.sin(gx * 0.27 + gy * 0.19) + Math.cos(gx * 0.14 - gy * 0.31) * 0.8;
        if (v > 0.75) col = skin.light;
        else if (v > 0.05) col = skin.base;
        else if (v > -0.65) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'multicam') {
        const v = Math.sin(gx * 0.38 + Math.sin(gy * 0.3) * 1.4) + Math.cos(gy * 0.22);
        if (v > 0.85) col = skin.light;
        else if (v > -0.1) col = skin.base;
        else if (v > -0.8) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'snow_camo') {
        const v = Math.sin(gx * 0.25 - gy * 0.22) + Math.cos(gx * 0.18 + gy * 0.29);
        if (v > 0.5) col = skin.light;
        else if (v > -0.45) col = skin.base;
        else if (v > -1.05) col = skin.shade;
        else col = skin.accent;
      } else if (pat === 'navajo') {
        // 펜들턴 나바호 기하학 밴드 & 다이아몬드 자카드 패턴
        const band = ((gy % 16) + 16) % 16;
        if (band === 6 || band === 10) {
          col = skin.accent;
        } else if (band >= 7 && band <= 9) {
          const dx = Math.abs((((gx % 10) + 10) % 10) - 5);
          const dy = Math.abs(band - 8);
          col = (dx + dy <= 2) ? (skin.accent2 || '#2e6b78') : skin.accent;
        } else {
          col = shadeLevel < 0 ? skin.shade : (shadeLevel > 0 ? skin.light : skin.base);
        }
        return col;
      } else if (pat === 'starlight') {
        const h = hash2d(gx, gy);
        if (h > 0.968) return skin.accent;
        col = shadeLevel < 0 ? skin.shade : (shadeLevel > 0 ? skin.light : skin.base);
        return col;
      }

      if (shadeLevel < 0 && col === skin.base) return skin.shade;
      if (shadeLevel > 0 && col === skin.base) return skin.light;
      return col;
    }

    // ========================================================================
    // 1. 실존 명품 텐트 4종 + 7종 스킨 고해상도 도트 비트맵 캐시 생성
    // ========================================================================
    _getTentCanvas(gearId, skinId, glowOn) {
      const key = `${gearId}_${skinId}_${glowOn ? 1 : 0}`;
      if (this.tentCache.has(key)) return this.tentCache.get(key);

      const skin = window.NojiData.TENT_SKINS.find((s) => s.id === skinId) || window.NojiData.TENT_SKINS[0];
      const W = 108;
      const H = 74;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      const setDot = (x, y, col) => {
        if (x >= 0 && x < W && y >= 0 && y < H) {
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      };

      const cx = 54;
      const baseY = 66;

      if (gearId === 'tipi_tent') {
        // 텐티피 지르콘 9 CP (원뿔형 부시크래프트 티피 + 상단 벤틸 삿갓 + 나무 폴 크라운)
        const topY = 12;
        const halfBase = 42;
        for (let y = topY; y <= baseY; y++) {
          const t = (y - topY) / (baseY - topY);
          const hw = Math.round(3 + t * (halfBase - 3));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            const shade = rel < -0.25 ? -1 : (rel > 0.25 ? 1 : 0);
            setDot(x, y, this._sampleSkinColor(skin, x, y, shade));
          }
          // 외곽 도트 라인
          setDot(cx - hw, y, '#1d1b22');
          setDot(cx + hw, y, '#1d1b22');
        }
        // 상단 우드 폴대 크라운 & 벤틸레이션 캡
        for (let i = -2; i <= 2; i++) {
          g.fillStyle = '#8c623d';
          g.fillRect(cx + i * 2, 4 + Math.abs(i), 1, 9);
        }
        g.fillStyle = '#2d2824';
        g.fillRect(cx - 5, 11, 11, 4);

        // 전면 개방된 삼각 출입구 + 아늑한 내부 러그 & 호롱불
        for (let y = 34; y <= baseY; y++) {
          const dw = Math.round(((y - 34) / (baseY - 34)) * 15);
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 6) {
              // 나바호 패턴 이너 러그
              setDot(x, y, (x + y) % 3 === 0 ? '#c94f38' : '#e6d2b5');
            } else {
              setDot(x, y, glowOn ? '#ffd27d' : '#3d3128');
            }
          }
          // 말아 올린 텐트 출입구 플랩
          setDot(cx - dw - 1, y, skin.light);
          setDot(cx + dw + 1, y, skin.shade);
        }
        // 내부 황동 랜턴 실루엣
        if (glowOn) {
          g.fillStyle = '#fff6cc';
          g.fillRect(cx - 2, 47, 4, 5);
        }
      } else if (gearId === 'bell_tent') {
        // 노르디스크 아스가르드 12.6 (레거시 면 벨텐트: 수직 측벽 + 원뿔 지붕 + 반달 메쉬창)
        const roofTop = 14;
        const wallTop = 46;
        const halfW = 44;
        for (let y = roofTop; y <= wallTop; y++) {
          const t = (y - roofTop) / (wallTop - roofTop);
          const hw = Math.round(2 + t * (halfW - 2));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            setDot(x, y, this._sampleSkinColor(skin, x, y, rel < -0.2 ? -1 : (rel > 0.2 ? 1 : 0)));
          }
          setDot(cx - hw, y, '#26221e');
          setDot(cx + hw, y, '#26221e');
        }
        // 수직 하단 월(Wall)
        for (let y = wallTop + 1; y <= baseY; y++) {
          for (let x = cx - halfW + 2; x <= cx + halfW - 2; x++) {
            const shade = x < cx - 12 ? -1 : 0;
            setDot(x, y, this._sampleSkinColor(skin, x, y, shade));
          }
          setDot(cx - halfW + 2, y, '#26221e');
          setDot(cx + halfW - 2, y, '#26221e');
        }
        // 처마 스캘럽 라인
        g.fillStyle = '#26221e';
        g.fillRect(cx - halfW + 1, wallTop, halfW * 2 - 2, 1);

        // 좌우 반달 메쉬창
        [-25, 25].forEach((ox) => {
          for (let wy = 55; wy <= 61; wy++) {
            const ww = Math.round(Math.sqrt(Math.max(0, 36 - (wy - 61) ** 2)));
            for (let wx = cx + ox - ww; wx <= cx + ox + ww; wx++) {
              setDot(wx, wy, glowOn ? '#ffd787' : '#3a352e');
            }
          }
        });

        // 중앙 A폴 삼각 출입구
        for (let y = 36; y <= baseY; y++) {
          const dw = Math.round(((y - 36) / (baseY - 36)) * 14);
          for (let x = cx - dw; x <= cx + dw; x++) {
            setDot(x, y, y > baseY - 4 ? '#cfa97e' : (glowOn ? '#ffe094' : '#40342a'));
          }
          setDot(cx - dw, y, '#6e6559');
          setDot(cx + dw, y, '#6e6559');
        }
        // 센터 스틸 폴 캡
        g.fillStyle = '#8c7a65';
        g.fillRect(cx - 1, 9, 3, 5);
      } else if (gearId === 'atlas_dome') {
        // 힐레베르그 아틀라스 원정대 대형 지오데식 돔 쉘터
        const radX = 46;
        const radY = 44;
        for (let y = baseY - radY; y <= baseY; y++) {
          const dy = (baseY - y) / radY;
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - dy * dy * 0.88)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            setDot(x, y, this._sampleSkinColor(skin, x, y, rel < -0.28 ? -1 : (rel > 0.25 ? 1 : 0)));
          }
          setDot(cx - hw, y, '#1d211c');
          setDot(cx + hw, y, '#1d211c');
        }
        // 지오데식 멀티 크로스 외골격 폴 슬리브 (검은 DAC 폴 슬리브 디테일!)
        for (let x = cx - 40; x <= cx + 40; x++) {
          const t = (x - cx) / 40;
          const y1 = Math.round(25 + t * t * 39);
          const y2 = Math.round(32 + (t - 0.25) * (t - 0.25) * 28);
          setDot(x, y1, '#1e2022');
          setDot(x, y1 + 1, '#1e2022');
          if (y2 <= baseY) setDot(x, y2, '#1e2022');
        }
        // 루프 캡 & 전실 도어
        g.fillStyle = skin.shade;
        g.fillRect(cx - 14, 21, 28, 4);
        for (let y = 40; y <= baseY; y++) {
          const dw = Math.round(13 * Math.sin(((baseY - y) / 28) * Math.PI * 0.65 + 0.3));
          for (let x = cx - dw; x <= cx + dw; x++) {
            setDot(x, y, glowOn ? '#ffd685' : '#2b2927');
          }
        }
      } else {
        // 기본 텐트: 힐레베르그 알락 2 (Hilleberg Allak 2 3폴 크로스 돔 + 벤틸 캡 + 레드 가이라인)
        const radX = 38;
        const radY = 36;
        for (let y = baseY - radY; y <= baseY; y++) {
          const dy = (baseY - y) / radY;
          const hw = Math.round(radX * Math.sqrt(Math.max(0, 1 - dy * dy * 0.92)));
          for (let x = cx - hw; x <= cx + hw; x++) {
            const rel = (x - cx) / Math.max(1, hw);
            setDot(x, y, this._sampleSkinColor(skin, x, y, rel < -0.25 ? -1 : (rel > 0.25 ? 1 : 0)));
          }
          setDot(cx - hw, y, '#1e1c1a');
          setDot(cx + hw, y, '#1e1c1a');
        }
        // 알락 특유의 3폴 교차 슬리브 & 블랙 클립
        for (let x = cx - 34; x <= cx + 34; x++) {
          const t = (x - cx) / 34;
          const py1 = Math.round(31 + t * t * 34);
          setDot(x, py1, '#222426');
          setDot(x, py1 + 1, '#222426');
        }
        // 상단 삼각 루프 벤틸레이션 후드 캡
        for (let x = cx - 12; x <= cx + 12; x++) {
          setDot(x, 29 + Math.floor(Math.abs(x - cx) / 4), skin.light);
        }
        // 이너 메쉬 도어 & 따뜻한 침낭 내부
        for (let y = 44; y <= baseY; y++) {
          const t = (y - 44) / (baseY - 44);
          const dw = Math.round(4 + Math.sin(t * Math.PI * 0.65) * 11);
          for (let x = cx - dw; x <= cx + dw; x++) {
            if (y > baseY - 4) setDot(x, y, '#d98a3c'); // 오렌지 에어매트
            else setDot(x, y, glowOn ? '#ffd782' : '#332e2a');
          }
          setDot(cx - dw, y, '#1e1c1a');
          setDot(cx + dw, y, '#1e1c1a');
        }
        // 힐레베르그 시그니처 레드 라벨 패치
        setDot(cx - 16, 52, '#d93829');
        setDot(cx - 15, 52, '#d93829');
      }

      // 좌우 팽팽한 레드 가이라인 스트링 & V펙
      g.fillStyle = '#cf3a2b';
      for (let i = 0; i < 8; i++) {
        setDot(10 + i, baseY - i, '#cf3a2b');
        setDot(W - 11 - i, baseY - i, '#cf3a2b');
      }
      setDot(9, baseY + 1, '#d9b44a');
      setDot(W - 10, baseY + 1, '#d9b44a');

      this.tentCache.set(key, c);
      return c;
    }

    // ========================================================================
    // 2. 실존 캠핑 장비 전체 고디테일 도트 렌더링 (P = 3 스케일!)
    // ========================================================================
    drawPlacedGear(ctx, world, g, info, time) {
      const P = 3;
      const isNight = world.isNightTime();
      const sleepingHere = world.state.player.pose === 'sleep' && world.state.player.seatedUid === g.uid;
      const skinId = g.skinId || world.state.activeTentSkin || 'sand_tan';

      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));
      ctx.imageSmoothingEnabled = false;

      // 입체 바닥 그림자
      ctx.fillStyle = 'rgba(8, 12, 10, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 10, info.radius * 1.18, info.radius * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      if (info.category === 'shelter') {
        const bmp = this._getTentCanvas(info.id, skinId, isNight || sleepingHere);
        const dw = bmp.width * P;
        const dh = bmp.height * P;
        ctx.drawImage(bmp, Math.round(-dw / 2), Math.round(-dh + 22), dw, dh);

        if (sleepingHere) {
          const zOff = (time * 18) % 24;
          ctx.font = 'bold 15px "Pretendard", sans-serif';
          ctx.fillStyle = `rgba(255, 240, 195, ${1 - zOff / 24})`;
          ctx.fillText('Zzz...', 24, -dh * 0.55 - zOff);
        }
        ctx.restore();
        return;
      }

      switch (info.id) {
        // --- 실존 의자 5종 도트 디테일 ---
        case 'low_chair': {
          // 헬리녹스 체어원 (DAC 시안블루 알루미늄 프레임 + 코요테/차콜 버킷 시트)
          px(ctx, -6, -2, 1, 5, '#38b6ff', P);
          px(ctx, 5, -2, 1, 5, '#38b6ff', P);
          px(ctx, -4, 0, 8, 1, '#38b6ff', P); // X자 허브 폴대
          px(ctx, -8, -13, 16, 11, '#26292e', P);
          px(ctx, -7, -12, 14, 9, '#b8a284', P);
          px(ctx, -5, -10, 10, 5, '#998468', P); // 메쉬 패널
          px(ctx, -2, -11, 4, 1, '#38b6ff', P); // 헬리녹스 패치
          break;
        }
        case 'kermit_chair': {
          // 커밋체어 월넛 (다크 월넛 아치 원목 프레임 + 황동 브라켓 + 탄 코듀라 캔버스)
          px(ctx, -8, -15, 2, 18, '#59371e', P);
          px(ctx, 6, -15, 2, 18, '#59371e', P);
          px(ctx, -9, -8, 3, 2, '#7a4d2b', P); // 원목 팔걸이
          px(ctx, 6, -8, 3, 2, '#7a4d2b', P);
          px(ctx, -6, -14, 12, 7, '#c7ab84', P); // 등받이 캔버스
          px(ctx, -6, -5, 12, 4, '#ab8f6a', P); // 좌판 캔버스
          // 황동 브라켓 리벳 포인트!
          px(ctx, -7, -4, 1, 1, '#f5ca5c', P);
          px(ctx, 6, -4, 1, 1, '#f5ca5c', P);
          break;
        }
        case 'snowpeak_low30': {
          // 스노우피크 로우체어 30 (카키 하이백 + 밝은 대나무 암레스트 + 실버 X다리)
          px(ctx, -7, -3, 2, 6, '#adb5bd', P);
          px(ctx, 5, -3, 2, 6, '#adb5bd', P);
          px(ctx, -7, -18, 14, 14, '#5e5948', P);
          px(ctx, -6, -17, 12, 11, '#78725d', P);
          px(ctx, -9, -8, 3, 2, '#e3c388', P); // 뱀부(대나무) 팔걸이
          px(ctx, 6, -8, 3, 2, '#e3c388', P);
          break;
        }
        case 'coleman_lay': {
          // 콜맨 3단 레이체어 (올리브 하이백 리클라이너 + 헤드레스트 주름)
          px(ctx, -7, -3, 2, 6, '#2b2d2f', P);
          px(ctx, 5, -3, 2, 6, '#2b2d2f', P);
          px(ctx, -8, -20, 16, 16, '#3f4f37', P);
          px(ctx, -7, -19, 14, 5, '#55694b', P); // 상단 헤드 쿠션
          px(ctx, -7, -13, 14, 8, '#4a5c41', P);
          px(ctx, -9, -8, 3, 2, '#6e472b', P); // 우드 암레스트
          px(ctx, 6, -8, 3, 2, '#6e472b', P);
          break;
        }
        case 'helinox_savannah': {
          // 헬리녹스 사바나체어 + 락킹풋 흔들의자 러너
          const rock = Math.sin(time * 2.4) * 0.04;
          ctx.rotate(rock);
          px(ctx, -9, 2, 18, 2, '#cfd8dc', P); // 실버 락킹풋 러너 바!
          px(ctx, -6, -3, 1, 5, '#38b6ff', P);
          px(ctx, 5, -3, 1, 5, '#38b6ff', P);
          px(ctx, -8, -21, 16, 18, '#282c33', P);
          px(ctx, -7, -20, 14, 4, '#454c57', P); // 폭신한 헤드 필로우
          px(ctx, -6, -14, 12, 9, '#363c45', P);
          break;
        }

        // --- 실존 화로대 & 난로 + 장작 그루터기 디테일 ---
        case 'solo_firepit': {
          // 피코그릴 398 (스텐 와이어 X-프레임 + V자 화구판 + 옆에 통나무 장작패기 그루터기!)
          // 우측 작은 장작 그루터기 & 박힌 손도끼 소품 (타이틀 아트워크 오마주!)
          px(ctx, 13, -5, 7, 7, '#6e4c30', P);
          px(ctx, 13, -6, 7, 2, '#cfa87e', P); // 나무 나이테 단면
          px(ctx, 16, -11, 1, 6, '#8c5e38', P); // 도끼 자루
          px(ctx, 15, -9, 3, 3, '#b0bec5', P); // 도끼날

          // 피코그릴 와이어 다리
          ctx.strokeStyle = '#ced4da';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-24, 9); ctx.lineTo(18, -10);
          ctx.moveTo(24, 9); ctx.lineTo(-18, -10);
          ctx.stroke();

          // 피코그릴 스텐 화구판
          px(ctx, -9, -5, 18, 3, '#adb5bd', P);
          px(ctx, -7, -3, 14, 2, '#868e96', P);

          // 얹어진 참나무 장작들
          px(ctx, -8, -8, 15, 3, '#5c3c24', P);
          px(ctx, -5, -10, 11, 3, '#734d30', P);
          if (g.lit) {
            px(ctx, -5, -6, 10, 2, '#ff5722', P); // 벌건 잉걸불
            this._drawPixelFlame(ctx, 0, -18, Math.min(1.25, 0.55 + (g.fuel || 40) / 90), g.flameType || 'warm', time);
          }
          break;
        }
        case 'hex_firepit': {
          // 스노우피크 팩앤캐리 화로대 L (베이스 플레이트 + 역피라미드 스텐 바디 + 통풍구 불빛)
          px(ctx, -12, 1, 24, 2, '#343a40', P); // 블랙 베이스 플레이트
          ctx.fillStyle = '#adb5bd';
          ctx.beginPath();
          ctx.moveTo(-36, -22);
          ctx.lineTo(36, -22);
          ctx.lineTo(20, 4);
          ctx.lineTo(-20, 4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#495057';
          ctx.lineWidth = 2;
          ctx.stroke();

          // 타공 공기구멍 (불 켜지면 주황빛 발광)
          const holeCol = g.lit ? '#ff922b' : '#343a40';
          [-6, -2, 2, 6].forEach((hx) => {
            px(ctx, hx, -5, 2, 2, holeCol, P);
          });

          px(ctx, -8, -10, 16, 3, '#5c3c24', P);
          if (g.lit) {
            this._drawPixelFlame(ctx, 0, -24, Math.min(1.4, 0.65 + (g.fuel || 50) / 85), g.flameType || 'warm', time);
          }
          break;
        }
        case 'wood_stove': {
          // 위너웰 노마드 뷰 화목난로 M (304 스텐 바디 + 내열유리창 불꽃 + 길게 뻗은 스텐 연통 + 동주전자)
          // 접이식 스텐 다리
          px(ctx, -9, 0, 2, 4, '#868e96', P);
          px(ctx, 7, 0, 2, 4, '#868e96', P);
          // 본체 & 양옆 워밍 선반 랙
          px(ctx, -14, -12, 28, 2, '#adb5bd', P);
          px(ctx, -11, -14, 22, 14, '#495057', P);
          px(ctx, -10, -13, 20, 12, '#6c757d', P);
          // 대형 내열 세라믹 유리창!
          px(ctx, -8, -10, 12, 7, g.lit ? '#ff7b29' : '#212529', P);
          if (g.lit) {
            const fl = Math.floor(time * 10) % 2;
            px(ctx, -6 + fl, -8, 8, 4, '#ffe066', P);
            px(ctx, -4, -7, 4, 2, '#ffffff', P);
          }
          // 상판 위 칼리타 동주전자
          px(ctx, -6, -19, 5, 5, '#d98245', P);
          px(ctx, -7, -20, 7, 1, '#f0a868', P);
          // 높은 스파크 어레스터 굴뚝 연통
          px(ctx, 5, -52, 3, 38, '#868e96', P);
          px(ctx, 6, -52, 1, 38, '#dee2e6', P);
          px(ctx, 4, -55, 5, 3, '#495057', P);
          break;
        }

        // --- 실존 테이블 · 코트 · 랜턴 · 망원경 ---
        case 'wood_table': {
          // 스노우피크 IGT 원액션 뱀부 테이블 + 플랫버너 + 칼리타 드립세트
          px(ctx, -13, -4, 2, 7, '#adb5bd', P);
          px(ctx, 11, -4, 2, 7, '#adb5bd', P);
          px(ctx, -15, -10, 30, 6, '#9c713e', P);
          px(ctx, -14, -11, 28, 5, '#d9b578', P); // 대나무 결 상판
          px(ctx, -12, -10, 9, 3, '#495057', P); // 매립형 스노우피크 플랫버너 유닛
          // 칼리타 드리퍼 서버 & 시에라컵
          px(ctx, 1, -15, 4, 4, '#3d2b22', P);
          px(ctx, 2, -17, 3, 2, '#d98245', P);
          px(ctx, 8, -14, 4, 3, '#ced4da', P);
          break;
        }
        case 'hammock': {
          // 헬리녹스 택티컬 코트원 컨버터블 야전침대
          px(ctx, -14, 0, 2, 4, '#212529', P);
          px(ctx, 0, 0, 2, 4, '#212529', P);
          px(ctx, 12, 0, 2, 4, '#212529', P);
          px(ctx, -17, -6, 34, 6, '#6e5f45', P);
          px(ctx, -16, -7, 32, 5, '#9c8867', P);
          px(ctx, -15, -9, 7, 3, '#525c47', P); // 택티컬 베개
          break;
        }
        case 'windscreen': {
          // 미니멀웍스 진막 캔버스 윈드스크린
          px(ctx, -17, -14, 1, 17, '#adb5bd', P);
          px(ctx, 0, -16, 1, 19, '#adb5bd', P);
          px(ctx, 16, -14, 1, 17, '#adb5bd', P);
          ctx.fillStyle = '#525c4e';
          ctx.beginPath();
          ctx.moveTo(-51, 6);
          ctx.lineTo(-51, -38);
          ctx.lineTo(0, -46);
          ctx.lineTo(51, -38);
          ctx.lineTo(51, 6);
          ctx.lineTo(0, -2);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'brass_lantern': {
          // 베어본즈 레일로드 앤틱 브론즈 랜턴 + 스탠드 폴
          px(ctx, -2, -24, 1, 27, '#4a3728', P);
          px(ctx, -2, -24, 6, 1, '#4a3728', P);
          px(ctx, 1, -22, 6, 2, '#5c4028', P); // 브론즈 갓
          px(ctx, 2, -20, 4, 5, '#ffdf85', P); // 에디슨 필라멘트 글로브
          px(ctx, 3, -19, 2, 3, '#ffffff', P);
          px(ctx, 1, -15, 6, 2, '#4a3320', P);
          break;
        }
        case 'petromax_hk500': {
          // 페트로막스 HK500 황동 가압식 등유랜턴 (반사갓 + 맨틀 백열광 + 황동 탱크)
          px(ctx, -5, -6, 10, 6, '#d4a338', P); // 황동 압력 탱크
          px(ctx, -3, -5, 6, 4, '#f0c659', P);
          px(ctx, 3, -5, 1, 2, '#e03131', P); // 레드 압력 노브
          px(ctx, -4, -15, 8, 9, '#fff9db', P); // 강렬한 맨틀 백색광!
          px(ctx, -2, -13, 4, 6, '#ffffff', P);
          px(ctx, -8, -17, 16, 3, '#e6b84c', P); // 상단 황동 와이드 반사갓
          px(ctx, -4, -20, 8, 3, '#c2922b', P);
          break;
        }
        case 'string_garland': {
          // 우드 폴대 에디슨 스트링 조명 + 콜맨 루미에르 인디고 가스 호롱
          px(ctx, -24, -36, 2, 40, '#6e4c30', P);
          px(ctx, 23, -36, 2, 40, '#6e4c30', P);
          ctx.strokeStyle = 'rgba(240, 225, 195, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-70, -104);
          ctx.quadraticCurveTo(0, -72, 70, -104);
          ctx.stroke();
          for (let i = -4; i <= 4; i++) {
            const lx = i * 16;
            const ly = -88 + (16 - i * i) * 0.65;
            ctx.fillStyle = i % 2 === 0 ? '#ffe599' : '#ffc966';
            ctx.beginPath();
            ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'telescope': {
          // 빅센 포르타 II 화이트 굴절 천체망원경
          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(0, -28); ctx.lineTo(-18, 9);
          ctx.moveTo(0, -28); ctx.lineTo(18, 9);
          ctx.moveTo(0, -28); ctx.lineTo(0, 12);
          ctx.stroke();
          ctx.save();
          ctx.translate(0, -32);
          ctx.rotate(-0.52);
          px(ctx, -8, -3, 18, 5, '#f8f9fa', P); // 화이트 경통
          px(ctx, 9, -4, 3, 7, '#212529', P); // 대물렌즈 후드
          px(ctx, -10, -2, 3, 3, '#343a40', P); // 접안렌즈 미러
          ctx.restore();
          break;
        }
        default:
          break;
      }

      ctx.restore();
    }

    _drawPixelFlame(ctx, x, y, scale, flameType, time) {
      const P = 3;
      const f1 = Math.round(Math.sin(time * 15) * 1.5);
      const f2 = Math.round(Math.cos(time * 21) * 1.2);

      let cOuter = '#ff591f';
      let cMid = '#ff9e2c';
      let cCore = '#fff3a1';

      if (flameType === 'gold') {
        cOuter = '#ff8c1a'; cMid = '#ffd04d'; cCore = '#ffffff';
      } else if (flameType === 'ocean') {
        cOuter = '#1098ad'; cMid = '#38d9a9'; cCore = '#c3fae8';
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      px(ctx, -5, -2, 10, 6, cOuter, P);
      px(ctx, -4 + f1 * 0.5, -7, 8, 6, cOuter, P);
      px(ctx, -2 + f1, -11 + f2, 4, 5, cOuter, P);
      px(ctx, -3, -1, 6, 5, cMid, P);
      px(ctx, -2 + f2 * 0.5, -6, 4, 6, cMid, P);
      px(ctx, -2, 1, 4, 3, cCore, P);
      px(ctx, -1, -3, 2, 4, cCore, P);
      ctx.restore();
    }

    // ========================================================================
    // 3. DNF 스케일 주인공 (114px 신장 · 마운틴 파카 · 카고팬츠 · 대너 부츠)
    // ========================================================================
    drawProtagonist(ctx, world, time) {
      const pl = world.state.player;
      if (pl.inJeep) return;

      const P = 3; // 큼직한 2.5D DNF 스케일!
      const isWalk = pl.pose === 'walk';
      const isSit = pl.pose === 'sit';
      const isChop = pl.pose === 'chop' || (world.axeSwingTimer && world.axeSwingTimer > 0);
      const isFish = pl.pose === 'fish';
      const hurtFlash = (world.hurtFlashTimer || 0) > 0 && Math.floor(time * 20) % 2 === 0;

      const stride = isWalk ? Math.sin(time * 10.5) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 10.5)) * 1.4 : 0;
      const breath = Math.sin(time * 2.4) > 0.25 ? 0 : 0.5;
      const nearWarm = world.hasLitFire() || world.isNightTime();

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));
      ctx.imageSmoothingEnabled = false;

      // 묵직한 캐릭터 그림자
      ctx.fillStyle = 'rgba(8, 10, 15, 0.40)';
      ctx.beginPath();
      ctx.ellipse(0, 8, isSit ? 26 : 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(pl.facing || 1, 1);
      if (hurtFlash) ctx.globalAlpha = 0.7;

      const oy = -Math.round(bob);
      const C = {
        ink: '#181520',
        hairDark: '#1e1926',
        hairMid: '#322b3d',
        hairLight: '#4d435c',
        hairRim: nearWarm ? '#e09152' : '#6c6080',
        skin: hurtFlash ? '#ff9999' : '#f2c6a2',
        skinShade: '#cfa07c',
        parkaDark: '#2a354d',
        parkaMain: hurtFlash ? '#ad4246' : '#46587a',
        parkaLight: '#657ca3',
        parkaRim: nearWarm ? '#ebaa6b' : '#8ea6cf',
        cord: '#ebe1ce',
        pantsMain: '#9e886b',
        pantsShade: '#756249',
        pantsLight: '#baa282',
        bootDark: '#211813',
        bootMain: '#543b29',
        bootLace: '#c94838' // 대너 마운틴라이트 레드 슈레이스 디테일!
      };

      if (isSit) {
        // 체어 착석 고디테일 포즈
        px(ctx, -6, -9, 11, 6, C.pantsShade, P);
        px(ctx, -5, -10, 11, 5, C.pantsMain, P);
        px(ctx, 3, -11, 5, 8, C.pantsLight, P);
        px(ctx, 4, -5, 5, 5, C.pantsShade, P);
        // 대너 부츠 & 레드 끈
        px(ctx, 4, -1, 8, 4, C.bootMain, P);
        px(ctx, 6, -1, 3, 1, C.bootLace, P);
        px(ctx, 4, 2, 9, 1, C.bootDark, P);

        // 상체 마운틴 파카
        px(ctx, -7, -23 + breath, 13, 14, C.ink, P);
        px(ctx, -6, -22 + breath, 11, 12, C.parkaMain, P);
        px(ctx, -6, -22 + breath, 4, 11, C.parkaDark, P);
        px(ctx, 0, -21 + breath, 5, 9, C.parkaLight, P);
        px(ctx, -7, -24 + breath, 10, 3, C.parkaDark, P);
        px(ctx, -6, -24 + breath, 8, 2, C.parkaLight, P);

        // 팔 & 스노우피크 티타늄 더블월 머그
        px(ctx, -1, -18 + breath, 7, 4, C.parkaLight, P);
        px(ctx, 5, -17 + breath, 3, 3, C.skin, P);
        px(ctx, 8, -19 + breath, 5, 5, '#d0d7de', P);
        px(ctx, 8, -19 + breath, 5, 1, '#8b949e', P);
        if (Math.floor(time * 3) % 2 === 0) {
          px(ctx, 9, -23, 1, 3, 'rgba(255,248,235,0.65)', P);
          px(ctx, 11, -25, 1, 3, 'rgba(255,248,235,0.45)', P);
        }
      } else {
        const lLegX = Math.round(stride * 3.2);
        const rLegX = Math.round(-stride * 3.2);
        const lLegY = stride > 0.2 ? -1 : 0;
        const rLegY = stride < -0.2 ? -1 : 0;

        // 뒷다리
        px(ctx, -5 + lLegX, -11 + oy + lLegY, 5, 8, C.pantsShade, P);
        px(ctx, -5 + lLegX, -4 + oy + lLegY, 7, 4, C.bootMain, P);
        px(ctx, -5 + lLegX, -1 + oy + lLegY, 7, 1, C.bootDark, P);

        // 앞다리 (카고 포켓 플랩 + 대너 레드 슈레이스 부츠)
        px(ctx, 0 + rLegX, -11 + oy + rLegY, 5, 8, C.pantsMain, P);
        px(ctx, 1 + rLegX, -9 + oy + rLegY, 4, 4, C.pantsLight, P);
        px(ctx, 1 + rLegX, -9 + oy + rLegY, 4, 1, C.pantsShade, P);
        px(ctx, 0 + rLegX, -4 + oy + rLegY, 7, 4, C.bootMain, P);
        px(ctx, 3 + rLegX, -4 + oy + rLegY, 2, 2, C.bootLace, P);
        px(ctx, 0 + rLegX, -1 + oy + rLegY, 8, 1, C.bootDark, P);

        // 뒷팔
        const backArmX = Math.round(-stride * 2.5);
        px(ctx, -7 + backArmX, -23 + oy, 4, 9, C.parkaDark, P);
        px(ctx, -7 + backArmX, -14 + oy, 3, 3, C.skinShade, P);

        // 상체 슬레이트 블루 60/40 마운틴 파카 (포켓·황동 스냅버튼·후드 스트링)
        px(ctx, -7, -26 + oy + breath, 14, 16, C.ink, P);
        px(ctx, -6, -25 + oy + breath, 12, 14, C.parkaMain, P);
        px(ctx, -6, -25 + oy + breath, 4, 14, C.parkaDark, P);
        px(ctx, -1, -25 + oy + breath, 6, 6, C.parkaLight, P);
        px(ctx, 4, -24 + oy + breath, 2, 11, C.parkaRim, P);
        // 전면 포켓 & 황동 스냅 단추 디테일
        px(ctx, -2, -17 + oy + breath, 6, 5, C.parkaDark, P);
        px(ctx, -1, -16 + oy + breath, 5, 4, C.parkaMain, P);
        px(ctx, 2, -22 + oy + breath, 1, 1, '#f0c456', P);
        px(ctx, 2, -19 + oy + breath, 1, 1, '#f0c456', P);
        // 후드 스트링 & 볼륨감 있는 후드 카라
        px(ctx, 1, -24 + oy + breath, 1, 4, C.cord, P);
        px(ctx, 4, -24 + oy + breath, 1, 4, C.cord, P);
        px(ctx, -7, -27 + oy + breath, 12, 3, C.parkaDark, P);
        px(ctx, -6, -27 + oy + breath, 9, 2, C.parkaLight, P);
      }

      // 머리 & 입체 얼굴 & 더벅머리 헤어 (22x38 DNF 비율!)
      const hy = (isSit ? -25 : -28) + oy + breath;
      px(ctx, -2, hy + 1, 5, 2, C.skinShade, P);
      px(ctx, -6, hy - 10, 12, 11, C.ink, P);
      px(ctx, -4, hy - 8, 9, 8, C.skin, P);
      px(ctx, -4, hy - 8, 2, 8, C.skinShade, P);
      px(ctx, -5, hy - 5, 1, 3, C.skinShade, P); // 귀
      px(ctx, 4, hy - 4, 1, 1, '#e39a88', P); // 뺨 혈색

      const blink = Math.sin(time * 0.9) > 0.97;
      if (blink) {
        px(ctx, 1, hy - 5, 3, 1, C.ink, P);
      } else {
        px(ctx, 1, hy - 7, 3, 1, C.hairMid, P); // 눈썹
        px(ctx, 1, hy - 5, 2, 3, C.ink, P); // 깊은 눈동자
        px(ctx, 2, hy - 5, 1, 1, '#ffffff', P); // 안광
      }

      // 레이어드 헤어
      px(ctx, -7, hy - 12, 14, 5, C.hairDark, P);
      px(ctx, -8, hy - 9, 5, 7, C.hairDark, P);
      px(ctx, -9, hy - 7, 2, 3, C.hairDark, P);
      px(ctx, -5, hy - 13, 10, 2, C.hairMid, P);
      px(ctx, -2, hy - 14, 5, 1, C.hairMid, P);
      px(ctx, -1, hy - 12, 6, 3, C.hairLight, P);
      px(ctx, 0, hy - 9, 2, 2, C.hairDark, P);
      px(ctx, 3, hy - 9, 3, 2, C.hairMid, P);
      px(ctx, 5, hy - 11, 2, 4, C.hairRim, P);

      // 앞팔 액션 (그란포스 도끼 / 시마노 낚싯대 / 오라이트 후레쉬)
      if (!isSit) {
        if (isChop) {
          const swingProg = world.axeSwingTimer ? (1 - world.axeSwingTimer / 0.32) : ((time * 4.5) % 1);
          const ang = -1.15 + Math.sin(swingProg * Math.PI) * 2.2;
          ctx.save();
          ctx.translate(4, (-21 + oy) * P);
          ctx.rotate(ang);
          px(ctx, 0, -2, 6, 4, C.parkaLight, P);
          px(ctx, 5, -2, 3, 3, C.skin, P);
          px(ctx, 6, -10, 2, 13, '#8c5a32', P); // 히코리 우드 핸들
          px(ctx, 7, -11, 6, 5, '#cfd8dc', P); // 스웨덴 단조 도끼 헤드
          px(ctx, 12, -11, 1, 5, '#ffffff', P);
          ctx.restore();

          if (world.axeSwingTimer && world.axeSwingTimer > 0.06) {
            ctx.strokeStyle = 'rgba(255, 240, 190, 0.85)';
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.arc(14, -42, 42, -0.95, 1.05);
            ctx.stroke();
          }
        } else if (isFish) {
          px(ctx, 0, -21 + oy, 6, 4, C.parkaLight, P);
          px(ctx, 5, -20 + oy, 3, 3, C.skin, P);
          ctx.strokeStyle = '#c99b68'; // 코르크 그립
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(16, (-19 + oy) * P);
          ctx.lineTo(26, (-24 + oy) * P);
          ctx.stroke();
          ctx.strokeStyle = '#3b4248'; // 카본 블랭크
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(26, (-24 + oy) * P);
          ctx.quadraticCurveTo(48, (-44 + oy) * P, 62, (-42 + oy) * P);
          ctx.stroke();
        } else if (pl.flashlightOn && (pl.flashlightBattery || 0) > 0) {
          px(ctx, -1, -21 + oy, 7, 4, C.parkaLight, P);
          px(ctx, 5, -21 + oy, 3, 3, C.skin, P);
          px(ctx, 7, -21 + oy, 5, 3, '#212529', P); // 오라이트 바디
          px(ctx, 12, -21 + oy, 2, 3, '#fff6b8', P); // 대구경 발광 베젤
        } else {
          const frontArmX = Math.round(stride * 2.5);
          px(ctx, -1 + frontArmX, -23 + oy, 4, 9, C.parkaLight, P);
          px(ctx, -1 + frontArmX, -14 + oy, 3, 3, C.skin, P);
        }
      }

      ctx.restore();

      if ((pl.hp ?? 100) < 100) {
        const hpRatio = Math.max(0, (pl.hp ?? 100) / 100);
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(-28, -124, 56, 8);
        ctx.fillStyle = hpRatio > 0.4 ? '#7be382' : '#ff5252';
        ctx.fillRect(-26, -122, Math.round(52 * hpRatio), 4);
      }

      if (world.chopTask.active) {
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, -126, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, -126, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.chopTask.progress);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ========================================================================
    // 4. 여자 노지 캠퍼 히로인 「한서연」 & 결혼 후 「아이 하늘이」 DNF 스케일 도트!
    // ========================================================================
    drawSeoyeon(ctx, world, entity, time) {
      if (!entity || world.state.player.inJeep) return;
      const P = 3;
      const isWalk = Math.hypot(entity.vx || 0, entity.vy || 0) > 4;
      const isSit = entity.pose === 'sit';
      const stride = isWalk ? Math.sin(time * 10) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 10)) * 1.2 : 0;
      const oy = -Math.round(bob);
      const married = Boolean(world.state.family?.married);

      ctx.save();
      ctx.translate(Math.round(entity.x), Math.round(entity.y));
      ctx.imageSmoothingEnabled = false;

      // 그림자
      ctx.fillStyle = 'rgba(8, 10, 15, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(entity.facing || -1, 1);

      // 하체 (아웃도어 랩스커트 + 차콜 레깅스 + 대너 부츠)
      if (isSit) {
        px(ctx, -5, -9, 10, 5, '#5c664e', P);
        px(ctx, 2, -10, 4, 7, '#343a40', P);
        px(ctx, 3, -4, 7, 4, '#6e4730', P);
        px(ctx, 5, -4, 2, 1, '#e03131', P);
      } else {
        const lx = Math.round(stride * 2.5);
        px(ctx, -4 + lx, -9 + oy, 3, 6, '#343a40', P);
        px(ctx, 1 - lx, -9 + oy, 3, 6, '#40474f', P);
        px(ctx, -4 + lx, -4 + oy, 6, 4, '#6e4730', P);
        px(ctx, 1 - lx, -4 + oy, 6, 4, '#6e4730', P);
        px(ctx, 3 - lx, -4 + oy, 2, 1, '#e03131', P);
        // 카키 플리츠 아웃도어 스커트
        px(ctx, -6, -13 + oy, 12, 5, '#596649', P);
        px(ctx, -5, -13 + oy, 9, 4, '#70805c', P);
      }

      // 상체 (머스타드 옐로우 & 아이보리 투톤 마운틴 파카 + 필름카메라 스트랩)
      const topY = isSit ? -22 : -24 + oy;
      px(ctx, -6, topY, 12, 12, '#1c1922', P);
      px(ctx, -5, topY + 1, 10, 10, '#d99b38', P); // 머스타드 옐로우 파카
      px(ctx, -5, topY + 1, 10, 4, '#f2ead8', P); // 아이보리 요크 배색!
      px(ctx, -5, topY + 1, 3, 10, '#b57c24', P);
      // 대각선 가죽 카메라 스트랩 & 클래식 실버 필름카메라!
      px(ctx, -2, topY + 2, 2, 6, '#4a3222', P);
      px(ctx, 0, topY + 6, 4, 3, '#212529', P);
      px(ctx, 1, topY + 6, 2, 1, '#ced4da', P);

      // 팔 & 시에라컵
      px(ctx, 1, topY + 4, 5, 3, '#e8ae4a', P);
      px(ctx, 5, topY + 5, 2, 2, '#f5ceb0', P);
      if (isSit) {
        px(ctx, 7, topY + 3, 4, 3, '#dee2e6', P); // 시에라컵
      }

      // 머리 & 반묶음 웨이브 밤색 포니테일
      const hy = topY - 1;
      px(ctx, -5, hy - 9, 10, 10, '#1c1922', P);
      px(ctx, -3, hy - 7, 8, 7, '#f7d2b5', P);
      px(ctx, 3, hy - 3, 2, 1, '#f29b9b', P); // 수줍은 뺨 홍조!
      px(ctx, 1, hy - 5, 2, 2, '#1c1922', P); // 반짝이는 눈
      px(ctx, 2, hy - 5, 1, 1, '#ffffff', P);

      // 풍성한 밤갈색 헤어 & 흔들리는 포니테일
      const tailSway = Math.round(Math.sin(time * 5) * 1);
      px(ctx, -6, hy - 11, 12, 4, '#4a2e20', P);
      px(ctx, -4, hy - 12, 8, 2, '#69422e', P);
      px(ctx, -6, hy - 8, 3, 7, '#4a2e20', P);
      px(ctx, -9, hy - 8 + tailSway, 3, 5, '#593726', P); // 포니테일!
      px(ctx, -7, hy - 9, 2, 2, '#e85d5d', P); // 빨간 머리끈 포인트
      px(ctx, 1, hy - 8, 4, 2, '#593726', P); // 앞머리

      ctx.restore();

      // 상단 이름 & 호감도 라벨
      if (!window.NojiRenderer.zenMode) {
        const aff = Math.round(world.state.family?.affection || 0);
        ctx.font = 'bold 12.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe3eb';
        ctx.textAlign = 'center';
        ctx.fillText(
          married ? `💕 아내 한서연` : `💛 한서연 (호감도 ${aff}%)`,
          0,
          -116
        );
      }

      ctx.restore();
    }

    drawChildHaneul(ctx, world, child, time) {
      if (!child || world.state.player.inJeep) return;
      const P = 3;
      const isWalk = Math.hypot(child.vx || 0, child.vy || 0) > 4;
      const hop = isWalk ? Math.abs(Math.sin(time * 13)) * 2 : 0;
      const stride = isWalk ? Math.sin(time * 13) : 0;

      ctx.save();
      ctx.translate(Math.round(child.x), Math.round(child.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(8, 10, 15, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(child.facing || 1, 1);

      const oy = -Math.round(hop);
      // 앙증맞은 등산화와 바지
      px(ctx, -3 + Math.round(stride * 2), -6 + oy, 3, 5, '#495057', P);
      px(ctx, 1 - Math.round(stride * 2), -6 + oy, 3, 5, '#495057', P);
      px(ctx, -3 + Math.round(stride * 2), -2 + oy, 4, 2, '#7a4d2b', P);
      px(ctx, 1 - Math.round(stride * 2), -2 + oy, 4, 2, '#7a4d2b', P);

      // 미니 키즈 백팩 + 노란 발포매트 롤!
      px(ctx, -7, -14 + oy, 3, 6, '#3b5bdb', P);
      px(ctx, -7, -16 + oy, 3, 2, '#ffd43b', P);

      // 빨강 패딩 조끼 & 네이비 플리스
      px(ctx, -4, -15 + oy, 9, 9, '#c92a2a', P);
      px(ctx, -3, -14 + oy, 7, 7, '#e03131', P);
      px(ctx, 1, -13 + oy, 4, 3, '#2b3856', P); // 소매

      // 동글동글 얼굴 & 키즈 사파리 탐험 모자
      px(ctx, -4, -22 + oy, 8, 7, '#f7d4b6', P);
      px(ctx, 3, -18 + oy, 1, 1, '#ff8787', P);
      px(ctx, 1, -20 + oy, 2, 2, '#1c1922', P);
      px(ctx, 2, -20 + oy, 1, 1, '#ffffff', P);
      // 노란/베이지 키즈 캠핑 버킷햇!
      px(ctx, -6, -23 + oy, 12, 2, '#e6c373', P);
      px(ctx, -4, -26 + oy, 8, 3, '#f0d28a', P);
      px(ctx, -4, -24 + oy, 8, 1, '#2f9e44', P); // 초록 모자 띠

      // 손에 든 마시멜로 나뭇가지 꼬치!
      px(ctx, 4, -12 + oy, 4, 1, '#8c5e38', P);
      px(ctx, 8, -13 + oy, 2, 2, '#fff5f5', P);

      ctx.restore();

      if (!window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#fff3bf';
        ctx.textAlign = 'center';
        ctx.fillText('🌱 아이 하늘이', 0, -88);
      }

      ctx.restore();
    }

    // ========================================================================
    // 5. 1996 올리브 지프 체로키 XJ (318x162px 압도적 DNF 차량 디테일!)
    // ========================================================================
    drawJeepXJ(ctx, world, time) {
      const jeep = world.jeep;
      if (!jeep) return;
      const inJeep = Boolean(world.state.player.inJeep);
      const bearAlert = world.threat && world.threat.type === 'bear';
      const P = 3;

      ctx.save();
      ctx.translate(Math.round(jeep.x), Math.round(jeep.y));
      ctx.imageSmoothingEnabled = false;

      // 대형 차량 그림자
      ctx.fillStyle = 'rgba(8, 10, 14, 0.44)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 118, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      if (bearAlert && !inJeep) {
        const pulse = 0.5 + Math.sin(time * 8) * 0.35;
        ctx.strokeStyle = `rgba(255, 214, 102, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 12, 128 + Math.sin(time * 8) * 6, 42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 하단 오프로드 락슬라이더 & 범퍼
      px(ctx, -36, -5, 72, 7, '#22242a', P);
      px(ctx, -38, -4, 4, 5, '#18191e', P); // 리어 스틸 범퍼
      px(ctx, 34, -4, 5, 5, '#18191e', P); // 프론트 스틸 범퍼

      // 클래식 각진 올리브 XJ 바디 패널 & 몰딩
      px(ctx, -36, -18, 72, 14, '#58694e', P);
      px(ctx, -36, -19, 53, 3, '#788a6c', P); // 상단 벨트라인 광택
      px(ctx, 17, -18, 19, 13, '#687a5d', P); // 길게 뻗은 XJ 프론트 후드
      px(ctx, -34, -9, 66, 2, '#2d312c', P); // 사이드 블랙 클래딩 몰딩!
      // 블랙 오버펜더 아치
      px(ctx, -29, -8, 14, 6, '#1f2126', P);
      px(ctx, 14, -8, 14, 6, '#1f2126', P);

      // 캐빈 루프 & A/B/C/D 필러
      px(ctx, -32, -32, 50, 14, '#4a5742', P);
      px(ctx, -31, -33, 48, 3, '#809173', P);

      // 3분할 측면 유리창 (고무 웨더스트립 + 실내등/반사광)
      const winCol = inJeep ? '#ffd685' : '#2d3247';
      const winReflect = inJeep ? '#fff0c2' : '#4a5273';
      px(ctx, -29, -30, 14, 10, '#1e2026', P);
      px(ctx, -28, -29, 12, 8, winCol, P);
      px(ctx, -13, -30, 14, 10, '#1e2026', P);
      px(ctx, -12, -29, 12, 8, winCol, P);
      px(ctx, 3, -30, 13, 10, '#1e2026', P);
      px(ctx, 4, -29, 11, 8, winCol, P);

      if (inJeep) {
        px(ctx, 6, -27, 6, 6, '#362e3d', P); // 운전석 대피 실루엣
      } else {
        px(ctx, -26, -28, 3, 6, winReflect, P);
        px(ctx, -10, -28, 3, 6, winReflect, P);
        px(ctx, 6, -28, 3, 6, winReflect, P);
      }

      // 사이드미러 & 도어캐치
      px(ctx, 14, -21, 3, 3, '#1e2026', P);
      px(ctx, -11, -15, 3, 1, '#1e2026', P);
      px(ctx, 4, -15, 3, 1, '#1e2026', P);

      // 익스페디션 루프랙 바스켓 + 우드 슬랫 + 국방색 펠리칸 박스 & 제리캔!
      px(ctx, -29, -37, 44, 3, '#1f1e26', P);
      px(ctx, -26, -35, 38, 1, '#9c7148', P);
      px(ctx, -24, -42, 16, 5, '#47523f', P); // 루프 펠리칸 기어박스
      px(ctx, -5, -41, 7, 4, '#9c3d2b', P); // 레드 비상 연료 제리캔!

      // 테일램프 & 전면 사각 헤드라이트/방향지시등
      px(ctx, -36, -17, 2, 4, '#f59f00', P);
      px(ctx, -36, -13, 2, 5, '#e03131', P);
      px(ctx, 35, -16, 2, 5, inJeep ? '#fff9db' : '#ffe066', P);
      px(ctx, 35, -11, 2, 2, '#f59f00', P);

      // 대구경 BFGoodrich 머드 타이어 & 5스포크 알로이 휠
      [-22, 21].forEach((wx) => {
        const cxWheel = wx * P;
        ctx.fillStyle = '#1d1c22';
        ctx.beginPath();
        ctx.arc(cxWheel, 7, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#34323d';
        ctx.beginPath();
        ctx.arc(cxWheel, 7, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#adb5bd';
        ctx.beginPath();
        ctx.arc(cxWheel, 7, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#212529';
        ctx.fillRect(cxWheel - 2, 5, 4, 4);
      });

      if (inJeep) {
        ctx.font = 'bold 14px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe599';
        ctx.textAlign = 'center';
        ctx.fillText('🔒 지프 내부 안전 대피 중 (Space 하차)', 0, -136);
      } else if (bearAlert) {
        ctx.font = 'bold 15px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffdf6b';
        ctx.textAlign = 'center';
        ctx.fillText('🚙 [여기로 달려가 탑승하세요!!]', 0, -136);
      }

      ctx.restore();
    }

    // ========================================================================
    // 6. DNF급 거대 야생 숲 나무 & 바위 도트 렌더러
    // ========================================================================
    drawPixelTree(ctx, world, t, season, time) {
      const P = 3;
      const wind = (world.state.weather === 'breeze' ? 5.5 : 2.2) * t.scale;
      const sway = Math.sin(time * 1.5 + t.swayPhase) * wind;

      ctx.save();
      ctx.translate(Math.round(t.x), Math.round(t.y));
      ctx.scale(t.scale, t.scale);
      ctx.imageSmoothingEnabled = false;

      // 짙은 숲 그늘 그림자
      ctx.fillStyle = 'rgba(8, 12, 10, 0.30)';
      ctx.beginPath();
      ctx.ellipse(10, 8, 52, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // 굵고 수피 디테일이 살아있는 나무 기둥 & 뿌리
      if (t.type === 'birch') {
        px(ctx, -6, -3, 12, 5, '#cfcac0', P); // 뿌리
        px(ctx, -4, -38, 8, 36, '#ebe7df', P);
        px(ctx, -4, -38, 2, 36, '#c9c4ba', P);
        // 자작나무 검은 옹이 무늬
        [-32, -24, -17, -9].forEach((by, idx) => {
          px(ctx, idx % 2 === 0 ? -4 : 1, by, 3, 1, '#2d2a27', P);
        });
      } else {
        px(ctx, -8, -2, 16, 4, '#453020', P);
        px(ctx, -5, -34, 10, 33, '#5c402b', P);
        px(ctx, -5, -34, 3, 33, '#3d2a1c', P);
        px(ctx, 2, -32, 2, 28, '#755338', P);
      }

      // 풍성한 다층 도트 수관 (소나무 / 설목 / 단풍나무 / 참나무)
      if (t.type === 'pine' || t.type === 'coastal_pine' || t.type === 'snow_fir') {
        const cDark = t.type === 'snow_fir' ? '#233d3c' : '#1f3f2b';
        const cMid = t.type === 'snow_fir' ? '#315452' : '#2d593d';
        const cHigh = t.type === 'snow_fir' ? '#436e6b' : '#407550';

        for (let lv = 0; lv < 4; lv++) {
          const ly = -24 - lv * 14;
          const lw = 24 - lv * 4;
          const sx = Math.round((sway * (0.3 + lv * 0.25)) / P);
          px(ctx, -lw + sx, ly, lw * 2, 5, cDark, P);
          px(ctx, -lw + 2 + sx, ly - 5, (lw - 2) * 2, 6, cMid, P);
          px(ctx, -lw + 5 + sx, ly - 9, (lw - 5) * 2, 5, cHigh, P);

          if (t.type === 'snow_fir' || season === '겨울') {
            px(ctx, -lw + 4 + sx, ly - 10, (lw - 4) * 2, 3, '#eef6fa', P);
          }
        }
      } else {
        let cDark = '#294d2d', cMid = '#3b6b40', cHigh = '#548c58';
        if (season === '봄') {
          if (t.type === 'maple') { cDark = '#b86b82'; cMid = '#de92a8'; cHigh = '#fad2de'; }
          else { cDark = '#3f6e36'; cMid = '#588f4c'; cHigh = '#78b569'; }
        } else if (season === '가을') {
          if (t.type === 'maple') { cDark = '#8c2318'; cMid = '#c93b2b'; cHigh = '#f06543'; }
          else if (t.type === 'birch') { cDark = '#9c6e1e'; cMid = '#cf992e'; cHigh = '#f5c84c'; }
          else { cDark = '#784c20'; cMid = '#a66d2e'; cHigh = '#cc8e45'; }
        } else if (season === '겨울') {
          cDark = '#5c6f75'; cMid = '#8da1a8'; cHigh = '#dce8ed';
        }

        const sx = Math.round(sway / P);
        const blobs = [
          [-14 + sx, -42, 16, 12, cDark],
          [2 + sx, -41, 15, 12, cDark],
          [-18 + sx, -50, 16, 12, cMid],
          [3 + sx, -49, 16, 12, cMid],
          [-10 + sx, -60, 20, 14, cMid],
          [-7 + sx, -64, 14, 9, cHigh],
          [-14 + sx, -52, 9, 6, cHigh],
          [5 + sx, -51, 9, 6, cHigh]
        ];
        blobs.forEach(([bx, by, bw, bh, col]) => px(ctx, bx, by, bw, bh, col, P));
      }

      ctx.restore();
    }

    drawPixelRock(ctx, r) {
      const P = 3;
      const w = Math.max(8, Math.round(r.r * 0.65));
      const h = Math.max(6, Math.round(r.r * 0.44));

      ctx.save();
      ctx.translate(Math.round(r.x), Math.round(r.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(4, 7, w * P * 0.62, h * P * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      px(ctx, -Math.floor(w / 2), -h + 2, w, h, '#4f5659', P);
      px(ctx, -Math.floor(w / 2) + 1, -h, w - 2, h - 1, '#6c7578', P);
      px(ctx, -Math.floor(w / 2) + 2, -h, Math.floor(w * 0.55), Math.floor(h * 0.5), '#8c9699', P);

      if (r.mossy) {
        px(ctx, -Math.floor(w * 0.3), -h, Math.floor(w * 0.6), 3, '#4b7a47', P);
      } else if (r.snowy) {
        px(ctx, -Math.floor(w * 0.35), -h - 1, Math.floor(w * 0.7), 3, '#f0f7fa', P);
      }
      ctx.restore();
    }

    // ========================================================================
    // 7. DNF 보스급 야생 멧돼지 & 거대 반달가슴곰 도트!
    // ========================================================================
    drawThreat(ctx, world, time) {
      const th = world.threat;
      if (!th || !th.active) return;
      const P = 3;
      const isBear = th.type === 'bear';
      const runCycle = Math.sin(time * (th.charging ? 22 : 12));
      const hop = Math.abs(runCycle) * 2.5;

      ctx.save();
      ctx.translate(Math.round(th.x), Math.round(th.y));
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.ellipse(0, 10, isBear ? 52 : 34, isBear ? 18 : 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(th.facing || 1, 1);

      if (!isBear) {
        const ls = Math.round(runCycle * 3);
        px(ctx, -10 + ls, -5 - hop, 4, 8, '#241b18', P);
        px(ctx, -5 - ls, -5 - hop, 4, 8, '#2e2320', P);
        px(ctx, 5 - ls, -5 - hop, 4, 8, '#241b18', P);
        px(ctx, 9 + ls, -5 - hop, 4, 8, '#2e2320', P);

        px(ctx, -14, -17 - hop, 26, 13, '#3b2d28', P);
        px(ctx, -11, -20 - hop, 19, 4, '#241a17', P);
        px(ctx, -9, -15 - hop, 18, 7, '#544039', P);

        px(ctx, 9, -16 - hop, 9, 9, '#3b2d28', P);
        px(ctx, 17, -12 - hop, 4, 5, '#6e5049', P);
        px(ctx, 15, -9 - hop, 4, 2, '#f7efe0', P);
        px(ctx, 18, -11 - hop, 2, 3, '#ffffff', P); // 날카로운 엄니!
        px(ctx, 13, -13 - hop, 2, 2, '#ff3b30', P);
      } else {
        // 압도적인 위압감의 거대 반달가슴곰!
        const ls = Math.round(runCycle * 3.5);
        px(ctx, -17 + ls, -9 - hop, 8, 12, '#18161c', P);
        px(ctx, -7 - ls, -8 - hop, 8, 12, '#242129', P);
        px(ctx, 6 - ls, -9 - hop, 8, 12, '#18161c', P);
        px(ctx, 14 + ls, -8 - hop, 8, 12, '#242129', P);

        px(ctx, -21, -30 - hop, 40, 22, '#201d26', P);
        px(ctx, -16, -34 - hop, 26, 5, '#2f2b38', P);
        px(ctx, -13, -27 - hop, 28, 15, '#2b2733', P);
        // 선명한 가슴 흰 반달 무늬!
        px(ctx, 13, -20 - hop, 6, 3, '#f7f1e6', P);
        px(ctx, 16, -17 - hop, 4, 4, '#f7f1e6', P);

        px(ctx, 14, -32 - hop, 13, 13, '#201d26', P);
        px(ctx, 14, -36 - hop, 4, 4, '#2f2b38', P);
        px(ctx, 21, -36 - hop, 4, 4, '#2f2b38', P);
        px(ctx, 25, -27 - hop, 6, 6, '#7a5f4e', P);
        px(ctx, 30, -27 - hop, 2, 2, '#121014', P);
        px(ctx, 26, -22 - hop, 4, 2, '#ffffff', P); // 거대 송곳니!
        px(ctx, 22, -29 - hop, 2, 2, '#ff4500', P);
      }

      ctx.restore();

      if (!isBear) {
        const bw = 64;
        const ratio = Math.max(0, th.hp / th.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(-bw / 2, -74, bw, 9);
        ctx.fillStyle = '#ff6b4a';
        ctx.fillRect(-bw / 2 + 2, -72, Math.round((bw - 4) * ratio), 5);
        ctx.font = 'bold 13px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffd6cc';
        ctx.textAlign = 'center';
        ctx.fillText('🐗 야생 멧돼지 [Space: 도끼 공격]', 0, -82);
      } else {
        ctx.font = 'bold 15px "Pretendard", sans-serif';
        ctx.fillStyle = '#ff6b6b';
        ctx.textAlign = 'center';
        ctx.fillText('🐻 반달가슴곰!! [무조건 🚙지프로 도망!!]', 0, -122);
      }

      ctx.restore();
    }

    // ========================================================================
    // 8. 이웃 캠퍼 NPC 미니 박지 (DNF 스케일)
    // ========================================================================
    drawNPCCamp(ctx, world, time) {
      const npc = world.npcVisit;
      if (!npc || !npc.active) return;
      const isHeroine = npc.isHeroine;
      const info = isHeroine
        ? { name: '한서연', tentColor: '#c99b68', coatColor: '#d99b38', coatLight: '#f2ead8', hatColor: '#4a2e20' }
        : (window.NojiData.NPCS.find((n) => n.id === npc.npcId) || window.NojiData.NPCS[0]);
      const P = 3;

      ctx.save();
      ctx.translate(Math.round(npc.x), Math.round(npc.y));
      ctx.imageSmoothingEnabled = false;

      // 실존 힐레베르그 스타일 솔로 텐트
      const bmp = this._getTentCanvas('alpine_tent', isHeroine ? 'pendleton_navajo' : 'forest_olive', true);
      ctx.drawImage(bmp, -210, -155, bmp.width * 2.4, bmp.height * 2.4);

      // 돌담 모닥불 & 스텐 삼각대 코펠
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 5) {
        px(ctx, Math.cos(a) * 6, 3 + Math.sin(a) * 3, 3, 2, '#70757a', P);
      }
      this._drawPixelFlame(ctx, 0, 2, 0.85, 'warm', time);

      // 손님용 통나무 벤치
      px(ctx, 14, 1, 13, 5, '#6e4c30', P);
      px(ctx, 14, 0, 13, 2, '#9c6e46', P);

      // NPC용 통나무 벤치 & 캐릭터
      px(ctx, -26, 1, 13, 5, '#6e4c30', P);
      if (isHeroine) {
        ctx.restore();
        this.drawSeoyeon(ctx, world, { x: npc.x - 54, y: npc.y + 6, facing: 1, pose: 'sit', vx: 0, vy: 0 }, time);
        return;
      }

      ctx.save();
      ctx.translate(-54, 4);
      px(ctx, -4, -8, 9, 5, '#495057', P);
      px(ctx, 3, -3, 6, 3, '#3b2a1e', P);
      px(ctx, -6, -20, 10, 12, info.coatColor, P);
      px(ctx, -2, -19, 6, 6, info.coatLight, P);
      px(ctx, -4, -28, 8, 8, '#f0c4a0', P);
      px(ctx, 2, -25, 2, 2, '#1c1824', P);
      px(ctx, -5, -31, 10, 3, info.hatColor, P);
      px(ctx, 5, -16, 4, 4, '#dee2e6', P);
      ctx.restore();

      const d = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
      if (d < 360 && !window.NojiRenderer.zenMode) {
        ctx.font = 'bold 13.5px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe9b3';
        ctx.textAlign = 'center';
        ctx.fillText(`🏕️ ${info.name} — [클릭/Space: 같이 먹고 마시기]`, 0, -104);
      }

      ctx.restore();
    }

    // ========================================================================
    // 9. 자작나무 숲 노지 스몰웨딩 결혼 시네마틱 픽셀 씬! (호감도 100% 이벤트)
    // ========================================================================
    drawWeddingScene(canvas, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width; // 480
      const H = canvas.height; // 270
      const P = 3;
      ctx.imageSmoothingEnabled = false;

      // 황혼빛 보랏빛-황금빛 밤하늘 그라데이션
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.65);
      sky.addColorStop(0, '#1d1b38');
      sky.addColorStop(0.6, '#432d52');
      sky.addColorStop(1, '#8c5356');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 초록 잔디 언덕
      ctx.fillStyle = '#38573b';
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
      ctx.fillStyle = '#486e4b';
      ctx.fillRect(0, H * 0.62, W, 9);

      // 하얀 자작나무 기둥 숲 배경
      [14, 34, 126, 146].forEach((bx) => {
        px(ctx, bx, 6, 5, 52, '#ebe7df', P);
        px(ctx, bx, 18, 3, 1, '#2d2a27', P);
        px(ctx, bx + 2, 32, 3, 1, '#2d2a27', P);
      });

      // 스트링 가랜드 전구 줄조명
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 46);
      ctx.quadraticCurveTo(W / 2, 92, W - 42, 46);
      ctx.stroke();
      for (let i = 1; i <= 9; i++) {
        const lx = 42 + ((W - 84) * i) / 10;
        const t = (i / 10 - 0.5) * 2;
        const ly = 69 - t * t * 23;
        ctx.fillStyle = (i + Math.floor(time * 4)) % 2 === 0 ? '#fff3bf' : '#ffc078';
        ctx.beginPath();
        ctx.arc(lx, ly, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 배경 노르디스크 화이트 면 벨텐트 & 꽃 아치
      const bmp = this._getTentCanvas('bell_tent', 'pendleton_navajo', true);
      ctx.drawImage(bmp, Math.round(W / 2 - 110), 68, 220, 145);

      // 웨딩 플라워 우드 아치
      px(ctx, 64, 34, 2, 30, '#8c5e38', P);
      px(ctx, 94, 34, 2, 30, '#8c5e38', P);
      px(ctx, 63, 32, 34, 3, '#528249', P);
      [66, 72, 78, 84, 90].forEach((fx, idx) => {
        px(ctx, fx, 31, 3, 3, idx % 2 === 0 ? '#ffccd5' : '#fff3bf', P);
      });

      // 신랑 주인공 (네이비 아웃도어 재킷 + 보타이 + 부통니에르)
      px(ctx, 71, 56, 5, 10, '#364fc7', P);
      px(ctx, 71, 49, 6, 8, '#3b4b6b', P);
      px(ctx, 75, 50, 2, 1, '#e03131', P); // 레드 보타이!
      px(ctx, 71, 43, 6, 6, '#f2c6a2', P);
      px(ctx, 70, 41, 7, 3, '#221d2b', P);

      // 신부 한서연 (아이보리 코튼 캠핑 웨딩드레스 + 면 베일 + 들꽃 부케!)
      px(ctx, 82, 54, 8, 12, '#fff9f2', P);
      px(ctx, 83, 49, 6, 7, '#ffffff', P);
      px(ctx, 83, 43, 6, 6, '#f7d2b5', P);
      px(ctx, 83, 41, 7, 3, '#593726', P);
      px(ctx, 87, 42, 5, 9, 'rgba(255,255,255,0.68)', P); // 순백 웨딩 베일!
      px(ctx, 79, 52, 3, 3, '#ff8787', P); // 들꽃 부케!

      // 두 사람 사이 반짝이는 하트
      const hy = 37 + Math.sin(time * 4) * 2;
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💍', W / 2, hy * P);

      // 축하 꽃잎 파티클 흩날림
      for (let i = 0; i < 24; i++) {
        const pxX = ((i * 73 + time * 32) % W);
        const pxY = ((i * 47 + time * 45) % H);
        ctx.fillStyle = i % 2 === 0 ? '#ffd6e0' : '#fff3bf';
        ctx.fillRect(pxX, pxY, 4, 4);
      }
    }

    // ========================================================================
    // 10. 중환자실(ICU) 입원 씬 렌더러
    // ========================================================================
    drawICUScene(canvas, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      const P = 3;

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#131d29';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1b2a38';
      ctx.fillRect(0, 0, W, H * 0.68);
      ctx.fillStyle = '#16222e';
      ctx.fillRect(0, H * 0.68, W, H * 0.32);

      // 창문 & 초승달
      px(ctx, 18, 10, 34, 32, '#0c1322', P);
      px(ctx, 17, 9, 36, 2, '#3a4e63', P);
      px(ctx, 17, 41, 36, 3, '#3a4e63', P);
      px(ctx, 34, 10, 2, 32, '#3a4e63', P);
      px(ctx, 43, 15, 5, 5, '#fff0b8', P);

      // 심전도 모니터
      px(ctx, 112, 12, 36, 26, '#2b3947', P);
      px(ctx, 114, 14, 32, 20, '#071410', P);
      px(ctx, 127, 38, 6, 24, '#3d4d5c', P);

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
        const wx = 115 * P + sx;
        const wy = 25 * P + dy;
        if (sx === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#3dff7e';
      ctx.fillText('HR 96', 116 * P, 19 * P);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillText('SpO2 98%', 116 * P, 32 * P);

      // 링거 폴대
      px(ctx, 60, 14, 1, 56, '#8fa3b5', P);
      px(ctx, 56, 14, 9, 1, '#8fa3b5', P);
      px(ctx, 55, 16, 5, 10, '#cbeeff', P);
      const dropY = 27 + Math.floor((time * 4) % 5);
      px(ctx, 57, dropY, 1, 2, '#ffffff', P);

      // 견인줄 & 중환자실 침대 & 통깁스 주인공
      px(ctx, 98, 8, 2, 22, '#607487', P);
      px(ctx, 98, 28, 1, 16, '#c2d1de', P);
      px(ctx, 36, 42, 4, 30, '#7e92a6', P);
      px(ctx, 108, 48, 4, 24, '#7e92a6', P);
      px(ctx, 38, 56, 72, 6, '#dce6f0', P);
      px(ctx, 38, 62, 72, 4, '#516578', P);
      px(ctx, 41, 50, 14, 6, '#ffffff', P);

      px(ctx, 44, 44, 11, 8, '#221c2b', P);
      px(ctx, 46, 46, 10, 7, '#f0c4a0', P);
      px(ctx, 45, 43, 11, 4, '#f5f8fa', P);
      px(ctx, 51, 44, 2, 2, '#e85d5d', P);
      px(ctx, 52, 48, 2, 1, '#1c1824', P);
      px(ctx, 54, 49, 4, 4, 'rgba(180, 235, 255, 0.78)', P);

      px(ctx, 55, 51, 16, 6, '#7cb5d9', P);
      px(ctx, 64, 51, 34, 7, '#e8f1f7', P);
      px(ctx, 58, 52, 11, 4, '#ffffff', P);
      px(ctx, 86, 47, 7, 5, '#ffffff', P);
      px(ctx, 91, 43, 11, 5, '#f2f6fa', P);
      px(ctx, 99, 40, 5, 6, '#ffffff', P);
      px(ctx, 103, 41, 2, 3, '#f0c4a0', P);
    }
  }

  window.NojiSprites = new NojiSpriteRenderer();
})();
