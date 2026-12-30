/**
 * SQLite Database layer for Arise X Backend
 * Uses Node.js 24+ built-in node:sqlite module
 */
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'arisex.sqlite');
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for high concurrent performance
db.exec('PRAGMA journal_mode = WAL;');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    avatar_color TEXT DEFAULT '#FF0011',
    xp INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_data (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    version INTEGER DEFAULT 2,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const JWT_SECRET = process.env.JWT_SECRET || 'arisex-cyber-secret-key-9921';

// Token generation and verification
export function createToken(userId) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 30); // 30 days
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp })).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  if (signature !== expectedSig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

// Password hashing
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export const dbOps = {
  findUserByEmail(email) {
    const stmt = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1');
    return stmt.get(email);
  },

  findUserById(id) {
    const stmt = db.prepare('SELECT id, name, email, avatar_color, xp, created_at, updated_at FROM users WHERE id = ? LIMIT 1');
    const u = stmt.get(id);
    if (!u) return null;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      avatarColor: u.avatar_color,
      xp: u.xp,
      createdAt: u.created_at,
      updatedAt: u.updated_at,
    };
  },

  createUser({ name, email, password }) {
    const id = crypto.randomUUID();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, password_salt, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, name, email, hash, salt, now, now);

    return {
      id,
      name,
      email,
      avatarColor: '#FF0011',
      xp: 0,
      createdAt: now,
      updatedAt: now,
    };
  },

  verifyCredentials(email, password) {
    const user = this.findUserByEmail(email);
    if (!user) return null;
    const testHash = hashPassword(password, user.password_salt);
    if (testHash !== user.password_hash) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarColor: user.avatar_color,
      xp: user.xp,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    };
  },

  getUserData(userId) {
    const stmt = db.prepare('SELECT version, payload, updated_at FROM user_data WHERE user_id = ? LIMIT 1');
    const row = stmt.get(userId);
    if (!row) return null;
    try {
      return {
        version: row.version,
        data: JSON.parse(row.payload),
        updatedAt: row.updated_at,
      };
    } catch {
      return null;
    }
  },

  saveUserData(userId, payload) {
    const now = new Date().toISOString();
    const jsonStr = JSON.stringify(payload);
    const stmt = db.prepare(`
      INSERT INTO user_data (user_id, version, payload, updated_at)
      VALUES (?, 2, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        payload = excluded.payload,
        updated_at = excluded.updated_at
    `);
    stmt.run(userId, jsonStr, now);

    // Also sync user XP and name in users table if present in payload
    if (payload.user) {
      const uStmt = db.prepare(`
        UPDATE users SET 
          name = COALESCE(?, name),
          avatar_color = COALESCE(?, avatar_color),
          xp = COALESCE(?, xp),
          updated_at = ?
        WHERE id = ?
      `);
      uStmt.run(
        payload.user.name || null,
        payload.user.avatarColor || null,
        typeof payload.user.xp === 'number' ? payload.user.xp : null,
        now,
        userId
      );
    }

    return { success: true, updatedAt: now };
  },
};

export { db };
