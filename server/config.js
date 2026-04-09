import fs from 'fs';
import path from 'path';

function readSecret(name, fallback = '') {
  try {
    return fs.readFileSync(path.join('/secrets', name), 'utf8').trim();
  } catch {
    return process.env[name.toUpperCase().replace(/-/g, '_')] || fallback;
  }
}

const config = {
  port: parseInt(process.env.PORT || '3005', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  toastRestaurantGuid: process.env.TOAST_RESTAURANT_GUID || 'd71a5a30-bec9-4152-ace3-394cbb79a227',
  toastClientId: readSecret('toast_client_id'),
  toastClientSecret: readSecret('toast_client_secret'),
  toastApiBase: 'https://ws-api.toasttab.com',
  // Webhook shared secret (optional, for validating incoming Toast webhooks)
  webhookSecret: readSecret('toast_webhook_secret'),
  // Game defaults
  defaultLapThreshold: 200, // dollars per lap
  domain: process.env.DOMAIN || 'shakenbake.0effort.io',
};

export default config;
