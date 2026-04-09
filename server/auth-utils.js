import crypto from 'crypto';

function hashPin(pin, salt) {
  return crypto.pbkdf2Sync(pin, salt, 10000, 64, 'sha512').toString('hex');
}

export function generatePinHash(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${hashPin(pin, salt)}`;
}

export function verifyPin(pin, storedHash) {
  const [salt, hash] = storedHash.split(':');
  return hashPin(pin, salt) === hash;
}
