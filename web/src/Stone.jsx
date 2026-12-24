import { useEffect, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, MirroredRepeatWrapping, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, ShadowMaterial, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer } from "three";
import { calm } from "./motion.jsx";

// A block of rock cut into slabs. Each slab is { tone, from, to } in dollars, so its height is what it is worth.
const TINT = { safe: "#c3d3f8", rise: "#fbd0be", mid: "#f8e4b4" }, HALF = 1;
const CORNERS = [[-HALF, HALF], [HALF, HALF], [HALF, -HALF], [-HALF, -HALF]]; // front, right, back, left
const FACES = [[0, 1], [1, 2], [2, 3], [3, 0]];

function slabGeometry() {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(24 * 3), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(24 * 2), 2));
  const idx = []; for (let f = 0; f < 6; f++) { const o = f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setIndex(idx); g.addGroup(0, 24, 0); g.addGroup(24, 12, 1);
  return g;
}
// lo and hi give the height of the slab's floor and roof at each corner
function shape(g, lo, hi) {
  const p = g.attributes.position, t = g.attributes.uv; let n = 0;
  const put = (x, y, z, u, v) => { p.setXYZ(n, x, y, z); t.setXY(n, u, v); n++; };
  FACES.forEach(([a, b], f) => { const [ax, az] = CORNERS[a], [bx, bz] = CORNERS[b]; put(ax, lo[a], az, f / 2, lo[a] / 4); put(bx, lo[b], bz, (f + 1) / 2, lo[b] / 4); put(bx, hi[b], bz, (f + 1) / 2, hi[b] / 4); put(ax, hi[a], az, f / 2, hi[a] / 4); });
  CORNERS.forEach(([x, z], i) => put(x, hi[i], z, x / 3, z / 3));
  [3, 2, 1, 0].forEach((i) => { const [x, z] = CORNERS[i]; put(x, lo[i], z, x / 3, z / 3); });
  p.needsUpdate = t.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}

export default function Stone({ slabs, unit = 0.22, skew = 0, gap = 0.5, label, view = 6.6 }) {
  const host = useRef(null), props = useRef(null);
  props.current = { slabs, unit, skew, gap, view };
  useEffect(() => {
    const el = host.current, canvas = el.querySelector("canvas"), tags = [...el.querySelectorAll(".pin")], still = calm();
    let gl; try { gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" }); } catch { el.classList.add("flat"); return; }
    gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap;
    const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 0.1, 60), body = new Group(), load = new TextureLoader(), trash = [];
    scene.add(new HemisphereLight("#ffffff", "#c9bfae", 2.1), body);
    const sun = new DirectionalLight("#fff4e4", 2.7); sun.position.set(-2.4, 7, 5.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 9; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -4 }); scene.add(sun);
    const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.17 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    let drawn = 0; // the block stays hidden until its rock has loaded
    const parts = props.current.slabs.map((s) => {
      const map = load.load(`/art/stone-${s.tone}.webp`, () => { drawn++; el.wake?.(); }, undefined, () => { side.map = side.bumpMap = null; side.color.set(TINT[s.tone]); side.needsUpdate = true; drawn++; el.wake?.(); }); map.wrapS = RepeatWrapping; map.wrapT = MirroredRepeatWrapping; map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
      const side = new MeshStandardMaterial({ map, roughness: 0.82, bumpMap: map, bumpScale: 1.4 }), face = new MeshStandardMaterial({ color: new Color(TINT[s.tone]), roughness: 0.5 });
      const mesh = new Mesh(slabGeometry(), [side, face]); mesh.castShadow = mesh.receiveShadow = true; body.add(mesh); trash.push(map, side, face, mesh.geometry);
      return { mesh, from: s.from, to: s.to, y: 0 };
    });
    let open = still ? 1 : 0, turn = 0, wantTurn = 0, dirty = true, seen = false, frame = 0, last = 0, started = 0, w = 0, h = 0, high = 0;
    const size = () => { w = el.clientWidth; h = el.clientHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; dirty = true; };
    const v = new Vector3();
    const draw = (now) => {
      const P = props.current, dt = Math.min(0.05, (now - last) / 1000 || 0.016), ease = (r) => (still ? 1 : 1 - Math.exp(-dt * r)); last = now; started ||= now;
      if (!still && el.dataset.ready && now - started > 500) open += (1 - open) * ease(2.6);
      turn += (wantTurn - turn) * ease(4); body.rotation.y = -Math.PI / 4 + turn + (still ? 0 : Math.sin(now / 3200) * 0.05);
      let top = 0, lift = 0;
      parts.forEach((q, i) => {
        const s = P.slabs[i]; q.from += (s.from - q.from) * ease(9); q.to += (s.to - q.to) * ease(9);
        const lo = q.from * P.unit, hi = q.to * P.unit, tall = Math.max(0, hi - lo), tilt = (edge, on) => CORNERS.map(([x, z]) => edge + (on ? P.skew * (x - z) * 0.5 : 0));
        q.mesh.visible = tall > 0.012;
        shape(q.mesh.geometry, tilt(lo, i > 0), tilt(hi, i < parts.length - 1));
        if (i > 0 && q.mesh.visible) lift += P.gap * open;
        q.y += (lift - q.y) * (still ? 1 : ease(14));
        const bob = still || i === 0 ? 0 : Math.sin(now / 1300 + i) * 0.035 * open;
        q.mesh.position.set(0, q.y + bob, 0);
        q.mid = lo + tall / 2 + q.y + bob; if (q.mesh.visible) top = hi + q.y;
      });
      high += (top - high) * (high ? ease(5) : 1);
      const room = w - (w < 700 ? 262 : 420), far = Math.max(P.view, (3.94 * h) / Math.max(120, room)); // step back until the names fit on both sides
      cam.position.set(0, high / 2 + far * 0.62, far * 1.5); cam.lookAt(0, high / 2 - 0.05, 0);
      gl.render(scene, cam); if (!el.dataset.ready && drawn === parts.length) { el.dataset.ready = "1"; started = now; }
      parts.forEach((q, i) => { // names take turns: right corner, left corner
        const t = tags[i]; if (!t) return;
        const left = i % 2; v.set(left ? -1.46 : 1.46, q.mid, 0).project(cam); t.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(${left ? -100 : 0}%, -50%)`; t.style.opacity = q.mesh.visible ? Math.max(0, open * 1.6 - 0.6) : 0;
      });
      frame = seen && (!still || dirty) ? requestAnimationFrame(draw) : 0; dirty = false;
    };
    const wake = () => { dirty = true; if (seen && !frame) frame = requestAnimationFrame(draw); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(el);
    const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(el);
    const move = (e) => { if (e.pointerType === "mouse" && !still) wantTurn = (e.clientX / innerWidth - 0.5) * 0.7; };
    addEventListener("pointermove", move, { passive: true });
    el.wake = wake;
    return () => { cancelAnimationFrame(frame); io.disconnect(); ro.disconnect(); removeEventListener("pointermove", move); trash.forEach((x) => x.dispose()); floor.geometry.dispose(); floor.material.dispose(); gl.dispose(); delete el.dataset.ready; };
  }, []);
  useEffect(() => { host.current.wake?.(); });
  return (
    <div className="stone" ref={host} role="img" aria-label={label}>
      <canvas />
      {slabs.map((s) => <span className="pin" key={s.name} data-tone={s.tone}><small>{s.name}</small><b className="num">{s.value}</b></span>)}
    </div>
  );
}
