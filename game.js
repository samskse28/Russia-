import * as THREE from 'three';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071820);
scene.fog = new THREE.FogExp2(0x102d31, 0.018);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 1.7, 7);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x9bdcff, 0x172b24, 1.25));
const moon = new THREE.DirectionalLight(0x9edbff, 2.2);
moon.position.set(-12, 24, 8);
moon.castShadow = true;
scene.add(moon);
const groundMat = new THREE.MeshStandardMaterial({
color: 0x142c22,
roughness: 1
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);
const mats = {
trunk: new THREE.MeshStandardMaterial({ color: 0x493c31, roughness: 1 }),
leaf1: new THREE.MeshStandardMaterial({ color: 0x174d45, roughness: 0.8 }),
leaf2: new THREE.MeshStandardMaterial({ color: 0x236e60, roughness: 0.8 }),
rock: new THREE.MeshStandardMaterial({ color: 0x293d43, roughness: 1 }),
glow: new THREE.MeshStandardMaterial({
color: 0x54f5d0,
emissive: 0x24d9b3,
emissiveIntensity: 3.2,
roughness: 0.25
}),
berry: new THREE.MeshStandardMaterial({
color: 0xff6a86,
emissive: 0xa91847,
emissiveIntensity: 1.7
})
};
const colliders = [];
const resources = [];
const creatures = [];
let ikran = null;
let mounted = false;
function addTree(x, z, scale = 1) {
const group = new THREE.Group();
group.position.set(x, 0, z);
group.scale.setScalar(scale);
const trunk = new THREE.Mesh(
new THREE.CylinderGeometry(0.28, 0.52, 5.2, 8),
mats.trunk
);
trunk.position.y = 2.6;
trunk.castShadow = true;
trunk.receiveShadow = true;
group.add(trunk);
for (let i = 0; i < 7; i++) {
const branch = new THREE.Mesh(
new THREE.ConeGeometry(1.3 + Math.random() * 0.7, 2.4 + Math.random(), 7),
i % 2 ? mats.leaf1 : mats.leaf2
);
branch.position.set(
  (Math.random() - 0.5) * 2.2,
  4.1 + Math.random() * 2.5,
  (Math.random() - 0.5) * 2
);
branch.rotation.z = (Math.random() - 0.5) * 0.55;
branch.castShadow = true;
group.add(branch);

}
scene.add(group);
colliders.push({ x, z, radius: 1.05 * scale });
}
for (let i = 0; i < 94; i++) {
const angle = Math.random() * Math.PI * 2;
const radius = 8 + Math.random() * 70;
addTree(
Math.cos(angle) * radius,
Math.sin(angle) * radius,
0.7 + Math.random() * 1.05
);
}
for (let i = 0; i < 32; i++) {
const rock = new THREE.Mesh(
new THREE.DodecahedronGeometry(0.45 + Math.random() * 0.75, 0),
mats.rock
);
rock.position.set(
(Math.random() - 0.5) * 110,
0.1,
(Math.random() - 0.5) * 110
);
rock.rotation.set(Math.random(), Math.random(), Math.random());
rock.castShadow = true;
scene.add(rock);
}
function addResource(kind, x, z) {
const isSeed = kind === 'seed';
const geometry = isSeed
? new THREE.OctahedronGeometry(0.34, 1)
: new THREE.IcosahedronGeometry(0.28, 1);
const mesh = new THREE.Mesh(geometry, isSeed ? mats.glow : mats.berry);
mesh.position.set(x, 0.8, z);
mesh.castShadow = true;
scene.add(mesh);
const light = new THREE.PointLight(
isSeed ? 0x52ffdf : 0xff477d,
isSeed ? 2.5 : 1.2,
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
function addCreature(type, x, z, color) {
const creature = new THREE.Group();
creature.position.set(x, 0, z);
const skin = new THREE.MeshStandardMaterial({
color,
roughness: 0.8,
flatShading: true
});
const dark = new THREE.MeshStandardMaterial({
color: 0x14252a,
roughness: 0.9,
flatShading: true
});
if (type === 'ikran') {
const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), skin);
body.scale.set(1.45, 0.62, 0.72);
body.position.y = 2.4;
creature.add(body);
const head = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.05, 5), skin);
head.rotation.x = Math.PI / 2;
head.position.set(1.25, 2.58, 0);
creature.add(head);

const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.7, 4), dark);
tail.rotation.x = -Math.PI / 2;
tail.position.set(-1.35, 2.38, 0);
creature.add(tail);

const wings = [];

for (const side of [-1, 1]) {
  const wing = new THREE.Group();
  wing.position.set(0, 2.55, side * 0.35);

  const spar = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.12, 2.3),
    dark
  );
  spar.position.z = side * 1.05;
  wing.add(spar);

  const membrane = new THREE.Mesh(new THREE.BufferGeometry(), skin);
  const vertices = new Float32Array([
    0, 0, 0,
    1.45, 0.05, side * 2.1,
    -0.5, 0, side * 1.05,
    -0.5, 0, side * 1.05,
    1.45, 0.05, side * 2.1,
    -1.25, -0.05, side * 2.65
  ]);

  membrane.geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(vertices, 3)
  );
  membrane.geometry.computeVertexNormals();
  wing.add(membrane);
  creature.add(wing);
  wings.push(wing);
}

creature.userData.wings = wings;

} else {
const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), skin);
body.scale.set(1.2, 0.75, 0.7);
body.position.y = 1.05;
creature.add(body);
const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), skin);
head.position.set(0.95, 1.35, 0);
creature.add(head);

for (const side of [-1, 1]) {
  for (const front of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.72, 0.16),
      dark
    );
    leg.position.set(front * 0.48, 0.4, side * 0.34);
    creature.add(leg);
  }
}

}
creature.traverse(object => {
if (object.isMesh) {
object.castShadow = true;
object.receiveShadow = true;
}
});
scene.add(creature);
creatures.push({
mesh: creature,
type,
origin: new THREE.Vector3(x, 0, z),
phase: Math.random() * Math.PI * 2,
speed: 0.3 + Math.random() * 0.35
});
if (type === 'ikran') ikran = creature;
return creature;
}
// Лесные животные и икра́н
addCreature('animal', -8, -10, 0x9a6d50);
addCreature('animal', 12, -16, 0x5d9275);
addCreature('animal', 17, 9, 0xb9a367);
ikran = addCreature('ikran', 0, -18, 0x317f88);
ikran.position.y = 3;
for (let i = 0; i < 13; i++) {
addResource('seed', (Math.random() - 0.5) * 62, (Math.random() - 0.5) * 62);
}
for (let i = 0; i < 10; i++) {
addResource('berry', (Math.random() - 0.5) * 54, (Math.random() - 0.5) * 54);
}
const stars = new THREE.Group();
for (let i = 0; i < 420; i++) {
const star = new THREE.Mesh(
new THREE.SphereGeometry(0.035 + Math.random() * 0.045, 5, 5),
new THREE.MeshBasicMaterial({
color: i % 4 === 0 ? 0x62ffe0 : 0x7bb5c2
})
);
star.position.set(
(Math.random() - 0.5) * 120,
0.15 + Math.random() * 9,
(Math.random() - 0.5) * 120
);
stars.add(star);
}
scene.add(stars);
const keys = new Set();
const inventory = { seed: 0, berry: 0 };
let yaw = 0;
let pitch = 0;
let verticalSpeed = 0;
let grounded = true;
let energy = 100;
let health = 100;
let started = false;
let messageTimer = 0;
let walkTime = 0;
const startScreen = document.querySelector('#startScreen');
const message = document.querySelector('#message');
function showMessage(text) {
message.textContent = text;
messageTimer = 2.3;
}
function updateInventory() {
document.querySelector('#seedCount').textContent = inventory.seed;
document.querySelector('#berryCount').textContent = inventory.berry;
document.querySelector('#health').textContent = Math.round(health);
document.querySelector('#energy').textContent = Math.round(energy);
document.querySelector('#progressText').textContent = Семена: ${inventory.seed} / 3;
document.querySelector('#progressBar').style.width =
${Math.min(inventory.seed / 3, 1) * 100}%;
}
document.querySelector('#startButton').addEventListener('click', () => {
started = true;
startScreen.style.display = 'none';
renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
if (document.pointerLockElement !== renderer.domElement && started) {
startScreen.style.display = 'grid';
}
});
document.addEventListener('mousemove', event => {
if (document.pointerLockElement !== renderer.domElement) return;
yaw -= event.movementX * 0.0022;
pitch -= event.movementY * 0.002;
pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
});
document.addEventListener('keydown', event => {
keys.add(event.code);
if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
event.preventDefault();
}
if (event.code === 'KeyI') {
const inventoryPanel = document.querySelector('#inventory');
inventoryPanel.style.display =
inventoryPanel.style.display === 'none' ? '' : 'none';
}
if (event.code === 'KeyE' && started) collectNearest();
if (event.code === 'KeyF' && started) toggleIkran();
if (event.code === 'Space' && grounded && started && !mounted) {
verticalSpeed = 6.7;
grounded = false;
}
});
document.addEventListener('keyup', event => keys.delete(event.code));
document.addEventListener('pointerdown', () => {
if (started && document.pointerLockElement !== renderer.domElement) {
renderer.domElement.requestPointerLock();
}
});
function collectNearest() {
let nearest = null;
let best = 2.6;
for (const resource of resources) {
if (!resource.mesh.visible) continue;
const distance = camera.position.distanceTo(resource.mesh.position);
if (distance < best) {
  nearest = resource;
  best = distance;
}

}
if (!nearest) {
showMessage('Подойдите ближе к светящемуся растению');
return;
}
nearest.mesh.visible = false;
nearest.light.visible = false;
inventory[nearest.kind]++;
if (nearest.kind === 'seed') {
showMessage(
inventory.seed >= 3
? 'Задание выполнено! Продолжайте исследовать лес.'
: 'Светящееся семя добавлено в инвентарь'
);
} else {
health = Math.min(100, health + 12);
showMessage('Ягоды собраны · здоровье восстановлено');
}
updateInventory();
}
function toggleIkran() {
if (!ikran) return;
if (mounted) {
mounted = false;
camera.position.y = 1.7;
showMessage('Вы спрыгнули с икрана');
return;
}
const distance = camera.position.distanceTo(ikran.position);
if (distance > 4.5) {
showMessage('Подойдите ближе к икрану');
return;
}
mounted = true;
showMessage('Вы оседлали икрана · WASD лететь, пробел вверх, Ctrl вниз');
}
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
const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
const moving = direction.lengthSq() > 0;
if (moving) {
direction.normalize();
walkTime += dt * (sprinting ? 13 : 8);
if (mounted) {
  const flySpeed = sprinting && energy > 1 ? 17 : 10;

  camera.position.x += direction.x * flySpeed * dt;
  camera.position.z += direction.z * flySpeed * dt;

  if (keys.has('Space')) camera.position.y += flySpeed * 0.65 * dt;
  if (keys.has('ControlLeft') || keys.has('ControlRight')) {
    camera.position.y -= flySpeed * 0.65 * dt;
  }

  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 2.5, 24);
} else {
  const speed = sprinting && energy > 1 ? 8.5 : 5;
  const nextX = camera.position.x + direction.x * speed * dt;
  const nextZ = camera.position.z + direction.z * speed * dt;

  const blocked = colliders.some(tree =>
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
camera.position.x + Math.sin(yaw) * 2.2,
camera.position.y - 1.1,
camera.position.z + Math.cos(yaw) * 2.2
);
ikran.rotation.y = yaw + Math.PI;
}
if (sprinting && moving && energy > 0) {
energy = Math.max(0, energy - 18 * dt);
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
resource.mesh.position.y = 0.8 + Math.sin(time * 2 + resource.phase) * 0.12;
resource.light.position.y = resource.mesh.position.y;

}
for (const creature of creatures) {
if (creature.type === 'ikran') {
if (!mounted) {
creature.mesh.position.x =
creature.origin.x + Math.sin(time * 0.35) * 2;
creature.mesh.position.z =
creature.origin.z + Math.cos(time * 0.35) * 2;
creature.mesh.position.y = 3 + Math.sin(time * 1.2) * 0.45;
creature.mesh.rotation.y = Math.sin(time * 0.35) * 0.45;
}
  const wings = creature.mesh.userData.wings;
  wings[0].rotation.x = Math.sin(time * 5) * 0.35;
  wings[1].rotation.x = -Math.sin(time * 5) * 0.35;
} else {
  const animal = creature.mesh;

  animal.position.x =
    creature.origin.x +
    Math.sin(time * creature.speed + creature.phase) * 1.3;

  animal.position.z =
    creature.origin.z +
    Math.cos(time * creature.speed * 0.7 + creature.phase) * 1.3;

  animal.rotation.y = Math.sin(time * creature.speed + creature.phase) * 0.5;
}

}
stars.rotation.y += dt * 0.006;
if (messageTimer > 0) {
messageTimer -= dt;
if (messageTimer <= 0) message.textContent = '';
}
updateInventory();
}
let previous = performance.now();
function animate(now) {
requestAnimationFrame(animate);
const dt = Math.min((now - previous) / 1000, 0.04);
previous = now;
update(dt, now / 1000);
renderer.render(scene, camera);
}
requestAnimationFrame(animate);
addEventListener('resize', () => {
camera.aspect = innerWidth / innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(innerWidth, innerHeight);
});
showMessage('Исследуйте лес и найдите светящиеся семена');
