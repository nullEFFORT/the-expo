const config = {
  port: parseInt(process.env.PORT || '3005', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  toastRestaurantGuid: process.env.TOAST_RESTAURANT_GUID || '',
  toastClientId: process.env.TOAST_CLIENT_ID || '',
  toastClientSecret: process.env.TOAST_CLIENT_SECRET || '',
  toastApiBase: 'https://ws-api.toasttab.com',
  // Webhook shared secret (optional, for validating incoming Toast webhooks)
  webhookSecret: process.env.TOAST_WEBHOOK_SECRET || '',
  // Game defaults
  defaultLapThreshold: 200, // dollars per lap
  domain: process.env.DOMAIN || 'localhost:3005',
};

export default config;
