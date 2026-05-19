import React, { useEffect, useState } from 'react';
import {
  View, Text, Modal, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Linking, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';

export default function UserProfileSheet({ visible, userId, onClose, onStartChat }) {
  const { colors } = useTheme();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mutualCount, setMutualCount] = useState(0);

  useEffect(() => {
    if (visible && userId) fetchProfile();
  }, [visible, userId]);

  const fetchProfile = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('users')
      .select('id, display_name, username, bio, avatar_url, phone, birthday, created_at, is_online, last_seen')
      .eq('id', userId)
      .single();
    setProfile(data);
    setLoading(false);
  };

  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : '';

  const isOnline = profile?.is_online;

  const lastSeenText = () => {
    if (!profile?.last_seen) return 'Long ago';
    const diff = Date.now() - new Date(profile.last_seen).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 2) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return new Date(profile.last_seen).toLocaleDateString();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>

          {/* Header gradient with avatar */}
          <LinearGradient
            colors={['#6c63ff', '#4f46e5', '#00BCD4']}
            style={styles.headerGrad}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          >
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color="#fff" />
            </TouchableOpacity>
            {loading ? (
              <ActivityIndicator color="#fff" size="large" style={{ marginTop: 40 }} />
            ) : (
              <>
                <View style={styles.avatarWrap}>
                  <Avatar uri={profile?.avatar_url} name={profile?.display_name} size={90} />
                  {isOnline && <View style={styles.onlineDot} />}
                </View>
                <Text style={styles.name}>{profile?.display_name || 'Unknown'}</Text>
                {profile?.username ? (
                  <Text style={styles.handle}>@{profile.username}</Text>
                ) : null}
                <View style={styles.statusPill}>
                  <View style={[styles.statusDot, { backgroundColor: isOnline ? '#4ade80' : '#94a3b8' }]} />
                  <Text style={styles.statusText}>{isOnline ? 'Online now' : `Last seen ${lastSeenText()}`}</Text>
                </View>
              </>
            )}
          </LinearGradient>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {!loading && profile && (
              <>
                {/* Bio */}
                {profile.bio ? (
                  <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.infoLabel, { color: colors.textTertiary }]}>About</Text>
                    <Text style={[styles.infoValue, { color: colors.text }]}>{profile.bio}</Text>
                  </View>
                ) : null}

                {/* Info row cards */}
                <View style={styles.infoRow}>
                  <View style={[styles.infoChip, { backgroundColor: colors.surface }]}>
                    <Ionicons name="call-outline" size={18} color="#6c63ff" />
                    <Text style={[styles.chipText, { color: colors.text }]}>{profile.phone}</Text>
                  </View>
                  {profile.birthday ? (
                    <View style={[styles.infoChip, { backgroundColor: colors.surface }]}>
                      <Ionicons name="gift-outline" size={18} color="#f59e0b" />
                      <Text style={[styles.chipText, { color: colors.text }]}>{profile.birthday}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.infoRow}>
                  <View style={[styles.infoChip, { backgroundColor: colors.surface }]}>
                    <Ionicons name="calendar-outline" size={18} color="#10b981" />
                    <Text style={[styles.chipText, { color: colors.text }]}>Joined {joinDate}</Text>
                  </View>
                </View>

                {/* Divider */}
                <View style={[styles.divider, { backgroundColor: colors.divider }]} />

                {/* Actions */}
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#6c63ff' }]}
                  onPress={() => { onClose(); onStartChat?.(); }}
                >
                  <Ionicons name="chatbubble-outline" size={20} color="#fff" />
                  <Text style={styles.actionBtnText}>Send Message</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.surface, marginTop: 8 }]}
                  onPress={() => Linking.openURL(`tel:${profile.phone}`)}
                >
                  <Ionicons name="call-outline" size={20} color="#6c63ff" />
                  <Text style={[styles.actionBtnText, { color: '#6c63ff' }]}>Voice Call</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', maxHeight: '88%' },
  headerGrad: { paddingTop: 20, paddingBottom: 28, alignItems: 'center' },
  closeBtn: { position: 'absolute', top: 16, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  avatarWrap: { position: 'relative', marginTop: 16 },
  onlineDot: { position: 'absolute', bottom: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: '#4ade80', borderWidth: 2.5, borderColor: '#fff' },
  name: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 12 },
  handle: { color: 'rgba(255,255,255,0.75)', fontSize: 14, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginTop: 10 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: '#fff', fontSize: 12, fontWeight: '500' },
  body: { padding: 16 },
  infoCard: { borderRadius: 12, padding: 14, marginBottom: 10 },
  infoLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 },
  infoValue: { fontSize: 14, lineHeight: 20 },
  infoRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  infoChip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 12, flex: 1 },
  chipText: { fontSize: 13, fontWeight: '500', flex: 1 },
  divider: { height: 1, marginVertical: 12 },
  actionBtn: { borderRadius: 12, padding: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
