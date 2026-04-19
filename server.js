require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const cookieParser = require('cookie-parser');
const { notesDb, flashcardsDb, questionsDb, quizzesDb, dashboardDb } = require('./database');
const { requireAuth, requireAuthApi } = require('./middleware');

const app = express();
const PORT = 3001;

app.use(express.json());
app.use(cookieParser());

// ─── PUBLIC ROUTES (no login needed) ────────────────────────

// Serve login and signup pages publicly
app.get('/login.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/signup.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'signup.html'));
});

// Serve CSS and JS files publicly
app.use('/login.css', express.static(path.join(__dirname, 'public', 'login.css')));
app.use('/login.js', express.static(path.join(__dirname, 'public', 'login.js')));
app.use('/style.css', express.static(path.join(__dirname, 'public', 'style.css')));
app.use('/app.js', express.static(path.join(__dirname, 'public', 'app.js')));

// ─── AUTH ROUTES ─────────────────────────────────────────────

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) throw new Error('All fields are required');
    if (password.length < 6) throw new Error('Password must be at least 6 characters');
    const { userId, token } = await signup(name, email, password);
    res.cookie('token', token, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
    res.json({ success: true, userId });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) throw new Error('Email and password are required');
    const user = await login(email, password);
    res.cookie('token', user.token, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
    res.json({ success: true, name: user.name });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

app.get('/api/auth/me', requireAuthApi, (req, res) => {
  res.json({ success: true, user: req.user });
});

// ─── PROTECTED PAGE ROUTES ───────────────────────────────────

app.get('/', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── NOTES ROUTES ────────────────────────────────────────────

app.get('/api/notes', requireAuthApi, (req, res) => {
  try {
    const notes = notesDb.getAll(req.user.id);
    res.json({ success: true, notes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/notes/:id', requireAuthApi, (req, res) => {
  try {
    const note = notesDb.getById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ success: false, error: 'Note not found' });
    const flashcards = flashcardsDb.getByNoteId(req.params.id);
    const questions = questionsDb.getByNoteId(req.params.id);
    res.json({ success: true, note, flashcards, questions });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'text/plain'];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only PDF and TXT files are allowed'));
  }
});

app.post('/api/notes/upload', requireAuthApi, upload.single('file'), async (req, res) => {
  try {
    const filePath = req.file.path;
    const title = req.body.title || req.file.originalname;
    let content = '';

    if (req.file.mimetype === 'application/pdf') {
      const dataBuffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(dataBuffer);
      content = pdfData.text;
    } else {
      content = fs.readFileSync(filePath, 'utf8');
    }

    if (!content.trim()) throw new Error('Could not extract text from file');

    const noteId = notesDb.create(req.user.id, title, content);
    const [summary, flashcards] = await Promise.all([
      summarizeNotes(content),
      generateFlashcards(content)
    ]);

    notesDb.updateSummary(noteId, summary);
    flashcards.forEach(card => flashcardsDb.create(noteId, card.question, card.answer));
    fs.unlinkSync(filePath);

    res.json({ success: true, noteId, title, summary, flashcards });
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/notes/text', requireAuthApi, async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) throw new Error('Title and content are required');

    const noteId = notesDb.create(req.user.id, title, content);
    const [summary, flashcards] = await Promise.all([
      summarizeNotes(content),
      generateFlashcards(content)
    ]);

    notesDb.updateSummary(noteId, summary);
    flashcards.forEach(card => flashcardsDb.create(noteId, card.question, card.answer));

    res.json({ success: true, noteId, title, summary, flashcards });
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/notes/:id/ask', requireAuthApi, async (req, res) => {
  try {
    const note = notesDb.getById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ success: false, error: 'Note not found' });
    const { question } = req.body;
    if (!question) throw new Error('Question is required');
    const answer = await answerQuestion(note.content, question);
    questionsDb.create(req.params.id, question, answer);
    res.json({ success: true, question, answer });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/notes/:id', requireAuthApi, (req, res) => {
  try {
    const note = notesDb.getById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ success: false, error: 'Note not found' });
    notesDb.delete(req.params.id, req.user.id);
    res.json({ success: true, message: 'Note deleted' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET generate a new quiz for a note
app.get('/api/notes/:id/quiz', requireAuthApi, async (req, res) => {
  try {
    const note = notesDb.getById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ success: false, error: 'Note not found' });

    console.log('Generating quiz for note:', note.title);
    const questions = await generateQuiz(note.content);

    res.json({ success: true, questions });
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST save a completed quiz score
app.post('/api/notes/:id/quiz', requireAuthApi, async (req, res) => {
  try {
    const note = notesDb.getById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ success: false, error: 'Note not found' });

    const { score, total } = req.body;
    if (score === undefined || !total) throw new Error('Score and total are required');

    const quizId = quizzesDb.create(req.params.id, score, total);
    res.json({ success: true, quizId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET quiz history for a note
app.get('/api/notes/:id/quiz/history', requireAuthApi, async (req, res) => {
  try {
    const note = notesDb.getById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ success: false, error: 'Note not found' });

    const history = quizzesDb.getByNoteId(req.params.id);
    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET dashboard data
app.get('/api/dashboard', requireAuthApi, (req, res) => {
  try {
    const counts = dashboardDb.getCounts(req.user.id);
    const averageScore = dashboardDb.getAverageScore(req.user.id);
    const recentQuizzes = dashboardDb.getRecentQuizzes(req.user.id);
    const notesWithScores = dashboardDb.getNotesWithScores(req.user.id);
    const activityByDay = dashboardDb.getActivityByDay(req.user.id);

    res.json({
      success: true,
      counts,
      averageScore,
      recentQuizzes,
      notesWithScores,
      activityByDay
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});