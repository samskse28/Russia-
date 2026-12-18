(() => {
'use strict';
const THREE = window.THREE;
const byId = id => document.getElementById(id);
if (!THREE) {
document.body.innerHTML =
'<p style="color:white;padding:24px;font:18px sans-serif">Не загрузился Three.js. Проверь интернет и обнови страницу.</p>';
return;
}
const mount = byId('game');
const startScreen = byId('startScreen');
const startButton = byId('startButton');
const message = byId('message');
if (!mount || !startScreen || !startButton) {
console.error('Проверь index.html: нужны #game, #startScreen и #startButton.');
return;
}
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x041316);
scene.fog = new THREE.Fog(0x092326, 35, 115);
const camera = new THREE.PerspectiveCamera(
72,
window.innerWidth / window.innerHeight,
0.1,
180
);
camera.position.set(0, 1.7, 7);
let renderer;
try {
renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (error) {
console.error(error);
mount.innerHTML =
'<p style="color:white;padding:24px">Не удалось запустить 3D-графику. Попробуй обновить браузер.</p>';
return;
}
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x85d7df, 0x14231d, 2));
const moon = new THREE.DirectionalLight(0xa6e5e3, 1.5);
moon.position.set(-15, 25, 10);
scene.add(moon);
const ground = new THREE.Mesh(
new THREE.PlaneGeometry(180, 180),
new THREE.MeshLambertMaterial({ color: 0x09201d })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
scene.add(ground);
const mat = {
trunk: new THREE.MeshLambertMaterial({ color: 0x10201e }),
leaves: [
new THREE.MeshLambertMaterial({ color: 0x064c4d }),
new THREE.MeshLambertMaterial({ color: 0x087072 }),
new THREE.MeshLambertMaterial({ color: 0x075c58 })
],
rock: new THREE.MeshLambertMaterial({ color: 0x122d35 }),
seed: new THREE.MeshStandardMaterial({
color: 0x85fff0,
emissive: 0x20ddbd,
emissiveIntensity: 2.5
}),
berry: new THREE.MeshStandardMaterial({
color: 0xff548b,
emissive: 0xa01845,
emissiveIntensity: 1.7
}),
ikran: new THREE.MeshLambertMaterial({
color: 0x14767c,
side: THREE.DoubleSide
}),
ikranDark: new THREE.MeshLambertMaterial({ color: 0x092e36 })
};
const trees = [];
const resources = [];
const animals = [];
const keys = new Set();
const bag = { seed: 0, berry: 0 };
let ikran = null;
let mounted = false;
let started = false;
let yaw = 0;
let pitch = 0;
let verticalSpeed = 0;
let grounded = true;
let health = 100;
let energy = 100;
let messageTime = 0;
let walkTime = 0;
let previousTime = performance.now();
function say(text) {
if (!message) return;
message.textContent = text;
messageTime = 2.5;
}
function updateHud() {
const set = (id, value) => {
const element = byId(id);
if (element) element.textContent = value;
};
set('health', Math.round(health));
set('energy', Math.round(energy));
set('seedCount', bag.seed);
set('berryCount', bag.berry);
set('progressText', `Семена: ${bag.seed} / 3`);
set('ikranStatus', mounted ? 'Оседлан' : 'Свободен');

const bar = byId('progressBar');
if (bar) bar.style.width = `${Math.min(bag.seed / 3, 1) * 100}%`;

}
function addTree(x, z, scale) {
const tree = new THREE.Group();
tree.position.set(x, 0, z);
tree.scale.setScalar(scale);
const trunk = new THREE.Mesh(
  new THREE.CylinderGeometry(0.28, 0.48, 5, 6),
  mat.trunk
);
trunk.position.y = 2.5;
tree.add(trunk);

for (let i = 0; i < 5; i++) {
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.3 + Math.random() * 0.5, 2.2, 5),
    mat.leaves[i % mat.leaves.length]
  );
  crown.position.set(
    (Math.random() - 0.5) * 1.3,
    4 + Math.random() * 2.2,
    (Math.random() - 0.5) * 1.3
  );
  crown.rotation.y = Math.random() * Math.PI;
  tree.add(crown);
}

scene.add(tree);
trees.push({ x, z, radius: scale * 0.85 });

}
// Кольцо леса оставляет стартовую поляну свободной.
for (let i = 0; i < 85; i++) {
const angle = Math.random() * Math.PI * 2;
const radius = 12 + Math.random() * 55;
addTree(
Math.cos(angle) * radius,
Math.sin(angle) * radius,
0.75 + Math.random() * 0.6
);
}
for (let i = 0; i < 28; i++) {
const rock = new THREE.Mesh(
new THREE.DodecahedronGeometry(0.35 + Math.random() * 0.55, 0),
mat.rock
);
rock.position.set(
(Math.random() - 0.5) * 90,
0.12,
(Math.random() - 0.5) * 90
);
scene.add(rock);
}
function addResource(kind, x, z) {
const isSeed = kind === 'seed';
const mesh = new THREE.Mesh(
isSeed
? new THREE.OctahedronGeometry(0.34, 0)
: new THREE.IcosahedronGeometry(0.3, 0),
isSeed ? mat.seed : mat.berry
);
mesh.position.set(x, 0.8, z);
scene.add(mesh);
const light = new THREE.PointLight(
  isSeed ? 0x53ffe3 : 0xff3976,
  isSeed ? 1.8 : 1.1,
  5
);
light.position.copy(mesh.position);
scene.add(light);

resources.push({
  kind,
  mesh,
  light,
  phase: Math.random() * 6
});

}
function addAnimal(x, z, color) {
const group = new THREE.Group();
const bodyMat = new THREE.MeshLambertMaterial({ color });
const legMat = new THREE.MeshLambertMaterial({ color: 0x192a29 });
const body = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.65, 0),
  bodyMat
);
body.scale.set(1.25, 0.72, 0.72);
body.position.y = 0.95;
group.add(body);

const head = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.31, 0),
  bodyMat
);
head.position.set(0.8, 1.2, 0);
group.add(head);

for (const side of [-1, 1]) {
  for (const front of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.6, 0.14),
      legMat
    );
    leg.position.set(front * 0.38, 0.38, side * 0.28);
    group.add(leg);
  }
}

group.position.set(x, 0, z);
scene.add(group);

animals.push({
  mesh: group,
  x,
  z,
  phase: Math.random() * Math.PI * 2,
  speed: 0.2 + Math.random() * 0.2
});

}
function addIkran() {
const group = new THREE.Group();
const body = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.7, 0),
  mat.ikran
);
body.scale.set(1.45, 0.55, 0.68);
body.position.y = 0.75;
group.add(body);

const head = new THREE.Mesh(
  new THREE.ConeGeometry(0.26, 0.9, 5),
  mat.ikran
);
head.rotation.z = -Math.PI / 2;
head.position.set(1.2, 0.9, 0);
group.add(head);

const tail = new THREE.Mesh(
  new THREE.ConeGeometry(0.17, 1.4, 4),
  mat.ikranDark
);
tail.rotation.z = Math.PI / 2;
tail.position.set(-1.35, 0.7, 0);
group.add(tail);

const wings = [];

for (const side of [-1, 1]) {
  const wing = new THREE.Group();
  wing.position.set(0, 0.95, side * 0.25);

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-0.4, side * 0.8);
  shape.lineTo(-1.3, side * 2.4);
  shape.lineTo(0.9, side * 1.8);
  shape.closePath();

  const membrane = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    mat.ikran
  );
  wing.add(membrane);

  const bone = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.09, 2.2),
    mat.ikranDark
  );
  bone.position.z = side * 1.05;
  wing.add(bone);

  group.add(wing);
  wings.push(wing);
}

group.userData.wings = wings;
group.position.set(0, 3, -16);
scene.add(group);
ikran = group;

}
for (let i = 0; i < 3; i++) {
addAnimal(-9 + i * 10, -9 - i * 3, [0x775b48, 0x538574, 0xa39a5a][i]);
}
addIkran();
for (let i = 0; i < 12; i++) {
addResource(
'seed',
(Math.random() - 0.5) * 45,
(Math.random() - 0.5) * 45
);
}
for (let i = 0; i < 9; i++) {
addResource(
'berry',
(Math.random() - 0.5) * 42,
(Math.random() - 0.5) * 42
);
}
const particles = new THREE.Group();
for (let i = 0; i < 180; i++) {
const particle = new THREE.Mesh(
new THREE.SphereGeometry(0.04, 5, 5),
new THREE.MeshBasicMaterial({
color: i % 2 ? 0x9bffe9 : 0xff619b
})
);
particle.position.set(
(Math.random() - 0.5) * 90,
0.2 + Math.random() * 5,
(Math.random() - 0.5) * 90
);
particles.add(particle);
}
scene.add(particles);
function collect() {
let target = null;
let minDistance = 2.8;
for (const resource of resources) {
  if (!resource.mesh.visible) continue;

  const distance = camera.position.distanceTo(resource.mesh.position);
  if (distance < minDistance) {
    target = resource;
    minDistance = distance;
  }
}

if (!target) {
  say('Подойди ближе к светящемуся растению');
  return;
}

target.mesh.visible = false;
target.light.visible = false;
bag[target.kind]++;

if (target.kind === 'berry') {
  health = Math.min(100, health + 12);
  say('Ягоды собраны · здоровье восстановлено');
} else if (bag.seed >= 3) {
  say('Задание выполнено!');
} else {
  say('Светящееся семя собрано');
}

updateHud();

}
function toggleMount() {
if (!ikran) return;
if (mounted) {
  mounted = false;
  camera.position.y = 1.7;
  say('Ты спрыгнул с икрана');
  updateHud();
  return;
}

if (camera.position.distanceTo(ikran.position) > 4.5) {
  say('Подойди ближе к икрану');
  return;
}

mounted = true;
say('Икран оседлан · WASD лететь, пробел вверх, Ctrl вниз');
updateHud();

}
startButton.addEventListener('click', () => {
started = true;
startScreen.style.display = 'none';
renderer.domElement.requestPointerLock?.();
say('Исследуй лес. Найди семена и икрана.');
});
document.addEventListener('pointerlockchange', () => {
if (started && document.pointerLockElement !== renderer.domElement) {
startScreen.style.display = 'grid';
}
});
document.addEventListener('mousemove', event => {
if (document.pointerLockElement !== renderer.domElement) return;
yaw -= event.movementX * 0.002;
pitch -= event.movementY * 0.002;
pitch = THREE.MathUtils.clamp(pitch, -1.2, 1.2);
});
document.addEventListener('keydown', event => {
keys.add(event.code);
if (event.code === 'Space') event.preventDefault();

if (event.code === 'KeyE' && started) collect();
if (event.code === 'KeyF' && started) toggleMount();

if (event.code === 'KeyI') {
  const panel = byId('inventory');
  if (panel) {
    panel.style.display = panel.style.display === 'none' ? '' : 'none';
  }
}

if (event.code === 'Space' && started && grounded && !mounted) {
  verticalSpeed = 6;
  grounded = false;
}

});
document.addEventListener('keyup', event => keys.delete(event.code));
function update(dt, time) {
camera.rotation.order = 'YXZ';
camera.rotation.y = yaw;
camera.rotation.x = pitch;
const direction = new THREE.Vector3();
const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

if (keys.has('KeyW')) direction.add(forward);
if (keys.has('KeyS')) direction.sub(forward);
if (keys.has('KeyD')) direction.add(right);
if (keys.has('KeyA')) direction.sub(right);

const moving = direction.lengthSq() > 0;
const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');

if (moving) {
  direction.normalize();
  walkTime += dt * (sprinting ? 12 : 8);

  const speed = mounted
    ? (sprinting && energy > 1 ? 15 : 9)
    : (sprinting && energy > 1 ? 7.5 : 4.5);

  const nextX = camera.position.x + direction.x * speed * dt;
  const nextZ = camera.position.z + direction.z * speed * dt;

  if (mounted) {
    camera.position.x = nextX;
    camera.position.z = nextZ;
  } else {
    const blocked = trees.some(tree =>
      Math.hypot(nextX - tree.x, nextZ - tree.z) < tree.radius
    );

    if (!blocked) {
      camera.position.x = nextX;
      camera.position.z = nextZ;
    }
  }
}

if (mounted) {
  const flySpeed = sprinting ? 11 : 7;

  if (keys.has('Space')) camera.position.y += flySpeed * dt;
  if (keys.has('ControlLeft') || keys.has('ControlRight')) {
    camera.position.y -= flySpeed * dt;
  }

  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 2.5, 25);

  if (ikran) {
    ikran.position.set(
      camera.position.x + Math.sin(yaw) * 2,
      camera.position.y - 1.1,
      camera.position.z + Math.cos(yaw) * 2
    );
    ikran.rotation.y = yaw + Math.PI;

    const wings = ikran.userData.wings;
    wings[0].rotation.x = Math.sin(time * 5) * 0.3;
    wings[1].rotation.x = -Math.sin(time * 5) * 0.3;
  }
} else if (!grounded) {
  verticalSpeed -= 16 * dt;
  camera.position.y += verticalSpeed * dt;

  if (camera.position.y <= 1.7) {
    camera.position.y = 1.7;
    verticalSpeed = 0;
    grounded = true;
  }
} else if (moving) {
  camera.position.y = 1.7 + Math.sin(walkTime) * 0.025;
} else {
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.7, 0.12);
}

if (sprinting && moving) {
  energy = Math.max(0, energy - 16 * dt);
} else {
  energy = Math.min(100, energy + 10 * dt);
}

for (const resource of resources) {
  if (!resource.mesh.visible) continue;
  resource.mesh.rotation.y += dt;
  resource.mesh.position.y =
    0.8 + Math.sin(time * 2 + resource.phase) * 0.12;
  resource.light.position.y = resource.mesh.position.y;
}

for (const animal of animals) {
  animal.mesh.position.x =
    animal.x + Math.sin(time * animal.speed + animal.phase) * 1.2;
  animal.mesh.position.z =
    animal.z + Math.cos(time * animal.speed + animal.phase) * 1.2;
  animal.mesh.rotation.y = Math.sin(time * animal.speed) * 0.4;
}

if (ikran && !mounted) {
  ikran.position.x = Math.sin(time * 0.25) * 2;
  ikran.position.y = 3 + Math.sin(time) * 0.3;
  ikran.position.z = -16 + Math.cos(time * 0.25) * 2;
  ikran.rotation.y = Math.sin(time * 0.25) * 0.4;

  const wings = ikran.userData.wings;
  wings[0].rotation.x = Math.sin(time * 4) * 0.25;
  wings[1].rotation.x = -Math.sin(time * 4) * 0.25;
}

particles.rotation.y += dt * 0.003;

if (messageTime > 0) {
  messageTime -= dt;
  if (messageTime <= 0 && message) message.textContent = '';
}

updateHud();

}
function frame(now) {
requestAnimationFrame(frame);
const dt = Math.min((now - previousTime) / 1000, 0.04);
previousTime = now;

update(dt, now / 1000);
renderer.render(scene, camera);

}
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
updateHud();
say('Нажми «НАЧАТЬ ИГРУ», чтобы начать');
requestAnimationFrame(frame);
})();
