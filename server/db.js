import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import logger from './logger.js';

const DATA_DIR = process.env.DATA_DIR || './data';
const DB_PATH = path.join(DATA_DIR, 'shake-n-bake.db');

let db = null;

export function initDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      toast_employee_guid TEXT UNIQUE,
      display_name TEXT NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'shopping_cart',
      color_scheme TEXT NOT NULL DEFAULT '#ff0000',
      created_at TEXT DEFAULT (datetime('now')),
      last_seen_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS races (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      race_type TEXT NOT NULL DEFAULT 'total_revenue',
      status TEXT NOT NULL DEFAULT 'active',
      join_token TEXT NOT NULL UNIQUE,
      started_at TEXT DEFAULT (datetime('now')),
      finished_at TEXT,
      config TEXT DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS race_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      race_id INTEGER NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      player_id INTEGER NOT NULL REFERENCES players(id),
      score REAL NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      laps INTEGER NOT NULL DEFAULT 0,
      power_ups INTEGER NOT NULL DEFAULT 0,
      spinouts INTEGER NOT NULL DEFAULT 0,
      UNIQUE(race_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      toast_order_guid TEXT UNIQUE,
      toast_employee_guid TEXT,
      player_id INTEGER REFERENCES players(id),
      race_id INTEGER REFERENCES races(id),
      check_total REAL DEFAULT 0,
      item_count INTEGER DEFAULT 0,
      items_json TEXT DEFAULT '[]',
      has_dessert INTEGER DEFAULT 0,
      has_void INTEGER DEFAULT 0,
      has_comp INTEGER DEFAULT 0,
      revenue_center TEXT,
      received_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trash_talk (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_player_id INTEGER NOT NULL REFERENCES players(id),
      to_player_id INTEGER REFERENCES players(id),
      message TEXT NOT NULL,
      race_id INTEGER REFERENCES races(id),
      sent_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS race_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      race_id INTEGER NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      player_id INTEGER NOT NULL REFERENCES players(id),
      final_position INTEGER NOT NULL,
      final_score REAL NOT NULL,
      prize TEXT
    );

    CREATE TABLE IF NOT EXISTS coin_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id),
      amount INTEGER NOT NULL,
      reason TEXT NOT NULL,
      race_id INTEGER REFERENCES races(id),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prizes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      cost_coins INTEGER NOT NULL,
      image_url TEXT,
      quantity_available INTEGER DEFAULT -1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prize_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id),
      prize_id INTEGER NOT NULL REFERENCES prizes(id),
      coins_spent INTEGER NOT NULL,
      fulfilled INTEGER NOT NULL DEFAULT 0,
      fulfilled_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS toast_employees (
      guid TEXT PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT,
      deleted INTEGER NOT NULL DEFAULT 0,
      job_titles TEXT,
      is_boh INTEGER NOT NULL DEFAULT 0,
      last_synced TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS player_sessions (
      token TEXT PRIMARY KEY,
      player_id INTEGER NOT NULL REFERENCES players(id),
      created_at TEXT DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS game_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL REFERENCES players(id),
      game_id TEXT NOT NULL,
      voted_at TEXT DEFAULT (datetime('now')),
      UNIQUE(player_id)
    );

    CREATE INDEX IF NOT EXISTS idx_orders_race ON orders(race_id);
    CREATE INDEX IF NOT EXISTS idx_orders_player ON orders(player_id);
    CREATE INDEX IF NOT EXISTS idx_race_entries_race ON race_entries(race_id);
    CREATE INDEX IF NOT EXISTS idx_trash_talk_race ON trash_talk(race_id);
    CREATE INDEX IF NOT EXISTS idx_coin_tx_player ON coin_transactions(player_id);

    -- ── Boss Raid ────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS boss_raid_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quest_id TEXT NOT NULL,
      started_at TEXT DEFAULT (datetime('now')),
      ended_at TEXT,
      outcome TEXT,
      final_area TEXT,
      total_damage REAL DEFAULT 0,
      total_sales REAL DEFAULT 0,
      config TEXT DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS boss_raid_heroes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES boss_raid_runs(id),
      player_id INTEGER NOT NULL REFERENCES players(id),
      class TEXT NOT NULL,
      current_hp INTEGER NOT NULL DEFAULT 100,
      max_hp INTEGER NOT NULL DEFAULT 100,
      damage_dealt REAL DEFAULT 0,
      heals_dealt REAL DEFAULT 0,
      downs INTEGER DEFAULT 0,
      mvp_stat TEXT,
      UNIQUE(run_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS boss_raid_encounters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES boss_raid_runs(id),
      mob_type TEXT NOT NULL,
      area TEXT,
      started_at TEXT DEFAULT (datetime('now')),
      defeated_at TEXT,
      mob_max_hp INTEGER,
      damage_taken INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS expected_pace (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_of_week INTEGER NOT NULL,
      hour INTEGER NOT NULL,
      expected_dollars REAL NOT NULL,
      sample_count INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(day_of_week, hour)
    );

    CREATE TABLE IF NOT EXISTS boss_raid_narration_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES boss_raid_runs(id),
      timestamp TEXT DEFAULT (datetime('now')),
      event_type TEXT,
      message TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_boss_run_started ON boss_raid_runs(started_at);
    CREATE INDEX IF NOT EXISTS idx_boss_heroes_run ON boss_raid_heroes(run_id);
    CREATE INDEX IF NOT EXISTS idx_boss_encounters_run ON boss_raid_encounters(run_id);
    CREATE INDEX IF NOT EXISTS idx_expected_pace_dow_hour ON expected_pace(day_of_week, hour);

    -- ── Battle Royale ────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS battle_royale_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT DEFAULT (datetime('now')),
      ended_at TEXT,
      outcome TEXT,
      winner_id INTEGER REFERENCES players(id),
      player_count INTEGER DEFAULT 0,
      config TEXT DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS battle_royale_fighters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES battle_royale_runs(id),
      player_id INTEGER NOT NULL REFERENCES players(id),
      final_hp INTEGER NOT NULL DEFAULT 0,
      max_hp INTEGER NOT NULL DEFAULT 100,
      total_revenue REAL DEFAULT 0,
      voids INTEGER DEFAULT 0,
      comps INTEGER DEFAULT 0,
      big_checks INTEGER DEFAULT 0,
      desserts INTEGER DEFAULT 0,
      eliminated_at TEXT,
      final_position INTEGER,
      UNIQUE(run_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS battle_royale_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES battle_royale_runs(id),
      player_id INTEGER REFERENCES players(id),
      event_type TEXT NOT NULL,
      hp_change INTEGER DEFAULT 0,
      reason TEXT,
      timestamp TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_br_run_started ON battle_royale_runs(started_at);
    CREATE INDEX IF NOT EXISTS idx_br_fighters_run ON battle_royale_fighters(run_id);
  `);

  // Migrations for existing DBs — safe to re-run (errors = column already exists)
  const playerMigrations = [
    'ALTER TABLE players ADD COLUMN boh_partner_name TEXT',
    'ALTER TABLE players ADD COLUMN boh_partner_role TEXT',
    'ALTER TABLE players ADD COLUMN coins INTEGER DEFAULT 0',
    'ALTER TABLE players ADD COLUMN character_config TEXT',
    'ALTER TABLE players ADD COLUMN real_name TEXT',
    'ALTER TABLE players ADD COLUMN alias TEXT',
    'ALTER TABLE players ADD COLUMN pin_hash TEXT',
    'ALTER TABLE players ADD COLUMN profile_complete INTEGER NOT NULL DEFAULT 0',
  ];
  for (const sql of playerMigrations) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }

  // Unique index on alias (partial — only where alias IS NOT NULL)
  try {
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_players_alias ON players(alias) WHERE alias IS NOT NULL`);
  } catch { /* already exists */ }

  logger.info(`Database initialized at ${DB_PATH}`);
}

// ── Players ──────────────────────────────────────────────────────────

const stmts = {};

function prepare(key, sql) {
  if (!stmts[key]) stmts[key] = db.prepare(sql);
  return stmts[key];
}

export function createPlayer({ toastEmployeeGuid, displayName, vehicleType, colorScheme }) {
  const stmt = prepare('createPlayer', `
    INSERT INTO players (toast_employee_guid, display_name, vehicle_type, color_scheme)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(toast_employee_guid) DO UPDATE SET
      display_name = excluded.display_name,
      vehicle_type = excluded.vehicle_type,
      color_scheme = excluded.color_scheme,
      last_seen_at = datetime('now')
  `);
  stmt.run(toastEmployeeGuid, displayName, vehicleType || 'shopping_cart', colorScheme || '#ff0000');
  return getPlayerByToastGuid(toastEmployeeGuid);
}

export function getPlayer(id) {
  return prepare('getPlayer', 'SELECT * FROM players WHERE id = ?').get(id);
}

export function getPlayerByToastGuid(guid) {
  return prepare('getPlayerByGuid', 'SELECT * FROM players WHERE toast_employee_guid = ?').get(guid);
}

export function getAllPlayers() {
  return prepare('getAllPlayers', 'SELECT * FROM players ORDER BY display_name').all();
}

export function touchPlayer(id) {
  prepare('touchPlayer', "UPDATE players SET last_seen_at = datetime('now') WHERE id = ?").run(id);
}

export function updatePlayerBOHPartner(playerId, name, role) {
  prepare('updateBOH', `
    UPDATE players SET boh_partner_name = ?, boh_partner_role = ? WHERE id = ?
  `).run(name, role, playerId);
}

export function updatePlayerCharacter(playerId, characterConfig) {
  prepare('updateCharacter', `
    UPDATE players SET character_config = ? WHERE id = ?
  `).run(JSON.stringify(characterConfig), playerId);
}

export function getPlayerCoins(playerId) {
  const row = prepare('getCoins', 'SELECT coins FROM players WHERE id = ?').get(playerId);
  return row ? row.coins : 0;
}

export function addCoins(playerId, amount, reason, raceId = null) {
  const tx = db.transaction(() => {
    prepare('insertCoinTx', `
      INSERT INTO coin_transactions (player_id, amount, reason, race_id)
      VALUES (?, ?, ?, ?)
    `).run(playerId, amount, reason, raceId);
    prepare('incrementCoins', `
      UPDATE players SET coins = coins + ? WHERE id = ?
    `).run(amount, playerId);
  });
  tx();
}

export function spendCoins(playerId, amount, reason) {
  const tx = db.transaction(() => {
    const row = prepare('getCoinsForSpend', 'SELECT coins FROM players WHERE id = ?').get(playerId);
    if (!row || row.coins < amount) {
      throw new Error(`Insufficient coins: have ${row ? row.coins : 0}, need ${amount}`);
    }
    prepare('insertSpendTx', `
      INSERT INTO coin_transactions (player_id, amount, reason)
      VALUES (?, ?, ?)
    `).run(playerId, -amount, reason);
    prepare('decrementCoins', `
      UPDATE players SET coins = coins - ? WHERE id = ?
    `).run(amount, playerId);
  });
  tx();
}

export function getCoinTransactions(playerId, limit = 20) {
  return prepare('getCoinTxs', `
    SELECT * FROM coin_transactions WHERE player_id = ?
    ORDER BY created_at DESC LIMIT ?
  `).all(playerId, limit);
}

// ── Prizes ───────────────────────────────────────────────────────────

export function createPrize({ name, description, costCoins, imageUrl, quantityAvailable }) {
  const result = prepare('createPrize', `
    INSERT INTO prizes (name, description, cost_coins, image_url, quantity_available)
    VALUES (?, ?, ?, ?, ?)
  `).run(name, description || null, costCoins, imageUrl || null, quantityAvailable ?? -1);
  return getPrize(result.lastInsertRowid);
}

export function getPrize(id) {
  return prepare('getPrize', 'SELECT * FROM prizes WHERE id = ?').get(id);
}

export function getActivePrizes() {
  return prepare('getActivePrizes', `
    SELECT * FROM prizes
    WHERE active = 1 AND (quantity_available = -1 OR quantity_available > 0)
    ORDER BY cost_coins ASC
  `).all();
}

export function getAllPrizes() {
  return prepare('getAllPrizes', 'SELECT * FROM prizes ORDER BY created_at DESC').all();
}

export function updatePrize(id, updates) {
  const allowed = ['name', 'description', 'cost_coins', 'image_url', 'quantity_available', 'active'];
  const fields = [];
  const values = [];
  for (const key of allowed) {
    if (updates[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(updates[key]);
    }
  }
  if (fields.length === 0) return getPrize(id);
  values.push(id);
  db.prepare(`UPDATE prizes SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  return getPrize(id);
}

export function deletePrize(id) {
  prepare('softDeletePrize', 'UPDATE prizes SET active = 0 WHERE id = ?').run(id);
}

export function redeemPrize(playerId, prizeId) {
  const tx = db.transaction(() => {
    const prize = prepare('getPrizeForRedeem', 'SELECT * FROM prizes WHERE id = ? AND active = 1').get(prizeId);
    if (!prize) throw new Error('Prize not found or inactive');
    if (prize.quantity_available !== -1 && prize.quantity_available <= 0) {
      throw new Error('Prize out of stock');
    }

    const player = prepare('getPlayerForRedeem', 'SELECT coins FROM players WHERE id = ?').get(playerId);
    if (!player || player.coins < prize.cost_coins) {
      throw new Error(`Insufficient coins: have ${player ? player.coins : 0}, need ${prize.cost_coins}`);
    }

    // Deduct coins
    prepare('deductForRedeem', 'UPDATE players SET coins = coins - ? WHERE id = ?').run(prize.cost_coins, playerId);
    prepare('insertRedeemTx', `
      INSERT INTO coin_transactions (player_id, amount, reason)
      VALUES (?, ?, ?)
    `).run(playerId, -prize.cost_coins, `Redeemed: ${prize.name}`);

    // Decrement quantity if finite
    if (prize.quantity_available !== -1) {
      prepare('decrementQty', 'UPDATE prizes SET quantity_available = quantity_available - 1 WHERE id = ?').run(prizeId);
    }

    // Create redemption record
    const result = prepare('insertRedemption', `
      INSERT INTO prize_redemptions (player_id, prize_id, coins_spent)
      VALUES (?, ?, ?)
    `).run(playerId, prizeId, prize.cost_coins);

    return result.lastInsertRowid;
  });
  const redemptionId = tx();
  return prepare('getRedemption', 'SELECT * FROM prize_redemptions WHERE id = ?').get(redemptionId);
}

export function getRedemptions(playerId) {
  return prepare('getPlayerRedemptions', `
    SELECT pr.*, p.name as prize_name, p.description as prize_description
    FROM prize_redemptions pr
    JOIN prizes p ON p.id = pr.prize_id
    WHERE pr.player_id = ?
    ORDER BY pr.created_at DESC
  `).all(playerId);
}

export function getAllRedemptions() {
  return prepare('getAllRedemptions', `
    SELECT pr.*, pl.display_name as player_name, p.name as prize_name
    FROM prize_redemptions pr
    JOIN players pl ON pl.id = pr.player_id
    JOIN prizes p ON p.id = pr.prize_id
    ORDER BY pr.created_at DESC
  `).all();
}

export function fulfillRedemption(redemptionId) {
  prepare('fulfillRedemption', `
    UPDATE prize_redemptions SET fulfilled = 1, fulfilled_at = datetime('now') WHERE id = ?
  `).run(redemptionId);
  return prepare('getRedemptionById', 'SELECT * FROM prize_redemptions WHERE id = ?').get(redemptionId);
}

// ── Races ────────────────────────────────────────────────────────────

export function createRace({ name, raceType, joinToken, config }) {
  // Finish any active races first
  prepare('finishActiveRaces', `
    UPDATE races SET status = 'finished', finished_at = datetime('now')
    WHERE status = 'active'
  `).run();

  const stmt = prepare('createRace', `
    INSERT INTO races (name, race_type, join_token, config)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(name, raceType || 'total_revenue', joinToken, JSON.stringify(config || {}));
  return getRace(result.lastInsertRowid);
}

export function getRace(id) {
  return prepare('getRace', 'SELECT * FROM races WHERE id = ?').get(id);
}

export function getActiveRace() {
  return prepare('getActiveRace', "SELECT * FROM races WHERE status = 'active' ORDER BY id DESC LIMIT 1").get();
}

export function finishRace(id) {
  prepare('finishRace', `
    UPDATE races SET status = 'finished', finished_at = datetime('now') WHERE id = ?
  `).run(id);

  // Snapshot results
  const entries = getRaceEntries(id);
  const insertResult = prepare('insertResult', `
    INSERT INTO race_results (race_id, player_id, final_position, final_score)
    VALUES (?, ?, ?, ?)
  `);
  for (const entry of entries) {
    insertResult.run(id, entry.player_id, entry.position, entry.score);
  }

  return getRace(id);
}

export function getRaceHistory(limit = 20) {
  return prepare('getRaceHistory', `
    SELECT r.*,
      (SELECT COUNT(*) FROM race_entries WHERE race_id = r.id) as player_count
    FROM races r
    WHERE r.status = 'finished'
    ORDER BY r.finished_at DESC
    LIMIT ?
  `).all(limit);
}

// ── Race Entries ─────────────────────────────────────────────────────

export function joinRace(raceId, playerId) {
  const stmt = prepare('joinRace', `
    INSERT OR IGNORE INTO race_entries (race_id, player_id) VALUES (?, ?)
  `);
  stmt.run(raceId, playerId);
  return getRaceEntry(raceId, playerId);
}

export function getRaceEntry(raceId, playerId) {
  return prepare('getRaceEntry', `
    SELECT re.*, p.display_name, p.vehicle_type, p.color_scheme
    FROM race_entries re
    JOIN players p ON p.id = re.player_id
    WHERE re.race_id = ? AND re.player_id = ?
  `).get(raceId, playerId);
}

export function getRaceEntries(raceId) {
  return prepare('getRaceEntries', `
    SELECT re.*, p.display_name, p.vehicle_type, p.color_scheme, p.toast_employee_guid
    FROM race_entries re
    JOIN players p ON p.id = re.player_id
    WHERE re.race_id = ?
    ORDER BY re.score DESC
  `).all(raceId);
}

export function updateRaceEntry(raceId, playerId, updates) {
  const { score, position, laps, powerUps, spinouts } = updates;
  prepare('updateEntry', `
    UPDATE race_entries
    SET score = ?, position = ?, laps = ?, power_ups = ?, spinouts = ?
    WHERE race_id = ? AND player_id = ?
  `).run(score, position, laps, powerUps, spinouts, raceId, playerId);
}

export function recalculatePositions(raceId) {
  const entries = getRaceEntries(raceId);
  const updatePos = prepare('updatePos', `
    UPDATE race_entries SET position = ? WHERE race_id = ? AND player_id = ?
  `);
  entries.forEach((entry, idx) => {
    updatePos.run(idx + 1, raceId, entry.player_id);
  });
  return getRaceEntries(raceId);
}

// ── Orders ───────────────────────────────────────────────────────────

export function insertOrder(order) {
  const stmt = prepare('insertOrder', `
    INSERT OR IGNORE INTO orders
      (toast_order_guid, toast_employee_guid, player_id, race_id, check_total, item_count, items_json, has_dessert, has_void, has_comp, revenue_center)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(
    order.toastOrderGuid,
    order.toastEmployeeGuid,
    order.playerId,
    order.raceId,
    order.checkTotal,
    order.itemCount,
    JSON.stringify(order.items || []),
    order.hasDessert ? 1 : 0,
    order.hasVoid ? 1 : 0,
    order.hasComp ? 1 : 0,
    order.revenueCenter
  );
}

export function getPlayerDessertOrderCount(playerId, raceId) {
  const row = prepare('dessertCount', `
    SELECT COUNT(*) as cnt FROM orders
    WHERE player_id = ? AND race_id = ? AND has_dessert = 1
  `).get(playerId, raceId);
  return row ? row.cnt : 0;
}

// ── Trash Talk ───────────────────────────────────────────────────────

export function insertTrashTalk({ fromPlayerId, toPlayerId, message, raceId }) {
  prepare('insertTrash', `
    INSERT INTO trash_talk (from_player_id, to_player_id, message, race_id)
    VALUES (?, ?, ?, ?)
  `).run(fromPlayerId, toPlayerId, message, raceId);
}

export function getRecentTrashTalk(raceId, limit = 20) {
  return prepare('recentTrash', `
    SELECT tt.*,
      pf.display_name as from_name,
      pt.display_name as to_name
    FROM trash_talk tt
    JOIN players pf ON pf.id = tt.from_player_id
    LEFT JOIN players pt ON pt.id = tt.to_player_id
    WHERE tt.race_id = ?
    ORDER BY tt.sent_at DESC
    LIMIT ?
  `).all(raceId, limit);
}

// ── Race Results ─────────────────────────────────────────────────────

export function getRaceResults(raceId) {
  return prepare('getRaceResults', `
    SELECT rr.*, p.display_name, p.vehicle_type, p.color_scheme
    FROM race_results rr
    JOIN players p ON p.id = rr.player_id
    WHERE rr.race_id = ?
    ORDER BY rr.final_position
  `).all(raceId);
}

// ── Toast Employees ──────────────────────────────────────────────────

export function upsertToastEmployee({ guid, firstName, lastName, email, deleted, jobTitles, isBoh }) {
  prepare('upsertEmployee', `
    INSERT INTO toast_employees (guid, first_name, last_name, email, deleted, job_titles, is_boh, last_synced)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(guid) DO UPDATE SET
      first_name = excluded.first_name,
      last_name = excluded.last_name,
      email = excluded.email,
      deleted = excluded.deleted,
      job_titles = excluded.job_titles,
      is_boh = excluded.is_boh,
      last_synced = datetime('now')
  `).run(guid, firstName, lastName, email || null, deleted ? 1 : 0, jobTitles || null, isBoh ? 1 : 0);
}

export function getToastEmployee(guid) {
  return prepare('getEmployee', 'SELECT * FROM toast_employees WHERE guid = ?').get(guid);
}

export function getAvailableEmployees() {
  return prepare('availableEmployees', `
    SELECT te.*
    FROM toast_employees te
    WHERE te.deleted = 0
      AND te.guid NOT IN (
        SELECT toast_employee_guid FROM players WHERE toast_employee_guid IS NOT NULL AND profile_complete = 1
      )
    ORDER BY te.last_name, te.first_name
  `).all();
}

export function getAllEmployeesWithClaimStatus() {
  return prepare('allEmployeesStatus', `
    SELECT te.*,
      CASE WHEN p.id IS NOT NULL THEN 1 ELSE 0 END as claimed,
      p.display_name as claimed_by
    FROM toast_employees te
    LEFT JOIN players p ON p.toast_employee_guid = te.guid AND p.profile_complete = 1
    ORDER BY te.last_name, te.first_name
  `).all();
}

// ── Player Accounts ──────────────────────────────────────────────────

export function createPlayerAccount({ toastEmployeeGuid, realName, alias, pinHash, characterConfig }) {
  // Check employee not already claimed
  const existing = prepare('checkClaim', `
    SELECT id FROM players WHERE toast_employee_guid = ? AND profile_complete = 1
  `).get(toastEmployeeGuid);
  if (existing) throw new Error('Employee already claimed');

  const tx = db.transaction(() => {
    const result = prepare('createAccount', `
      INSERT INTO players (toast_employee_guid, display_name, real_name, alias, pin_hash, character_config, profile_complete)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `).run(
      toastEmployeeGuid,
      alias,
      realName,
      alias,
      pinHash,
      characterConfig ? JSON.stringify(characterConfig) : null,
    );
    return result.lastInsertRowid;
  });
  const id = tx();
  return getPlayer(id);
}

export function getPlayerByAlias(alias) {
  return prepare('getByAlias', `
    SELECT * FROM players WHERE lower(alias) = lower(?) AND profile_complete = 1
  `).get(alias);
}

export function updatePlayerPin(playerId, pinHash) {
  prepare('updatePin', 'UPDATE players SET pin_hash = ? WHERE id = ?').run(pinHash, playerId);
}

// ── Sessions ─────────────────────────────────────────────────────────

export function createSession(playerId, expiresInHours = 24) {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString();
  prepare('createSession', `
    INSERT INTO player_sessions (token, player_id, expires_at) VALUES (?, ?, ?)
  `).run(token, playerId, expiresAt);
  return token;
}

export function getSession(token) {
  const row = prepare('getSession', `
    SELECT player_id as playerId, expires_at as expiresAt
    FROM player_sessions WHERE token = ?
  `).get(token);
  if (!row) return null;
  if (new Date(row.expiresAt) < new Date()) {
    deleteSession(token);
    return null;
  }
  return row;
}

export function deleteSession(token) {
  prepare('deleteSession', 'DELETE FROM player_sessions WHERE token = ?').run(token);
}

export function deleteExpiredSessions() {
  prepare('deleteExpired', `DELETE FROM player_sessions WHERE expires_at < datetime('now')`).run();
}

// ── Game Votes ───────────────────────────────────────────────────────

export function castVote(playerId, gameId) {
  prepare('castVote', `
    INSERT INTO game_votes (player_id, game_id) VALUES (?, ?)
    ON CONFLICT(player_id) DO UPDATE SET game_id = excluded.game_id, voted_at = datetime('now')
  `).run(playerId, gameId);
}

export function getVoteCounts() {
  return prepare('voteCounts', `
    SELECT game_id as gameId, COUNT(*) as count FROM game_votes GROUP BY game_id
  `).all();
}

export function getMyVote(playerId) {
  const row = prepare('myVote', 'SELECT game_id FROM game_votes WHERE player_id = ?').get(playerId);
  return row ? row.game_id : null;
}

export function clearAllVotes() {
  prepare('clearVotes', 'DELETE FROM game_votes').run();
}

// Players in the current voting lobby (those who have cast a vote)
export function getLobbyPlayers() {
  return prepare('lobbyPlayers', `
    SELECT p.id, p.alias, p.real_name, p.character_config, p.color_scheme, gv.game_id, gv.voted_at
    FROM game_votes gv
    JOIN players p ON p.id = gv.player_id
    ORDER BY gv.voted_at DESC
  `).all();
}

// ── Battle Royale ────────────────────────────────────────────────────────────

export function createBattleRoyaleRun({ config = {} } = {}) {
  const result = prepare('createBRRun', `
    INSERT INTO battle_royale_runs (config) VALUES (?)
  `).run(JSON.stringify(config));
  return result.lastInsertRowid;
}

export function finalizeBattleRoyaleRun(runId, { outcome, winnerId, playerCount }) {
  prepare('finalizeBRRun', `
    UPDATE battle_royale_runs
    SET ended_at = datetime('now'), outcome = ?, winner_id = ?, player_count = ?
    WHERE id = ?
  `).run(outcome, winnerId || null, playerCount, runId);
}

export function saveFighterResult(runId, fighter, position) {
  prepare('saveFighter', `
    INSERT OR REPLACE INTO battle_royale_fighters
      (run_id, player_id, final_hp, max_hp, total_revenue, voids, comps, big_checks, desserts, eliminated_at, final_position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    runId, fighter.playerId, fighter.hp, fighter.maxHp,
    fighter.totalRevenue, fighter.voids, fighter.comps,
    fighter.bigChecks, fighter.desserts,
    fighter.eliminatedAt || null, position,
  );
}

export function getBattleRoyaleHistory(limit = 20) {
  return prepare('getBRHistory', `
    SELECT r.*,
      p.display_name as winner_name,
      p.alias as winner_alias
    FROM battle_royale_runs r
    LEFT JOIN players p ON p.id = r.winner_id
    WHERE r.ended_at IS NOT NULL
    ORDER BY r.started_at DESC
    LIMIT ?
  `).all(limit);
}

export function getBattleRoyaleFighters(runId) {
  return prepare('getBRFighters', `
    SELECT f.*, p.display_name, p.alias, p.character_config
    FROM battle_royale_fighters f
    JOIN players p ON p.id = f.player_id
    WHERE f.run_id = ?
    ORDER BY f.final_position ASC
  `).all(runId);
}

export function getDb() {
  return db;
}
