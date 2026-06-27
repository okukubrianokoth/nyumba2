const { query } = require('../config/database');

exports.createProperty = async (req, res) => {
  try {
    const { title, description, price, location, bedrooms, bathrooms, type, ...otherFields } = req.body;
    const userId = req.user.id; // Assuming user ID is available from authentication middleware

    // Process uploaded files
    const images = req.files?.images ? req.files.images.map(file => `/uploads/properties/${file.filename}`) : [];
    const videos = req.files?.videos ? req.files.videos.map(file => `/uploads/videos/${file.filename}`) : [];

    // Example: Insert property into database
    const { rows } = await query(
      `INSERT INTO properties (
        owner_id, title, description, price, location, bedrooms, bathrooms, type, images, videos, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending') RETURNING *`,
      [userId, title, description, price, location, bedrooms, bathrooms, type, images, videos]
    );

    res.status(201).json({
      success: true,
      message: 'Property created successfully and awaiting approval.',
      property: rows[0]
    });

  } catch (error) {
    console.error('Error creating property:', error);
    res.status(500).json({ success: false, message: 'Failed to create property.', error: error.message });
  }
};