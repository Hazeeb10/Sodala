import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export default function QuizMessage({
  quiz,
  colors,
  isMine,
  onComplete,
}) {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [completed, setCompleted] = useState(false);

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return null;
  }

  const question = quiz.questions[currentQuestion];
  const progress = ((currentQuestion + 1) / quiz.questions.length) * 100;
  const selectedAnswer = answers[currentQuestion];

  const handleSelectAnswer = (index) => {
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = index;
    setAnswers(newAnswers);

    // Auto move to next
    if (currentQuestion < quiz.questions.length - 1) {
      setTimeout(() => setCurrentQuestion(currentQuestion + 1), 300);
    }
  };

  const handleSubmit = () => {
    let score = 0;
    quiz.questions.forEach((q, i) => {
      if (answers[i] === q.correct_index) {
        score++;
      }
    });
    setCompleted(true);
    if (onComplete) {
      onComplete({
        score,
        total: quiz.questions.length,
        percentage: ((score / quiz.questions.length) * 100).toFixed(1),
        answers,
      });
    }
  };

  // Show result
  if (completed) {
    const score = answers.filter((ans, i) => ans === quiz.questions[i].correct_index).length;
    const percentage = ((score / quiz.questions.length) * 100).toFixed(1);
    const isPassed = percentage >= 60;

    return (
      <LinearGradient
        colors={[
          isPassed ? colors.success + '20' : colors.warning + '20',
          isPassed ? colors.success + '10' : colors.warning + '10',
        ]}
        style={[styles.quizContainer, { borderColor: isPassed ? colors.success : colors.warning }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.resultHeader}>
          <Ionicons
            name={isPassed ? 'checkmark-circle' : 'close-circle'}
            size={32}
            color={isPassed ? colors.success : colors.warning}
          />
          <Text style={[styles.resultTitle, { color: isPassed ? colors.success : colors.warning }]}>
            {isPassed ? 'Great!' : 'Good Try!'}
          </Text>
        </View>

        <View style={[styles.scoreBox, { backgroundColor: colors.surface }]}>
          <Text style={[styles.scoreLabel, { color: colors.textTertiary }]}>Your Score</Text>
          <Text style={[styles.scoreValue, { color: colors.primary }]}>
            {score}/{quiz.questions.length}
          </Text>
          <Text style={[styles.percentText, { color: colors.textTertiary }]}>
            {percentage}%
          </Text>
        </View>

        <Text style={[styles.quizTitle, { color: colors.text }]}>
          {quiz.title}
        </Text>
      </LinearGradient>
    );
  }

  // Show quiz
  return (
    <LinearGradient
      colors={[colors.surface, colors.surfaceElevated]}
      style={[styles.quizContainer, { borderColor: colors.primary }]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      {/* Quiz Header */}
      <View style={styles.quizHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.quizTitle, { color: colors.text }]}>
            {quiz.title}
          </Text>
          <Text style={[styles.questionCounter, { color: colors.textTertiary }]}>
            Question {currentQuestion + 1}/{quiz.questions.length}
          </Text>
        </View>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={styles.iconBadge}
        >
          <Ionicons name="help-circle" size={18} color="#fff" />
        </LinearGradient>
      </View>

      {/* Progress Bar */}
      <View style={[styles.progressContainer, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={['#00D26A', '#00BCD4']}
          style={[styles.progressBar, { width: `${progress}%` }]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </View>

      {/* Question Text */}
      <Text style={[styles.questionText, { color: colors.text }]}>
        {question.question}
      </Text>

      {/* Options with Checkboxes */}
      <View style={styles.optionsContainer}>
        {question.options.map((option, index) => {
          const isSelected = selectedAnswer === index;
          const isCorrect = index === question.correct_index;

          return (
            <TouchableOpacity
              key={index}
              activeOpacity={0.7}
              onPress={() => handleSelectAnswer(index)}
              disabled={selectedAnswer !== undefined}
              style={[
                styles.optionItem,
                {
                  backgroundColor: isSelected
                    ? isCorrect
                      ? colors.success + '20'
                      : colors.danger + '20'
                    : colors.background,
                  borderColor: isSelected
                    ? isCorrect
                      ? colors.success
                      : colors.danger
                    : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: isSelected
                      ? isCorrect
                        ? colors.success
                        : colors.danger
                      : colors.textTertiary,
                    backgroundColor: isSelected
                      ? isCorrect
                        ? colors.success + '30'
                        : colors.danger + '30'
                      : 'transparent',
                  },
                ]}
              >
                {isSelected && (
                  <Ionicons
                    name={isCorrect ? 'checkmark' : 'close'}
                    size={14}
                    color={isCorrect ? colors.success : colors.danger}
                    style={{ fontWeight: '700' }}
                  />
                )}
              </View>

              <Text
                style={[
                  styles.optionText,
                  {
                    color: isSelected
                      ? isCorrect
                        ? colors.success
                        : colors.danger
                      : colors.text,
                    fontWeight: isSelected ? '700' : '500',
                  },
                ]}
              >
                {option}
              </Text>

              {isSelected && (
                <Ionicons
                  name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                  size={20}
                  color={isCorrect ? colors.success : colors.danger}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Feedback Message */}
      {selectedAnswer !== undefined && (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor:
                selectedAnswer === question.correct_index
                  ? colors.success + '10'
                  : colors.danger + '10',
              borderColor:
                selectedAnswer === question.correct_index
                  ? colors.success
                  : colors.danger,
            },
          ]}
        >
          <Ionicons
            name={
              selectedAnswer === question.correct_index
                ? 'checkmark-circle'
                : 'alert-circle'
            }
            size={18}
            color={
              selectedAnswer === question.correct_index
                ? colors.success
                : colors.danger
            }
          />
          <Text
            style={[
              styles.feedbackText,
              {
                color:
                  selectedAnswer === question.correct_index
                    ? colors.success
                    : colors.danger,
                marginLeft: 8,
              },
            ]}
          >
            {selectedAnswer === question.correct_index
              ? 'Correct! ✅'
              : `Wrong! Answer: ${String.fromCharCode(65 + question.correct_index)}`}
          </Text>
        </View>
      )}

      {/* Navigation Buttons */}
      {selectedAnswer !== undefined && (
        <View style={styles.buttonsContainer}>
          {currentQuestion > 0 && (
            <TouchableOpacity
              onPress={() => setCurrentQuestion(currentQuestion - 1)}
              style={[styles.navBtn, { borderColor: colors.primary }]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.primary} />
              <Text style={[styles.navBtnText, { color: colors.primary }]}>
                Previous
              </Text>
            </TouchableOpacity>
          )}

          {currentQuestion < quiz.questions.length - 1 ? (
            <TouchableOpacity
              onPress={() => setCurrentQuestion(currentQuestion + 1)}
              style={[styles.navBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.navBtnText, { color: '#fff' }]}>
                Next
              </Text>
              <Ionicons name="chevron-forward" size={20} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handleSubmit}
              style={[styles.navBtn, { backgroundColor: colors.success }]}
            >
              <Text style={[styles.navBtnText, { color: '#fff' }]}>
                Submit
              </Text>
              <Ionicons name="checkmark" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  quizContainer: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1.5,
    maxWidth: width * 0.85,
  },
  quizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  quizTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  questionCounter: {
    fontSize: 12,
    fontWeight: '500',
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  questionText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 14,
    lineHeight: 20,
  },
  optionsContainer: {
    gap: 10,
    marginBottom: 14,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '600',
  },
  buttonsContainer: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 4,
  },
  navBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  resultHeader: {
    alignItems: 'center',
    marginBottom: 14,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  scoreBox: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 24,
    fontWeight: '800',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
});
