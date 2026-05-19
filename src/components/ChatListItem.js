import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import Avatar from './Avatar';
import { formatChatTime, truncate } from '../utils/helpers';

export default function ChatListItem({ conversation, currentUserId, onPress, onLongPress }) {
  const { colors } = useTheme();

  // Determine the other user's info for direct chats
  const isGroup = conversation.is_group;
  const otherParticipant = !isGroup
    ? conversation.participants?.find((p) => p.user_id !== currentUserId)
    : null;
  const otherUser = otherParticipant?.users || otherParticipant?.user;

  const displayName = isGroup
    ? conversation.group_name
    : otherUser?.display_name || otherUser?.phone || 'Unknown';
  const avatarUri = isGroup ? conversation.group_avatar : otherUser?.avatar_url;
  const isOnline = !isGroup && otherUser?.is_online;
  const unreadCount = conversation.myParticipation?.unread_count || 0;
  const lastMessageTime = formatChatTime(conversation.last_message_time);

  // Format preview text
  let previewText = conversation.last_message_text || 'Start chatting...';
  if (conversation.last_message_sender_name && conversation.last_message_sender_id !== currentUserId) {
    if (isGroup) {
      previewText = `${conversation.last_message_sender_name}: ${previewText}`;
    }
  }

  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[styles.container, { backgroundColor: colors.surface }]}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.8}
      >
      <Avatar
        uri={avatarUri}
        name={displayName}
        size={54}
        showOnline={!isGroup}
        isOnline={isOnline}
      />

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={[
              styles.name,
              { color: colors.text },
              unreadCount > 0 && styles.nameBold,
            ]}
            numberOfLines={1}
          >
            {displayName}
          </Text>
          <Text
            style={[
              styles.time,
              { color: unreadCount > 0 ? colors.primary : colors.textTertiary },
            ]}
          >
            {lastMessageTime}
          </Text>
        </View>

        <View style={styles.bottomRow}>
          {conversation.last_message_sender_id === currentUserId && (
            <Ionicons
              name="checkmark-done"
              size={16}
              color={colors.tickRead}
              style={styles.tick}
            />
          )}
          <Text
            style={[
              styles.preview,
              {
                color: unreadCount > 0 ? colors.textSecondary : colors.textTertiary,
              },
              unreadCount > 0 && styles.previewBold,
            ]}
            numberOfLines={1}
          >
            {truncate(previewText, 50)}
          </Text>

          {unreadCount > 0 && (
            <LinearGradient
              colors={['#00D26A', '#00BCD4']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.badge}
            >
              <Text style={styles.badgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </LinearGradient>
          )}
        </View>
      </View>
    </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  content: {
    flex: 1,
    marginLeft: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  nameBold: {
    fontWeight: '700',
  },
  time: {
    fontSize: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tick: {
    marginRight: 4,
  },
  preview: {
    fontSize: 14,
    flex: 1,
  },
  previewBold: {
    fontWeight: '600',
  },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginLeft: 8,
    shadowColor: '#00D26A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
