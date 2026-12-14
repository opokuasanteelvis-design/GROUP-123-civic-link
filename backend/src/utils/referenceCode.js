const crypto = require('crypto');

/**
 * Generate a unique human-readable reference code such as CL-2026-8F3A1C.
 */
function generateReferenceCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CL-${year}-${suffix}`;
}

module.exports = { generateReferenceCode };
