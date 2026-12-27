import { icon } from './icons.js';

// Studio sheets use a 6 × 4 grid for one revolution or one mechanical movement.
const columns = 6;
const frames = 24;
const sheetPath = /^(?:giro|despiece)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;
// Each offset presents the most recognizable view of the piece at zero degrees.
const openingFrames = new Map([
  ['giro/maceta-plantosaurio', 8],
  ['giro/maceta-lectora', 19],
  ['giro/maceta-nina-floral', 23],
  ['giro/cuenco-gato', 23],
  ['giro/arbol-joyero-gato', 21],
  ['giro/gato-cola-alta', 3],
  ['giro/arbol-joyero', 21],
  ['giro/mano-anillos', 21],
  ['giro/joyero-gotico', 21],
  ['giro/reno-navideno', 22],
  ['giro/bandeja-panda', 1],
]);
export const openingFrame = model => openingFrames.get(model) ?? 0;

export function isTurntable(model, design) {
  // Native models can have two studio cameras for the painted finish alone.
  return sheetPath.test(model) || Boolean(design?.detailView);
}

export function filamentSheet(model) {
  const slug = sheetPath.exec(model)?.[1];
  if (slug) return slug;
  if (typeof model === 'string' && /^(?:coleccion\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(model))
    return 'nativos/' + model;
  return null;
}

export function viewLabel(model, design) {
  if (!isTurntable(model, design)) return 'Girar modelo en 3D';
  return model.startsWith('despiece/') ? 'Ver las piezas en 360°' : 'Girar en 360°';
}

// Both studio photos and turntables encode the same physical surface data.
// Red records lighting and green records the height above the print bed.
function applyInks(ctx, colors) {
  const palette = colors.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
  const pixels = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const shade = data[i] / 255;
    const ink = palette[Math.floor(data[i + 1] * palette.length / 256)];
    data[i] = ink[0] * shade;
    data[i + 1] = ink[1] * shade;
    data[i + 2] = ink[2] * shade;
  }
  ctx.putImageData(pixels, 0, 0);
}

export async function studioPrint(path, colors) {
  const map = new Image();
  map.src = path.replace('/media/', '/filamentos/fotos/');
  return tintedImage(map, colors);
}

export function orderThumbnail(slug, colors) {
  const map = new Image();
  map.src = '/filamentos/vistas/' + slug + '.webp';
  return tintedImage(map, colors);
}

async function tintedImage(map, colors) {
  await map.decode();
  const canvas = document.createElement('canvas');
  canvas.width = map.naturalWidth;
  canvas.height = map.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(map, 0, 0);
  applyInks(ctx, colors);
  return canvas.toDataURL();
}

export async function showTurntable(host, model, { colors, design, pose, onMechanism } = {}) {
  const slug = sheetPath.exec(model)?.[1];
  const path = design?.key || (colors ? filamentSheet(model) : slug);
  if (!path) throw new Error('Vista no disponible');
  const sheet = new Image();
  const zoom = design?.painted?.zoom;
  // Keep the same resolution for both cameras if the screen turns between taps.
  const mobile = (zoom || design?.mobileSheet) && matchMedia('(max-width: 760px)').matches;
  const designFile = design && design.key + (mobile ? '-movil' : '') + '.webp';
  if (zoom) {
    sheet.src = '/disenos/pintados/' + designFile;
  } else {
    sheet.src = design ? '/disenos/' + designFile : (colors ? '/filamentos/' : '/giros/') + path + '.webp';
  }
  await sheet.decode();

  const canvas = document.createElement('canvas');
  const w = sheet.naturalWidth / columns;
  const h = sheet.naturalHeight / (frames / columns);
  canvas.width = w;
  canvas.height = h;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', zoom ? 'Vista giratoria de la referencia pintada' : 'Vista giratoria de la pieza');
  const ctx = canvas.getContext('2d', { willReadFrequently: Boolean(colors && !design) });
  if (!ctx) throw new Error('Vista no disponible');

  const label = document.createElement('label');
  const caption = document.createTextNode('Girar');
  label.append(caption);
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(frames - 1);
  label.append(slider);
  host.classList.add('turntable');
  host.classList.toggle('monochrome', Boolean(design?.monochrome));
  host.classList.toggle('wide-turn', Boolean(design?.wide));
  host.replaceChildren(canvas, label);
  const firstFrame = openingFrame(model);
  // Match the orbit when a visitor switches between a GLB and a studio finish.
  const step = 2 * Math.PI / frames;
  const start = (design?.studioAngle ?? 0) * Math.PI / 180;
  let frame = pose?.frame ?? Math.round(((pose?.azimuth ?? start) - start) / step);
  // The close-up for a mechanism is a sequence in its own right. Keep its
  // position separate so returning to the full scene restores the user's angle.
  const motion = design?.mechanism;
  let actionFrame = motion?.loop ? 7 : frames - 1;
  let closeup = false;
  let drag;
  let detail;
  if (zoom || design?.detailView) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inspect-finish';
    const expand = design.detailLabel || 'Acercar';
    const collapse = design.detailLabel ? 'Volver' : 'Alejar';
    button.innerHTML = icon('search') + '<span></span>';
    button.lastElementChild.textContent = expand;
    button.setAttribute('aria-expanded', 'false');
    if (design.detailView) button.title = design.detailView;
    button.onclick = async () => {
      // A second sheet shows a detail or the travel of the moving part.
      // Only fetch it on demand and keep the normal viewer usable on failure.
      if (design.detailView && !detail) {
        const image = new Image();
        button.disabled = true;
        button.lastElementChild.textContent = 'Cargando…';
        image.src = '/disenos/detalle/' + designFile;
        try {
          await image.decode();
          detail = image;
        } catch {
          button.lastElementChild.textContent = 'Reintentar';
          return;
        } finally {
          button.disabled = false;
        }
        if (!host.contains(button)) return;
      }
      drag = null;
      closeup = !closeup;
      if (motion) {
        caption.data = closeup ? motion.label : 'Girar';
        host.classList.toggle('showing-mechanism', closeup);
        host.setAttribute('aria-label', closeup ? design.detailView : 'Maqueta en 360 grados. Arrastra para girar.');
        onMechanism?.(closeup);
        slider.setAttribute('aria-label', closeup ? design.detailView : 'Girar la maqueta');
      }
      host.classList.toggle(detail ? 'detail-view' : 'close-up', closeup);
      if (detail) canvas.setAttribute('aria-label', closeup ? design.detailView : 'Vista giratoria de la pieza');
      button.lastElementChild.textContent = closeup ? collapse : expand;
      button.setAttribute('aria-expanded', String(closeup));
      draw(closeup && motion ? actionFrame : frame);
    };
    host.append(button);
  }
  let palette;
  function setColors(next) {
    if (design) return;
    palette = next;
    draw(frame);
  }
  function draw(value) {
    const active = closeup && motion;
    const stop = active && !motion.loop;
    const index = stop ? Math.max(0, Math.min(frames - 1, value)) : ((value % frames) + frames) % frames;
    if (active) actionFrame = index;
    else frame = index;
    slider.value = String(index);
    slider.setAttribute('aria-valuetext', stop
      ? Math.round(index / (frames - 1) * 100) + ' % de apertura'
      : (index * 360 / frames) + ' grados');
    const sourceFrame = active ? actionFrame : (firstFrame + frame) % frames;
    const source = closeup && detail ? detail : sheet;
    const height = closeup && zoom ? Math.round(h / zoom) : h;
    if (canvas.height !== height) canvas.height = height;
    ctx.clearRect(0, 0, w, height);
    ctx.drawImage(source, (sourceFrame % columns) * w, Math.floor(sourceFrame / columns) * h, w, height, 0, 0, w, height);
    if (palette) applyInks(ctx, palette);
  }
  slider.oninput = () => draw(Number(slider.value));
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, frame: Number(slider.value) };
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = (event) => {
    if (drag?.id !== event.pointerId) return;
    const offset = (drag.x - event.clientX) / Math.max(1, canvas.clientWidth);
    const finite = closeup && motion && !motion.loop;
    const next = drag.frame + Math.round(offset * (finite ? -frames : frames));
    const target = finite ? Math.max(0, Math.min(frames - 1, next)) : ((next % frames) + frames) % frames;
    if (target !== Number(slider.value)) draw(target);
  };
  canvas.onlostpointercapture = () => { drag = null; };
  if (colors && !design) setColors(colors);
  else draw(frame);
  return { setColors, getPose: () => ({ frame, azimuth: start + frame * step }), dispose() { host.classList.remove('showing-mechanism'); host.replaceChildren(); } };
}
