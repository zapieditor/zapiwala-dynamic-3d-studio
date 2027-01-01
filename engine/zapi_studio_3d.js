/**
 * Zapiwala Dynamic 3D Studio — Dynamic Vector-Face & Soft Painterly 3D Toon Engine (MIT)
 * Seamless 1024x512 Canvas2D vector facial animation (curved eyes with lash wings, gaze,
 * blinking, expressive brows, blush, bindi, mustache, and fluid vector lip-sync curves)
 * mapped directly onto smooth 48x36 sculpted 3D heads with matte-painterly lighting,
 * razor-thin silhouette outlines, and articulated 5-finger hands.
 */

export const SKIN_PALETTES = {
  india: ['#f2b98a', '#e9a574', '#dc9462', '#c88052', '#b06d44'],
  south_asia: ['#f2b98a', '#e9a574', '#dc9462', '#c88052', '#b06d44'],
  usa_uk: ['#f6cfb6', '#ebb896', '#d89b74', '#ab6e48', '#7d4b2d'],
  middle_east: ['#eec098', '#e1a87d', '#ce9066', '#b77950'],
  southeast_asia: ['#ecb88e', '#dda276', '#ca8d61', '#b4764d'],
  latin_america: ['#f0c19a', '#e2a97e', '#cd9065', '#af7149'],
  east_asia: ['#f7d4bc', '#eec2a2', '#e2ae8a', '#d39b75'],
  africa: ['#9e643e', '#844f2e', '#6c3e22', '#562f18'],
};

export function makeCanvasTexture(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new window.THREE.CanvasTexture(c);
  tex.colorSpace = window.THREE.SRGBColorSpace;
  tex.wrapS = window.THREE.RepeatWrapping;
  tex.wrapT = window.THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function makePatternTexture(type, baseHex, accentHex = '#facc15', repeat = 3) {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    if (type === 'floral') {
      ctx.fillStyle = accentHex;
      for (let y = 32; y < h; y += 64) {
        for (let x = 32; x < w; x += 64) {
          const ox = (y % 128 === 32) ? 0 : 32;
          for (let a = 0; a < 5; a++) {
            const ang = (a / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(x + ox + Math.cos(ang) * 10, y + Math.sin(ang) * 10, 6.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(x + ox, y, 4.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = accentHex;
        }
      }
    } else if (type === 'checks') {
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 10;
      for (let i = 0; i < w; i += 44) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
      }
    } else if (type === 'dots') {
      ctx.fillStyle = accentHex;
      for (let y = 24; y < h; y += 48) {
        for (let x = 24; x < w; x += 48) {
          const ox = (y % 96 === 24) ? 0 : 24;
          ctx.beginPath(); ctx.arc(x + ox, y, 7.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (type === 'stripes') {
      ctx.fillStyle = accentHex;
      for (let x = 0; x < w; x += 36) {
        ctx.fillRect(x, 0, 14, h);
      }
    } else if (type === 'bandhani' || type === 'dupatta') {
      ctx.fillStyle = accentHex;
      for (let y = 16; y < h; y += 40) {
        ctx.fillRect(0, y, w, 10);
        for (let x = 20; x < w; x += 48) {
          ctx.beginPath(); ctx.arc(x, y + 24, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (type === 'tiles') {
      ctx.strokeStyle = 'rgba(18,24,38,0.24)';
      ctx.lineWidth = 4;
      for (let i = 0; i <= w; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
      }
    } else if (type === 'shutter') {
      ctx.strokeStyle = 'rgba(10,14,24,0.35)';
      ctx.lineWidth = 5;
      for (let y = 8; y < h; y += 16) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    } else if (type === 'wood') {
      ctx.strokeStyle = 'rgba(35,18,8,0.18)';
      for (let y = 6; y < h; y += 14) {
        ctx.lineWidth = 2 + (y % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.33, y + 4, w * 0.66, y - 4, w, y);
        ctx.stroke();
      }
    } else if (type === 'hair') {
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 3;
      for (let x = 0; x < w; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + 5, h * 0.5, x, h);
        ctx.stroke();
      }
    }
  }, repeat, repeat);
}

/**
 * Soft Matte-Painterly Toon Material (zero plastic glare, smooth 3D form!)
 */
export function toonMat(color, opts = {}) {
  const THREE = window.THREE;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.0,
    map: opts.map ?? null,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0.0,
    side: opts.side ?? THREE.FrontSide,
    flatShading: false,
  });
}

/**
 * Razor-Thin Silhouette Ink Outline (crisp animated-film linework, never chunky!)
 */
export function withOutline(mesh, thickness = 0.011, inkHex = '#14101c') {
  const THREE = window.THREE;
  const outMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(inkHex),
    side: THREE.BackSide,
  });
  const out = new THREE.Mesh(mesh.geometry, outMat);
  out.scale.setScalar(1 + thickness);
  out.renderOrder = -1;
  mesh.add(out);
  return mesh;
}

/**
 * Draws the seamless 1024x512 Vector Face Canvas (eyes, lash wings, gaze, blinks,
 * brows, blush, tiny curved nose shadow, bindi, mustache, and fluid vector lip-sync).
 */
function drawVectorFace(ctx, w, h, spec, state) {
  const skin = spec.skinHex;
  const mood = state.mood ?? 'normal';
  const mouthOpen = Math.max(0, Math.min(1, state.mouthOpen ?? 0));
  const blink = state.blink ?? 0;
  const gazeX = (state.gazeX ?? 0) * 10;
  const gazeY = (state.gazeY ?? 0) * 7;
  const isFem = Boolean(spec.female || spec.bindi || spec.earrings || spec.wear === 'saree' || spec.wear === 'kurti');

  // 1. Base warm skin fill + subtle painterly blush on cheeks
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.50;

  // Soft warm rosy cheek blush
  for (const sd of [-1, 1]) {
    const bx = cx + sd * 62;
    const by = cy + 28;
    const g = ctx.createRadialGradient(bx, by, 4, bx, by, 32);
    g.addColorStop(0, isFem ? 'rgba(225, 95, 85, 0.24)' : 'rgba(205, 90, 70, 0.14)');
    g.addColorStop(1, 'rgba(225, 95, 85, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(bx, by, 32, 0, Math.PI * 2); ctx.fill();
  }

  // 2. Tall Expressive Pixar Oval Eyes (large crisp sclera + warm amber iris + worry lines!)
  for (const sd of [-1, 1]) {
    const ex = cx + sd * 46;
    const ey = cy - 8;
    const rx = (mood === 'fear' || mood === 'shock') ? 35 : 32;
    const ry = (mood === 'fear' || mood === 'shock') ? 47 : 40;

    if (blink > 0.75 || mood === 'relief') {
      ctx.strokeStyle = '#18111c';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - rx * 0.80, ey + 6);
      ctx.quadraticCurveTo(ex, ey + 18, ex + rx * 0.80, ey + 6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(85, 42, 22, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ex - rx * 0.65, ey - 10);
      ctx.quadraticCurveTo(ex, ey - 20, ex + rx * 0.65, ey - 10);
      ctx.stroke();
    } else {
      // Bright white vertical-oval sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx - 1, ry - 1, 0, 0, Math.PI * 2);
      ctx.clip();

      const ix = ex + gazeX;
      const iy = ey + gazeY - (mood === 'fear' ? 4 : 0);
      const irisR = (mood === 'fear' || mood === 'shock') ? 16.5 : 19.0;
      const pupilR = (mood === 'fear' || mood === 'shock') ? 8.2 : 10.2;

      // Rich warm amber-brown iris gradient (exact match to RQItA4oGR2E!)
      const ig = ctx.createRadialGradient(ix, iy - 3, 2, ix, iy, irisR);
      ig.addColorStop(0, spec.eyeColor ?? '#b46522');
      ig.addColorStop(0.65, '#7c3c12');
      ig.addColorStop(1, '#2a1206');
      ctx.fillStyle = ig;
      ctx.beginPath(); ctx.arc(ix, iy, irisR, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#0e0a10';
      ctx.beginPath(); ctx.arc(ix, iy, pupilR, 0, Math.PI * 2); ctx.fill();

      // Glossy catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ix - irisR * 0.36, iy - irisR * 0.36, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + irisR * 0.30, iy + irisR * 0.28, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Thin crisp eye outline + expressive upper lash & subtle feminine wing
      ctx.strokeStyle = '#18111c';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = isFem ? 5.2 : 4.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      if (isFem) {
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(ex + sd * (rx - 2), ey - 14);
        ctx.lineTo(ex + sd * (rx + 9), ey - 22);
        ctx.stroke();
      }
    }

    // Glossy teardrop-tipped emotional tear streams (exact match to Chintu!)
    if (state.tears) {
      const tg = ctx.createLinearGradient(ex, ey + ry, ex, ey + ry + 58);
      tg.addColorStop(0, 'rgba(225, 248, 255, 0.95)');
      tg.addColorStop(1, 'rgba(180, 232, 255, 0.78)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = 8.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex + sd * 3, ey + ry - 3);
      ctx.quadraticCurveTo(ex + sd * 9, ey + ry + 26, ex + sd * 6, ey + ry + 52);
      ctx.stroke();
      ctx.fillStyle = 'rgba(235, 250, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(ex + sd * 6, ey + ry + 54, 6.5, 9.0, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Curved Expressive Eyebrows
    const by = ey - ry - (mood === 'fear' || mood === 'shock' ? 14 : 10);
    const tilt = mood === 'angry' ? 10 : ((mood === 'fear' || mood === 'worry' || mood === 'shock') ? -10 : -2);
    ctx.strokeStyle = spec.hairColor ?? '#1e1410';
    ctx.lineWidth = isFem ? 5.5 : 8.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - sd * 24, by + tilt * 0.6);
    ctx.quadraticCurveTo(ex, by - 7, ex + sd * 26, by - tilt * 0.5);
    ctx.stroke();
  }

  // Subtle vertical worry crease lines between eyebrows when panicked
  if (mood === 'fear' || mood === 'shock' || mood === 'determined') {
    ctx.strokeStyle = 'rgba(85, 38, 18, 0.42)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sd * 7, cy - 66);
      ctx.lineTo(cx + sd * 5, cy - 48);
      ctx.stroke();
    }
  }

  // 4. Optional Red Bindi
  if (spec.bindi) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy - 58, 7.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Subtle soft nose-base shadow under the real 3D sculpted nose mesh
  ctx.fillStyle = 'rgba(72, 34, 18, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 28, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // (3D sculpted curved mustache mesh sits on headGroup when spec.mustache is true — no duplicate 2D mustache!)
  if (false && spec.mustache) {
    ctx.fillStyle = spec.hairColor ?? '#1e1410';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 36);
    ctx.quadraticCurveTo(cx - 26, cy + 30, cx - 44, cy + 48);
    ctx.quadraticCurveTo(cx - 18, cy + 46, cx, cy + 44);
    ctx.quadraticCurveTo(cx + 18, cy + 46, cx + 44, cy + 48);
    ctx.quadraticCurveTo(cx + 26, cy + 30, cx, cy + 36);
    ctx.fill();
  }

  // 7. Fluid Vector Lip-Sync Mouth (cleanly below 3D mustache + expressive syllable animation!)
  const my = cy + (spec.mustache ? 68 : 54);
  const rawM = mouthOpen < 0.03 ? 0 : mouthOpen;
  const open = Math.min(1.0, rawM * 1.15 + (mood === 'shock' ? 0.55 : (mood === 'laugh' ? 0.35 : 0)));
  const mw = 26 - open * 3;
  const mh = 4 + open * 26;
  const lipHex = isFem ? '#c44642' : '#8f3b32';

  if (open < 0.06) {
    // Clean expressive closed mouth curve (smile / worry / neutral)
    const curve = (mood === 'happy' || mood === 'smirk') ? 7 : ((mood === 'fear' || mood === 'worry' || mood === 'angry') ? -6 : 2);
    ctx.strokeStyle = lipHex;
    ctx.lineWidth = isFem ? 5.2 : 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - mw * 0.85, my);
    ctx.quadraticCurveTo(cx, my + curve, cx + mw * 0.85, my);
    ctx.stroke();
  } else {
    // Smooth open speaking mouth with upper teeth & tongue clipped cleanly inside!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - mw, my);
    ctx.quadraticCurveTo(cx, my - mh * 0.72, cx + mw, my);
    ctx.quadraticCurveTo(cx, my + mh * 1.15, cx - mw, my);
    ctx.closePath();

    ctx.fillStyle = '#47101b';
    ctx.fill();
    ctx.clip();

    // Subtle upper teeth arc (never a floating rectangle!)
    if (open > 0.22) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(cx, my - mh * 0.45, mw * 0.78, Math.max(4, mh * 0.34), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soft pink tongue at bottom
    if (open > 0.38) {
      ctx.fillStyle = '#d96b75';
      ctx.beginPath();
      ctx.ellipse(cx, my + mh * 0.78, mw * 0.62, mh * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Crisp smooth lip outline around mouth
    ctx.strokeStyle = lipHex;
    ctx.lineWidth = isFem ? 4.4 : 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - mw, my);
    ctx.quadraticCurveTo(cx, my - mh * 0.72, cx + mw, my);
    ctx.quadraticCurveTo(cx, my + mh * 1.15, cx - mw, my);
    ctx.closePath();
    ctx.stroke();
  }
}

/**
 * Articulated 5-Finger Hand with razor-thin outlines
 */
function buildHand(skinMat, side = 1, pose = 'relax') {
  const THREE = window.THREE;
  const g = new THREE.Group();

  const palmGeo = new THREE.SphereGeometry(0.050, 20, 16);
  palmGeo.scale(0.95, 1.05, 0.50);
  g.add(withOutline(new THREE.Mesh(palmGeo, skinMat), 0.035));

  const lens = [0.060, 0.066, 0.060, 0.048];
  const xs = [-0.030, -0.010, 0.010, 0.029];
  const curlMap = {
    relax: [0.35, 0.42, 0.48, 0.55],
    open: [0.08, 0.06, 0.08, 0.12],
    point: [0.05, 1.25, 1.35, 1.40],
    fist: [1.35, 1.40, 1.45, 1.45],
    grab: [0.80, 0.86, 0.90, 0.95],
  };
  const curls = curlMap[pose] || curlMap.relax;

  for (let i = 0; i < 4; i++) {
    const fRoot = new THREE.Group();
    fRoot.position.set(xs[i] * side, -0.042, 0.0);
    fRoot.rotation.x = curls[i];
    const fMesh = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.010, lens[i], 8, 12), skinMat), 0.045);
    fMesh.position.y = -lens[i] * 0.55;
    fRoot.add(fMesh);
    g.add(fRoot);
  }

  const thumb = new THREE.Group();
  thumb.position.set(-0.044 * side, -0.008, 0.016);
  thumb.rotation.z = -0.62 * side;
  thumb.rotation.x = pose === 'fist' ? 0.9 : 0.35;
  const tMesh = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.046, 8, 12), skinMat), 0.045);
  tMesh.position.y = -0.025;
  thumb.add(tMesh);
  g.add(thumb);
  return g;
}

/**
 * High-Craft Procedural 3D Toon Character with Seamless Dynamic Vector Face
 */
export function createZapiCharacter(spec = {}) {
  const THREE = window.THREE;
  const root = new THREE.Group();
  const scaleH = spec.scale ?? ((spec.height ?? 1.68) / 1.68);
  root.scale.setScalar(scaleH);

  // Pixar/Blender-grade smooth shading (no harsh black ink outline unless spec.outline === true)
  const maybeOutline = (mesh, t = 0.008) => (spec.outline === true ? withOutline(mesh, t) : mesh);

  const regionPalette = SKIN_PALETTES[spec.region ?? 'india'] || SKIN_PALETTES.india;
  const skinHex = spec.skin ?? regionPalette[spec.skinIndex ?? 1] ?? regionPalette[0];
  spec = { ...spec, skinHex };

  const skinMat = toonMat(skinHex, { roughness: 0.62, metalness: 0.02 });
  const hairTex = makePatternTexture('hair', spec.hairColor ?? '#1e130e', '#3a241b', 2);
  const hairMat = toonMat(spec.hairColor ?? '#1e130e', { map: hairTex, roughness: 0.42, metalness: 0.08 });
  const topTex = spec.pattern ? makePatternTexture(spec.pattern, spec.c1 ?? '#1d74d8', spec.c3 ?? '#facc15', 3) : null;
  const topMat = toonMat(spec.c1 ?? '#1d74d8', { map: topTex, roughness: 0.68 });
  const trimMat = toonMat(spec.c3 ?? '#f1f5f9', { roughness: 0.68 });
  const lowMat = toonMat(spec.c2 ?? '#1e3a8a', { roughness: 0.72 });
  const shoeMat = toonMat(spec.shoeColor ?? '#1e202b', { roughness: 0.55 });

  // --- ARTICULATED LEGS (supports seated 90-deg thighs for cars/chairs!) ---
  const legPivots = [];
  for (const sd of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sd * 0.095, 0.76, 0);
    const thigh = maybeOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.46, 14, 22), lowMat), 0.010);
    thigh.position.y = -0.26;
    legPivot.add(thigh);
    const shoeGeo = new THREE.SphereGeometry(0.072, 20, 16);
    shoeGeo.scale(0.95, 0.58, 1.48);
    const shoe = maybeOutline(new THREE.Mesh(shoeGeo, shoeMat), 0.012);
    shoe.position.set(0, -0.58, 0.045);
    legPivot.add(shoe);
    root.add(legPivot);
    legPivots.push(legPivot);
  }

  // --- ORGANIC SMOOTH PIXAR TORSO (No boxy shoulders or sharp creases!) ---
  const torsoPts = (spec.wear === 'saree' || spec.wear === 'kurti')
    ? [
        new THREE.Vector2(0.00, 0.00), new THREE.Vector2(0.165, 0.02), new THREE.Vector2(0.175, 0.14),
        new THREE.Vector2(0.155, 0.34), new THREE.Vector2(0.172, 0.50), new THREE.Vector2(0.145, 0.58),
        new THREE.Vector2(0.095, 0.62), new THREE.Vector2(0.00, 0.63),
      ]
    : [
        new THREE.Vector2(0.00, 0.00), new THREE.Vector2(0.155, 0.02), new THREE.Vector2(0.172, 0.16),
        new THREE.Vector2(0.180, 0.38), new THREE.Vector2(0.170, 0.52), new THREE.Vector2(0.135, 0.59),
        new THREE.Vector2(0.092, 0.62), new THREE.Vector2(0.00, 0.63),
      ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 36);
  torsoGeo.scale(1.0, 1.0, 0.78);
  const torso = maybeOutline(new THREE.Mesh(torsoGeo, topMat), 0.008);
  torso.position.y = 0.72;
  root.add(torso);

  if (spec.wear === 'hoodie' || spec.collarColor) {
    const collarMat = toonMat(spec.collarColor ?? spec.c1 ?? '#1d74d8', { roughness: 0.62 });
    const collar = maybeOutline(new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.028, 16, 32), collarMat), 0.010);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 1.33, 0);
    root.add(collar);
  }
  if (spec.wear === 'saree') {
    const sashTex = makePatternTexture('dupatta', spec.c3 ?? '#be185d', '#facc15', 3);
    const sashMat = toonMat(spec.c3 ?? '#be185d', { map: sashTex, roughness: 0.68 });
    const pallu = maybeOutline(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.024), sashMat), 0.010);
    pallu.position.set(0.01, 1.02, 0.132);
    pallu.rotation.z = -0.45;
    root.add(pallu);
  }

  // --- NECK & SEAMLESS VECTOR-FACE HEAD ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  const neck = maybeOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.16, 24), skinMat), 0.010);
  neck.position.set(0, -0.17, 0);
  headGroup.add(neck);

  // Dynamic 1024x512 Vector Face Canvas Texture
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1024;
  faceCanvas.height = 512;
  const faceCtx = faceCanvas.getContext('2d');
  drawVectorFace(faceCtx, 1024, 512, spec, { mood: 'normal', mouthOpen: 0, blink: 0 });
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  const headMat = toonMat('#ffffff', { map: faceTex, roughness: 0.58, metalness: 0.02 });
  // phiStart = -PI/2 puts UV u=0.50 DEAD CENTER FRONT (+Z) and seam cleanly at back (-Z)!
  const headGeo = new THREE.SphereGeometry(0.218, 48, 36, -Math.PI * 0.5, Math.PI * 2);
  const pa = headGeo.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const vx = pa.getX(i), vy = pa.getY(i), vz = pa.getZ(i);
    const jt = vy < 0 ? (1.0 - 0.16 * Math.min(1, -vy / 0.22)) : 1.0;
    pa.setXYZ(i, vx * 0.94 * jt, vy * 1.04, vz * 0.95 * jt);
  }
  headGeo.computeVertexNormals();
  const headMesh = maybeOutline(new THREE.Mesh(headGeo, headMat), 0.006);
  headGroup.add(headMesh);

  // 3D Sculpted Rounded Nose (NO harsh black outline — blends smoothly into warm 3D skin!)
  const noseGeo = new THREE.SphereGeometry(0.028, 20, 16);
  noseGeo.scale(0.84, 1.06, 0.90);
  const noseMesh = new THREE.Mesh(noseGeo, skinMat);
  noseMesh.position.set(0, -0.038, 0.214);
  headGroup.add(noseMesh);

  // 3D Sculpted Curved Mustache (when spec.mustache is true)
  if (spec.mustache) {
    const stacheMat = toonMat(spec.hairColor ?? '#2a1a14', { roughness: 0.65 });
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.068, -0.094, 0.198),
      new THREE.Vector3(-0.030, -0.080, 0.216),
      new THREE.Vector3(0.0, -0.078, 0.220),
      new THREE.Vector3(0.030, -0.080, 0.216),
      new THREE.Vector3(0.068, -0.094, 0.198),
    ]);
    const stacheMesh = new THREE.Mesh(new THREE.TubeGeometry(stacheCurve, 18, 0.014, 10, false), stacheMat);
    headGroup.add(stacheMesh);
  }

  // 3D Glossy Panic Sweat Droplets (toggled dynamically via opts.sweat)
  const sweatGroup = new THREE.Group();
  const sweatMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const sweatCoords = [[-0.125, 0.055, 0.188], [0.132, -0.025, 0.186], [0.118, 0.075, 0.185]];
  for (const [sx, sy, sz] of sweatCoords) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), sweatMat);
    drop.scale.set(0.72, 1.38, 0.55);
    drop.position.set(sx, sy, sz);
    sweatGroup.add(drop);
  }
  sweatGroup.visible = false;
  headGroup.add(sweatGroup);

  // Ears (+ optional gold/pearl earrings)
  for (const sd of [-1, 1]) {
    const earGeo = new THREE.SphereGeometry(0.038, 18, 14);
    earGeo.scale(0.50, 1.10, 0.70);
    const ear = withOutline(new THREE.Mesh(earGeo, skinMat), 0.020);
    ear.position.set(sd * 0.210, -0.012, -0.015);
    headGroup.add(ear);
    if (spec.earrings) {
      const stud = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 14, 12),
        toonMat(spec.earringColor ?? '#facc15', { metalness: 0.35, roughness: 0.22 })
      );
      stud.position.set(sd * 0.220, -0.050, 0.005);
      headGroup.add(stud);
    }
  }

  // Optional Round Glasses (with nose bridge + side temple arms!)
  if (spec.glasses) {
    const gMat = toonMat('#18181b', { roughness: 0.22, metalness: 0.35 });
    for (const sd of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.008, 12, 32), gMat);
      rim.position.set(sd * 0.070, 0.008, 0.224);
      rim.rotation.y = sd * 0.20;
      headGroup.add(rim);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.16), gMat);
      temple.position.set(sd * 0.142, 0.012, 0.135);
      temple.rotation.y = sd * 0.32;
      headGroup.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.009, 0.009), gMat);
    bridge.position.set(0, 0.014, 0.228);
    headGroup.add(bridge);
  }

  // Hair (or Helmet) — supports both spec.hairStyle and spec.hair!
  const hairStyle = spec.hairStyle ?? spec.hair ?? 'short';
  if (spec.helmet) {
    const helmColor = typeof spec.helmet === 'string' ? spec.helmet : '#ef4444';
    const helmMat = toonMat(helmColor, { roughness: 0.32, metalness: 0.08 });
    const shell = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.252, 40, 30, 0, Math.PI * 2, 0, Math.PI * 0.52), helmMat), 0.012);
    shell.position.set(0, 0.058, -0.022);
    shell.rotation.x = -0.34;
    headGroup.add(shell);

    const stripe = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 20, -0.14, 0.28, 0, Math.PI * 0.52), toonMat('#fef08a', { roughness: 0.38 }));
    stripe.position.copy(shell.position);
    stripe.rotation.set(-0.34, Math.PI * 0.5, 0);
    headGroup.add(stripe);

    const visor = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.075), toonMat('#27272a', { roughness: 0.28 })), 0.02);
    visor.position.set(0, 0.148, 0.206);
    headGroup.add(visor);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.202, 0.010, 10, 28, Math.PI), toonMat('#18181b'));
    strap.rotation.z = Math.PI;
    strap.position.set(0, -0.028, 0.01);
    headGroup.add(strap);
  } else if (hairStyle !== 'bald') {
    const dome = maybeOutline(new THREE.Mesh(new THREE.SphereGeometry(0.228, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat), 0.007);
    dome.position.set(0, 0.044, -0.036);
    dome.rotation.x = -0.44;
    headGroup.add(dome);
    // Natural curved temple sideburns (matches Sunil/Chintu/Sunita in RQItA4oGR2E!)
    for (const sd of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.068, 8, 12), hairMat);
      sideburn.position.set(sd * 0.194, 0.030, 0.032);
      sideburn.rotation.z = sd * 0.16;
      headGroup.add(sideburn);
    }
    if (hairStyle === 'bun') {
      const bun = maybeOutline(new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 18), hairMat), 0.010);
      bun.position.set(0, 0.01, -0.244);
      headGroup.add(bun);
    } else if (hairStyle === 'front_braid') {
      for (let i = 0; i < 6; i++) {
        const seg = maybeOutline(new THREE.Mesh(new THREE.SphereGeometry(0.035 - i * 0.002, 16, 12), hairMat), 0.008);
        seg.position.set(-0.148 - i * 0.003, -0.08 - i * 0.055, 0.088 + i * 0.010);
        headGroup.add(seg);
        if (i === 1 || i === 4) {
          const tie = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.008, 8, 16), toonMat('#eab308', { roughness: 0.35 }));
          tie.rotation.x = Math.PI * 0.5;
          tie.position.copy(seg.position);
          headGroup.add(tie);
        }
      }
    } else if (hairStyle === 'spiky_kid') {
      // Glossy sculpted spiky hair tufts rising clearly above forehead hairline (matches kissa_labs!)
      const spikes = [
        [-0.085, 0.235, 0.055, 0.42, 0.16],
        [-0.028, 0.260, 0.075, 0.18, 0.19],
        [ 0.032, 0.265, 0.068, -0.14, 0.20],
        [ 0.088, 0.240, 0.045, -0.42, 0.16],
        [ 0.005, 0.255, -0.010, -0.05, 0.17],
      ];
      for (const [sx, sy, sz, rz, sh] of spikes) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, sh, 16), hairMat);
        tuft.position.set(sx, sy, sz);
        tuft.rotation.z = rz;
        tuft.rotation.x = -0.15;
        headGroup.add(tuft);
      }
    } else if (hairStyle === 'curly') {
      const puffs = [[-0.16,0.14,0.02,0.076],[-0.07,0.20,0.04,0.080],[0.04,0.21,0.05,0.082],[0.15,0.15,0.02,0.076],[-0.20,0.06,-0.04,0.070],[0.20,0.06,-0.04,0.070]];
      for (const [px, py, pz, pr] of puffs) {
        const p = withOutline(new THREE.Mesh(new THREE.SphereGeometry(pr, 20, 16), hairMat), 0.018);
        p.position.set(px, py, pz);
        headGroup.add(p);
      }
    }
  }

  // Soft Warm Backlight Halo behind Head (signature dreamy glow!)
  if (spec.halo !== false) {
    const haloTex = makeCanvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 195, 130, 0.32)');
      g.addColorStop(1, 'rgba(255, 195, 130, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false }));
    halo.scale.set(0.85, 0.85, 1);
    halo.position.set(0, 0.04, -0.18);
    headGroup.add(halo);
  }
  root.add(headGroup);

  // --- ARTICULATED SMOOTH-SHOULDER ARMS WITH 5-FINGER HANDS ---
  const arms = {};
  for (const [k, sd] of [['L', -1], ['R', 1]]) {
    const sh = new THREE.Group();
    sh.position.set(sd * 0.175, 1.25, 0);
    // Smooth spherical shoulder cap so arm flows organically from torso!
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 16, 14), topMat);
    sh.add(shCap);
    const upper = maybeOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.20, 14, 20), topMat), 0.010);
    upper.position.y = -0.12;
    sh.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.235;
    const foreMat = (spec.wear === 'saree') ? skinMat : topMat;
    const fore = maybeOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.18, 14, 20), foreMat), 0.010);
    fore.position.y = -0.11;
    elbow.add(fore);

    if (spec.cuffColor) {
      const cuff = maybeOutline(new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.013, 12, 22), toonMat(spec.cuffColor, { roughness: 0.62 })), 0.010);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.y = -0.195;
      elbow.add(cuff);
    }

    if (spec.bangles) {
      for (let b = 0; b < 3; b++) {
        const bg = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.0065, 10, 20), toonMat(b % 2 ? '#facc15' : '#16a34a'));
        bg.rotation.x = Math.PI * 0.5;
        bg.position.y = -0.175 + b * 0.014;
        elbow.add(bg);
      }
    }

    const hand = buildHand(skinMat, sd, spec.handPose ?? 'relax');
    hand.position.y = -0.228;
    elbow.add(hand);
    sh.add(elbow);
    root.add(sh);
    arms[k] = { shoulder: sh, elbow, hand };
  }

  // Soft Ground Ambient Occlusion Contact Shadow (characters NEVER look floating!)
  addContactShadow(root, 0.34, 0.24);

  // Controller API: updates pose + redraws seamless Dynamic Vector Face Texture!
  root.userData.setPose = (t, opts = {}) => {
    const mood = opts.mood ?? 'normal';
    const act = opts.act ?? 'idle';
    let mouthOpen = opts.mouthOpen ?? 0;
    if (opts.speaking) {
      // Natural syllable-modulated speech floor so lips NEVER freeze shut on soft words!
      const syl = 0.24 + 0.36 * Math.abs(Math.sin(t * 15.2 + Math.sin(t * 4.3)));
      mouthOpen = Math.min(1.0, Math.max(mouthOpen * 1.55, syl));
    }
    const blink = opts.blink ?? ((t % 3.9) > 3.78 ? 1 : 0);

    drawVectorFace(faceCtx, 1024, 512, spec, {
      mood,
      mouthOpen,
      blink,
      tears: Boolean(opts.tears),
      gazeX: opts.gazeX ?? 0,
      gazeY: opts.gazeY ?? 0,
    });
    faceTex.needsUpdate = true;

    sweatGroup.visible = Boolean(opts.sweat);
    root.position.y = (opts.y ?? 0) + Math.sin(t * 2.8) * 0.004;

    // Seated 90-degree thigh posture for cars/chairs!
    const seatRot = opts.seated ? -Math.PI * 0.48 : 0;
    for (const lp of legPivots) lp.rotation.x = seatRot;

    if (act === 'plead_hands') {
      // Exact 0:06 Chintu pose: BOTH forearms raised in front of chest with palms facing inward!
      arms.R.shoulder.rotation.set(-0.68, -0.22, 0.18);
      arms.R.elbow.rotation.set(-1.32, 0, -0.25);
      arms.L.shoulder.rotation.set(-0.68, 0.22, -0.18);
      arms.L.elbow.rotation.set(-1.32, 0, 0.25);
    } else if (act === 'chest_clutch') {
      // Exact kissa_labs frightened child pose: right hand clutched to chest, left bent at side!
      arms.R.shoulder.rotation.set(-0.68, -0.35, -0.35);
      arms.R.elbow.rotation.set(-1.35, 0, -0.45);
      arms.L.shoulder.rotation.set(-0.22, 0.15, -0.28);
      arms.L.elbow.rotation.set(-0.85, 0, 0.20);
    } else if (act === 'hand_mouth') {
      // Shocked gasp pose: hand raised near mouth!
      arms.R.shoulder.rotation.set(-1.15, -0.22, -0.32);
      arms.R.elbow.rotation.set(-1.35, 0, -0.25);
      arms.L.shoulder.rotation.set(-0.20, 0, -0.18);
      arms.L.elbow.rotation.set(-0.45, 0, 0);
    } else if (act === 'comfort_shoulder') {
      arms.R.shoulder.rotation.set(-0.72, -0.25, 0.35);
      arms.R.elbow.rotation.set(-0.75, 0, 0);
      arms.L.shoulder.rotation.set(-0.45, 0.15, -0.20);
      arms.L.elbow.rotation.set(-0.65, 0, 0);
    } else if (act === 'clap') {
      arms.L.shoulder.rotation.set(-0.75, 0.38, 0.25);
      arms.L.elbow.rotation.set(-1.15, 0, 0.22);
      arms.R.shoulder.rotation.set(-0.75, -0.38, -0.25);
      arms.R.elbow.rotation.set(-1.15, 0, -0.22);
    } else if (act === 'point_left') {
      arms.L.shoulder.rotation.set(-0.35, 0.2, -1.25);
      arms.L.elbow.rotation.set(-0.2, 0, 0);
      arms.R.shoulder.rotation.set(-0.55, -0.2, 0.25);
      arms.R.elbow.rotation.set(-0.6, 0, 0);
    } else if (act === 'steer' || act === 'ride') {
      arms.L.shoulder.rotation.set(-0.88, 0.14, -0.14);
      arms.L.elbow.rotation.set(-0.52, 0, 0);
      arms.R.shoulder.rotation.set(-0.88, -0.14, 0.14);
      arms.R.elbow.rotation.set(-0.52, 0, 0);
    } else if (act === 'shift_gear') {
      arms.L.shoulder.rotation.set(-0.88, 0.14, -0.14);
      arms.L.elbow.rotation.set(-0.52, 0, 0);
      arms.R.shoulder.rotation.set(-0.52, -0.32, 0.58);
      arms.R.elbow.rotation.set(-0.48, 0, -0.18);
    } else if (act === 'stop_hand') {
      // Open 5-finger palm raised up on LEFT side of frame (matches Anamika at 0:13.8!)
      arms.L.shoulder.rotation.set(-1.15, 0.20, -0.36);
      arms.L.elbow.rotation.set(-1.25, 0, 0.18);
      arms.R.shoulder.rotation.set(-0.28, 0, 0.16);
      arms.R.elbow.rotation.set(-0.45, 0, 0);
    } else if (act === 'point_up') {
      arms.R.shoulder.rotation.set(-1.45, 0, 0.28);
      arms.R.elbow.rotation.set(-0.85, 0, 0);
      arms.L.shoulder.rotation.set(-0.25, 0, -0.14);
      arms.L.elbow.rotation.set(-0.35, 0, 0);
    } else if (act === 'hold_bottle') {
      arms.L.shoulder.rotation.set(-0.82, 0.14, -0.14);
      arms.L.elbow.rotation.set(-0.50, 0, 0);
      arms.R.shoulder.rotation.set(-1.02, -0.25, -0.12);
      arms.R.elbow.rotation.set(-0.95, 0, 0);
    } else if (act === 'panic') {
      arms.L.shoulder.rotation.set(-2.3, 0, -0.42);
      arms.L.elbow.rotation.set(-1.05, 0, 0);
      arms.R.shoulder.rotation.set(-2.3, 0, 0.42);
      arms.R.elbow.rotation.set(-1.05, 0, 0);
    } else if (act === 'hips') {
      arms.L.shoulder.rotation.set(0, 0, -0.62);
      arms.L.elbow.rotation.set(0, 0, 0.92);
      arms.R.shoulder.rotation.set(0, 0, 0.62);
      arms.R.elbow.rotation.set(0, 0, -0.92);
    } else if (act === 'talk') {
      const w = Math.sin(t * 6.0) * 0.20;
      arms.R.shoulder.rotation.set(-0.60 + w, 0, 0.18);
      arms.R.elbow.rotation.set(-0.80, 0, 0);
      arms.L.shoulder.rotation.set(-0.50 - w, 0, -0.18);
      arms.L.elbow.rotation.set(-0.70, 0, 0);
    } else {
      arms.L.shoulder.rotation.set(0.06, 0, -0.12);
      arms.L.elbow.rotation.set(-0.16, 0, 0);
      arms.R.shoulder.rotation.set(0.06, 0, 0.12);
      arms.R.elbow.rotation.set(-0.16, 0, 0);
    }
  };

  return root;
}

export function setupCinematicLights(scene, mood = 'night_amber') {
  const THREE = window.THREE;
  const presets = {
    night_amber: { sky: 0x0b1530, fog: 0x0e1c3f, fogD: 0.018, hemiTop: 0x4b6cb7, hemiBot: 0x161224, keyCol: 0xffa64d, keyInt: 2.85, fillCol: 0x93c5fd, fillInt: 0.14, rimCol: 0x7dd3fc, rimInt: 2.45 },
    indoor_warm: { sky: 0x1a1e30, fog: 0x1e2236, fogD: 0.018, hemiTop: 0xffe4bc, hemiBot: 0x543c2e, keyCol: 0xffc982, keyInt: 2.40, fillCol: 0xfff0d4, fillInt: 0.95, rimCol: 0x60a5fa, rimInt: 1.10 },
    car_interior: { sky: 0x0a1024, fog: 0x0d1630, fogD: 0.025, hemiTop: 0x4b6399, hemiBot: 0x1e1824, keyCol: 0xffb05c, keyInt: 2.20, fillCol: 0x93c5fd, fillInt: 0.65, rimCol: 0xfde047, rimInt: 1.25 },
    day: { sky: 0x7cc0e3, fog: 0xc4e2f2, fogD: 0.024, hemiTop: 0xf0f9ff, hemiBot: 0x6b7c5e, keyCol: 0xffe6b8, keyInt: 2.35, fillCol: 0xfff3de, fillInt: 0.95, rimCol: 0x38bdf8, rimInt: 1.25 },
  };
  const p = presets[mood] || presets.night_amber;
  scene.background = new THREE.Color(p.sky);
  scene.fog = new THREE.FogExp2(p.fog, p.fogD);

  const hemi = new THREE.HemisphereLight(p.hemiTop, p.hemiBot, 0.48);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(p.keyCol, p.keyInt);
  key.position.set(-3.4, 3.6, 3.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const faceFill = new THREE.DirectionalLight(p.fillCol, p.fillInt);
  faceFill.position.set(2.2, 1.4, 4.2);
  scene.add(faceFill);

  const rim = new THREE.DirectionalLight(p.rimCol, p.rimInt);
  rim.position.set(4.2, 3.4, -3.6);
  scene.add(rim);

  return { hemi, key, faceFill, rim };
}

export function addLightShaft(scene, pos, rotZ = -0.35, width = 0.55, height = 3.2, color = '#fff0c2', opacity = 0.14) {
  const THREE = window.THREE;
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.set(...pos);
  beam.rotation.z = rotZ;
  scene.add(beam);
  return beam;
}

export function createPhoneProp(screenText = '112', bgHex = '#a855f7', glowHex = '#c084fc') {
  const THREE = window.THREE;
  const g = new THREE.Group();
  g.add(withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.175, 0.014), toonMat(bgHex, { roughness: 0.35 })), 0.025));
  const camLens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 16), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  camLens.position.set(0.018, 0.052, 0.008);
  g.add(camLens);
  const tex = makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bgHex; ctx.fillRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 78px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(screenText, w / 2, h / 2);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.158), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.z = -0.008;
  screen.rotation.y = Math.PI;
  g.add(screen);
  const pt = new THREE.PointLight(new THREE.Color(glowHex), 1.4, 1.4);
  pt.position.set(0, 0, -0.14);
  g.add(pt);
  return g;
}

export function createSignboard(title, subtitle = '', bgHex = '#facc15', fgHex = '#1e3a8a', borderHex = '#ef4444') {
  const THREE = window.THREE;
  const tex = makeCanvasTexture(512, 192, (ctx, w, h) => {
    ctx.fillStyle = bgHex; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = borderHex; ctx.lineWidth = 14; ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = fgHex; ctx.font = '900 58px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, subtitle ? 86 : 112);
    if (subtitle) {
      ctx.fillStyle = borderHex; ctx.font = 'bold 30px sans-serif';
      ctx.fillText(subtitle, w / 2, 144);
    }
  });
  return withOutline(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.08), [
    toonMat('#1e293b'), toonMat('#1e293b'), toonMat('#1e293b'), toonMat('#1e293b'),
    new THREE.MeshBasicMaterial({ map: tex }), toonMat('#1e293b')
  ]), 0.012);
}

// ============================================================================
// 10 CINEMA-3D RENDERING UPGRADES (HDRI, Clearcoat, AO, Displacement,
// Roughness Maps, Reflective Water, Particles, Volumetric Cones & Grading)
// ============================================================================

/**
 * 1. Procedural HDRI Environment Map (PMREM) — real sky/horizon reflections on
 *    cars, helmets, wet roads, water, brass, and glass (zero external .hdr files!)
 */
export function setupProceduralHDRI(renderer, scene, mood = 'night_amber') {
  const THREE = window.THREE;
  const palettes = {
    night_amber: ['#060c24', '#162854', '#d97706', '#1c1926'],
    indoor_warm: ['#262335', '#52433c', '#ffcf87', '#2b2422'],
    day: ['#2563eb', '#93c5fd', '#fff3cc', '#4b5e43'],
    dusk: ['#1e1b4b', '#7c2d12', '#fb923c', '#1f2937'],
  };
  const [zenith, mid, horizon, ground] = palettes[mood] || palettes.night_amber;
  const tex = makeCanvasTexture(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, zenith);
    g.addColorStop(0.38, mid);
    g.addColorStop(0.52, horizon);
    g.addColorStop(0.62, ground);
    g.addColorStop(1.0, '#090b12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Bright sun/lamp specular lobe for glossy clearcoat reflections
    const sg = ctx.createRadialGradient(w * 0.72, h * 0.36, 4, w * 0.72, h * 0.36, 64);
    sg.addColorStop(0, 'rgba(255, 245, 215, 0.95)');
    sg.addColorStop(1, 'rgba(255, 245, 215, 0.0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
  });
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(tex);
  scene.environment = envRT.texture;
  pmrem.dispose();
  return envRT.texture;
}

/**
 * 2. Showroom Clearcoat Material (for cars, scooters, helmets, glass, brass)
 */
export function clearcoatMat(color, opts = {}) {
  const THREE = window.THREE;
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness ?? 0.22,
    metalness: opts.metalness ?? 0.15,
    clearcoat: opts.clearcoat ?? 1.0,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.10,
    reflectivity: 0.9,
    map: opts.map ?? null,
    roughnessMap: opts.roughnessMap ?? null,
    displacementMap: opts.displacementMap ?? null,
    displacementScale: opts.displacementScale ?? 0.0,
    envMapIntensity: opts.envMapIntensity ?? 1.35,
  });
}

/**
 * 3. Ambient Occlusion Contact Shadow — grounds characters, tires & furniture
 */
export function addContactShadow(parent, rx = 0.36, rz = 0.26, opacity = 0.52) {
  const THREE = window.THREE;
  const tex = makeCanvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    g.addColorStop(0, `rgba(6, 8, 16, ${opacity})`);
    g.addColorStop(0.55, `rgba(6, 8, 16, ${opacity * 0.45})`);
    g.addColorStop(1, 'rgba(6, 8, 16, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = 0.012;
  parent.add(mesh);
  return mesh;
}

/**
 * 4 & 5. Procedural Displacement + Roughness Maps (tire tracks, wet puddles, ripples)
 */
export function makeSurfaceMaps(type = 'wet_road', repeat = 4) {
  const disp = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    if (type === 'tire_tracks') {
      ctx.fillStyle = '#383838';
      ctx.fillRect(w * 0.24, 0, w * 0.14, h);
      ctx.fillRect(w * 0.62, 0, w * 0.14, h);
      ctx.strokeStyle = '#555555';
      ctx.lineWidth = 4;
      for (let y = 0; y < h; y += 16) {
        ctx.beginPath(); ctx.moveTo(w * 0.24, y); ctx.lineTo(w * 0.38, y + 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.62, y); ctx.lineTo(w * 0.76, y + 6); ctx.stroke();
      }
    } else {
      for (let i = 0; i < 180; i++) {
        const x = (i * 73) % w, y = (i * 137) % h, r = 6 + (i % 18);
        ctx.fillStyle = i % 2 ? 'rgba(210,210,210,0.22)' : 'rgba(55,55,55,0.22)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }, repeat, repeat);

  // Wet patches = dark (low roughness = shiny), dry patches = bright (high roughness = matte)
  const rough = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = (i * 97) % w, y = (i * 61) % h, rx = 18 + (i % 28), ry = 12 + (i % 22);
      const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
      g.addColorStop(0, '#1e1e1e');
      g.addColorStop(1, 'rgba(212,212,212,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }
  }, repeat, repeat);

  return { displacementMap: disp, roughnessMap: rough };
}

/**
 * 6. Mirror-Like Reflective Water Plane (uses HDRI environment + clearcoat)
 */
export function createReflectiveWater(w = 60, d = 60, color = '#0c5c75') {
  const THREE = window.THREE;
  const { displacementMap } = makeSurfaceMaps('ripples', 8);
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    displacementMap,
    displacementScale: 0.06,
    transparent: true,
    opacity: 0.86,
    envMapIntensity: 1.8,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 48, 48), mat);
  water.rotation.x = -Math.PI * 0.5;
  return water;
}

/**
 * 7. Dynamic 3D Particle System (rain, dust, sparks, steam, splash)
 */
export function createParticleSystem(scene, type = 'dust', count = 160, bounds = [6, 4, 6]) {
  const THREE = window.THREE;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * bounds[0];
    pos[i * 3 + 1] = Math.random() * bounds[1];
    pos[i * 3 + 2] = (Math.random() - 0.5) * bounds[2];
    vel[i * 3] = type === 'sparks' ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * 0.15;
    vel[i * 3 + 1] = type === 'rain' ? -5.5 : (type === 'steam' ? 0.65 : (type === 'sparks' ? 1.2 : 0.12));
    vel[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const colorMap = { rain: '#bae6fd', dust: '#fde68a', sparks: '#fb923c', steam: '#e2e8f0', splash: '#7dd3fc' };
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(colorMap[type] || '#fde68a'),
    size: type === 'rain' ? 0.045 : (type === 'steam' ? 0.18 : 0.055),
    transparent: true,
    opacity: type === 'steam' ? 0.28 : 0.72,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData.update = (t) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3] = ((pos[i * 3] + vel[i * 3] * t + bounds[0] * 0.5) % bounds[0] + bounds[0]) % bounds[0] - bounds[0] * 0.5;
      arr[i * 3 + 1] = ((pos[i * 3 + 1] + vel[i * 3 + 1] * t) % bounds[1] + bounds[1]) % bounds[1];
      arr[i * 3 + 2] = ((pos[i * 3 + 2] + vel[i * 3 + 2] * t + bounds[2] * 0.5) % bounds[2] + bounds[2]) % bounds[2] - bounds[2] * 0.5;
    }
    geo.attributes.position.needsUpdate = true;
  };
  scene.add(pts);
  return pts;
}

/**
 * 8. Volumetric Headlight / Streetlamp / Torch Cone (cuts dramatically through mist!)
 */
export function addVolumetricCone(scene, pos, targetPos, radius = 0.85, color = '#fff2c2', opacity = 0.18) {
  const THREE = window.THREE;
  const a = new THREE.Vector3(...pos);
  const b = new THREE.Vector3(...targetPos);
  const len = a.distanceTo(b);
  const geo = new THREE.ConeGeometry(radius, len, 24, 1, true);
  geo.translate(0, -len * 0.5, 0);
  geo.rotateX(-Math.PI * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.position.copy(a);
  cone.lookAt(b);
  scene.add(cone);
  return cone;
}

/**
 * 9. Soft Beveled / Rounded Box Geometry (Blender Bevel-Modifier look for cars, doors,
 *    bumpers, roofs, furniture & props — NEVER sharp boxy Minecraft cubes!)
 */
export function createRoundedBox(w, h, d, r = 0.055, segs = 4) {
  const THREE = window.THREE;
  const rad = Math.min(r, w * 0.42, h * 0.42, d * 0.42);
  const hw = w * 0.5 - rad;
  const hh = h * 0.5 - rad;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - rad);
  shape.lineTo(hw, -hh - rad);
  shape.quadraticCurveTo(hw + rad, -hh - rad, hw + rad, -hh);
  shape.lineTo(hw + rad, hh);
  shape.quadraticCurveTo(hw + rad, hh + rad, hw, hh + rad);
  shape.lineTo(-hw, hh + rad);
  shape.quadraticCurveTo(-hw - rad, hh + rad, -hw - rad, hh);
  shape.lineTo(-hw - rad, -hh);
  shape.quadraticCurveTo(-hw - rad, -hh - rad, -hw, -hh - rad);

  const depth = Math.max(0.002, d - rad * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: segs,
    steps: 1,
    bevelSize: rad,
    bevelThickness: rad,
  });
  geo.center();
  return geo;
}
