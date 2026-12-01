// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Input, Split-Screen Mobile Touch & Main Loop
// 모바일 좌측 화면 = 터치 지점 기준 다이나믹 조이스틱 / 우측 화면 어디든 = 액션 버튼!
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
    // ========================================================================
    // 1. 키보드 조작 (PC)
    // ========================================================================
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

      if (window.NojiOffroad && window.NojiOffroad.active) {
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

      if (world.policeStationState && world.policeStationState.active) {
        if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          ui.closePoliceStationScene();
          world.releaseFromPoliceStation();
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

      if (world.heartEventState && world.heartEventState.active) {
        if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
          e.preventDefault();
          ui.closeHeartEventScene();
          ui.openModal('heroine');
          ui.updateHUD();
        }
        return;
      }

      if (world.interiorState && world.interiorState.active && !ui.activeModal) {
        if (!e.repeat && (e.code === 'Escape' || e.code === 'Space')) {
          e.preventDefault();
          ui.closeInteriorScene();
          ui.updateHUD();
        }
        return;
      }

      if (world.vistaState && world.vistaState.active) {
        if (!e.repeat && (e.code === 'Escape' || e.code === 'Space')) {
          e.preventDefault();
          ui.closeVistaScene();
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

      if (e.code === 'KeyR') {
        audio.init();
        world.rotateNearestObject();
        ui.updateHUD();
        return;
      }

      if (e.code === 'KeyB') {
        if (!ui.activeModal) {
          audio.init();
          const ev = world.nuisanceEvent;
          if (ev && ev.active && !ev.burning) {
            const p = world.state.player;
            if (Math.hypot(p.x - ev.x, p.y - ev.y) < 190) {
              world.burnNuisanceTent();
            } else {
              world.movePlayerTo(ev.x - 42, ev.y + 16, () => {
                world.burnNuisanceTent();
                ui.updateHUD();
              });
            }
          } else {
            world.burnNuisanceTent();
          }
          ui.updateHUD();
        }
        return;
      }

      if (e.code === 'KeyX') {
        if (!ui.activeModal) {
          audio.init();
          world.swingAxe();
          ui.updateHUD();
        }
        return;
      }

      if (e.code === 'KeyO') {
        audio.init();
        window.NojiOffroad?.open();
        return;
      }

      if (e.code === 'KeyG') {
        audio.init();
        world.strumCampGuitar();
        ui.updateHUD();
        return;
      }

      if (e.code === 'KeyM') {
        audio.init();
        world.toggleMetalDetector();
        ui.updateHUD();
        return;
      }

      if (e.code === 'KeyP') {
        audio.init();
        if (ui.activeModal === 'multi') ui.closeModal();
        else ui.openModal('multi');
        return;
      }

      if (e.code === 'KeyT') {
        if (window.NojiMultiplayer && window.NojiMultiplayer.isConnected()) {
          audio.init();
          if (ui.activeModal) ui.closeModal();
          window.NojiMultiplayer.teleportToFirstPeer();
          ui.updateHUD();
        }
        return;
      }

      const modalHotkeys = {
        Digit1: 'bag',
        Digit2: 'cook',
        Digit3: 'gear',
        Digit4: 'quests',
        Digit5: 'store',
        Digit6: 'map',
        Digit7: 'heroine',
        Digit8: 'compendium',
        Digit9: 'radio',
        Digit0: 'stars'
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

    // ========================================================================
    // 2. 마우스 조작 (PC 전용 · 터치는 아래 모바일 반반 분할 컨트롤러에서 전담!)
    // ========================================================================
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;

      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      if (world.placement.active) {
        world.placement.x = pt.x;
        world.placement.y = pt.y;
      }
      const p = world.state.player;
      if (!p.inJeep) {
        const dx = pt.x - p.x;
        const dy = pt.y - (p.y - 42);
        if (Math.hypot(dx, dy) > 10) {
          p.aimAngle = Math.atan2(dy, dx);
          if ((p.flashlightOn || world.placement.active) && p.pose === 'stand') {
            p.dir = world.vecToDir8(dx, dy);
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
      // 모바일 터치는 아래 touchstart 반반(좌: 다이나믹 조이스틱 / 우: 액션) 로직에서 처리
      if (e.pointerType === 'touch') return;
      if (e.button === 2) return;
      if (world.icuState.active || world.policeStationState?.active || world.offroadState?.active || world.weddingState.active || world.vistaState?.active || world.interiorState?.active || world.heartEventState?.active) return;
      audio.init();

      const pt = renderer.screenToWorld(e.clientX, e.clientY);
      const wx = pt.x;
      const wy = pt.y;
      const p = world.state.player;

      p.aimAngle = Math.atan2(wy - (p.y - 42), wx - p.x);

      // 1) 배치 확정
      if (world.placement.active) {
        world.placement.x = wx;
        world.placement.y = wy;
        world.confirmPlacement();
        ui.updateHUD();
        return;
      }

      // 1.2) 불법 알박기 유령 텐트 또는 민폐족 캠퍼 클릭 -> 참교육·불지르기·112 신고 모달!
      if (world.nuisanceEvent && world.nuisanceEvent.active && !world.nuisanceEvent.burning) {
        const nev = world.nuisanceEvent;
        const hitTent = Math.hypot(nev.x - wx, (nev.y - 20) - wy) < 84;
        const hitCamper = (nev.campers || []).find((c) => Math.hypot(c.x - wx, (c.y - 32) - wy) < 58);
        if (hitTent || hitCamper) {
          const tgt = hitCamper || nev;
          if (world.isNearNuisance(p.x, p.y, 145)) {
            world.interactNuisance();
          } else {
            world.movePlayerTo(tgt.x - 44, tgt.y + 12, () => world.interactNuisance());
          }
          ui.updateHUD();
          return;
        }
      }

      // 1.5) UFO 외계인 · 물안개 산신령 · 유기견 초코 · 보물 · 절경 전망대 클릭!
      if (world.ufoEvent && world.ufoEvent.active && Math.hypot(world.ufoEvent.alienX - wx, (world.ufoEvent.alienY - 24) - wy) < 70) {
        world.movePlayerTo(world.ufoEvent.alienX + 36, world.ufoEvent.alienY + 8, () => world.interactUFO());
        return;
      }
      if (world.spiritEvent && world.spiritEvent.active && Math.hypot(world.spiritEvent.x - wx, (world.spiritEvent.y - 30) - wy) < 75) {
        world.movePlayerTo(world.spiritEvent.x - 42, world.spiritEvent.y + 8, () => world.interactSpirit());
        return;
      }
      if (world.strayDogEvent && world.strayDogEvent.active && Math.hypot(world.strayDogEvent.x - wx, (world.strayDogEvent.y - 16) - wy) < 55) {
        world.movePlayerTo(world.strayDogEvent.x - 32, world.strayDogEvent.y + 6, () => world.adoptStrayDog());
        return;
      }
      if (world.treasureSpot && world.treasureSpot.active && world.treasureSpot.uncovered && Math.hypot(world.treasureSpot.x - wx, world.treasureSpot.y - wy) < 52) {
        world.movePlayerTo(world.treasureSpot.x, world.treasureSpot.y + 8, () => world.interactTreasure());
        return;
      }
      if (world.viewpoint && Math.hypot(world.viewpoint.x - wx, (world.viewpoint.y - 14) - wy) < 72) {
        world.movePlayerTo(world.viewpoint.x, world.viewpoint.y + 12, () => world.openScenicVista());
        return;
      }

      // 2) 내 지프 차량(🚙) 클릭
      if (world.jeep && Math.hypot(world.jeep.x - wx, (world.jeep.y - 24) - wy) < 102) {
        if (p.inJeep || Math.hypot(p.x - world.jeep.x, p.y - world.jeep.y) < 130) {
          world.interactJeep();
        } else {
          world.movePlayerTo(world.jeep.x, world.jeep.y + 28, () => world.interactJeep());
        }
        ui.updateHUD();
        return;
      }

      // 3) 멧돼지 / 반달가슴곰 클릭
      if (world.threat && world.threat.active && Math.hypot(world.threat.x - wx, (world.threat.y - 24) - wy) < 76) {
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

      // 5) 동행 중인 서연이 또는 아이 하늘이 클릭 (0.75배 스케일 히트박스)
      if (world.seoyeonEntity && Math.hypot(world.seoyeonEntity.x - wx, (world.seoyeonEntity.y - 38) - wy) < 52) {
        if (Math.hypot(p.x - world.seoyeonEntity.x, p.y - world.seoyeonEntity.y) < 110) {
          world.interactHeroine();
        } else {
          world.movePlayerTo(world.seoyeonEntity.x - 42, world.seoyeonEntity.y + 6, () => world.interactHeroine());
        }
        return;
      }
      if (world.childEntity && Math.hypot(world.childEntity.x - wx, (world.childEntity.y - 28) - wy) < 44) {
        ui.openModal('heroine');
        return;
      }

      // 6) 원거리 이웃 캠퍼 NPC 클릭
      if (world.npcVisit && world.npcVisit.active && Math.hypot(world.npcVisit.x - wx, (world.npcVisit.y - 22) - wy) < 95) {
        if (Math.hypot(p.x - world.npcVisit.x, p.y - world.npcVisit.y) < 130) {
          world.interactNPC();
        } else {
          world.movePlayerTo(world.npcVisit.x + 44, world.npcVisit.y + 8, () => world.interactNPC());
        }
        return;
      }

      // 7) 클린 캠핑 흔적 클릭
      const cleanHit = world.cleanNodes.find((c) => Math.hypot(c.x - wx, c.y - wy) < 40);
      if (cleanHit) {
        world.movePlayerTo(cleanHit.x, cleanHit.y, () => world.cleanSiteNode(cleanHit.uid));
        return;
      }

      // 8) 야생동물 클릭
      const wildHit = world.wildlifeEntities.find((w) => Math.hypot(w.x - wx, (w.y - 10) - wy) < 46);
      if (wildHit) {
        if (Math.hypot(p.x - wildHit.x, p.y - wildHit.y) < 115) {
          world.observeWildlife(wildHit.uid);
        } else {
          const ang = Math.atan2(p.y - wildHit.y, p.x - wildHit.x);
          world.movePlayerTo(wildHit.x + Math.cos(ang) * 70, wildHit.y + Math.sin(ang) * 70, () => {
            world.observeWildlife(wildHit.uid);
          });
        }
        return;
      }

      // 9) 채집물 클릭
      const forageHit = world.forageNodes.find((f) => Math.hypot(f.x - wx, f.y - wy) < 40);
      if (forageHit) {
        world.movePlayerTo(forageHit.x, forageHit.y, () => world.collectForage(forageHit.uid));
        return;
      }

      // 10) 실존 설치 기어 클릭
      const gearHit = world.getPlacedGearList().find((g) => {
        const info = world.getGearInfo(g.gearId);
        if (!info || info.id === 'hexa_tarp' || info.id === 'recta_tarp') return false;
        return Math.hypot(g.x - wx, (g.y - 18) - wy) < Math.max(36, info.radius + 10);
      });
      if (gearHit) {
        const d = Math.hypot(p.x - gearHit.x, p.y - gearHit.y);
        if (d < 100) world.interactPlacedGear(gearHit.uid);
        else world.movePlayerTo(gearHit.x, gearHit.y + 24, () => world.interactPlacedGear(gearHit.uid));
        return;
      }

      // 11) 나무 클릭 -> 원목 벌목
      const treeHit = world.trees.find((t) => Math.hypot(t.x - wx, (t.y - 28) - wy) < 46);
      if (treeHit) {
        const side = p.x < treeHit.x ? -42 : 42;
        world.movePlayerTo(treeHit.x + side, treeHit.y + 10, () => world.startChopTree(treeHit));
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

    // ========================================================================
    // 3. 모바일 화면 반반(50:50) 분할 터치 컨트롤러!
    //    - 왼쪽 절반 터치: 엄지손가락이 닿은 바로 그 지점이 조이스틱 시작점(이동 원점)!
    //    - 오른쪽 절반 터치: 아무 곳이나 터치하면 즉시 액션(상호작용/도끼/낚시/탑승)!
    //    - 멀티터치 지원: 왼손 엄지로 이동하면서 오른손 엄지로 동시에 액션 가능!
    // ========================================================================
    const joyZone = document.getElementById('joystick-zone');
    const joyStick = document.getElementById('joystick-knob');
    let joyTouchId = null;
    let joyOriginX = 0;
    let joyOriginY = 0;
    const JOY_MAX_R = 44;

    const clearJoystick = () => {
      joyTouchId = null;
      NojiInput.joyX = 0;
      NojiInput.joyY = 0;
      if (joyZone) joyZone.classList.remove('active');
      if (joyStick) joyStick.style.transform = 'translate(0px, 0px)';
    };

    window.addEventListener('blur', () => {
      NojiInput.keys = {};
      clearJoystick();
    });

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (window.NojiTitleScene && window.NojiTitleScene.active) return;
      if (world.icuState.active || world.policeStationState?.active || world.offroadState?.active || world.weddingState.active || world.vistaState?.active || world.interiorState?.active || world.heartEventState?.active || ui.activeModal) return;
      audio.init();

      // 장비 피칭/배치 모드일 때는 터치한 지점에 바로 장비 설치
      if (world.placement.active) {
        const t0 = e.changedTouches && e.changedTouches[0];
        if (t0) {
          const pt = renderer.screenToWorld(t0.clientX, t0.clientY);
          world.placement.x = pt.x;
          world.placement.y = pt.y;
          world.confirmPlacement();
          ui.updateHUD();
        }
        return;
      }

      const midX = window.innerWidth * 0.5;
      const changed = e.changedTouches || [];

      for (let i = 0; i < changed.length; i++) {
        const t = changed[i];
        if (t.clientX < midX) {
          // 왼쪽 화면 절반: 엄지손가락이 닿은 위치를 이동 조이스틱의 시작점으로 설정!
          if (joyTouchId === null) {
            joyTouchId = t.identifier;
            joyOriginX = t.clientX;
            joyOriginY = t.clientY;
            world.state.player.targetX = null;
            world.state.player.targetY = null;
            NojiInput.joyX = 0;
            NojiInput.joyY = 0;

            if (joyZone && joyStick) {
              joyZone.style.left = `${joyOriginX}px`;
              joyZone.style.top = `${joyOriginY}px`;
              joyStick.style.transform = 'translate(0px, 0px)';
              joyZone.classList.add('active');
            }
          }
        } else {
          // 오른쪽 화면 절반: 아무 곳이나 터치하면 즉시 액션 버튼 동작!
          renderer.spawnTouchFeedback(t.clientX, t.clientY);
          world.interactNearest();
          ui.updateHUD();
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (world.placement.active) {
        const t0 = e.changedTouches && e.changedTouches[0];
        if (t0) {
          const pt = renderer.screenToWorld(t0.clientX, t0.clientY);
          world.placement.x = pt.x;
          world.placement.y = pt.y;
        }
        return;
      }

      if (joyTouchId === null) return;
      const touches = e.touches || [];
      for (let i = 0; i < touches.length; i++) {
        const t = touches[i];
        if (t.identifier === joyTouchId) {
          const dx = t.clientX - joyOriginX;
          const dy = t.clientY - joyOriginY;
          const d = Math.hypot(dx, dy);

          if (d < 4) {
            NojiInput.joyX = 0;
            NojiInput.joyY = 0;
            if (joyStick) joyStick.style.transform = 'translate(0px, 0px)';
          } else {
            const clamped = Math.min(JOY_MAX_R, d);
            const ang = Math.atan2(dy, dx);
            const kx = Math.cos(ang) * clamped;
            const ky = Math.sin(ang) * clamped;
            if (joyStick) joyStick.style.transform = `translate(${kx}px, ${ky}px)`;
            NojiInput.joyX = kx / JOY_MAX_R;
            NojiInput.joyY = ky / JOY_MAX_R;

            // 모바일 야간 이동 시 후레쉬 방향도 이동 방향으로 자연스럽게 회전
            if (d > 8 && !world.state.player.inJeep) {
              world.state.player.aimAngle = ang;
            }
          }
          break;
        }
      }
    }, { passive: false });

    const handleTouchEnd = (e) => {
      if (joyTouchId === null) return;
      const changed = e.changedTouches || [];
      for (let i = 0; i < changed.length; i++) {
        if (changed[i].identifier === joyTouchId) {
          clearJoystick();
          return;
        }
      }
      // 안전망: 활성 터치 목록에 더 이상 joyTouchId가 없으면 해제
      const remaining = e.touches || [];
      let stillDown = false;
      for (let i = 0; i < remaining.length; i++) {
        if (remaining[i].identifier === joyTouchId) {
          stillDown = true;
          break;
        }
      }
      if (!stillDown) clearJoystick();
    };

    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleTouchEnd, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchcancel', handleTouchEnd);

    // PC 우클릭 장비 회수 / 배치 취소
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
        return info && info.id !== 'hexa_tarp' && info.id !== 'recta_tarp' && Math.hypot(g.x - pt.x, (g.y - 18) - pt.y) < 48;
      }) || gearList.find((g) => {
        const info = world.getGearInfo(g.gearId);
        return info && (info.id === 'hexa_tarp' || info.id === 'recta_tarp') && Math.hypot(g.x - pt.x, g.y - pt.y) < 78;
      });
      if (hit) {
        world.removePlacedGear(hit.uid);
        ui.updateHUD();
      }
    });

    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        return;
      }
      if (world.placement.active && !ui.activeModal) {
        e.preventDefault();
        world.rotatePlacement(e.deltaY > 0 ? 1 : -1);
        ui.updateHUD();
      }
    }, { passive: false });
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

      if ((tgt.closest('#intro-overlay') || tgt.closest('#icu-overlay') || tgt.closest('#police-overlay') || tgt.closest('#offroad-overlay') || tgt.closest('#wedding-overlay') || tgt.closest('#vista-overlay') || tgt.closest('#camper-interior-overlay') || tgt.closest('#heart-event-overlay')) && !tgt.closest('button')) {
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
    renderer.cam.y = world.state.player.y - 34;
    ui.init(world, renderer, audio);
    if (window.NojiOffroad) {
      window.NojiOffroad.init(world, audio, ui);
    }
    if (window.NojiMultiplayer) {
      window.NojiMultiplayer.init(world, window.NojiOffroad, ui, audio);
    }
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

      if (window.NojiMultiplayer) {
        window.NojiMultiplayer.update(dt);
      }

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
