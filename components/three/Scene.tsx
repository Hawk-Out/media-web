"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { INTRO_DONE_EVENT } from "@/lib/intro";

type Variant = "hero" | "ambient";

// Brand colours from the #UMRT badge, plus the sunset from the Aurion photo.
const ORANGE = 0xf7941d;
const ORANGE_DEEP = 0xd9621e;
const WHITE = 0xf2f0ec;
const CHARCOAL = 0x1b1b1e;
const FOG = 0x6e2f1d;

/**
 * Full-screen Mars scene.
 * - "hero": the team rover, in the style of the badge, driving over dunes at sunset (landing page).
 * - "ambient": the same landscape drifting by without the rover (sign-in pages).
 * Follows the pointer, orbits with scroll, pauses in hidden tabs and draws one still frame
 * for people who prefer reduced motion.
 *
 * Smoothness: every easing is time-based (same feel at 60, 120 or 144 Hz), the canvas keeps a
 * pixel budget and steps its resolution down (and back up) to hold the frame rate, it is sized to
 * the large viewport so phone address bars never resize it mid-scroll, it waits for the logo intro
 * before it starts moving, and it stops drawing entirely once the hero is scrolled away.
 */
export default function Scene({ variant = "hero" }: { variant?: Variant }) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const hero = variant === "hero";

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch {
      return; // No WebGL: the CSS background behind the canvas still shows.
    }
    // Pixel budget: big, dense screens get fewer device pixels per CSS pixel, so the frame rate
    // holds. `quality` steps down when frames run long and back up when there is headroom.
    const MAX_PIXELS = 2_400_000;
    let quality = 1;
    const pixelRatio = (w: number, h: number) =>
      Math.max(0.6, Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))) * quality);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(FOG, hero ? 0.032 : 0.04);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

    const disposables: { dispose(): void }[] = [];
    const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
    const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
      track(new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...extra }));

    // ---------- Sky, sun, stars ----------
    const skyMat = track(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {},
      vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vPos;
        void main(){
          float y = vPos.y;
          vec3 ground  = vec3(0.17, 0.08, 0.05);
          vec3 horizon = vec3(1.00, 0.52, 0.22);
          vec3 dusk    = vec3(0.72, 0.25, 0.45);
          vec3 night   = vec3(0.10, 0.06, 0.13);
          vec3 top     = vec3(0.04, 0.04, 0.05);
          vec3 c = y < 0.0 ? mix(horizon, ground, smoothstep(0.0, 0.12, -y))
                 : y < 0.10 ? mix(horizon, dusk, smoothstep(0.0, 0.10, y))
                 : y < 0.35 ? mix(dusk, night, smoothstep(0.10, 0.35, y))
                 : mix(night, top, smoothstep(0.35, 0.8, y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    scene.add(new THREE.Mesh(track(new THREE.SphereGeometry(90, 32, 16)), skyMat));

    const radial = (stops: [number, string][]) => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g = c.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(([o, col]) => grad.addColorStop(o, col));
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return track(new THREE.CanvasTexture(c));
    };
    const sun = new THREE.Sprite(track(new THREE.SpriteMaterial({
      map: radial([[0, "rgba(255,236,190,1)"], [0.18, "rgba(255,190,110,0.95)"], [0.4, "rgba(255,120,60,0.35)"], [1, "rgba(255,80,40,0)"]]),
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true,
    })));
    sun.position.set(-26, 4, -70);
    sun.scale.setScalar(26);
    scene.add(sun);

    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.35; // upper sky only
      const r = 85;
      starPos.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, track(new THREE.PointsMaterial({ color: 0xfff1e0, size: 0.35, transparent: true, opacity: 0.8, fog: false, depthWrite: false })));
    scene.add(stars);

    // ---------- Lights ----------
    scene.add(new THREE.HemisphereLight(0xffb27a, 0x3a1a10, 1.1));
    const sunLight = new THREE.DirectionalLight(0xffa060, 2.4);
    sunLight.position.set(-8, 5, -6);
    scene.add(sunLight);
    const rim = new THREE.DirectionalLight(0xd45a9a, 0.9);
    rim.position.set(6, 3, -4);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7);
    fill.position.set(2, 4, 8);
    scene.add(fill);

    // ---------- Terrain ----------
    // Height of the ground at world (x, z) with the world scrolled by `ox`. The band the rover
    // drives along (z near 0) is kept gentle; dunes rise behind it.
    const height = (x: number, z: number) => {
      const near = 0.22 * Math.sin(x * 0.33) * Math.cos(z * 0.5) + 0.1 * Math.sin(x * 0.9 + z * 0.6) + 0.04 * Math.sin(x * 2.3 - z * 1.9);
      const band = THREE.MathUtils.smoothstep(Math.abs(z), 1.4, 6);
      const dunes = z < 0 ? THREE.MathUtils.smoothstep(-z, 4, 22) * (2.6 * (0.5 + 0.5 * Math.sin(x * 0.12 + 1.3)) + 1.2 * Math.sin(x * 0.27 - z * 0.08) ** 2) : 0;
      return near * (0.35 + 1.4 * band) + dunes;
    };
    const segX = hero ? 150 : 110, segZ = hero ? 70 : 50;
    const groundGeo = track(new THREE.PlaneGeometry(90, 52, segX, segZ));
    groundGeo.rotateX(-Math.PI / 2);
    groundGeo.translate(0, 0, -8); // reaches past the camera so its edge never shows
    // The ground is shaped on the GPU: the vertex shader runs the same height() as below,
    // so scrolling the world costs one uniform update per frame instead of moving every vertex.
    const groundMat = std(0xc8642e, { roughness: 0.95, flatShading: true });
    const uOx = { value: 0 };
    groundMat.onBeforeCompile = (shader) => {
      shader.uniforms.uOx = uOx;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
          uniform float uOx;
          float terrainH(float x, float z) {
            float near = 0.22 * sin(x * 0.33) * cos(z * 0.5) + 0.1 * sin(x * 0.9 + z * 0.6) + 0.04 * sin(x * 2.3 - z * 1.9);
            float band = smoothstep(1.4, 6.0, abs(z));
            float s = sin(x * 0.27 - z * 0.08);
            float dunes = z < 0.0 ? smoothstep(4.0, 22.0, -z) * (2.6 * (0.5 + 0.5 * sin(x * 0.12 + 1.3)) + 1.2 * s * s) : 0.0;
            return near * (0.35 + 1.4 * band) + dunes;
          }`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          transformed.y = terrainH(position.x + uOx, position.z);`);
    };
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.frustumCulled = false; // its height only exists on the GPU
    scene.add(ground);

    // Rocks scattered off the path.
    const rockCount = 70;
    const rocks = new THREE.InstancedMesh(track(new THREE.DodecahedronGeometry(1, 0)), std(0x8a3e1f, { roughness: 1, flatShading: true }), rockCount);
    const rockData = Array.from({ length: rockCount }, () => {
      let z = 0;
      while (Math.abs(z) < 1.7) z = -26 + Math.random() * 28.5; // none closer than z = 2.5
      const r = Math.random() * Math.PI;
      return { x: -45 + Math.random() * 90, z, s: 0.06 + Math.random() ** 2 * 0.45, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r, r * 2, 0)) };
    });
    scene.add(rocks);
    const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), sv = new THREE.Vector3();

    // ---------- Rover (hero only) ----------
    const rover = new THREE.Group();
    const wheels: THREE.Group[] = [];
    let armShoulder: THREE.Group | null = null;
    let armElbow: THREE.Group | null = null;
    let clawA: THREE.Mesh | null = null, clawB: THREE.Mesh | null = null;
    let mastHead: THREE.Group | null = null;
    let recLight: THREE.MeshBasicMaterial | null = null;
    const WHEEL_R = 0.38;
    const WHEEL_X = [-1.1, 0, 1.1];

    if (hero) {
      const white = std(WHITE, { roughness: 0.4 });
      const orange = std(ORANGE, { roughness: 0.45, metalness: 0.15 });
      const deep = std(ORANGE_DEEP, { roughness: 0.5 });
      const dark = std(CHARCOAL, { roughness: 0.6, metalness: 0.3 });

      const beam = (a: THREE.Vector3, b: THREE.Vector3, r = 0.05, mat = white) => {
        const len = a.distanceTo(b);
        const m = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r, len, 12)), mat);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        return m;
      };
      const joint = (p: THREE.Vector3, z: number, r = 0.11) => {
        const g = new THREE.Group();
        const outer = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r, 0.12, 20)), white);
        const inner = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.14, 20)), orange);
        outer.rotation.x = inner.rotation.x = Math.PI / 2;
        g.add(outer, inner);
        g.position.set(p.x, p.y, z);
        return g;
      };

      // Body: the badge's orange block with a sloped front, and a darker back plate.
      const profile = new THREE.Shape();
      profile.moveTo(-1.0, 0); profile.lineTo(1.0, 0); profile.lineTo(1.0, 0.38);
      profile.lineTo(0.62, 0.74); profile.lineTo(-0.85, 0.74);
      profile.quadraticCurveTo(-1.0, 0.74, -1.0, 0.6); profile.lineTo(-1.0, 0);
      const bodyGeo = track(new THREE.ExtrudeGeometry(profile, { depth: 1.0, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }));
      bodyGeo.translate(0, 0, -0.5);
      const body = new THREE.Mesh(bodyGeo, orange);
      body.position.y = 1.02;
      rover.add(body);
      const backPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.66, 1.08)), deep);
      backPlate.position.set(-1.06, 1.36, 0);
      rover.add(backPlate);
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.06, 0.5)), deep);
      deck.position.set(0.85, 1.42, 0);
      rover.add(deck);
      const plate = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.16, 0.02)), dark);
      plate.position.set(-0.05, 1.32, 0.535);
      rover.add(plate);

      // Twin antennas from the badge.
      for (const z of [-0.28, 0.28]) {
        rover.add(beam(new THREE.Vector3(-0.92, 1.7, z), new THREE.Vector3(-0.92, 3.25, z), 0.018));
        const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 10, 10)), orange);
        tip.position.set(-0.92, 3.27, z);
        rover.add(tip);
      }

      // Media mast: a camera head with a blinking record light.
      rover.add(beam(new THREE.Vector3(-0.35, 1.76, 0), new THREE.Vector3(-0.35, 2.45, 0), 0.04));
      mastHead = new THREE.Group();
      mastHead.position.set(-0.35, 2.55, 0);
      const headBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.22, 0.28)), dark);
      const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 20)), dark);
      lens.rotation.z = Math.PI / 2; lens.position.x = 0.27;
      const lensRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.075, 0.015, 8, 24)), orange);
      lensRing.rotation.y = Math.PI / 2; lensRing.position.x = 0.34;
      recLight = track(new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
      const rec = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 10, 10)), recLight);
      rec.position.set(0.1, 0.13, 0.1);
      mastHead.add(headBox, lens, lensRing, rec);
      rover.add(mastHead);

      // Rocker-bogie suspension on both sides.
      for (const side of [-1, 1]) {
        const z = side * 0.62;
        const B = new THREE.Vector3(-1.1, WHEEL_R, z), P = new THREE.Vector3(-0.3, 1.0, z);
        const Q = new THREE.Vector3(0.55, 0.66, z), M = new THREE.Vector3(0, WHEEL_R, z), F = new THREE.Vector3(1.1, WHEEL_R, z);
        rover.add(beam(B, P), beam(P, Q), beam(Q, M), beam(Q, F));
        rover.add(joint(P, z + side * 0.02), joint(Q, z + side * 0.02, 0.1));
        rover.add(beam(new THREE.Vector3(-0.3, 1.0, z), new THREE.Vector3(-0.3, 1.0, 0), 0.04, dark)); // axle to body
      }

      // Wheels: white tyre, charcoal ring, orange hub, tread marks so the spin reads.
      const tyreGeo = track(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.3, 32));
      const ringGeo = track(new THREE.CylinderGeometry(WHEEL_R * 0.66, WHEEL_R * 0.66, 0.32, 28));
      const hubGeo = track(new THREE.CylinderGeometry(WHEEL_R * 0.52, WHEEL_R * 0.52, 0.34, 28));
      const treadGeo = track(new THREE.BoxGeometry(0.05, 0.025, 0.305));
      for (const x of WHEEL_X) for (const side of [-1, 1]) {
        const w = new THREE.Group();
        const tyre = new THREE.Mesh(tyreGeo, white);
        const ring = new THREE.Mesh(ringGeo, dark);
        const hub = new THREE.Mesh(hubGeo, orange);
        tyre.rotation.x = ring.rotation.x = hub.rotation.x = Math.PI / 2;
        w.add(tyre, ring, hub);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          const t = new THREE.Mesh(treadGeo, dark);
          t.position.set(Math.cos(a) * (WHEEL_R - 0.005), Math.sin(a) * (WHEEL_R - 0.005), 0);
          t.rotation.z = a;
          w.add(t);
        }
        w.position.set(x, WHEEL_R, side * 0.82);
        wheels.push(w);
        rover.add(w);
      }

      // Robotic arm with the badge's orange gripper.
      armShoulder = new THREE.Group();
      armShoulder.position.set(0.85, 1.48, 0);
      armShoulder.add(joint(new THREE.Vector3(0, 0, 0), 0, 0.1));
      const upper = beam(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.18, 0.95, 0), 0.06);
      armShoulder.add(upper);
      armElbow = new THREE.Group();
      armElbow.position.set(0.18, 0.95, 0);
      armElbow.add(joint(new THREE.Vector3(0, 0, 0), 0, 0.09));
      armElbow.add(beam(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.62, 0.38, 0), 0.05));
      const wrist = new THREE.Group();
      wrist.position.set(0.62, 0.38, 0);
      wrist.rotation.z = -0.5;
      const palm = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.2, 0.16)), orange);
      wrist.add(palm);
      const clawGeo = track(new THREE.BoxGeometry(0.22, 0.05, 0.1));
      clawGeo.translate(0.11, 0, 0);
      clawA = new THREE.Mesh(clawGeo, orange); clawA.position.set(0.06, 0.08, 0);
      clawB = new THREE.Mesh(clawGeo, orange); clawB.position.set(0.06, -0.08, 0);
      wrist.add(clawA, clawB);
      armElbow.add(wrist);
      armShoulder.add(armElbow);
      rover.add(armShoulder);

      // Soft contact shadow.
      const shadow = new THREE.Mesh(
        track(new THREE.PlaneGeometry(4.2, 2.6)),
        track(new THREE.MeshBasicMaterial({ map: radial([[0, "rgba(20,8,4,0.6)"], [0.6, "rgba(20,8,4,0.25)"], [1, "rgba(20,8,4,0)"]]), transparent: true, depthWrite: false })),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      rover.add(shadow);

      rover.rotation.y = 0.0;
      scene.add(rover);
    }

    // ---------- Dust kicked up by the wheels ----------
    const dustCount = hero ? 260 : 160;
    const dustPos = new Float32Array(dustCount * 3);
    const dustVel = new Float32Array(dustCount * 3);
    const dustLife = new Float32Array(dustCount);
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, track(new THREE.PointsMaterial({
      color: 0xffb27a, size: hero ? 0.05 : 0.04, transparent: true, opacity: 0.45, depthWrite: false,
      map: radial([[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]),
    })));
    scene.add(dust);
    const spawnDust = (i: number, ox: number) => {
      if (hero) {
        const wx = WHEEL_X[(Math.random() * 3) | 0] + rover.position.x;
        const wz = (Math.random() > 0.5 ? 1 : -1) * 0.82;
        dustPos.set([wx - 0.2, height(wx + ox, wz) + 0.05, wz + (Math.random() - 0.5) * 0.3], i * 3);
        dustVel.set([-0.6 - Math.random() * 0.8, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5], i * 3);
      } else {
        const x = -20 + Math.random() * 40, z = -10 + Math.random() * 14;
        dustPos.set([x, height(x + ox, z) + Math.random() * 2, z], i * 3);
        dustVel.set([-0.4 - Math.random() * 0.4, 0.05 + Math.random() * 0.15, (Math.random() - 0.5) * 0.2], i * 3);
      }
      dustLife[i] = Math.random() * 1.6;
    };
    for (let i = 0; i < dustCount; i++) spawnDust(i, 0);

    // ---------- Sizing ----------
    let wide = true;
    let lastW = 0, lastH = 0, lastRatio = 0;
    const resize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      const ratio = pixelRatio(w, h);
      if (w === lastW && h === lastH && ratio === lastRatio) return; // nothing changed: keep the buffer
      lastW = w; lastH = h; lastRatio = ratio;
      wide = w >= 1024;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = wide ? 40 : 52;
      camera.updateProjectionMatrix();
      if (hero) rover.position.x = wide ? 2.3 : 0;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // ---------- Input ----------
    const pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    let scrollY = window.scrollY;
    // Once the landing page has scrolled well past the hero, the sections above cover the scene
    // almost completely: stop drawing (the last frame stays on screen) and wake up on the way back.
    const parked = () => hero && scrollY > window.innerHeight * 1.6;
    const onScroll = () => {
      scrollY = window.scrollY;
      if (!raf && !parked() && running) start();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // ---------- Loop ----------
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    const camTarget = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    let raf = 0, t = 0, ox = 0, first = true;
    let running = false; // false until the logo intro has finished
    const speed = hero ? 1.1 : 0.6; // world units per second
    // Frame-rate independent easing: the share of the remaining distance covered in `dt` seconds.
    const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
    // Scroll and pointer are eased before they move the camera, so a mouse-wheel notch glides
    // instead of jumping.
    let scrollEased = THREE.MathUtils.clamp(scrollY / window.innerHeight, 0, 2);
    const pointerEased = { x: 0, y: 0 };

    // Adaptive quality: average frame time over ~1 second windows.
    let winTime = 0, winFrames = 0, settleFrames = 30;
    const adapt = (rawDt: number) => {
      if (settleFrames > 0) { settleFrames--; return; } // ignore start-up hitches
      winTime += rawDt; winFrames++;
      if (winTime < 1) return;
      const avg = winTime / winFrames;
      winTime = 0; winFrames = 0;
      const before = quality;
      if (avg > 1 / 45 && quality > 0.55) quality = Math.max(0.55, quality - 0.15);
      else if (avg < 1 / 56 && quality < 1) quality = Math.min(1, quality + 0.05);
      if (quality !== before) { resize(); settleFrames = 20; }
    };

    const frame = () => {
      raf = 0;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 1 / 30);
      if (!reduceMotion && !first && parked()) return; // parked: onScroll restarts the loop
      if (!reduceMotion && running) raf = requestAnimationFrame(frame);
      if (!first) adapt(rawDt);

      t += dt;
      ox += speed * dt;
      const scrollTarget = THREE.MathUtils.clamp(scrollY / window.innerHeight, 0, 2);
      scrollEased += (scrollTarget - scrollEased) * (reduceMotion || first ? 1 : ease(9, dt));
      const scroll = scrollEased;
      const follow = reduceMotion || first ? 1 : ease(5, dt);
      pointerEased.x += (pointer.x - pointerEased.x) * follow;
      pointerEased.y += (pointer.y - pointerEased.y) * follow;

      uOx.value = ox; // ground scrolls under the rover

      for (let i = 0; i < rockCount; i++) {
        const r = rockData[i];
        const x = THREE.MathUtils.euclideanModulo(r.x - ox + 45, 90) - 45;
        v.set(x, height(x + ox, r.z) - r.s * 0.3, r.z);
        sv.set(r.s * 1.3, r.s, r.s);
        m4.compose(v, r.q, sv);
        rocks.setMatrixAt(i, m4);
      }
      rocks.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < dustCount; i++) {
        dustLife[i] += dt;
        if (dustLife[i] > 1.6) { spawnDust(i, ox); dustLife[i] = 0; continue; }
        dustVel[i * 3 + 1] -= 0.35 * dt;
        dustPos[i * 3] += dustVel[i * 3] * dt;
        dustPos[i * 3 + 1] = Math.max(dustPos[i * 3 + 1] + dustVel[i * 3 + 1] * dt, 0);
        dustPos[i * 3 + 2] += dustVel[i * 3 + 2] * dt;
      }
      (dustGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

      if (hero) {
        // Ride the ground: height and pitch from the back and front wheels.
        const rx = rover.position.x;
        const hb = height(rx - 1.1 + ox, 0), hf = height(rx + 1.1 + ox, 0), hm = height(rx + ox, 0);
        rover.position.y = (hb + hf + hm) / 3 + Math.sin(t * 9) * 0.008;
        rover.rotation.z = Math.atan2(hf - hb, 2.2);
        for (const w of wheels) w.rotation.z -= (speed * dt) / WHEEL_R;

        if (armShoulder && armElbow && clawA && clawB) {
          armShoulder.rotation.z = Math.sin(t * 0.7) * 0.12 - 0.05;
          armElbow.rotation.z = Math.sin(t * 0.9 + 1) * 0.18;
          const open = 0.25 + Math.sin(t * 2.2) * 0.2;
          clawA.rotation.z = open; clawB.rotation.z = -open;
        }
        if (mastHead) mastHead.rotation.y += ((-pointerEased.x * 0.9 - 0.6) - mastHead.rotation.y) * (reduceMotion ? 1 : ease(3, dt));
        if (recLight) recLight.color.setHex(Math.sin(t * 5) > 0 ? 0xff3b2f : 0x3a0d0a);

        // Camera: low, three-quarter view that swings round as you scroll.
        const angle = -0.25 + scroll * 0.55 + pointerEased.x * 0.08;
        const dist = (wide ? 10 : 12.5) - scroll * 1.5;
        camTarget.set(wide ? rx - 2.4 : rx + 0.3, wide ? 1.25 : -0.9, 0);
        camPos.set(rx + Math.sin(angle) * dist, 1.55 + scroll * 1.1 - pointerEased.y * 0.25, Math.cos(angle) * dist);
      } else {
        camTarget.set(0, 0.8, -6);
        camPos.set(Math.sin(t * 0.05) * 1.5 + pointerEased.x * 0.5, 2.0 - pointerEased.y * 0.2, 6);
      }
      camera.position.lerp(camPos, reduceMotion || first ? 1 : ease(3.7, dt));
      first = false;
      camera.lookAt(camTarget);
      stars.rotation.y = t * 0.004;

      renderer.render(scene, camera);
    };

    const start = () => { if (!raf && !reduceMotion && running && !document.hidden) { clock.getDelta(); raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const onVisibility = () => (document.hidden ? stop() : start());

    // While the logo intro plays (landing page, first visit), draw one frame so the shaders are
    // compiled and ready, then wait: the intro gets the GPU to itself and the rover fades in
    // as the intro fades out.
    const waitForIntro = hero && document.documentElement.classList.contains("intro-playing");
    const begin = () => {
      if (running) return;
      running = true;
      mount.classList.add("opacity-100");
      start();
    };
    const onIntroDone = () => begin();

    if (reduceMotion) {
      frame();
      requestAnimationFrame(() => mount.classList.add("opacity-100"));
    } else {
      document.addEventListener("visibilitychange", onVisibility);
      if (waitForIntro) {
        frame(); // compile now, while the intro is still loading its logo
        first = true; // the real first frame snaps the camera again
        window.addEventListener(INTRO_DONE_EVENT, onIntroDone);
      } else {
        requestAnimationFrame(begin);
      }
    }

    return () => {
      stop();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener(INTRO_DONE_EVENT, onIntroDone);
      document.removeEventListener("visibilitychange", onVisibility);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [variant]);

  return (
    <div
      ref={mountRef}
      aria-hidden
      // 100lvh (the tallest viewport) instead of inset-0: on phones the address bar slides in and
      // out while scrolling, and a canvas that followed it would be re-created on every scroll.
      style={{ height: "100lvh" }}
      className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-screen opacity-0 transition-opacity duration-[1200ms] ease-out [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full"
    />
  );
}
