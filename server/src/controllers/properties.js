const { query } = require('../config/database');
const email = require('../services/email');
const fs = require('fs'); // Added for file cleanup

exports.list = async (req, res) => {
  try {
    const { neighborhood, type, min_price, max_price, bedrooms, verified, page=1, limit=12, sort='newest' } = req.query;
    const conds = ["p.status='active'"]; const params = []; let i = 1;
    if (neighborhood) { conds.push(`LOWER(p.neighborhood)=LOWER($${i++})`); params.push(neighborhood); }
    if (type) { conds.push(`p.property_type=$${i++}`); params.push(type); }
    if (min_price) { conds.push(`p.rent_amount>=$${i++}`); params.push(parseFloat(min_price)); }
    if (max_price) { conds.push(`p.rent_amount<=$${i++}`); params.push(parseFloat(max_price)); }
    if (bedrooms !== undefined) { conds.push(`p.bedrooms=$${i++}`); params.push(parseInt(bedrooms)); }
    if (verified === 'true') conds.push('p.verified=TRUE');

    const sortMap = { newest:'p.created_at DESC', oldest:'p.created_at ASC', price_asc:'p.rent_amount ASC', price_desc:'p.rent_amount DESC', popular:'p.view_count DESC' };
    const order = sortMap[sort] || sortMap.newest;
    const where = conds.join(' AND ');
    const offset = (parseInt(page)-1) * parseInt(limit);

    const total = await query(`SELECT COUNT(*) FROM properties p WHERE ${where}`, params);
    const rows = await query(`
      SELECT p.*, u.full_name AS landlord_name, lp.avg_rating AS landlord_rating, lp.total_reviews
      FROM properties p
      JOIN users u ON u.id=p.landlord_id
      LEFT JOIN landlord_profiles lp ON lp.user_id=p.landlord_id
      WHERE ${where} ORDER BY ${order} LIMIT $${i++} OFFSET $${i++}
    `, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: { properties: rows.rows, pagination: { total: parseInt(total.rows[0].count), page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(parseInt(total.rows[0].count)/parseInt(limit)) } } });
  } catch (err) {
    console.error('List properties:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch properties' });
  }
};

exports.get = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(`
      SELECT p.*, u.full_name AS landlord_name, u.phone AS landlord_phone,
             u.avatar_url AS landlord_avatar, u.created_at AS landlord_since,
             lp.avg_rating AS landlord_rating, lp.total_reviews, lp.response_rate, lp.business_name
      FROM properties p JOIN users u ON u.id=p.landlord_id
      LEFT JOIN landlord_profiles lp ON lp.user_id=p.landlord_id
      WHERE p.id=$1
    `, [id]);
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Property not found' });

    const reviews = await query(`
      SELECT r.rating, r.comment, r.created_at, u.full_name, u.avatar_url
      FROM reviews r JOIN users u ON u.id=r.tenant_id WHERE r.property_id=$1 ORDER BY r.created_at DESC LIMIT 5
    `, [id]);

    let isSaved = false;
    if (req.user) {
      const s = await query('SELECT id FROM saved_properties WHERE user_id=$1 AND property_id=$2', [req.user.id, id]);
      isSaved = s.rows.length > 0;
    }

    await query('UPDATE properties SET view_count=view_count+1 WHERE id=$1', [id]);
    res.json({ success: true, data: { property: { ...result.rows[0], reviews: reviews.rows, is_saved: isSaved } } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch property' });
  }
};

exports.createProperty = async (req, res) => { // Renamed from exports.create
  try {
    const { 
      title, description, property_type, address, neighborhood, 
      city='Nairobi', county='Nairobi', latitude, longitude,
      rent_amount, deposit_amount, water_included=false, electricity_type='prepaid',
      bedrooms=0, bathrooms=1, floor_number, total_floors, size_sqm, 
      furnished=false, amenities=[], available_from, min_stay_months=6 
    } = req.body;

    // Images and videos come from req.files when using mediaUpload.fields()
    const uploadedImages = req.files?.images || [];
    const uploadedVideos = req.files?.videos || [];

    const result = await query(`
      INSERT INTO properties (
        landlord_id, title, description, property_type, address, neighborhood, city, county,
        images, videos, latitude, longitude, rent_amount, deposit_amount, water_included, electricity_type,
        bedrooms, bathrooms, floor_number, total_floors, size_sqm, furnished, amenities, available_from, min_stay_months, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,'pending_review')
      RETURNING *
    `, [
      req.user.id, title, description, property_type, address, neighborhood, city, county,
      JSON.stringify(uploadedImages.map(file => `/uploads/properties/${file.filename}`)),
      JSON.stringify(uploadedVideos.map(file => `/uploads/videos/${file.filename}`)),
      latitude || null, longitude || null, rent_amount, deposit_amount || null, 
      water_included, electricity_type, bedrooms, bathrooms, 
      floor_number || null, total_floors || null, size_sqm || null, furnished,
      JSON.stringify(amenities), available_from || null, min_stay_months
    ]);

    const landlord = await query('SELECT full_name, phone, email FROM users WHERE id=$1', [req.user.id]);
    const l = landlord.rows[0];
    email.notifyAdmin('New Listing Submitted', `${l.full_name} (${l.phone}) submitted: ${title} in ${neighborhood}`).catch(console.error);

    res.status(201).json({ success: true, message: 'Property submitted for review (24-48 hrs).', data: { property: result.rows[0] } });
  } catch (err) {
    // If an error occurs during property creation, clean up any uploaded files
    if (req.files) {
      req.files.images?.forEach(file => { if (fs.existsSync(file.path)) fs.unlinkSync(file.path); });
      req.files.videos?.forEach(file => { if (fs.existsSync(file.path)) fs.unlinkSync(file.path); });
    }
    console.error('Create property:', err);
    res.status(500).json({ success: false, message: 'Failed to create property' });
  }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query('SELECT landlord_id FROM properties WHERE id=$1', [id]);
    if (!existing.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    if (existing.rows[0].landlord_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorised' });
    }
    const allowed = ['title','description','rent_amount','deposit_amount','water_included','electricity_type',
      'bedrooms','bathrooms','size_sqm','amenities','available_from','address','latitude','longitude',
      'floor_number','total_floors','min_stay_months','furnished','video_url'];
    const sets = []; const vals = []; let idx = 1;
    for (const f of allowed) {
      if (req.body[f] !== undefined) {
        sets.push(`${f}=$${idx++}`);
        vals.push(f === 'amenities' ? JSON.stringify(req.body[f]) : req.body[f]);
      }
    }
    if (!sets.length) return res.status(400).json({ success: false, message: 'Nothing to update' });
    vals.push(id);
    const result = await query(`UPDATE properties SET ${sets.join(',')} WHERE id=$${idx} RETURNING *`, vals);
    res.json({ success: true, data: { property: result.rows[0] } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update' });
  }
};

exports.remove = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query('SELECT landlord_id FROM properties WHERE id=$1', [id]);
    if (!existing.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    if (existing.rows[0].landlord_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorised' });
    }
    await query("UPDATE properties SET status='deactivated' WHERE id=$1", [id]);
    res.json({ success: true, message: 'Property deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to deactivate' });
  }    
};

exports.toggleSave = async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await query('SELECT id FROM saved_properties WHERE user_id=$1 AND property_id=$2', [req.user.id, id]);
    if (exists.rows.length) {
      await query('DELETE FROM saved_properties WHERE user_id=$1 AND property_id=$2', [req.user.id, id]);
      await query('UPDATE properties SET save_count=GREATEST(0,save_count-1) WHERE id=$1', [id]);
      return res.json({ success: true, saved: false });
    }
    await query('INSERT INTO saved_properties (user_id, property_id) VALUES ($1,$2)', [req.user.id, id]);
    await query('UPDATE properties SET save_count=save_count+1 WHERE id=$1', [id]);
    res.json({ success: true, saved: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.getSaved = async (req, res) => {
  try {
    const result = await query(`
      SELECT p.*, u.full_name AS landlord_name, sp.created_at AS saved_at
      FROM saved_properties sp JOIN properties p ON p.id=sp.property_id JOIN users u ON u.id=p.landlord_id
      WHERE sp.user_id=$1 ORDER BY sp.created_at DESC
    `, [req.user.id]);
    res.json({ success: true, data: { properties: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.flag = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, description } = req.body;
    const prop = await query('SELECT landlord_id FROM properties WHERE id=$1', [id]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    if (prop.rows[0].landlord_id === req.user.id) return res.status(400).json({ success: false, message: 'Cannot flag own property' });
    await query('INSERT INTO property_flags (property_id, user_id, reason, description) VALUES ($1,$2,$3,$4) ON CONFLICT (property_id,user_id) DO UPDATE SET reason=$3, description=$4',
      [id, req.user.id, reason, description]);
    const cnt = await query('SELECT COUNT(*) FROM property_flags WHERE property_id=$1 AND resolved=FALSE', [id]);
    await query('UPDATE properties SET flag_count=$1 WHERE id=$2', [cnt.rows[0].count, id]);
    res.json({ success: true, message: 'Reported. Thank you for keeping Nyumba safe.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to flag' });
  }
};

exports.addReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;
    const prop = await query('SELECT landlord_id FROM properties WHERE id=$1', [id]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    await query('INSERT INTO reviews (property_id, landlord_id, tenant_id, rating, comment) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (property_id,tenant_id) DO UPDATE SET rating=$4, comment=$5',
      [id, prop.rows[0].landlord_id, req.user.id, rating, comment]);
    await query(`UPDATE landlord_profiles SET avg_rating=(SELECT AVG(rating)::DECIMAL(3,2) FROM reviews WHERE landlord_id=$1), total_reviews=(SELECT COUNT(*) FROM reviews WHERE landlord_id=$1) WHERE user_id=$1`,
      [prop.rows[0].landlord_id]);
    res.json({ success: true, message: 'Review submitted!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to submit review' });
  }
};

exports.myProperties = async (req, res) => {
  try {
    const result = await query(`
      SELECT p.*, (SELECT COUNT(*) FROM conversations c WHERE c.property_id=p.id) AS enquiries
      FROM properties p WHERE p.landlord_id=$1 ORDER BY p.created_at DESC
    `, [req.user.id]);
    res.json({ success: true, data: { properties: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.neighborhoods = async (req, res) => {
  try {
    const result = await query(`
      SELECT neighborhood, COUNT(*) AS count, MIN(rent_amount) AS min_rent, MAX(rent_amount) AS max_rent, AVG(rent_amount)::DECIMAL(10,0) AS avg_rent
      FROM properties WHERE status='active' GROUP BY neighborhood ORDER BY count DESC
    `);
    res.json({ success: true, data: { neighborhoods: result.rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
};

exports.uploadImages = async (req, res) => {
  try {
    const { id } = req.params;
    const prop = await query('SELECT landlord_id FROM properties WHERE id=$1', [id]);
    if (!prop.rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    if (prop.rows[0].landlord_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorised' });
    }
    if (!req.files?.length) return res.status(400).json({ success: false, message: 'No files uploaded' });
    const urls = req.files.map(f => `/uploads/properties/${f.filename}`);
    await query(`UPDATE properties SET images=COALESCE(images,'[]'::jsonb)||$1::jsonb, cover_image_url=COALESCE(NULLIF(cover_image_url,''),$2) WHERE id=$3`,
      [JSON.stringify(urls), urls[0], id]);
    res.json({ success: true, data: { images: urls } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
};
