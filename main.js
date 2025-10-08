// game.js - Minimal Phaser 3 Ludo / Parcheesi-like logic (pass-and-play)
const config = {
  type: Phaser.AUTO,
  width: 720,
  height: 720,
  parent: 'gameContainer',
  backgroundColor: 0xffffff,
  scene: {
    preload, create, update
  }
};
const game = new Phaser.Game(config);

const BOARD_SIZE = 15; // 15x15 grid for visual layout convenience
const TILE = 40;
const ORIGIN_X = 60;
const ORIGIN_Y = 60;

const COLORS = ['#e74c3c','#2ecc71','#3498db','#f1c40f']; // red, green, blue, yellow
let state;

function preload() {
  // no external assets required for the minimal version
}

function create() {
  // initial game state
  state = {
    players: [createPlayer(0), createPlayer(1), createPlayer(2), createPlayer(3)],
    currentPlayer: 0,
    dice: null,
    selectedToken: null,
    rollPending: true,
    winner: null,
    path: buildPath()
  };

  drawBoard(this);
  drawHomeSquares(this);
  drawUI(this);
  drawTokens(this);
  updateStatus(this);
}

function update() {
  // no continuous animation needed for minimal version
}

function createPlayer(i) {
  const tokens = [];
  for (let t=0;t<4;t++){
    tokens.push({ pos: -1, // -1 means at home
                  id: `${i}-${t}` });
  }
  return { id:i, tokens };
}

// Build the standard Ludo path as array of coordinate objects.
// For simplicity path array indices represent global steps (0..51), then final home stretch per color is separate.
function buildPath() {
  // We'll create a simple circular path of 52 positions around board rect
  // For layout, we manually define coordinates for 52 points around a central square.
  // For brevity use a generated rectangle path
  const coords = [];
  const margin = 3; // offset from edges in tile units
  const min = margin, max = BOARD_SIZE - 1 - margin;
  const addLine = (x1,y1,x2,y2,steps) => {
    for (let s=0;s<steps;s++){
      const t = s/(steps);
      const x = Math.round( (x1*(1-t)+x2*t) );
      const y = Math.round( (y1*(1-t)+y2*t) );
      coords.push({x,y});
    }
  };
  // top row left->right
  addLine(min, min, max, min, 13);
  // right column top->bottom
  addLine(max, min+1, max, max, 13);
  // bottom row right->left
  addLine(max-1, max, min-1, max, 13);
  // left column bottom->top
  addLine(min, max-1, min, min+1, 13);
  // Ensure 52 length
  coords.length = 52;
  return coords.map((c,i)=>({
    x: ORIGIN_X + c.x * TILE,
    y: ORIGIN_Y + c.y * TILE
  }));
}

// Draw board grid and path markers
function drawBoard(scene) {
  const g = scene.add.graphics();
  g.lineStyle(2, 0x333333, 1);
  // outer grid simple visual
  for (let i=0;i<=BOARD_SIZE;i++){
    g.moveTo(ORIGIN_X + i*TILE, ORIGIN_Y);
    g.lineTo(ORIGIN_X + i*TILE, ORIGIN_Y + BOARD_SIZE*TILE);
    g.moveTo(ORIGIN_X, ORIGIN_Y + i*TILE);
    g.lineTo(ORIGIN_X + BOARD_SIZE*TILE, ORIGIN_Y + i*TILE);
  }
  g.strokePath();

  // Draw path points
  const path = state ? state.path : buildPath();
  path.forEach((p,idx)=>{
    scene.add.circle(p.x+TILE/2, p.y+TILE/2, 10, 0xdddddd).setStrokeStyle(2,0x999999);
    scene.add.text(p.x+TILE/2-6, p.y+TILE/2-8, String(idx), {font:'12px Arial', fill:'#555'}).setAlpha(0.6);
  });
}

// Draw 4 home squares visually
function drawHomeSquares(scene) {
  const size = TILE*5;
  // top-left (red)
  scene.add.rectangle(ORIGIN_X + TILE*0.5 + TILE, ORIGIN_Y + TILE*0.5 + TILE, size, size, Phaser.Display.Color.HexStringToColor(COLORS[0]).color);
  // bottom-left (green)
  scene.add.rectangle(ORIGIN_X + TILE*0.5 + TILE, ORIGIN_Y + TILE*0.5 + TILE*9, size, size, Phaser.Display.Color.HexStringToColor(COLORS[1]).color);
  // bottom-right (blue)
  scene.add.rectangle(ORIGIN_X + TILE*0.5 + TILE*9, ORIGIN_Y + TILE*0.5 + TILE*9, size, size, Phaser.Display.Color.HexStringToColor(COLORS[2]).color);
  // top-right (yellow)
  scene.add.rectangle(ORIGIN_X + TILE*0.5 + TILE*9, ORIGIN_Y + TILE*0.5 + TILE, size, size, Phaser.Display.Color.HexStringToColor(COLORS[3]).color);
}

// Simple UI: Roll button, status text
function drawUI(scene) {
  const style = { font: '20px Arial', fill: '#222' };
  scene.rollText = scene.add.text(20, 20, 'Roll Dice', { font:'22px Arial', backgroundColor:'#3498db', color:'#fff', padding: {x:10,y:8} }).setInteractive();
  scene.rollText.on('pointerdown', ()=>onRoll(scene));
  scene.status = scene.add.text(220, 24, '', style);
  scene.turnIndicator = scene.add.text(520,24,'', style);
}

// Render tokens for all players
function drawTokens(scene) {
  // Remove old tokens group if present
  if (scene.tokensGroup) scene.tokensGroup.clear(true, true);
  scene.tokensGroup = scene.add.group();
  const path = state.path;
  for (let p=0;p<4;p++){
    const player = state.players[p];
    player.tokens.forEach((tk, ti)=>{
      let x,y;
      if (tk.pos === -1) {
        // at home: place in their corner cluster
        const homeX = (p===0||p===1) ? ORIGIN_X + TILE*1.5 : ORIGIN_X + TILE*11.5;
        const homeY = (p===0||p===3) ? ORIGIN_Y + TILE*1.5 : ORIGIN_Y + TILE*11.5;
        const offsetX = (ti%2)*TILE*0.9;
        const offsetY = Math.floor(ti/2)*TILE*0.9;
        x = homeX + offsetX; y = homeY + offsetY;
      } else if (tk.pos >= 0 && tk.pos < path.length) {
        x = path[tk.pos].x + TILE/2;
        y = path[tk.pos].y + TILE/2;
      } else {
        // final home stretch or finished - place near center
        x = ORIGIN_X + TILE*7 + ti*10;
        y = ORIGIN_Y + TILE*7 + p*10;
      }
      const circle = scene.add.circle(x, y, 12, Phaser.Display.Color.HexStringToColor(COLORS[p]).color).setInteractive();
      circle.playerIndex = p;
      circle.tokenIndex = ti;
      circle.on('pointerdown', ()=>onTokenClick(scene, p, ti));
      scene.tokensGroup.add(circle);
    });
  }
}

// Player clicks a token to attempt a move
function onTokenClick(scene, p, ti) {
  if (state.winner) return;
  if (p !== state.currentPlayer) {
    scene.status.setText("Not your turn.");
    return;
  }
  if (state.rollPending) {
    scene.status.setText("Roll the dice first.");
    return;
  }
  // Attempt move
  const player = state.players[p];
  const token = player.tokens[ti];
  const steps = state.dice;
  if (canMoveToken(p, ti, steps)) {
    moveToken(scene, p, ti, steps);
    afterMove(scene);
  } else {
    scene.status.setText("Invalid move for this token.");
  }
}

function canMoveToken(playerIndex, tokenIndex, steps) {
  const token = state.players[playerIndex].tokens[tokenIndex];
  // If at home (pos -1), need a 6 to get into starting tile
  if (token.pos === -1) return steps === 6;
  // Basic check: token.pos + steps <= path length + home stretch (not fully implemented)
  return true; // allow move for minimal version; we check collisions later
}

function moveToken(scene, p, ti, steps) {
  const token = state.players[p].tokens[ti];
  if (token.pos === -1 && steps === 6) {
    // move to starting square for this player's color
    token.pos = startingIndexForPlayer(p);
  } else {
    token.pos = (token.pos + steps) % state.path.length;
  }
  scene.status.setText(`Player ${p+1} moved token ${ti+1} by ${steps}.`);
  drawTokens(scene);
  // handle simple capture: if lands on opponent, send them home
  captureAtPosition(token.pos, p);
}

function captureAtPosition(pos, currentPlayer) {
  if (pos==null) return;
  for (let p=0;p<4;p++){
    if (p===currentPlayer) continue;
    state.players[p].tokens.forEach(tk=>{
      if (tk.pos === pos) {
        tk.pos = -1; // send home
      }
    });
  }
}

function afterMove(scene) {
  // If player rolled 6, they get another roll; else next player.
  if (state.dice === 6) {
    state.rollPending = true;
    updateStatus(scene);
  } else {
    state.currentPlayer = (state.currentPlayer + 1) % 4;
    state.rollPending = true;
    state.dice = null;
    updateStatus(scene);
  }
  // Simple win check: if all tokens of a player are beyond path length (not tracked here), skip for minimal version.
}

function startingIndexForPlayer(player) {
  // typical Ludo starting indices for 4 players: 0,13,26,39
  return [0,13,26,39][player];
}

function onRoll(scene) {
  if (state.winner) return;
  if (!state.rollPending) {
    scene.status.setText("You've already rolled.");
    return;
  }
  const roll = Phaser.Math.Between(1,6);
  state.dice = roll;
  state.rollPending = false;
  scene.status.setText(`Player ${state.currentPlayer+1} rolled a ${roll}.`);
  // If no possible moves, skip turn (simplified)
  if (!playerHasAnyMove(state.currentPlayer, roll)) {
    scene.status.setText(`Player ${state.currentPlayer+1} rolled ${roll} — no moves. Turn passes.`);
    if (roll !== 6) {
      state.currentPlayer = (state.currentPlayer + 1) % 4;
      state.rollPending = true;
      state.dice = null;
    } else {
      state.rollPending = true; // still allow them to roll again
    }
  }
  updateStatus(scene);
}

function playerHasAnyMove(playerIndex, roll) {
  const player = state.players[playerIndex];
  for (let i=0;i<player.tokens.length;i++){
    if (canMoveToken(playerIndex, i, roll)) return true;
  }
  return false;
}

function updateStatus(scene) {
  scene.turnIndicator.setText(`Turn: Player ${state.currentPlayer+1}`);
  if (state.dice) {
    scene.status.setText(`Rolled: ${state.dice}`);
  }
}
