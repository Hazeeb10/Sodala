// Settings storage utility - persists to localStorage
export const DEFAULT_SETTINGS = {
  notifications: {
    messageNotif: true,
    groupAlerts: true,
    soundEnabled: true,
  },
  privacy: {
    lastSeen: true,
    profilePhoto: true,
    readReceipts: true,
  },
  chat: {
    fontSize: 'medium',
    sendOnEnter: true,
  },
};

export const getSettings = () => {
  try {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('sodala_settings');
      return stored ? JSON.parse(stored) : DEFAULT_SETTINGS;
    }
    return DEFAULT_SETTINGS;
  } catch (e) {
    console.error('Error reading settings:', e);
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = (settings) => {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem('sodala_settings', JSON.stringify(settings));
      // Trigger a custom event so other components can react
      window.dispatchEvent(new CustomEvent('settingsChanged', { detail: settings }));
      return true;
    }
    return false;
  } catch (e) {
    console.error('Error saving settings:', e);
    return false;
  }
};

export const updateNotificationSettings = (updates) => {
  const settings = getSettings();
  settings.notifications = { ...settings.notifications, ...updates };
  return saveSettings(settings);
};

export const updatePrivacySettings = (updates) => {
  const settings = getSettings();
  settings.privacy = { ...settings.privacy, ...updates };
  return saveSettings(settings);
};

export const updateChatSettings = (updates) => {
  const settings = getSettings();
  settings.chat = { ...settings.chat, ...updates };
  return saveSettings(settings);
};
