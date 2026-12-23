import * as T from './three.min.js';

// Paint a studio reflection map once instead of loading an HDR environment.
function paint(T, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.scale(512, 512);
  draw(ctx);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function glaze(colors) {
  const matcap = paint(T, (ctx) => {
    const g = ctx.createLinearGradient(0.28, 0.1, 0.72, 0.9);
    colors.forEach((color, i) => g.addColorStop([0, 0.36, 0.7, 0.9, 1][i], color));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
    const edge = ctx.createRadialGradient(0.5, 0.5, 0.39, 0.5, 0.5, 0.5);
    edge.addColorStop(0, '#fff0');
    edge.addColorStop(1, '#ffda9dbb');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 1, 1);
    for (const [x, y, w, h, a] of [
      [0.185, 0.41, 0.056, 0.33, 0.7],
      [0.25, 0.4, 0.018, 0.28, 0.32],
      [0.76, 0.17, 0.23, 0.045, 0.56],
      [0.886, 0.55, 0.026, 0.29, 0.55],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w, h);
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, `rgba(255,250,238,${a})`);
      light.addColorStop(0.55, `rgba(255,250,238,${a * 0.6})`);
      light.addColorStop(1, '#fff0');
      ctx.fillStyle = light;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
  });
  return new T.MeshMatcapMaterial({ matcap });
}

export function makeMug(scene, { orange, cocoa, milk }) {
  const logo = new T.Group();
  const mug = new T.Group();
  scene.add(logo);
  logo.add(mug);
  function mesh(parent, geometry, material) {
    const part = new T.Mesh(geometry, material);
    parent.add(part);
    return part;
  }
  const turn = (profile, material) =>
    mesh(
      mug,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        96,
      ),
      material,
    );
  // Cross sections run up the outside and back down the inner wall.
  turn(
    [
      [0, -1.22],
      [0.95, -1.22],
      [1.19, -1.19],
      [1.48, -1.09],
      [1.53, -1.04],
      [1.53, -1],
      [1.49, -0.97],
      [1.4, -0.97],
      [1.09, -1.05],
      [0.8, -1.07],
      [0, -1.07],
    ],
    orange,
  );
  turn(
    [
      [0, -1.065],
      [0.56, -1.065],
      [0.63, -1.03],
      [0.64, -0.96],
      [0.74, -0.9],
      [0.88, -0.76],
      [0.99, -0.56],
      [1.05, -0.34],
      [1.078, -0.09],
      [1.1, 0.61],
      [1.09, 0.66],
      [1.055, 0.685],
    ],
    orange,
  );
  turn(
    [
      [1.055, 0.685],
      [1.01, 0.68],
      [0.98, 0.64],
      [0.96, 0.32],
      [0, 0.32],
    ],
    milk,
  );
  const handle = new T.CatmullRomCurve3(
    [
      [1, 0.4],
      [1.43, 0.44],
      [1.62, 0.24],
      [1.58, -0.09],
      [1.31, -0.4],
      [0.95, -0.49],
    ].map(([x, y]) => new T.Vector3(x, y, 0)),
  );
  mesh(mug, new T.TubeGeometry(handle, 40, 0.128, 16), orange);

  const coffee = paint(T, (ctx) => {
    const g = ctx.createRadialGradient(0.48, 0.52, 0.18, 0.5, 0.5, 0.5);
    ['#a34d1c', '#b96524', '#e59b4b', '#8b3912', '#431904'].forEach((c, i) =>
      g.addColorStop([0, 0.6, 0.85, 0.96, 1][i], c),
    );
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
    ctx.translate(0.5, 0.53);
    ctx.strokeStyle = '#ac581f';
    ctx.lineWidth = 0.085;
    ctx.fillStyle = '#fff3cb';
    for (const size of [0.35, 0.26, 0.17]) {
      ctx.save();
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(0, 0.94);
      ctx.bezierCurveTo(-1.8, -0.05, -0.68, -1.13, 0, -0.35);
      ctx.bezierCurveTo(0.68, -1.13, 1.8, -0.05, 0, 0.94);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.translate(0, -0.082);
    }
  });
  const drink = mesh(mug, new T.CircleGeometry(0.98, 96), new T.MeshBasicMaterial({ map: coffee }));
  drink.rotation.x = -Math.PI / 2;
  drink.position.y = 0.51;

  // Rounded, bevelled braces echo the studio's original lockup.
  const path = new T.Shape();
  path.moveTo(0.29, 1.16);
  path.lineTo(0.12, 1.16);
  path.bezierCurveTo(-0.48, 1.16, 0.08, 0.22, -0.43, 0.12);
  path.lineTo(-0.43, -0.12);
  path.bezierCurveTo(0.08, -0.22, -0.48, -1.16, 0.12, -1.16);
  path.lineTo(0.29, -1.16);
  path.lineTo(0.29, -0.94);
  path.bezierCurveTo(-0.12, -0.97, 0.34, -0.24, -0.18, 0);
  path.bezierCurveTo(0.34, 0.24, -0.12, 0.97, 0.29, 0.94);
  path.closePath();
  const bracket = new T.ExtrudeGeometry(path, {
    depth: 0.2,
    bevelSize: 0.045,
    bevelThickness: 0.05,
    bevelSegments: 4,
    curveSegments: 18,
  });
  bracket.translate(0, 0, -0.1);
  const braces = [-1, 1].map((side) => {
    const part = mesh(logo, bracket, cocoa);
    part.scale.x = -side;
    part.rotation.y = -side * 0.35;
    return part;
  });

  const shade = paint(T, (ctx) => {
    const g = ctx.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
    g.addColorStop(0, '#51160094');
    g.addColorStop(0.54, '#8f310040');
    g.addColorStop(1, '#91370000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
  });
  const shadow = mesh(
    scene,
    new T.PlaneGeometry(4.4, 0.74),
    new T.MeshBasicMaterial({ map: shade, transparent: true }),
  );
  shadow.position.set(0.12, -1.45, -3);
  const contact = mesh(
    mug,
    new T.CircleGeometry(1.22, 64),
    new T.MeshBasicMaterial({ map: shade, transparent: true }),
  );
  contact.position.set(0.07, -1.025, 0);
  contact.rotation.x = -Math.PI / 2;

  // Each curl has a matching tube topology, so the GPU can fold it into </>.
  const steam = [-1, 0, 1].map((side) => {
    function tube(code) {
      const points = Array.from({ length: 17 }, (_, i) => {
        const t = i / 16;
        const x = code
          ? side
            ? side * (0.37 + 0.27 * (1 - Math.abs(2 * t - 1)))
            : (t - 0.5) * 0.31
          : side * 0.36 + Math.sin(t * 6.3 + side * 0.5) * 0.077;
        const height = code ? (side ? 0.45 : 0.7) : side ? 0.59 : 0.78;
        return new T.Vector3(x, 1.34 + (t - 0.5) * height, 0);
      });
      return new T.TubeGeometry(new T.CatmullRomCurve3(points), 32, 0.059, 10);
    }
    const curl = tube(false),
      glyph = tube(true);
    for (const key of ['position', 'normal']) curl.morphAttributes[key] = [glyph.attributes[key]];
    return mesh(logo, curl, orange);
  });

  return ({ x, y, progress, hover, age, phoneMug }) => {
    const intro = Math.sin(Math.PI * Math.min(age / 2.4, 1)) ** 2;
    const fold = Math.max(hover, Math.min(1, intro * 1.75));
    const scroll = progress - 0.5;
    logo.rotation.set(0.33 + y * 0.18 + scroll * 0.16, x * 0.23 + scroll * 0.2, -0.065 + x * 0.07);
    // Keep the braces and steam readable as the cup turns independently under the thumb.
    mug.rotation.y = -0.28 + x * (phoneMug ? 1.28 : 0.21) + intro * 0.38;
    mug.position.y = 0.12 * intro + (phoneMug ? 0.17 : 0.09) * fold;
    mug.rotation.z = phoneMug ? x * 0.13 : 0;
    shadow.material.opacity = 1 - 0.35 * fold;
    braces.forEach((b, i) => {
      b.position.x = (i ? 1 : -1) * (2.29 + 0.21 * fold);
      b.rotation.z = (i ? 1 : -1) * 0.12 * intro;
    });
    steam.forEach((s) => {
      s.morphTargetInfluences[0] = fold;
      s.position.y = 0.11 * fold;
    });
  };
}
