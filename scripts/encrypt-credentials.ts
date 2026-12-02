import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

function loadEnvKey(): string {
  if (process.env.AUTH_ENCRYPTION_KEY) {
    return process.env.AUTH_ENCRYPTION_KEY;
  }
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const match = line.match(/^AUTH_ENCRYPTION_KEY=(.+)$/);
      if (match) {
        return match[1].trim();
      }
    }
  }
  return '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
}

const [uid, pwd, customKey] = process.argv.slice(2);

if (!uid || !pwd) {
  console.error(
    'Usage: npm run auth:encrypt -- <uid> <pwd> [optional-64-hex-key]',
  );
  process.exit(1);
}

const rawKey = customKey || loadEnvKey();
const key = /^[0-9a-fA-F]{64}$/.test(rawKey)
  ? Buffer.from(rawKey, 'hex')
  : crypto.createHash('sha256').update(rawKey).digest();

const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const payload = JSON.stringify({ uid, pwd, ts: Date.now() });
const encrypted = Buffer.concat([
  cipher.update(payload, 'utf8'),
  cipher.final(),
]);
const authTag = cipher.getAuthTag();

const token = [
  iv.toString('base64url'),
  authTag.toString('base64url'),
  encrypted.toString('base64url'),
].join('.');

console.log('\nAES-256-GCM Encrypted Credentials Token:\n');
console.log(token);
console.log('\nUse as X-Encrypted-Auth header OR in POST /api/v1/auth/login JSON body:');
console.log(JSON.stringify({ encryptedCredentials: token }, null, 2));
