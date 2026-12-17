const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');

test('verifies Razorpay webhook and payment signatures', async () => {
  const { verifyHmac } = await import('../public/security-utils.mjs');
  const paymentPayload = 'order_123|pay_123';
  const paymentSignature = crypto.createHmac('sha256', 'secret').update(paymentPayload).digest('hex');
  assert.equal(verifyHmac(paymentPayload, paymentSignature, 'secret'), true);
  assert.equal(verifyHmac(paymentPayload, 'bad', 'secret'), false);
});
