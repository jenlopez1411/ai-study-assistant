require('dotenv').config();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { usersDb } = require('./database');

const JWT_SECRET = process.env.JWT_SECRET;

async function signup(name, email, password) {
  const existingUser = usersDb.findByEmail(email);
  if (existingUser) {
    throw new Error('An account with this email already exists');
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const userId = usersDb.create(name, email, hashedPassword);
  const token = generateToken(userId);
  return { userId, token };
}

async function login(email, password) {
  const user = usersDb.findByEmail(email);
  if (!user) {
    throw new Error('Invalid email or password');
  }
  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    throw new Error('Invalid email or password');
  }
  const token = generateToken(user.id);
  return { userId: user.id, name: user.name, email: user.email, token };
}

function generateToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
}

module.exports = { signup, login, verifyToken };