import logger from './logger.js';

const clients = new Map();
let nextClientId = 0;

const HEARTBEAT_INTERVAL = 30000;
const MAX_CLIENTS_PER_TYPE = 5;
const MAX_CLIENTS_TOTAL = 100;

/**
 * Add an SSE client.
 * @param {Response} res - Express response object
 * @param {'tv'|'mobile'} clientType - Client type
 * @param {number|null} playerId - Player ID for mobile clients
 */
export function addClient(res, clientType, playerId = null) {
  if (clients.size >= MAX_CLIENTS_TOTAL) {
    logger.warn(`SSE rejected: global limit (${MAX_CLIENTS_TOTAL}) reached`);
    res.writeHead(503).end();
    return null;
  }

  const clientId = ++nextClientId;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // Initial heartbeat
  res.write(`event: heartbeat\ndata: ${JSON.stringify({ time: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ time: new Date().toISOString() })}\n\n`);
    } catch {
      removeClient(clientId);
    }
  }, HEARTBEAT_INTERVAL);

  clients.set(clientId, {
    res,
    clientType,
    playerId,
    heartbeat,
    connectedAt: new Date().toISOString(),
  });

  logger.info(`SSE client connected: type=${clientType} playerId=${playerId} (id=${clientId}, total=${clients.size})`);

  res.on('close', () => removeClient(clientId));

  return clientId;
}

function removeClient(clientId) {
  const client = clients.get(clientId);
  if (!client) return;

  clearInterval(client.heartbeat);
  clients.delete(clientId);

  logger.info(`SSE client disconnected: type=${client.clientType} (id=${clientId}, total=${clients.size})`);
}

/**
 * Broadcast to all connected clients.
 */
export function broadcast(eventType, data) {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  const dead = [];

  for (const [id, client] of clients) {
    try {
      client.res.write(payload);
    } catch {
      dead.push(id);
    }
  }

  for (const id of dead) removeClient(id);
}

/**
 * Broadcast only to TV clients.
 */
export function broadcastToTVs(eventType, data) {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  const dead = [];

  for (const [id, client] of clients) {
    if (client.clientType !== 'tv') continue;
    try {
      client.res.write(payload);
    } catch {
      dead.push(id);
    }
  }

  for (const id of dead) removeClient(id);
}

/**
 * Send to a specific player's mobile client(s).
 */
export function sendToPlayer(playerId, eventType, data) {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  const dead = [];

  for (const [id, client] of clients) {
    if (client.clientType !== 'mobile' || client.playerId !== playerId) continue;
    try {
      client.res.write(payload);
    } catch {
      dead.push(id);
    }
  }

  for (const id of dead) removeClient(id);
}

export function getClientCount() {
  return clients.size;
}

export function getClientStats() {
  let tvCount = 0;
  let mobileCount = 0;
  for (const client of clients.values()) {
    if (client.clientType === 'tv') tvCount++;
    else mobileCount++;
  }
  return { total: clients.size, tv: tvCount, mobile: mobileCount };
}
