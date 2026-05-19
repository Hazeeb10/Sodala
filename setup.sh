#!/bin/bash
# Sodala AI Quick Setup Script

echo "🚀 Sodala AI - Setup Script"
echo "======================================"
echo ""

# Step 1: Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed!"
echo ""

# Step 2: Guide user to add API key
echo "🔑 Next: Add Your Groq API Key"
echo "======================================"
echo ""
echo "1. Go to: https://console.groq.com"
echo "2. Sign up (free, no credit card needed)"
echo "3. Get your API Key from the API Keys section"
echo "4. Open: src/lib/gemini.js"
echo "5. Replace 'YOUR_GROQ_API_KEY' with your actual key"
echo ""
echo "Once you've added your key, run:"
echo "  npm start"
echo ""
