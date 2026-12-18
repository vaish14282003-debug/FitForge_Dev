require('dotenv').config({ quiet: true });
const Joi = require('joi');

// 32-byte keys given as hex or base64; null for anything else.
function keyBytes(value) {
  const bytes = /^[0-9a-fA-F]{64}$/.test(value) ? Buffer.from(value, 'hex') : Buffer.from(value, 'base64');
  return bytes.length === 32 ? bytes : null;
}

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(4000),
  MONGO_URI: Joi.string().uri({ scheme: ['mongodb', 'mongodb+srv'] }).required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  ACCESS_TOKEN_TTL_MINUTES: Joi.number().integer().min(1).default(15),
  REFRESH_TOKEN_TTL_DAYS: Joi.number().integer().min(1).default(7),
  CLIENT_ORIGIN: Joi.string().uri().default('http://localhost:3000'),
  // Public address of the website, used in links inside emails (password reset).
  APP_URL: Joi.string().uri().when('NODE_ENV', { is: 'production', then: Joi.required() }),
  // Email delivery: a Resend API key (preferred) or an SMTP URL such as
  // smtps://user:pass@smtp.example.com:465. Without either, emails are written to the log (dev only).
  RESEND_API_KEY: Joi.string().pattern(/^re_/).allow(''),
  SMTP_URL: Joi.string().uri({ scheme: ['smtp', 'smtps'] }).allow(''),
  MAIL_FROM: Joi.string().default('FitForge <no-reply@fitforge.app>'),
  LOG_LEVEL: Joi.string().default('info'),
  // Error tracking. Optional: without it, errors only go to the log.
  SENTRY_DSN: Joi.string().uri().allow(''),
  // Strava (optional): from strava.com/settings/api. Without both, the integration is hidden.
  STRAVA_CLIENT_ID: Joi.string().pattern(/^\d+$/).allow(''),
  STRAVA_CLIENT_SECRET: Joi.string().allow(''),
  // Encrypts third-party tokens (e.g. Strava) stored in the database: 32 random bytes, as 64 hex
  // characters or base64 (what Render's "generate value" produces). Generate one with:
  // node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  TOKEN_ENCRYPTION_KEY: Joi.string()
    .allow('')
    .custom((value, helpers) => (value === '' || keyBytes(value) ? value : helpers.error('any.invalid')))
    .messages({ 'any.invalid': 'TOKEN_ENCRYPTION_KEY must be 32 random bytes, as 64 hex characters or base64' }),
  // AI features (plan explainer, progress insights, fitness assistant). Which engine answers:
  // - free (the default): FitForge's built-in coach, worked out from each person's data. No key,
  //   no cost, works everywhere including a live site.
  // - ollama: a free, open AI model on your own machine (OLLAMA_MODEL, e.g. llama3.2) answers the
  //   AI Coach chat; the plan and progress cards stay with the built-in coach. Falls back to the
  //   built-in coach when Ollama can't be reached.
  // - claude: Claude through the Anthropic API. Optional and paid: needs ANTHROPIC_API_KEY (or an
  //   `ant auth login` profile). Chosen automatically when a key is set.
  // AI_ENABLED=false hides the AI features entirely.
  AI_ENGINE: Joi.string().valid('free', 'ollama', 'claude').empty(''),
  AI_ENABLED: Joi.boolean().empty(''),
  ANTHROPIC_API_KEY: Joi.string().allow(''),
  AI_MODEL: Joi.string().default('claude-opus-5-5'),
  OLLAMA_URL: Joi.string().uri().empty('').default('http://localhost:11434'),
  OLLAMA_MODEL: Joi.string().empty('').default('llama3.2'),
  // Optional: an Ollama model that can see images (e.g. qwen2.5vl:3b or llama3.2-vision) reads
  // meal photos when AI_ENGINE=ollama. Without one, the app reads photos itself in the browser.
  OLLAMA_VISION_MODEL: Joi.string().empty('').default(''),
  // New AI answers each person may make per hour with a paid engine (the free coach is unlimited).
  AI_RATE_LIMIT: Joi.number().integer().min(1).default(30),
  // Older setting from demo mode; now the same as AI_ENGINE=free.
  AI_DEMO: Joi.boolean().empty('').default(false),
  // Login/sign-up/reset attempts allowed per IP per 15 minutes. Raise only for automated test runs.
  AUTH_RATE_LIMIT: Joi.number().integer().min(1).default(20),
  // Proxies in front of the API that add X-Forwarded-For. 1 locally (the website); 2 for
  // Vercel -> Render. Too low and every visitor shares one IP for rate limiting.
  TRUST_PROXY: Joi.number().integer().min(0).max(5).default(1),
  // Where uploaded files live: this machine's disk, or an S3 bucket.
  STORAGE_DRIVER: Joi.string().valid('local', 's3').default('local'),
  UPLOAD_DIR: Joi.string().default('uploads'),
  AWS_REGION: Joi.when('STORAGE_DRIVER', { is: 's3', then: Joi.string().required(), otherwise: Joi.string().allow('') }),
  AWS_S3_BUCKET: Joi.when('STORAGE_DRIVER', { is: 's3', then: Joi.string().required(), otherwise: Joi.string().allow('') }),
  // Optional: without these the AWS SDK uses its usual credential chain (env, profile, instance role).
  AWS_ACCESS_KEY_ID: Joi.string().allow(''),
  AWS_SECRET_ACCESS_KEY: Joi.string().allow(''),
}).unknown();

const { cleanSetting, cleanMongoUri, cleanSiteUrl, explainMongoUri } = require('./mongoUri');

// Settings are typed into hosting dashboards by hand: forgive stray spaces, quotes and the like.
const input = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, cleanSetting(k, v)]));
input.MONGO_URI = cleanMongoUri(process.env.MONGO_URI);
for (const name of ['CLIENT_ORIGIN', 'APP_URL']) {
  if (process.env[name] !== undefined) input[name] = cleanSiteUrl(name, process.env[name]);
}
const { value, error } = schema.validate(input, { abortEarly: false });
if (error) {
  // Joi's message for a bad MONGO_URI is vague; replace it with a specific, password-free one.
  const messages = error.details.map((d) => {
    const name = d.path[0];
    if (name === 'MONGO_URI' && input.MONGO_URI) return explainMongoUri(input.MONGO_URI);
    // Website addresses aren't secret, so show what was received to make the mistake obvious.
    if ((name === 'CLIENT_ORIGIN' || name === 'APP_URL') && input[name]) {
      return `${name} must be a website address like https://your-site.vercel.app (got ${JSON.stringify(input[name])})`;
    }
    return d.message;
  });
  throw new Error(`Invalid environment configuration: ${messages.join(', ')}`);
}

const config = {
  nodeEnv: value.NODE_ENV,
  isProd: value.NODE_ENV === 'production',
  isTest: value.NODE_ENV === 'test',
  port: value.PORT,
  mongoUri: value.MONGO_URI,
  jwtAccessSecret: value.JWT_ACCESS_SECRET,
  accessTokenTtlMinutes: value.ACCESS_TOKEN_TTL_MINUTES,
  refreshTokenTtlDays: value.REFRESH_TOKEN_TTL_DAYS,
  clientOrigin: value.CLIENT_ORIGIN,
  appUrl: value.APP_URL || value.CLIENT_ORIGIN,
  resendApiKey: value.RESEND_API_KEY,
  smtpUrl: value.SMTP_URL,
  mailFrom: value.MAIL_FROM,
  logLevel: value.LOG_LEVEL,
  sentryDsn: value.SENTRY_DSN,
  strava: {
    clientId: value.STRAVA_CLIENT_ID || '',
    clientSecret: value.STRAVA_CLIENT_SECRET || '',
  },
  // Normalised to hex for utils/secretBox.
  tokenEncryptionKey: value.TOKEN_ENCRYPTION_KEY ? keyBytes(value.TOKEN_ENCRYPTION_KEY).toString('hex') : '',
  ai: {
    engine: value.AI_ENGINE ?? (value.ANTHROPIC_API_KEY && !value.AI_DEMO ? 'claude' : 'free'),
    enabled: value.AI_ENABLED !== false,
    model: value.AI_MODEL,
    ollamaUrl: value.OLLAMA_URL,
    ollamaModel: value.OLLAMA_MODEL,
    ollamaVisionModel: value.OLLAMA_VISION_MODEL,
    rateLimit: value.AI_RATE_LIMIT,
  },
  authRateLimit: value.AUTH_RATE_LIMIT,
  trustProxy: value.TRUST_PROXY,
  storage: {
    driver: value.STORAGE_DRIVER,
    uploadDir: value.UPLOAD_DIR,
    s3: {
      region: value.AWS_REGION,
      bucket: value.AWS_S3_BUCKET,
      accessKeyId: value.AWS_ACCESS_KEY_ID,
      secretAccessKey: value.AWS_SECRET_ACCESS_KEY,
    },
  },
};

// A real deployment: production mode on a public address. Production mode on localhost (docker
// compose, CI's browser tests) keeps development conveniences such as the demo accounts.
config.isLive = config.isProd && !require('./production').isLocalUrl(config.clientOrigin);

// A live deployment must not run with development shortcuts (see productionProblems).
if (config.isProd) {
  const problems = require('./production').productionProblems(config);
  if (problems.length) throw new Error(`Unsafe production configuration:\n- ${problems.join('\n- ')}`);
}

module.exports = config;
