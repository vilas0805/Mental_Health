require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || "https://qcccamnleybjklrzoyqr.supabase.co";
// Removing spaces from the typed key
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "sb_publishable_qj2N0J_W-9vnKwec4TiJhw_VUQIJDdD").replace(/\s/g, '');

let supabase = null;
if (SUPABASE_URL && SUPABASE_KEY) {
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Serve public config variables (Safe because anon key is designed for frontend)
app.get('/api/config', (req, res) => {
    res.json({
        supabaseUrl: process.env.SUPABASE_URL || "https://qcccamnleybjklrzoyqr.supabase.co",
        supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "sb_publishable_qj2N0J_W - 9vnKwec4TiJhw_VUQIJDdD"
    });
});

// Set up Google Gen AI if an API key is provided
let genAI = null;
let model = null;
if (process.env.GEMINI_API_KEY) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
}

const SYSTEM_PROMPT = `You are a warm, non-medical AI companion for a mental wellness check-in app.
A user will share their daily emotional state (mood on a scale of 1-5, stress on a scale of 1-5, and some short thoughts).
Your task is to provide:
1. An empathetic, validating acknowledgment of how they're feeling.
2. A simple coping suggestion, motivational prompt, or wellness tip.

Guidelines:
- Keep the response relatively brief (2-4 short paragraphs), warm, and supportive.
- DO NOT provide medical diagnoses, clinical advice, or treatment. 
- Focus only on emotional awareness and general well-being.
- Use a calming, friendly tone.
- If the user expresses extreme distress, gently suggest they seek professional help or reach out to a trusted loved one or a helpline.
- Format the response with HTML markup (like <p>, <strong>, <br>) so it renders nicely in a web interface. Keep the styling clean and simple.`;

app.post('/api/checkin', async (req, res) => {
    const { mood, stress, thoughts } = req.body;

    if (!mood || !stress) {
        return res.status(400).json({ error: 'Mood and stress are required.' });
    }

    const userInput = `User's Check-in:
- Mood: ${mood}/5 (1 is very low, 5 is very high)
- Stress: ${stress}/5 (1 is very low, 5 is very high)
- Thoughts: "${thoughts || 'No additional thoughts provided.'}"`;

    if (model) {
        try {
            const result = await model.generateContent({
                contents: [
                    { role: 'user', parts: [{ text: SYSTEM_PROMPT + "\n\n---\n\n" + userInput }] }
                ],
                generationConfig: {
                    temperature: 0.7,
                }
            });
            const responseText = result.response.text();
            res.json({ message: responseText });
        } catch (error) {
            console.error('Error generating AI response:', error);
            res.status(500).json({ error: 'Failed to generate response. Please try again later.' });
        }
    } else {
        // Fallback mock response if no API key is provided
        setTimeout(() => {
            let message = `<p>Thank you for checking in today.</p>`;

            if (mood < 3 || stress > 3) {
                message += `<p>I hear that things might be a bit heavy right now. It's completely okay to have days where your energy is low or stress is high. Be gentle with yourself.</p>
                <p><strong>Wellness Tip:</strong> Try taking 3 deep, slow breaths. Inhale for 4 seconds, hold for 4, and exhale for 6. Give yourself permission to rest if you need to.</p>`;
            } else {
                message += `<p>It sounds like you're holding up well today! Acknowledging your feelings is a great step in maintaining emotional balance.</p>
                <p><strong>Motivational Prompt:</strong> What is one small thing you can do today that will bring you a little bit of joy?</p>`;
            }

            message += `<br/><p><em>(Note: This is a simulated response. To see the AI prompt engineering in action, add a GEMINI_API_KEY to the .env file in the backend.)</em></p>`;

            res.json({ message });
        }, 1500);
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    if (!process.env.GEMINI_API_KEY) {
        console.log('WARNING: GEMINI_API_KEY is not set in .env. Using fallback simulated responses.');
    }
});
