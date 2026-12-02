import * as crypto from 'crypto';

const [password] = process.argv.slice(2);

if (!password) {
  console.error('Usage: npm run auth:hash-pwd -- <password>');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.scryptSync(password, salt, 64).toString('hex');
const hash = `scrypt:${salt}:${derived}`;

console.log('\nSet this in your .env file as AUTH_PWD_HASH:\n');
console.log(`AUTH_PWD_HASH=${hash}`);
