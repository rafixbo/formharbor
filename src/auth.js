'use strict';
const crypto = require('node:crypto');
const { safeEqual } = require('./util');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const hash = crypto.scryptSync(String(password), parts[1], 64).toString('hex');
  return safeEqual(hash, parts[2]);
}
function newSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}
function newApiToken() {
  return 'fh_' + crypto.randomBytes(24).toString('base64url');
}
const ROLE_RANK = { viewer: 1, editor: 2, owner: 3 };
function hasRole(user, minimum) {
  return Boolean(user) && (ROLE_RANK[user.role] || 0) >= (ROLE_RANK[minimum] || 99);
}
module.exports = { hashPassword, verifyPassword, newSessionToken, newApiToken, hasRole, ROLE_RANK };
