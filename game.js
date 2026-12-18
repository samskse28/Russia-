import * as THREE from 'three';
const mount = document.querySelector('#game');
if (!mount) {
throw new Error('В index.html не найден элемент #game');
}
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x041316);
scene.fog = new THREE.FogExp2(0x092326, 0.018);
const camera = new THREE.PerspectiveCamera(
72,
window.innerWidth / window.innerHeight,
0.1,
180
);
camera.position.set(0, 1.7, 7);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x9bdcff, 0x10231d, 1.15));
const moon = new THREE.DirectionalLight(0x88cbd2, 1.8);
moon.position.set(-12, 24, 8);
moon.castShadow = true;
scene.add(moon);
const ground = new THREE.Mesh(
new THREE.PlaneGeometry(180, 180),
new THREE.MeshStandardMaterial({ color: 0x09201d, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);
const materials = {
trunk: new THREE.MeshStandardMaterial({
color: 0x172b29,
roughness: 1,
flatShading: true
}),
leafA: new THREE.MeshStandardMaterial({
color: 0x064c4d,
roughness: 0.9,
flatShading: true
}),
leafB: new THREE.MeshStandardMaterial({
color: 0x087072,
roughness: 0.9,
flatShading: true
}),
rock: new THREE.MeshStandardMaterial({
color: 0x122d35,
roughness: 1,
flatShading: true
}),
seed: new THREE.MeshStandardMaterial({
color: 0x57ffe0,
emissive: 0x1ac8aa,
emissiveIntensity: 3,
flatShading: true
}),
berry: new THREE.MeshStandardMaterial({
color: 0xff548b,
emissive: 0x9f1747,
emissiveIntensity: 2,
flatShading: true
})
};
const treeColliders = [];
const resources = [];
const animals = [];
let ikran = null;
let mounted = false;
let started = false;
let yaw = 0;
let pitch = 0;
let verticalSpeed = 0;
let grounded = true;
let energy = 100;
let health = 100;
let walkTime = 0;
let messageTimer = 0;
let previousTime = performance.now();
const keys = new Set();
const inventory = { seed: 0, berry: 0 };
const startScreen = document.querySelector('#startScreen');
const startButton = document.querySelector('#startButton');
const messageElement = document.querySelector('#message');
const inventoryPanel = document.querySelector('#inventory');
const ui = {
health: document.querySelector('#health'),
energy: document.querySelector('#energy'),
seedCount: document.querySelector('#seedCount'),
berryCount: document.querySelector('#berryCount'),
progressText: document.querySelector('#progressText'),
progressBar: document.querySelector('#progressBar'),
ikranStatus: document.querySelector('#ikranStatus')
};
function addTree(x, z, scale = 1) {
const tree = new THREE.Group();
tree.position.set(x, 0, z);
tree.scale.setScalar(scale);
const trunk = new THREE.Mesh(
new THREE.CylinderGeometry(0.28, 0.48, 5, 6),
materials.trunk
);
trunk.position.y = 2.5;
trunk.castShadow = true;
tree.add(trunk);
for (let i = 0; i < 5; i++) {
const crown = new THREE.Mesh(
new THREE.ConeGeometry(1.35 + Math.random() * 0.65, 2.1, 5),
i % 2 === 0 ? materials.leafA : materials.leafB
);
crown.position.set(
(Math.random() - 0.5) * 1.8,
4 + Math.random() * 2.4,
(Math.random() - 0.5) * 1.8
);
crown.rotation.y = Math.random() * Math.PI;
crown.castShadow = true;
tree.add(crown);
}
scene.add(tree);
treeColliders.push({ x, z, radius: 0.95 * scale });
}
for (let i = 0; i < 105; i++) {
const angle = Math.random() * Math.PI * 2;
const radius = 8 + Math.random() * 65;
addTree(
Math.cos(angle) * radius,
Math.sin(angle) * radius,
0.75 + Math.random() * 0.7
);
}
for (let i = 0; i < 36; i++) {
const rock = new THREE.Mesh(
new THREE.DodecahedronGeometry(0.35 + Math.random() * 0.65, 0),
materials.rock
);
rock.position.set(
(Math.random() - 0.5) * 100,
0.12,
(Math.random() - 0.5) * 100
);
rock.rotation.set(Math.random(), Math.random(), Math.random());
scene.add(rock);
}
function addResource(kind, x, z) {
const isSeed = kind === 'seed';
const geometry = isSeed
? new THREE.OctahedronGeometry(0.32, 0)
: new THREE.IcosahedronGeometry(0.28, 0);
const mesh = new THREE.Mesh(
geometry,
isSeed ? materials.seed : materials.berry
);
mesh.position.set(x, 0.75, z);
scene.add(mesh);
const light = new THREE.PointLight(
isSeed ? 0x50ffe0 : 0xff427e,
isSeed ? 2 : 1.1,
4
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
const animal = new THREE.Group();
const bodyMaterial = new THREE.MeshStandardMaterial({
color,
flatShading: true,
roughness: 0.85
});
const legMaterial = new THREE.MeshStandardMaterial({
color: 0x192a29,
flatShading: true
});
const body = new THREE.Mesh(
new THREE.IcosahedronGeometry(0.62, 0),
bodyMaterial
);
body.scale.set(1.25, 0.72, 0.72);
body.position.y = 0.95;
animal.add(body);
const head = new THREE.Mesh(
new THREE.IcosahedronGeometry(0.3, 0),
bodyMaterial
);
head.position.set(0.78, 1.18, 0);
animal.add(head);
for (const side of [-1, 1]) {
for (const front of [-1, 1]) {
const leg = new THREE.Mesh(
new THREE.BoxGeometry(0.13, 0.62, 0.13),
legMaterial
);
leg.position.set(front * 0.38, 0.38, side * 0.28);
animal.add(leg);
}
}
animal.position.set(x, 0, z);
animal.traverse(part => {
if (part.isMesh) part.castShadow = true;
});
scene.add(animal);
animals.push({
mesh: animal,
origin: new THREE.Vector3(x, 0, z),
phase: Math.random() * Math.PI * 2,
speed: 0.2 + Math.random() * 0.22
});
}
function addIkran(x, y, z) {
const creature = new THREE.Group();
const bodyMaterial = new THREE.MeshStandardMaterial({
color: 0x14767c,
roughness: 0.8,
flatShading: true,
side: THREE.DoubleSide
});
const darkMaterial = new THREE.MeshStandardMaterial({
color: 0x092e36,
roughness: 0.9,
flatShading: true
});
const body = new THREE.Mesh(
new THREE.IcosahedronGeometry(0.72, 0),
bodyMaterial
);
body.scale.set(1.45, 0.56, 0.68);
body.position.y = 0.8;
creature.add(body);
const head = new THREE.Mesh(
new THREE.ConeGeometry(0.28, 0.95, 5),
bodyMaterial
);
head.rotation.z = -Math.PI / 2;
head.position.set(1.2, 0.96, 0);
creature.add(head);
const tail = new THREE.Mesh(
new THREE.ConeGeometry(0.18, 1.55, 4),
darkMaterial
);
tail.rotation.z = Math.PI / 2;
tail.position.set(-1.35, 0.75, 0);
creature.add(tail);
const wings = [];
for (const side of [-1, 1]) {
const wing = new THREE.Group();
wing.position.set(0, 0.95, side * 0.28);
const points = side > 0
  ? [
      0, 0, 0,
      1.1, 0.08, 2.3,
      -0.45, 0, 1.05,
      -0.45, 0, 1.05,
      -1.05, -0.05, 2.65,
      1.1, 0.08, 2.3
    ]
  : [
      0, 0, 0,
      1.1, 0.08, -2.3,
      -0.45, 0, -1.05,
      -0.45, 0, -1.05,
      -1.05, -0.05, -2.65,
      1.1, 0.08, -2.3
    ];

const geometry = new THREE.BufferGeometry();
geometry.setAttribute(
  'position',
  new THREE.Float32BufferAttribute(points, 3)
);
geometry.computeVertexNormals();

const membrane = new THREE.Mesh(geometry, bodyMaterial);
wing.add(membrane);

const bone = new THREE.Mesh(
  new THREE.BoxGeometry(0.1, 0.1, 2.45),
  darkMaterial
);
bone.position.z = side * 1.15;
wing.add(bone);

creature.add(wing);
wings.push(wing);

}
creature.userData.wings = wings;
creature.position.set(x, y, z);
creature.traverse(part => {
if (part.isMesh) part.castShadow = true;
});
scene.add(creature);
ikran = creature;
}
function makeSpores() {
const group = new THREE.Group();
for (let i = 0; i < 280; i++) {
const spore = new THREE.Mesh(
new THREE.SphereGeometry(0.035 + Math.random() * 0.035, 5, 5),
new THREE.MeshBasicMaterial({
color: i % 3 === 0 ? 0xff619b : 0x99ffe5
})
);
spore.position.set(
  (Math.random() - 0.5) * 100,
  0.15 + Math.random() * 5,
  (Math.random() - 0.5) * 100
);
group.add(spore);

}
scene.add(group);
return group;
}
addAnimal(-8, -10, 0x775b48);
addAnimal(12, -16, 0x538574);
addAnimal(17, 9, 0xa39a5a);
addIkran(0, 3, -18);
for (let i = 0; i < 13; i++) {
addResource(
'seed',
(Math.random() - 0.5) * 62,
(Math.random() - 0.5) * 62
);
}
for (let i = 0; i < 10; i++) {
addResource(
'berry',
(Math.random() - 0.5) * 54,
(Math.random() - 0.5) * 54
);
}
const spores = makeSpores();
function showMessage(text) {
if (!messageElement) return;
messageElement.textContent = text;
messageTimer = 2.4;
}
function refreshHud() {
if (ui.health) ui.health.textContent = Math.round(health);
if (ui.energy) ui.energy.textContent = Math.round(energy);
if (ui.seedCount) ui.seedCount.textContent = inventory.seed;
if (ui.berryCount) ui.berryCount.textContent = inventory.berry;
if (ui.progressText) {
ui.progressText.textContent = Семена: ${inventory.seed} / 3;
}
if (ui.progressBar) {
ui.progressBar.style.width =
${Math.min(inventory.seed / 3, 1) * 100}%;
}
if (ui.ikranStatus) {
ui.ikranStatus.textContent = mounted ? 'Оседлан' : 'Не оседлан';
}
}
function collectNearest() {
let nearest = null;
let closestDistance = 2.7;
for (const resource of resources) {
if (!resource.mesh.visible) continue;
const distance = camera.position.distanceTo(resource.mesh.position);
if (distance < closestDistance) {
  nearest = resource;
  closestDistance = distance;
}

}
if (!nearest) {
showMessage('Подойдите ближе к светящемуся растению');
return;
}
nearest.mesh.visible = false;
nearest.light.visible = false;
inventory[nearest.kind]++;
if (nearest.kind === 'berry') {
health = Math.min(100, health + 12);
showMessage('Ягоды собраны · здоровье восстановлено');
} else if (inventory.seed >= 3) {
showMessage('Задание выполнено! Продолжайте исследовать лес.');
} else {
showMessage('Светящееся семя добавлено в инвентарь');
}
refreshHud();
}
function toggleIkran() {
if (!ikran) return;
if (mounted) {
mounted = false;
camera.position.y = 1.7;
showMessage('Вы спрыгнули с икрана');
refreshHud();
return;
}
const distance = camera.position.distanceTo(ikran.position);
if (distance > 4.5) {
showMessage('Подойдите ближе к икрану');
return;
}
mounted = true;
showMessage('Икран оседлан · WASD лететь, пробел вверх, Ctrl вниз');
refreshHud();
}
if (startButton) {
startButton.addEventListener('click', () => {
started = true;
if (startScreen) startScreen.style.display = 'none';
renderer.domElement.requestPointerLock?.();
});
}
document.addEventListener('pointerlockchange', () => {
if (
document.pointerLockElement !== renderer.domElement &&
started &&
startScreen
) {
startScreen.style.display = 'grid';
}
});
document.addEventListener('mousemove', event => {
if (document.pointerLockElement !== renderer.domElement) return;
yaw -= event.movementX * 0.0022;
pitch -= event.movementY * 0.002;
pitch = THREE.MathUtils.clamp(pitch, -1.25, 1.25);
});
document.addEventListener('keydown', event => {
keys.add(event.code);
if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
event.preventDefault();
}
if (event.code === 'KeyE' && started) collectNearest();
if (event.code === 'KeyF' && started) toggleIkran();
if (event.code === 'KeyI' && inventoryPanel) {
inventoryPanel.style.display =
inventoryPanel.style.display === 'none' ? '' : 'none';
}
if (event.code === 'Space' && started && grounded && !mounted) {
verticalSpeed = 6.5;
grounded = false;
}
});
document.addEventListener('keyup', event => {
keys.delete(event.code);
});
document.addEventListener('pointerdown', () => {
if (started && document.pointerLockElement !== renderer.domElement) {
renderer.domElement.requestPointerLock?.();
}
});
function update(dt, time) {
camera.rotation.order = 'YXZ';
camera.rotation.y = yaw;
camera.rotation.x = pitch;
const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
const direction = new THREE.Vector3();
if (keys.has('KeyW')) direction.add(forward);
if (keys.has('KeyS')) direction.sub(forward);
if (keys.has('KeyD')) direction.add(right);
if (keys.has('KeyA')) direction.sub(right);
const moving = direction.lengthSq() > 0;
const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
if (moving) {
direction.normalize();
walkTime += dt * (sprinting ? 13 : 8);
if (mounted) {
  const speed = sprinting && energy > 1 ? 17 : 10;
  camera.position.x += direction.x * speed * dt;
  camera.position.z += direction.z * speed * dt;

  if (keys.has('Space')) camera.position.y += speed * 0.65 * dt;

  if (keys.has('ControlLeft') || keys.has('ControlRight')) {
    camera.position.y -= speed * 0.65 * dt;
  }

  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 2.5, 28);
} else {
  const speed = sprinting && energy > 1 ? 8.5 : 5;
  const nextX = camera.position.x + direction.x * speed * dt;
  const nextZ = camera.position.z + direction.z * speed * dt;

  const blocked = treeColliders.some(tree =>
    Math.hypot(nextX - tree.x, nextZ - tree.z) < tree.radius
  );

  if (!blocked) {
    camera.position.x = nextX;
    camera.position.z = nextZ;
  }
}

}
if (mounted && ikran) {
ikran.position.set(
camera.position.x + Math.sin(yaw) * 2.1,
camera.position.y - 1.25,
camera.position.z + Math.cos(yaw) * 2.1
);
ikran.rotation.y = yaw + Math.PI;
const wings = ikran.userData.wings;
wings[0].rotation.x = Math.sin(time * 5) * 0.32;
wings[1].rotation.x = -Math.sin(time * 5) * 0.32;

}
if (sprinting && moving && energy > 0) {
energy = Math.max(0, energy - 17 * dt);
} else {
energy = Math.min(100, energy + 10 * dt);
}
if (!mounted && !grounded) {
verticalSpeed -= 17 * dt;
camera.position.y += verticalSpeed * dt;
if (camera.position.y <= 1.7) {
  camera.position.y = 1.7;
  verticalSpeed = 0;
  grounded = true;
}

} else if (!mounted && grounded && moving) {
camera.position.y = 1.7 + Math.sin(walkTime) * 0.035;
} else if (!mounted) {
camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.7, 0.12);
}
for (const resource of resources) {
if (!resource.mesh.visible) continue;
resource.mesh.rotation.y += dt * 0.7;
resource.mesh.position.y =
  0.75 + Math.sin(time * 2 + resource.phase) * 0.12;
resource.light.position.y = resource.mesh.position.y;

}
for (const animal of animals) {
animal.mesh.position.x =
animal.origin.x + Math.sin(time * animal.speed + animal.phase) * 1.5;
animal.mesh.position.z =
animal.origin.z +
Math.cos(time * animal.speed * 0.7 + animal.phase) * 1.5;
animal.mesh.rotation.y =
Math.sin(time * animal.speed + animal.phase) * 0.5;
}
if (ikran && !mounted) {
ikran.position.x = Math.sin(time * 0.3) * 2;
ikran.position.y = 3 + Math.sin(time * 1.2) * 0.35;
ikran.position.z = -18 + Math.cos(time * 0.3) * 2;
ikran.rotation.y = Math.sin(time * 0.3) * 0.4;
const wings = ikran.userData.wings;
wings[0].rotation.x = Math.sin(time * 4) * 0.28;
wings[1].rotation.x = -Math.sin(time * 4) * 0.28;

}
spores.rotation.y += dt * 0.004;
if (messageTimer > 0) {
messageTimer -= dt;
if (messageTimer <= 0 && messageElement) {
messageElement.textContent = '';
}
}
refreshHud();
}
function animate(now) {
requestAnimationFrame(animate);
const dt = Math.min((now - previousTime) / 1000, 0.04);
previousTime = now;
update(dt, now / 1000);
renderer.render(scene, camera);
}
requestAnimationFrame(animate);
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
showMessage('Исследуйте лес и найдите светящиеся семена');
refreshHud();
