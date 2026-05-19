import React, { memo, useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { useTheme } from '../contexts/ThemeContext';
import { formatMessageTime } from '../utils/helpers';
import { getSettings } from '../utils/settingsStorage';
import QuizMessage from './QuizMessage';

const ChatBubble = memo(function ChatBubble({
  message,
  isMine,
  showSenderName,
  onReply,
  onDelete,
  onLongPress,
  onImagePress,
}) {
  const { colors } = useTheme();

  const bubbleColor = isMine ? 'transparent' : colors.bubbleReceived;
  const textColor = isMine ? colors.bubbleSentText : colors.bubbleReceivedText;
  const time = formatMessageTime(message.created_at);
  
  // Voice playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const soundRef = useRef(null);
  
  // Font size state
  const [fontSize, setFontSize] = useState('medium');
  
  useEffect(() => {
    const settings = getSettings();
    setFontSize(settings.chat.fontSize || 'medium');
    
    const handleSettingsChange = (event) => {
      setFontSize(event.detail.chat.fontSize || 'medium');
    };
    
    window.addEventListener('settingsChanged', handleSettingsChange);
    return () => window.removeEventListener('settingsChanged', handleSettingsChange);
  }, []);
  
  // Get font sizes based on setting
  const getFontSize = (baseSize) => {
    if (fontSize === 'small') {
      return Math.round(baseSize * 0.8);
    } else if (fontSize === 'large') {
      return Math.round(baseSize * 1.3);
    }
    return baseSize; // medium
  };
  
  const fontSizes = {
    text: getFontSize(15),
    caption: getFontSize(14),
    time: getFontSize(11),
    senderName: getFontSize(13),
    replySender: getFontSize(12),
    replyText: getFontSize(12),
    voiceDuration: getFontSize(11),
    deletedText: getFontSize(13),
    systemText: getFontSize(13),
  };
  
  // Unique System: Double Tap to React
  const [liked, setLiked] = useState(false);
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const lastTapRef = useRef(0);

  const handleDoubleTap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setLiked(true);
    
    // Reset animations
    scaleAnim.setValue(0);
    opacityAnim.setValue(1);
    floatAnim.setValue(0);

    // Play smooth beautiful animation
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.timing(floatAnim, {
        toValue: -50,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 800,
        delay: 400,
        useNativeDriver: true,
      })
    ]).start(() => setLiked(false));
  };

  const handlePress = () => {
    const now = Date.now();
    const DOUBLE_PRESS_DELAY = 300;
    if (now - lastTapRef.current < DOUBLE_PRESS_DELAY) {
      handleDoubleTap();
    }
    lastTapRef.current = now;
  };

  if (message.is_deleted) {
    return (
      <View
        style={[
          styles.container,
          isMine ? styles.containerRight : styles.containerLeft,
        ]}
      >
        <View
          style={[
            styles.bubble,
            styles.deletedBubble,
            { backgroundColor: bubbleColor, borderColor: colors.border },
            isMine ? styles.bubbleRight : styles.bubbleLeft,
          ]}
        >
          <Ionicons name="ban-outline" size={14} color={colors.textTertiary} />
          <Text style={[styles.deletedText, { color: colors.textTertiary, fontSize: fontSizes.deletedText }]}>
            This message was deleted
          </Text>
        </View>
      </View>
    );
  }

  // System message
  if (message.type === 'system') {
    return (
      <View style={styles.systemContainer}>
        <View style={[styles.systemBubble, { backgroundColor: colors.primaryFaded }]}>
          <Text style={[styles.systemText, { color: colors.textSecondary, fontSize: fontSizes.systemText }]}>
            {message.content}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[
        styles.container,
        isMine ? styles.containerRight : styles.containerLeft,
      ]}
      onPress={handlePress}
      onLongPress={() => onLongPress?.(message)}
      activeOpacity={0.8}
      delayLongPress={300}
    >
      <View style={styles.bubbleWrapper}>
        {/* Animated Heart Overlay for the Unique System */}
        {liked && (
          <Animated.View style={[styles.floatingHeart, {
            opacity: opacityAnim,
            transform: [
              { scale: scaleAnim },
              { translateY: floatAnim }
            ]
          }]}>
            <LinearGradient
              colors={['#FF4081', '#FF6D00']}
              style={styles.heartGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name="heart" size={40} color="#FFF" />
            </LinearGradient>
          </Animated.View>
        )}
        
        {isMine ? (
          <LinearGradient
            colors={['#1A1232', '#2D1F5E']}
            style={[styles.bubble, styles.bubbleRight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {renderBubbleContent(true)}
          </LinearGradient>
        ) : (
          <View
            style={[
              styles.bubble,
              styles.bubbleLeft,
              { backgroundColor: bubbleColor },
            ]}
          >
            {renderBubbleContent(false)}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  function renderBubbleContent(isSent) {
    return (
      <>
        {/* Reply preview */}
        {message.reply_to_content && (
          <View style={[styles.replyPreview, { borderLeftColor: colors.primary }]}>
            <Text style={[styles.replySender, { color: colors.primary, fontSize: fontSizes.replySender }]}>
              {message.reply_to_sender || 'User'}
            </Text>
            <Text style={[styles.replyText, { color: colors.textSecondary, fontSize: fontSizes.replyText }]} numberOfLines={1}>
              {message.reply_to_content}
            </Text>
          </View>
        )}

        {/* Sender name for groups */}
        {showSenderName && !isMine && (
          <Text style={[styles.senderName, { color: colors.primary, fontSize: fontSizes.senderName }]}>
            {message.sender_name || 'Unknown'}
          </Text>
        )}

        {/* Image message */}
        {message.type === 'image' && message.media_url && (
          <TouchableOpacity onPress={() => onImagePress?.(message.media_url)} activeOpacity={0.9}>
            <Image
              source={{ uri: message.media_url }}
              style={styles.imageContent}
              resizeMode="cover"
            />
          </TouchableOpacity>
        )}

        {/* Voice message */}
        {message.type === 'voice' && (() => {
          const parts = (message.content || '').split('|');
          const voiceDuration = parts[0] || 'Voice';
          const voiceEffect = parts[1] || 'normal';
          const rateMap = { normal: 1.0, chipmunk: 1.7, deep: 0.65 };
          const effectEmoji = { chipmunk: '🐿 ', deep: '🔊 ', normal: '' };

          const handleVoicePlayPause = async () => {
            try {
              if (isPlaying && soundRef.current) {
                // Pause
                await soundRef.current.pauseAsync();
                setIsPlaying(false);
              } else if (isPlaying && !soundRef.current) {
                // Resume
                await soundRef.current?.resumeAsync();
                setIsPlaying(true);
              } else {
                // Play
                // Stop any previous sound
                if (typeof window !== 'undefined' && window.currentSound) {
                  try {
                    await window.currentSound.stopAsync();
                    await window.currentSound.unloadAsync();
                  } catch (e) {}
                }

                const { sound } = await Audio.Sound.createAsync(
                  { uri: message.media_url },
                  { rate: rateMap[voiceEffect] || 1.0, shouldCorrectPitch: false }
                );

                soundRef.current = sound;
                if (typeof window !== 'undefined') window.currentSound = sound;

                // Set completion callback
                sound.setOnPlaybackStatusUpdate((status) => {
                  if (status.didJustFinish && !status.isLooping) {
                    setIsPlaying(false);
                    soundRef.current = null;
                  }
                });

                setIsPlaying(true);
                await sound.playAsync();
              }
            } catch (e) {
              console.error('Audio play/pause error:', e);
              setIsPlaying(false);
              soundRef.current = null;
            }
          };

          return (
            <TouchableOpacity
              style={styles.voiceContainer}
              onPress={handleVoicePlayPause}
              activeOpacity={0.7}
            >
              <Ionicons name={isPlaying ? 'pause-circle' : 'play-circle'} size={28} color={textColor} />
              <View style={[styles.voiceWave, { backgroundColor: textColor + '40' }]}>
                {[...Array(20)].map((_, i) => (
                  <View
                    key={i}
                    style={[styles.voiceBar, { backgroundColor: textColor, height: Math.random() * 18 + 4 }]}
                  />
                ))}
              </View>
              <Text style={[styles.voiceDuration, { color: textColor, fontSize: fontSizes.voiceDuration }]}>
                {effectEmoji[voiceEffect] || ''}{voiceDuration}
              </Text>
            </TouchableOpacity>
          );
        })()}

        {/* Text content */}
        {message.type === 'text' && message.content && (
          <Text style={[styles.text, { color: textColor, fontSize: fontSizes.text }]}>
            {message.content}
          </Text>
        )}

        {/* Quiz message */}
        {message.type === 'quiz' && message.content && (() => {
          try {
            const quiz = typeof message.content === 'string' 
              ? JSON.parse(message.content) 
              : message.content;
            return (
              <QuizMessage
                quiz={quiz}
                colors={colors}
                isMine={isSent}
                onComplete={(result) => {
                  // Quiz completed - could save result here if needed
                  console.log('Quiz completed:', result);
                }}
              />
            );
          } catch (e) {
            console.error('Error parsing quiz:', e);
            return (
              <Text style={[styles.text, { color: textColor, fontSize: fontSizes.text }]}>
                📚 Quiz Message
              </Text>
            );
          }
        })()}

        {/* Caption for images */}
        {message.type === 'image' && message.content && (
          <Text style={[styles.caption, { color: textColor, fontSize: fontSizes.caption }]}>
            {message.content}
          </Text>
        )}

        {/* Time and status */}
        <View style={styles.meta}>
          <Text style={[styles.time, { color: isMine ? 'rgba(255,255,255,0.6)' : colors.textTertiary, fontSize: fontSizes.time }]}>
            {time}
          </Text>
          {isMine && (
            <Ionicons
              name={
                message.status === 'read'
                  ? 'checkmark-done'
                  : message.status === 'delivered'
                  ? 'checkmark-done'
                  : 'checkmark'
              }
              size={14}
              color={message.status === 'read' ? colors.tickRead : colors.tickDefault}
              style={styles.statusIcon}
            />
          )}
        </View>
      </>
    );
  }
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    marginVertical: 2,
  },
  containerLeft: {
    alignItems: 'flex-start',
  },
  containerRight: {
    alignItems: 'flex-end',
  },
  bubble: {
    maxWidth: '100%',
    minWidth: 80,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  bubbleLeft: {
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 20,
  },
  bubbleRight: {
    borderTopRightRadius: 6,
    borderBottomRightRadius: 20,
    borderColor: 'rgba(201,168,76,0.15)', // subtle gold border for sent
  },
  bubbleWrapper: {
    maxWidth: '82%',
    position: 'relative',
  },
  floatingHeart: {
    position: 'absolute',
    top: '30%',
    left: '40%',
    zIndex: 100,
    marginLeft: -25,
    marginTop: -25,
    shadowColor: '#FF4081',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  heartGradient: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deletedBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 8,
  },
  deletedText: {
    fontSize: 13,
    fontStyle: 'italic',
    marginLeft: 6,
  },
  senderName: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  caption: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  time: {
    fontSize: 11,
  },
  statusIcon: {
    marginLeft: 4,
  },
  imageContent: {
    width: 220,
    height: 220,
    borderRadius: 12,
    marginBottom: 4,
  },
  replyPreview: {
    borderLeftWidth: 3,
    paddingLeft: 10,
    marginBottom: 8,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingRight: 10,
  },
  replySender: {
    fontSize: 12,
    fontWeight: '700',
  },
  replyText: {
    fontSize: 12,
    marginTop: 1,
  },
  voiceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    minWidth: 180,
  },
  voiceWave: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    height: 28,
    marginHorizontal: 8,
    borderRadius: 14,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  voiceBar: {
    width: 2.5,
    marginHorizontal: 1,
    borderRadius: 2,
  },
  voiceDuration: {
    fontSize: 11,
    minWidth: 30,
  },
  systemContainer: {
    alignItems: 'center',
    marginVertical: 8,
    paddingHorizontal: 16,
  },
  systemBubble: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  systemText: {
    fontSize: 12,
    textAlign: 'center',
  },
});

export default ChatBubble;
