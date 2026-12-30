import * as T from './three.min.js';
import { glaze, makeMug } from './mug.js?v=harbour';

// One set of studio lights baked into small matcaps for the entire collection.
const orange = glaze(['#ffb145', '#ff7219', '#e33c04', '#9c2306', '#fc6715']);
const cocoa = glaze(['#9a5443', '#602e23', '#3c1712', '#260f0c', '#763829']);
const milk = glaze(['#fffefa', '#fff2cd', '#efbd92', '#b66631', '#ffe2af']);
const gold = glaze(['#fffbbb', '#ffce4b', '#f59f0b', '#b05504', '#ffdd7e']);
const teal = glaze(['#c5f5db', '#48bcae', '#127e80', '#104553', '#64bec1']);
const rose = glaze(['#ffe3ce', '#ff8f85', '#ed4552', '#a92040', '#ff8886']);
const materials = { orange, cocoa, milk };
const geometry = new Map();
const pi = Math.PI;
function cached(id, create) {
  if (!geometry.has(id)) geometry.set(id, create());
  return geometry.get(id);
}
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const ctx = shadowCanvas.getContext('2d');
const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
fade.addColorStop(0, '#5920006e');
fade.addColorStop(1, '#59200000');
ctx.fillStyle = fade;
ctx.fillRect(0, 0, 128, 128);
const shade = new T.MeshBasicMaterial({
  map: new T.CanvasTexture(shadowCanvas),
  transparent: true,
  depthWrite: false,
});

// All the casts use the same local coordinate system. Shapes and materials are shared;
// each instance owns only its transforms and a short list of moving parts.
export function createModel(name) {
  const scene = new T.Scene();
  const root = new T.Group();
  scene.add(root);
  let width = 4.1,
    height = 3.65,
    pitch = 0.23,
    yaw = -0.33,
    roll = -0.06;
  const animate = [];
  function add(shape, mat, x, y, z, parent = root) {
    const m = new T.Mesh(shape, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(x, y, z, w, h, d, mat, r = 0.09) {
    const id = `box:${w}:${h}:${d}:${r}`;
    return add(
      cached(id, () => (r ? new T.RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d))),
      mat,
      x,
      y,
      z,
    );
  }
  function ball(x, y, z, r, mat) {
    const b = add(
      cached('ball', () => new T.SphereGeometry(1, 24, 16)),
      mat,
      x,
      y,
      z,
    );
    b.scale.setScalar(r);
    return b;
  }
  function ring(x, y, z, r, t, mat) {
    return add(
      cached(`ring:${r}:${t}`, () => new T.TorusGeometry(r, t, 10, 48)),
      mat,
      x,
      y,
      z,
    );
  }
  function disk(x, y, z, r, h, mat, top = r) {
    return add(
      cached(`disk:${r}:${top}:${h}`, () => new T.CylinderGeometry(top, r, h, 48)),
      mat,
      x,
      y,
      z,
    );
  }
  function line(points, r, mat, smooth = false) {
    const pts = points.map((p) => new T.Vector3(...p));
    if (smooth)
      return add(
        cached(`curve:${points}:${r}`, () => new T.TubeGeometry(new T.CatmullRomCurve3(pts), 64, r, 10)),
        mat,
        0,
        0,
        0,
      );
    pts.forEach((p, i) => {
      ball(p.x, p.y, p.z, r, mat);
      if (!i) return;
      const prev = pts[i - 1],
        mid = p.clone().lerp(prev, 0.5);
      const rod = disk(mid.x, mid.y, mid.z, r, p.distanceTo(prev), mat);
      rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p.clone().sub(prev).normalize());
    });
  }
  function cut(points, z, depth, mat) {
    const shape = new T.Shape(points.map((p) => new T.Vector2(...p)));
    return add(
      cached(
        `cut:${points}:${depth}`,
        () =>
          new T.ExtrudeGeometry(shape, {
            depth,
            bevelSegments: 3,
            bevelSize: 0.055,
            bevelThickness: 0.055,
          }),
      ),
      mat,
      0,
      0,
      z,
    );
  }
  function lift(obj, amount, axis = 'y') {
    const base = obj.position[axis];
    animate.push(({ open }) => (obj.position[axis] = base + amount * open));
    return obj;
  }
  function sparkle(x, y, z, r, mat = gold) {
    const star = add(
      cached('star', () => new T.OctahedronGeometry(1)),
      mat,
      x,
      y,
      z,
    );
    star.scale.set(r, r * 1.5, r);
    animate.push(({ turn }) => (star.rotation.y = turn * 4));
  }
  function stack(x, z, n) {
    for (let i = 0; i < n; i++) {
      const y = -0.94 + i * 0.255;
      lift(disk(x, y, z, 0.62, 0.23, gold), i * 0.04);
      lift(ring(x, y + 0.11, z, 0.54, 0.05, orange), i * 0.04).rotation.x = pi / 2;
    }
  }
  function screen(w, h) {
    box(0, 0, 0, w, h, 0.42, cocoa, 0.21);
    box(0, 0, 0.2, w - 0.19, h - 0.2, 0.08, milk);
    box(-w * 0.19, h * 0.17, 0.27, w * 0.37, h * 0.29, 0.09, orange);
    ball(w * 0.2, h * 0.16, 0.28, h * 0.125, teal).scale.z = 0.1;
    for (let i = 0; i < 3; i++)
      lift(
        box(
          -0.06,
          -h * (0.07 + 0.105 * i),
          0.28,
          w * (0.66 - i * 0.09),
          0.085,
          0.07,
          i === 0 ? cocoa : gold,
        ),
        0.15 * i,
        'z',
      );
  }
  function tower(x, y, z, w, h, mat) {
    box(x, y + h / 2, z, w, h, w * 0.82, mat);
    for (let j = 0.28; j < h - 0.1; j += 0.38)
      box(x, y + j, z + w * 0.41, w * 0.68, 0.115, 0.045, mat === cocoa ? gold : cocoa, 0.015);
  }
  switch (name) {
    case 'mug': {
      const brew = makeMug(scene, materials);
      // Place the loose pieces in screen space, independent of the mug's tilt.
      for (const side of [-1, 1]) {
        const key = new T.Group();
        const bean = new T.Group();
        root.add(key, bean);
        key.add(box(0, 0, 0, 0.62, 0.57, 0.24, side < 0 ? teal : orange, 0.1));
        key.add(box(0, 0.015, 0.115, 0.53, 0.48, 0.09, milk, 0.07));
        if (side < 0) {
          for (const s of [-1, 1]) {
            const stroke = box(-0.09, s * 0.061, 0.17, 0.18, 0.058, 0.04, cocoa);
            stroke.rotation.z = -s * 0.75;
            key.add(stroke);
          }
          key.add(box(0.115, -0.115, 0.17, 0.14, 0.055, 0.04, cocoa));
        } else {
          key.add(box(0, 0, 0.17, 0.31, 0.075, 0.04, cocoa));
          key.add(box(0, 0, 0.17, 0.075, 0.31, 0.04, cocoa));
        }
        const seed = ball(0, 0, 0, 1, cocoa);
        seed.scale.set(0.16, 0.24, 0.13);
        const seam = [
          [0, -0.23, 0.03], [0.03, -0.12, 0.11], [0, 0, 0.13],
          [-0.03, 0.12, 0.11], [0, 0.23, 0.03],
        ];
        bean.add(seed, line(seam, 0.018, gold, true));
        sparkle(side * 0.95, -side * 1.58, 0, 0.105);
        animate.push(({ phase, x, y, hover }) => {
          const drift = Math.sin(phase + side * 0.8);
          key.scale.setScalar(0.88);
          key.position.set(side * (1.51 + 0.09 * hover) - x * 0.09, -side * 1.59 + 0.055 * drift, 0);
          key.rotation.set(0.32 + y * 0.32, side * 0.35 + x * 0.38 + 0.18 * drift, side * 0.32 + 0.18 * drift);
          bean.position.set(side * 1.61 + x * 0.19, side * 1.41 - drift * 0.14 + y * 0.1, 0);
          bean.rotation.set(0.2, side * phase + x, side * 0.62 + 0.38 * drift);
        });
      }
      return {
        scene, width: 6.3, height: 4.2, cycle: 4.8,
        move(state) {
          brew(state);
          const turn = state.phase + state.hover + state.x;
          for (const fn of animate) fn({ ...state, turn });
        },
      };
    }
    case 'bean':
    case 'end': {
      width = name === 'end' ? 6 : 3.1;
      height = 3.3;
      ball(0, 0, 0, 1, orange).scale.set(0.9, 1.23, 0.64);
      line(
        [
          [0, -1.2, 0.12],
          [0.16, -0.68, 0.53],
          [0, 0, 0.65],
          [-0.16, 0.68, 0.53],
          [0, 1.2, 0.12],
        ],
        0.085,
        cocoa,
        true,
      );
      roll = -0.61;
      pitch = 0.08;
      if (name === 'bean') animate.push(({ progress }) => (root.rotation.y = progress * 2 * pi - 0.3));
      if (name === 'end')
        for (const s of [-1, 1])
          line(
            [
              [1.52 * s, 0.7, 0],
              [2.3 * s, 0, 0],
              [1.52 * s, -0.7, 0],
            ],
            0.145,
            cocoa,
          );
      break;
    }
    case 'parcel':
      box(0, -0.12, 0, 2.1, 1.55, 1.8, milk);
      box(0, -0.12, 0, 0.39, 1.58, 1.84, cocoa);
      lift(box(0, 0.71, 0, 2.26, 0.46, 1.97, orange), 0.48);
      lift(box(0, 0.71, 0, 0.4, 0.48, 2, cocoa), 0.48);
      break;
    case 'coins':
      stack(-0.63, 0.35, 4);
      stack(0.57, -0.31, 8);
      sparkle(-0.75, 0.86, 0.1, 0.29);
      break;
    case 'wheel':
    case 'neural':
    case 'design': {
      const design = name === 'design';
      if (name === 'neural')
        for (let i = 0; i < 3; i++) ring(0, 0, 0, 1.16, 0.06, cocoa).rotation.set(0.64, (i * pi) / 3, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i * pi) / 3,
          color = [orange, gold, milk, teal, cocoa, rose][i];
        const piece = design
          ? box(0, 0, 0, 0.8, 1.3, 0.24, color)
          : ball(0, 0, 0, name === 'wheel' ? 0.49 : 0.24, color);
        piece.rotation.z = a;
        animate.push(({ open, turn }) => {
          const t = a + turn;
          piece.position.set(
            Math.sin(t) * (0.94 + 0.28 * open),
            Math.cos(t) * (0.94 + 0.28 * open),
            design ? i * 0.08 : Math.sin(2 * t) * 0.28,
          );
          piece.rotation.z = -t;
        });
      }
      ball(0, 0, 0.5, 0.48, name === 'neural' ? orange : gold);
      break;
    }
    case 'people':
      for (const s of [-1, 1, 0]) {
        const z = s === 0 ? 0.53 : -0.34,
          mat = s === 0 ? orange : s === 1 ? teal : cocoa;
        box(s * 0.87, -0.6, z, 1.09, 1.1, 0.8, mat, 0.38);
        lift(ball(s * 0.87, 0.5, z, 0.48, mat), s === 0 ? 0.39 : 0.14);
      }
      break;
    case 'mobile':
      screen(1.62, 2.74);
      box(0, 1.13, 0.26, 0.61, 0.13, 0.06, cocoa);
      roll = -0.18;
      break;
    case 'browser':
      screen(2.8, 1.95);
      box(0, -1, 0, 0.5, 0.55, 0.28, cocoa);
      box(0, -1.3, 0, 1.55, 0.16, 0.75, orange);
      break;
    case 'chip':
    case 'layers': {
      const layers = name === 'layers';
      pitch = 0.52;
      yaw = -0.64;
      roll = 0;
      if (layers) {
        height = 5.9;
        width = 5.1;
      }
      if (layers) {
        // Packets climb the two rails as the boards separate.
        for (const s of [-1, 1]) {
          const rail = disk(s * 1.73, 0, -s * 0.78, 0.025, 3.6, gold);
          const packet = box(s * 1.73, 0, -s * 0.78, 0.29, 0.29, 0.29, teal);
          animate.push(({ phase, open, turn }) => {
            rail.scale.y = 0.66 + 0.34 * open;
            packet.position.y = s * Math.cos(phase + turn) * 1.8 * rail.scale.y;
            packet.rotation.set(phase, turn, phase);
          });
        }
      }
      const levels = layers ? [cocoa, teal, milk, orange] : [cocoa];
      levels.forEach((mat, i) => {
        const y = layers ? (i - 1.5) * 0.64 : 0,
          dy = layers ? (i - 1.5) * 0.55 : 0;
        lift(box(0, y, 0, 2.17, 0.4, 2.17, mat, 0.17), dy);
        for (const s of [-1, 1])
          for (let j = -1; j <= 1; j++)
            lift(box(s * 1.16, y, j * 0.53, 0.38, 0.12, 0.22, gold, 0.035), dy);
      });
      const y = layers ? 1.28 : 0.35;
      lift(box(0, y, 0, 1.28, 0.26, 1.28, layers ? cocoa : orange), layers ? 0.84 : 0.43);
      lift(box(0, y + 0.19, 0, 0.71, 0.13, 0.71, gold), layers ? 0.9 : 0.63);
      break;
    }
    case 'chain':
    case 'wedding-planda': {
      for (const s of [-1, 1]) {
        const r = lift(
          ring(s * 0.54, 0, 0, 0.77, 0.18, s === 1 ? gold : name === 'chain' ? orange : rose),
          s * 0.16,
          'x',
        );
        r.rotation.y = s * 0.7;
      }
      if (name === 'wedding-planda') sparkle(0.6, 1.07, 0, 0.31, milk);
      roll = 0.43;
      break;
    }
    case 'xstro': {
      // A rocket rising from an orbital game token.
      disk(0, 0.14, 0, 0.59, 1.52, milk, 0.55);
      disk(0, 1.28, 0, 0.56, 0.82, orange, 0.035);
      disk(0, -0.74, 0, 0.41, 0.27, cocoa, 0.5);
      ring(0, 0.33, 0.53, 0.28, 0.072, gold);
      ball(0, 0.33, 0.54, 0.248, teal).scale.z = 0.1;
      for (const s of [-1, 1])
        cut(
          [
            [s * 0.44, -0.5],
            [s * 1.03, -0.98],
            [s * 0.95, -0.31],
            [s * 0.47, 0.1],
          ],
          -0.1,
          0.22,
          orange,
        );
      const flame = lift(disk(0, -1.17, 0, 0.015, 0.63, gold, 0.32), -0.17);
      animate.push(({ progress, hover }) => {
        root.position.x = (progress - 0.5) * 0.68;
        root.position.y += (progress - 0.5) * 0.62;
        flame.scale.y = 0.85 + 0.27 * hover;
      });
      ring(0, -0.42, 0, 1.65, 0.043, gold).rotation.x = 1.44;
      sparkle(-1.42, 0.79, 0.22, 0.19);
      sparkle(1.33, 0.33, -0.34, 0.12, rose);
      roll = -0.48;
      pitch = 0.13;
      height = 4.52;
      width = 4.66;
      break;
    }
    case 'provelo':
    case 'check':
      box(0, 0, 0, 1.94, 2.38, 0.38, name === 'check' ? teal : orange, 0.22);
      box(0, 0, 0.2, 1.68, 2.09, 0.16, milk);
      lift(box(0, 1.05, 0.34, 0.95, 0.39, 0.27, cocoa), 0.22);
      line(
        [
          [-0.52, 0.13, 0.42],
          [-0.15, -0.23, 0.42],
          [0.49, 0.52, 0.42],
        ],
        0.119,
        teal,
      );
      box(0, -0.68, 0.29, 1.06, 0.092, 0.08, orange);
      break;
    case 'cyberport':
      box(0, 0, 0, 2.65, 2.58, 0.58, milk, 0.3);
      ring(0, 0, 0.31, 1.08, 0.11, cocoa);
      for (let i = 0; i < 5; i++) {
        const blade = ball(0, 0, 0.39, 0.7, teal);
        blade.scale.set(0.24, 0.47, 0.12);
        animate.push(({ turn }) => {
          const a = (i * pi * 2) / 5 + turn * 4;
          blade.rotation.z = -a + 0.49;
          blade.position.set(0.54 * Math.sin(a), 0.54 * Math.cos(a), 0.4);
        });
      }
      ball(0, 0, 0.54, 0.23, orange);
      break;
    case 'apollo':
    case 'cny-racing':
      box(0, -0.28, 0, 3.05, 0.74, 1.48, orange, 0.34);
      box(0.14, 0.2, 0, 1.82, 0.84, 1.23, cocoa, 0.38);
      if (name === 'cny-racing') box(0.12, 0.74, 0, 0.72, 0.23, 0.38, gold);
      for (const s of [-1, 1])
        for (const j of [-1, 1]) {
          ring(s * 0.89, -0.57, j * 0.7, 0.327, 0.14, cocoa);
          disk(s * 0.89, -0.57, j * 0.7, 0.23, 0.3, milk).rotation.x = pi / 2;
          box(s * 1.51, -0.21, j * 0.4, 0.09, 0.2, 0.32, gold);
        }
      yaw = 0.55;
      pitch = 0.36;
      roll = 0;
      width = 4.6;
      break;
    case 'solar-inverter':
      lift(ball(0.56, 0.52, -0.38, 0.92, gold), 0.28);
      box(-0.22, -0.38, 0.23, 2.68, 1.53, 0.21, cocoa);
      for (let i = -1; i <= 1; i++)
        for (const j of [-1, 1])
          box(-0.22 + i * 0.83, -0.38 + j * 0.342, 0.34, 0.76, 0.59, 0.1, teal, 0.03);
      break;
    case 'turnalert':
      for (let i = 0; i < 4; i++) {
        const bar = box(-1.02 + 0.68 * i, 0, 0, 0.51, 1, 0.66, [cocoa, gold, orange, teal][i]);
        animate.push(({ open }) => {
          bar.scale.y = (0.63 + i * 0.4) * (1 + open * 0.26);
          bar.position.y = bar.scale.y / 2 - 1.17;
        });
      }
      line(
        [
          [-1.27, -0.08, 0.42],
          [-0.54, 0.62, 0.42],
          [0.03, 0.44, 0.42],
          [1.24, 1.38, 0.42],
        ],
        0.086,
        orange,
      );
      break;
    case 'lovefitness':
      disk(0, 0, 0, 0.15, 2.6, milk).rotation.z = pi / 2;
      for (const s of [-1, 1])
        for (let i = 0; i < 2; i++)
          lift(
            disk((0.81 + i * 0.31) * s, 0, 0, 0.79 - 0.22 * i, 0.29, i ? cocoa : orange),
            s * i * 0.25,
            'x',
          ).rotation.z = pi / 2;
      roll = 0.49;
      break;
    case 'dash-events':
      box(0, 0, 0, 2.9, 1.65, 0.34, orange, 0.2);
      box(-0.4, 0.11, 0.17, 1.55, 0.87, 0.12, milk);
      for (let i = 0; i < 6; i++) box(0.83 + i * 0.084, 0.02, 0.19, 0.036, 0.92, 0.05, cocoa, 0);
      line(
        [
          [-0.9, 0.2, 0.28],
          [-0.5, -0.1, 0.28],
          [0.06, 0.39, 0.28],
        ],
        0.096,
        teal,
      );
      roll = 0.31;
      break;
    case 'imbert':
      tower(-0.56, -1.2, 0, 1.22, 2.64, milk);
      tower(0.62, -1.2, 0.42, 1.08, 1.83, orange);
      break;
    case 'grappas':
      disk(0, -0.68, 0, 1.47, 0.21, orange);
      disk(0, -0.51, 0, 1.29, 0.15, milk);
      lift(ball(0, -0.48, 0, 1.24, gold), 0.31).scale.y = 1.27;
      lift(ball(0, 0.91, 0, 0.19, cocoa), 0.4);
      break;
    case 'sanmiguel':
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4;
        lift(
          ball(0.9 * Math.sin(a), 0.9 * Math.cos(a), 0, 0.39, [gold, orange, teal, milk][i % 4]),
          Math.cos(a) * 0.18,
        );
      }
      ring(0, 0, -0.34, 1.26, 0.13, cocoa);
      sparkle(0, 0, 0.2, 0.42, orange);
      break;
    case 'haira':
      for (const s of [-1, 1]) {
        ring(s * 0.5, -0.77, 0, 0.41, 0.116, orange);
        const blade = box(-s * 0.27, 0.49, 0.04 * s, 0.22, 2, 0.16, milk);
        animate.push(({ open }) => (blade.rotation.z = s * (0.46 + 0.22 * open)));
      }
      ball(0, 0.04, 0.18, 0.15, cocoa);
      roll = -0.46;
      break;
    case 'plandlord':
      ring(0, 0.75, 0, 0.61, 0.18, gold);
      box(0, -0.58, 0, 0.34, 1.68, 0.35, gold);
      for (const y of [-0.84, -1.28]) box(0.27, y, 0, 0.48, 0.26, 0.34, orange);
      roll = -0.68;
      break;
    case 'charclevpn':
      lift(ring(0, 0.5, 0, 0.77, 0.18, cocoa), 0.34);
      box(0, -0.39, 0, 2.14, 1.66, 0.72, orange, 0.24);
      ball(0, -0.23, 0.38, 0.24, milk);
      box(0, -0.51, 0.38, 0.22, 0.46, 0.15, milk);
      break;
    case 'sporttimego':
      ball(0, 0, 0, 1.28, orange);
      for (const a of [0, pi / 2]) ring(0, 0, 0, 1.27, 0.044, cocoa).rotation.set(pi / 2, a, 0, 'YXZ');
      for (const s of [-1, 1]) ring(s * 0.83, 0, 0, 0.975, 0.045, cocoa).rotation.y = pi / 2;
      roll = 0.58;
      break;
    case 'harbour': {
      width = 9.1;
      height = 6.42;
      pitch = 0.24;
      yaw = -0.18;
      roll = 0;
      box(0, -1.09, 0, 7.38, 0.4, 3.6, teal, 0.17);
      box(0, -0.8, -0.63, 7.24, 0.32, 1.92, milk);
      [1.5, 2.42, 1.25, 2.02, 2.88, 1.66, 1.2].forEach((h, i) =>
        tower((i - 3) * 0.92, -0.66, -0.55, 0.8, h, [orange, cocoa, milk][i % 3]),
      );
      disk(0.92, 2.43, -0.54, 0.045, 0.73, cocoa);
      ball(-1.8, 1.21, -1.7, 1.21, gold).scale.z = 0.16;
      for (const s of [-1, 1])
        for (const j of [0, 1])
          box(s * (2.54 + j * 0.23), -0.88, 0.85 + j * 0.55, 0.8, 0.06, 0.12, milk, 0.03);
      // Waterfront observation wheel. Counter-rotate each gondola to keep it level.
      const wheel = new T.Group();
      root.add(wheel);
      wheel.position.set(-2.05, 0.3, 0.57);
      wheel.add(ring(0, 0, 0, 0.84, 0.055, milk), ball(0, 0, 0.08, 0.16, gold));
      for (const s of [-1, 1])
        line([[-2.05 + s * 0.45, -0.75, 0.68], [-2.05, 0.3, 0.68]], 0.065, orange);
      for (let i = 0; i < 10; i++) {
        const a = i * pi / 5;
        if (i < 5) {
          const spoke = disk(0, 0, 0, 0.023, 1.68, milk);
          spoke.rotation.z = -a;
          wheel.add(spoke);
        }
        const pod = box(0.84 * Math.sin(a), 0.84 * Math.cos(a), 0.11, 0.25, 0.21, 0.2, i % 2 ? rose : teal);
        wheel.add(pod);
        animate.push(() => (pod.rotation.z = -wheel.rotation.z));
      }
      const cloud = new T.Group();
      root.add(cloud);
      cloud.add(ball(0, 0, 0, 0.36, milk), ball(-0.36, -0.1, 0, 0.23, milk), ball(0.33, -0.08, 0, 0.26, milk));
      const hull = box(0, -0.62, 1.25, 1.84, 0.42, 0.65, orange, 0.2);
      const cabin = box(0, -0.22, 1.25, 1.27, 0.43, 0.59, milk);
      const window = box(0, -0.19, 1.55, 0.91, 0.16, 0.06, cocoa);
      const roof = box(0, 0.05, 1.25, 1.38, 0.13, 0.66, teal);
      const ferry = new T.Group();
      root.add(ferry);
      ferry.add(hull, cabin, window, roof);
      for (const s of [-1, 1]) ferry.add(box(s * 0.16, -0.19, 1.59, 0.045, 0.18, 0.04, milk));
      animate.unshift(({ progress, x, phase }) => {
        wheel.rotation.z = -phase * 0.4 - progress * 2 - x * 0.55;
        cloud.position.set(2.45 + 0.42 * Math.sin(phase) - x * 0.3, 1.99, -1.2);
        ferry.position.x = 0.74 + (progress - 0.5) * 2.05 + x * 0.45 + 0.6 * Math.sin(phase);
        ferry.position.y = 0.056 * Math.sin(phase * 3);
        ferry.rotation.z = 0.045 * Math.cos(phase * 3);
      });
      break;
    }
    case 'trail': {
      // Turned ceramic bezel, recessed espresso channel and a raised enamel selector.
      // The face stays still while the selector travels only between real detents.
      const face = document.createElement('canvas');
      face.width = face.height = 256;
      const pen = face.getContext('2d');
      const light = pen.createRadialGradient(109, 84, 46, 128, 128, 130);
      light.addColorStop(0, '#fffaf0');
      light.addColorStop(0.85, '#ffeac8');
      light.addColorStop(1, '#e5b482');
      pen.fillStyle = light;
      pen.fillRect(0, 0, 256, 256);
      const texture = new T.CanvasTexture(face);
      texture.colorSpace = T.SRGBColorSpace;
      const turn = (profile, material) => {
        const lathe = new T.LatheGeometry(
          profile.map(([r, z]) => new T.Vector2(r, z)),
          112,
        );
        add(lathe, material, 0, 0, 0).rotation.x = pi / 2;
      };
      turn(
        [
          [0, -0.35],
          [1.86, -0.35],
          [2, -0.28],
          [2.02, -0.21],
          [2.02, -0.12],
          [0, -0.12],
        ],
        cocoa,
      );
      turn(
        [
          [0, -0.18],
          [2, -0.18],
          [2.06, -0.1],
          [2.08, 0.02],
          [2.04, 0.13],
          [1.97, 0.2],
          [1.89, 0.21],
          [1.82, 0.13],
          [1.8, 0.02],
          [0, 0.02],
        ],
        orange,
      );
      ring(0, 0, 0.155, 1.84, 0.028, gold);
      turn(
        [
          [1.29, 0.13],
          [1.35, 0.05],
          [1.43, 0.03],
          [1.74, 0.03],
          [1.81, 0.085],
          [1.83, 0.17],
        ].reverse(),
        cocoa,
      );
      turn(
        [
          [1.32, 0.02],
          [1.36, 0.09],
          [1.35, 0.18],
          [1.29, 0.24],
          [1.2, 0.26],
          [0, 0.26],
        ],
        milk,
      );
      add(new T.CircleGeometry(1.25, 112), new T.MeshBasicMaterial({ map: texture }), 0, 0, 0.265);
      ring(0, 0, 0.24, 1.29, 0.019, gold);
      const pins = [];
      for (let i = 0; i < 12; i++) {
        const a = ((i - 5.5) * 25 * pi) / 180;
        const x = 1.59 * Math.sin(a),
          y = 1.59 * Math.cos(a);
        const pin = ball(x, y, 0.07, 0.093, milk);
        pin.scale.z = 0.067;
        pins.push(pin);
      }
      // A small maker's mark in the gap between the newest and oldest roles.
      for (const s of [-1, 1])
        line(
          [
            [s * 0.18, -1.49, 0.11],
            [s * 0.3, -1.59, 0.11],
            [s * 0.18, -1.69, 0.11],
          ],
          0.027,
          milk,
        );
      line(
        [
          [-0.054, -1.73, 0.11],
          [0.054, -1.45, 0.11],
        ],
        0.027,
        gold,
      );
      const selector = new T.Group();
      root.add(selector);
      selector.add(ring(0, 0, 0.23, 0.215, 0.052, gold));
      selector.add(ball(0, 0, 0.21, 0.209, orange));
      selector.add(ball(0, 0, 0.403, 0.076, milk));
      const shadow = add(new T.PlaneGeometry(4.7, 1.04), shade, 0, -1.85, -2, scene);
      shadow.material = shade.clone();
      return {
        scene,
        width: 4.65,
        height: 4.65,
        move({ progress, x, y, hover }) {
          root.rotation.set(0.16 + y * 0.07, -0.09 + x * 0.1, 0);
          const a = ((progress - 0.5) * 275 * pi) / 180;
          selector.position.set(1.59 * Math.sin(a), 1.59 * Math.cos(a), hover * 0.055);
          selector.visible = progress >= 0;
          pins.forEach((pin, i) => {
            pin.material = i < progress * 11 ? gold : milk;
            pin.visible = Math.abs(progress * 11 - i) > 0.37;
          });
        },
      };
    }
    case 'mail':
      box(0, -0.23, 0, 2.88, 1.78, 0.41, orange, 0.18);
      lift(box(0, 0.17, 0.25, 2.38, 1.43, 0.14, milk), 0.65);
      for (let i = 0; i < 2; i++)
        lift(box(-0.16, 0.57 - i * 0.26, 0.34, 1.6 - i * 0.37, 0.1, 0.06, cocoa), 0.65);
      cut(
        [
          [-1.39, 0.42],
          [0, -0.38],
          [1.39, 0.42],
          [1.39, -1.04],
          [-1.39, -1.04],
        ],
        0.39,
        0.15,
        gold,
      );
      ball(0, -0.48, 0.6, 0.26, rose).scale.z = 0.12;
      roll = 0.16;
      break;
    default:
      throw new Error(`Unknown cast: ${name}`);
  }
  const shadow = add(
    cached('shadow', () => new T.PlaneGeometry(1, 1)),
    shade,
    0,
    -height * 0.396,
    -4,
    scene,
  );
  shadow.scale.set(width * 0.79, height * 0.133, 1);
  return {
    scene,
    width,
    height,
    cycle: name === 'harbour' || name === 'layers' ? 4.8 : 0,
    move(state) {
      const { progress, x, y, hover, age } = state;
      const intro = Math.max(0, 1 - age / 0.85) ** 3;
      const turn = (progress - 0.5) * 1.35 + x * 0.42 + hover * 0.22 - intro * 0.86;
      const pulse = name === 'layers' ? 0.5 - 0.5 * Math.cos(state.phase) : 0;
      const open = Math.max(hover, Math.sin(progress * pi) * 0.54, intro, pulse);
      root.rotation.set(
        pitch + 0.19 * y + 0.1 * intro,
        yaw + turn * (name === 'harbour' ? 0.28 : 0.67),
        roll + x * 0.09 + intro * 0.25,
      );
      root.scale.setScalar(1 - 0.27 * intro + 0.035 * hover);
      root.position.y = height * (hover * 0.034 - intro * 0.1);
      shadow.material.opacity = 1 - hover * 0.32;
      for (const fn of animate) fn({ ...state, turn, open });
    },
  };
}
