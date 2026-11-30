// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - DNF-Scale Input, Mobile Guard & Main Loop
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
    const steps = 32;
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

      if (window.NojiTitleScene && window.NojiTitleScene.active) {
        if (!e.repeat && e.code === 'Enter') {
          e.preventDefault();
          window.NojiTitleScene.hide();
          audio.init();
        }
        return;
      }

      if (world.icuState.active) {
        if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          ui.closeICUScene();
          world.dischargeFromICU();
          ui.updateHUD();
        }
        return;
      }

      if (world.weddingState.active) {
        if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          ui.closeWeddingScene();
          ui.openModal('heroine');
          ui.updateHUD();
        }
        return;
      }

      NojiInput.keys[e.code] = true;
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

      if (e.code === 'KeyF') {
        audio.init();
        world.toggleFlashlight();
        ui.updateHUD();
        return;
      }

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
        Digit6: 'compendium',
        Digit7: 'heroine'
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

    canvas.addEventListener('pointermove', (e) => {
      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      if (world.placement.active) {
        world.placement.x = pt.x;
        world.placement.y = pt.y;
      }
      const p = world.state.player;
      if (!p.inJeep) {
        const dx = pt.x - p.x;
        const dy = pt.y - (p.y - 56);
        if (Math.hypot(dx, dy) > 10) {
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

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      if (world.icuState.active || world.weddingState.active) return;
      audio.init();

      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      const wx = pt.x;
      const wy = pt.y;
      const p = world.state.player;

      p.aimAngle = Math.atan2(wy - (p.y - 56), wx - p.x);

      // 1) 배치 확정
      if (world.placement.active) {
        world.placement.x = wx;
        world.placement.y = wy;
        world.confirmPlacement();
        ui.updateHUD();
        return;
      }

      // 2) 내 지프 차량(🚙) 클릭
      if (world.jeep && Math.hypot(world.jeep.x - wx, (world.jeep.y - 28) - wy) < 115) {
        if (p.inJeep || Math.hypot(p.x - world.jeep.x, p.y - world.jeep.y) < 135) {
          world.interactJeep();
        } else {
          world.movePlayerTo(world.jeep.x, world.jeep.y + 32, () => world.interactJeep());
        }
        ui.updateHUD();
        return;
      }

      // 3) 멧돼지 / 반달가슴곰 클릭
      if (world.threat && world.threat.active && Math.hypot(world.threat.x - wx, (world.threat.y - 30) - wy) < 85) {
        if (world.threat.type === 'bear') {
          world.notify('🐻 곰은 도끼로 싸울 수 없습니다!! 구형 지프(🚙)로 도망치세요!!');
          world.movePlayerTo(world.jeep.x, world.jeep.y + 28, () => world.interactJeep());
        } else {
          const d = Math.hypot(p.x - world.threat.x, p.y - world.threat.y);
          if (d < 145) {
            world.attackThreatWithAxe();
          } else {
            world.movePlayerTo(world.threat.x, world.threat.y, () => world.attackThreatWithAxe());
          }
        }
        ui.updateHUD();
        return;
      }

      // 4) 낚시 입질 챔질
      if (world.fishing.active && world.fishing.phase === 'bite') {
        world.reelInFish();
        ui.updateHUD();
        return;
      }

      // 5) 동행 중인 서연이 또는 아이 하늘이 클릭!
      if (world.seoyeonEntity && Math.hypot(world.seoyeonEntity.x - wx, (world.seoyeonEntity.y - 48) - wy) < 65) {
        if (Math.hypot(p.x - world.seoyeonEntity.x, p.y - world.seoyeonEntity.y) < 115) {
          world.interactHeroine();
        } else {
          world.movePlayerTo(world.seoyeonEntity.x - 48, world.seoyeonEntity.y + 6, () => world.interactHeroine());
        }
        return;
      }
      if (world.childEntity && Math.hypot(world.childEntity.x - wx, (world.childEntity.y - 36) - wy) < 55) {
        ui.openModal('heroine');
        return;
      }

      // 6) 원거리 이웃 캠퍼 NPC 클릭
      if (world.npcVisit && world.npcVisit.active && Math.hypot(world.npcVisit.x - wx, (world.npcVisit.y - 24) - wy) < 105) {
        if (Math.hypot(p.x - world.npcVisit.x, p.y - world.npcVisit.y) < 135) {
          world.interactNPC();
        } else {
          world.movePlayerTo(world.npcVisit.x + 52, world.npcVisit.y + 10, () => world.interactNPC());
        }
        return;
      }

      // 7) 클린 캠핑 흔적 클릭
      const cleanHit = world.cleanNodes.find((c) => Math.hypot(c.x - wx, c.y - wy) < 46);
      if (cleanHit) {
        world.movePlayerTo(cleanHit.x, cleanHit.y, () => world.cleanSiteNode(cleanHit.uid));
        return;
      }

      // 8) 야생동물 클릭
      const wildHit = world.wildlifeEntities.find((w) => Math.hypot(w.x - wx, (w.y - 12) - wy) < 55);
      if (wildHit) {
        if (Math.hypot(p.x - wildHit.x, p.y - wildHit.y) < 120) {
          world.observeWildlife(wildHit.uid);
        } else {
          const ang = Math.atan2(p.y - wildHit.y, p.x - wildHit.x);
          world.movePlayerTo(wildHit.x + Math.cos(ang) * 75, wildHit.y + Math.sin(ang) * 75, () => {
            world.observeWildlife(wildHit.uid);
          });
        }
        return;
      }

      // 9) 채집물 클릭
      const forageHit = world.forageNodes.find((f) => Math.hypot(f.x - wx, f.y - wy) < 46);
      if (forageHit) {
        world.movePlayerTo(forageHit.x, forageHit.y, () => world.collectForage(forageHit.uid));
        return;
      }

      // 10) 실존 설치 기어 클릭
      const gearHit = world.getPlacedGearList().find((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || info.category === 'tarp') return false;
        return Math.hypot(g.x - wx, (g.y - 20) - wy) < Math.max(42, info.radius + 14);
      });
      if (gearHit) {
        const d = Math.hypot(p.x - gearHit.x, p.y - gearHit.y);
        if (d < 105) world.interactPlacedGear(gearHit.uid);
        else world.movePlayerTo(gearHit.x, gearHit.y + 28, () => world.interactPlacedGear(gearHit.uid));
        return;
      }

      // 11) 나무 클릭 -> 원목 벌목
      const treeHit = world.trees.find((t) => Math.hypot(t.x - wx, (t.y - 34) - wy) < 52);
      if (treeHit) {
        const side = p.x < treeHit.x ? -48 : 48;
        world.movePlayerTo(treeHit.x + side, treeHit.y + 12, () => world.startChopTree(treeHit));
        return;
      }

      // 12) 물가 수면 클릭 -> 낚시
      if (world.getWaterFactor(wx, wy) > 0.05) {
        const shore = findShorePointNear(world, p.x, p.y, wx, wy);
        world.movePlayerTo(shore.x, shore.y, () => world.startFishing());
        return;
      }

      // 13) 일반 땅 산책 이동
      world.movePlayerTo(wx, wy);
    });

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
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
        return info && info.category !== 'tarp' && Math.hypot(g.x - pt.x, (g.y - 20) - pt.y) < 56;
      }) || gearList.find((g) => {
        const info = world.getGearInfo(g.gearId);
        return info && info.category === 'tarp' && Math.hypot(g.x - pt.x, g.y - pt.y) < 85;
      });
      if (hit) {
        world.removePlacedGear(hit.uid);
        ui.updateHUD();
      }
    });

    // 트랙패드 Ctrl+휠 브라우저 자체 줌만 방지 (인게임 확대/축소 기능 완전히 제거됨!)
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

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

  function setupMobileTouchGuards() {
    const isTextInput = (el) => {
      if (!el || !el.tagName) return false;
      if (el.tagName === 'TEXTAREA') return true;
      return el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search');
    };

    document.addEventListener('contextmenu', (e) => {
      if (!isTextInput(e.target)) e.preventDefault();
    }, { capture: true });

    document.addEventListener('selectstart', (e) => {
      if (!isTextInput(e.target)) e.preventDefault();
    });

    document.addEventListener('dragstart', (e) => {
      e.preventDefault();
    });

    document.addEventListener('dblclick', (e) => {
      e.preventDefault();
    }, { passive: false });

    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
      document.addEventListener(evtName, (e) => {
        e.preventDefault();
      }, { passive: false });
    });

    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      const tgt = e.target;
      if (!tgt || !tgt.closest) return;

      if ((tgt.tagName === 'CANVAS' || tgt.tagName === 'IMG') && !tgt.closest('button')) {
        e.preventDefault();
        return;
      }

      if ((tgt.closest('#intro-overlay') || tgt.closest('#icu-overlay') || tgt.closest('#wedding-overlay')) && !tgt.closest('button')) {
        e.preventDefault();
      }
    }, { passive: false });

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
    renderer.cam.y = world.state.player.y - 42;
    ui.init(world, renderer, audio);
    setupMobileTouchGuards();
    setupInputs(canvas, world, renderer, ui, audio);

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
