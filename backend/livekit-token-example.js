// Example ONLY — deploy on your secure backend. Secret env e rakho, repo/client e na.
// npm i livekit-server-sdk firebase-admin express
const express = require('express');
const { AccessToken } = require('livekit-server-sdk');
const admin = require('firebase-admin');
admin.initializeApp();
const LIVEKIT_URL = process.env.LIVEKIT_URL || 'wss://videogram-xlswshh0.livekit.cloud'; // public client URL, secret na
const app = express(); app.use(express.json());
// Rate limit: 30 token requests / 10 min / IP+uid (use Redis in production)
const hits = new Map();
function rateLimit(req, res, next) {
  const key = req.ip; const now = Date.now();
  const arr = (hits.get(key) || []).filter(t => now - t < 600000);
  if (arr.length >= 30) return res.status(429).json({ error: 'rate_limited' });
  arr.push(now); hits.set(key, arr); next();
}
// App Check / Play Integrity: verify X-Firebase-AppCheck header in production
// const appCheck = await admin.appCheck().verifyToken(req.headers['x-firebase-appcheck']);
app.use(rateLimit);
app.post('/v1/livekit/token', async (req, res) => {
  try {
    const idToken = (req.headers.authorization || '').replace('Bearer ', '');
    const decoded = await admin.auth().verifyIdToken(idToken);
    const { room, role = 'participant' } = req.body || {};
    if (!room || typeof room !== 'string' || room.length > 80) return res.status(400).json({ error: 'room required' });
    const at = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
      identity: decoded.uid, ttl: '10m',
    });
    at.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true,
      roomAdmin: role === 'host' });
    res.json({ token: await at.toJwt(), url: LIVEKIT_URL, expiresAt: Date.now() + 600000 });
  } catch (e) { res.status(401).json({ error: 'unauthorized' }); }
});
app.listen(process.env.PORT || 8080);
