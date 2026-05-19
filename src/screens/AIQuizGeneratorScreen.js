import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { generateQuizFromTopic } from '../lib/gemini';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');

export default function AIQuizGeneratorScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const [step, setStep] = useState('input'); // input, generating, preview, sharing
  const [topic, setTopic] = useState('');
  const [numberOfQuestions, setNumberOfQuestions] = useState('5');
  const [loading, setLoading] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [showUserList, setShowUserList] = useState(false);

  // Fetch all users for sharing
  React.useEffect(() => {
    const fetchUsers = async () => {
      try {
        const { data } = await supabase
          .from('users')
          .select('id, display_name, avatar_url')
          .neq('id', user?.id);
        setAllUsers(data || []);
      } catch (e) {
        console.error('Error fetching users:', e);
      }
    };
    if (user) fetchUsers();
  }, [user]);

  const handleGenerateQuiz = async () => {
    const num = parseInt(numberOfQuestions) || 5;
    
    if (!topic.trim()) {
      Alert.alert('Error', 'Please enter a topic');
      return;
    }

    if (num < 1 || num > 20) {
      Alert.alert('Error', 'Number of questions must be between 1 and 20');
      return;
    }

    setLoading(true);
    try {
      const questions = await generateQuizFromTopic(topic, num);
      if (questions.length === 0) {
        Alert.alert('Error', 'Failed to generate quiz questions');
        setLoading(false);
        return;
      }
      setGeneratedQuestions(questions);
      setQuizTitle(`${topic} Quiz`);
      setStep('preview');
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to generate quiz');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndShare = async () => {
    if (!user || !quizTitle.trim()) {
      Alert.alert('Error', 'Please enter a quiz title');
      return;
    }

    setLoading(true);
    try {
      // 1. Save quiz to database
      const { data: quizData, error: quizError } = await supabase
        .from('ai_quizzes')
        .insert({
          creator_id: user.id,
          title: quizTitle,
          topic: topic,
          description: quizDescription,
          questions: generatedQuestions,
          is_shared: selectedUsers.length > 0,
        })
        .select();

      if (quizError || !quizData) throw quizError || new Error('Failed to save quiz');

      const quizId = quizData[0].id;

      // 2. Share with selected users
      if (selectedUsers.length > 0) {
        const shares = selectedUsers.map(userId => ({
          quiz_id: quizId,
          sender_id: user.id,
          recipient_id: userId,
        }));

        const { error: shareError } = await supabase
          .from('quiz_shares')
          .insert(shares);

        if (shareError) throw shareError;
      }

      Alert.alert('Success', `Quiz "${quizTitle}" created and ${selectedUsers.length} user(s) notified!`);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save quiz');
    } finally {
      setLoading(false);
    }
  };

  const toggleUserSelection = (userId) => {
    setSelectedUsers(prev =>
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  // ─── Step 1: Input ───────────────────────────────────────────────────────
  if (step === 'input') {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={colors.headerGradient}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create Quiz with AI</Text>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView style={styles.content}>
          {/* Topic Input */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Quiz Topic</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="e.g., Biology, JavaScript, History, Geography..."
              placeholderTextColor={colors.textTertiary}
              value={topic}
              onChangeText={setTopic}
            />
          </View>

          {/* Number of Questions */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Number of Questions</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.smallInput, { backgroundColor: colors.surface, color: colors.text }]}
                placeholder="5"
                placeholderTextColor={colors.textTertiary}
                keyboardType="number-pad"
                value={numberOfQuestions}
                onChangeText={setNumberOfQuestions}
                maxLength={2}
              />
              <Text style={[styles.hint, { color: colors.textTertiary }]}>Min: 1, Max: 20</Text>
            </View>
          </View>

          {/* Info Card */}
          <LinearGradient
            colors={[colors.primaryLight + '30', colors.primary + '20']}
            style={[styles.infoCard, { borderColor: colors.primary }]}
          >
            <Ionicons name="information-circle" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              Sodala AI will generate engaging multiple-choice questions on your topic
            </Text>
          </LinearGradient>

          {/* Generate Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleGenerateQuiz}
            disabled={loading || !topic.trim()}
            style={{ marginHorizontal: 16, marginBottom: 20 }}
          >
            <LinearGradient
              colors={loading ? [colors.disabled, colors.disabled] : colors.gradientPrimary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={20} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={styles.btnText}>Generate Quiz</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ─── Step 2: Preview ───────────────────────────────────────────────────────
  if (step === 'preview') {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={colors.headerGradient}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <TouchableOpacity onPress={() => setStep('input')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Preview Quiz</Text>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView style={styles.content}>
          {/* Quiz Info */}
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{quizTitle}</Text>
            <Text style={[styles.cardSubtitle, { color: colors.textTertiary }]}>
              {generatedQuestions.length} Questions • Topic: {topic}
            </Text>
          </View>

          {/* Questions Preview */}
          <FlatList
            scrollEnabled={false}
            data={generatedQuestions}
            keyExtractor={(_, i) => i.toString()}
            renderItem={({ item, index }) => (
              <View style={[styles.questionCard, { backgroundColor: colors.surface }]}>
                <Text style={[styles.questionNum, { color: colors.primary }]}>
                  Q{index + 1}
                </Text>
                <Text style={[styles.questionText, { color: colors.text }]}>
                  {item.question}
                </Text>
                <View style={styles.optionsPreview}>
                  {item.options.map((opt, i) => (
                    <View
                      key={i}
                      style={[
                        styles.optionPreview,
                        { backgroundColor: i === item.correct_index ? colors.success + '20' : colors.border },
                      ]}
                    >
                      <Text style={[styles.optionText, { color: colors.text }]}>
                        {String.fromCharCode(65 + i)}. {opt}
                      </Text>
                      {i === item.correct_index && (
                        <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                      )}
                    </View>
                  ))}
                </View>
              </View>
            )}
          />

          {/* Title Input for Sharing */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Quiz Title (for sharing)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="Enter quiz title..."
              placeholderTextColor={colors.textTertiary}
              value={quizTitle}
              onChangeText={setQuizTitle}
            />
          </View>

          {/* Description */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Description (optional)</Text>
            <TextInput
              style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="Add a description..."
              placeholderTextColor={colors.textTertiary}
              value={quizDescription}
              onChangeText={setQuizDescription}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Share Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setStep('sharing')}
            style={{ marginHorizontal: 16, marginBottom: 20 }}
          >
            <LinearGradient
              colors={colors.gradientSecondary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              <Ionicons name="share-social" size={20} color="#FFF" style={{ marginRight: 8 }} />
              <Text style={styles.btnText}>Share with Friends</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Save without sharing */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSaveAndShare}
            disabled={loading}
            style={{ marginHorizontal: 16, marginBottom: 40 }}
          >
            <LinearGradient
              colors={[colors.surface, colors.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.primaryBtn, { borderColor: colors.primary, borderWidth: 2 }]}
            >
              {loading ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <>
                  <Ionicons name="save" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                  <Text style={[styles.btnText, { color: colors.primary }]}>Save Quiz</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ─── Step 3: Sharing ───────────────────────────────────────────────────────
  if (step === 'sharing') {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={colors.headerGradient}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <TouchableOpacity onPress={() => setStep('preview')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Share Quiz</Text>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <View style={styles.content}>
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 16 }]}>
            Select friends to share this quiz
          </Text>

          <FlatList
            data={allUsers}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => toggleUserSelection(item.id)}
                style={[
                  styles.userItem,
                  {
                    backgroundColor: selectedUsers.includes(item.id)
                      ? colors.primary + '20'
                      : colors.surface,
                    borderColor: selectedUsers.includes(item.id) ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={styles.userInfo}>
                  <View
                    style={[
                      styles.userAvatar,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text style={styles.avatarText}>
                      {item.display_name?.[0]?.toUpperCase() || '?'}
                    </Text>
                  </View>
                  <Text style={[styles.userName, { color: colors.text }]}>
                    {item.display_name}
                  </Text>
                </View>
                {selectedUsers.includes(item.id) && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                No other users found
              </Text>
            }
          />

          {/* Share Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSaveAndShare}
            disabled={loading}
            style={{ marginHorizontal: 16, marginTop: 20, marginBottom: 40 }}
          >
            <LinearGradient
              colors={colors.gradientPrimary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="send" size={20} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={styles.btnText}>
                    Share with {selectedUsers.length} {selectedUsers.length === 1 ? 'Friend' : 'Friends'}
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 50,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
  },
  smallInput: {
    flex: 1,
    marginRight: 12,
  },
  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hint: {
    fontSize: 12,
    flex: 1,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
  },
  infoText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
  },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
  },
  questionCard: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  questionNum: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  questionText: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
  },
  optionsPreview: {
    gap: 8,
  },
  optionPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  optionText: {
    flex: 1,
    fontSize: 13,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 2,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
  userName: {
    fontSize: 16,
    fontWeight: '500',
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 14,
    marginTop: 20,
  },
});
