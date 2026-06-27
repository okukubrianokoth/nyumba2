const crypto = require('crypto');

const ENCRYPTION_SECRET = process.env.APP_SECRET || 'nyumba-nairobi-house-hunting-secret-2024';
const algorithm = 'aes-256-cbc';
const key = crypto.scryptSync(ENCRYPTION_SECRET, 'salt', 32);

exports.encryptData = (text) => {
  if (!text) return null;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
};

exports.decryptData = (text) => {
  if (!text || !text.includes(':')) return text;
  try {
    const [ivHex, encrypted] = text.split(':');
    const decipher = crypto.createDecipheriv(algorithm, key, Buffer.from(ivHex, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (e) { return text; }
};
