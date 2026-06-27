require('dotenv').config();
const express    = require('express');
const http       = require('http');
const dns        = require('node:dns');
const net        = require('net');
const { Server } = require('socket.io');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const fs         = require('fs');
const path       = require('path');
const rateLimit  = require('express-rate-limit');
const cron       = require('node-cron');
const jwt        = require('jsonwebtoken');

// Force IPv4 preference to prevent ETIMEDOUT/ENETUNREACH errors on networks with poor IPv6 support
dns.setDefaultResultOrder('ipv4first');

const routes  = require('./routes/index');
const { query } = require('./config/database');

const app    = express();
// Trust a single proxy hop (React dev server proxy / reverse proxy scenario)
app.set('trust proxy', 1);
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true },
});
app.set('io', io);

// ── MIDDLEWARE ──────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  // Fixes "Cross-Origin-Opener-Policy policy would block the window.postMessage call"
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  // Allow Google scripts to load for Auth
  contentSecurityPolicy: false, 
}));
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? [process.env.FRONTEND_URL]
    : ['http://localhost:3000','http://localhost:5000'],
  credentials: true,
  methods: ['GET','POST','PUT','DELETE','PATCH','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 150,
  message: { success:false, message:'Too many requests, slow down.' },
});
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15 });
app.use('/api/', limiter);
app.use('/api/auth/login',    authLimiter);
app.use('/api/auth/register', authLimiter);

app.use(express.json({ limit:'10mb' }));
app.use(express.urlencoded({ extended:true, limit:'10mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Serve uploaded files
const ensureFolder = (folderPath) => {
  if (!fs.existsSync(folderPath)) fs.mkdirSync(folderPath, { recursive: true });
};

ensureFolder(path.join(__dirname, '..', 'uploads', 'documents'));
ensureFolder(path.join(__dirname, '..', 'uploads', 'properties'));
ensureFolder(path.join(__dirname, '..', 'uploads', 'videos'));
ensureFolder(path.join(__dirname, '..', 'uploads', 'profiles'));

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { maxAge:'7d' }));

// ── AUTH MIDDLEWARE ──────────────────────────────────
const authenticateRequest = (req, res, next) => {
  // Define public routes that don't require a token
  const publicPaths = ['/auth/login', '/auth/register', '/auth/google', '/auth/verify-otp', '/auth/resend-otp', '/health'];
  if (publicPaths.some(path => req.path.startsWith(path))) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please login.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Session expired or invalid token.' });
  }
};

app.use('/api', authenticateRequest, routes);

// 404
app.use((req, res) => res.status(404).json({ success:false, message:`Not found: ${req.method} ${req.path}` }));

// Error handler
app.use((err, req, res, next) => {
  console.error('Server Error Trace:', err); // Log the full error to your terminal for debugging
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ success:false, message:'File too large (max 10MB)' });
  if (err.message?.includes('Invalid file type')) return res.status(400).json({ success:false, message: err.message });
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Server error' : err.message,
  });
});

// ── SOCKET.IO ────────────────────────────────────────
const onlineUsers = new Map(); // userId -> socketId

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Auth required'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await query('SELECT id, full_name, role FROM users WHERE id=$1 AND is_active=TRUE', [decoded.id]);
    if (!rows.length) return next(new Error('User not found'));
    socket.user = rows[0];
    next();
  } catch { next(new Error('Invalid token')); }
});

io.on('connection', (socket) => {
  const { id: userId, full_name } = socket.user;
  onlineUsers.set(userId, socket.id);
  socket.broadcast.emit('user:online', { userId });
  console.log(`🔌 ${full_name} connected`);

  // Join a conversation room
  socket.on('conv:join', async (convId) => {
    const { rows } = await query(
      'SELECT id FROM conversations WHERE id=$1 AND (tenant_id=$2 OR landlord_id=$2)',
      [convId, userId]
    );
    if (rows.length) socket.join(`conv:${convId}`);
  });

  socket.on('conv:leave', (convId) => socket.leave(`conv:${convId}`));

  // Real-time message (also saved via REST, but emit instantly)
  socket.on('msg:send', async ({ convId, body }) => {
    if (!body?.trim()) return;
    try {
      const { rows: convRows } = await query(
        'SELECT * FROM conversations WHERE id=$1 AND (tenant_id=$2 OR landlord_id=$2)',
        [convId, userId]
      );
      if (!convRows.length) return;

      const { rows: msgRows } = await query(
        'INSERT INTO messages (conversation_id,sender_id,body) VALUES ($1,$2,$3) RETURNING *',
        [convId, userId, body.trim()]
      );
      await query("UPDATE conversations SET last_message=$1, last_message_at=NOW() WHERE id=$2", [body.substring(0,100), convId]);

      const msg = { ...msgRows[0], sender_name: full_name };
      io.to(`conv:${convId}`).emit('msg:new', msg);

      const c = convRows[0];
      const recipientId = c.tenant_id === userId ? c.landlord_id : c.tenant_id;
      const recipientSocket = onlineUsers.get(recipientId);
      if (recipientSocket) {
        io.to(recipientSocket).emit('notification:new', {
          title: `Message from ${full_name}`,
          body: body.substring(0, 80),
          type: 'message',
        });
      }
    } catch (err) { console.error('Socket msg error:', err.message); }
  });

  socket.on('msg:typing', ({ convId, isTyping }) => {
    socket.to(`conv:${convId}`).emit('msg:typing', { userId, name: full_name, isTyping });
  });

  socket.on('msg:read', async ({ convId }) => {
    await query("UPDATE messages SET status='read' WHERE conversation_id=$1 AND sender_id!=$2 AND status!='read'", [convId, userId]).catch(()=>{});
    socket.to(`conv:${convId}`).emit('msg:read', { convId, by: userId });
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(userId);
    socket.broadcast.emit('user:offline', { userId });
    console.log(`🔌 ${full_name} disconnected`);
  });
});

// ── CRON ────────────────────────────────────────────
// Clean expired OTPs hourly
cron.schedule('0 * * * *', async () => {
  const { rowCount } = await query('DELETE FROM otps WHERE expires_at < NOW() OR used=TRUE').catch(()=>({rowCount:0}));
  if (rowCount) console.log(`🧹 Cleaned ${rowCount} OTPs`);
});

// Clean revoked refresh tokens daily at 3am
cron.schedule('0 3 * * *', async () => {
  const { rowCount } = await query('DELETE FROM refresh_tokens WHERE expires_at < NOW() OR revoked=TRUE').catch(()=>({rowCount:0}));
  if (rowCount) console.log(`🧹 Cleaned ${rowCount} tokens`);
});

// Expire agreements past deadline daily at 6am
cron.schedule('0 6 * * *', async () => {
  const { rowCount } = await query(
    "UPDATE agreements SET status='expired' WHERE expires_at < NOW() AND status NOT IN ('signed_both','rejected','expired')"
  ).catch(()=>({rowCount:0}));
  if (rowCount) console.log(`⏰ Expired ${rowCount} agreements`);
});

// ── START ────────────────────────────────────────────
function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = net.createServer()
      .once('error', () => resolve(false))
      .once('listening', () => tester.close(() => resolve(true)))
      .listen(port, '0.0.0.0');
  });
}

async function startServer() {
  const port = parseInt(process.env.PORT, 10) || 5000;
  const free = await isPortFree(port);

  if (!free) {
    console.error(`Port ${port} is already in use. Please stop the other process or update PORT in server/.env and client/package.json.`);
    process.exit(1);
  }

  server.listen(port, () => {
    console.log(`
╔════════════════════════════════════════════╗
║      NYUMBA v2 — API SERVER RUNNING        ║
╠════════════════════════════════════════════╣
║  Port    : ${port}                              ║
║  Owner   : Okuku Brian Okoth               ║
║  Contact : okukubrian743@gmail.com         ║
╠════════════════════════════════════════════╣
║  API     : http://localhost:${port}/api         ║
║  Health  : http://localhost:${port}/api/health  ║
╚════════════════════════════════════════════╝
  `);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Please stop the other process or change PORT in .env.`);
    }
    console.error(err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('unhandledRejection', (r) => console.error('Unhandled rejection:', r));

module.exports = { app, server, io };
