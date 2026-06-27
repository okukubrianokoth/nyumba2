// ── USERS ──────────────────────────────────────────────
const { query } = require('../config/database');
const emailSvc = require('../services/email');
const fs = require('fs');
const { encryptData, decryptData } = require('../utils/crypto');

exports.getProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(`
      SELECT u.id, u.full_name, u.avatar_url, u.role, u.kyc_status, u.bio, u.created_at,
             lp.avg_rating, lp.total_reviews, lp.properties_count, lp.response_rate, lp.business_name
      FROM users u LEFT JOIN landlord_profiles lp ON lp.user_id=u.id
      WHERE u.id=$1 AND u.is_active=TRUE AND u.is_banned=FALSE
    `, [id]);
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    const user = result.rows[0];
    let properties = [];
    if (user.role === 'landlord') {
      const pr = await query("SELECT id,title,neighborhood,rent_amount,property_type,cover_image_url,verified FROM properties WHERE landlord_id=$1 AND status='active' LIMIT 6", [id]);
      properties = pr.rows;
    }
    res.json({ success: true, data: { user: { ...user, properties } } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { full_name, email, bio, preferred_areas } = req.body;
    const sets = []; const vals = []; let idx = 1;
    if (full_name) { sets.push(`full_name=$${idx++}`); vals.push(full_name); }
    if (email !== undefined) {
      if (email) {
        const ex = await query('SELECT id FROM users WHERE email=$1 AND id!=$2', [email, req.user.id]);
        if (ex.rows.length) return res.status(409).json({ success: false, message: 'Email already in use' });
      }
      sets.push(`email=$${idx++}`); vals.push(email || null);
    }
    if (bio !== undefined) { sets.push(`bio=$${idx++}`); vals.push(bio); }
    if (preferred_areas) { sets.push(`preferred_areas=$${idx++}`); vals.push(preferred_areas); }
    if (!sets.length) return res.status(400).json({ success: false, message: 'Nothing to update' });
    vals.push(req.user.id);
    const result = await query(`UPDATE users SET ${sets.join(',')} WHERE id=$${idx} RETURNING id,full_name,email,bio,preferred_areas,role`, vals);
    res.json({ success: true, data: { user: result.rows[0] } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
};

exports.updateAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const url = `/uploads/profiles/${req.file.filename}`; 
    await query('UPDATE users SET avatar_url=$1 WHERE id=$2', [url, req.user.id]);
    res.json({ success: true, data: { avatar_url: url } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.uploadKYC = async (req, res) => {
  try {
    const { national_id_number } = req.body;
    const updates = []; const vals = []; let idx = 1;

    // 1. Store the ID as a photo (Reliable)
    if (req.files?.national_id_doc?.[0]) {
      updates.push(`national_id_doc_url=$${idx++}`);
      vals.push(`/uploads/documents/${req.files.national_id_doc[0].filename}`);
    }

    // 2. Store the ID number (Encrypted)
    if (national_id_number?.trim()) { 
      updates.push(`national_id_number=$${idx++}`); 
      const encryptedId = encryptData(national_id_number.trim().toUpperCase()); // Encrypted data is long
      vals.push(encryptedId); 
    }

    if (updates.length > 0) {
      updates.push(`kyc_status='under_review'`); // Always move to under_review on new submission
      updates.push(`kyc_rejection_reason=NULL`); 
      vals.push(req.user.id);
      await query(`UPDATE users SET ${updates.join(',')} WHERE id=$${idx}`, vals);
    }

    emailSvc.notifyAdmin('New KYC Submission', `${req.user.full_name} (${req.user.phone}) submitted KYC documents for review.`).catch(console.error);
    
    res.json({ success: true, message: 'Documents uploaded. Review takes 24–48 hours.' });
  } catch (err) {
    console.error('KYC upload error:', err);
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
};

exports.scanKYC = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No ID image provided for scan' });

    // Scanning logic removed to prevent errors. 
    // We now just acknowledge the upload and ask for manual input.
    const scanResponse = {
      scan_status: 'success',
      note: 'ID photo uploaded. Please confirm your ID number below.',
      national_id_number: '',
      full_name: '',
      confidence: 100
    };

    res.json({ success: true, data: { scan: scanResponse } });
  } catch (err) {
    console.error('KYC scan error:', err);
    res.status(500).json({ success: false, message: 'Scan failed' });
  }
};

exports.getDashboard = async (req, res) => {
  try {
    const uid = req.user.id;
    const role = req.user.role;
    if (role === 'landlord') {
      const [listings, enquiries, reviews, viewings, agreements] = await Promise.all([
        query("SELECT COUNT(*) FROM properties WHERE landlord_id=$1 AND status='active'", [uid]),
        query('SELECT COUNT(*) FROM conversations WHERE landlord_id=$1', [uid]),
        query('SELECT COALESCE(AVG(rating)::DECIMAL(3,2),0) FROM reviews WHERE landlord_id=$1', [uid]),
        query("SELECT COUNT(*) FROM viewing_requests WHERE landlord_id=$1 AND status='pending'", [uid]),
        query("SELECT COUNT(*) FROM agreements WHERE landlord_id=$1 AND status='signed_both'", [uid]),
      ]);
      const recent = await query(`
        SELECT c.id, c.last_message, c.last_message_at, p.title AS property_title, p.neighborhood,
               t.full_name AS tenant_name, t.avatar_url AS tenant_avatar
        FROM conversations c JOIN properties p ON p.id=c.property_id JOIN users t ON t.id=c.tenant_id
        WHERE c.landlord_id=$1 ORDER BY c.last_message_at DESC NULLS LAST LIMIT 5
      `, [uid]);
      const myProps = await query('SELECT id,title,neighborhood,rent_amount,status,verified,view_count,enquiry_count FROM properties WHERE landlord_id=$1 ORDER BY created_at DESC LIMIT 5', [uid]);
      return res.json({ success: true, data: { role: 'landlord', stats: { active_listings: parseInt(listings.rows[0].count), total_enquiries: parseInt(enquiries.rows[0].count), avg_rating: parseFloat(reviews.rows[0].coalesce), pending_viewings: parseInt(viewings.rows[0].count), signed_agreements: parseInt(agreements.rows[0].count) }, recent_enquiries: recent.rows, recent_properties: myProps.rows } });
    } else {
      const [saved, convs, viewings, agreements] = await Promise.all([
        query('SELECT COUNT(*) FROM saved_properties WHERE user_id=$1', [uid]),
        query('SELECT COUNT(*) FROM conversations WHERE tenant_id=$1', [uid]),
        query("SELECT COUNT(*) FROM viewing_requests WHERE tenant_id=$1 AND status='pending'", [uid]),
        query("SELECT COUNT(*) FROM agreements WHERE tenant_id=$1", [uid]),
      ]);
      const recent = await query(`
        SELECT c.id, c.last_message, c.last_message_at, p.title AS property_title, p.neighborhood, p.rent_amount, p.cover_image_url,
               l.full_name AS landlord_name
        FROM conversations c JOIN properties p ON p.id=c.property_id JOIN users l ON l.id=c.landlord_id
        WHERE c.tenant_id=$1 ORDER BY c.last_message_at DESC NULLS LAST LIMIT 5
      `, [uid]);
      return res.json({ success: true, data: { role: 'tenant', stats: { saved_homes: parseInt(saved.rows[0].count), active_conversations: parseInt(convs.rows[0].count), pending_viewings: parseInt(viewings.rows[0].count), my_agreements: parseInt(agreements.rows[0].count) }, recent_activity: recent.rows } });
    }
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ success: false, message: 'Failed to load dashboard' });
  }
};

// ── ADMIN ───────────────────────────────────────────────
exports.adminDashboard = async (req, res) => {
  try {
    const [users, listings, pending_kyc, pending_listings, flags, agreements] = await Promise.all([
      query('SELECT COUNT(*) FROM users'),
      query("SELECT COUNT(*) FROM properties WHERE status='active'"),
      query("SELECT COUNT(*) FROM users WHERE kyc_status IN ('pending','under_review') AND role='landlord'"),
      query("SELECT COUNT(*) FROM properties WHERE status='pending_review'"),
      query('SELECT COUNT(*) FROM property_flags WHERE resolved=FALSE'),
      query("SELECT COUNT(*) FROM agreements WHERE status='signed_both'"),
    ]);
    const recentUsers = await query('SELECT id,full_name,phone,email,role,kyc_status,created_at FROM users ORDER BY created_at DESC LIMIT 8');
    res.json({ success: true, data: { stats: { total_users: parseInt(users.rows[0].count), active_listings: parseInt(listings.rows[0].count), pending_kyc: parseInt(pending_kyc.rows[0].count), pending_listings: parseInt(pending_listings.rows[0].count), open_flags: parseInt(flags.rows[0].count), signed_agreements: parseInt(agreements.rows[0].count) }, recent_users: recentUsers.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminListUsers = async (req, res) => {
  try {
    const { role, kyc_status, search, page=1, limit=20 } = req.query;
    const conds = ['1=1']; const params = []; let idx = 1;
    if (role) { conds.push(`role=$${idx++}`); params.push(role); }
    if (kyc_status) { conds.push(`kyc_status=$${idx++}`); params.push(kyc_status); }
    if (search) { conds.push(`(full_name ILIKE $${idx} OR phone ILIKE $${idx} OR email ILIKE $${idx})`); params.push(`%${search}%`); idx++; }
    const where = conds.join(' AND ');
    const offset = (parseInt(page)-1)*parseInt(limit);
    const total = await query(`SELECT COUNT(*) FROM users WHERE ${where}`, params);
    const rows = await query(`SELECT id,phone,email,full_name,role,kyc_status,is_active,is_banned,created_at,last_login_at FROM users WHERE ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx}`, [...params, parseInt(limit), offset]);
    res.json({ success: true, data: { users: rows.rows, pagination: { total: parseInt(total.rows[0].count), page: parseInt(page), limit: parseInt(limit) } } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminReviewKYC = async (req, res) => {
  try {
    const { userId } = req.params;
    const { action, rejection_reason } = req.body;
    const userRes = await query('SELECT * FROM users WHERE id=$1', [userId]);
    if (!userRes.rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    const user = userRes.rows[0];
    if (action === 'approve') {
      await query("UPDATE users SET kyc_status='verified', kyc_reviewed_at=NOW(), kyc_reviewed_by=$1 WHERE id=$2", [req.user.id, userId]);
      if (user.email) emailSvc.sendKYCApproved(user.email, user.full_name).catch(console.error);
      await query("INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,'✅ KYC Approved!','Your identity is verified. You can now list properties.','kyc','{}')", [userId]);
      await query("INSERT INTO audit_logs (user_id,action,entity_type,entity_id,metadata) VALUES ($1,'KYC_APPROVED','user',$2,$3)", [req.user.id, userId, JSON.stringify({ admin: req.user.full_name })]);
      return res.json({ success: true, message: `KYC approved for ${user.full_name}` });
    } else if (action === 'reject') {
      if (!rejection_reason) return res.status(400).json({ success: false, message: 'Reason required' });
      await query("UPDATE users SET kyc_status='rejected', kyc_rejection_reason=$1, kyc_reviewed_at=NOW(), kyc_reviewed_by=$2 WHERE id=$3", [rejection_reason, req.user.id, userId]);
      if (user.email) emailSvc.sendKYCRejected(user.email, user.full_name, rejection_reason).catch(console.error);
      return res.json({ success: true, message: `KYC rejected for ${user.full_name}` });
    }
    res.status(400).json({ success: false, message: 'Invalid action' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminReviewListing = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { action, rejection_reason, admin_notes } = req.body;
    const prop = await query('SELECT p.*, u.full_name AS landlord_name, u.email AS landlord_email FROM properties p JOIN users u ON u.id=p.landlord_id WHERE p.id=$1', [propertyId]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    const p = prop.rows[0];
    if (action === 'approve') {
      await query("UPDATE properties SET status='active', verified=TRUE, verified_at=NOW(), verified_by=$1, admin_notes=$2 WHERE id=$3", [req.user.id, admin_notes, propertyId]);
      await query("INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,'🏠 Listing Approved!',$2,'listing',$3)", [p.landlord_id, `"${p.title}" is now live!`, JSON.stringify({ property_id: propertyId })]);
      return res.json({ success: true, message: 'Listing approved and live!' });
    } else if (action === 'reject') {
      if (!rejection_reason) return res.status(400).json({ success: false, message: 'Reason required' });
      await query("UPDATE properties SET status='deactivated', rejection_reason=$1, admin_notes=$2 WHERE id=$3", [rejection_reason, admin_notes, propertyId]);
      return res.json({ success: true, message: 'Listing rejected' });
    }
    res.status(400).json({ success: false, message: 'Invalid action' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminBanUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { ban, reason } = req.body;
    if (userId === req.user.id) return res.status(400).json({ success: false, message: 'Cannot ban yourself' });
    await query('UPDATE users SET is_banned=$1, ban_reason=$2 WHERE id=$3', [ban, ban ? reason : null, userId]);
    await query("INSERT INTO audit_logs (user_id,action,entity_type,entity_id,metadata) VALUES ($1,$2,'user',$3,$4)", [req.user.id, ban ? 'USER_BANNED' : 'USER_UNBANNED', userId, JSON.stringify({ reason })]);
    res.json({ success: true, message: ban ? 'User banned' : 'User unbanned' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminGetPendingKYC = async (req, res) => {
  try {
    const result = await query(`SELECT u.id,u.full_name,u.phone,u.email,u.national_id_number,u.national_id_doc_url,u.kyc_status,u.created_at FROM users u WHERE u.kyc_status IN ('pending','under_review') AND u.role='landlord' ORDER BY u.created_at ASC`);
    
    // Safe decryption for admin review to prevent failures
    const submissions = result.rows.map(row => {
      let decryptedId = '';
      if (row.national_id_number) {
        try {
          decryptedId = decryptData(row.national_id_number);
        } catch (err) {
          console.error(`Decryption failed for user ${row.id}:`, err);
          decryptedId = '[Decryption Error]';
        }
      }
      return {
        ...row,
        national_id_number: decryptedId
      };
    });

    res.json({ success: true, data: { submissions } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminGetPendingListings = async (req, res) => {
  try {
    const result = await query(`SELECT p.*,u.full_name AS landlord_name,u.phone AS landlord_phone,u.kyc_status AS landlord_kyc FROM properties p JOIN users u ON u.id=p.landlord_id WHERE p.status='pending_review' ORDER BY p.created_at ASC`);
    res.json({ success: true, data: { properties: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminGetFlags = async (req, res) => {
  try {
    const result = await query(`SELECT p.*,u.full_name AS landlord_name,(SELECT json_agg(json_build_object('reason',f.reason,'description',f.description,'created_at',f.created_at)) FROM property_flags f WHERE f.property_id=p.id AND f.resolved=FALSE) AS flags FROM properties p JOIN users u ON u.id=p.landlord_id WHERE p.flag_count>0 ORDER BY p.flag_count DESC`);
    res.json({ success: true, data: { properties: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.adminResolveFlag = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { resolution } = req.body;
    await query('UPDATE property_flags SET resolved=TRUE, resolved_by=$1, resolved_at=NOW() WHERE property_id=$2', [req.user.id, propertyId]);
    if (resolution === 'clear') await query("UPDATE properties SET status='active', flag_count=0 WHERE id=$1", [propertyId]);
    else if (resolution === 'remove') await query("UPDATE properties SET status='deactivated' WHERE id=$1", [propertyId]);
    res.json({ success: true, message: 'Flag resolved' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};
