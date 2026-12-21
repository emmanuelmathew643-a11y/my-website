const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, '..');
const uploadsDir = path.join(dataDir, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// When the frontend is deployed separately (for example on Cloudflare Pages),
// uploaded files must resolve against the API host rather than the Pages host.
const publicApiOrigin = (process.env.PUBLIC_API_URL || '').trim().replace(/\/$/, '');
const publicUploadUrl = (filename) => {
  const pathname = `/uploads/${filename}`;
  return publicApiOrigin ? `${publicApiOrigin}${pathname}` : pathname;
};

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.ogg', '.avi', '.mkv'];
const AUDIO_EXT = ['.mp3', '.wav', '.m4a', '.aac'];
const DOC_EXT = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.csv', '.zip'];

const ALLOWED_MIME = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg', 'video/x-msvideo', 'video/x-matroska',
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/m4a', 'audio/aac', 'audio/ogg',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain', 'text/csv', 'application/zip', 'application/x-zip-compressed',
  'application/octet-stream'
];
const ALLOWED_EXT = [...IMAGE_EXT, ...VIDEO_EXT, ...AUDIO_EXT, ...DOC_EXT];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXT.includes(ext) ? ext : '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 75 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    // Require a safe extension for generic octet-stream uploads
    if (mime === 'application/octet-stream' && !ALLOWED_EXT.includes(ext)) {
      return cb(new Error('Unsupported file extension'));
    }
    if (ALLOWED_EXT.includes(ext) || (ALLOWED_MIME.includes(mime) && ext === '')) {
      return cb(null, true);
    }
    return cb(new Error('Only images, videos, audio, PDFs, Office documents, TXT, CSV, or ZIP files are allowed'));
  },
});

function classifyKind(mimetype, ext) {
  const m = (mimetype || '').toLowerCase();
  if (m.startsWith('image/') || IMAGE_EXT.includes(ext)) return 'image';
  if (m.startsWith('video/') || VIDEO_EXT.includes(ext)) return 'video';
  if (m.startsWith('audio/') || AUDIO_EXT.includes(ext)) return 'audio';
  return 'file';
}

// Shared multipart handler (accepts any file fields: 'images', 'video',
// 'videos', 'documents', 'files', 'file', etc.). Reused by student and admin routes.
function handleUpload(req, res) {
  upload.any()(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'File is too large. Maximum file size allowed is 75MB.'
        : err.message || 'Upload failed';
      return res.status(400).json({ success: false, error: message });
    }
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, error: 'No media files were uploaded' });
    }
    const uploadedDetails = files.map((f) => {
      const ext = path.extname(f.filename).toLowerCase();
      const kind = classifyKind(f.mimetype, ext);
      return {
        url: publicUploadUrl(f.filename),
        filename: f.filename,
        originalName: f.originalname,
        name: f.originalname,
        kind,
        isVideo: kind === 'video',
        mimetype: f.mimetype,
        size: f.size
      };
    });
    const urls = uploadedDetails.map((f) => f.url);
    res.json({
      success: true,
      data: {
        urls,
        url: urls[0],
        files: uploadedDetails
      }
    });
  });
}

// POST /api/upload
router.post('/', authMiddleware, handleUpload);

module.exports = router;
module.exports.handleUpload = handleUpload;
