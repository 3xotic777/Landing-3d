// Each sheet contains one revolution in six columns and four rows.
const columns = 6;
const frames = 24;
const sheetPath = /^(?:giro|despiece)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function isTurntable(model) {
  return sheetPath.test(model);
}

export function viewLabel(model) {
  if (!isTurntable(model)) return 'Girar modelo en 3D';
  return model.startsWith('despiece/') ? 'Ver las piezas en 360°' : 'Girar en 360°';
}

export async function showTurntable(host, model) {
  const slug = sheetPath.exec(model)?.[1];
  if (!slug) throw new Error('Vista no disponible');
  const sheet = new Image();
  sheet.src = '/giros/' + slug + '.webp';
  await sheet.decode();

  const canvas = document.createElement('canvas');
  canvas.width = sheet.naturalWidth / columns;
  canvas.height = sheet.naturalHeight / (frames / columns);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Vista giratoria de la pieza');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Vista no disponible');

  const label = document.createElement('label');
  label.textContent = 'Girar';
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(frames - 1);
  label.append(slider);
  host.classList.add('turntable');
  host.replaceChildren(canvas, label);
  let frame = 0;
  function draw(value) {
    frame = ((value % frames) + frames) % frames;
    slider.value = String(frame);
    slider.setAttribute('aria-valuetext', (frame * 360 / frames) + ' grados');
    const w = canvas.width, h = canvas.height;
    ctx.drawImage(sheet, (frame % columns) * w, Math.floor(frame / columns) * h, w, h, 0, 0, w, h);
  }
  slider.oninput = () => draw(Number(slider.value));
  let drag;
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, frame };
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = (event) => {
    if (drag?.id !== event.pointerId) return;
    const offset = (drag.x - event.clientX) / Math.max(1, canvas.clientWidth);
    draw(drag.frame + Math.round(offset * frames));
  };
  canvas.onlostpointercapture = () => { drag = null; };
  draw(0);
  return { dispose() { canvas.remove(); label.remove(); } };
}
