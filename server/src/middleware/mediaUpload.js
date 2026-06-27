const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directories exist
const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const propertiesUploadDir = path.join(__dirname, '..', 'uploads', 'properties');
const videosUploadDir = path.join(__dirname, '..', 'uploads', 'videos');

ensureDir(propertiesUploadDir);
ensureDir(videosUploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const fileType = file.mimetype.split('/')[0];
    if (fileType === 'image') {
      cb(null, propertiesUploadDir);
    } else if (fileType === 'video') {
      cb(null, videosUploadDir);
    } else {
      cb(new Error(`Unsupported media type: ${file.mimetype}`), false);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.mov', '.webm'];
  const extension = path.extname(file.originalname).toLowerCase();
  const isImage = file.mimetype.startsWith('image/');
  const isVideo = file.mimetype.startsWith('video/');

  if (!allowedExtensions.includes(extension)) {
    return cb(new Error(`Extension ${extension} is not allowed.`), false);
  }

  if (!isImage && !isVideo) {
    return cb(new Error('Only images and videos are allowed.'), false);
  }

  cb(null, true);
};

// Configure Multer for multiple file uploads
const mediaUpload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { 
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 15 * 1024 * 1024 // 15MB default
  }
});

module.exports = mediaUpload;