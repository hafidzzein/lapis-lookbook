// Kamera adegan Lapisan, dipakai panggung 3D dan versi ringannya supaya bingkainya sama.
import { BOX } from './assets3d.js';

export const UNIT = 1 / 400;                 // piksel foto -> satuan adegan
export const FOV = 28, VIEW = 2 * Math.tan((FOV / 2) * Math.PI / 180);
const mix = (a, b, t) => a + (b - a) * t;

// Nilai yang digerakkan scroll. y = ketinggian baju di atas tempatnya
export const makeFilm = () => ({
  state: [0, 1, 2].map(i => ({ y: i ? 7 : -0.3, dim: i ? 1 : 0, slim: 1 - (2 - i) * 0.02 })),
  view: { step: 0, near: 0, ry: 0 },
});
// 0..1: seberapa jauh lengan baju ke-i sudah tertutup baju berlengan di luarnya (lebar di bawah 600 = rompi)
export const covered = (cuts, state, i) => Math.max(0, ...[1, 2].filter(j => j > i && cuts.pieces[j][2] > 600).map(j => Math.max(0, 1 - state[j].y / 0.7)));

// step 0..2 = bingkai pas untuk baju ke-n, near = mendekat ke ujung lengan baju luar
export function frame({ pieces, cuff }, view, aspect) {
  const narrow = aspect < 0.9;
  const fit = pieces.map(([top, len, wide]) => ({
    y: (BOX.cy - top - len / 2 + 25) * UNIT,
    d: Math.max((len + 70) * UNIT / (VIEW * (narrow ? 0.6 : 0.8)), (wide + 90) * UNIT / (VIEW * aspect * 0.96)),
  }));
  const i = Math.min(1, Math.floor(view.step)), t = view.step - i;
  const y = mix(fit[i].y, fit[i + 1].y, t), d = mix(fit[i].d, fit[i + 1].d, t) * (1 - 0.56 * view.near);
  return {
    x: cuff[0] * UNIT * view.near * 0.8,
    y: mix(y, (BOX.cy - pieces[2][0] + cuff[1] + 60) * UNIT, view.near) - (narrow ? 0.12 * VIEW * d : 0),
    d,
  };
}
