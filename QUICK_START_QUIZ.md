# ✅ AI Quiz Setup Checklist

## Step 1: Install Dependencies
- [ ] Open terminal in project folder
- [ ] Run: `npm install`
- [ ] Wait for completion

## Step 2: Database Setup
- [ ] Go to https://app.supabase.com
- [ ] Login to your Supabase project
- [ ] Go to **SQL Editor**
- [ ] Click **New Query**
- [ ] Copy entire content of `supabase/migrations/010_ai_quiz_sharing.sql`
- [ ] Paste into SQL editor
- [ ] Click **Run** ✓

## Step 3: Verify Files
- [ ] Check that these files exist:
  - `src/screens/AIQuizGeneratorScreen.js`
  - `src/screens/SharedQuizzesScreen.js`
  - `supabase/migrations/010_ai_quiz_sharing.sql`

## Step 4: Start App
- [ ] In terminal, run: `npm start`
- [ ] Press `a` for Android / `i` for iOS / `w` for web
- [ ] Wait for app to load

## Step 5: Test AI Quiz Generation
- [ ] Navigate to Quiz screen
- [ ] Tap **"Create with AI"** button
- [ ] Enter topic: `Python`
- [ ] Enter questions: `3`
- [ ] Wait for AI to generate (take 10-15 seconds)
- [ ] Preview the questions
- [ ] Click **"Save Quiz"** ✓

## Step 6: Test Sharing (Multiple Users)
- [ ] Create a quiz
- [ ] At sharing step, select a friend
- [ ] Tap **"Share with Friends"**
- [ ] Login as that friend
- [ ] Go to Quiz → **"Shared Quizzes"**
- [ ] See the quiz you shared ✓

## Step 7: Test Taking Quiz
- [ ] In Shared Quizzes, tap a quiz
- [ ] Answer all questions
- [ ] Submit and view results ✓

---

## 🎉 All Done!

Your Sodala AI Quiz System is ready!

**Quick Access:**
- **Daily Trivia**: Quiz → Start Quiz
- **Create Quiz**: Quiz → Create with AI
- **Shared Quizzes**: Quiz → Shared Quizzes

---

## 🆘 If Something Fails

### Quiz generation doesn't work
→ Check Groq API key in `src/lib/gemini.js`

### Shared quizzes don't appear
→ Run the database migration (Step 2)

### App crashes on quiz screens
→ Verify all new files are created
→ Run `npm install` again

### Other errors
→ Check browser console (web) or device logs (mobile)
→ Restart app and try again

---

**Questions? Check `AI_QUIZ_GUIDE.md` for detailed information!** 📚
