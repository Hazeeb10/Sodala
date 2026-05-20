// FREE AI powered by Groq (Llama 3.3 70B) — faster than Gemini, 30 req/min free
// Get your free API key at: https://console.groq.com  (no credit card needed)
const GROQ_API_KEY = process.env.GROQ_API_KEY || import.meta.env.VITE_GROQ_API_KEY;

const SYSTEM_PROMPT =
  'You are Sodala AI, a friendly and helpful assistant built into the Sodala chat app. ' +
  'You can help with anything — questions, advice, creative writing, coding, analysis, or just casual chat. ' +
  'Be warm, concise, and helpful.';

export async function sendToGemini(history, onStatus) {
  if (!GROQ_API_KEY || GROQ_API_KEY === 'YOUR_GROQ_API_KEY') {
    throw new Error(
      'AI key not set.\n\nGet a FREE key at console.groq.com → API Keys\nThen set the GROQ_API_KEY environment variable'
    );
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: m.content,
    })),
  ];

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.9,
      max_tokens: 1024,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err.error?.message || `Error ${res.status}`;
    if (res.status === 429) {
      throw new Error('Too many requests — please wait a moment and try again.');
    }
    throw new Error(msg);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || 'No response received.';
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 AI Quiz Generation - Generate quizzes from a topic
// ═══════════════════════════════════════════════════════════════════════════

const QUIZ_SYSTEM_PROMPT =
  'You are a quiz generator for the Sodala app. Generate educational quiz questions in valid JSON format only. ' +
  'Return ONLY a valid JSON object with this structure: { "questions": [ { "question": "...", "options": ["A", "B", "C", "D"], "correct_index": 0 }, ... ] } ' +
  'Do NOT include any text before or after the JSON. Each quiz should have engaging, clear questions with 4 distinct options.';

export async function generateQuizFromTopic(topic, numberOfQuestions = 5) {
  if (!GROQ_API_KEY || GROQ_API_KEY === 'YOUR_GROQ_API_KEY') {
    throw new Error('AI key not set. Please add your Groq API key.');
  }

  const prompt = `Generate ${numberOfQuestions} multiple-choice quiz questions about "${topic}". 
Make the questions educational, varied in difficulty, and interesting. 
Return ONLY valid JSON with no additional text.`;

  const messages = [
    { role: 'system', content: QUIZ_SYSTEM_PROMPT },
    { role: 'user', content: prompt },
  ];

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.7,
      max_tokens: 2048,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err.error?.message || `Error ${res.status}`;
    if (res.status === 429) {
      throw new Error('Too many requests — please wait and try again.');
    }
    throw new Error(msg);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || '{}';
  
  try {
    // Parse the JSON response
    const quizData = JSON.parse(content);
    return quizData.questions || [];
  } catch (e) {
    throw new Error('Failed to parse quiz questions. Please try again.');
  }
}
