const db = require('../database');

// Helper wrappers
const allDb = (query, params = []) => new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => err ? reject(err) : resolve(rows));
});
const getDb = (query, params = []) => new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => err ? reject(err) : resolve(row));
});
const runDb = (query, params = []) => new Promise((resolve, reject) => {
    db.run(query, params, function(err) { err ? reject(err) : resolve(this); });
});

// --- Constants ---
const DIFFICULTY_SCORE = { 'Easy': 1, 'Medium': 2, 'Hard': 3 };
const PRIORITY_SCORE = { 'Low': 1, 'Medium': 2, 'High': 3 };

const calculateWeight = (subject) => {
    const diff = DIFFICULTY_SCORE[subject.difficulty] || 1;
    const prio = PRIORITY_SCORE[subject.priority] || 1;
    
    const today = new Date();
    const examDate = new Date(subject.exam_date);
    const timeDiff = examDate - today;
    const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
    
    const safeDays = daysRemaining <= 0 ? 0.5 : daysRemaining;
    
    // Formula: (Diff * Prio) / Days^0.8
    return (diff * prio) / Math.pow(safeDays, 0.8);
};

const generateDailyPlan = async () => {
    const today = new Date().toISOString().split('T')[0];

    // 1. Check if plan exists
    const existingPlan = await allDb(
        `SELECT tasks.*, subjects.name, subjects.difficulty, subjects.priority, subjects.color 
         FROM tasks 
         JOIN subjects ON tasks.subject_id = subjects.id 
         WHERE date = ?`, 
        [today]
    );

    if (existingPlan.length > 0) return existingPlan;

    // 2. Get Settings & Subjects
    const settings = await getDb("SELECT value FROM settings WHERE key = 'daily_limit'");
    const dailyLimitHours = settings ? parseFloat(settings.value) : 4;
    const subjects = await allDb("SELECT * FROM subjects");

    if (subjects.length === 0) return [];

    // 3. Calculate Weights
    const weightedSubjects = subjects.map(s => ({
        ...s,
        weight: calculateWeight(s)
    })).sort((a, b) => b.weight - a.weight);

    // 4. Distribute Time (Balanced Approach)
    // We want to study top 3 subjects if possible, or fewer if limit is small.
    // Minimum session is 30 mins (0.5h).
    
    let remainingTime = dailyLimitHours;
    const tasks = [];
    
    // Take top 3 subjects (or all if less than 3)
    const activeSubjects = weightedSubjects.slice(0, 3);
    
    // Calculate total weight of active subjects to distribute time proportionally
    const totalWeight = activeSubjects.reduce((sum, s) => sum + s.weight, 0);

    for (const sub of activeSubjects) {
        if (remainingTime <= 0.25) break;

        // Proportional time: (SubjectWeight / TotalWeight) * DailyLimit
        let rawTime = (sub.weight / totalWeight) * dailyLimitHours;
        
        // Round to nearest 30 mins (0.5)
        let allocatedTime = Math.round(rawTime * 2) / 2;
        
        // Constraints
        if (allocatedTime < 0.5) allocatedTime = 0.5;
        if (allocatedTime > remainingTime) allocatedTime = remainingTime;

        if (allocatedTime > 0) {
            tasks.push({
                subject_id: sub.id,
                date: today,
                duration: allocatedTime * 60, // Store in minutes
                status: 'Pending'
            });
            remainingTime -= allocatedTime;
        }
    }

    // If time is still left (due to rounding), give it to the top priority
    if (remainingTime >= 0.5 && tasks.length > 0) {
        tasks[0].duration += (remainingTime * 60);
    }

    // 5. Save to DB
    for (const t of tasks) {
        await runDb(
            `INSERT INTO tasks (subject_id, date, duration, status) VALUES (?, ?, ?, ?)`,
            [t.subject_id, t.date, t.duration, t.status]
        );
    }

    // 6. Return populated tasks
    return await allDb(
        `SELECT tasks.*, subjects.name, subjects.difficulty, subjects.priority, subjects.color 
         FROM tasks 
         JOIN subjects ON tasks.subject_id = subjects.id 
         WHERE date = ?`, 
        [today]
    );
};

module.exports = { generateDailyPlan };
