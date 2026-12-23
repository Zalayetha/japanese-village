import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function easeOutCirc(x) {
  return Math.sqrt(1 - Math.pow(x - 1, 4));
}

// Priority-ordered interactive Blender groups (more specific children checked first)
const INTERACTIVE_GROUPS = [
  { key: 'cat', name: 'JP_Walking_Cat', label: 'Walking Cat' },
  { key: 'chochin', name: 'JP_Chochin_Pivot', label: 'Paper Lantern' },
  { key: 'toro', name: 'JP_Stone_Lantern', label: 'Stone Lantern' },
  { key: 'pond', name: 'JP_Koi_Pond', label: 'Koi Pond & Fountain' },
  { key: 'sakura', name: 'Sakura_Tree', label: 'Sakura Tree' },
  { key: 'house', name: 'JP_Minka_House', label: 'Tea-House' },
];

export function createDioramaViewer(container, { onLoaded, onObjectSelect, sound } = {}) {
  const scene = new THREE.Scene();
  const tooltipEl = container.querySelector('#diorama-tooltip');
  const bubblesEl = container.querySelector('#diorama-bubbles');

  const width = container.clientWidth || 640;
  const height = container.clientHeight || 440;
  const FRUSTUM_SIZE = 5.4;

  const aspect = width / height;
  const camera = new THREE.OrthographicCamera(
    (-FRUSTUM_SIZE * aspect) / 2,
    (FRUSTUM_SIZE * aspect) / 2,
    FRUSTUM_SIZE / 2,
    -FRUSTUM_SIZE / 2,
    0.1,
    100
  );

  const INITIAL_TARGET = new THREE.Vector3(0, 0.55, 0);
  const INITIAL_POS = new THREE.Vector3(10, 10.2, 10);
  camera.position.copy(INITIAL_POS);
  camera.lookAt(INITIAL_TARGET);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(INITIAL_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.65;
  controls.minZoom = 0.65;
  controls.maxZoom = 2.4;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.minPolarAngle = 0.25;
  controls.enablePan = false;
  controls.update();

  // Studio lights
  const hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x8a9ab0, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe4b8, 1.9);
  sunLight.position.set(7, 11, 5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 30;
  sunLight.shadow.camera.left = -4.5;
  sunLight.shadow.camera.right = 4.5;
  sunLight.shadow.camera.top = 4.5;
  sunLight.shadow.camera.bottom = -4.5;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.55);
  rimLight.position.set(-7, 6, -6);
  scene.add(rimLight);

  // Floating shadow catcher
  const shadowGeo = new THREE.PlaneGeometry(8, 8);
  const shadowMat = new THREE.ShadowMaterial({ opacity: 0.16 });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.71;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  // Core state
  let mixer = null;
  let dioramaRoot = null;
  let isPlaying = true;
  let introFrame = 0;
  let introActive = true;
  let embeddedLights = [];
  let emissiveMats = [];

  // Interactive object references & toggle states
  const refs = {
    catBody: null,
    sakuraTree: null,
    toroLight: null,
    toroMat: null,
    chochinPivot: null,
    chochinLight: null,
    chochinMat: null,
    shojiMat: null,
    porchLight: null,
  };

  const toggles = {
    toroOn: true,
    chochinOn: true,
    shojiOn: true,
  };

  // Interactive transient effects
  let catHopTimer = 0;
  let sakuraShakeTimer = 0;
  let chochinSwayBoost = 0;
  let pondSpeedBoost = 1.0;
  const burstPetals = [];
  const splashRipples = [];

  // ==========================================================
  // DUSK FIREFLIES (glowing voxel particles hovering at night)
  // ==========================================================
  const fireflies = [];
  let fireflyVisibility = 0;
  let fireflyTarget = 0;
  const fireflyGeo = new THREE.BoxGeometry(0.038, 0.038, 0.038);
  const fireflyZones = [
    { cx: 1.0, cz: 0.85, cy: 0.45, spread: 0.75 },   // over koi pond
    { cx: 1.15, cz: -0.95, cy: 0.95, spread: 0.65 }, // near bamboo & sakura
    { cx: -1.15, cz: 0.95, cy: 0.50, spread: 0.75 }, // front-left meadow
  ];

  for (let i = 0; i < 16; i++) {
    const zone = fireflyZones[i % fireflyZones.length];
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xd8ff88 : 0xffe67a,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(fireflyGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    fireflies.push({
      mesh,
      baseX: zone.cx + (Math.random() - 0.5) * zone.spread,
      baseY: zone.cy + Math.random() * 0.55,
      baseZ: zone.cz + (Math.random() - 0.5) * zone.spread,
      ampX: 0.14 + Math.random() * 0.2,
      ampY: 0.08 + Math.random() * 0.14,
      ampZ: 0.14 + Math.random() * 0.2,
      speed: 0.55 + Math.random() * 0.65,
      pulseSpeed: 1.6 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const petalGeo = new THREE.BoxGeometry(0.055, 0.016, 0.055);
  const petalMats = [
    new THREE.MeshStandardMaterial({ color: 0xf8adc4, roughness: 0.85, transparent: true, opacity: 1 }),
    new THREE.MeshStandardMaterial({ color: 0xfdd0dd, roughness: 0.85, transparent: true, opacity: 1 }),
  ];
  const rippleGeo = new THREE.RingGeometry(0.05, 0.085, 4); // crisp 4-sided voxel diamond ring

  const themeTarget = {
    hemiIntensity: 1.15,
    sunIntensity: 1.9,
    rimIntensity: 0.55,
    exposure: 1.05,
    lanternBoost: 0.45,
    emissiveBoost: 1.0,
    shadowOpacity: 0.16,
  };

  function setTheme(mode) {
    const isDark = mode === 'dark';
    fireflyTarget = isDark ? 1 : 0;
    if (isDark) {
      themeTarget.hemiIntensity = 0.42;
      themeTarget.sunIntensity = 0.52;
      themeTarget.rimIntensity = 0.62;
      themeTarget.exposure = 0.96;
      themeTarget.lanternBoost = 1.65;
      themeTarget.emissiveBoost = 1.85;
      themeTarget.shadowOpacity = 0.28;
      sunLight.color.setHex(0x88a8e8);
      hemiLight.color.setHex(0x6b82b8);
      hemiLight.groundColor.setHex(0x282430);
    } else {
      themeTarget.hemiIntensity = 1.15;
      themeTarget.sunIntensity = 1.9;
      themeTarget.rimIntensity = 0.55;
      themeTarget.exposure = 1.05;
      themeTarget.lanternBoost = 0.45;
      themeTarget.emissiveBoost = 1.0;
      themeTarget.shadowOpacity = 0.16;
      sunLight.color.setHex(0xffe4b8);
      hemiLight.color.setHex(0xfff6e5);
      hemiLight.groundColor.setHex(0x8a9ab0);
    }
  }

  controls.addEventListener('start', () => {
    introActive = false;
  });

  // Project a 3D world position to 2D coordinates inside container
  function worldToStageXY(worldPos) {
    const projected = worldPos.clone().project(camera);
    const x = (projected.x * 0.5 + 0.5) * container.clientWidth;
    const y = (-projected.y * 0.5 + 0.5) * container.clientHeight;
    return { x, y };
  }

  function showBubble(worldPos, text) {
    if (!bubblesEl) return;
    const { x, y } = worldToStageXY(worldPos);
    const el = document.createElement('div');
    el.className = 'pop-bubble';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    bubblesEl.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }

  function spawnSakuraBurst(origin) {
    for (let i = 0; i < 14; i++) {
      const mat = petalMats[i % petalMats.length].clone();
      const mesh = new THREE.Mesh(petalGeo, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.7,
        origin.y + 0.8 + Math.random() * 0.5,
        origin.z + (Math.random() - 0.5) * 0.7
      );
      scene.add(mesh);
      burstPetals.push({
        mesh,
        vx: (Math.random() - 0.65) * 0.55,
        vy: -(0.35 + Math.random() * 0.35),
        vz: (Math.random() - 0.5) * 0.45,
        spinX: (Math.random() - 0.5) * 5,
        spinY: (Math.random() - 0.5) * 5,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.1,
      });
    }
  }

  function spawnSplashRipple(hitPoint) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd9f7ff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(hitPoint.x, Math.max(hitPoint.y + 0.025, 0.055), hitPoint.z);
    scene.add(mesh);
    splashRipples.push({ mesh, life: 0, maxLife: 0.75 });
  }

  // Load animated GLB
  const loader = new GLTFLoader();
  loader.load(
    `${import.meta.env.BASE_URL}diorama.glb`,
    (gltf) => {
      const model = gltf.scene;
      dioramaRoot = model;

      model.traverse((child) => {
        const name = child.name || '';

        if (name === 'Cat_Body_Pivot') refs.catBody = child;
        if (name === 'Sakura_Tree') refs.sakuraTree = child;
        if (name === 'JP_Chochin_Pivot') refs.chochinPivot = child;

        if (child.isLight) {
          if (child.isDirectionalLight) {
            child.intensity = 0;
          } else if (child.isPointLight) {
            const baseIntensity = Math.min(child.intensity * 0.08, 2.2);
            child.userData.baseIntensity = baseIntensity;
            child.intensity = baseIntensity * themeTarget.lanternBoost;
            child.distance = 3.2;
            child.decay = 2;
            embeddedLights.push(child);

            if (name.includes('Toro')) refs.toroLight = child;
            else if (name.includes('Chochin')) refs.chochinLight = child;
            else if (name.includes('Porch')) refs.porchLight = child;
          }
        }

        if (child.isMesh) {
          const isGlowOrTiny =
            name.includes('Glow') ||
            name.includes('Paper') ||
            name.includes('Chochin_Body') ||
            name.includes('Drop') ||
            name.includes('Ripple');

          child.castShadow = !isGlowOrTiny;
          child.receiveShadow = true;

          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const mat of mats) {
            if (!mat) continue;
            if (mat.name === 'Mat_JP_ToroGlow') refs.toroMat = mat;
            if (mat.name === 'Mat_JP_Chochin') refs.chochinMat = mat;
            if (mat.name === 'Mat_JP_ShojiGlow') refs.shojiMat = mat;

            if (mat.emissiveIntensity > 0 && !emissiveMats.includes(mat)) {
              mat.userData.baseEmissive = mat.emissiveIntensity;
              emissiveMats.push(mat);
            }
          }
        }
      });

      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      INITIAL_TARGET.set(center.x, center.y - 0.12, center.z);
      controls.target.copy(INITIAL_TARGET);
      shadowPlane.position.y = box.min.y - 0.02;

      scene.add(model);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.play();
        }
      }

      onLoaded?.();
    },
    undefined,
    (err) => {
      console.error('Failed to load /diorama.glb:', err);
      onLoaded?.(err);
    }
  );

  // ==========================================================
  // RAYCASTING: HOVER TOOLTIP & TOUCH/CLICK INTERACTIONS
  // ==========================================================
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;

  function updatePointerNDC(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return rect;
  }

  function findInteractiveHit(clientX, clientY) {
    if (!dioramaRoot) return null;
    updatePointerNDC(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(dioramaRoot, true);
    for (const hit of hits) {
      let cur = hit.object;
      while (cur) {
        const match = INTERACTIVE_GROUPS.find((g) => g.name === cur.name);
        if (match) {
          return { group: match, object: cur, point: hit.point };
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  function triggerByKey(key, hitPoint = null) {
    if (!dioramaRoot) return;
    const group = INTERACTIVE_GROUPS.find((g) => g.key === key);
    if (!group) return;
    const obj = dioramaRoot.getObjectByName(group.name);
    if (!obj) return;
    const worldPos = hitPoint ? hitPoint.clone() : new THREE.Vector3();
    if (!hitPoint) {
      obj.getWorldPosition(worldPos);
    }
    triggerInteraction({ group, object: obj, point: worldPos }, false);
  }

  function triggerInteraction(hit, notifySelect = true) {
    const { group, object, point } = hit;
    const worldPos = point.clone();
    worldPos.y += 0.35;

    switch (group.key) {
      case 'cat': {
        catHopTimer = 0.55;
        sound?.playMeow();
        const phrases = ['nya~ 🐾', 'meow! 🐱', 'purr~ ✨'];
        const msg = phrases[Math.floor(Math.random() * phrases.length)];
        showBubble(worldPos, msg);
        break;
      }
      case 'toro': {
        toggles.toroOn = !toggles.toroOn;
        sound?.playLantern(toggles.toroOn);
        showBubble(worldPos, toggles.toroOn ? 'Stone Lantern On ✨' : 'Stone Lantern Off');
        break;
      }
      case 'chochin': {
        toggles.chochinOn = !toggles.chochinOn;
        chochinSwayBoost = 1.0;
        sound?.playLantern(toggles.chochinOn);
        showBubble(worldPos, toggles.chochinOn ? 'Lantern Lit 🏮' : 'Lantern Off');
        break;
      }
      case 'house': {
        toggles.shojiOn = !toggles.shojiOn;
        sound?.playFurin(toggles.shojiOn);
        showBubble(worldPos, toggles.shojiOn ? 'Tea-House Lights On 🍵' : 'Tea-House Lights Off');
        break;
      }
      case 'sakura': {
        sakuraShakeTimer = 0.7;
        sound?.playSakuraBreeze();
        const treePos = new THREE.Vector3();
        object.getWorldPosition(treePos);
        spawnSakuraBurst(treePos);
        showBubble(worldPos, 'Sakura Breeze 🌸');
        break;
      }
      case 'pond': {
        pondSpeedBoost = 2.1;
        sound?.playSplash();
        spawnSplashRipple(point);
        showBubble(worldPos, 'Splash! 🐟');
        break;
      }
    }

    if (notifySelect) {
      onObjectSelect?.(group.key);
    }
  }

  const domEl = renderer.domElement;

  domEl.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });

  domEl.addEventListener('pointerup', (e) => {
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    // Ignore drags (OrbitControls); only trigger on clean taps/clicks
    if (dist > 6) return;
    const hit = findInteractiveHit(e.clientX, e.clientY);
    if (hit) {
      triggerInteraction(hit);
    }
  });

  domEl.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = domEl.getBoundingClientRect();
    const hit = findInteractiveHit(e.clientX, e.clientY);
    if (hit) {
      container.classList.add('is-interactive');
      if (tooltipEl) {
        tooltipEl.textContent = hit.group.label;
        tooltipEl.style.left = `${e.clientX - rect.left}px`;
        tooltipEl.style.top = `${e.clientY - rect.top}px`;
        tooltipEl.classList.add('is-visible');
      }
    } else {
      container.classList.remove('is-interactive');
      tooltipEl?.classList.remove('is-visible');
    }
  });

  domEl.addEventListener('pointerleave', () => {
    container.classList.remove('is-interactive');
    tooltipEl?.classList.remove('is-visible');
  });

  // Responsive resize
  const handleResize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    const a = w / h;
    camera.left = (-FRUSTUM_SIZE * a) / 2;
    camera.right = (FRUSTUM_SIZE * a) / 2;
    camera.top = FRUSTUM_SIZE / 2;
    camera.bottom = -FRUSTUM_SIZE / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  // Render loop
  const clock = new THREE.Clock();
  let rafId = 0;

  const animate = () => {
    rafId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);

    // Smoothly decay pond/koi speed boost back to 1.0
    if (pondSpeedBoost > 1.001) {
      pondSpeedBoost += (1.0 - pondSpeedBoost) * Math.min(delta * 2.2, 1);
    }

    if (mixer && isPlaying) {
      mixer.update(delta * pondSpeedBoost);
    }

    // Apply interactive cat hop on top of walk cycle
    if (catHopTimer > 0 && refs.catBody) {
      catHopTimer = Math.max(0, catHopTimer - delta);
      const t = 1 - catHopTimer / 0.55;
      const hopHeight = Math.sin(t * Math.PI) * 0.24;
      refs.catBody.position.y += hopHeight;
    }

    // Apply interactive sakura tree wobble
    if (sakuraShakeTimer > 0 && refs.sakuraTree) {
      sakuraShakeTimer = Math.max(0, sakuraShakeTimer - delta);
      const decay = sakuraShakeTimer / 0.7;
      refs.sakuraTree.rotation.z = Math.sin(sakuraShakeTimer * 36) * 0.07 * decay;
      refs.sakuraTree.rotation.x = Math.cos(sakuraShakeTimer * 28) * 0.04 * decay;
      if (sakuraShakeTimer === 0) {
        refs.sakuraTree.rotation.set(0, 0, 0);
      }
    }

    // Apply extra playful lantern sway when tapped
    if (chochinSwayBoost > 0.01 && refs.chochinPivot) {
      chochinSwayBoost *= Math.max(0, 1 - delta * 2.5);
      refs.chochinPivot.rotation.z += Math.sin(clock.elapsedTime * 14) * 0.22 * chochinSwayBoost;
    }

    // Update burst sakura petals
    for (let i = burstPetals.length - 1; i >= 0; i--) {
      const p = burstPetals[i];
      p.life += delta;
      if (p.life >= p.maxLife || p.mesh.position.y < 0.02) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        burstPetals.splice(i, 1);
        continue;
      }
      p.mesh.position.x += (p.vx + Math.sin(p.life * 4 + i) * 0.15) * delta;
      p.mesh.position.y += p.vy * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.rotation.x += p.spinX * delta;
      p.mesh.rotation.y += p.spinY * delta;
      p.mesh.material.opacity = Math.max(0, 1 - p.life / p.maxLife);
    }

    // Update tap splash ripples
    for (let i = splashRipples.length - 1; i >= 0; i--) {
      const r = splashRipples[i];
      r.life += delta;
      if (r.life >= r.maxLife) {
        scene.remove(r.mesh);
        r.mesh.material.dispose();
        splashRipples.splice(i, 1);
        continue;
      }
      const u = r.life / r.maxLife;
      const sc = 1 + u * 4.5;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - u) * 0.9;
    }

    // Update dusk fireflies (smoothly fade in during Dark/Dusk mode)
    fireflyVisibility += (fireflyTarget - fireflyVisibility) * Math.min(delta * 3.0, 1);
    const showFireflies = fireflyVisibility > 0.01;
    const elapsed = clock.elapsedTime;
    for (const f of fireflies) {
      f.mesh.visible = showFireflies;
      if (!showFireflies) continue;
      const t = elapsed * f.speed + f.phase;
      f.mesh.position.set(
        f.baseX + Math.sin(t) * f.ampX,
        f.baseY + Math.sin(t * 1.4 + 0.8) * f.ampY,
        f.baseZ + Math.cos(t * 0.85) * f.ampZ
      );
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * f.pulseSpeed + f.phase));
      f.mesh.material.opacity = pulse * fireflyVisibility;
      const sc = 0.75 + pulse * 0.45;
      f.mesh.scale.setScalar(sc);
    }

    // Smooth lighting & toggle transitions
    const lerpSpeed = Math.min(delta * 5, 1);
    hemiLight.intensity += (themeTarget.hemiIntensity - hemiLight.intensity) * lerpSpeed;
    sunLight.intensity += (themeTarget.sunIntensity - sunLight.intensity) * lerpSpeed;
    rimLight.intensity += (themeTarget.rimIntensity - rimLight.intensity) * lerpSpeed;
    renderer.toneMappingExposure += (themeTarget.exposure - renderer.toneMappingExposure) * lerpSpeed;
    shadowMat.opacity += (themeTarget.shadowOpacity - shadowMat.opacity) * lerpSpeed;

    for (const light of embeddedLights) {
      let enabledMult = 1;
      if (light === refs.toroLight && !toggles.toroOn) enabledMult = 0;
      if (light === refs.chochinLight && !toggles.chochinOn) enabledMult = 0;
      if (light === refs.porchLight && !toggles.shojiOn) enabledMult = 0;
      const targetI = (light.userData.baseIntensity || 1) * themeTarget.lanternBoost * enabledMult;
      light.intensity += (targetI - light.intensity) * lerpSpeed;
    }

    for (const mat of emissiveMats) {
      let enabledMult = 1;
      if (mat === refs.toroMat && !toggles.toroOn) enabledMult = 0;
      if (mat === refs.chochinMat && !toggles.chochinOn) enabledMult = 0;
      if (mat === refs.shojiMat && !toggles.shojiOn) enabledMult = 0;
      const targetE = (mat.userData.baseEmissive || 1) * themeTarget.emissiveBoost * enabledMult;
      mat.emissiveIntensity += (targetE - mat.emissiveIntensity) * lerpSpeed;
    }

    // Craftz.dog ease-out spin-in on load
    if (introActive && introFrame <= 100) {
      introFrame += 1;
      const rotSpeed = -easeOutCirc(introFrame / 100) * Math.PI * 2;
      const rx = INITIAL_POS.x;
      const rz = INITIAL_POS.z;
      camera.position.y = INITIAL_POS.y;
      camera.position.x = rx * Math.cos(rotSpeed) + rz * Math.sin(rotSpeed);
      camera.position.z = rz * Math.cos(rotSpeed) - rx * Math.sin(rotSpeed);
      camera.lookAt(INITIAL_TARGET);
      if (introFrame >= 100) {
        introActive = false;
      }
    } else {
      controls.update();
    }

    renderer.render(scene, camera);
  };

  animate();

  return {
    setTheme,
    triggerByKey,
    setPlaying(playing) {
      isPlaying = playing;
    },
    setAutoRotate(enabled) {
      introActive = false;
      controls.autoRotate = enabled;
    },
    resetView() {
      introActive = false;
      camera.position.copy(INITIAL_POS);
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      controls.target.copy(INITIAL_TARGET);
      controls.update();
    },
    dispose() {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
    },
  };
}
