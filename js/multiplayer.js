// ============================================================================
// 솔바람 노지 (Pinewind Wild Camp) - Real-Time P2P Co-op Multiplayer (v5.5 Same-Screen Edition)
// - 별도 유료 서버 없이 GitHub Pages 정적 호스팅에서 즉시 작동하는 WebRTC P2P (PeerJS) 멀티플레이!
// - 접속 즉시 방장과 게스트가 [동일 노지 · 동일 시간/날씨 · 동일 텐트/모닥불 · 바로 옆자리 한 화면]에 합류!!
// - 동반 카메라 프레이밍 + 화면 밖 친구 방향 레이더 + [T] 1초 옆자리 순간합류 지원!
// - 3.0km 랜덤 오프로드 시드 코스 동반 주행 & 진흙탕 [검정 뉴SM5] 함께 밀어서 구출하기!
// ============================================================================
(function () {
  'use strict';

  const ROOM_PREFIX = 'pinewind-noji-v1-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  class NojiMultiplayerManager {
    constructor() {
      this.world = null;
      this.offroad = null;
      this.ui = null;
      this.audio = null;

      this.clientId = 'pw_' + Math.random().toString(36).slice(2, 10);
      this.nick = this._loadSavedNick();
      this.roomCode = '';
      this.isHost = false;
      this.hasSpawnedBesidePeer = false;
      // 'disconnected' | 'connecting' | 'hosting' | 'connected'
      this.status = 'disconnected';
      this.statusDetail = '오프라인 (방 만들기 또는 친구 코드 입력)';

      this.peer = null;
      this.hostConn = null;
      this.guestConns = new Map(); // peerId -> DataConnection (호스트 전용)
      this.bc = null; // BroadcastChannel (동일 기기/브라우저 탭 즉시 연동 브릿지)

      this.peers = new Map(); // clientId -> peerState
      this.lastEventSeq = new Map(); // clientId -> seq (중복 이벤트 방지)
      this.seq = 1;

      this.chatLog = [];
      this.localChat = { text: '', timer: 0 };
      this.syncAccum = 0;
      this.envSyncAccum = 0;
      this.pendingInviteCode = '';
      this.onUiRefresh = null;
    }

    _loadSavedNick() {
      try {
        if (typeof localStorage !== 'undefined') {
          const saved = localStorage.getItem('pinewind_mp_nick');
          if (saved && saved.trim()) return saved.trim().slice(0, 10);
        }
      } catch (_) {}
      return '솔바람캠퍼' + Math.floor(10 + Math.random() * 89);
    }

    setNick(newNick) {
      const cleaned = String(newNick || '').trim().slice(0, 10);
      if (!cleaned) return this.nick;
      this.nick = cleaned;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('pinewind_mp_nick', cleaned);
        }
      } catch (_) {}
      return this.nick;
    }

    init(world, offroad, ui, audio) {
      this.world = world;
      this.offroad = offroad;
      this.ui = ui;
      this.audio = audio;

      // URL 초대 파라미터 (?room=ABCD) 감지 시 타이틀 화면을 즉시 닫고 친구 옆 한 화면으로 자동 합류!
      try {
        if (typeof window !== 'undefined' && window.location && window.location.search) {
          const params = new URLSearchParams(window.location.search);
          const inviteRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
          if (inviteRoom.length >= 4) {
            this.pendingInviteCode = inviteRoom;
            setTimeout(() => {
              if (window.NojiTitleScene && window.NojiTitleScene.active) {
                window.NojiTitleScene.hide();
              }
              this.joinRoom(inviteRoom, this.nick);
              this.ui?.showToast(`📡 친구 초대 링크 감지! [${inviteRoom}] 박지 한 화면으로 자동 합류 중...`);
            }, 250);
          }
        }
      } catch (_) {}

      if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('beforeunload', () => {
          if (this.status !== 'disconnected') {
            this._sendRaw({ type: 'bye', senderId: this.clientId, seq: ++this.seq });
          }
        });
      }
    }

    generateRoomCode() {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      return code;
    }

    isConnected() {
      return (this.status === 'hosting' || this.status === 'connected') && this.peers.size > 0;
    }

    isInRoom() {
      return this.status !== 'disconnected' && Boolean(this.roomCode);
    }

    getPeerList() {
      return Array.from(this.peers.values());
    }

    getInviteUrl() {
      if (!this.roomCode) return '';
      try {
        if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null') {
          const base = window.location.origin + window.location.pathname;
          return `${base}?room=${encodeURIComponent(this.roomCode)}`;
        }
      } catch (_) {}
      return `https://unplugd.github.io/pinewind-wild-camp/?room=${encodeURIComponent(this.roomCode)}`;
    }

    _buildCampSnapshotPayload() {
      const s = this.world?.state;
      const p = s?.player;
      return {
        spotId: s?.currentSpotId || 'hongcheon_river',
        timeOfDay: typeof s?.timeOfDay === 'number' ? Number(s.timeOfDay.toFixed(3)) : 6.0,
        weather: s?.weather || 'clear',
        seasonIndex: typeof s?.seasonIndex === 'number' ? s.seasonIndex : 2,
        placedGear: this.world ? this.world.getPlacedGearList() : [],
        hostX: Math.round(p?.x || 1465),
        hostY: Math.round(p?.y || 1020)
      };
    }

    // ========================================================================
    // 🌟 친구 바로 옆자리(한 화면 중앙!)로 내 캐릭터 & 카메라 즉시 합류
    // ========================================================================
    teleportNextToPeer(peer, silent = false) {
      if (!this.world || !peer) return false;
      if (peer.spotId && peer.spotId !== this.world.state.currentSpotId) {
        this.world.applyMultiplayerCampSync({ spotId: peer.spotId }, this.isHost);
      }

      const p = this.world.state.player;
      p.pose = 'stand';
      p.seatedUid = null;
      p.inJeep = false;
      p.targetX = null;
      p.targetY = null;
      this.world.interiorState.active = false;
      this.world.vistaState.active = false;

      const baseX = typeof peer.x === 'number' ? peer.x : 1465;
      const baseY = typeof peer.y === 'number' ? peer.y : 1020;

      // 친구 우측(+56px) 또는 좌측(-56px) 평지에 나란히 서서 서로 마주보기!
      const candidates = [
        { x: baseX + 56, y: baseY + 8, dir: 6, facing: -1 },
        { x: baseX - 56, y: baseY + 8, dir: 2, facing: 1 },
        { x: baseX, y: baseY + 48, dir: 4, facing: 1 },
        { x: 1465, y: 1020, dir: 6, facing: -1 }
      ];

      let chosen = candidates[0];
      for (let i = 0; i < candidates.length; i++) {
        if (this.world.isWalkable(candidates[i].x, candidates[i].y)) {
          chosen = candidates[i];
          break;
        }
      }

      p.x = chosen.x;
      p.y = chosen.y;
      p.dir = chosen.dir;
      p.facing = chosen.facing;

      peer.renderX = baseX;
      peer.renderY = baseY;

      // 카메라를 두 사람 정중앙으로 즉시 포커싱하여 한 화면에 나란히 잡히도록 설정!
      if (window.NojiRenderer) {
        window.NojiRenderer.cam.x = (p.x + baseX) * 0.5;
        window.NojiRenderer.cam.y = (p.y + baseY) * 0.5 - 34;
      }

      this._sendStateSnapshot();
      if (!silent) {
        this.audio?.playSfx('pickup');
        this.ui?.showToast(`📍 친구 [${peer.nick}]님 바로 옆자리로 합류했습니다!`);
      }
      return true;
    }

    teleportToFirstPeer() {
      const list = this.getPeerList();
      if (list.length === 0) {
        this.ui?.showToast('📡 현재 연결된 멀티플레이 친구가 없습니다. [P] 키로 방을 열거나 참가해보세요!');
        return false;
      }
      return this.teleportNextToPeer(list[0], false);
    }

    // ========================================================================
    // 1. 호스트 방 만들기 (4자리 코드 발급)
    // ========================================================================
    hostRoom(customNick, customCode) {
      if (customNick) this.setNick(customNick);
      this.leaveRoom(true);

      const code = (customCode || this.generateRoomCode()).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      this.roomCode = code;
      this.isHost = true;
      this.hasSpawnedBesidePeer = true;
      if (this.world) this.world.mpSharedLayout = null;
      this.status = 'connecting';
      this.statusDetail = `방 [${code}] 신호 개설 중...`;
      this._openBroadcastChannel(code);

      if (typeof window !== 'undefined' && typeof window.Peer === 'function') {
        try {
          const peerId = ROOM_PREFIX + code;
          const peer = new window.Peer(peerId, {
            config: {
              iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
              ]
            }
          });
          this.peer = peer;

          peer.on('open', () => {
            if (this.peer !== peer) return;
            this.status = this.peers.size > 0 ? 'connected' : 'hosting';
            this.statusDetail = `방 [${code}] 열림! 친구에게 코드나 초대 링크를 보내주세요.`;
            this._pushSystemChat(`🏕️ 멀티 캠프방 [${code}]이 개설되었습니다! 초대 링크를 카톡으로 보내보세요.`);
            this._notifyUI();
          });

          peer.on('connection', (conn) => {
            this._bindHostGuestConn(conn);
          });

          peer.on('error', (err) => {
            if (err && err.type === 'unavailable-id') {
              const retryCode = this.generateRoomCode();
              this.hostRoom(this.nick, retryCode);
              return;
            }
            this.status = this.peers.size > 0 ? 'connected' : 'hosting';
            this.statusDetail = `방 [${code}] 대기 중 (로컬·P2P 하이브리드 모드)`;
            this._notifyUI();
          });
        } catch (_) {
          this.status = 'hosting';
          this.statusDetail = `방 [${code}] 열림 (로컬 브릿지 모드)`;
        }
      } else {
        this.status = 'hosting';
        this.statusDetail = `방 [${code}] 열림! (로컬 멀티 채널 활성화)`;
        this._pushSystemChat(`🏕️ 멀티 캠프방 [${code}]이 개설되었습니다.`);
      }

      const campSnap = this._buildCampSnapshotPayload();
      this._sendRaw({
        type: 'hello',
        senderId: this.clientId,
        seq: ++this.seq,
        nick: this.nick,
        isHost: true,
        ...campSnap
      });

      this._notifyUI();
      return code;
    }

    // ========================================================================
    // 2. 게스트 방 코드 참가하기
    // ========================================================================
    joinRoom(rawCode, customNick) {
      if (customNick) this.setNick(customNick);
      const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (code.length < 4) {
        this.ui?.showToast('⚠️ 4자리 방 코드를 정확히 입력해주세요! (예: K7M4)');
        return false;
      }

      this.leaveRoom(true);
      this.roomCode = code;
      this.isHost = false;
      this.hasSpawnedBesidePeer = false;
      this.status = 'connecting';
      this.statusDetail = `[${code}] 캠프방에 무전 연결 중...`;
      this._openBroadcastChannel(code);

      this._sendRaw({
        type: 'hello',
        senderId: this.clientId,
        seq: ++this.seq,
        nick: this.nick,
        isHost: false,
        spotId: this.world?.state?.currentSpotId || 'hongcheon_river'
      });

      if (typeof window !== 'undefined' && typeof window.Peer === 'function') {
        try {
          const peer = new window.Peer(undefined, {
            config: {
              iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
              ]
            }
          });
          this.peer = peer;

          peer.on('open', () => {
            if (this.peer !== peer) return;
            const conn = peer.connect(ROOM_PREFIX + code, { reliable: true });
            this.hostConn = conn;

            conn.on('open', () => {
              this.status = 'connected';
              this.statusDetail = `[${code}] 캠프방 연결 완료!`;
              conn.send({
                type: 'hello',
                senderId: this.clientId,
                seq: ++this.seq,
                nick: this.nick,
                isHost: false,
                spotId: this.world?.state?.currentSpotId || 'hongcheon_river'
              });
              this._sendStateSnapshot();
              this._notifyUI();
            });

            conn.on('data', (pkt) => {
              this._handlePacket(pkt);
            });

            conn.on('close', () => {
              if (this.peers.size === 0) {
                this.statusDetail = `[${code}] 호스트와의 연결이 종료되었습니다.`;
              }
              this._notifyUI();
            });
          });

          peer.on('error', (err) => {
            if (this.peers.size > 0) return;
            if (err && err.type === 'peer-unavailable') {
              this.statusDetail = `⚠️ [${code}] 방을 찾을 수 없습니다. 친구가 먼저 [방 만들기]를 눌렀는지 확인하세요!`;
              this.ui?.showToast(`⚠️ [${code}] 방을 찾을 수 없습니다! 친구가 먼저 방을 열었는지 확인해주세요.`);
            } else {
              this.statusDetail = `연결 대기 중 (${code})`;
            }
            this._notifyUI();
          });
        } catch (_) {}
      }

      this._notifyUI();
      return true;
    }

    _bindHostGuestConn(conn) {
      conn.on('open', () => {
        this.guestConns.set(conn.peer, conn);
        this.status = 'connected';
        const campSnap = this._buildCampSnapshotPayload();
        conn.send({
          type: 'welcome',
          senderId: this.clientId,
          seq: ++this.seq,
          nick: this.nick,
          isHost: true,
          ...campSnap
        });
        this._sendStateSnapshot();
        this._notifyUI();
      });

      conn.on('data', (pkt) => {
        this._handlePacket(pkt);
        this.guestConns.forEach((otherConn, pid) => {
          if (pid !== conn.peer && otherConn.open) {
            try { otherConn.send(pkt); } catch (_) {}
          }
        });
      });

      conn.on('close', () => {
        this.guestConns.delete(conn.peer);
        if (this.guestConns.size === 0 && this.peers.size === 0 && this.isHost) {
          this.status = 'hosting';
        }
        this._notifyUI();
      });
    }

    _openBroadcastChannel(code) {
      if (this.bc) {
        try { this.bc.close(); } catch (_) {}
        this.bc = null;
      }
      if (typeof BroadcastChannel === 'function') {
        try {
          this.bc = new BroadcastChannel('pinewind_mp_v1_' + code);
          this.bc.onmessage = (ev) => {
            if (ev && ev.data) {
              this._handlePacket(ev.data);
            }
          };
        } catch (_) {
          this.bc = null;
        }
      }
    }

    leaveRoom(silent = false) {
      if (!silent && this.status !== 'disconnected') {
        this._sendRaw({ type: 'bye', senderId: this.clientId, seq: ++this.seq, nick: this.nick });
      }
      if (this.hostConn) {
        try { this.hostConn.close(); } catch (_) {}
        this.hostConn = null;
      }
      this.guestConns.forEach((c) => {
        try { c.close(); } catch (_) {}
      });
      this.guestConns.clear();

      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      if (this.bc) {
        try { this.bc.close(); } catch (_) {}
        this.bc = null;
      }

      if (this.world) {
        this.world.mpSharedLayout = null;
      }
      this.peers.clear();
      this.lastEventSeq.clear();
      this.roomCode = '';
      this.isHost = false;
      this.hasSpawnedBesidePeer = false;
      this.status = 'disconnected';
      this.statusDetail = '오프라인 (방 만들기 또는 친구 코드 입력)';
      if (!silent) {
        this.ui?.showToast('📡 멀티플레이 캠프방 연결을 종료했습니다.');
      }
      this._notifyUI();
    }

    // ========================================================================
    // 3. 패킷 송수신 & 한 화면 즉시 동기화 처리
    // ========================================================================
    _sendRaw(pkt) {
      if (this.bc) {
        try { this.bc.postMessage(pkt); } catch (_) {}
      }
      if (this.isHost) {
        this.guestConns.forEach((conn) => {
          if (conn && conn.open) {
            try { conn.send(pkt); } catch (_) {}
          }
        });
      } else if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send(pkt); } catch (_) {}
      }
    }

    _isDuplicateEvent(senderId, seq) {
      if (!seq) return false;
      const prev = this.lastEventSeq.get(senderId) || 0;
      if (seq <= prev) return true;
      this.lastEventSeq.set(senderId, seq);
      return false;
    }

    _ensurePeerEntry(senderId, nick) {
      let pr = this.peers.get(senderId);
      const isNew = !pr;
      if (!pr) {
        const myP = this.world?.state?.player;
        const initX = (myP?.x || 1465) + 56;
        const initY = (myP?.y || 1020) + 8;
        pr = {
          id: senderId,
          nick: nick || '친구캠퍼',
          spotId: this.world?.state?.currentSpotId || 'hongcheon_river',
          x: initX,
          y: initY,
          renderX: initX,
          renderY: initY,
          vx: 0,
          vy: 0,
          dir: 6,
          facing: -1,
          pose: 'stand',
          flashlightOn: false,
          aimAngle: 0,
          activeVehicle: 'jeep_xj',
          vehicleRot: 0,
          inJeep: false,
          chatText: '',
          chatTimer: 0,
          offroad: { active: false },
          lastSeen: Date.now()
        };
        this.peers.set(senderId, pr);
      } else if (nick) {
        pr.nick = nick;
      }
      pr.lastSeen = Date.now();
      if (this.status === 'hosting' || this.status === 'connecting') {
        this.status = 'connected';
        this.statusDetail = `🟢 방 [${this.roomCode}] 연결됨 (${this.peers.size + 1}명 한 화면 동반 캠핑 중!)`;
      }
      return { peer: pr, isNew };
    }

    _onFirstPeerConnected(peer, pkt) {
      // 타이틀 화면이 열려 있으면 즉시 닫아 캠프 화면 노출!
      if (window.NojiTitleScene && window.NojiTitleScene.active) {
        window.NojiTitleScene.hide();
      }

      // 게스트인 경우 방장의 노지·시간·날씨·텐트/화로 배치 동기화 후 방장 바로 옆자리(+56px)로 이동!
      if (!this.isHost && !this.hasSpawnedBesidePeer) {
        if (pkt && (pkt.placedGear || pkt.spotId)) {
          this.world?.applyMultiplayerCampSync(pkt, false);
        }
        if (typeof pkt?.hostX === 'number') {
          peer.x = pkt.hostX;
          peer.y = pkt.hostY;
          peer.renderX = pkt.hostX;
          peer.renderY = pkt.hostY;
        }
        this.hasSpawnedBesidePeer = true;
        this.teleportNextToPeer(peer, true);
      } else if (this.isHost && this.world) {
        // 방장도 침낭 숙면 중이었다면 일어나서 옆에 나타난 친구를 맞이!
        const p = this.world.state.player;
        if (p.pose === 'sleep') p.pose = 'stand';
        p.dir = 2;
        p.facing = 1;
      }

      // 멀티 대기 모달이 열려 있었다면 자동으로 닫아 두 사람이 한 화면에 서 있는 모습을 즉시 보여줌!
      if (this.ui && this.ui.activeModal === 'multi') {
        this.ui.closeModal();
      }
    }

    _handlePacket(pkt) {
      if (!pkt || typeof pkt !== 'object') return;
      if (!pkt.senderId || pkt.senderId === this.clientId) return;

      if (pkt.type === 'bye') {
        const gone = this.peers.get(pkt.senderId);
        if (gone) {
          this.peers.delete(pkt.senderId);
          this._pushSystemChat(`👋 [${gone.nick}]님이 박지에서 퇴장했습니다.`);
          this.ui?.showToast(`👋 [${gone.nick}]님이 멀티 캠프를 떠났습니다.`);
          if (this.peers.size === 0 && this.isHost) {
            this.status = 'hosting';
            this.statusDetail = `방 [${this.roomCode}] 대기 중 (친구를 기다리는 중)`;
          }
          this._notifyUI();
        }
        return;
      }

      if (pkt.type === 'hello' || pkt.type === 'welcome') {
        if (this._isDuplicateEvent(pkt.senderId, pkt.seq)) return;
        const { peer, isNew } = this._ensurePeerEntry(pkt.senderId, pkt.nick);
        if (pkt.spotId) peer.spotId = pkt.spotId;

        if (pkt.type === 'hello') {
          const campSnap = this._buildCampSnapshotPayload();
          this._sendRaw({
            type: 'welcome',
            senderId: this.clientId,
            seq: ++this.seq,
            nick: this.nick,
            isHost: this.isHost,
            ...campSnap
          });
        }

        if (pkt.isHost || pkt.type === 'welcome') {
          this._onFirstPeerConnected(peer, pkt);
        } else if (isNew && this.isHost) {
          this._onFirstPeerConnected(peer, pkt);
        }

        if (isNew) {
          this.audio?.playSfx('discover');
          this._pushSystemChat(`🎉 [${peer.nick}]님과 같은 노지 한 화면에 합류했습니다! 같이 불멍하거나 오프로드를 달려보세요!`);
          this.ui?.showToast(`🎉 친구 [${peer.nick}]님이 바로 옆자리에 합류했습니다!!`);
        }
        this._sendStateSnapshot();
        this._notifyUI();
        return;
      }

      if (pkt.type === 'camp_sync') {
        if (this._isDuplicateEvent(pkt.senderId, pkt.seq)) return;
        const { peer } = this._ensurePeerEntry(pkt.senderId, pkt.nick);
        if (pkt.spotId) peer.spotId = pkt.spotId;
        this.world?.applyMultiplayerCampSync(pkt, this.isHost);
        if (pkt.spotChanged) {
          peer.x = pkt.hostX || 1465;
          peer.y = pkt.hostY || 1020;
          this.teleportNextToPeer(peer, true);
          this.ui?.showToast(`🗺️ 친구 [${peer.nick}]님과 함께 새 노지 박지 한 화면으로 이동했습니다!`);
        }
        this.ui?.updateHUD();
        return;
      }

      if (pkt.type === 'state') {
        const { peer, isNew } = this._ensurePeerEntry(pkt.senderId, pkt.nick);
        peer.spotId = pkt.spotId || peer.spotId;
        peer.x = typeof pkt.x === 'number' ? pkt.x : peer.x;
        peer.y = typeof pkt.y === 'number' ? pkt.y : peer.y;
        peer.vx = pkt.vx || 0;
        peer.vy = pkt.vy || 0;
        peer.dir = typeof pkt.dir === 'number' ? pkt.dir : 0;
        peer.facing = pkt.facing || 1;
        peer.pose = pkt.pose || 'stand';
        peer.flashlightOn = Boolean(pkt.flashlightOn);
        peer.aimAngle = pkt.aimAngle || 0;
        peer.activeVehicle = pkt.activeVehicle || 'jeep_xj';
        peer.vehicleRot = pkt.vehicleRot || 0;
        peer.inJeep = Boolean(pkt.inJeep);
        peer.offroad = pkt.offroad || { active: false };

        if (isNew || (!this.isHost && !this.hasSpawnedBesidePeer)) {
          peer.renderX = peer.x;
          peer.renderY = peer.y;
          this._onFirstPeerConnected(peer, { spotId: peer.spotId, hostX: peer.x, hostY: peer.y });
          if (isNew) {
            this.audio?.playSfx('discover');
            this._pushSystemChat(`🎉 [${peer.nick}]님과 한 화면으로 연결되었습니다!`);
            this.ui?.showToast(`🎉 친구 [${peer.nick}]님이 바로 옆자리에 나타났습니다!!`);
          }
          this._notifyUI();
        } else if (!this.isHost && peer.spotId && this.world && peer.spotId !== this.world.state.currentSpotId) {
          // 방장이 다른 노지에 있으면 게스트도 자동으로 같은 노지 같은 화면으로 이동!
          this.teleportNextToPeer(peer, true);
          this.ui?.updateHUD();
        }

        // 방장의 시간대·날씨 실시간 동기화 (같은 낮/밤/물안개/비 화면 공유!)
        if (!this.isHost && this.world && typeof pkt.timeOfDay === 'number') {
          if (Math.abs(this.world.state.timeOfDay - pkt.timeOfDay) > 0.25) {
            this.world.state.timeOfDay = pkt.timeOfDay;
          }
          if (pkt.weather && this.world.state.weather !== pkt.weather) {
            this.world.state.weather = pkt.weather;
          }
        }

        if (
          this.offroad &&
          this.offroad.active &&
          peer.offroad.active &&
          peer.offroad.seed === this.offroad.courseSeed
        ) {
          this.offroad.syncRemoteSm5Progress(peer.offroad.sm5X, peer.offroad.sm5Rescued);
        }
        return;
      }

      if (pkt.type === 'chat') {
        if (this._isDuplicateEvent(pkt.senderId, pkt.seq)) return;
        const { peer } = this._ensurePeerEntry(pkt.senderId, pkt.nick);
        const text = String(pkt.text || '').slice(0, 80);
        if (!text) return;
        peer.chatText = text;
        peer.chatTimer = 6.0;
        this.chatLog.push({ nick: peer.nick, text, mine: false, ts: Date.now() });
        if (this.chatLog.length > 30) this.chatLog.shift();
        this.audio?.playSfx('pickup');
        this.ui?.showToast(`💬 [${peer.nick}]: ${text}`);
        this._notifyUI();
        return;
      }

      if (pkt.type === 'offroad_start') {
        if (this._isDuplicateEvent(pkt.senderId, pkt.seq)) return;
        const { peer } = this._ensurePeerEntry(pkt.senderId, pkt.nick);
        const seed = pkt.seed >>> 0;
        this._pushSystemChat(`⛰️ [${peer.nick}]님이 3.0km 랜덤 오프로드 코스(#${(seed % 9000) + 1000})를 출발했습니다!`);

        if (window.NojiTitleScene && window.NojiTitleScene.active) {
          window.NojiTitleScene.hide();
        }
        if (this.offroad && (!this.offroad.active || this.offroad.courseSeed !== seed)) {
          this.ui?.showToast(`⛰️ [${peer.nick}]님과 똑같은 랜덤 오프로드 코스로 동반 출발합니다!! 검정 뉴SM5도 같이 밀어주세요!`);
          this.offroad.open(null, seed);
        }
        this._notifyUI();
        return;
      }

      if (pkt.type === 'action') {
        if (this._isDuplicateEvent(pkt.senderId, pkt.seq)) return;
        const { peer } = this._ensurePeerEntry(pkt.senderId, pkt.nick);
        if (pkt.action === 'burn_tent') {
          this.ui?.showToast(`🔥 [${peer.nick}]님이 알박기·민폐 텐트에 통쾌하게 불을 질렀습니다!!`);
          if (this.world?.nuisanceEvent && this.world.nuisanceEvent.active && !this.world.nuisanceEvent.burning) {
            this.world.burnNuisanceTent(true);
          }
        }
      }
    }

    syncSpotWithPeer(spotId, friendNick) {
      if (!this.world || !spotId) return false;
      const peer = this.getPeerList().find((p) => p.spotId === spotId) || this.getPeerList()[0];
      this.world.applyMultiplayerCampSync({ spotId }, this.isHost);
      if (peer) this.teleportNextToPeer(peer, true);
      this.ui?.showToast(`🗺️ 친구 [${friendNick || '캠퍼'}]님이 야영 중인 한 화면으로 합류했습니다!`);
      this.ui?.updateHUD();
      return true;
    }

    broadcastCampSync(spotChanged = false) {
      if (this.status === 'disconnected' || !this.world) return;
      const snap = this._buildCampSnapshotPayload();
      this._sendRaw({
        type: 'camp_sync',
        senderId: this.clientId,
        seq: ++this.seq,
        nick: this.nick,
        spotChanged: Boolean(spotChanged),
        ...snap
      });
    }

    sendChat(rawText) {
      const text = String(rawText || '').trim().slice(0, 80);
      if (!text) return false;
      this.localChat.text = text;
      this.localChat.timer = 6.0;
      this.chatLog.push({ nick: this.nick, text, mine: true, ts: Date.now() });
      if (this.chatLog.length > 30) this.chatLog.shift();

      if (this.status !== 'disconnected') {
        this._sendRaw({
          type: 'chat',
          senderId: this.clientId,
          seq: ++this.seq,
          nick: this.nick,
          text
        });
      }
      this.audio?.playSfx('pickup');
      this._notifyUI();
      return true;
    }

    broadcastOffroadStart(seed) {
      if (this.status === 'disconnected') return;
      this._sendRaw({
        type: 'offroad_start',
        senderId: this.clientId,
        seq: ++this.seq,
        nick: this.nick,
        seed: seed >>> 0
      });
    }

    broadcastAction(action, payload) {
      if (this.status === 'disconnected') return;
      this._sendRaw({
        type: 'action',
        senderId: this.clientId,
        seq: ++this.seq,
        nick: this.nick,
        action,
        payload: payload || null
      });
    }

    _pushSystemChat(text) {
      this.chatLog.push({ nick: '📡 무전채널', text, system: true, ts: Date.now() });
      if (this.chatLog.length > 30) this.chatLog.shift();
    }

    _notifyUI() {
      if (typeof this.onUiRefresh === 'function') {
        this.onUiRefresh();
      }
      this.ui?.updateHUD();
    }

    _sendStateSnapshot() {
      if (!this.world || this.status === 'disconnected') return;
      const s = this.world.state;
      const p = s.player;
      const off = this.offroad;

      const pkt = {
        type: 'state',
        senderId: this.clientId,
        nick: this.nick,
        spotId: s.currentSpotId,
        timeOfDay: Number((s.timeOfDay || 6).toFixed(2)),
        weather: s.weather || 'clear',
        x: Math.round(p.x),
        y: Math.round(p.y),
        vx: Math.round(p.vx || 0),
        vy: Math.round(p.vy || 0),
        dir: p.dir || 0,
        facing: p.facing || 1,
        pose: p.pose || 'stand',
        flashlightOn: Boolean(p.flashlightOn && (p.flashlightBattery || 0) > 0),
        aimAngle: Number((p.aimAngle || 0).toFixed(2)),
        activeVehicle: s.activeVehicle || 'jeep_xj',
        vehicleRot: s.vehicleRot || 0,
        inJeep: Boolean(p.inJeep),
        offroad: (off && off.active)
          ? {
            active: true,
            seed: off.courseSeed,
            vehId: off.car.vehId,
            x: Math.round(off.car.x),
            y: Math.round(off.car.y),
            pitch: Number((off.car.pitch || 0).toFixed(3)),
            wheelAngle: Number((off.car.wheelAngle || 0).toFixed(2)),
            diffLock: off.car.diffLockTimer > 0,
            sm5X: Math.round(off.sm5.x),
            sm5Rescued: Boolean(off.sm5.rescued)
          }
          : { active: false }
      };

      this._sendRaw(pkt);
    }

    update(dt) {
      if (this.localChat.timer > 0) {
        this.localChat.timer = Math.max(0, this.localChat.timer - dt);
      }

      const now = Date.now();
      this.peers.forEach((pr, id) => {
        if (pr.chatTimer > 0) {
          pr.chatTimer = Math.max(0, pr.chatTimer - dt);
        }
        const lerp = Math.min(1, dt * 12);
        pr.renderX += (pr.x - pr.renderX) * lerp;
        pr.renderY += (pr.y - pr.renderY) * lerp;

        if (now - pr.lastSeen > 18000) {
          this.peers.delete(id);
          this._notifyUI();
        }
      });

      if (this.status !== 'disconnected') {
        this.syncAccum += dt;
        if (this.syncAccum >= 0.075) {
          this.syncAccum = 0;
          this._sendStateSnapshot();
        }
        if (this.isHost && this.peers.size > 0) {
          this.envSyncAccum += dt;
          if (this.envSyncAccum >= 4.0) {
            this.envSyncAccum = 0;
            this.broadcastCampSync(false);
          }
        }
      }
    }
  }

  window.NojiMultiplayer = new NojiMultiplayerManager();
})();
