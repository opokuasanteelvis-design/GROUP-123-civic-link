const config = require('../config');

/**
 * Send an SMS notification via Africa's Talking Sandbox API or a clearly labelled
 * local simulation adapter. Never throws on provider failure so report persistence
 * is never blocked (NFR-04).
 */
async function sendSmsNotification({ to, message, event, referenceCode }) {
  const recipient = to ? String(to).trim() : '';
  const hasRealAtConfig =
    config.sms.provider === 'africastalking' &&
    Boolean(config.sms.atApiKey) &&
    !config.sms.atApiKey.startsWith('replace-with-');

  if (!hasRealAtConfig || !recipient) {
    const reason = !hasRealAtConfig
      ? 'SMS_PROVIDER is set to mock or AT_API_KEY is not configured'
      : 'Reporter has no phone number on file';

    const simulatedResult = {
      delivered: true,
      simulated: true,
      mode: 'mock',
      provider: 'Simulated Local Adapter (No real SMS sent)',
      reason,
      event,
      referenceCode,
      to: recipient || 'no-phone-provided',
      message,
      timestamp: new Date().toISOString(),
    };
    if (config.nodeEnv !== 'test') {
      console.log('[SMS SIMULATED]', JSON.stringify(simulatedResult));
    }
    return simulatedResult;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const formBody = new URLSearchParams({
      username: config.sms.atUsername,
      to: recipient,
      message,
    });
    if (config.sms.atSenderId) {
      formBody.set('from', config.sms.atSenderId);
    }

    const response = await fetch(config.sms.atSandboxUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        apiKey: config.sms.atApiKey,
      },
      body: formBody.toString(),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsedBody = {};
    try {
      parsedBody = JSON.parse(rawText);
    } catch {
      parsedBody = { raw: rawText };
    }

    if (!response.ok) {
      throw new Error(`Africa's Talking returned HTTP ${response.status}`);
    }

    return {
      delivered: true,
      simulated: false,
      mode: 'africastalking-sandbox',
      provider: "Africa's Talking Sandbox",
      event,
      referenceCode,
      to: recipient,
      providerResponse: parsedBody,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    const failureResult = {
      delivered: false,
      simulated: false,
      mode: 'africastalking-sandbox',
      provider: "Africa's Talking Sandbox",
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
