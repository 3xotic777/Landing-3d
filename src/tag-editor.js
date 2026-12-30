import { cleanName, validName, tagStyles, tagMarks, tagColors, nameExamples, maxLetters, tagLabel } from './name-tag.js';
import { previewOutline, previewSvg, styleSvg } from './tag-preview.js';
import { samples } from './tag-samples.js';

const icons = [
  '<path d="M5 12h14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  '<path d="M12 21C9.2 18 2 13.3 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5.3-7.2 10-10 13Z"/>',
  '<path d="m12 1.2 3.22 6.88 7.63.95-5.6 5.2 1.5 7.6L12 18.1 5.25 21.83l1.5-7.6-5.6-5.2 7.63-.95Z"/>',
  '<path d="M11 1.8h8.1L14.5 10H21L7.4 22.5l3.2-9H4.2Z"/>',
];
const swatch = (c, i) => '<button type="button" data-k="' + i + '" title="' + c[0] +
  '" aria-label="' + c[0] + '" style="--ink:' + c[1] + '"><i></i></button>';
const colorsFor = (key, title) => '<div><div class="nt-label">' + title +
  '<span data-color="' + key + '"></span></div><div class="nt-swatches" role="group" aria-label="' +
  title + '" data-choice="' + key + '">' + tagColors.map(swatch).join('') + '</div></div>';
const btn = (k, title, glyph) => '<button type="button" data-k="' + k + '" aria-label="' +
  title + '" title="' + title + '">' + glyph + '</button>';
const mm = x => x.toFixed(1).replace('.', ',');
export const sizeLabel = b => mm(b.w) + ' × ' + mm(b.h) + ' mm';

export function createEditor(panel, stage, change) {
  const $ = s => panel.querySelector(s);
  panel.innerHTML = '<div class="nt-entry"><label for="nt-name">Nombre</label><span id="nt-count"></span>' +
    '<input type="text" id="nt-name" placeholder="Escribe un nombre" autocomplete="off" autocorrect="off" ' +
    'autocapitalize="words" spellcheck="false" aria-describedby="nt-count nt-error" required>' +
    '<small role="status" id="nt-error"></small></div>' +
    '<div><div class="nt-label">Tipo de letra</div><div class="nt-styles" role="group" data-choice="style" aria-label="Tipo de letra">' +
    tagStyles.map((s, i) => btn(i, s, styleSvg(i))).join('') + '</div></div>' +
    '<div class="nt-mark"><span>Adorno</span><div role="group" data-choice="mark" aria-label="Adorno">' +
    tagMarks.map((s, i) => btn(i, s, '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      icons[i] + '</svg>' + (i === 0 ? '<span>Sin</span>' : ''))).join('') + '</div></div>' +
    '<div class="nt-paints">' + colorsFor('base', 'Base') + colorsFor('letters', 'Letras') +
    '<button type="button" class="nt-swap" aria-label="Intercambiar colores" title="Intercambiar colores">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 9l5-5 5 5M8 4v14m3-3 5 5 5-5M16 20V6"/></svg></button></div>' +
    '<p class="nt-contrast" role="status"></p>';
  stage.innerHTML = '<div class="nt-product" role="img"></div>' +
    '<div class="nt-views"><button type="button" aria-pressed="true">En relieve</button>' +
    '<button type="button" aria-pressed="false">De frente</button></div>' +
    '<div class="nt-inspire"><span>Prueba un diseño</span><div>' +
    nameExamples.map((t, i) => btn(i, t.name, '<i style="--a:' + tagColors[t.base][1] +
      ';--b:' + tagColors[t.letters][1] + '"></i>' + t.name)).join('') + '</div>' +
    '<button type="button" class="nt-more" aria-haspopup="dialog">Ver los ' + samples.length + ' diseños</button></div>';
  const view = stage.querySelector('.nt-product'), input = $('#nt-name');
  const angles = [...stage.querySelectorAll('.nt-views button')];
  const examples = [...stage.querySelectorAll('.nt-inspire > div button')];
  const groups = [...panel.querySelectorAll('[data-choice]')];
  const { name: sample, ...defaults } = nameExamples[0];
  let opts = { ...defaults }, front = false, current;
  function paint() {
    const tag = { ...opts, name: cleanName(input.value) };
    const valid = validName(tag.name);
    const example = { ...tag, name: valid ? tag.name : sample };
    const bad = !valid && Boolean(input.value);
    const message = tag.name.length > maxLetters
      ? 'Máximo ' + maxLetters + ' caracteres, incluidos los espacios.'
      : bad ? 'Usa solo letras y espacios. Puedes incluir tildes, ñ y ü.' : '';
    $('#nt-error').textContent = message;
    input.setAttribute('aria-invalid', String(bad));
    $('#nt-count').textContent = tag.name.length + ' / ' + maxLetters;
    for (const group of groups) {
      for (const el of group.children)
        el.setAttribute('aria-pressed', String(+el.dataset.k === opts[group.dataset.choice]));
    }
    for (const key of ['base', 'letters']) $('[data-color="' + key + '"]').textContent = tagColors[tag[key]][0];
    examples.forEach((el, i) => el.setAttribute('aria-pressed', String(valid &&
      Object.keys(tag).every(k => tag[k] === nameExamples[i][k]))));
    const luma = idx => tagColors[idx][1].slice(1).match(/../g)
      .reduce((sum, v, i) => sum + [.21, .72, .07][i] * (parseInt(v, 16) / 255) ** 2.2, .05);
    const contrast = luma(tag.letters) / luma(tag.base);
    $('.nt-contrast').textContent = Math.max(contrast, 1/contrast) < 1.75
      ? 'Estos tonos se parecen. Un color más oscuro hará que el nombre se lea mejor.' : '';
    let shape;
    try {
      shape = previewOutline(example);
      view.innerHTML = previewSvg(example, front, 'live', shape);
      view.setAttribute('aria-label', (valid ? 'Tu llavero ' : 'Ejemplo ') + tagLabel(example));
      current = valid ? tag : null;
    } catch {
      view.replaceChildren();
      current = null;
      $('#nt-error').textContent = 'No se pudo dibujar el nombre. Elige otro tipo de letra.';
      shape = null;
    }
    change(current, shape);
  }
  function choose(t) {
    input.value = t.name;
    const { style, base, letters, mark } = t;
    opts = { style, base, letters, mark };
    paint();
  }
  const swap = () => { [opts.base, opts.letters] = [opts.letters, opts.base]; };
  for (const group of groups) {
    const key = group.dataset.choice;
    for (const button of group.children) button.onclick = () => {
      const n = +button.dataset.k;
      if ((key === 'base' && n === opts.letters) || (key === 'letters' && n === opts.base)) swap();
      else opts[key] = n;
      paint();
    };
  }
  $('.nt-swap').onclick = () => { swap(); paint(); };
  input.oninput = paint;
  input.onblur = () => {
    const clean = cleanName(input.value);
    if (input.value !== clean) { input.value = clean; paint(); }
  };
  angles.forEach((button, i) => button.onclick = () => {
    front = i === 1;
    angles.forEach(el => el.setAttribute('aria-pressed', String(el === button)));
    paint();
  });
  examples.forEach((button, i) => { button.onclick = () => choose(nameExamples[i]); });
  let gallery;
  stage.querySelector('.nt-more').onclick = () => {
    gallery ??= sampleBrowser(choose);
    gallery(current);
  };
  return { paint, choose, get selection() { return current; } };
}

function sampleBrowser(choose) {
  const dialog = document.createElement('dialog');
  dialog.className = 'nt-dialog';
  dialog.setAttribute('aria-label', 'Diseños de llaveros con nombre');
  dialog.innerHTML = '<header><div><h2>Elige un diseño</h2><p>Puedes cambiar el nombre, la letra y los colores.</p></div>' +
    '<button type="button" aria-label="Cerrar diseños">×</button></header>' +
    '<label hidden><input type="checkbox"><span></span></label><div class="nt-samples"></div>';
  document.body.append(dialog);
  const grid = dialog.querySelector('.nt-samples'), keep = dialog.querySelector('input');
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
  };
  let current;
  samples.forEach((t, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.title = tagLabel(t);
    const image = document.createElement('i');
    image.style.backgroundPosition = (i % 4 * 100 / 3) + '% ' + Math.floor(i / 4) * 12.5 + '%';
    card.append(image, t.name);
    card.onclick = () => {
      const name = current && keep.checked ? current.name : t.name;
      dialog.close();
      choose({ ...t, name });
    };
    grid.append(card);
  });
  return tag => {
    current = tag;
    keep.checked = Boolean(tag);
    dialog.querySelector('label').hidden = !tag;
    dialog.querySelector('span').textContent = tag ? 'Conservar el nombre «' + tag.name + '»' : '';
    dialog.showModal();
    grid.scrollTop = 0;
  };
}
