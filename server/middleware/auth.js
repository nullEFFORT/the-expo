import { getSession } from '../db.js';

export function requireSession(req, res, next) {
  const token = req.headers['x-session-token'] || req.query.token;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  const session = getSession(token);
  if (!session) return res.status(401).json({ error: 'Invalid or expired session' });
  req.playerId = session.playerId;
  req.sessionToken = token;
  next();
}
