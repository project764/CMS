const crypto = require('crypto');
const env = require('../config/env');

function getCheckoutSecret() {
  return env.razorpayKeySecret || env.razorpayWebhookSecret;
}

async function createGatewayOrder({ amountInr, receipt }) {
  const orderId = `order_sim_${crypto.randomBytes(8).toString('hex')}`;
  return {
    id: orderId,
    amount: Math.round(amountInr * 100),
    amountInr,
    currency: env.paymentCurrency,
    receipt,
    gatewayName: env.razorpayKeyId ? 'razorpay' : 'simulator',
    keyId: env.razorpayKeyId || 'rzp_test_simulator',
  };
}

function signCheckout({ orderId, paymentId }) {
  return crypto
    .createHmac('sha256', getCheckoutSecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  const expected = signCheckout({ orderId, paymentId });
  if (!signature || signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

function signWebhookBody(rawBody) {
  return crypto
    .createHmac('sha256', env.razorpayWebhookSecret)
    .update(rawBody)
    .digest('hex');
}

function verifyWebhookSignature(rawBody, signatureHeader) {
  if (!rawBody || !signatureHeader) return false;
  const expected = signWebhookBody(rawBody);
  if (signatureHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
}

module.exports = {
  createGatewayOrder,
  signCheckout,
  verifyCheckoutSignature,
  signWebhookBody,
  verifyWebhookSignature,
};
