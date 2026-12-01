// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - UI, Tent Skins, Romance/Wedding & Family
// ============================================================================
(function () {
  'use strict';

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  class NojiUIController {
    constructor() {
      this.activeModal = null;
      this.compendiumTab = 'journal';
      this.gearTab = 'place'; // place | shop | skins
      this.toastTimer = null;
      this.starAnimFrame = null;
      this.icuAnimFrame = null;
      this.weddingAnimFrame = null;
      this.vistaAnimFrame = null;
      this.shootingStars = [];
      this.lastNpcReply = '';
      this.lastHeroineReply = '';
      this.lastRadioBroadcast = '다이얼 버튼을 눌러 주파수를 맞추면 실시간 방송이 수신됩니다.';
    }

    init(world, renderer, audio) {
      this.world = world;
      this.renderer = renderer;
      this.audio = audio;

      world.onNotify = (msg) => this.showToast(msg);
      world.onJournal = () => {
        if (this.activeModal === 'compendium' && this.compendiumTab === 'journal') {
          this.renderModalContent();
        }
      };
      world.onICU = (cause) => this.openICUScene(cause);
      world.onWedding = () => this.openWeddingScene();
      world.onOpenVista = () => this.openVistaScene();
      world.onOpenTreasure = () => this.openModal('treasure');
      world.onOpenUFO = () => this.openModal('ufo');
      world.onOpenSpirit = () => this.openModal('spirit');
      world.onOpenNPC = () => {
        this.lastNpcReply = '';
        this.openModal('npc');
      };
      world.onOpenHeroine = () => {
        this.openModal('heroine');
      };

      this._bindButtons();
      this._initMixerSliders();
      this.updateHUD();
    }

    _bindButtons() {
      document.querySelectorAll('[data-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.init();
          const m = btn.getAttribute('data-modal');
          if (m === 'stars') this.openStargazingModal();
          else this.openModal(m);
        });
      });

      const closeBtn = document.getElementById('modal-close-btn');
      const backdrop = document.getElementById('modal-backdrop');
      closeBtn?.addEventListener('click', () => this.closeModal());
      backdrop?.addEventListener('click', (e) => {
        if (e.target === backdrop) this.closeModal();
      });

      document.getElementById('btn-interact')?.addEventListener('click', () => {
        this.audio.init();
        this.world.interactNearest();
        this.updateHUD();
      });

      document.getElementById('btn-flashlight')?.addEventListener('click', () => {
        this.audio.init();
        this.world.toggleFlashlight();
        this.updateHUD();
      });

      document.getElementById('btn-threat-action')?.addEventListener('click', () => {
        this.audio.init();
        const th = this.world.threat;
        if (!th || !th.active) return;
        if (th.type === 'bear') {
          this.world.movePlayerTo(this.world.jeep.x, this.world.jeep.y + 24, () => this.world.interactJeep());
        } else {
          this.world.attackThreatWithAxe();
        }
        this.updateHUD();
      });

      document.getElementById('btn-icu-discharge')?.addEventListener('click', () => {
        this.audio.init();
        this.closeICUScene();
        this.world.dischargeFromICU();
        this.updateHUD();
      });

      document.getElementById('btn-wedding-finish')?.addEventListener('click', () => {
        this.audio.init();
        this.closeWeddingScene();
        this.openModal('heroine');
        this.updateHUD();
      });

      document.getElementById('btn-vista-photo')?.addEventListener('click', () => {
        this.audio.init();
        const frame = document.querySelector('.vista-frame');
        if (frame) {
          frame.classList.add('shutter-flash');
          setTimeout(() => frame.classList.remove('shutter-flash'), 160);
        }
        this.world.takeVistaPhoto();
        this.updateHUD();
      });

      document.getElementById('btn-vista-close')?.addEventListener('click', () => {
        this.audio.init();
        this.closeVistaScene();
        this.updateHUD();
      });

      document.getElementById('btn-time-speed')?.addEventListener('click', () => {
        this.audio.init();
        const cur = this.world.state.timeSpeed;
        const next = cur < 0.6 ? 1.0 : (cur < 1.5 ? 2.5 : 0.35);
        this.world.state.timeSpeed = next;
        const label = next < 0.6 ? '느림 0.35x' : (next < 1.5 ? '잔잔 1x' : '빠름 2.5x');
        this.showToast(`⏳ 시간 흐름 속도: ${label}`);
        this.updateHUD();
      });

      document.getElementById('btn-zen')?.addEventListener('click', () => this.toggleZenMode(true));
      document.getElementById('btn-zen-exit')?.addEventListener('click', () => this.toggleZenMode(false));

      document.getElementById('btn-auto-cozy')?.addEventListener('click', () => {
        this.audio.init();
        const p = this.world.state.player;
        p.autoCozy = !p.autoCozy;
        this.showToast(
          p.autoCozy
            ? '🤖 유유자적 자동모드 ON — 캠퍼가 스스로 장작을 돌보고 커피를 마시며 불멍합니다.'
            : '🚶 직접 조작 모드로 전환했습니다.'
        );
        this.updateHUD();
      });

      const mixerBtn = document.getElementById('btn-mixer');
      const mixerPanel = document.getElementById('asmr-panel');
      const mixerClose = document.getElementById('asmr-close-btn');
      mixerBtn?.addEventListener('click', () => {
        this.audio.init();
        mixerPanel?.classList.toggle('hidden');
      });
      mixerClose?.addEventListener('click', () => mixerPanel?.classList.add('hidden'));

      const muteBtn = document.getElementById('btn-mute');
      muteBtn?.addEventListener('click', () => {
        this.audio.init();
        const muted = this.audio.toggleMute();
        muteBtn.textContent = muted ? '🔇 음소거 해제' : '🔊 전체 소리 켜짐';
      });

      document.getElementById('btn-cancel-place')?.addEventListener('click', () => {
        this.world.placement.active = false;
        this.updateHUD();
      });
    }

    _initMixerSliders() {
      const channels = ['master', 'fire', 'rain', 'wind', 'water', 'nature', 'music'];
      channels.forEach((ch) => {
        const input = document.getElementById(`mix-${ch}`);
        if (!input) return;
        input.value = Math.round((this.audio.userMix[ch] ?? 0.6) * 100);
        input.addEventListener('input', () => {
          this.audio.init();
          this.audio.setMix(ch, Number(input.value) / 100);
        });
      });
    }

    toggleZenMode(enable) {
      if (this.world.threat && this.world.threat.active) {
        this.showToast('⚠️ 야생동물 위협 중에는 불멍 모드를 켤 수 없습니다!');
        return;
      }
      this.audio.init();
      const next = typeof enable === 'boolean' ? enable : !this.renderer.zenMode;
      this.renderer.zenMode = next;
      document.body.classList.toggle('zen-active', next);
      if (next) {
        this.closeModal();
        document.getElementById('asmr-panel')?.classList.add('hidden');
        const chair = this.world.getPlacedGearList().find((g) => this.world.getGearInfo(g.gearId)?.isChair);
        if (chair && this.world.state.player.pose === 'stand' && !this.world.state.player.inJeep) {
          this.world.sitOnGear(chair.uid);
        }
      }
    }

    showToast(msg) {
      const el = document.getElementById('toast-box');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.remove('visible');
      }, 4300);
    }

    // ========================================================================
    // 시네마틱 1: 중환자실(ICU) 입원 씬
    // ========================================================================
    openICUScene(cause) {
      this.closeModal();
      const overlay = document.getElementById('icu-overlay');
      const canvas = document.getElementById('icu-canvas');
      const titleEl = document.getElementById('icu-cause-title');
      const descEl = document.getElementById('icu-cause-desc');
      if (!overlay || !canvas) return;

      overlay.classList.remove('hidden');

      if (cause === 'bear') {
        if (titleEl) titleEl.textContent = '진단명: 야생 반달가슴곰 조우 후 차량 대피 지연에 의한 중증 다발성 외상';
        if (descEl) {
          descEl.textContent = '담당의 소견: "환자분, 밤에 곰을 만나면 도끼는 내려놓고 무조건 구형 지프 체로키 문을 잠그셨어야죠! 천운으로 구조헬기가 제때 도착했습니다."';
        }
      } else {
        if (titleEl) titleEl.textContent = '진단명: 한밤중 야생 멧돼지 돌진 회피 실패로 인한 전치 4주 타박·골절';
        if (descEl) {
          descEl.textContent = '담당의 소견: "어두운 밤에는 오라이트 후레쉬[F]로 시야를 확보하고, 멧돼지가 달려들 땐 그란포스 도끼로 쳐내거나 차 안으로 피하셔야 합니다!"';
        }
      }

      const start = performance.now();
      let lastBeep = 0;

      const renderLoop = (now) => {
        if (!this.world.icuState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) window.NojiSprites.drawICUScene(canvas, elapsed);
        if (elapsed - lastBeep >= 1.05) {
          lastBeep = elapsed;
          this.audio.playSfx('icuBeep');
        }
        this.icuAnimFrame = requestAnimationFrame(renderLoop);
      };

      this.audio.playSfx('icuBeep');
      this.icuAnimFrame = requestAnimationFrame(renderLoop);
    }

    closeICUScene() {
      if (this.icuAnimFrame) {
        cancelAnimationFrame(this.icuAnimFrame);
        this.icuAnimFrame = null;
      }
      document.getElementById('icu-overlay')?.classList.add('hidden');
    }

    // ========================================================================
    // 시네마틱 2: 자작나무 숲 노지 스몰웨딩 결혼 이벤트! (호감도 100%)
    // ========================================================================
    openWeddingScene() {
      this.closeModal();
      const overlay = document.getElementById('wedding-overlay');
      const canvas = document.getElementById('wedding-canvas');
      if (!overlay || !canvas) return;

      overlay.classList.remove('hidden');
      const start = performance.now();

      const renderLoop = (now) => {
        if (!this.world.weddingState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) window.NojiSprites.drawWeddingScene(canvas, elapsed);
        this.weddingAnimFrame = requestAnimationFrame(renderLoop);
      };

      this.weddingAnimFrame = requestAnimationFrame(renderLoop);
    }

    closeWeddingScene() {
      this.world.weddingState.active = false;
      if (this.weddingAnimFrame) {
        cancelAnimationFrame(this.weddingAnimFrame);
        this.weddingAnimFrame = null;
      }
      document.getElementById('wedding-overlay')?.classList.add('hidden');
    }

    // ========================================================================
    // 시네마틱 3: 절경 전망대(Scenic Viewpoint) 풀스크린 와이드 파노라마 & 사진첩 뷰어
    // ========================================================================
    openVistaScene(overridePhoto) {
      this.closeModal();
      const overlay = document.getElementById('vista-overlay');
      const canvas = document.getElementById('vista-canvas');
      const titleEl = document.getElementById('vista-title');
      const descEl = document.getElementById('vista-desc');
      const photoBtn = document.getElementById('btn-vista-photo');
      if (!overlay || !canvas) return;

      overlay.classList.remove('hidden');
      this.world.vistaState.active = true;

      if (overridePhoto) {
        if (titleEl) titleEl.textContent = `🎞️ [필름 사진첩] ${overridePhoto.title}`;
        if (descEl) {
          descEl.textContent = `${overridePhoto.season} ${overridePhoto.day}일차 (${overridePhoto.timeStr}) · ${overridePhoto.spotName}에서 촬영한 소중한 노지 기록입니다.`;
        }
        photoBtn?.classList.add('hidden');
      } else {
        const vp = this.world.viewpoint || { title: this.world.getCurrentSpot().name, vistaDesc: '' };
        if (titleEl) titleEl.textContent = `🏞️ ${vp.title}`;
        if (descEl) descEl.textContent = vp.vistaDesc;
        photoBtn?.classList.remove('hidden');
      }

      const start = performance.now();
      const renderLoop = (now) => {
        if (!this.world.vistaState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) window.NojiSprites.drawScenicVista(canvas, this.world, elapsed, overridePhoto || null);
        this.vistaAnimFrame = requestAnimationFrame(renderLoop);
      };
      this.vistaAnimFrame = requestAnimationFrame(renderLoop);
    }

    closeVistaScene() {
      this.world.closeScenicVista();
      if (this.vistaAnimFrame) {
        cancelAnimationFrame(this.vistaAnimFrame);
        this.vistaAnimFrame = null;
      }
      document.getElementById('vista-overlay')?.classList.add('hidden');
    }

    // ========================================================================
    // 상단 HUD & 컨텍스트 업데이트
    // ========================================================================
    updateHUD() {
      const s = this.world.state;
      const p = s.player;
      const fam = s.family;
      const spot = this.world.getCurrentSpot();
      const wInfo = window.NojiData.WEATHER_INFO[s.weather] || window.NojiData.WEATHER_INFO.clear;
      const isNight = this.world.isNightTime();
      const icon = isNight ? wInfo.nightIcon : wInfo.icon;

      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el && el.textContent !== txt) el.textContent = txt;
      };

      const mistTag = this.world.getDawnMistIntensity() > 0.35 ? ' · 🌫️물안개' : '';
      setTxt('hud-spot-name', spot.name);
      setTxt(
        'hud-env-line',
        `${this.world.getSeasonName()} ${s.day}일차 · ${this.world.formatTime()} · ${icon} ${wInfo.name}${mistTag} (${this.world.getAmbientTemperature()}°C)`
      );

      const speedTxt = s.timeSpeed < 0.6 ? '⏳ 느림' : (s.timeSpeed < 1.5 ? '⏳ 잔잔 1x' : '⏩ 빠름 2.5x');
      setTxt('btn-time-speed', speedTxt);

      setTxt('hud-level', `Lv.${s.level}`);
      setTxt('hud-points', `${s.serenityPoints} P`);
      setTxt('hud-harmony', `${s.harmony}`);

      // 서연 인연 & 가족 미션 상단 배지
      const famBadge = document.getElementById('hud-family-pill');
      if (famBadge) {
        if (fam.hasChild) {
          famBadge.textContent = fam.childGraduated
            ? '👨‍👩‍👧 명예 노지 가족'
            : `👨‍👩‍👧 하늘이 자연학교 ${fam.childStep}/5`;
        } else if (fam.married) {
          famBadge.textContent = '💍 신혼 캠핑 중';
        } else {
          famBadge.textContent = `💛 서연 ${Math.round(fam.affection || 0)}%`;
        }
      }

      const setBar = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.style.width = `${Math.round(val)}%`;
      };
      setBar('bar-warmth', s.stats.warmth);
      setBar('bar-satiety', s.stats.satiety);
      setBar('bar-serenity', s.stats.serenity);

      const flBtn = document.getElementById('btn-flashlight');
      if (flBtn) {
        const bat = Math.round(p.flashlightBattery ?? 100);
        flBtn.classList.toggle('active-toggle', Boolean(p.flashlightOn));
        flBtn.textContent = `🔦 후레쉬 ${p.flashlightOn ? 'ON' : 'OFF'} (${bat}%) [F]`;
      }

      document.getElementById('hud-flow-badge')?.classList.toggle('hidden', !this.world.isCozyFlow());

      const autoBtn = document.getElementById('btn-auto-cozy');
      if (autoBtn) {
        autoBtn.classList.toggle('active-toggle', Boolean(p.autoCozy));
        autoBtn.textContent = p.autoCozy ? '🤖 유유자적 ON' : '🤖 유유자적';
      }

      document.getElementById('placement-banner')?.classList.toggle('hidden', !this.world.placement.active);

      const threatBanner = document.getElementById('threat-banner');
      const threatText = document.getElementById('threat-banner-text');
      const threatBtn = document.getElementById('btn-threat-action');
      if (threatBanner && threatText && threatBtn) {
        const th = this.world.threat;
        if (th && th.active) {
          threatBanner.classList.remove('hidden');
          threatBanner.classList.toggle('bear-alert', th.type === 'bear');
          if (p.inJeep) {
            threatText.textContent = `🔒 지프 안에 안전히 대피 중! 밖의 ${th.type === 'bear' ? '반달가슴곰' : '멧돼지'}이 곧 물러갑니다...`;
            threatBtn.classList.add('hidden');
          } else if (th.type === 'bear') {
            threatText.textContent = `🐻 [비상!! 반달가슴곰 출현!] 도끼 불가! 무조건 내 지프(🚙)로 달려가 탑승하세요!! (체력 ${Math.round(p.hp)}%)`;
            threatBtn.textContent = '🚙 지프로 즉시 질주!';
            threatBtn.classList.remove('hidden');
          } else {
            threatText.textContent = `🐗 [야간 멧돼지 습격!] 도끼로 공격하거나 도망치세요! (멧돼지 HP ${th.hp}/${th.maxHp} · 내 체력 ${Math.round(p.hp)}%)`;
            threatBtn.textContent = '🪓 도끼 휘두르기 [Space]';
            threatBtn.classList.remove('hidden');
          }
        } else {
          threatBanner.classList.add('hidden');
        }
      }

      this._updateContextPrompt();
    }

    _updateContextPrompt() {
      const btn = document.getElementById('btn-interact');
      if (!btn) return;
      const w = this.world;
      const p = w.state.player;
      const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

      let label = '🌿 주변 살피기 [Space]';

      if (p.inJeep) {
        label = '🚙 지프에서 내리기 [Space]';
      } else if (w.threat && w.jeep && d(p, w.jeep) < 140) {
        label = '🚙 지프 문 잠그고 긴급 대피!! [Space]';
      } else if (w.threat && w.threat.active && d(p, w.threat) < 165) {
        label = w.threat.type === 'bear' ? '⚠️ 곰은 도끼 불가! 지프(🚙)로 뛰세요!' : '🪓 도끼로 멧돼지 공격! [Space]';
      } else if (w.fishing.active) {
        label = w.fishing.phase === 'bite' ? '🎯 황금 구간 맞춰 챔질!! [Space]' : '🎣 낚싯대 거두기 [Space]';
      } else if (w.ufoEvent && w.ufoEvent.active && Math.hypot(p.x - w.ufoEvent.alienX, p.y - w.ufoEvent.alienY) < 130) {
        label = '👽 불시착 외계인 캠퍼 도와주기 [Space]';
      } else if (w.spiritEvent && w.spiritEvent.active && d(p, w.spiritEvent) < 135) {
        label = '🌫️ 물안개 산신령 질문에 답하기 [Space]';
      } else if (w.strayDogEvent && w.strayDogEvent.active && d(p, w.strayDogEvent) < 120) {
        label = '🐕 배고픈 강아지 [초코] 입양하기 [Space]';
      } else if (w.treasureSpot && w.treasureSpot.active && d(p, w.treasureSpot) < 105) {
        label = '💎 수상한 발견물 열어보기!! [Space]';
      } else if (w.viewpoint && d(p, w.viewpoint) < 125) {
        label = '🏞️ 절경 전망대 뷰 감상 & 촬영 [Space]';
      } else if (w.jeep && d(p, w.jeep) < 130) {
        label = '🚙 지프 탑승 & 후레쉬 충전 [Space]';
      } else if (w.seoyeonEntity && d(p, w.seoyeonEntity) < 105) {
        label = w.state.family.married ? '💕 아내 서연 & 가족 미션 보기 [Space]' : '💛 한서연과 대화·동행하기 [Space]';
      } else if (w.npcVisit && w.npcVisit.active && d(p, w.npcVisit) < 140) {
        if (w.npcVisit.isHeroine) {
          label = '💛 백패커 한서연과 인사 나누기 [Space]';
        } else {
          const nInfo = window.NojiData.NPCS.find((n) => n.id === w.npcVisit.npcId);
          label = `🍻 ${nInfo ? nInfo.name : '이웃 캠퍼'}와 같이 먹고 마시기 [Space]`;
        }
      } else if (p.pose === 'sit') {
        label = '🚶 체어에서 일어나기 [Space]';
      } else if (p.pose === 'sleep') {
        label = '⛺ 텐트 밖으로 나오기 [Space]';
      } else {
        const nearClean = w.cleanNodes.find((c) => d(p, c) < 90);
        const nearWild = w.wildlifeEntities.find((x) => !x.interacted && d(p, x) < 115);
        const nearForage = w.forageNodes.find((f) => d(p, f) < 90);

        if (nearClean) {
          label = '🧹 흔적 클린 정리 [Space]';
        } else if (nearWild) {
          const info = window.NojiData.WILDLIFE[nearWild.id];
          label = `💚 ${info ? info.name : '야생동물'} 1회 교감하기 [Space]`;
        } else if (nearForage) {
          const item = window.NojiData.ITEMS[nearForage.itemId];
          label = `${item.icon} ${item.name} 줍기 [Space]`;
        } else {
          const nearGear = w.getPlacedGearList().find((g) => d(p, g) < 105);
          if (nearGear) {
            const gInfo = w.getGearInfo(nearGear.gearId);
            if (gInfo?.category === 'fire') label = nearGear.lit ? '🔥 장작 더 넣기 [Space]' : '🔥 파이어스틸 불 피우기 [Space]';
            else if (gInfo?.isChair) label = '🪑 체어에 앉아 불멍하기 [Space]';
            else if (gInfo?.category === 'shelter') label = '⛺ 텐트 들어가 쉬기 [Space]';
            else if (gInfo?.id === 'telescope') label = '🔭 별자리 관측하기 [Space]';
            else if (gInfo?.id === 'wood_table') label = '🍳 IGT 테이블 요리하기 [Space]';
          } else if (w.canFishAt(p.x, p.y)) {
            label = '🎣 노지 낚시 시작 [Space]';
          } else if (w.trees.some((t) => d(p, t) < 110)) {
            label = '🪓 원목 얻기 [Space]';
          }
        }
      }
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
        label = label.replace('[Space]', '[우측 터치]');
      }
      if (btn.textContent !== label) btn.textContent = label;
    }

    // ========================================================================
    // 모달 컨트롤러
    // ========================================================================
    openModal(name) {
      this._stopStarLoop();
      this.activeModal = name;
      document.getElementById('modal-backdrop')?.classList.remove('hidden');
      this.renderModalContent();
    }

    closeModal() {
      this._stopStarLoop();
      this.activeModal = null;
      document.getElementById('modal-backdrop')?.classList.add('hidden');
    }

    renderModalContent() {
      const titleEl = document.getElementById('modal-title');
      const bodyEl = document.getElementById('modal-body');
      if (!titleEl || !bodyEl || !this.activeModal) return;

      switch (this.activeModal) {
        case 'bag':
          titleEl.textContent = '🎒 캠핑 배낭 & 부시크래프트 작업대';
          this._renderBagModal(bodyEl);
          break;
        case 'cook':
          titleEl.textContent = '🍳 노지 미식 요리 & 칼리타 핸드드립';
          this._renderCookModal(bodyEl);
          break;
        case 'gear':
          titleEl.textContent = '⛺ 실존 명품 캠핑 기어 & 텐트 스킨 샵';
          this._renderGearModal(bodyEl);
          break;
        case 'map':
          titleEl.textContent = '🗺️ 전국 6대 감성 노지 지도';
          this._renderMapModal(bodyEl);
          break;
        case 'heroine':
          titleEl.textContent = this.world.state.family.married
            ? '👨‍👩‍👧 아내 한서연 & 아이 하늘이 가족 캠핑'
            : '💛 노지 백패커 한서연과의 인연 & 동행 미션';
          this._renderHeroineModal(bodyEl);
          break;
        case 'compendium':
          titleEl.textContent = '📖 야영 일지 · 필름 사진첩 · 자연 도감';
          this._renderCompendiumModal(bodyEl);
          break;
        case 'radio':
          titleEl.textContent = '📻 소니 단파 라디오 · 통기타 · 금속탐지기';
          this._renderRadioModal(bodyEl);
          break;
        case 'treasure':
          titleEl.textContent = '💎 노지 희귀 분실물·보물 발견!!';
          this._renderTreasureModal(bodyEl);
          break;
        case 'ufo':
          titleEl.textContent = '🛸 한밤중 불시착한 외계인 백패커와의 조우';
          this._renderUFOModal(bodyEl);
          break;
        case 'spirit':
          titleEl.textContent = '🌫️ 새벽 물안개 산신령의 시험';
          this._renderSpiritModal(bodyEl);
          break;
        case 'npc':
          titleEl.textContent = '🏕️ 이웃 노지 캠퍼와의 만남';
          this._renderNPCModal(bodyEl);
          break;
        case 'settings':
          titleEl.textContent = '⚙️ 캠핑 설정 · 이벤트 체험 · 세이브';
          this._renderSettingsModal(bodyEl);
          break;
        default:
          break;
      }
    }

    // ========================================================================
    // 히로인 한서연 인연 · 동행 미션 · 스몰웨딩 · 아이 하늘이 자연학교 모달!
    // ========================================================================
    _renderHeroineModal(el) {
      const fam = this.world.state.family;
      const hData = window.NojiData.HEROINE;
      const aff = Math.round(fam.affection || 0);
      const present = this.world.isSeoyeonPresent();

      let curStage = hData.stages[0];
      hData.stages.forEach((st) => {
        if (aff >= st.min) curStage = st;
      });
      if (fam.married) curStage = hData.stages[3];

      const defaultMsg = fam.hasChild
        ? '“여보, 오늘 하늘이한테 파이어스틸 쓰는 법이랑 별자리 찾는 법도 하나씩 알려주자 💕”'
        : (fam.married
          ? '“단둘이 즐기는 신혼 노지캠핑도 너무 꿈같아요! 이제 우리 아이 하늘이와도 함께 첫 캠핑을 떠나볼까요?”'
          : (present
            ? '“모닥불 온기랑 솔바람 냄새가 너무 좋네요. 오늘 어떤 요리를 같이 만들어 볼까요?”'
            : '현재 서연님은 다른 능선을 백패킹 중입니다. 간헐적으로 숲가에 찾아오거나, 아래 무전기로 박지 근처에 초대할 수 있습니다!'));

      const bubbleText = this.lastHeroineReply || defaultMsg;

      // 1) 결혼 후 아이 자연학교 미션 섹션
      let missionHtml = '';
      if (fam.married && fam.hasChild) {
        missionHtml = `
          <h4 class="sub-heading">🌱 아이 [하늘이]와 함께하는 자연학교 캠핑 교육 미션</h4>
          <div class="card-list">
            ${hData.childMissions.map((cm) => {
              const done = fam.childGraduated || fam.childStep > cm.step;
              const isCurrent = !fam.childGraduated && fam.childStep === cm.step;
              return `
                <div class="card-item ${done || isCurrent ? 'ready' : 'locked-card'}">
                  <div class="card-icon">${done ? '🏅' : (isCurrent ? '🌱' : '🔒')}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(cm.title)}
                      ${done ? '<span class="badge-qty">수료 완료!</span>' : (isCurrent ? '<span class="badge-new">현재 수업 중!</span>' : '')}
                    </div>
                    <div class="card-desc">${escHtml(cm.desc)} (보상: +${cm.pointsReward}P)</div>
                    ${done ? `<div class="card-sub" style="margin-top:4px;">${escHtml(cm.kidDialogue)}</div>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else {
        missionHtml = `
          <h4 class="sub-heading">💕 서연과 함께하는 노지 동행 미션 (호감도 40%부터 지프 동행 여행!)</h4>
          <div class="card-list">
            ${hData.coupleMissions.map((m) => {
              const done = Boolean(fam.coupleMissionsDone[m.id]);
              return `
                <div class="card-item ${done ? 'ready' : ''}">
                  <div class="card-icon">${done ? '💖' : '💌'}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(m.title)}
                      ${done ? '<span class="badge-qty">추억 완성!</span>' : `<span class="badge-new">호감도 +${m.affectionReward}% · +${m.pointsReward}P</span>`}
                    </div>
                    <div class="card-desc">${escHtml(m.desc)}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }

      el.innerHTML = `
        <div class="npc-dialog-card">
          <div class="npc-avatar">${fam.hasChild ? '👨‍👩‍👧' : (fam.married ? '💍' : '📷')}</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>한서연</strong>
              <span class="badge-new">${escHtml(fam.married ? hData.marriedTitle : curStage.label)}</span>
              <span class="badge-qty">호감도 ${aff}%</span>
            </div>
            <div class="affection-bar-wrap">
              <div class="affection-bar-fill" style="width:${aff}%"></div>
            </div>
            <p class="npc-bubble">“${escHtml(bubbleText)}”</p>
          </div>
        </div>

        <div class="action-grid" style="margin-top:14px;">
          ${present ? `
            <button class="btn-action-card" id="btn-heroine-talk">
              <strong>💬 다정한 캠핑 대화 나누기</strong>
              <span>모닥불 앞에서 마음 나누기 (+12% 호감도 · +8P)</span>
            </button>
            <button class="btn-action-card" id="btn-heroine-dine">
              <strong>☕ 시에라컵 커피 & 요리 함께 나누기</strong>
              <span>온기·포만감 회복 & 게이샤 원두 선물 (+16% 호감도 · +14P)</span>
            </button>
          ` : `
            <button class="btn-action-card" id="btn-heroine-call">
              <strong>📻 캠핑 무전기로 서연님에게 박지 위치 알리기</strong>
              <span>근처 능선을 지나던 서연님이 반갑게 숲가로 찾아옵니다!</span>
            </button>
          `}

          ${aff >= 100 && !fam.married ? `
            <button class="btn-action-card" id="btn-heroine-wedding" style="border-color:#ffd43b;background:rgba(232,176,84,0.22);">
              <strong>💍 [호감도 100%] 자작나무 숲 노지 스몰웨딩 프러포즈!</strong>
              <span>서연님과 부부가 되고 결혼 선물 [노르디스크 벨텐트 + 나바호 스킨] 받기!</span>
            </button>
          ` : ''}

          ${fam.married && !fam.hasChild ? `
            <button class="btn-action-card" id="btn-heroine-child" style="border-color:#8ce99a;background:rgba(139,201,138,0.20);">
              <strong>👶 아이 [하늘이]와 첫 가족 노지캠핑 시작하기!</strong>
              <span>귀여운 아이 하늘이가 박지에 합류하며 5단계 자연학교 캠핑 교육 미션이 열립니다!</span>
            </button>
          ` : ''}
        </div>

        ${missionHtml}
      `;

      el.querySelector('#btn-heroine-talk')?.addEventListener('click', () => {
        const res = this.world.heroineAction('talk');
        if (res) this.lastHeroineReply = res;
        this.renderModalContent();
        this.updateHUD();
      });

      el.querySelector('#btn-heroine-dine')?.addEventListener('click', () => {
        const res = this.world.heroineAction('dine');
        if (res) this.lastHeroineReply = res;
        this.renderModalContent();
        this.updateHUD();
      });

      el.querySelector('#btn-heroine-call')?.addEventListener('click', () => {
        this.world.npcVisit = null;
        this.world._spawnNPCCamp(true);
        this.closeModal();
        this.updateHUD();
      });

      el.querySelector('#btn-heroine-wedding')?.addEventListener('click', () => {
        this.world.heroineAction('wedding');
        this.updateHUD();
      });

      el.querySelector('#btn-heroine-child')?.addEventListener('click', () => {
        const res = this.world.heroineAction('start_child');
        if (res) this.lastHeroineReply = res;
        this.renderModalContent();
        this.updateHUD();
      });
    }

    _renderNPCModal(el) {
      const visit = this.world.npcVisit;
      if (!visit || !visit.active) {
        el.innerHTML = '<p class="empty-hint">이웃 캠퍼가 이미 자리를 정리하고 떠났습니다.</p>';
        return;
      }
      if (visit.isHeroine) {
        this._renderHeroineModal(el);
        return;
      }
      const info = window.NojiData.NPCS.find((n) => n.id === visit.npcId) || window.NojiData.NPCS[0];
      const msg = this.lastNpcReply || info.greeting;

      el.innerHTML = `
        <div class="npc-dialog-card">
          <div class="npc-avatar">${info.icon}</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>${escHtml(info.name)}</strong>
              <span class="badge-new">${escHtml(info.title)}</span>
            </div>
            <p class="npc-bubble">“${escHtml(msg)}”</p>
          </div>
        </div>

        <div class="action-grid" style="margin-top:14px;">
          <button class="btn-action-card" id="btn-npc-talk">
            <strong>💬 도란도란 노지 이야기 나누기</strong>
            <span>캠핑 노하우와 장비 팁 듣기 ${visit.talked ? '(대화 완료)' : '(+6 평온 P)'}</span>
          </button>
          <button class="btn-action-card" id="btn-npc-eat" ${visit.ateTogether ? 'disabled style="opacity:0.5"' : ''}>
            <strong>🍲 [${escHtml(info.foodName)}] 같이 먹기</strong>
            <span>${visit.ateTogether ? '함께 든든히 나눠 먹었습니다' : '포만감 +42 · 온기 +24 · 평온 +12P & 답례 선물!'}</span>
          </button>
          <button class="btn-action-card" id="btn-npc-drink" ${visit.drankTogether ? 'disabled style="opacity:0.5"' : ''}>
            <strong>🍻 [${escHtml(info.drinkName)}] 같이 마시기</strong>
            <span>${visit.drankTogether ? '따뜻하게 잔을 나누었습니다' : '온기 +36 · 체력 100% 회복 · 평온 +15P!'}</span>
          </button>
        </div>
      `;

      el.querySelector('#btn-npc-talk')?.addEventListener('click', () => {
        const reply = this.world.npcDoAction('talk');
        if (reply) this.lastNpcReply = reply;
        this.renderModalContent();
        this.updateHUD();
      });
      el.querySelector('#btn-npc-eat')?.addEventListener('click', () => {
        const reply = this.world.npcDoAction('eat');
        if (reply) this.lastNpcReply = reply;
        this.renderModalContent();
        this.updateHUD();
      });
      el.querySelector('#btn-npc-drink')?.addEventListener('click', () => {
        const reply = this.world.npcDoAction('drink');
        if (reply) this.lastNpcReply = reply;
        this.renderModalContent();
        this.updateHUD();
      });
    }

    _renderBagModal(el) {
      const inv = this.world.state.inventory;
      const bat = Math.round(this.world.state.player.flashlightBattery ?? 100);
      const firepits = this.world.getPlacedGearList().filter((g) => this.world.getGearInfo(g.gearId)?.category === 'fire');
      const primaryFire = firepits[0];

      const itemsHtml = Object.entries(inv)
        .filter(([, cnt]) => cnt > 0)
        .map(([id, cnt]) => {
          const info = window.NojiData.ITEMS[id];
          if (!info) return '';
          const canBurn = (info.category === 'fuel' || info.category === 'tinder') && primaryFire;
          return `
            <div class="card-item">
              <div class="card-icon">${info.icon}</div>
              <div class="card-main">
                <div class="card-title">${escHtml(info.name)} <span class="badge-qty">x${cnt}</span></div>
                <div class="card-desc">${escHtml(info.desc)}</div>
              </div>
              ${canBurn ? `<button class="btn-small btn-warm" data-burn="${id}">🔥 화로 투입</button>` : ''}
            </div>
          `;
        })
        .join('');

      el.innerHTML = `
        <div class="section-box">
          <h4>🪓 부시크래프트 & 장비 점검</h4>
          <div class="action-grid">
            <button class="btn-action-card" id="act-split-oak">
              <strong>🪓 참나무 장작 패기</strong>
              <span>참나무 원목 1 → 장작 ${this.world.state.ownedGear.hultafors_axe ? 3 : 2}개 (보유: ${inv.oak_log || 0})</span>
            </button>
            <button class="btn-action-card" id="act-split-birch">
              <strong>✨ 자작나무 장작 패기</strong>
              <span>자작나무 원목 1 → 황금불꽃 장작 ${this.world.state.ownedGear.hultafors_axe ? 3 : 2}개 (보유: ${inv.birch_log || 0})</span>
            </button>
            <button class="btn-action-card" id="act-featherstick">
              <strong>🪶 모라나이프 페더스틱 깎기</strong>
              <span>착화제 제작 ${this.world.state.ownedGear.bush_knife ? '(사용 가능)' : '(기어샵 모라나이프 필요)'}</span>
            </button>
            <button class="btn-action-card" id="act-charge-battery">
              <strong>🔋 오라이트 충전지 교체 (${bat}%)</strong>
              <span>21700 충전지 사용 (보유: ${inv.battery_pack || 0} · 지프차 무료 완충)</span>
            </button>
            <button class="btn-action-card" id="act-clean-all">
              <strong>🌱 박지 주변 클린 정리 (LNT)</strong>
              <span>남은 재·흔적 정리 (${this.world.cleanNodes.length}곳) · 자연친화도 상승</span>
            </button>
            <button class="btn-action-card" id="act-sleep-morning">
              <strong>🌅 텐트 숙면 (새벽 물안개 아침 맞이)</strong>
              <span>상쾌한 새벽 05:48 물안개 피는 아침으로 시간 넘기기</span>
            </button>
          </div>
        </div>
        <h4 class="sub-heading">🎒 배낭 속 보유 물품</h4>
        <div class="card-list">
          ${itemsHtml || '<p class="empty-hint">배낭이 비어 있습니다. 숲과 강변을 거닐며 재료를 채집해보세요!</p>'}
        </div>
      `;

      el.querySelector('#act-split-oak')?.addEventListener('click', () => {
        if (this.world.splitLogsToFirewood('oak_log')) this.renderModalContent();
      });
      el.querySelector('#act-split-birch')?.addEventListener('click', () => {
        if (this.world.splitLogsToFirewood('birch_log')) this.renderModalContent();
      });
      el.querySelector('#act-featherstick')?.addEventListener('click', () => {
        if (this.world.carveFeatherstick()) this.renderModalContent();
      });
      el.querySelector('#act-charge-battery')?.addEventListener('click', () => {
        if (this.world.useBatteryPack()) {
          this.renderModalContent();
          this.updateHUD();
        }
      });
      el.querySelector('#act-clean-all')?.addEventListener('click', () => {
        this.world.cleanAllSiteLitter();
        this.renderModalContent();
        this.updateHUD();
      });
      el.querySelector('#act-sleep-morning')?.addEventListener('click', () => {
        this.world.sleepUntilMorning();
        this.closeModal();
        this.updateHUD();
      });

      el.querySelectorAll('[data-burn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fuelId = btn.getAttribute('data-burn');
          if (primaryFire) {
            this.world.tendFire(primaryFire.uid, fuelId);
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });
    }

    _renderCookModal(el) {
      const hasFire = this.world.hasLitFire();
      const inv = this.world.state.inventory;

      const formatIng = (r) => {
        if (r.anyFish) {
          const names = r.anyFish.slice(0, 3).map((id) => window.NojiData.ITEMS[id]?.name).join('·');
          const count = r.anyFish.reduce((acc, id) => acc + (inv[id] || 0), 0);
          return `${names} 등 1마리 (보유 ${count})`;
        }
        const parts = Object.entries(r.ingredients || {}).map(([id, cnt]) => {
          const info = window.NojiData.ITEMS[id];
          return `${info.icon}${info.name} ${inv[id] || 0}/${cnt}`;
        });
        if (r.altIngredients) {
          const altParts = Object.entries(r.altIngredients).map(([id, cnt]) => {
            const info = window.NojiData.ITEMS[id];
            return `${info.icon}${info.name} ${inv[id] || 0}/${cnt}`;
          });
          return `${parts.join(', ')} 또는 ${altParts.join(', ')}`;
        }
        return parts.join(' · ');
      };

      const pantryItems = Object.values(window.NojiData.ITEMS).filter((i) => i.category === 'pantry');

      el.innerHTML = `
        <div class="fire-status-banner ${hasFire ? 'lit' : 'unlit'}">
          ${hasFire
            ? '🔥 피코그릴·화로대에 따뜻한 불꽃이 피어올라 모든 캠핑 요리와 칼리타 드립커피 추출이 가능합니다!'
            : '⚠️ 현재 불이 켜진 화로대/화목난로가 없습니다. 먼저 화로대에 장작을 넣어 불을 지펴주세요.'}
        </div>

        <div class="card-list">
          ${window.NojiData.RECIPES.map((r) => {
            const ok = this.world.canCookRecipe(r.id);
            const cookedCnt = this.world.state.compendium.recipes[r.id] || 0;
            return `
              <div class="card-item ${ok ? 'ready' : ''}">
                <div class="card-icon">${r.icon}</div>
                <div class="card-main">
                  <div class="card-title">
                    ${escHtml(r.name)}
                    ${cookedCnt === 0 ? '<span class="badge-new">첫 조리 보너스!</span>' : `<span class="badge-qty">${cookedCnt}회 조리</span>`}
                  </div>
                  <div class="card-sub">${escHtml(formatIng(r))}</div>
                  <div class="card-desc">${escHtml(r.desc)}</div>
                </div>
                <button class="btn-small ${ok ? 'btn-warm' : 'btn-disabled'}" data-cook="${r.id}" ${ok ? '' : 'disabled'}>
                  ${ok ? '🍳 요리하기' : '준비 필요'}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <h4 class="sub-heading">🧊 캠핑 쿨러 식재료 & 보급품 보충 (보유 평온: ${this.world.state.serenityPoints}P)</h4>
        <div class="pantry-grid">
          ${pantryItems.map((item) => `
            <div class="pantry-card">
              <div>${item.icon} <strong>${escHtml(item.name)}</strong> <span class="badge-qty">보유 ${inv[item.id] || 0}</span></div>
              <button class="btn-small" data-buy-pantry="${item.id}">+2개 (${item.price}P)</button>
            </div>
          `).join('')}
        </div>
      `;

      el.querySelectorAll('[data-cook]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = btn.getAttribute('data-cook');
          if (this.world.cookRecipe(rid)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });

      el.querySelectorAll('[data-buy-pantry]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const iid = btn.getAttribute('data-buy-pantry');
          if (this.world.buyPantryItem(iid)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });
    }

    // ========================================================================
    // 실존 명품 기어 배치 · 기어샵 · 텐트 스킨 샵 (3탭 통합!)
    // ========================================================================
    _renderGearModal(el) {
      const s = this.world.state;
      const placedList = this.world.getPlacedGearList();

      el.innerHTML = `
        <div class="tabs-row">
          <button class="tab-btn ${this.gearTab === 'place' ? 'active' : ''}" data-gtab="place">🏕️ 내 사이트 배치/관리</button>
          <button class="tab-btn ${this.gearTab === 'shop' ? 'active' : ''}" data-gtab="shop">🛒 실존 명품 기어샵 (${s.serenityPoints}P)</button>
          <button class="tab-btn ${this.gearTab === 'skins' ? 'active' : ''}" data-gtab="skins">🎨 텐트 스킨 샵 (카모·디자인)</button>
        </div>
        <div id="gear-tab-content"></div>
      `;

      el.querySelectorAll('[data-gtab]').forEach((b) => {
        b.addEventListener('click', () => {
          this.gearTab = b.getAttribute('data-gtab');
          this.renderModalContent();
        });
      });

      const content = el.querySelector('#gear-tab-content');

      if (this.gearTab === 'place') {
        const ownedPlaceables = window.NojiData.GEAR.filter((g) => g.placeable && (s.ownedGear[g.id] || 0) > 0);
        content.innerHTML = `
          <p class="helper-note">💡 모든 장비는 실제 캠핑 명품 모델(힐레베르그, 노르디스크, 텐티피, 커밋체어, 헬리녹스, 스노우피크, 페트로막스 등) 도트로 피칭됩니다. 의자를 2개 두면 서연님과 나란히 앉아 불멍합니다!</p>
          <div class="card-list">
            ${ownedPlaceables.map((g) => {
              const owned = s.ownedGear[g.id] || 0;
              const placed = this.world.getPlacedCount(g.id);
              const avail = owned - placed;
              return `
                <div class="card-item">
                  <div class="card-icon">${g.icon}</div>
                  <div class="card-main">
                    <div class="card-title">${escHtml(g.name)} <span class="badge-qty">여분 ${avail} / 보유 ${owned}</span></div>
                    <div class="card-desc">${escHtml(g.desc)}</div>
                  </div>
                  <button class="btn-small ${avail > 0 ? 'btn-warm' : 'btn-disabled'}" data-start-place="${g.id}" ${avail > 0 ? '' : 'disabled'}>
                    📍 피칭하기
                  </button>
                </div>
              `;
            }).join('')}
          </div>

          <h4 class="sub-heading">📦 현재 노지에 펼쳐진 실존 장비 (${placedList.length}개)</h4>
          <div class="pantry-grid">
            ${placedList.map((pg) => {
              const info = this.world.getGearInfo(pg.gearId);
              return `
                <div class="pantry-card">
                  <span>${info?.icon || '⛺'} ${escHtml(info?.name.split('(')[0].trim() || pg.gearId)}</span>
                  <button class="btn-small" data-remove-gear="${pg.uid}">회수</button>
                </div>
              `;
            }).join('') || '<p class="empty-hint">현재 설치된 장비가 없습니다.</p>'}
          </div>
        `;

        content.querySelectorAll('[data-start-place]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const gid = btn.getAttribute('data-start-place');
            if (this.world.startPlacement(gid)) {
              this.closeModal();
              this.updateHUD();
            }
          });
        });

        content.querySelectorAll('[data-remove-gear]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const uid = btn.getAttribute('data-remove-gear');
            this.world.removePlacedGear(uid);
            this.renderModalContent();
          });
        });
      } else if (this.gearTab === 'shop') {
        content.innerHTML = `
          <div class="card-list">
            ${window.NojiData.GEAR.filter((g) => g.price > 0).map((g) => {
              const owned = s.ownedGear[g.id] || 0;
              const maxedTool = !g.placeable && owned >= 1;
              const canAfford = s.serenityPoints >= g.price && !maxedTool;
              return `
                <div class="card-item">
                  <div class="card-icon">${g.icon}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(g.name)}
                      ${owned > 0 ? `<span class="badge-qty">보유 ${owned}</span>` : ''}
                    </div>
                    <div class="card-desc">${escHtml(g.desc)}</div>
                  </div>
                  <button class="btn-small ${canAfford ? 'btn-warm' : 'btn-disabled'}" data-buy-gear="${g.id}" ${canAfford ? '' : 'disabled'}>
                    ${maxedTool ? '보유 완료' : `✨ ${g.price}P 구매`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;

        content.querySelectorAll('[data-buy-gear]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const gid = btn.getAttribute('data-buy-gear');
            if (this.world.buyGear(gid)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });
      } else {
        // 🎨 텐트 스킨 샵 탭
        content.innerHTML = `
          <p class="helper-note">🎨 보유한 모든 텐트(알락 2, 텐티피 지르콘, 노르디스크 아스가르드, 아틀라스)에 즉시 원하는 카모플라주 및 디자인 패턴 스킨을 입힐 수 있습니다!</p>
          <div class="card-list">
            ${window.NojiData.TENT_SKINS.map((sk) => {
              const owned = Boolean(s.ownedSkins[sk.id]);
              const isActive = s.activeTentSkin === sk.id;
              const canBuy = owned || s.serenityPoints >= sk.price;
              return `
                <div class="card-item ${isActive ? 'ready' : ''}">
                  <div class="skin-swatch" style="background:linear-gradient(135deg, ${sk.light}, ${sk.base} 50%, ${sk.shade}); border-color:${sk.accent};">
                    ${sk.icon}
                  </div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(sk.name)}
                      ${isActive ? '<span class="badge-new">현재 착용 중</span>' : (owned ? '<span class="badge-qty">보유 중</span>' : '')}
                    </div>
                    <div class="card-desc">${escHtml(sk.desc)}</div>
                  </div>
                  <button class="btn-small ${isActive ? 'btn-disabled' : (canBuy ? 'btn-warm' : 'btn-disabled')}" data-skin="${sk.id}" ${isActive || !canBuy ? 'disabled' : ''}>
                    ${isActive ? '적용됨' : (owned ? '🎨 스킨 적용' : `✨ ${sk.price}P 해금`)}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;

        content.querySelectorAll('[data-skin]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sid = btn.getAttribute('data-skin');
            if (this.world.buyTentSkin(sid)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });
      }
    }

    _renderMapModal(el) {
      const s = this.world.state;
      const companionNote = s.family.hasChild
        ? '👨‍👩‍👧 아내 서연, 아이 하늘이와 지프를 타고 함께 이동합니다!'
        : (s.family.companionActive ? '💛 서연님이 지프 조수석에 함께 타고 이동합니다!' : '');

      el.innerHTML = `
        <p class="helper-note">
          🚙 캠퍼 레벨 <strong>Lv.${s.level}</strong> · 자연친화도 <strong>🌱 ${s.harmony}</strong>
          ${companionNote ? `<br/><strong style="color:#ffd8a8;">${companionNote}</strong>` : ''}
        </p>
        <div class="card-list">
          ${window.NojiData.SPOTS.map((spot) => {
            const isCurrent = spot.id === s.currentSpotId;
            const unlocked = s.level >= spot.unlockLevel && s.harmony >= spot.unlockHarmony;
            return `
              <div class="card-item ${isCurrent ? 'ready' : ''}">
                <div class="card-icon">${spot.waterType === 'beach' ? '🌊' : (spot.id === 'daegwallyeong_snow' ? '🏔️' : '🌲')}</div>
                <div class="card-main">
                  <div class="card-title">
                    ${escHtml(spot.name)}
                    ${isCurrent ? '<span class="badge-new">현재 머무는 박지</span>' : ''}
                  </div>
                  <div class="card-sub">${escHtml(spot.subtitle)} · 기준 기온 ${spot.baseTemp}°C</div>
                  <div class="card-desc">${escHtml(spot.desc)}</div>
                  ${!unlocked ? `<div class="lock-req">🔒 해금 조건: 캠퍼 Lv.${spot.unlockLevel} & 자연친화도 ${spot.unlockHarmony}</div>` : ''}
                </div>
                ${isCurrent
                  ? '<button class="btn-small btn-disabled" disabled>야영 중</button>'
                  : `<button class="btn-small ${unlocked ? 'btn-warm' : 'btn-disabled'}" data-travel="${spot.id}" ${unlocked ? '' : 'disabled'}>
                      ${unlocked ? '🚙 클린 철수 & 출발' : '미해금'}
                    </button>`
                }
              </div>
            `;
          }).join('')}
        </div>
      `;

      el.querySelectorAll('[data-travel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sid = btn.getAttribute('data-travel');
          if (this.world.travelToSpot(sid, true)) {
            this.closeModal();
            this.updateHUD();
          }
        });
      });
    }

    openStargazingModal() {
      this._stopStarLoop();
      this.activeModal = 'stars';
      const backdrop = document.getElementById('modal-backdrop');
      const titleEl = document.getElementById('modal-title');
      const bodyEl = document.getElementById('modal-body');
      if (!backdrop || !titleEl || !bodyEl) return;

      backdrop.classList.remove('hidden');
      titleEl.textContent = '🌌 빅센 천체망원경 밤하늘 별자리 관측';

      const isNight = this.world.isNightTime();
      const cloudy = this.world.state.weather === 'rain' || this.world.state.weather === 'snow';
      const season = this.world.getSeasonName();

      if (!isNight) {
        bodyEl.innerHTML = `
          <div class="sky-day-notice">
            <div style="font-size:44px;margin-bottom:10px;">🌅</div>
            <h3>아직 하늘이 밝아 별빛이 숨어 있습니다</h3>
            <p>밤 19시 20분 이후 ~ 새벽 5시 20분 사이에 밤하늘을 올려다보면 계절별 별자리와 은하수를 관측할 수 있습니다.</p>
            <p class="helper-note">현재 시각: <strong>${this.world.formatTime()}</strong></p>
          </div>
        `;
        return;
      }

      if (cloudy) {
        bodyEl.innerHTML = `
          <div class="sky-day-notice">
            <div style="font-size:44px;margin-bottom:10px;">🌧️</div>
            <h3>구름과 빗방울이 밤하늘을 덮고 있습니다</h3>
            <p>오늘 밤은 별 대신 힐레베르그 타프 위로 떨어지는 빗소리에 귀 기울이는 우중·설중캠핑의 밤입니다.</p>
          </div>
        `;
        return;
      }

      const visibleStars = window.NojiData.STARS.filter((st) => {
        if (st.special === 'starfall') return this.world.state.weather === 'starfall';
        return st.season === 'all' || st.season === season;
      });

      bodyEl.innerHTML = `
        <p class="helper-note">🔭 맑은 <strong>${season}</strong> 밤하늘입니다! 반짝이는 별자리를 터치/클릭해 관측 도감에 기록해보세요.</p>
        <div class="sky-canvas-wrap">
          <canvas id="star-dome-canvas" width="720" height="360"></canvas>
        </div>
        <div class="star-legend-grid">
          ${visibleStars.map((st) => {
            const found = Boolean(this.world.state.compendium.stars[st.id]);
            return `
              <button class="star-chip ${found ? 'found' : ''}" data-find-star="${st.id}">
                ${found ? '🌟' : '☆'} ${escHtml(st.name)} ${found ? '(관측 완료)' : '(클릭 관측)'}
              </button>
            `;
          }).join('')}
        </div>
      `;

      bodyEl.querySelectorAll('[data-find-star]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sid = btn.getAttribute('data-find-star');
          this.world.discoverConstellation(sid);
          this.openStargazingModal();
          this.updateHUD();
        });
      });

      const sCanvas = bodyEl.querySelector('#star-dome-canvas');
      if (!sCanvas) return;
      const sctx = sCanvas.getContext('2d');

      sCanvas.addEventListener('touchstart', (ev) => {
        ev.preventDefault();
      }, { passive: false });

      sCanvas.addEventListener('pointerdown', (ev) => {
        const rect = sCanvas.getBoundingClientRect();
        const nx = (ev.clientX - rect.left) / rect.width;
        const ny = (ev.clientY - rect.top) / rect.height;
        for (const st of visibleStars) {
          for (const [px, py] of st.points) {
            if (Math.hypot(nx - px, ny - py) < 0.065) {
              this.world.discoverConstellation(st.id);
              this.openStargazingModal();
              this.updateHUD();
              return;
            }
          }
        }
      });

      let t = 0;
      const bgDots = Array.from({ length: 120 }, (_, i) => ({
        x: ((i * 137) % 700) + 10,
        y: ((i * 251) % 310) + 12,
        r: i % 3 === 0 ? 1.6 : 0.9,
        p: i
      }));

      const renderSky = () => {
        if (this.activeModal !== 'stars') return;
        t += 0.03;
        const w = sCanvas.width;
        const h = sCanvas.height;

        const grad = sctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#070d1f');
        grad.addColorStop(0.65, '#10203d');
        grad.addColorStop(1, '#1d354a');
        sctx.fillStyle = grad;
        sctx.fillRect(0, 0, w, h);

        for (const d of bgDots) {
          const a = 0.35 + Math.sin(t * 2 + d.p) * 0.25;
          sctx.fillStyle = `rgba(255,255,255,${a})`;
          sctx.beginPath();
          sctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          sctx.fill();
        }

        if (Math.random() < (this.world.state.weather === 'starfall' ? 0.08 : 0.018)) {
          this.shootingStars.push({ x: 80 + Math.random() * (w - 160), y: 20 + Math.random() * 110, life: 1.0 });
        }
        for (let i = this.shootingStars.length - 1; i >= 0; i--) {
          const ss = this.shootingStars[i];
          ss.x += 9; ss.y += 4; ss.life -= 0.04;
          if (ss.life <= 0) { this.shootingStars.splice(i, 1); continue; }
          sctx.strokeStyle = `rgba(255, 245, 200, ${ss.life})`;
          sctx.lineWidth = 2;
          sctx.beginPath();
          sctx.moveTo(ss.x, ss.y);
          sctx.lineTo(ss.x - 36, ss.y - 16);
          sctx.stroke();
        }

        for (const st of visibleStars) {
          const found = Boolean(this.world.state.compendium.stars[st.id]);
          sctx.strokeStyle = found ? 'rgba(255, 224, 130, 0.72)' : 'rgba(160, 205, 255, 0.28)';
          sctx.lineWidth = found ? 1.8 : 1.1;
          sctx.beginPath();
          st.points.forEach(([px, py], idx) => {
            if (idx === 0) sctx.moveTo(px * w, py * h);
            else sctx.lineTo(px * w, py * h);
          });
          sctx.stroke();

          st.points.forEach(([px, py], idx) => {
            const pulse = 3.2 + Math.sin(t * 3 + idx) * 0.9;
            sctx.fillStyle = found ? '#ffe58f' : '#d6ebff';
            sctx.beginPath();
            sctx.arc(px * w, py * h, pulse, 0, Math.PI * 2);
            sctx.fill();
          });

          const [lx, ly] = st.points[0];
          sctx.font = '12px "Pretendard", sans-serif';
          sctx.fillStyle = found ? '#ffe58f' : 'rgba(215, 235, 255, 0.78)';
          sctx.fillText(st.name, lx * w - 10, ly * h - 12);
        }

        sctx.fillStyle = '#091117';
        sctx.beginPath();
        sctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          sctx.lineTo(x, h - 22 - Math.sin(x * 0.02) * 10 - (x % 48 === 0 ? 12 : 0));
        }
        sctx.lineTo(w, h);
        sctx.closePath();
        sctx.fill();

        this.starAnimFrame = requestAnimationFrame(renderSky);
      };

      renderSky();
    }

    _stopStarLoop() {
      if (this.starAnimFrame) {
        cancelAnimationFrame(this.starAnimFrame);
        this.starAnimFrame = null;
      }
    }

    _renderCompendiumModal(el) {
      const comp = this.world.state.compendium;
      const fishIds = Object.keys(window.NojiData.ITEMS).filter((k) => window.NojiData.ITEMS[k].category === 'fish');
      const wildIds = Object.keys(window.NojiData.WILDLIFE);

      el.innerHTML = `
        <div class="tabs-row">
          <button class="tab-btn ${this.compendiumTab === 'journal' ? 'active' : ''}" data-ctab="journal">📓 야영 일기</button>
          <button class="tab-btn ${this.compendiumTab === 'photos' ? 'active' : ''}" data-ctab="photos">📸 필름 사진첩 (${(this.world.state.photoAlbum || []).length})</button>
          <button class="tab-btn ${this.compendiumTab === 'treasures' ? 'active' : ''}" data-ctab="treasures">💎 희귀보물 (${Object.keys(this.world.state.treasuresFound || {}).length}/${window.NojiData.TREASURES.length})</button>
          <button class="tab-btn ${this.compendiumTab === 'recipes' ? 'active' : ''}" data-ctab="recipes">🍳 요리 (${Object.keys(comp.recipes).length}/${window.NojiData.RECIPES.length})</button>
          <button class="tab-btn ${this.compendiumTab === 'fish' ? 'active' : ''}" data-ctab="fish">🐟 어종 (${Object.keys(comp.fish).length}/${fishIds.length})</button>
          <button class="tab-btn ${this.compendiumTab === 'wildlife' ? 'active' : ''}" data-ctab="wildlife">🦌 동물 (${Object.keys(comp.wildlife).length}/${wildIds.length})</button>
          <button class="tab-btn ${this.compendiumTab === 'stars' ? 'active' : ''}" data-ctab="stars">🌌 별자리 (${Object.keys(comp.stars).length}/${window.NojiData.STARS.length})</button>
          <button class="tab-btn ${this.compendiumTab === 'mastery' ? 'active' : ''}" data-ctab="mastery">🏅 숙련도</button>
        </div>
        <div id="comp-tab-body"></div>
      `;

      el.querySelectorAll('[data-ctab]').forEach((b) => {
        b.addEventListener('click', () => {
          this.compendiumTab = b.getAttribute('data-ctab');
          this.renderModalContent();
        });
      });

      const body = el.querySelector('#comp-tab-body');

      if (this.compendiumTab === 'journal') {
        body.innerHTML = `
          <div class="journal-input-row">
            <input type="text" id="custom-diary-input" maxlength="100" placeholder="오늘의 노지 감성이나 가족과의 추억을 직접 적어보세요..." />
            <button class="btn-small btn-warm" id="btn-write-diary">✍️ 일기 남기기</button>
          </div>
          <div class="journal-list">
            ${this.world.state.journal.map((j) => `
              <div class="journal-entry">
                <div class="journal-meta">${escHtml(j.season)} ${j.day}일차 (${escHtml(j.timeStr)}) · ${escHtml(j.spot)}</div>
                <div class="journal-text">${escHtml(j.text)}</div>
              </div>
            `).join('')}
          </div>
        `;
        const input = body.querySelector('#custom-diary-input');
        const btn = body.querySelector('#btn-write-diary');
        const submitNote = () => {
          const val = input.value.trim();
          if (!val) return;
          this.world.addJournal(val);
          this.world.state.serenityPoints += 3;
          this.showToast('📓 캠핑 일기장에 소중한 한 줄을 기록했습니다 (+3 평온 포인트)');
          input.value = '';
          this.renderModalContent();
          this.updateHUD();
        };
        btn?.addEventListener('click', submitNote);
        input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitNote(); });
      } else if (this.compendiumTab === 'recipes') {
        body.innerHTML = `<div class="card-list">${window.NojiData.RECIPES.map((r) => {
          const cnt = comp.recipes[r.id] || 0;
          return `
            <div class="card-item ${cnt ? 'ready' : 'locked-card'}">
              <div class="card-icon">${cnt ? r.icon : '❔'}</div>
              <div class="card-main">
                <div class="card-title">${escHtml(r.name)} ${cnt ? `<span class="badge-qty">${cnt}회 완성</span>` : ''}</div>
                <div class="card-desc">${cnt ? escHtml(r.desc) : '아직 조리해보지 않은 캠핑 메뉴입니다.'}</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (this.compendiumTab === 'fish') {
        body.innerHTML = `<div class="card-list">${fishIds.map((fid) => {
          const info = window.NojiData.ITEMS[fid];
          const cnt = comp.fish[fid] || 0;
          return `
            <div class="card-item ${cnt ? 'ready' : 'locked-card'}">
              <div class="card-icon">${cnt ? info.icon : '❔'}</div>
              <div class="card-main">
                <div class="card-title">${cnt ? escHtml(info.name) : '미발견 어종'} ${cnt ? `<span class="badge-qty">${cnt}회 낚음</span>` : ''}</div>
                <div class="card-desc">${cnt ? escHtml(info.desc) : '다양한 노지의 여울·계곡·바다에서 시마노 낚싯대를 드리워보세요.'}</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (this.compendiumTab === 'wildlife') {
        body.innerHTML = `<div class="card-list">${wildIds.map((wid) => {
          const info = window.NojiData.WILDLIFE[wid];
          const cnt = comp.wildlife[wid] || 0;
          return `
            <div class="card-item ${cnt ? 'ready' : 'locked-card'}">
              <div class="card-icon">${cnt ? info.icon : '🐾'}</div>
              <div class="card-main">
                <div class="card-title">${cnt ? escHtml(info.name) : '숨어 있는 야생 손님'} ${cnt ? `<span class="badge-qty">${cnt}회 조우</span>` : ''}</div>
                <div class="card-desc">${cnt ? escHtml(info.desc) : '박지를 깨끗이 유지(LNT)하고 새벽 물안개·설산 등 다양한 환경을 지켜보세요.'}</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (this.compendiumTab === 'stars') {
        body.innerHTML = `<div class="card-list">${window.NojiData.STARS.map((st) => {
          const cnt = comp.stars[st.id] || 0;
          return `
            <div class="card-item ${cnt ? 'ready' : 'locked-card'}">
              <div class="card-icon">${cnt ? '🌟' : '☆'}</div>
              <div class="card-main">
                <div class="card-title">${escHtml(st.name)} (${st.season === 'all' ? '사계절' : st.season})</div>
                <div class="card-desc">${cnt ? escHtml(st.desc) : '맑은 밤하늘에서 별자리 관측을 통해 발견할 수 있습니다.'}</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (this.compendiumTab === 'photos') {
        const album = this.world.state.photoAlbum || [];
        body.innerHTML = album.length === 0
          ? `<p class="helper-note">📸 아직 촬영한 35mm 필름 사진이 없습니다. 각 노지 맵 동북쪽·해변의 <strong>[🏞️ 절경 전망대]</strong>로 걸어가 멋진 풍경을 찍어보세요!</p>`
          : `<div class="card-list">${album.map((ph, idx) => `
              <div class="card-item ready">
                <div class="card-icon">🎞️</div>
                <div class="card-main">
                  <div class="card-title">${escHtml(ph.title)} <span class="badge-new">${escHtml(ph.season)} ${ph.day}일차 ${escHtml(ph.timeStr)}</span></div>
                  <div class="card-desc">${escHtml(ph.spotName)}${ph.withSeoyeon ? ' · 💕서연 동행' : ''}${ph.withChild ? ' · 🌱하늘이' : ''}${ph.withDog ? ' · 🐕초코' : ''}</div>
                </div>
                <button class="btn-small btn-warm" data-view-photo="${idx}">🖼️ 인화 보기</button>
              </div>
            `).join('')}</div>`;

        body.querySelectorAll('[data-view-photo]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.getAttribute('data-view-photo'));
            const ph = album[idx];
            if (ph) this.openVistaScene(ph);
          });
        });
      } else if (this.compendiumTab === 'treasures') {
        const tf = this.world.state.treasuresFound || {};
        body.innerHTML = `<div class="card-list">${window.NojiData.TREASURES.map((tr) => {
          const cnt = tf[tr.id] || 0;
          return `
            <div class="card-item ${cnt ? 'ready' : 'locked-card'}">
              <div class="card-icon">${cnt ? tr.icon : '❔'}</div>
              <div class="card-main">
                <div class="card-title">${cnt ? escHtml(tr.name) : '미발견 노지 전설 분실물'} ${cnt ? `<span class="badge-qty">${cnt}회 발견</span>` : ''}</div>
                <div class="card-desc">${cnt ? escHtml(tr.headline) : '단파 라디오 96.3MHz, 반려견 초코의 후각, 또는 마인랩 금속탐지기로 수풀을 수색해보세요!'}</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (this.compendiumTab === 'mastery') {
        body.innerHTML = `<div class="card-list">${window.NojiData.MASTERIES.map((m) => {
          const lv = this.world.getMasteryLevel(m.id);
          const xp = this.world.state.masteryXp[m.id] || 0;
          return `
            <div class="card-item ready">
              <div class="card-icon">${m.icon}</div>
              <div class="card-main">
                <div class="card-title">${escHtml(m.name)} <span class="badge-new">숙련 Lv.${lv}</span></div>
                <div class="card-desc">${escHtml(m.desc)} (누적 숙련도: ${xp} XP)</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      }
    }

    // ========================================================================
    // 📻 소니 단파 라디오 · 마틴 통기타 · 마인랩 금속탐지기 통합 모달
    // ========================================================================
    _renderRadioModal(el) {
      const hasDet = Boolean(this.world.state.ownedGear.metal_detector);
      const read = this.world.getDetectorReading();

      el.innerHTML = `
        <div class="npc-dialog-card" style="margin-bottom:14px;">
          <div class="npc-avatar">📻</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>소니 ICF-5900 스카이센서 단파 수신기</strong>
              <span class="badge-new">ON AIR</span>
            </div>
            <p class="npc-bubble">${escHtml(this.lastRadioBroadcast)}</p>
          </div>
        </div>

        <h4 class="sub-heading">🎚️ 주파수 다이얼 선국 (분실물 힌트 · 기상 예보 · 심우주 외계 신호!)</h4>
        <div class="action-grid">
          ${window.NojiData.RADIO_CHANNELS.map((ch) => `
            <button class="btn-action-card" data-tune="${ch.id}">
              <strong>${ch.icon} ${escHtml(ch.freq)} — ${escHtml(ch.name)}</strong>
              <span>${escHtml(ch.desc)}</span>
            </button>
          `).join('')}
        </div>

        <h4 class="sub-heading">🎸 감성 캠핑 액티비티 & 보물 레이더</h4>
        <div class="action-grid">
          <button class="btn-action-card" id="btn-play-guitar">
            <strong>🎸 마틴 백패커 통기타 코드 연주하기</strong>
            <span>모닥불 앞에서 어쿠스틱 기타를 연주해 평온·서연 호감도를 높이고 반딧불이를 부릅니다!</span>
          </button>
          <button class="btn-action-card" id="btn-toggle-detector" style="${this.world.detectorOn ? 'border-color:#ffd43b;background:rgba(255,212,59,0.18);' : ''}">
            <strong>📡 마인랩 금속탐지기 ${this.world.detectorOn ? 'ON (스캔 중!)' : 'OFF'}</strong>
            <span>${hasDet
              ? (read.active ? `현재 탐지 거리: 약 ${read.meters}m (${read.dirLabel}) — 걸어가면 비프음이 빨라집니다!` : '신호 대기 중')
              : '🔒 [⛺ 기어·스킨] 상점에서 36P로 구매하면 RTX 5090·금반지·지갑을 정밀 추적합니다!'}</span>
          </button>
          <button class="btn-action-card" id="btn-walk-vista">
            <strong>🏞️ 현재 노지의 [절경 전망대]로 산책 출발하기</strong>
            <span>${escHtml(this.world.viewpoint?.title || '비경 전망대')}까지 자동으로 걸어가 멋진 뷰를 감상합니다!</span>
          </button>
        </div>
      `;

      el.querySelectorAll('[data-tune]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.getAttribute('data-tune');
          this.lastRadioBroadcast = this.world.tuneRadio(cid);
          this.renderModalContent();
          this.updateHUD();
        });
      });

      el.querySelector('#btn-play-guitar')?.addEventListener('click', () => {
        this.world.strumCampGuitar();
        this.closeModal();
        this.updateHUD();
      });

      el.querySelector('#btn-toggle-detector')?.addEventListener('click', () => {
        this.world.toggleMetalDetector();
        this.renderModalContent();
        this.updateHUD();
      });

      el.querySelector('#btn-walk-vista')?.addEventListener('click', () => {
        if (this.world.viewpoint) {
          this.closeModal();
          this.world.movePlayerTo(this.world.viewpoint.x, this.world.viewpoint.y + 12, () => this.world.openScenicVista());
        }
      });
    }

    // ========================================================================
    // 💎 초희귀 분실물 (RTX 5090 · 돈지갑 · 24K 금반지 · 산삼 · 운석) 양심 선택 모달!
    // ========================================================================
    _renderTreasureModal(el) {
      const tr = this.world.pendingTreasure || window.NojiData.TREASURES[0];
      el.innerHTML = `
        <div class="npc-dialog-card">
          <div class="npc-avatar">${tr.icon}</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>${escHtml(tr.name)}</strong>
              <span class="badge-new">초희귀 발견!!</span>
            </div>
            <p class="npc-bubble" style="margin-bottom:6px;font-weight:700;color:#ffe066;">${escHtml(tr.headline)}</p>
            <p class="npc-bubble">${escHtml(tr.desc)}</p>
          </div>
        </div>

        <div class="action-grid" style="margin-top:16px;">
          <button class="btn-action-card" id="btn-tr-honest" style="border-color:#8ce99a;background:rgba(139,201,138,0.16);">
            <strong>${escHtml(tr.optionHonest.label)}</strong>
            <span>${escHtml(tr.optionHonest.sub)}</span>
          </button>
          <button class="btn-action-card" id="btn-tr-keep" style="border-color:#ffd43b;background:rgba(255,212,59,0.16);">
            <strong>${escHtml(tr.optionKeep.label)}</strong>
            <span>${escHtml(tr.optionKeep.sub)}</span>
          </button>
        </div>
      `;

      el.querySelector('#btn-tr-honest')?.addEventListener('click', () => {
        this.world.resolveTreasureChoice('honest');
        this.closeModal();
        this.updateHUD();
      });
      el.querySelector('#btn-tr-keep')?.addEventListener('click', () => {
        this.world.resolveTreasureChoice('keep');
        this.closeModal();
        this.updateHUD();
      });
    }

    // ========================================================================
    // 🛸 불시착 외계인 백패커 & 🌫️ 물안개 산신령 금도끼·은도끼 모달!
    // ========================================================================
    _renderUFOModal(el) {
      const inv = this.world.state.inventory;
      el.innerHTML = `
        <div class="npc-dialog-card">
          <div class="npc-avatar">👽</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>제타 성운에서 온 길 잃은 외계인 백패커</strong>
              <span class="badge-new">UFO 불시착!</span>
            </div>
            <p class="npc-bubble">“삐리리... 은하계 외곽 차박 스팟을 찾다가 항법장치 오류로 지구 강원도에 불시착했다... 지구 밤공기 너무 시렵다... 따뜻한 불이나 지구 캠핑 음식을 조금 나눠줄 수 있나...?”</p>
          </div>
        </div>

        <div class="action-grid" style="margin-top:16px;">
          <button class="btn-action-card" id="btn-ufo-ramen" style="border-color:#38d9a9;background:rgba(56,217,169,0.16);">
            <strong>🍜 뜨끈한 티탄코펠 노지 라면 끓여 대접하기 ${(inv.ramen_pack || 0) > 0 ? `(보유 ${inv.ramen_pack})` : '(모닥불 온기로 대체 가능)'}</strong>
            <span>보답 선물: [반중력 플라즈마 오브 랜턴] + [제타 성운 UFO 텐트 스킨] + [+85P]!</span>
          </button>
          <button class="btn-action-card" id="btn-ufo-smore">
            <strong>🍡 모닥불 골든 마시멜로 스모어 & 장작불 온기 나눠주기</strong>
            <span>보답 선물: [반중력 플라즈마 오브 랜턴] + [제타 성운 UFO 텐트 스킨] + 후레쉬 완충!</span>
          </button>
        </div>
      `;

      el.querySelector('#btn-ufo-ramen')?.addEventListener('click', () => {
        this.world.resolveAlienAction('ramen');
        this.closeModal();
        this.updateHUD();
      });
      el.querySelector('#btn-ufo-smore')?.addEventListener('click', () => {
        this.world.resolveAlienAction('smore');
        this.closeModal();
        this.updateHUD();
      });
    }

    _renderSpiritModal(el) {
      el.innerHTML = `
        <div class="npc-dialog-card">
          <div class="npc-avatar">🌫️</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>물안개 속 백발 산신령</strong>
              <span class="badge-new">전설 이벤트</span>
            </div>
            <p class="npc-bubble">“허허허... 이른 새벽 물안개를 헤치고 노지를 찾은 캠퍼여. 방금 물가에 빠뜨린 도끼가 이 번쩍이는 <strong>금도끼</strong>더냐, 아니면 이 <strong>은도끼</strong>더냐?”</p>
          </div>
        </div>

        <div class="action-grid" style="margin-top:16px;">
          <button class="btn-action-card" id="btn-spirit-honest" style="border-color:#8ce99a;background:rgba(139,201,138,0.16);">
            <strong>🪓 “아닙니다 산신령님, 제 도끼는 손때 묻은 평범한 쇠도끼입니다.”</strong>
            <span>정직한 캠퍼의 대답!</span>
          </button>
          <button class="btn-action-card" id="btn-spirit-greedy">
            <strong>✨ “맞습니다!! 그 번쩍번쩍한 순금 도끼랑 은도끼 둘 다 제 겁니다!!”</strong>
            <span>한탕 욕심 부려보기 (?!)</span>
          </button>
        </div>
      `;

      el.querySelector('#btn-spirit-honest')?.addEventListener('click', () => {
        this.world.resolveSpiritChoice('honest');
        this.closeModal();
        this.updateHUD();
      });
      el.querySelector('#btn-spirit-greedy')?.addEventListener('click', () => {
        this.world.resolveSpiritChoice('greedy');
        this.closeModal();
        this.updateHUD();
      });
    }

    _renderSettingsModal(el) {
      el.innerHTML = `
        <div class="section-box">
          <h4>🎮 조작 방법 & 신규 컨텐츠 가이드</h4>
          <ul class="guide-list">
            <li><strong>모바일 터치</strong>: <strong>왼쪽 절반 화면</strong> 어디든 엄지를 대면 그 자리가 조이스틱 시작점! <strong>오른쪽 절반 화면</strong> 어디든 누르면 액션!</li>
            <li><strong>절경 전망대 & 사진첩</strong>: 각 맵의 <code>📸 전망대</code>에서 실시간 풍경을 감상하고 35mm 필름 사진을 찍어 <code>📖 일지·사진 [6]</code>에 간직하세요!</li>
            <li><strong>RTX 5090 · 금반지 · 돈지갑 & 외계인</strong>: <code>📻 라디오·탐지 [8]</code> 또는 반려견 <strong>초코</strong>와 함께 숨겨진 초희귀 분실물과 심야 UFO 외계인을 만나보세요!</li>
          </ul>
        </div>

        <div class="section-box">
          <h4>🌅 시간대 & 스페셜 컨텐츠 즉시 체험</h4>
          <div class="settings-btn-row">
            <button class="btn-small btn-warm" id="btn-test-vista">🏞️ 절경 전망대 즉시 감상</button>
            <button class="btn-small btn-warm" id="btn-test-rtx">🖥️ RTX 5090 발견 체험</button>
            <button class="btn-small btn-warm" id="btn-test-ring">💍 금반지·돈지갑 발견 체험</button>
            <button class="btn-small btn-warm" id="btn-test-ufo">🛸 심야 외계인 UFO 착륙</button>
            <button class="btn-small" id="btn-test-spirit">🌫️ 물안개 산신령 금도끼</button>
            <button class="btn-small" id="btn-test-dog">🐕 유기견 초코 만남</button>
            <button class="btn-small" id="btn-test-dawn">🌫️ 새벽 물안개(06:00)</button>
            <button class="btn-small" id="btn-test-night">🌑 칠흑 밤(21:30)</button>
            <button class="btn-small" id="btn-test-seoyeon">💛 백패커 한서연 초대</button>
            <button class="btn-small" id="btn-test-boar">🐗 밤 멧돼지 습격</button>
            <button class="btn-small" id="btn-test-bear">🐻 반달가슴곰 대피</button>
            <button class="btn-small" id="btn-go-title">🖼️ 타이틀 화면 보기</button>
          </div>
        </div>

        <div class="section-box">
          <h4>💾 캠핑 세이브 백업 & 불러오기</h4>
          <div class="settings-btn-row">
            <button class="btn-small btn-warm" id="btn-save-now">💾 지금 즉시 저장</button>
            <button class="btn-small" id="btn-export-save">📤 세이브 다운로드 (.json)</button>
            <label class="btn-small file-label">
              📂 세이브 불러오기
              <input type="file" id="input-import-save" accept=".json" style="display:none;" />
            </label>
            <button class="btn-small btn-danger" id="btn-reset-save">🌱 처음부터 새로 시작</button>
          </div>
        </div>
      `;

      el.querySelector('#btn-test-vista')?.addEventListener('click', () => {
        this.closeModal();
        this.world.openScenicVista();
        this.updateHUD();
      });
      el.querySelector('#btn-test-rtx')?.addEventListener('click', () => {
        this.world._spawnTreasureSpot('rtx_5090');
        this.world.treasureSpot.x = this.world.state.player.x + 48;
        this.world.treasureSpot.y = this.world.state.player.y + 10;
        this.world.treasureSpot.uncovered = true;
        this.closeModal();
        this.showToast('🖥️ 바로 옆 수풀에서 방수팩에 싸인 [GeForce RTX 5090 FE]가 발견되었습니다!!');
        this.updateHUD();
      });
      el.querySelector('#btn-test-ring')?.addEventListener('click', () => {
        const pick = Math.random() < 0.5 ? 'gold_ring' : 'lost_wallet';
        this.world._spawnTreasureSpot(pick);
        this.world.treasureSpot.x = this.world.state.player.x + 48;
        this.world.treasureSpot.y = this.world.state.player.y + 10;
        this.world.treasureSpot.uncovered = true;
        this.closeModal();
        this.showToast('✨ 발밑 자갈밭에서 반짝이는 귀중품(금반지/돈지갑)이 발견되었습니다!!');
        this.updateHUD();
      });
      el.querySelector('#btn-test-ufo')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 1.5;
        this.world.spawnUFOEvent();
        this.world.ufoEvent.x = this.world.state.player.x + 115;
        this.world.ufoEvent.y = this.world.state.player.y - 12;
        this.world.ufoEvent.alienX = this.world.state.player.x + 68;
        this.world.ufoEvent.alienY = this.world.state.player.y + 14;
        this.closeModal();
        this.updateHUD();
      });
      el.querySelector('#btn-test-spirit')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 6.0;
        this.world.spawnSpiritEvent();
        this.world.spiritEvent.x = this.world.state.player.x + 68;
        this.world.spiritEvent.y = this.world.state.player.y + 8;
        this.closeModal();
        this.updateHUD();
      });
      el.querySelector('#btn-test-dog')?.addEventListener('click', () => {
        this.closeModal();
        if (this.world.state.family.hasDog) {
          this.showToast('🐕 이미 든든한 반려견 [초코]가 가족으로 함께하고 있습니다!');
        } else {
          this.world.spawnStrayDog(false);
          this.world.strayDogEvent.x = this.world.state.player.x + 56;
          this.world.strayDogEvent.y = this.world.state.player.y + 10;
        }
        this.updateHUD();
      });

      el.querySelector('#btn-test-dawn')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 6.0;
        this.closeModal();
        this.showToast('🌫️ 새벽 06:00이 되었습니다! 남쪽 물가로 내려가 피어오르는 새벽 물안개를 감상해보세요.');
        this.updateHUD();
      });
      el.querySelector('#btn-test-night')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 21.5;
        this.closeModal();
        this.showToast('🌑 밤 21시 30분이 되었습니다! [F] 키로 오라이트 후레쉬를 켜보세요.');
        this.updateHUD();
      });
      el.querySelector('#btn-test-seoyeon')?.addEventListener('click', () => {
        if (this.world.seoyeonEntity) {
          this.openModal('heroine');
        } else {
          this.world.npcVisit = null;
          this.world._spawnNPCCamp(true);
          this.closeModal();
          this.updateHUD();
        }
      });
      el.querySelector('#btn-test-boar')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 22.0;
        this.closeModal();
        this.world.spawnNightThreat('boar');
        this.updateHUD();
      });
      el.querySelector('#btn-test-bear')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 22.5;
        this.closeModal();
        this.world.spawnNightThreat('bear');
        this.updateHUD();
      });
      el.querySelector('#btn-go-title')?.addEventListener('click', () => {
        this.closeModal();
        if (window.NojiTitleScene) window.NojiTitleScene.show();
      });

      el.querySelector('#btn-save-now')?.addEventListener('click', () => {
        this.world.save();
        this.showToast('💾 현재 노지캠핑 상태를 안전하게 저장했습니다.');
      });
      el.querySelector('#btn-export-save')?.addEventListener('click', () => {
        const data = this.world.exportSaveJson();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pinewind_noji_day${this.world.state.day}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
      el.querySelector('#input-import-save')?.addEventListener('change', (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            this.world.importSaveJson(String(reader.result));
            this.closeModal();
            this.updateHUD();
          } catch (err) {
            this.showToast('⚠️ 세이브 파일을 읽지 못했습니다.');
          }
        };
        reader.readAsText(file);
      });
      el.querySelector('#btn-reset-save')?.addEventListener('click', () => {
        if (window.confirm('정말 현재 캠핑 기록을 초기화하고 첫날부터 새로 시작할까요?')) {
          this.world.resetSave();
          this.closeModal();
          this.updateHUD();
        }
      });
    }
  }

  window.NojiUI = new NojiUIController();
})();
