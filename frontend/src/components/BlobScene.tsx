import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Small self-contained Three.js scene: a morphing mint blob with orbiting
 * rings and satellite spheres in the FlowBoard palette.
 * - Lazy-loaded by the landing page (code-split chunk).
 * - Pauses when scrolled off-screen; renders a single static frame for
 *   prefers-reduced-motion users.
 * - Fully disposed on unmount.
 */
export default function BlobScene() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.z = 6.4;

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 4, 5);
    scene.add(key);
    const pinkGlow = new THREE.PointLight(0xff5a7a, 26, 30);
    pinkGlow.position.set(-4, -2, 3);
    scene.add(pinkGlow);
    const tealGlow = new THREE.PointLight(0x12a5bc, 18, 30);
    tealGlow.position.set(4, 2, -2);
    scene.add(tealGlow);

    const group = new THREE.Group();
    scene.add(group);

    // Morphing blob
    const blobGeo = new THREE.SphereGeometry(1.35, 72, 72);
    const pos = blobGeo.getAttribute('position') as THREE.BufferAttribute;
    const original = new Float32Array(pos.array);
    const blob = new THREE.Mesh(
      blobGeo,
      new THREE.MeshStandardMaterial({ color: 0x2ee6a8, roughness: 0.28, metalness: 0.08 }),
    );
    group.add(blob);

    // Orbiting rings
    const ringPink = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.055, 18, 140),
      new THREE.MeshStandardMaterial({ color: 0xff5a7a, roughness: 0.35, metalness: 0.1 }),
    );
    ringPink.rotation.set(1.15, 0.25, 0);
    const ringTeal = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.04, 16, 130),
      new THREE.MeshStandardMaterial({ color: 0x12a5bc, roughness: 0.35, metalness: 0.1 }),
    );
    ringTeal.rotation.set(0.9, -0.4, 0.2);
    group.add(ringPink, ringTeal);

    // Satellite spheres
    const orbitGroup = new THREE.Group();
    const satellites: Array<{ mesh: THREE.Mesh; radius: number; speed: number; phase: number; lift: number }> = [
      { mesh: new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 32), new THREE.MeshStandardMaterial({ color: 0x12a5bc, roughness: 0.3 })), radius: 2.35, speed: 0.9, phase: 0, lift: 0.5 },
      { mesh: new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 32), new THREE.MeshStandardMaterial({ color: 0xff5a7a, roughness: 0.3 })), radius: 2.7, speed: -0.65, phase: 2.1, lift: -0.35 },
      { mesh: new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 32), new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.3 })), radius: 2.05, speed: 1.25, phase: 4.2, lift: 0.85 },
    ];
    satellites.forEach((s) => orbitGroup.add(s.mesh));
    group.add(orbitGroup);

    function distort(t: number) {
      const arr = pos.array as Float32Array;
      for (let i = 0; i < pos.count; i++) {
        const ox = original[i * 3];
        const oy = original[i * 3 + 1];
        const oz = original[i * 3 + 2];
        const len = Math.hypot(ox, oy, oz) || 1;
        const n = Math.sin(t * 1.25 + ox * 2.6 + oy * 3.4) * 0.5 + Math.cos(t * 0.9 + oz * 3.1 + ox * 1.7) * 0.5;
        const r = 1.35 * (1 + n * 0.075);
        arr[i * 3] = (ox / len) * r;
        arr[i * 3 + 1] = (oy / len) * r;
        arr[i * 3 + 2] = (oz / len) * r;
      }
      pos.needsUpdate = true;
      blobGeo.computeVertexNormals();
    }

    let mouseX = 0;
    let mouseY = 0;
    let smoothX = 0;
    let smoothY = 0;
    function onPointerMove(e: PointerEvent) {
      if (e.pointerType !== 'mouse') return;
      const rect = host!.getBoundingClientRect();
      mouseX = (e.clientX - rect.left) / rect.width - 0.5;
      mouseY = (e.clientY - rect.top) / rect.height - 0.5;
    }
    host.addEventListener('pointermove', onPointerMove);

    function resize() {
      const w = host!.clientWidth || 300;
      const h = host!.clientHeight || 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let visible = true;
    const io = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
    io.observe(host);

    const start = performance.now();
    function renderFrame(now: number) {
      const t = (now - start) / 1000;
      distort(t);
      smoothX += (mouseX - smoothX) * 0.06;
      smoothY += (mouseY - smoothY) * 0.06;
      group.rotation.y = t * 0.12 + smoothX * 0.7;
      group.rotation.x = Math.sin(t * 0.4) * 0.05 - smoothY * 0.4;
      ringPink.rotation.z = t * 0.18;
      ringTeal.rotation.z = -t * 0.12;
      satellites.forEach((s) => {
        const a = t * s.speed + s.phase;
        s.mesh.position.set(Math.cos(a) * s.radius, Math.sin(t * 0.9 + s.phase) * s.lift, Math.sin(a) * s.radius);
      });
      renderer.render(scene, camera);
    }

    let raf = 0;
    let disposed = false;
    if (reduced) {
      renderFrame(start);
    } else {
      const loop = (now: number) => {
        if (disposed) return;
        if (visible) renderFrame(now);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose?.();
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, []);

  if (failed) {
    return (
      <div className="blob-fallback">
        <span className="hand-note">WebGL took the day off — the CSS carousel above still spins.</span>
      </div>
    );
  }
  return <div ref={hostRef} className="blob-canvas" role="img" aria-label="Interactive WebGL animation: a morphing mint blob with orbiting rings that leans toward your mouse" />;
}
