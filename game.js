const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const NEXT_BLOCK = 24;

const COLORS = {
  I: "#66e8ff",
  J: "#6b8cff",
  L: "#ffad5c",
  O: "#ffdb5c",
  S: "#69e58f",
  T: "#c07cff",
  Z: "#ff637d",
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

const boardCanvas = document.querySelector("#board");
const nextCanvas = document.querySelector("#next");
const boardContext = boardCanvas.getContext("2d");
const nextContext = nextCanvas.getContext("2d");
const scoreElement = document.querySelector("#score");
const linesElement = document.querySelector("#lines");
const levelElement = document.querySelector("#level");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#start");
const pauseButton = document.querySelector("#pause");
const restartButton = document.querySelector("#restart");

let board = createBoard();
let activePiece = null;
let nextPiece = createPiece();
let score = 0;
let lines = 0;
let level = 1;
let dropCounter = 0;
let lastTime = 0;
let animationId = null;
let running = false;
let paused = false;
let gameOver = false;

draw();
drawNext();
showOverlay("Press Start");

startButton.addEventListener("click", () => {
  if (running) return;
  startGame();
});

pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", startGame);

document.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }

  if (event.key.toLowerCase() === "p") {
    togglePause();
    return;
  }

  if (!running || paused || gameOver) return;

  if (event.key === "ArrowLeft") movePiece(-1);
  if (event.key === "ArrowRight") movePiece(1);
  if (event.key === "ArrowDown") softDrop();
  if (event.key === "ArrowUp" || event.key.toLowerCase() === "x") rotateActivePiece(1);
  if (event.key.toLowerCase() === "z") rotateActivePiece(-1);
  if (event.key === " ") hardDrop();
});

function startGame() {
  cancelAnimationFrame(animationId);
  board = createBoard();
  activePiece = null;
  nextPiece = createPiece();
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  lastTime = 0;
  running = true;
  paused = false;
  gameOver = false;
  pauseButton.textContent = "Pause";
  hideOverlay();
  updateStats();
  spawnPiece();
  loop(0);
}

function loop(time = 0) {
  if (!running || paused) return;

  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (dropCounter > getDropInterval()) {
    dropPiece();
  }

  draw();
  animationId = requestAnimationFrame(loop);
}

function togglePause() {
  if (!running || gameOver) return;

  paused = !paused;
  pauseButton.textContent = paused ? "Resume" : "Pause";

  if (paused) {
    cancelAnimationFrame(animationId);
    showOverlay("Paused");
    return;
  }

  hideOverlay();
  lastTime = performance.now();
  loop(lastTime);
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

function spawnPiece() {
  activePiece = nextPiece;
  activePiece.x = Math.floor((COLS - activePiece.matrix[0].length) / 2);
  activePiece.y = 0;
  nextPiece = createPiece();
  drawNext();

  if (collides(activePiece)) {
    endGame();
  }
}

function movePiece(direction) {
  activePiece.x += direction;

  if (collides(activePiece)) {
    activePiece.x -= direction;
  }

  draw();
}

function softDrop() {
  if (dropPiece()) {
    score += 1;
    updateStats();
  }
}

function hardDrop() {
  let distance = 0;

  while (dropPiece(false)) {
    distance += 1;
  }

  score += distance * 2;
  lockPiece();
  updateStats();
  draw();
}

function dropPiece(shouldLock = true) {
  activePiece.y += 1;

  if (collides(activePiece)) {
    activePiece.y -= 1;
    if (shouldLock) lockPiece();
    dropCounter = 0;
    return false;
  }

  dropCounter = 0;
  return true;
}

function rotateActivePiece(direction) {
  const originalMatrix = activePiece.matrix;
  const originalX = activePiece.x;
  activePiece.matrix = rotateMatrix(activePiece.matrix, direction);

  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    activePiece.x = originalX + kick;
    if (!collides(activePiece)) {
      draw();
      return;
    }
  }

  activePiece.matrix = originalMatrix;
  activePiece.x = originalX;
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

function collides(piece) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (!piece.matrix[y][x]) continue;

      const boardX = piece.x + x;
      const boardY = piece.y + y;

      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) return true;
      if (boardY >= 0 && board[boardY][boardX]) return true;
    }
  }

  return false;
}

function lockPiece() {
  for (let y = 0; y < activePiece.matrix.length; y += 1) {
    for (let x = 0; x < activePiece.matrix[y].length; x += 1) {
      if (!activePiece.matrix[y][x]) continue;

      const boardY = activePiece.y + y;
      if (boardY >= 0) {
        board[boardY][activePiece.x + x] = activePiece.type;
      }
    }
  }

  clearLines();
  spawnPiece();
}

function clearLines() {
  let cleared = 0;

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (!cleared) return;

  const lineScores = [0, 100, 300, 500, 800];
  score += lineScores[cleared] * level;
  lines += cleared;
  level = Math.floor(lines / 10) + 1;
  updateStats();
}

function endGame() {
  running = false;
  gameOver = true;
  pauseButton.textContent = "Pause";
  cancelAnimationFrame(animationId);
  draw();
  showOverlay(`Game Over<br><small>${score} points</small>`);
}

function getDropInterval() {
  return Math.max(90, 820 - (level - 1) * 65);
}

function updateStats() {
  scoreElement.textContent = score.toLocaleString();
  linesElement.textContent = lines.toLocaleString();
  levelElement.textContent = level.toLocaleString();
}

function draw() {
  boardContext.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawGrid(boardContext, COLS, ROWS, BLOCK);

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const type = board[y][x];
      if (type) drawBlock(boardContext, x, y, COLORS[type], BLOCK);
    }
  }

  if (activePiece) {
    drawGhost();
    drawPiece(boardContext, activePiece, BLOCK);
  }
}

function drawGhost() {
  const ghost = {
    ...activePiece,
    matrix: activePiece.matrix,
  };

  while (!collides(ghost)) {
    ghost.y += 1;
  }

  ghost.y -= 1;
  boardContext.globalAlpha = 0.22;
  drawPiece(boardContext, ghost, BLOCK);
  boardContext.globalAlpha = 1;
}

function drawNext() {
  nextContext.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  drawGrid(nextContext, 5, 5, NEXT_BLOCK);

  const matrix = nextPiece.matrix;
  const offsetX = Math.floor((5 - matrix[0].length) / 2);
  const offsetY = Math.floor((5 - matrix.length) / 2);

  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (matrix[y][x]) {
        drawBlock(nextContext, offsetX + x, offsetY + y, COLORS[nextPiece.type], NEXT_BLOCK);
      }
    }
  }
}

function drawPiece(context, piece, size) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (piece.matrix[y][x]) {
        drawBlock(context, piece.x + x, piece.y + y, COLORS[piece.type], size);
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
  context.fillStyle = "#070b15";
  context.fillRect(0, 0, cols * size, rows * size);
  context.strokeStyle = "rgba(255, 255, 255, 0.055)";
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

function showOverlay(message) {
  overlay.innerHTML = message;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}
