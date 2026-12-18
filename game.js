(() => {
'use strict';
const canvas = document.createElement('canvas');
canvas.id = 'pandoraCanvas';
const game = document.getElementById('game');
if (!game) {
document.body.innerHTML = 'Ошибка: в index.html не найден блок #game.';
return;
}
game.appendChild(canvas);
const ctx = canvas.getContext('2d');
if (!ctx) {
game.textContent = 'Браузер не поддерживает Canvas.';
return;
}
const $ = id => document.getElementById(id);
const startScreen = $('startScreen');
const startButton = $('startButton');
const message = $('message');
const keys = new Set();
const world = {
trees: [],
rocks: [],
resources: [],
animals: [],
ikran: { x: 0, z: -16, mounted: false, angle: 0 }
};
const player = { x: 0, z: 7, height: 0, yaw: 0, pitch: 0 };
const inventory = { seed: 0, berry: 0 };
let started = false;
let energy = 100;
let health = 100;
let messageTimer = 0;
let lastTime = performance.now();
function resize() {
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
canvas.width = Math.floor(window.innerWidth * dpr);
canvas.height = Math.floor(window.innerHeight * dpr);
canvas.style.width = ${window.innerWidth}px;
canvas.style.height = ${window.innerHeight}px;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();
function random(min, max) {
return min + Math.random() * (max - min);
}
for (let i = 0; i < 95; i++) {
const angle = random(0, Math.PI * 2);
const radius = random(10, 65);
world.trees.push({
x: Math.cos(angle) * radius,
z: Math.sin(angle) * radius,
height: random(5, 9),
width: random(1.3, 2.2),
hue: Math.floor(random(170, 190))
});
}
for (let i = 0; i < 40; i++) {
world.rocks.push({ x: random(-50, 50), z: random(-50, 50), size: random(.3, .9) });
}
for (let i = 0; i < 12; i++) {
world.resources.push({
kind: 'seed',
x: random(-24, 24),
z: random(-24, 24),
phase: random(0, 8),
collected: false
});
}
for (let i = 0; i < 9; i++) {
world.resources.push({
kind: 'berry',
x: random(-23, 23),
z: random(-23, 23),
phase: random(0, 8),
collected: false
});
}
for (let i = 0; i < 4; i++) {
world.animals.push({
x: random(-18, 18),
z: random(-20, 10),
phase: random(0, 8),
color: ['#9b7955', '#619c83', '#b7a56c', '#765e90'][i]
});
}
function say(text) {
if (!message) return;
message.textContent = text;
messageTimer = 2.6;
}
function updateHud() {
if ($('health')) $('health').textContent = Math.round(health);
if ($('energy')) $('energy').textContent = Math.round(energy);
if ($('seedCount')) $('seedCount').textContent = inventory.seed;
if ($('berryCount')) $('berryCount').textContent = inventory.berry;
if ($('progressText')) $('progressText').textContent = Семена: ${inventory.seed} / 3;
if ($('progressBar')) $('progressBar').style.width =
${Math.min(inventory.seed / 3, 1) * 100}%;
if ($('ikranStatus')) $('ikranStatus').textContent =
world.ikran.mounted ? 'Оседлан' : 'Свободен';
}
function project(x, z, y = 0) {
const dx = x - player.x;
const dz = z - player.z;
const cos = Math.cos(player.yaw);
const sin = Math.sin(player.yaw);
const side = dx * cos - dz * sin;
const depth = dx * sin + dz * cos;
if (depth < 0.4) return null;

const focal = Math.min(window.innerWidth, window.innerHeight) * 0.9;
const scale = focal / depth;

return {
  x: window.innerWidth / 2 + side * scale,
  y: window.innerHeight * 0.52 - (y - player.height) * scale,
  scale,
  depth
};

}
function polygon(points, color) {
ctx.fillStyle = color;
ctx.beginPath();
ctx.moveTo(points[0][0], points[0][1]);
for (let i = 1; i < points.length; i++) {
ctx.lineTo(points[i][0], points[i][1]);
}
ctx.closePath();
ctx.fill();
}
function drawTree(tree) {
const p = project(tree.x, tree.z);
if (!p || p.scale < 1.1) return;
const w = tree.width * p.scale;
const h = tree.height * p.scale;
const groundY = p.y;
const topY = groundY - h;
const trunkW = Math.max(2, w * 0.2);

ctx.fillStyle = '#071b1a';
ctx.fillRect(p.x - trunkW / 2, groundY - h * 0.48, trunkW, h * 0.48);

for (let layer = 0; layer < 3; layer++) {
  const layerY = topY + h * (0.12 + layer * 0.2);
  const layerW = w * (1 - layer * 0.17);
  const layerH = h * 0.33;
  const hue = tree.hue + layer * 3;

  polygon([
    [p.x, layerY],
    [p.x - layerW / 2, layerY + layerH],
    [p.x + layerW / 2, layerY + layerH]
  ], `hsl(${hue}, 83%, ${17 + layer * 5}%)`);

  polygon([
    [p.x, layerY],
    [p.x, layerY + layerH],
    [p.x + layerW / 2, layerY + layerH]
  ], `hsl(${hue}, 80%, ${12 + layer * 4}%)`);
}

}
function drawResource(resource, time) {
if (resource.collected) return;
const p = project(resource.x, resource.z, 0.8 + Math.sin(time * 2 + resource.phase) * 0.15);
if (!p || p.scale < 1) return;
const radius = Math.max(3, p.scale * 0.18);
const color = resource.kind === 'seed' ? '#64ffe0' : '#ff568d';

ctx.save();
ctx.shadowColor = color;
ctx.shadowBlur = 18;
ctx.fillStyle = color;
ctx.beginPath();
ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
ctx.fill();
ctx.restore();

}
function drawAnimal(animal, time) {
const x = animal.x + Math.sin(time * 0.35 + animal.phase) * 1.3;
const z = animal.z + Math.cos(time * 0.28 + animal.phase) * 1.3;
const p = project(x, z, 0.8);
if (!p || p.scale < 1) return;
const size = Math.max(4, p.scale * 0.55);
ctx.fillStyle = animal.color;
ctx.beginPath();
ctx.ellipse(p.x, p.y, size * 1.3, size * 0.65, 0, 0, Math.PI * 2);
ctx.fill();

ctx.beginPath();
ctx.arc(p.x + size, p.y - size * 0.25, size * 0.42, 0, Math.PI * 2);
ctx.fill();

}
function drawIkran(time) {
const ikran = world.ikran;
const x = ikran.mounted ? player.x + Math.sin(player.yaw) * 2 : ikran.x + Math.sin(time * .3) * 2;
const z = ikran.mounted ? player.z + Math.cos(player.yaw) * 2 : ikran.z + Math.cos(time * .3) * 2;
const y = ikran.mounted ? player.height + 0.5 : 3 + Math.sin(time) * .35;
const p = project(x, z, y);
if (!p || p.scale < 1) return;
const s = Math.max(5, p.scale * 0.75);
const flap = Math.sin(time * 5) * s * 0.45;

ctx.fillStyle = '#14767c';
ctx.beginPath();
ctx.ellipse(p.x, p.y, s * 1.1, s * .38, 0, 0, Math.PI * 2);
ctx.fill();

polygon([
  [p.x - s * .2, p.y],
  [p.x - s * 1.2, p.y - s * 1.2 - flap],
  [p.x + s * .2, p.y - s * .2]
], '#0c5258');

polygon([
  [p.x - s * .2, p.y],
  [p.x - s * 1.2, p.y + s * 1.0 + flap],
  [p.x + s * .2, p.y + s * .2]
], '#0b414b');

ctx.fillStyle = '#092e36';
ctx.fillRect(p.x - s * 1.5, p.y - s * .05, s * .65, Math.max(2, s * .08));

}
function render(time) {
const w = window.innerWidth;
const h = window.innerHeight;
const sky = ctx.createLinearGradient(0, 0, 0, h);
sky.addColorStop(0, '#041316');
sky.addColorStop(.58, '#092326');
sky.addColorStop(1, '#071b18');
ctx.fillStyle = sky;
ctx.fillRect(0, 0, w, h);

ctx.fillStyle = '#081d1a';
ctx.fillRect(0, h * .53, w, h * .47);

const objects = [
  ...world.trees.map(item => ({ type: 'tree', item, z: item.z })),
  ...world.resources.filter(item => !item.collected).map(item => ({ type: 'resource', item, z: item.z })),
  ...world.animals.map(item => ({ type: 'animal', item, z: item.z })),
  { type: 'ikran', item: world.ikran, z: world.ikran.z }
];

objects.sort((a, b) => {
  const da = Math.hypot(a.item.x - player.x, a.z - player.z);
  const db = Math.hypot(b.item.x - player.x, b.z - player.z);
  return db - da;
});

for (const object of objects) {
  if (object.type === 'tree') drawTree(object.item);
  if (object.type === 'resource') drawResource(object.item, time);
  if (object.type === 'animal') drawAnimal(object.item, time);
  if (object.type === 'ikran') drawIkran(time);
}

// Светящиеся пылинки
for (let i = 0; i < 45; i++) {
  const x = (i * 197 + time * 8) % w;
  const y = (i * 83 + Math.sin(time + i) * 12) % h;
  ctx.fillStyle = i % 3 ? 'rgba(122,255,225,.45)' : 'rgba(255,87,153,.5)';
  ctx.fillRect(x, y, 2, 2);
}

}
function collectNearest() {
let target = null;
let closest = 2.8;
for (const resource of world.resources) {
  if (resource.collected) continue;
  const distance = Math.hypot(resource.x - player.x, resource.z - player.z);
  if (distance < closest) {
    target = resource;
    closest = distance;
  }
}

if (!target) {
  say('Подойди ближе к ресурсу');
  return;
}

target.collected = true;
inventory[target.kind]++;

if (target.kind === 'berry') {
  health = Math.min(100, health + 12);
  say('Ягоды собраны · здоровье восстановлено');
} else {
  say(inventory.seed >= 3 ? 'Задание выполнено!' : 'Светящееся семя собрано');
}
updateHud();

}
function toggleIkran() {
const ikran = world.ikran;
if (ikran.mounted) {
  ikran.mounted = false;
  player.height = 0;
  say('Ты спрыгнул с икрана');
  updateHud();
  return;
}

const distance = Math.hypot(ikran.x - player.x, ikran.z - player.z);
if (distance > 5) {
  say('Подойди ближе к икрану');
  return;
}

ikran.mounted = true;
say('Икран оседлан · пробел вверх, Ctrl вниз');
updateHud();

}
function update(dt, time) {
const forwardX = -Math.sin(player.yaw);
const forwardZ = -Math.cos(player.yaw);
const rightX = Math.cos(player.yaw);
const rightZ = -Math.sin(player.yaw);
let mx = 0;
let mz = 0;
if (keys.has('KeyW')) { mx += forwardX; mz += forwardZ; }
if (keys.has('KeyS')) { mx -= forwardX; mz -= forwardZ; }
if (keys.has('KeyD')) { mx += rightX; mz += rightZ; }
if (keys.has('KeyA')) { mx -= rightX; mz -= rightZ; }

const moving = mx !== 0 || mz !== 0;
const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');

if (moving) {
  const length = Math.hypot(mx, mz);
  mx /= length;
  mz /= length;

  const speed = world.ikran.mounted
    ? (sprinting ? 13 : 8)
    : (sprinting && energy > 0 ? 6.5 : 4);

  const nextX = player.x + mx * speed * dt;
  const nextZ = player.z + mz * speed * dt;

  const blocked = !world.ikran.mounted && world.trees.some(tree =>
    Math.hypot(nextX - tree.x, nextZ - tree.z) < tree.width * 0.65
  );

  if (!blocked) {
    player.x = nextX;
    player.z = nextZ;
  }
}

if (world.ikran.mounted) {
  if (keys.has('Space')) player.height += 7 * dt;
  if (keys.has('ControlLeft') || keys.has('ControlRight')) player.height -= 7 * dt;
  player.height = Math.max(1, Math.min(22, player.height));
} else if (keys.has('Space') && grounded) {
  verticalSpeed = 5.5;
  grounded = false;
}

if (!world.ikran.mounted && !grounded) {
  verticalSpeed -= 14 * dt;
  player.height += verticalSpeed * dt;
  if (player.height <= 0) {
    player.height = 0;
    verticalSpeed = 0;
    grounded = true;
  }
}

if (sprinting && moving && !world.ikran.mounted) {
  energy = Math.max(0, energy - 18 * dt);
} else {
  energy = Math.min(100, energy + 10 * dt);
}

if (!world.ikran.mounted) {
  for (const animal of world.animals) {
    animal.x += Math.sin(time * .3 + animal.phase) * .002;
    animal.z += Math.cos(time * .25 + animal.phase) * .002;
  }
}

if (messageTimer > 0) {
  messageTimer -= dt;
  if (messageTimer <= 0 && message) message.textContent = '';
}

updateHud();
render(time);

}
document.addEventListener('keydown', event => {
keys.add(event.code);
if (event.code === 'Space') event.preventDefault();
if (event.code === 'KeyE' && started) collectNearest();
if (event.code === 'KeyF' && started) toggleIkran();

if (event.code === 'KeyI') {
  const panel = $('inventory');
  if (panel) panel.style.display = panel.style.display === 'none' ? '' : 'none';
}

});
document.addEventListener('keyup', event => keys.delete(event.code));
document.addEventListener('mousemove', event => {
if (!started || document.pointerLockElement !== canvas) return;
player.yaw += event.movementX * 0.002;
player.pitch = Math.max(-1, Math.min(1, player.pitch + event.movementY * 0.002));
});
startButton.addEventListener('click', () => {
started = true;
startScreen.style.display = 'none';
canvas.requestPointerLock?.();
say('Ищи светящиеся ресурсы и икрана');
});
document.addEventListener('pointerlockchange', () => {
if (started && document.pointerLockElement !== canvas) {
startScreen.style.display = 'grid';
}
});
function frame(now) {
requestAnimationFrame(frame);
const dt = Math.min((now - lastTime) / 1000, 0.04);
lastTime = now;
update(dt, now / 1000);
}
updateHud();
say('Нажми «НАЧАТЬ ИГРУ»');
requestAnimationFrame(frame);
})();
