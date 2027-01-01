import { useState, useRef, useEffect, useCallback } from 'react';
import { ClientMessage, ServerMessage } from '../../server/types';

export interface PlayerVoiceState {
  isMuted: boolean;
  isHardMuted: boolean;
  isSpeaking?: boolean;
}

export interface UseVoiceChatOptions {
  myPlayerId: string | null;
  isHost: boolean;
  peerIds?: string[];
  sendClientMessage?: (msg: ClientMessage) => void;
  onAdminToast?: (msg: string) => void;
}

export interface UseVoiceChatReturn {
  isVoiceSupported: boolean;
  isVoiceActive: boolean;
  isMuted: boolean;
  isHardMuted: boolean;
  toggleMic: () => Promise<void>;
  playerVoiceStates: Record<string, PlayerVoiceState>;
  adminMutePlayer: (targetPlayerId: string, muteType: 'TEMP' | 'HARD' | 'UNMUTE') => void;
  handleServerMessage: (msg: ServerMessage) => void;
  cleanup: () => void;
}

// Google and Cloudflare Free Public STUN servers
export const GOOGLE_STUN_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

export function useVoiceChat({
  myPlayerId,
  isHost,
  peerIds,
  sendClientMessage,
  onAdminToast,
}: UseVoiceChatOptions): UseVoiceChatReturn {
  const isSupported =
    typeof RTCPeerConnection !== 'undefined' &&
    Boolean(typeof navigator !== 'undefined' && navigator?.mediaDevices?.getUserMedia);

  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isHardMuted, setIsHardMuted] = useState<boolean>(false);
  const [playerVoiceStates, setPlayerVoiceStates] = useState<Record<string, PlayerVoiceState>>({});

  const myPlayerIdRef = useRef<string | null>(myPlayerId);
  myPlayerIdRef.current = myPlayerId;

  const peerIdsRef = useRef<string[]>(peerIds || []);
  peerIdsRef.current = peerIds || [];

  const isMutedRef = useRef<boolean>(true);
  isMutedRef.current = isMuted;

  const isVoiceActiveRef = useRef<boolean>(false);
  isVoiceActiveRef.current = isVoiceActive;

  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const candidateQueueRef = useRef<Map<string, any[]>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());

  const audioContextRef = useRef<any>(null);
  const speakingIntervalRef = useRef<any>(null);

  // Stop all local audio tracks and peer connections cleanly
  const cleanup = useCallback(() => {
    if (speakingIntervalRef.current) {
      clearInterval(speakingIntervalRef.current);
      speakingIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {
        // ignore close error
      }
      audioContextRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore close errors
      }
    });
    peerConnectionsRef.current.clear();
    makingOfferRef.current.clear();
    candidateQueueRef.current.clear();

    audioElementsRef.current.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {
        // ignore element removal error
      }
    });
    audioElementsRef.current.clear();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Set up or retrieve an existing peer connection for a given peer ID
  const getOrCreatePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      let pc = peerConnectionsRef.current.get(peerId);
      if (pc && pc.connectionState !== 'closed' && pc.signalingState !== 'closed') {
        return pc;
      }

      if (typeof RTCPeerConnection === 'undefined') {
        throw new Error('RTCPeerConnection not supported');
      }

      pc = new RTCPeerConnection(GOOGLE_STUN_CONFIG);
      peerConnectionsRef.current.set(peerId, pc);

      // Attach local stream tracks if available
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc?.addTrack(track, localStreamRef.current!);
        });
      } else {
        try {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        } catch {
          // Fallback if addTransceiver is not supported
        }
      }

      // Send local ICE candidates to peer
      pc.onicecandidate = (event) => {
        if (event.candidate && sendClientMessage) {
          const candidateData = event.candidate.toJSON ? event.candidate.toJSON() : event.candidate;
          sendClientMessage({
            type: 'VOICE_SIGNAL',
            targetPlayerId: peerId,
            signal: { candidate: candidateData },
          });
        }
      };

      // Handle remote audio stream arrival
      pc.ontrack = (event) => {
        const remoteStream =
          event.streams && event.streams[0]
            ? event.streams[0]
            : typeof MediaStream !== 'undefined'
            ? new MediaStream([event.track])
            : null;

        if (!remoteStream) return;

        let audioEl = audioElementsRef.current.get(peerId);
        if (!audioEl && typeof document !== 'undefined') {
          audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          (audioEl as any).playsInline = true;
          audioEl.style.display = 'none';
          audioEl.setAttribute('data-peer-audio', peerId);
          document.body.appendChild(audioEl);
          audioElementsRef.current.set(peerId, audioEl);
        }
        if (audioEl) {
          audioEl.srcObject = remoteStream;
          audioEl.play().catch((err) => {
            console.warn('Audio autoplay failed or deferred for peer', peerId, err);
          });
        }
      };

      // MDN Perfect Negotiation onnegotiationneeded
      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current.set(peerId, true);
          const offer = await pc.createOffer();
          if (pc.signalingState !== 'stable') return;
          await pc.setLocalDescription(offer);
          sendClientMessage?.({
            type: 'VOICE_SIGNAL',
            targetPlayerId: peerId,
            signal: { sdp: pc.localDescription },
          });
        } catch (err) {
          console.error('Error in onnegotiationneeded with peer', peerId, err);
        } finally {
          makingOfferRef.current.set(peerId, false);
        }
      };

      return pc;
    },
    [sendClientMessage]
  );

  // Set up real-time speaking volume detector using Web Audio API
  const setupSpeakingDetection = useCallback(
    (stream: MediaStream) => {
      try {
        if (typeof window === 'undefined') return;
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;

        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        audioContextRef.current = audioCtx;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let wasSpeaking = false;

        if (speakingIntervalRef.current) {
          clearInterval(speakingIntervalRef.current);
        }

        speakingIntervalRef.current = setInterval(() => {
          if (!localStreamRef.current || isMutedRef.current) {
            if (wasSpeaking) {
              wasSpeaking = false;
              sendClientMessage?.({
                type: 'VOICE_STATE_UPDATE',
                isMuted: isMutedRef.current,
                isSpeaking: false,
              });
            }
            return;
          }

          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const isSpeakingNow = avg > 20;

          if (isSpeakingNow !== wasSpeaking) {
            wasSpeaking = isSpeakingNow;
            sendClientMessage?.({
              type: 'VOICE_STATE_UPDATE',
              isMuted: false,
              isSpeaking: isSpeakingNow,
            });
          }
        }, 250);
      } catch (err) {
        console.warn('Speaking volume detector unavailable:', err);
      }
    },
    [sendClientMessage]
  );

  // Handle incoming server messages regarding voice
  const handleServerMessage = useCallback(
    async (msg: ServerMessage) => {
      switch (msg.type) {
        case 'VOICE_FORCE_MUTED': {
          setIsMuted(true);
          isMutedRef.current = true;
          if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach((track) => {
              track.enabled = false;
            });
          }

          if (msg.muteType === 'HARD') {
            setIsHardMuted(true);
            onAdminToast?.('The room host has locked your microphone.');
          } else {
            onAdminToast?.('The room host muted your microphone. You can unmute when ready.');
          }

          sendClientMessage?.({
            type: 'VOICE_STATE_UPDATE',
            isMuted: true,
            isSpeaking: false,
          });
          break;
        }

        case 'VOICE_FORCE_UNMUTED': {
          setIsHardMuted(false);
          onAdminToast?.('The room host unlocked your microphone.');
          break;
        }

        case 'VOICE_STATE_CHANGED': {
          setPlayerVoiceStates((prev) => ({
            ...prev,
            [msg.playerId]: {
              isMuted: msg.isMuted,
              isHardMuted: msg.isHardMuted,
              isSpeaking: msg.isSpeaking,
            },
          }));

          // If we are currently active in voice, and this peer just showed up or updated:
          if (
            isSupported &&
            localStreamRef.current &&
            isVoiceActiveRef.current &&
            msg.playerId !== myPlayerIdRef.current
          ) {
            try {
              const pc = getOrCreatePeerConnection(msg.playerId);
              const polite = myPlayerIdRef.current ? myPlayerIdRef.current > msg.playerId : false;
              if (!polite && pc.signalingState === 'stable' && !makingOfferRef.current.get(msg.playerId)) {
                makingOfferRef.current.set(msg.playerId, true);
                const offer = await pc.createOffer();
                if (pc.signalingState === 'stable') {
                  await pc.setLocalDescription(offer);
                  sendClientMessage?.({
                    type: 'VOICE_SIGNAL',
                    targetPlayerId: msg.playerId,
                    signal: { sdp: pc.localDescription },
                  });
                }
              }
            } catch (err) {
              console.error('Error initiating offer on VOICE_STATE_CHANGED:', err);
            } finally {
              makingOfferRef.current.set(msg.playerId, false);
            }
          }
          break;
        }

        case 'VOICE_SIGNAL': {
          if (!isSupported) return;
          const { fromPlayerId, signal } = msg;
          if (!fromPlayerId || !signal) return;

          try {
            const pc = getOrCreatePeerConnection(fromPlayerId);
            const polite = myPlayerIdRef.current ? myPlayerIdRef.current > fromPlayerId : true;

            if (signal.sdp) {
              const description =
                typeof RTCSessionDescription !== 'undefined'
                  ? new RTCSessionDescription(signal.sdp)
                  : signal.sdp;
              const isOffer = description.type === 'offer';
              const isMakingOffer = makingOfferRef.current.get(fromPlayerId) || false;
              const offerCollision = isOffer && (isMakingOffer || pc.signalingState !== 'stable');

              const ignoreOffer = !polite && offerCollision;
              if (ignoreOffer) {
                console.warn('Impolite peer ignoring colliding offer from', fromPlayerId);
                return;
              }

              if (offerCollision) {
                await Promise.all([
                  pc.setLocalDescription({ type: 'rollback' } as any),
                  pc.setRemoteDescription(description),
                ]);
              } else {
                await pc.setRemoteDescription(description);
              }

              // Flush queued ICE candidates
              const queued = candidateQueueRef.current.get(fromPlayerId);
              if (queued && queued.length > 0) {
                for (const cand of queued) {
                  try {
                    const iceCandidate =
                      typeof RTCIceCandidate !== 'undefined' ? new RTCIceCandidate(cand) : cand;
                    await pc.addIceCandidate(iceCandidate);
                  } catch (e) {
                    console.warn('Error flushing queued candidate:', e);
                  }
                }
                candidateQueueRef.current.set(fromPlayerId, []);
              }

              if (isOffer) {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendClientMessage?.({
                  type: 'VOICE_SIGNAL',
                  targetPlayerId: fromPlayerId,
                  signal: { sdp: pc.localDescription },
                });
              }
            } else if (signal.candidate) {
              if (pc.remoteDescription && pc.remoteDescription.type) {
                try {
                  const iceCandidate =
                    typeof RTCIceCandidate !== 'undefined'
                      ? new RTCIceCandidate(signal.candidate)
                      : signal.candidate;
                  await pc.addIceCandidate(iceCandidate);
                } catch (err) {
                  console.warn('Error adding ICE candidate directly:', err);
                }
              } else {
                const queue = candidateQueueRef.current.get(fromPlayerId) || [];
                queue.push(signal.candidate);
                candidateQueueRef.current.set(fromPlayerId, queue);
              }
            }
          } catch (err) {
            console.error('Error handling VOICE_SIGNAL:', err);
          }
          break;
        }

        default:
          break;
      }
    },
    [isSupported, onAdminToast, sendClientMessage, getOrCreatePeerConnection]
  );

  // Toggle local mic state
  const toggleMic = useCallback(async () => {
    if (isHardMuted) {
      onAdminToast?.('Your microphone is locked by the room host.');
      return;
    }

    if (!isVoiceActive) {
      // First time activating voice: acquire user media
      try {
        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
          throw new Error('Microphone access not supported in this browser');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        localStreamRef.current = stream;
        setIsVoiceActive(true);
        setIsMuted(false);
        isVoiceActiveRef.current = true;
        isMutedRef.current = false;

        setupSpeakingDetection(stream);

        // Notify server that player is unmuted
        sendClientMessage?.({
          type: 'VOICE_STATE_UPDATE',
          isMuted: false,
          isSpeaking: false,
        });

        // Add tracks to any existing peer connections or initiate with known peers
        const currentPeers = peerIdsRef.current || [];
        for (const peerId of currentPeers) {
          if (!peerId || peerId === myPlayerIdRef.current) continue;
          const pc = getOrCreatePeerConnection(peerId);
          stream.getTracks().forEach((track) => {
            const senders = pc.getSenders ? pc.getSenders() : [];
            const existingSender = senders.find((s) => s.track?.kind === 'audio');
            if (existingSender && existingSender.replaceTrack) {
              existingSender.replaceTrack(track);
            } else {
              try {
                pc.addTrack(track, stream);
              } catch {
                // Ignore if addTrack fails
              }
            }
          });

          // Designated initiator
          const polite = myPlayerIdRef.current ? myPlayerIdRef.current > peerId : false;
          if (!polite && pc.signalingState === 'stable') {
            try {
              makingOfferRef.current.set(peerId, true);
              const offer = await pc.createOffer();
              if (pc.signalingState === 'stable') {
                await pc.setLocalDescription(offer);
                sendClientMessage?.({
                  type: 'VOICE_SIGNAL',
                  targetPlayerId: peerId,
                  signal: { sdp: pc.localDescription },
                });
              }
            } catch (err) {
              console.error('Error initiating offer on toggleMic:', err);
            } finally {
              makingOfferRef.current.set(peerId, false);
            }
          }
        }
      } catch (err) {
        console.error('Error acquiring microphone:', err);
        onAdminToast?.('Could not access microphone. Please check your browser permissions.');
      }
      return;
    }

    // Toggle mute
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;

    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }

    sendClientMessage?.({
      type: 'VOICE_STATE_UPDATE',
      isMuted: nextMuted,
      isSpeaking: false,
    });
  }, [
    isHardMuted,
    isVoiceActive,
    isMuted,
    onAdminToast,
    sendClientMessage,
    getOrCreatePeerConnection,
    setupSpeakingDetection,
  ]);

  // Host action to mute / lock / unlock a player
  const adminMutePlayer = useCallback(
    (targetPlayerId: string, muteType: 'TEMP' | 'HARD' | 'UNMUTE') => {
      if (!isHost) {
        return;
      }
      sendClientMessage?.({
        type: 'ADMIN_MUTE_PLAYER',
        targetPlayerId,
        muteType,
      });
    },
    [isHost, sendClientMessage]
  );

  return {
    isVoiceSupported: isSupported,
    isVoiceActive,
    isMuted,
    isHardMuted,
    toggleMic,
    playerVoiceStates,
    adminMutePlayer,
    handleServerMessage,
    cleanup,
  };
}
