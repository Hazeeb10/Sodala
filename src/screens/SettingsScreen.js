import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';
import SodalaLogo from '../components/SodalaLogo';
import BroadcastModal from '../components/BroadcastModal';
import ThemePicker from '../components/ThemePicker';
import { THEME_LIST } from '../theme/themes';
import { formatPhone } from '../utils/helpers';
import { getSettings, updateNotificationSettings, updatePrivacySettings, updateChatSettings } from '../utils/settingsStorage';

export default function SettingsScreen({ navigation }) {
  const { colors, isDark, toggleTheme, colorTheme } = useTheme();
  const { user, updateProfile, logout } = useUser();
  const [uploading, setUploading]         = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [autoDelete, setAutoDelete]       = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showChatSettings, setShowChatSettings] = useState(false);
  const [showStorage, setShowStorage] = useState(false);
  
  // Load settings from storage
  const savedSettings = getSettings();
  const [notificationSettings, setNotificationSettings] = useState(savedSettings.notifications);
  const [privacySettings, setPrivacySettings] = useState(savedSettings.privacy);
  const [chatSettings, setChatSettings] = useState(savedSettings.chat);

  const currentTheme = THEME_LIST.find((t) => t.key === colorTheme) || THEME_LIST[0];

  const changeAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        setUploading(true);
        const asset = result.assets[0];
        const ext = asset.uri.split('.').pop() || 'jpg';
        const fileName = `${user.id}/avatar.${ext}`;

        const response = await fetch(asset.uri);
        const blob = await response.blob();
        const reader = new FileReader();
        const arrayBuffer = await new Promise((resolve) => {
          reader.onloadend = () => resolve(reader.result);
          reader.readAsArrayBuffer(blob);
        });

        const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, arrayBuffer, {
          contentType: blob.type || 'image/jpeg',
          upsert: true,
        });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName);
        await updateProfile({ avatar_url: urlData.publicUrl + '?t=' + Date.now() });
        setUploading(false);
      }
    } catch (e) {
      setUploading(false);
      if (Platform.OS === 'web') {
        window.alert('Failed to update photo: ' + e.message);
      } else {
        Alert.alert('Error', 'Failed to update photo');
      }
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to logout?')) {
        logout().then(() => {
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        });
      }
      return;
    }

    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);
  };

  const showAlert = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const menuItems = [
    {
      icon: 'megaphone-outline',
      title: 'Broadcast Message',
      subtitle: 'Schedule a message to all contacts',
      color: '#6c63ff',
      onPress: () => setShowBroadcast(true),
    },
    {
      icon: 'person-outline',
      title: 'Edit Profile',
      subtitle: 'Name, bio, username, birthday',
      onPress: () => navigation.navigate('ProfileSetup'),
      color: colors.primary,
    },
    {
      icon: 'notifications-outline',
      title: 'Notifications',
      subtitle: 'Message, group alerts',
      color: '#FF9800',
      onPress: () => setShowNotifications(true),
    },
    {
      icon: 'lock-closed-outline',
      title: 'Privacy',
      subtitle: 'Last seen, profile photo',
      color: '#7C4DFF',
      onPress: () => setShowPrivacy(true),
    },
    {
      icon: 'chatbubble-outline',
      title: 'Chat Settings',
      subtitle: 'Wallpaper, font size',
      color: '#00BCD4',
      onPress: () => setShowChatSettings(true),
    },
    {
      icon: 'cloud-outline',
      title: 'Storage & Data',
      subtitle: 'Manage storage usage',
      color: '#4CAF50',
      onPress: () => setShowStorage(true),
    },
    {
      icon: 'help-circle-outline',
      title: 'Help & Support',
      subtitle: 'FAQ, contact us',
      color: '#2196F3',
      onPress: () => showAlert('Help & Support', 'Please contact support@sodala.app for any assistance.'),
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={colors.headerGradient} style={styles.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>Settings</Text>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        <TouchableOpacity
          style={[styles.profileCard, { backgroundColor: colors.surface }]}
          onPress={() => navigation.navigate('ProfileSetup')}
          activeOpacity={0.8}
        >
          <TouchableOpacity onPress={changeAvatar} activeOpacity={0.8}>
            <Avatar
              uri={user?.avatar_url}
              name={user?.display_name}
              size={64}
            />
            <View style={[styles.editBadge, { backgroundColor: colors.primary }]}>
              <Ionicons name="camera" size={12} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]}>
              {user?.display_name || 'Set your name'}
            </Text>
            <Text style={[styles.profilePhone, { color: colors.textSecondary }]}>
              {formatPhone(user?.phone)}
            </Text>
            {user?.username && (
              <Text style={[styles.profileUsername, { color: colors.primary }]}>
                @{user.username}
              </Text>
            )}
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
        </TouchableOpacity>

        {/* Dark mode toggle */}
        <View style={[styles.themeRow, { backgroundColor: colors.surface }]}>
          <View style={styles.themeLeft}>
            <View style={[styles.menuIcon, { backgroundColor: '#1A1A25' }]}>
              <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color="#FFD700" />
            </View>
            <View>
              <Text style={[styles.menuTitle, { color: colors.text }]}>Dark Mode</Text>
              <Text style={[styles.menuSubtitle, { color: colors.textTertiary }]}>
                {isDark ? 'On' : 'Off'}
              </Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: '#767577', true: colors.primaryFaded }}
            thumbColor={isDark ? colors.primary : '#f4f3f4'}
          />
        </View>

        {/* UI Theme picker row */}
        <TouchableOpacity
          style={[styles.themeRow, { backgroundColor: colors.surface, marginTop: 2 }]}
          onPress={() => setShowThemePicker(true)}
          activeOpacity={0.7}
        >
          <View style={styles.themeLeft}>
            <View style={[styles.menuIcon, { backgroundColor: colors.primaryFaded }]}>
              <Ionicons name="color-palette-outline" size={20} color={colors.primary} />
            </View>
            <View>
              <Text style={[styles.menuTitle, { color: colors.text }]}>UI Theme</Text>
              <Text style={[styles.menuSubtitle, { color: colors.textTertiary }]}>
                {currentTheme.label}
              </Text>
            </View>
          </View>
          <View style={styles.themeRight}>
            <LinearGradient
              colors={currentTheme.swatch}
              style={styles.themeSwatch}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} style={{ marginLeft: 6 }} />
          </View>
        </TouchableOpacity>

        {/* Auto-delete messages toggle */}
        <View style={[styles.themeRow, { backgroundColor: colors.surface, marginTop: 2 }]}>
          <View style={styles.themeLeft}>
            <View style={[styles.menuIcon, { backgroundColor: '#ef444420' }]}>
              <Ionicons name="timer-outline" size={20} color="#ef4444" />
            </View>
            <View>
              <Text style={[styles.menuTitle, { color: colors.text }]}>Auto-Delete Messages</Text>
              <Text style={[styles.menuSubtitle, { color: colors.textTertiary }]}>
                {autoDelete ? 'Messages expire after 7 days' : 'Messages kept forever'}
              </Text>
            </View>
          </View>
          <Switch
            value={autoDelete}
            onValueChange={(v) => {
              setAutoDelete(v);
              showAlert(
                v ? '🗑️ Auto-Delete Enabled' : '✅ Auto-Delete Disabled',
                v
                  ? 'New messages will automatically delete after 7 days.'
                  : 'Messages will now be kept permanently.'
              );
            }}
            trackColor={{ false: '#767577', true: '#ef444460' }}
            thumbColor={autoDelete ? '#ef4444' : '#f4f3f4'}
          />
        </View>

        {/* Menu items */}
        <View style={[styles.menuSection, { backgroundColor: colors.surface }]}>
          {menuItems.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.menuItem}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIcon, { backgroundColor: item.color + '20' }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.menuSubtitle, { color: colors.textTertiary }]}>
                  {item.subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: colors.danger + '15' }]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={[styles.logoutText, { color: colors.danger }]}>Logout</Text>
        </TouchableOpacity>

        {/* App info */}
        <View style={styles.appInfo}>
          <SodalaLogo size={72} />
          <Text style={[styles.appInfoText, { color: colors.textTertiary }]}>
            Sodala v1.0.0
          </Text>
          <Text style={[styles.appInfoText, { color: colors.textTertiary }]}>
            Made with ❤️ for friends
          </Text>
        </View>
      </ScrollView>

      {/* Broadcast Modal */}
      <BroadcastModal
        visible={showBroadcast}
        onClose={() => setShowBroadcast(false)}
      />

      {/* Theme Picker */}
      <ThemePicker
        visible={showThemePicker}
        onClose={() => setShowThemePicker(false)}
      />

      {/* Notifications Modal */}
      <Modal visible={showNotifications} transparent animationType="slide">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalContent}>
            <TouchableOpacity onPress={() => setShowNotifications(false)} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Notifications</Text>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Message Notifications</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Get notified for new messages</Text>
              </View>
              <Switch value={notificationSettings.messageNotif} onValueChange={(v) => {
                const updated = { ...notificationSettings, messageNotif: v };
                setNotificationSettings(updated);
                updateNotificationSettings({ messageNotif: v });
              }} />
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Group Alerts</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Get notified for group messages</Text>
              </View>
              <Switch value={notificationSettings.groupAlerts} onValueChange={(v) => {
                const updated = { ...notificationSettings, groupAlerts: v };
                setNotificationSettings(updated);
                updateNotificationSettings({ groupAlerts: v });
              }} />
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Sound</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Play notification sound</Text>
              </View>
              <Switch value={notificationSettings.soundEnabled} onValueChange={(v) => {
                const updated = { ...notificationSettings, soundEnabled: v };
                setNotificationSettings(updated);
                updateNotificationSettings({ soundEnabled: v });
              }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Privacy Modal */}
      <Modal visible={showPrivacy} transparent animationType="slide">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalContent}>
            <TouchableOpacity onPress={() => setShowPrivacy(false)} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Privacy Settings</Text>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Show Last Seen</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Let others see when you're online</Text>
              </View>
              <Switch value={privacySettings.lastSeen} onValueChange={(v) => {
                const updated = { ...privacySettings, lastSeen: v };
                setPrivacySettings(updated);
                updatePrivacySettings({ lastSeen: v });
              }} />
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Show Profile Photo</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Allow viewing of your profile photo</Text>
              </View>
              <Switch value={privacySettings.profilePhoto} onValueChange={(v) => {
                const updated = { ...privacySettings, profilePhoto: v };
                setPrivacySettings(updated);
                updatePrivacySettings({ profilePhoto: v });
              }} />
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Read Receipts</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Show when you've read messages</Text>
              </View>
              <Switch value={privacySettings.readReceipts} onValueChange={(v) => {
                const updated = { ...privacySettings, readReceipts: v };
                setPrivacySettings(updated);
                updatePrivacySettings({ readReceipts: v });
              }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Chat Settings Modal */}
      <Modal visible={showChatSettings} transparent animationType="slide">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalContent}>
            <TouchableOpacity onPress={() => setShowChatSettings(false)} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Chat Settings</Text>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Font Size</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Current: {chatSettings.fontSize}</Text>
              </View>
            </View>

            <View style={styles.fontSizeRow}>
              {['small', 'medium', 'large'].map((size) => (
                <TouchableOpacity
                  key={size}
                  style={[styles.fontSizeBtn, { backgroundColor: chatSettings.fontSize === size ? colors.primary : colors.surface, borderColor: colors.border }]}
                  onPress={() => {
                    const updated = { ...chatSettings, fontSize: size };
                    setChatSettings(updated);
                    updateChatSettings({ fontSize: size });
                  }}
                >
                  <Text style={[styles.fontSizeBtnText, { color: chatSettings.fontSize === size ? '#FFF' : colors.text }]}>
                    {size === 'small' ? 'S' : size === 'medium' ? 'M' : 'L'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface, marginTop: 12 }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Send on Enter</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Press Enter key to send messages</Text>
              </View>
              <Switch value={chatSettings.sendOnEnter} onValueChange={(v) => {
                const updated = { ...chatSettings, sendOnEnter: v };
                setChatSettings(updated);
                updateChatSettings({ sendOnEnter: v });
              }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Storage & Data Modal */}
      <Modal visible={showStorage} transparent animationType="slide">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalContent}>
            <TouchableOpacity onPress={() => setShowStorage(false)} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Storage & Data</Text>

            <View style={[styles.storageCard, { backgroundColor: colors.surface }]}>
              <Ionicons name="cloud-outline" size={32} color={colors.primary} />
              <Text style={[styles.storageUsed, { color: colors.text }]}>156 MB used</Text>
              <Text style={[styles.storageLimit, { color: colors.textSecondary }]}>5 GB total</Text>
              <View style={[styles.storageBar, { backgroundColor: colors.border }]}>
                <View style={[styles.storageFill, { width: '3.1%', backgroundColor: colors.primary }]} />
              </View>
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface, marginTop: 12 }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>💬 Messages</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>45 MB</Text>
              </View>
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>📷 Photos</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>78 MB</Text>
              </View>
            </View>

            <View style={[styles.settingRow, { backgroundColor: colors.surface }]}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>🎤 Voice Notes</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>33 MB</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.clearBtn, { backgroundColor: '#ef444420' }]}
              onPress={() => showAlert('Clear Cache', 'Cache cleared successfully! You freed up ~12 MB.')}
            >
              <Ionicons name="trash-outline" size={18} color="#ef4444" />
              <Text style={{ color: '#ef4444', fontWeight: '600', marginLeft: 8 }}>Clear Cache</Text>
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0A0A0F',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
  },
  profilePhone: {
    fontSize: 14,
    marginTop: 2,
  },
  profileUsername: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
  },
  themeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  themeRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  themeSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  menuSection: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  menuSubtitle: {
    fontSize: 13,
    marginTop: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  appInfo: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  appInfoText: {
    fontSize: 13,
    marginTop: 4,
  },
  modalContainer: {
    flex: 1,
    paddingTop: 50,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  modalClose: {
    alignSelf: 'flex-end',
    padding: 12,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 20,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  settingDesc: {
    fontSize: 13,
    marginTop: 4,
  },
  fontSizeRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 12,
  },
  fontSizeBtn: {
    width: 60,
    height: 60,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  fontSizeBtnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  storageCard: {
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  storageUsed: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 8,
  },
  storageLimit: {
    fontSize: 13,
    marginTop: 2,
  },
  storageBar: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },
  storageFill: {
    height: '100%',
    borderRadius: 4,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    marginTop: 16,
  },
});
