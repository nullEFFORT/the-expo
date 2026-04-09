/**
 * Calculate viewport rectangles for each player based on layout mode.
 *
 * @param {Array} entries - Sorted by position (P1 first)
 * @param {string} layoutMode - "hero_grid" or "auto_grid"
 * @param {number} W - Screen width
 * @param {number} H - Screen height (minus announcer bar)
 * @returns {Array<{playerId, x, y, w, h, isHero}>}
 */
export function calculateLayout(entries, layoutMode, W, H) {
  const count = entries.length;
  if (count === 0) return [];

  if (count === 1) {
    return [{ playerId: entries[0].playerId, x: 0, y: 0, w: W, h: H, isHero: true }];
  }

  if (layoutMode === 'hero_grid') {
    return heroGridLayout(entries, W, H);
  }

  return autoGridLayout(entries, W, H);
}

function heroGridLayout(entries, W, H) {
  const count = entries.length;
  const result = [];

  // Hero (1st place) gets top portion
  const heroH = Math.floor(H * 0.6);
  const gridH = H - heroH;

  result.push({
    playerId: entries[0].playerId,
    x: 0, y: 0, w: W, h: heroH,
    isHero: true,
  });

  // Rest go in bottom row
  const others = entries.slice(1);
  const cols = others.length;
  const cellW = Math.floor(W / cols);

  others.forEach((entry, i) => {
    result.push({
      playerId: entry.playerId,
      x: i * cellW,
      y: heroH,
      w: i === cols - 1 ? W - i * cellW : cellW, // last one takes remaining width
      h: gridH,
      isHero: false,
    });
  });

  return result;
}

function autoGridLayout(entries, W, H) {
  const count = entries.length;
  let cols, rows;

  if (count <= 2) { cols = 2; rows = 1; }
  else if (count <= 4) { cols = 2; rows = 2; }
  else if (count <= 6) { cols = 3; rows = 2; }
  else if (count <= 9) { cols = 3; rows = 3; }
  else { cols = 4; rows = Math.ceil(count / 4); }

  const cellW = Math.floor(W / cols);
  const cellH = Math.floor(H / rows);

  return entries.map((entry, i) => ({
    playerId: entry.playerId,
    x: (i % cols) * cellW,
    y: Math.floor(i / cols) * cellH,
    w: (i % cols) === cols - 1 ? W - (cols - 1) * cellW : cellW,
    h: Math.floor(i / cols) === rows - 1 ? H - (rows - 1) * cellH : cellH,
    isHero: false,
  }));
}
