import config from './config.js';
import logger from './logger.js';

let cachedToken = null;
let tokenExpiresAt = 0;

export async function getToastToken() {
  // Return cached if still valid (with 5 min buffer)
  if (cachedToken && Date.now() < tokenExpiresAt - 5 * 60 * 1000) {
    return cachedToken;
  }

  if (!config.toastClientId || !config.toastClientSecret) {
    logger.warn('Toast credentials not configured');
    return null;
  }

  try {
    const res = await fetch(`${config.toastApiBase}/authentication/v1/authentication/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: config.toastClientId,
        clientSecret: config.toastClientSecret,
        userAccessType: 'TOAST_MACHINE_CLIENT',
      }),
    });

    const data = await res.json();

    if (data.status === 'SUCCESS' && data.token) {
      cachedToken = data.token.accessToken;
      tokenExpiresAt = Date.now() + (data.token.expiresIn * 1000);
      logger.info('Toast token refreshed, expires in', data.token.expiresIn, 'seconds');
      return cachedToken;
    }

    logger.error('Toast auth failed:', JSON.stringify(data));
    return null;
  } catch (err) {
    logger.error('Toast auth error:', err.message);
    return null;
  }
}

export async function toastFetch(path, options = {}) {
  const token = await getToastToken();
  if (!token) return null;

  const res = await fetch(`${config.toastApiBase}${path}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Toast-Restaurant-External-ID': config.toastRestaurantGuid,
      ...options.headers,
    },
  });

  return res.json();
}
