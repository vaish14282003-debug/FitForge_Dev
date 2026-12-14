process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-secret-test-secret-test-secret-test';
// Placeholder to satisfy env validation; tests connect to the in-memory server instead.
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/fitforge-test';
// Uploads go to a throwaway folder per test run.
process.env.UPLOAD_DIR = require('path').join(require('os').tmpdir(), `fitforge-test-uploads-${process.pid}`);
// Optional services stay off in tests whatever a developer's local .env says (dotenv never
// overrides variables that are already set); tests switch them on where needed.
for (const name of ['STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'TOKEN_ENCRYPTION_KEY', 'ANTHROPIC_API_KEY', 'RESEND_API_KEY', 'SMTP_URL', 'SENTRY_DSN']) {
  process.env[name] = '';
}
delete process.env.AI_ENABLED;
