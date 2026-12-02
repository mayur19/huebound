import type { OrbitState } from '../render/camera.js';
import { orbitToCamera, rotateOrbit, zoomOrbit } from '../render/camera.js';
import { createFramebuffer } from '../render/framebuffer.js';
import type { Scene } from '../render/scene.js';
import { renderScene } from '../render/scene.js';
import { createDemoScene, DEMO_ORBIT } from './demo-scene.js';

const ORBIT_SPEED = 0.008;
const ZOOM_STEP = 1.1;

interface ClientState {
  orbit: OrbitState;
  scene: Scene;
  showMannequin: boolean;
  dragging: boolean;
  lastX: number;
  lastY: number;
}

function requireElement<T extends Element>(id: string, ctor: { new (): T }): T {
  const el = document.getElementById(id);
  if (!(el instanceof ctor)) throw new Error(`missing #${id}`);
  return el;
}

function attachInput(canvas: HTMLCanvasElement, st: ClientState): void {
  canvas.addEventListener('pointerdown', (e) => {
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => { st.dragging = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!st.dragging) return;
    st.orbit = rotateOrbit(st.orbit, -(e.clientX - st.lastX) * ORBIT_SPEED, (e.clientY - st.lastY) * ORBIT_SPEED);
    st.lastX = e.clientX;
    st.lastY = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    st.orbit = zoomOrbit(st.orbit, e.deltaY > 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') {
      st.showMannequin = !st.showMannequin;
      st.scene = createDemoScene(st.showMannequin);
    }
  });
}

function start(): void {
  const canvas = requireElement('view', HTMLCanvasElement);
  const status = requireElement('status', HTMLParagraphElement);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  const fb = createFramebuffer(canvas.width, canvas.height);
  const image = new ImageData(canvas.width, canvas.height);
  const st: ClientState = { orbit: DEMO_ORBIT, scene: createDemoScene(true), showMannequin: true, dragging: false, lastX: 0, lastY: 0 };
  attachInput(canvas, st);
  let frames = 0;
  let acc = 0;
  const frame = (): void => {
    const t0 = performance.now();
    const stats = renderScene(fb, st.scene, orbitToCamera(st.orbit));
    image.data.set(fb.color);
    ctx.putImageData(image, 0, 0);
    acc += performance.now() - t0;
    if (++frames === 30) {
      status.textContent = `${(acc / frames).toFixed(1)} ms/frame - ${stats.drawn}/${stats.triangles} triangles drawn`;
      document.body.dataset['frames'] = String(Number(document.body.dataset['frames'] ?? '0') + frames);
      frames = 0;
      acc = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

try {
  start();
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e);
  const el = document.getElementById('status');
  if (el) el.textContent = `renderer failed to start: ${msg}`;
}
