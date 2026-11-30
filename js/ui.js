// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Cozy UI, NPC Gathering, ICU Scene & Modals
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
      this.gearTab = 'place';
      this.toastTimer = null;
      this.starAnimFrame = null;
      this.icuAnimFrame = null;
      this.icuBeepTimer = 0;
      this.shootingStars = [];
      this.lastNpcReply = '';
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
      world.onOpenNPC = () => {
        this.lastNpcReply = '';
        this.openModal('npc');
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
      if (closeBtn) closeBtn.addEventListener('click', () => this.closeModal());
      if (backdrop) {
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) this.closeModal();
        });
      }

      // 주변 상호작용 버튼
      document.getElementById('btn-interact')?.addEventListener('click', () => {
        this.audio.init();
        this.world.interactNearest();
        this.updateHUD();
      });

      // 후레쉬 토글 버튼 [F]
      document.getElementById('btn-flashlight')?.addEventListener('click', () => {
        this.audio.init();
        this.world.toggleFlashlight();
        this.updateHUD();
      });

      // 위기 배너 액션 버튼 (도끼 공격 / 차로 질주)
      document.getElementById('btn-threat-action')?.addEventListener('click', () => {
        this.audio.init();
        const th = this.world.threat;
        if (!th || !th.active) return;
        if (th.type === 'bear') {
          this.world.movePlayerTo(this.world.jeep.x, this.world.jeep.y, () => this.world.interactJeep());
        } else {
          this.world.attackThreatWithAxe();
        }
        this.updateHUD();
      });

      // 중환자실 퇴원 버튼
      document.getElementById('btn-icu-discharge')?.addEventListener('click', () => {
        this.audio.init();
        this.closeICUScene();
        this.world.dischargeFromICU();
        this.updateHUD();
      });

      // 시간 배속 버튼
      document.getElementById('btn-time-speed')?.addEventListener('click', () => {
        this.audio.init();
        const cur = this.world.state.timeSpeed;
        const next = cur < 0.6 ? 1.0 : (cur < 1.5 ? 2.5 : 0.35);
        this.world.state.timeSpeed = next;
        const label = next < 0.6 ? '느림 0.35x' : (next < 1.5 ? '잔잔 1x' : '빠름 2.5x');
        this.showToast(`⏳ 시간 흐름 속도: ${label}`);
        this.updateHUD();
      });

      // 불멍 감상 모드 (Zen Mode)
      document.getElementById('btn-zen')?.addEventListener('click', () => this.toggleZenMode(true));
      document.getElementById('btn-zen-exit')?.addEventListener('click', () => this.toggleZenMode(false));

      // 타이틀 화면 다시 보기 버튼
      document.getElementById('btn-show-title')?.addEventListener('click', () => {
        this.closeModal();
        if (window.NojiTitleScene) window.NojiTitleScene.show();
      });

      // 유유자적 자동모드 토글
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

      // ASMR 믹서 팝오버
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

      document.getElementById('btn-zoom-in')?.addEventListener('click', () => this.renderer.adjustZoom(0.15));
      document.getElementById('btn-zoom-out')?.addEventListener('click', () => this.renderer.adjustZoom(-0.15));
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
        const chair = this.world.getPlacedGearList().find((g) => g.gearId === 'low_chair' || g.gearId === 'hammock');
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
    // 중환자실(ICU) 입원 시네마틱 씬 열기 / 닫기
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
          descEl.textContent = '담당의 소견: "환자분, 밤에 곰을 만나면 도끼는 내려놓고 무조건 지프 차 문을 잠그셨어야죠! 천운으로 구조헬기가 제때 도착해 목숨을 건지셨습니다."';
        }
      } else {
        if (titleEl) titleEl.textContent = '진단명: 한밤중 야생 멧돼지 돌진 회피 실패로 인한 전치 4주 타박·골절';
        if (descEl) {
          descEl.textContent = '담당의 소견: "어두운 밤에는 후레쉬[F]로 시야를 확보하고, 멧돼지가 달려들 땐 타이밍 맞춰 도끼로 쳐내거나 차 안으로 피하셔야 합니다!"';
        }
      }

      let start = performance.now();
      let lastBeep = 0;

      const renderLoop = (now) => {
        if (!this.world.icuState.active) return;
        const elapsed = (now - start) / 1000;
        if (window.NojiSprites) {
          window.NojiSprites.drawICUScene(canvas, elapsed, cause);
        }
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
    // 상시 HUD & 위기 경보 배너 업데이트
    // ========================================================================
    updateHUD() {
      const s = this.world.state;
      const p = s.player;
      const spot = this.world.getCurrentSpot();
      const wInfo = window.NojiData.WEATHER_INFO[s.weather] || window.NojiData.WEATHER_INFO.clear;
      const isNight = this.world.isNightTime();
      const icon = isNight ? wInfo.nightIcon : wInfo.icon;

      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el && el.textContent !== txt) el.textContent = txt;
      };

      setTxt('hud-spot-name', spot.name);
      setTxt(
        'hud-env-line',
        `${this.world.getSeasonName()} ${s.day}일차 · ${this.world.formatTime()} · ${icon} ${wInfo.name} (${this.world.getAmbientTemperature()}°C)`
      );

      const speedTxt = s.timeSpeed < 0.6 ? '⏳ 느림' : (s.timeSpeed < 1.5 ? '⏳ 잔잔 1x' : '⏩ 빠름 2.5x');
      setTxt('btn-time-speed', speedTxt);

      setTxt('hud-level', `Lv.${s.level}`);
      setTxt('hud-points', `${s.serenityPoints} P`);
      setTxt('hud-harmony', `${s.harmony}`);

      const setBar = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.style.width = `${Math.round(val)}%`;
      };
      setBar('bar-warmth', s.stats.warmth);
      setBar('bar-satiety', s.stats.satiety);
      setBar('bar-serenity', s.stats.serenity);

      // 후레쉬 상태 버튼 갱신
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

      // 맹수 습격 긴급 미션 배너
      const threatBanner = document.getElementById('threat-banner');
      const threatText = document.getElementById('threat-banner-text');
      const threatBtn = document.getElementById('btn-threat-action');
      if (threatBanner && threatText && threatBtn) {
        const th = this.world.threat;
        if (th && th.active) {
          threatBanner.classList.remove('hidden');
          threatBanner.classList.toggle('bear-alert', th.type === 'bear');
          if (p.inJeep) {
            threatText.textContent = `🔒 지프 차량 안에 안전히 대피 중! 밖의 ${th.type === 'bear' ? '반달가슴곰' : '멧돼지'}이 곧 포기하고 물러갑니다...`;
            threatBtn.classList.add('hidden');
          } else if (th.type === 'bear') {
            threatText.textContent = `🐻 [비상!! 반달가슴곰 출현!] 도끼 불가! 무조건 내 지프(🚙)로 달려가 탑승하세요!! (체력 ${Math.round(p.hp)}%)`;
            threatBtn.textContent = '🚙 차로 즉시 질주!';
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
      } else if (w.jeep && d(p, w.jeep) < 88) {
        label = w.threat ? '🚙 지프 문 잠그고 긴급 대피!! [Space]' : '🚙 지프 탑승 & 후레쉬 충전 [Space]';
      } else if (w.threat && w.threat.active && d(p, w.threat) < 115) {
        label = w.threat.type === 'bear' ? '⚠️ 곰은 도끼 불가! 차(🚙)로 뛰세요!' : '🪓 도끼로 멧돼지 공격! [Space]';
      } else if (w.fishing.active) {
        label = w.fishing.phase === 'bite' ? '🎣 지금 챔질하기! [Space]' : '🎣 낚싯대 거두기 [Space]';
      } else if (w.npcVisit && w.npcVisit.active && d(p, w.npcVisit) < 95) {
        const nInfo = window.NojiData.NPCS.find((n) => n.id === w.npcVisit.npcId);
        label = `🍻 ${nInfo ? nInfo.name : '이웃 캠퍼'}와 같이 먹고 마시기 [Space]`;
      } else if (p.pose === 'sit') {
        label = '🚶 자리에서 일어나기 [Space]';
      } else if (p.pose === 'sleep') {
        label = '⛺ 텐트 밖으로 나오기 [Space]';
      } else {
        const nearClean = w.cleanNodes.find((c) => d(p, c) < 58);
        const nearWild = w.wildlifeEntities.find((x) => !x.interacted && d(p, x) < 85);
        const nearForage = w.forageNodes.find((f) => d(p, f) < 58);

        if (nearClean) {
          label = '🧹 흔적 클린 정리 [Space]';
        } else if (nearWild) {
          const info = window.NojiData.WILDLIFE[nearWild.id];
          label = `💚 ${info ? info.name : '야생동물'} 1회 교감하기 [Space]`;
        } else if (nearForage) {
          const item = window.NojiData.ITEMS[nearForage.itemId];
          label = `${item.icon} ${item.name} 줍기 [Space]`;
        } else {
          const nearGear = w.getPlacedGearList().find((g) => d(p, g) < 68);
          if (nearGear) {
            const gInfo = w.getGearInfo(nearGear.gearId);
            if (gInfo?.category === 'fire') label = nearGear.lit ? '🔥 장작 더 넣기 [Space]' : '🔥 파이어스틸 불 피우기 [Space]';
            else if (gInfo?.id === 'low_chair' || gInfo?.id === 'hammock') label = '🪑 앉아서 불멍하기 [Space]';
            else if (gInfo?.category === 'shelter') label = '⛺ 텐트 들어가 쉬기 [Space]';
            else if (gInfo?.id === 'telescope') label = '🔭 별자리 관측하기 [Space]';
            else if (gInfo?.id === 'wood_table') label = '🍳 테이블 요리하기 [Space]';
          } else if (w.canFishAt(p.x, p.y)) {
            label = '🎣 노지 낚시 시작 [Space]';
          } else if (w.trees.some((t) => d(p, t) < 68)) {
            label = '🪓 통나무 얻기 [Space]';
          }
        }
      }
      if (btn.textContent !== label) btn.textContent = label;
    }

    // ========================================================================
    // 모달 렌더링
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
          titleEl.textContent = '🍳 노지 모닥불 요리 & 핸드드립 커피';
          this._renderCookModal(bodyEl);
          break;
        case 'gear':
          titleEl.textContent = '⛺ 사이트 배치 & 감성 캠핑 기어샵';
          this._renderGearModal(bodyEl);
          break;
        case 'map':
          titleEl.textContent = '🗺️ 전국 6대 감성 노지 지도';
          this._renderMapModal(bodyEl);
          break;
        case 'compendium':
          titleEl.textContent = '📖 야영 일지 & 자연 도감';
          this._renderCompendiumModal(bodyEl);
          break;
        case 'npc':
          titleEl.textContent = '🏕️ 이웃 노지 캠퍼와의 만남';
          this._renderNPCModal(bodyEl);
          break;
        case 'settings':
          titleEl.textContent = '⚙️ 캠핑 설정 · 야간 미션 테스트 · 세이브';
          this._renderSettingsModal(bodyEl);
          break;
        default:
          break;
      }
    }

    // 이웃 캠퍼 NPC와 같이 먹고 마시는 모달!
    _renderNPCModal(el) {
      const visit = this.world.npcVisit;
      if (!visit || !visit.active) {
        el.innerHTML = '<p class="empty-hint">이웃 캠퍼가 이미 자리를 정리하고 떠났습니다.</p>';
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
            <span>캠핑 노하우와 숨은 비경 팁 듣기 ${visit.talked ? '(대화 완료)' : '(+6 평온 P)'}</span>
          </button>
          <button class="btn-action-card" id="btn-npc-eat" ${visit.ateTogether ? 'disabled style="opacity:0.5"' : ''}>
            <strong>🍲 [${escHtml(info.foodName)}] 같이 먹기</strong>
            <span>${visit.ateTogether ? '함께 든든히 나눠 먹었습니다' : '포만감 +42 · 온기 +24 · 평온 +12P & 답례 선물 획득!'}</span>
          </button>
          <button class="btn-action-card" id="btn-npc-drink" ${visit.drankTogether ? 'disabled style="opacity:0.5"' : ''}>
            <strong>🍻 [${escHtml(info.drinkName)}] 같이 마시기</strong>
            <span>${visit.drankTogether ? '따뜻하게 잔을 나누었습니다' : '온기 +36 · 체력 100% 회복 · 평온 +15P & 일지 기록!'}</span>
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
              <span>참나무 통나무 1 → 장작 ${this.world.state.ownedGear.hultafors_axe ? 3 : 2}개 (보유: ${inv.oak_log || 0})</span>
            </button>
            <button class="btn-action-card" id="act-split-birch">
              <strong>✨ 자작나무 장작 패기</strong>
              <span>자작나무 통나무 1 → 황금불꽃 장작 ${this.world.state.ownedGear.hultafors_axe ? 3 : 2}개 (보유: ${inv.birch_log || 0})</span>
            </button>
            <button class="btn-action-card" id="act-featherstick">
              <strong>🪶 페더스틱 깎기</strong>
              <span>부시크래프트 나이프로 착화제 제작 ${this.world.state.ownedGear.bush_knife ? '(사용 가능)' : '(나이프 필요)'}</span>
            </button>
            <button class="btn-action-card" id="act-charge-battery">
              <strong>🔋 후레쉬 건전지 교체 (현재 ${bat}%)</strong>
              <span>리튬 건전지팩 1개 사용 (보유: ${inv.battery_pack || 0} · 지프차 무료 충전 가능)</span>
            </button>
            <button class="btn-action-card" id="act-clean-all">
              <strong>🌱 박지 주변 클린 정리 (LNT)</strong>
              <span>남은 재·흔적 정리 (${this.world.cleanNodes.length}곳) · 자연친화도 상승</span>
            </button>
            <button class="btn-action-card" id="act-sleep-morning">
              <strong>🌅 텐트에서 아침까지 숙면하기</strong>
              <span>상쾌한 새벽 06:18 아침으로 시간 넘기기</span>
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
      });
      el.querySelector('#act-sleep-morning')?.addEventListener('click', () => {
        this.world.sleepUntilMorning();
        this.closeModal();
      });

      el.querySelectorAll('[data-burn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fuelId = btn.getAttribute('data-burn');
          if (primaryFire) {
            this.world.tendFire(primaryFire.uid, fuelId);
            this.renderModalContent();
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
            ? '🔥 화로에 따뜻한 불꽃이 피어올라 모든 캠핑 요리와 핸드드립 커피 추출이 가능합니다!'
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
                  <div class="card-desc">${escHtml(r.desc)} (온기 +${r.warmth} · 포만감 +${r.satiety} · 평온 +${r.serenity})</div>
                </div>
                <button class="btn-small ${ok ? 'btn-warm' : 'btn-disabled'}" data-cook="${r.id}" ${ok ? '' : 'disabled'}>
                  ${ok ? '🍳 요리하기' : '준비 필요'}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <h4 class="sub-heading">🧊 캠핑 아이스박스 & 보급품 보충 (보유 평온: ${this.world.state.serenityPoints}P)</h4>
        <div class="pantry-grid">
          ${pantryItems.map((item) => `
            <div class="pantry-card">
              <div>${item.icon} <strong>${escHtml(item.name)}</strong> <span class="badge-qty">보유 ${inv[item.id] || 0}</span></div>
              <button class="btn-small" data-buy-pantry="${item.id}">+2개 보충 (${item.price}P)</button>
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

    _renderGearModal(el) {
      const s = this.world.state;
      const placedList = this.world.getPlacedGearList();

      el.innerHTML = `
        <div class="tabs-row">
          <button class="tab-btn ${this.gearTab === 'place' ? 'active' : ''}" data-gtab="place">🏕️ 내 사이트 배치/관리</button>
          <button class="tab-btn ${this.gearTab === 'shop' ? 'active' : ''}" data-gtab="shop">🛒 감성 캠핑 기어 & 전술도구 해금 (${s.serenityPoints}P)</button>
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
          <p class="helper-note">💡 비/눈 오는 날 <strong>타프</strong> 아래에 화로대와 체어를 두면 불이 꺼지지 않습니다. 밤길 시야를 넓히려면 상점에서 <strong>등유랜턴/가랜드/전술 후레쉬</strong>를 해금해보세요!</p>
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
                    📍 설치하기
                  </button>
                </div>
              `;
            }).join('')}
          </div>

          <h4 class="sub-heading">📦 현재 노지에 펼쳐진 장비 (${placedList.length}개)</h4>
          <div class="pantry-grid">
            ${placedList.map((pg) => {
              const info = this.world.getGearInfo(pg.gearId);
              return `
                <div class="pantry-card">
                  <span>${info?.icon || '⛺'} ${escHtml(info?.name || pg.gearId)}</span>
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
      } else {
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
                    ${maxedTool ? '보유 완료' : `✨ ${g.price}P 해금`}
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
      }
    }

    _renderMapModal(el) {
      const s = this.world.state;

      el.innerHTML = `
        <p class="helper-note">
          🚙 현재 캠퍼 레벨 <strong>Lv.${s.level}</strong> · 자연친화도 <strong>🌱 ${s.harmony}</strong>
          (박지 정리·동물 교감·별 관측을 통해 자연친화도가 오르면 숨겨진 비경 노지가 열립니다!)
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
                      ${unlocked ? '🚙 클린 철수 & 이동' : '미해금'}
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
      titleEl.textContent = '🌌 노지 밤하늘 별자리 관측';

      const isNight = this.world.isNightTime();
      const cloudy = this.world.state.weather === 'rain' || this.world.state.weather === 'snow';
      const season = this.world.getSeasonName();

      if (!isNight) {
        bodyEl.innerHTML = `
          <div class="sky-day-notice">
            <div style="font-size:44px;margin-bottom:10px;">🌅</div>
            <h3>아직 하늘이 밝아 별빛이 숨어 있습니다</h3>
            <p>밤 19시 20분 이후 ~ 새벽 5시 30분 사이에 밤하늘을 올려다보면 계절별 별자리와 은하수를 관측할 수 있습니다.</p>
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
            <p>오늘 밤은 별 대신 타프 위로 떨어지는 빗소리에 귀 기울이는 우중·설중캠핑의 밤입니다.</p>
          </div>
        `;
        return;
      }

      const visibleStars = window.NojiData.STARS.filter((st) => {
        if (st.special === 'starfall') return this.world.state.weather === 'starfall';
        return st.season === 'all' || st.season === season;
      });

      bodyEl.innerHTML = `
        <p class="helper-note">🔭 맑은 <strong>${season}</strong> 밤하늘입니다! 반짝이는 별자리를 클릭해 관측 도감에 기록해보세요.</p>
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
            <input type="text" id="custom-diary-input" maxlength="100" placeholder="오늘의 노지 감성이나 기억하고 싶은 순간을 직접 적어보세요..." />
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
                <div class="card-desc">${cnt ? escHtml(info.desc) : '다양한 노지의 여울·계곡·바다에서 낚싯대를 드리워보세요.'}</div>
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
                <div class="card-desc">${cnt ? escHtml(info.desc) : '박지를 깨끗이 유지(LNT)하고 새벽·밤·설산 등 다양한 환경을 지켜보세요.'}</div>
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

    _renderSettingsModal(el) {
      el.innerHTML = `
        <div class="section-box">
          <h4>🎮 조작 방법 & 야간 서바이벌 가이드</h4>
          <ul class="guide-list">
            <li><strong>이동 / 조사</strong>: <code>WASD</code> 또는 <code>방향키</code>, 마우스 클릭 이동 · 오브젝트에서 <code>Space</code></li>
            <li><strong>야간 후레쉬</strong>: <code>F</code> 키 또는 상단 <code>🔦 후레쉬</code> 버튼 (마우스 커서 방향으로 빛줄기를 비춥니다! 방전 시 지프차에서 충전)</li>
            <li><strong>야간 멧돼지(🐗)</strong>: 밤에 출현! 가까이 올 때 <code>Space</code> 또는 클릭으로 <strong>도끼를 휘둘러 퇴치</strong>하거나 멀리 도망치세요.</li>
            <li><strong>반달가슴곰(🐻)</strong>: 도끼가 통하지 않습니다! 무조건 <strong>내 오프로드 지프(🚙)</strong>로 달려가 탑승해야 중환자실행을 면합니다!</li>
            <li><strong>이웃 캠퍼(🏕️)</strong>: 박지에서 멀찍이 떨어진 곳에 간헐적으로 찾아오는 다른 캠퍼에게 다가가 <strong>같이 먹고 마실 수 있습니다</strong>.</li>
          </ul>
        </div>

        <div class="section-box">
          <h4>🌙 이벤트 즉시 체험 & 타이틀 화면</h4>
          <div class="settings-btn-row">
            <button class="btn-small btn-warm" id="btn-test-night">🌑 깊은 밤(21:30) 전환</button>
            <button class="btn-small" id="btn-test-boar">🐗 밤 멧돼지 습격 체험</button>
            <button class="btn-small" id="btn-test-bear">🐻 반달가슴곰 대피 체험</button>
            <button class="btn-small" id="btn-test-npc">🏕️ 이웃 캠퍼 NPC 초대</button>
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

      el.querySelector('#btn-test-night')?.addEventListener('click', () => {
        this.world.state.timeOfDay = 21.5;
        this.closeModal();
        this.showToast('🌑 밤 21시 30분이 되었습니다! [F] 키로 후레쉬를 켜고 어둠 속을 비춰보세요.');
        this.updateHUD();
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
      el.querySelector('#btn-test-npc')?.addEventListener('click', () => {
        this.world.npcVisit = null;
        this.world._spawnNPCCamp();
        this.closeModal();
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
