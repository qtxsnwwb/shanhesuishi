import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { buildAxis, type Axis, type AxisSegmentInput } from './axis';
import { resolveCollisions } from './collision';
import type { EventPayload } from './payload';
import {
  CAMERA_FOV, CARD_RING_RADIUS, CATEGORY_ORDER, COLUMN_RADIUS, DEFAULT_DISTANCE, DEFAULT_PITCH, DEFAULT_THETA, FACE_APOTHEM,
  PITCH_MAX, PITCH_MIN, PX_PER_UNIT, SECTOR_SPAN, cameraPosition, cardPosition, columnRange, facing, fittingDistance,
  heightOf, isClickable, nearestFace, pixelsPerUnitAt, sectorIndex, visibleHeightRange, yearAtHeight,
  type Orbit,
} from './space3d';
import { ANNUAL_PIXELS, MAX_STEP, isVisibleAtLevel, labelStepFor, levelForStep } from './zoom';

/**
 * 立体时空柱：柱子是一根七棱柱，七个侧面各放一类事件，碑片贴在所属的那一面上、按年份自上而下排成一列，
 * 拖拽时整根柱子连同碑片一起转，松手后自动转到最近的一面正对镜头。
 *
 * - 柱子、朝代环带、年份刻线、远山由 three.js（WebGL）绘制；碑片仍是 HTML，由 CSS3D 渲染器贴到柱面上。
 *   CSS3D 场景以像素为单位（世界坐标 × 100），正面碑片按 1:1 像素显示，字不发虚。
 * - 与平面版一致的语义缩放：16 档，全景 / 朝代 / 年份三级；同一面上挤不下的收进「+N」，
 *   年份级可以把同年的几件事在同一面上向下展开。
 * - 只在进入立体模式时动态加载，首屏不带 three.js。
 */

export type Scene3DOptions = {
  host: HTMLElement;
  segments: AxisSegmentInput[];
  minSegmentHeight: number;
  timelineEndYear: number;
  /** 当前已加载的全部事件（含同年的次要事件）。 */
  events: () => EventPayload[];
  onOpen: (id: string) => void;
  /** 视野里出现了这些朝代，需要拉取它们的数据。 */
  onNeedEras: (dynasties: string[]) => void;
  /** 切换档位（Ctrl + 滚轮、捏合、点「+N」）：交给页面，保持工具栏同步。 */
  onZoom: (direction: 1 | -1) => void;
  reducedMotion: () => boolean;
};

export type Scene3DHandle = {
  enter: (year: number, step: number) => void;
  exit: () => { year: number; step: number };
  setStep: (step: number) => void;
  goTo: (year: number, categories?: readonly string[]) => void;
  setFilter: (categories: ReadonlySet<string>) => void;
  refresh: () => void;
  centerYear: () => number;
};

const PAPER = 0xf3ead6;
const BRONZE_A = 0x6b5838;
const BRONZE_B = 0x5a4a2f;
const GOLD = 0xd6b46e;
const CINNABAR = 0xa8322a;
/** 同一面上相邻碑片至少相隔的高度（像素，即碑片高度加留白）；同年展开时每件占一格。 */
const CARD_SLOT_HEIGHT = 84;
const MAX_TICKS = 48;
const TWEEN_MS = 520;
const INTRO_MS = 2600;
const YEAR_LABEL_WIDTH = 84;
/** 七棱柱的棱角起点：让第 0 面的中线正对 +z（默认镜头方向）。 */
const PRISM_THETA_START = -SECTOR_SPAN / 2;

const formatYear = (year: number) => (year < 0 ? `公元前${Math.abs(year)}年` : `公元${year}年`);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** 一圈水墨远山：几层山脊由整数频率的正弦叠成，贴图左右首尾相接；越远越淡，山脚化进雾里。 */
function mountainTexture() {
  const width = 2048;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const layers = [
    { base: 250, amplitude: 70, alpha: 0.16, harmonics: [[3, 1, 0.3], [7, 0.45, 1.7], [13, 0.2, 4.1], [29, 0.08, 2.2]] },
    { base: 300, amplitude: 62, alpha: 0.24, harmonics: [[4, 1, 2.1], [9, 0.5, 0.4], [17, 0.18, 5.3], [37, 0.07, 1.1]] },
    { base: 352, amplitude: 50, alpha: 0.34, harmonics: [[5, 1, 4.4], [11, 0.42, 2.9], [23, 0.16, 0.7], [41, 0.06, 3.6]] },
  ];
  layers.forEach((layer) => {
    const ridge = (x: number) => layer.harmonics.reduce((sum, [frequency, weight, phase]) => sum + weight * Math.sin((x / width) * Math.PI * 2 * frequency + phase), 0);
    const gradient = context.createLinearGradient(0, layer.base - layer.amplitude * 1.6, 0, height);
    gradient.addColorStop(0, `rgba(58, 52, 44, ${layer.alpha})`);
    gradient.addColorStop(0.55, `rgba(80, 72, 60, ${layer.alpha * 0.55})`);
    gradient.addColorStop(1, 'rgba(243, 234, 214, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 4) context.lineTo(x, layer.base - ridge(x) * layer.amplitude);
    context.lineTo(width, height);
    context.closePath();
    context.fill();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

type Plaque = {
  event: EventPayload;
  object: CSS3DObject;
  card: HTMLButtonElement;
  badge: HTMLButtonElement | null;
  toggle: HTMLButtonElement | null;
};

export function createScene3D(options: Scene3DOptions): Scene3DHandle {
  const { host } = options;

  /* ---------- 渲染器与图层 ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(PAPER, 1);
  renderer.domElement.className = 'scene-3d-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const cssRenderer = new CSS3DRenderer();
  cssRenderer.domElement.className = 'scene-3d-plaques';
  cssRenderer.domElement.setAttribute('role', 'list');
  cssRenderer.domElement.setAttribute('aria-label', '立体时空柱上的事件');

  const overlay = document.createElement('div');
  overlay.className = 'scene-3d-overlay';
  const labelLayer = document.createElement('div');
  labelLayer.className = 'scene-3d-labels';
  labelLayer.setAttribute('aria-hidden', 'true');
  const yearBadge = document.createElement('p');
  yearBadge.className = 'scene-3d-year';
  const live = document.createElement('p');
  live.className = 'scene-3d-live';
  live.setAttribute('aria-live', 'polite');
  const hint = document.createElement('p');
  hint.className = 'scene-3d-hint';
  hint.textContent = '拖拽转动柱子 · 滚轮穿越 · Ctrl + 滚轮缩放 · 双击回正';
  overlay.append(labelLayer, yearBadge, live, hint);
  host.append(renderer.domElement, cssRenderer.domElement, overlay);

  /* ---------- WebGL 场景：七棱柱与远山 ---------- */
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(PAPER, DEFAULT_DISTANCE + 2, DEFAULT_DISTANCE + 22);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 400);
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0xfff4dc, 0x7a6448, 1.15));
  const keyLight = new THREE.DirectionalLight(0xffe2b0, 1.5);
  keyLight.position.set(-3, 4, 2);
  camera.add(keyLight); // 光从左上方随镜头打来，棱柱各面明暗不同，看得出转动

  // 远山跟着镜头转，始终停在画面背后：看起来是柱子在转，而不是人绕着柱子走。
  const mountains = (() => {
    const map = mountainTexture();
    if (!map) return null;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(150, 150, 90, 96, 1, true),
      new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    mesh.renderOrder = -1;
    scene.add(mesh);
    return mesh;
  })();

  const column = new THREE.Group();
  scene.add(column);
  const prismBand = (radius: number, height: number) => new THREE.CylinderGeometry(radius, radius, height, 7, 1, true, PRISM_THETA_START);
  const tickGeometry = prismBand(COLUMN_RADIUS * 1.003, 0.012);
  const tickMaterial = new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide });
  const majorTickMaterial = new THREE.MeshBasicMaterial({ color: CINNABAR, side: THREE.DoubleSide });
  const ticks = Array.from({ length: MAX_TICKS }, () => {
    const mesh = new THREE.Mesh(tickGeometry, tickMaterial);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const tickLabels = Array.from({ length: MAX_TICKS }, () => {
    const label = document.createElement('span');
    label.className = 'year-label-3d';
    label.hidden = true;
    labelLayer.append(label);
    return label;
  });

  /* ---------- CSS3D 场景：贴在面上的碑片与面名（像素单位） ---------- */
  const cssScene = new THREE.Scene();
  const cssCamera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 10, 40000);
  const toPx = (value: number) => value * PX_PER_UNIT;
  /** 每一面顶部的类型名，跟着视野上沿走，转动时随面一起转。 */
  const faceTitles = CATEGORY_ORDER.map((category, index) => {
    const element = document.createElement('div');
    element.className = 'face-title-3d';
    element.textContent = category;
    element.setAttribute('aria-hidden', 'true');
    const object = new CSS3DObject(element);
    object.rotation.y = index * SECTOR_SPAN;
    cssScene.add(object);
    return object;
  });

  /* ---------- 状态 ---------- */
  const orbit: Orbit = { theta: DEFAULT_THETA, pitch: DEFAULT_PITCH, distance: DEFAULT_DISTANCE, height: 0 };
  let step = 0;
  const expandedYears = new Set<number>();
  let axis: Axis = buildAxisFor(0);
  let active = false;
  let introPlayed = false;
  let filter: ReadonlySet<string> = new Set();
  /** 当前要显示的碑片：年份主事件，以及展开年份里的同年事件。 */
  let shownIds = new Set<string>();
  let lastLayoutHeight = Number.NaN;
  let layoutDirty = true;
  let frame = 0;
  let spin = 0; // 拖拽松手时的转速（弧度 / 毫秒），用来决定对正到哪一面
  let tween: { from: Orbit; to: Orbit; startedAt: number; duration: number; ease: (t: number) => number; done?: () => void } | null = null;
  let lastCenterYear = Number.NaN;
  let announcedFace = '';
  const dynastyMeshes: THREE.Mesh[] = [];
  const dynastyLabels = new Map<string, HTMLElement>();
  const plaques = new Map<string, Plaque>();
  const eventById = new Map<string, EventPayload>();
  const project = new THREE.Vector3();

  /** 某一年有几件事（取那一年主事件上记的件数）。 */
  const countOf = (year: number) => options.events().find((event) => event.year === year && event.order === 1)?.count ?? 1;

  function buildAxisFor(target: number) {
    // 年份级展开同年事件时，展开的那一年之后插入额外高度，后面的年份整体下移，和平面版一致。
    const expansions = new Map<number, number>();
    if (levelForStep(target) === 'year') {
      expandedYears.forEach((year) => expansions.set(year, (countOf(year) - 1) * CARD_SLOT_HEIGHT));
    }
    return buildAxis({
      segments: options.segments,
      annualPixels: ANNUAL_PIXELS[target],
      minSegmentHeight: options.minSegmentHeight,
      baseTop: 0,
      expansions,
    });
  }

  /* 只写真正变了的属性：重复写 hidden、tabIndex、data-* 或文字也会让浏览器重算样式。 */
  const written = new WeakMap<HTMLElement, Record<string, string>>();
  const put = (element: HTMLElement, key: string, value: string, apply: () => void) => {
    const record = written.get(element) ?? {};
    if (record[key] === value) return;
    record[key] = value;
    written.set(element, record);
    apply();
  };
  const show = (element: HTMLElement, visible: boolean) => put(element, 'hidden', String(!visible), () => { element.hidden = !visible; });
  const place = (element: HTMLElement, transform: string) => put(element, 'transform', transform, () => { element.style.transform = transform; });

  /** 每个朝代一段青铜棱柱，段与段之间一道金环；换档、展开同年事件时按新比例重建。 */
  const rebuildColumn = () => {
    dynastyMeshes.length = 0;
    column.children.forEach((child) => {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      (mesh.material as THREE.Material | undefined)?.dispose();
    });
    column.clear();
    dynastyLabels.forEach((label) => written.delete(label));
    axis.segments.forEach((segment, index) => {
      const height = (segment.bottom - segment.top) / PX_PER_UNIT;
      const body = new THREE.Mesh(
        prismBand(COLUMN_RADIUS, height),
        new THREE.MeshStandardMaterial({ color: index % 2 ? BRONZE_B : BRONZE_A, metalness: 0.5, roughness: 0.5, flatShading: true }),
      );
      body.position.y = -(segment.top + segment.bottom) / 2 / PX_PER_UNIT;
      column.add(body);
      dynastyMeshes.push(body);
      const ring = new THREE.Mesh(
        prismBand(COLUMN_RADIUS * 1.01, 0.04),
        new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }),
      );
      ring.position.y = -segment.top / PX_PER_UNIT;
      column.add(ring);
      if (!dynastyLabels.has(segment.name)) {
        const label = document.createElement('span');
        label.className = 'dynasty-label-3d';
        label.textContent = segment.name;
        label.hidden = true;
        labelLayer.append(label);
        dynastyLabels.set(segment.name, label);
      }
    });
    const range = columnRange(axis);
    const cap = (y: number) => {
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(COLUMN_RADIUS, 7, PRISM_THETA_START),
        new THREE.MeshStandardMaterial({ color: BRONZE_B, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = y;
      column.add(disc);
    };
    cap(range.top);
    cap(range.bottom);
  };

  const clampHeight = (height: number) => {
    const range = columnRange(axis);
    return Math.min(range.top, Math.max(range.bottom, height));
  };

  /** 换档或展开后柱子伸缩：重建坐标轴和柱身，并让 year 停在视野中原来的位置。 */
  const rebuildAround = (year: number) => {
    axis = buildAxisFor(step);
    rebuildColumn();
    orbit.height = clampHeight(heightOf(axis, year));
    layoutDirty = true;
  };

  /* ---------- 碑片：贴在所属类型那一面上 ---------- */
  const plaqueFor = (event: EventPayload) => {
    let plaque = plaques.get(event.id);
    if (plaque) return plaque;
    const wrap = document.createElement('div');
    wrap.className = 'plaque-3d-wrap';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'plaque-3d event-plaque';
    card.dataset.eventId = event.id;
    card.dataset.importance = String(event.importance);
    card.dataset.primary = String(event.order === 1);
    card.setAttribute('role', 'listitem');
    card.setAttribute('aria-label', `${event.dateLabel}，${event.title}，${event.categories.join('、')}`);
    const meta = document.createElement('small');
    meta.textContent = `${event.dateLabel} · ${event.categories.join('、')}`;
    card.append(meta, event.title);
    card.addEventListener('click', () => openCard(event.id));
    wrap.append(card);
    let badge: HTMLButtonElement | null = null;
    let toggle: HTMLButtonElement | null = null;
    if (event.order === 1) {
      badge = document.createElement('button');
      badge.type = 'button';
      badge.className = 'fold-badge-3d';
      badge.hidden = true;
      badge.addEventListener('click', () => revealFolded(event.id));
      wrap.append(badge);
      if (event.count > 1) {
        toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'year-toggle-3d';
        toggle.setAttribute('data-year-toggle-3d', String(event.year));
        toggle.hidden = true;
        toggle.addEventListener('click', () => toggleYear(event.year));
        wrap.append(toggle);
      }
    }
    const object = new CSS3DObject(wrap);
    object.visible = false;
    cssScene.add(object);
    plaque = { event, object, card, badge, toggle };
    plaques.set(event.id, plaque);
    return plaque;
  };
  /** 把碑片钉到第 face 面、高度 height（世界单位）处。 */
  const pin = (plaque: Plaque, face: number, height: number) => {
    const angle = face * SECTOR_SPAN;
    const position = cardPosition(angle, height);
    plaque.object.position.set(toPx(position.x), toPx(position.y), toPx(position.z));
    plaque.object.rotation.y = angle; // 面朝外，随柱子一起转
  };
  /** 被收进「+N」的事件：留下的主事件 id → 收进去的主事件 id。 */
  let foldedInto = new Map<string, string[]>();

  /**
   * 挑出当前档位、视野内要显示的碑片：每一面单独避让，同一面上年份太近的收进留下那张的「+N」；
   * 展开的年份优先，并占住它全部同年事件的高度。只在换档、上下移动较多或数据变化时重算。
   */
  const layoutCards = () => {
    const level = levelForStep(step);
    const yearLevel = level === 'year';
    const range = visibleHeightRange(orbit, 1.6);
    const all = options.events();
    all.forEach((event) => eventById.set(event.id, event));
    const candidates = all.filter((event) => {
      if (event.order !== 1 || !isVisibleAtLevel(event.importance, level)) return false;
      if (filter.size > 0 && !event.categories.some((category) => filter.has(category))) return false;
      const height = heightOf(axis, event.year);
      return height >= range.from && height <= range.to;
    });
    const byFace = new Map<number, EventPayload[]>();
    candidates.forEach((event) => {
      const face = sectorIndex(event.categories);
      byFace.set(face, [...(byFace.get(face) ?? []), event]);
    });
    const shown = new Set<string>();
    const folded = new Map<string, string[]>();
    byFace.forEach((list, face) => {
      const { kept } = resolveCollisions(list.map((event) => {
        const expanded = yearLevel && expandedYears.has(event.year);
        const span = expanded ? event.count : 1;
        return {
          id: event.id,
          center: axis.yOf(event.year) + ((span - 1) * CARD_SLOT_HEIGHT) / 2,
          height: span * CARD_SLOT_HEIGHT,
          importance: expanded ? 0 : event.importance,
          year: event.year,
          order: 1,
        };
      }));
      kept.forEach((foldedIds, id) => {
        const event = eventById.get(id);
        if (!event) return;
        shown.add(id);
        folded.set(id, foldedIds.map(String));
        const plaque = plaqueFor(event);
        pin(plaque, face, heightOf(axis, event.year));
        // 展开的年份：同年其余事件依次排在它下面，同一面上，各占一格。
        if (yearLevel && expandedYears.has(event.year)) {
          all.filter((item) => item.year === event.year && item.order > 1).forEach((sibling) => {
            const siblingPlaque = plaqueFor(sibling);
            pin(siblingPlaque, face, heightOf(axis, event.year) - ((sibling.order - 1) * CARD_SLOT_HEIGHT) / PX_PER_UNIT);
            shown.add(sibling.id);
          });
        }
      });
    });
    shownIds = shown;
    foldedInto = folded;
    plaques.forEach((plaque, id) => {
      if (!shown.has(id)) plaque.object.visible = false;
      // 「+N」与同年展开按钮
      const { badge, toggle } = plaque;
      if (badge) {
        const foldedIds = folded.get(id) ?? [];
        const text = `+${foldedIds.length}`;
        show(badge, foldedIds.length > 0);
        put(badge, 'text', text, () => {
          badge.textContent = text;
          const titles = foldedIds.map((foldedId) => eventById.get(foldedId)?.title ?? '').filter(Boolean).join('、');
          badge.setAttribute('aria-label', `附近还有 ${foldedIds.length} 件事件：${titles}。放大查看`);
        });
      }
      if (toggle) {
        const expanded = expandedYears.has(plaque.event.year);
        show(toggle, yearLevel);
        put(toggle, 'expanded', String(expanded), () => {
          toggle.textContent = expanded ? '收起同年 −' : `同年 ${plaque.event.count} 件 +`;
          toggle.setAttribute('aria-expanded', String(expanded));
          toggle.setAttribute('aria-label', `${expanded ? '收起' : '展开'}${plaque.event.dateLabel}同年事件`);
        });
      }
    });
    lastLayoutHeight = orbit.height;
    layoutDirty = false;

    // 视野上下各放宽一些，提前拉取即将进入视野的朝代数据。
    const need = visibleHeightRange(orbit, 2.2);
    options.onNeedEras(axis.segments
      .filter((segment) => -segment.bottom / PX_PER_UNIT <= need.to && -segment.top / PX_PER_UNIT >= need.from)
      .map((segment) => segment.name));
  };

  /** 点「+N」：以这张碑片为锚，逐档放大到它和收进去的事件都分开为止。 */
  const revealFolded = (id: string) => {
    const anchor = eventById.get(id);
    if (!anchor) return;
    const cluster = [id, ...(foldedInto.get(id) ?? [])];
    for (let guard = 0; guard < MAX_STEP && step < MAX_STEP && cluster.some((item) => !shownIds.has(item)); guard += 1) {
      options.onZoom(1); // 页面切档后回调 setStep，柱子按新比例重建
      orbit.height = clampHeight(heightOf(axis, anchor.year));
      layoutCards();
    }
    tween = null;
    requestRender();
  };

  /** 年份级：展开 / 收起某一年的同年事件。 */
  const toggleYear = (year: number) => {
    if (levelForStep(step) !== 'year') return;
    if (expandedYears.has(year)) expandedYears.delete(year);
    else expandedYears.add(year);
    // 以被点的这一年为锚：它在屏幕上不动，同年事件在它下面展开、后面的年份往下让。
    const offset = orbit.height - heightOf(axis, year);
    axis = buildAxisFor(step);
    rebuildColumn();
    orbit.height = clampHeight(heightOf(axis, year) + offset);
    layoutDirty = true;
    requestRender();
  };

  const toScreen = (x: number, y: number, z: number, width: number, height: number) => {
    project.set(x, y, z).project(camera);
    return { x: ((project.x + 1) / 2) * width, y: ((1 - project.y) / 2) * height };
  };

  /** 每一帧：碑片的明暗与可点状态、每一面的类型名、两侧的年份刻度与朝代名。 */
  const updateOverlay = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    const range = visibleHeightRange(orbit, 1);

    // 每一面的类型名停在视野上沿附近：按柱面所在平面（比柱心离镜头近）算可见高度，名字才不会跑出屏幕。
    const faceDistance = Math.max(Math.hypot(camera.position.x, camera.position.z) - FACE_APOTHEM, 0.1);
    const faceHalf = faceDistance * Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
    const titleY = toPx(Math.min(orbit.height + faceHalf - 0.75, columnRange(axis).top - 0.3));

    // 碑片随所在那一面的朝向变化：正面全亮可点，侧面稍暗，转到背面的由 backface-visibility 自然隐去。
    shownIds.forEach((id) => {
      const plaque = plaques.get(id);
      if (!plaque) return;
      // 进入面顶类型名那一条的碑片先隐去，免得被名字压住；往下滚就会重新出现。
      plaque.object.visible = plaque.object.position.y < titleY - toPx(0.62);
      const face = facing(plaque.object.rotation.y, orbit.theta);
      const tone = face > 0.9 ? 'front' : face > 0.1 ? 'side' : 'back';
      put(plaque.card, 'tone', tone, () => {
        plaque.card.dataset.tone = tone;
        const tabIndex = String(isClickable(face) ? 0 : -1);
        [plaque.card, plaque.badge, plaque.toggle].forEach((button) => button?.setAttribute('tabindex', tabIndex));
      });
    });

    faceTitles.forEach((object, index) => {
      const angle = index * SECTOR_SPAN;
      const position = cardPosition(angle, 0, CARD_RING_RADIUS + 0.01);
      object.position.set(toPx(position.x), titleY, toPx(position.z));
      const element = object.element as HTMLElement;
      const front = facing(angle, orbit.theta) > 0.9;
      put(element, 'front', String(front), () => { element.dataset.front = String(front); });
    });
    const settled = nearestFace(orbit.theta);
    const frontName = CATEGORY_ORDER[settled.index];
    if (host.dataset.frontFace !== frontName) host.dataset.frontFace = frontName;
    // 转定以后再报一次正面的类型，读屏用户也知道现在看的是哪一类。
    if (!drag && !tween && announcedFace !== frontName && Math.abs(orbit.theta - settled.theta) < 0.01) {
      announcedFace = frontName;
      live.textContent = `正面：${frontName}`;
    }

    // 柱子在屏幕上的左右轮廓：年份字在左，朝代名在右。
    const ppu = pixelsPerUnitAt(faceDistance, height);
    const columnX = width / 2;
    const columnHalf = COLUMN_RADIUS * ppu;
    const center = orbit.height;
    axis.segments.forEach((segment, index) => {
      const label = dynastyLabels.get(segment.name);
      if (!label) return;
      const top = -segment.top / PX_PER_UNIT;
      const bottom = -segment.bottom / PX_PER_UNIT;
      if (bottom > range.to || top < range.from) {
        show(label, false);
        return;
      }
      // 朝代段比一屏还高时，把名字夹在视野之内，滚动时一直看得到。
      const y = Math.min(Math.min(top, range.to) - 0.4, Math.max(Math.max(bottom, range.from) + 0.4, (top + bottom) / 2));
      const screen = toScreen(0, y, 0, width, height);
      const current = center <= top && center >= bottom;
      show(label, true);
      put(label, 'current', String(current), () => {
        label.dataset.current = String(current);
        const material = dynastyMeshes[index]?.material as THREE.MeshStandardMaterial | undefined;
        material?.emissive.setHex(current ? 0x4a120d : 0x000000);
      });
      place(label, `translate(${Math.round(columnX + columnHalf + 14)}px, ${Math.round(screen.y)}px) translateY(-50%)`);
    });

    // 年份刻度：按屏幕上每年的像素挑刻度间隔，只画视野内的几十道。
    const centerSegment = axis.segmentOf(yearAtHeight(axis, center));
    const yearPixels = (centerSegment.pixelsPerYear / PX_PER_UNIT) * ppu;
    const labelStep = labelStepFor(yearPixels, 44);
    const firstYear = yearAtHeight(axis, range.to);
    const lastYear = yearAtHeight(axis, range.from);
    let used = 0;
    for (let year = Math.ceil(firstYear / labelStep) * labelStep; year <= lastYear && used < MAX_TICKS; year += labelStep) {
      if (year === 0 || year > options.timelineEndYear) continue;
      const y = heightOf(axis, year);
      const tick = ticks[used];
      tick.visible = true;
      tick.position.y = y;
      tick.material = year % (labelStep * 5) === 0 ? majorTickMaterial : tickMaterial;
      const screen = toScreen(0, y, 0, width, height);
      const label = tickLabels[used];
      show(label, true);
      const text = formatYear(year);
      put(label, 'text', text, () => { label.textContent = text; });
      place(label, `translate(${Math.round(columnX - columnHalf - YEAR_LABEL_WIDTH - 12)}px, ${Math.round(screen.y - 8)}px)`);
      used += 1;
    }
    for (let index = used; index < MAX_TICKS; index += 1) {
      ticks[index].visible = false;
      show(tickLabels[index], false);
    }

    const year = yearAtHeight(axis, center);
    if (year !== lastCenterYear) {
      lastCenterYear = year;
      yearBadge.textContent = `${centerSegment.name} · ${formatYear(year)}`;
    }
  };

  /* ---------- 渲染循环：只在有变化时画 ---------- */
  const render = (now: number) => {
    frame = 0;
    if (!active) return;
    let moving = false;
    if (tween) {
      const t = Math.min((now - tween.startedAt) / tween.duration, 1);
      const k = tween.ease(t);
      orbit.theta = tween.from.theta + (tween.to.theta - tween.from.theta) * k;
      orbit.pitch = tween.from.pitch + (tween.to.pitch - tween.from.pitch) * k;
      orbit.height = tween.from.height + (tween.to.height - tween.from.height) * k;
      if (t >= 1) {
        const done = tween.done;
        tween = null;
        done?.();
      } else moving = true;
    }
    const position = cameraPosition(orbit);
    camera.position.set(position.x, position.y, position.z);
    camera.lookAt(0, orbit.height, 0);
    camera.updateMatrixWorld();
    if (mountains) {
      mountains.position.y = position.y + 8;
      mountains.rotation.y = orbit.theta;
    }
    // CSS3D 镜头与 WebGL 镜头同位，坐标放大 100 倍（像素单位）：透视投影对等比缩放不变，碑片与柱面严丝合缝。
    cssCamera.position.set(toPx(position.x), toPx(position.y), toPx(position.z));
    cssCamera.lookAt(0, toPx(orbit.height), 0);
    cssCamera.updateMatrixWorld();
    const half = visibleHeightRange(orbit, 1).to - orbit.height;
    if (layoutDirty || Math.abs(orbit.height - lastLayoutHeight) > half * 0.35) layoutCards();
    updateOverlay();
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, cssCamera);
    if (moving) requestRender();
  };
  const requestRender = () => {
    if (!frame && active) frame = requestAnimationFrame(render);
  };

  const animateTo = (target: Partial<Orbit>, done?: () => void, duration = TWEEN_MS, ease = easeOut) => {
    spin = 0;
    // 正在转向某一面时又来了新目标（比如只改高度）：沿用原来要转到的那一面，不让柱子停在两面之间。
    const base = tween ? { ...orbit, theta: tween.to.theta, pitch: tween.to.pitch } : orbit;
    const to: Orbit = { ...base, ...target };
    to.height = clampHeight(to.height);
    if (options.reducedMotion()) {
      Object.assign(orbit, to);
      tween = null;
      requestRender();
      done?.();
      return;
    }
    tween = { from: { ...orbit }, to, startedAt: performance.now(), duration, ease, done };
    requestRender();
  };
  /** 让第 index 面正对镜头时的角度（走近路）。 */
  const faceTheta = (index: number) => {
    const base = Math.round(orbit.theta / (Math.PI * 2)) * Math.PI * 2;
    const candidates = [-1, 0, 1].map((turn) => base + turn * Math.PI * 2 + index * SECTOR_SPAN);
    return candidates.reduce((best, value) => (Math.abs(value - orbit.theta) < Math.abs(best - orbit.theta) ? value : best));
  };
  const faceOf = (plaque: Plaque) => Math.round(plaque.object.rotation.y / SECTOR_SPAN);

  const openCard = (id: string) => {
    const plaque = plaques.get(id);
    if (!plaque) return;
    animateTo({ theta: faceTheta(faceOf(plaque)), height: plaque.object.position.y / PX_PER_UNIT }, () => options.onOpen(id));
  };

  /* ---------- 交互：拖拽转动柱子，松手对正最近的一面；触屏双指捏合缩放 ---------- */
  let drag: { x: number; y: number; at: number; mode: 'orbit' | 'pitch' | 'travel' | null; pointer: string } | null = null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinchBase = 0;
  let pinched = false; // 这次触摸里是否捏合过：手指全部抬起后对正一下
  const pinchDistance = () => {
    const [a, b] = [...touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  host.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('.plaque-3d-wrap')) return;
    tween = null;
    spin = 0;
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touches.size === 2) {
        // 第二根手指落下：转入捏合缩放，取消单指拖拽。
        drag = null;
        host.classList.remove('is-dragging');
        pinchBase = pinchDistance();
        pinched = true;
        host.setPointerCapture(event.pointerId);
        return;
      }
    }
    drag = { x: event.clientX, y: event.clientY, at: event.timeStamp, mode: null, pointer: event.pointerType };
    host.setPointerCapture(event.pointerId);
    host.classList.add('is-dragging');
  });
  host.addEventListener('pointermove', (event) => {
    if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2 && pinchBase > 0) {
      const ratio = pinchDistance() / pinchBase;
      if (ratio > 1.18 || ratio < 0.85) {
        options.onZoom(ratio > 1 ? 1 : -1);
        pinchBase = pinchDistance();
      }
      return;
    }
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.mode) {
      if (Math.hypot(dx, dy) < 3) return;
      // 右键或 Shift 拖拽调俯仰；触屏上下滑穿越时间，左右滑转动柱子。
      drag.mode = event.buttons === 2 || event.shiftKey ? 'pitch'
        : drag.pointer === 'touch' && Math.abs(dy) > Math.abs(dx) ? 'travel' : 'orbit';
    }
    const dt = Math.max(event.timeStamp - drag.at, 1);
    if (drag.mode === 'orbit') {
      // 向右拖，柱子向右转（等价于镜头向左绕行）。
      const delta = -dx * 0.0075;
      orbit.theta += delta;
      spin = delta / dt;
    } else if (drag.mode === 'pitch') {
      orbit.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, orbit.pitch + dy * 0.004));
    } else {
      orbit.height = clampHeight(orbit.height + dy / pixelsPerUnitAt(orbit.distance - FACE_APOTHEM, host.clientHeight));
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.at = event.timeStamp;
    requestRender();
  });
  const endDrag = (event: PointerEvent) => {
    touches.delete(event.pointerId);
    if (touches.size < 2) pinchBase = 0;
    if (!drag) {
      // 捏合结束、手指全部抬起后，柱子可能停在两面之间，对正一下。
      if (pinched && touches.size === 0) {
        pinched = false;
        animateTo({ theta: nearestFace(orbit.theta).theta });
      }
      return;
    }
    const wasOrbit = drag.mode === 'orbit';
    const recent = event.timeStamp - drag.at < 80;
    drag = null;
    host.classList.remove('is-dragging');
    if (wasOrbit) {
      // 甩得快就多转一面：按松手时的转速预估落点，再对正到最近的一面。
      const projected = orbit.theta + (recent && !options.reducedMotion() ? spin * 220 : 0);
      animateTo({ theta: nearestFace(projected).theta });
    } else requestRender();
  };
  host.addEventListener('pointerup', endDrag);
  host.addEventListener('pointercancel', endDrag);
  host.addEventListener('contextmenu', (event) => event.preventDefault());
  host.addEventListener('dblclick', (event) => {
    if ((event.target as HTMLElement).closest('.plaque-3d-wrap')) return;
    animateTo({ theta: faceTheta(0), pitch: DEFAULT_PITCH });
  });

  let wheelBudget = 0;
  let lastZoomAt = 0;
  host.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey) {
      wheelBudget += event.deltaY;
      if (Math.abs(wheelBudget) < 40 || event.timeStamp - lastZoomAt < 90) return;
      options.onZoom(wheelBudget < 0 ? 1 : -1);
      wheelBudget = 0;
      lastZoomAt = event.timeStamp;
      return;
    }
    const pixels = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY;
    const delta = -pixels / pixelsPerUnitAt(orbit.distance - FACE_APOTHEM, host.clientHeight);
    if (tween) {
      // 转动中滚轮：只上下移动，不打断转向。
      tween.from.height = clampHeight(tween.from.height + delta);
      tween.to.height = clampHeight(tween.to.height + delta);
    }
    orbit.height = clampHeight(orbit.height + delta);
    requestRender();
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (!active || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) return;
    const half = visibleHeightRange(orbit, 1).to - orbit.height;
    const current = nearestFace(orbit.theta).theta;
    const moves: Record<string, Partial<Orbit>> = {
      ArrowLeft: { theta: current - SECTOR_SPAN },
      ArrowRight: { theta: current + SECTOR_SPAN },
      ArrowUp: { height: orbit.height + half * 0.5 },
      ArrowDown: { height: orbit.height - half * 0.5 },
      r: { theta: faceTheta(0), pitch: DEFAULT_PITCH },
      R: { theta: faceTheta(0), pitch: DEFAULT_PITCH },
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    animateTo(move);
  });

  // 键盘 Tab 到侧面的碑片时，把它那一面转到正面。
  cssRenderer.domElement.addEventListener('focusin', (event) => {
    const wrap = (event.target as HTMLElement).closest('.plaque-3d-wrap');
    const id = wrap?.querySelector<HTMLElement>('.plaque-3d')?.dataset.eventId;
    const plaque = id ? plaques.get(id) : undefined;
    if (plaque) animateTo({ theta: faceTheta(faceOf(plaque)) });
  });

  const resize = () => {
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    cssRenderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    cssCamera.aspect = width / height;
    cssCamera.updateProjectionMatrix();
    orbit.distance = fittingDistance(camera.aspect, height);
    const fog = scene.fog as THREE.Fog;
    fog.near = orbit.distance + 2;
    fog.far = orbit.distance + 22;
    layoutDirty = true;
    requestRender();
  };
  new ResizeObserver(resize).observe(host);

  rebuildColumn();

  return {
    enter(year, nextStep) {
      active = true;
      host.hidden = false;
      step = nextStep;
      rebuildAround(year);
      resize();
      // 第一次进入：柱子缓缓转过半圈，停在政治面；任何操作都会打断，减少动效时直接到位。
      if (!introPlayed) {
        introPlayed = true;
        const target = faceTheta(0);
        if (!options.reducedMotion()) {
          orbit.theta = target - Math.PI;
          animateTo({ theta: target }, undefined, INTRO_MS, easeInOut);
        }
      }
    },
    exit() {
      active = false;
      host.hidden = true;
      cancelAnimationFrame(frame);
      frame = 0;
      tween = null;
      spin = 0;
      return { year: yearAtHeight(axis, orbit.height), step };
    },
    setStep(nextStep) {
      // 换档时保持视野中心的年份不动，柱子按新比例伸缩；离开年份级时收起所有同年展开。
      const year = yearAtHeight(axis, orbit.height);
      step = nextStep;
      if (levelForStep(step) !== 'year') expandedYears.clear();
      if (tween) {
        // 换档会重建柱子、旧的高度不再适用：直接转到原本要转到的那一面，再按新比例定位。
        orbit.theta = tween.to.theta;
        orbit.pitch = tween.to.pitch;
        tween = null;
      }
      rebuildAround(year);
      requestRender();
    },
    goTo(year, categories) {
      const target: Partial<Orbit> = { height: heightOf(axis, year) };
      if (categories) target.theta = faceTheta(sectorIndex(categories));
      layoutDirty = true;
      animateTo(target);
    },
    setFilter(categories) {
      filter = categories;
      layoutDirty = true;
      requestRender();
    },
    refresh() {
      layoutDirty = true;
      requestRender();
    },
    centerYear: () => yearAtHeight(axis, orbit.height),
  };
}
