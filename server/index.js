import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dbOps, createToken, verifyToken } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Auth Middleware
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }
  const token = authHeader.split(' ')[1];
  const decoded = verifyToken(token);
  if (!decoded || !decoded.sub) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
  const user = dbOps.findUserById(decoded.sub);
  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }
  req.user = user;
  next();
}

// Health Check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'arise-x-backend', timestamp: new Date().toISOString() });
});

// Auth: Register
app.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, password, initialData } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = dbOps.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = dbOps.createUser({ name, email, password });
    const token = createToken(user.id);

    // Save initial local data if provided by the client
    if (initialData && typeof initialData === 'object') {
      const payload = {
        ...initialData,
        user: {
          ...initialData.user,
          id: user.id,
          name: user.name,
          email: user.email,
        },
      };
      dbOps.saveUserData(user.id, payload);
    }

    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        xp: user.xp,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// Auth: Login
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = dbOps.verifyCredentials(email, password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = createToken(user.id);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        xp: user.xp,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// Auth: Me
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      avatarColor: req.user.avatarColor,
      xp: req.user.xp,
    },
  });
});

// Sync: Pull latest cloud data
app.get('/api/sync', requireAuth, (req, res) => {
  try {
    const cloudData = dbOps.getUserData(req.user.id);
    if (!cloudData) {
      return res.json({ hasData: false, data: null });
    }
    res.json({ hasData: true, data: cloudData });
  } catch (err) {
    console.error('Sync pull error:', err);
    res.status(500).json({ error: 'Failed to retrieve cloud data.' });
  }
});

// Sync: Push local changes to cloud
app.post('/api/sync', requireAuth, (req, res) => {
  try {
    const { data } = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Invalid data payload.' });
    }
    const result = dbOps.saveUserData(req.user.id, data);
    res.json(result);
  } catch (err) {
    console.error('Sync push error:', err);
    res.status(500).json({ error: 'Failed to save cloud data.' });
  }
});

// Serve built frontend in production when dist/ exists
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`⚡ Arise X Backend running on http://localhost:${PORT}`);
});
