// Baju kain 3D: bentuknya dari Blender, kainnya dari foto (depan) dan tekstur punggung, dilenturkan di kartu grafis.
// Satuan: piksel foto. Titik nol di bahu, y negatif ke bawah. t = 0 di bahu, 1 di ujung bawah.
import { BOX } from './assets3d.js';

const HEAD = `
uniform float uTwist, uTime, uRipple, uLen; uniform vec2 uBend;
varying vec3 vRest, vRestN;
float clothT(vec3 p) { return clamp(-p.y / uLen, 0.0, 1.0); }
float wavePhase(vec3 p) { return p.y * 0.0085 + p.x * 0.011 + uTime * 2.1; }
mat2 clothTurn(vec3 p) { float t = clothT(p), a = uTwist * t * sqrt(t) * (1.0 + abs(p.x) / 900.0); float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }`;
const NORMAL = `#include <beginnormal_vertex>
{ vRest = position; vRestN = normal; float d = cos(wavePhase(position)) * uRipple * clothT(position);
  objectNormal = normalize(objectNormal + vec3(-d * 0.026, -d * 0.02, 0.0) * sign(objectNormal.z));
  objectNormal.xz = clothTurn(position) * objectNormal.xz; }`;
const VERTEX = `#include <begin_vertex>
{ float t = clothT(position);
  transformed.z += sin(wavePhase(position)) * uRipple * t;
  transformed.xz = clothTurn(position) * transformed.xz;
  transformed.xz += uBend * t * t * uLen;
  transformed.y += dot(uBend, uBend) * t * t * uLen * 0.5; }`;
// Sisi samping memakai kain polos supaya foto depan tidak tertarik memanjang di sana
const FABRIC = `
{ vec2 at = vec2((vRest.x + ${BOX.cx}.0) / ${BOX.w}.0, 1.0 - (uTop - vRest.y) / ${BOX.h}.0);
  vec3 n = normalize(vRestN);
  vec4 f = texture2D(uFront, at);
  float row = uTop + 200.0 + abs(-vRest.y - 200.0);          // lewati garis kerah di tekstur punggung
  vec3 side = texture2D(uCloth, vec2(0.36 + vRest.z / ${BOX.w}.0, 1.0 - row / ${BOX.h}.0)).rgb;
  vec3 skin = mix(mix(texture2D(uCloth, at).rgb, f.rgb, smoothstep(-0.12, 0.12, n.z) * smoothstep(-4.0, 4.0, vRest.z)), side, smoothstep(0.66, 0.94, abs(n.x)));
  diffuseColor.rgb *= gl_FrontFacing ? skin : uLining;
  if (vRest.z > 4.0) diffuseColor.a *= f.a; }`;

const shrink = (img, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); return c; };

export function buildCloth(T, { photo, back, mesh, hex, light = false }) {
  const texture = src => { const t = new T.Texture(src); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const front = texture(light ? shrink(photo, 504, 930) : photo), cloth = texture(back);
  const uniforms = {
    uTwist: { value: 0 }, uTime: { value: 0 }, uRipple: { value: 5 }, uBend: { value: new T.Vector2() }, uLen: { value: mesh.len },
    uFront: { value: front }, uCloth: { value: cloth }, uLining: { value: new T.Color(hex).multiplyScalar(0.22) }, uTop: { value: mesh.top },
  };
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(mesh.pos, 3));
  geo.setIndex(new T.BufferAttribute(mesh.index, 1));
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ roughness: 0.92, alphaTest: 0.45, alphaToCoverage: true, side: T.DoubleSide });
  mat.customProgramCacheKey = () => 'kain';
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${HEAD}`)
      .replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', VERTEX);
    s.fragmentShader = `uniform sampler2D uFront, uCloth; uniform vec3 uLining; uniform float uTop; varying vec3 vRest, vRestN;\n${s.fragmentShader}`.replace('#include <map_fragment>', FABRIC);
  };
  const group = new T.Group(), body = new T.Mesh(geo, mat);
  body.frustumCulled = false;
  group.add(body);
  return { group, uniforms, dim: v => mat.color.setScalar(v), dispose: () => [front, cloth, mat, geo].forEach(o => o.dispose()) };
}
