const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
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

  // Players
  joinRace: (data) => request('/players/join', { method: 'POST', body: JSON.stringify(data) }),
  getPlayer: (id) => request(`/players/${id}`),
  getAllPlayers: () => request('/players'),
  getPlayerOptions: () => request('/players/options'),

  // Trash talk
  getTrashTalkMessages: () => request('/trashtalk/messages'),
  sendTrashTalk: (data) => request('/trashtalk', { method: 'POST', body: JSON.stringify(data) }),
  getRecentTrashTalk: () => request('/trashtalk/recent'),

  // Test webhook
  testWebhook: (data) => request('/webhook/test', { method: 'POST', body: JSON.stringify(data) }),
};
