import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useVoiceChat, GOOGLE_STUN_CONFIG } from '../../src/network/useVoiceChat';
import { ServerMessage } from '../../server/types';

function runHook<T>(hookFn: () => T) {
  const internals = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const oldH = internals?.H;

  const stateMap = new Map<number, any>();
  const stateSetters = new Map<number, (v: any) => void>();
  let stateIdx = 0;
  const refMap = new Map<number, any>();
  let refIdx = 0;

  if (internals) {
    internals.H = {
      useState: (init: any) => {
        const idx = stateIdx++;
        if (!stateMap.has(idx)) {
          stateMap.set(idx, typeof init === 'function' ? init() : init);
        }
        const val = stateMap.get(idx);
        const setter = (updater: any) => {
          const nextVal = typeof updater === 'function' ? updater(stateMap.get(idx)) : updater;
          stateMap.set(idx, nextVal);
        };
        stateSetters.set(idx, setter);
        return [val, setter];
      },
      useEffect: () => {},
      useCallback: (fn: any) => fn,
      useMemo: (fn: any) => fn(),
      useRef: (init: any) => {
        const idx = refIdx++;
        if (!refMap.has(idx)) {
          refMap.set(idx, { current: init });
        }
        return refMap.get(idx);
      },
    };
  }

  try {
    hookFn();
  } finally {
    if (internals && oldH) {
      internals.H = oldH;
    }
  }

  return {
    get current() {
      stateIdx = 0;
      refIdx = 0;
      if (internals) {
        internals.H = {
          useState: (_init: any) => {
            const idx = stateIdx++;
            const val = stateMap.get(idx);
            const setter = stateSetters.get(idx)!;
            return [val, setter];
          },
          useEffect: () => {},
          useCallback: (fn: any) => fn,
          useMemo: (fn: any) => fn(),
          useRef: (init: any) => {
            const idx = refIdx++;
            if (!refMap.has(idx)) {
              refMap.set(idx, { current: init });
            }
            return refMap.get(idx);
          },
        };
      }
      try {
        return hookFn();
      } finally {
        if (internals && oldH) {
          internals.H = oldH;
        }
      }
    },
  };
}

describe('useVoiceChat Hook & WebRTC Signaling Logic', () => {
  it('exports Google STUN configuration with free public STUN servers', () => {
    expect(GOOGLE_STUN_CONFIG.iceServers).toBeDefined();
    const urls = GOOGLE_STUN_CONFIG.iceServers?.flatMap((s) => s.urls);
    expect(urls).toContain('stun:stun.l.google.com:19302');
    expect(urls).toContain('stun:stun1.l.google.com:19302');
  });

  it('initializes in muted and non-voice active state', () => {
    const hook = runHook(() =>
      useVoiceChat({
        myPlayerId: 'p-1',
        isHost: false,
      })
    );

    expect(hook.current.isVoiceActive).toBe(false);
    expect(hook.current.isMuted).toBe(true);
    expect(hook.current.isHardMuted).toBe(false);
    expect(hook.current.playerVoiceStates).toEqual({});
  });

  it('prevents hard-muted players from turning mic on and displays notification', async () => {
    const onAdminToast = vi.fn();
    const sendClientMessage = vi.fn();

    const hook = runHook(() =>
      useVoiceChat({
        myPlayerId: 'p-2',
        isHost: false,
        sendClientMessage,
        onAdminToast,
      })
    );

    // Simulate receiving VOICE_FORCE_MUTED with muteType: 'HARD'
    const hardMuteMsg: ServerMessage = {
      type: 'VOICE_FORCE_MUTED',
      muteType: 'HARD',
      message: 'The room host has locked your microphone.',
    };

    hook.current.handleServerMessage(hardMuteMsg);

    // Verify toast notification and hard mute state
    expect(onAdminToast).toHaveBeenCalledWith('The room host has locked your microphone.');
    expect(hook.current.isHardMuted).toBe(true);

    // Attempt to toggle mic while hard muted
    await hook.current.toggleMic();

    // Still blocked
    expect(onAdminToast).toHaveBeenCalledWith('Your microphone is locked by the room host.');
    expect(sendClientMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'VOICE_STATE_UPDATE', isMuted: false }));
  });

  it('unlocks hard-muted player when receiving VOICE_FORCE_UNMUTED', () => {
    const onAdminToast = vi.fn();

    const hook = runHook(() =>
      useVoiceChat({
        myPlayerId: 'p-2',
        isHost: false,
        onAdminToast,
      })
    );

    // Hard mute
    hook.current.handleServerMessage({
      type: 'VOICE_FORCE_MUTED',
      muteType: 'HARD',
      message: 'The room host has locked your microphone.',
    });
    expect(hook.current.isHardMuted).toBe(true);

    // Admin unlocks
    hook.current.handleServerMessage({
      type: 'VOICE_FORCE_UNMUTED',
      message: 'The room host unlocked your microphone.',
    });

    expect(hook.current.isHardMuted).toBe(false);
    expect(onAdminToast).toHaveBeenCalledWith('The room host unlocked your microphone.');
  });

  it('updates playerVoiceStates when receiving VOICE_STATE_CHANGED', () => {
    const hook = runHook(() =>
      useVoiceChat({
        myPlayerId: 'p-1',
        isHost: false,
      })
    );

    hook.current.handleServerMessage({
      type: 'VOICE_STATE_CHANGED',
      playerId: 'p-3',
      isMuted: false,
      isHardMuted: false,
      isSpeaking: true,
    });

    expect(hook.current.playerVoiceStates['p-3']).toEqual({
      isMuted: false,
      isHardMuted: false,
      isSpeaking: true,
    });
  });

  it('allows room host to dispatch ADMIN_MUTE_PLAYER messages', () => {
    const sendClientMessage = vi.fn();

    const hook = runHook(() =>
      useVoiceChat({
        myPlayerId: 'p-host',
        isHost: true,
        sendClientMessage,
      })
    );

    // 1. Temporary mute
    hook.current.adminMutePlayer('p-target', 'TEMP');
    expect(sendClientMessage).toHaveBeenCalledWith({
      type: 'ADMIN_MUTE_PLAYER',
      targetPlayerId: 'p-target',
      muteType: 'TEMP',
    });

    // 2. Hard mute / lock
    hook.current.adminMutePlayer('p-target', 'HARD');
    expect(sendClientMessage).toHaveBeenCalledWith({
      type: 'ADMIN_MUTE_PLAYER',
      targetPlayerId: 'p-target',
      muteType: 'HARD',
    });

    // 3. Unlock mic
    hook.current.adminMutePlayer('p-target', 'UNMUTE');
    expect(sendClientMessage).toHaveBeenCalledWith({
      type: 'ADMIN_MUTE_PLAYER',
      targetPlayerId: 'p-target',
      muteType: 'UNMUTE',
    });
  });

  it('disallows non-hosts from dispatching ADMIN_MUTE_PLAYER messages', () => {
    const sendClientMessage = vi.fn();

    const hook = runHook(() =>
      useVoiceChat({
        myPlayerId: 'p-guest',
        isHost: false,
        sendClientMessage,
      })
    );

    hook.current.adminMutePlayer('p-target', 'TEMP');
    expect(sendClientMessage).not.toHaveBeenCalled();

    hook.current.adminMutePlayer('p-target', 'HARD');
    expect(sendClientMessage).not.toHaveBeenCalled();
  });

  describe('WebRTC Negotiation & Peer Audio Signaling', () => {
    let originalWindow: any;
    let originalRTCPeerConnection: any;
    let originalRTCSessionDescription: any;
    let originalRTCIceCandidate: any;
    let originalNavigator: any;
    let originalDocument: any;
    let mockPeerConnections: MockRTCPeerConnection[] = [];

    class MockRTCPeerConnection {
      signalingState: string = 'stable';
      connectionState: string = 'connected';
      localDescription: any = null;
      remoteDescription: any = null;
      onicecandidate: ((ev: any) => void) | null = null;
      ontrack: ((ev: any) => void) | null = null;
      onnegotiationneeded: (() => void) | null = null;
      addedTracks: any[] = [];
      addedIceCandidates: any[] = [];

      constructor() {
        mockPeerConnections.push(this);
      }

      addTrack(track: any, stream: any) {
        this.addedTracks.push({ track, stream });
        return {} as any;
      }
      addTransceiver() {
        return {} as any;
      }
      getSenders() {
        return this.addedTracks.map((t) => ({ track: t.track, replaceTrack: vi.fn() }));
      }
      async createOffer() {
        return { type: 'offer', sdp: 'mock-offer-sdp' };
      }
      async createAnswer() {
        return { type: 'answer', sdp: 'mock-answer-sdp' };
      }
      async setLocalDescription(desc?: any) {
        if (desc?.type === 'rollback') {
          this.signalingState = 'stable';
          this.localDescription = null;
          return;
        }
        this.localDescription = desc;
        this.signalingState = desc.type === 'offer' ? 'have-local-offer' : 'stable';
      }
      async setRemoteDescription(desc: any) {
        this.remoteDescription = desc;
        this.signalingState = desc.type === 'offer' ? 'have-remote-offer' : 'stable';
      }
      async addIceCandidate(cand: any) {
        this.addedIceCandidates.push(cand);
      }
      close() {
        this.signalingState = 'closed';
        this.connectionState = 'closed';
      }
    }

    beforeEach(() => {
      mockPeerConnections = [];
      originalWindow = (globalThis as any).window;
      originalRTCPeerConnection = (globalThis as any).RTCPeerConnection;
      originalRTCSessionDescription = (globalThis as any).RTCSessionDescription;
      originalRTCIceCandidate = (globalThis as any).RTCIceCandidate;
      originalNavigator = (globalThis as any).navigator;
      originalDocument = (globalThis as any).document;

      (globalThis as any).window = globalThis;
      (globalThis as any).RTCPeerConnection = MockRTCPeerConnection;
      (globalThis as any).RTCSessionDescription = class {
        type: string;
        sdp: string;
        constructor(init: any) {
          this.type = init.type;
          this.sdp = init.sdp;
        }
      };
      (globalThis as any).RTCIceCandidate = class {
        candidate: string;
        constructor(init: any) {
          this.candidate = init.candidate;
        }
      };
      (globalThis as any).navigator = {
        mediaDevices: {
          getUserMedia: vi.fn().mockResolvedValue({
            getTracks: () => [{ kind: 'audio', stop: vi.fn(), enabled: true }],
            getAudioTracks: () => [{ kind: 'audio', stop: vi.fn(), enabled: true }],
          }),
        },
      };
      (globalThis as any).document = {
        createElement: (tag: string) => ({
          tagName: tag.toUpperCase(),
          autoplay: false,
          playsInline: false,
          style: {},
          setAttribute: vi.fn(),
          play: vi.fn().mockResolvedValue(undefined),
          pause: vi.fn(),
          remove: vi.fn(),
        }),
        body: {
          appendChild: vi.fn(),
        },
      };
    });

    afterEach(() => {
      (globalThis as any).window = originalWindow;
      (globalThis as any).RTCPeerConnection = originalRTCPeerConnection;
      (globalThis as any).RTCSessionDescription = originalRTCSessionDescription;
      (globalThis as any).RTCIceCandidate = originalRTCIceCandidate;
      (globalThis as any).navigator = originalNavigator;
      (globalThis as any).document = originalDocument;
    });

    it('creates an SDP answer and sends VOICE_SIGNAL when receiving an SDP offer', async () => {
      const sendClientMessage = vi.fn();

      const hook = runHook(() =>
        useVoiceChat({
          myPlayerId: 'p-recipient',
          isHost: false,
          sendClientMessage,
        })
      );

      const offerMessage: ServerMessage = {
        type: 'VOICE_SIGNAL',
        fromPlayerId: 'p-sender',
        signal: {
          sdp: { type: 'offer', sdp: 'remote-offer-sdp' },
        },
      };

      await hook.current.handleServerMessage(offerMessage);

      // Verify that sendClientMessage sent an answer to p-sender
      expect(sendClientMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'VOICE_SIGNAL',
          targetPlayerId: 'p-sender',
          signal: expect.objectContaining({
            sdp: expect.objectContaining({ type: 'answer' }),
          }),
        })
      );
    });

    it('queues incoming ICE candidates if remote description is not set yet, then flushes them on offer receipt', async () => {
      const sendClientMessage = vi.fn();

      const hook = runHook(() =>
        useVoiceChat({
          myPlayerId: 'p-2',
          isHost: false,
          sendClientMessage,
        })
      );

      // 1. Candidate arrives before offer
      const candidateMsg: ServerMessage = {
        type: 'VOICE_SIGNAL',
        fromPlayerId: 'p-1',
        signal: {
          candidate: { candidate: 'candidate:1 1 UDP 2122260223 192.168.1.100 54321 typ host' },
        },
      };
      await hook.current.handleServerMessage(candidateMsg);

      // No peer connection had remote description set yet, so candidate is queued
      const pc = mockPeerConnections[0];
      expect(pc.addedIceCandidates.length).toBe(0);

      // 2. Offer arrives subsequently
      const offerMsg: ServerMessage = {
        type: 'VOICE_SIGNAL',
        fromPlayerId: 'p-1',
        signal: {
          sdp: { type: 'offer', sdp: 'remote-offer-sdp' },
        },
      };
      await hook.current.handleServerMessage(offerMsg);

      // Now queued candidate is flushed!
      expect(pc.addedIceCandidates.length).toBe(1);
      expect(pc.addedIceCandidates[0].candidate).toContain('192.168.1.100');
    });

    it('handles perfect negotiation collision: polite peer rolls back and accepts offer', async () => {
      const sendClientMessage = vi.fn();

      // p-2 is polite because 'p-2' > 'p-1'
      const hook = runHook(() =>
        useVoiceChat({
          myPlayerId: 'p-2',
          isHost: false,
          sendClientMessage,
        })
      );

      // Create peer connection and set to non-stable state (making offer)
      const offerMsg: ServerMessage = {
        type: 'VOICE_SIGNAL',
        fromPlayerId: 'p-1',
        signal: {
          sdp: { type: 'offer', sdp: 'remote-offer-sdp' },
        },
      };

      await hook.current.handleServerMessage(offerMsg);
      const pc = mockPeerConnections[0];

      // Simulate offer collision: incoming offer while pc is in have-local-offer
      pc.signalingState = 'have-local-offer';

      await hook.current.handleServerMessage(offerMsg);

      // Polite peer rolls back and accepts offer, generating answer
      expect(sendClientMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'VOICE_SIGNAL',
          targetPlayerId: 'p-1',
          signal: expect.objectContaining({
            sdp: expect.objectContaining({ type: 'answer' }),
          }),
        })
      );
    });

    it('toggles microphone, acquires media, and sends initial offer to lower peer IDs', async () => {
      const sendClientMessage = vi.fn();

      // p-1 is impolite relative to p-2 (p-1 < p-2), so p-1 is the initiator
      const hook = runHook(() =>
        useVoiceChat({
          myPlayerId: 'p-1',
          isHost: false,
          peerIds: ['p-2'],
          sendClientMessage,
        })
      );

      await hook.current.toggleMic();

      expect(hook.current.isVoiceActive).toBe(true);
      expect(hook.current.isMuted).toBe(false);

      // Sent state update to server
      expect(sendClientMessage).toHaveBeenCalledWith({
        type: 'VOICE_STATE_UPDATE',
        isMuted: false,
        isSpeaking: false,
      });

      // Sent initial SDP offer to p-2
      expect(sendClientMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'VOICE_SIGNAL',
          targetPlayerId: 'p-2',
          signal: expect.objectContaining({
            sdp: expect.objectContaining({ type: 'offer' }),
          }),
        })
      );
    });
  });
});
