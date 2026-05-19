import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import Avatar from './Avatar';
import { formatChatTime } from '../utils/helpers';

export function StatusItem({ story, onPress }) {
  const { colors } = useTheme();
  const hasViewed = story.hasViewed;

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.avatarWrapper}>
        <LinearGradient
          colors={hasViewed ? [colors.textTertiary, colors.textTertiary] : ['#00D26A', '#00BCD4', '#7C4DFF']}
          style={styles.ring}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={[styles.ringInner, { backgroundColor: colors.background }]}>
            <Avatar
              uri={story.user?.avatar_url}
              name={story.user?.display_name || story.user?.phone}
              size={52}
            />
          </View>
        </LinearGradient>
      </View>
      <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
        {story.user?.display_name || story.user?.phone || 'Unknown'}
      </Text>
      <Text style={[styles.time, { color: colors.textTertiary }]}>
        {formatChatTime(story.created_at)}
      </Text>
    </TouchableOpacity>
  );
}

export function AddStatusButton({ onPress, userAvatar, userName }) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.avatarWrapper}>
        <Avatar uri={userAvatar} name={userName} size={56} />
        <View style={[styles.addBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
          <Ionicons name="add" size={16} color="#FFFFFF" />
        </View>
      </View>
      <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
        My Status
      </Text>
      <Text style={[styles.time, { color: colors.textTertiary }]}>
        Tap to add
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginHorizontal: 8,
    width: 72,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 6,
  },
  ring: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  name: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  time: {
    fontSize: 10,
    textAlign: 'center',
    marginTop: 2,
  },
});
