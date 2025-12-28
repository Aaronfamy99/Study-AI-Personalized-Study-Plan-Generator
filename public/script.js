const API_URL = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', () => {
    loadDashboard();
    loadStats();
    
    const today = new Date().toISOString().split('T')[0];
    const subDate = document.getElementById('subDate');
    if (subDate) subDate.setAttribute('min', today);
    
    const dateDisplay = document.getElementById('dateDisplay');
    if (dateDisplay) dateDisplay.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
});

// Navigation
function showSection(id) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
    
    const section = document.getElementById(id);
    if (section) section.classList.add('active');
    
    const navBtn = Array.from(document.querySelectorAll('.nav-btn')).find(btn => btn.textContent.toLowerCase().includes(id));
    if (navBtn) navBtn.classList.add('active');

    if (id === 'dashboard') loadDashboard();
    if (id === 'subjects') loadSubjects();
    if (id === 'settings') loadSettings();
}

// --- Dashboard ---
async function loadDashboard() {
    const container = document.getElementById('tasksContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading your optimized plan...</p>';

    try {
        const res = await fetch(`${API_URL}/plan`);
        const tasks = await res.json();
        
        container.innerHTML = '';

        if (tasks.error) {
            container.innerHTML = `<p style='color:red'>Server Error: ${tasks.error}</p>`;
            return;
        }
        
        if (!Array.isArray(tasks)) {
            container.innerHTML = `<p style='color:red'>Invalid data received.</p>`;
            return;
        }
        
        if (tasks.length === 0) {
            container.innerHTML = `
                <div style='grid-column: 1/-1; text-align: center; padding: 40px;'>
                    <h3> No tasks for today!</h3>
                    <p>Add more subjects or enjoy your free time.</p>
                </div>`;
            updateProgress(0, 0);
            return;
        }

        let completedCount = 0;

        tasks.forEach(task => {
            if (task.status === 'Completed') completedCount++;
            
            const card = document.createElement('div');
            card.className = 'task-card';
            card.style.setProperty('--card-color', task.color || '#4318FF');
            
            const isDone = task.status === 'Completed';
            const isMissed = task.status === 'Missed';

            let actions = '';
            if (!isDone && !isMissed) {
                actions = `
                    <div class='task-actions'>
                        <button class='btn-focus' onclick='openFocusMode(${task.id}, "${task.name}", ${task.duration})'>
                             Start Focus
                        </button>
                        <button class='btn-quiz' onclick='openQuiz("${task.name}", "${task.difficulty}")'>
                             Quiz
                        </button>
                    </div>
                `;
            } else {
                actions = `<div style='margin-top:auto; text-align:center; font-weight:bold; color: ${isDone ? 'var(--success)' : 'var(--danger)'}'>${task.status}</div>`;
            }

            card.innerHTML = `
                <div class='task-header'>
                    <span class='task-time'> ${formatDuration(task.duration)}</span>
                    ${task.priority === 'High' ? '' : ''}
                </div>
                <h3 class='task-title'>${task.name}</h3>
                <div class='task-tags'>
                    <span class='tag'>${task.difficulty}</span>
                    <span class='tag'>${task.priority}</span>
                </div>
                ${actions}
            `;
            container.appendChild(card);
        });

        updateProgress(completedCount, tasks.length);
        fetchAISummary(tasks);

    } catch (err) {
        console.error(err);
        container.innerHTML = '<p>Error loading plan.</p>';
    }
}

function updateProgress(completed, total) {
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    const bar = document.getElementById('dailyProgress');
    const text = document.getElementById('progressText');
    if (bar) bar.style.width = `${pct}%`;
    if (text) text.textContent = `${pct}% Complete`;
}

// --- Focus Timer & AI Tools ---
let timerInterval;
let currentTaskId = null;
let currentTaskName = "";
let timeLeft = 0;
let totalTime = 0;

function openFocusMode(id, name, duration) {
    currentTaskId = id;
    currentTaskName = name;
    totalTime = duration * 60; 
    timeLeft = totalTime;
    
    document.getElementById('focusSubject').textContent = name;
    updateTimerDisplay();
    document.getElementById('focusModal').style.display = 'flex';
    
    document.getElementById('startTimerBtn').style.display = 'inline-block';
    document.getElementById('pauseTimerBtn').style.display = 'none';
}

function updateTimerDisplay() {
    const m = Math.floor(timeLeft / 60);
    const s = timeLeft % 60;
    document.getElementById('timerDisplay').textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function startTimer() {
    document.getElementById('startTimerBtn').style.display = 'none';
    document.getElementById('pauseTimerBtn').style.display = 'inline-block';
    
    timerInterval = setInterval(() => {
        if (timeLeft > 0) {
            timeLeft--;
            updateTimerDisplay();
        } else {
            stopTimer(); 
        }
    }, 1000);
}

function pauseTimer() {
    clearInterval(timerInterval);
    document.getElementById('startTimerBtn').style.display = 'inline-block';
    document.getElementById('pauseTimerBtn').style.display = 'none';
}

async function stopTimer() {
    clearInterval(timerInterval);
    const actualDuration = Math.floor((totalTime - timeLeft) / 60); 
    
    if (confirm(`Mark task as completed? You studied for ${actualDuration} mins.`)) {
        await fetch(`${API_URL}/tasks/${currentTaskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'Completed', actualDuration })
        });
        closeFocusModal();
        loadDashboard();
        loadStats(); 
    }
}

function closeFocusModal() {
    clearInterval(timerInterval);
    document.getElementById('focusModal').style.display = 'none';
}

// --- AI Tools Logic ---
let currentAITool = '';

// AI Lab (new tools)
let currentAiLabMode = '';

function openAIExplain() {
    currentAITool = 'explain-concept';
    document.getElementById('aiToolTitle').textContent = `Explain a ${currentTaskName} Concept`;
    document.getElementById('aiToolOutput').textContent = '';
    document.getElementById('aiToolModal').style.display = 'flex';
}

function openAIMnemonic() {
    currentAITool = 'mnemonic';
    document.getElementById('aiToolTitle').textContent = `Create Mnemonic for ${currentTaskName}`;
    document.getElementById('aiToolOutput').textContent = '';
    document.getElementById('aiToolModal').style.display = 'flex';
}

async function runAITool() {
    const topic = document.getElementById('aiTopicInput').value;
    const output = document.getElementById('aiToolOutput');
    if (!topic) return;

    output.textContent = 'Thinking...';
    
    try {
        const res = await fetch(`${API_URL}/ai/${currentAITool}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic, subject: currentTaskName })
        });
        const data = await res.json();
        output.textContent = data.text;
    } catch (e) {
        output.textContent = 'Error generating content.';
    }
}

// --- Quiz Logic ---
async function openQuiz(subject, difficulty) {
    const modal = document.getElementById('quizModal');
    const body = document.getElementById('quizBody');
    document.getElementById('quizSubjectTitle').textContent = subject;
    modal.style.display = 'flex';
    body.innerHTML = '<p>Generating questions with AI...</p>';

    try {
        const res = await fetch(`${API_URL}/quiz`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subject, difficulty })
        });
        const questions = await res.json();

        body.innerHTML = questions.map((q, i) => `
            <div class='quiz-question'>
                <p class='quiz-q-text'>${i+1}. ${q.question}</p>
                <button class='reveal-btn' onclick='this.nextElementSibling.style.display="block"'>Show Answer</button>
                <div class='quiz-a-text'>${q.answer}</div>
            </div>
        `).join('');
        
    } catch (err) {
        body.innerHTML = '<p>Error generating quiz.</p>';
    }
}

function closeQuizModal() {
    document.getElementById('quizModal').style.display = 'none';
}

// --- Life Happens ---
async function triggerLifeHappens() {
    if (confirm("Are you sure? This will move all remaining tasks to tomorrow.")) {
        await fetch(`${API_URL}/reschedule`, { method: 'POST' });
        loadDashboard();
    }
}

// --- Stats & XP ---
async function loadStats() {
    try {
        const res = await fetch(`${API_URL}/stats`);
        const data = await res.json();
        
        const streakEl = document.getElementById('streakValue');
        if (streakEl) streakEl.textContent = `${data.streak} `;
        
        const scoreEl = document.getElementById('scoreValue');
        if (scoreEl) scoreEl.textContent = `${data.todayScore}%`;
        
        const xpEl = document.getElementById('userXp');
        if (xpEl) xpEl.textContent = data.xp;
        
        const lvlEl = document.getElementById('userLevel');
        if (lvlEl) lvlEl.textContent = data.level;
        
        const titleEl = document.getElementById('userTitle');
        if (titleEl) titleEl.textContent = data.title;
        
        const pct = Math.min(100, (data.xp % 100) + 20); 
        const fillEl = document.getElementById('xpFill');
        if (fillEl) fillEl.style.width = `${pct}%`;
    } catch (e) {
        console.log("Stats load error", e);
    }
}

// --- AI Features ---
async function fetchAISummary(tasks) {
    const summaryEl = document.getElementById('aiSummary');
    if (!summaryEl) return;
    
    const hardTask = tasks.find(t => t.difficulty === 'Hard');
    const text = hardTask 
        ? `Focus on ${hardTask.name} today. It's your biggest challenge!` 
        : "Looks like a balanced day. Keep up the streak!";
    summaryEl.textContent = text;
}

async function fetchAIExplanation() {
    const modal = document.getElementById('aiModal');
    const content = document.getElementById('aiContent');
    modal.style.display = 'flex';
    content.innerHTML = '<p>Consulting AI Coach...</p>';

    try {
        const res = await fetch(`${API_URL}/explain`);
        const data = await res.json();
        
        let tipsHtml = data.tips.map(tip => `<div class='tip-card' style='background:#F4F7FE; padding:10px; margin:5px 0; border-radius:8px;'> ${tip}</div>`).join('');
        
        content.innerHTML = `
            <p style='font-size: 16px; line-height: 1.6; margin-bottom: 20px;'>${data.summary}</p>
            <h3>Top Tips for Today:</h3>
            ${tipsHtml}
        `;
    } catch (err) {
        content.innerHTML = '<p>AI is taking a nap. Try again later.</p>';
    }
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

// --- AI Lab Helpers ---
function openAiLab(mode) {
    currentAiLabMode = mode;
    const form = document.getElementById('aiLabForm');
    const output = document.getElementById('aiLabOutput');
    const title = document.getElementById('aiLabTitle');
    if (!form || !output || !title) return;
    output.innerHTML = '';

    if (mode === 'flashcards') {
        title.textContent = 'AI Flashcards';
        form.innerHTML = `
            <div class="input-group">
                <label>Topic</label>
                <input id="aiLabTopic" type="text" placeholder="e.g. Kinematics" />
            </div>
            <div class="input-group">
                <label>Number of cards</label>
                <input id="aiLabCount" type="number" min="3" max="12" value="5" />
            </div>
        `;
    } else if (mode === 'sprint') {
        title.textContent = 'AI Sprint Plan';
        form.innerHTML = `
            <div class="input-group">
                <label>Goal</label>
                <input id="aiLabGoal" type="text" placeholder="Finish Chapter 3 problems" />
            </div>
            <div class="input-group">
                <label>Available Hours</label>
                <input id="aiLabHours" type="number" min="0.5" step="0.5" value="1.5" />
            </div>
        `;
    } else if (mode === 'hint') {
        title.textContent = 'AI Hint Builder';
        form.innerHTML = `
            <div class="input-group">
                <label>Your Question</label>
                <input id="aiLabQuestion" type="text" placeholder="What's the derivative of..." />
            </div>
        `;
    } else if (mode === 'gaps') {
        title.textContent = 'AI Gap Scan';
        form.innerHTML = `
            <div class="input-group">
                <label>List your subjects (comma separated)</label>
                <input id="aiLabSubjects" type="text" placeholder="Physics, Calculus, History" />
            </div>
        `;
    } else if (mode === 'cram') {
        title.textContent = 'AI Cram Sheet';
        form.innerHTML = `
            <div class="input-group">
                <label>Topic</label>
                <input id="aiLabCramTopic" type="text" placeholder="Thermodynamics laws" />
            </div>
        `;
    }

    document.getElementById('aiLabModal').style.display = 'flex';
}

function renderGapAnalysis(result) {
    const rows = (result.gaps || []).map(g => `
        <div style="padding:10px; border:1px solid #E9EDF7; border-radius:10px; margin-bottom:8px; background:#F8FAFF;">
            <strong>${g.subject}</strong><br>
            <span style="color: var(--danger); font-weight:600;">Weakness:</span> ${g.weakness}<br>
            <span style="color: var(--primary); font-weight:600;">Action:</span> ${g.action}
        </div>
    `).join('');
    return `
        <p style="margin-bottom:10px; font-weight:600;">${result.summary || ''}</p>
        ${rows || '<p>No gaps detected.</p>'}
    `;
}

function renderCramSheet(sheet) {
    const bullets = (sheet.bullets || []).map(b => `<li>${b}</li>`).join('');
    return `
        <p style="font-weight:700; margin-bottom:6px;">${sheet.topic || 'Topic'}</p>
        <ul style="padding-left:18px; line-height:1.6;">${bullets}</ul>
    `;
}

function renderFlashcards(cards) {
    return cards.map((c, i) => `
        <div style="background:#F8FAFF; padding:10px; border-radius:10px; margin-bottom:8px; border:1px solid #E9EDF7;">
            <strong>Card ${i+1}:</strong> ${c.front}<br>
            <span style="color: var(--text-gray);">${c.back}</span>
        </div>
    `).join('');
}

function renderSprint(plan) {
    const blocks = (plan.blocks || []).map(b => `
        <div style="padding:8px 0; border-bottom:1px solid #E9EDF7;">
            <strong>${b.time}</strong> — ${b.task}
        </div>
    `).join('');
    return `
        <p style="margin-bottom:10px; font-weight:600;">${plan.summary || ''}</p>
        ${blocks}
    `;
}

async function runAiLab() {
    const output = document.getElementById('aiLabOutput');
    if (!output) return;
    output.textContent = 'Thinking...';

    try {
        if (currentAiLabMode === 'flashcards') {
            const topic = document.getElementById('aiLabTopic').value;
            const count = parseInt(document.getElementById('aiLabCount').value || '5', 10);
            const res = await fetch(`${API_URL}/ai/flashcards`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic, count })
            });
            const data = await res.json();
            output.innerHTML = renderFlashcards(data);
        } else if (currentAiLabMode === 'sprint') {
            const goal = document.getElementById('aiLabGoal').value;
            const hours = parseFloat(document.getElementById('aiLabHours').value || '1');
            const res = await fetch(`${API_URL}/ai/sprint-plan`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ goal, hours })
            });
            const data = await res.json();
            output.innerHTML = renderSprint(data);
        } else if (currentAiLabMode === 'hint') {
            const question = document.getElementById('aiLabQuestion').value;
            const res = await fetch(`${API_URL}/ai/hint`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question })
            });
            const data = await res.json();
            output.textContent = data.text;
        } else if (currentAiLabMode === 'gaps') {
            const subjectsRaw = document.getElementById('aiLabSubjects').value || '';
            const subjects = subjectsRaw.split(',').map(name => name.trim()).filter(Boolean).map(name => ({ name }));
            const res = await fetch(`${API_URL}/ai/gap-analysis`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subjects })
            });
            const data = await res.json();
            output.innerHTML = renderGapAnalysis(data);
        } else if (currentAiLabMode === 'cram') {
            const topic = document.getElementById('aiLabCramTopic').value;
            const res = await fetch(`${API_URL}/ai/cram-sheet`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic })
            });
            const data = await res.json();
            output.innerHTML = renderCramSheet(data);
        }
    } catch (e) {
        output.textContent = 'AI is busy or offline. Try again in a moment.';
    }
}

// --- Subjects & Settings ---
const subForm = document.getElementById('subjectForm');
if (subForm) {
    subForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const subject = {
            name: document.getElementById('subName').value,
            difficulty: document.getElementById('subDiff').value,
            priority: document.getElementById('subPrio').value,
            exam_date: document.getElementById('subDate').value
        };
        await fetch(`${API_URL}/subjects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(subject)
        });
        alert('Subject Added!');
        subForm.reset();
        loadSubjects();
    });
}

async function loadSubjects() {
    const list = document.getElementById('subjectsList');
    if (!list) return;
    const res = await fetch(`${API_URL}/subjects`);
    const subs = await res.json();
    list.innerHTML = subs.map(s => `
        <div class='subject-card' style='--card-color: ${s.color}'>
            <button class='delete-btn' onclick='deleteSubject(${s.id})'>&times;</button>
            <div style='padding: 20px;'>
                <h3>${s.name}</h3>
                <p style='color: #A3AED0; font-size: 12px; margin-top: 5px;'>Exam: ${s.exam_date}</p>
                <div style='margin-top: 15px; display: flex; gap: 10px;'>
                    <span class='tag'>${s.difficulty}</span>
                    <span class='tag'>${s.priority}</span>
                </div>
            </div>
        </div>
    `).join('');
}

async function deleteSubject(id) {
    if (confirm('Delete this subject and all its tasks?')) {
        await fetch(`${API_URL}/subjects/${id}`, { method: 'DELETE' });
        loadSubjects();
    }
}

async function loadSettings() {
    const res = await fetch(`${API_URL}/settings`);
    const data = await res.json();
    const limitEl = document.getElementById('dailyLimit');
    if (limitEl) limitEl.value = data.daily_limit;
}

async function updateSettings() {
    const limit = document.getElementById('dailyLimit').value;
    await fetch(`${API_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ daily_limit: limit })
    });
    alert('Settings Saved!');
}

function formatDuration(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
}
