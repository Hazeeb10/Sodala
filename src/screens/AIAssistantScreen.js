import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, Platform, ActivityIndicator,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { sendToGemini } from '../lib/gemini';

const WELCOME = {
  id: 'welcome',
  role: 'model',
  content: "Hey! I'm Sodala AI 👋\n\nI can help you with anything — questions, writing, coding, advice, or just a chat. What's on your mind?",
};

// Hardcoded colors
const COLORS = {
  background: '#0E0C1E',
  surface: '#17143A',
  surfaceElevated: '#1F1C4A',
  border: '#2A2560',
  divider: '#1C1845',
  inputBg: '#1F1C4A',
  placeholder: '#4A4070',
  text: '#EDE9FF',
  textSecondary: '#A99CCA',
  primary: '#A78BFA',
  primaryDark: '#7C5CBF',
  primaryLight: '#C4B5FD',
  headerGradient: ['#1A1742', '#252266'],
  danger: '#F43F5E',
};

export default function AIAssistantScreen({ navigation }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [retryStatus, setRetryStatus] = useState(null);
  const flatListRef = useRef(null);

  // Animated dots
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  const startTypingAnimation = useCallback(() => {
    const pulse = (dot, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0.3, duration: 300, useNativeDriver: true }),
        ])
      );
    Animated.parallel([pulse(dot1, 0), pulse(dot2, 200), pulse(dot3, 400)]).start();
  }, []);

  const stopTypingAnimation = useCallback(() => {
    dot1.stopAnimation();
    dot2.stopAnimation();
    dot3.stopAnimation();
    dot1.setValue(0.3);
    dot2.setValue(0.3);
    dot3.setValue(0.3);
  }, []);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg = { id: Date.now().toString(), role: 'user', content: trimmed };
    setMessages([...messages, userMsg]);
    setInput('');
    setLoading(true);
    startTypingAnimation();

    try {
      const history = [...messages, userMsg]
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const reply = await sendToGemini(history, (status) => setRetryStatus(status));
      setMessages((prev) => [...prev, { id: (Date.now() + 1).toString(), role: 'model', content: reply }]);
    } catch (e) {
      setMessages((prev) => [...prev, { id: (Date.now() + 1).toString(), role: 'model', content: `⚠️ ${e.message}`, isError: true }]);
    } finally {
      setLoading(false);
      setRetryStatus(null);
      stopTypingAnimation();
    }
  };

  const renderMessage = ({ item }) => {
    const isUser = item.role === 'user';
    return (
      <View style={isUser ? styles.msgRowRight : styles.msgRowLeft}>
        {!isUser && (
          <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.botAvatar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
          </LinearGradient>
        )}
        {isUser ? (
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryDark]}
            style={[styles.bubble, { maxWidth: '80%' }]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <Text style={[styles.msgText, { color: '#FFFFFF' }]}>{item.content}</Text>
          </LinearGradient>
        ) : (
          <View style={[styles.bubble, { maxWidth: '80%', backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border, borderWidth: 1 }]}>
            <Text style={[styles.msgText, { color: item.isError ? COLORS.danger : COLORS.text }]}>{item.content}</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      {/* Header */}
      <LinearGradient
        colors={COLORS.headerGradient}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <LinearGradient colors={[COLORS.primaryLight, COLORS.primary]} style={styles.headerAvatar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <Ionicons name="sparkles" size={22} color="#FFFFFF" />
        </LinearGradient>
        <View style={styles.headerText}>
          <Text style={styles.headerName}>Sodala AI</Text>
          <Text style={styles.headerSub}>Powered by Gemini</Text>
        </View>
        <TouchableOpacity style={styles.clearBtn} onPress={() => setMessages([WELCOME])}>
          <Ionicons name="refresh-outline" size={20} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.list}
        scrollEnabled={true}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
      />

      {/* Typing indicator */}
      {loading && (
        <View style={styles.typingRow}>
          <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.botAvatar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
          </LinearGradient>
          <View style={[styles.typingBubble, { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border }]}>
            {[dot1, dot2, dot3].map((dot, i) => (
              <Animated.View key={i} style={[styles.typingDot, { backgroundColor: COLORS.primary, opacity: dot }]} />
            ))}
          </View>
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputBar, { backgroundColor: COLORS.surface, borderTopColor: COLORS.divider }]}>
        <View style={[styles.inputWrap, { backgroundColor: COLORS.inputBg, borderColor: COLORS.border }]}>
          <TextInput
            style={[styles.input, { color: COLORS.text }]}
            placeholder="Ask me anything..."
            placeholderTextColor={COLORS.placeholder}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={4000}
          />
        </View>
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: input.trim() && !loading ? COLORS.primary : COLORS.border }]}
          onPress={handleSend}
          disabled={!input.trim() || loading}
        >
          {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="send" size={18} color="#FFFFFF" />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingVertical: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerAvatar: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  headerText: { flex: 1 },
  headerName: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  headerSub: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  clearBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 12, paddingVertical: 12 },
  msgRowRight: { marginVertical: 6, alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'flex-end' },
  msgRowLeft: { marginVertical: 6, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'flex-end' },
  botAvatar: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  msgText: { fontSize: 15, lineHeight: 22 },
  typingRow: { marginHorizontal: 12, marginVertical: 8, flexDirection: 'row', alignItems: 'flex-end' },
  typingBubble: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 18, borderWidth: 1 },
  typingDot: { width: 7, height: 7, borderRadius: 3.5, marginHorizontal: 3 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1 },
  inputWrap: { flex: 1, borderRadius: 22, borderWidth: 1, minHeight: 44, maxHeight: 120, justifyContent: 'center', marginRight: 8 },
  input: { fontSize: 15, paddingHorizontal: 16, paddingVertical: 8, maxHeight: 100 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
