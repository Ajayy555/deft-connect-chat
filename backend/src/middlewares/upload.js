const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('cloudinary').v2;
const { sendError } = require('../utils/apiResponse');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const ALLOWED_MIME_TYPES = [
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  // Audio (voice notes)
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/wav',
  'audio/mp4',
  'audio/x-m4a',
  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const fs = require('fs');
const path = require('path');

// Determine subfolder based on route and file type
const getFolderFromReq = (req, file) => {
  if (req.originalUrl && req.originalUrl.includes('/profile')) {
    return 'profiles';
  }
  if (file.mimetype.startsWith('audio/')) {
    return 'voice';
  }
  if (file.mimetype.startsWith('image/')) {
    return 'images';
  }
  return 'files';
};

const isCloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

let storage;

if (isCloudinaryConfigured) {
  storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      const subFolder = getFolderFromReq(req, file);
      return {
        folder: `teamchat_uploads/${subFolder}`,
        resource_type: 'auto', // allows image, video (audio), raw files
      };
    },
  });
} else {
  storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const subFolder = getFolderFromReq(req, file);
      const dest = path.join(__dirname, '../../uploads', subFolder);
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest, { recursive: true });
      }
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, `${uniqueSuffix}${ext}`);
    }
  });
}

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      Object.assign(new Error(`File type not allowed: ${file.mimetype}`), { statusCode: 415 }),
      false
    );
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE_BYTES },
});

// Multer error handler middleware
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 413, 'File too large — maximum 10 MB');
    }
    return sendError(res, 400, err.message);
  }
  if (err && err.statusCode === 415) {
    return sendError(res, 415, err.message);
  }
  next(err);
};

module.exports = { upload, handleUploadError };
