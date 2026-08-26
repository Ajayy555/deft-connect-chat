const cloudinary = require('cloudinary').v2;
const fs = require('fs');
const path = require('path');
const { env } = require('../config/env');

const isCloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
  env.CLOUDINARY_API_KEY &&
  env.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
  console.log('[Storage] Cloudinary storage configured successfully.');
} else {
  console.log('[Storage] Using local disk storage (/uploads). Provide Cloudinary keys in .env to enable Cloudinary.');
}

/**
 * Upload file to Cloudinary or serve from local disk
 * @param {Object} file - Multer file object
 * @param {String} folder - Cloudinary folder name
 * @returns {Promise<{ url: string, publicId?: string }>}
 */
const uploadFileToStorage = async (file, folder = 'team-chat') => {
  // If the file is already uploaded to Cloudinary via multer-storage-cloudinary
  if (file.path && file.path.startsWith('http')) {
    return {
      url: file.path,
      publicId: file.filename,
      isCloudinary: true
    };
  }

  // Local storage fallback
  let subPath = '';
  if (file.destination) {
    const parts = file.destination.split('uploads');
    subPath = parts[parts.length - 1].replace(/\\/g, '/');
  }

  return {
    url: `/uploads${subPath}/${file.filename}`,
    publicId: null,
    isCloudinary: false,
  };
};

module.exports = {
  isCloudinaryConfigured,
  uploadFileToStorage,
};
