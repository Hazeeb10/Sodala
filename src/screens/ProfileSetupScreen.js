import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';

export default function ProfileSetupScreen({ navigation }) {
  const { colors } = useTheme();
  const { user, updateProfile } = useUser();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || 'Hey there! I am using Sodala');
  const [birthday, setBirthday] = useState(user?.birthday || '');
  const [avatarUri, setAvatarUri] = useState(user?.avatar_url || null);
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const isFirstSetup = !user?.display_name;

  const pickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        setUploadingAvatar(true);
        const asset = result.assets[0];
        const ext = asset.uri.split('.').pop() || 'jpg';
        const fileName = `${user.id}/avatar.${ext}`;

        // Fetch the file as blob
        const response = await fetch(asset.uri);
        const blob = await response.blob();

        // Convert blob to array buffer
        const reader = new FileReader();
        const arrayBuffer = await new Promise((resolve) => {
          reader.onloadend = () => resolve(reader.result);
          reader.readAsArrayBuffer(blob);
        });

        const { error } = await supabase.storage
          .from('avatars')
          .upload(fileName, arrayBuffer, {
            contentType: blob.type || 'image/jpeg',
            upsert: true,
          });

        if (error) throw error;

        const { data: urlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(fileName);

        setAvatarUri(urlData.publicUrl + '?t=' + Date.now());
        setUploadingAvatar(false);
      }
    } catch (e) {
      setUploadingAvatar(false);
      console.error('Avatar upload error:', e);
      Alert.alert('Error', 'Failed to upload photo. Please try again.');
    }
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      Alert.alert('Required', 'Please enter your name');
      return;
    }

    setLoading(true);
    try {
      const updates = {
        display_name: displayName.trim(),
        bio: bio.trim(),
      };

      if (avatarUri) updates.avatar_url = avatarUri;
      if (username.trim()) updates.username = username.trim().toLowerCase();
      if (birthday.trim()) updates.birthday = birthday.trim();

      await updateProfile(updates);

      // ── First-time login: broadcast join announcement ──────────────────
      if (isFirstSetup) {
        try {
          // Find or create a system announcement conversation
          const { data: sysConv } = await supabase
            .from('conversations')
            .select('id')
            .eq('is_group', true)
            .ilike('name', '%Sodala Announcements%')
            .limit(1);

          if (sysConv && sysConv.length > 0) {
            await supabase.from('messages').insert({
              conversation_id: sysConv[0].id,
              sender_id: user.id,
              sender_name: 'Sodala',
              content: `👋 **${displayName.trim()}** just joined Sodala! Say hello! 🎉`,
              type: 'text',
            });
          }
        } catch (_) { /* non-critical, ignore */ }
      }

      if (user?.display_name) {
        navigation.goBack();
      } else {
        navigation.replace('Main');
      }
    } catch (e) {
      if (e.message?.includes('username')) {
        Alert.alert('Username taken', 'This username is already in use');
      } else {
        Alert.alert('Error', 'Failed to save profile. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={[colors.background, colors.surface, colors.background]}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.title, { color: colors.text }]}>Set up your profile</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Let your friends know who you are
          </Text>

          {/* Avatar */}
          <TouchableOpacity style={styles.avatarSection} onPress={pickAvatar} activeOpacity={0.8}>
            <View style={styles.avatarWrapper}>
              <Avatar uri={avatarUri} name={displayName} size={100} />
              <View style={[styles.cameraIcon, { backgroundColor: colors.primary }]}>
                {uploadingAvatar ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="camera" size={18} color="#FFFFFF" />
                )}
              </View>
            </View>
            <Text style={[styles.avatarLabel, { color: colors.primary }]}>
              Add profile photo
            </Text>
          </TouchableOpacity>

          {/* Fields */}
          <View style={styles.fields}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Your Name *</Text>
              <View style={[styles.inputWrapper, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <Ionicons name="person-outline" size={20} color={colors.textTertiary} />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="Enter your name"
                  placeholderTextColor={colors.placeholder}
                  value={displayName}
                  onChangeText={setDisplayName}
                  maxLength={30}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Username (optional)</Text>
              <View style={[styles.inputWrapper, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <Text style={[styles.atSign, { color: colors.textTertiary }]}>@</Text>
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="Choose a username"
                  placeholderTextColor={colors.placeholder}
                  value={username}
                  onChangeText={(t) => setUsername(t.replace(/[^a-zA-Z0-9_]/g, ''))}
                  maxLength={20}
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bio</Text>
              <View style={[styles.inputWrapper, styles.bioWrapper, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <TextInput
                  style={[styles.input, styles.bioInput, { color: colors.text }]}
                  placeholder="Write something about yourself..."
                  placeholderTextColor={colors.placeholder}
                  value={bio}
                  onChangeText={setBio}
                  maxLength={100}
                  multiline
                />
              </View>
            </View>

            {/* Birthday (optional) */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Birthday (optional) 🎂</Text>
              <View style={[styles.inputWrapper, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <Ionicons name="gift-outline" size={20} color={colors.textTertiary} />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="DD/MM/YYYY  e.g. 15/08/2000"
                  placeholderTextColor={colors.placeholder}
                  value={birthday}
                  onChangeText={setBirthday}
                  maxLength={10}
                  keyboardType="numeric"
                />
              </View>
              <Text style={{ fontSize: 11, color: colors.textTertiary, marginTop: 4, marginLeft: 4 }}>
                This helps friends schedule birthday messages for you 🎁
              </Text>
            </View>
          </View>

          {/* Phone display */}
          <View style={[styles.phoneDisplay, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
            <Ionicons name="call-outline" size={18} color={colors.primary} />
            <Text style={[styles.phoneText, { color: colors.text }]}>{user?.phone}</Text>
            <View style={[styles.phoneTag, { backgroundColor: colors.primaryFaded }]}>
              <Text style={[styles.phoneTagText, { color: colors.primary }]}>Your ID</Text>
            </View>
          </View>

          {/* Save button */}
          <TouchableOpacity onPress={handleSave} disabled={loading || !displayName.trim()} activeOpacity={0.85}>
            <LinearGradient
              colors={displayName.trim() ? ['#00D26A', '#00BCD4'] : [colors.surfaceElevated, colors.surfaceElevated]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.saveBtn, !displayName.trim() && { opacity: 0.5 }]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Let's Go! 🚀</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    marginTop: 6,
    marginBottom: 30,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 30,
  },
  avatarWrapper: {
    position: 'relative',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#0A0A0F',
  },
  avatarLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
  },
  fields: {
    marginBottom: 20,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 50,
  },
  bioWrapper: {
    height: 80,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    marginLeft: 10,
  },
  bioInput: {
    height: 60,
    textAlignVertical: 'top',
  },
  atSign: {
    fontSize: 18,
    fontWeight: '600',
  },
  phoneDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 30,
  },
  phoneText: {
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 10,
    flex: 1,
  },
  phoneTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  phoneTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
  saveBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00D26A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
});
