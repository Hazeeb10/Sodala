import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
  Keyboard,
  Text,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { getSettings } from '../utils/settingsStorage';

export default function MessageInput({
  onSend,
  onPickImage,
  onRecordVoice,
  replyingTo,
  onCancelReply,
  onTyping,
}) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [sendOnEnter, setSendOnEnter] = useState(false);
  const inputRef = useRef(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Load settings on mount
  useEffect(() => {
    const settings = getSettings();
    setSendOnEnter(settings.chat.sendOnEnter);
    
    // Listen for settings changes
    const handleSettingsChange = (event) => {
      setSendOnEnter(event.detail.chat.sendOnEnter);
    };
    
    if (typeof window !== 'undefined') {
      window.addEventListener('settingsChanged', handleSettingsChange);
      return () => window.removeEventListener('settingsChanged', handleSettingsChange);
    }
  }, []);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Animate send button
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 0.8, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }),
    ]).start();

    onSend?.(trimmed);
    setText('');
  };

  const handleTextChange = (val) => {
    setText(val);
    onTyping?.();
  };

  const hasText = text.trim().length > 0;

  return (
    <View style={[styles.wrapper, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
      {/* Reply preview bar */}
      {replyingTo && (
        <View style={[styles.replyBar, { backgroundColor: colors.surfaceElevated, borderLeftColor: colors.primary }]}>
          <View style={styles.replyContent}>
            <Text style={[styles.replyName, { color: colors.primary }]}>
              {replyingTo.sender_name || 'User'}
            </Text>
            <Text style={[styles.replyText, { color: colors.textSecondary }]} numberOfLines={1}>
              {replyingTo.type === 'image' ? '📷 Photo' : replyingTo.content}
            </Text>
          </View>
          <TouchableOpacity onPress={onCancelReply} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={20} color={colors.textTertiary} />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.container}>
        {/* Emoji / Attach button */}
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onPickImage}
          activeOpacity={0.7}
        >
          <Ionicons name="image-outline" size={24} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Text Input */}
        <View style={[styles.inputWrapper, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <TextInput
            ref={inputRef}
            style={[styles.input, { color: colors.text }]}
            placeholder="Type a message..."
            placeholderTextColor={colors.placeholder}
            value={text}
            onChangeText={handleTextChange}
            multiline={!sendOnEnter}
            maxLength={4000}
            returnKeyType="send"
            blurOnSubmit={false}
            onSubmitEditing={() => {
              if (sendOnEnter && hasText) {
                handleSend();
              }
            }}
            dataSet={{ gramm: 'false', gramm_editor: 'false' }}
          />
        </View>

        {/* Send or Voice button */}
        {hasText ? (
          <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: colors.primary }]}
              onPress={handleSend}
              activeOpacity={0.8}
            >
              <Ionicons name="send" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: colors.primary }]}
            onPress={onRecordVoice}
            activeOpacity={0.8}
          >
            <Ionicons name="mic" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderLeftWidth: 3,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 8,
  },
  replyContent: {
    flex: 1,
  },
  replyName: {
    fontSize: 13,
    fontWeight: '700',
  },
  replyText: {
    fontSize: 13,
    marginTop: 1,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  iconBtn: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    maxHeight: 120,
    minHeight: 44,
    justifyContent: 'center',
    marginHorizontal: 6,
  },
  input: {
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    maxHeight: 100,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
