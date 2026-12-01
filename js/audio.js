// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Procedural Web Audio ASMR & SFX Engine
// 외부 오디오 파일 없이 순수 Web Audio 합성으로 구현한 자연 ASMR 믹서
// ============================================================================
(function () {
  'use strict';

  class NojiAudioEngine {
    constructor() {
      this.ctx = null;
      this.initialized = false;
      this.muted = false;

      // 사용자 설정 볼륨 (0.0 ~ 1.0)
      this.userMix = {
        master: 0.75,
        fire: 0.80,
        rain: 0.75,
        wind: 0.55,
        water: 0.60,
        nature: 0.60,
        music: 0.45
      };

      // 월드 환경 가중치 (0.0 ~ 1.0, 매 프레임/초마다 스무딩)
      this.envFactor = {
        fire: 0,
        rain: 0,
        underTarp: 0,
        wind: 0.25,
        water: 0.35,
        isBeach: false,
        isNight: false,
        snow: 0
      };

      this.nodes = {};
      this.timers = {
        crackle: 0,
        tarpDrop: 0,
        natureCall: 3,
        musicChord: 2
      };

      // 어쿠스틱 핑거피킹 코드 진행 (Fmaj7 - Cmaj7 - Dm9 - Bbmaj7 감성 보이싱)
      this.chordProg = [
        [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
        [130.81, 196.00, 246.94, 293.66, 392.00], // Cmaj9
        [146.83, 220.00, 261.63, 329.63, 440.00], // Dm7(9)
        [116.54, 174.61, 220.00, 261.63, 349.23]  // Bbmaj9
      ];
      this.chordIndex = 0;
    }

    init() {
      if (this.initialized) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
      } catch (e) {
        return;
      }

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.userMix.master;
      this.masterGain.connect(this.ctx.destination);

      // 부드러운 핑크/브라운 노이즈 버퍼 생성 (5초 루프, 이음매 스무딩)
      this.pinkBuffer = this._createNoiseBuffer('pink', 5.0);
      this.brownBuffer = this._createNoiseBuffer('brown', 5.0);

      this._setupContinuousLayers();
      this.initialized = true;
    }

    _createNoiseBuffer(type, seconds) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = this.ctx.createBuffer(2, len, sr);

      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        let lastOut = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          if (type === 'brown') {
            lastOut = (lastOut + 0.02 * white) / 1.02;
            data[i] = lastOut * 2.8;
          } else {
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
            b6 = white * 0.115926;
          }
        }
        // 루프 경계 크로스페이드 (클릭 노이즈 완벽 방지)
        const fade = Math.floor(sr * 0.08);
        for (let i = 0; i < fade; i++) {
          const t = i / fade;
          data[i] = data[i] * t + data[len - fade + i] * (1 - t);
        }
      }
      return buf;
    }

    _setupContinuousLayers() {
      const ctx = this.ctx;

      // 1) 모닥불 따뜻한 저음 잉걸불 (Ember Bed)
      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = this.brownBuffer;
      fireSrc.loop = true;
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 210;
      const fireGain = ctx.createGain();
      fireGain.gain.value = 0;
      fireSrc.connect(fireFilter).connect(fireGain).connect(this.masterGain);
      fireSrc.start();

      // 2) 우중캠핑 빗소리 (Soft Rain)
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = this.pinkBuffer;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1050;
      rainFilter.Q.value = 0.55;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter).connect(rainGain).connect(this.masterGain);
      rainSrc.start();

      // 3) 솔바람 소리 (Pine Wind with Slow LFO)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = this.pinkBuffer;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.4;
      const windLfo = ctx.createOscillator();
      windLfo.frequency.value = 0.085;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 130;
      windLfo.connect(windLfoGain).connect(windFilter.frequency);
      windLfo.start();
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter).connect(windGain).connect(this.masterGain);
      windSrc.start();

      // 4) 강물 여울 / 해변 파도 소리 (Stream / Surf)
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = this.brownBuffer;
      waterSrc.loop = true;
      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 520;
      waterFilter.Q.value = 0.7;
      const waterLfo = ctx.createOscillator();
      waterLfo.frequency.value = 0.14;
      const waterLfoGain = ctx.createGain();
      waterLfoGain.gain.value = 180;
      waterLfo.connect(waterLfoGain).connect(waterFilter.frequency);
      waterLfo.start();
      const waterGain = ctx.createGain();
      waterGain.gain.value = 0;
      waterSrc.connect(waterFilter).connect(waterGain).connect(this.masterGain);
      waterSrc.start();

      this.nodes = {
        fireGain,
        rainGain,
        rainFilter,
        windGain,
        windLfo,
        waterGain,
        waterFilter,
        waterLfo
      };
    }

    setMix(channel, value) {
      this.userMix[channel] = Math.max(0, Math.min(1, value));
      if (channel === 'master' && this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.userMix.master,
          this.ctx.currentTime,
          0.08
        );
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.userMix.master,
          this.ctx.currentTime,
          0.08
        );
      }
      return this.muted;
    }

    update(dt, env) {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
      if (env) {
        Object.assign(this.envFactor, env);
      }

      const now = this.ctx.currentTime;
      const n = this.nodes;

      // 연속 레이어 게인 스무딩
      const targetFire = this.envFactor.fire * this.userMix.fire * 0.24;
      n.fireGain.gain.setTargetAtTime(targetFire, now, 0.25);

      const targetRain = this.envFactor.rain * this.userMix.rain * 0.28;
      n.rainGain.gain.setTargetAtTime(targetRain, now, 0.35);
      // 타프/텐트 아래에 들어가면 빗소리가 아늑하고 포근하게 먹먹해짐!
      const rainCutoff = this.envFactor.underTarp > 0.5 ? 680 : 1200;
      n.rainFilter.frequency.setTargetAtTime(rainCutoff, now, 0.4);

      const targetWind = this.envFactor.wind * this.userMix.wind * 0.16;
      n.windGain.gain.setTargetAtTime(targetWind, now, 0.4);

      const targetWater = this.envFactor.water * this.userMix.water * (this.envFactor.isBeach ? 0.26 : 0.17);
      n.waterGain.gain.setTargetAtTime(targetWater, now, 0.4);
      n.waterLfo.frequency.setTargetAtTime(this.envFactor.isBeach ? 0.11 : 0.26, now, 0.5);
      n.waterFilter.frequency.setTargetAtTime(this.envFactor.isBeach ? 380 : 610, now, 0.5);

      if (this.muted) return;

      // 1) 장작불 타닥거리는 소리 (Organic Crackle)
      if (this.envFactor.fire > 0.08 && this.userMix.fire > 0.02) {
        this.timers.crackle -= dt;
        if (this.timers.crackle <= 0) {
          this._playFireCrackle(this.envFactor.fire * this.userMix.fire);
          this.timers.crackle = 0.07 + Math.random() * (0.42 / Math.max(0.25, this.envFactor.fire));
        }
      }

      // 2) 타프 위 토독토독 빗방울 소리 (Tarp Raindrops)
      if (this.envFactor.rain > 0.1 && this.envFactor.underTarp > 0.3 && this.userMix.rain > 0.02) {
        this.timers.tarpDrop -= dt;
        if (this.timers.tarpDrop <= 0) {
          this._playTarpDrop(this.envFactor.rain * this.userMix.rain);
          this.timers.tarpDrop = 0.06 + Math.random() * 0.18;
        }
      }

      // 3) 산새 지저귐 / 밤 귀뚜라미 & 부엉이
      if (this.userMix.nature > 0.03 && this.envFactor.rain < 0.65) {
        this.timers.natureCall -= dt;
        if (this.timers.natureCall <= 0) {
          if (this.envFactor.isNight) {
            if (Math.random() < 0.26) {
              this._playOwlHoot(this.userMix.nature * 0.22);
            } else {
              this._playCricketTrill(this.userMix.nature * 0.12);
            }
            this.timers.natureCall = 4.5 + Math.random() * 8.0;
          } else if (this.envFactor.snow < 0.4) {
            this._playBirdChirp(this.userMix.nature * 0.18);
            this.timers.natureCall = 3.8 + Math.random() * 7.5;
          } else {
            this.timers.natureCall = 6.0;
          }
        }
      }

      // 4) 잔잔한 노지 어쿠스틱 앰비언트 선율
      if (this.userMix.music > 0.03) {
        this.timers.musicChord -= dt;
        if (this.timers.musicChord <= 0) {
          this._playAmbientGuitarPhrase(this.userMix.music * 0.20);
          this.timers.musicChord = 7.5 + Math.random() * 6.5;
        }
      }
    }

    _playFireCrackle(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      // 짧은 나무 틱/타닥 공명
      const isSnap = Math.random() < 0.22;
      filter.type = 'bandpass';
      filter.frequency.value = isSnap ? (1400 + Math.random() * 1800) : (600 + Math.random() * 900);
      filter.Q.value = isSnap ? 3.2 : 1.5;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isSnap ? 900 + Math.random() * 800 : 280 + Math.random() * 320, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.035);

      const amp = Math.min(0.16, vol * (isSnap ? 0.14 : 0.07) * (0.5 + Math.random() * 0.6));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (isSnap ? 0.045 : 0.03));

      osc.connect(filter).connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    _playTarpDrop(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      const base = 260 + Math.random() * 280;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.045);

      const amp = Math.min(0.08, vol * 0.055 * (0.4 + Math.random() * 0.6));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    _playBirdChirp(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = 2 + Math.floor(Math.random() * 2);
      const baseFreq = 1650 + Math.random() * 750;

      for (let i = 0; i < notes; i++) {
        const t = now + i * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const f1 = baseFreq * (1 + (i % 2) * 0.15);
        osc.frequency.setValueAtTime(f1, t);
        osc.frequency.exponentialRampToValueAtTime(f1 * 1.18, t + 0.07);
        osc.frequency.exponentialRampToValueAtTime(f1 * 0.96, t + 0.13);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol * 0.12, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

        osc.connect(gain).connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.15);
      }
    }

    _playCricketTrill(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 3650 + (i % 2) * 45;

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol * 0.06, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

        osc.connect(gain).connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.055);
      }
    }

    _playOwlHoot(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const pattern = [
        { offset: 0, dur: 0.42, fStart: 355, fEnd: 330 },
        { offset: 0.65, dur: 0.68, fStart: 335, fEnd: 292 }
      ];
      pattern.forEach((p) => {
        const t = now + p.offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.fStart, t);
        osc.frequency.linearRampToValueAtTime(p.fEnd, t + p.dur);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol * 0.18, t + 0.09);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);

        osc.connect(gain).connect(this.masterGain);
        osc.start(t);
        osc.stop(t + p.dur + 0.05);
      });
    }

    _playAmbientGuitarPhrase(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const chord = this.chordProg[this.chordIndex % this.chordProg.length];
      this.chordIndex++;

      // 아르페지오로 부드럽게 3~4음 튕기기
      const indices = [0, 1, 2, 4];
      if (Math.random() < 0.4) indices.push(3);

      indices.forEach((idx, step) => {
        const freq = chord[idx];
        const t = now + step * (0.36 + Math.random() * 0.12);
        this._pluckNote(freq, t, 2.8, vol * (step === 0 ? 0.55 : 0.42));
      });
    }

    _pluckNote(freq, startTime, duration, amp) {
      const ctx = this.ctx;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.value = freq;
      osc2.frequency.value = freq * 2;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, startTime);
      filter.frequency.exponentialRampToValueAtTime(360, startTime + duration);

      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.15;

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(amp, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc1.connect(filter);
      osc2.connect(osc2Gain).connect(filter);
      filter.connect(gain).connect(this.masterGain);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration + 0.05);
      osc2.stop(startTime + duration + 0.05);
    }

    // ========================================================================
    // 감성 효과음 (SFX)
    // ========================================================================
    playSfx(type) {
      if (!this.initialized) this.init();
      if (!this.ctx || this.muted) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;

      switch (type) {
        case 'chop': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(195, now);
          osc.frequency.exponentialRampToValueAtTime(62, now + 0.11);
          gain.gain.setValueAtTime(0.24, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.14);
          break;
        }
        case 'spark': {
          for (let i = 0; i < 3; i++) {
            const t = now + i * 0.03;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(2200 + i * 500, t);
            osc.frequency.exponentialRampToValueAtTime(900, t + 0.04);
            gain.gain.setValueAtTime(0.07, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
            osc.connect(gain).connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 0.05);
          }
          break;
        }
        case 'fireLight': {
          const src = ctx.createBufferSource();
          src.buffer = this.brownBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(220, now);
          filter.frequency.exponentialRampToValueAtTime(680, now + 0.25);
          filter.frequency.exponentialRampToValueAtTime(200, now + 0.65);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.25, now + 0.15);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
          src.connect(filter).connect(gain).connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.72);
          break;
        }
        case 'splash': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(590, now + 0.09);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.2);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.24);
          break;
        }
        case 'bite': {
          [523.25, 659.25].forEach((f, idx) => {
            const t = now + idx * 0.09;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = f;
            gain.gain.setValueAtTime(0.13, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            osc.connect(gain).connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 0.15);
          });
          break;
        }
        case 'cook': {
          const src = ctx.createBufferSource();
          src.buffer = this.pinkBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1800;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.14, now + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          src.connect(filter).connect(gain).connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.68);
          this._pluckNote(523.25, now + 0.2, 0.9, 0.10);
          this._pluckNote(659.25, now + 0.35, 1.1, 0.11);
          break;
        }
        case 'place': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(260, now);
          osc.frequency.exponentialRampToValueAtTime(380, now + 0.08);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.11);
          break;
        }
        case 'discover': {
          [440, 554.37, 659.25, 880].forEach((f, i) => {
            this._pluckNote(f, now + i * 0.11, 1.4, 0.11);
          });
          break;
        }
        case 'flashlight': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(1450, now);
          osc.frequency.exponentialRampToValueAtTime(520, now + 0.025);
          gain.gain.setValueAtTime(0.09, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.035);
          break;
        }
        case 'boarSnort': {
          [0, 0.16].forEach((off) => {
            const t = now + off;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(125, t);
            osc.frequency.exponentialRampToValueAtTime(72, t + 0.12);
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 340;
            gain.gain.setValueAtTime(0.22, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            osc.connect(filter).connect(gain).connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 0.15);
          });
          break;
        }
        case 'bearRoar': {
          const osc = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc2.type = 'triangle';
          osc.frequency.setValueAtTime(148, now);
          osc.frequency.linearRampToValueAtTime(68, now + 0.85);
          osc2.frequency.setValueAtTime(76, now);
          osc2.frequency.linearRampToValueAtTime(48, now + 0.85);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(420, now);
          filter.frequency.exponentialRampToValueAtTime(170, now + 0.85);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.32, now + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
          osc.connect(filter);
          osc2.connect(filter);
          filter.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc2.start(now);
          osc.stop(now + 0.92);
          osc2.stop(now + 0.92);
          break;
        }
        case 'hit': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(170, now);
          osc.frequency.exponentialRampToValueAtTime(45, now + 0.18);
          gain.gain.setValueAtTime(0.28, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.22);
          break;
        }
        case 'carLock': {
          // 묵직한 차 문 닫힘 + 삑삑 잠금음
          const door = ctx.createOscillator();
          const dGain = ctx.createGain();
          door.type = 'triangle';
          door.frequency.setValueAtTime(140, now);
          door.frequency.exponentialRampToValueAtTime(42, now + 0.12);
          dGain.gain.setValueAtTime(0.28, now);
          dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          door.connect(dGain).connect(this.masterGain);
          door.start(now);
          door.stop(now + 0.15);

          [0.18, 0.30].forEach((off) => {
            const t = now + off;
            const beep = ctx.createOscillator();
            const bGain = ctx.createGain();
            beep.type = 'sine';
            beep.frequency.value = 2150;
            bGain.gain.setValueAtTime(0.10, t);
            bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
            beep.connect(bGain).connect(this.masterGain);
            beep.start(t);
            beep.stop(t + 0.08);
          });
          break;
        }
        case 'cheers': {
          // 머그/잔 부딪히는 맑은 소리 + 따뜻한 코드
          const clink = ctx.createOscillator();
          const cGain = ctx.createGain();
          clink.type = 'sine';
          clink.frequency.setValueAtTime(1920, now);
          clink.frequency.exponentialRampToValueAtTime(2480, now + 0.06);
          cGain.gain.setValueAtTime(0.11, now);
          cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          clink.connect(cGain).connect(this.masterGain);
          clink.start(now);
          clink.stop(now + 0.2);
          [392.00, 493.88, 587.33].forEach((f, i) => {
            this._pluckNote(f, now + 0.12 + i * 0.09, 1.3, 0.10);
          });
          break;
        }
        case 'icuBeep': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 980;
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.12);
          break;
        }
        case 'detectorSlow':
        case 'detectorFast': {
          const fast = type === 'detectorFast';
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(fast ? 1680 : 1040, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(fast ? 0.11 : 0.07, now + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.001, now + (fast ? 0.065 : 0.09));
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.10);
          break;
        }
        case 'ufoHum': {
          const osc = ctx.createOscillator();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(420, now);
          osc.frequency.linearRampToValueAtTime(620, now + 0.55);
          lfo.frequency.value = 9;
          lfoGain.gain.value = 55;
          lfo.connect(lfoGain).connect(osc.frequency);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.14, now + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          osc.connect(gain).connect(this.masterGain);
          lfo.start(now);
          osc.start(now);
          lfo.stop(now + 0.68);
          osc.stop(now + 0.68);
          break;
        }
        case 'cameraShutter': {
          const src = ctx.createBufferSource();
          src.buffer = this.pinkBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 2400;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          src.connect(filter).connect(gain).connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.06);
          this._pluckNote(1174.66, now + 0.06, 0.25, 0.06);
          break;
        }
        case 'dogBark': {
          [0, 0.15].forEach((off) => {
            const t = now + off;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(340, t);
            osc.frequency.exponentialRampToValueAtTime(490, t + 0.04);
            osc.frequency.exponentialRampToValueAtTime(190, t + 0.11);
            gain.gain.setValueAtTime(0.16, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            osc.connect(gain).connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 0.13);
          });
          break;
        }
        case 'radioStatic': {
          const src = ctx.createBufferSource();
          src.buffer = this.pinkBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(900, now);
          filter.frequency.linearRampToValueAtTime(2100, now + 0.22);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          src.connect(filter).connect(gain).connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.26);
          break;
        }
        case 'guitarStrum': {
          const chords = [
            [261.63, 329.63, 392.00, 523.25, 587.33],
            [196.00, 246.94, 293.66, 392.00, 587.33],
            [220.00, 261.63, 329.63, 392.00, 493.88],
            [174.61, 261.63, 349.23, 440.00, 523.25]
          ];
          this._chordIdx = ((this._chordIdx || 0) + 1) % chords.length;
          const notes = chords[this._chordIdx];
          notes.forEach((f, idx) => {
            this._pluckNote(f, now + idx * 0.045, 2.2, 0.11);
          });
          break;
        }
        case 'spiritChime': {
          [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => {
            this._pluckNote(f, now + i * 0.09, 1.8, 0.09);
          });
          break;
        }
        case 'siren': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          [0, 0.28, 0.56, 0.84].forEach((off, idx) => {
            osc.frequency.setValueAtTime(idx % 2 === 0 ? 690 : 960, now + off);
          });
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.14, now + 0.05);
          gain.gain.setValueAtTime(0.12, now + 0.92);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.12);
          osc.connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 1.14);
          break;
        }
        case 'whistle': {
          const osc = ctx.createOscillator();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2750, now);
          lfo.frequency.value = 28;
          lfoGain.gain.value = 120;
          lfo.connect(lfoGain).connect(osc.frequency);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.15, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
          osc.connect(gain).connect(this.masterGain);
          lfo.start(now);
          osc.start(now);
          lfo.stop(now + 0.38);
          osc.stop(now + 0.38);
          break;
        }
        case 'torchRoar': {
          const src = ctx.createBufferSource();
          src.buffer = this.pinkBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(920, now);
          filter.frequency.exponentialRampToValueAtTime(260, now + 0.72);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.28, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
          src.connect(filter).connect(gain).connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.76);
          break;
        }
        case 'engineRev': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(68, now);
          osc.frequency.linearRampToValueAtTime(118, now + 0.16);
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 340;
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(filter).connect(gain).connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.23);
          break;
        }
        case 'mudSplash': {
          const src = ctx.createBufferSource();
          src.buffer = this.pinkBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(360, now);
          filter.frequency.linearRampToValueAtTime(180, now + 0.16);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          src.connect(filter).connect(gain).connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.19);
          break;
        }
        case 'hornTow': {
          [349.23, 440.00].forEach((freq) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.11, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(gain).connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 0.25);
          });
          break;
        }
        case 'pickup':
        default: {
          this._pluckNote(587.33, now, 0.45, 0.09);
          break;
        }
      }
    }
  }

  window.NojiAudio = new NojiAudioEngine();
})();
