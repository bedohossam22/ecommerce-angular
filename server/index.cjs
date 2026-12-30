const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const Database = require('better-sqlite3');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const helmet = require('helmet');

const scrypt = promisify(crypto.scrypt);
const root = path.resolve(__dirname, '..');
const dataDirectory = path.join(__dirname, 'data');
fs.mkdirSync(dataDirectory, { recursive: true });

const database = new Database(process.env.DATABASE_PATH || path.join(dataDirectory, 'atelier.sqlite'));
database.pragma('foreign_keys = ON');
database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal REAL NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS orders_user_date ON orders(user_id, created_at DESC);
`);

function readProducts(file, category, department, prefix) {
  const source = JSON.parse(fs.readFileSync(path.join(root, 'src', 'Data', file), 'utf8'));
  return source.slice(0, 6).map((item, index) => ({
    id: `${prefix}-${index + 1}`,
    imageUrl: item.imageUrl,
    brand: item.brand,
    title: item.title.replace(/\.\.\.$/, ''),
    category,
    department,
    price: item.discountedPrice,
    color: item.color,
    stock: item.quantity,
  }));
}

const products = new Map([
  ...readProducts('Women/women_top.json', 'Women', 'Tops', 'women-top'),
  ...readProducts('Women/women_dress.json', 'Women', 'Dresses', 'women-dress'),
  ...readProducts('Men/men_shirt.json', 'Men', 'Shirts', 'men-shirt'),
  ...readProducts('Men/men_jeans.json', 'Men', 'Denim', 'men-denim'),
].map((product) => [product.id, product]));

const app = express();
const cookieName = 'atelier_session';
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;
const secureCookie = process.env.NODE_ENV === 'production';
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '16kb' }));

function setSessionCookie(response, token) {
  const secure = secureCookie ? '; Secure' : '';
  response.setHeader(
    'Set-Cookie',
    `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(sessionLifetimeMs / 1000)}${secure}`,
  );
}

function clearSessionCookie(response) {
  const secure = secureCookie ? '; Secure' : '';
  response.setHeader(
    'Set-Cookie',
    `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`,
  );
}

function sessionToken(request) {
  const cookie = request.headers.cookie;
  if (!cookie) return null;
  const entry = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  return entry ? entry.slice(cookieName.length + 1) : null;
}

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    isAdmin: Boolean(adminEmail) && row.email.toLowerCase() === adminEmail,
  };
}

function requireAuth(request, response, next) {
  const token = sessionToken(request);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return response.status(401).json({ message: 'Please sign in to continue.' });
  }
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = database.prepare(`
    SELECT users.id, users.name, users.email, sessions.expires_at
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ?
  `).get(tokenHash);
  if (!user || Date.parse(user.expires_at) <= Date.now()) {
    database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    clearSessionCookie(response);
    return response.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
  request.user = publicUser(user);
  request.sessionHash = tokenHash;
  return next();
}

function requireAdmin(request, response, next) {
  if (!adminEmail) {
    return response.status(503).json({ message: 'Admin access is not configured.' });
  }
  if (request.user.email.toLowerCase() !== adminEmail) {
    return response.status(403).json({ message: 'You do not have permission to view admin data.' });
  }
  return next();
}

function validEmail(value) {
  return typeof value === 'string' &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

async function passwordHash(password, salt) {
  return (await scrypt(password, salt, 64)).toString('hex');
}

function startSession(userId, response) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionLifetimeMs);
  database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  database.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(
    crypto.createHash('sha256').update(token).digest('hex'),
    userId,
    expiresAt.toISOString(),
    now.toISOString(),
  );
  setSessionCookie(response, token);
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
});

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));

app.post('/api/auth/signup', authLimiter, async (request, response) => {
  const { name, email, password } = request.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanName || cleanName.length > 80 || !validEmail(cleanEmail)) {
    return response.status(400).json({ message: 'Enter a name and a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return response.status(400).json({ message: 'Your password must be between 10 and 128 characters.' });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await passwordHash(password, salt);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  try {
    database.prepare(`
      INSERT INTO users (id, name, email, password_salt, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, cleanName, cleanEmail, salt, hash, createdAt);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return response.status(409).json({ message: 'An account with that email already exists.' });
    }
    throw error;
  }
  startSession(id, response);
  return response.status(201).json({ id, name: cleanName, email: cleanEmail });
});

app.post('/api/auth/login', authLimiter, async (request, response) => {
  const { email, password } = request.body ?? {};
  if (!validEmail(email) || typeof password !== 'string' || password.length > 128) {
    return response.status(400).json({ message: 'Enter a valid email address and password.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = database.prepare(`
    SELECT id, name, email, password_salt, password_hash FROM users WHERE email = ?
  `).get(normalizedEmail);
  if (!user) return response.status(401).json({ message: 'Email or password is incorrect.' });

  const hash = await passwordHash(password, user.password_salt);
  const expected = Buffer.from(user.password_hash, 'hex');
  const actual = Buffer.from(hash, 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return response.status(401).json({ message: 'Email or password is incorrect.' });
  }
  startSession(user.id, response);
  return response.json(publicUser(user));
});

app.get('/api/auth/me', requireAuth, (request, response) => response.json(request.user));

app.post('/api/auth/logout', requireAuth, (request, response) => {
  database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(request.sessionHash);
  clearSessionCookie(response);
  return response.status(204).end();
});

app.get('/api/admin/customers', requireAuth, requireAdmin, (_request, response) => {
  const rows = database.prepare(`
    SELECT users.id, users.name, users.email, users.created_at,
      COUNT(orders.id) AS order_count,
      COALESCE(SUM(orders.subtotal), 0) AS total_spent,
      MAX(orders.created_at) AS last_order_at
    FROM users
    LEFT JOIN orders ON orders.user_id = users.id
    WHERE LOWER(users.email) != ?
    GROUP BY users.id
    ORDER BY users.created_at DESC
  `).all(adminEmail);
  return response.json(rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    joinedAt: row.created_at,
    orderCount: row.order_count,
    totalSpent: row.total_spent,
    lastOrderAt: row.last_order_at,
  })));
});

app.get('/api/admin/orders', requireAuth, requireAdmin, (_request, response) => {
  const rows = database.prepare(`
    SELECT orders.id, orders.status, orders.items_json, orders.subtotal, orders.created_at,
      users.name AS customer_name, users.email AS customer_email
    FROM orders
    JOIN users ON users.id = orders.user_id
    WHERE LOWER(users.email) != ?
    ORDER BY orders.created_at DESC
  `).all(adminEmail);
  return response.json(rows.map((row) => ({
    id: row.id,
    status: row.status,
    items: JSON.parse(row.items_json),
    subtotal: row.subtotal,
    createdAt: row.created_at,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
  })));
});

const orderStatuses = new Set(['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']);

app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, (request, response) => {
  const { id } = request.params;
  const status = request.body?.status;
  if (typeof id !== 'string' || id.length > 100 || !orderStatuses.has(status)) {
    return response.status(400).json({ message: 'Choose a valid order status.' });
  }

  const existing = database.prepare(`
    SELECT orders.id, orders.status, orders.items_json, orders.subtotal, orders.created_at,
      users.name AS customer_name, users.email AS customer_email
    FROM orders
    JOIN users ON users.id = orders.user_id
    WHERE orders.id = ?
  `).get(id);
  if (!existing) return response.status(404).json({ message: 'Order not found.' });

  database.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  return response.json({
    id: existing.id,
    status,
    items: JSON.parse(existing.items_json),
    subtotal: existing.subtotal,
    createdAt: existing.created_at,
    customerName: existing.customer_name,
    customerEmail: existing.customer_email,
  });
});

app.get('/api/orders', requireAuth, (request, response) => {
  const rows = database.prepare(`
    SELECT id, status, items_json, subtotal, created_at
    FROM orders WHERE user_id = ? ORDER BY created_at DESC
  `).all(request.user.id);
  return response.json(rows.map((row) => ({
    id: row.id,
    status: row.status,
    items: JSON.parse(row.items_json),
    subtotal: row.subtotal,
    createdAt: row.created_at,
  })));
});

app.post('/api/orders', requireAuth, (request, response) => {
  const items = request.body?.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    return response.status(400).json({ message: 'Your order must contain between 1 and 30 items.' });
  }

  const seen = new Set();
  const orderItems = [];
  for (const item of items) {
    if (
      !item ||
      typeof item.productId !== 'string' ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 100 ||
      seen.has(item.productId)
    ) {
      return response.status(400).json({ message: 'One or more order items are invalid.' });
    }
    const product = products.get(item.productId);
    if (!product || item.quantity > product.stock) {
      return response.status(400).json({ message: 'A product is unavailable or the requested quantity is too high.' });
    }
    seen.add(item.productId);
    orderItems.push({
      productId: product.id,
      brand: product.brand,
      title: product.title,
      imageUrl: product.imageUrl,
      category: product.category,
      department: product.department,
      color: product.color,
      price: product.price,
      quantity: item.quantity,
    });
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const order = {
    id: crypto.randomUUID(),
    status: 'placed',
    items: orderItems,
    subtotal,
    createdAt: new Date().toISOString(),
  };
  database.prepare(`
    INSERT INTO orders (id, user_id, status, items_json, subtotal, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    order.id,
    request.user.id,
    order.status,
    JSON.stringify(order.items),
    order.subtotal,
    order.createdAt,
  );
  return response.status(201).json(order);
});

app.use('/api', (_request, response) => response.status(404).json({ message: 'API route not found.' }));
app.use((error, _request, response, _next) => {
  if (response.headersSent) return;
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  if (status === 500) console.error(error);
  return response.status(status).json({
    message: status === 400 ? 'The request body is invalid.' : 'An unexpected server error occurred.',
  });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Atelier API listening on http://localhost:${port}`);
});
