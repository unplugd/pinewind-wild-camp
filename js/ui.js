// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Commercial Mobile UI, Quests, Gacha,
// Unimog Campervan Interior & 5-Chapter Dramatic Romance Controller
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
      this.gearTab = 'place'; // place | shop | skins | vehicles
      this.toastTimer = null;
      this.starAnimFrame = null;
      this.icuAnimFrame = null;
      this.policeAnimFrame = null;
      this.weddingAnimFrame = null;
      this.vistaAnimFrame = null;
      this.interiorAnimFrame = null;
      this.heartAnimFrame = null;
      this.shootingStars = [];
      this.lastNpcReply = '';
      this.lastHeroineReply = '';
      this.lastGachaResults = null;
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
      world.onPoliceStation = (cause) => this.openPoliceStationScene(cause);
      world.onOpenNuisance = () => this.openModal('nuisance');
      world.onWedding = () => this.openWeddingScene();
      world.onOpenVista = () => this.openVistaScene();
      world.onOpenInterior = () => this.openInteriorScene();
      world.onHeartEvent = (chData) => this.openHeartEventScene(chData);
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
      if (window.NojiMultiplayer) {
        window.NojiMultiplayer.onUiRefresh = () => {
          if (this.activeModal === 'multi') {
            this.renderModalContent();
          }
        };
      }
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

      document.getElementById('btn-police-release')?.addEventListener('click', () => {
        this.audio.init();
        this.closePoliceStationScene();
        this.world.releaseFromPoliceStation();
        this.updateHUD();
      });

      document.getElementById('btn-nuisance-scold')?.addEventListener('click', () => {
        this.audio.init();
        const ev = this.world.nuisanceEvent;
        if (!ev || !ev.active) return;
        const p = this.world.state.player;
        const tgt = ev.campers[0] || ev;
        if (this.world.isNearNuisance(p.x, p.y, 175)) {
          this.world.scoldNuisance();
        } else {
          this.world.movePlayerTo(tgt.x - 42, tgt.y + 12, () => {
            this.world.scoldNuisance();
            this.updateHUD();
          });
        }
        this.updateHUD();
      });

      document.getElementById('btn-nuisance-burn')?.addEventListener('click', () => {
        this.audio.init();
        const ev = this.world.nuisanceEvent;
        if (!ev || !ev.active) return;
        const p = this.world.state.player;
        if (Math.hypot(p.x - ev.x, p.y - ev.y) < 185) {
          this.world.burnNuisanceTent();
        } else {
          this.world.movePlayerTo(ev.x - 44, ev.y + 16, () => {
            this.world.burnNuisanceTent();
            this.updateHUD();
          });
        }
        this.updateHUD();
      });

      document.getElementById('btn-nuisance-police')?.addEventListener('click', () => {
        this.audio.init();
        this.world.reportNuisanceToPolice();
        this.updateHUD();
      });

      document.getElementById('btn-wedding-finish')?.addEventListener('click', () => {
        this.audio.init();
        this.closeWeddingScene();
        this.openModal('heroine');
        this.updateHUD();
      });

      document.getElementById('btn-heart-event-close')?.addEventListener('click', () => {
        this.audio.init();
        this.closeHeartEventScene();
        this.openModal('heroine');
        this.updateHUD();
      });

      document.getElementById('btn-interior-espresso')?.addEventListener('click', () => {
        this.audio.init();
        this.world.interiorBrewEspresso();
        this._refreshInteriorTexts();
        this.updateHUD();
      });

      document.getElementById('btn-interior-sleep')?.addEventListener('click', () => {
        this.audio.init();
        this.world.sleepUntilMorning();
        this._refreshInteriorTexts();
        this.updateHUD();
      });

      document.getElementById('btn-open-offroad')?.addEventListener('click', () => {
        this.audio.init();
        window.NojiOffroad?.open();
      });

      document.getElementById('btn-interior-offroad')?.addEventListener('click', () => {
        this.audio.init();
        this.closeInteriorScene();
        window.NojiOffroad?.open();
      });

      document.getElementById('btn-interior-customize')?.addEventListener('click', () => {
        this.audio.init();
        this.gearTab = 'vehicles';
        this.openModal('gear');
      });

      document.getElementById('btn-interior-exit')?.addEventListener('click', () => {
        this.audio.init();
        this.closeInteriorScene();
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

      document.getElementById('btn-rotate-place')?.addEventListener('click', () => {
        this.audio.init();
        this.world.rotatePlacement(1);
        this.updateHUD();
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
    // 시네마틱 1-B: 관할 산악파출소 보호실(유치장) 입감 & 반성문 작성 씬!
    // ========================================================================
    openPoliceStationScene(cause) {
      this.closeModal();
      const overlay = document.getElementById('police-overlay');
      const canvas = document.getElementById('police-canvas');
      const titleEl = document.getElementById('police-charge-title');
      const descEl = document.getElementById('police-charge-desc');
      if (!overlay || !canvas) return;

      overlay.classList.remove('hidden');

      if (cause === 'arson_caught') {
        if (titleEl) titleEl.textContent = '혐의명: 재물손괴 및 산림인접 화기 오남용 현행범 (민폐족 텐트 방화)';
        if (descEl) {
          descEl.textContent = '담당 형사 훈계: "아무리 옆 텐트가 뽕짝 틀고 알박기했다고 사람 있는 남의 텐트에 파이어스틸로 불을 지르시면 철창 신세 집니다!! 다음부턴 112에 신고하세요!"';
        }
      } else if (cause === 'axe_npc') {
        if (titleEl) titleEl.textContent = '혐의명: 과실 폭행 및 특수협박 오인 신고 (이웃 캠퍼 옆 실수로 도끼질)';
        if (descEl) {
          descEl.textContent = '담당 형사 훈계: "선생님, 장작 패시다가 옆 텐트 캠퍼분 코앞에서 도끼를 휘두르셔서 기절초풍하셨잖아요!! 도끼질 전엔 항상 좌우 안전거리를 확인하세요!"';
        }
      } else {
        if (titleEl) titleEl.textContent = '혐의명: 특수폭행 및 특수협박 현행범 (민폐 캠퍼에게 도끼 휘두름)';
        if (descEl) {
          descEl.textContent = '담당 형사 훈계: "선생님, 시비 거는 진상 캠퍼가 얄미운 건 백번 이해합니다만 사람한테 오노 케즈루 도끼를 휘두르시면 어떡합니까!! 합의금이랑 반성문 3장 꽉 채워 쓰세요!"';
        }
      }

      const start = performance.now();
      let lastSiren = 0;

      const renderLoop = (now) => {
        if (!this.world.policeStationState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) window.NojiSprites.drawPoliceStationScene(canvas, cause, elapsed);
        if (elapsed - lastSiren >= 3.2) {
          lastSiren = elapsed;
          this.audio.playSfx('whistle');
        }
        this.policeAnimFrame = requestAnimationFrame(renderLoop);
      };

      this.audio.playSfx('siren');
      this.policeAnimFrame = requestAnimationFrame(renderLoop);
    }

    closePoliceStationScene() {
      if (this.policeAnimFrame) {
        cancelAnimationFrame(this.policeAnimFrame);
        this.policeAnimFrame = null;
      }
      document.getElementById('police-overlay')?.classList.add('hidden');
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
    // 시네마틱 4: 엔드컨텐츠 #3 — 오프로드 캠퍼밴 / 유니모그 실내 원목 차박 컷어웨이 뷰!
    // ========================================================================
    _refreshInteriorTexts() {
      const veh = this.world.getActiveVehicleInfo();
      const mods = this.world.state.interiorModules || {};
      const modCount = Object.keys(mods).length;
      const badgeEl = document.getElementById('interior-badge');
      const titleEl = document.getElementById('interior-title');
      const descEl = document.getElementById('interior-desc');

      if (badgeEl) {
        badgeEl.textContent = `${veh.icon} ${veh.brand} · 실내 원목 차박 캐빈 (커스텀 모듈 ${modCount}/6 시공)`;
      }
      if (titleEl) titleEl.textContent = veh.name;
      if (descEl) {
        const wInfo = window.NojiData.WEATHER_INFO[this.world.state.weather] || window.NojiData.WEATHER_INFO.clear;
        descEl.textContent = `창밖 실시간 기상 [${wInfo.name} · ${this.world.formatTime()}] — 차창 밖 풍경을 바라보며 에스프레소 추출, 원목 침상 숙면, 실내 커스텀을 즐길 수 있습니다.`;
      }
    }

    openInteriorScene() {
      this.closeModal();
      const overlay = document.getElementById('camper-interior-overlay');
      const canvas = document.getElementById('interior-canvas');
      if (!overlay || !canvas) return;

      overlay.classList.remove('hidden');
      this._refreshInteriorTexts();

      if (this.interiorAnimFrame) cancelAnimationFrame(this.interiorAnimFrame);
      const start = performance.now();
      const renderLoop = (now) => {
        if (!this.world.interiorState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) window.NojiSprites.drawCamperInterior(canvas, this.world, elapsed);
        this.interiorAnimFrame = requestAnimationFrame(renderLoop);
      };
      this.interiorAnimFrame = requestAnimationFrame(renderLoop);
    }

    closeInteriorScene() {
      this.world.exitCamperInterior();
      if (this.interiorAnimFrame) {
        cancelAnimationFrame(this.interiorAnimFrame);
        this.interiorAnimFrame = null;
      }
      document.getElementById('camper-interior-overlay')?.classList.add('hidden');
    }

    // ========================================================================
    // 시네마틱 5: 스타듀밸리식 5막 드라마틱 연애 하트 이벤트 컷신 오버레이!
    // ========================================================================
    openHeartEventScene(chData) {
      this.closeModal();
      const overlay = document.getElementById('heart-event-overlay');
      const canvas = document.getElementById('heart-event-canvas');
      if (!overlay || !canvas || !chData) return;

      overlay.classList.remove('hidden');
      const setTxt = (id, t) => {
        const el = document.getElementById(id);
        if (el) el.textContent = t;
      };
      setTxt('heart-event-badge', chData.badge || `제${chData.chapter}막 드라마 이벤트`);
      setTxt('heart-event-title', chData.title);
      setTxt('heart-event-story', chData.story);
      setTxt('heart-event-quote', chData.seoyeonQuote);
      setTxt('heart-event-reward', `🎁 에피소드 보상: ${chData.rewardDesc}`);

      if (this.heartAnimFrame) cancelAnimationFrame(this.heartAnimFrame);
      const start = performance.now();
      const renderLoop = (now) => {
        if (!this.world.heartEventState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) window.NojiSprites.drawHeartEventScene(canvas, chData.chapter, elapsed);
        this.heartAnimFrame = requestAnimationFrame(renderLoop);
      };
      this.heartAnimFrame = requestAnimationFrame(renderLoop);
    }

    closeHeartEventScene() {
      this.world.closeHeartEvent();
      if (this.heartAnimFrame) {
        cancelAnimationFrame(this.heartAnimFrame);
        this.heartAnimFrame = null;
      }
      document.getElementById('heart-event-overlay')?.classList.add('hidden');
    }

    // ========================================================================
    // 상단 HUD & 컨텍스트 업데이트 (듀얼 재화 🪙골드 · 💎보석 반영)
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
      setTxt('hud-gold', `${(s.gold || 0).toLocaleString()} G`);
      setTxt('hud-gems', `${(s.gems || 0).toLocaleString()}`);
      setTxt('hud-harmony', `${s.harmony}`);

      // 서연 5막 드라마 서사 & 가족 미션 상단 배지
      const famBadge = document.getElementById('hud-family-pill');
      if (famBadge) {
        const chStatus = this.world.getNextHeartChapterStatus();
        if (fam.hasChild) {
          famBadge.textContent = fam.childGraduated
            ? '👨‍👩‍👧 명예 노지 가족'
            : `👨‍👩‍👧 하늘이 자연학교 ${fam.childStep}/5`;
        } else if (fam.married) {
          famBadge.textContent = '💍 제5막 부부 캠퍼';
        } else if (chStatus && chStatus.ready) {
          famBadge.textContent = `🎬 서연 제${chStatus.chapter.chapter}막 개방!`;
        } else {
          famBadge.textContent = `💛 서연 제${fam.storyChapter || 0}막 (${Math.round(fam.affection || 0)}%)`;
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

      const mp = window.NojiMultiplayer;
      const mpHudBtn = document.getElementById('btn-multi-hud');
      if (mp && mpHudBtn) {
        const peersCount = mp.getPeerList().length;
        const live = mp.isConnected();
        mpHudBtn.classList.toggle('mp-live', live);
        if (live) {
          mpHudBtn.textContent = `🟢 멀티 (${peersCount + 1}명) [${mp.roomCode}]`;
        } else if (mp.isInRoom()) {
          mpHudBtn.textContent = `🟡 대기 [${mp.roomCode}]`;
        } else {
          mpHudBtn.textContent = '📡 친구멀티 [P]';
        }
      }

      document.getElementById('hud-flow-badge')?.classList.toggle('hidden', !this.world.isCozyFlow());

      const autoBtn = document.getElementById('btn-auto-cozy');
      if (autoBtn) {
        autoBtn.classList.toggle('active-toggle', Boolean(p.autoCozy));
        autoBtn.textContent = p.autoCozy ? '🤖 유유자적 ON' : '🤖 유유자적';
      }

      document.getElementById('placement-banner')?.classList.toggle('hidden', !this.world.placement.active);
      if (this.world.placement.active) {
        const dirEl = document.getElementById('placement-dir-label');
        const gInfo = this.world.getGearInfo(this.world.placement.gearId);
        const gShort = gInfo ? gInfo.name.split('(')[0].trim() : '장비';
        const txt = `📍 [${gShort}] 설치 위치 터치/클릭 · 방향: ${this.world.getRotLabel(this.world.placement.rot)}`;
        if (dirEl && dirEl.textContent !== txt) dirEl.textContent = txt;
      }

      const threatBanner = document.getElementById('threat-banner');
      const threatText = document.getElementById('threat-banner-text');
      const threatBtn = document.getElementById('btn-threat-action');
      const vehShort = this.world.getActiveVehicleInfo().name.split('(')[0].trim();
      if (threatBanner && threatText && threatBtn) {
        const th = this.world.threat;
        if (th && th.active) {
          threatBanner.classList.remove('hidden');
          threatBanner.classList.toggle('bear-alert', th.type === 'bear');
          if (p.inJeep) {
            threatText.textContent = `🔒 [${vehShort}] 안에 안전히 대피 중! 밖의 ${th.type === 'bear' ? '반달가슴곰' : '멧돼지'}이 곧 물러갑니다...`;
            threatBtn.classList.add('hidden');
          } else if (th.type === 'bear') {
            threatText.textContent = `🐻 [비상!! 반달가슴곰 출현!] 도끼 불가! 무조건 내 차량(${vehShort})으로 달려가 탑승하세요!! (체력 ${Math.round(p.hp)}%)`;
            threatBtn.textContent = '🚐 차량으로 즉시 질주!';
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

      const nuisBanner = document.getElementById('nuisance-banner');
      const nuisText = document.getElementById('nuisance-banner-text');
      const nuisBtnGroup = nuisBanner?.querySelector('.nuisance-btn-group');
      const nuisScoldBtn = document.getElementById('btn-nuisance-scold');
      const nuisBurnBtn = document.getElementById('btn-nuisance-burn');
      if (nuisBanner && nuisText) {
        const nev = this.world.nuisanceEvent;
        const pol = this.world.policeEvent;
        if (pol && pol.active && !(this.world.threat && this.world.threat.active)) {
          nuisBanner.classList.remove('hidden');
          nuisBanner.classList.add('police-alert');
          nuisBtnGroup?.classList.add('hidden');
          if (pol.reason === 'arson_investigate') {
            nuisText.textContent = p.inJeep
              ? `🚓 [112 순찰차 현장 수사 중!] [${vehShort}] 안에 숨어 용의선상에서 벗어났습니다!`
              : `🚓 [112 순찰차 접근 중!!] 방화 현장에서 즉시 멀리 도망치거나 차량(${vehShort}) 안으로 숨으세요!!`;
          } else if (pol.reason === 'axe_arrest') {
            nuisText.textContent = '🚔 [112 긴급체포 출동!!] 도끼 폭행·협박 신고로 경찰관이 체포하러 달려오고 있습니다!!';
          } else {
            nuisText.textContent = '🚓 [112 산악순찰대 출동 중!] 잠시 후 경찰관이 도착해 민폐 캠퍼들을 단속합니다...';
          }
        } else if (nev && nev.active && !(this.world.threat && this.world.threat.active)) {
          nuisBanner.classList.remove('hidden');
          nuisBanner.classList.remove('police-alert');
          if (nev.burning) {
            nuisBtnGroup?.classList.add('hidden');
            nuisText.textContent = nev.mode === 'albakgi'
              ? '🔥 흉물스러운 [알박기 유령 텐트]가 활활 불타 사라지고 있습니다!! (속 시원함 MAX!!)'
              : '🔥 민폐족 텐트가 불타오릅니다!! 112 순찰차 도착 전에 현장에서 멀리 도망치세요!!';
          } else {
            nuisBtnGroup?.classList.remove('hidden');
            const prof = window.NojiData.NUISANCE_PROFILES[nev.mode] || window.NojiData.NUISANCE_PROFILES.loud;
            nuisText.textContent = `${prof.badge} ${prof.title}`;
            if (nuisScoldBtn) nuisScoldBtn.textContent = nev.mode === 'albakgi' ? '🧹 합법 철거' : '😤 혼내주기';
            if (nuisBurnBtn) nuisBurnBtn.textContent = '🔥 불지르기 [B]';
          }
        } else {
          nuisBanner.classList.add('hidden');
        }
      }

      this._updateContextPrompt();
    }

    _updateContextPrompt() {
      const btn = document.getElementById('btn-interact');
      if (!btn) return;
      const w = this.world;
      const p = w.state.player;
      const veh = w.getActiveVehicleInfo();
      const vehShort = veh.name.split('(')[0].trim();
      const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

      let label = '🌿 주변 살피기 [Space]';

      if (p.inJeep) {
        label = `${veh.icon} ${vehShort}에서 내리기 [Space]`;
      } else if (w.threat && w.jeep && d(p, w.jeep) < 140) {
        label = `🔒 ${vehShort} 문 잠그고 긴급 대피!! [Space]`;
      } else if (w.threat && w.threat.active && d(p, w.threat) < 165) {
        label = w.threat.type === 'bear' ? `⚠️ 곰은 도끼 불가! ${vehShort}로 뛰세요!` : '🪓 도끼로 멧돼지 공격! [Space]';
      } else if (w.fishing.active) {
        label = w.fishing.phase === 'bite' ? '🎯 황금 구간 맞춰 챔질!! [Space]' : '🎣 낚싯대 거두기 [Space]';
      } else if (w.nuisanceEvent && w.nuisanceEvent.active && !w.nuisanceEvent.burning && w.isNearNuisance(p.x, p.y, 145)) {
        label = w.nuisanceEvent.mode === 'albakgi'
          ? '🔥 불법 알박기 텐트 불태우기·철거 [Space]'
          : '😤 민폐족 혼내주기·불지르기 [Space]';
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
        label = veh.hasInterior
          ? `${veh.icon} ${vehShort} 실내 차박 라운지 입장 [Space]`
          : '🚙 지프 탑승 & 후레쉬 충전 [Space]';
      } else if (w.seoyeonEntity && d(p, w.seoyeonEntity) < 105) {
        label = w.state.family.married ? '💕 아내 서연 & 가족 미션 보기 [Space]' : '💛 한서연 5막 인연 & 선물하기 [Space]';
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
      if (this.world.interiorState.active) {
        this._refreshInteriorTexts();
      }
    }

    renderModalContent() {
      const titleEl = document.getElementById('modal-title');
      const bodyEl = document.getElementById('modal-body');
      if (!titleEl || !bodyEl || !this.activeModal) return;

      switch (this.activeModal) {
        case 'bag':
          titleEl.textContent = '🎒 캠핑 배낭 · 부시크래프트 · 납품';
          this._renderBagModal(bodyEl);
          break;
        case 'cook':
          titleEl.textContent = '🍳 노지 미식 요리 · 드립커피 · 산장 납품';
          this._renderCookModal(bodyEl);
          break;
        case 'gear':
          titleEl.textContent = '⛺ 매니악 기어 · 스킨 · 유니모그/캠퍼밴 차고';
          this._renderGearModal(bodyEl);
          break;
        case 'quests':
          titleEl.textContent = '📋 캠퍼 의뢰 게시판 & 산장 직거래 정산소';
          this._renderQuestsModal(bodyEl);
          break;
        case 'store':
          titleEl.textContent = '🎲 개라지 브랜드 추첨 드랍 & 프리미엄 스토어';
          this._renderStoreModal(bodyEl);
          break;
        case 'map':
          titleEl.textContent = '🗺️ 전국 6대 아이소메트릭 노지 지도';
          this._renderMapModal(bodyEl);
          break;
        case 'heroine':
          titleEl.textContent = this.world.state.family.married
            ? '👨‍👩‍👧 아내 한서연 & 아이 하늘이 가족 캠핑'
            : '💕 한서연 5막 드라마틱 연애 · 프러포즈 서사';
          this._renderHeroineModal(bodyEl);
          break;
        case 'compendium':
          titleEl.textContent = '📖 야영 일지 · 필름 사진첩 · 자연 도감';
          this._renderCompendiumModal(bodyEl);
          break;
        case 'radio':
          titleEl.textContent = '📻 단파 라디오 · 통기타 · 금속탐지 · 별자리';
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
        case 'nuisance':
          titleEl.textContent = '💢 불법 알박기 & 민폐 캠퍼 참교육 대응';
          this._renderNuisanceModal(bodyEl);
          break;
        case 'multi':
          titleEl.textContent = '📡 친구와 실시간 P2P 멀티플레이 (박지 동반캠핑 & 3km 오프로드)';
          this._renderMultiModal(bodyEl);
          break;
        case 'settings':
          titleEl.textContent = '⚙️ 캠핑 설정 · 출시 밸런스 QA 체험 · 세이브';
          this._renderSettingsModal(bodyEl);
          break;
        default:
          break;
      }
    }

    // ========================================================================
    // 상용화 모달 A: 📋 캠퍼 의뢰 게시판 & 산장 직거래 납품 정산소
    // ========================================================================
    _renderQuestsModal(el) {
      const s = this.world.state;
      this.world._ensureActiveQuests();
      const quests = s.quests || [];
      const clubMult = s.clubPassActive ? 1.35 : 1.0;
      const royalMult = s.royalPassActive ? 2 : 1;

      const sellableEntries = Object.entries(s.inventory || {}).filter(([id, cnt]) => {
        const info = window.NojiData.ITEMS[id];
        return cnt > 0 && info && info.sellPrice && id !== 'proposal_ring_box';
      });

      const totalFishGold = Object.entries(s.inventory || {}).reduce((acc, [id, cnt]) => {
        const info = window.NojiData.ITEMS[id];
        if (info && info.category === 'fish' && cnt > 0) return acc + info.sellPrice * cnt;
        return acc;
      }, 0);

      el.innerHTML = `
        <p class="helper-note">
          📋 무의미한 단순 줍줍 대신 <strong>캠핑 의뢰 달성</strong>과 <strong>낚시·미식 요리 납품</strong>으로 캠핑 골드(🪙)와 보석(💎)을 모아 매니악 개라지 기어와 꿈의 <strong>유니모그 캠퍼밴</strong>을 장만하세요!
          ${s.clubPassActive ? '<br/><strong style="color:#8ce99a;">🌲 [오지 클럽 패스 활성 중] 모든 의뢰 골드 보상 +35% 보너스 적용!</strong>' : ''}
        </p>

        <h4 class="sub-heading" style="margin-top:4px;">📌 진행 중인 캠퍼 의뢰 (완료 누적 ${s.questsCompletedCount || 0}건)</h4>
        <div class="card-list">
          ${quests.map((q) => {
            const done = q.progress >= q.goal;
            const gReward = Math.round(q.gold * clubMult);
            const gemReward = Math.round(q.gems * royalMult);
            const pct = Math.min(100, Math.round((q.progress / q.goal) * 100));
            return `
              <div class="card-item ${done ? 'ready' : ''}">
                <div class="card-icon">${done ? '✅' : '📋'}</div>
                <div class="card-main">
                  <div class="card-title">
                    ${escHtml(q.title)}
                    <span class="badge-new">🪙 +${gReward}G · 💎 +${gemReward}</span>
                  </div>
                  <div class="card-desc">${escHtml(q.desc)} (${q.progress} / ${q.goal})</div>
                  <div class="quest-prog-track"><div class="quest-prog-fill" style="width:${pct}%"></div></div>
                </div>
                <button class="btn-small ${done ? 'btn-warm' : 'btn-disabled'}" data-claim-quest="${q.uid}" ${done ? '' : 'disabled'}>
                  ${done ? '🪙 보상 수령' : '진행 중'}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="section-box" style="margin-top:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <h4 style="margin:0;">🐟 산장 신선 어종 & 채집물 직거래 정산소</h4>
            <button class="btn-small ${totalFishGold > 0 ? 'btn-warm' : 'btn-disabled'}" id="btn-sell-all-fish" ${totalFishGold > 0 ? '' : 'disabled'}>
              🐟 어종 일괄 납품 (+${totalFishGold.toLocaleString()}G)
            </button>
          </div>
          <div class="pantry-grid">
            ${sellableEntries.map(([id, cnt]) => {
              const info = window.NojiData.ITEMS[id];
              return `
                <div class="pantry-card">
                  <span>${info.icon} <strong>${escHtml(info.name)}</strong> <span class="badge-qty">x${cnt}</span></span>
                  <button class="btn-small" data-sell-item="${id}">납품 (+${info.sellPrice}G)</button>
                </div>
              `;
            }).join('') || '<p class="empty-hint" style="grid-column:1/-1;">현재 배낭에 납품 가능한 어종·재료가 없습니다.</p>'}
          </div>
        </div>
      `;

      el.querySelectorAll('[data-claim-quest]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const quid = btn.getAttribute('data-claim-quest');
          if (this.world.claimQuestReward(quid)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });

      el.querySelector('#btn-sell-all-fish')?.addEventListener('click', () => {
        if (this.world.sellAllFish() > 0) {
          this.renderModalContent();
          this.updateHUD();
        }
      });

      el.querySelectorAll('[data-sell-item]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const iid = btn.getAttribute('data-sell-item');
          if (this.world.sellItem(iid, 1)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });
    }

    // ========================================================================
    // 상용화 모달 B: 🎲 개라지 브랜드 리미티드 추첨(Gacha) & 프리미엄 스토어
    // ========================================================================
    _renderStoreModal(el) {
      const s = this.world.state;
      const pityLeft = Math.max(1, 30 - (s.gachaPity || 0));
      const droneCd = Math.ceil(this.world.timers.adDroneCooldown || 0);

      const gachaCardsHtml = this.lastGachaResults
        ? `
          <div class="section-box" style="border-color:rgba(255,212,59,0.45);">
            <h4>🎉 최근 개라지 브랜드 추첨 결과!</h4>
            <div class="gacha-results-grid">
              ${this.lastGachaResults.map((r) => `
                <div class="gacha-card rarity-${r.rarity}">
                  <div style="font-weight:800;margin-bottom:4px;">[${r.rarity}]</div>
                  <div style="font-weight:700;color:#fff4dc;">${escHtml(r.name)}</div>
                  <div style="margin-top:4px;font-size:11px;color:#ffd8a8;">
                    ${r.isNew ? '✨ 신규 컬렉션 획득!' : (r.refundGold > 0 ? `🪙 페이백 +${r.refundGold}G` : '📦 추가 보유 +1')}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `
        : '';

      el.innerHTML = `
        <div class="section-box" style="background:linear-gradient(135deg, rgba(35,28,20,0.92), rgba(20,26,34,0.92)); border-color:rgba(219,163,73,0.45);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h4 style="margin:0;">🎲 일본·글로벌 개라지 브랜드 리미티드 추첨 드랍</h4>
            <span class="badge-new">💎 보유 보석: ${(s.gems || 0).toLocaleString()}개 · SSR 확정까지 ${pityLeft}회</span>
          </div>
          <p class="helper-note" style="margin-bottom:10px;">
            현실에서도 추첨(Lottery)에 당첨되어야 구매할 수 있는 <strong>힐레베르그 아틀라스 밀스펙(SSR) · 제타 홀로그램 스킨(SSR) · NEIGHBORHOOD 블랙카모 · 사바티컬 모닝글로리 · 산조쿠 마운콜 · 이와타덴키 · H&amp;O · 오노 케즈루</strong> 한정판 라인업! (중복 시 +650G 즉시 환급)
          </p>
          <div class="action-grid">
            <button class="btn-action-card" id="btn-gacha-1" style="border-color:#74c0fc;">
              <strong>🎲 1회 리미티드 추첨 응모 (💎 100)</strong>
              <span>운명의 단일 추첨! (SSR 확률 8% · 천장 카운트 +1)</span>
            </button>
            <button class="btn-action-card" id="btn-gacha-10" style="border-color:#ffd43b;background:rgba(219,163,73,0.18);">
              <strong>🔥 10회 연속 추첨 응모 (💎 900 · 10% 할인!)</strong>
              <span>최소 [SR 등급 개라지 명품] 1개 이상 100% 확정 보장!</span>
            </button>
          </div>
        </div>

        ${gachaCardsHtml}

        <h4 class="sub-heading">🛍️ 솔바람 멤버십 패스 & 보급 패키지 (프리뷰 스토어 체험 가능)</h4>
        <div class="card-list">
          ${(window.NojiData.STORE_PACKAGES || []).map((pkg) => {
            const isAd = pkg.type === 'ad';
            const boughtPass = (pkg.id === 'club_pass_monthly' && s.clubPassActive) ||
              (pkg.id === 'season_royal_pass' && s.royalPassActive) ||
              (pkg.id === 'starter_garage_pack' && s.starterPackBought);
            const disabled = boughtPass || (isAd && droneCd > 0);
            const btnLabel = boughtPass
              ? '활성화됨'
              : (isAd ? (droneCd > 0 ? `쿨타임 ${droneCd}초` : '📺 무료 호출') : `${pkg.priceLabel}`);
            return `
              <div class="card-item ${boughtPass ? 'ready' : ''}">
                <div class="card-icon">${isAd ? '🚁' : (pkg.type === 'pass' ? '🌲' : (pkg.type === 'season' ? '👑' : '💎'))}</div>
                <div class="card-main">
                  <div class="card-title">
                    ${escHtml(pkg.name)}
                    ${boughtPass ? '<span class="badge-new">적용 중!</span>' : ''}
                  </div>
                  <div class="card-desc">${escHtml(pkg.desc)}</div>
                </div>
                <button class="btn-small ${disabled ? 'btn-disabled' : 'btn-warm'}" data-buy-pkg="${pkg.id}" ${disabled ? 'disabled' : ''}>
                  ${escHtml(btnLabel)}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;

      el.querySelector('#btn-gacha-1')?.addEventListener('click', () => {
        const res = this.world.rollGarageDrop(1);
        if (res) {
          this.lastGachaResults = res;
          this.renderModalContent();
          this.updateHUD();
        }
      });

      el.querySelector('#btn-gacha-10')?.addEventListener('click', () => {
        const res = this.world.rollGarageDrop(10);
        if (res) {
          this.lastGachaResults = res;
          this.renderModalContent();
          this.updateHUD();
        }
      });

      el.querySelectorAll('[data-buy-pkg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.getAttribute('data-buy-pkg');
          if (this.world.purchaseStorePackage(pid)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });
    }

    // ========================================================================
    // 히로인 한서연 스타듀밸리식 5막 드라마틱 연애 · 반지함 조각 · 스몰웨딩 · 가족 모달!
    // ========================================================================
    _renderHeroineModal(el) {
      const s = this.world.state;
      const fam = s.family;
      const hData = window.NojiData.HEROINE;
      const aff = Math.round(fam.affection || 0);
      const present = this.world.isSeoyeonPresent();
      const chStatus = this.world.getNextHeartChapterStatus();
      const cap = this.world._getAffectionCapForChapter();

      let curStage = hData.stages[0];
      hData.stages.forEach((st) => {
        if (aff >= st.min) curStage = st;
      });
      if (fam.married) curStage = hData.stages[hData.stages.length - 1];

      const defaultMsg = fam.hasChild
        ? '“여보, 오늘 하늘이한테 파이어스틸 쓰는 법이랑 별자리 찾는 법도 하나씩 알려주자 💕”'
        : (fam.married
          ? '“수많은 계절을 지나 당신과 부부가 되어 캠핑하고 있다니 꿈만 같아요! 이제 우리 아이 하늘이와도 함께 떠나볼까요?”'
          : (present
            ? curStage.desc
            : '현재 서연님은 다른 능선을 촬영 중입니다. 아래 무전기로 박지 근처에 초대해 오늘의 대화와 선물을 나눠보세요!'));

      const bubbleText = this.lastHeroineReply || defaultMsg;

      // 다음 드라마틱 챕터 배너
      let chapterGateHtml = '';
      if (!fam.married && chStatus) {
        const ch = chStatus.chapter;
        chapterGateHtml = `
          <div class="section-box" style="margin-top:14px; border-color:${chStatus.ready ? '#ffd43b' : 'rgba(255,255,255,0.14)'}; background:${chStatus.ready ? 'rgba(219,163,73,0.16)' : 'rgba(255,255,255,0.03)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <h4 style="margin:0 0 4px;">🎬 ${escHtml(ch.title)}</h4>
                <div class="card-desc">
                  ${chStatus.ready
                    ? '✨ 모든 서사 조건이 충족되었습니다! 지금 바로 극적인 스토리 컷신을 감상하세요!'
                    : `🔒 해금 조건: ${escHtml(chStatus.missing.join(' · '))}`}
                </div>
              </div>
              <button class="btn-small ${chStatus.ready ? 'btn-warm' : 'btn-disabled'}" id="btn-trigger-chapter" ${chStatus.ready ? '' : 'disabled'}>
                ${chStatus.ready ? `🎬 제${ch.chapter}막 컷신 보기!` : '조건 진행 중'}
              </button>
            </div>
          </div>
        `;
      }

      // 오늘의 선물 건네기 UI (취향 선물 하이라이트)
      const giftCandidates = ['coffee_bean', 'coffee_herb', 'neungi_mushroom', 'marshmallow', 'wild_berry', 'shiitake'];
      const giftedToday = fam.lastGiftDay === s.day;
      const giftBoxHtml = (!fam.married && present)
        ? `
          <div class="section-box" style="margin-top:12px;">
            <h4>🎁 서연님에게 오늘의 캠핑 선물 건네기 ${giftedToday ? '<span class="badge-qty">오늘 선물 완료 (숙면 후 초기화)</span>' : '<span class="badge-new">1일 1회 · 취향 저격 시 +11%!</span>'}</h4>
            <div class="settings-btn-row">
              ${giftCandidates.map((gid) => {
                const info = window.NojiData.ITEMS[gid];
                const cnt = s.inventory[gid] || 0;
                const isFav = (hData.favoriteGifts || []).includes(gid);
                const ok = cnt > 0 && !giftedToday;
                return `
                  <button class="btn-small ${ok ? (isFav ? 'btn-warm' : '') : 'btn-disabled'}" data-gift-heroine="${gid}" ${ok ? '' : 'disabled'}>
                    ${info.icon} ${escHtml(info.name)} (보유 ${cnt})${isFav ? ' 💖선호' : ''}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `
        : '';

      // 제4막 프러포즈용 수제 자작나무 반지함 조각 카드
      const ringCraftHtml = (!fam.married && (fam.storyChapter || 0) >= 2 && !fam.ringCrafted)
        ? `
          <div class="section-box" style="margin-top:12px;border-color:rgba(255,212,59,0.35);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <h4 style="margin:0 0 4px;">💍 [프러포즈 준비] 자작나무 수제 각인 반지함 조각하기</h4>
                <div class="card-desc">
                  필요 재료: 🗡️헬레 테마가미 나이프(${s.ownedGear.bush_knife ? '보유' : '미보유'}) · 🪵자작나무 원목 ${s.inventory.birch_log || 0}/2 · ${s.treasuresFound.gold_ring ? '💍24K 순금반지 보유!' : `🪙세공금 800G (보유 ${s.gold}G)`}
                </div>
              </div>
              <button class="btn-small btn-warm" id="btn-craft-ring">💍 반지함 깎기</button>
            </div>
          </div>
        `
        : '';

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
                    <div class="card-desc">${escHtml(cm.desc)} (보상: +${cm.goldReward}G)</div>
                    ${done ? `<div class="card-sub" style="margin-top:4px;">${escHtml(cm.kidDialogue)}</div>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else {
        missionHtml = `
          <h4 class="sub-heading">💕 서연과 함께하는 노지 커플 미션 (제2막 컷신 달성 시 전국 노지 동행!)</h4>
          <div class="card-list">
            ${hData.coupleMissions.map((m) => {
              const done = Boolean(fam.coupleMissionsDone[m.id]);
              return `
                <div class="card-item ${done ? 'ready' : ''}">
                  <div class="card-icon">${done ? '💖' : '💌'}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(m.title)}
                      ${done ? '<span class="badge-qty">추억 완성!</span>' : `<span class="badge-new">호감도 +${m.affectionReward}% · +${m.goldReward}G</span>`}
                    </div>
                    <div class="card-desc">${escHtml(m.desc)}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }

      const talkedToday = fam.lastTalkDay === s.day && !fam.married;
      const dinedToday = fam.lastDineDay === s.day;

      el.innerHTML = `
        <div class="npc-dialog-card">
          <div class="npc-avatar">${fam.hasChild ? '👨‍👩‍👧' : (fam.married ? '💍' : '📷')}</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>한서연</strong>
              <span class="badge-new">${escHtml(fam.married ? hData.marriedTitle : curStage.label)}</span>
              <span class="badge-qty">호감도 ${aff}%${!fam.married && cap < 100 ? ` (현재 막 상한 ${cap}%)` : ''}</span>
            </div>
            <div class="affection-bar-wrap">
              <div class="affection-bar-fill" style="width:${aff}%"></div>
            </div>
            <p class="npc-bubble">${escHtml(bubbleText)}</p>
          </div>
        </div>

        ${chapterGateHtml}

        <div class="action-grid" style="margin-top:14px;">
          ${present ? `
            <button class="btn-action-card" id="btn-heroine-talk">
              <strong>💬 오늘의 깊은 캠핑 대화 ${talkedToday ? '(오늘 완료)' : '(1일 1회 · +7%)'}</strong>
              <span>모닥불 앞에서 진솔한 삶의 이야기 나누기</span>
            </button>
            <button class="btn-action-card" id="btn-heroine-dine">
              <strong>☕ 시에라컵 티타임 나누기 ${dinedToday ? '(오늘 완료)' : '(1일 1회 · +6%)'}</strong>
              <span>온기·포만감·평온 회복 & 다정한 교감</span>
            </button>
          ` : `
            <button class="btn-action-card" id="btn-heroine-call">
              <strong>📻 캠핑 무전기로 서연님에게 박지 위치 알리기</strong>
              <span>근처 능선을 지나던 서연님이 반갑게 숲가로 찾아옵니다!</span>
            </button>
          `}

          ${(fam.storyChapter || 0) >= 4 && aff >= 100 && !fam.married ? `
            <button class="btn-action-card" id="btn-heroine-wedding" style="border-color:#ffd43b;background:rgba(232,176,84,0.24);">
              <strong>💍 [제5막 피날레] 자작나무 숲 별빛 스몰웨딩 올리기!!</strong>
              <span>4막의 서사를 모두 거쳐 평생의 부부가 되고 [노르디스크 벨텐트 + 나탈디자인 스킨 + 1,200G] 받기!</span>
            </button>
          ` : ''}

          ${fam.married && !fam.hasChild ? `
            <button class="btn-action-card" id="btn-heroine-child" style="border-color:#8ce99a;background:rgba(139,201,138,0.20);">
              <strong>👶 아이 [하늘이]와 첫 가족 노지캠핑 시작하기!</strong>
              <span>귀여운 아이 하늘이가 박지에 합류하며 5단계 자연학교 캠핑 교육 미션이 열립니다!</span>
            </button>
          ` : ''}
        </div>

        ${giftBoxHtml}
        ${ringCraftHtml}
        ${missionHtml}
      `;

      el.querySelector('#btn-trigger-chapter')?.addEventListener('click', () => {
        this.world.triggerNextHeartChapter();
        this.updateHUD();
      });

      el.querySelector('#btn-craft-ring')?.addEventListener('click', () => {
        if (this.world.craftProposalRingBox()) {
          this.renderModalContent();
          this.updateHUD();
        }
      });

      el.querySelectorAll('[data-gift-heroine]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const iid = btn.getAttribute('data-gift-heroine');
          const res = this.world.giveHeroineGift(iid);
          if (res) this.lastHeroineReply = res;
          this.renderModalContent();
          this.updateHUD();
        });
      });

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
            <span>개라지 기어 정보와 캠핑 팁 듣기 ${visit.talked ? '(대화 완료)' : '(+35G)'}</span>
          </button>
          <button class="btn-action-card" id="btn-npc-eat" ${visit.ateTogether ? 'disabled style="opacity:0.5"' : ''}>
            <strong>🍲 [${escHtml(info.foodName)}] 같이 먹기</strong>
            <span>${visit.ateTogether ? '함께 든든히 나눠 먹었습니다' : '포만감 +42 · 온기 +24 · +65G & 답례 선물!'}</span>
          </button>
          <button class="btn-action-card" id="btn-npc-drink" ${visit.drankTogether ? 'disabled style="opacity:0.5"' : ''}>
            <strong>🍻 [${escHtml(info.drinkName)}] 같이 마시기</strong>
            <span>${visit.drankTogether ? '따뜻하게 잔을 나누었습니다' : '온기 +36 · 체력 100% 회복 · +75G!'}</span>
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
      const og = this.world.state.ownedGear;
      const splitYield = og.golden_axe ? 8 : (og.hultafors_axe ? 6 : 4);
      const bat = Math.round(this.world.state.player.flashlightBattery ?? 100);
      const firepits = this.world.getPlacedGearList().filter((g) => this.world.getGearInfo(g.gearId)?.category === 'fire');
      const primaryFire = firepits[0];

      const itemsHtml = Object.entries(inv)
        .filter(([, cnt]) => cnt > 0)
        .map(([id, cnt]) => {
          const info = window.NojiData.ITEMS[id];
          if (!info) return '';
          const canBurn = (info.category === 'fuel' || info.category === 'tinder') && primaryFire;
          const canSell = Boolean(info.sellPrice && id !== 'proposal_ring_box');
          return `
            <div class="card-item">
              <div class="card-icon">${info.icon}</div>
              <div class="card-main">
                <div class="card-title">${escHtml(info.name)} <span class="badge-qty">x${cnt}</span></div>
                <div class="card-desc">${escHtml(info.desc)}</div>
              </div>
              <div class="btn-dual-stack">
                ${canBurn ? `<button class="btn-small btn-warm" data-burn="${id}">🔥 화로 투입</button>` : ''}
                ${canSell ? `<button class="btn-small" data-bag-sell="${id}">🪙 +${info.sellPrice}G 납품</button>` : ''}
              </div>
            </div>
          `;
        })
        .join('');

      el.innerHTML = `
        <div class="section-box">
          <h4>🪓 부시크래프트 작업대 & 야영 관리</h4>
          <div class="action-grid">
            <button class="btn-action-card" id="act-split-oak">
              <strong>🪓 참나무 장작 패기</strong>
              <span>참나무 원목 1 → 장작 ${splitYield}개 (보유: ${inv.oak_log || 0})</span>
            </button>
            <button class="btn-action-card" id="act-split-birch">
              <strong>✨ 자작나무 장작 패기</strong>
              <span>자작나무 원목 1 → 황금불꽃 장작 ${splitYield}개 (보유: ${inv.birch_log || 0})</span>
            </button>
            <button class="btn-action-card" id="act-featherstick">
              <strong>🪶 헬레 나이프 페더스틱 깎기</strong>
              <span>착화제 제작 ${og.bush_knife ? '(사용 가능)' : '(기어샵 헬레 나이프 필요)'}</span>
            </button>
            <button class="btn-action-card" id="act-charge-battery">
              <strong>🔋 전술 라이트 배터리 교체 (${bat}%)</strong>
              <span>21700 충전지 사용 (보유: ${inv.battery_pack || 0} · 차량 무료 완충)</span>
            </button>
            <button class="btn-action-card" id="act-clean-all">
              <strong>🌱 박지 주변 클린 정리 (LNT)</strong>
              <span>남은 재·흔적 정리 (${this.world.cleanNodes.length}곳) · 골드 & 자연친화도 획득</span>
            </button>
            <button class="btn-action-card" id="act-sleep-morning">
              <strong>🌅 숙면하기 (다음 날 새벽 물안개 맞이)</strong>
              <span>다음 날(${this.world.state.day + 1}일차) 05:48 기상 · 서연 일일 대화/선물 초기화!</span>
            </button>
          </div>
        </div>
        <h4 class="sub-heading">🎒 배낭 속 보유 물품</h4>
        <div class="card-list">
          ${itemsHtml || '<p class="empty-hint">배낭이 비어 있습니다. 숲과 강변을 거닐며 재료를 얻거나 낚시를 즐겨보세요!</p>'}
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
        if (this.world.sleepUntilMorning()) {
          this.closeModal();
          this.updateHUD();
        }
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

      el.querySelectorAll('[data-bag-sell]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const iid = btn.getAttribute('data-bag-sell');
          if (this.world.sellItem(iid, 1)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });
    }

    _renderCookModal(el) {
      const hasFire = this.world.hasLitFire();
      const inv = this.world.state.inventory;
      const gold = this.world.state.gold || 0;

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
            ? '🔥 산조쿠·피코그릴 화로(또는 캠퍼밴 갤리)에 불꽃이 살아있어 미식 요리와 테이크아웃 납품 조리가 가능합니다!'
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
                    ${cookedCnt === 0 ? '<span class="badge-new">첫 완성 +110G · +8💎!</span>' : `<span class="badge-qty">${cookedCnt}회 조리</span>`}
                  </div>
                  <div class="card-sub">${escHtml(formatIng(r))}</div>
                  <div class="card-desc">${escHtml(r.desc)}</div>
                </div>
                <div class="btn-dual-stack">
                  <button class="btn-small ${ok ? 'btn-warm' : 'btn-disabled'}" data-cook="${r.id}" ${ok ? '' : 'disabled'}>
                    ${ok ? '🍳 직접 식사' : '재료/불 필요'}
                  </button>
                  <button class="btn-small ${ok ? '' : 'btn-disabled'}" data-deliver="${r.id}" ${ok ? '' : 'disabled'}>
                    📦 납품 (+${r.sellBonus}G)
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <h4 class="sub-heading">🧊 YETI 툰드라 쿨러 식재료 & 배터리 보급 (보유 골드: 🪙 ${gold.toLocaleString()}G)</h4>
        <div class="pantry-grid">
          ${pantryItems.map((item) => `
            <div class="pantry-card">
              <div>${item.icon} <strong>${escHtml(item.name)}</strong> <span class="badge-qty">보유 ${inv[item.id] || 0}</span></div>
              <button class="btn-small" data-buy-pantry="${item.id}">+2개 (${item.price}G)</button>
            </div>
          `).join('')}
        </div>
      `;

      el.querySelectorAll('[data-cook]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = btn.getAttribute('data-cook');
          if (this.world.cookRecipe(rid, false)) {
            this.renderModalContent();
            this.updateHUD();
          }
        });
      });

      el.querySelectorAll('[data-deliver]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = btn.getAttribute('data-deliver');
          if (this.world.cookRecipe(rid, true)) {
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
    // 명품·개라지 기어 배치 · 기어샵 · 텐트스킨 · 엔드컨텐츠 드림카(유니모그) 차고 (4탭!)
    // ========================================================================
    _renderGearModal(el) {
      const s = this.world.state;
      const placedList = this.world.getPlacedGearList();

      el.innerHTML = `
        <div class="tabs-row">
          <button class="tab-btn ${this.gearTab === 'place' ? 'active' : ''}" data-gtab="place">🏕️ 사이트 배치</button>
          <button class="tab-btn ${this.gearTab === 'shop' ? 'active' : ''}" data-gtab="shop">🛒 명품·개라지샵 (${(s.gold || 0).toLocaleString()}G)</button>
          <button class="tab-btn ${this.gearTab === 'skins' ? 'active' : ''}" data-gtab="skins">🎨 매니악 스킨</button>
          <button class="tab-btn ${this.gearTab === 'vehicles' ? 'active' : ''}" data-gtab="vehicles">🚛 드림카·유니모그 차고</button>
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
          <p class="helper-note">💡 디아블로식 <strong>2:1 아이소메트릭 그리드</strong> 위에 제인아츠, 사바티컬, 산조쿠마운틴, 이와타덴키, Zpacks, 힐레베르그 등 실존 하이엔드 장비를 자유롭게 배치하세요!</p>
          <div class="card-list">
            ${ownedPlaceables.map((g) => {
              const owned = s.ownedGear[g.id] || 0;
              const placed = this.world.getPlacedCount(g.id);
              const avail = owned - placed;
              return `
                <div class="card-item">
                  <div class="card-icon">${g.icon}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${g.brand ? `<span class="badge-new">${escHtml(g.brand)}</span> ` : ''}
                      ${escHtml(g.name)}
                      <span class="badge-qty">여분 ${avail} / 보유 ${owned}</span>
                    </div>
                    <div class="card-desc">${escHtml(g.desc)}</div>
                  </div>
                  <button class="btn-small ${avail > 0 ? 'btn-warm' : 'btn-disabled'}" data-start-place="${g.id}" ${avail > 0 ? '' : 'disabled'}>
                    📍 피칭하기
                  </button>
                </div>
              `;
            }).join('')}
          </div>

          <h4 class="sub-heading">📦 현재 노지에 설치된 장비 (${placedList.length}개 · 상·하·좌·우 4방향 회전 가능!)</h4>
          <div class="pantry-grid">
            ${placedList.map((pg) => {
              const info = this.world.getGearInfo(pg.gearId);
              const rotTxt = this.world.getRotLabel(pg.rot || 0);
              return `
                <div class="pantry-card">
                  <span>${info?.icon || '⛺'} <strong>${escHtml(info?.name.split('(')[0].trim() || pg.gearId)}</strong> <span class="badge-qty">${escHtml(rotTxt)}</span></span>
                  <div style="display:flex;gap:6px;">
                    <button class="btn-small btn-warm" data-rotate-gear="${pg.uid}" title="상·하·좌·우 방향 회전 (단축키 R)">🔄 회전</button>
                    <button class="btn-small" data-remove-gear="${pg.uid}">회수</button>
                  </div>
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

        content.querySelectorAll('[data-rotate-gear]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const uid = btn.getAttribute('data-rotate-gear');
            if (this.world.rotatePlacedGear(uid)) {
              this.renderModalContent();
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
          <p class="helper-note">🏷️ 스웨덴·덴마크·미국 UL 명품부터 일본 나가노·산조 발 매니악 개라지 브랜드(ZANE ARTS, SABBATICAL, Sanzoku Mountain, iwatadenki, 38explore, neru design works, H&amp;O)까지 총망라했습니다!</p>
          <div class="card-list">
            ${window.NojiData.GEAR.filter((g) => g.price > 0).map((g) => {
              const owned = s.ownedGear[g.id] || 0;
              const maxedTool = !g.placeable && owned >= 1;
              const canGold = (s.gold || 0) >= g.price && !maxedTool;
              const canGem = Boolean(g.gemPrice && (s.gems || 0) >= g.gemPrice && !maxedTool);
              return `
                <div class="card-item">
                  <div class="card-icon">${g.icon}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${g.brand ? `<span class="badge-new">${escHtml(g.brand)}</span> ` : ''}
                      ${escHtml(g.name)}
                      ${owned > 0 ? `<span class="badge-qty">보유 ${owned}</span>` : ''}
                    </div>
                    <div class="card-desc">${escHtml(g.desc)}</div>
                  </div>
                  <div class="btn-dual-stack">
                    <button class="btn-small ${canGold ? 'btn-warm' : 'btn-disabled'}" data-buy-gear="${g.id}" ${canGold ? '' : 'disabled'}>
                      ${maxedTool ? '보유 완료' : `🪙 ${g.price.toLocaleString()}G`}
                    </button>
                    ${!maxedTool && g.gemPrice ? `
                      <button class="btn-small ${canGem ? '' : 'btn-disabled'}" data-buy-gear-gem="${g.id}" ${canGem ? '' : 'disabled'}>
                        💎 ${g.gemPrice} 즉시해금
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;

        content.querySelectorAll('[data-buy-gear]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const gid = btn.getAttribute('data-buy-gear');
            if (this.world.buyGear(gid, false)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });

        content.querySelectorAll('[data-buy-gear-gem]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const gid = btn.getAttribute('data-buy-gear-gem');
            if (this.world.buyGear(gid, true)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });
      } else if (this.gearTab === 'skins') {
        content.innerHTML = `
          <p class="helper-note">🎨 보유한 모든 쉘터(제쿠M, 모닝글로리, 듀플렉스, 아스가르드, 아틀라스 등)에 즉시 카모플라주·다이니마 DCF·나탈디자인 패턴을 적용할 수 있습니다!</p>
          <div class="card-list">
            ${window.NojiData.TENT_SKINS.map((sk) => {
              const owned = Boolean(s.ownedSkins[sk.id]);
              const isActive = s.activeTentSkin === sk.id;
              const goldOnly = sk.price > 0;
              const canGold = owned || (goldOnly && (s.gold || 0) >= sk.price);
              const canGem = !owned && sk.gemPrice > 0 && (s.gems || 0) >= sk.gemPrice;
              return `
                <div class="card-item ${isActive ? 'ready' : ''}">
                  <div class="skin-swatch" style="background:linear-gradient(135deg, ${sk.light}, ${sk.base} 50%, ${sk.shade}); border-color:${sk.accent};">
                    ${sk.icon}
                  </div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(sk.name)}
                      ${isActive ? '<span class="badge-new">착용 중</span>' : (owned ? '<span class="badge-qty">보유 중</span>' : '')}
                    </div>
                    <div class="card-desc">${escHtml(sk.desc)}</div>
                  </div>
                  <div class="btn-dual-stack">
                    ${owned ? `
                      <button class="btn-small ${isActive ? 'btn-disabled' : 'btn-warm'}" data-skin="${sk.id}" ${isActive ? 'disabled' : ''}>
                        ${isActive ? '적용됨' : '🎨 스킨 적용'}
                      </button>
                    ` : `
                      ${sk.price > 0 ? `
                        <button class="btn-small ${canGold ? 'btn-warm' : 'btn-disabled'}" data-skin="${sk.id}" ${canGold ? '' : 'disabled'}>
                          🪙 ${sk.price.toLocaleString()}G
                        </button>
                      ` : ''}
                      ${sk.gemPrice > 0 ? `
                        <button class="btn-small ${canGem ? '' : 'btn-disabled'}" data-skin-gem="${sk.id}" ${canGem ? '' : 'disabled'}>
                          💎 ${sk.gemPrice} 해금
                        </button>
                      ` : ''}
                    `}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;

        content.querySelectorAll('[data-skin]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sid = btn.getAttribute('data-skin');
            if (this.world.buyTentSkin(sid, false)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });

        content.querySelectorAll('[data-skin-gem]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sid = btn.getAttribute('data-skin-gem');
            if (this.world.buyTentSkin(sid, true)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });
      } else {
        // 🚛 엔드컨텐츠 #3: 드림카 & 유니모그 차고 + 실내 원목 차박 인테리어 커스텀 탭!!
        const activeVeh = this.world.getActiveVehicleInfo();
        content.innerHTML = `
          <p class="helper-note">
            🚛 <strong>[최종 엔드컨텐츠: 오프로드 캠퍼밴 & 메르세데스 유니모그 모터홈]</strong><br/>
            캠퍼밴·디펜더·유니모그를 출고해 탑승하면 실시간 비·눈·별빛이 흐르는 <strong>[실내 원목 차박 라운지 뷰]</strong>로 들어갈 수 있으며, 6종의 하이엔드 실내 모듈을 직접 시공할 수 있습니다!
          </p>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <button class="btn-primary-large" id="btn-gear-start-offroad" style="flex:2;min-width:220px;">
              ⛰️ [${escHtml(activeVeh.name.split('(')[0].trim())}] 오프로드 험로 주행 출발!
            </button>
            ${activeVeh.hasInterior ? `
              <button class="btn-small btn-warm" id="btn-enter-cabin-now" style="flex:1.4;min-width:190px;padding:10px 14px;">
                🚪 실내 차박 라운지 입장
              </button>
            ` : ''}
            <button class="btn-small btn-warm" id="btn-rotate-vehicle" style="flex:1;min-width:170px;padding:10px 14px;">
              🔄 주차 방향 (${escHtml(this.world.getVehicleRotLabel())})
            </button>
          </div>

          <div class="card-list">
            ${(window.NojiData.VEHICLES || []).map((v) => {
              const owned = Boolean(s.ownedVehicles[v.id]);
              const isCurrent = s.activeVehicle === v.id;
              const canGold = (s.gold || 0) >= v.price;
              const canGem = v.gemPrice > 0 && (s.gems || 0) >= v.gemPrice;
              return `
                <div class="card-item ${isCurrent ? 'ready' : ''}">
                  <div class="card-icon">${v.icon}</div>
                  <div class="card-main">
                    <div class="card-title">
                      <span class="badge-new">${escHtml(v.brand)}</span>
                      ${escHtml(v.name)}
                      ${isCurrent ? '<span class="badge-qty">현재 출동 중</span>' : ''}
                    </div>
                    <div class="card-desc">${escHtml(v.desc)}</div>
                  </div>
                  <div class="btn-dual-stack">
                    ${owned ? `
                      <button class="btn-small ${isCurrent ? 'btn-disabled' : 'btn-warm'}" data-select-veh="${v.id}" ${isCurrent ? 'disabled' : ''}>
                        ${isCurrent ? '탑승 차량' : '🚐 출동 선택'}
                      </button>
                    ` : `
                      <button class="btn-small ${canGold ? 'btn-warm' : 'btn-disabled'}" data-buy-veh="${v.id}" ${canGold ? '' : 'disabled'}>
                        🪙 ${v.price.toLocaleString()}G
                      </button>
                      <button class="btn-small ${canGem ? '' : 'btn-disabled'}" data-buy-veh-gem="${v.id}" ${canGem ? '' : 'disabled'}>
                        💎 ${v.gemPrice} 즉시출고
                      </button>
                    `}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <h4 class="sub-heading">🛠️ 캠퍼밴 / 유니모그 실내 원목 차박 인테리어 시공 (보유: 🪙 ${(s.gold || 0).toLocaleString()}G)</h4>
          <div class="card-list">
            ${(window.NojiData.INTERIOR_MODULES || []).map((mod) => {
              const installed = Boolean(s.interiorModules[mod.id]);
              const canBuy = !installed && (s.gold || 0) >= mod.price;
              return `
                <div class="card-item ${installed ? 'ready' : ''}">
                  <div class="card-icon">${mod.icon}</div>
                  <div class="card-main">
                    <div class="card-title">
                      ${escHtml(mod.name)}
                      ${installed ? '<span class="badge-new">시공 완료!</span>' : ''}
                    </div>
                    <div class="card-desc">${escHtml(mod.desc)}</div>
                  </div>
                  <button class="btn-small ${installed ? 'btn-disabled' : (canBuy ? 'btn-warm' : 'btn-disabled')}" data-buy-mod="${mod.id}" ${installed || !canBuy ? 'disabled' : ''}>
                    ${installed ? '설치됨' : `🪙 ${mod.price.toLocaleString()}G 시공`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;

        content.querySelector('#btn-gear-start-offroad')?.addEventListener('click', () => {
          this.closeModal();
          window.NojiOffroad?.open(s.activeVehicle);
        });

        content.querySelector('#btn-enter-cabin-now')?.addEventListener('click', () => {
          this.closeModal();
          this.world.enterCamperInterior();
          this.updateHUD();
        });

        content.querySelector('#btn-rotate-vehicle')?.addEventListener('click', () => {
          this.world.rotateVehicle();
          this.renderModalContent();
          this.updateHUD();
        });

        content.querySelectorAll('[data-select-veh]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const vid = btn.getAttribute('data-select-veh');
            if (this.world.selectVehicle(vid)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });

        content.querySelectorAll('[data-buy-veh]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const vid = btn.getAttribute('data-buy-veh');
            if (this.world.buyVehicle(vid, false)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });

        content.querySelectorAll('[data-buy-veh-gem]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const vid = btn.getAttribute('data-buy-veh-gem');
            if (this.world.buyVehicle(vid, true)) {
              this.renderModalContent();
              this.updateHUD();
            }
          });
        });

        content.querySelectorAll('[data-buy-mod]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const mid = btn.getAttribute('data-buy-mod');
            if (this.world.buyInteriorModule(mid)) {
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
          this.world.gainXp(6);
          this.showToast('📓 캠핑 일기장에 소중한 한 줄을 기록했습니다 (+6 XP)');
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

        <h4 class="sub-heading">🎸 감성 캠핑 액티비티 · 별자리 · 보물 레이더</h4>
        <div class="action-grid">
          <button class="btn-action-card" id="btn-open-stars">
            <strong>🌌 밤하늘 별자리 관측 돔 열기</strong>
            <span>맑은 밤하늘에서 계절별 별자리와 유성우를 관측해 도감 보석과 골드를 획득합니다!</span>
          </button>
          <button class="btn-action-card" id="btn-play-guitar">
            <strong>🎸 마틴 백패커 통기타 코드 연주하기</strong>
            <span>모닥불 앞에서 어쿠스틱 기타를 연주해 평온·서연 호감도를 높이고 반딧불이를 부릅니다!</span>
          </button>
          <button class="btn-action-card" id="btn-toggle-detector" style="${this.world.detectorOn ? 'border-color:#ffd43b;background:rgba(255,212,59,0.18);' : ''}">
            <strong>📡 마인랩 금속탐지기 ${this.world.detectorOn ? 'ON (스캔 중!)' : 'OFF'}</strong>
            <span>${hasDet
              ? (read.active ? `현재 탐지 거리: 약 ${read.meters}m (${read.dirLabel}) — 걸어가면 비프음이 빨라집니다!` : '신호 대기 중')
              : '🔒 [⛺ 기어·차고] 상점에서 980G로 구매하면 RTX 5090·금반지·지갑을 정밀 추적합니다!'}</span>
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

      el.querySelector('#btn-open-stars')?.addEventListener('click', () => {
        this.openStargazingModal();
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
            <span>보답 선물: [반중력 플라즈마 오브 랜턴] + [제타 성운 홀로그램 스킨] + [+500G · +40💎]!</span>
          </button>
          <button class="btn-action-card" id="btn-ufo-smore">
            <strong>🍡 모닥불 골든 마시멜로 스모어 & 장작불 온기 나눠주기</strong>
            <span>보답 선물: [반중력 플라즈마 오브 랜턴] + [제타 성운 홀로그램 스킨] + 후레쉬 완충!</span>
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

    _renderNuisanceModal(el) {
      const ev = this.world.nuisanceEvent;
      if (!ev || !ev.active) {
        el.innerHTML = '<p class="empty-hint">현재 주변의 민폐족 및 알박기 텐트가 모두 정리되었습니다! ✨</p>';
        return;
      }
      const prof = window.NojiData.NUISANCE_PROFILES[ev.mode] || window.NojiData.NUISANCE_PROFILES.loud;
      const isAlbakgi = ev.mode === 'albakgi';
      const quote = isAlbakgi
        ? '“[삐뚤어진 경고 팻말] 내 자리임!! 건들면 끝까지 추적해서 고소함!! (6개월째 방치되어 곰팡이와 쓰레기가 가득하다...)”'
        : (ev.campers[0]?.speech || prof.lines?.[0] || '“어이 거기! 뭐 불만 있어?!”');

      el.innerHTML = `
        <div class="npc-dialog-card" style="border-color:rgba(255,107,107,0.45);">
          <div class="npc-avatar">${isAlbakgi ? '⛺' : (ev.mode === 'brawl' ? '💥' : '💢')}</div>
          <div class="npc-speech-wrap">
            <div class="npc-name-row">
              <strong>${escHtml(prof.title)}</strong>
              <span class="badge-qty" style="background:rgba(255,82,82,0.22);color:#ffc9c9;">평온도 하락 중!</span>
            </div>
            <p class="card-desc" style="margin-bottom:8px;">${escHtml(prof.desc)}</p>
            <p class="npc-bubble">${escHtml(quote)}</p>
          </div>
        </div>

        <div class="action-grid" style="margin-top:14px;">
          <button class="btn-action-card" id="btn-modal-scold" style="border-color:#ffd43b;">
            <strong>${isAlbakgi ? '🧹 군청 단속반 좌표 전송 & 합법 철거 (+140G · 친화도 +10)' : '😤 단호하게 혼내주기 / 팩폭 참교육! (+180G · 평온 회복)'}</strong>
            <span>${isAlbakgi ? '쇠사슬과 벽돌을 수거해 깨끗한 원래의 자연 강변으로 되돌립니다.' : '산림보호법과 고광량 서치라이트 기선제압으로 당장 짐 싸서 쫓아냅니다!'}</span>
          </button>

          <button class="btn-action-card" id="btn-modal-burn" style="border-color:#ff6b6b;background:rgba(224,49,49,0.16);">
            <strong>🔥 파이어스틸로 텐트에 불질러 태워버리기!! [단축키 B]</strong>
            <span>${isAlbakgi
              ? '아무도 없는 유령 알박기 텐트를 화끈하게 전소시킵니다! (통쾌함 MAX · 평온 100% · 비상금 +150G)'
              : '⚠️ 통쾌하게 불태울 수 있지만 민폐족이 112에 신고합니다! 순찰차 도착 전에 멀리 도주해야 유치장을 피합니다!'}</span>
          </button>

          ${!isAlbakgi ? `
            <button class="btn-action-card" id="btn-modal-police" style="border-color:#74c0fc;">
              <strong>🚓 112 산악순찰대 경찰 신고하기 (+160G · 친화도 +10)</strong>
              <span>순찰차와 경찰관을 출동시켜 과태료 부과 및 합법 강제 퇴거 조치를 진행합니다.</span>
            </button>

            <button class="btn-action-card" id="btn-modal-axe" style="border-color:#868e96;opacity:0.9;">
              <strong>🪓 도끼 휘둘러 무력 행사하기 [단축키 X] (⚠️ 파출소 연행 주의!)</strong>
              <span>사람에게 도끼를 휘두르면 특수협박 현행범으로 체포되어 산악파출소 유치장에 입감됩니다!</span>
            </button>
          ` : ''}
        </div>
      `;

      el.querySelector('#btn-modal-scold')?.addEventListener('click', () => {
        const res = this.world.scoldNuisance();
        if (res === 'cleared') this.closeModal();
        else this.renderModalContent();
        this.updateHUD();
      });

      el.querySelector('#btn-modal-burn')?.addEventListener('click', () => {
        this.closeModal();
        this.world.burnNuisanceTent();
        this.updateHUD();
      });

      el.querySelector('#btn-modal-police')?.addEventListener('click', () => {
        this.closeModal();
        this.world.reportNuisanceToPolice();
        this.updateHUD();
      });

      el.querySelector('#btn-modal-axe')?.addEventListener('click', () => {
        this.closeModal();
        const c = ev.campers[0];
        if (c) {
          this.world.state.player.x = c.x - 36;
          this.world.state.player.y = c.y + 4;
        }
        this.world.swingAxe();
        this.updateHUD();
      });
    }

    _renderSettingsModal(el) {
      el.innerHTML = `
        <div class="section-box">
          <h4>🎮 상용화 에디션 핵심 가이드</h4>
          <ul class="guide-list">
            <li><strong>모바일 터치 & 방향 회전</strong>: 왼쪽 화면 = 다이나믹 조이스틱, 오른쪽 화면 = 액션! 기구 배치/근접 시 <code>[R]</code> 또는 버튼으로 <strong>상·하·좌·우 4방향 회전</strong> 가능!</li>
            <li><strong>알박기·민폐족 참교육 & 불지르기</strong>: 방치된 알박기 텐트나 소음·시비·패싸움 민폐족에게 다가가 <strong>혼내주기 / 🔥불지르기<code>[B]</code> / 🚓112 신고</strong> 가능! (단, 사람 옆에서 <code>[X]</code> 도끼를 휘두르면 <strong>🚔파출소 유치장</strong>에 갑니다!)</li>
            <li><strong>엔드컨텐츠 & 5막 로맨스</strong>: <strong>유니모그 U5023 모터홈</strong> 실내 원목 차박 뷰와 한서연과의 <strong>5막 드라마틱 스토리·수제 반지함 프러포즈</strong>를 경험해보세요!</li>
          </ul>
        </div>

        <div class="section-box">
          <h4>🧪 출시 밸런스 QA & 하이라이트 컨텐츠 즉시 체험</h4>
          <div class="settings-btn-row">
            <button class="btn-small btn-warm" id="btn-qa-fund">🪙 QA 테스트 자금 보급 (+10,000G · +1,000💎)</button>
            <button class="btn-small btn-warm" id="btn-test-offroad">⛰️ 오프로드 험로 주행 미니게임 (구형 SM5 진흙 조난!)</button>
            <button class="btn-small btn-danger" id="btn-test-albakgi">⛺ 불법 알박기 텐트 소환 (🔥불지르기 체험)</button>
            <button class="btn-small btn-danger" id="btn-test-heckle">💢 시비 민폐족 소환 (혼내주기·도끼 주의)</button>
            <button class="btn-small btn-danger" id="btn-test-brawl">💥 민폐족끼리 패싸움 & 경찰 출동 체험</button>
            <button class="btn-small" id="btn-test-police-jail">🚔 산악파출소 유치장 입감 씬 체험</button>
            <button class="btn-small btn-warm" id="btn-test-unimog">🚛 유니모그 모터홈 & 실내 차박 체험</button>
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

      el.querySelector('#btn-qa-fund')?.addEventListener('click', () => {
        this.world.addGold(10000);
        this.world.addGems(1000);
        this.world.addItem('birch_log', 2);
        this.world.save();
        this.showToast('🧪 QA 테스트 보급 완료! (+10,000G · +1,000💎 · 자작나무 원목 +2)');
        this.renderModalContent();
        this.updateHUD();
      });
      el.querySelector('#btn-test-offroad')?.addEventListener('click', () => {
        this.world.state.ownedVehicles.vw_t1 = true;
        this.world.state.ownedVehicles.defender_110 = true;
        this.world.state.ownedVehicles.unimog_u5023 = true;
        this.closeModal();
        window.NojiOffroad?.open(this.world.state.activeVehicle);
      });
      el.querySelector('#btn-test-albakgi')?.addEventListener('click', () => {
        this.closeModal();
        const ev = this.world.spawnNuisanceEvent('albakgi');
        if (ev) {
          ev.x = this.world.state.player.x + 125;
          ev.y = this.world.state.player.y - 12;
        }
        this.updateHUD();
      });
      el.querySelector('#btn-test-heckle')?.addEventListener('click', () => {
        this.closeModal();
        const ev = this.world.spawnNuisanceEvent('heckle');
        if (ev) {
          ev.x = this.world.state.player.x + 175;
          ev.y = this.world.state.player.y - 18;
          if (ev.campers[0]) {
            ev.campers[0].x = this.world.state.player.x + 86;
            ev.campers[0].y = this.world.state.player.y + 8;
          }
        }
        this.updateHUD();
      });
      el.querySelector('#btn-test-brawl')?.addEventListener('click', () => {
        this.closeModal();
        const ev = this.world.spawnNuisanceEvent('brawl');
        if (ev) {
          ev.x = this.world.state.player.x + 145;
          ev.y = this.world.state.player.y - 10;
          if (ev.campers[0]) { ev.campers[0].x = ev.x - 24; ev.campers[0].y = ev.y + 22; }
          if (ev.campers[1]) { ev.campers[1].x = ev.x + 24; ev.campers[1].y = ev.y + 22; }
        }
        this.updateHUD();
      });
      el.querySelector('#btn-test-police-jail')?.addEventListener('click', () => {
        this.closeModal();
        this.world.triggerPoliceBooking('axe_nuisance');
        this.updateHUD();
      });
      el.querySelector('#btn-test-unimog')?.addEventListener('click', () => {
        this.world.state.ownedVehicles.unimog_u5023 = true;
        this.world.state.activeVehicle = 'unimog_u5023';
        this.world.state.interiorModules.walnut_bed = true;
        this.world.state.interiorModules.cubic_stove = true;
        this.world.state.interiorModules.espresso_galley = true;
        this.world.state.interiorModules.brass_cabin_lamp = true;
        this.closeModal();
        this.world.enterCamperInterior();
        this.updateHUD();
      });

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

    // ========================================================================
    // 실시간 P2P 친구 멀티플레이 모달 (WebRTC + BroadcastChannel)
    // ========================================================================
    _renderMultiModal(el) {
      const mp = window.NojiMultiplayer;
      if (!mp) {
        el.innerHTML = '<p class="helper-note">멀티플레이 모듈을 불러오는 중입니다.</p>';
        return;
      }

      const inRoom = mp.isInRoom();
      const peers = mp.getPeerList();
      const inviteUrl = mp.getInviteUrl();

      const peersHtml = peers.length > 0
        ? `
          <div class="mp-peer-list">
            ${peers.map((pr) => {
              const spotInfo = (window.NojiData.SPOTS || []).find((s) => s.id === pr.spotId);
              const spotName = spotInfo ? spotInfo.name : '노지 박지';
              const vehInfo = (window.NojiData.VEHICLES || []).find((v) => v.id === pr.activeVehicle);
              const vehShort = vehInfo ? vehInfo.name.split('(')[0].trim() : '지프 체로키';
              return `
                <div class="mp-peer-pill">
                  <span>🟢 <strong>${escHtml(pr.nick)}</strong> · 🚙 ${escHtml(vehShort)} · 📍 ${escHtml(spotName)}${pr.offroad?.active ? ' · ⛰️오프로드 주행중!' : ''}</span>
                  <button type="button" class="btn-small btn-warm" data-tp-peer="${escHtml(pr.id)}">📍 옆으로 합류 [T]</button>
                </div>
              `;
            }).join('')}
          </div>
        `
        : '<div class="card-desc" style="margin-top:6px;">아직 입장한 친구가 없습니다. 카톡으로 아래 <strong>4자리 방 코드</strong>나 <strong>초대 링크</strong>를 보내주세요! (내 PC에서 새 탭으로 열어 바로 테스트도 가능!)</div>';

      const roomControlHtml = inRoom
        ? `
          <div class="section-box" style="border-color:rgba(81,207,102,0.55);background:rgba(20,34,26,0.85);">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div>
                <div class="card-desc" style="margin-bottom:4px;">${escHtml(mp.statusDetail)}</div>
                <div class="mp-code-badge">🔑 ${escHtml(mp.roomCode)}</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn-small btn-warm" id="btn-mp-copy-link">📋 카톡 초대 링크 복사</button>
                <button type="button" class="btn-small" id="btn-mp-copy-code">🔢 코드 복사</button>
                <button type="button" class="btn-small btn-danger" id="btn-mp-leave">🚪 방 나가기</button>
              </div>
            </div>
            <div style="margin-top:10px;font-size:11.5px;color:#adb5bd;word-break:break-all;">
              🔗 자동입장 링크: ${escHtml(inviteUrl)}
            </div>
            <div style="margin-top:10px;">
              <h4 style="margin:0 0 4px;">👥 현재 연결된 동반 캠퍼 (${peers.length + 1}명)</h4>
              ${peersHtml}
            </div>
            <div class="action-grid" style="margin-top:12px;">
              <button type="button" class="btn-action-card" id="btn-mp-tp-beside" style="border-color:#74c0fc;background:rgba(51,154,240,0.16);">
                <strong>📍 친구 바로 옆(한 화면)으로 순간 합류하기 [T]</strong>
                <span>서로 멀리 떨어졌을 때 즉시 친구 캐릭터 바로 옆자리 한 화면으로 모입니다!</span>
              </button>
              <button type="button" class="btn-action-card" id="btn-mp-coop-offroad" style="border-color:#ffd43b;background:rgba(219,163,73,0.16);">
                <strong>⛰️ 친구와 같은 3.0km 랜덤 오프로드 동반 출발!!</strong>
                <span>동일한 랜덤 시드 코스를 함께 달리며 진흙탕 검정 [뉴SM5]를 뒤에서 같이 밀어 구출합니다!</span>
              </button>
            </div>
          </div>
        `
        : `
          <div class="action-grid" style="margin-top:10px;">
            <div class="section-box" style="border-color:rgba(255,212,59,0.45);">
              <h4 style="margin:0 0 6px;">🏕️ 내가 방장 되어 친구 초대하기</h4>
              <p class="card-desc" style="margin-bottom:10px;">서버비 0원 WebRTC 직통 연결! 4자리 코드와 카톡 초대 링크가 즉시 생성됩니다.</p>
              <button type="button" class="btn-primary-large" id="btn-mp-host">🏕️ 새 멀티 캠프방 만들기 (코드 발급)</button>
            </div>
            <div class="section-box" style="border-color:rgba(116,192,252,0.45);">
              <h4 style="margin:0 0 6px;">🔗 친구가 만든 방 코드로 합류하기</h4>
              <p class="card-desc" style="margin-bottom:10px;">친구에게 받은 4자리 영문·숫자 코드를 입력하면 친구 박지로 즉시 합류합니다.</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input id="input-mp-code" class="mp-input" type="text" maxlength="6" placeholder="코드 입력 (예: K7M4)" value="${escHtml(mp.pendingInviteCode || '')}" style="flex:1;text-transform:uppercase;letter-spacing:2px;font-weight:800;" />
                <button type="button" class="btn-small btn-warm" id="btn-mp-join">🚀 방 참가하기</button>
              </div>
            </div>
          </div>
        `;

      const chatLinesHtml = mp.chatLog.length > 0
        ? mp.chatLog.slice(-14).map((c) => {
          if (c.system) {
            return `<div class="mp-chat-line sys">${escHtml(c.text)}</div>`;
          }
          return `<div class="mp-chat-line ${c.mine ? 'mine' : 'peer'}"><strong>[${escHtml(c.nick)}]</strong> ${escHtml(c.text)}</div>`;
        }).join('')
        : '<div class="mp-chat-line sys">아직 무전 대화가 없습니다. 메시지를 보내면 캐릭터 머리 위에도 실시간 말풍선이 뜹니다!</div>';

      const quickMsgs = [
        '👋 반가워 친구야!',
        '🔥 모닥불 앞으로 불멍하러 와!',
        '🚗 오프로드 가서 검정 뉴SM5 뒤에서 같이 밀자ㅋㅋ',
        '🍖 숯불구이 해놨어 같이 먹자!',
        '🔥 옆에 알박기 텐트 불지르러 가자!!'
      ];

      el.innerHTML = `
        <div class="section-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <h4 style="margin:0 0 4px;">🪪 내 멀티 캠퍼 닉네임</h4>
              <div class="card-desc">친구의 화면에서 내 캐릭터와 오프로드 차량 머리 위에 표시됩니다.</div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <input id="input-mp-nick" class="mp-input" type="text" maxlength="10" value="${escHtml(mp.nick)}" style="width:145px;" />
              <button type="button" class="btn-small" id="btn-mp-save-nick">저장</button>
            </div>
          </div>
        </div>

        ${roomControlHtml}

        <div class="section-box" style="margin-top:12px;">
          <h4 style="margin:0 0 8px;">💬 박지 무전 &amp; 머리 위 실시간 말풍선 채팅</h4>
          <div class="mp-chat-log" id="mp-chat-scroll">${chatLinesHtml}</div>
          <div class="settings-btn-row" style="margin-top:8px;">
            ${quickMsgs.map((qm) => `<button type="button" class="btn-small" data-quick-chat="${escHtml(qm)}">${escHtml(qm)}</button>`).join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <input id="input-mp-chat" class="mp-input" type="text" maxlength="70" placeholder="친구에게 보낼 말풍선 메시지 입력..." style="flex:1;" />
            <button type="button" class="btn-small btn-warm" id="btn-mp-send-chat">💬 전송</button>
          </div>
        </div>
      `;

      const chatScroll = el.querySelector('#mp-chat-scroll');
      if (chatScroll) chatScroll.scrollTop = chatScroll.scrollHeight;

      const saveNickFromInput = () => {
        const nickEl = el.querySelector('#input-mp-nick');
        if (nickEl && nickEl.value.trim()) {
          mp.setNick(nickEl.value.trim());
        }
      };

      el.querySelector('#btn-mp-save-nick')?.addEventListener('click', () => {
        saveNickFromInput();
        this.showToast(`🪪 멀티 닉네임이 [${mp.nick}](으)로 설정되었습니다!`);
        this.renderModalContent();
      });

      el.querySelector('#btn-mp-host')?.addEventListener('click', () => {
        saveNickFromInput();
        const code = mp.hostRoom(mp.nick);
        this.showToast(`🏕️ 멀티 캠프방 [${code}] 생성 완료! 초대 링크를 복사해 친구에게 보내주세요!`);
        this.renderModalContent();
      });

      const doJoin = () => {
        saveNickFromInput();
        const codeEl = el.querySelector('#input-mp-code');
        mp.joinRoom(codeEl ? codeEl.value : '', mp.nick);
        this.renderModalContent();
      };

      el.querySelector('#btn-mp-join')?.addEventListener('click', doJoin);
      el.querySelector('#input-mp-code')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doJoin();
        }
      });

      el.querySelector('#btn-mp-leave')?.addEventListener('click', () => {
        mp.leaveRoom();
        this.renderModalContent();
      });

      el.querySelector('#btn-mp-copy-link')?.addEventListener('click', () => {
        const url = mp.getInviteUrl();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => {
            this.showToast('📋 카톡 초대 링크가 복사되었습니다! 친구에게 그대로 붙여넣어 보내세요!');
          }).catch(() => {
            this.showToast(`🔗 초대 링크: ${url}`);
          });
        } else {
          this.showToast(`🔗 초대 링크: ${url}`);
        }
      });

      el.querySelector('#btn-mp-copy-code')?.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(mp.roomCode).then(() => {
            this.showToast(`🔢 방 코드 [${mp.roomCode}]가 클립보드에 복사되었습니다!`);
          }).catch(() => {});
        } else {
          this.showToast(`🔢 방 코드: ${mp.roomCode}`);
        }
      });

      el.querySelectorAll('[data-tp-peer]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.getAttribute('data-tp-peer');
          const pr = mp.getPeerList().find((x) => x.id === pid) || mp.getPeerList()[0];
          if (pr) mp.teleportNextToPeer(pr, false);
          this.closeModal();
        });
      });

      el.querySelector('#btn-mp-tp-beside')?.addEventListener('click', () => {
        this.closeModal();
        mp.teleportToFirstPeer();
      });

      el.querySelector('#btn-mp-coop-offroad')?.addEventListener('click', () => {
        this.closeModal();
        const coopSeed = (Date.now() ^ Math.floor(Math.random() * 999999)) >>> 0;
        window.NojiOffroad?.open(null, coopSeed);
        mp.broadcastOffroadStart(coopSeed);
      });

      el.querySelectorAll('[data-quick-chat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const msg = btn.getAttribute('data-quick-chat');
          mp.sendChat(msg);
          this.renderModalContent();
        });
      });

      const sendInputChat = () => {
        const inp = el.querySelector('#input-mp-chat');
        if (inp && inp.value.trim()) {
          mp.sendChat(inp.value.trim());
          inp.value = '';
          this.renderModalContent();
        }
      };

      el.querySelector('#btn-mp-send-chat')?.addEventListener('click', sendInputChat);
      el.querySelector('#input-mp-chat')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendInputChat();
        }
      });
    }
  }

  window.NojiUI = new NojiUIController();
})();
