const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const NEXT_BLOCK = 24;

const THEMES = {
  classic: {
    boardBackground: "#070b15",
    gridLine: "rgba(255, 255, 255, 0.055)",
    colors: {
      I: "#66e8ff",
      J: "#6b8cff",
      L: "#ffad5c",
      O: "#ffdb5c",
      S: "#69e58f",
      T: "#c07cff",
      Z: "#ff637d",
    },
  },
  blue: {
    boardBackground: "#031124",
    gridLine: "rgba(120, 212, 255, 0.12)",
    colors: {
      I: "#9be8ff",
      J: "#4aa3ff",
      L: "#2f8dff",
      O: "#6ec8ff",
      S: "#1d6fe8",
      T: "#86a8ff",
      Z: "#0f52ba",
    },
  },
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
};

const startButton = document.querySelector("#start");
const pauseButton = document.querySelector("#pause");
const restartButton = document.querySelector("#restart");
const blueModeButton = document.querySelector("#blue-mode");

const players = [
  createPlayer({
    name: "Player 1",
    boardCanvas: document.querySelector("#board-one"),
    nextCanvas: document.querySelector("#next-one"),
    overlay: document.querySelector("#overlay-one"),
    scoreElement: document.querySelector("#score-one"),
    linesElement: document.querySelector("#lines-one"),
    levelElement: document.querySelector("#level-one"),
  }),
  createPlayer({
    name: "Player 2",
    boardCanvas: document.querySelector("#board-two"),
    nextCanvas: document.querySelector("#next-two"),
    overlay: document.querySelector("#overlay-two"),
    scoreElement: document.querySelector("#score-two"),
    linesElement: document.querySelector("#lines-two"),
    levelElement: document.querySelector("#level-two"),
  }),
];

let lastTime = 0;
let animationId = null;
let running = false;
let paused = false;
let blueMode = false;

players.forEach((player) => {
  draw(player);
  drawNext(player);
  showOverlay(player, "Press Start");
});

startButton.addEventListener("click", () => {
  if (running) return;
  startGame();
});

pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", startGame);
blueModeButton.addEventListener("click", toggleBlueMode);

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const handledKeys = ["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "x", "z", "t", "f", "g", "h"];

  if (handledKeys.includes(key)) {
    event.preventDefault();
  }

  if (key === "p") {
    togglePause();
    return;
  }

  if (!running || paused) return;

  if (event.key === "ArrowLeft") movePiece(players[0], -1);
  if (event.key === "ArrowRight") movePiece(players[0], 1);
  if (event.key === "ArrowDown") softDrop(players[0]);
  if (event.key === "ArrowUp" || key === "x") rotateActivePiece(players[0], 1);
  if (key === "z") rotateActivePiece(players[0], -1);
  if (event.key === " ") hardDrop(players[0]);

  if (key === "f") movePiece(players[1], -1);
  if (key === "h") movePiece(players[1], 1);
  if (key === "g") softDrop(players[1]);
  if (key === "t") rotateActivePiece(players[1], 1);
});

function createPlayer({ name, boardCanvas, nextCanvas, overlay, scoreElement, linesElement, levelElement }) {
  return {
    name,
    boardCanvas,
    nextCanvas,
    boardContext: boardCanvas.getContext("2d"),
    nextContext: nextCanvas.getContext("2d"),
    overlay,
    scoreElement,
    linesElement,
    levelElement,
    board: createBoard(),
    activePiece: null,
    nextPiece: createPiece(),
    score: 0,
    lines: 0,
    level: 1,
    dropCounter: 0,
    gameOver: false,
  };
}

function startGame() {
  cancelAnimationFrame(animationId);
  lastTime = 0;
  running = true;
  paused = false;
  pauseButton.textContent = "Pause";

  players.forEach((player) => {
    player.board = createBoard();
    player.activePiece = null;
    player.nextPiece = createPiece();
    player.score = 0;
    player.lines = 0;
    player.level = 1;
    player.dropCounter = 0;
    player.gameOver = false;
    hideOverlay(player);
    updateStats(player);
    spawnPiece(player);
  });

  loop(0);
}

function loop(time = 0) {
  if (!running || paused) return;

  const delta = time - lastTime;
  lastTime = time;

  players.forEach((player) => {
    if (player.gameOver) return;

    player.dropCounter += delta;

    if (player.dropCounter > getDropInterval(player)) {
      dropPiece(player);
    }
  });

  players.forEach(draw);

  if (players.every((player) => player.gameOver)) {
    endGame();
    return;
  }

  animationId = requestAnimationFrame(loop);
}

function togglePause() {
  if (!running || players.every((player) => player.gameOver)) return;

  paused = !paused;
  pauseButton.textContent = paused ? "Resume" : "Pause";

  if (paused) {
    cancelAnimationFrame(animationId);
    players.forEach((player) => {
      if (!player.gameOver) showOverlay(player, "Paused");
    });
    return;
  }

  players.forEach((player) => {
    if (!player.gameOver) hideOverlay(player);
  });
  lastTime = performance.now();
  loop(lastTime);
}

function toggleBlueMode() {
  blueMode = !blueMode;
  document.body.classList.toggle("blue-mode", blueMode);
  blueModeButton.textContent = blueMode ? "Blue Mode: On" : "Blue Mode: Off";
  blueModeButton.setAttribute("aria-pressed", String(blueMode));

  players.forEach((player) => {
    draw(player);
    drawNext(player);
  });
}

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function createPiece() {
  const types = Object.keys(SHAPES);
  const type = types[Math.floor(Math.random() * types.length)];
  const matrix = SHAPES[type].map((row) => [...row]);

  return {
    type,
    matrix,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
  };
}

function spawnPiece(player) {
  player.activePiece = player.nextPiece;
  player.activePiece.x = Math.floor((COLS - player.activePiece.matrix[0].length) / 2);
  player.activePiece.y = 0;
  player.nextPiece = createPiece();
  drawNext(player);

  if (collides(player, player.activePiece)) {
    endPlayerGame(player);
  }
}

function movePiece(player, direction) {
  if (!canControl(player)) return;

  player.activePiece.x += direction;

  if (collides(player, player.activePiece)) {
    player.activePiece.x -= direction;
  }

  draw(player);
}

function softDrop(player) {
  if (!canControl(player)) return;

  if (dropPiece(player)) {
    player.score += 1;
    updateStats(player);
  }
}

function hardDrop(player) {
  if (!canControl(player)) return;

  let distance = 0;

  while (dropPiece(player, false)) {
    distance += 1;
  }

  player.score += distance * 2;
  lockPiece(player);
  updateStats(player);
  draw(player);
}

function dropPiece(player, shouldLock = true) {
  if (!canControl(player)) return false;

  player.activePiece.y += 1;

  if (collides(player, player.activePiece)) {
    player.activePiece.y -= 1;
    if (shouldLock) lockPiece(player);
    player.dropCounter = 0;
    return false;
  }

  player.dropCounter = 0;
  return true;
}

function rotateActivePiece(player, direction) {
  if (!canControl(player)) return;

  const originalMatrix = player.activePiece.matrix;
  const originalX = player.activePiece.x;
  player.activePiece.matrix = rotateMatrix(player.activePiece.matrix, direction);

  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    player.activePiece.x = originalX + kick;
    if (!collides(player, player.activePiece)) {
      draw(player);
      return;
    }
  }

  player.activePiece.matrix = originalMatrix;
  player.activePiece.x = originalX;
}

function rotateMatrix(matrix, direction) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const rotated = Array.from({ length: cols }, () => Array(rows).fill(0));

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (direction > 0) {
        rotated[x][rows - 1 - y] = matrix[y][x];
      } else {
        rotated[cols - 1 - x][y] = matrix[y][x];
      }
    }
  }

  return rotated;
}

function collides(player, piece) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (!piece.matrix[y][x]) continue;

      const boardX = piece.x + x;
      const boardY = piece.y + y;

      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) return true;
      if (boardY >= 0 && player.board[boardY][boardX]) return true;
    }
  }

  return false;
}

function lockPiece(player) {
  for (let y = 0; y < player.activePiece.matrix.length; y += 1) {
    for (let x = 0; x < player.activePiece.matrix[y].length; x += 1) {
      if (!player.activePiece.matrix[y][x]) continue;

      const boardY = player.activePiece.y + y;
      if (boardY >= 0) {
        player.board[boardY][player.activePiece.x + x] = player.activePiece.type;
      }
    }
  }

  clearLines(player);
  spawnPiece(player);
}

function clearLines(player) {
  let cleared = 0;

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (player.board[y].every(Boolean)) {
      player.board.splice(y, 1);
      player.board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (!cleared) return;

  const lineScores = [0, 100, 300, 500, 800];
  player.score += lineScores[cleared] * player.level;
  player.lines += cleared;
  player.level = Math.floor(player.lines / 10) + 1;
  updateStats(player);
}

function endPlayerGame(player) {
  player.gameOver = true;
  player.activePiece = null;
  draw(player);
  showOverlay(player, `Game Over<br><small>${player.score.toLocaleString()} points</small>`);
}

function endGame() {
  running = false;
  paused = false;
  pauseButton.textContent = "Pause";
  cancelAnimationFrame(animationId);
}

function getDropInterval(player) {
  return Math.max(90, 820 - (player.level - 1) * 65);
}

function updateStats(player) {
  player.scoreElement.textContent = player.score.toLocaleString();
  player.linesElement.textContent = player.lines.toLocaleString();
  player.levelElement.textContent = player.level.toLocaleString();
}

function canControl(player) {
  return Boolean(player.activePiece) && !player.gameOver;
}

function getTheme() {
  return blueMode ? THEMES.blue : THEMES.classic;
}

function draw(player) {
  const { boardContext, boardCanvas } = player;
  boardContext.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawGrid(boardContext, COLS, ROWS, BLOCK);

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const type = player.board[y][x];
      if (type) drawBlock(boardContext, x, y, getTheme().colors[type], BLOCK);
    }
  }

  if (player.activePiece) {
    drawGhost(player);
    drawPiece(boardContext, player.activePiece, BLOCK);
  }
}

function drawGhost(player) {
  const ghost = {
    ...player.activePiece,
    matrix: player.activePiece.matrix,
  };

  while (!collides(player, ghost)) {
    ghost.y += 1;
  }

  ghost.y -= 1;
  player.boardContext.globalAlpha = 0.22;
  drawPiece(player.boardContext, ghost, BLOCK);
  player.boardContext.globalAlpha = 1;
}

function drawNext(player) {
  const { nextContext, nextCanvas, nextPiece } = player;
  nextContext.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  drawGrid(nextContext, 5, 5, NEXT_BLOCK);

  const matrix = nextPiece.matrix;
  const offsetX = Math.floor((5 - matrix[0].length) / 2);
  const offsetY = Math.floor((5 - matrix.length) / 2);

  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (matrix[y][x]) {
        drawBlock(
          nextContext,
          offsetX + x,
          offsetY + y,
          getTheme().colors[nextPiece.type],
          NEXT_BLOCK,
        );
      }
    }
  }
}

function drawPiece(context, piece, size) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (piece.matrix[y][x]) {
        drawBlock(context, piece.x + x, piece.y + y, getTheme().colors[piece.type], size);
      }
    }
  }
}

function drawBlock(context, x, y, color, size) {
  const inset = 1.5;
  const left = x * size + inset;
  const top = y * size + inset;
  const blockSize = size - inset * 2;

  context.fillStyle = color;
  context.fillRect(left, top, blockSize, blockSize);
  context.fillStyle = "rgba(255, 255, 255, 0.25)";
  context.fillRect(left + 3, top + 3, blockSize - 6, 4);
  context.strokeStyle = "rgba(0, 0, 0, 0.32)";
  context.lineWidth = 2;
  context.strokeRect(left, top, blockSize, blockSize);
}

function drawGrid(context, cols, rows, size) {
  const theme = getTheme();

  context.fillStyle = theme.boardBackground;
  context.fillRect(0, 0, cols * size, rows * size);
  context.strokeStyle = theme.gridLine;
  context.lineWidth = 1;

  for (let x = 0; x <= cols; x += 1) {
    context.beginPath();
    context.moveTo(x * size, 0);
    context.lineTo(x * size, rows * size);
    context.stroke();
  }

  for (let y = 0; y <= rows; y += 1) {
    context.beginPath();
    context.moveTo(0, y * size);
    context.lineTo(cols * size, y * size);
    context.stroke();
  }
}

function showOverlay(player, message) {
  player.overlay.innerHTML = message;
  player.overlay.classList.remove("hidden");
}

function hideOverlay(player) {
  player.overlay.classList.add("hidden");
}
