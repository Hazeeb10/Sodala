import React, { useState, useEffect } from 'react';
import {
  View, Text, Modal, TouchableOpacity, TextInput, StyleSheet,
  ScrollView, Alert, Platform, FlatList
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function pad(n) { return String(n).padStart(2,'0'); }

export default function BroadcastModal({ visible, onClose }) {
  const { colors } = useTheme();
  const { user } = useUser();

  const [message, setMessage] = useState('');
  const [label, setLabel]   = useState('');
  const [tab, setTab]       = useState('new');   // 'new' | 'history'
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);

  // Date/time state (default: tomorrow 9am)
  const tomorrow = new Date(Date.now() + 86400000);
  const [day,    setDay]    = useState(pad(tomorrow.getDate()));
  const [month,  setMonth]  = useState(pad(tomorrow.getMonth() + 1));
  const [year,   setYear]   = useState(String(tomorrow.getFullYear()));
  const [hour,   setHour]   = useState('09');
  const [minute, setMinute] = useState('00');

  useEffect(() => { if (visible) fetchHistory(); }, [visible]);

  const fetchHistory = async () => {
    const { data } = await supabase
      .from('broadcast_schedules')
      .select('*')
      .eq('sender_id', user.id)
      .order('scheduled_at', { ascending: false })
      .limit(30);
    setHistory(data || []);
  };

  const handleSend = async () => {
    if (!message.trim()) { Alert.alert('⚠️ Please enter a message'); return; }
    const scheduledAt = new Date(
      parseInt(year), parseInt(month) - 1, parseInt(day),
      parseInt(hour), parseInt(minute), 0
    );
    if (isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
      Alert.alert('Invalid Date', 'Please select a future date and time'); return;
    }

    setSaving(true);
    // Insert into broadcast_schedules
    const { error } = await supabase.from('broadcast_schedules').insert({
      sender_id: user.id,
      content: message.trim(),
      label: label.trim() || 'Broadcast',
      scheduled_at: scheduledAt.toISOString(),
    });
    setSaving(false);

    if (error) { Alert.alert('Error', error.message); return; }

    Alert.alert('✅ Broadcast Scheduled!',
      `Your message will be sent to all contacts on ${pad(parseInt(day))}/${pad(parseInt(month))}/${year} at ${pad(parseInt(hour))}:${pad(parseInt(minute))}`);
    setMessage(''); setLabel('');
    setTab('history'); fetchHistory();
  };

  const handleCancel = async (id) => {
    Alert.alert('Cancel Broadcast', 'Remove this scheduled broadcast?', [
      { text: 'Yes, Remove', style: 'destructive', onPress: async () => {
        await supabase.from('broadcast_schedules').update({ status: 'cancelled' }).eq('id', id);
        fetchHistory();
      }},
      { text: 'Keep', style: 'cancel' }
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          {/* Handle */}
          <View style={styles.handle} />

          {/* Header */}
          <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.header} start={{x:0,y:0}} end={{x:1,y:0}}>
            <View>
              <Text style={styles.headerTitle}>📢 Broadcast Schedule</Text>
              <Text style={styles.headerSub}>Send a message to ALL your contacts</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </LinearGradient>

          {/* Tabs */}
          <View style={[styles.tabRow, { backgroundColor: colors.surface }]}>
            <TouchableOpacity style={[styles.tabBtn, tab==='new' && styles.tabActive]} onPress={() => setTab('new')}>
              <Text style={[styles.tabText, tab==='new' && styles.tabTextActive]}>+ New Broadcast</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tabBtn, tab==='history' && styles.tabActive]} onPress={() => { setTab('history'); fetchHistory(); }}>
              <Text style={[styles.tabText, tab==='history' && styles.tabTextActive]}>History ({history.length})</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {tab === 'new' ? (
              <>
                {/* Alert banner */}
                <View style={[styles.alertBanner, { backgroundColor: '#6c63ff18', borderColor: '#6c63ff40' }]}>
                  <Ionicons name="people-outline" size={18} color="#6c63ff" />
                  <Text style={[styles.alertText, { color: '#6c63ff' }]}>
                    This message will be sent to ALL your contacts at the scheduled time.
                  </Text>
                </View>

                {/* Label */}
                <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Broadcast Title (optional)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.divider }]}
                  placeholder="e.g. Festival Wishes, Exam Update..."
                  placeholderTextColor={colors.placeholder}
                  value={label} onChangeText={setLabel}
                />

                {/* Message */}
                <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Message *</Text>
                <TextInput
                  style={[styles.messageInput, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.divider }]}
                  placeholder="Type the message to broadcast to all contacts..."
                  placeholderTextColor={colors.placeholder}
                  value={message} onChangeText={setMessage}
                  multiline maxLength={500}
                />
                <Text style={[styles.charCount, { color: colors.textTertiary }]}>{message.length}/500</Text>

                {/* Date & Time */}
                <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Schedule Date & Time</Text>
                <View style={[styles.dateTimeCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                  {/* Date row */}
                  <View style={styles.dtRow}>
                    <Ionicons name="calendar-outline" size={18} color="#6c63ff" />
                    <View style={styles.dtGroup}>
                      <Text style={[styles.dtLabel, { color: colors.textTertiary }]}>DD</Text>
                      <TextInput style={[styles.dtInput, { color: colors.text, borderColor: colors.divider }]}
                        value={day} onChangeText={setDay} keyboardType="numeric" maxLength={2} />
                    </View>
                    <Text style={[styles.dtSep, { color: colors.textTertiary }]}>/</Text>
                    <View style={styles.dtGroup}>
                      <Text style={[styles.dtLabel, { color: colors.textTertiary }]}>MM</Text>
                      <TextInput style={[styles.dtInput, { color: colors.text, borderColor: colors.divider }]}
                        value={month} onChangeText={setMonth} keyboardType="numeric" maxLength={2} />
                    </View>
                    <Text style={[styles.dtSep, { color: colors.textTertiary }]}>/</Text>
                    <View style={styles.dtGroup}>
                      <Text style={[styles.dtLabel, { color: colors.textTertiary }]}>YYYY</Text>
                      <TextInput style={[styles.dtInput, styles.dtInputWide, { color: colors.text, borderColor: colors.divider }]}
                        value={year} onChangeText={setYear} keyboardType="numeric" maxLength={4} />
                    </View>
                  </View>
                  <View style={[styles.dividerLine, { backgroundColor: colors.divider }]} />
                  {/* Time row */}
                  <View style={styles.dtRow}>
                    <Ionicons name="time-outline" size={18} color="#6c63ff" />
                    <View style={styles.dtGroup}>
                      <Text style={[styles.dtLabel, { color: colors.textTertiary }]}>HH</Text>
                      <TextInput style={[styles.dtInput, { color: colors.text, borderColor: colors.divider }]}
                        value={hour} onChangeText={setHour} keyboardType="numeric" maxLength={2} />
                    </View>
                    <Text style={[styles.dtSep, { color: colors.textTertiary }]}>:</Text>
                    <View style={styles.dtGroup}>
                      <Text style={[styles.dtLabel, { color: colors.textTertiary }]}>MM</Text>
                      <TextInput style={[styles.dtInput, { color: colors.text, borderColor: colors.divider }]}
                        value={minute} onChangeText={setMinute} keyboardType="numeric" maxLength={2} />
                    </View>
                    <View style={[styles.timeBadge, { backgroundColor: '#6c63ff15' }]}>
                      <Text style={styles.timeBadgeText}>{parseInt(hour) < 12 ? 'AM' : 'PM'}</Text>
                    </View>
                  </View>
                </View>

                {/* Send button */}
                <TouchableOpacity onPress={handleSend} disabled={saving} style={styles.sendBtn}>
                  <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.sendBtnGrad} start={{x:0,y:0}} end={{x:1,y:0}}>
                    <Ionicons name="send-outline" size={18} color="#fff" />
                    <Text style={styles.sendBtnText}>{saving ? 'Scheduling...' : 'Schedule Broadcast'}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </>
            ) : (
              // History tab
              history.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={{ fontSize: 40 }}>📭</Text>
                  <Text style={[styles.emptyText, { color: colors.textTertiary }]}>No broadcasts yet</Text>
                </View>
              ) : (
                history.map(item => {
                  const d = new Date(item.scheduled_at);
                  const statusColor = item.status === 'sent' ? '#10b981' : item.status === 'cancelled' ? '#ef4444' : '#f59e0b';
                  return (
                    <View key={item.id} style={[styles.historyCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                      <View style={[styles.historyColorBar, { backgroundColor: '#6c63ff' }]} />
                      <View style={styles.historyContent}>
                        <View style={styles.historyTop}>
                          <Text style={[styles.historyLabel, { color: colors.text }]}>{item.label || 'Broadcast'}</Text>
                          <View style={{ flexDirection:'row', alignItems:'center', gap: 6 }}>
                            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                            <Text style={[styles.statusText, { color: statusColor }]}>
                              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                            </Text>
                            {item.status === 'pending' && (
                              <TouchableOpacity onPress={() => handleCancel(item.id)}>
                                <Ionicons name="close-circle-outline" size={18} color={colors.textTertiary} />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                        <Text style={[styles.historyMsg, { color: colors.textSecondary }]} numberOfLines={2}>{item.content}</Text>
                        <View style={styles.historyMeta}>
                          <Ionicons name="calendar-outline" size={12} color="#6c63ff" />
                          <Text style={styles.historyMetaText}>
                            {d.toLocaleDateString()} at {d.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                          </Text>
                          {item.status === 'sent' && (
                            <>
                              <Ionicons name="people-outline" size={12} color="#10b981" style={{ marginLeft: 8 }} />
                              <Text style={[styles.historyMetaText, { color:'#10b981' }]}>Sent to {item.sent_count} people</Text>
                            </>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })
              )
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex:1, backgroundColor:'rgba(0,0,0,0.55)', justifyContent:'flex-end' },
  sheet: { borderTopLeftRadius:28, borderTopRightRadius:28, maxHeight:'92%', overflow:'hidden', paddingBottom: Platform.OS==='ios'?36:20 },
  handle: { width:38, height:4, borderRadius:2, backgroundColor:'#ccc', alignSelf:'center', marginTop:10 },
  header: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', padding:18 },
  headerTitle: { color:'#fff', fontSize:17, fontWeight:'800' },
  headerSub: { color:'rgba(255,255,255,0.75)', fontSize:12, marginTop:2 },
  closeBtn: { width:34, height:34, borderRadius:17, backgroundColor:'rgba(255,255,255,0.2)', alignItems:'center', justifyContent:'center' },
  tabRow: { flexDirection:'row', margin:14, borderRadius:12, padding:3 },
  tabBtn: { flex:1, paddingVertical:9, alignItems:'center', borderRadius:10 },
  tabActive: { backgroundColor:'#6c63ff' },
  tabText: { fontSize:13, fontWeight:'600', color:'#9ca3af' },
  tabTextActive: { color:'#fff' },
  body: { paddingHorizontal:16 },
  alertBanner: { flexDirection:'row', alignItems:'flex-start', gap:8, borderRadius:10, borderWidth:1, padding:12, marginBottom:4 },
  alertText: { fontSize:13, flex:1, lineHeight:18, fontWeight:'500' },
  fieldLabel: { fontSize:11, fontWeight:'700', textTransform:'uppercase', letterSpacing:0.6, marginTop:14, marginBottom:8 },
  input: { borderWidth:1.5, borderRadius:10, padding:12, fontSize:14 },
  messageInput: { borderWidth:1.5, borderRadius:10, padding:12, fontSize:14, minHeight:90, textAlignVertical:'top', lineHeight:22 },
  charCount: { fontSize:11, textAlign:'right', marginTop:3 },
  dateTimeCard: { borderWidth:1.5, borderRadius:14, overflow:'hidden', marginTop:4 },
  dtRow: { flexDirection:'row', alignItems:'center', padding:14, gap:8 },
  dividerLine: { height:1 },
  dtGroup: { alignItems:'center' },
  dtLabel: { fontSize:9, fontWeight:'700', textTransform:'uppercase', letterSpacing:0.5, marginBottom:3 },
  dtInput: { borderWidth:1.5, borderRadius:8, width:42, height:40, textAlign:'center', fontSize:16, fontWeight:'700' },
  dtInputWide: { width:58 },
  dtSep: { fontSize:20, fontWeight:'700', paddingTop:14 },
  timeBadge: { paddingHorizontal:10, paddingVertical:6, borderRadius:8, marginLeft:'auto' },
  timeBadgeText: { color:'#6c63ff', fontSize:12, fontWeight:'700' },
  sendBtn: { marginTop:18, marginBottom:10 },
  sendBtnGrad: { borderRadius:12, paddingVertical:15, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8 },
  sendBtnText: { color:'#fff', fontSize:15, fontWeight:'700' },
  emptyState: { alignItems:'center', paddingVertical:48, gap:12 },
  emptyText: { fontSize:15, fontWeight:'600' },
  historyCard: { flexDirection:'row', borderRadius:12, borderWidth:1, marginBottom:10, overflow:'hidden' },
  historyColorBar: { width:5 },
  historyContent: { flex:1, padding:12 },
  historyTop: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:4 },
  historyLabel: { fontSize:14, fontWeight:'700', flex:1 },
  statusDot: { width:7, height:7, borderRadius:4 },
  statusText: { fontSize:11, fontWeight:'600' },
  historyMsg: { fontSize:13, lineHeight:19, marginBottom:7 },
  historyMeta: { flexDirection:'row', alignItems:'center', gap:4 },
  historyMetaText: { fontSize:12, color:'#6c63ff', fontWeight:'500' },
});
