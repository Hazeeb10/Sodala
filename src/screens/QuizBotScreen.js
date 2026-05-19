import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Dimensions, Alert,
  TextInput, Modal, ScrollView
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../lib/supabase';
import { generateQuizFromTopic } from '../lib/gemini';

const { width } = Dimensions.get('window');
const BOT_NAME = '🤖 Sodala Quiz';
const BOT_AVATAR = '🤖';

// ─── Message types sent by the bot ───────────────────────────────────────────
const MSG_TYPE = {
  WELCOME: 'welcome',
  QUESTION: 'question',
  CORRECT: 'correct',
  WRONG: 'wrong',
  RESULT: 'result',
  BOT_TEXT: 'bot_text',
  USER: 'user',
};

export default function QuizBotScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useUser();
  const flatRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [session, setSession] = useState(null); // { index, score, total }
  const [loading, setLoading] = useState(true);
  const [answered, setAnswered] = useState(false);
  const [activeTest, setActiveTest] = useState(null);
  const [wrongCount, setWrongCount] = useState(0);

  // ─── AI Quiz States ───────────────────────────────────────────────────────
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiQuestions, setAiQuestions] = useState('5');
  const [aiLoading, setAiLoading] = useState(false);
  const [generatedQuiz, setGeneratedQuiz] = useState(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [showShareModal, setShowShareModal] = useState(false);

  // ─── Load active test from Supabase ───────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      // Get the active test
      const { data: tests } = await supabase
        .from('quiz_tests')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      const activeTest = tests?.[0] || null;

      if (activeTest) {
        // Fetch questions for this test
        let query = supabase
          .from('quiz_questions')
          .select('*')
          .eq('test_id', activeTest.id)
          .eq('is_active', true);

        const { data: qs } = await query;

        // Apply random count if set
        let finalQs = qs || [];
        if (activeTest.random_count > 0 && finalQs.length > activeTest.random_count) {
          finalQs = finalQs.sort(() => Math.random() - 0.5).slice(0, activeTest.random_count);
        }
        setQuestions(finalQs);
        setActiveTest(activeTest);

        addBotMsg(
          `👋 Welcome, *${user?.display_name || 'Student'}*!\n\n📋 **${activeTest.test_name}** is live!\n⏱ ${activeTest.timer_per_question}s per question | ${finalQs.length} questions\n✅ Correct: +${activeTest.marks_correct} | ❌ Wrong: ${activeTest.marks_wrong}\n\nTap **Start Quiz** when you are ready!`,
          MSG_TYPE.WELCOME
        );
      } else {
        addBotMsg(
          `👋 Welcome, *${user?.display_name || 'Student'}*!\n\n⚠️ No active quiz right now.\nPlease wait for your teacher to activate a test!`,
          MSG_TYPE.WELCOME
        );
      }
      setLoading(false);
    };
    load();
  }, []);

  // ─── Subscribe to new questions published by teacher ──────────────────────
  useEffect(() => {
    const channel = supabase
      .channel('quiz-questions-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'quiz_questions' }, payload => {
        setQuestions(prev => [...prev, payload.new]);
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, []);

  // ─── Fetch all users for sharing ──────────────────────────────────────────
  useEffect(() => {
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

  // ─── Helper: add bot message ───────────────────────────────────────────────
  const addBotMsg = (text, type = MSG_TYPE.BOT_TEXT, extras = {}) => {
    setMessages(prev => [
      ...prev,
      { id: Date.now() + Math.random(), sender: 'bot', text, type, ...extras, ts: new Date() }
    ]);
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 150);
  };

  const addUserMsg = (text) => {
    setMessages(prev => [
      ...prev,
      { id: Date.now() + Math.random(), sender: 'user', text, type: MSG_TYPE.USER, ts: new Date() }
    ]);
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 150);
  };

  // ─── Start quiz ────────────────────────────────────────────────────────────
  const startQuiz = () => {
    if (questions.length === 0) {
      addBotMsg('⚠️ No questions available yet. Please ask your teacher to add some!');
      return;
    }
    const newSession = { index: 0, score: 0, total: questions.length };
    setSession(newSession);
    setAnswered(false);
    addUserMsg('Start Quiz 🚀');
    setTimeout(() => sendQuestion(0, questions), 400);
  };

  // ─── Send a question ───────────────────────────────────────────────────────
  const sendQuestion = (idx, qs) => {
    const q = qs[idx];
    if (!q) return;
    const opts = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
    addBotMsg(
      `📋 *Question ${idx + 1} of ${qs.length}*\n\n${q.question}`,
      MSG_TYPE.QUESTION,
      { question: q.question, options: opts, correct_index: q.correct_index, qIndex: idx }
    );
    setAnswered(false);
  };

  // ─── Handle option tap ─────────────────────────────────────────────────────
  const handleAnswer = (msgId, optionIndex, correctIndex, qIndex) => {
    if (answered) return;
    setAnswered(true);
    const opts = messages.find(m => m.id === msgId)?.options || [];
    const chosen = opts[optionIndex];
    const isCorrect = optionIndex === correctIndex;

    // Mark the question message as answered
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, chosenIndex: optionIndex, revealed: true } : m));

    addUserMsg(chosen);

    setTimeout(() => {
      setSession(prev => {
        const newScore = prev.score + (isCorrect ? 1 : 0);
        const nextIndex = qIndex + 1;

        if (isCorrect) {
          addBotMsg('✅ *Correct!* Well done 🎉', MSG_TYPE.CORRECT);
        } else {
          addBotMsg(`❌ *Wrong!*\nCorrect answer: **${opts[correctIndex]}**`, MSG_TYPE.WRONG);
        }

        setTimeout(() => {
          if (nextIndex < questions.length) {
            setTimeout(() => sendQuestion(nextIndex, questions), 300);
          } else {
            // Quiz complete
            setTimeout(() => showResult(newScore, prev.total), 400);
          }
        }, 900);

        return { ...prev, score: newScore, index: nextIndex };
      });
    }, 300);
  };

  // ─── Show final result ─────────────────────────────────────────────────────
  const showResult = async (score, total) => {
    const correctCount = score;
    const wrongCount = total - score;
    const pct = ((score / total) * 100).toFixed(1);
    let emoji = pct >= 80 ? '🏆' : pct >= 50 ? '👍' : '📚';
    let grade = pct >= 80 ? 'Excellent!' : pct >= 50 ? 'Good Job!' : 'Keep Practicing!';

    addBotMsg(
      `${emoji} *Quiz Complete!*\n\nStudent: *${user?.display_name || 'Student'}*\nScore: *${score}/${total}*\nCorrect: ✅ ${correctCount}  |  Wrong: ❌ ${wrongCount}\nPercentage: *${pct}%*\n\n${grade}`,
      MSG_TYPE.RESULT,
      { score, total, pct }
    );

    // Save score to Supabase
    try {
      await supabase.from('quiz_scores').insert({
        test_id: activeTest?.id || null,
        user_id: user.id,
        score: parseFloat(score) * parseFloat(activeTest?.marks_correct || 1),
        total_questions: total,
        correct: correctCount,
        wrong: wrongCount,
        percentage: parseFloat(pct)
      });
    } catch (e) { console.error('Score save error:', e); }
  };

  // ─── Create AI Quiz ─────────────────────────────────────────────────────────
  const handleCreateAIQuiz = async () => {
    const num = parseInt(aiQuestions) || 5;
    
    if (!aiTopic.trim()) {
      Alert.alert('Error', 'Please enter a topic');
      return;
    }

    if (num < 1 || num > 20) {
      Alert.alert('Error', 'Questions must be between 1 and 20');
      return;
    }

    setAiLoading(true);
    try {
      const questions = await generateQuizFromTopic(aiTopic, num);
      if (questions.length === 0) {
        Alert.alert('Error', 'Failed to generate quiz questions');
        setAiLoading(false);
        return;
      }
      setGeneratedQuiz(questions);
      setQuizTitle(`${aiTopic} Quiz`);
      setShowCreateModal(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to generate quiz');
    } finally {
      setAiLoading(false);
    }
  };

  // ─── Save and Share Quiz ────────────────────────────────────────────────────
  const handleSaveAndShare = async () => {
    if (!user || !quizTitle.trim() || !generatedQuiz) {
      Alert.alert('Error', 'Please enter a quiz title');
      return;
    }

    setAiLoading(true);
    try {
      // 1. Save quiz to ai_quizzes table
      const { data: quizData, error: quizError } = await supabase
        .from('ai_quizzes')
        .insert({
          creator_id: user.id,
          title: quizTitle,
          topic: aiTopic,
          questions: generatedQuiz,
          is_shared: selectedUsers.length > 0,
        })
        .select();

      if (quizError || !quizData) throw quizError || new Error('Failed to save quiz');

      const quizId = quizData[0].id;

      // 2. Send quiz as message to each selected user's chat
      if (selectedUsers.length > 0) {
        for (const recipientId of selectedUsers) {
          // Get or create conversation with user
          const { data: existingConv } = await supabase
            .from('conversations')
            .select('id')
            .or(`and(participant1_id.eq.${user.id},participant2_id.eq.${recipientId}),and(participant1_id.eq.${recipientId},participant2_id.eq.${user.id})`)
            .limit(1);

          let conversationId;

          if (existingConv && existingConv.length > 0) {
            conversationId = existingConv[0].id;
          } else {
            // Create new conversation
            const { data: newConv, error: convError } = await supabase
              .from('conversations')
              .insert({
                participant1_id: user.id,
                participant2_id: recipientId,
                is_group: false,
              })
              .select();

            if (convError || !newConv) throw convError || new Error('Failed to create conversation');
            conversationId = newConv[0].id;
          }

          // Send quiz as a message
          const { error: msgError } = await supabase
            .from('messages')
            .insert({
              conversation_id: conversationId,
              sender_id: user.id,
              sender_name: user.display_name || user.phone,
              content: JSON.stringify({
                title: quizTitle,
                topic: aiTopic,
                questions: generatedQuiz,
                quiz_id: quizId,
              }),
              type: 'quiz',
              status: 'sent',
            });

          if (msgError) throw msgError;
        }

        // 3. Save shares info for tracking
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

      Alert.alert(
        'Success',
        `Quiz "${quizTitle}" sent to ${selectedUsers.length} friend(s) in chat! 🎉`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );

      // Reset form
      setGeneratedQuiz(null);
      setAiTopic('');
      setAiQuestions('5');
      setQuizTitle('');
      setSelectedUsers([]);
      setShowShareModal(false);
    } catch (e) {
      console.error('Save and share error:', e);
      Alert.alert('Error', e.message || 'Failed to send quiz');
    } finally {
      setAiLoading(false);
    }
  };

  // ─── Toggle user selection ──────────────────────────────────────────────────
  const toggleUserSelection = (userId) => {
    setSelectedUsers(prev =>
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  // ─── Render a single message ───────────────────────────────────────────────
  const renderMessage = ({ item }) => {
    const isUser = item.sender === 'user';

    if (item.type === MSG_TYPE.QUESTION) {
      const opts = typeof item.options === 'string' ? JSON.parse(item.options) : (item.options || []);
      return (
        <View style={styles.botRow}>
          <View style={styles.botAvatar}><Text style={styles.botAvatarText}>🤖</Text></View>
          <View style={[styles.questionCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.questionText, { color: colors.text }]}>{item.text}</Text>
            <View style={styles.optionsWrap}>
              {opts.map((opt, i) => {
                let bg = colors.background;
                let border = colors.divider;
                let textCol = colors.text;
                let icon = null;
                if (item.revealed) {
                  if (i === item.correct_index) { bg = '#d1fae5'; border = '#10b981'; textCol = '#065f46'; icon = '✅'; }
                  else if (i === item.chosenIndex) { bg = '#fee2e2'; border = '#ef4444'; textCol = '#991b1b'; icon = '❌'; }
                }
                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => !item.revealed && handleAnswer(item.id, i, item.correct_index, item.qIndex)}
                    activeOpacity={item.revealed ? 1 : 0.7}
                    style={[styles.optionBtn, { backgroundColor: bg, borderColor: border }]}
                  >
                    <Text style={[styles.optionLabel, { color: textCol }]}>{['A','B','C','D'][i]}</Text>
                    <Text style={[styles.optionText, { color: textCol }]}>{opt}</Text>
                    {icon && <Text style={styles.optionIcon}>{icon}</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[styles.ts, { color: colors.textTertiary }]}>{formatTime(item.ts)}</Text>
          </View>
        </View>
      );
    }

    if (item.type === MSG_TYPE.WELCOME) {
      return (
        <View style={styles.botRow}>
          <View style={styles.botAvatar}><Text style={styles.botAvatarText}>🤖</Text></View>
          <View style={[styles.welcomeCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.bubbleText, { color: colors.text }]}>{item.text}</Text>
            {!session && (
              <TouchableOpacity onPress={startQuiz} style={styles.startBtn}>
                <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.startBtnGrad} start={{x:0,y:0}} end={{x:1,y:0}}>
                  <Text style={styles.startBtnText}>🚀 Start Quiz</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
            <Text style={[styles.ts, { color: colors.textTertiary }]}>{formatTime(item.ts)}</Text>
          </View>
        </View>
      );
    }

    if (item.type === MSG_TYPE.RESULT) {
      return (
        <View style={styles.botRow}>
          <View style={styles.botAvatar}><Text style={styles.botAvatarText}>🤖</Text></View>
          <View style={[styles.resultCard, { backgroundColor: colors.surface }]}>
            <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.resultHeader} start={{x:0,y:0}} end={{x:1,y:1}}>
              <Text style={styles.resultScore}>{item.score}/{item.total}</Text>
              <Text style={styles.resultPct}>{item.pct}%</Text>
            </LinearGradient>
            <Text style={[styles.bubbleText, { color: colors.text, marginTop: 12 }]}>{item.text}</Text>
            <TouchableOpacity onPress={startQuiz} style={{ marginTop: 12 }}>
              <LinearGradient colors={['#10b981','#059669']} style={styles.startBtnGrad} start={{x:0,y:0}} end={{x:1,y:0}}>
                <Text style={styles.startBtnText}>🔁 Play Again</Text>
              </LinearGradient>
            </TouchableOpacity>
            <Text style={[styles.ts, { color: colors.textTertiary }]}>{formatTime(item.ts)}</Text>
          </View>
        </View>
      );
    }

    // Bot text / correct / wrong
    if (!isUser) {
      const accent = item.type === MSG_TYPE.CORRECT ? '#10b981' : item.type === MSG_TYPE.WRONG ? '#ef4444' : null;
      return (
        <View style={styles.botRow}>
          <View style={styles.botAvatar}><Text style={styles.botAvatarText}>🤖</Text></View>
          <View style={[styles.botBubble, { backgroundColor: colors.surface, borderLeftWidth: accent ? 3 : 0, borderLeftColor: accent || 'transparent' }]}>
            <Text style={[styles.bubbleText, { color: colors.text }]}>{item.text}</Text>
            <Text style={[styles.ts, { color: colors.textTertiary }]}>{formatTime(item.ts)}</Text>
          </View>
        </View>
      );
    }

    // User message
    return (
      <View style={styles.userRow}>
        <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.userBubble} start={{x:0,y:0}} end={{x:1,y:1}}>
          <Text style={styles.userText}>{item.text}</Text>
          <Text style={styles.userTs}>{formatTime(item.ts)}</Text>
        </LinearGradient>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color="#6c63ff" />
        <Text style={{ marginTop: 12, color: colors.textTertiary }}>Loading quiz...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Header */}
      <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.header} start={{x:0,y:0}} end={{x:1,y:0}}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.headerAvatar}><Text style={{ fontSize: 20 }}>🤖</Text></View>
          <View>
            <Text style={styles.headerName}>Sodala Quiz</Text>
            <Text style={styles.headerSub}>
              {session ? `Question ${Math.min(session.index + 1, session.total)} / ${session.total}` : `${questions.length} questions ready`}
            </Text>
          </View>
        </View>
        
        {/* AI Quiz Buttons */}
        <TouchableOpacity 
          onPress={() => setShowCreateModal(true)}
          style={[styles.headerBtn, { marginRight: 8 }]}
        >
          <Ionicons name="sparkles" size={20} color="#fff" />
        </TouchableOpacity>
        
        {generatedQuiz && (
          <TouchableOpacity 
            onPress={() => setShowShareModal(true)}
            style={styles.headerBtn}
          >
            <Ionicons name="send" size={20} color="#fff" />
          </TouchableOpacity>
        )}
        
        {session && (
          <View style={styles.scorePill}>
            <Text style={styles.scorePillText}>{session.score} pts</Text>
          </View>
        )}
      </LinearGradient>

      {/* Messages */}
      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={item => String(item.id)}
        renderItem={renderMessage}
        contentContainerStyle={styles.msgList}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
      />

      {/* Bottom hint */}
      {!session && messages.length > 0 && (
        <View style={[styles.bottomHint, { backgroundColor: colors.surface }]}>
          <TouchableOpacity onPress={startQuiz} style={styles.hintBtn}>
            <LinearGradient colors={['#6c63ff','#4f46e5']} style={styles.hintBtnGrad} start={{x:0,y:0}} end={{x:1,y:0}}>
              <Ionicons name="play-circle" size={20} color="#fff" />
              <Text style={styles.hintBtnText}>Start Quiz</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* ─── Create AI Quiz Modal ─── */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowCreateModal(false)}
      >
        <LinearGradient colors={['#6c63ff','#4f46e5']} style={{ flex: 0, height: 80, paddingTop: Platform.OS === 'ios' ? 50 : 40, justifyContent: 'center', paddingHorizontal: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity onPress={() => setShowCreateModal(false)}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Create Quiz with AI</Text>
            <View style={{ width: 28 }} />
          </View>
        </LinearGradient>

        <ScrollView style={{ flex: 1, backgroundColor: colors.background, padding: 16 }}>
          <View style={{ marginBottom: 20 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 8 }}>Topic</Text>
            <TextInput
              style={[styles.aiInput, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="e.g., Biology, JavaScript, History"
              placeholderTextColor={colors.textTertiary}
              value={aiTopic}
              onChangeText={setAiTopic}
            />
          </View>

          <View style={{ marginBottom: 24 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 8 }}>Number of Questions (1-20)</Text>
            <TextInput
              style={[styles.aiInput, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="5"
              placeholderTextColor={colors.textTertiary}
              keyboardType="number-pad"
              value={aiQuestions}
              onChangeText={setAiQuestions}
              maxLength={2}
            />
          </View>

          <TouchableOpacity
            onPress={handleCreateAIQuiz}
            disabled={aiLoading || !aiTopic.trim()}
            style={{ marginBottom: 20 }}
          >
            <LinearGradient
              colors={aiLoading ? ['#ccc', '#999'] : ['#6c63ff','#4f46e5']}
              style={styles.aiBtn}
              start={{x:0,y:0}} end={{x:1,y:0}}
            >
              {aiLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Generate Quiz</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </Modal>

      {/* ─── Preview & Share Quiz Modal ─── */}
      <Modal
        visible={showShareModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowShareModal(false)}
      >
        <LinearGradient colors={['#6c63ff','#4f46e5']} style={{ flex: 0, height: 80, paddingTop: Platform.OS === 'ios' ? 50 : 40, justifyContent: 'center', paddingHorizontal: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity onPress={() => { setShowShareModal(false); setGeneratedQuiz(null); }}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Share Quiz</Text>
            <View style={{ width: 28 }} />
          </View>
        </LinearGradient>

        <ScrollView style={{ flex: 1, backgroundColor: colors.background, padding: 16 }}>
          {/* Quiz Title */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 8 }}>Quiz Title</Text>
            <TextInput
              style={[styles.aiInput, { backgroundColor: colors.surface, color: colors.text }]}
              placeholder="Enter quiz title..."
              placeholderTextColor={colors.textTertiary}
              value={quizTitle}
              onChangeText={setQuizTitle}
            />
          </View>

          {/* Preview Questions */}
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 12 }}>Questions Preview</Text>
          {generatedQuiz && generatedQuiz.map((q, idx) => (
            <View key={idx} style={[styles.previewCard, { backgroundColor: colors.surface }]}>
              <Text style={{ color: colors.primary, fontWeight: '700', marginBottom: 8 }}>Q{idx + 1}</Text>
              <Text style={{ color: colors.text, fontWeight: '600', marginBottom: 10 }}>{q.question}</Text>
              {q.options && q.options.map((opt, i) => (
                <Text key={i} style={{ color: colors.textTertiary, fontSize: 12, marginBottom: 4, marginLeft: 8 }}>
                  {i === q.correct_index ? '✅' : '○'} {opt}
                </Text>
              ))}
            </View>
          ))}

          {/* Select Friends */}
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 12, marginTop: 20 }}>
            Share with Friends ({selectedUsers.length})
          </Text>
          
          {allUsers.length > 0 ? (
            allUsers.map(u => (
              <TouchableOpacity
                key={u.id}
                onPress={() => toggleUserSelection(u.id)}
                style={[
                  styles.userSelectItem,
                  {
                    backgroundColor: selectedUsers.includes(u.id)
                      ? '#6c63ff40'
                      : colors.surface,
                    borderColor: selectedUsers.includes(u.id) ? '#6c63ff' : colors.border,
                  }
                ]}
              >
                <Text style={{ color: colors.text, flex: 1 }}>{u.display_name}</Text>
                {selectedUsers.includes(u.id) && <Ionicons name="checkmark-circle" size={24} color="#6c63ff" />}
              </TouchableOpacity>
            ))
          ) : (
            <Text style={{ color: colors.textTertiary, textAlign: 'center', marginVertical: 20 }}>No other users found</Text>
          )}

          {/* Save & Share Button */}
          <TouchableOpacity
            onPress={handleSaveAndShare}
            disabled={aiLoading || !quizTitle.trim()}
            style={{ marginTop: 20, marginBottom: 30 }}
          >
            <LinearGradient
              colors={aiLoading ? ['#ccc', '#999'] : ['#10b981','#059669']}
              style={styles.aiBtn}
              start={{x:0,y:0}} end={{x:1,y:0}}
            >
              {aiLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="send" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>
                    Send Quiz ({selectedUsers.length})
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function formatTime(ts) {
  if (!ts) return '';
  const d = ts instanceof Date ? ts : new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: Platform.OS === 'ios' ? 50 : 40, paddingBottom: 14, paddingHorizontal: 12 },
  backBtn: { padding: 6, marginRight: 4 },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerName: { color: '#fff', fontSize: 16, fontWeight: '700' },
  headerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  scorePill: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  scorePillText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  msgList: { padding: 14, paddingBottom: 20 },

  botRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 10, maxWidth: '88%' },
  botAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#ede9fe', justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  botAvatarText: { fontSize: 16 },

  botBubble: { borderRadius: 16, borderTopLeftRadius: 4, padding: 12, maxWidth: width * 0.72, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  bubbleText: { fontSize: 14, lineHeight: 21 },
  ts: { fontSize: 10, marginTop: 4 },

  welcomeCard: { borderRadius: 16, borderTopLeftRadius: 4, padding: 14, maxWidth: width * 0.78, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },

  questionCard: { borderRadius: 16, borderTopLeftRadius: 4, padding: 14, maxWidth: width * 0.82, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  questionText: { fontSize: 14, fontWeight: '600', lineHeight: 21, marginBottom: 12 },
  optionsWrap: { gap: 8 },
  optionBtn: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1.5, gap: 8 },
  optionLabel: { fontSize: 13, fontWeight: '800', width: 20 },
  optionText: { fontSize: 13, flex: 1, fontWeight: '500' },
  optionIcon: { fontSize: 14 },

  resultCard: { borderRadius: 16, borderTopLeftRadius: 4, overflow: 'hidden', maxWidth: width * 0.78 },
  resultHeader: { padding: 20, alignItems: 'center' },
  resultScore: { color: '#fff', fontSize: 40, fontWeight: '800' },
  resultPct: { color: 'rgba(255,255,255,0.8)', fontSize: 18, fontWeight: '600' },

  startBtn: { marginTop: 14 },
  startBtnGrad: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  startBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  userRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 10 },
  userBubble: { borderRadius: 16, borderBottomRightRadius: 4, padding: 12, maxWidth: width * 0.68 },
  userText: { color: '#fff', fontSize: 14, lineHeight: 21 },
  userTs: { color: 'rgba(255,255,255,0.6)', fontSize: 10, marginTop: 4, textAlign: 'right' },

  bottomHint: { padding: 12, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.06)' },
  hintBtn: {},
  hintBtnGrad: { borderRadius: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  hintBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // ─── AI Quiz Styles ───
  headerBtn: { padding: 8, marginLeft: 4 },
  aiInput: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
  aiBtn: { borderRadius: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  previewCard: { borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
  userSelectItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10, marginBottom: 8, borderWidth: 2 },
});
