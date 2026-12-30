import { tagOutline } from './tag-outline.js';
import { tagColors, tagStyles } from './name-tag.js';

const path = rings => rings.map(r => 'M' + r.map(([x, y]) => x + ' ' + -y).join('L') + 'Z').join('');
const tint = (hex, light) => '#' + hex.slice(1).match(/../g).map(s => {
  const n = parseInt(s, 16);
  return Math.round(light < 0 ? n * (1 + light) : n + (255 - n) * light).toString(16).padStart(2, '0');
}).join('');
const gradient = (id, stops, coords = 'x1="15%" y1="0%" x2="65%" y2="100%"') =>
  '<linearGradient id="' + id + '" ' + coords + '>' +
  stops.map((c, i) => '<stop offset="' + i / (stops.length - 1) + '" stop-color="' + c + '"/>').join('') +
  '</linearGradient>';
const face = (id, c) => gradient(id + 'fill', [tint(c,.15), c, c, tint(c,-.07)]) +
  gradient(id + 'edge', [tint(c,-.09), tint(c,-.29), tint(c,-.12), tint(c,-.38)], 'x1="0" y1="0" x2="100%" y2="45%"');
function metal(id) {
  return gradient(id + 'steel', ['#756e61','#fffcf8','#9e9d95','#5c5c58','#e5e7e6','#ffffff','#7e7976','#f1eee7','#adaaa6','#595556'],
    'x1="12%" y1="12%" x2="83%" y2="85%"');
}
function ring(id, x, y) {
  const loop = '<ellipse cx="-17" cy="0" rx="10.1" ry="9.6"/>';
  const shine = '<path d="M-26.6 -1.3 A9.8 9.35 0 0 1 -12 -8 M-7.4 1 Q-9 10 -18 9.4"/>';
  const bridge = '<path d="M-9.6 0 C-10 -5.62 .22 -5.92 0 -.56"/>';
  const use = (p, c, w, y = 0) => '<g stroke="' + c + '" stroke-width="' + w + '" transform="translate(0 ' + y + ')">' + p + '</g>';
  const steel = 'url(#' + id + 'steel)';
  return '<g fill="none" stroke-linecap="round" transform="translate(' + x + ' ' + y + ')">' +
    use(loop, '#20171540', 2.1, 1.2) + use(loop, '#71685d', 1.67, .53) +
    use(loop, '#f0efec', 1.36, .34) + use(loop, '#685e53', 1.56) + use(loop, steel, 1.3) +
    use(shine, '#ffffffe6', .33, -.22) + use('<path d="M-25 6 Q-23 9 -18 9.6"/>', '#575757', .22) +
    use('<path d="M-9.6 0 C-10 3 -7.4 4 -5.95 4"/>', '#73685b', 1.08) +
    use(bridge, '#47383155', 1.3, .54) + use(bridge, '#74695c', 1.32) + use(bridge, steel, 1.09) +
    use(bridge, '#ffffffbf', .24, -.22) + '</g>';
}
const cache = new Map();
export function previewOutline(t) {
  const key = t.style + ':' + t.mark + ':' + t.name;
  if (cache.has(key)) return cache.get(key);
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  const g = tagOutline(t);
  cache.set(key, g);
  return g;
}

// All attributes below are internal IDs, geometry and palette constants.
// User-supplied text is converted to outlines and never inserted as markup.
export function previewSvg(t, front = false, id = 'nt', g = previewOutline(t)) {
  const { base, text, bounds: b, eye } = g;
  const bg = tagColors[t.base][1], fg = tagColors[t.letters][1];
  const left = eye.x - 28.8, right = b.x + b.w + 1.6, cx = (left + right) / 2;
  const cy = -b.y - b.h / 2;
  const w = right - left + 3, h = Math.max(b.h, 22) + (front ? 6 : 13 + w * .19);
  const ref = (k, fill, y, opt = '') => '<use href="#' + id + k + '" fill="' + fill + '" y="' + y + '" ' + opt + '/>';
  const url = k => 'url(#' + id + k + ')';
  const layer = (k, color, depth) => {
    let body = '';
    if (!front) {
      body += ref(k, '#1b1213a1', depth + .29, 'filter="' + url(k === 'back' ? 'blur' : 'fine') + '"');
      for (let i = depth; i > .06; i -= .13) body += ref(k, url(k + 'edge'), i.toFixed(2));
    }
    return body + ref(k, tint(color,.27), -.075) + ref(k, url(k + 'fill'), 0);
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    [cx - w/2, cy - h/2, w, h].join(' ') + '" aria-hidden="true" focusable="false">' +
    '<defs><path id="' + id + 'back" d="' + path(base) + '"/><path id="' + id + 'top" d="' + path(text) + '"/>' +
    face(id + 'back', bg) + face(id + 'top', fg) + metal(id) +
    '<filter id="' + id + 'blur" x="-50%" y="-95%" width="200%" height="300%"><feGaussianBlur stdDeviation="1.55"/></filter>' +
    '<filter id="' + id + 'fine" x="-25%" y="-50%" width="150%" height="200%"><feGaussianBlur stdDeviation=".33"/></filter></defs>' +
    '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + (front ? 0 : -12) +
    ') scale(1 ' + (front ? 1 : .92) + ') translate(' + (-cx) + ' ' + (-cy) + ')">' +
    (!front ? '<g opacity=".46" transform="translate(.6 2.3)">' +
      ref('back','#4b221d',1.1,'filter="' + url('blur') + '"') + '</g>' : '') +
    layer('back', bg, 1.4) + '<g transform="translate(0 ' + (front ? 0 : -.72) + ')">' +
    layer('top', fg, .75) + '</g>' + ring(id, eye.x, -eye.y) + '</g></svg>';
}

export function styleSvg(style) {
  const g = previewOutline({ name: tagStyles[style], style, mark: 0, base: 1, letters: 0 });
  const flat = g.text.flat(), xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
  const left = Math.min(...xs), top = -Math.max(...ys);
  const box = [left - .4, top - .4, Math.max(...xs) - left + .8, -top - Math.min(...ys) + .8];
  return '<svg aria-hidden="true" viewBox="' + box.join(' ') + '" fill="currentColor"><path d="' + path(g.text) + '"/></svg>';
}

export function cartTagUrl(t) {
  const svg = previewSvg(t).replace('<svg ', '<svg width="350" height="212" ');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
