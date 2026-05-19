import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Animated, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');

export default function QuizScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const [screen, setScreen] = useState('start'); // start, quiz, result
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [quizData, setQuizData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQuestions();
  }, []);

  const fetchQuestions = async () => {
    try {
      const { data, error } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: true });
        
      if (!error && data) {
        setQuizData(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const saveScore = async (finalScore) => {
    if (!user) return;
    try {
      await supabase.from('quiz_scores').insert({
        user_id: user.id,
        score: finalScore,
        total: quizData.length
      });
    } catch (e) {
      console.error("Failed to save score:", e);
    }
  };

  const currentQuestion = quizData[currentQuestionIndex];

  const handleStart = () => {
    if (quizData.length === 0) return;
    setCurrentQuestionIndex(0);
    setScore(0);
    setScreen('quiz');
    setIsAnswered(false);
    setSelectedOption(null);
  };

  const handleOptionSelect = (index) => {
    if (isAnswered) return;
    
    setSelectedOption(index);
    setIsAnswered(true);

    let newScore = score;
    if (index === currentQuestion.correct_index) {
      newScore = score + 1;
      setScore(newScore);
    }

    setTimeout(() => {
      if (currentQuestionIndex < quizData.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
        setIsAnswered(false);
        setSelectedOption(null);
      } else {
        saveScore(newScore);
        setScreen('result');
      }
    }, 1500);
  };

  const renderStartScreen = () => (
    <View style={styles.centerContainer}>
      <View style={[styles.glassCard, { backgroundColor: colors.surface }]}>
        <Ionicons name="rocket" size={64} color="#00D26A" style={styles.iconGlow} />
        <Text style={[styles.title, { color: colors.text }]}>Quiz Options</Text>
        <Text style={[styles.subtitle, { color: colors.textTertiary }]}>
          Test your knowledge and learn new topics
        </Text>
        
        {/* Daily Quiz */}
        <TouchableOpacity activeOpacity={0.8} onPress={handleStart} style={styles.btnWrapper}>
          <LinearGradient
            colors={['#00D26A', '#00BCD4']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.primaryBtn}
          >
            <Ionicons name="help-circle" size={20} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.btnText}>Daily Trivia</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Create AI Quiz */}
        <TouchableOpacity 
          activeOpacity={0.8} 
          onPress={() => navigation.navigate('AIQuizGenerator')} 
          style={styles.btnWrapper}
        >
          <LinearGradient
            colors={['#A78BFA', '#7C3AED']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.primaryBtn}
          >
            <Ionicons name="sparkles" size={20} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.btnText}>Create with AI</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Shared Quizzes */}
        <TouchableOpacity 
          activeOpacity={0.8} 
          onPress={() => navigation.navigate('SharedQuizzes')} 
          style={styles.btnWrapper}
        >
          <LinearGradient
            colors={['#FF6B9D', '#FF006E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.primaryBtn}
          >
            <Ionicons name="share-social" size={20} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.btnText}>Shared Quizzes</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderQuizScreen = () => {
    const progress = ((currentQuestionIndex) / quizData.length) * 100;

    return (
      <View style={styles.container}>
        <LinearGradient colors={[colors.header, colors.surface]} style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Sodala Quiz</Text>
        </LinearGradient>

        <View style={styles.quizContent}>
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
              Question {currentQuestionIndex + 1}/{quizData.length}
            </Text>
            <Text style={[styles.tracker, { color: colors.primary }]}>
              Score: {score}
            </Text>
          </View>

          <Text style={[styles.questionText, { color: colors.text }]}>
            {currentQuestion.question}
          </Text>

          <View style={styles.optionsContainer}>
            {currentQuestion.options.map((option, index) => {
              let bgColor = colors.surface;
              let borderColor = colors.divider;
              let textColor = colors.text;
              let iconName = null;

              if (isAnswered) {
                if (index === currentQuestion.correct_index) {
                  bgColor = 'rgba(0, 210, 106, 0.15)';
                  borderColor = '#00D26A';
                  textColor = '#00D26A';
                  iconName = 'checkmark-circle';
                } else if (index === selectedOption) {
                  bgColor = 'rgba(255, 59, 48, 0.15)';
                  borderColor = '#FF3B30';
                  textColor = '#FF3B30';
                  iconName = 'close-circle';
                }
              }

              return (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.7}
                  onPress={() => handleOptionSelect(index)}
                  style={[
                    styles.optionBtn,
                    { backgroundColor: bgColor, borderColor: borderColor }
                  ]}
                >
                  <Text style={[styles.optionText, { color: textColor }]}>{option}</Text>
                  {iconName && <Ionicons name={iconName} size={24} color={textColor} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  const renderResultScreen = () => {
    let message = "";
    if (score === quizData.length) message = "Perfect! You're a genius! 🌟";
    else if (score >= quizData.length / 2) message = "Great job! Keep learning! 👍";
    else message = "Nice try! Practice makes perfect. 📚";

    return (
      <View style={styles.centerContainer}>
        <View style={[styles.glassCard, { backgroundColor: colors.surface }]}>
          <Ionicons name="trophy" size={64} color="#FFD700" style={styles.iconGlow} />
          <Text style={[styles.title, { color: colors.text }]}>Quiz Complete!</Text>
          <Text style={[styles.subtitle, { color: colors.textTertiary }]}>You scored</Text>
          
          <Text style={styles.scoreDisplay}>{score}/{quizData.length}</Text>
          
          <Text style={[styles.resultMessage, { color: colors.textSecondary }]}>{message}</Text>
          
          <TouchableOpacity activeOpacity={0.8} onPress={handleStart} style={styles.btnWrapper}>
            <LinearGradient
              colors={['#00D26A', '#00BCD4']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              <Text style={styles.btnText}>Play Again</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {screen === 'start' && renderStartScreen()}
      {screen === 'quiz' && renderQuizScreen()}
      {screen === 'result' && renderResultScreen()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  glassCard: {
    width: width * 0.9,
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  iconGlow: {
    marginBottom: 20,
    shadowColor: '#00D26A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 22,
  },
  btnWrapper: {
    width: '100%',
  },
  primaryBtn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#00D26A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  quizContent: {
    flex: 1,
    padding: 20,
  },
  progressBarContainer: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    marginBottom: 20,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  quizHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  tracker: {
    fontSize: 14,
    fontWeight: '600',
  },
  questionText: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 30,
    lineHeight: 32,
  },
  optionsContainer: {
    gap: 12,
  },
  optionBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
  },
  scoreDisplay: {
    fontSize: 56,
    fontWeight: '800',
    color: '#00D26A',
    marginVertical: 10,
    textShadowColor: 'rgba(0, 210, 106, 0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  resultMessage: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 30,
    textAlign: 'center',
  }
});
