import React, { useState, useEffect, useCallback } from 'react';
import SodalaLogo from '../components/SodalaLogo';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  RefreshControl,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import ChatListItem from '../components/ChatListItem';

export default function ChatListScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const [conversations, setConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    if (!user) return;
    try {
      // Get all conversation IDs the user is part of
      const { data: participations, error: partError } = await supabase
        .from('conversation_participants')
        .select('conversation_id, unread_count')
        .eq('user_id', user.id);

      if (partError) {
        console.error('Participant error:', partError);
        return;
      }

      if (!participations || participations.length === 0) {
        setConversations([]);
        return;
      }

      const convIds = participations.map((p) => p.conversation_id);

      // Get conversation details
      const { data: convs } = await supabase
        .from('conversations')
        .select('*')
        .in('id', convIds)
        .order('last_message_time', { ascending: false });

      if (!convs) return;

      // For each conversation, get participants with user details
      const enriched = await Promise.all(
        convs.map(async (conv) => {
          const { data: parts } = await supabase
            .from('conversation_participants')
            .select('user_id')
            .eq('conversation_id', conv.id);

          // Get user details for each participant
          const userIds = parts?.map((p) => p.user_id) || [];
          const { data: users } = await supabase
            .from('users')
            .select('*')
            .in('id', userIds);

          const participants = parts?.map((p) => ({
            ...p,
            users: users?.find((u) => u.id === p.user_id),
            user: users?.find((u) => u.id === p.user_id),
          }));

          const myPart = participations.find((p) => p.conversation_id === conv.id);

          return {
            ...conv,
            participants,
            myParticipation: myPart,
          };
        })
      );

      setConversations(enriched);
    } catch (e) {
      console.error('Fetch conversations error:', e);
    }
  }, [user]);

  // Initial load and focus refresh
  useFocusEffect(
    useCallback(() => {
      fetchConversations();
    }, [fetchConversations])
  );

  // Realtime subscription for new messages
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('conversations-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        () => {
          fetchConversations();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
        },
        () => {
          fetchConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchConversations]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchConversations();
    setRefreshing(false);
  };

  const handleChatPress = (conversation) => {
    // Reset unread count
    supabase
      .from('conversation_participants')
      .update({ unread_count: 0 })
      .eq('conversation_id', conversation.id)
      .eq('user_id', user.id)
      .then();

    const isGroup = conversation.is_group;
    const otherParticipant = !isGroup
      ? conversation.participants?.find((p) => p.user_id !== user.id)
      : null;
    const otherUser = otherParticipant?.users || otherParticipant?.user;

    navigation.navigate('Chat', {
      conversationId: conversation.id,
      name: isGroup ? conversation.group_name : otherUser?.display_name || otherUser?.phone,
      avatar: isGroup ? conversation.group_avatar : otherUser?.avatar_url,
      isGroup,
      isOnline: otherUser?.is_online,
      otherUserId: otherUser?.id || null,
    });
  };

  // Filter conversations by search
  const filtered = searchQuery
    ? conversations.filter((c) => {
        const q = searchQuery.toLowerCase();
        if (c.group_name?.toLowerCase().includes(q)) return true;
        const otherUser = c.participants?.find((p) => p.user_id !== user?.id)?.users;
        if (otherUser?.display_name?.toLowerCase().includes(q)) return true;
        if (otherUser?.phone?.includes(q)) return true;
        return false;
      })
    : conversations;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <LinearGradient
        colors={colors.headerGradient}
        style={styles.header}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      >
        <View style={[styles.accentLine, { backgroundColor: colors.primary + '50' }]} />

        <View style={styles.headerTop}>
          <View style={styles.headerTitleWrap}>
            <SodalaLogo size={42} />
            <Text style={styles.headerTitle}>Sodala</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerBtn} onPress={() => setShowSearch(!showSearch)}>
              <Ionicons name="search" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('Search')}>
              <Ionicons name="person-add-outline" size={20} color="rgba(255,255,255,0.75)" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('NewGroup')}>
              <Ionicons name="people-outline" size={20} color="rgba(255,255,255,0.75)" />
            </TouchableOpacity>
          </View>
        </View>

        {showSearch && (
          <View style={[styles.searchBar, { backgroundColor: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.3)' }]}>
            <Ionicons name="search" size={16} color="rgba(255,255,255,0.8)" />
            <TextInput
              style={[styles.searchInput, { color: '#FFFFFF' }]}
              placeholder="Search conversations..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color="rgba(255,255,255,0.6)" />
              </TouchableOpacity>
            )}
          </View>
        )}
      </LinearGradient>

      {/* ── AI Assistant Card ─────────────────────────────────── */}
      <TouchableOpacity
        onPress={() => navigation.navigate('AIAssistant')}
        activeOpacity={0.8}
        style={[styles.quizBotRow, { backgroundColor: colors.surface, borderBottomColor: colors.divider }]}
      >
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={[styles.quizBotAvatar]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <Ionicons name="sparkles" size={24} color="#FFFFFF" />
        </LinearGradient>
        <View style={styles.quizBotInfo}>
          <View style={styles.quizBotTop}>
            <Text style={[styles.quizBotName, { color: colors.text }]}>Sodala AI</Text>
            <LinearGradient colors={[colors.primary, colors.primaryLight]} style={styles.quizBotBadge} start={{x:0,y:0}} end={{x:1,y:0}}>
              <Text style={styles.quizBotBadgeText}>AI</Text>
            </LinearGradient>
          </View>
          <Text style={[styles.quizBotSub, { color: colors.textTertiary }]}>Ask me anything ✦</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </TouchableOpacity>

      {/* ── Quiz Bot Card ─────────────────────────────────────── */}
      <TouchableOpacity
        onPress={() => navigation.navigate('QuizBot')}
        activeOpacity={0.8}
        style={[styles.quizBotRow, { backgroundColor: colors.surface, borderBottomColor: colors.divider }]}
      >
        <LinearGradient
          colors={[colors.primaryFaded, colors.primaryDark + '40']}
          style={[styles.quizBotAvatar, { borderWidth: 1, borderColor: colors.primary + '30' }]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <Text style={{ fontSize: 24 }}>🤖</Text>
        </LinearGradient>
        <View style={styles.quizBotInfo}>
          <View style={styles.quizBotTop}>
            <Text style={[styles.quizBotName, { color: colors.text }]}>Sodala Quiz</Text>
            <LinearGradient colors={[colors.primary, colors.primaryLight]} style={styles.quizBotBadge} start={{x:0,y:0}} end={{x:1,y:0}}>
              <Text style={styles.quizBotBadgeText}>BOT</Text>
            </LinearGradient>
          </View>
          <Text style={[styles.quizBotSub, { color: colors.textTertiary }]}>Take the quiz challenge ✨</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </TouchableOpacity>

      {/* ── Chat List ─────────────────────────────────────────── */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ChatListItem
            conversation={item}
            currentUserId={user?.id}
            onPress={() => handleChatPress(item)}
          />
        )}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.divider, marginLeft: 82 }]} />
        )}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <LinearGradient colors={[colors.primaryFaded, colors.accentFaded]} style={styles.emptyIcon}>
              <Ionicons name="chatbubbles-outline" size={44} color={colors.primary} />
            </LinearGradient>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No conversations yet</Text>
            <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
              Tap ✦ below to start a new conversation
            </Text>
          </View>
        }
        contentContainerStyle={conversations.length === 0 && styles.emptyList}
      />

      {/* ── Luxury FAB ────────────────────────────────────────── */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('Search')}
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={styles.fabGradient}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <Ionicons name="chatbubble-ellipses" size={24} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  // ── Header ──────────────────────────────────────────────────
  header: { paddingTop: 50, paddingHorizontal: 18, paddingBottom: 16 },
  accentLine: { height: 1, marginBottom: 14, borderRadius: 1 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 22, fontWeight: '800', letterSpacing: 0.5, color: '#FFFFFF' },
  headerActions: { flexDirection: 'row', gap: 6 },
  headerBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },

  // ── Search ──────────────────────────────────────────────────
  searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, height: 42, marginTop: 12 },
  searchInput: { flex: 1, fontSize: 14, marginLeft: 8 },

  // ── Quiz Bot ─────────────────────────────────────────────────
  quizBotRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 13, borderBottomWidth: 0.5 },
  quizBotAvatar: { width: 52, height: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 13 },
  quizBotInfo: { flex: 1 },
  quizBotTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  quizBotName: { fontSize: 15, fontWeight: '700' },
  quizBotBadge: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  quizBotBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  quizBotSub: { fontSize: 12 },

  // ── List ─────────────────────────────────────────────────────
  separator: { height: 0.5 },

  // ── Empty state ──────────────────────────────────────────────
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyIcon: { width: 88, height: 88, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 20, fontWeight: '700', marginTop: 4 },
  emptyText: { fontSize: 13, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  emptyList: { flex: 1 },

  // ── FAB ──────────────────────────────────────────────────────
  fab: {
    position: 'absolute', right: 20, bottom: 24,
    backgroundColor: 'transparent',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#A78BFA',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 14,
  },
  fabGradient: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
