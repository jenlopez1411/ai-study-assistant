const Database = require('better-sqlite3');
const db = new Database('study.db');

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    summary TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
  );

CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
  );
`);

const usersDb = {
  create: (name, email, hashedPassword) => {
    const result = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name, email, hashedPassword);
    return result.lastInsertRowid;
  },
  findByEmail: (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email),
  findById: (id) => db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(id)
};

const notesDb = {
  create: (userId, title, content) => {
    const result = db.prepare('INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)').run(userId, title, content);
    return result.lastInsertRowid;
  },
  updateSummary: (id, summary) => db.prepare('UPDATE notes SET summary = ? WHERE id = ?').run(summary, id),
  getAll: (userId) => db.prepare('SELECT * FROM notes WHERE user_id = ? ORDER BY created_at DESC').all(userId),
  getById: (id, userId) => db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(id, userId),
  delete: (id, userId) => db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(id, userId)
};

const flashcardsDb = {
  create: (noteId, question, answer) => db.prepare('INSERT INTO flashcards (note_id, question, answer) VALUES (?, ?, ?)').run(noteId, question, answer),
  getByNoteId: (noteId) => db.prepare('SELECT * FROM flashcards WHERE note_id = ?').all(noteId)
};

const questionsDb = {
  create: (noteId, question, answer) => db.prepare('INSERT INTO questions (note_id, question, answer) VALUES (?, ?, ?)').run(noteId, question, answer),
  getByNoteId: (noteId) => db.prepare('SELECT * FROM questions WHERE note_id = ?').all(noteId)
};

const quizzesDb = {
  create: (noteId, score, total) => {
    const result = db.prepare('INSERT INTO quizzes (note_id, score, total) VALUES (?, ?, ?)').run(noteId, score, total);
    return result.lastInsertRowid;
  },
  getByNoteId: (noteId) => db.prepare('SELECT * FROM quizzes WHERE note_id = ? ORDER BY created_at DESC').all(noteId)
};

const dashboardDb = {
  // Get total counts for the logged in user
  getCounts: (userId) => {
    const notes = db.prepare('SELECT COUNT(*) as count FROM notes WHERE user_id = ?').get(userId);
    const flashcards = db.prepare(`
      SELECT COUNT(*) as count FROM flashcards 
      WHERE note_id IN (SELECT id FROM notes WHERE user_id = ?)
    `).get(userId);
    const quizzes = db.prepare(`
      SELECT COUNT(*) as count FROM quizzes 
      WHERE note_id IN (SELECT id FROM notes WHERE user_id = ?)
    `).get(userId);
    return {
      notes: notes.count,
      flashcards: flashcards.count,
      quizzes: quizzes.count
    };
  },

  // Get average quiz score
  getAverageScore: (userId) => {
    const result = db.prepare(`
      SELECT AVG(CAST(score AS FLOAT) / total * 100) as avg
      FROM quizzes
      WHERE note_id IN (SELECT id FROM notes WHERE user_id = ?)
    `).get(userId);
    return result.avg ? Math.round(result.avg) : 0;
  },

  // Get recent quiz scores for chart
  getRecentQuizzes: (userId) => {
    return db.prepare(`
      SELECT q.score, q.total, q.created_at, n.title
      FROM quizzes q
      JOIN notes n ON q.note_id = n.id
      WHERE n.user_id = ?
      ORDER BY q.created_at DESC
      LIMIT 10
    `).all(userId);
  },

  // Get notes with their best quiz score
  getNotesWithScores: (userId) => {
    return db.prepare(`
      SELECT n.title, 
        MAX(CAST(q.score AS FLOAT) / q.total * 100) as best_score,
        COUNT(q.id) as quiz_count
      FROM notes n
      LEFT JOIN quizzes q ON n.id = q.note_id
      WHERE n.user_id = ?
      GROUP BY n.id
      ORDER BY best_score DESC
    `).all(userId);
  },

  // Get study activity by day for last 7 days
  getActivityByDay: (userId) => {
    return db.prepare(`
      SELECT DATE(created_at) as day, COUNT(*) as count
      FROM notes
      WHERE user_id = ?
      AND created_at >= DATE('now', '-7 days')
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `).all(userId);
  }
};
module.exports = { usersDb, notesDb, flashcardsDb, questionsDb, quizzesDb, dashboardDb };
