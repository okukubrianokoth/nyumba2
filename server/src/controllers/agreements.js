const { query } = require('../config/database');
const emailSvc = require('../services/email');

exports.create = async (req, res) => {
  try {
    const { property_id, tenant_id, conversation_id, title, terms, rent_amount, deposit_amount, start_date, end_date, duration_months } = req.body;

    // Only landlord or admin can create
    const prop = await query('SELECT id, landlord_id, title AS property_title FROM properties WHERE id=$1', [property_id]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Property not found' });
    if (prop.rows[0].landlord_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the landlord can create agreements' });
    }

    const tenant = await query('SELECT id, full_name, email FROM users WHERE id=$1 AND role=\'tenant\'', [tenant_id]);
    if (!tenant.rows.length) return res.status(404).json({ success: false, message: 'Tenant not found' });

    const expires = new Date();
    expires.setDate(expires.getDate() + 14); // 14 days to sign

    const result = await query(`
      INSERT INTO agreements (
        property_id, tenant_id, landlord_id, conversation_id,
        title, terms, rent_amount, deposit_amount,
        start_date, end_date, duration_months, status, expires_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'sent',$12)
      RETURNING *
    `, [property_id, tenant_id, req.user.id, conversation_id || null,
        title, terms, rent_amount, deposit_amount,
        start_date, end_date || null, duration_months || null, expires]);

    const agreement = result.rows[0];

    // Notify tenant
    if (tenant.rows[0].email) {
      emailSvc.sendAgreementInvite(
        tenant.rows[0].email, tenant.rows[0].full_name,
        req.user.full_name, prop.rows[0].property_title, agreement.id
      ).catch(console.error);
    }

    await query(`INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)`,
      [tenant_id, '📄 Tenancy Agreement Ready', `${req.user.full_name} sent you an agreement for ${prop.rows[0].property_title}`, 'agreement',
        JSON.stringify({ agreement_id: agreement.id })]);

    res.status(201).json({ success: true, message: 'Agreement sent to tenant for review.', data: { agreement } });
  } catch (err) {
    console.error('Create agreement:', err);
    res.status(500).json({ success: false, message: 'Failed to create agreement' });
  }
};

exports.list = async (req, res) => {
  try {
    const result = await query(`
      SELECT a.*, p.title AS property_title, p.neighborhood, p.address, p.cover_image_url,
             t.full_name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone,
             l.full_name AS landlord_name, l.email AS landlord_email, l.phone AS landlord_phone
      FROM agreements a
      JOIN properties p ON p.id=a.property_id
      JOIN users t ON t.id=a.tenant_id
      JOIN users l ON l.id=a.landlord_id
      WHERE a.tenant_id=$1 OR a.landlord_id=$1
      ORDER BY a.created_at DESC
    `, [req.user.id]);
    res.json({ success: true, data: { agreements: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch agreements' });
  }
};

exports.get = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(`
      SELECT a.*, p.title AS property_title, p.neighborhood, p.address, p.cover_image_url,
             p.property_type, p.rent_amount AS property_rent,
             t.full_name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone, t.avatar_url AS tenant_avatar,
             l.full_name AS landlord_name, l.email AS landlord_email, l.phone AS landlord_phone, l.avatar_url AS landlord_avatar
      FROM agreements a
      JOIN properties p ON p.id=a.property_id
      JOIN users t ON t.id=a.tenant_id
      JOIN users l ON l.id=a.landlord_id
      WHERE a.id=$1
    `, [id]);

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Agreement not found' });
    const agreement = result.rows[0];

    // Only parties involved can view
    if (agreement.tenant_id !== req.user.id && agreement.landlord_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorised' });
    }

    // Mark as viewed if tenant seeing it for first time
    if (req.user.id === agreement.tenant_id && agreement.status === 'sent') {
      await query("UPDATE agreements SET status='viewed' WHERE id=$1", [id]);
      agreement.status = 'viewed';
    }

    res.json({ success: true, data: { agreement } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch agreement' });
  }
};

exports.sign = async (req, res) => {
  try {
    const { id } = req.params;
    const { signature } = req.body; // full name as typed signature

    const result = await query(`
      SELECT a.*, t.full_name AS tenant_name, t.email AS tenant_email,
             l.full_name AS landlord_name, l.email AS landlord_email,
             p.title AS property_title
      FROM agreements a
      JOIN users t ON t.id=a.tenant_id
      JOIN users l ON l.id=a.landlord_id
      JOIN properties p ON p.id=a.property_id
      WHERE a.id=$1
    `, [id]);

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    const ag = result.rows[0];

    if (ag.tenant_id !== req.user.id && ag.landlord_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not a party to this agreement' });
    }
    if (['signed_both','rejected','expired'].includes(ag.status)) {
      return res.status(400).json({ success: false, message: `Agreement is already ${ag.status}` });
    }
    if (ag.expires_at && new Date() > new Date(ag.expires_at)) {
      await query("UPDATE agreements SET status='expired' WHERE id=$1", [id]);
      return res.status(400).json({ success: false, message: 'Agreement has expired' });
    }

    const isTenant = req.user.id === ag.tenant_id;
    const isLandlord = req.user.id === ag.landlord_id;

    if (isTenant && ag.tenant_signed_at) return res.status(400).json({ success: false, message: 'Already signed' });
    if (isLandlord && ag.landlord_signed_at) return res.status(400).json({ success: false, message: 'Already signed' });

    let newStatus = ag.status;
    let updates = '';
    const params = [signature, id];

    if (isTenant) {
      updates = 'tenant_signed_at=NOW(), tenant_signature=$1';
      newStatus = ag.landlord_signed_at ? 'signed_both' : 'signed_tenant';
    } else {
      updates = 'landlord_signed_at=NOW(), landlord_signature=$1';
      newStatus = ag.tenant_signed_at ? 'signed_both' : ag.status;
    }

    await query(`UPDATE agreements SET ${updates}, status=$3 WHERE id=$2`, [signature, id, newStatus]);

    // Determine who to notify
    const otherPartyId = isTenant ? ag.landlord_id : ag.tenant_id;
    const signerName = isTenant ? ag.tenant_name : ag.landlord_name;
    const otherName = isTenant ? ag.landlord_name : ag.tenant_name;
    const otherEmail = isTenant ? ag.landlord_email : ag.tenant_email;

    if (otherEmail) {
      emailSvc.sendAgreementSigned(otherEmail, signerName, newStatus !== 'signed_both' ? otherName : null, ag.property_title).catch(console.error);
    }

    await query('INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)',
      [otherPartyId,
        newStatus === 'signed_both' ? '🎉 Agreement Fully Signed!' : `✍️ ${signerName} signed the agreement`,
        newStatus === 'signed_both' ? `Both parties have signed the agreement for ${ag.property_title}.` : `Waiting for your signature on ${ag.property_title}.`,
        'agreement', JSON.stringify({ agreement_id: id })]);

    if (newStatus === 'signed_both') {
      // Mark property as rented
      await query("UPDATE properties SET status='rented' WHERE id=$1", [ag.property_id]);
    }

    res.json({ success: true, message: newStatus === 'signed_both' ? 'Agreement fully signed! 🎉' : 'Signed! Waiting for the other party.', data: { status: newStatus } });
  } catch (err) {
    console.error('Sign agreement:', err);
    res.status(500).json({ success: false, message: 'Failed to sign' });
  }
};

exports.reject = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const ag = await query('SELECT * FROM agreements WHERE id=$1', [id]);
    if (!ag.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    if (ag.rows[0].tenant_id !== req.user.id && ag.rows[0].landlord_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorised' });
    }
    await query("UPDATE agreements SET status='rejected', rejected_by=$1, rejected_reason=$2 WHERE id=$3", [req.user.id, reason, id]);

    const otherPartyId = ag.rows[0].tenant_id === req.user.id ? ag.rows[0].landlord_id : ag.rows[0].tenant_id;
    await query('INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)',
      [otherPartyId, '❌ Agreement Rejected', `${req.user.full_name} rejected the tenancy agreement. Reason: ${reason || 'Not specified'}`, 'agreement', JSON.stringify({ agreement_id: id })]);

    res.json({ success: true, message: 'Agreement rejected' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to reject' });
  }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const ag = await query('SELECT * FROM agreements WHERE id=$1 AND landlord_id=$2', [id, req.user.id]);
    if (!ag.rows.length) return res.status(403).json({ success: false, message: 'Not authorised' });
    if (!['draft','sent','viewed'].includes(ag.rows[0].status)) {
      return res.status(400).json({ success: false, message: 'Cannot edit an already-signed agreement' });
    }
    const allowed = ['title','terms','rent_amount','deposit_amount','start_date','end_date','duration_months'];
    const sets = []; const vals = []; let idx = 1;
    for (const f of allowed) {
      if (req.body[f] !== undefined) { sets.push(`${f}=$${idx++}`); vals.push(req.body[f]); }
    }
    if (!sets.length) return res.status(400).json({ success: false, message: 'Nothing to update' });
    vals.push(id);
    // Reset signatures if edited
    const result = await query(`UPDATE agreements SET ${sets.join(',')}, tenant_signed_at=NULL, tenant_signature=NULL, status='sent' WHERE id=$${idx} RETURNING *`, vals);
    res.json({ success: true, data: { agreement: result.rows[0] } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update agreement' });
  }
};
