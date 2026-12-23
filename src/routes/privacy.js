// Privacy record (see src/privacy.js) – mounted under /api/admin/privacy, administrators only.
import express from 'express';
import fs from 'node:fs';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { HttpError, int } from '../lib/http.js';
import { normalizeLang } from '../i18n.js';
import { log } from '../lib/log.js';
import { SCAN_MAX_BYTES } from '../privacy.js';

export function createPrivacyRoutes({ privacy }) {
  const r = express.Router();
  r.use(rateLimit({
    windowMs: 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: (req, res, next) => next(new HttpError(429, 'err.tooManyAttempts')),
  }));
  r.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  const lang = (req) => normalizeLang(req.query.lang || req.user.language, 'de');

  r.get('/', (req, res) => res.json(privacy.overview(lang(req))));
  r.put('/form', (req, res) => {
    privacy.saveForm(req.user, req.body?.form);
    log.info(`Privacy record: details changed by ${req.user.username}`);
    res.json(privacy.overview(lang(req)));
  });
  r.get('/document', (req, res) => res.json({ document: privacy.build(lang(req)) }));
  r.post('/versions', (req, res) => {
    const version = privacy.keepVersion(req.user, { note: req.body?.note, lang: lang(req) });
    log.info(`Privacy record: version ${version.number} kept by ${req.user.username}`);
    res.status(201).json({ version });
  });
  r.get('/versions/:id', (req, res) => res.json(privacy.version(int(req.params.id))));

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: SCAN_MAX_BYTES, files: 1 } }).single('file');
  r.post('/versions/:id/scan', (req, res, next) => upload(req, res, (err) => {
    if (err) return next(err.code === 'LIMIT_FILE_SIZE' ? new HttpError(413, 'err.fileTooLarge') : new HttpError(400, 'err.badRequest', err.code));
    try {
      if (!req.file) throw new HttpError(400, 'err.badRequest', 'file');
      const version = privacy.addScan(req.user, int(req.params.id), req.file.buffer, Buffer.from(req.file.originalname || '', 'latin1').toString('utf8'));
      log.info(`Privacy record: signed copy of version ${version.number} stored by ${req.user.username}`);
      res.status(201).json({ version });
    } catch (e) { next(e); }
  }));
  r.get('/versions/:id/scan', (req, res) => {
    const f = privacy.scanFile(int(req.params.id));
    // Always a download, never shown inside the application
    res.set({
      'Content-Type': f.mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    });
    fs.createReadStream(f.path).on('error', () => { if (!res.headersSent) res.status(404); res.end(); }).pipe(res);
  });
  r.delete('/versions/:id/scan', (req, res) => {
    const version = privacy.removeScan(int(req.params.id));
    log.info(`Privacy record: signed copy of version ${version.number} removed by ${req.user.username}`);
    res.json({ version });
  });
  return r;
}
