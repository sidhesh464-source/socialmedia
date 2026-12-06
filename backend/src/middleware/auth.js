import { auth, db, isFirebaseConfigured } from '../config/firebase.js';

/** Verify Firebase ID tokens with Firebase Admin. Never trust an unverified JWT payload. */
export async function verifyAuth(req, res, next) {
  try {
    if (!isFirebaseConfigured || !auth || !db) {
      return res.status(503).json({ error: 'Backend authentication is not configured. Add Firebase Admin credentials to the Render service.' });
    }
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) return res.status(401).json({ error: 'Authentication required. Please sign in.' });

    const decoded = await auth.verifyIdToken(token);
    const userDoc = await db.collection('users').doc(decoded.uid).get();
    const userData = userDoc.exists ? userDoc.data() : {};
    req.user = {
      uid: decoded.uid,
      email: decoded.email || userData.email || '',
      displayName: userData.displayName || decoded.name || 'Analyst',
      role: userData.role === 'admin' ? 'admin' : 'analyst',
    };
    return next();
  } catch (err) {
    console.error('[Auth Middleware] Firebase token verification failed:', err.message);
    return res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Administrator privileges are required for this action.' });
  }
  return next();
}
