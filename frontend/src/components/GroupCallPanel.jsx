import React, { useEffect, useRef, useState, useCallback } from 'react';
import api from '../utils/api';
import {
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Users,
  AlertCircle,
  Minimize2,
  Maximize2
} from 'lucide-react';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function RemotePeerMedia({ stream, participant, showVideo }) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  const hasVideoTrack = stream && stream.getVideoTracks().some((t) => t.enabled);

  return (
    <div className="relative rounded-2xl bg-slate-800 border border-slate-700 overflow-hidden aspect-video flex flex-col items-center justify-center p-3">
      {showVideo && hasVideoTrack ? (
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover rounded-xl" />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2">
          <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-sm overflow-hidden ring-2 ring-emerald-400/50">
            {participant.avatar ? (
              <img src={participant.avatar} alt={participant.name} className="w-full h-full object-cover" />
            ) : (
              <span>{(participant.name || 'ST').slice(0, 2).toUpperCase()}</span>
            )}
          </div>
          <span className="text-xs font-semibold text-white truncate max-w-[140px]">
            {participant.name}
          </span>
          <span className="text-[10px] text-slate-400">
            {participant.muted ? 'Muted' : 'Connected'}
          </span>
        </div>
      )}
      {stream && !hasVideoTrack && <audio ref={audioRef} autoPlay playsInline />}
      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-semibold text-white flex items-center gap-1">
        {participant.muted ? <MicOff className="w-3 h-3 text-rose-400" /> : <Mic className="w-3 h-3 text-emerald-400" />}
        <span className="truncate max-w-[100px]">{participant.name}</span>
      </div>
    </div>
  );
}

export default function GroupCallPanel({
  communityId,
  currentUser,
  initialMode = 'audio',
  isAdmin = false,
  onCallEnded,
}) {
  const [callState, setCallState] = useState(null);
  const [muted, setMuted] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(initialMode === 'video');
  const [mediaNotice, setMediaNotice] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [remoteStreams, setRemoteStreams] = useState({});

  const localStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peersRef = useRef({}); // peerUserId -> RTCPeerConnection
  const leftRef = useRef(false);

  const sendSignal = useCallback(async (payload) => {
    try {
      await api.post(`/community/${communityId}/call/signal`, payload);
    } catch {
      // non-fatal signaling retry on next poll
    }
  }, [communityId]);

  const createPeerConnection = useCallback((peerId, shouldCreateOffer) => {
    if (peersRef.current[peerId]) return peersRef.current[peerId];
    const pc = new RTCPeerConnection(RTC_CONFIG);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ to: peerId, signal: { type: 'candidate', candidate: event.candidate } });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[peerId];
          return next;
        });
      }
    };

    peersRef.current[peerId] = pc;

    if (shouldCreateOffer) {
      pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true })
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => sendSignal({ to: peerId, signal: { type: 'offer', sdp: offer } }))
        .catch(() => {});
    }

    return pc;
  }, [sendSignal]);

  const cleanupMedia = useCallback(() => {
    Object.values(peersRef.current).forEach((pc) => {
      try { pc.close(); } catch {}
    });
    peersRef.current = {};
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  }, []);

  // Join call & acquire local mic/cam (falls back gracefully to listen-only)
  useEffect(() => {
    let mounted = true;
    leftRef.current = false;

    const start = async () => {
      let wantVideo = initialMode === 'video';
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: wantVideo,
          });
          if (!mounted) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        } catch {
          wantVideo = false;
          setVideoEnabled(false);
          setMediaNotice('Microphone/camera permission unavailable — connected in listen-only mode.');
        }
      } else {
        wantVideo = false;
        setVideoEnabled(false);
        setMediaNotice('Browser media devices unavailable — connected in listen-only mode.');
      }

      try {
        const res = await api.post(`/community/${communityId}/call/start`, {
          mode: initialMode,
          muted: !localStreamRef.current,
          video: wantVideo,
        });
        if (mounted && res.data?.success) {
          setCallState(res.data.data);
        }
      } catch {
        // ignore
      }
    };

    start();

    return () => {
      mounted = false;
      cleanupMedia();
      if (!leftRef.current) {
        api.post(`/community/${communityId}/call/leave`, {}).catch(() => {});
      }
    };
  }, [communityId, initialMode, cleanupMedia]);

  // Attach local video element whenever videoEnabled changes
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [videoEnabled, minimized]);

  // Poll signaling & participants every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/community/${communityId}/call`);
        if (!res.data?.success) return;
        const { activeCall, signals } = res.data.data;

        if (!activeCall) {
          leftRef.current = true;
          cleanupMedia();
          onCallEnded();
          return;
        }
        setCallState(activeCall);

        // Process incoming WebRTC signals
        for (const msg of signals || []) {
          const { from, signal } = msg;
          if (!from || !signal) continue;
          const pc = createPeerConnection(from, false);
          if (signal.type === 'offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendSignal({ to: from, signal: { type: 'answer', sdp: answer } });
          } else if (signal.type === 'answer') {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          } else if (signal.type === 'candidate' && signal.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        }

        // Initiate offers to other participants when our user_id is lexicographically smaller
        const others = (activeCall.participants || []).filter((p) => p.user_id !== currentUser?.id);
        for (const peer of others) {
          if (!peersRef.current[peer.user_id]) {
            const initiate = String(currentUser?.id || '') < String(peer.user_id);
            createPeerConnection(peer.user_id, initiate);
          }
        }
      } catch {
        // quiet poll retry
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [communityId, currentUser?.id, cleanupMedia, createPeerConnection, onCallEnded, sendSignal]);

  // Call duration clock
  useEffect(() => {
    if (!callState?.started_at) return;
    const update = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - new Date(callState.started_at).getTime()) / 1000)));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [callState?.started_at]);

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    sendSignal({ muted: nextMuted });
  };

  const toggleVideo = async () => {
    const next = !videoEnabled;
    if (localStreamRef.current) {
      const tracks = localStreamRef.current.getVideoTracks();
      if (tracks.length > 0) {
        tracks.forEach((t) => { t.enabled = next; });
        setVideoEnabled(next);
        sendSignal({ video: next });
        return;
      }
    }
    if (next && navigator.mediaDevices?.getUserMedia) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const [videoTrack] = camStream.getVideoTracks();
        if (videoTrack) {
          if (!localStreamRef.current) localStreamRef.current = new MediaStream();
          localStreamRef.current.addTrack(videoTrack);
          Object.values(peersRef.current).forEach((pc) => pc.addTrack(videoTrack, localStreamRef.current));
          if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
          setVideoEnabled(true);
          sendSignal({ video: true });
        }
      } catch {
        setMediaNotice('Could not turn on camera — check browser permissions.');
      }
    } else {
      setVideoEnabled(false);
      sendSignal({ video: false });
    }
  };

  const handleLeave = async (endForAll = false) => {
    leftRef.current = true;
    cleanupMedia();
    try {
      await api.post(`/community/${communityId}/call/leave`, { endForAll });
    } catch {}
    onCallEnded();
  };

  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(elapsed % 60).padStart(2, '0');
  const participants = callState?.participants || [];
  const otherParticipants = participants.filter((p) => p.user_id !== currentUser?.id);
  const canEndAll = isAdmin || callState?.started_by === currentUser?.id;

  return (
    <div className="bg-slate-900 text-white rounded-3xl border border-slate-800 shadow-xl overflow-hidden">
      {/* Call Header */}
      <div className="px-5 py-3.5 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <p className="text-xs font-bold">
              Group {callState?.mode === 'video' ? 'Video' : 'Audio'} Call • {mins}:{secs}
            </p>
            <p className="text-[10px] text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3" /> {participants.length} {participants.length === 1 ? 'participant' : 'participants'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMinimized(!minimized)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title={minimized ? 'Expand call view' : 'Minimize call view'}
        >
          {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
        </button>
      </div>

      {!minimized && (
        <div className="p-4 space-y-4">
          {mediaNotice && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-[11px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{mediaNotice}</span>
            </div>
          )}

          {/* Participants grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {/* Local User Tile */}
            <div className="relative rounded-2xl bg-slate-800 border border-blue-500/40 overflow-hidden aspect-video flex flex-col items-center justify-center p-3">
              {videoEnabled && localStreamRef.current?.getVideoTracks().length > 0 ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover rounded-xl scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-sm overflow-hidden">
                    {currentUser?.avatar ? (
                      <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>{(currentUser?.name || 'ME').slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <span className="text-xs font-semibold">You</span>
                </div>
              )}
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-semibold flex items-center gap-1">
                {muted ? <MicOff className="w-3 h-3 text-rose-400" /> : <Mic className="w-3 h-3 text-emerald-400" />}
                <span>You</span>
              </div>
            </div>

            {/* Remote Participants */}
            {otherParticipants.map((p) => (
              <RemotePeerMedia
                key={p.user_id}
                participant={p}
                stream={remoteStreams[p.user_id]}
                showVideo={p.video}
              />
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="px-5 py-3 bg-slate-950/60 border-t border-slate-800 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={toggleMute}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            muted ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 hover:bg-slate-700 text-white'
          }`}
        >
          {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>{muted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button
          type="button"
          onClick={toggleVideo}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            videoEnabled ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
          }`}
        >
          {videoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          <span>{videoEnabled ? 'Camera On' : 'Camera Off'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleLeave(false)}
          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
        >
          <PhoneOff className="w-4 h-4" />
          <span>Leave Call</span>
        </button>

        {canEndAll && otherParticipants.length > 0 && (
          <button
            type="button"
            onClick={() => handleLeave(true)}
            className="px-3.5 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-700 text-xs font-bold transition"
          >
            End for All
          </button>
        )}
      </div>
    </div>
  );
}
