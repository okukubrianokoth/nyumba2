const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const https = require('https');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { query, getClient } = require('../config/database');
const email = require('../services/email');
const { decryptData } = require('../utils/crypto');

const genOTP = () => crypto.randomInt(100000, 999999).toString();

const fetchGoogleTokenInfo = (idToken) => new Promise((resolve, reject) => {
  const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
  https.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      if (res.statusCode !== 200) return reject(new Error('Invalid Google credential'));
      try {
        resolve(JSON.parse(data));
      } catch (err) {
        reject(err);
      }
    });
  }).on('error', reject);
});

const verifyGoogleToken = async (idToken) => {
  if (!process.env.GOOGLE_CLIENT_ID) throw new Error('Google auth not configured');
  const payload = await fetchGoogleTokenInfo(idToken);
  if (payload.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error('Invalid Google client');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) throw new Error('Invalid Google issuer');
  if (payload.email_verified !== 'true' && payload.email_verified !== true) throw new Error('Google email not verified');
  return payload;
};

const generateGooglePhonePlaceholder = async () => {
  while (true) {
    const candidate = `google_${Math.random().toString(36).slice(2,10)}`;
    const existing = await query('SELECT id FROM users WHERE phone=$1', [candidate]);
    if (!existing.rows.length) return candidate;
  }
};

const signTokens = (userId, role) => ({
  accessToken: jwt.sign({ id: userId, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }),
  refreshToken: jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }),
});

exports.register = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    let { phone, email: userEmail, full_name, password, role = 'tenant' } = req.body;

    if (!['tenant', 'landlord'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }

    // Normalize data
    phone = phone?.trim();
    userEmail = userEmail?.toLowerCase().trim();

    const exists = await client.query('SELECT id FROM users WHERE phone=$1', [phone]);
    if (exists.rows.length) return res.status(409).json({ success: false, message: 'Phone already registered' });

    if (userEmail) {
      const emailExists = await client.query('SELECT id FROM users WHERE email=$1', [userEmail]);
      if (emailExists.rows.length) return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const hash = password ? await bcrypt.hash(password, 12) : null;
    const userId = uuidv4();

    const result = await client.query(`
      INSERT INTO users (id, phone, email, full_name, role, password_hash)
      VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, phone, email, full_name, role, kyc_status
    `, [userId, phone, userEmail || null, full_name, role, hash]);

    const user = result.rows[0];

    if (role === 'landlord') {
      await client.query('INSERT INTO landlord_profiles (user_id, mpesa_phone) VALUES ($1,$2)', [userId, phone]);
    }

    // OTP (use email when available)
    const otp = genOTP();
    const identifier = userEmail || phone;
    const purpose = userEmail ? 'email_verification' : 'phone_verification';
    await client.query(
      "INSERT INTO otps (phone, code, purpose, expires_at) VALUES ($1,$2,$3,NOW()+INTERVAL '10 minutes')",
      [identifier, otp, purpose]
    );

    await client.query('COMMIT');

    // send OTP via email when email provided, otherwise keep for SMS provider
    if (userEmail) {
      email.sendOTP(userEmail, full_name, otp).catch(console.error);
      email.sendWelcome(userEmail, full_name, role).catch(console.error);
    } else {
      // In dev we still log to console for phone OTPs; remove production-friendly emoji
      console.log(`OTP for ${phone}: ${otp}`);
    }

    const tokens = signTokens(userId, role);
    await query(
      "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1,$2,NOW()+INTERVAL '30 days')",
      [userId, tokens.refreshToken]
    );

    res.status(201).json({ success: true, message: 'Account created! Check your phone for OTP.', data: { user, tokens } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Registration failed' });
  } finally {
    client.release();
  }
};

exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;
    const result = await query(
      'SELECT id, phone, email, full_name, role, password_hash, kyc_status, phone_verified, is_active, is_banned, ban_reason FROM users WHERE phone=$1',
      [phone]
    );
    if (!result.rows.length) return res.status(401).json({ success: false, message: 'Invalid phone or password' });

    const user = result.rows[0];
    if (user.is_banned) return res.status(403).json({ success: false, message: `Suspended: ${user.ban_reason}` });
    if (!user.is_active) return res.status(403).json({ success: false, message: 'Account deactivated' });

    if (user.password_hash && password) {
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ success: false, message: 'Invalid phone or password' });
    }

    const tokens = signTokens(user.id, user.role);
    await query("INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1,$2,NOW()+INTERVAL '30 days')", [user.id, tokens.refreshToken]);
    await query('UPDATE users SET last_login_at=NOW() WHERE id=$1', [user.id]);

    const { password_hash, ...safeUser } = user;
    res.json({ success: true, data: { user: safeUser, tokens } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Login failed' });
  }
};

exports.verifyOTP = async (req, res) => {
  try {
    const { phone, email: emailAddr, code, purpose } = req.body;
    const identifier = emailAddr || phone;
    const finalPurpose = purpose || (emailAddr ? 'email_verification' : 'phone_verification');
    const result = await query(
      'SELECT id, code, expires_at, used, attempts FROM otps WHERE phone=$1 AND purpose=$2 AND used=FALSE ORDER BY created_at DESC LIMIT 1',
      [identifier, finalPurpose]
    );
    if (!result.rows.length) return res.status(400).json({ success: false, message: 'No active OTP. Request a new one.' });

    const otp = result.rows[0];
    if (otp.attempts >= 5) return res.status(429).json({ success: false, message: 'Too many attempts. Request a new OTP.' });
    if (new Date() > new Date(otp.expires_at)) return res.status(400).json({ success: false, message: 'OTP expired.' });
    if (otp.code !== code) {
      await query('UPDATE otps SET attempts=attempts+1 WHERE id=$1', [otp.id]);
      return res.status(400).json({ success: false, message: `Wrong code. ${4 - otp.attempts} attempts left.` });
    }

    await query('UPDATE otps SET used=TRUE WHERE id=$1', [otp.id]);
    if (finalPurpose === 'phone_verification') {
      await query('UPDATE users SET phone_verified=TRUE WHERE phone=$1', [identifier]);
    } else if (finalPurpose === 'email_verification') {
      await query('UPDATE users SET email_verified=TRUE WHERE email=$1', [identifier]);
    }
    res.json({ success: true, message: 'Verified!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Verification failed' });
  }
};

exports.googleLogin = async (req, res) => {
  try {
    const { id_token: idToken, role = 'tenant' } = req.body;
    if (!idToken) return res.status(400).json({ success: false, message: 'Google credential is required' });

    const payload = await verifyGoogleToken(idToken);
    const emailAddr = payload.email?.toLowerCase();
    if (!emailAddr) return res.status(400).json({ success: false, message: 'Google account email not available' });

    let user = null;
    const existing = await query('SELECT id, phone, email, full_name, role, kyc_status, phone_verified, email_verified, is_active, is_banned, ban_reason FROM users WHERE email=$1', [emailAddr]);
    if (existing.rows.length) {
      user = existing.rows[0];
      if (user.is_banned) return res.status(403).json({ success: false, message: `Suspended: ${user.ban_reason}` });
      if (!user.is_active) return res.status(403).json({ success: false, message: 'Account deactivated' });
      await query('UPDATE users SET last_login_at=NOW() WHERE id=$1', [user.id]);
    } else {
      const phonePlaceholder = await generateGooglePhonePlaceholder();
      const fullName = payload.name || emailAddr.split('@')[0];
      const insert = await query(
        `INSERT INTO users (id, phone, email, full_name, role, email_verified, avatar_url)
         VALUES (uuid_generate_v4(), $1, $2, $3, $4, TRUE, $5)
         RETURNING id, phone, email, full_name, role, kyc_status, phone_verified, email_verified, is_active, is_banned`,
        [phonePlaceholder, emailAddr, fullName, role, payload.picture || null]
      );
      user = insert.rows[0];
      if (role === 'landlord') {
        await query('INSERT INTO landlord_profiles (user_id, mpesa_phone) VALUES ($1,$2)', [user.id, phonePlaceholder]);
      }
      email.sendWelcome(emailAddr, fullName, role).catch(console.error);
    }

    const tokens = signTokens(user.id, user.role);
    await query("INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1,$2,NOW()+INTERVAL '30 days')", [user.id, tokens.refreshToken]);
    res.json({ success: true, data: { user, tokens } });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ success: false, message: err.message?.startsWith('Invalid') ? err.message : 'Google login failed' });
  }
};

exports.resendOTP = async (req, res) => {
  try {
    const { phone, email: emailAddr, purpose } = req.body;
    const identifier = emailAddr || phone;
    const finalPurpose = purpose || (emailAddr ? 'email_verification' : 'phone_verification');
    const recent = await query(
      "SELECT COUNT(*) FROM otps WHERE phone=$1 AND purpose=$2 AND created_at > NOW()-INTERVAL '1 hour'",
      [identifier, finalPurpose]
    );
    if (parseInt(recent.rows[0].count) >= 3) {
      return res.status(429).json({ success: false, message: 'Too many OTP requests. Wait 1 hour.' });
    }
    const otp = genOTP();
    await query("INSERT INTO otps (phone,code,purpose,expires_at) VALUES ($1,$2,$3,NOW()+INTERVAL '10 minutes')", [identifier, otp, finalPurpose]);
    if (emailAddr) {
      email.sendOTP(emailAddr, 'User', otp).catch(console.error);
    } else {
      console.log(`OTP for ${phone}: ${otp}`);
    }
    res.json({ success: true, message: 'OTP sent' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to send OTP' });
  }
};

exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'Refresh token required' });
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const stored = await query('SELECT id FROM refresh_tokens WHERE token=$1 AND revoked=FALSE AND expires_at>NOW()', [refreshToken]);
    if (!stored.rows.length) return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    const userRes = await query('SELECT id, role FROM users WHERE id=$1', [decoded.id]);
    if (!userRes.rows.length) return res.status(401).json({ success: false, message: 'User not found' });
    const tokens = signTokens(userRes.rows[0].id, userRes.rows[0].role);
    await query('UPDATE refresh_tokens SET revoked=TRUE WHERE token=$1', [refreshToken]);
    await query("INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1,$2,NOW()+INTERVAL '30 days')", [userRes.rows[0].id, tokens.refreshToken]);
    res.json({ success: true, data: { tokens } });
  } catch (err) {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
};

exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) await query('UPDATE refresh_tokens SET revoked=TRUE WHERE token=$1', [refreshToken]);
    res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Logout failed' });
  }
};

exports.me = async (req, res) => {
  try {
    const result = await query(`
      SELECT u.id, u.phone, u.email, u.full_name, u.role, u.avatar_url, u.bio,
             u.phone_verified, u.email_verified, u.kyc_status, u.national_id_number,
             u.preferred_areas, u.created_at, u.last_login_at,
             lp.avg_rating, lp.total_reviews, lp.properties_count, lp.response_rate, lp.business_name
      FROM users u LEFT JOIN landlord_profiles lp ON lp.user_id = u.id
      WHERE u.id=$1
    `, [req.user.id]);
    
    const user = result.rows[0];
    if (user && user.national_id_number) {
      user.national_id_number = decryptData(user.national_id_number);
    }
    res.json({ success: true, data: { user } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load profile' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const res2 = await query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
    const user = res2.rows[0];
    if (user.password_hash) {
      const valid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!valid) return res.status(400).json({ success: false, message: 'Current password incorrect' });
    }
    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, req.user.id]);
    await query('UPDATE refresh_tokens SET revoked=TRUE WHERE user_id=$1', [req.user.id]);
    res.json({ success: true, message: 'Password changed. Please log in again.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to change password' });
  }
};
