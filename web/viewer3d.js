// FLUX 3D venue viewer — procedural schematic, NOT a photo or floor plan.
// Every scene is generated from the venue record (categories, venue_type,
// status) with simple geometry. No interior, capacity, layout, hours or
// rates are claimed — those are not in venues.json and are not invented.
// If Three.js CDN fails, the caller falls back to a 2D schematic.

export function venuePalette(v) {
  const cats = v.categories || [];
  if (cats.includes('burlesque') || cats.includes('cabaret')) return { accent: 0xc0392b, accent2: 0xd4af37, floor: 0x2a1a1a, light: 0xffcc80 };
  if (cats.includes('go-go')) return { accent: 0xe91e63, accent2: 0xf48fb1, floor: 0x1a1a2a, light: 0xff6ec7 };
  if (cats.includes('dance-night')) return { accent: 0x7c4dff, accent2: 0x00e5ff, floor: 0x12121e, light: 0x9d8cff };
  if (cats.includes('queer-nightlife')) return { accent: 0xff4081, accent2: 0x69f0ae, floor: 0x1a1a24, light: 0xff80ab };
  return { accent: 0x607d8b, accent2: 0xffcc80, floor: 0x1e1e1e, light: 0xffffff };
}

export function describeScene(v) {
  const cats = (v.categories || []).join(', ');
  const parts = [];
  parts.push(`A stylised 3D schematic of a ${v.venue_type || 'venue'} in ${v.neighborhood || v.borough}.`);
  if ((v.categories || []).includes('go-go')) parts.push('Go-go staging: raised stage with two poles and podium boxes.');
  if ((v.categories || []).includes('burlesque')) parts.push('Burlesque staging: round stage, red curtains and gold trim.');
  if ((v.categories || []).includes('cabaret')) parts.push('Cabaret staging: small stage with candle tables in front.');
  if ((v.categories || []).includes('dance-night')) parts.push('Dance floor with disco ball, speaker stacks and coloured lighting.');
  if ((v.categories || []).includes('queer-nightlife')) parts.push('Bar with rainbow light strips.');
  if (v.venue_type === 'theater') parts.push('Raked seating rows face the stage.');
  if (v.venue_type === 'bar' || v.venue_type === 'restaurant-bar') parts.push('Long bar counter along one wall.');
  if (v.venue_type === 'lounge') parts.push('Low sofas and small tables.');
  if (v.venue_type === 'rooftop') parts.push('Open-air layout, no roof, sky above.');
  if (v.status === 'closed') parts.push('Shown dimmed: this venue is recorded as closed — historical only.');
  if (v.status === 'unknown') parts.push('Status is unknown in the directory.');
  return parts.join(' ');
}

// Build a scene. photoUrl (optional) is a real interior photo for this venue:
// it is textured onto the back wall behind the stage and shown as a photo
// panel by the caller. It does NOT make the room a reconstruction — the
// geometry stays procedural, and the photo is one viewpoint, one date.
// Returns { scene, camera, controls, animate, dispose, setView }
export async function buildViewer(container, venue, photoUrl = null) {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const pal = venuePalette(venue);
  const cats = venue.categories || [];
  const closed = venue.status === 'closed';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(closed ? 0x0a0a0e : 0x0b0b12);
  scene.fog = new THREE.Fog(0x0b0b12, 18, 34);

  const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(9, 7, 11);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.8, 0);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minDistance = 4;
  controls.maxDistance = 24;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.7;

  scene.add(new THREE.AmbientLight(0xffffff, closed ? 0.25 : 0.55));
  const key = new THREE.DirectionalLight(pal.light, closed ? 0.4 : 1.1);
  key.position.set(6, 10, 4);
  key.castShadow = true;
  scene.add(key);
  const stageLight = new THREE.PointLight(pal.accent, closed ? 6 : 28, 14);
  stageLight.position.set(0, 3.2, -3.2);
  scene.add(stageLight);

  const mat = (c, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
  const box = (w, h, d, c, x, y, z, rough, metal) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, rough, metal));
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  };
  const cyl = (rt, rb, h, c, x, y, z, seg = 24) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c, 0.5, 0.3));
    m.position.set(x, y, z); m.castShadow = true; scene.add(m); return m;
  };

  // Floor + dance floor tiles
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), mat(pal.floor, 0.9));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const danceW = cats.includes('dance-night') ? 7 : 5;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95),
      mat((i + j) % 2 ? pal.accent : 0x22222e, 0.4, 0.2));
    t.rotation.x = -Math.PI / 2; t.position.set(-danceW / 2 + 0.6 + i * 1.05, 0.01, -0.5 + j * 1.05); scene.add(t);
  }
  // Walls (back + one side, low, so the room stays readable)
  box(14, 2.6, 0.2, 0x23232e, 0, 1.3, -5);
  // Photo-backed pilot: real interior photo as the back-wall texture.
  if (photoUrl) {
    try {
      const tex = await new THREE.TextureLoader().loadAsync(photoUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      const photoWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.6),
        new THREE.MeshBasicMaterial({ map: tex }));
      photoWall.position.set(0, 1.3, -4.88);
      scene.add(photoWall);
    } catch (e) { console.warn('Photo texture failed, keeping schematic wall:', e); }
  }
  box(0.2, 2.6, 10, 0x23232e, -7, 1.3, 0);
  if (venue.venue_type !== 'rooftop') box(14, 0.15, 10, 0x1a1a22, 0, 2.7, 0); // ceiling hint

  // Stage
  const stageW = cats.includes('burlesque') ? 6 : 5;
  box(stageW, 0.5, 2.2, 0x2e2e38, 0, 0.25, -3.6);
  box(stageW, 0.08, 2.2, pal.accent, 0, 0.54, -3.6, 0.4, 0.4);

  if (cats.includes('go-go')) {
    [-1.6, 1.6].forEach(x => {
      cyl(0.06, 0.06, 2.6, 0xc0c0c8, x, 1.8, -3.6, 16);
      box(0.9, 0.35, 0.9, pal.accent, x, 0.75, -3.6);
    });
  }
  if (cats.includes('burlesque') || cats.includes('cabaret')) {
    [-2.6, 2.6].forEach(x => box(0.5, 2.4, 0.3, 0x8e0000, x, 1.4, -4.6));
    box(5.8, 0.4, 0.3, 0xd4af37, 0, 2.6, -4.6, 0.4, 0.6);
    cyl(1.4, 1.4, 0.25, 0xd4af37, 0, 0.7, -3.6, 32);
  }
  if (cats.includes('dance-night')) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), mat(0xdfe6ee, 0.15, 0.9));
    ball.position.set(0, 2.4, 0.5); scene.add(ball);
    cyl(0.03, 0.03, 0.6, 0x888888, 0, 2.9, 0.5, 8);
    [-5.5, 5.5].forEach(x => box(0.9, 1.8, 0.9, 0x111118, x, 0.9, -4));
    // light beams
    [-2, 0, 2].forEach((x, i) => {
      const beam = cyl(0.05, 0.35, 3.2, [pal.accent, pal.accent2, 0x00e5ff][i % 3], x, 1.6, -1, 8);
      beam.rotation.z = 0.25 * (i - 1); beam.material.transparent = true; beam.material.opacity = 0.35;
    });
  }
  // Bar
  if (['bar', 'restaurant-bar', 'club', 'lounge'].includes(venue.venue_type) || cats.includes('queer-nightlife')) {
    box(0.7, 1.05, 5.5, 0x3a2a1a, 6.2, 0.52, 0.5);
    box(0.9, 0.06, 5.7, pal.accent2, 6.2, 1.08, 0.5, 0.3, 0.5);
    for (let i = 0; i < 4; i++) cyl(0.22, 0.22, 0.55, 0x444455, 5.4, 0.28, -1.2 + i * 1.2, 16);
  }
  // Tables / seating
  if (venue.venue_type === 'theater') {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) box(0.7, 0.45, 0.5, 0x5a2a2a, -3 + i * 1.2, 0.22 + r * 0.12, 1.2 + r * 1.1);
  } else if (venue.venue_type === 'lounge') {
    [[-4, 2], [4, 2], [-4, -1], [4, -1]].forEach(([x, z]) => box(1.6, 0.5, 0.8, 0x6b4a7a, x, 0.25, z));
  } else {
    [[-4.5, 1.5], [4.5, 1.5], [-4.5, -1.5]].forEach(([x, z]) => {
      cyl(0.55, 0.55, 0.06, 0xdddddd, x, 0.75, z, 24);
      cyl(0.06, 0.06, 0.75, 0x888888, x, 0.38, z, 12);
    });
  }
  // Entrance marker
  box(1.4, 2.0, 0.15, pal.accent2, 3.5, 1.0, 4.95, 0.5, 0.3);

  const clock = new THREE.Clock();
  let raf = 0; let disposed = false;
  function animate() {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    stageLight.intensity = (closed ? 6 : 28) + Math.sin(t * 2) * 4;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  return {
    setView(name) {
      controls.autoRotate = false;
      const views = {
        overview: [9, 7, 11], stage: [0, 2.2, 2.5], floor: [0, 4.5, 6.5],
        bar: [2.5, 2, 3.5], top: [0, 14, 0.01],
      };
      const p = views[name] || views.overview;
      camera.position.set(...p);
      controls.target.set(0, name === 'top' ? 0 : 0.8, name === 'stage' ? -3.5 : 0);
      controls.update();
    },
    setAutoRotate(on) { controls.autoRotate = on; },
    dispose() { disposed = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); controls.dispose(); renderer.dispose(); container.innerHTML = ''; },
  };
}

// 2D fallback schematic (same layout, canvas) when Three.js cannot load.
export function drawFallback2D(canvas, venue) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width = canvas.clientWidth || 640, H = canvas.height = 360;
  ctx.fillStyle = '#17171f'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e91e63'; ctx.fillRect(40, 30, W - 80, 46);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.fillText('STAGE', 52, 58);
  ctx.fillStyle = '#26262f';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) ctx.fillRect(60 + i * 105, 110 + j * 55, 90, 42);
  ctx.fillStyle = '#f48fb1'; ctx.font = '14px system-ui';
  ctx.fillText('Dance floor — schematic, not a floor plan', 60, 300);
  ctx.fillText(venue.name, 60, 330);
}
