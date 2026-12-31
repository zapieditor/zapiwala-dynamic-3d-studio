/**
 * Zapiwala Dynamic 3D Studio — High-Craft Three.js 3D Toon Engine (100% Original, MIT)
 * Smooth high-poly sculpted toon characters (real 5-finger hands, canvas-textured expressive eyes,
 * layered hair, procedural fabric patterns, lip-sync), cinematic lighting, volumetric lamps,
 * and broadcast HUD/floating captions.
 *
 * Works with Three.js ES module (import * as THREE from 'three').
 */

export function makeCanvasTexture(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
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
            ctx.arc(x + ox + Math.cos(ang) * 10, y + Math.sin(ang) * 10, 6.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(x + ox, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = accentHex;
        }
      }
    } else if (type === 'tiles') {
      ctx.strokeStyle = 'rgba(20,30,45,0.22)';
      ctx.lineWidth = 4;
      for (let i = 0; i <= w; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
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
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 3;
      for (let x = 0; x < w; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + 6, h * 0.5, x, h);
        ctx.stroke();
      }
    }
  }, repeat, repeat);
}

/**
 * Smooth high-craft stylized material (soft 3D shading + subtle sheen, NEVER flatShading!)
 */
export function toonMat(color, opts = {}) {
  const THREE = window.THREE;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: opts.roughness ?? 0.58,
    metalness: opts.metalness ?? 0.04,
    map: opts.map ?? null,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0.0,
    side: opts.side ?? THREE.FrontSide,
    flatShading: false,
  });
}

/**
 * Adds a crisp smooth inverted-hull ink outline around any mesh.
 */
export function withOutline(mesh, thickness = 0.018, inkHex = '#11101c') {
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
 * Creates a smooth 3D articulated 5-finger hand (NO ball mittens!).
 */
function buildHand(skinMat, side = 1, pose = 'relax') {
  const THREE = window.THREE;
  const g = new THREE.Group();

  // Smooth rounded palm
  const palmGeo = new THREE.SphereGeometry(0.052, 20, 16);
  palmGeo.scale(0.95, 1.05, 0.52);
  const palm = withOutline(new THREE.Mesh(palmGeo, skinMat), 0.06);
  g.add(palm);

  // 4 Fingers (index, middle, ring, pinky)
  const fingerLens = [0.062, 0.068, 0.062, 0.050];
  const fingerXs = [-0.032, -0.011, 0.011, 0.031];
  const curlMap = {
    relax: [0.35, 0.42, 0.48, 0.55],
    open: [0.08, 0.06, 0.08, 0.12],
    point: [0.05, 1.25, 1.35, 1.40],
    fist: [1.35, 1.40, 1.45, 1.45],
    grab: [0.75, 0.80, 0.85, 0.90],
  };
  const curls = curlMap[pose] || curlMap.relax;

  for (let i = 0; i < 4; i++) {
    const fRoot = new THREE.Group();
    fRoot.position.set(fingerXs[i] * side, -0.044, 0.0);
    fRoot.rotation.x = curls[i];
    const fGeo = new THREE.CapsuleGeometry(0.0105, fingerLens[i], 8, 12);
    const fMesh = withOutline(new THREE.Mesh(fGeo, skinMat), 0.09);
    fMesh.position.y = -fingerLens[i] * 0.55;
    fRoot.add(fMesh);
    g.add(fRoot);
  }

  // Articulated Thumb
  const thumb = new THREE.Group();
  thumb.position.set(-0.046 * side, -0.008, 0.018);
  thumb.rotation.z = -0.65 * side;
  thumb.rotation.x = pose === 'fist' ? 0.9 : 0.35;
  const tGeo = new THREE.CapsuleGeometry(0.012, 0.048, 8, 12);
  const tMesh = withOutline(new THREE.Mesh(tGeo, skinMat), 0.09);
  tMesh.position.y = -0.026;
  thumb.add(tMesh);
  g.add(thumb);

  return g;
}

/**
 * Generates an expressive high-res Canvas eye texture (iris, pupil, dual catchlights, eyelids).
 */
function makeEyeTexture(irisHex = '#5c3818', mood = 'normal', blink = false) {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    if (blink) {
      ctx.fillStyle = '#d99a6c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#18121c';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(24, h * 0.55);
      ctx.quadraticCurveTo(w * 0.5, h * 0.68, w - 24, h * 0.55);
      ctx.stroke();
      return;
    }

    const cx = w * 0.5, cy = h * 0.52;
    const irisR = (mood === 'fear' || mood === 'shock') ? 54 : 68;
    const pupilR = (mood === 'fear' || mood === 'shock') ? 26 : 36;

    // Outer iris ring
    ctx.fillStyle = '#1a110b';
    ctx.beginPath(); ctx.arc(cx, cy, irisR + 5, 0, Math.PI * 2); ctx.fill();
    // Colored iris
    const grad = ctx.createRadialGradient(cx, cy - 10, 12, cx, cy, irisR);
    grad.addColorStop(0, irisHex);
    grad.addColorStop(1, '#2c190c');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, irisR, 0, Math.PI * 2); ctx.fill();
    // Pupil
    ctx.fillStyle = '#0e0b10';
    ctx.beginPath(); ctx.arc(cx, cy, pupilR, 0, Math.PI * 2); ctx.fill();
    // Dual glossy catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - irisR * 0.36, cy - irisR * 0.34, irisR * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + irisR * 0.26, cy + irisR * 0.24, irisR * 0.10, 0, Math.PI * 2); ctx.fill();

    // Thick expressive upper lash border
    ctx.strokeStyle = '#140f18';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.45, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }, 1, 1);
}

export const SKIN_PALETTES = {
  india: ['#f0be96', '#e6ad82', '#d89a6e', '#c68458', '#b07046'],
  south_asia: ['#f0be96', '#e6ad82', '#d89a6e', '#c68458', '#b07046'],
  usa_uk: ['#f5cfb8', '#eab896', '#d69972', '#a86b44', '#7a492a'],
  middle_east: ['#ecc09a', '#dfa87e', '#cc9066', '#b5784f'],
  southeast_asia: ['#eab88f', '#dba276', '#c88c60', '#b2754c'],
  latin_america: ['#efc19b', '#e0a97f', '#cb8f64', '#ad7048'],
  east_asia: ['#f6d4bc', '#edc2a2', '#e1ae8a', '#d29b75'],
  africa: ['#9c623c', '#824d2c', '#6a3c20', '#542d16'],
};

/**
 * High-Craft Procedural 3D Toon Character Builder
 */
export function createZapiCharacter(spec = {}) {
  const THREE = window.THREE;
  const root = new THREE.Group();
  const scaleH = (spec.height ?? 1.68) / 1.68;
  root.scale.setScalar(scaleH);

  const regionPalette = SKIN_PALETTES[spec.region ?? 'india'] || SKIN_PALETTES.india;
  const defaultSkin = regionPalette[spec.skinIndex ?? 1] || regionPalette[0];
  const skinMat = toonMat(spec.skin ?? defaultSkin, { roughness: 0.40, metalness: 0.02 });
  const hairTex = makePatternTexture('hair', spec.hairColor ?? '#241712', '#3a241b', 2);
  const hairMat = toonMat(spec.hairColor ?? '#241712', { map: hairTex, roughness: 0.65 });
  const topTex = spec.pattern ? makePatternTexture(spec.pattern, spec.c1 ?? '#1d74d8', spec.c3 ?? '#facc15', 3) : null;
  const topMat = toonMat(spec.c1 ?? '#1d74d8', { map: topTex, roughness: 0.60 });
  const trimMat = toonMat(spec.c3 ?? '#f1f5f9', { roughness: 0.55 });
  const lowMat = toonMat(spec.c2 ?? '#1e3a8a', { roughness: 0.68 });
  const shoeMat = toonMat(spec.shoeColor ?? '#1e202b', { roughness: 0.50 });

  // --- LEGS & SHOES ---
  const legs = {};
  for (const [k, sd] of [['L', -1], ['R', 1]]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sd * 0.115, 0.78, 0);
    const thigh = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.56, 12, 20), lowMat), 0.035);
    thigh.position.y = -0.34;
    legPivot.add(thigh);
    const shoeGeo = new THREE.SphereGeometry(0.082, 20, 16);
    shoeGeo.scale(0.95, 0.58, 1.48);
    const shoe = withOutline(new THREE.Mesh(shoeGeo, shoeMat), 0.04);
    shoe.position.set(0, -0.71, 0.045);
    legPivot.add(shoe);
    root.add(legPivot);
    legs[k] = legPivot;
  }

  // --- SCULPTED TORSO (LatheGeometry = smooth organic curves, ZERO boxy blocks!) ---
  const torsoPts = spec.wear === 'saree' || spec.wear === 'kurti'
    ? [new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.24, 0.02), new THREE.Vector2(0.21, 0.25), new THREE.Vector2(0.17, 0.44), new THREE.Vector2(0.22, 0.58), new THREE.Vector2(0.12, 0.63)]
    : [new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.20, 0.02), new THREE.Vector2(0.21, 0.30), new THREE.Vector2(0.235, 0.54), new THREE.Vector2(0.14, 0.63)];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 32);
  torsoGeo.scale(1.0, 1.0, 0.70);
  const torso = withOutline(new THREE.Mesh(torsoGeo, topMat), 0.024);
  torso.position.y = 0.72;
  root.add(torso);

  // Outfit Details: Hoodie collar & stripe / Saree drape / Kurta placket
  if (spec.wear === 'hoodie') {
    const collar = withOutline(new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.042, 14, 28), topMat), 0.04);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 1.33, 0.0);
    root.add(collar);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.04), trimMat);
    stripe.position.set(0, 1.03, 0.145);
    root.add(stripe);
  } else if (spec.wear === 'saree') {
    const skirtTex = makePatternTexture('floral', spec.c2 ?? '#be123c', spec.c3 ?? '#facc15', 3);
    const skirtMat = toonMat(spec.c2 ?? '#be123c', { map: skirtTex, roughness: 0.62 });
    const skirt = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.72, 32), skirtMat), 0.022);
    skirt.scale.set(1.0, 1.0, 0.76);
    skirt.position.y = 0.44;
    root.add(skirt);
    const pallu = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.44, 10, 18), skirtMat), 0.035);
    pallu.scale.set(1.0, 1.0, 0.38);
    pallu.position.set(0.0, 1.01, 0.135);
    pallu.rotation.z = 0.55;
    root.add(pallu);
  } else if (spec.wear === 'kurti' || spec.wear === 'kurta') {
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.03), trimMat);
    placket.position.set(0, 1.18, 0.148);
    root.add(placket);
  }

  // --- NECK & HIGH-POLY SCULPTED HEAD ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  const neck = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.18, 24), skinMat), 0.04);
  neck.position.set(0, -0.18, 0);
  headGroup.add(neck);

  // Smooth sculpted head sphere (48x36 = ZERO visible polygons!)
  const headGeo = new THREE.SphereGeometry(0.225, 48, 36);
  const posAttr = headGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i), vy = posAttr.getY(i), vz = posAttr.getZ(i);
    // Subtle chin taper + friendly cheek fullness
    const jawTaper = vy < 0 ? (1.0 - 0.14 * Math.min(1, -vy / 0.22)) : 1.0;
    posAttr.setXYZ(i, vx * 0.98 * jawTaper, vy * 1.05, vz * 0.97 * jawTaper);
  }
  headGeo.computeVertexNormals();
  const headMesh = withOutline(new THREE.Mesh(headGeo, skinMat), 0.015);
  headGroup.add(headMesh);

  // Ears (+ optional gold earrings)
  for (const sd of [-1, 1]) {
    const earGeo = new THREE.SphereGeometry(0.042, 20, 16);
    earGeo.scale(0.55, 1.15, 0.72);
    const ear = withOutline(new THREE.Mesh(earGeo, skinMat), 0.04);
    ear.position.set(sd * 0.215, -0.01, -0.015);
    headGroup.add(ear);
    if (spec.earrings) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), toonMat('#facc15', { metalness: 0.6, roughness: 0.25 }));
      stud.position.set(sd * 0.225, -0.052, 0.0);
      headGroup.add(stud);
    }
  }

  // Soft Rounded Sculpted Nose (smooth organic button/bridge — NEVER a pointy cone!)
  const noseGeo = new THREE.CapsuleGeometry(0.020, 0.026, 12, 18);
  const nose = withOutline(new THREE.Mesh(noseGeo, skinMat), 0.045);
  nose.rotation.x = 0.28;
  nose.position.set(0, -0.022, 0.216);
  headGroup.add(nose);

  // Optional Mustache (for Father / Uncle / Guard characters)
  if (spec.mustache) {
    const stacheGrp = new THREE.Group();
    stacheGrp.position.set(0, -0.068, 0.208);
    for (const sd of [-1, 1]) {
      const half = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.058, 8, 14), hairMat), 0.04);
      half.rotation.z = Math.PI * 0.5 - sd * 0.28;
      half.position.set(sd * 0.036, 0, 0);
      stacheGrp.add(half);
    }
    headGroup.add(stacheGrp);
  }

  // Optional Scooter/Bike Helmet with Visor (sits cleanly ABOVE eyebrows!)
  if (spec.helmet) {
    const helmMat = toonMat(typeof spec.helmet === 'string' ? spec.helmet : '#ef4444', { roughness: 0.25, metalness: 0.12 });
    const shell = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.256, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.50), helmMat), 0.016);
    shell.position.set(0, 0.068, -0.024);
    shell.rotation.x = -0.34;
    headGroup.add(shell);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.16, 0.30), toonMat('#fef08a', { roughness: 0.3 }));
    stripe.position.set(0, 0.245, -0.03);
    headGroup.add(stripe);
    const visor = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.07), toonMat('#1f2937', { roughness: 0.2 })), 0.03);
    visor.position.set(0, 0.158, 0.205);
    headGroup.add(visor);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.011, 10, 28, Math.PI), toonMat('#18181b'));
    strap.rotation.z = Math.PI;
    strap.position.set(0, -0.02, 0.01);
    headGroup.add(strap);
  }

  // Expressive Eyes + Brows + Optional Glasses + Bindi
  const eyeTexNormal = makeEyeTexture(spec.eyeColor ?? '#5c3818', spec.mood ?? 'normal', false);
  const eyeMat = new THREE.MeshBasicMaterial({ map: eyeTexNormal });
  const eyes = [];
  const brows = [];
  for (const sd of [-1, 1]) {
    // Front-facing curved eye dome so Canvas UV (0.5, 0.5) points dead-center along +Z!
    const eyeGeo = new THREE.CircleGeometry(0.052, 32);
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sd * 0.076, 0.026, 0.214);
    eye.rotation.y = sd * 0.24;
    headGroup.add(eye);
    // Crisp dark eye outline ring
    const eyeRim = new THREE.Mesh(new THREE.RingGeometry(0.050, 0.057, 32), new THREE.MeshBasicMaterial({ color: 0x140f18, side: THREE.DoubleSide }));
    eyeRim.position.set(sd * 0.076, 0.026, 0.215);
    eyeRim.rotation.y = sd * 0.24;
    headGroup.add(eyeRim);
    eyes.push(eye);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.058, 8, 12), hairMat);
    brow.rotation.z = Math.PI * 0.5 + sd * 0.10;
    brow.position.set(sd * 0.076, 0.102, 0.205);
    headGroup.add(brow);
    brows.push(brow);

    if (spec.glasses) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.008, 12, 28), toonMat('#18181b', { roughness: 0.3 }));
      rim.position.set(sd * 0.080, 0.028, 0.228);
      headGroup.add(rim);
    }
  }
  if (spec.glasses) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.009, 0.009), toonMat('#18181b'));
    bridge.position.set(0, 0.036, 0.228);
    headGroup.add(bridge);
  }
  if (spec.bindi) {
    const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 12), toonMat('#dc2626', { roughness: 0.3 }));
    bindi.scale.set(1, 1, 0.4);
    bindi.position.set(0, 0.095, 0.218);
    headGroup.add(bindi);
  }

  // Expressive Unified Lip-Sync Mouth (animated lips + inner cavity + upper teeth + tongue)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.105, 0.204);
  const lipColor = spec.lipColor ?? (spec.bindi || spec.earrings ? '#c44b45' : '#994b3c');
  const lipRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0085, 12, 24), toonMat(lipColor, { roughness: 0.42 }));
  lipRing.scale.set(1.15, 0.20, 0.45);
  mouthGroup.add(lipRing);
  const mouthInner = new THREE.Mesh(new THREE.SphereGeometry(0.031, 20, 16), toonMat('#380b14', { roughness: 0.85 }));
  mouthInner.scale.set(1.08, 0.14, 0.28);
  mouthInner.position.z = -0.002;
  mouthGroup.add(mouthInner);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.010, 0.008), toonMat('#f8fafc', { roughness: 0.25 }));
  teeth.position.set(0, 0.014, 0.006);
  teeth.visible = false;
  mouthGroup.add(teeth);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), toonMat('#d96b75', { roughness: 0.5 }));
  tongue.scale.set(1.1, 0.45, 0.4);
  tongue.position.set(0, -0.015, 0.004);
  tongue.visible = false;
  mouthGroup.add(tongue);
  headGroup.add(mouthGroup);

  // Layered Volumetric Hair (clean hairline ABOVE forehead & eyebrows!)
  const hairGroup = new THREE.Group();
  const hStyle = spec.hairStyle ?? 'curly';
  if (hStyle !== 'bald') {
    const dome = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.236, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat), 0.018);
    dome.position.set(0, 0.032, -0.028);
    dome.rotation.x = -0.36;
    hairGroup.add(dome);
  }
  if (hStyle === 'curly') {
    const puffs = [[-0.17,0.14,0.03,0.082],[-0.08,0.21,0.05,0.086],[0.04,0.22,0.06,0.088],[0.15,0.16,0.03,0.082],[-0.21,0.06,-0.04,0.076],[0.21,0.06,-0.04,0.076],[0,0.17,-0.14,0.098]];
    for (const [px, py, pz, pr] of puffs) {
      const p = withOutline(new THREE.Mesh(new THREE.SphereGeometry(pr, 20, 16), hairMat), 0.03);
      p.position.set(px, py, pz);
      hairGroup.add(p);
    }
  } else if (hStyle === 'bun') {
    const bun = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 18), hairMat), 0.035);
    bun.position.set(0, 0.02, -0.255);
    hairGroup.add(bun);
  } else if (hStyle === 'braid') {
    for (let i = 0; i < 4; i++) {
      const seg = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.058 - i * 0.008, 18, 14), hairMat), 0.04);
      seg.position.set(0.08, -0.06 - i * 0.085, -0.19);
      hairGroup.add(seg);
    }
  }
  headGroup.add(hairGroup);
  root.add(headGroup);

  // --- ARTICULATED ARMS WITH 5-FINGER HANDS ---
  const arms = {};
  for (const [k, sd] of [['L', -1], ['R', 1]]) {
    const sh = new THREE.Group();
    sh.position.set(sd * 0.235, 1.28, 0);
    const upper = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.22, 12, 18), topMat), 0.04);
    upper.position.y = -0.13;
    sh.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    const foreMat = (spec.wear === 'saree') ? skinMat : topMat;
    const fore = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.20, 12, 18), foreMat), 0.045);
    fore.position.y = -0.12;
    elbow.add(fore);

    if (spec.bangles) {
      for (let b = 0; b < 3; b++) {
        const bg = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.007, 10, 20), toonMat(b % 2 ? '#facc15' : '#dc2626'));
        bg.rotation.x = Math.PI * 0.5;
        bg.position.y = -0.20 + b * 0.016;
        elbow.add(bg);
      }
    }

    const hand = buildHand(skinMat, sd, spec.handPose ?? 'relax');
    hand.position.y = -0.255;
    elbow.add(hand);
    sh.add(elbow);
    root.add(sh);
    arms[k] = { shoulder: sh, elbow, hand };
  }

  // Controller API for animation & lip-sync
  root.userData.setPose = (t, opts = {}) => {
    const mood = opts.mood ?? 'normal';
    const act = opts.act ?? 'idle';
    const mouthOpen = opts.mouthOpen ?? 0;

    // Breathing
    root.position.y = (opts.y ?? 0) + Math.sin(t * 2.8) * 0.008;
    // Unified viseme lip-sync (lips + cavity move together cleanly; closed mouth when silent)
    const m = mouthOpen < 0.08 ? 0 : Math.min(1.0, mouthOpen);
    const open = Math.min(1.05, m * 0.92 + (mood === 'shock' ? 0.55 : 0));
    const wScale = 1.18 - open * 0.26;
    const hScale = 0.14 + open * 0.88;
    lipRing.scale.set(wScale, Math.max(0.16, hScale), 0.45);
    mouthInner.scale.set(wScale * 0.94, Math.max(0.08, hScale * 0.90), 0.28);
    mouthInner.visible = open > 0.06;
    teeth.visible = open > 0.28;
    teeth.position.y = 0.008 + open * 0.014;
    tongue.visible = open > 0.42;
    tongue.position.y = -0.008 - open * 0.012;

    // Eyebrows by mood
    brows.forEach((br, idx) => {
      const sd = idx === 0 ? -1 : 1;
      br.rotation.z = Math.PI * 0.5 + (mood === 'angry' ? -0.32 * sd : (mood === 'fear' || mood === 'worry' ? 0.28 * sd : 0.08 * sd));
      br.position.y = (mood === 'fear' || mood === 'shock') ? 0.118 : 0.102;
    });

    // Expressive arm poses
    if (act === 'reach') {
      arms.R.shoulder.rotation.set(-1.35, 0, 0.12);
      arms.R.elbow.rotation.set(-0.25, 0, 0);
      arms.L.shoulder.rotation.set(0.15, 0, -0.22);
    } else if (act === 'panic') {
      arms.L.shoulder.rotation.set(-2.35, 0, -0.45);
      arms.L.elbow.rotation.set(-1.1, 0, 0);
      arms.R.shoulder.rotation.set(-2.35, 0, 0.45);
      arms.R.elbow.rotation.set(-1.1, 0, 0);
    } else if (act === 'hips') {
      arms.L.shoulder.rotation.set(0, 0, -0.65);
      arms.L.elbow.rotation.set(0, 0, 0.95);
      arms.R.shoulder.rotation.set(0, 0, 0.65);
      arms.R.elbow.rotation.set(0, 0, -0.95);
    } else if (act === 'stop') {
      arms.R.shoulder.rotation.set(-1.25, 0.25, 0.15);
      arms.R.elbow.rotation.set(-0.2, 0, 0);
      arms.L.shoulder.rotation.set(-1.1, -0.2, -0.15);
    } else if (act === 'talk') {
      const wave = Math.sin(t * 6.5) * 0.22;
      arms.R.shoulder.rotation.set(-0.65 + wave, 0, 0.2);
      arms.R.elbow.rotation.set(-0.85, 0, 0);
      arms.L.shoulder.rotation.set(-0.55 - wave, 0, -0.2);
      arms.L.elbow.rotation.set(-0.75, 0, 0);
    } else {
      arms.L.shoulder.rotation.set(0.08, 0, -0.14);
      arms.L.elbow.rotation.set(-0.18, 0, 0);
      arms.R.shoulder.rotation.set(0.08, 0, 0.14);
      arms.R.elbow.rotation.set(-0.18, 0, 0);
    }
  };

  return root;
}

/**
 * Standard Cinematic 4-Point + Warm Amber / Deep Indigo Lighting Presets
 */
export function setupCinematicLights(scene, mood = 'night_amber') {
  const THREE = window.THREE;
  const presets = {
    night_amber: { sky: 0x09112b, fog: 0x0f1c42, fogD: 0.028, hemiTop: 0x5c7bc9, hemiBot: 0x261724, keyCol: 0xffb86c, keyInt: 2.35, fillCol: 0xffd7a8, fillInt: 0.85, rimCol: 0x38bdf8, rimInt: 1.45 },
    indoor_warm: { sky: 0x1a1d2e, fog: 0x1e2236, fogD: 0.018, hemiTop: 0xffe4bc, hemiBot: 0x543c2e, keyCol: 0xffc982, keyInt: 2.40, fillCol: 0xfff0d4, fillInt: 0.95, rimCol: 0x60a5fa, rimInt: 1.10 },
    car_interior: { sky: 0x0a1024, fog: 0x0d1630, fogD: 0.025, hemiTop: 0x4b6399, hemiBot: 0x1e1824, keyCol: 0xffb05c, keyInt: 2.20, fillCol: 0x93c5fd, fillInt: 0.65, rimCol: 0xfde047, rimInt: 1.25 },
    day: { sky: 0x7cc0e3, fog: 0xc4e2f2, fogD: 0.024, hemiTop: 0xf0f9ff, hemiBot: 0x6b7c5e, keyCol: 0xffe6b8, keyInt: 2.35, fillCol: 0xfff3de, fillInt: 0.95, rimCol: 0x38bdf8, rimInt: 1.25 },
  };
  const p = presets[mood] || presets.night_amber;
  scene.background = new THREE.Color(p.sky);
  scene.fog = new THREE.FogExp2(p.fog, p.fogD);

  const hemi = new THREE.HemisphereLight(p.hemiTop, p.hemiBot, 1.15);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(p.keyCol, p.keyInt);
  key.position.set(2.8, 4.6, 5.0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const faceFill = new THREE.DirectionalLight(p.fillCol, p.fillInt);
  faceFill.position.set(-1.6, 2.0, 5.2);
  scene.add(faceFill);

  const rim = new THREE.DirectionalLight(p.rimCol, p.rimInt);
  rim.position.set(-3.2, 3.8, -3.8);
  scene.add(rim);

  return { hemi, key, faceFill, rim };
}

/**
 * Volumetric Diagonal Light Shaft (car window beam / streetlamp cone)
 */
export function addLightShaft(scene, pos, rotZ = -0.35, width = 0.55, height = 3.2, color = '#fff0c2', opacity = 0.14) {
  const THREE = window.THREE;
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  beam.position.set(...pos);
  beam.rotation.z = rotZ;
  scene.add(beam);
  return beam;
}

/**
 * Glowing 3D Smartphone Prop (casts real colored PointLight onto face & fingers!)
 */
export function createPhoneProp(screenText = '112', bgHex = '#a855f7', glowHex = '#c084fc') {
  const THREE = window.THREE;
  const g = new THREE.Group();
  const body = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.175, 0.014), toonMat(bgHex, { roughness: 0.25 })), 0.04);
  g.add(body);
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

/**
 * Glowing Background Shop Signboard (adds authentic street depth & color pop)
 */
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
  const board = withOutline(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.08), [
    toonMat('#1e293b'), toonMat('#1e293b'), toonMat('#1e293b'), toonMat('#1e293b'),
    new THREE.MeshBasicMaterial({ map: tex }), toonMat('#1e293b')
  ]), 0.015);
  return board;
}
