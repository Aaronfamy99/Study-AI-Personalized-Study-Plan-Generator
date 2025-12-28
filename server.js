require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const db = require('./database');
const planService = require('./services/planService');
const statsService = require('./services/statsService');
const aiService = require('./services/aiService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Helper for DB
const getDb = (query, params = []) => new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => err ? reject(err) : resolve(row));
});
const allDb = (query, params = []) => new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => err ? reject(err) : resolve(rows));
});
const runDb = (query, params = []) => new Promise((resolve, reject) => {
    db.run(query, params, function(err) { err ? reject(err) : resolve(this); });
});

// --- API Routes ---

// Settings
app.get('/api/settings', async (req, res) => {
    try {
        const row = await getDb("SELECT value FROM settings WHERE key = 'daily_limit'");
        res.json({ daily_limit: row ? parseFloat(row.value) : 4 });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/settings', async (req, res) => {
    try {
        await runDb("UPDATE settings SET value = ? WHERE key = 'daily_limit'", [req.body.daily_limit]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Subjects
app.get('/api/subjects', async (req, res) => {
    try {
        const rows = await allDb("SELECT * FROM subjects");
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/subjects', async (req, res) => {
    try {
        const { name, difficulty, priority, exam_date } = req.body;
        const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEEAD', '#D4A5A5', '#9B59B6', '#3498DB'];
        const color = colors[Math.floor(Math.random() * colors.length)];
        
        const result = await runDb(
            `INSERT INTO subjects (name, difficulty, priority, exam_date, color) VALUES (?, ?, ?, ?, ?)`,
            [name, difficulty, priority, exam_date, color]
        );
        res.json({ id: result.lastID });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/subjects/:id', async (req, res) => {
    try {
        await runDb("DELETE FROM subjects WHERE id = ?", [req.params.id]);
        await runDb("DELETE FROM tasks WHERE subject_id = ?", [req.params.id]); // Cascade delete tasks
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Plan & Tasks
app.get('/api/plan', async (req, res) => {
    try {
        const plan = await planService.generateDailyPlan();
        res.json(plan);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/tasks/:id', async (req, res) => {
    try {
        await statsService.updateTaskStatus(req.params.id, req.body.status, req.body.actualDuration);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Stats & AI
app.get('/api/stats', async (req, res) => {
    try {
        const stats = await statsService.getStats();
        res.json(stats);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/explain', async (req, res) => {
    try {
        const plan = await planService.generateDailyPlan();
        const explanation = await aiService.getPlanExplanation(plan);
        res.json(explanation);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/quiz', async (req, res) => {
    try {
        const { subject, difficulty } = req.body;
        const quiz = await aiService.generateQuiz(subject, difficulty);
        res.json(quiz);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// AI Flashcards
app.post('/api/ai/flashcards', async (req, res) => {
    try {
        const { topic, count } = req.body;
        const flashcards = await aiService.generateFlashcards(topic, count || 5);
        res.json(flashcards);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// AI Sprint Plan
app.post('/api/ai/sprint-plan', async (req, res) => {
    try {
        const { goal, hours } = req.body;
        const plan = await aiService.generateSprintPlan(goal, hours || 1.5);
        res.json(plan);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// AI Hint
app.post('/api/ai/hint', async (req, res) => {
    try {
        const { question } = req.body;
        const hint = await aiService.generateHint(question);
        res.json({ text: hint });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// AI Gap Analysis
app.post('/api/ai/gap-analysis', async (req, res) => {
    try {
        const { subjects } = req.body;
        const gaps = await aiService.generateGapAnalysis(subjects || []);
        res.json(gaps);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// AI Cram Sheet
app.post('/api/ai/cram-sheet', async (req, res) => {
    try {
        const { topic } = req.body;
        const sheet = await aiService.generateCramSheet(topic);
        res.json(sheet);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// NEW: AI Concept Explainer
app.post('/api/ai/explain-concept', async (req, res) => {
    try {
        const { topic, subject } = req.body;
        const result = await aiService.explainConcept(topic, subject);
        res.json({ text: result });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// NEW: AI Mnemonic
app.post('/api/ai/mnemonic', async (req, res) => {
    try {
        const { topic, subject } = req.body;
        const result = await aiService.generateMnemonic(topic, subject);
        res.json({ text: result });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Reschedule
app.post('/api/reschedule', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        await runDb("UPDATE tasks SET status = 'Missed' WHERE date = ? AND status = 'Pending'", [today]);
        res.json({ success: true, message: "Tasks pushed to tomorrow." });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
