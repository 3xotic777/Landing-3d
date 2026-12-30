// The shop preview, print files and workshop all use these millimetre contours.
import C from 'clipper-lib';
import script from './letras/lobster.json' with { type: 'json' };
import round from './letras/fredoka.json' with { type: 'json' };
import block from './letras/bungee.json' with { type: 'json' };
import { printedName, validTag } from './name-tag.js';

export const baseZ = 2.6, topZ = 3.72;
const scale = 1000;
const pt = (x, y) => ({ X: Math.round(x * scale), Y: Math.round(y * scale) });
const area = C.Clipper.Area;
const ccw = p => area(p) > 0 ? p : p.reverse();
const clean = paths => C.Clipper.CleanPolygons(paths, 7).filter(p => p.length > 2 && Math.abs(area(p)) > 20000);
const exterior = paths => paths.filter(p => area(p) > 0);
function union(paths) {
  const clip = new C.Clipper(C.Clipper.ioStrictlySimple), out = [];
  clip.AddPaths(paths, C.PolyType.ptSubject, true);
  clip.Execute(C.ClipType.ctUnion, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  return clean(out);
}
function offset(paths, radius, line = false) {
  const tool = new C.ClipperOffset(2, 10), out = [];
  tool.AddPaths(paths, C.JoinType.jtRound, line ? C.EndType.etOpenRound : C.EndType.etClosedPolygon);
  tool.Execute(out, scale * radius);
  return clean(out);
}
const circle = (x, y, r, n = 80) => Array.from({ length: n }, (_, i) => {
  const t = i * Math.PI * 2 / n;
  return pt(x + r * Math.cos(t), y + r * Math.sin(t));
});
const box = paths => {
  const { left, top, right, bottom } = C.Clipper.GetBounds(paths);
  return { x: left / scale, y: top / scale, w: (right - left) / scale, h: (bottom - top) / scale };
};
function ornament(id, x, y, r) {
  let points;
  if (id === 1) {
    points = Array.from({ length: 68 }, (_, i) => {
      const t = i * Math.PI / 34;
      return [Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t) + 2) / 16];
    });
  } else if (id === 2) {
    points = Array.from({ length: 10 }, (_, i) => {
      const t = i * Math.PI / 5 - .16, d = i % 2 ? .51 : 1.12;
      return [Math.sin(t) * d, Math.cos(t) * d];
    });
  } else {
    points = [[-.12,1.08],[.68,1.08],[.14,.22],[.74,.22],[-.52,-1.15],[-.22,-.15],[-.81,-.15]];
  }
  return ccw(points.map(([u, v]) => pt(x + r * u, y + r * v)));
}

function typeset(text, style) {
  const font = [script, round, block][style], paths = [];
  let cursor = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], pair = text.slice(i, i + 2);
    const last = j => !text[j] || text[j] === ' ';
    const paired = pair.length === 2 && font.lig[pair + (last(i + 2) ? '$' : '')];
    const [id, width] = paired || (last(i + 1) && font.ends[ch]) || font.chars[ch];
    for (const flat of font.glyphs[id]) {
      const p = [];
      for (let j = 0; j < flat.length; j += 2) p.push([flat[j] + cursor, flat[j + 1]]);
      paths.push(p);
    }
    cursor += width + (font.pairs[pair]?.[0] || 0) + [0, 37, 18][style];
    if (paired) i++;
  }
  return paths;
}

// Fill the counters of the backing only. Carry the eyelet through a thick
// central rib, including across word spaces, and blend any detached accents.
function backing(text, ring, spineEnd, mid) {
  const rib = offset([[pt(ring.x, mid), pt(spineEnd, mid)]], 3.25, true);
  let parts = exterior(union([...offset(exterior(text), 2.06), ...rib, circle(ring.x, mid, 5.18)]));
  for (let n = 0; parts.length > 1 && n < 80; n++) {
    parts.sort((a, b) => area(b) - area(a));
    let dist = Infinity, pair;
    for (const a of parts.at(-1)) for (const b of parts[0]) {
      const d = (a.X - b.X) ** 2 + (a.Y - b.Y) ** 2;
      if (d < dist) { dist = d; pair = [a, b]; }
    }
    parts = exterior(union([...parts, ...offset([pair], 2.06, true)]));
  }
  const smooth = exterior(offset(offset(parts, 1.45), -1.45));
  if (smooth.length !== 1) throw new Error('Revisa el contorno del llavero.');
  return [smooth[0], circle(ring.x, mid, ring.r, 72).reverse()];
}
export function tagOutline(tag) {
  if (!validTag(tag)) throw new Error('Revisa el nombre y los colores.');
  const { style, mark } = tag;
  const raw = typeset(printedName(tag), style);
  const xs = raw.flat().map(p => p[0]), min = Math.min(...xs);
  const width = Math.max(...xs) - min;
  const target = 58 + tag.name.length * 2.15 - (mark ? 8 : 0);
  const em = Math.min([20, 19, 16][style], target * 1000 / width);
  const k = em / 1000, mid = em * [.252, .264, .36][style], end = k * width;
  const shapes = raw.map(p => p.map(([x, y]) => pt((x - min) * k, y * k)));
  const ink = union(shapes);
  const r = Math.max(2.2, Math.min(3.9, em * .22));
  const right = end + 1.95 + r;
  if (mark) ink.push(ornament(mark, right, mid, r));
  const text = union(offset(ink, style === 0 ? Math.max(.092, .235 - em * .0068) : .055));
  const eye = { x: -4.93, y: mid, r: 2.45 };
  const base = backing(text, eye, mark ? right : end - 1.35, mid);
  const mm = paths => paths.map(p => p.map(v => [v.X / scale, v.Y / scale]));
  return { bounds: box(base), base: mm(base), text: mm(text), eye };
}
