const express = require('express');
const multer  = require('multer');
const fs      = require('fs');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');

const authCtrl      = require('../controllers/auth');
const propsCtrl     = require('../controllers/properties');
const msgsCtrl      = require('../controllers/messages');
const agreeCtrl     = require('../controllers/agreements');
const usersCtrl     = require('../controllers/users');

const { authenticate, optionalAuth, requireAdmin, requireLandlord } = require('../middleware/auth');
const mediaUpload = require('../middleware/mediaUpload'); // Import the new media upload middleware

const router = express.Router();

// ── FILE UPLOAD ──────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isDoc = ['national_id_doc','ownership_doc'].includes(file.fieldname);
    const folder = path.join(__dirname, '..', 'uploads', isDoc ? 'documents' : 'properties');
    fs.mkdirSync(folder, { recursive: true });
    cb(null, folder);
  },
  filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname).toLowerCase()}`),
});
const fileFilter = (req, file, cb) => {
  const isDoc = ['national_id_doc','ownership_doc'].includes(file.fieldname);
  const imageExts = ['.jpg','.jpeg','.png','.webp'];
  const docExts = [...imageExts, '.pdf'];
  const mediaExts = [...imageExts, '.mp4', '.mov', '.webm', '.m4v', '.ogg', '.avi'];
  const ok = isDoc ? docExts : mediaExts;
  ok.includes(path.extname(file.originalname).toLowerCase())
    ? cb(null, true)
    : cb(new Error('Invalid file type'));
};
const upload = multer({ storage, fileFilter, limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE)||10*1024*1024 } });

// ── VALIDATION ────────────────────────────────────────
const validate = (rules) => [
  ...rules,
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ success:false, message:'Validation failed', errors: errors.array().map(e=>({field:e.path,msg:e.msg})) });
    next();
  }
];

// ────────────────────────────────────────────────────
// AUTH  /api/auth
// ────────────────────────────────────────────────────
router.post('/auth/register', validate([
  body('phone').matches(/^\+?[0-9]{10,15}$/).withMessage('Invalid phone'),
  body('full_name').trim().isLength({min:2,max:100}).withMessage('Full name required'),
  body('role').optional().isIn(['tenant','landlord']),
  body('password').optional().isLength({min:8}).withMessage('Password min 8 chars'),
]), authCtrl.register);

router.post('/auth/login', validate([
  body('phone').notEmpty().withMessage('Phone required'),
]), authCtrl.login);

router.post('/auth/google', validate([
  body('id_token').notEmpty().withMessage('Google credential required'),
  body('role').optional().isIn(['tenant','landlord']),
]), authCtrl.googleLogin);

const requirePhoneOrEmail = body().custom((value, { req }) => {
  if (!req.body.phone && !req.body.email) throw new Error('Phone or email required');
  return true;
});

router.post('/auth/verify-otp', validate([
  requirePhoneOrEmail,
  body('code').isLength({min:6,max:6}).withMessage('6-digit OTP required'),
]), authCtrl.verifyOTP);

router.post('/auth/resend-otp', validate([
  requirePhoneOrEmail,
]), authCtrl.resendOTP);
router.post('/auth/refresh',     authCtrl.refresh);
router.post('/auth/logout',      authCtrl.logout);
router.get ('/auth/me',          authenticate, authCtrl.me);
router.put ('/auth/password',    authenticate, validate([
  body('newPassword').isLength({min:8}).withMessage('New password min 8 chars'),
]), authCtrl.changePassword);

// KYC doc upload
router.post('/auth/kyc', authenticate, upload.fields([
  { name:'national_id_doc', maxCount:1 },
  { name:'ownership_doc',   maxCount:1 },
]), usersCtrl.uploadKYC);
router.post('/auth/kyc/scan', authenticate, upload.single('national_id_doc'), usersCtrl.scanKYC);

// ────────────────────────────────────────────────────
// PROPERTIES  /api/properties
// ────────────────────────────────────────────────────
router.get ('/properties',             optionalAuth, propsCtrl.list);
router.get ('/properties/neighborhoods', propsCtrl.neighborhoods);
router.get ('/properties/saved',       authenticate, propsCtrl.getSaved);
router.get ('/properties/mine',        authenticate, requireLandlord, propsCtrl.myProperties);
router.get ('/properties/:id',         optionalAuth, propsCtrl.get);

router.post('/properties', authenticate, requireLandlord, validate([
  body('title').trim().isLength({min:5,max:300}).withMessage('Title required'),
  body('property_type').isIn(['bedsitter','studio','1_bedroom','2_bedroom','3_bedroom','4_bedroom_plus','townhouse','bungalow']).withMessage('Invalid type'),
  body('address').trim().notEmpty().withMessage('Address required'),
  body('neighborhood').trim().notEmpty().withMessage('Neighborhood required'),
  body('rent_amount').isFloat({min:500}).withMessage('Rent must be at least KSh 500'),
]), mediaUpload.fields([ // Use mediaUpload for property creation
  { name: 'images', maxCount: 10 },
  { name: 'videos', maxCount: 3 }
]), propsCtrl.createProperty); // Changed to propsCtrl.createProperty

router.put   ('/properties/:id',        authenticate, propsCtrl.update);
router.delete('/properties/:id',        authenticate, propsCtrl.remove);
router.post  ('/properties/:id/save',   authenticate, propsCtrl.toggleSave);
router.post  ('/properties/:id/flag',   authenticate, validate([body('reason').notEmpty()]), propsCtrl.flag);
router.post  ('/properties/:id/review', authenticate, validate([body('rating').isInt({min:1,max:5})]), propsCtrl.addReview);

// ────────────────────────────────────────────────────
// MESSAGES  /api/messages
// ────────────────────────────────────────────────────
router.get ('/messages/conversations',         authenticate, msgsCtrl.getConversations);
router.get ('/messages/conversations/:id',     authenticate, msgsCtrl.getMessages);
router.post('/messages/start',                 authenticate, validate([body('property_id').isUUID()]), msgsCtrl.startConversation);
router.post('/messages/conversations/:id/send',authenticate, validate([body('body').trim().notEmpty()]), msgsCtrl.sendMessage);
router.post('/messages/viewing',               authenticate, validate([
  body('property_id').isUUID(),
  body('preferred_date').isDate().withMessage('Valid date required'),
]), msgsCtrl.requestViewing);
router.put ('/messages/viewing/:id',           authenticate, requireLandlord, msgsCtrl.updateViewingStatus);
router.get ('/notifications',                  authenticate, msgsCtrl.getNotifications);
router.post('/notifications/read',             authenticate, msgsCtrl.markNotificationsRead);

// ────────────────────────────────────────────────────
// AGREEMENTS  /api/agreements
// ────────────────────────────────────────────────────
router.get ('/agreements',      authenticate, agreeCtrl.list);
router.get ('/agreements/:id',  authenticate, agreeCtrl.get);
router.post('/agreements',      authenticate, requireLandlord, validate([
  body('property_id').isUUID(),
  body('tenant_id').isUUID(),
  body('title').trim().notEmpty(),
  body('terms').trim().isLength({min:50}).withMessage('Terms must be at least 50 characters'),
  body('rent_amount').isFloat({min:1}).withMessage('Rent amount required'),
  body('start_date').isDate().withMessage('Start date required'),
]), agreeCtrl.create);
router.put ('/agreements/:id',         authenticate, requireLandlord, agreeCtrl.update);
router.post('/agreements/:id/sign',    authenticate, validate([body('signature').trim().notEmpty().withMessage('Signature required')]), agreeCtrl.sign);
router.post('/agreements/:id/reject',  authenticate, agreeCtrl.reject);

// ────────────────────────────────────────────────────
// USERS  /api/users
// ────────────────────────────────────────────────────
router.get ('/users/:id',          usersCtrl.getProfile);
router.put ('/users/me',           authenticate, usersCtrl.updateProfile);
router.post('/users/me/avatar',    authenticate, upload.single('avatar'), usersCtrl.updateAvatar);
router.get ('/users/me/dashboard', authenticate, usersCtrl.getDashboard);

// ────────────────────────────────────────────────────
// ADMIN  /api/admin
// ────────────────────────────────────────────────────
router.get ('/admin/dashboard',            authenticate, requireAdmin, usersCtrl.adminDashboard);
router.get ('/admin/users',                authenticate, requireAdmin, usersCtrl.adminListUsers);
router.post('/admin/kyc/:userId',          authenticate, requireAdmin, usersCtrl.adminReviewKYC);
router.post('/admin/listings/:propertyId', authenticate, requireAdmin, usersCtrl.adminReviewListing);
router.post('/admin/users/:userId/ban',    authenticate, requireAdmin, usersCtrl.adminBanUser);
router.get ('/admin/kyc/pending',          authenticate, requireAdmin, usersCtrl.adminGetPendingKYC);
router.get ('/admin/listings/pending',     authenticate, requireAdmin, usersCtrl.adminGetPendingListings);
router.get ('/admin/flags',                authenticate, requireAdmin, usersCtrl.adminGetFlags);
router.post('/admin/flags/:propertyId/resolve', authenticate, requireAdmin, usersCtrl.adminResolveFlag);

// ── HEALTH ──
router.get('/health', async (req, res) => {
  const { query } = require('../config/database');
  try {
    await query('SELECT 1');
    res.json({ status:'healthy', service:'Nyumba API v2', owner:'Okuku Brian Okoth', contact:'okukubrian743@gmail.com', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status:'unhealthy' });
  }
});

module.exports = router;
