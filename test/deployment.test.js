const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');

process.env.CUTLINE_ACCESS_KEY = 'test-deployment-access-key-with-32-characters';
process.env.CORS_ORIGINS = 'https://cutline.example';

const { isAllowedOrigin, isAuthorized, isSignedDownload } = require('../server');

test('requires the configured access key for protected API requests', () => {
  const request = (authorization) => ({
    get: (name) => name.toLowerCase() === 'authorization' ? authorization : undefined
  });

  assert.equal(isAuthorized(request('Bearer test-deployment-access-key-with-32-characters')), true);
  assert.equal(isAuthorized(request('Bearer wrong-key')), false);
  assert.equal(isAuthorized(request(undefined)), false);
});

test('accepts only unexpired signed download links and configured CORS origins', () => {
  const expires = Math.floor(Date.now() / 1000) + 60;
  const payload = `unknown\nzip\n\n${expires}`;
  const signature = crypto
    .createHmac('sha256', process.env.CUTLINE_ACCESS_KEY)
    .update(payload)
    .digest('hex');
  const request = {
    method: 'GET',
    path: '/jobs/unknown/zip',
    query: { expires: String(expires), signature }
  };

  assert.equal(isSignedDownload(request), true);
  assert.equal(isSignedDownload({ ...request, query: { ...request.query, signature: 'invalid' } }), false);
  assert.equal(isSignedDownload({
    ...request,
    query: { ...request.query, expires: String(Math.floor(Date.now() / 1000) - 1) }
  }), false);
  assert.equal(isAllowedOrigin('https://cutline.example'), true);
  assert.equal(isAllowedOrigin('https://untrusted.example'), false);
});
