# 🚀 Sodala AI Setup Guide

## Quick Start: Get Your AI Working

### Step 1: Get Your Groq API Key (FREE)
1. Go to **https://console.groq.com**
2. Sign up for a free account (no credit card needed)
3. Click on **API Keys** in the left sidebar
4. Click **Create API Key**
5. Copy the generated key

### Step 2: Add the API Key to Your Project
Edit the file: `src/lib/gemini.js`

**Find this line (line 2):**
```javascript
const GROQ_API_KEY = 'YOUR_GROQ_API_KEY';
```

**Replace it with your actual key:**
```javascript
const GROQ_API_KEY = 'gsk_your_actual_key_here';
```

### Step 3: Install Dependencies
Run in terminal:
```bash
npm install
```

### Step 4: Start the App
```bash
npm start
```

Then:
- **Android**: Press `a`
- **iOS**: Press `i`
- **Web**: Press `w`

### Step 5: Test the AI
Navigate to the **AI Assistant** screen and send a message!

---

## About This AI

- **Model**: Llama 3.3 70B (via Groq)
- **Speed**: Super fast! ⚡
- **Cost**: FREE (30 requests/minute)
- **No Credit Card**: Required during sign-up

## Troubleshooting

### "AI key not set" error
→ You haven't added your API key yet. Follow Step 2 above.

### "Too many requests" error
→ You've exceeded the 30 req/min limit. Wait a moment and try again.

### API request fails
→ Check your internet connection and that your Groq API key is valid at console.groq.com

---

**Questions?** Check the official Groq docs: https://console.groq.com/docs
