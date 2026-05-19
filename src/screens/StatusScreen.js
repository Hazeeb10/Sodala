import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  Modal,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import { StatusItem, AddStatusButton } from '../components/StatusItem';
import { formatChatTime } from '../utils/helpers';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function StatusScreen() {
  const { colors } = useTheme();
  const { user } = useUser();
  const [stories, setStories] = useState([]);
  const [myStories, setMyStories] = useState([]);
  const [viewingStory, setViewingStory] = useState(null);
  const [storyIndex, setStoryIndex] = useState(0);
  const [statusPreview, setStatusPreview] = useState(null);
  const [sendingStatus, setSendingStatus] = useState(false);

  const fetchStories = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('stories')
        .select('*, users:user_id(*)')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (data) {
        // Separate my stories and others
        const mine = data.filter((s) => s.user_id === user.id);
        const others = data.filter((s) => s.user_id !== user.id);

        // Group by user
        const grouped = {};
        others.forEach((s) => {
          if (!grouped[s.user_id]) {
            grouped[s.user_id] = {
              user: s.users,
              stories: [],
              created_at: s.created_at,
            };
          }
          grouped[s.user_id].stories.push(s);
        });

        setMyStories(mine);
        setStories(Object.values(grouped));
      }
    } catch (e) {
      console.error('Fetch stories error:', e);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchStories();
    }, [fetchStories])
  );

  const addStory = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true,
        aspect: [9, 16],
      });

      if (!result.canceled && result.assets[0]) {
        setStatusPreview(result.assets[0].uri);
      }
    } catch (e) {
      console.error('Add story error:', e);
      Alert.alert('Error', 'Failed to pick status image');
    }
  };

  const handleSendStatus = async () => {
    if (!statusPreview) return;
    setSendingStatus(true);
    try {
      const ext = statusPreview.split('.').pop() || 'jpg';
      const fileName = `${user.id}/${Date.now()}.${ext}`;

      const response = await fetch(statusPreview);
      const blob = await response.blob();
      const reader = new FileReader();
      const arrayBuffer = await new Promise((resolve) => {
        reader.onloadend = () => resolve(reader.result);
        reader.readAsArrayBuffer(blob);
      });

      const { error: uploadError } = await supabase.storage
        .from('stories')
        .upload(fileName, arrayBuffer, {
          contentType: blob.type || 'image/jpeg',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('stories')
        .getPublicUrl(fileName);

      await supabase.from('stories').insert({
        user_id: user.id,
        media_url: urlData.publicUrl,
        type: 'image',
      });

      setStatusPreview(null);
      fetchStories();
    } catch (e) {
      console.error('Send status error:', e);
      Alert.alert('Error', 'Failed to send status');
    } finally {
      setSendingStatus(false);
    }
  };

  const viewStory = (storyGroup) => {
    setViewingStory(storyGroup);
    setStoryIndex(0);
  };

  const nextStory = () => {
    if (!viewingStory) return;
    if (storyIndex < viewingStory.stories.length - 1) {
      setStoryIndex(storyIndex + 1);
    } else {
      setViewingStory(null);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={colors.headerGradient} style={styles.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>Status</Text>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* My Status */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>MY STATUS</Text>
          <TouchableOpacity
            style={[styles.myStatusRow, { backgroundColor: colors.surface }]}
            onPress={myStories.length > 0 ? () => viewStory({ user, stories: myStories }) : addStory}
            activeOpacity={0.7}
          >
            <View style={styles.myStatusAvatar}>
              <AddStatusButton
                onPress={addStory}
                userAvatar={user?.avatar_url}
                userName={user?.display_name}
              />
            </View>
          </TouchableOpacity>
        </View>

        {/* Recent updates */}
        {stories.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>RECENT UPDATES</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storiesRow}>
              {stories.map((group, idx) => (
                <StatusItem
                  key={idx}
                  story={group}
                  onPress={() => viewStory(group)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {stories.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="aperture-outline" size={56} color={colors.textTertiary} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No status updates</Text>
            <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
              Status updates from your friends will appear here
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Add status FAB */}
      <TouchableOpacity style={styles.fab} onPress={addStory} activeOpacity={0.85}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={styles.fabGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Ionicons name="camera" size={26} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity>

      {/* Story Viewer Modal */}
      <Modal visible={!!viewingStory} animationType="fade" transparent>
        <View style={styles.storyModal}>
          {viewingStory && viewingStory.stories[storyIndex] && (
            <>
              {/* Progress bars */}
              <View style={styles.progressContainer}>
                {viewingStory.stories.map((_, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.progressBar,
                      {
                        backgroundColor: idx <= storyIndex ? '#FFFFFF' : 'rgba(255,255,255,0.3)',
                      },
                    ]}
                  />
                ))}
              </View>

              {/* Story header */}
              <View style={styles.storyHeader}>
                <View style={styles.storyUserInfo}>
                  <Image
                    source={{ uri: viewingStory.user?.avatar_url }}
                    style={styles.storyAvatar}
                  />
                  <View>
                    <Text style={styles.storyUserName}>
                      {viewingStory.user?.display_name || viewingStory.user?.phone}
                    </Text>
                    <Text style={styles.storyTime}>
                      {formatChatTime(viewingStory.stories[storyIndex].created_at)}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setViewingStory(null)}>
                  <Ionicons name="close" size={28} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Story content */}
              <TouchableOpacity
                style={styles.storyContent}
                activeOpacity={1}
                onPress={nextStory}
              >
                {viewingStory.stories[storyIndex].media_url ? (
                  <Image
                    source={{ uri: viewingStory.stories[storyIndex].media_url }}
                    style={styles.storyImage}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={[styles.textStory, { backgroundColor: viewingStory.stories[storyIndex].bg_color || '#075E54' }]}>
                    <Text style={styles.textStoryContent}>
                      {viewingStory.stories[storyIndex].text_content}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              {viewingStory.stories[storyIndex].caption && (
                <View style={styles.captionContainer}>
                  <Text style={styles.captionText}>
                    {viewingStory.stories[storyIndex].caption}
                  </Text>
                </View>
              )}
            </>
          )}
        </View>
      </Modal>

      {/* Status preview modal - WhatsApp style */}
      <Modal visible={!!statusPreview} transparent animationType="slide">
        <View style={[styles.previewModal, { backgroundColor: '#000' }]}>
          {/* Close button */}
          <TouchableOpacity
            style={styles.previewCloseBtn}
            onPress={() => setStatusPreview(null)}
          >
            <Ionicons name="close" size={28} color="#FFF" />
          </TouchableOpacity>

          {/* Image */}
          {statusPreview && (
            <Image
              source={{ uri: statusPreview }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          )}

          {/* Send button */}
          <View style={styles.previewSendContainer}>
            <TouchableOpacity
              style={[styles.previewSendBtn, { backgroundColor: '#A78BFA' }]}
              onPress={handleSendStatus}
              disabled={sendingStatus}
            >
              {sendingStatus ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Ionicons name="send" size={24} color="#FFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 18,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  section: {
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  myStatusRow: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  myStatusAvatar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storiesRow: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    backgroundColor: 'transparent',
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#A78BFA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  fabGradient: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Story viewer
  storyModal: {
    flex: 1,
    backgroundColor: '#000000',
  },
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingTop: 50,
    gap: 4,
  },
  progressBar: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
  },
  storyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  storyUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storyAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  storyUserName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  storyTime: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
  },
  storyContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyImage: {
    width: SCREEN_WIDTH,
    height: '100%',
  },
  textStory: {
    flex: 1,
    width: SCREEN_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  textStoryContent: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  captionContainer: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  captionText: {
    color: '#FFFFFF',
    fontSize: 15,
    textAlign: 'center',
  },
  previewModal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewCloseBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '95%',
    height: '75%',
  },
  previewSendContainer: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
  },
  previewSendBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
