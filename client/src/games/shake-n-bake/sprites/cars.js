// Pixel art vehicle definitions — each is an array of {x, y, color} relative offsets
// Drawn at PIXEL_SCALE (4x), so an 8x12 sprite becomes 32x48 on screen

// Generic car shape (8 wide x 12 tall)
const CAR_BASE = [
  // Body
  [2,0],[3,0],[4,0],[5,0],
  [1,1],[2,1],[3,1],[4,1],[5,1],[6,1],
  [1,2],[2,2],[3,2],[4,2],[5,2],[6,2],
  [0,3],[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],
  [0,4],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],
  [1,5],[2,5],[3,5],[4,5],[5,5],[6,5],
  [1,6],[2,6],[3,6],[4,6],[5,6],[6,6],
  [0,7],[1,7],[2,7],[3,7],[4,7],[5,7],[6,7],[7,7],
  [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,8],[7,8],
  [1,9],[2,9],[3,9],[4,9],[5,9],[6,9],
  [2,10],[3,10],[4,10],[5,10],
  [2,11],[3,11],[4,11],[5,11],
];

// Windshield pixels (drawn darker)
const WINDSHIELD = [
  [2,2],[3,2],[4,2],[5,2],
  [2,3],[3,3],[4,3],[5,3],
];

// Wheel pixels (drawn black)
const WHEELS = [
  [0,3],[0,4],[7,3],[7,4],
  [0,7],[0,8],[7,7],[7,8],
];

export const VEHICLES = {
  shopping_cart: { name: 'Shopping Cart', pixels: CAR_BASE },
  crawfish: { name: 'Giant Crawfish', pixels: CAR_BASE },
  spatula: { name: 'Spatula Board', pixels: CAR_BASE },
  deep_fryer: { name: 'Deep Fryer', pixels: CAR_BASE },
  dumpster_fire: { name: 'Dumpster Fire', pixels: CAR_BASE },
  wonderbread: { name: 'Wonderbread Car', pixels: CAR_BASE },
  ticket_printer: { name: 'Ticket Printer', pixels: CAR_BASE },
  ricky_bobby: { name: 'Ricky Bobby', pixels: CAR_BASE },
};

export function drawCar(ctx, x, y, color, scale = 4) {
  // Wheels (black)
  ctx.fillStyle = '#111';
  for (const [px, py] of WHEELS) {
    ctx.fillRect(x + px * scale, y + py * scale, scale, scale);
  }

  // Body (player color)
  ctx.fillStyle = color;
  for (const [px, py] of CAR_BASE) {
    if (!WHEELS.some(([wx, wy]) => wx === px && wy === py) &&
        !WINDSHIELD.some(([wx, wy]) => wx === px && wy === py)) {
      ctx.fillRect(x + px * scale, y + py * scale, scale, scale);
    }
  }

  // Windshield (darker shade)
  ctx.fillStyle = '#223';
  for (const [px, py] of WINDSHIELD) {
    ctx.fillRect(x + px * scale, y + py * scale, scale, scale);
  }
}

export const CAR_WIDTH = 8;
export const CAR_HEIGHT = 12;
