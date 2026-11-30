// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Input Controller & Main Loop
// ============================================================================
(function () {
  'use strict';

  const NojiInput = {
    keys: {},
    joyX: 0,
    joyY: 0
  };
  window.NojiInput = NojiInput;

  function findShorePointNear(world, fromX, fromY, waterX, waterY) {
    // 플레이어에서 클릭한 수면 방향으로 이동하며 걸을 수 있는 마지막 물가 지점 탐색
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
    // 키보드 입력
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }

      NojiInput.keys[e.code] = true;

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

      if (e.code === 'Space' || e.code === 'KeyE') {
        if (!ui.activeModal) {
          e.preventDefault();
          audio.init();
          world.interactNearest();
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
        if (ui.activeModal === target) {
          ui.closeModal();
        } else if (target === 'stars') {
          ui.openStargazingModal();
        } else {
          ui.openModal(target);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      NojiInput.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      NojiInput.keys = {};
    });

    // 마우스 이동 -> 장비 배치 프리뷰 좌표 갱신
    canvas.addEventListener('pointermove', (e) => {
      if (!world.placement.active) return;
      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      world.placement.x = pt.x;
      world.placement.y = pt.y;
    });

    // 마우스 클릭 / 모바일 터치 탭
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return; // 우클릭은 contextmenu에서 처리
      audio.init();

      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      const wx = pt.x;
      const wy = pt.y;

      // 1) 배치 모드 확정
      if (world.placement.active) {
        world.placement.x = wx;
        world.placement.y = wy;
        world.confirmPlacement();
        ui.updateHUD();
        return;
      }

      // 2) 낚시 입질 중이면 클릭으로 즉시 챔질!
      if (world.fishing.active && world.fishing.phase === 'bite') {
        world.reelInFish();
        ui.updateHUD();
        return;
      }

      // 3) 클릭한 대상 판정
      const cleanHit = world.cleanNodes.find((c) => Math.hypot(c.x - wx, c.y - wy) < 30);
      if (cleanHit) {
        world.movePlayerTo(cleanHit.x, cleanHit.y, () => world.cleanSiteNode(cleanHit.uid));
        return;
      }

      const wildHit = world.wildlifeEntities.find((w) => Math.hypot(w.x - wx, w.y - wy) < 38);
      if (wildHit) {
        if (Math.hypot(world.state.player.x - wildHit.x, world.state.player.y - wildHit.y) < 95) {
          world.observeWildlife(wildHit.uid);
        } else {
          const ang = Math.atan2(world.state.player.y - wildHit.y, world.state.player.x - wildHit.x);
          world.movePlayerTo(wildHit.x + Math.cos(ang) * 55, wildHit.y + Math.sin(ang) * 55, () => {
            world.observeWildlife(wildHit.uid);
          });
        }
        return;
      }

      const forageHit = world.forageNodes.find((f) => Math.hypot(f.x - wx, f.y - wy) < 30);
      if (forageHit) {
        world.movePlayerTo(forageHit.x, forageHit.y, () => world.collectForage(forageHit.uid));
        return;
      }

      // 설치 기어 (타프 외 가구/화로/텐트 우선)
      const gearHit = world.getPlacedGearList().find((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || info.category === 'tarp') return false;
        return Math.hypot(g.x - wx, g.y - wy) < Math.max(26, info.radius + 8);
      });
      if (gearHit) {
        const d = Math.hypot(world.state.player.x - gearHit.x, world.state.player.y - gearHit.y);
        if (d < 66) {
          world.interactPlacedGear(gearHit.uid);
        } else {
          world.movePlayerTo(gearHit.x, gearHit.y + 18, () => world.interactPlacedGear(gearHit.uid));
        }
        return;
      }

      // 나무 클릭 -> 다가가서 통나무 벌목
      const treeHit = world.trees.find((t) => Math.hypot(t.x - wx, (t.y - 16) - wy) < 32);
      if (treeHit) {
        const side = world.state.player.x < treeHit.x ? -28 : 28;
        world.movePlayerTo(treeHit.x + side, treeHit.y + 8, () => world.startChopTree(treeHit));
        return;
      }

      // 수면 클릭 -> 물가로 걸어가 낚싯대 드리우기!
      if (world.getWaterFactor(wx, wy) > 0.05) {
        const shore = findShorePointNear(world, world.state.player.x, world.state.player.y, wx, wy);
        world.movePlayerTo(shore.x, shore.y, () => world.startFishing());
        return;
      }

      // 일반 땅 클릭 -> 그곳으로 산책 이동
      world.movePlayerTo(wx, wy);
    });

    // 우클릭 -> 배치 취소 또는 설치된 기어 회수
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (world.placement.active) {
        world.placement.active = false;
        ui.updateHUD();
        return;
      }
      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      const gearList = world.getPlacedGearList();
      // 일반 기어 먼저, 없으면 타프 확인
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

    // 마우스 휠 줌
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
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, dist);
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
  // 초기화 및 애니메이션 루프 시작
  // ==========================================================================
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
    setupInputs(canvas, world, renderer, ui, audio);

    // 웰컴 타이틀 오버레이 시작 버튼
    const introOverlay = document.getElementById('intro-overlay');
    const startBtn = document.getElementById('btn-start-camp');
    if (startBtn && introOverlay) {
      startBtn.addEventListener('click', () => {
        audio.init();
        introOverlay.classList.add('fade-out');
        setTimeout(() => introOverlay.remove(), 600);
      });
    }

    let lastTime = performance.now();
    let hudTimer = 0;

    function loop(now) {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      world.update(dt);
      renderer.render(world, dt);

      hudTimer += dt;
      if (hudTimer >= 0.25) {
        hudTimer = 0;
        ui.updateHUD();
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);

    // 창 닫기 전 안전 저장
    window.addEventListener('beforeunload', () => {
      world.save();
    });
  });
})();
