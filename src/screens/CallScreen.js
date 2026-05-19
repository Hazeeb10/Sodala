import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
  ActivityIndicator, Platform, Alert, Vibration, Dimensions
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';

const { width } = Dimensions.get('window');
const CHANNEL_PREFIX = 'walkie-';
const MAX_RECORD_SEC = 15;

// ─── Helper: format seconds ─────────────────────────────────────────────────
function fmtSec(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export default function WalkieTalkieScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();

  // Route params
  const contactId   = route.params?.userId       || route.params?.contactId;
  const contactName = route.params?.name         || 'Contact';
  const contactAvatar = route.params?.avatar     || null;
  const conversationId = route.params?.conversationId || null;

  // State
  const [status, setStatus]         = useState('idle');   // idle | recording | uploading | playing | listening
  const [duration, setDuration]     = useState(0);
  const [speaking, setSpeaking]     = useState(false);    // other person is speaking
  const [lastMsg, setLastMsg]       = useState(null);     // {url, from, ts}
  const [connected, setConnected]   = useState(false);
  const [callSec, setCallSec]       = useState(0);
  const [isEnding, setIsEnding]     = useState(false);    // signal loss animation

  // Refs
  const recording  = useRef(null);
  const sound      = useRef(null);
  const recTimer   = useRef(null);
  const callTimer  = useRef(null);
  const channel    = useRef(null);
  const pulseAnim  = useRef(new Animated.Value(1)).current;
  const speakAnim  = useRef(new Animated.Value(1)).current;
  const signalAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim   = useRef(new Animated.Value(1)).current;

  // ── Pulse animation for recording button ──────────────────────────────────
  const startPulse = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.3, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,   duration: 600, useNativeDriver: true }),
      ])
    ).start();
  };
  const stopPulse = () => { pulseAnim.stopAnimation(); pulseAnim.setValue(1); };

  // ── Other-person speaking animation ──────────────────────────────────────
  const startSpeakAnim = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(speakAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
        Animated.timing(speakAnim, { toValue: 1,    duration: 400, useNativeDriver: true }),
      ])
    ).start();
  };
  const stopSpeakAnim = () => { speakAnim.stopAnimation(); speakAnim.setValue(1); };

  // ── Setup audio + realtime on mount ──────────────────────────────────────
  useEffect(() => {
    setupAudio();
    subscribeChannel();
    startCallTimer();
    return async () => {
      await cleanup();
    };
  }, []);

  const setupAudio = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
      });
      setConnected(true);
    } catch (e) {
      Alert.alert('Microphone Error', 'Please allow microphone access to use Walkie-Talkie.');
    }
  };

  const subscribeChannel = () => {
    const channelName = CHANNEL_PREFIX + [user.id, contactId].sort().join('-');
    channel.current = supabase
      .channel(channelName)
      .on('broadcast', { event: 'voice' }, async (payload) => {
        // Ignore our own messages
        if (payload.payload?.sender_id === user.id) return;
        const { audio_url } = payload.payload;
        setLastMsg({ url: audio_url, from: contactName, ts: new Date() });
        setSpeaking(true);
        startSpeakAnim();
        Vibration.vibrate(200);
        await playAudio(audio_url);
        setSpeaking(false);
        stopSpeakAnim();
      })
      .subscribe();
  };

  const startCallTimer = () => {
    callTimer.current = setInterval(() => setCallSec(s => s + 1), 1000);
  };

  const cleanup = async () => {
    clearInterval(recTimer.current);
    clearInterval(callTimer.current);
    stopPulse(); 
    stopSpeakAnim();
    try {
      if (recording.current) {
        await recording.current.stopAndUnloadAsync();
        recording.current = null;
      }
    } catch (e) {
      console.error('Error stopping recording:', e);
    }
    try {
      if (sound.current) {
        await sound.current.unloadAsync();
        sound.current = null;
      }
    } catch (e) {
      console.error('Error unloading sound:', e);
    }
    try {
      if (channel.current) {
        supabase.removeChannel(channel.current);
        channel.current = null;
      }
    } catch (e) {
      console.error('Error removing channel:', e);
    }
  };

  // ── Play incoming audio ────────────────────────────────────────────────────
  const playAudio = async (url) => {
    try {
      if (sound.current) { await sound.current.unloadAsync(); sound.current = null; }
      setStatus('playing');
      const { sound: s } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true, volume: 1.0 }
      );
      sound.current = s;
      s.setOnPlaybackStatusUpdate(st => {
        if (st.didJustFinish) { setStatus('idle'); }
      });
    } catch (e) {
      console.error('Playback error:', e);
      setStatus('idle');
    }
  };

  // ── START recording (press hold) ──────────────────────────────────────────
  const startRecording = async () => {
    if (!connected || status !== 'idle') return;
    try {
      Vibration.vibrate(50);
      setDuration(0);
      setStatus('recording');
      startPulse();

      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await rec.startAsync();
      recording.current = rec;

      let sec = 0;
      recTimer.current = setInterval(() => {
        sec++;
        setDuration(sec);
        if (sec >= MAX_RECORD_SEC) stopRecording();
      }, 1000);
    } catch (e) {
      console.error('Record error:', e);
      setStatus('idle');
      stopPulse();
    }
  };

  // ── STOP recording (release) ───────────────────────────────────────────────
  const stopRecording = async () => {
    clearInterval(recTimer.current);
    stopPulse();
    if (!recording.current) { setStatus('idle'); return; }

    try {
      setStatus('uploading');
      await recording.current.stopAndUnloadAsync();
      const uri = recording.current.getURI();
      recording.current = null;
      await uploadAndBroadcast(uri);
    } catch (e) {
      console.error('Stop record error:', e);
      setStatus('idle');
    }
  };

  // ── Upload to Supabase Storage + broadcast URL via Realtime ──────────────
  const uploadAndBroadcast = async (uri) => {
    try {
      const fileName = `walkie/${user.id}_${Date.now()}.m4a`;
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Promise(resolve => {
        const r = new FileReader();
        r.onloadend = () => resolve(r.result);
        r.readAsArrayBuffer(blob);
      });

      const { error: uploadErr } = await supabase.storage
        .from('voice-messages')
        .upload(fileName, arrayBuffer, { contentType: 'audio/m4a', upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from('voice-messages')
        .getPublicUrl(fileName);

      // Broadcast URL over Realtime channel
      const channelName = CHANNEL_PREFIX + [user.id, contactId].sort().join('-');
      await supabase.channel(channelName).send({
        type: 'broadcast',
        event: 'voice',
        payload: { sender_id: user.id, audio_url: urlData.publicUrl }
      });

      setStatus('idle');
      setDuration(0);
      Vibration.vibrate([0, 50, 50, 50]);
    } catch (e) {
      console.error('Upload error:', e);
      setStatus('idle');
      Alert.alert('Send Failed', 'Could not send voice. Check your connection.');
    }
  };

  const hangUp = async () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Do you want to end the signal?\n\nThis will disconnect your walkie-talkie session.')) {
        startSignalLossAnimation();
      }
    } else {
      Alert.alert(
        'End Signal',
        'Do you want to end the signal?\n\nThis will disconnect your walkie-talkie session.',
        [
          {
            text: 'Yes, End Signal',
            style: 'destructive',
            onPress: () => startSignalLossAnimation(),
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]
      );
    }
  };

  const startSignalLossAnimation = () => {
    setIsEnding(true);
    
    // Animate signal loss
    Animated.sequence([
      Animated.parallel([
        Animated.timing(signalAnim, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    ]).start(async () => {
      await cleanup();
      navigation.goBack();
    });
  };

  // ── Status label ──────────────────────────────────────────────────────────
  const statusLabel = () => {
    if (!connected) return 'Connecting...';
    if (status === 'recording') return `🔴 Recording... ${duration}s`;
    if (status === 'uploading') return '📡 Sending...';
    if (status === 'playing')  return `🔊 ${contactName} is speaking...`;
    if (speaking)              return `🎙️ ${contactName} is speaking...`;
    return 'Hold to Talk';
  };

  const isTalking = status === 'recording';

  return (
    <LinearGradient
      colors={['#0f0c29', '#302b63', '#24243e']}
      style={styles.container}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={hangUp} style={styles.backBtn}>
          <Ionicons name="chevron-down" size={28} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerLabel}>Walkie-Talkie</Text>
          <View style={styles.connRow}>
            <View style={[styles.connDot, { backgroundColor: connected ? '#4ade80' : '#f59e0b' }]} />
            <Text style={styles.connText}>{connected ? 'Connected' : 'Connecting...'}</Text>
          </View>
        </View>
        <Text style={styles.callTime}>{fmtSec(callSec)}</Text>
      </View>

      {/* Contact info */}
      <View style={styles.contactSection}>
        <Animated.View style={[styles.avatarGlow, { transform: [{ scale: speakAnim }] }]}>
          <LinearGradient
            colors={speaking ? ['#4ade80', '#22c55e'] : ['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.05)']}
            style={styles.avatarRing}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <Avatar uri={contactAvatar} name={contactName} size={100} />
          </LinearGradient>
        </Animated.View>
        <Text style={styles.contactName}>{contactName}</Text>

        {/* Voice waveform bars */}
        {(isTalking || speaking) && (
          <View style={styles.waveRow}>
            {[1,2,3,4,5,6,7].map((_, i) => (
              <WaveBar key={i} delay={i * 80} active={true} />
            ))}
          </View>
        )}
      </View>

      {/* Status */}
      <View style={styles.statusBox}>
        <Text style={[styles.statusText, { color: isTalking ? '#f87171' : speaking ? '#4ade80' : 'rgba(255,255,255,0.6)' }]}>
          {statusLabel()}
        </Text>
        {status === 'uploading' && <ActivityIndicator color="#6c63ff" style={{ marginTop: 8 }} />}
        {isTalking && (
          <View style={styles.timerBar}>
            <View style={[styles.timerFill, { width: `${(duration / MAX_RECORD_SEC) * 100}%` }]} />
          </View>
        )}
        {lastMsg && !speaking && (
          <Text style={styles.lastMsgText}>
            Last message at {lastMsg.ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        )}
      </View>

      {/* Instructions */}
      <View style={styles.instrRow}>
        <Ionicons name="information-circle-outline" size={14} color="rgba(255,255,255,0.4)" />
        <Text style={styles.instrText}>Hold the button to speak. Release to send. Max {MAX_RECORD_SEC}s.</Text>
      </View>

      {/* Main PTT Button */}
      <View style={styles.pttSection}>
        <Animated.View style={[styles.pttOuter, { transform: [{ scale: pulseAnim }] }]}>
          <LinearGradient
            colors={isTalking ? ['#ef4444','#dc2626'] : ['#6c63ff','#4f46e5']}
            style={styles.pttMiddle}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <TouchableOpacity
              style={styles.pttInner}
              onPressIn={startRecording}
              onPressOut={stopRecording}
              activeOpacity={1}
              disabled={!connected || status === 'uploading' || speaking}
            >
              <Ionicons
                name={isTalking ? 'mic' : 'mic-outline'}
                size={54}
                color="#fff"
              />
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>
        <Text style={styles.pttLabel}>
          {isTalking ? 'Release to Send' : 'Push to Talk'}
        </Text>
      </View>

      {/* Hang up */}
      <TouchableOpacity style={styles.hangupBtn} onPress={hangUp} disabled={isEnding}>
        <LinearGradient colors={['#ef4444','#dc2626']} style={styles.hangupGrad}>
          <Ionicons name="call" size={26} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
        </LinearGradient>
        <Text style={styles.hangupText}>End Session</Text>
      </TouchableOpacity>

      {/* Signal Lost Overlay */}
      {isEnding && (
        <Animated.View style={[styles.signalLostOverlay, { opacity: fadeAnim }]}>
          <View style={styles.signalLostContent}>
            {/* Signal bars fading out */}
            <View style={styles.signalBarsContainer}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Animated.View 
                  key={i} 
                  style={[
                    styles.signalBar, 
                    { 
                      height: 8 + i * 6,
                      opacity: fadeAnim,
                      transform: [{ scaleY: signalAnim }],
                    }
                  ]} 
                />
              ))}
            </View>

            {/* Signal Lost Text */}
            <Animated.View style={[{ opacity: fadeAnim }]}>
              <Text style={styles.signalLostText}>
                SIGNAL LOST
              </Text>
            </Animated.View>

            {/* Scanning animation */}
            <View style={styles.scannerLine}>
              <Animated.View 
                style={[
                  styles.scannerBeam,
                  { 
                    opacity: fadeAnim,
                  }
                ]} 
              />
            </View>

            {/* Session ended */}
            <Animated.View style={[{ opacity: fadeAnim }]}>
              <Text style={styles.sessionEndedText}>
                Session Ended
              </Text>
            </Animated.View>
          </View>
        </Animated.View>
      )}
    </LinearGradient>
  );
}

// ── Animated Wave Bar ───────────────────────────────────────────────────────
function WaveBar({ delay, active }) {
  const anim = useRef(new Animated.Value(6)).current;
  
  useEffect(() => {
    if (!active) { 
      anim.setValue(6); 
      return; 
    }
    
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 24 + Math.random() * 16, duration: 300 + delay, useNativeDriver: false }),
        Animated.timing(anim, { toValue: 6, duration: 300 + delay, useNativeDriver: false }),
      ])
    );
    loop.start();
    
    return () => loop.stop();
  }, [active, anim, delay]);
  
  return (
    <Animated.View style={[styles.waveBar, { height: anim }]} />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 56 : 44,
    paddingHorizontal: 20, paddingBottom: 16,
  },
  backBtn: { padding: 8 },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  connDot: { width: 7, height: 7, borderRadius: 4 },
  connText: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  callTime: { color: 'rgba(255,255,255,0.7)', fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },

  contactSection: { alignItems: 'center', paddingTop: 20, paddingBottom: 12 },
  avatarGlow: {},
  avatarRing: { borderRadius: 70, padding: 6, marginBottom: 4 },
  contactName: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 12 },
  waveRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 14, height: 44 },
  waveBar: { width: 4, borderRadius: 2, backgroundColor: '#6c63ff' },

  statusBox: { alignItems: 'center', marginVertical: 10, minHeight: 60 },
  statusText: { fontSize: 16, fontWeight: '600' },
  timerBar: { width: width * 0.55, height: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 2, marginTop: 10, overflow: 'hidden' },
  timerFill: { height: 4, backgroundColor: '#ef4444', borderRadius: 2 },
  lastMsgText: { color: 'rgba(255,255,255,0.35)', fontSize: 12, marginTop: 8 },

  instrRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginBottom: 8 },
  instrText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, textAlign: 'center', flex: 1, paddingHorizontal: 24 },

  pttSection: { alignItems: 'center', marginTop: 10 },
  pttOuter: {
    width: 170, height: 170, borderRadius: 85,
    backgroundColor: 'rgba(108,99,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  pttMiddle: {
    width: 140, height: 140, borderRadius: 70,
    alignItems: 'center', justifyContent: 'center',
  },
  pttInner: { width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center' },
  pttLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600', marginTop: 16 },

  hangupBtn: { alignItems: 'center', marginTop: 30, paddingBottom: 32 },
  hangupGrad: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  hangupText: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 8 },

  // Signal Lost Overlay
  signalLostOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 12, 41, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  signalLostContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  signalBarsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    marginBottom: 40,
  },
  signalBar: {
    width: 6,
    backgroundColor: '#ef4444',
    borderRadius: 3,
    transformOrigin: 'bottom',
  },
  signalLostText: {
    color: '#ef4444',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 24,
    textAlign: 'center',
  },
  scannerLine: {
    width: 120,
    height: 3,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 2,
    marginVertical: 20,
    overflow: 'hidden',
  },
  scannerBeam: {
    width: '100%',
    height: '100%',
    backgroundColor: '#ef4444',
    borderRadius: 2,
  },
  sessionEndedText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
    marginTop: 20,
    fontWeight: '600',
  },
});
