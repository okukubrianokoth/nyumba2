const { query } = require('../config/database');
const emailSvc = require('../services/email');

exports.getConversations = async (req, res) => {
  try {
    const result = await query(`
      SELECT c.*, p.title AS property_title, p.neighborhood, p.rent_amount, p.cover_image_url,
             t.full_name AS tenant_name, t.avatar_url AS tenant_avatar, t.phone AS tenant_phone,
             l.full_name AS landlord_name, l.avatar_url AS landlord_avatar,
             (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id!=$1 AND m.status!='read') AS unread_count
      FROM conversations c
      JOIN properties p ON p.id=c.property_id
      JOIN users t ON t.id=c.tenant_id
      JOIN users l ON l.id=c.landlord_id
      WHERE (c.tenant_id=$1 OR c.landlord_id=$1) AND c.is_archived=FALSE
      ORDER BY c.last_message_at DESC NULLS LAST
    `, [req.user.id]);
    res.json({ success: true, data: { conversations: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch conversations' });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    const conv = await query('SELECT * FROM conversations WHERE id=$1 AND (tenant_id=$2 OR landlord_id=$2)', [id, req.user.id]);
    if (!conv.rows.length) return res.status(403).json({ success: false, message: 'Not found' });

    const msgs = await query(`
      SELECT m.*, u.full_name AS sender_name, u.avatar_url AS sender_avatar
      FROM messages m JOIN users u ON u.id=m.sender_id
      WHERE m.conversation_id=$1 ORDER BY m.created_at ASC
    `, [id]);

    await query("UPDATE messages SET status='read' WHERE conversation_id=$1 AND sender_id!=$2 AND status!='read'", [id, req.user.id]);
    res.json({ success: true, data: { conversation: conv.rows[0], messages: msgs.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch messages' });
  }
};

exports.startConversation = async (req, res) => {
  try {
    const { property_id, initial_message } = req.body;
    if (req.user.role === 'admin') return res.status(400).json({ success: false, message: 'Admin cannot start conversations' });

    const prop = await query('SELECT id, landlord_id, title, status FROM properties WHERE id=$1', [property_id]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Property not found' });
    if (prop.rows[0].status !== 'active') return res.status(400).json({ success: false, message: 'Property unavailable' });
    if (prop.rows[0].landlord_id === req.user.id) return res.status(400).json({ success: false, message: 'Cannot message yourself' });

    let conv = await query('SELECT id FROM conversations WHERE property_id=$1 AND tenant_id=$2', [property_id, req.user.id]);
    let convId;

    if (conv.rows.length) {
      convId = conv.rows[0].id;
    } else {
      const newConv = await query('INSERT INTO conversations (property_id,tenant_id,landlord_id) VALUES ($1,$2,$3) RETURNING id',
        [property_id, req.user.id, prop.rows[0].landlord_id]);
      convId = newConv.rows[0].id;
      await query('UPDATE properties SET enquiry_count=enquiry_count+1 WHERE id=$1', [property_id]);
    }

    if (initial_message) {
      await query('INSERT INTO messages (conversation_id,sender_id,body) VALUES ($1,$2,$3)', [convId, req.user.id, initial_message]);
      await query("UPDATE conversations SET last_message=$1, last_message_at=NOW() WHERE id=$2", [initial_message.substring(0,100), convId]);
      const landlord = await query('SELECT email, full_name FROM users WHERE id=$1', [prop.rows[0].landlord_id]);
      if (landlord.rows[0]?.email) {
        emailSvc.sendNewMessage(landlord.rows[0].email, req.user.full_name, prop.rows[0].title).catch(console.error);
      }
      await query('INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)',
        [prop.rows[0].landlord_id, `New enquiry from ${req.user.full_name}`, `Re: ${prop.rows[0].title}`, 'message', JSON.stringify({ conversation_id: convId })]);
    }

    res.json({ success: true, data: { conversation_id: convId } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { body } = req.body;
    const conv = await query('SELECT * FROM conversations WHERE id=$1 AND (tenant_id=$2 OR landlord_id=$2)', [id, req.user.id]);
    if (!conv.rows.length) return res.status(403).json({ success: false, message: 'Not authorised' });

    const msg = await query('INSERT INTO messages (conversation_id,sender_id,body) VALUES ($1,$2,$3) RETURNING *', [id, req.user.id, body]);
    await query("UPDATE conversations SET last_message=$1, last_message_at=NOW() WHERE id=$2", [body.substring(0,100), id]);

    const c = conv.rows[0];
    const recipientId = c.tenant_id === req.user.id ? c.landlord_id : c.tenant_id;
    await query('INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)',
      [recipientId, `Message from ${req.user.full_name}`, body.substring(0,100), 'message', JSON.stringify({ conversation_id: id })]);

    // Emit via socket if available
    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${id}`).emit('msg:new', { ...msg.rows[0], sender_name: req.user.full_name });
    }

    res.json({ success: true, data: { message: msg.rows[0] } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to send' });
  }
};

exports.requestViewing = async (req, res) => {
  try {
    const { property_id, preferred_date, preferred_time, notes } = req.body;
    const prop = await query('SELECT id,landlord_id,title FROM properties WHERE id=$1', [property_id]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    const p = prop.rows[0];

    const viewing = await query('INSERT INTO viewing_requests (property_id,tenant_id,landlord_id,preferred_date,preferred_time,notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [property_id, req.user.id, p.landlord_id, preferred_date, preferred_time, notes]);

    const landlord = await query('SELECT email FROM users WHERE id=$1', [p.landlord_id]);
    if (landlord.rows[0]?.email) {
      emailSvc.sendViewingRequest(landlord.rows[0].email, req.user.full_name, p.title, preferred_date, preferred_time).catch(console.error);
    }
    await query('INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)',
      [p.landlord_id, `Viewing request — ${p.title}`, `${req.user.full_name} wants to view on ${preferred_date}`, 'viewing', JSON.stringify({ property_id })]);

    res.status(201).json({ success: true, message: 'Viewing requested!', data: { viewing: viewing.rows[0] } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.updateViewingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['confirmed','cancelled','completed'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });
    const v = await query('SELECT * FROM viewing_requests WHERE id=$1 AND landlord_id=$2', [id, req.user.id]);
    if (!v.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    const extra = status === 'confirmed' ? ', confirmed_at=NOW()' : status === 'cancelled' ? ', cancelled_at=NOW()' : '';
    await query(`UPDATE viewing_requests SET status=$1${extra} WHERE id=$2`, [status, id]);
    const preferredDate = v.rows[0].preferred_date ? new Date(v.rows[0].preferred_date).toLocaleDateString('en-KE') : '';
    await query('INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5)',
      [v.rows[0].tenant_id, `Viewing ${status}`, `Your viewing for ${preferredDate} has been ${status}.`, 'viewing', '{}']).catch(()=>{});
    res.json({ success: true, message: `Viewing ${status}` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const result = await query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 40', [req.user.id]);
    const unread = result.rows.filter(n => !n.read).length;
    res.json({ success: true, data: { notifications: result.rows, unread_count: unread } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.markNotificationsRead = async (req, res) => {
  try {
    await query('UPDATE notifications SET read=TRUE WHERE user_id=$1', [req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};
