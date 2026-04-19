let currentNoteId = null;

document.addEventListener('DOMContentLoaded', async () => {
  // Show logged in user name
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.success) {
      document.getElementById('user-greeting').textContent = `Hi, ${data.user.name}!`;
    }
  } catch (err) {
    console.error('Could not fetch user:', err);
  }

  // Logout button
  document.getElementById('btn-logout').addEventListener('click', async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    }
    window.location.replace('/login.html');
  });

  loadNotes();
  setupUploadTabs();
  setupNoteTabs();
  setupDropzone();
});

// ── Screen navigation ──
function showScreen(name) {
  document.getElementById('welcome-screen').style.display = 'none';
  document.getElementById('upload-screen').style.display = 'none';
  document.getElementById('note-screen').style.display = 'none';
  document.getElementById('dashboard-screen').style.display = 'none';
  document.getElementById('btn-dashboard').classList.remove('active');
  if (name === 'welcome') document.getElementById('welcome-screen').style.display = 'flex';
  if (name === 'upload') document.getElementById('upload-screen').style.display = 'block';
  if (name === 'note') document.getElementById('note-screen').style.display = 'block';
  if (name === 'dashboard') {
    document.getElementById('dashboard-screen').style.display = 'block';
    document.getElementById('btn-dashboard').classList.add('active');
  }
}

document.getElementById('btn-get-started').addEventListener('click', () => showScreen('upload'));
document.getElementById('btn-new-note').addEventListener('click', () => showScreen('upload'));
document.getElementById('btn-dashboard').addEventListener('click', () => {
  showScreen('dashboard');
  loadDashboard();
});

// ── Load all notes into sidebar ──
async function loadNotes() {
  try {
    const res = await fetch('/api/notes');
    const data = await res.json();

    // If not logged in redirect to login
    if (res.status === 401) {
      window.location.replace('/login.html');
      return;
    }

    const list = document.getElementById('notes-list');
    if (!data.notes.length) {
      list.innerHTML = '<p class="empty-notes">No notes yet. Upload your first one!</p>';
      return;
    }

    list.innerHTML = data.notes.map(note => `
      <div class="note-item ${note.id === currentNoteId ? 'active' : ''}" onclick="loadNote(${note.id})">
        <div class="note-item-title">${note.title}</div>
        <div class="note-item-date">${formatDate(note.created_at)}</div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Failed to load notes:', err);
  }
}

// ── Load a single note ──
async function loadNote(id) {
  try {
    currentNoteId = id;
    const res = await fetch(`/api/notes/${id}`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    document.getElementById('note-title').textContent = data.note.title;
    document.getElementById('note-date').textContent = formatDate(data.note.created_at);
    document.getElementById('summary-text').textContent = data.note.summary;

    // Fill flashcards
    const grid = document.getElementById('flashcards-grid');
    grid.innerHTML = data.flashcards.map((card, i) => `
      <div class="flashcard" id="card-${i}" onclick="flipCard(${i}, '${escapeText(card.question)}', '${escapeText(card.answer)}')">
        <div>
          <div class="flashcard-label">Question</div>
          <div class="flashcard-text">${card.question}</div>
        </div>
        <div class="flashcard-hint">Click to reveal answer</div>
      </div>
    `).join('');

    // Fill Q&A history
    const historyList = document.getElementById('history-list');
    if (data.questions.length === 0) {
      historyList.innerHTML = '<p class="empty-history">No questions yet. Ask Claude something!</p>';
    } else {
      historyList.innerHTML = data.questions.map(q => `
        <div class="history-item">
          <div class="history-question">Q: ${q.question}</div>
          <div class="history-answer">A: ${q.answer}</div>
        </div>
      `).join('');
    }

    showScreen('note');
    showNoteTab('summary');
    loadNotes();
    loadQuizHistory();

  } catch (err) {
    console.error('Failed to load note:', err);
  }
}

// ── Flip a flashcard ──
function flipCard(index, question, answer) {
  const card = document.getElementById(`card-${index}`);
  const isFlipped = card.classList.contains('flipped');
  card.classList.toggle('flipped');
  card.innerHTML = isFlipped
    ? `<div><div class="flashcard-label">Question</div><div class="flashcard-text">${question}</div></div><div class="flashcard-hint">Click to reveal answer</div>`
    : `<div><div class="flashcard-label">Answer</div><div class="flashcard-text">${answer}</div></div><div class="flashcard-hint">Click to see question</div>`;
}

// ── Upload tabs ──
function setupUploadTabs() {
  document.querySelectorAll('[data-tab]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-file').style.display = 'none';
      document.getElementById('tab-text').style.display = 'none';
      document.getElementById(`tab-${tab.dataset.tab}`).style.display = 'block';
    });
  });
}

// ── Note tabs ──
function setupNoteTabs() {
  document.querySelectorAll('[data-note-tab]').forEach(tab => {
    tab.addEventListener('click', () => showNoteTab(tab.dataset.noteTab));
  });
}

function showNoteTab(name) {
  document.querySelectorAll('[data-note-tab]').forEach(t => {
    t.classList.toggle('active', t.dataset.noteTab === name);
  });
  ['summary', 'flashcards', 'quiz', 'ask', 'history'].forEach(tab => {    document.getElementById(`note-tab-${tab}`).style.display = tab === name ? 'block' : 'none';
  });
}

// ── Dropzone ──
function setupDropzone() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragging'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragging'));
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('dragging');
    if (e.dataTransfer.files[0]) handleFileUpload(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) handleFileUpload(fileInput.files[0]);
  });
}

// ── Handle file upload ──
async function handleFileUpload(file) {
  showProcessing('Uploading file...');

  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', document.getElementById('file-title').value || file.name);

  try {
    setProgress(30, 'Extracting text...');
    const res = await fetch('/api/notes/upload', { method: 'POST', body: formData });
    setProgress(70, 'Claude is analyzing your notes...');
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    setProgress(100, 'Done!');
    setTimeout(() => { loadNotes(); loadNote(data.noteId); }, 400);
  } catch (err) {
    document.getElementById('processing-label').textContent = 'Error: ' + err.message;
  }
}

// ── Handle text submit ──
document.getElementById('btn-submit-text').addEventListener('click', async () => {
  const title = document.getElementById('text-title').value.trim();
  const content = document.getElementById('text-content').value.trim();
  if (!title || !content) return alert('Please enter a title and some notes');

  showProcessing('Processing your notes...');

  try {
    setProgress(30, 'Sending to Claude...');
    const res = await fetch('/api/notes/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content })
    });
    setProgress(70, 'Generating flashcards...');
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    setProgress(100, 'Done!');
    setTimeout(() => { loadNotes(); loadNote(data.noteId); }, 400);
  } catch (err) {
    document.getElementById('processing-label').textContent = 'Error: ' + err.message;
  }
});

// ── Ask Claude ──
document.getElementById('btn-ask').addEventListener('click', async () => {
  const question = document.getElementById('question-input').value.trim();
  if (!question) return alert('Please enter a question');

  const btn = document.getElementById('btn-ask');
  btn.textContent = 'Asking Claude...';
  btn.disabled = true;

  try {
    const res = await fetch(`/api/notes/${currentNoteId}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    document.getElementById('answer-text').textContent = data.answer;
    document.getElementById('answer-card').style.display = 'block';
    document.getElementById('question-input').value = '';
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    btn.textContent = 'Ask Claude';
    btn.disabled = false;
  }
});
// ── Dashboard ─────────────────────────────────────────────
let scoreChart = null;
let activityChart = null;

async function loadDashboard() {
  try {
    const res = await fetch('/api/dashboard');
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    // Update stat cards
    document.getElementById('stat-notes').textContent = data.counts.notes;
    document.getElementById('stat-flashcards').textContent = data.counts.flashcards;
    document.getElementById('stat-quizzes').textContent = data.counts.quizzes;
    document.getElementById('stat-avg-score').textContent = data.averageScore + '%';

    // Draw charts
    drawScoreChart(data.recentQuizzes);
    drawActivityChart(data.activityByDay);
    drawPerformance(data.notesWithScores);

  } catch (err) {
    console.error('Failed to load dashboard:', err);
  }
}

function drawScoreChart(quizzes) {
  const ctx = document.getElementById('chart-scores').getContext('2d');

  if (scoreChart) scoreChart.destroy();

  if (!quizzes.length) {
    ctx.canvas.parentElement.innerHTML += '<p class="empty-dashboard">No quizzes taken yet</p>';
    return;
  }

  const labels = quizzes.reverse().map((q, i) => `Quiz ${i + 1}`);
  const scores = quizzes.map(q => Math.round((q.score / q.total) * 100));

  scoreChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Score %',
        data: scores,
        borderColor: '#d4f57a',
        backgroundColor: 'rgba(212, 245, 122, 0.1)',
        borderWidth: 2,
        pointBackgroundColor: '#d4f57a',
        pointRadius: 4,
        tension: 0.3,
        fill: true
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: {
            color: '#888',
            callback: val => val + '%'
          },
          grid: { color: '#2e2e2e' }
        },
        x: {
          ticks: { color: '#888' },
          grid: { color: '#2e2e2e' }
        }
      }
    }
  });
}

function drawActivityChart(activity) {
  const ctx = document.getElementById('chart-activity').getContext('2d');

  if (activityChart) activityChart.destroy();

  // Build last 7 days
  const days = [];
  const counts = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dayStr = date.toISOString().split('T')[0];
    const found = activity.find(a => a.day === dayStr);
    days.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
    counts.push(found ? found.count : 0);
  }

  activityChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: days,
      datasets: [{
        label: 'Notes added',
        data: counts,
        backgroundColor: 'rgba(212, 245, 122, 0.5)',
        borderColor: '#d4f57a',
        borderWidth: 1,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          min: 0,
          ticks: {
            color: '#888',
            stepSize: 1
          },
          grid: { color: '#2e2e2e' }
        },
        x: {
          ticks: { color: '#888' },
          grid: { color: '#2e2e2e' }
        }
      }
    }
  });
}

function drawPerformance(notes) {
  const el = document.getElementById('notes-performance');

  if (!notes.length) {
    el.innerHTML = '<p class="empty-dashboard">No notes yet</p>';
    return;
  }

  el.innerHTML = notes.map(note => {
    const score = note.best_score ? Math.round(note.best_score) : null;
    const quizCount = note.quiz_count || 0;
    return `
      <div class="performance-item">
        <div class="performance-title">${note.title}</div>
        <div class="performance-bar-wrap">
          <div class="performance-bar" style="width: ${score || 0}%"></div>
        </div>
        <div class="performance-score">${score !== null ? score + '%' : '—'}</div>
        <div class="performance-quizzes">${quizCount} quiz${quizCount !== 1 ? 'zes' : ''}</div>
      </div>
    `;
  }).join('');
}

// ── Quiz ──────────────────────────────────────────────────
let quizQuestions = [];
let currentQuestion = 0;
let quizScore = 0;
let quizAnswered = false;

async function loadQuizHistory() {
  try {
    const res = await fetch(`/api/notes/${currentNoteId}/quiz/history`);
    const data = await res.json();
    const historyEl = document.getElementById('quiz-history');

    if (!data.history.length) {
      historyEl.innerHTML = '<p class="empty-quiz-history">No quizzes taken yet</p>';
      return;
    }

    historyEl.innerHTML = `
      <div class="quiz-history-title">Past quizzes</div>
      ${data.history.map(q => `
        <div class="quiz-history-item">
          <span class="quiz-history-score">${q.score}/${q.total}</span>
          <span class="quiz-history-date">${formatDate(q.created_at)}</span>
        </div>
      `).join('')}
    `;
  } catch (err) {
    console.error('Failed to load quiz history:', err);
  }
}

document.getElementById('btn-start-quiz').addEventListener('click', async () => {
  const btn = document.getElementById('btn-start-quiz');
  btn.textContent = 'Generating quiz...';
  btn.disabled = true;

  try {
    const res = await fetch(`/api/notes/${currentNoteId}/quiz`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    quizQuestions = data.questions;
    currentQuestion = 0;
    quizScore = 0;
    startQuiz();

  } catch (err) {
    alert('Error generating quiz: ' + err.message);
  } finally {
    btn.textContent = 'Start Quiz';
    btn.disabled = false;
  }
});

function startQuiz() {
  document.getElementById('quiz-start').style.display = 'none';
  document.getElementById('quiz-results').style.display = 'none';
  document.getElementById('quiz-questions').style.display = 'block';
  showQuestion();
}

function showQuestion() {
  const q = quizQuestions[currentQuestion];
  quizAnswered = false;

  // Update progress
  const pct = (currentQuestion / quizQuestions.length) * 100;
  document.getElementById('quiz-progress-fill').style.width = pct + '%';
  document.getElementById('quiz-progress-text').textContent = `Question ${currentQuestion + 1} of ${quizQuestions.length}`;

  // Show question
  document.getElementById('quiz-question-text').textContent = q.question;

  // Show options
  const letters = ['A', 'B', 'C', 'D'];
  document.getElementById('quiz-options').innerHTML = q.options.map((option, i) => `
    <button class="quiz-option" onclick="selectAnswer(${i})" id="option-${i}">
      <span class="option-letter">${letters[i]}</span>
      ${option}
    </button>
  `).join('');

  // Hide explanation and next button
  document.getElementById('quiz-explanation').style.display = 'none';
  document.getElementById('btn-next-question').style.display = 'none';
}

function selectAnswer(index) {
  if (quizAnswered) return;
  quizAnswered = true;

  const q = quizQuestions[currentQuestion];
  const options = document.querySelectorAll('.quiz-option');

  // Disable all options
  options.forEach(opt => opt.disabled = true);

  // Show correct and wrong
  options[q.correct].classList.add('correct');
  if (index !== q.correct) {
    options[index].classList.add('wrong');
  } else {
    quizScore++;
  }

  // Show explanation
  const explanationEl = document.getElementById('quiz-explanation');
  explanationEl.innerHTML = `<strong>Explanation:</strong> ${q.explanation}`;
  explanationEl.style.display = 'block';

  // Show next button or finish
  const nextBtn = document.getElementById('btn-next-question');
  nextBtn.style.display = 'block';

  if (currentQuestion === quizQuestions.length - 1) {
    nextBtn.textContent = 'See Results';
  } else {
    nextBtn.textContent = 'Next Question';
  }
}

document.getElementById('btn-next-question').addEventListener('click', () => {
  currentQuestion++;
  if (currentQuestion < quizQuestions.length) {
    showQuestion();
  } else {
    showResults();
  }
});

async function showResults() {
  document.getElementById('quiz-questions').style.display = 'none';
  document.getElementById('quiz-results').style.display = 'block';

  const total = quizQuestions.length;
  const pct = Math.round((quizScore / total) * 100);

  document.getElementById('quiz-score').textContent = `${quizScore}/${total}`;

  let label = '';
  if (pct === 100) label = 'Perfect score! Outstanding work! 🎉';
  else if (pct >= 80) label = 'Great job! You know this material well! 👏';
  else if (pct >= 60) label = 'Good effort! Keep studying! 💪';
  else label = 'Keep practicing! You\'ll get there! 📚';

  document.getElementById('quiz-score-label').textContent = label;

  // Save score to database
  try {
    await fetch(`/api/notes/${currentNoteId}/quiz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score: quizScore, total })
    });
  } catch (err) {
    console.error('Failed to save quiz score:', err);
  }
}

document.getElementById('btn-retake-quiz').addEventListener('click', () => {
  document.getElementById('quiz-results').style.display = 'none';
  document.getElementById('quiz-start').style.display = 'block';
  loadQuizHistory();
});

function showProcessing(label) {
  document.getElementById('tab-file').style.display = 'none';
  document.getElementById('tab-text').style.display = 'none';
  document.getElementById('processing').style.display = 'block';
  document.getElementById('processing-label').textContent = label;
  document.getElementById('progress-fill').style.width = '10%';
}

function setProgress(pct, label) {
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('processing-label').textContent = label;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

function escapeText(text) {
  return text.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}