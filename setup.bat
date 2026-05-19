@echo off
REM Sodala AI Quick Setup Script for Windows

echo 🚀 Sodala AI - Setup Script
echo ======================================
echo.

REM Step 1: Install dependencies
echo 📦 Installing dependencies...
call npm install

if %ERRORLEVEL% NEQ 0 (
    echo ❌ Failed to install dependencies
    exit /b 1
)

echo ✅ Dependencies installed!
echo.

REM Step 2: Guide user to add API key
echo 🔑 Next: Add Your Groq API Key
echo ======================================
echo.
echo 1. Go to: https://console.groq.com
echo 2. Sign up (free, no credit card needed)
echo 3. Get your API Key from the API Keys section
echo 4. Open: src/lib/gemini.js
echo 5. Replace 'YOUR_GROQ_API_KEY' with your actual key
echo.
echo Once you've added your key, run:
echo   npm start
echo.
