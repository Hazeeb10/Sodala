import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import ChatBubble from '../components/ChatBubble';
import MessageInput from '../components/MessageInput';
import TypingIndicator from '../components/TypingIndicator';
import Avatar from '../components/Avatar';
import ScheduleModal from '../components/ScheduleModal';
import UserProfileSheet from '../components/UserProfileSheet';
import { formatLastSeen, formatDuration } from '../utils/helpers';

export default function ChatScreen({ route, navigation }) {
  const { conversationId, name, avatar, isGroup, isOnline } = route.params;
  const { colors } = useTheme();
  const { user } = useUser();
  
  // Safety check: show loading if user data not ready
  if (!user || !user.id || !conversationId) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState(null);
  const [typingUsers, setTypingUsers] = useState([]);
  const [otherUserStatus, setOtherUserStatus] = useState({ is_online: isOnline });
  const [imagePreview, setImagePreview] = useState(null);
  const [imageCaption, setImageCaption] = useState('');
  const [sendingImage, setSendingImage] = useState(false);
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [voiceEffect, setVoiceEffect] = useState('normal');
  const [showSchedule, setShowSchedule] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [groupInfo, setGroupInfo] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const flatListRef = useRef(null);
  const typingTimeout = useRef(null);
  const schedulerRef = useRef(null);

  // Pull other user's id from route params
  const otherUserId = route.params?.otherUserId || null;

  // Fetch group info for group chats
  useEffect(() => {
    if (!isGroup) return;
    
    const fetchGroupInfo = async () => {
      try {
        // Fetch group conversation details
        const { data: convData, error: convError } = await supabase
          .from('conversations')
          .select('*')
          .eq('id', conversationId)
          .single();
        
        if (convData) {
          setGroupInfo(convData);
        }
        
        // Fetch group members
        const { data: membersData, error: membersError } = await supabase
          .from('group_members')
          .select('user_id, users(id, display_name, avatar_url)')
          .eq('group_id', conversationId);
        
        if (membersData) {
          setGroupMembers(membersData.map(m => m.users).filter(Boolean));
        }
      } catch (e) {
        console.error('Fetch group info error:', e);
      }
    };
    
    fetchGroupInfo();
  }, [conversationId, isGroup]);

  // Fetch messages
  const fetchMessages = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(100);

      if (data) {
        setMessages(data);
        // Mark messages as read
        markMessagesAsRead(data);
      }
    } catch (e) {
      console.error('Fetch messages error:', e);
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  // ─── Background scheduler: checks every 30 seconds for due messages ──────
  useEffect(() => {
    if (!user?.id) return; // Exit if user not ready
    
    const checkScheduled = async () => {
      try {
        const now = new Date().toISOString();
        const { data } = await supabase
          .from('scheduled_messages')
          .select('*')
          .eq('conversation_id', conversationId)
          .eq('sender_id', user.id)
          .eq('status', 'pending')
          .lte('scheduled_at', now);

        if (data && data.length > 0) {
          for (const sched of data) {
            // Send the message
            await supabase.from('messages').insert({
              conversation_id: conversationId,
              sender_id: user.id,
              sender_name: user.display_name || user.phone || 'Unknown',
              content: sched.content,
              type: 'text',
            });
            // Mark as sent
            await supabase.from('scheduled_messages').update({ status: 'sent' }).eq('id', sched.id);
          }
          fetchMessages();
        }
      } catch (error) {
        console.error('Scheduled message check error:', error);
      }
    };

    schedulerRef.current = setInterval(checkScheduled, 30000); // every 30 seconds
    checkScheduled(); // run immediately on mount
    return () => clearInterval(schedulerRef.current);
  }, [conversationId, user?.id]);

  const markMessagesAsRead = async (msgs) => {
    // Update messages from other users as read
    const unread = msgs.filter(
      (m) => m.sender_id !== user.id && m.status !== 'read'
    );
    if (unread.length > 0) {
      const ids = unread.map((m) => m.id);
      await supabase
        .from('messages')
        .update({ status: 'read' })
        .in('id', ids);
    }
    // Reset unread count
    await supabase
      .from('conversation_participants')
      .update({ unread_count: 0 })
      .eq('conversation_id', conversationId)
      .eq('user_id', user.id);
  };

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Realtime messages subscription
  useEffect(() => {
    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new;
          setMessages((prev) => {
            if (prev.find((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          // Mark as read if from other user
          if (newMsg.sender_id !== user.id) {
            supabase
              .from('messages')
              .update({ status: 'read' })
              .eq('id', newMsg.id)
              .then();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === payload.new.id ? payload.new : m))
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'typing_indicators',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.new && payload.new.user_id !== user.id) {
            if (payload.new.is_typing) {
              setTypingUsers((prev) => {
                if (prev.includes(payload.new.user_id)) return prev;
                return [...prev, payload.new.user_id];
              });
            } else {
              setTypingUsers((prev) =>
                prev.filter((id) => id !== payload.new.user_id)
              );
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, user.id]);

  // Monitor other user's online status (for direct chats)
  useEffect(() => {
    if (isGroup) return;
    const otherUser = route.params;
    if (!otherUser) return;

    const channel = supabase
      .channel('user-presence')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'users',
        },
        (payload) => {
          if (payload.new) {
            setOtherUserStatus({
              is_online: payload.new.is_online,
              last_seen: payload.new.last_seen,
            });
          }
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [isGroup]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  // Send text message
  const handleSend = async (text) => {
    if (!text.trim() || !user?.id) {
      Alert.alert('Error', 'User data not ready');
      return;
    }
    
    try {
      const msgData = {
        conversation_id: conversationId,
        sender_id: user.id,
        sender_name: user.display_name || user.phone || 'Unknown',
        sender_avatar: user.avatar_url || null,
        content: text,
        type: 'text',
        status: 'sent',
      };

      if (replyingTo) {
        msgData.reply_to_id = replyingTo.id;
        msgData.reply_to_content = replyingTo.type === 'image' ? '📷 Photo' : replyingTo.content;
        msgData.reply_to_sender = replyingTo.sender_name;
        setReplyingTo(null);
      }

      // Optimistic UI update
      const tempId = 'temp-' + Date.now();
      const optimisticMsg = {
        ...msgData,
        id: tempId,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticMsg]);

      const { error } = await supabase.from('messages').insert(msgData);
      if (error) {
        // Revert optimistic update on failure
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        throw error;
      }
      
      // Clear typing indicator
      clearTyping();
    } catch (e) {
      console.error('Send message error:', e);
      Alert.alert('Error', 'Failed to send message');
    }
  };

  // Pick image and show preview
  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        allowsEditing: true,
      });

      if (!result.canceled && result.assets[0]) {
        setImagePreview(result.assets[0].uri);
        setImageCaption('');
      }
    } catch (e) {
      console.error('Image pick error:', e);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  // Send image with caption
  const handleSendImage = async () => {
    if (!imagePreview) return;
    setSendingImage(true);
    try {
      const ext = imagePreview.split('.').pop() || 'jpg';
      const fileName = `${conversationId}/${Date.now()}.${ext}`;

      const response = await fetch(imagePreview);
      const blob = await response.blob();
      const reader = new FileReader();
      const arrayBuffer = await new Promise((resolve) => {
        reader.onloadend = () => resolve(reader.result);
        reader.readAsArrayBuffer(blob);
      });

      const { error: uploadError } = await supabase.storage
        .from('chat-media')
        .upload(fileName, arrayBuffer, {
          contentType: blob.type || 'image/jpeg',
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('chat-media')
        .getPublicUrl(fileName);

      const msgData = {
        conversation_id: conversationId,
        sender_id: user.id,
        sender_name: user.display_name || user.phone,
        sender_avatar: user.avatar_url,
        type: 'image',
        media_url: urlData.publicUrl,
        content: imageCaption || '',
        status: 'sent',
      };

      const { error: insertError } = await supabase.from('messages').insert(msgData);
      if (insertError) throw insertError;

      setImagePreview(null);
      setImageCaption('');
      fetchMessages();
    } catch (e) {
      console.error('Send image error:', e);
      Alert.alert('Error', 'Failed to send image');
    } finally {
      setSendingImage(false);
    }
  };

  // Voice recording
  const handleRecordVoice = async () => {
    try {
      if (isRecording) {
        // Stop recording
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setIsRecording(false);
        setRecording(null);
        setRecordingDuration(0);

        if (uri) {
          // Upload voice note
          const fileName = `${conversationId}/${Date.now()}.m4a`;
          const response = await fetch(uri);
          const blob = await response.blob();
          const reader = new FileReader();
          const arrayBuffer = await new Promise((resolve) => {
            reader.onloadend = () => resolve(reader.result);
            reader.readAsArrayBuffer(blob);
          });

          const { error: uploadError } = await supabase.storage
            .from('voice-notes')
            .upload(fileName, arrayBuffer, {
              contentType: blob.type || 'audio/m4a',
            });

          if (uploadError) throw uploadError;

          const { data: urlData } = supabase.storage
            .from('voice-notes')
            .getPublicUrl(fileName);

          const msgData = {
            conversation_id: conversationId,
            sender_id: user.id,
            sender_name: user.display_name || user.phone,
            sender_avatar: user.avatar_url,
            type: 'voice',
            media_url: urlData.publicUrl,
            content: voiceEffect !== 'normal'
              ? `${formatDuration(recordingDuration)}|${voiceEffect}`
              : formatDuration(recordingDuration),
            status: 'sent',
          };

          // Optimistic UI update
          const tempId = 'temp-' + Date.now();
          setMessages((prev) => [...prev, { ...msgData, id: tempId, created_at: new Date().toISOString() }]);

          const { error: insertError } = await supabase.from('messages').insert(msgData);
          if (insertError) {
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            throw insertError;
          }
        }
      } else {
        // Start recording
        const { status } = await Audio.requestPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Please allow microphone access');
          return;
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording: newRecording } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );

        setRecording(newRecording);
        setIsRecording(true);

        // Track duration
        newRecording.setOnRecordingStatusUpdate((status) => {
          if (status.isRecording) {
            setRecordingDuration(status.durationMillis);
          }
        });
      }
    } catch (e) {
      console.error('Voice record error:', e);
      setIsRecording(false);
      setRecording(null);
    }
  };

  // Typing indicator
  const handleTyping = useCallback(() => {
    supabase
      .from('typing_indicators')
      .upsert({
        conversation_id: conversationId,
        user_id: user.id,
        is_typing: true,
        updated_at: new Date().toISOString(),
      })
      .then();

    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      clearTyping();
    }, 3000);
  }, [conversationId, user.id]);

  const clearTyping = () => {
    supabase
      .from('typing_indicators')
      .upsert({
        conversation_id: conversationId,
        user_id: user.id,
        is_typing: false,
      })
      .then();
  };

  // Delete message
  const handleLongPress = (message) => {
    if (message.sender_id !== user.id) {
      // Can only reply to others' messages
      Alert.alert('Message', null, [
        { text: 'Reply', onPress: () => setReplyingTo(message) },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }

    Alert.alert('Message', null, [
      { text: 'Reply', onPress: () => setReplyingTo(message) },
      {
        text: 'Delete for everyone',
        style: 'destructive',
        onPress: async () => {
          await supabase
            .from('messages')
            .update({ is_deleted: true, content: null, media_url: null })
            .eq('id', message.id);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Subtitle text
  const subtitleText = isGroup
    ? `${messages.length > 0 ? 'tap for group info' : 'Group chat'}`
    : otherUserStatus.is_online
    ? 'online'
    : otherUserStatus.last_seen
    ? `last seen ${formatLastSeen(otherUserStatus.last_seen)}`
    : '';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={colors.headerGradient} style={styles.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={styles.headerContentRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>

        {/* Tappable header info → opens profile or group info */}
        <TouchableOpacity style={styles.headerInfo} activeOpacity={0.8} onPress={() => {
          if (isGroup) {
            setShowGroupInfo(true);
          } else {
            setShowProfile(true);
          }
        }}>
          <Avatar uri={avatar} name={name} size={40} showOnline={!isGroup} isOnline={otherUserStatus.is_online} />
          <View style={styles.headerText}>
            <Text style={[styles.headerName, { color: '#FFFFFF' }]} numberOfLines={1}>
              {name}
            </Text>
            <Text style={[styles.headerStatus, { color: otherUserStatus.is_online ? colors.online : 'rgba(255,255,255,0.7)' }]}>
              {typingUsers.length > 0 ? 'typing...' : subtitleText}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.headerAction}
          onPress={() => setShowSchedule(true)}
        >
          <Ionicons name="calendar-outline" size={22} color="rgba(255,255,255,0.8)" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerAction}
          onPress={() => navigation.navigate('Call', {
            name,
            avatar,
            userId: otherUserId,
            contactId: otherUserId,
            conversationId,
          })}
        >
          <Ionicons name="radio-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Recording indicator */}
      {isRecording && (
        <View style={[styles.recordingBar, { backgroundColor: colors.surface, borderBottomColor: colors.divider }]}>
          <View style={styles.recordingLeft}>
            <View style={[styles.recordingDot, { backgroundColor: colors.danger }]} />
            <Text style={[styles.recordingText, { color: colors.danger }]}>
              {formatDuration(recordingDuration)}
            </Text>
          </View>
          {/* Voice effect buttons */}
          <View style={styles.effectRow}>
            {[
              { key: 'normal', label: '🎙', name: 'Normal' },
              { key: 'chipmunk', label: '🐿', name: 'High' },
              { key: 'deep', label: '🔊', name: 'Deep' },
            ].map((ef) => (
              <TouchableOpacity
                key={ef.key}
                style={[styles.effectBtn, voiceEffect === ef.key && { backgroundColor: colors.primary + '30', borderColor: colors.primary }]}
                onPress={() => setVoiceEffect(ef.key)}
              >
                <Text style={styles.effectEmoji}>{ef.label}</Text>
                <Text style={[styles.effectLabel, { color: voiceEffect === ef.key ? colors.primary : colors.textTertiary }]}>{ef.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.recordingStopBtn, { backgroundColor: colors.danger }]}
            onPress={handleRecordVoice}
          >
            <Ionicons name="send" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => {
              const isMine = item.sender_id === user.id;
              const showSender =
                isGroup &&
                !isMine &&
                (index === 0 || messages[index - 1]?.sender_id !== item.sender_id);

              return (
                <ChatBubble
                  message={item}
                  isMine={isMine}
                  showSenderName={showSender}
                  onLongPress={handleLongPress}
                  onImagePress={(uri) => setImagePreview(uri)}
                />
              );
            }}
            contentContainerStyle={styles.messagesList}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: false })
            }
            ListEmptyComponent={
              <View style={styles.emptyChat}>
                <LinearGradient
                  colors={['#00D26A20', '#00BCD420']}
                  style={styles.emptyChatIcon}
                >
                  <Ionicons name="chatbubbles" size={40} color={colors.primary} />
                </LinearGradient>
                <Text style={[styles.emptyChatText, { color: colors.textTertiary }]}>
                  Start the conversation!
                </Text>
                <Text style={[styles.emptyChatSub, { color: colors.textTertiary }]}>
                  Tap below to say hello 👇
                </Text>
                <TouchableOpacity
                  style={[styles.sayHelloBtn, { backgroundColor: colors.primary }]}
                  onPress={() => handleSend(`Hello ${name}! 👋`)}
                >
                  <Text style={styles.sayHelloBtnText}>👋  Say Hello to {name}</Text>
                </TouchableOpacity>
              </View>
            }
          />
        )}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <TypingIndicator names={typingUsers.map(() => name)} />
        )}

        {/* Message input */}
        <MessageInput
          onSend={handleSend}
          onPickImage={handlePickImage}
          onRecordVoice={handleRecordVoice}
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
          onTyping={handleTyping}
        />
      </KeyboardAvoidingView>

      {/* Image preview modal - WhatsApp style */}
      <Modal visible={!!imagePreview} transparent animationType="slide">
        <View style={[styles.imageModal, { backgroundColor: '#000' }]}>
          {/* Close button */}
          <TouchableOpacity
            style={styles.imageCloseBtn}
            onPress={() => setImagePreview(null)}
          >
            <Ionicons name="close" size={28} color="#FFF" />
          </TouchableOpacity>

          {/* Image */}
          {imagePreview && (
            <Image
              source={{ uri: imagePreview }}
              style={styles.imagePreview}
              resizeMode="contain"
            />
          )}

          {/* Caption input and send button */}
          <View style={[styles.captionContainer, { backgroundColor: 'rgba(0,0,0,0.8)' }]}>
            <View style={[styles.captionInput, { backgroundColor: '#1E1E2E', borderColor: '#404050' }]}>
              <TextInput
                style={[styles.captionText, { color: '#FFF' }]}
                placeholder="Add a caption..."
                placeholderTextColor="#999"
                value={imageCaption}
                onChangeText={setImageCaption}
                multiline
                maxLength={200}
              />
            </View>

            {/* Send button */}
            <TouchableOpacity
              style={[styles.imageSendBtn, { backgroundColor: '#A78BFA' }]}
              onPress={handleSendImage}
              disabled={sendingImage}
            >
              {sendingImage ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Ionicons name="send" size={24} color="#FFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Schedule modal */}
      <ScheduleModal
        visible={showSchedule}
        onClose={() => setShowSchedule(false)}
        conversationId={conversationId}
        contactName={name}
      />

      {/* User Profile Sheet */}
      {!isGroup && (
        <UserProfileSheet
          visible={showProfile}
          userId={otherUserId}
          onClose={() => setShowProfile(false)}
          onStartChat={() => setShowProfile(false)}
        />
      )}

      {/* Group Info Modal */}
      {isGroup && (
        <Modal
          visible={showGroupInfo}
          transparent
          animationType="slide"
          onRequestClose={() => setShowGroupInfo(false)}
        >
          <View style={[styles.groupInfoContainer, { backgroundColor: colors.background }]}>
            {/* Header */}
            <LinearGradient colors={colors.headerGradient} style={styles.groupInfoHeader} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <TouchableOpacity onPress={() => setShowGroupInfo(false)} style={styles.groupInfoBackBtn}>
                <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.groupInfoTitle}>Group Info</Text>
              <View style={{ width: 40 }} />
            </LinearGradient>

            {/* Group Details */}
            <View style={styles.groupInfoContent}>
              {/* Group Avatar */}
              <View style={styles.groupAvatarSection}>
                <Avatar uri={groupInfo?.avatar_url || avatar} name={name} size={100} />
              </View>

              {/* Group Name */}
              <Text style={[styles.groupName, { color: colors.text }]}>
                {groupInfo?.name || name}
              </Text>

              {/* Group Description */}
              {groupInfo?.description && (
                <Text style={[styles.groupDescription, { color: colors.textSecondary }]}>
                  {groupInfo.description}
                </Text>
              )}

              {/* Members Section */}
              <View style={styles.membersSection}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Members ({groupMembers.length})
                </Text>
                <View style={[styles.membersList, { borderTopColor: colors.divider }]}>
                  {groupMembers.map((member) => (
                    <View key={member.id} style={[styles.memberItem, { borderBottomColor: colors.divider }]}>
                      <Avatar uri={member.avatar_url} name={member.display_name} size={40} />
                      <Text style={[styles.memberName, { color: colors.text }]}>
                        {member.display_name || 'Unknown'}
                      </Text>
                      {member.id === groupInfo?.created_by && (
                        <View style={[styles.adminBadge, { backgroundColor: colors.primary + '20' }]}>
                          <Text style={[styles.adminBadgeText, { color: colors.primary }]}>Admin</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              </View>

              {/* Created Info */}
              {groupInfo?.created_at && (
                <Text style={[styles.createdInfo, { color: colors.textTertiary }]}>
                  Created on {new Date(groupInfo.created_at).toLocaleDateString()}
                </Text>
              )}
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: {
    paddingTop: 48,
    paddingBottom: 12,
    paddingHorizontal: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
  },
  headerText: {
    marginLeft: 10,
    flex: 1,
  },
  headerName: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerStatus: {
    fontSize: 12,
    marginTop: 1,
  },
  headerAction: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    paddingVertical: 8,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyChat: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 24,
  },
  emptyChatSub: { fontSize: 13, marginTop: 6, marginBottom: 20 },
  sayHelloBtn: { borderRadius: 24, paddingVertical: 13, paddingHorizontal: 28 },
  sayHelloBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  emptyChatIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyChatText: {
    fontSize: 16,
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  recordingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 60,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  recordingText: {
    fontSize: 13,
    fontWeight: '700',
  },
  effectRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  effectBtn: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  effectEmoji: {
    fontSize: 18,
  },
  effectLabel: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 1,
  },
  recordingStopBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  imageModal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageCloseBtn: {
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
  imagePreview: {
    width: '95%',
    height: '75%',
  },
  captionContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  captionInput: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    maxHeight: 100,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  captionText: {
    fontSize: 15,
    paddingVertical: 8,
    maxHeight: 80,
  },
  imageSendBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  // Group Info Modal Styles
  groupInfoContainer: {
    flex: 1,
    paddingTop: 0,
  },
  groupInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  groupInfoBackBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupInfoTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  groupInfoContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  groupAvatarSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  groupName: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  groupDescription: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  membersSection: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  membersList: {
    borderTopWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  memberName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 12,
  },
  adminBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  adminBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  createdInfo: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 24,
  },
});
