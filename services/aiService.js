const { GoogleGenerativeAI } = require("@google/generative-ai");
const db = require('../database');
require('dotenv').config();

const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

// --- Mock Data Generators (Fallback) ---
const getMockExplanation = () => ({
    summary: "AI is taking a break (Quota Exceeded), but here is a standard plan: Balance is key!",
    tips: [
        "Start with the hardest subject while your brain is fresh.",
        "Take a 5-minute break every 25 minutes (Pomodoro).",
        "Stay hydrated and keep your phone away."
    ]
});

const getMockQuiz = (subject, difficulty) => [
    { question: `What is a key concept in ${subject}? (Mock)`, answer: "The fundamental principles." },
    { question: `Why is ${subject} important? (Mock)`, answer: "It helps understand the world." },
    { question: `Give an example of ${difficulty} problem in ${subject}. (Mock)`, answer: "Check your textbook for examples." }
];

const getMockConcept = (topic) => 
    `I can't reach the AI right now to explain "${topic}", but usually breaking it down into smaller parts helps! Imagine it like building with LEGO blocks.`;

const getMockMnemonic = (topic) => 
    `Mnemonic for ${topic}: (AI Offline) -> Try making a sentence with the first letters!`;
const getMockFlashcards = (topic) => ([
    { front: `${topic}: Key Idea (Mock)`, back: "Explain it in one clear line." },
    { front: `${topic}: Example (Mock)`, back: "Think of a real-world analogy." },
    { front: `${topic}: Common Mistake (Mock)`, back: "Watch out for the usual pitfall." }
]);

const getMockGapAnalysis = (subjects = []) => ({
    summary: "AI offline. Focus your next session on the toughest topic and one quick win.",
    gaps: subjects.slice(0, 3).map((s, i) => ({
        subject: s.name || `Subject ${i + 1}`,
        weakness: "Concept depth",
        action: "Do 3 practice problems and a 5-min recap."
    }))
});

const getMockCramSheet = (topic) => ({
    topic,
    bullets: [
        "Key idea (offline): define the core principle in one line.",
        "Example: connect it to something you already know.",
        "Pitfall: note the most common mistake.",
        "Memory hook: invent a quick analogy or story."
    ]
});

const getMockSprintPlan = (goal, hours) => ({
    summary: `AI offline. Draft sprint for "${goal}" in ${hours}h: start hard, end light.` ,
    blocks: [
        { time: "0 - 45 min", task: "Deep focus on hardest sub-topic." },
        { time: "45 - 60 min", task: "Break + quick recall." },
        { time: "60 - 100 min", task: "Practice questions." },
        { time: "Last 20 min", task: "Review notes & plan next session." }
    ]
});

const getMockHint = (question) => 
    `Hint (offline): Identify what's being asked in "${question}" and recall the core formula or definition first.`;

// --- Database Helpers ---
const getDb = (query, params = []) => new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => err ? reject(err) : resolve(row));
});
const runDb = (query, params = []) => new Promise((resolve, reject) => {
    db.run(query, params, function(err) { err ? reject(err) : resolve(this); });
});

const cleanJSON = (text) => {
    try {
        let clean = text.replace(/```json|```/g, '').trim();
        const firstOpen = clean.search(/[{[]/);
        if (firstOpen !== -1) {
            clean = clean.substring(firstOpen);
            const lastCurly = clean.lastIndexOf('}');
            const lastSquare = clean.lastIndexOf(']');
            const end = Math.max(lastCurly, lastSquare);
            if (end !== -1) clean = clean.substring(0, end + 1);
        }
        return JSON.parse(clean);
    } catch (e) { return null; }
};

// 1. Daily Plan Analysis
const getPlanExplanation = async (planData) => {
    const today = new Date().toISOString().split('T')[0];
    const cacheKey = `explain_${today}`;

    try {
        const cached = await getDb("SELECT response FROM ai_cache WHERE key = ?", [cacheKey]);
        if (cached) return JSON.parse(cached.response);
    } catch (e) {}

    if (!genAI) return getMockExplanation();

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Act as a study coach. Analyze: ${JSON.stringify(planData)}. Output JSON: { "summary": "2 sentences", "tips": ["Tip 1", "Tip 2", "Tip 3"] }`;
        
        const result = await model.generateContent(prompt);
        const data = cleanJSON(result.response.text());
        
        if (!data) throw new Error("Invalid JSON");

        await runDb("INSERT OR REPLACE INTO ai_cache (key, response, created_at) VALUES (?, ?, ?)", 
            [cacheKey, JSON.stringify(data), Date.now()]
        );
        return data;
    } catch (error) { 
        console.error("AI Error (Plan):", error.message);
        return getMockExplanation(); 
    }
};

// 2. Quiz Generator
const generateQuiz = async (subjectName, difficulty) => {
    if (!genAI) return getMockQuiz(subjectName, difficulty);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Generate 3 ${difficulty} review questions for ${subjectName}. Output JSON Array: [{"question": "...", "answer": "..."}]`;
        
        const result = await model.generateContent(prompt);
        const data = cleanJSON(result.response.text());
        return data || getMockQuiz(subjectName, difficulty);
    } catch (e) { 
        console.error("AI Error (Quiz):", e.message);
        return getMockQuiz(subjectName, difficulty); 
    }
};

// 3. Explain Concept
const explainConcept = async (topic, subject) => {
    if (!genAI) return getMockConcept(topic);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Explain "${topic}" in "${subject}" simply (ELI5). Under 100 words.`;
        const result = await model.generateContent(prompt);
        return result.response.text();
    } catch (e) { 
        console.error("AI Error (Explain):", e.message);
        return getMockConcept(topic); 
    }
};

// 4. Generate Mnemonics
const generateMnemonic = async (topic, subject) => {
    if (!genAI) return getMockMnemonic(topic);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Create a mnemonic for "${topic}" in "${subject}". Short & funny.`;
        const result = await model.generateContent(prompt);
        return result.response.text();
    } catch (e) { 
        console.error("AI Error (Mnemonic):", e.message);
        return getMockMnemonic(topic); 
    }
};

// 5. Flashcards
const generateFlashcards = async (topic, count = 5) => {
    if (!genAI) return getMockFlashcards(topic);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Create ${count} concise study flashcards for "${topic}". Output JSON Array: [{"front":"question/prompt","back":"succinct answer"}]`;
        const result = await model.generateContent(prompt);
        const data = cleanJSON(result.response.text());
        return data || getMockFlashcards(topic);
    } catch (e) {
        console.error("AI Error (Flashcards):", e.message);
        return getMockFlashcards(topic);
    }
};

// 6. Sprint Plan
const generateSprintPlan = async (goal, hours) => {
    if (!genAI) return getMockSprintPlan(goal, hours);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Design a laser-focused study sprint for goal "${goal}" lasting ${hours} hours. Output JSON: {"summary":"1 sentence","blocks":[{"time":"start-end", "task":"action"}]}. Keep tasks actionable.`;
        const result = await model.generateContent(prompt);
        const data = cleanJSON(result.response.text());
        return data || getMockSprintPlan(goal, hours);
    } catch (e) {
        console.error("AI Error (Sprint):", e.message);
        return getMockSprintPlan(goal, hours);
    }
};

// 7. Hint Builder
const generateHint = async (question) => {
    if (!genAI) return getMockHint(question);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Provide a minimal hint (not the full answer) for the question: "${question}". Keep under 40 words.`;
        const result = await model.generateContent(prompt);
        return result.response.text();
    } catch (e) {
        console.error("AI Error (Hint):", e.message);
        return getMockHint(question);
    }
};

// 8. Gap Analysis
const generateGapAnalysis = async (subjects = []) => {
    if (!genAI) return getMockGapAnalysis(subjects);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `You are a study diagnostician. Given subjects: ${JSON.stringify(subjects)}
        Return ONLY JSON: { "summary": "1 sentence overview", "gaps": [ { "subject": "name", "weakness": "string", "action": "concrete next step" } ] }
        Limit to at most 5 gaps and keep actions short.`;
        const result = await model.generateContent(prompt);
        const data = cleanJSON(result.response.text());
        return data || getMockGapAnalysis(subjects);
    } catch (e) {
        console.error("AI Error (Gap Analysis):", e.message);
        return getMockGapAnalysis(subjects);
    }
};

// 9. Cram Sheet
const generateCramSheet = async (topic) => {
    if (!genAI) return getMockCramSheet(topic);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Create a concise cram sheet for "${topic}". Output JSON: { "topic": "...", "bullets": ["bullet1","bullet2","bullet3","bullet4"] } with 4-6 bullets total.`;
        const result = await model.generateContent(prompt);
        const data = cleanJSON(result.response.text());
        return data || getMockCramSheet(topic);
    } catch (e) {
        console.error("AI Error (Cram Sheet):", e.message);
        return getMockCramSheet(topic);
    }
};

module.exports = { 
    getPlanExplanation, 
    generateQuiz, 
    explainConcept, 
    generateMnemonic,
    generateFlashcards,
    generateSprintPlan,
    generateHint,
    generateGapAnalysis,
    generateCramSheet
};
