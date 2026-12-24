// casephoto.js — still photos of the live 3D scene, for a sick-call task that sends pictures. Each shot: { eye, look, fov, on, filter };
// `on` = things shown for that photo only. Returns { name: data URL }. The camera, the scene and the learner's view are left as they were.
import { THREE } from './render.js';

const W = 480, H = 360;
export function takePhotos(R, shots) {
  const rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const was = R.renderer.getRenderTarget(), buf = new Uint8Array(W * H * 16), big = document.createElement('canvas'), small = document.createElement('canvas'), out = {};
  big.width = W * 2; big.height = H * 2; small.width = W; small.height = H; const g = big.getContext('2d'), s = small.getContext('2d'), img = g.createImageData(W * 2, H * 2);
  for (const [name, { eye, look, fov = 32, on = [], filter = 'none' }] of Object.entries(shots)) {
    const cam = new THREE.PerspectiveCamera(fov, W / H, 0.01, 12); cam.position.copy(eye); cam.lookAt(look);
    on.forEach((o) => { o.visible = true; });
    R.renderer.setRenderTarget(rt); R.renderer.clear(); R.renderer.render(R.scene, cam); R.renderer.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, buf);
    on.forEach((o) => { o.visible = false; });
    for (let y = 0; y < H * 2; y++) img.data.set(buf.subarray((H * 2 - 1 - y) * W * 8, (H * 2 - y) * W * 8), y * W * 8);
    g.putImageData(img, 0, 0); s.filter = filter; s.imageSmoothingQuality = 'high'; s.drawImage(big, 0, 0, W, H); out[name] = small.toDataURL('image/jpeg', 0.86);
  }
  R.renderer.setRenderTarget(was); rt.dispose(); return out;
}
