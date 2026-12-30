import { setupCareer } from './studio/career.js?v=harbour';

// Each study is real HTML with a poster. One off-DOM WebGL context draws the
// visible studies, copied into local 2D surfaces for native clipping & scrolling.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 900px), (pointer: coarse)');
const phone = matchMedia('(max-width: 900px)');
const limited =
  navigator.connection?.saveData || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
const items = new Map();
const visible = new Set();
let renderer,
  camera,
  createModel,
  pending,
  frame,
  previous = 0,
  failed = false;
const clamp = (n) => Math.max(0, Math.min(1, n));
const enabled = () => !motion.matches && !document.hidden && !failed && visible.size;

function stop() {
  cancelAnimationFrame(frame);
  frame = previous = 0;
  if (motion.matches || failed) {
    items.forEach((item) => item.el.classList.remove('live'));
    updateMugControl();
  }
}
function fallback(error) {
  failed = true;
  stop();
  console.warn('Using studio stills', error);
}
async function load() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) {
    failed = true;
    return;
  }
  canvas.addEventListener('webglcontextlost', fallback);
  const [T, models] = await Promise.all([import('./studio/three.min.js'), import('./studio/models.js?v=kinetic')]);
  createModel = models.createModel;
  renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true });
  renderer.setSize(mobile.matches ? 640 : 960, mobile.matches ? 480 : 820, false);
  camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 40);
  camera.position.z = 14;
  wake();
}
function wake() {
  if (!enabled()) {
    stop();
    return;
  }
  if (!renderer) {
    pending ??= load().catch(fallback);
    return;
  }
  if (!frame) frame = requestAnimationFrame(draw);
}
function draw(now) {
  frame = 0;
  if (!enabled()) return stop();
  const dt = previous ? Math.min(0.08, (now - previous) / 1000) : 0.016;
  if (mobile.matches && previous && dt < 0.031) return wake();
  previous = now;
  let again = false;
  const start = performance.now();
  try {
    for (const item of visible) {
      const { el } = item;
      const phoneMug = phone.matches && el.dataset.model === 'mug';
      // On phones the caption is outside the artwork. Match the poster, not the entire tile.
      const r = (phoneMug ? el.querySelector('img') : el).getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      if (!item.model && performance.now() - start > 9) {
        again = true;
        continue;
      }
      if (!item.model) {
        item.model = createModel(el.dataset.model);
        const canvas = document.createElement('canvas');
        el.append(canvas);
        item.ctx = canvas.getContext('2d', { alpha: true });
      }
      const { ctx, model } = item;
      const bounds = r;
      const progress =
        el.dataset.model === 'bean'
          ? clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))
          : clamp((innerHeight - bounds.top) / (innerHeight + bounds.height));
      const target = now < item.touchUntil || item.focus || item.over ? 1 : 0;
      const duration = el.dataset.model === 'mug' ? 2.45 : el.dataset.model === 'trail' ? 0 : 0.86;
      const age = Math.min(duration, item.age + dt);
      const src = renderer.domElement;
      const dpr = Math.min(
        devicePixelRatio,
        mobile.matches ? 1.2 : 1.65,
        src.width / r.width,
        src.height / r.height,
      );
      const w = Math.round(r.width * dpr),
        h = Math.round(r.height * dpr);
      const resized = ctx.canvas.width !== w || ctx.canvas.height !== h;
      // A short, seamless cycle on entry. Keep playing only during interaction.
      const cycle = model.cycle || 0;
      const elapsed = item.elapsed + dt;
      const playing = cycle && (target || elapsed < cycle);
      const state = { progress, age, phoneMug, elapsed: playing ? elapsed % cycle : cycle };
      state.phase = cycle ? Math.PI * (1 - Math.cos(Math.PI * state.elapsed / cycle)) : 0;
      let moving = playing || age < duration || now < item.touchUntil;
      if (el.dataset.model === 'trail') {
        const destination = Number(el.dataset.position);
        const delta = destination - (item.progress ?? destination);
        moving ||= Math.abs(delta) > 0.0004;
        state.progress =
          Math.abs(delta) < 0.0004 ? destination : destination - delta * Math.exp(-14 * dt);
      }
      for (const [key, value] of [
        ['hover', target],
        ['x', target * item.tx],
        ['y', target * item.ty],
      ]) {
        const diff = value - item[key];
        if (Math.abs(diff) > 0.004) moving = true;
        state[key] = Math.abs(diff) < 0.004 ? value : value - diff * Math.exp(-11 * dt);
      }
      if (moving) again = true;
      if (
        !resized &&
        el.classList.contains('live') &&
        Object.keys(state).every((k) => item[k] === state[k])
      )
        continue;
      Object.assign(item, state);
      if (resized) {
        ctx.canvas.width = w;
        ctx.canvas.height = h;
      }
      const unit = Math.min(w / model.width, h / model.height) * (phoneMug ? 0.965 : 1);
      camera.right = w / (2 * unit);
      camera.left = -camera.right;
      camera.top = h / (2 * unit);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setViewport(0, 0, w, h);
      renderer.setScissor(0, 0, w, h);
      renderer.setScissorTest(true);
      if (phoneMug) el.style.setProperty('--pan', `${(-6 * state.x).toFixed(1)}px`);
      model.move(state);
      renderer.render(model.scene, camera);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(src, 0, src.height - h, w, h, 0, 0, w, h);
      if (!el.classList.contains('live')) {
        el.classList.add('live');
        if (phoneMug) updateMugControl();
      }
    }
  } catch (error) {
    return fallback(error);
  }
  if (again) wake();
  else previous = 0;
}

function updateMugControl() {
  const mug = document.querySelector('.brew');
  if (!mug) return;
  const active = phone.matches && mug.classList.contains('live');
  if (active) {
    mug.removeAttribute('aria-hidden');
    mug.setAttribute('role', 'button');
    mug.setAttribute('aria-label', 'Brew a code symbol from the steam');
    mug.tabIndex = 0;
  } else {
    mug.setAttribute('aria-hidden', 'true');
    for (const attr of ['role', 'aria-label', 'tabindex']) mug.removeAttribute(attr);
  }
}

function observe() {
  if (limited || !window.IntersectionObserver || !window.ResizeObserver) return;
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const item = items.get(entry.target);
      if (entry.isIntersecting) visible.add(item);
      else {
        visible.delete(item);
        item.over = false;
        item.elapsed = 0;
        // Release offscreen backing stores. Keep shared geometries and transforms.
        if (item.ctx) {
          item.ctx.canvas.width = 0;
          item.el.classList.remove('live');
        }
      }
    }
    wake();
  });
  const sizes = new ResizeObserver(wake);
  for (const el of document.querySelectorAll('[data-model]')) {
    const item = { el, x: 0, y: 0, tx: 0, ty: 0, hover: 0, age: 0, elapsed: 0, touchUntil: 0 };
    items.set(el, item);
    visibility.observe(el);
    sizes.observe(el);
    const hit =
      el.closest('.proj,.svc,.stat,.cta-side,.features,.tech-stack') ||
      el.closest('#clients .container,#stack .container') ||
      el;
    if (el.dataset.model === 'mug') {
      phone.addEventListener('change', updateMugControl);
      el.addEventListener('keydown', (e) => {
        if (phone.matches && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          el.click();
        }
      });
      el.addEventListener('click', (e) => {
        if (phone.matches && e.detail === 0) {
          item.tx = 0.65;
          item.touchUntil = performance.now() + 1050;
          wake();
        }
      });
    }
    function aim(e) {
      const r = hit.getBoundingClientRect();
      item.tx = 2 * clamp((e.clientX - r.left) / r.width) - 1;
      item.ty = 2 * clamp((e.clientY - r.top) / r.height) - 1;
      if (e.pointerType === 'touch') {
        item.touchUntil = performance.now() + (el.dataset.model === 'mug' && phone.matches ? 1050 : 720);
      } else item.over = true;
      wake();
    }
    hit.addEventListener('pointerdown', aim, { passive: true });
    hit.addEventListener('pointermove', aim, { passive: true });
    hit.addEventListener('pointerleave', () => {
      item.over = false;
      wake();
    });
    hit.addEventListener('focusin', () => {
      item.focus = el.dataset.model !== 'mug';
      wake();
    });
    hit.addEventListener('focusout', () => {
      item.focus = false;
      wake();
    });
  }
  motion.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('scroll', wake, { capture: true, passive: true });
  window.addEventListener('resize', wake);
  window.addEventListener('pageshow', wake);
}
setupCareer(wake);
// Module scripts run after parsing; don't block the hero on unrelated images or fonts.
observe();
