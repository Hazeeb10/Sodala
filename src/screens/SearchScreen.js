import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';
import { formatPhone } from '../utils/helpers';

export default function SearchScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState(null);

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;

    setSearching(true);
    try {
      // Search by phone number
      let { data: phoneResults } = await supabase
        .from('users')
        .select('*')
        .ilike('phone', `%${q}%`)
        .neq('id', user.id)
        .limit(20);

      // Also search by username and display name
      let { data: nameResults } = await supabase
        .from('users')
        .select('*')
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .neq('id', user.id)
        .limit(20);

      // Merge and deduplicate
      const all = [...(phoneResults || []), ...(nameResults || [])];
      const unique = all.filter(
        (item, index, self) => self.findIndex((t) => t.id === item.id) === index
      );

      setResults(unique);
    } catch (e) {
      console.error('Search error:', e);
    } finally {
      setSearching(false);
    }
  };

  const startChat = async (otherUser) => {
    setStarting(otherUser.id);
    try {
      // Check if direct conversation already exists
      const { data: myParticipations } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', user.id);

      const { data: theirParticipations } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', otherUser.id);

      const myConvIds = myParticipations?.map((p) => p.conversation_id) || [];
      const theirConvIds = theirParticipations?.map((p) => p.conversation_id) || [];

      // Find common direct conversations
      const commonIds = myConvIds.filter((id) => theirConvIds.includes(id));

      let existingConvId = null;
      if (commonIds.length > 0) {
        const { data: directConvs } = await supabase
          .from('conversations')
          .select('id')
          .in('id', commonIds)
          .eq('is_group', false)
          .limit(1);

        if (directConvs && directConvs.length > 0) {
          existingConvId = directConvs[0].id;
        }
      }

      if (existingConvId) {
        navigation.navigate('Chat', {
          conversationId: existingConvId,
          name: otherUser.display_name || otherUser.phone,
          avatar: otherUser.avatar_url,
          isGroup: false,
          isOnline: otherUser.is_online,
        });
      } else {
        // Create new conversation
        const { data: newConv, error } = await supabase
          .from('conversations')
          .insert({
            is_group: false,
          })
          .select()
          .single();

        if (error) throw error;

        // Add participants
        await supabase.from('conversation_participants').insert([
          { conversation_id: newConv.id, user_id: user.id },
          { conversation_id: newConv.id, user_id: otherUser.id },
        ]);

        navigation.navigate('Chat', {
          conversationId: newConv.id,
          name: otherUser.display_name || otherUser.phone,
          avatar: otherUser.avatar_url,
          isGroup: false,
          isOnline: otherUser.is_online,
        });
      }
    } catch (e) {
      console.error('Start chat error:', e);
      Alert.alert('Error', 'Failed to start chat');
    } finally {
      setStarting(null);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={[colors.header, colors.surface]} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Find Friends</Text>
      </LinearGradient>

      {/* Search bar */}
      <View style={styles.searchSection}>
        <View style={[styles.searchBar, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textTertiary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search by phone, username, or name..."
            placeholderTextColor={colors.placeholder}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            autoFocus
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => { setQuery(''); setResults([]); }}>
              <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[styles.searchBtn, { backgroundColor: colors.primary }]}
          onPress={handleSearch}
        >
          <Ionicons name="search" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Results */}
      {searching ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.userItem, { backgroundColor: colors.surface }]}
              onPress={() => startChat(item)}
              disabled={starting === item.id}
              activeOpacity={0.7}
            >
              <Avatar
                uri={item.avatar_url}
                name={item.display_name || item.phone}
                size={50}
                showOnline
                isOnline={item.is_online}
              />
              <View style={styles.userInfo}>
                <Text style={[styles.userName, { color: colors.text }]}>
                  {item.display_name || item.phone}
                </Text>
                <Text style={[styles.userPhone, { color: colors.textTertiary }]}>
                  {formatPhone(item.phone)}
                  {item.username ? ` · @${item.username}` : ''}
                </Text>
                {item.bio && (
                  <Text style={[styles.userBio, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.bio}
                  </Text>
                )}
              </View>
              {starting === item.id ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="chatbubble-outline" size={22} color={colors.primary} />
              )}
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: colors.divider }]} />
          )}
          ListEmptyComponent={
            query.length > 0 && !searching ? (
              <View style={styles.center}>
                <Ionicons name="person-outline" size={48} color={colors.textTertiary} />
                <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                  No users found
                </Text>
              </View>
            ) : (
              <View style={styles.center}>
                <Ionicons name="search-outline" size={48} color={colors.textTertiary} />
                <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                  Search for friends by phone number{'\n'}or username
                </Text>
              </View>
            )
          }
          contentContainerStyle={results.length === 0 && styles.emptyList}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginLeft: 8,
  },
  searchSection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    marginLeft: 10,
  },
  searchBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  userInfo: {
    flex: 1,
    marginLeft: 14,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
  },
  userPhone: {
    fontSize: 13,
    marginTop: 2,
  },
  userBio: {
    fontSize: 13,
    marginTop: 2,
  },
  separator: {
    height: 0.5,
    marginLeft: 80,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
  },
  emptyList: {
    flex: 1,
  },
});
