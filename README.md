# AI Study Assistant

A full-stack AI-powered study tool built with Node.js and Claude AI. Upload your lecture notes or PDFs and let Claude automatically generate summaries, flashcards, quizzes, and answer your questions.

## Features
- Upload PDF or TXT lecture notes via drag and drop
- Claude AI automatically generates concise summaries
- Auto-generated flashcards with flip interaction
- AI-powered multiple choice quiz generator with scoring
- Ask Claude any question about your notes
- Progress dashboard with Chart.js data visualization
- Secure user authentication with JWT and bcrypt
- Each user has their own private note collection

## Tech Stack
- **Backend:** Node.js, Express
- **AI:** Anthropic Claude API
- **Database:** SQLite with better-sqlite3
- **Authentication:** JWT tokens, bcrypt password hashing
- **Frontend:** Vanilla HTML, CSS, JavaScript, Chart.js

## Getting Started

### Prerequisites
- Node.js v18+
- Anthropic API key from console.anthropic.com

### Installation

1. Clone the repository
2. Run `npm install`
3. Create a `.env` file with:
   - `ANTHROPIC_API_KEY=your_key_here`
   - `JWT_SECRET=your_secret_here`
4. Run `node server.js`
5. Open http://localhost:3001

## How It Works
1. User signs up and logs in securely
2. Upload a PDF or paste lecture notes directly
3. Claude AI generates a summary and flashcards simultaneously
4. User can take an AI-generated multiple choice quiz
5. User can ask any question about their notes
6. Progress dashboard tracks quiz scores and study activity

## API Routes
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/auth/signup | Create new account |
| POST | /api/auth/login | Log in |
| POST | /api/auth/logout | Log out |
| GET | /api/notes | Get all notes |
| POST | /api/notes/text | Create note from text |
| POST | /api/notes/upload | Upload PDF or TXT |
| GET | /api/notes/:id | Get single note |
| DELETE | /api/notes/:id | Delete note |
| POST | /api/notes/:id/ask | Ask Claude a question |
| GET | /api/notes/:id/quiz | Generate quiz |
| POST | /api/notes/:id/quiz | Save quiz score |
| GET | /api/dashboard | Get dashboard data |

## License
MIT
