#!/usr/bin/env node
/**
 * simulate.js — Replay a real Toast shift through the game engines
 *
 * Usage:
 *   node scripts/simulate.js --date 20260328 [--game battle_royale|boss_raid|race] [--speed 60] [--server http://localhost:3005]
 *
 * Options:
 *   --date    Business date (YYYYMMDD). Defaults to most recent Saturday.
 *   --game    Game mode to simulate. Default: battle_royale
 *   --speed    Compression ratio: 60 = 1 real hour per minute.
 *   --duration Target run time in seconds. Overrides --speed. Default: 60
 *   --server  Expo server URL. Default: http://localhost:3005
 *   --pin     Admin PIN. Default: 1234
 *   --fetch   Re-fetch from Toast API even if cache exists
 *   --dry     Parse and print orders without sending to server
 *
 * What it does:
 *   1. Checks for a cached order file in scripts/cache/<date>.json
 *   2. If not cached (or --fetch), fetches full orders from Toast API + resolves names
 *   3. Starts the requested game via admin API
 *   4. Replays orders in chronological order, compressed by --speed
 *   5. Prints a live summary as events fire
 */

import fetch from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── CLI args ──────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
function arg(name, def) {
  const i = args.indexOf(`--${name}`);
  return i !== -1 ? args[i + 1] : def;
}
function flag(name) { return args.includes(`--${name}`); }

const SERVER   = arg('server', 'http://localhost:3005');
const GAME     = arg('game', 'battle_royale');
const PIN      = arg('pin', '1234');
const DRY      = flag('dry');
const REFETCH  = flag('fetch');
const BURST    = flag('burst');     // fire all orders as fast as possible (~150ms apart)
const DURATION = arg('duration');   // target run time in seconds (auto-calculates speed)
const SPEED    = parseInt(arg('speed', '60'), 10); // fallback if --duration not set

// Default date: most recent Saturday
function mostRecentSaturday() {
  const d = new Date();
  const day = d.getDay(); // 0=Sun 6=Sat
  const daysBack = day === 6 ? 0 : (day + 1);
  d.setDate(d.getDate() - daysBack);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}
const DATE = arg('date', mostRecentSaturday());

const CACHE_DIR  = path.join(__dirname, 'cache');
const CACHE_FILE = path.join(CACHE_DIR, `${DATE}.json`);

// ── HTTP helpers ──────────────────────────────────────────────────────────────

function httpRequest(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const mod   = url.startsWith('https') ? https : fetch;
    const opts  = new URL(url);
    const req   = mod.request({
      hostname: opts.hostname,
      port: opts.port,
      path: opts.pathname + opts.search,
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// ── Toast API ─────────────────────────────────────────────────────────────────

const TOAST_AUTH_URL = 'https://ws-api.toasttab.com/authentication/v1/authentication/login';
const TOAST_BASE     = 'https://ws-api.toasttab.com';
const REST_GUID      = 'd71a5a30-bec9-4152-ace3-394cbb79a227';

// Load credentials from .env or environment
function loadCreds() {
  const envPath = path.join(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const [k, v] = line.split('=');
      if (k && v && !process.env[k.trim()]) {
        process.env[k.trim()] = v.trim();
      }
    }
  }
  const id     = process.env.TOAST_CLIENT_ID;
  const secret = process.env.TOAST_CLIENT_SECRET;
  if (!id || !secret) throw new Error('TOAST_CLIENT_ID / TOAST_CLIENT_SECRET not set');
  return { id, secret };
}

async function toastAuth() {
  const { id, secret } = loadCreds();
  const r = await httpRequest(TOAST_AUTH_URL, {
    method: 'POST',
    body: { clientId: id, clientSecret: secret, userAccessType: 'TOAST_MACHINE_CLIENT' },
  });
  if (!r.body?.token?.accessToken) throw new Error('Toast auth failed: ' + JSON.stringify(r.body));
  return r.body.token.accessToken;
}

function toastHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    'Toast-Restaurant-External-ID': REST_GUID,
    'Content-Type': 'application/json',
  };
}

async function fetchOrdersForDate(date, token) {
  const r = await httpRequest(`${TOAST_BASE}/orders/v2/orders?businessDate=${date}&pageSize=100`, {
    headers: toastHeaders(token),
  });
  if (!Array.isArray(r.body)) throw new Error('Orders list failed: ' + JSON.stringify(r.body).slice(0, 200));
  return r.body;
}

async function fetchOrderDetail(guid, token) {
  const r = await httpRequest(`${TOAST_BASE}/orders/v2/orders/${guid}`, {
    headers: toastHeaders(token),
  });
  return r.body;
}

async function fetchEmployees(token) {
  const r = await httpRequest(`${TOAST_BASE}/labor/v1/employees`, {
    headers: toastHeaders(token),
  });
  if (!Array.isArray(r.body)) throw new Error('Employees failed: ' + JSON.stringify(r.body).slice(0, 200));
  return r.body;
}

// ── Order parser (mirrors server/routes/webhook.js parseToastOrder) ───────────

const DESSERT_KW = ['cake','pie','pudding','cheesecake','brownie','dessert','cobbler','mousse','tiramisu','sorbet','gelato','cookie','ice cream','sundae','creme brulee'];
const EXCLUDE_NAMES = ['default online ordering'];

function parseOrder(o, empMap) {
  const serverGuid = o?.server?.guid;
  if (!serverGuid) return null;

  const emp = empMap[serverGuid] || {};
  if (emp.deleted) return null;
  if (emp.isBoh) return null;
  if (EXCLUDE_NAMES.includes((emp.name || '').toLowerCase())) return null;

  let checkTotal = 0, tipTotal = 0, itemCount = 0;
  let hasVoid = false, hasComp = false, hasDessert = false;
  let closedAt = null;

  for (const check of o.checks || []) {
    checkTotal += check.totalAmount || 0;
    if (check.appliedDiscounts?.length) hasComp = true;
    for (const pmt of check.payments || []) {
      tipTotal += pmt.tipAmount || 0;
      if (pmt.paidDate && !closedAt) closedAt = pmt.paidDate;
    }
    for (const sel of check.selections || []) {
      if (sel.voided) { hasVoid = true; continue; }
      const nm = (sel.displayName || sel.name || '').toLowerCase();
      itemCount += sel.quantity || 1;
      if (DESSERT_KW.some(kw => nm.includes(kw))) hasDessert = true;
    }
  }

  return {
    toastOrderGuid:    o.guid,
    toastEmployeeGuid: serverGuid,
    serverName:        emp.name || serverGuid.slice(0, 8),
    closedAt,
    checkTotal:        Math.round(checkTotal * 100) / 100,
    tipAmount:         Math.round(tipTotal * 100) / 100,
    tipPct:            checkTotal > 0 ? Math.round((tipTotal / checkTotal) * 1000) / 1000 : 0,
    itemCount,
    hasVoid,
    hasComp,
    hasDessert,
  };
}

// ── Fetch + cache ─────────────────────────────────────────────────────────────

async function getOrderData(date) {
  if (!REFETCH && fs.existsSync(CACHE_FILE)) {
    console.log(`📦 Using cached data: scripts/cache/${date}.json`);
    return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  }

  console.log(`🔑 Authenticating with Toast API...`);
  const token = await toastAuth();

  console.log(`📋 Fetching employee list...`);
  const employees = await fetchEmployees(token);

  // Build guid map (v2 guid → info)
  const empMap = {};
  for (const e of employees) {
    const info = {
      name:    `${(e.firstName || '').trim()} ${(e.lastName || '').trim()}`.trim(),
      deleted: e.deleted || false,
      isBoh:   false, // TODO: detect from job references if needed
    };
    if (e.v2EmployeeGuid) empMap[e.v2EmployeeGuid] = info;
    if (e.guid)           empMap[e.guid] = info;           // fallback
  }
  console.log(`   ${Object.keys(empMap).length / 2 | 0} employees loaded`);

  console.log(`📅 Fetching order GUIDs for ${date}...`);
  const guids = await fetchOrdersForDate(date, token);
  console.log(`   ${guids.length} orders found`);

  const orders = [];
  for (let i = 0; i < guids.length; i++) {
    const o = await fetchOrderDetail(guids[i], token);
    const parsed = parseOrder(o, empMap);
    if (parsed) orders.push(parsed);
    if ((i + 1) % 10 === 0) process.stdout.write(`   fetched ${i + 1}/${guids.length}...\r`);
  }
  console.log(`   parsed ${orders.length} FOH orders from ${guids.length} total\n`);

  orders.sort((a, b) => (a.closedAt || 'z') < (b.closedAt || 'z') ? -1 : 1);

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify({ date, orders }, null, 2));
  console.log(`💾 Cached to scripts/cache/${date}.json`);

  return { date, orders };
}

// ── Server API helpers ────────────────────────────────────────────────────────

async function serverPost(path, body = {}) {
  return httpRequest(`${SERVER}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-pin': PIN },
    body,
  });
}

async function serverGet(path) {
  return httpRequest(`${SERVER}${path}`);
}

// ── Game start/end ────────────────────────────────────────────────────────────

async function startGame() {
  if (GAME === 'battle_royale') {
    const r = await serverPost('/api/admin/battle-royale/start', {});
    if (r.status === 409) { console.log(`⚔  Battle Royale already active — joining existing run`); return; }
    if (r.status !== 200) throw new Error(`Start failed: ${JSON.stringify(r.body)}`);
    console.log(`⚔  Battle Royale started (run ${r.body.id})`);
  } else if (GAME === 'boss_raid') {
    const r = await serverPost('/api/admin/boss-raid/start', {});
    if (r.status === 409) { console.log(`👹 Boss Raid already active — joining existing run`); return; }
    if (r.status !== 200) throw new Error(`Start failed: ${JSON.stringify(r.body)}`);
    console.log(`👹 Boss Raid started`);
  } else if (GAME === 'race') {
    const r = await serverPost('/api/admin/launch-winner', { gameType: 'shake_n_bake' });
    if (r.status !== 200) throw new Error(`Start failed: ${JSON.stringify(r.body)}`);
    console.log(`🏎  Race started`);
  } else {
    throw new Error(`Unknown game: ${GAME}`);
  }
}

async function endGame() {
  if (GAME === 'battle_royale') {
    await serverPost('/api/admin/battle-royale/end', { outcome: 'sim_ended' });
  } else if (GAME === 'boss_raid') {
    await serverPost('/api/admin/boss-raid/end', { outcome: 'sim_ended' });
  }
}

// ── Replay ────────────────────────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function replay(rawOrders) {
  // Strip null timestamps, zero-dollar orders, and excluded names
  const orders = rawOrders.filter(o =>
    o.closedAt &&
    o.checkTotal > 0 &&
    !EXCLUDE_NAMES.includes((o.serverName || '').toLowerCase())
  );
  orders.sort((a, b) => a.closedAt < b.closedAt ? -1 : 1);

  if (!orders.length) { console.log('No orders to replay'); return; }

  // Determine time range
  const firstTs = new Date(orders[0].closedAt).getTime();
  const lastTs  = new Date(orders[orders.length - 1].closedAt).getTime();
  const realDuration = lastTs - firstTs;

  // Auto-calculate speed from --duration if provided
  const speed = DURATION
    ? realDuration / (parseFloat(DURATION) * 1000)
    : SPEED;
  const simDuration = realDuration / speed;

  // Pace check every 10 sim-minutes of order time — tracked inline, not by wall clock
  const PACE_INTERVAL_SIM_MS = 10 * 60 * 1000;
  let nextPaceCheckAt = firstTs + PACE_INTERVAL_SIM_MS;

  const startWall = Date.now();
  const paceCheckRealMs = PACE_INTERVAL_SIM_MS / speed;

  console.log(`\n🎬 Replaying ${orders.length} orders`);
  console.log(`   Real time range: ${new Date(firstTs).toLocaleTimeString()} – ${new Date(lastTs).toLocaleTimeString()}`);
  console.log(`   Speed: ${Math.round(speed)}x → runs in ~${(simDuration / 1000).toFixed(0)}s`);
  console.log(`   Pace check every ~${(paceCheckRealMs / 1000).toFixed(1)}s real time`);
  console.log(`   Press Ctrl+C to abort\n`);

  for (let i = 0; i < orders.length; i++) {
    const order = orders[i];
    const orderTs = new Date(order.closedAt).getTime();
    // Fire pace checks for any 10-minute sim boundaries we've crossed
    while (orderTs >= nextPaceCheckAt) {
      if (!BURST) {
        const targetMs = (nextPaceCheckAt - firstTs) / speed;
        const wait = targetMs - (Date.now() - startWall);
        if (wait > 0 && wait < 2_147_483_647) await sleep(wait);
      }
      await serverPost('/api/admin/battle-royale/pace-check', {});
      console.log(`⚡ PACE CHECK [${new Date(nextPaceCheckAt).toLocaleTimeString()}]`);
      nextPaceCheckAt += PACE_INTERVAL_SIM_MS;
    }

    if (!BURST) {
      const targetSimMs = (orderTs - firstTs) / speed;
      const elapsed = Date.now() - startWall;
      const waitMs = targetSimMs - elapsed;
      if (waitMs > 0 && waitMs < 2_147_483_647) await sleep(waitMs);
    } else {
      await sleep(150);
    }

    // Send to webhook
    const r = await serverPost('/api/webhook/orders', buildWebhookPayload(order));

    const icon  = r.status === 200 ? '✅' : '❌';
    const heals = [];
    const dmg   = [];
    if (order.hasVoid)             dmg.push('void');
    if (order.hasComp)             dmg.push('comp');
    if (order.checkTotal >= 100)   heals.push('big check');
    if (order.hasDessert)          heals.push('dessert');
    if (order.tipPct > 0.20)       heals.push('tip');
    if (order.itemCount >= 3)      heals.push('combo');

    const tags = [
      dmg.length  ? `🔴 ${dmg.join(',')}` : '',
      heals.length ? `🟢 ${heals.join(',')}` : '',
    ].filter(Boolean).join(' ');

    console.log(`${icon} [${i+1}/${orders.length}] ${order.serverName.padEnd(20)} $${order.checkTotal.toFixed(2).padStart(7)} ${tags}`);
  }

  console.log(`\n✅ Replay complete in ${((Date.now() - startWall) / 1000).toFixed(1)}s real time`);
}

// Build a webhook-compatible payload from a parsed sim order
// (mirrors the shape parseToastOrder returns in webhook.js)
function buildWebhookPayload(order) {
  return {
    // Wrap in a real-looking Toast order structure
    guid: order.toastOrderGuid,
    server: { guid: order.toastEmployeeGuid },
    revenueCenter: { name: 'Simulation' },
    numberOfGuests: 2,
    checks: [
      {
        totalAmount: order.checkTotal,
        appliedDiscounts: order.hasComp ? [{ guid: 'sim-comp' }] : [],
        payments: [
          {
            tipAmount: order.tipAmount,
            paidDate: order.closedAt,
          }
        ],
        selections: buildSelections(order),
      }
    ],
  };
}

function buildSelections(order) {
  const sels = [];
  // Fill item count
  for (let i = 0; i < Math.max(1, order.itemCount); i++) {
    const isDessert = order.hasDessert && i === 0;
    sels.push({
      displayName: isDessert ? 'Cheesecake' : 'Entree',
      quantity: 1,
      price: order.checkTotal / Math.max(1, order.itemCount),
      voided: false,
    });
  }
  // Add a voided item if needed
  if (order.hasVoid) {
    sels.push({ displayName: 'Voided Item', quantity: 1, price: 0, voided: true });
  }
  return sels;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🎮 The Expo Simulator`);
  console.log(`   Date: ${DATE.slice(0,4)}-${DATE.slice(4,6)}-${DATE.slice(6,8)}`);
  console.log(`   Game: ${GAME}`);
  console.log(`   Duration: ${DURATION ? DURATION + 's' : SPEED + 'x'}`);
  console.log(`   Server: ${SERVER}\n`);

  const { orders } = await getOrderData(DATE);

  if (DRY) {
    console.log('\n-- DRY RUN: orders that would be sent --');
    const serverTotals = {};
    for (const o of orders) {
      if (!serverTotals[o.serverName]) serverTotals[o.serverName] = { checks: 0, rev: 0 };
      serverTotals[o.serverName].checks++;
      serverTotals[o.serverName].rev += o.checkTotal;
    }
    for (const [name, t] of Object.entries(serverTotals).sort((a,b) => b[1].rev - a[1].rev)) {
      console.log(`  ${name.padEnd(22)} ${String(t.checks).padStart(3)} checks  $${t.rev.toFixed(2).padStart(8)}`);
    }
    console.log(`\nTotal: ${orders.length} orders`);
    return;
  }

  // Check server is reachable
  try {
    const health = await serverGet('/health');
    if (health.status !== 200) throw new Error(`HTTP ${health.status}`);
    console.log(`✅ Server reachable`);
  } catch (e) {
    console.error(`❌ Cannot reach server at ${SERVER}: ${e.message}`);
    console.error(`   Is the Expo running? Try: docker compose up -d`);
    process.exit(1);
  }

  await startGame();
  try {
    await replay(orders);
  } finally {
    await endGame();
    console.log('🏁 Game ended');
  }
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
