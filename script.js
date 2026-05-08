const SPRITES = [
  1,4,7,10,12,16,19,21,23,25,27,29,35,37,39,41,43,46,50,52,
  54,56,58,60,63,66,69,72,74,77,79,81,84,86,88,90,92,95,98,100,
  102,104,108,109,111,113,114,116,118,120,122,123,125,129,131,133
].map(id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`);

const MUSIC_FILES = [
  "music/pokemon_theme.mp3",
  "music/pokemon_center.mp3",
  "music/pokemon_route.mp3",
  "music/pokemon_battle.mp3"
];

const board = document.getElementById("board");
const canvas = document.getElementById("lineCanvas");
const ctx = canvas.getContext("2d");
const fxLayer = document.getElementById("fxLayer");

const scoreText = document.getElementById("scoreText");
const hintText = document.getElementById("hintText");
const levelText = document.getElementById("levelText");
const modeText = document.getElementById("modeText");
const rankText = document.getElementById("rankText");
const timeBar = document.getElementById("timeBar");
const musicPlayer = document.getElementById("musicPlayer");

const modal = document.getElementById("modal");
const modalIcon = document.getElementById("modalIcon");
const modalTitle = document.getElementById("modalTitle");
const modalText = document.getElementById("modalText");
const modalBtn = document.getElementById("modalBtn");

let rows = 8;
let cols = 14;
let grid = [];
let selected = null;

let mode = localStorage.getItem("pika_mode") || "classic";
let level = Number(localStorage.getItem("pika_level") || 1);
let score = Number(localStorage.getItem("pika_score") || 0);
let bestScore = Number(localStorage.getItem("pika_best") || 0);

let hints = 20;
let timeLeft = 160;
let totalTime = 160;
let timer = null;
let paused = false;
let locked = false;

let combo = 0;
let lastMatchAt = 0;
let rank = "-";

let soundOn = true;
let useExternalMusic = false;

let audioCtx = null;
let synthTimer = null;
let musicStep = 0;

function preloadSprites(){
  SPRITES.forEach(src => {
    const img = new Image();
    img.src = src;
  });
}

function initAudio(){
  if(!audioCtx){
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if(audioCtx.state === "suspended") audioCtx.resume();
}

function tryExternalMusic(){
  const src = MUSIC_FILES[(level - 1) % MUSIC_FILES.length];
  musicPlayer.src = src;
  musicPlayer.volume = 0.42;
  musicPlayer.loop = true;

  musicPlayer.play()
    .then(() => {
      useExternalMusic = true;
      stopSynthMusic();
    })
    .catch(() => {
      useExternalMusic = false;
      startSynthMusic();
    });
}

function playTone(freq, duration = 0.1, type = "square", vol = 0.03){
  if(!soundOn) return;
  initAudio();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.frequency.value = freq;

  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function startSynthMusic(){
  stopSynthMusic();
  if(!soundOn || useExternalMusic) return;

  const songA = [659,740,784,880,784,740,659,587,659,784,988,880,784,659,587,523];
  const songB = [784,880,988,1175,988,880,784,659,740,880,1046,988,880,784,659,587];
  const songC = [523,659,784,659,523,587,659,740,784,880,784,740,659,587,523,587];
  const songs = [songA, songB, songC];
  const song = songs[(level - 1) % songs.length];

  musicStep = 0;

  synthTimer = setInterval(() => {
    if(paused || !soundOn || useExternalMusic) return;

    const note = song[musicStep % song.length];
    playTone(note, 0.15, "square", 0.022);

    if(musicStep % 2 === 0) playTone(note / 2, 0.18, "triangle", 0.014);
    if(musicStep % 8 === 4) playTone(note * 1.5, 0.08, "sine", 0.012);

    musicStep++;
  }, 190);
}

function stopSynthMusic(){
  if(synthTimer){
    clearInterval(synthTimer);
    synthTimer = null;
  }
}

function startMusic(){
  if(!soundOn) return;
  initAudio();
  musicPlayer.pause();
  tryExternalMusic();
}

function stopMusic(){
  musicPlayer.pause();
  stopSynthMusic();
}

function clickSfx(){ playTone(740, .045, "square", .025); }
function matchSfx(){
  playTone(1046, .07, "square", .035);
  setTimeout(() => playTone(1318, .07, "square", .028), 65);
}
function levelSfx(){
  playTone(784, .08, "square", .04);
  setTimeout(() => playTone(988, .08, "square", .04), 90);
  setTimeout(() => playTone(1318, .12, "square", .04), 180);
}

function generateLevel(){
  const boss = isBossLevel();

  // Easy progression:
  // Level 1-5: 6x8, very few character types, no holes.
  // Later levels grow slowly.
  if(mode === "endless"){
    rows = level <= 10 ? 6 : level <= 25 ? 7 : level <= 45 ? 8 : 9;
    cols = level <= 10 ? 8 : level <= 25 ? 10 : level <= 45 ? 12 : 14;
  }else{
    rows = level <= 5 ? 6 : level <= 15 ? 7 : level <= 30 ? 8 : level <= 42 ? 9 : 10;
    cols = level <= 5 ? 8 : level <= 15 ? 10 : level <= 30 ? 12 : level <= 42 ? 14 : 16;
  }

  if(boss){
    rows = Math.min(rows + 1, 10);
    cols = Math.min(cols + 2, 18);
  }

  const total = rows * cols;
  const pairCount = total / 2;

  // Fewer character types = easier to find pairs.
  let usableCount;
  if(level <= 5) usableCount = 6;
  else if(level <= 15) usableCount = 8;
  else if(level <= 30) usableCount = 10;
  else if(level <= 42) usableCount = 12;
  else usableCount = 14;

  if(boss) usableCount += 2;

  const usable = SPRITES.slice(0, usableCount);

  const values = [];
  for(let i = 0; i < pairCount; i++){
    const v = usable[i % usable.length];
    values.push(v, v);
  }

  shuffle(values);

  grid = [];
  let idx = 0;
  for(let r = 0; r < rows; r++){
    const row = [];
    for(let c = 0; c < cols; c++){
      row.push(values[idx++]);
    }
    grid.push(row);
  }

  // No holes in early levels.
  // Holes start very late and stay low.
  let holes = 0;
  if(level > 20) holes = 1;
  if(level > 35) holes = 2;
  if(level > 45) holes = 3;
  if(boss) holes = 0;

  for(let i = 0; i < holes; i++){
    removeTwoCells();
  }
}

function removeTwoCells(){
  let removed = 0;
  let guard = 0;

  while(removed < 2 && guard < 200){
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);

    if(grid[r][c]){
      grid[r][c] = null;
      removed++;
    }
    guard++;
  }
}

function render(){
  board.innerHTML = "";
  board.style.gridTemplateColumns = `repeat(${cols}, var(--cell-size))`;

  for(let r = 0; r < rows; r++){
    for(let c = 0; c < cols; c++){
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.r = r;
      cell.dataset.c = c;

      if(!grid[r][c]){
        cell.classList.add("empty");
      }else{
        const img = document.createElement("img");
        img.src = grid[r][c];
        img.alt = "pokemon";
        img.loading = "eager";
        cell.appendChild(img);
        cell.addEventListener("click", () => clickCell(r, c));
      }

      board.appendChild(cell);
    }
  }

  updateHud();
  requestAnimationFrame(resizeCanvas);
}

function clickCell(r, c){
  initAudio();
  if(paused || locked || !grid[r][c]) return;

  clearHints();

  const cell = getCell(r, c);

  if(!selected){
    clickSfx();
    selected = {r, c};
    cell.classList.add("selected");
    return;
  }

  if(selected.r === r && selected.c === c){
    cell.classList.remove("selected");
    selected = null;
    return;
  }

  const first = getCell(selected.r, selected.c);

  if(grid[selected.r][selected.c] === grid[r][c]){
    const path = findPath(selected, {r, c});

    if(path){
      locked = true;
      drawPath(path);
      matchSfx();

      setTimeout(() => {
        const p1 = cellCenter(selected.r, selected.c);
        const p2 = cellCenter(r, c);

        grid[selected.r][selected.c] = null;
        grid[r][c] = null;

        first.className = "cell empty";
        cell.className = "cell empty";
        first.innerHTML = "";
        cell.innerHTML = "";

        updateCombo();
        addBoom(p1.x, p1.y);
        addBoom(p2.x, p2.y);
        addCombo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);

        score += 10 + combo * 2;
        selected = null;
        locked = false;
        clearCanvas();
        updateHud();
        saveProgress();

        if(checkWin()) nextLevel();
      }, 220);

      return;
    }
  }

  first.classList.remove("selected");
  cell.classList.add("selected");
  selected = {r, c};
  clickSfx();
}

function updateCombo(){
  const now = Date.now();
  if(now - lastMatchAt < 2500) combo++;
  else combo = 1;
  lastMatchAt = now;
}

function addBoom(x, y){
  const b = document.createElement("div");
  b.className = "boom";
  b.style.left = x + "px";
  b.style.top = y + "px";
  fxLayer.appendChild(b);
  setTimeout(() => b.remove(), 380);
}

function addCombo(x, y){
  if(combo < 2) return;
  const el = document.createElement("div");
  el.className = "combo";
  el.style.left = x + "px";
  el.style.top = y + "px";
  el.textContent = `COMBO x${combo}`;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 780);
}

function isEmpty(r, c){
  return r < 0 || c < 0 || r >= rows || c >= cols || grid[r][c] === null;
}

function clearLine(a, b){
  if(a.r === b.r){
    const min = Math.min(a.c, b.c);
    const max = Math.max(a.c, b.c);
    for(let c = min + 1; c < max; c++){
      if(!isEmpty(a.r, c)) return false;
    }
    return true;
  }

  if(a.c === b.c){
    const min = Math.min(a.r, b.r);
    const max = Math.max(a.r, b.r);
    for(let r = min + 1; r < max; r++){
      if(!isEmpty(r, a.c)) return false;
    }
    return true;
  }

  return false;
}

function findPath(a, b){
  if(clearLine(a, b)) return [a, b];

  const p1 = {r: a.r, c: b.c};
  const p2 = {r: b.r, c: a.c};

  if(isEmpty(p1.r, p1.c) && clearLine(a, p1) && clearLine(p1, b)) return [a, p1, b];
  if(isEmpty(p2.r, p2.c) && clearLine(a, p2) && clearLine(p2, b)) return [a, p2, b];

  for(let r = -1; r <= rows; r++){
    const x = {r, c: a.c};
    const y = {r, c: b.c};

    if(isEmpty(x.r, x.c) && isEmpty(y.r, y.c)
      && clearLine(a, x) && clearLine(x, y) && clearLine(y, b)){
      return [a, x, y, b];
    }
  }

  for(let c = -1; c <= cols; c++){
    const x = {r: a.r, c};
    const y = {r: b.r, c};

    if(isEmpty(x.r, x.c) && isEmpty(y.r, y.c)
      && clearLine(a, x) && clearLine(x, y) && clearLine(y, b)){
      return [a, x, y, b];
    }
  }

  return null;
}

function findHint(){
  for(let r1 = 0; r1 < rows; r1++){
    for(let c1 = 0; c1 < cols; c1++){
      if(!grid[r1][c1]) continue;

      for(let r2 = 0; r2 < rows; r2++){
        for(let c2 = 0; c2 < cols; c2++){
          if(r1 === r2 && c1 === c2) continue;
          if(grid[r1][c1] !== grid[r2][c2]) continue;

          const a = {r:r1,c:c1};
          const b = {r:r2,c:c2};
          const path = findPath(a,b);
          if(path) return {a,b,path};
        }
      }
    }
  }
  return null;
}

function useHint(){
  if(hints <= 0 || paused || locked) return;

  let hint = findHint();
  if(!hint){
    shuffleBoard();
    hint = findHint();
  }

  if(!hint) return;

  hints--;
  getCell(hint.a.r, hint.a.c).classList.add("hint");
  getCell(hint.b.r, hint.b.c).classList.add("hint");
  drawPath(hint.path);
  updateHud();

  setTimeout(() => {
    clearHints();
    clearCanvas();
  }, 900);
}

function clearHints(){
  document.querySelectorAll(".cell.hint").forEach(el => el.classList.remove("hint"));
}

function shuffleBoard(){
  const values = [];
  const cells = [];

  for(let r = 0; r < rows; r++){
    for(let c = 0; c < cols; c++){
      if(grid[r][c]){
        values.push(grid[r][c]);
        cells.push({r,c});
      }
    }
  }

  shuffle(values);

  cells.forEach((cell, i) => {
    grid[cell.r][cell.c] = values[i];
  });

  selected = null;
  render();
}

function checkWin(){
  for(let r = 0; r < rows; r++){
    for(let c = 0; c < cols; c++){
      if(grid[r][c]) return false;
    }
  }
  return true;
}

function isBossLevel(){
  return mode === "classic" && level % 10 === 0;
}

function startLevel(){
  clearInterval(timer);
  selected = null;
  combo = 0;
  lastMatchAt = 0;

  totalTime = isBossLevel() ? 260 : 220;
  timeLeft = totalTime;

  generateLevel();
  render();
  startMusic();

  timer = setInterval(() => {
    if(paused) return;

    timeLeft--;
    timeBar.style.width = `${Math.max(0, timeLeft / totalTime * 100)}%`;

    if(timeLeft <= 0){
      gameOver();
    }
  }, 1000);
}

function nextLevel(){
  clearInterval(timer);
  levelSfx();

  const levelRank = calcRank();
  rank = levelRank;

  score += Math.floor(timeLeft * 0.8);
  updateHud();

  if(score > bestScore){
    bestScore = score;
    localStorage.setItem("pika_best", bestScore);
  }

  if(mode === "classic" && level >= 50){
    saveProgress();
    showModal("🏆","Hoàn thành 50 màn!",`Điểm: ${score} | Rank cuối: ${levelRank}`,"CHƠI LẠI",() => {
      level = 1; score = 0; hints = 20; startLevel();
    });
    return;
  }

  level++;
  saveProgress();

  showModal(isBossLevel() ? "🔥" : "✅", isBossLevel() ? "Boss Level!" : "Qua màn!", `Rank màn vừa rồi: ${levelRank}. Chuẩn bị Level ${level}/${mode==="classic" ? 50 : "∞"}.`, "TIẾP TỤC", () => {
    startLevel();
  });
}

function gameOver(){
  clearInterval(timer);
  stopMusic();
  showModal("⏰","Hết giờ!",`Bạn dừng ở Level ${level}. Điểm: ${score}. Best: ${bestScore}`,"CHƠI LẠI",() => {
    level = 1; score = 0; hints = 20; startLevel();
  });
}

function calcRank(){
  const ratio = timeLeft / totalTime;
  if(ratio >= 0.58) return "S";
  if(ratio >= 0.34) return "A";
  if(ratio >= 0.15) return "B";
  return "C";
}

function updateHud(){
  hintText.textContent = hints;
  scoreText.textContent = score;
  levelText.textContent = mode === "classic" ? `Level ${level}/50` : `Level ${level}/∞`;
  modeText.textContent = mode === "classic" ? "Classic" : "Endless";
  rankText.textContent = `Rank ${rank}`;
  timeBar.style.width = `${Math.max(0, timeLeft / totalTime * 100)}%`;
}

function saveProgress(){
  localStorage.setItem("pika_mode", mode);
  localStorage.setItem("pika_level", level);
  localStorage.setItem("pika_score", score);
}

function resetProgress(){
  level = 1;
  score = 0;
  hints = 20;
  rank = "-";
  saveProgress();
  startLevel();
}

function toggleMode(){
  mode = mode === "classic" ? "endless" : "classic";
  localStorage.setItem("pika_mode", mode);
  resetProgress();
}

function togglePause(){
  paused = !paused;

  if(paused){
    musicPlayer.pause();
    showModal("⏸","Tạm dừng","Bấm tiếp tục để chơi tiếp.","TIẾP TỤC",() => {
      paused = false;
      if(soundOn){
        if(useExternalMusic) musicPlayer.play().catch(()=>{});
        else startSynthMusic();
      }
    });
  }else{
    modal.classList.add("hidden");
  }
}

function toggleSound(){
  soundOn = !soundOn;

  if(soundOn){
    document.getElementById("soundBtn").textContent = "🔊";
    startMusic();
  }else{
    document.getElementById("soundBtn").textContent = "🔇";
    stopMusic();
  }
}

function showRank(){
  alert(`Điểm hiện tại: ${score}\nBest: ${bestScore}\nRank gần nhất: ${rank}\nMode: ${mode}`);
}

function shareGame(){
  alert(`Pikachu Deluxe - Score: ${score}, Level: ${level}, Best: ${bestScore}`);
}

function getCell(r,c){
  return document.querySelector(`[data-r="${r}"][data-c="${c}"]`);
}

function resizeCanvas(){
  const wrap = document.querySelector(".board-area").getBoundingClientRect();
  const rect = board.getBoundingClientRect();

  canvas.width = wrap.width;
  canvas.height = wrap.height;
  canvas.style.width = wrap.width + "px";
  canvas.style.height = wrap.height + "px";
  canvas.style.left = "0px";
  canvas.style.top = "0px";
}

function cellCenter(r,c){
  const rect = getCell(r,c).getBoundingClientRect();
  const wrap = document.querySelector(".board-area").getBoundingClientRect();

  return {
    x: rect.left - wrap.left + rect.width / 2,
    y: rect.top - wrap.top + rect.height / 2
  };
}

function pointFor(cell){
  const wrap = document.querySelector(".board-area").getBoundingClientRect();
  const boardRect = board.getBoundingClientRect();
  const firstRect = getCell(0,0).getBoundingClientRect();
  const size = firstRect.width;

  if(cell.r >= 0 && cell.r < rows && cell.c >= 0 && cell.c < cols){
    return cellCenter(cell.r, cell.c);
  }

  return {
    x: boardRect.left - wrap.left + cell.c * size + size / 2,
    y: boardRect.top - wrap.top + cell.r * size + size / 2
  };
}

function drawPath(path){
  resizeCanvas();
  clearCanvas();

  const points = path.map(pointFor);

  ctx.strokeStyle = "#2cff2c";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#2cff2c";

  ctx.beginPath();
  points.forEach((p, i) => {
    if(i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  ctx.shadowBlur = 0;
}

function clearCanvas(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
}

function shuffle(arr){
  for(let i = arr.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i],arr[j]] = [arr[j],arr[i]];
  }
  return arr;
}

document.getElementById("newBtn").onclick = resetProgress;
document.getElementById("modeBtn").onclick = toggleMode;
document.getElementById("rankBtn").onclick = showRank;
document.getElementById("shareBtn").onclick = shareGame;
document.getElementById("hintBtn").onclick = useHint;
document.getElementById("shuffleBtn").onclick = shuffleBoard;
document.getElementById("pauseBtn").onclick = togglePause;
document.getElementById("exitBtn").onclick = resetProgress;
document.getElementById("soundBtn").onclick = toggleSound;

document.addEventListener("keydown", e => {
  if(e.key.toLowerCase() === "h") useHint();
  if(e.key.toLowerCase() === "s") shuffleBoard();
  if(e.key === "Escape") togglePause();
});

window.addEventListener("resize", () => {
  resizeCanvas();
  clearCanvas();
});

function showModal(icon,title,text,btn,action){
  locked = true;
  modalIcon.textContent = icon;
  modalTitle.textContent = title;
  modalText.textContent = text;
  modalBtn.textContent = btn;
  modal.classList.remove("hidden");

  modalBtn.onclick = () => {
    modal.classList.add("hidden");
    locked = false;
    action();
  };
}

preloadSprites();
updateHud();

modalBtn.onclick = () => {
  modal.classList.add("hidden");
  initAudio();
  startLevel();
};
