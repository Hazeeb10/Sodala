import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');

export default function SharedQuizzesScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const [sharedQuizzes, setSharedQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [takingQuizId, setTakingQuizId] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [quizData, setQuizData] = useState(null);
  const [quizResult, setQuizResult] = useState(null);

  // Fetch shared quizzes
  useEffect(() => {
    fetchSharedQuizzes();
  }, [user]);

  const fetchSharedQuizzes = async () => {
    if (!user) return;
    try {
      setLoading(true);
      // Get quizzes shared with this user
      const { data: shares } = await supabase
        .from('quiz_shares')
        .select('quiz_id, sender_id, ai_quizzes!quiz_id(*)')
        .eq('recipient_id', user.id)
        .order('shared_at', { ascending: false });

      if (shares) {
        const quizzes = shares.map(share => ({
          ...share['ai_quizzes'],
          shared_by_id: share.sender_id,
          shared_at: share.shared_at,
        }));
        setSharedQuizzes(quizzes);
      }
    } catch (e) {
      console.error('Error fetching shared quizzes:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleStartQuiz = (quiz) => {
    setQuizData(quiz);
    setTakingQuizId(quiz.id);
    setCurrentQuestion(0);
    setAnswers([]);
    setQuizResult(null);
  };

  const handleAnswerQuestion = (selectedIndex) => {
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = selectedIndex;
    setAnswers(newAnswers);

    // Move to next question
    if (currentQuestion < quizData.questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      // Quiz complete - calculate score
      calculateScore(newAnswers);
    }
  };

  const calculateScore = async (finalAnswers) => {
    let score = 0;
    quizData.questions.forEach((q, i) => {
      if (finalAnswers[i] === q.correct_index) {
        score++;
      }
    });

    const percentage = (score / quizData.questions.length) * 100;
    setQuizResult({
      score,
      total: quizData.questions.length,
      percentage: percentage.toFixed(1),
    });

    // Save attempt to database
    if (user) {
      try {
        await supabase.from('quiz_attempts').insert({
          quiz_id: quizData.id,
          user_id: user.id,
          answers: finalAnswers,
          score,
          total_questions: quizData.questions.length,
          percentage,
        });
      } catch (e) {
        console.error('Error saving quiz attempt:', e);
      }
    }
  };

  // ─── Quiz Taking UI ───────────────────────────────────────────────────────
  if (takingQuizId && quizData && !quizResult) {
    const question = quizData.questions[currentQuestion];
    const progress = ((currentQuestion + 1) / quizData.questions.length) * 100;
    const selectedAnswer = answers[currentQuestion];

    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={colors.headerGradient}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <TouchableOpacity
            onPress={() => {
              Alert.alert('Quit Quiz?', 'Your progress will not be saved.', [
                { text: 'Cancel', onPress: () => {} },
                {
                  text: 'Quit',
                  onPress: () => {
                    setTakingQuizId(null);
                    setQuizData(null);
                  },
                },
              ]);
            }}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {quizData.title}
          </Text>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView style={styles.quizContent}>
          {/* Progress Bar */}
          <View style={styles.progressBarContainer}>
            <LinearGradient
              colors={['#00D26A', '#00BCD4']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.progressBar, { width: `${progress}%` }]}
            />
          </View>

          <View style={styles.quizHeaderRow}>
            <Text style={[styles.tracker, { color: colors.textTertiary }]}>
              Question {currentQuestion + 1}/{quizData.questions.length}
            </Text>
          </View>

          {/* Question */}
          <Text style={[styles.questionText, { color: colors.text }]}>
            {question.question}
          </Text>

          {/* Options */}
          <View style={styles.optionsContainer}>
            {question.options.map((option, index) => (
              <TouchableOpacity
                key={index}
                activeOpacity={0.7}
                onPress={() => handleAnswerQuestion(index)}
                disabled={selectedAnswer !== undefined}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor:
                      selectedAnswer === index
                        ? selectedAnswer === question.correct_index
                          ? colors.success + '30'
                          : colors.danger + '30'
                        : colors.surface,
                    borderColor:
                      selectedAnswer === index
                        ? selectedAnswer === question.correct_index
                          ? colors.success
                          : colors.danger
                        : colors.border,
                  },
                ]}
              >
                <View style={styles.optionContent}>
                  <Text
                    style={[
                      styles.optionLabel,
                      { color: colors.primary },
                    ]}
                  >
                    {String.fromCharCode(65 + index)}
                  </Text>
                  <Text style={[styles.optionText, { color: colors.text }]}>
                    {option}
                  </Text>
                </View>
                {selectedAnswer === index && (
                  <Ionicons
                    name={
                      selectedAnswer === question.correct_index
                        ? 'checkmark-circle'
                        : 'close-circle'
                    }
                    size={24}
                    color={
                      selectedAnswer === question.correct_index
                        ? colors.success
                        : colors.danger
                    }
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Feedback */}
          {selectedAnswer !== undefined && (
            <View
              style={[
                styles.feedbackCard,
                {
                  backgroundColor:
                    selectedAnswer === question.correct_index
                      ? colors.success + '20'
                      : colors.danger + '20',
                  borderColor:
                    selectedAnswer === question.correct_index
                      ? colors.success
                      : colors.danger,
                },
              ]}
            >
              <Text
                style={[
                  styles.feedbackText,
                  {
                    color:
                      selectedAnswer === question.correct_index
                        ? colors.success
                        : colors.danger,
                  },
                ]}
              >
                {selectedAnswer === question.correct_index
                  ? '✅ Correct!'
                  : `❌ Wrong! The correct answer is ${String.fromCharCode(65 + question.correct_index)}`}
              </Text>
            </View>
          )}

          {/* Next Button */}
          {selectedAnswer !== undefined && currentQuestion < quizData.questions.length - 1 && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setCurrentQuestion(currentQuestion + 1)}
              style={{ marginTop: 16, marginBottom: 40 }}
            >
              <LinearGradient
                colors={colors.gradientPrimary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>Next Question</Text>
                <Ionicons name="arrow-forward" size={20} color="#FFF" style={{ marginLeft: 8 }} />
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* Submit Button */}
          {selectedAnswer !== undefined && currentQuestion === quizData.questions.length - 1 && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleAnswerQuestion(selectedAnswer)}
              style={{ marginTop: 16, marginBottom: 40 }}
            >
              <LinearGradient
                colors={colors.gradientPrimary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>Submit Quiz</Text>
                <Ionicons name="checkmark" size={20} color="#FFF" style={{ marginLeft: 8 }} />
              </LinearGradient>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    );
  }

  // ─── Quiz Result UI ───────────────────────────────────────────────────────
  if (takingQuizId && quizData && quizResult) {
    const isPassed = quizResult.percentage >= 60;

    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={colors.headerGradient}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <TouchableOpacity
            onPress={() => {
              setTakingQuizId(null);
              setQuizData(null);
              setQuizResult(null);
              fetchSharedQuizzes();
            }}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Quiz Complete</Text>
          <View style={{ width: 40 }} />
        </LinearGradient>

        <ScrollView style={styles.resultContent}>
          {/* Result Badge */}
          <LinearGradient
            colors={isPassed ? ['#00D26A', '#00BCD4'] : ['#FF6B6B', '#FF8E72']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.resultBadge}
          >
            <Ionicons
              name={isPassed ? 'checkmark-circle' : 'close-circle'}
              size={64}
              color="#FFF"
            />
            <Text style={[styles.resultTitle, { color: '#FFF' }]}>
              {isPassed ? 'Excellent!' : 'Good Try!'}
            </Text>
          </LinearGradient>

          {/* Score Details */}
          <View style={[styles.scoreCard, { backgroundColor: colors.surface }]}>
            <View style={styles.scoreRow}>
              <Text style={[styles.scoreLabel, { color: colors.textTertiary }]}>
                Your Score
              </Text>
              <Text style={[styles.scoreValue, { color: colors.primary }]}>
                {quizResult.score}/{quizResult.total}
              </Text>
            </View>
            <View style={styles.scoreDivider} />
            <View style={styles.scoreRow}>
              <Text style={[styles.scoreLabel, { color: colors.textTertiary }]}>
                Percentage
              </Text>
              <Text style={[styles.scoreValue, { color: colors.primary }]}>
                {quizResult.percentage}%
              </Text>
            </View>
          </View>

          {/* Quiz Info */}
          <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.infoTitle, { color: colors.text }]}>
              {quizData.title}
            </Text>
            <Text style={[styles.infoSubtitle, { color: colors.textTertiary }]}>
              Topic: {quizData.topic}
            </Text>
            {quizData.description && (
              <Text style={[styles.infoDescription, { color: colors.text }]}>
                {quizData.description}
              </Text>
            )}
          </View>

          {/* Buttons */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              setTakingQuizId(null);
              setQuizData(null);
              setQuizResult(null);
              fetchSharedQuizzes();
            }}
            style={{ marginHorizontal: 16, marginBottom: 20 }}
          >
            <LinearGradient
              colors={colors.gradientPrimary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              <Text style={styles.btnText}>Back to Quizzes</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => handleStartQuiz(quizData)}
            style={{ marginHorizontal: 16, marginBottom: 40 }}
          >
            <LinearGradient
              colors={[colors.surface, colors.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.primaryBtn, { borderColor: colors.primary, borderWidth: 2 }]}
            >
              <Text style={[styles.btnText, { color: colors.primary }]}>Retake Quiz</Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ─── Shared Quizzes List ───────────────────────────────────────────────────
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
        <Text style={styles.headerTitle}>Shared Quizzes</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('AIQuizGenerator')}
          style={styles.createBtn}
        >
          <Ionicons name="add-circle" size={28} color="#FFF" />
        </TouchableOpacity>
      </LinearGradient>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={sharedQuizzes}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleStartQuiz(item)}
              style={{ marginHorizontal: 16, marginVertical: 8 }}
            >
              <LinearGradient
                colors={[colors.surface, colors.surfaceElevated]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.quizCard, { borderColor: colors.border }]}
              >
                <View style={styles.quizCardContent}>
                  <View>
                    <Text style={[styles.quizTitle, { color: colors.text }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.quizTopic, { color: colors.textTertiary }]}>
                      📚 {item.topic}
                    </Text>
                    <Text style={[styles.quizMeta, { color: colors.textTertiary }]}>
                      {item.questions.length} Questions
                    </Text>
                  </View>
                  <LinearGradient
                    colors={['#00D26A', '#00BCD4']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.quizIcon}
                  >
                    <Ionicons name="play" size={24} color="#FFF" />
                  </LinearGradient>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="documents-outline" size={64} color={colors.textTertiary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No Shared Quizzes
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textTertiary }]}>
                Quizzes shared with you will appear here
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.navigate('AIQuizGenerator')}
                style={{ marginTop: 24 }}
              >
                <LinearGradient
                  colors={colors.gradientPrimary}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.createQuizBtn}
                >
                  <Ionicons name="sparkles" size={20} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={styles.btnText}>Create a Quiz</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          }
          contentContainerStyle={sharedQuizzes.length === 0 ? { flex: 1 } : undefined}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    flex: 1,
    textAlign: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  progressBarContainer: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 24,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  quizHeaderRow: {
    marginBottom: 16,
  },
  tracker: {
    fontSize: 12,
    fontWeight: '600',
  },
  questionText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 24,
    lineHeight: 26,
  },
  optionsContainer: {
    gap: 12,
    marginBottom: 24,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginRight: 12,
  },
  optionText: {
    fontSize: 15,
    flex: 1,
  },
  feedbackCard: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    marginBottom: 24,
  },
  feedbackText: {
    fontSize: 14,
    fontWeight: '600',
  },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
  },
  btnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  resultContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  resultBadge: {
    alignItems: 'center',
    paddingVertical: 32,
    borderRadius: 16,
    marginBottom: 24,
  },
  resultTitle: {
    fontSize: 28,
    fontWeight: '700',
    marginTop: 12,
  },
  scoreCard: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 20,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  scoreValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  scoreDivider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
    marginVertical: 12,
  },
  infoCard: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  infoSubtitle: {
    fontSize: 13,
    marginBottom: 8,
  },
  infoDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  quizCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 8,
  },
  quizCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quizTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  quizTopic: {
    fontSize: 13,
    marginBottom: 4,
  },
  quizMeta: {
    fontSize: 12,
  },
  quizIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 16,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  createQuizBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
