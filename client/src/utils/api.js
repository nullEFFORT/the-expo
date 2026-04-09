const BASE = '/api';

async function request(path, options = {}) {
  const sessionToken = localStorage.getItem('snb_session');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (sessionToken) headers['X-Session-Token'] = sessionToken;

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  // Races
  getCurrentRace: () => request('/races/current'),
  startRace: (data) => request('/races', { method: 'POST', body: JSON.stringify(data) }),
  finishRace: (id) => request(`/races/${id}/finish`, { method: 'POST' }),
  getRaceQR: () => request('/races/qr'),
  getRaceHistory: () => request('/races/history'),

  // Players — joinRace now accepts bohPartnerName, bohPartnerRole, characterConfig
  joinRace: (data) => request('/players/join', { method: 'POST', body: JSON.stringify(data) }),
  getPlayer: (id) => request(`/players/${id}`),
  getAllPlayers: () => request('/players'),
  getPlayerOptions: () => request('/players/options'),

  // Auth & accounts
  getAvailableEmployees: () => request('/players/employees/available'),
  createAccount: (data) => request('/players/create', { method: 'POST', body: JSON.stringify(data) }),
  login: (alias, pin) => request('/players/login', { method: 'POST', body: JSON.stringify({ alias, pin }) }),
  getMe: () => request('/players/me'),
  logoutPlayer: () => request('/players/logout', { method: 'POST' }),

  // Games & voting
  getGames: () => request('/games'),
  castVote: (gameId) => request('/games/vote', { method: 'POST', body: JSON.stringify({ gameId }) }),
  getMyVote: () => request('/games/my-vote'),
  getLobbyPlayers: () => request('/lobby/players'),
  getLobbyQR: () => request('/lobby/qr'),

  // Trash talk
  getTrashTalkMessages: () => request('/trashtalk/messages'),
  sendTrashTalk: (data) => request('/trashtalk', { method: 'POST', body: JSON.stringify(data) }),
  getRecentTrashTalk: () => request('/trashtalk/recent'),

  // Coins & prizes
  getCoinBalance: (playerId) => request(`/coins/balance/${playerId}`),
  getPrizes: () => request('/prizes'),
  redeemPrize: (playerId, prizeId) => request('/coins/redeem', {
    method: 'POST',
    body: JSON.stringify({ playerId, prizeId }),
  }),
  getRedemptions: (playerId) => request(`/coins/redemptions/${playerId}`),

  // Boss Raid
  getBossRaidState: () => request('/boss-raid/state'),

  // Test webhook
  testWebhook: (data) => request('/webhook/test', { method: 'POST', body: JSON.stringify(data) }),
};
