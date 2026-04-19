require('dotenv').config();
const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic();

async function summarizeNotes(content) {
  console.log('Claude is summarizing your notes...');
  const response = await client.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `You are a helpful study assistant. Summarize the following notes in a clear and concise way. 
      Focus on the key concepts and main points. Keep it under 200 words.
      
      Notes:
      ${content}`
    }]
  });
  return response.content[0].text;
}

async function generateFlashcards(content) {
  console.log('Claude is generating flashcards...');
  const response = await client.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 2048,
    messages: [{
      role: 'user',
      content: `You are a helpful study assistant. Generate 5 flashcards from the following notes.
      Return ONLY a JSON array with no extra text, markdown, or backticks.
      Each flashcard must have a "question" and "answer" field.
      
      Example format:
      [
        {"question": "What is X?", "answer": "X is..."},
        {"question": "What is Y?", "answer": "Y is..."}
      ]
      
      Notes:
      ${content}`
    }]
  });
  const rawText = response.content[0].text.trim();
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('Claude did not return valid flashcards');
  return JSON.parse(jsonMatch[0]);
}

async function answerQuestion(content, question) {
  console.log('Claude is answering your question...');
  const response = await client.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `You are a helpful study assistant. Answer the following question based ONLY on the notes provided.
      If the answer is not in the notes, say "I couldn't find that in your notes."
      Keep your answer clear and concise.
      
      Notes:
      ${content}
      
      Question:
      ${question}`
    }]
  });
  return response.content[0].text;
}

async function generateQuiz(content) {
  console.log('Claude is generating quiz questions...');
  const response = await client.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 2048,
    messages: [{
      role: 'user',
      content: `You are a helpful study assistant. Generate 5 multiple choice quiz questions from the following notes.
      Return ONLY a JSON array with no extra text, markdown, or backticks.
      Each question must have these exact fields:
      - "question": the question text
      - "options": an array of exactly 4 answer choices
      - "correct": the index (0-3) of the correct answer
      - "explanation": a brief explanation of why the answer is correct

      Example format:
      [
        {
          "question": "What is X?",
          "options": ["A", "B", "C", "D"],
          "correct": 0,
          "explanation": "X is A because..."
        }
      ]

      Notes:
      ${content}`
    }]
  });

  const rawText = response.content[0].text.trim();
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('Claude did not return valid quiz questions');
  return JSON.parse(jsonMatch[0]);
}

module.exports = { summarizeNotes, generateFlashcards, answerQuestion, generateQuiz };