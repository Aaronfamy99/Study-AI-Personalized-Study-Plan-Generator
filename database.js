const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'studyplan.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    // 1. Settings (Global Config)
    db.run(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
    )`);
    db.run(`INSERT OR IGNORE INTO settings (key, value) VALUES ('daily_limit', '4')`);

    // 2. User Profile (Gamification)
    db.run(`CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        xp INTEGER DEFAULT 0,
        level INTEGER DEFAULT 1,
        title TEXT DEFAULT 'Novice Scholar'
    )`);
    db.run(`INSERT OR IGNORE INTO user_profile (id, xp, level, title) VALUES (1, 0, 1, 'Novice Scholar')`);

    // 3. Subjects
    db.run(`CREATE TABLE IF NOT EXISTS subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        priority TEXT NOT NULL,
        exam_date TEXT NOT NULL,
        color TEXT DEFAULT '#4a90e2'
    )`);

    // 4. Tasks (Daily Plan) - Added actual_duration
    db.run(`CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        date TEXT NOT NULL,
        duration INTEGER,
        actual_duration INTEGER DEFAULT 0,
        status TEXT DEFAULT 'Pending',
        FOREIGN KEY (subject_id) REFERENCES subjects (id)
    )`);

    // 5. Daily Stats
    db.run(`CREATE TABLE IF NOT EXISTS daily_stats (
        date TEXT PRIMARY KEY,
        total_tasks INTEGER DEFAULT 0,
        completed_tasks INTEGER DEFAULT 0,
        score INTEGER DEFAULT 0
    )`);

    // 6. AI Cache
    db.run(`CREATE TABLE IF NOT EXISTS ai_cache (
        key TEXT PRIMARY KEY,
        response TEXT,
        created_at INTEGER
    )`);
});

module.exports = db;
