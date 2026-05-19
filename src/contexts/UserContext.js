import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { supabase } from '../lib/supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const UserContext = createContext(null);

// Helper to persist user data locally
const STORAGE_KEY = 'sodala_current_user';

const storage = {
  get: async () => {
    try {
      if (Platform.OS === 'web') {
        const val = localStorage.getItem(STORAGE_KEY);
        return val ? JSON.parse(val) : null;
      }
      const val = await SecureStore.getItemAsync(STORAGE_KEY);
      return val ? JSON.parse(val) : null;
    } catch {
      return null;
    }
  },
  set: async (user) => {
    try {
      const val = JSON.stringify(user);
      if (Platform.OS === 'web') {
        localStorage.setItem(STORAGE_KEY, val);
      } else {
        await SecureStore.setItemAsync(STORAGE_KEY, val);
      }
    } catch {}
  },
  remove: async () => {
    try {
      if (Platform.OS === 'web') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        await SecureStore.deleteItemAsync(STORAGE_KEY);
      }
    } catch {}
  },
};

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load saved user on app start
  useEffect(() => {
    loadSavedUser();
  }, []);

  const loadSavedUser = async () => {
    try {
      const savedUser = await storage.get();
      if (savedUser && savedUser.id) {
        // Refresh user data from Supabase
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', savedUser.id)
          .single();

        if (data && !error) {
          setUser(data);
          await storage.set(data);
          // Set online status
          await supabase
            .from('users')
            .update({ is_online: true, last_seen: new Date().toISOString() })
            .eq('id', data.id);
        } else {
          // User might have been deleted, clear local storage
          await storage.remove();
          setUser(null);
        }
      }
    } catch (e) {
      console.log('Error loading user:', e);
    } finally {
      setLoading(false);
    }
  };

  // Login with phone number - creates user if doesn't exist
  const loginWithPhone = useCallback(async (phone) => {
    try {
      // Clean phone number
      const cleanPhone = phone.replace(/\s/g, '').trim();

      // Check if user exists
      const { data: existing } = await supabase
        .from('users')
        .select('*')
        .eq('phone', cleanPhone)
        .maybeSingle();

      if (existing) {
        setUser(existing);
        await storage.set(existing);
        await supabase
          .from('users')
          .update({ is_online: true, last_seen: new Date().toISOString() })
          .eq('id', existing.id);
        return { user: existing, isNew: false };
      }

      // Create new user
      const { data: newUser, error } = await supabase
        .from('users')
        .insert({
          phone: cleanPhone,
          display_name: '',
          bio: 'Hey there! I am using Sodala',
        })
        .select()
        .single();

      if (error) throw error;

      setUser(newUser);
      await storage.set(newUser);
      return { user: newUser, isNew: true };
    } catch (e) {
      console.error('Login error:', e);
      throw e;
    }
  }, []);

  // Update user profile
  const updateProfile = useCallback(async (updates) => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();

      if (error) throw error;
      setUser(data);
      await storage.set(data);
      return data;
    } catch (e) {
      console.error('Update profile error:', e);
      throw e;
    }
  }, [user]);

  // Logout
  // Notification listener
  useEffect(() => {
    if (!user) return;
    
    // Request permissions
    Notifications.requestPermissionsAsync();

    // Listen to all new messages
    const channel = supabase
      .channel('global-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const msg = payload.new;
          if (msg.sender_id !== user.id) {
            // Check if user is part of the conversation
            const { data: isParticipant } = await supabase
              .from('conversation_participants')
              .select('id')
              .eq('conversation_id', msg.conversation_id)
              .eq('user_id', user.id)
              .maybeSingle();
              
            if (isParticipant) {
              await Notifications.scheduleNotificationAsync({
                content: {
                  title: msg.sender_name || 'New Message',
                  body: msg.content || (msg.type === 'image' ? '📷 Photo' : '🎤 Voice Note'),
                  data: { conversationId: msg.conversation_id },
                },
                trigger: null,
              });
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const logout = useCallback(async () => {
    if (user) {
      await supabase
        .from('users')
        .update({ is_online: false, last_seen: new Date().toISOString() })
        .eq('id', user.id);
    }
    await storage.remove();
    setUser(null);
  }, [user]);

  // Update online status periodically
  useEffect(() => {
    if (!user) return;

    const interval = setInterval(async () => {
      await supabase
        .from('users')
        .update({ is_online: true, last_seen: new Date().toISOString() })
        .eq('id', user.id);
    }, 60000); // Every 60 seconds

    return () => clearInterval(interval);
  }, [user]);

  return (
    <UserContext.Provider
      value={{
        user,
        loading,
        loginWithPhone,
        updateProfile,
        logout,
        setUser,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}

export default UserContext;
