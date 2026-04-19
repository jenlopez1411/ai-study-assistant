const { verifyToken } = require('./auth');
const { usersDb } = require('./database');

function requireAuth(req, res, next) {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.redirect('/login.html');
    }
    const decoded = verifyToken(token);
    const user = usersDb.findById(decoded.userId);
    if (!user) {
      return res.redirect('/login.html');
    }
    req.user = user;
    next();
  } catch (error) {
    res.clearCookie('token');
    return res.redirect('/login.html');
  }
}

function requireAuthApi(req, res, next) {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ success: false, error: 'Not logged in' });
    }
    const decoded = verifyToken(token);
    const user = usersDb.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ success: false, error: 'User not found' });
    }
    req.user = user;
    next();
  } catch (error) {
    res.clearCookie('token');
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

module.exports = { requireAuth, requireAuthApi };