// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - High-Detail Pixel-Art Sprites & ICU Scene
// 타이틀 아트워크(Weekend Embers) 감성과 디테일을 인게임에 구현한 픽셀 렌더러
// ============================================================================
(function () {
  'use strict';

  // 픽셀 단위 헬퍼 (p = 픽셀 스케일, 기본 2px)
  function px(ctx, x, y, w, h, color, p) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * p), Math.round(y * p), Math.round(w * p), Math.round(h * p));
  }

  class NojiSpriteRenderer {
    // ========================================================================
    // 1. 고디테일 주인공 렌더러 (다크 헝클어진 머리 + 슬레이트 블루 후드파카 + 카고팬츠 + 등산화)
    // ========================================================================
    drawProtagonist(ctx, world, time) {
      const pl = world.state.player;
      if (pl.inJeep) return; // 차 안에 대피 중일 때는 지프 내부 실루엣으로 표시

      const P = 2; // 1 도트 = 2 월드 픽셀
      const isWalk = pl.pose === 'walk';
      const isSit = pl.pose === 'sit';
      const isChop = pl.pose === 'chop' || (world.axeSwingTimer && world.axeSwingTimer > 0);
      const isFish = pl.pose === 'fish';
      const hurtFlash = (world.hurtFlashTimer || 0) > 0 && Math.floor(time * 20) % 2 === 0;

      const stride = isWalk ? Math.sin(time * 11) : 0;
      const bob = isWalk ? Math.abs(Math.sin(time * 11)) * 1.2 : 0;
      const breath = Math.sin(time * 2.5) > 0.3 ? 0 : 0.4;

      // 주변 모닥불/랜턴 난색 림라이트 여부
      const nearWarmLight = world.hasLitFire() || world.isNightTime();

      ctx.save();
      ctx.translate(Math.round(pl.x), Math.round(pl.y));

      // 발밑 타원 그림자
      ctx.fillStyle = 'rgba(10, 12, 18, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 5, isSit ? 15 : 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(pl.facing || 1, 1);
      if (hurtFlash) {
        ctx.globalAlpha = 0.72;
      }

      const oy = -Math.round(bob);

      // 팔레트 (타이틀 캠퍼 컬러 매칭)
      const C = {
        ink: '#1c1824',
        hairDark: '#211c29',
        hairMid: '#342d40',
        hairLight: '#4e445e',
        hairRim: nearWarmLight ? '#d98e54' : '#695d7a',
        skin: hurtFlash ? '#ff9999' : '#f0c4a0',
        skinShade: '#d19b77',
        hoodDark: '#2c364f',
        hoodMain: hurtFlash ? '#a84448' : '#4a5c7d',
        hoodLight: '#687ea3',
        hoodRim: nearWarmLight ? '#ebaa6b' : '#8aa1c7',
        cord: '#e6dcc8',
        pantsMain: '#9e886b',
        pantsShade: '#78654c',
        pantsLight: '#b8a082',
        bootDark: '#261c16',
        bootMain: '#523a29',
        bootLight: '#73533d',
        lace: '#ab8c70'
      };

      if (isSit) {
        // 통나무/체어에 앉아 무릎을 세우고 불멍 & 머그컵을 든 디테일 포즈 (타이틀 완벽 재현!)
        // 엉덩이 & 접힌 다리 (카고 팬츠)
        px(ctx, -5, -6, 9, 5, C.pantsShade, P);
        px(ctx, -4, -7, 9, 4, C.pantsMain, P);
        px(ctx, 2, -8, 4, 6, C.pantsLight, P); // 세운 무릎
        px(ctx, 3, -4, 4, 4, C.pantsShade, P); // 정강이
        // 등산화
        px(ctx, 3, -1, 6, 3, C.bootMain, P);
        px(ctx, 3, 1, 7, 1, C.bootDark, P);
        px(ctx, 5, -1, 2, 1, C.lace, P);

        // 상체 슬레이트 블루 후드티 (살짝 앞으로 기댄 등선)
        px(ctx, -6, -16 + breath, 10, 10, C.ink, P);
        px(ctx, -5, -15 + breath, 8, 9, C.hoodMain, P);
        px(ctx, -5, -15 + breath, 3, 8, C.hoodDark, P); // 등 그림자
        px(ctx, 0, -14 + breath, 3, 7, C.hoodLight, P); // 불빛 받는 가슴/어깨
        // 목 뒤 풍성한 후드 주름
        px(ctx, -6, -17 + breath, 8, 3, C.hoodDark, P);
        px(ctx, -5, -17 + breath, 6, 2, C.hoodLight, P);

        // 팔 & 법랑 캠핑 머그컵
        px(ctx, -1, -13 + breath, 6, 3, C.hoodLight, P);
        px(ctx, 4, -12 + breath, 2, 2, C.skin, P);
        // 흰색 법랑 머그컵 + 커피 김
        px(ctx, 6, -14 + breath, 4, 4, '#f2ece1', P);
        px(ctx, 6, -14 + breath, 4, 1, '#3b4a66', P);
        if (Math.floor(time * 3) % 2 === 0) {
          px(ctx, 7, -17, 1, 2, 'rgba(255,248,235,0.65)', P);
          px(ctx, 8, -19, 1, 2, 'rgba(255,248,235,0.4)', P);
        }
      } else {
        // 서기 / 걷기 / 벌목 / 낚시 하체
        const leftLegY = stride > 0.2 ? -1 : 0;
        const rightLegY = stride < -0.2 ? -1 : 0;
        const leftLegX = Math.round(stride * 2.2);
        const rightLegX = Math.round(-stride * 2.2);

        // 뒷다리 (카고 팬츠 + 등산화)
        px(ctx, -4 + leftLegX, -8 + oy + leftLegY, 4, 6, C.pantsShade, P);
        px(ctx, -4 + leftLegX, -3 + oy + leftLegY, 5, 3, C.bootMain, P);
        px(ctx, -4 + leftLegX, -1 + oy + leftLegY, 5, 1, C.bootDark, P);

        // 앞다리 (카고 포켓 디테일 + 끈 달린 등산화)
        px(ctx, 0 + rightLegX, -8 + oy + rightLegY, 4, 6, C.pantsMain, P);
        px(ctx, 1 + rightLegX, -6 + oy + rightLegY, 3, 3, C.pantsLight, P); // 카고 건빵주머니
        px(ctx, 0 + rightLegX, -3 + oy + rightLegY, 5, 3, C.bootMain, P);
        px(ctx, 2 + rightLegX, -3 + oy + rightLegY, 2, 1, C.lace, P);
        px(ctx, 0 + rightLegX, -1 + oy + rightLegY, 6, 1, C.bootDark, P);

        // 뒷팔 스윙
        const backArmX = Math.round(-stride * 2);
        px(ctx, -6 + backArmX, -16 + oy, 3, 6, C.hoodDark, P);
        px(ctx, -6 + backArmX, -10 + oy, 2, 2, C.skinShade, P);

        // 몸통 (슬레이트 블루 후드 파카 + 캥거루 주머니 + 후드 스트링)
        px(ctx, -6, -18 + oy + breath, 12, 11, C.ink, P);
        px(ctx, -5, -17 + oy + breath, 10, 9, C.hoodMain, P);
        px(ctx, -5, -17 + oy + breath, 3, 9, C.hoodDark, P); // 등 음영
        px(ctx, -1, -17 + oy + breath, 5, 4, C.hoodLight, P); // 어깨 하이라이트
        px(ctx, 3, -16 + oy + breath, 2, 7, C.hoodRim, P); // 전면 난색 림라이트
        // 캥거루 주머니 재봉선
        px(ctx, -2, -12 + oy + breath, 6, 3, C.hoodDark, P);
        px(ctx, -1, -11 + oy + breath, 4, 2, C.hoodMain, P);
        // 후드 끈(스트링)
        px(ctx, 1, -16 + oy + breath, 1, 3, C.cord, P);
        px(ctx, 3, -16 + oy + breath, 1, 3, C.cord, P);
        // 풍성한 후드 카라 볼륨
        px(ctx, -6, -18 + oy + breath, 10, 2, C.hoodDark, P);
        px(ctx, -5, -18 + oy + breath, 7, 1, C.hoodLight, P);
      }

      // ======================================================================
      // 머리 & 얼굴 & 헝클어진 자연스러운 흑갈색 헤어 (모든 포즈 공통 고디테일)
      // ======================================================================
      const hy = (isSit ? -17 : -19) + oy + breath;

      // 머리 외곽 윤곽 & 목
      px(ctx, -2, hy + 1, 4, 2, C.skinShade, P);
      px(ctx, -5, hy - 8, 10, 9, C.ink, P);

      // 얼굴 피부 & 입체 음영
      px(ctx, -3, hy - 6, 7, 6, C.skin, P);
      px(ctx, -3, hy - 6, 2, 6, C.skinShade, P);
      px(ctx, -4, hy - 4, 1, 2, C.skinShade, P); // 귀
      px(ctx, 3, hy - 3, 1, 1, '#e39a88', P); // 은은한 볼/코 혈색

      // 눈 & 눈썹 (깜빡임 포함!)
      const blink = Math.sin(time * 0.9) > 0.97;
      if (blink) {
        px(ctx, 1, hy - 4, 2, 1, C.ink, P);
      } else {
        px(ctx, 1, hy - 5, 2, 1, C.hairMid, P); // 눈썹
        px(ctx, 1, hy - 4, 2, 2, C.ink, P); // 눈동자
        px(ctx, 2, hy - 4, 1, 1, '#ffffff', P); // 안광 하이라이트
      }

      // 풍성하고 결이 살아있는 다크 헤어 (타이틀 주인공 헤어 실루엣 완벽 반영!)
      px(ctx, -6, hy - 9, 11, 4, C.hairDark, P);
      px(ctx, -6, hy - 6, 4, 5, C.hairDark, P); // 뒷머리 더벅머리 결
      px(ctx, -7, hy - 5, 2, 2, C.hairDark, P); // 삐죽 나온 뒷머리 포인트
      px(ctx, -4, hy - 10, 8, 2, C.hairMid, P); // 정수리 볼륨
      px(ctx, -2, hy - 11, 4, 1, C.hairMid, P); // 윗머리 삐죽 결
      px(ctx, -1, hy - 9, 5, 2, C.hairLight, P); // 머릿결 하이라이트
      // 앞머리 가닥들
      px(ctx, 0, hy - 7, 2, 2, C.hairDark, P);
      px(ctx, 3, hy - 7, 2, 2, C.hairMid, P);
      // 모닥불/랜턴 난색 헤어 림라이트
      px(ctx, 4, hy - 9, 1, 3, C.hairRim, P);

      // ======================================================================
      // 앞팔 & 장비 액션 (도끼 스윙 / 낚싯대 / 후레쉬 비추기 / 기본 팔)
      // ======================================================================
      if (!isSit) {
        if (isChop) {
          const swingProg = world.axeSwingTimer
            ? (1 - world.axeSwingTimer / 0.32)
            : ((time * 4.5) % 1);
          const ang = -1.1 + Math.sin(swingProg * Math.PI) * 2.1;
          ctx.save();
          ctx.translate(2, (-14 + oy) * P);
          ctx.rotate(ang);
          // 앞팔
          px(ctx, 0, -1, 5, 3, C.hoodLight, P);
          px(ctx, 4, -1, 2, 2, C.skin, P);
          // 우드 핸들 부시크래프트 손도끼
          px(ctx, 5, -7, 2, 9, '#8c5e38', P);
          px(ctx, 6, -8, 4, 4, '#cfd8dc', P);
          px(ctx, 9, -8, 1, 4, '#ffffff', P); // 날카로운 도끼날 광택
          ctx.restore();

          // 공격 검기 슬래시 이펙트
          if (world.axeSwingTimer && world.axeSwingTimer > 0.08) {
            ctx.strokeStyle = 'rgba(255, 240, 195, 0.8)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(10, -24, 24, -0.9, 1.0);
            ctx.stroke();
          }
        } else if (isFish) {
          px(ctx, 0, -15 + oy, 5, 3, C.hoodLight, P);
          px(ctx, 4, -14 + oy, 2, 2, C.skin, P);
          ctx.strokeStyle = '#8c6239';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(10, (-14 + oy) * P);
          ctx.quadraticCurveTo(22, (-26 + oy) * P, 30, (-25 + oy) * P);
          ctx.stroke();
        } else if (pl.flashlightOn && (pl.flashlightBattery || 0) > 0) {
          // 밤길을 비추는 전술 후레쉬를 쥔 팔
          px(ctx, -1, -15 + oy, 6, 3, C.hoodLight, P);
          px(ctx, 4, -15 + oy, 2, 2, C.skin, P);
          // 후레쉬 본체 & 발광 렌즈
          px(ctx, 5, -15 + oy, 4, 2, '#282e38', P);
          px(ctx, 9, -15 + oy, 1, 2, '#fff5b8', P);
        } else {
          const frontArmX = Math.round(stride * 2);
          px(ctx, -1 + frontArmX, -16 + oy, 3, 6, C.hoodLight, P);
          px(ctx, -1 + frontArmX, -10 + oy, 2, 2, C.skin, P);
        }
      }

      ctx.restore();

      // 체력(HP)이 깎였을 때만 캐릭터 머리 위에 심플한 체력바 표시
      if ((pl.hp ?? 100) < 100) {
        const hpRatio = Math.max(0, (pl.hp ?? 100) / 100);
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(-20, -56, 40, 6);
        ctx.fillStyle = hpRatio > 0.4 ? '#7be382' : '#ff5252';
        ctx.fillRect(-19, -55, Math.round(38 * hpRatio), 4);
      }

      // 벌목 진행 링
      if (world.chopTask.active) {
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -58, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, -58, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.chopTask.progress);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ========================================================================
    // 2. 클래식 올리브 구형 지프 체로키 XJ (타이틀 왼쪽 차량 완벽 재현!)
    //    곰 출현 시 유일한 생존 대피처 + 후레쉬 시거잭 충전소
    // ========================================================================
    drawJeepXJ(ctx, world, time) {
      const jeep = world.jeep;
      if (!jeep) return;
      const inJeep = Boolean(world.state.player.inJeep);
      const bearAlert = world.threat && world.threat.type === 'bear';
      const P = 2;

      ctx.save();
      ctx.translate(Math.round(jeep.x), Math.round(jeep.y));

      // 묵직한 차체 바닥 그림자
      ctx.fillStyle = 'rgba(8, 10, 14, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 66, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // 곰 대피 미션 중일 때 차량 주변 강조 유도 링
      if (bearAlert && !inJeep) {
        const pulse = 0.45 + Math.sin(time * 8) * 0.35;
        ctx.strokeStyle = `rgba(255, 214, 102, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 8, 74 + Math.sin(time * 8) * 5, 28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 각진 XJ 지프 바디 (측후면 쿼터뷰 픽셀 디테일)
      // 하단 섀시 & 검은 가니쉬
      px(ctx, -30, -4, 60, 6, '#26282e', P);
      // 메인 올리브 그린 하단 차체
      px(ctx, -31, -13, 62, 10, '#5a6950', P);
      px(ctx, -31, -14, 46, 3, '#76876a', P); // 숄더 하이라이트 라인
      px(ctx, 14, -13, 17, 9, '#68785d', P); // 전면 보닛

      // 상단 캐빈 루프 & 필러
      px(ctx, -26, -24, 41, 11, '#4c5944', P);
      px(ctx, -25, -25, 39, 3, '#7d8f70', P); // 루프 상판

      // 창문 3칸 (차 안에 대피 중이면 따뜻한 실내등 + 주인공 실루엣!)
      const winCol = inJeep ? '#ffd584' : '#32364d';
      const winRef = inJeep ? '#ffe9b3' : '#4d5475';
      px(ctx, -23, -22, 11, 8, winCol, P);
      px(ctx, -10, -22, 11, 8, winCol, P);
      px(ctx, 3, -22, 10, 8, winCol, P);
      // 유리창 대각선 반사광 또는 탑승자 실루엣
      if (inJeep) {
        px(ctx, 5, -20, 5, 6, '#362e3d', P); // 운전석에 대피한 주인공 실루엣
      } else {
        px(ctx, -21, -21, 3, 6, winRef, P);
        px(ctx, -8, -21, 3, 6, winRef, P);
      }

      // 루프랙 (검은 철제 프레임 + 우드 슬랫 + 카고백)
      px(ctx, -24, -28, 35, 2, '#22202b', P);
      px(ctx, -21, -27, 29, 1, '#8f6948', P);
      px(ctx, -18, -31, 12, 3, '#4f5746', P); // 루프 위 카고 박스

      // 도어 핸들 & 주유구 & 테일램프 & 헤드라이트
      px(ctx, -9, -11, 3, 1, '#22202b', P);
      px(ctx, 3, -11, 3, 1, '#22202b', P);
      // 후미등 (주황+빨강 클래식 체로키 램프)
      px(ctx, -31, -12, 2, 3, '#f29f3d', P);
      px(ctx, -31, -9, 2, 4, '#d94832', P);
      // 전면 방향지시등 & 헤드램프
      px(ctx, 30, -11, 2, 4, inJeep ? '#fff8c9' : '#ffe082', P);

      // 오프로드 머드 타이어 & 5스포크 휠 (전/후륜)
      [-18, 17].forEach((wx) => {
        ctx.fillStyle = '#211f26';
        ctx.beginPath();
        ctx.arc(wx * P, 4, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#383640';
        ctx.beginPath();
        ctx.arc(wx * P, 4, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9aa0ab';
        ctx.beginPath();
        ctx.arc(wx * P, 4, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#211f26';
        ctx.fillRect(wx * P - 1, 3, 2, 2);
      });

      // 상태 라벨
      if (inJeep) {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe599';
        ctx.textAlign = 'center';
        ctx.fillText('🔒 차 안 안전 대피 중 (Space로 하차)', 0, -68);
      } else if (bearAlert) {
        ctx.font = 'bold 13px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffdf6b';
        ctx.textAlign = 'center';
        ctx.fillText('🚙 [여기로 달려가 탑승!!]', 0, -68);
      }

      ctx.restore();
    }

    // ========================================================================
    // 3. 야생 멧돼지 & 반달가슴곰 픽셀 몬스터 렌더러
    // ========================================================================
    drawThreat(ctx, world, time) {
      const th = world.threat;
      if (!th || !th.active) return;

      const P = 2;
      const runCycle = Math.sin(time * (th.charging ? 22 : 13));
      const hop = Math.abs(runCycle) * 2.5;

      ctx.save();
      ctx.translate(Math.round(th.x), Math.round(th.y));

      // 그림자
      const isBear = th.type === 'bear';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 6, isBear ? 28 : 20, isBear ? 11 : 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(th.facing || 1, 1);

      if (!isBear) {
        // 🐗 야생 멧돼지 (거친 갈색 등갈기 + 흰 엄니 + 붉은 안광)
        const legShift = Math.round(runCycle * 2.5);
        // 네 다리
        px(ctx, -8 + legShift, -4 - hop, 3, 6, '#241b18', P);
        px(ctx, -4 - legShift, -4 - hop, 3, 6, '#2e2320', P);
        px(ctx, 4 - legShift, -4 - hop, 3, 6, '#241b18', P);
        px(ctx, 7 + legShift, -4 - hop, 3, 6, '#2e2320', P);

        // 근육질 몸통 & 솟은 등갈기 털
        px(ctx, -11, -13 - hop, 21, 10, '#3b2d28', P);
        px(ctx, -9, -15 - hop, 15, 3, '#261c19', P); // 뻣뻣한 등갈기
        px(ctx, -7, -16 - hop, 3, 1, '#261c19', P);
        px(ctx, -2, -16 - hop, 3, 1, '#261c19', P);
        px(ctx, 3, -16 - hop, 3, 1, '#261c19', P);
        px(ctx, -8, -11 - hop, 14, 5, '#523f38', P); // 몸통 측면 음영

        // 머리 & 주둥이 & 날카로운 흰 어금니(엄니)
        px(ctx, 7, -12 - hop, 7, 7, '#3b2d28', P);
        px(ctx, 13, -9 - hop, 3, 4, '#6e5049', P); // 코
        px(ctx, 12, -7 - hop, 3, 2, '#f7efe0', P); // 아래에서 위로 솟은 흰 엄니!
        px(ctx, 14, -8 - hop, 1, 2, '#ffffff', P);

        // 성난 붉은 눈빛
        px(ctx, 10, -10 - hop, 2, 2, '#ff3b30', P);

        // 돌진 중 콧김
        if (th.charging || th.windup > 0) {
          px(ctx, 16, -9 - hop, 3, 2, 'rgba(255,255,255,0.65)', P);
        }
      } else {
        // 🐻 거대 야생 반달가슴곰 (압도적인 덩치 + 가슴 흰 반달 무늬 + 포효)
        const legShift = Math.round(runCycle * 3);
        // 굵은 네 다리와 발톱
        px(ctx, -13 + legShift, -7 - hop, 6, 9, '#19171c', P);
        px(ctx, -5 - legShift, -6 - hop, 6, 9, '#242129', P);
        px(ctx, 5 - legShift, -7 - hop, 6, 9, '#19171c', P);
        px(ctx, 11 + legShift, -6 - hop, 6, 9, '#242129', P);

        // 거대한 어깨 혹과 몸통
        px(ctx, -16, -22 - hop, 31, 16, '#211e26', P);
        px(ctx, -12, -25 - hop, 20, 4, '#2e2a36', P); // 등 어깨 근육
        px(ctx, -10, -20 - hop, 22, 11, '#2d2933', P);

        // 상징적인 가슴 흰색 반달(V자) 무늬!
        px(ctx, 10, -15 - hop, 4, 2, '#f5efe4', P);
        px(ctx, 12, -13 - hop, 3, 3, '#f5efe4', P);

        // 곰 머리 & 둥근 귀 & 포효하는 주둥이
        px(ctx, 11, -24 - hop, 10, 10, '#211e26', P);
        px(ctx, 11, -27 - hop, 3, 3, '#2e2a36', P); // 귀
        px(ctx, 16, -27 - hop, 3, 3, '#2e2a36', P);
        px(ctx, 19, -20 - hop, 5, 5, '#785e4d', P); // 갈색 주둥이
        px(ctx, 23, -20 - hop, 2, 2, '#121014', P); // 코
        px(ctx, 20, -16 - hop, 3, 1, '#fff5eb', P); // 송곳니

        // 번뜩이는 맹수의 눈빛
        px(ctx, 17, -22 - hop, 2, 2, '#ff4500', P);
      }

      ctx.restore();

      // 상단 상태바 / 경고 텍스트
      if (!isBear) {
        // 멧돼지 체력바
        const bw = 44;
        const ratio = Math.max(0, th.hp / th.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(-bw / 2, -44, bw, 7);
        ctx.fillStyle = '#ff6b4a';
        ctx.fillRect(-bw / 2 + 1, -43, Math.round((bw - 2) * ratio), 5);
        ctx.font = 'bold 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffd6cc';
        ctx.textAlign = 'center';
        ctx.fillText('🐗 야생 멧돼지 (도끼 공격/회피)', 0, -50);
      } else {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#ff6b6b';
        ctx.textAlign = 'center';
        ctx.fillText('🐻 반달가슴곰!! [무조건 🚙차로 도망!!]', 0, -64);
      }

      ctx.restore();
    }

    // ========================================================================
    // 4. 멀찍이 자리 잡은 이웃 노지 캠퍼 NPC & 미니 박지 렌더러
    // ========================================================================
    drawNPCCamp(ctx, world, time) {
      const npc = world.npcVisit;
      if (!npc || !npc.active) return;
      const info = window.NojiData.NPCS.find((n) => n.id === npc.npcId) || window.NojiData.NPCS[0];
      const P = 2;

      ctx.save();
      ctx.translate(Math.round(npc.x), Math.round(npc.y));

      // 1) 아담한 백패킹 A프레임 텐트 (뒤편)
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(-36, -16, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = info.tentColor || '#7b8c56';
      ctx.beginPath();
      ctx.moveTo(-62, -14);
      ctx.lineTo(-36, -48);
      ctx.lineTo(-10, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd685';
      ctx.beginPath();
      ctx.moveTo(-45, -14);
      ctx.lineTo(-36, -32);
      ctx.lineTo(-27, -14);
      ctx.closePath();
      ctx.fill();

      // 2) 돌담 모닥불 + 보글보글 코펠 냄비
      ctx.fillStyle = '#6e7075';
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 12, 8 + Math.sin(a) * 6, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      const flk = Math.sin(time * 14) * 2;
      ctx.fillStyle = '#ff7733';
      ctx.beginPath();
      ctx.moveTo(-8, 8);
      ctx.quadraticCurveTo(flk, -12, 8, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe17d';
      ctx.beginPath();
      ctx.moveTo(-4, 8);
      ctx.quadraticCurveTo(-flk * 0.5, -5, 4, 8);
      ctx.fill();

      // 손님용 통나무 의자 (우측에 플레이어가 앉을 수 있는 통나무)
      px(ctx, 13, 1, 11, 5, '#6e4c30', P);
      px(ctx, 13, 0, 11, 2, '#8c6443', P);

      // 3) 통나무에 앉아 있는 이웃 캠퍼 NPC (좌측)
      px(ctx, -21, 1, 11, 5, '#6e4c30', P);
      ctx.save();
      ctx.translate(-30, 2);
      // 다리 & 부츠
      px(ctx, -3, -5, 7, 4, '#594e45', P);
      px(ctx, 2, -2, 5, 3, '#3b2a1e', P);
      // 아우터 점퍼
      px(ctx, -5, -14, 8, 9, info.coatColor || '#ba6d3c', P);
      px(ctx, -2, -13, 5, 4, info.coatLight || '#d98c57', P);
      // 머리 & 모자
      px(ctx, -3, -20, 6, 6, '#f0c4a0', P);
      px(ctx, 1, -18, 1, 1, '#1c1824', P);
      px(ctx, -4, -22, 8, 3, info.hatColor || '#3e5c47', P);
      // 손에 든 따뜻한 컵
      px(ctx, 4, -12, 3, 3, '#e8dfd1', P);
      ctx.restore();

      // 머리 위 반가운 말풍선 힌트
      const d = Math.hypot(world.state.player.x - npc.x, world.state.player.y - npc.y);
      if (d < 220 && !window.NojiRenderer.zenMode) {
        ctx.font = 'bold 12px "Pretendard", sans-serif';
        ctx.fillStyle = '#ffe9b3';
        ctx.textAlign = 'center';
        ctx.fillText(`🏕️ ${info.name} — [클릭/Space: 같이 먹고 마시기]`, 0, -58);
      }

      ctx.restore();
    }

    // ========================================================================
    // 5. 중환자실(ICU) 입원 시네마틱 픽셀 씬 렌더러 (멧돼지/곰 회피 실패 시!)
    // ========================================================================
    drawICUScene(canvas, time, cause) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width; // 480
      const H = canvas.height; // 270
      const P = 3; // 큼직하고 선명한 레트로 픽셀 스케일 (160 x 90 그리드)

      ctx.imageSmoothingEnabled = false;

      // 병실 어두운 청록색 밤 배경
      ctx.fillStyle = '#131d29';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1b2a38';
      ctx.fillRect(0, 0, W, H * 0.68);
      // 바닥 타일
      ctx.fillStyle = '#16222e';
      ctx.fillRect(0, H * 0.68, W, H * 0.32);
      ctx.fillStyle = '#223344';
      ctx.fillRect(0, Math.floor(H * 0.68), W, 4);

      // 병실 창문 & 밤하늘 초승달
      px(ctx, 18, 10, 34, 32, '#0c1322', P);
      px(ctx, 17, 9, 36, 2, '#3a4e63', P);
      px(ctx, 17, 41, 36, 3, '#3a4e63', P);
      px(ctx, 34, 10, 2, 32, '#3a4e63', P);
      // 창밖 달빛과 빌딩 실루엣
      px(ctx, 43, 15, 5, 5, '#fff0b8', P);
      px(ctx, 20, 31, 7, 10, '#162038', P);
      px(ctx, 28, 27, 6, 14, '#1a2742', P);
      px(ctx, 38, 33, 11, 8, '#162038', P);

      // ======================================================================
      // 심전도(ECG) 바이탈 모니터 (실시간 초록 파형 스크롤!)
      // ======================================================================
      px(ctx, 112, 12, 36, 26, '#2b3947', P);
      px(ctx, 114, 14, 32, 20, '#071410', P);
      px(ctx, 127, 38, 6, 24, '#3d4d5c', P);

      // 실시간 심전도 P-QRS-T 파형 그리기
      ctx.strokeStyle = '#3dff7e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let sx = 0; sx < 92; sx++) {
        const phase = ((sx + time * 58) % 36) / 36;
        let dy = 0;
        if (phase > 0.42 && phase < 0.47) dy = -4;
        else if (phase >= 0.47 && phase < 0.51) dy = 5;
        else if (phase >= 0.51 && phase < 0.57) dy = -18; // 날카로운 심박 피크!
        else if (phase >= 0.57 && phase < 0.62) dy = 8;
        else if (phase >= 0.68 && phase < 0.78) dy = -5;

        const wx = 115 * P + sx;
        const wy = 25 * P + dy;
        if (sx === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // 모니터 숫자 표시
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#3dff7e';
      ctx.fillText('HR 96', 116 * P, 19 * P);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillText('SpO2 98%', 116 * P, 32 * P);

      // ======================================================================
      // 수액 링거 폴대 (물방울 똑똑 애니메이션)
      // ======================================================================
      px(ctx, 60, 14, 1, 56, '#8fa3b5', P);
      px(ctx, 56, 14, 9, 1, '#8fa3b5', P);
      px(ctx, 55, 16, 5, 10, '#cbeeff', P); // 수액 팩
      px(ctx, 56, 18, 3, 6, '#7fd4ff', P);
      // 떨어지는 수액 방울
      const dropY = 27 + Math.floor((time * 4) % 5);
      px(ctx, 57, dropY, 1, 2, '#ffffff', P);

      // ======================================================================
      // 중환자실 침대 & 붕대·깁스 투혼의 주인공!
      // ======================================================================
      // 다리 견인 치료 프레임 (천장 줄에 매달린 깁스 다리!)
      px(ctx, 98, 8, 2, 22, '#607487', P);
      px(ctx, 98, 28, 1, 16, '#c2d1de', P); // 견인 줄

      // 침대 프레임 & 매트리스
      px(ctx, 36, 42, 4, 30, '#7e92a6', P); // 헤드보드
      px(ctx, 108, 48, 4, 24, '#7e92a6', P); // 풋보드
      px(ctx, 38, 56, 72, 6, '#dce6f0', P); // 매트리스
      px(ctx, 38, 62, 72, 4, '#516578', P); // 침대 하단 프레임
      // 베개
      px(ctx, 41, 50, 14, 6, '#ffffff', P);

      // 누워 있는 주인공 (머리 붕대 + 산소마스크 + 팔 깁스 + 매달린 다리 통깁스!)
      // 뒤통수 머리카락 & 얼굴
      px(ctx, 44, 44, 11, 8, '#221c2b', P);
      px(ctx, 46, 46, 10, 7, '#f0c4a0', P);
      // 하얀 머리 압박 붕대 + 붉은 반창고
      px(ctx, 45, 43, 11, 4, '#f5f8fa', P);
      px(ctx, 51, 44, 2, 2, '#e85d5d', P);
      // 어질어질한 눈 (@ _ @ / 깜빡임)
      if (Math.floor(time * 2) % 2 === 0) {
        px(ctx, 52, 48, 2, 1, '#1c1824', P);
      } else {
        px(ctx, 52, 47, 2, 2, '#1c1824', P);
      }
      // 반투명 산소 호흡기 마스크
      px(ctx, 54, 49, 4, 4, 'rgba(180, 235, 255, 0.78)', P);

      // 환자복 상의 & 덮은 병원 이불
      px(ctx, 55, 51, 16, 6, '#7cb5d9', P);
      px(ctx, 64, 51, 34, 7, '#e8f1f7', P);
      px(ctx, 64, 51, 34, 2, '#9ec5e0', P);

      // 왼팔 석고 깁스
      px(ctx, 58, 52, 11, 4, '#ffffff', P);
      px(ctx, 62, 53, 2, 2, '#d97777', P);

      // 위로 번쩍 들려 견인줄에 매달린 오른다리 통깁스! (개그 & 디테일 포인트!)
      px(ctx, 86, 47, 7, 5, '#ffffff', P);
      px(ctx, 91, 43, 11, 5, '#f2f6fa', P);
      px(ctx, 99, 40, 5, 6, '#ffffff', P);
      px(ctx, 103, 41, 2, 3, '#f0c4a0', P); // 꼼지락거리는 발가락!

      // 침대 난간
      px(ctx, 52, 53, 38, 1, '#8fa3b5', P);
      px(ctx, 56, 53, 1, 7, '#8fa3b5', P);
      px(ctx, 72, 53, 1, 7, '#8fa3b5', P);
      px(ctx, 88, 53, 1, 7, '#8fa3b5', P);

      // 상단 은은한 병실 조명 후광
      const grad = ctx.createRadialGradient(W * 0.46, 20, 10, W * 0.46, 120, 240);
      grad.addColorStop(0, 'rgba(170, 225, 255, 0.14)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  window.NojiSprites = new NojiSpriteRenderer();
})();
