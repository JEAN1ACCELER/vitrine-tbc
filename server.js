require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const fs = require('node:fs/promises');
const path = require('node:path');

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const depositRate = 0.3;
const adminSessions = new Map();
const userSessions = new Map();

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function getCookie(req, name) {
  const match = (req.headers.cookie || '').split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(match.indexOf('=') + 1)) : null;
}

function getSession(req) {
  const cookieSession = getCookie(req, 'raiz_session');
  const bearerSession = req.get('authorization')?.startsWith('Bearer ') ? req.get('authorization').slice(7) : null;
  const sessionId = cookieSession || bearerSession;
  return sessionId ? adminSessions.get(sessionId) : null;
}

function hashPassword(password) {
  const crypto = require('node:crypto');
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, encoded) {
  const crypto = require('node:crypto');
  const [algorithm, salt, storedHash] = String(encoded).split(':');
  if (algorithm !== 'scrypt' || !salt || !storedHash) return false;
  const hash = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHash, 'hex');
  return stored.length === hash.length && crypto.timingSafeEqual(stored, hash);
}

function adminOnly(req, res, next) {
  if (!getSession(req)) {
    return res.status(401).json({ error: 'Faça login para acessar esta área.' });
  }
  return next();
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

app.post('/api/login', (req, res) => {
  const user = process.env.ADMIN_USER || 'admin@raiz.com';
  const password = process.env.ADMIN_PASSWORD || process.env.ADMIN_TOKEN;
  if (!password) return res.status(500).json({ error: 'Login administrativo não configurado.' });
  if (typeof req.body?.email !== 'string' || typeof req.body?.password !== 'string') {
    return res.status(400).json({ error: 'Informe e-mail e senha.' });
  }
  if (req.body.email.trim().toLowerCase() !== user.toLowerCase() || req.body.password !== password) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  }
  const crypto = require('node:crypto');
  const sessionId = crypto.randomBytes(32).toString('hex');
  adminSessions.set(sessionId, { user, createdAt: Date.now() });
  res.setHeader('Set-Cookie', `raiz_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800`);
  res.json({ authenticated: true, user });
});

app.post('/api/logout', (req, res) => {
  const sessionId = getCookie(req, 'raiz_session');
  if (sessionId) adminSessions.delete(sessionId);
  res.setHeader('Set-Cookie', 'raiz_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  res.json({ authenticated: false });
});

app.get('/api/me', (req, res) => {
  const session = getSession(req);
  const userSessionId = getCookie(req, 'raiz_user_session');
  const userSession = userSessionId ? userSessions.get(userSessionId) : null;
  res.json({
    authenticated: Boolean(session),
    user: session?.user || null,
    visitorAuthenticated: Boolean(userSession),
    visitor: userSession ? { id: userSession.id, name: userSession.name, email: userSession.email } : null
  });
});

app.post('/api/signup', async (req, res, next) => {
  const { name, email, phone, password } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Preencha nome, e-mail e uma senha com pelo menos 6 caracteres.' });
  }
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const crypto = require('node:crypto');
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rowCount) return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });
    const result = await pool.query(
      'INSERT INTO users (name, email, phone, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, name, email',
      [name.trim(), normalizedEmail, typeof phone === 'string' ? phone.trim() : null, hashPassword(password)]
    );
    const account = result.rows[0];
    const sessionId = crypto.randomBytes(32).toString('hex');
    userSessions.set(sessionId, account);
    res.setHeader('Set-Cookie', `raiz_user_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800`);
    res.status(201).json({ authenticated: true, visitor: account });
  } catch (error) {
    next(error);
  }
});

app.post('/api/user/login', async (req, res, next) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Informe e-mail e senha.' });
  try {
    const result = await pool.query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email.trim().toLowerCase()]);
    if (!result.rowCount || !verifyPassword(password, result.rows[0].password_hash)) {
      return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    }
    const account = { id: result.rows[0].id, name: result.rows[0].name, email: result.rows[0].email };
    const crypto = require('node:crypto');
    const sessionId = crypto.randomBytes(32).toString('hex');
    userSessions.set(sessionId, account);
    res.setHeader('Set-Cookie', `raiz_user_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800`);
    res.json({ authenticated: true, visitor: account });
  } catch (error) {
    next(error);
  }
});

app.post('/api/user/logout', (req, res) => {
  const sessionId = getCookie(req, 'raiz_user_session');
  if (sessionId) userSessions.delete(sessionId);
  res.setHeader('Set-Cookie', 'raiz_user_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  res.json({ authenticated: false });
});

function normalizeTourPayload(body) {
  const textFields = ['name', 'category', 'location', 'description', 'duration', 'imageUrl'];
  if (!body || textFields.some((field) => typeof body[field] !== 'string' || !body[field].trim())) {
    return { error: 'Preencha todos os dados do roteiro.' };
  }
  const name = body.name.trim();
  const category = body.category.trim();
  const location = body.location.trim();
  const description = body.description.trim();
  const duration = body.duration.trim();
  const imageUrl = body.imageUrl.trim();
  if (name.length > 120 || category.length > 60 || location.length > 160 || description.length > 2000 || duration.length > 60) {
    return { error: 'Um ou mais campos excedem o tamanho permitido.' };
  }
  let parsedImageUrl;
  try {
    parsedImageUrl = new URL(imageUrl);
  } catch {
    return { error: 'Informe uma URL de imagem válida.' };
  }
  if (!['http:', 'https:'].includes(parsedImageUrl.protocol)) {
    return { error: 'A imagem deve usar uma URL HTTP ou HTTPS.' };
  }
  const priceCents = Number(body.priceCents);
  const transportPriceCents = Number(body.transportPriceCents);
  const mealPriceCents = Number(body.mealPriceCents);
  const capacityPerDay = Number(body.capacityPerDay);
  if (![priceCents, transportPriceCents, mealPriceCents].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 1000000000)) {
    return { error: 'Informe preços válidos em centavos.' };
  }
  if (!Number.isInteger(capacityPerDay) || capacityPerDay < 1 || capacityPerDay > 10000) {
    return { error: 'A capacidade diária deve estar entre 1 e 10.000 pessoas.' };
  }
  return {
    value: { name, category, location, description, duration, imageUrl, priceCents, transportPriceCents, mealPriceCents, capacityPerDay }
  };
}

function slugify(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'roteiro';
}

app.get('/api/tours', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, name, category, location, description, duration, image_url,
              price_cents, transport_price_cents, meal_price_cents, capacity_per_day
       FROM tours WHERE active = TRUE ORDER BY id`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/tours', adminOnly, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, name, category, location, description, duration, image_url,
              price_cents, transport_price_cents, meal_price_cents, capacity_per_day, active
       FROM tours ORDER BY active DESC, name`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/tours', adminOnly, async (req, res, next) => {
  const parsed = normalizeTourPayload(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const tour = parsed.value;
  const baseSlug = slugify(tour.name);
  try {
    for (let suffix = 1; suffix <= 100; suffix += 1) {
      const slug = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
      const { rows } = await pool.query(
        `INSERT INTO tours
           (slug, name, category, location, description, duration, image_url, price_cents,
            transport_price_cents, meal_price_cents, capacity_per_day)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id, slug, name, category, location, description, duration, image_url,
                   price_cents, transport_price_cents, meal_price_cents, capacity_per_day, active`,
        [slug, tour.name, tour.category, tour.location, tour.description, tour.duration, tour.imageUrl,
          tour.priceCents, tour.transportPriceCents, tour.mealPriceCents, tour.capacityPerDay]
      );
      if (rows.length) return res.status(201).json(rows[0]);
    }
    res.status(409).json({ error: 'Não foi possível gerar um identificador único para esse roteiro.' });
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/tours/:id', adminOnly, async (req, res, next) => {
  const id = Number(req.params.id);
  const parsed = normalizeTourPayload(req.body);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Roteiro inválido.' });
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const tour = parsed.value;
  try {
    const existing = await pool.query('SELECT id FROM tours WHERE id = $1', [id]);
    if (!existing.rowCount) return res.status(404).json({ error: 'Roteiro não encontrado.' });
    const overCapacity = await pool.query(
      `SELECT visit_date FROM reservations
       WHERE tour_id = $1 AND status <> 'cancelled'
       GROUP BY visit_date HAVING SUM(guest_count) > $2 LIMIT 1`,
      [id, tour.capacityPerDay]
    );
    if (overCapacity.rowCount) {
      return res.status(409).json({ error: 'A capacidade não pode ficar abaixo de reservas já registradas.' });
    }
    const { rows } = await pool.query(
      `UPDATE tours SET name = $2, category = $3, location = $4, description = $5, duration = $6,
             image_url = $7, price_cents = $8, transport_price_cents = $9, meal_price_cents = $10,
             capacity_per_day = $11
       WHERE id = $1
       RETURNING id, slug, name, category, location, description, duration, image_url,
                 price_cents, transport_price_cents, meal_price_cents, capacity_per_day, active`,
      [id, tour.name, tour.category, tour.location, tour.description, tour.duration, tour.imageUrl,
        tour.priceCents, tour.transportPriceCents, tour.mealPriceCents, tour.capacityPerDay]
    );
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/tours/:id', adminOnly, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Roteiro inválido.' });
    const { rows } = await pool.query('UPDATE tours SET active = FALSE WHERE id = $1 RETURNING id', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Roteiro não encontrado.' });
    res.json({ ok: true, active: false });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/admin/tours/:id/status', adminOnly, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || typeof req.body?.active !== 'boolean') {
      return res.status(400).json({ error: 'Informe um roteiro e um estado válidos.' });
    }
    const { rows } = await pool.query(
      'UPDATE tours SET active = $2 WHERE id = $1 RETURNING id, active',
      [id, req.body.active]
    );
    if (!rows.length) return res.status(404).json({ error: 'Roteiro não encontrado.' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

app.get('/api/availability', async (req, res, next) => {
  try {
    const tourId = Number(req.query.tourId);
    const date = String(req.query.date || '');
    if (!Number.isInteger(tourId) || !isValidDate(date)) {
      return res.status(400).json({ error: 'Informe um roteiro e uma data válidos.' });
    }
    const { rows } = await pool.query(
      `SELECT t.capacity_per_day,
              COALESCE(SUM(r.guest_count) FILTER (WHERE r.status <> 'cancelled'), 0)::INTEGER AS reserved
       FROM tours t LEFT JOIN reservations r ON r.tour_id = t.id AND r.visit_date = $2
       WHERE t.id = $1 AND t.active = TRUE GROUP BY t.id`,
      [tourId, date]
    );
    if (!rows.length) return res.status(404).json({ error: 'Roteiro não encontrado.' });
    res.json({ capacity: rows[0].capacity_per_day, reserved: rows[0].reserved, available: Math.max(0, rows[0].capacity_per_day - rows[0].reserved) });
  } catch (error) {
    next(error);
  }
});

app.post('/api/reservations', async (req, res, next) => {
  const { tourId, name, email, phone, date, guests, transport, meal } = req.body || {};
  const parsedTourId = Number(tourId);
  const parsedGuests = Number(guests);
  if (!Number.isInteger(parsedTourId) || !isValidDate(date) || new Date(`${date}T00:00:00.000Z`) < new Date(new Date().toISOString().slice(0, 10))) {
    return res.status(400).json({ error: 'Escolha uma data futura e um roteiro válido.' });
  }
  if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || typeof phone !== 'string' || phone.trim().length < 8 || !Number.isInteger(parsedGuests) || parsedGuests < 1 || parsedGuests > 20) {
    return res.status(400).json({ error: 'Confira nome, e-mail, telefone e quantidade de visitantes.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const tourResult = await client.query('SELECT * FROM tours WHERE id = $1 AND active = TRUE', [parsedTourId]);
    if (!tourResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Roteiro não encontrado.' });
    }
    const tour = tourResult.rows[0];
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [String(parsedTourId), date]);
    const bookedResult = await client.query(
      `SELECT COALESCE(SUM(guest_count), 0)::INTEGER AS reserved
       FROM reservations WHERE tour_id = $1 AND visit_date = $2 AND status <> 'cancelled'`,
      [parsedTourId, date]
    );
    const reserved = bookedResult.rows[0].reserved;
    if (reserved + parsedGuests > tour.capacity_per_day) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Restam apenas ${Math.max(0, tour.capacity_per_day - reserved)} vaga(s) para essa data.` });
    }

    const includesTransport = transport === true;
    const includesMeal = meal === true;
    const unitPrice = tour.price_cents + (includesTransport ? tour.transport_price_cents : 0) + (includesMeal ? tour.meal_price_cents : 0);
    const total = unitPrice * parsedGuests;
    const deposit = Math.ceil(total * depositRate);
    const reservation = await client.query(
      `INSERT INTO reservations
         (tour_id, guest_name, email, phone, visit_date, guest_count, unit_price_cents, total_cents, deposit_cents, includes_transport, includes_meal)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, total_cents, deposit_cents, status, payment_status`,
      [parsedTourId, name.trim(), email.trim().toLowerCase(), phone.trim(), date, parsedGuests, unitPrice, total, deposit, includesTransport, includesMeal]
    );
    await client.query('COMMIT');
    res.status(201).json(reservation.rows[0]);
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client?.release();
  }
});

app.get('/api/dashboard', adminOnly, async (_req, res, next) => {
  try {
    const [totals, bookings] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) FILTER (WHERE status <> 'cancelled')::INTEGER AS reservations,
                COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0)::BIGINT AS booked_cents,
                COALESCE(SUM(deposit_cents) FILTER (WHERE payment_status = 'paid' AND status <> 'cancelled'), 0)::BIGINT AS received_cents,
                COALESCE(SUM(deposit_cents) FILTER (WHERE payment_status = 'pending' AND status <> 'cancelled'), 0)::BIGINT AS pending_cents
         FROM reservations`
      ),
      pool.query(
        `SELECT r.id, r.guest_name, r.visit_date, r.guest_count, r.total_cents, r.deposit_cents,
                r.payment_status, r.status, t.name AS tour_name
         FROM reservations r JOIN tours t ON t.id = r.tour_id
         WHERE r.status <> 'cancelled' AND r.visit_date >= CURRENT_DATE
         ORDER BY r.visit_date, r.created_at DESC LIMIT 20`
      )
    ]);
    res.json({ ...totals.rows[0], bookings: bookings.rows });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/reservations/:id', adminOnly, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { action } = req.body || {};
    if (!Number.isInteger(id) || !['mark-paid', 'cancel'].includes(action)) {
      return res.status(400).json({ error: 'Ação inválida.' });
    }
    const result = action === 'mark-paid'
      ? await pool.query("UPDATE reservations SET payment_status = 'paid', status = 'confirmed' WHERE id = $1 AND status <> 'cancelled' RETURNING id", [id])
      : await pool.query("UPDATE reservations SET status = 'cancelled' WHERE id = $1 AND status <> 'cancelled' RETURNING id", [id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Reserva não encontrada ou já cancelada.' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Não foi possível concluir a solicitação.' });
});

async function start() {
  if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL no arquivo .env.');
  if (!process.env.ADMIN_USER && !process.env.ADMIN_TOKEN) throw new Error('Configure ADMIN_USER e ADMIN_PASSWORD ou ADMIN_TOKEN no arquivo .env.');
  const schema = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  app.listen(port, () => console.log(`Vitrine TBC disponível em http://localhost:${port}`));
}

start().catch((error) => {
  console.error('Falha ao iniciar a aplicação:', error.message);
  process.exitCode = 1;
});