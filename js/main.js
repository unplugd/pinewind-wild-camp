// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Input Controller & Main Loop
// ============================================================================
(function () {
  'use strict';

  const NojiInput = {
    keys: {},
    joyX: 0,
    joyY: 0,
    mouseMovedRecently: false
  };
  window.NojiInput = NojiInput;

  let mouseTimer = null;

  function findShorePointNear(world, fromX, fromY, waterX, waterY) {
    let bestX = fromX;
    let bestY = fromY;
    const steps = 28;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const tx = fromX + (waterX - fromX) * t;
      const ty = fromY + (waterY - fromY) * t;
      if (world.isWalkable(tx, ty)) {
        bestX = tx;
        bestY = ty;
      } else {
        break;
      }
    }
    return { x: bestX, y: bestY };
  }

  function setupInputs(canvas, world, renderer, ui, audio) {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }

      // 타이틀 화면이 열려 있을 때 Enter로 바로 야영 시작!
      if (window.NojiTitleScene && window.NojiTitleScene.active) {
        if (!e.repeat && e.code === 'Enter') {
          e.preventDefault();
          window.NojiTitleScene.hide();
          audio.init();
        }
        return;
      }

      // 중환자실 입원 중일 때 Space/Enter로 퇴원 가능
      if (world.icuState.active) {
        if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          ui.closeICUScene();
          world.dischargeFromICU();
          ui.updateHUD();
        }
        return;
      }

      NojiInput.keys[e.code] = true;

      // 키 길게 누르기(repeat)로 인한 무한 상호작용 완벽 차단!
      if (e.repeat) return;

      if (e.code === 'Escape') {
        if (world.placement.active) {
          world.placement.active = false;
          ui.updateHUD();
        } else if (ui.activeModal) {
          ui.closeModal();
        } else if (renderer.zenMode) {
          ui.toggleZenMode(false);
        }
        return;
      }

      // [F] 후레쉬 ON/OFF 토글
      if (e.code === 'KeyF') {
        audio.init();
        world.toggleFlashlight();
        ui.updateHUD();
        return;
      }

      // [Space] / [E] 단일 상호작용 & 도끼 공격
      if (e.code === 'Space' || e.code === 'KeyE') {
        if (!ui.activeModal) {
          e.preventDefault();
          audio.init();
          world.interactNearest();
          ui.updateHUD();
        }
        return;
      }

      if (e.code === 'KeyZ') {
        audio.init();
        ui.toggleZenMode();
        return;
      }

      const modalHotkeys = {
        Digit1: 'bag',
        Digit2: 'cook',
        Digit3: 'gear',
        Digit4: 'map',
        Digit5: 'stars',
        Digit6: 'compendium'
      };
      if (modalHotkeys[e.code]) {
        audio.init();
        const target = modalHotkeys[e.code];
        if (ui.activeModal === target) ui.closeModal();
        else if (target === 'stars') ui.openStargazingModal();
        else ui.openModal(target);
      }
    });

    window.addEventListener('keyup', (e) => {
      NojiInput.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      NojiInput.keys = {};
    });

    // 마우스 포인터 이동 -> 장비 배치 좌표 & 후레쉬 조사 각도 실시간 추적!
    canvas.addEventListener('pointermove', (e) => {
      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      if (world.placement.active) {
        world.placement.x = pt.x;
        world.placement.y = pt.y;
      }
      const p = world.state.player;
      if (!p.inJeep) {
        const dx = pt.x - p.x;
        const dy = pt.y - (p.y - 22);
        if (Math.hypot(dx, dy) > 8) {
          p.aimAngle = Math.atan2(dy, dx);
          if (p.flashlightOn && p.pose === 'stand') {
            p.facing = dx >= 0 ? 1 : -1;
          }
        }
        NojiInput.mouseMovedRecently = true;
        clearTimeout(mouseTimer);
        mouseTimer = setTimeout(() => {
          NojiInput.mouseMovedRecently = false;
        }, 1200);
      }
    });

    // 마우스 클릭 / 모바일 터치 탭
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      if (world.icuState.active) return;
      audio.init();

      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      const wx = pt.x;
      const wy = pt.y;
      const p = world.state.player;

      // 후레쉬 방향도 터치/클릭 지점으로 갱신
      p.aimAngle = Math.atan2(wy - (p.y - 22), wx - p.x);

      // 1) 배치 모드 확정
      if (world.placement.active) {
        world.placement.x = wx;
        world.placement.y = wy;
        world.confirmPlacement();
        ui.updateHUD();
        return;
      }

      // 2) 내 지프 차량(🚙) 클릭 -> 대피 또는 하차/충전!
      if (world.jeep && Math.hypot(world.jeep.x - wx, (world.jeep.y - 12) - wy) < 62) {
        if (p.inJeep || Math.hypot(p.x - world.jeep.x, p.y - world.jeep.y) < 86) {
          world.interactJeep();
        } else {
          world.movePlayerTo(world.jeep.x, world.jeep.y + 18, () => world.interactJeep());
        }
        ui.updateHUD();
        return;
      }

      // 3) 야간 멧돼지 / 곰 클릭!
      if (world.threat && world.threat.active && Math.hypot(world.threat.x - wx, (world.threat.y - 14) - wy) < 52) {
        if (world.threat.type === 'bear') {
          world.notify('🐻 곰은 도끼로 싸울 수 없습니다!! 지프 차량(🚙)으로 도망치세요!!');
          world.movePlayerTo(world.jeep.x, world.jeep.y + 16, () => world.interactJeep());
        } else {
          const d = Math.hypot(p.x - world.threat.x, p.y - world.threat.y);
          if (d < 96) {
            world.attackThreatWithAxe();
          } else {
            world.movePlayerTo(world.threat.x, world.threat.y, () => world.attackThreatWithAxe());
          }
        }
        ui.updateHUD();
        return;
      }

      // 4) 낚시 입질 중이면 즉시 챔질!
      if (world.fishing.active && world.fishing.phase === 'bite') {
        world.reelInFish();
        ui.updateHUD();
        return;
      }

      // 5) 멀찍이 있는 이웃 캠퍼 NPC 클릭 -> 놀러 가서 같이 먹고 마시기!
      if (world.npcVisit && world.npcVisit.active && Math.hypot(world.npcVisit.x - wx, (world.npcVisit.y - 10) - wy) < 65) {
        if (Math.hypot(p.x - world.npcVisit.x, p.y - world.npcVisit.y) < 92) {
          world.interactNPC();
        } else {
          world.movePlayerTo(world.npcVisit.x + 34, world.npcVisit.y + 8, () => world.interactNPC());
        }
        return;
      }

      // 6) LNT 흔적 클릭
      const cleanHit = world.cleanNodes.find((c) => Math.hypot(c.x - wx, c.y - wy) < 30);
      if (cleanHit) {
        world.movePlayerTo(cleanHit.x, cleanHit.y, () => world.cleanSiteNode(cleanHit.uid));
        return;
      }

      // 7) 평화로운 야생동물 클릭
      const wildHit = world.wildlifeEntities.find((w) => Math.hypot(w.x - wx, w.y - wy) < 38);
      if (wildHit) {
        if (Math.hypot(p.x - wildHit.x, p.y - wildHit.y) < 95) {
          world.observeWildlife(wildHit.uid);
        } else {
          const ang = Math.atan2(p.y - wildHit.y, p.x - wildHit.x);
          world.movePlayerTo(wildHit.x + Math.cos(ang) * 55, wildHit.y + Math.sin(ang) * 55, () => {
            world.observeWildlife(wildHit.uid);
          });
        }
        return;
      }

      // 8) 채집물 클릭
      const forageHit = world.forageNodes.find((f) => Math.hypot(f.x - wx, f.y - wy) < 30);
      if (forageHit) {
        world.movePlayerTo(forageHit.x, forageHit.y, () => world.collectForage(forageHit.uid));
        return;
      }

      // 9) 설치 기어 클릭
      const gearHit = world.getPlacedGearList().find((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || info.category === 'tarp') return false;
        return Math.hypot(g.x - wx, g.y - wy) < Math.max(26, info.radius + 8);
      });
      if (gearHit) {
        const d = Math.hypot(p.x - gearHit.x, p.y - gearHit.y);
        if (d < 66) world.interactPlacedGear(gearHit.uid);
        else world.movePlayerTo(gearHit.x, gearHit.y + 18, () => world.interactPlacedGear(gearHit.uid));
        return;
      }

      // 10) 나무 클릭 -> 벌목
      const treeHit = world.trees.find((t) => Math.hypot(t.x - wx, (t.y - 16) - wy) < 32);
      if (treeHit) {
        const side = p.x < treeHit.x ? -28 : 28;
        world.movePlayerTo(treeHit.x + side, treeHit.y + 8, () => world.startChopTree(treeHit));
        return;
      }

      // 11) 수면 클릭 -> 물가로 걸어가 낚시
      if (world.getWaterFactor(wx, wy) > 0.05) {
        const shore = findShorePointNear(world, p.x, p.y, wx, wy);
        world.movePlayerTo(shore.x, shore.y, () => world.startFishing());
        return;
      }

      // 12) 일반 땅 클릭 -> 이동
      world.movePlayerTo(wx, wy);
    });

    // 모바일 캔버스 길게 누르기 시 iOS/Android 이미지 복사·저장 콜아웃 및 돋보기 원천 차단!
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      // 모바일 터치 길게 누르기로 발생한 contextmenu에서는 장비 회수가 오작동하지 않도록 보호
      if (e.pointerType === 'touch' || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && e.button !== 2)) {
        return;
      }
      if (world.placement.active) {
        world.placement.active = false;
        ui.updateHUD();
        return;
      }
      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      const gearList = world.getPlacedGearList();
      const hit = gearList.find((g) => {
        const info = world.getGearInfo(g.gearId);
        return info && info.category !== 'tarp' && Math.hypot(g.x - pt.x, g.y - pt.y) < 32;
      }) || gearList.find((g) => {
        const info = world.getGearInfo(g.gearId);
        return info && info.category === 'tarp' && Math.hypot(g.x - pt.x, g.y - pt.y) < 48;
      });
      if (hit) {
        world.removePlacedGear(hit.uid);
        ui.updateHUD();
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      renderer.adjustZoom(e.deltaY < 0 ? 0.1 : -0.1);
    }, { passive: false });

    // 모바일 가상 조이스틱
    const joyZone = document.getElementById('joystick-zone');
    const joyStick = document.getElementById('joystick-knob');
    if (joyZone && joyStick) {
      let activeId = null;
      let centerX = 0;
      let centerY = 0;

      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
      }, { passive: false });

      joyZone.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        audio.init();
        activeId = e.pointerId;
        joyZone.setPointerCapture(activeId);
        const rect = joyZone.getBoundingClientRect();
        centerX = rect.left + rect.width / 2;
        centerY = rect.top + rect.height / 2;
      });

      joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        const dx = e.clientX - centerX;
        const dy = e.clientY - centerY;
        const maxR = 34;
        const d = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, d);
        const ang = Math.atan2(dy, dx);
        const kx = Math.cos(ang) * clamped;
        const ky = Math.sin(ang) * clamped;
        joyStick.style.transform = `translate(${kx}px, ${ky}px)`;
        NojiInput.joyX = kx / maxR;
        NojiInput.joyY = ky / maxR;
      });

      const resetJoy = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        joyStick.style.transform = 'translate(0px, 0px)';
        NojiInput.joyX = 0;
        NojiInput.joyY = 0;
      };
      joyZone.addEventListener('pointerup', resetJoy);
      joyZone.addEventListener('pointercancel', resetJoy);
    }
  }

  // ==========================================================================
  // 모바일 브라우저 전용: 더블탭 확대 · 핀치 줌 · 길게 누르기 이미지복사/콜아웃 완벽 방지
  // ==========================================================================
  function setupMobileTouchGuards() {
    const isTextInput = (el) => {
      if (!el || !el.tagName) return false;
      if (el.tagName === 'TEXTAREA') return true;
      return el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search');
    };

    // 1) 전역 우클릭 / 길게 누르기 컨텍스트 메뉴('이미지 복사', '공유' 등) 원천 차단
    document.addEventListener('contextmenu', (e) => {
      if (!isTextInput(e.target)) {
        e.preventDefault();
      }
    }, { capture: true });

    // 2) 텍스트 선택 및 이미지 드래그 차단
    document.addEventListener('selectstart', (e) => {
      if (!isTextInput(e.target)) {
        e.preventDefault();
      }
    });

    document.addEventListener('dragstart', (e) => {
      e.preventDefault();
    });

    // 3) 더블탭 / 더블클릭 화면 확대 방지
    document.addEventListener('dblclick', (e) => {
      e.preventDefault();
    }, { passive: false });

    // 4) iOS Safari 전용 제스처 핀치 줌 차단
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
      document.addEventListener(evtName, (e) => {
        e.preventDefault();
      }, { passive: false });
    });

    // 5) 멀티터치 줌 및 캔버스/배경 롱프레스 콜아웃 차단
    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      const tgt = e.target;
      if (!tgt || !tgt.closest) return;

      // 캔버스나 이미지를 직접 길게 누를 때 iOS '이미지 복사' 팝업 차단
      if ((tgt.tagName === 'CANVAS' || tgt.tagName === 'IMG') && !tgt.closest('button')) {
        e.preventDefault();
        return;
      }

      // 타이틀 화면 / 중환자실 오버레이 빈 배경 길게 누르기 시 콜아웃 차단 (버튼 클릭은 정상 통과)
      if ((tgt.closest('#intro-overlay') || tgt.closest('#icu-overlay')) && !tgt.closest('button')) {
        e.preventDefault();
      }
    }, { passive: false });

    // 6) 모바일 바운스 스크롤 및 두 손가락 줌 이동 차단 (모달 내부 스크롤과 슬라이더만 허용)
    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      const tgt = e.target;
      if (!tgt || !tgt.closest) return;
      if (!tgt.closest('#modal-body, .dock-bar, input[type="range"]')) {
        e.preventDefault();
      }
    }, { passive: false });

    // 7) 빠른 연속 터치(touchend) 시 일부 모바일 브라우저의 강제 확대 방지
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      const tgt = e.target;
      const isInteractive = tgt && tgt.closest && tgt.closest('button, input, label, a, #modal-body');
      if (now - lastTouchEnd < 320 && !isInteractive) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });
  }

  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const world = window.NojiWorld;
    const renderer = window.NojiRenderer;
    const ui = window.NojiUI;
    const audio = window.NojiAudio;

    world.load();
    renderer.attach(canvas);
    renderer.cam.x = world.state.player.x;
    renderer.cam.y = world.state.player.y - 14;
    ui.init(world, renderer, audio);
    setupMobileTouchGuards();
    setupInputs(canvas, world, renderer, ui, audio);

    // Weekend Embers 감성 픽셀 타이틀 화면 초기화
    if (window.NojiTitleScene) {
      window.NojiTitleScene.init(() => {
        audio.init();
        ui.updateHUD();
      });
    }

    let lastTime = performance.now();
    let hudTimer = 0;

    function loop(now) {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // 타이틀 화면이 덮여 있지 않을 때만 인게임 시간·맹수 시뮬레이션 진행!
      if (!window.NojiTitleScene || !window.NojiTitleScene.active) {
        world.update(dt);
        renderer.render(world, dt);

        hudTimer += dt;
        if (hudTimer >= 0.2) {
          hudTimer = 0;
          ui.updateHUD();
        }
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);

    window.addEventListener('beforeunload', () => {
      world.save();
    });
  });
})();
