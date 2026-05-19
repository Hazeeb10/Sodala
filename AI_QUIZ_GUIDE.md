# 🎯 Sodala AI Quiz System - Complete Setup Guide

## 🚀 What's New

Your Sodala app now has **three AI-powered quiz features**:

### 1. **Daily Trivia Challenge** 
- Pre-made quizzes stored in your database
- Test your knowledge daily
- Track your scores

### 2. **Create Quizzes with AI** ✨
- Give Sodala AI a topic (e.g., "Biology", "JavaScript", "World History")
- AI generates engaging multiple-choice questions automatically
- Preview questions before saving
- Share quizzes with friends

### 3. **Take Shared Quizzes** 👥
- See quizzes shared by friends
- Answer questions and get instant feedback
- Track your results
- Retake anytime

---

## 📋 Database Setup (IMPORTANT!)

**Run this SQL in your Supabase SQL Editor:**

1. Go to [supabase.com](https://supabase.com) → Your project
2. Click **SQL Editor** (left sidebar)
3. Click **New Query**
4. Copy and paste the entire contents of:
   ```
   supabase/migrations/010_ai_quiz_sharing.sql
   ```
5. Click **Run**

This creates the necessary tables for AI quizzes and sharing.

---

## 🎨 Features Explained

### **Create AI Quiz**
```
Quiz Screen → "Create with AI" Button
↓
Enter Topic (e.g., "Biology")
↓
Enter Number of Questions (1-20)
↓
AI Generates Questions
↓
Preview Questions
↓
Add Title & Description
↓
Share with Friends or Save
```

**Topics work best with:**
- Subject names: "Physics", "Chemistry", "History"
- Skills: "Python", "Web Design", "Cooking"
- General knowledge: "World Capitals", "Movies", "Sports"

### **Share Quizzes**
- Select friends from the list
- They'll be notified (in future update)
- They can access quizzes in "Shared Quizzes" tab
- Their answers are tracked and saved

### **Answer Quizzes**
```
Shared Quizzes Screen
↓
Tap a Quiz
↓
Answer each question
↓
Get instant feedback ✓✗
↓
See final score & percentage
↓
Option to retake
```

---

## 🔧 Technical Details

### New Components Created

**Screens:**
- `AIQuizGeneratorScreen.js` - Create quizzes with AI
- `SharedQuizzesScreen.js` - View and take shared quizzes

**API Integration:**
- Added `generateQuizFromTopic()` function in `gemini.js`
- Uses Groq's Llama 3.3 70B model
- Same free tier (30 requests/minute)

**Database Tables:**
- `ai_quizzes` - Stores generated quizzes
- `quiz_shares` - Tracks who shared with whom
- `quiz_attempts` - Stores user quiz results

### Navigation Updated
- `AppNavigator.js` updated with new routes
- `QuizScreen.js` updated with new options

---

## 🧪 Testing

### Test AI Quiz Generation:
1. Open app → Quiz screen
2. Tap "Create with AI"
3. Enter topic: **"Python Programming"**
4. Enter questions: **5**
5. Wait for AI to generate
6. Preview questions
7. Click "Save Quiz"

### Test Quiz Sharing:
1. Create a quiz (as above)
2. At "Sharing" step, select a friend
3. Tap "Share with Friends"
4. Switch to that friend's account
5. Go to Quiz → "Shared Quizzes"
6. Take the quiz

### Test Quiz Taking:
1. In "Shared Quizzes", tap a quiz
2. Answer all questions
3. View results with feedback

---

## ⚠️ Troubleshooting

### "Too many requests" error
- You've exceeded 30 requests/minute with Groq
- Wait 1 minute and retry

### "AI key not set" error
- Add your Groq API key in `src/lib/gemini.js`
- Get free key: https://console.groq.com

### Questions not generating
- Check topic spelling
- Try simpler topic names
- Ensure internet connection

### Quizzes not showing in "Shared Quizzes"
- Run the database migration (see above)
- Ensure both users are logged in
- Check that quiz was actually shared

### No feedback after answering
- Wait a moment for database to update
- Refresh the screen (pull to refresh)

---

## 🎯 Future Enhancements

Potential improvements (not yet implemented):
- [ ] Notifications when quizzes are shared
- [ ] Leaderboards and quiz statistics
- [ ] Quiz difficulty levels
- [ ] Time-based quizzes
- [ ] Image-based questions
- [ ] Quiz categories & filtering
- [ ] Quiz performance analytics

---

## 📚 API Rate Limits

**Groq API (Free Tier):**
- 30 requests per minute
- Each quiz generation = 1 request
- Typical usage: ✅ Safe
- Rapid testing: ❌ May hit limit

---

## 🎓 Example Quiz Topics

**STEM:**
- Physics
- Chemistry  
- Biology
- Mathematics
- Computer Science

**Languages:**
- English Grammar
- Spanish Vocabulary
- French Phrases

**Skills:**
- JavaScript
- React
- Python
- Web Design
- Data Science

**General Knowledge:**
- World Geography
- History
- Movies
- Sports
- Music

---

## 📞 Support

If something breaks:

1. Check internet connection
2. Verify Groq API key is set
3. Ensure database migrations are run
4. Restart the app

---

**Enjoy creating and sharing AI-generated quizzes! 🎉**
