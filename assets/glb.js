// Shared GLB loading: meshopt-compressed geometry, 4K normal map on desktop, 2K on phones/tablets.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.mjs';
export const small = () => matchMedia('(max-width: 820px), (pointer: coarse)').matches;
export const variant = (url) => (small() ? url.replace(/\.glb$/, '-m.glb') : url);
export function loader() { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l; }
// start after the page has painted, so the first screen (poster image) is not slowed down
export const later = (fn) => { const go = () => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 300)); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); };
// load a model; the earbud the boot screen (script in <head>) already downloads is parsed from that buffer, not fetched again
export function loadGLB(url, onLoad, onError = () => {}) {
  const u = variant(url), boot = window.__boot;
  if (boot && boot.url === u && boot.buf) {
    boot.buf.then((buf) => loader().parse(buf.slice(0), u.replace(/[^/]*$/, ''), onLoad, onError), () => loader().load(u, onLoad, undefined, onError));
    return;
  }
  loader().load(u, onLoad, undefined, onError);
}
