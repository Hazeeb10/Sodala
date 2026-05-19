import React, { useState, useEffect } from 'react';
import {
  View, Text, Modal, TouchableOpacity, TextInput, StyleSheet,
  ScrollView, Alert, Platform, Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';

const { width: SCREEN_W } = Dimensions.get('window');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const EVENT_COLORS = ['#4285F4','#0F9D58','#EA4335','#FBBC05','#9C27B0','#FF5722','#00BCD4'];

// ─── Build calendar grid ───────────────────────────────────────────────────
function buildCalendar(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  const cells = [];

  // Previous month trailing days
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: daysInPrevMonth - i, type: 'prev' });
  }
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, type: 'current' });
  }
  // Next month leading days
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ day: d, type: 'next' });
  }
  return cells;
}

// ─── Time Spinner ──────────────────────────────────────────────────────────
function TimeSpinner({ value, onChange, min, max, label }) {
  const { colors } = useTheme();
  const pad = (n) => String(n).padStart(2, '0');
  const inc = () => onChange(value >= max ? min : value + 1);
  const dec = () => onChange(value <= min ? max : value - 1);

  return (
    <View style={tsStyles.wrap}>
      <TouchableOpacity onPress={inc} style={tsStyles.arrowBtn}>
        <Ionicons name="chevron-up" size={22} color="#4285F4" />
      </TouchableOpacity>
      <View style={[tsStyles.display, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
        <Text style={[tsStyles.val, { color: colors.text }]}>{pad(value)}</Text>
      </View>
      <TouchableOpacity onPress={dec} style={tsStyles.arrowBtn}>
        <Ionicons name="chevron-down" size={22} color="#4285F4" />
      </TouchableOpacity>
      <Text style={[tsStyles.label, { color: colors.textTertiary }]}>{label}</Text>
    </View>
  );
}

const tsStyles = StyleSheet.create({
  wrap: { alignItems: 'center', marginHorizontal: 8 },
  arrowBtn: { padding: 6 },
  display: { width: 52, height: 48, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  val: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 10, fontWeight: '600', marginTop: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
});

// ─── Main Modal ────────────────────────────────────────────────────────────
export default function ScheduleModal({ visible, onClose, conversationId, contactName }) {
  const { colors } = useTheme();
  const { user } = useUser();

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(null); // { year, month, day }
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [message, setMessage] = useState('');
  const [eventColor, setEventColor] = useState('#4285F4');
  const [label, setLabel] = useState('');
  const [step, setStep] = useState('calendar'); // 'calendar' | 'details'
  const [scheduledList, setScheduledList] = useState([]);
  const [tab, setTab] = useState('new'); // 'new' | 'list'
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (visible) { fetchScheduled(); resetForm(); } }, [visible]);

  const resetForm = () => {
    setSelectedDate(null);
    setHour(9); setMinute(0);
    setMessage(''); setLabel('');
    setEventColor('#4285F4');
    setStep('calendar');
    setTab('new');
  };

  const fetchScheduled = async () => {
    const { data } = await supabase
      .from('scheduled_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .eq('status', 'pending')
      .order('scheduled_at', { ascending: true });
    setScheduledList(data || []);
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const selectDay = (cell) => {
    if (cell.type !== 'current') return;
    setSelectedDate({ year: viewYear, month: viewMonth, day: cell.day });
    setStep('details');
  };

  const isToday = (cell) => {
    return cell.type === 'current' &&
      cell.day === today.getDate() &&
      viewMonth === today.getMonth() &&
      viewYear === today.getFullYear();
  };

  const isSelected = (cell) => {
    return selectedDate &&
      cell.type === 'current' &&
      cell.day === selectedDate.day &&
      viewMonth === selectedDate.month &&
      viewYear === selectedDate.year;
  };

  const handleSave = async () => {
    if (!message.trim()) { Alert.alert('Please enter a message'); return; }
    if (!selectedDate) { Alert.alert('Please select a date first'); return; }

    const { year, month, day } = selectedDate;
    const scheduledAt = new Date(year, month, day, hour, minute, 0);
    if (scheduledAt <= new Date()) { Alert.alert('Please pick a future date & time'); return; }

    setSaving(true);
    const { error } = await supabase.from('scheduled_messages').insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: message.trim(),
      scheduled_at: scheduledAt.toISOString(),
      label: label || `${MONTHS[month]} ${day}`,
    });
    setSaving(false);

    if (error) { Alert.alert('Error', error.message); return; }

    Alert.alert('✅ Event Scheduled!',
      `"${message.substring(0, 40)}..." will be sent on ${MONTHS[month]} ${day}, ${year} at ${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`);
    fetchScheduled();
    setTab('list');
    resetForm();
    setTab('list');
  };

  const cancelScheduled = async (id) => {
    Alert.alert('Remove Event', 'Cancel this scheduled message?', [
      { text: 'Yes', style: 'destructive', onPress: async () => {
        await supabase.from('scheduled_messages').update({ status: 'cancelled' }).eq('id', id);
        fetchScheduled();
      }},
      { text: 'Keep', style: 'cancel' }
    ]);
  };

  const cells = buildCalendar(viewYear, viewMonth);

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          {/* Handle */}
          <View style={styles.handle} />

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.divider }]}>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>📅 Schedule Message</Text>
              <Text style={[styles.sub, { color: colors.textTertiary }]}>To: {contactName}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.surface }]}>
              <Ionicons name="close" size={18} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Tabs */}
          <View style={[styles.tabRow, { backgroundColor: colors.surface }]}>
            <TouchableOpacity style={[styles.tabBtn, tab === 'new' && styles.tabActive]} onPress={() => { setTab('new'); setStep('calendar'); }}>
              <Text style={[styles.tabText, tab === 'new' && styles.tabTextActive]}>+ New Event</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tabBtn, tab === 'list' && styles.tabActive]} onPress={() => { setTab('list'); fetchScheduled(); }}>
              <Text style={[styles.tabText, tab === 'list' && styles.tabTextActive]}>
                Scheduled ({scheduledList.length})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {tab === 'new' ? (
              <>
                {/* ── STEP 1: Calendar ── */}
                {step === 'calendar' && (
                  <View style={styles.calendarSection}>
                    {/* Month Navigation */}
                    <View style={styles.monthNav}>
                      <TouchableOpacity onPress={prevMonth} style={styles.navArrow}>
                        <Ionicons name="chevron-back" size={22} color={colors.text} />
                      </TouchableOpacity>
                      <Text style={[styles.monthLabel, { color: colors.text }]}>
                        {MONTHS[viewMonth]} {viewYear}
                      </Text>
                      <TouchableOpacity onPress={nextMonth} style={styles.navArrow}>
                        <Ionicons name="chevron-forward" size={22} color={colors.text} />
                      </TouchableOpacity>
                    </View>

                    {/* Day Names */}
                    <View style={styles.dayNamesRow}>
                      {DAYS.map(d => (
                        <Text key={d} style={[styles.dayName, { color: colors.textTertiary }]}>{d}</Text>
                      ))}
                    </View>

                    {/* Calendar Grid */}
                    <View style={styles.grid}>
                      {cells.map((cell, idx) => {
                        const today_ = isToday(cell);
                        const selected_ = isSelected(cell);
                        const isOther = cell.type !== 'current';
                        return (
                          <TouchableOpacity
                            key={idx}
                            onPress={() => selectDay(cell)}
                            disabled={isOther}
                            style={[
                              styles.cell,
                              selected_ && { backgroundColor: '#4285F4' },
                              today_ && !selected_ && styles.todayCell,
                            ]}
                          >
                            <Text style={[
                              styles.cellText,
                              { color: isOther ? colors.textTertiary : colors.text },
                              today_ && !selected_ && { color: '#4285F4', fontWeight: '700' },
                              selected_ && { color: '#fff', fontWeight: '700' },
                            ]}>
                              {cell.day}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={[styles.calFooter, { borderTopColor: colors.divider }]}>
                      <Ionicons name="information-circle-outline" size={14} color={colors.textTertiary} />
                      <Text style={[styles.calFooterText, { color: colors.textTertiary }]}>
                        Tap a date to add event details
                      </Text>
                    </View>
                  </View>
                )}

                {/* ── STEP 2: Event Details (after day selected) ── */}
                {step === 'details' && selectedDate && (
                  <View style={styles.detailsSection}>
                    {/* Selected date pill */}
                    <TouchableOpacity
                      onPress={() => setStep('calendar')}
                      style={[styles.datePill, { backgroundColor: eventColor + '20', borderColor: eventColor }]}
                    >
                      <Ionicons name="calendar" size={16} color={eventColor} />
                      <Text style={[styles.datePillText, { color: eventColor }]}>
                        {MONTHS[selectedDate.month]} {selectedDate.day}, {selectedDate.year}
                      </Text>
                      <Ionicons name="pencil" size={13} color={eventColor} />
                    </TouchableOpacity>

                    {/* Event color picker */}
                    <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Event Color</Text>
                    <View style={styles.colorRow}>
                      {EVENT_COLORS.map(c => (
                        <TouchableOpacity key={c} onPress={() => setEventColor(c)} style={[styles.colorDot, { backgroundColor: c }]}>
                          {eventColor === c && <Ionicons name="checkmark" size={14} color="#fff" />}
                        </TouchableOpacity>
                      ))}
                    </View>

                    {/* Event title */}
                    <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Event Title (optional)</Text>
                    <TextInput
                      style={[styles.eventTitleInput, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.divider }]}
                      placeholder="e.g. Birthday Reminder"
                      placeholderTextColor={colors.placeholder}
                      value={label}
                      onChangeText={setLabel}
                    />

                    {/* Message */}
                    <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Message to Send</Text>
                    <TextInput
                      style={[styles.messageInput, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.divider }]}
                      placeholder={`e.g. Happy Birthday ${contactName}! 🎂 Wishing you all the best!`}
                      placeholderTextColor={colors.placeholder}
                      value={message}
                      onChangeText={setMessage}
                      multiline
                      maxLength={500}
                    />

                    {/* Time Picker — Google Calendar style */}
                    <Text style={[styles.fieldLabel, { color: colors.textTertiary }]}>Send Time</Text>
                    <View style={[styles.timePickerCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                      <TimeSpinner value={hour} onChange={setHour} min={0} max={23} label="Hour" />
                      <Text style={[styles.colon, { color: colors.text }]}>:</Text>
                      <TimeSpinner value={minute} onChange={setMinute} min={0} max={59} label="Min" />
                      <View style={styles.timeSummary}>
                        <Text style={[styles.timeSummaryText, { color: colors.textSecondary }]}>
                          {String(hour).padStart(2,'0')}:{String(minute).padStart(2,'0')}
                        </Text>
                        <Text style={[styles.timeSummaryDate, { color: colors.textTertiary }]}>
                          {MONTHS[selectedDate.month].substring(0,3)} {selectedDate.day}
                        </Text>
                      </View>
                    </View>

                    {/* Save button */}
                    <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                      <LinearGradient
                        colors={[eventColor, eventColor + 'CC']}
                        style={styles.saveBtnGrad}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                      >
                        <Ionicons name="calendar-outline" size={18} color="#fff" />
                        <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Schedule Message'}</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            ) : (
              // ── Scheduled Events List ──
              <View style={styles.listSection}>
                {scheduledList.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Text style={{ fontSize: 44 }}>📭</Text>
                    <Text style={[styles.emptyText, { color: colors.textTertiary }]}>No scheduled messages</Text>
                    <Text style={[{ fontSize: 13, color: colors.textTertiary, marginTop: 4 }]}>Tap "New Event" to add one</Text>
                  </View>
                ) : (
                  scheduledList.map(item => {
                    const d = new Date(item.scheduled_at);
                    const dateStr = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
                    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    return (
                      <View key={item.id} style={[styles.eventCard, { borderColor: colors.divider }]}>
                        <View style={[styles.eventColorBar, { backgroundColor: '#4285F4' }]} />
                        <View style={styles.eventCardContent}>
                          <View style={styles.eventCardTop}>
                            <Text style={[styles.eventLabel, { color: colors.text }]}>
                              {item.label || 'Scheduled Message'}
                            </Text>
                            <TouchableOpacity onPress={() => cancelScheduled(item.id)}>
                              <Ionicons name="trash-outline" size={18} color={colors.textTertiary} />
                            </TouchableOpacity>
                          </View>
                          <Text style={[styles.eventMsg, { color: colors.textSecondary }]} numberOfLines={2}>
                            {item.content}
                          </Text>
                          <View style={styles.eventMeta}>
                            <Ionicons name="calendar-outline" size={13} color="#4285F4" />
                            <Text style={styles.eventMetaText}>{dateStr}</Text>
                            <Ionicons name="time-outline" size={13} color="#4285F4" style={{ marginLeft: 8 }} />
                            <Text style={styles.eventMetaText}>{timeStr}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const CELL_SIZE = Math.floor((SCREEN_W - 32 - 32) / 7);

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%', paddingBottom: Platform.OS === 'ios' ? 36 : 20 },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#ccc', alignSelf: 'center', marginTop: 10, marginBottom: 4 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 0.5 },
  title: { fontSize: 17, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },

  tabRow: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, borderRadius: 12, padding: 3 },
  tabBtn: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: '#4285F4' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#9ca3af' },
  tabTextActive: { color: '#fff' },

  // ── Calendar ──
  calendarSection: { paddingHorizontal: 16, paddingTop: 16 },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  navArrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  monthLabel: { fontSize: 17, fontWeight: '700' },
  dayNamesRow: { flexDirection: 'row', marginBottom: 6 },
  dayName: { width: CELL_SIZE, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: CELL_SIZE, height: CELL_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: CELL_SIZE / 2 },
  todayCell: { borderWidth: 1.5, borderColor: '#4285F4' },
  cellText: { fontSize: 14 },
  calFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 0.5 },
  calFooterText: { fontSize: 12 },

  // ── Details ──
  detailsSection: { paddingHorizontal: 16, paddingTop: 16 },
  datePill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 22, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 9, marginBottom: 18, alignSelf: 'flex-start' },
  datePillText: { fontSize: 14, fontWeight: '600' },
  fieldLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 14 },
  colorRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  colorDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  eventTitleInput: { borderWidth: 1.5, borderRadius: 10, padding: 11, fontSize: 14, marginBottom: 4 },
  messageInput: { borderWidth: 1.5, borderRadius: 10, padding: 11, fontSize: 14, minHeight: 80, textAlignVertical: 'top', lineHeight: 22 },

  timePickerCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, padding: 14, marginTop: 4, justifyContent: 'center' },
  colon: { fontSize: 28, fontWeight: '700', marginBottom: 14 },
  timeSummary: { marginLeft: 16, justifyContent: 'center' },
  timeSummaryText: { fontSize: 22, fontWeight: '800' },
  timeSummaryDate: { fontSize: 13, marginTop: 3 },

  saveBtn: { marginTop: 18, marginBottom: 10 },
  saveBtnGrad: { borderRadius: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // ── List ──
  listSection: { padding: 16 },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  emptyText: { fontSize: 16, fontWeight: '600' },
  eventCard: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, marginBottom: 10, overflow: 'hidden' },
  eventColorBar: { width: 5 },
  eventCardContent: { flex: 1, padding: 12 },
  eventCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  eventLabel: { fontSize: 14, fontWeight: '700' },
  eventMsg: { fontSize: 13, lineHeight: 19, marginBottom: 8 },
  eventMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eventMetaText: { fontSize: 12, color: '#4285F4', fontWeight: '500' },
});
