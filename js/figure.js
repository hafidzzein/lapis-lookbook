// Gambar satu look sampai lapisan tertentu (1 kemeja, 2 + tengah, 3 lengkap).
// Foto dipakai bila tersedia; ilustrasi SVG jadi pengganti bila belum ada atau gagal dimuat.
let uid = 0;
const FULL = '0 0 400 900';
const TORSO = '65 95 270 360';

const hairBack = {
  bun: h => `<circle cx="200" cy="26" r="17" fill="${h}"/>`,
  bob: h => `<path d="M160 72q-4-54 40-54t40 54l5 50q-20 10-45 10t-45-10z" fill="${h}"/>`,
  curly: h => [[166, 52], [178, 32], [200, 24], [222, 32], [234, 52], [238, 76], [162, 76]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="19" fill="${h}"/>`).join(''),
  short: () => '',
};
const hairFront = h => `<path d="M168 76q-6-46 32-46t32 46q-5-22-18-27-24 8-38 2-6 8-8 25z" fill="${h}"/>`;

const sleeves = (fill, w, end) => `
  <path d="M${152 - w} 154q-30 8-36 78l-14 ${end - 240}q-1 12 ${11 + w} 13t${17 + w / 2}-9l28-${end - 330}z" fill="${fill}"/>
  <path d="M${248 + w} 154q30 8 36 78l14 ${end - 240}q1 12-${11 + w} 13t-${17 + w / 2}-9l-28-${end - 330}z" fill="${fill}"/>`;

const shirt = c => `
  ${sleeves(c, 0, 432)}
  <path d="M176 142q-30 12-42 30l6 258q60 14 120 0l6-258q-12-18-42-30l-24 14z" fill="${c}"/>
  <path d="M200 160v274" stroke="#000" stroke-opacity=".2" stroke-width="1.5"/>
  ${[186, 226, 266, 306, 346, 386].map(y => `<circle cx="205" cy="${y}" r="2.4" fill="#000" fill-opacity=".35"/>`).join('')}`;
const collar = c => `
  <path d="M177 136l23 26-20 20-14-34z" fill="${c}" stroke="#000" stroke-opacity=".18"/>
  <path d="M223 136l-23 26 20 20 14-34z" fill="${c}" stroke="#000" stroke-opacity=".18"/>`;

const mid = c => `
  ${sleeves(c, 3, 436)}
  <path d="M172 146q-32 12-44 28l7 262q65 15 130 0l7-262q-12-16-44-28-28 34-56 0z" fill="${c}"/>
  <path d="M172 146q28 34 56 0l5 5q-33 40-66 0z" fill="#000" fill-opacity=".14"/>
  <path d="M135 418q65 15 130 0v18q-65 15-130 0z" fill="#000" fill-opacity=".12"/>
  ${[150, 166, 182, 218, 234, 250].map(x => `<path d="M${x} 196v222" stroke="#000" stroke-opacity=".07" stroke-width="3"/>`).join('')}`;

const OUTER = {
  coat: { len: 690, gap: 26, w: 12, flare: 14 },
  puffer: { len: 440, gap: 20, w: 24, flare: 6 },
  blazer: { len: 490, gap: 24, w: 8, flare: 6 },
  suede: { len: 440, gap: 24, w: 10, flare: 0 },
  field: { len: 510, gap: 22, w: 12, flare: 6 },
};
const outer = (c, type) => {
  const { len, gap, w, flare } = OUTER[type];
  const L = 128 - w / 2, R = 272 + w / 2;
  const left = `M170 142q-34 12-${170 - L} 34l${4 - flare} ${len - 176}q30 10 ${196 - gap - L - 4 + flare} 6L${200 - gap} 300z`;
  const right = `M230 142q34 12 ${R - 230} 34l${flare - 4} ${len - 176}q-30 10-${R - 4 + flare - 204 - gap} 6L${200 + gap} 300z`;
  const shade = 'fill="#000" fill-opacity=".16"';
  let detail = '';
  if (type === 'coat' || type === 'blazer') {
    detail = `<path d="M170 142l-16 44 14 12-8 14 ${40 - gap} 88z" ${shade}/><path d="M230 142l16 44-14 12 8 14-${40 - gap} 88z" ${shade}/>
      <path d="M134 372h32v7h-32zM234 372h32v7h-32z" ${shade}/>`;
  } else {
    detail = `<path d="M170 142q-12 6-14 16l22 34 6-32z" ${shade}/><path d="M230 142q12 6 14 16l-22 34-6-32z" ${shade}/>`;
  }
  if (type === 'puffer') {
    detail += [206, 252, 298, 344, 390].map(y => `<path d="M${L} ${y}q24 9 ${198 - gap - L} 1M${R} ${y}q-24 9-${R - 202 - gap} 1" stroke="#fff" stroke-opacity=".2" stroke-width="2.5" fill="none"/>`).join('');
  }
  if (type === 'field') {
    detail += [[136, 224], [232, 224], [134, 372], [234, 372]].map(([x, y]) => `<path d="M${x} ${y}h32v44h-32z" ${shade}/><path d="M${x} ${y}h32v13h-32z" ${shade}/>`).join('');
  }
  if (type === 'suede') {
    detail += `<path d="M${200 - gap} 300L${196 - gap} 440M${200 + gap} 300L${204 + gap} 440" stroke="#E9D9B8" stroke-opacity=".7" stroke-width="2.5"/><path d="M130 424h40v18h-40zM230 424h40v18h-40z" ${shade}/>`;
  }
  return `${sleeves(c, w, 438)}<path d="${left}" fill="${c}"/><path d="${right}" fill="${c}"/>${detail}`;
};

function svg(look, upto, crop) {
  const f = look.figure, [a, b, c] = look.items.map(i => i.hex), id = `sh${uid++}`;
  return `<svg class="art" viewBox="${crop ? TORSO : FULL}" preserveAspectRatio="xMidYMax ${crop ? 'slice' : 'meet'}" aria-hidden="true" focusable="false">
    <defs><linearGradient id="${id}"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-opacity="0"/><stop offset="1" stop-opacity=".3"/></linearGradient>
    <mask id="${id}m"><g filter="brightness(0) invert(1)" style="filter:brightness(0) invert(1)">BODY</g></mask></defs>
    BODY<rect width="400" height="900" fill="url(#${id})" mask="url(#${id}m)"/></svg>`.replaceAll('BODY', `
    ${hairBack[f.hairStyle](f.hair)}
    <path d="M184 104h32v44q-16 16-32 0z" fill="${f.skin}"/><path d="M184 118q16 14 32 0v10q-16 14-32 0z" fill="#000" fill-opacity=".14"/>
    <ellipse cx="200" cy="78" rx="31" ry="39" fill="${f.skin}"/>${hairFront(f.hair)}
    <ellipse cx="111" cy="450" rx="11" ry="17" fill="${f.skin}"/><ellipse cx="289" cy="450" rx="11" ry="17" fill="${f.skin}"/>
    <path d="M136 846q-6 26 4 28h42q5-14 0-30zM264 846q6 26-4 28h-42q-5-14 0-30z" fill="${f.shoes}"/>
    <path d="M140 408h120l12 444q-30 8-58 0l-14-352-14 352q-28 8-58 0z" fill="${f.pants}"/><path d="M200 440v60" stroke="#000" stroke-opacity=".25" stroke-width="2"/>
    ${shirt(a)}${upto > 1 ? mid(b) : ''}${collar(a)}${upto > 2 ? outer(c, f.outer) : ''}`);
}

export function renderFigure(look, upto, { garment = false, lazy = false, src = null } = {}) {
  const el = document.createElement('span');
  el.className = garment ? 'figure figure--garment' : 'figure';
  const drawArt = () => { el.innerHTML = svg(look, upto, garment); };
  if (!look.hasPhotos) { drawArt(); return el; }
  const img = garment ? new Image() : new Image(900, 1600);
  img.alt = '';
  img.draggable = false;
  if (lazy) img.loading = 'lazy';
  img.addEventListener('error', drawArt, { once: true });
  img.src = src ?? (garment ? look.hangs : look.images)[upto - 1];
  el.append(img);
  return el;
}
