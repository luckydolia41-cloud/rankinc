require('dotenv').config();

const path = require('node:path');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const { rateLimit } = require('express-rate-limit');
const helmet = require('helmet');
const multer = require('multer');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const requiredEnvironment = ['MONGODB_URI', 'ADMIN_PASSWORD', 'SESSION_SECRET'];
const missingEnvironment = requiredEnvironment.filter((key) => !process.env[key]);
if (missingEnvironment.length) {
  throw new Error(`Missing required environment variables: ${missingEnvironment.join(', ')}`);
}
if (process.env.ADMIN_PASSWORD.length < 12) {
  throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
}
if (process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters.');
}

mongoose.set('strictQuery', true);

const siteContentSchema = new mongoose.Schema({
  key: { type: String, unique: true, required: true, default: 'primary' },
  profile: { type: mongoose.Schema.Types.Mixed, default: null },
  catalog: { type: mongoose.Schema.Types.Mixed, default: null },
  slides: { type: mongoose.Schema.Types.Mixed, default: null }
}, { timestamps: true, minimize: false });

const sizeChartSchema = new mongoose.Schema({
  productId: { type: String, unique: true, required: true },
  filename: { type: String, required: true },
  contentType: { type: String, required: true },
  data: { type: Buffer, required: true },
  size: { type: Number, required: true }
}, { timestamps: true });

const mediaSchema = new mongoose.Schema({
  kind: { type: String, enum: ['slide'], required: true },
  filename: { type: String, required: true },
  contentType: { type: String, required: true },
  data: { type: Buffer, required: true },
  size: { type: Number, required: true }
}, { timestamps: true });

const SiteContent = mongoose.model('SiteContent', siteContentSchema);
const SizeChart = mongoose.model('SizeChart', sizeChartSchema);
const SiteMedia = mongoose.model('SiteMedia', mediaSchema);

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.mimetype)) {
      const error = new Error('Choose a JPG, PNG, WebP, GIF or AVIF image.');
      error.status = 400;
      callback(error);
      return;
    }
    callback(null, true);
  }
});

function hasValidImageSignature(file) {
  if (!file) return false;
  const bytes = file.buffer;
  switch (file.mimetype) {
    case 'image/jpeg': return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/png': return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'image/webp': return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    case 'image/gif': return ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6));
    case 'image/avif': return bytes.toString('ascii', 4, 8) === 'ftyp' && /^(avif|avis)$/.test(bytes.toString('ascii', 8, 12));
    default: return false;
  }
}

function adminOnly(req, res, next) {
  if (req.session?.admin?.username) return next();
  return res.status(401).json({ error: 'Sign in to continue.' });
}

function sameOriginMutation(req, res, next) {
  const origin = req.get('origin');
  if (!origin) return res.status(403).json({ error: 'Missing request origin.' });
  try {
    const originUrl = new URL(origin);
    if (originUrl.host !== req.get('host') || !['http:', 'https:'].includes(originUrl.protocol)) {
      return res.status(403).json({ error: 'Cross-origin changes are blocked.' });
    }
  } catch {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  return next();
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' }
});

function validProductId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,180}$/.test(value);
}

function validateCatalog(catalog) {
  if (!Array.isArray(catalog) || catalog.length > 100) return 'Catalog must contain no more than 100 product ranges.';
  let itemTotal = 0;
  for (const category of catalog) {
    if (!category || typeof category !== 'object' || typeof category.slug !== 'string' || typeof category.name !== 'string' || !Array.isArray(category.items)) {
      return 'Each product range needs a name, URL slug and product list.';
    }
    if (category.name.length > 180 || category.slug.length > 180 || category.items.length > 500) return 'A product range has exceeded its size limit.';
    itemTotal += category.items.length;
    for (const item of category.items) {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !validProductId(item.id) || typeof item.name !== 'string') {
        return 'Each product needs a valid ID and name.';
      }
      if (item.name.length > 180 || String(item.details || '').length > 5000 || String(item.desc || '').length > 1200) {
        return 'A product description is too long.';
      }
    }
  }
  if (itemTotal > 5000) return 'Catalog contains too many products.';
  return null;
}

function validateSlides(slides) {
  if (!Array.isArray(slides) || slides.length < 1 || slides.length > 1000) return 'Keep between 1 and 1,000 homepage slides.';
  for (const slide of slides) {
    if (!slide || typeof slide !== 'object' || typeof slide.id !== 'string' || slide.id.length > 180) return 'A slide is missing its ID.';
    for (const field of ['eyebrow', 'headline', 'highlight', 'body', 'visualKicker', 'visualTitle', 'imageAlt', 'ctaLabel', 'ctaHref']) {
      if (slide[field] != null && typeof slide[field] !== 'string') return `Slide field ${field} must be text.`;
    }
    for (const field of ['image1', 'image2']) {
      const image = slide[field];
      if (image && !(typeof image === 'string' && (/^https:\/\//i.test(image) || /^\/api\/media\/[a-f0-9]{24}$/i.test(image)))) {
        return 'Slide images must be a public image URL or an uploaded site image.';
      }
    }
  }
  return null;
}

function sanitizeProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return null;
  const allowed = ['brandName', 'brandDescriptor', 'tagline', 'phone', 'whatsapp', 'email', 'addressLine1', 'addressLine2', 'city', 'postalCode', 'country', 'mapsUrl', 'logoUrl'];
  const result = {};
  for (const key of allowed) {
    if (profile[key] == null) continue;
    if (typeof profile[key] !== 'string' || profile[key].length > 3_000_000) return null;
    result[key] = profile[key].slice(0, key === 'logoUrl' ? 2_800_000 : 500);
  }
  return result;
}

async function main() {
  const mongooseConnect = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15_000 });
  await mongooseConnect;
  const clientPromise = Promise.resolve(mongoose.connection.getClient());
  const sessionStore = MongoStore.create({
    clientPromise,
    dbName: mongoose.connection.name,
    collectionName: 'adminSessions',
    ttl: SESSION_TTL_SECONDS,
    autoRemove: 'native'
  });
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '12mb', strict: true }));
  app.use(session({
    name: 'rankinc.admin.sid',
    secret: process.env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'strict',
      maxAge: SESSION_TTL_SECONDS * 1000,
      path: '/'
    }
  }));

  app.get('/healthz', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ ok: connected, database: connected ? 'connected' : 'disconnected' });
  });

  app.get('/api/site-data', async (_req, res, next) => {
    try {
      const content = await SiteContent.findOne({ key: 'primary' }).lean();
      res.set('Cache-Control', 'no-store');
      res.json({
        profile: content?.profile || null,
        catalog: content?.catalog || null,
        slides: content?.slides || null
      });
    } catch (error) { next(error); }
  });

  app.get('/api/auth/me', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ authenticated: Boolean(req.session?.admin?.username), username: req.session?.admin?.username || null });
  });

  app.post('/api/auth/login', loginLimiter, sameOriginMutation, async (req, res, next) => {
    try {
      const username = String(req.body?.username || '');
      const password = String(req.body?.password || '');
      const configuredUsername = process.env.ADMIN_USERNAME || 'admin';
      const usernameMatches = username === configuredUsername;
      const passwordMatches = password.length <= 512 && await bcrypt.compare(password, passwordHash);
      if (!usernameMatches || !passwordMatches) return res.status(401).json({ error: 'The username or password is incorrect.' });
      req.session.regenerate((error) => {
        if (error) return next(error);
        req.session.admin = { username: configuredUsername };
        req.session.save((saveError) => {
          if (saveError) return next(saveError);
          res.json({ authenticated: true, username: configuredUsername });
        });
      });
    } catch (error) { next(error); }
  });

  app.post('/api/auth/logout', sameOriginMutation, (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie('rankinc.admin.sid', { path: '/', sameSite: 'strict', secure: IS_PRODUCTION, httpOnly: true });
      res.json({ authenticated: false });
    });
  });

  const admin = express.Router();
  admin.use(adminOnly, sameOriginMutation);

  admin.put('/site-data', async (req, res, next) => {
    try {
      const changes = {};
      if (Object.hasOwn(req.body || {}, 'profile')) {
        const profile = sanitizeProfile(req.body.profile);
        if (!profile) return res.status(400).json({ error: 'Business details are not valid.' });
        changes.profile = profile;
      }
      if (Object.hasOwn(req.body || {}, 'catalog')) {
        const problem = validateCatalog(req.body.catalog);
        if (problem) return res.status(400).json({ error: problem });
        changes.catalog = req.body.catalog;
      }
      if (Object.hasOwn(req.body || {}, 'slides')) {
        const problem = validateSlides(req.body.slides);
        if (problem) return res.status(400).json({ error: problem });
        changes.slides = req.body.slides;
      }
      if (!Object.keys(changes).length) return res.status(400).json({ error: 'There are no site changes to save.' });
      const content = await SiteContent.findOneAndUpdate(
        { key: 'primary' },
        { $set: changes, $setOnInsert: { key: 'primary' } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      ).lean();
      res.json({ profile: content.profile, catalog: content.catalog, slides: content.slides, updatedAt: content.updatedAt });
    } catch (error) { next(error); }
  });

  admin.post('/media', memoryUpload.single('image'), async (req, res, next) => {
    try {
      if (!hasValidImageSignature(req.file)) return res.status(400).json({ error: 'Choose a valid JPG, PNG, WebP, GIF or AVIF image.' });
      const media = await SiteMedia.create({
        kind: 'slide',
        filename: path.basename(req.file.originalname || 'slide-image').slice(0, 180),
        contentType: req.file.mimetype,
        data: req.file.buffer,
        size: req.file.size
      });
      res.status(201).json({ url: `/api/media/${media.id}` });
    } catch (error) { next(error); }
  });

  admin.put('/size-charts/:productId', memoryUpload.single('image'), async (req, res, next) => {
    try {
      const productId = String(req.params.productId || '');
      if (!validProductId(productId)) return res.status(400).json({ error: 'Invalid product ID.' });
      if (!hasValidImageSignature(req.file)) return res.status(400).json({ error: 'Choose a valid JPG, PNG, WebP, GIF or AVIF size chart image.' });
      const chart = await SizeChart.findOneAndUpdate(
        { productId },
        { $set: { filename: path.basename(req.file.originalname || 'size-chart').slice(0, 180), contentType: req.file.mimetype, data: req.file.buffer, size: req.file.size } },
        { new: true, upsert: true, runValidators: true }
      ).lean();
      res.json({ productId: chart.productId, updatedAt: chart.updatedAt });
    } catch (error) { next(error); }
  });

  admin.delete('/size-charts/:productId', async (req, res, next) => {
    try {
      const productId = String(req.params.productId || '');
      if (!validProductId(productId)) return res.status(400).json({ error: 'Invalid product ID.' });
      await SizeChart.deleteOne({ productId });
      res.json({ removed: true });
    } catch (error) { next(error); }
  });

  app.use('/api/admin', admin);

  app.get('/api/size-charts/:productId', async (req, res, next) => {
    try {
      const productId = String(req.params.productId || '');
      if (!validProductId(productId)) return res.sendStatus(404);
      const chart = await SizeChart.findOne({ productId }).lean();
      if (!chart) return res.sendStatus(404);
      res.set('Cache-Control', 'no-store');
      res.type(chart.contentType).set('X-Content-Type-Options', 'nosniff').send(chart.data);
    } catch (error) { next(error); }
  });

  app.get('/api/media/:mediaId', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.mediaId)) return res.sendStatus(404);
      const media = await SiteMedia.findById(req.params.mediaId).lean();
      if (!media) return res.sendStatus(404);
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.type(media.contentType).set('X-Content-Type-Options', 'nosniff').send(media.data);
    } catch (error) { next(error); }
  });

  app.use((req, res, next) => {
    if (/^\/(?:server\.js|package(?:-lock)?\.json|\.env(?:\..*)?)$/i.test(req.path)) return res.sendStatus(404);
    next();
  });
  app.use(express.static(__dirname, { index: 'index.html', dotfiles: 'ignore', maxAge: IS_PRODUCTION ? '1h' : 0 }));
  app.use((_req, res) => res.status(404).sendFile(path.join(__dirname, '404.html'), (error) => { if (error) res.sendStatus(404); }));

  app.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'Images must be 8 MB or smaller.' : 'The image upload could not be processed.';
      return res.status(400).json({ error: message });
    }
    if (error?.status === 400) return res.status(400).json({ error: error.message });
    if (error?.type === 'entity.too.large') return res.status(413).json({ error: 'The content update is too large.' });
    console.error('Request error:', error);
    res.status(500).json({ error: 'The server could not complete this request.' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => console.log(`Rank Inc. site listening on port ${PORT}`));
  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((error) => {
  console.error('Could not start the Rank Inc. service:', error.message);
  process.exit(1);
});
