/** 立体沙盘：把当前这一步的沙盘舆图当作桌面，斜着摆在三维场景里；
 *  统帅是立在桌上的旗杆，行军路线上有兵棋沿路移动，镜头先转到这一步的区域，再顺着主要路线移动。
 *  地形数据只有晕渲图（不是高程），所以不做起伏，立体感来自透视、旗杆和移动的兵棋。
 *  按需载入（三维库较大），只在打开「立体」时才下载。 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BATTLE_HEIGHT, BATTLE_WIDTH } from './battle-map';

const SCALE = 100; // 舆图 100 个单位 = 场景里 1 个单位
const W = BATTLE_WIDTH / SCALE;
const H = BATTLE_HEIGHT / SCALE;
const STYLE_KEYS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'paint-order', 'text-anchor', 'dominant-baseline', 'mix-blend-mode', 'display'];
// 不抄 visibility：立体模式下平面图本身是隐藏的，抄过去整张都看不见。
const toScene = (x: number, y: number) => new THREE.Vector3(x / SCALE - W / 2, 0, y / SCALE - H / 2);
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const reliefData = new Map<string, Promise<string>>();
/** 地形晕渲图转成 data: 地址：SVG 当图片画时不会去取外部图片。各视野的精细地形图各存一份。 */
const reliefUri = (href: string) => {
  let data = reliefData.get(href);
  if (!data) {
    data = fetch(href).then((response) => response.blob()).then((blob) => new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    }));
    reliefData.set(href, data);
  }
  return data;
};

/** 把页面上的沙盘舆图拍成一张图（样式内联、动画定格、旗子去掉——旗子改成立体的），用作桌面贴图。 */
async function snapshot(svg: SVGSVGElement): Promise<HTMLCanvasElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const source = [svg, ...svg.querySelectorAll('*')];
  const target = [clone, ...clone.querySelectorAll('*')];
  source.forEach((node, i) => {
    const style = getComputedStyle(node as Element);
    const copy = target[i] as SVGElement;
    copy.setAttribute('style', STYLE_KEYS.map((key) => `${key}:${style.getPropertyValue(key)}`).join(';'));
    copy.style.animation = 'none';
    copy.style.strokeDashoffset = '0';
  });
  clone.querySelectorAll('.bt-units, .bt-wind').forEach((node) => node.remove());
  const relief = clone.querySelector('image');
  if (relief) relief.setAttribute('href', await reliefUri(relief.getAttribute('href') ?? '/data/relief.jpg'));
  clone.setAttribute('width', String(BATTLE_WIDTH * 2));
  clone.setAttribute('height', String(BATTLE_HEIGHT * 2));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
  const image = new Image();
  await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
  const canvas = document.createElement('canvas');
  canvas.width = BATTLE_WIDTH * 2;
  canvas.height = BATTLE_HEIGHT * 2;
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  return canvas;
}

/** 旗面：一块写着统帅名字的小旗（总是朝着镜头）。 */
function banner(text: string, color: string) {
  const canvas = document.createElement('canvas');
  const font = '700 44px "Kaiti SC", STKaiti, KaiTi, serif';
  const context = canvas.getContext('2d')!;
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + 40;
  canvas.height = 72;
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#fbf6e9';
  context.lineWidth = 4;
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.font = font;
  context.fillStyle = '#fdf6e6';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  const height = 0.22;
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  return sprite;
}

export type Battle3D = { update: () => Promise<void>; dispose: () => void };

export function createBattle3D(host: HTMLElement, svg: SVGSVGElement): Battle3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
  camera.position.set(0, 6.2, 6.6);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minDistance = 1.5;
  controls.maxDistance = 14;

  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-4, 8, 3);
  scene.add(sun);

  // 沙盘桌：木框加桌面。
  const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.3, H + 0.5), new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.8 }));
  frame.position.y = -0.16;
  scene.add(frame);
  const tableMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(W, H), tableMaterial);
  table.rotation.x = -Math.PI / 2;
  scene.add(table);
  const pieces = new THREE.Group();
  scene.add(pieces);

  let tokens: Array<{ mesh: THREE.Mesh; points: THREE.Vector3[]; offset: number }> = [];
  const focus = new THREE.Vector3();
  let flight: { from: THREE.Vector3; to: THREE.Vector3; camFrom: THREE.Vector3; camTo: THREE.Vector3; start: number; pan: THREE.Vector3[] } | null = null;

  const resize = () => {
    const { clientWidth, clientHeight } = host;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / Math.max(1, clientHeight);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  let frameId = 0;
  const tick = (now: number) => {
    frameId = requestAnimationFrame(tick);
    if (flight) {
      const t = Math.min(1, (now - flight.start) / 1400);
      const ease = 1 - (1 - t) ** 3;
      controls.target.lerpVectors(flight.from, flight.to, ease);
      camera.position.lerpVectors(flight.camFrom, flight.camTo, ease);
      // 到位以后顺着主要路线慢慢移过去。
      if (t >= 1 && flight.pan.length > 1) {
        const p = Math.min(1, (now - flight.start - 1400) / 5000);
        const at = flight.pan[Math.min(flight.pan.length - 1, Math.floor(p * (flight.pan.length - 1)))];
        controls.target.lerp(at, 0.02);
      }
      if (t >= 1 && (now - flight.start) > 6400) flight = null;
    }
    // 兵棋沿路线来回移动。
    tokens.forEach((token) => {
      const k = reduceMotion() ? 1 : ((now / 2600 + token.offset) % 1);
      const index = k * (token.points.length - 1);
      const a = token.points[Math.floor(index)];
      const b = token.points[Math.min(token.points.length - 1, Math.floor(index) + 1)];
      token.mesh.position.lerpVectors(a, b, index - Math.floor(index));
      token.mesh.position.y = 0.05;
    });
    controls.update();
    renderer.render(scene, camera);
  };
  frameId = requestAnimationFrame(tick);

  async function update() {
    // 等二维舆图的路线动画画完再拍。
    await new Promise((resolve) => setTimeout(resolve, reduceMotion() ? 0 : 1300));
    const canvas = await snapshot(svg);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tableMaterial.map?.dispose();
    tableMaterial.map = texture;
    tableMaterial.needsUpdate = true;

    pieces.clear();
    tokens = [];
    // 旗杆：读二维图上统帅旗的位置和颜色。
    svg.querySelectorAll<SVGGElement>('.bt-unit').forEach((unit) => {
      const dot = unit.querySelector<SVGCircleElement>('.bt-unit-dot');
      const label = unit.querySelector('.bt-unit-label')?.textContent ?? '';
      if (!dot) return;
      const color = dot.getAttribute('fill') ?? '#a8322a';
      const base = toScene(Number(dot.getAttribute('cx')), Number(dot.getAttribute('cy')));
      const stacked = pieces.children.filter((child) => child.userData.base?.distanceTo(base) < 0.05).length;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55 + stacked * 0.28, 8), new THREE.MeshStandardMaterial({ color: 0x3b2a1c }));
      pole.position.copy(base).setY((0.55 + stacked * 0.28) / 2);
      pole.userData.base = base;
      const flag = banner(label, color);
      flag.position.copy(base).setY(0.6 + stacked * 0.28);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 16), new THREE.MeshStandardMaterial({ color }));
      foot.position.copy(base).setY(0.015);
      pieces.add(pole, flag, foot);
    });
    // 兵棋：每条行军路线上一枚，颜色随阵营。
    const pathsBox = new THREE.Box3();
    svg.querySelectorAll<SVGPathElement>('.bt-moves path.bt-move').forEach((path, i) => {
      const length = path.getTotalLength();
      if (length < 10) return;
      const points = Array.from({ length: 40 }, (_, k) => {
        const p = path.getPointAtLength((length * k) / 39);
        return toScene(p.x, p.y);
      });
      points.forEach((point) => pathsBox.expandByPoint(point));
      const color = path.getAttribute('stroke') ?? '#a8322a';
      const token = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 12), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25 }));
      pieces.add(token);
      tokens.push({ mesh: token, points, offset: i * 0.23 });
    });
    pieces.children.forEach((child) => { if (child.userData.base) pathsBox.expandByPoint(child.userData.base); });

    // 镜头：转到这一步的区域，斜着看；然后顺着第一条路线移动。
    if (pathsBox.isEmpty()) pathsBox.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(W, 0, H));
    pathsBox.getCenter(focus);
    const size = Math.max(1.2, pathsBox.getSize(new THREE.Vector3()).length());
    const camTo = focus.clone().add(new THREE.Vector3(-0.35 * size, 0.95 * size + 1, 1.05 * size + 1));
    const pan = tokens[0]?.points ?? [];
    flight = reduceMotion() ? null : { from: controls.target.clone(), to: focus.clone(), camFrom: camera.position.clone(), camTo, start: performance.now(), pan };
    if (!flight) {
      controls.target.copy(focus);
      camera.position.copy(camTo);
    }
  }

  return {
    update,
    dispose() {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      controls.dispose();
      tableMaterial.map?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
