import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const SESSION_COOKIE = 'session';
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const MAX_BODY_BYTES = 10 * 1024;
const KEY_LENGTH = 64;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
// The only totals a finished game can end with under the current rules.
const VALID_SCORES = [200, 150, 100];
const SQLITE_CONSTRAINT_UNIQUE = 2067;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Returns a Connect-style middleware that serves every `/api/*` route. */
export function createApi(db) {
  const statements = {
    insertUser: db.prepare(
      'INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)',
    ),
    findUser: db.prepare('SELECT id, username, password_hash, salt FROM users WHERE username = ?'),
    insertSession: db.prepare(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    ),
    findSessionUser: db.prepare(`
      SELECT users.id, users.username FROM sessions
      JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    `),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    deleteExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    insertScore: db.prepare('INSERT INTO scores (user_id, score, created_at) VALUES (?, ?, ?)'),
    scoreStats: db.prepare(`
      SELECT COUNT(*) AS gamesPlayed,
             COALESCE(SUM(score), 0) AS totalScore,
             MAX(score) AS bestScore
      FROM scores WHERE user_id = ?
    `),
    recentScores: db.prepare(`
      SELECT id, score, created_at AS createdAt FROM scores
      WHERE user_id = ? ORDER BY id DESC LIMIT 5
    `),
  };

  const hashToken = token => createHash('sha256').update(token).digest('hex');

  const readSessionToken = req => {
    for (const part of (req.headers.cookie ?? '').split(';')) {
      const [name, value] = part.trim().split('=');
      if (name === SESSION_COOKIE && value) return value;
    }
    return null;
  };

  const currentUser = req => {
    const token = readSessionToken(req);
    if (!token) return null;
    return statements.findSessionUser.get(hashToken(token), Date.now()) ?? null;
  };

  const requireUser = req => {
    const user = currentUser(req);
    if (!user) throw new HttpError(401, 'Please sign in first.');
    return user;
  };

  const setSessionCookie = (res, value, maxAge) => {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`,
    );
  };

  const endSession = req => {
    const token = readSessionToken(req);
    if (token) statements.deleteSession.run(hashToken(token));
  };

  const startSession = (req, res, userId) => {
    endSession(req);
    statements.deleteExpiredSessions.run(Date.now());
    const token = randomBytes(32).toString('hex');
    statements.insertSession.run(hashToken(token), userId, Date.now() + SESSION_SECONDS * 1000);
    setSessionCookie(res, token, SESSION_SECONDS);
  };

  const readCredentials = body => {
    const { username, password } = body;
    if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) {
      throw new HttpError(400, 'Username must be 3-20 letters, numbers or underscores.');
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      throw new HttpError(400, 'Password must be 8-128 characters.');
    }
    return { username, password };
  };

  const scoreSummary = userId => ({
    stats: statements.scoreStats.get(userId),
    recent: statements.recentScores.all(userId),
  });

  const routes = {
    'GET /api/me': req => {
      const user = currentUser(req);
      return { body: { user: user && { username: user.username } } };
    },

    'POST /api/signup': async (req, res, body) => {
      const { username, password } = readCredentials(body);
      const salt = randomBytes(16).toString('hex');
      const hash = (await scryptAsync(password, salt, KEY_LENGTH)).toString('hex');

      let userId;
      try {
        userId = statements.insertUser.run(username, hash, salt, Date.now()).lastInsertRowid;
      } catch (error) {
        if (error.errcode === SQLITE_CONSTRAINT_UNIQUE) {
          throw new HttpError(409, 'That username is already taken.');
        }
        throw error;
      }

      startSession(req, res, userId);
      return { status: 201, body: { user: { username } } };
    },

    'POST /api/signin': async (req, res, body) => {
      const { username, password } = readCredentials(body);
      const user = statements.findUser.get(username);
      // Hash even for unknown users so response time does not reveal which names exist.
      const hash = await scryptAsync(password, user?.salt ?? 'unknown-user', KEY_LENGTH);
      if (!user || !timingSafeEqual(hash, Buffer.from(user.password_hash, 'hex'))) {
        throw new HttpError(401, 'Wrong username or password.');
      }

      startSession(req, res, user.id);
      return { body: { user: { username: user.username } } };
    },

    'POST /api/signout': (req, res) => {
      endSession(req);
      setSessionCookie(res, '', 0);
      return { status: 204 };
    },

    'GET /api/scores': req => ({ body: scoreSummary(requireUser(req).id) }),

    'POST /api/scores': (req, res, body) => {
      const user = requireUser(req);
      // The client names the player it scored for, so a session swapped in
      // another tab cannot receive this game.
      if (body.username !== user.username) {
        throw new HttpError(409, 'You are signed in as a different player.');
      }
      if (!VALID_SCORES.includes(body.score)) {
        throw new HttpError(400, 'Invalid score.');
      }
      statements.insertScore.run(user.id, body.score, Date.now());
      return { status: 201, body: scoreSummary(user.id) };
    },
  };

  return async function api(req, res, next) {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (!pathname.startsWith('/api/')) return next();

    const send = (status, body) => {
      res.statusCode = status;
      res.setHeader('Cache-Control', 'no-store');
      if (body === undefined) return res.end();
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };

    try {
      const route = routes[`${req.method} ${pathname}`];
      if (!route) throw new HttpError(404, 'Not found.');
      const body = req.method === 'POST' ? await readJsonBody(req) : undefined;
      const result = await route(req, res, body);
      send(result.status ?? 200, result.body);
    } catch (error) {
      if (error instanceof HttpError) return send(error.status, { error: error.message });
      console.error(error);
      send(500, { error: 'Something went wrong.' });
    }
  };
}

/** Reads a POST body, rejecting cross-origin, non-JSON and oversized requests. */
async function readJsonBody(req) {
  const { origin, host } = req.headers;
  if (origin && URL.parse(origin)?.host !== host) {
    throw new HttpError(403, 'Cross-origin requests are not allowed.');
  }
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new HttpError(415, 'Content-Type must be application/json.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large.');

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid JSON.');
  }
  return body;
}
