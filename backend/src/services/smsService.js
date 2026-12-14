const config = require('../config');

/**
 * Send an SMS notification via the configured sandbox or mock adapter.
 * Never throws on provider failure so report persistence is never blocked (NFR-04).
 */
async function sendSmsNotification({ to, message, event, referenceCode }) {
  const recipient = to || 'no-phone-provided';

  if (config.sms.provider !== 'http' || !config.sms.sandboxUrl) {
    const mockResult = {
      delivered: true,
      mode: 'mock',
      provider: 'mock-sms-sandbox',
      event,
      referenceCode,
      to: recipient,
      message,
      timestamp: new Date().toISOString(),
    };
    if (config.nodeEnv !== 'test') {
      console.log('[SMS MOCK SANDBOX]', JSON.stringify(mockResult));
    }
    return mockResult;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(config.sms.sandboxUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.sms.apiKey ? { Authorization: `Bearer ${config.sms.apiKey}` } : {}),
      },
      body: JSON.stringify({
        senderId: config.sms.senderId,
        to: recipient,
        message,
        metadata: { event, referenceCode },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`SMS sandbox returned HTTP ${response.status}`);
    }

    const body = await response.json().catch(() => ({}));
    return {
      delivered: true,
      mode: 'http',
      provider: 'http-sms-sandbox',
      event,
      referenceCode,
      to: recipient,
      providerResponse: body,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    const failureResult = {
      delivered: false,
      mode: 'http',
      provider: 'http-sms-sandbox',
      event,
      referenceCode,
      to: recipient,
      error: err.message,
      timestamp: new Date().toISOString(),
    };
    if (config.nodeEnv !== 'test') {
      console.warn('[SMS SANDBOX ERROR - REPORT PRESERVED]', JSON.stringify(failureResult));
    }
    return failureResult;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { sendSmsNotification };
