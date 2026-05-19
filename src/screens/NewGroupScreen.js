import React, { useState, useEffect } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';

export default function NewGroupScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const [groupName, setGroupName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const { data } = await supabase
        .from('users')
        .select('*')
        .neq('id', user.id)
        .order('display_name', { ascending: true })
        .limit(50);

      if (data) setAllUsers(data);
    } catch (e) {
      console.error('Fetch users error:', e);
    }
  };

  const toggleUser = (u) => {
    setSelectedUsers((prev) => {
      const exists = prev.find((s) => s.id === u.id);
      if (exists) return prev.filter((s) => s.id !== u.id);
      return [...prev, u];
    });
  };

  const createGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert('Required', 'Please enter a group name');
      return;
    }
    if (selectedUsers.length < 1) {
      Alert.alert('Required', 'Please select at least one member');
      return;
    }

    setCreating(true);
    try {
      // Create conversation
      const { data: conv, error } = await supabase
        .from('conversations')
        .insert({
          is_group: true,
          group_name: groupName.trim(),
        })
        .select()
        .single();

      if (error) throw error;

      // Add participants (including creator as admin)
      const participants = [
        { conversation_id: conv.id, user_id: user.id },
        ...selectedUsers.map((u) => ({
          conversation_id: conv.id,
          user_id: u.id,
        })),
      ];

      await supabase.from('conversation_participants').insert(participants);

      // Add system message
      await supabase.from('messages').insert({
        conversation_id: conv.id,
        sender_id: user.id,
        sender_name: user.display_name,
        content: `${user.display_name} created group "${groupName.trim()}"`,
        type: 'system',
      });

      navigation.navigate('Chat', {
        conversationId: conv.id,
        name: groupName.trim(),
        isGroup: true,
      });
    } catch (e) {
      console.error('Create group error:', e);
      Alert.alert('Error', 'Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  const filtered = searchQuery
    ? allUsers.filter(
        (u) =>
          u.display_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.phone?.includes(searchQuery) ||
          u.username?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : allUsers;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={[colors.header, colors.surface]} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>New Group</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {selectedUsers.length} of {allUsers.length} selected
          </Text>
        </View>
        <TouchableOpacity
          onPress={createGroup}
          disabled={creating || !groupName.trim() || selectedUsers.length < 1}
          style={[
            styles.createBtn,
            { backgroundColor: groupName.trim() && selectedUsers.length > 0 ? colors.primary : colors.surfaceElevated },
          ]}
        >
          {creating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="checkmark" size={22} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </LinearGradient>

      {/* Group name input */}
      <View style={styles.nameSection}>
        <View style={[styles.nameInput, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Ionicons name="people" size={22} color={colors.primary} />
          <TextInput
            style={[styles.nameInputField, { color: colors.text }]}
            placeholder="Group name"
            placeholderTextColor={colors.placeholder}
            value={groupName}
            onChangeText={setGroupName}
            maxLength={30}
          />
        </View>
      </View>

      {/* Selected users */}
      {selectedUsers.length > 0 && (
        <View style={styles.selectedSection}>
          <FlatList
            horizontal
            data={selectedUsers}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.selectedUser}
                onPress={() => toggleUser(item)}
              >
                <Avatar uri={item.avatar_url} name={item.display_name || item.phone} size={44} />
                <View style={[styles.removeIcon, { backgroundColor: colors.danger }]}>
                  <Ionicons name="close" size={12} color="#FFFFFF" />
                </View>
                <Text style={[styles.selectedName, { color: colors.text }]} numberOfLines={1}>
                  {item.display_name?.split(' ')[0] || item.phone?.slice(-4)}
                </Text>
              </TouchableOpacity>
            )}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedList}
          />
        </View>
      )}

      {/* Search */}
      <View style={styles.searchSection}>
        <View style={[styles.searchBar, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textTertiary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search contacts..."
            placeholderTextColor={colors.placeholder}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {/* Users list */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const isSelected = selectedUsers.find((s) => s.id === item.id);
          return (
            <TouchableOpacity
              style={[styles.userItem, { backgroundColor: colors.surface }]}
              onPress={() => toggleUser(item)}
              activeOpacity={0.7}
            >
              <Avatar
                uri={item.avatar_url}
                name={item.display_name || item.phone}
                size={46}
              />
              <View style={styles.userInfo}>
                <Text style={[styles.userName, { color: colors.text }]}>
                  {item.display_name || item.phone}
                </Text>
                <Text style={[styles.userBio, { color: colors.textTertiary }]} numberOfLines={1}>
                  {item.bio || item.phone}
                </Text>
              </View>
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: isSelected ? colors.primary : 'transparent',
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
              </View>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.divider }]} />
        )}
      />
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
  headerContent: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 1,
  },
  createBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  nameInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 50,
  },
  nameInputField: {
    flex: 1,
    fontSize: 16,
    marginLeft: 10,
  },
  selectedSection: {
    paddingBottom: 8,
  },
  selectedList: {
    paddingHorizontal: 16,
  },
  selectedUser: {
    alignItems: 'center',
    marginRight: 14,
    width: 56,
  },
  removeIcon: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedName: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    marginLeft: 8,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 15,
    fontWeight: '600',
  },
  userBio: {
    fontSize: 13,
    marginTop: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    height: 0.5,
    marginLeft: 74,
  },
});
