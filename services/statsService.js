const db = require('../database'); // Fixed path

// Helper wrappers
const getDb = (query, params = []) => new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => err ? reject(err) : resolve(row));
});
const allDb = (query, params = []) => new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => err ? reject(err) : resolve(rows));
});
const runDb = (query, params = []) => new Promise((resolve, reject) => {
    db.run(query, params, function(err) { err ? reject(err) : resolve(this); });
});

const updateTaskStatus = async (taskId, status, actualDuration = 0) => {
    await runDb("UPDATE tasks SET status = ?, actual_duration = ? WHERE id = ?", [status, actualDuration, taskId]);
    
    if (status === 'Completed') {
        await addXp(taskId);
    }
    
    await updateDailyStats();
};

const addXp = async (taskId) => {
    // Get task difficulty
    const task = await getDb(`
        SELECT subjects.difficulty 
        FROM tasks 
        JOIN subjects ON tasks.subject_id = subjects.id 
        WHERE tasks.id = ?`, [taskId]);
    
    if (!task) return;

    const xpMap = { 'Easy': 10, 'Medium': 20, 'Hard': 35 };
    const earnedXp = xpMap[task.difficulty] || 10;

    // Update User Profile
    const profile = await getDb("SELECT * FROM user_profile WHERE id = 1");
    let newXp = profile.xp + earnedXp;
    
    // Level Formula: Level = floor(sqrt(XP / 50)) + 1
    let newLevel = Math.floor(Math.sqrt(newXp / 50)) + 1;
    
    // Titles
    const titles = ["Novice", "Apprentice", "Scholar", "Sage", "Master", "Grandmaster"];
    let newTitle = titles[Math.min(newLevel - 1, titles.length - 1)] + " Scholar";

    await runDb("UPDATE user_profile SET xp = ?, level = ?, title = ? WHERE id = 1", [newXp, newLevel, newTitle]);
};

const updateDailyStats = async () => {
    const today = new Date().toISOString().split('T')[0];
    const tasks = await allDb("SELECT * FROM tasks WHERE date = ?", [today]);
    if (tasks.length === 0) return;

    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'Completed').length;
    const score = Math.round((completed / total) * 100);

    await runDb(
        `INSERT OR REPLACE INTO daily_stats (date, total_tasks, completed_tasks, score) 
         VALUES (?, ?, ?, ?)`,
        [today, total, completed, score]
    );
};

const getStats = async () => {
    const today = new Date().toISOString().split('T')[0];
    const todayStats = await getDb("SELECT * FROM daily_stats WHERE date = ?", [today]);
    const profile = await getDb("SELECT * FROM user_profile WHERE id = 1");
    
    // Streak Logic
    const stats = await allDb("SELECT date, score FROM daily_stats ORDER BY date DESC LIMIT 30");
    let streak = 0;
    for (let i = 0; i < stats.length; i++) {
        if (stats[i].score > 0) streak++;
        else if (i === 0 && stats[i].date === today && stats[i].score === 0) continue;
        else break;
    }

    return {
        todayScore: todayStats ? todayStats.score : 0,
        streak: streak,
        xp: profile ? profile.xp : 0,
        level: profile ? profile.level : 1,
        title: profile ? profile.title : 'Novice Scholar'
    };
};

module.exports = { updateTaskStatus, getStats };
