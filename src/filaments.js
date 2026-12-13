import { el, whatsapp } from './shared.js';
import finishes from './piece-designs.json';

const colors = [
  ['Blanco', '#faf9f5'], ['Negro', '#333237'], ['Turquesa', '#00aaa3'],
  ['Azul', '#4176d1'], ['Lila', '#ab89d0'], ['Coral', '#ec745c'],
  ['Amarillo', '#efbf48'], ['Verde', '#54815f'],
];
const combinations = [
  ['Marea', [3, 2]], ['Atardecer', [4, 5, 6]], ['Aurora', [1, 3, 2, 0]],
];
export const white = () => ({ mix: false, slots: [0] });
export function pieceKey(piece) {
  return piece.model ? piece.model.split('/').pop() : piece.images[0]?.match(/^\/media\/([a-z0-9-]+)\.webp$/)?.[1];
}
export function isStudioPhoto(piece, path) {
  const design = designFor(piece);
  return design?.studio && ['/media/' + design.key + '.webp', ...['perfil', 'reverso', 'detalle']
    .map(angle => '/media/' + design.key + '-' + angle + '.webp')].includes(path);
}
export function designFor(piece) {
  const key = pieceKey(piece);
  const design = Object.hasOwn(finishes, key) && finishes[key];
  return design ? { ...design, key } : null;
}
export const hexColors = ({ slots, design }) => design
  ? design.inks.map(([, hex]) => hex) : slots.map((i) => colors[i][1]);
export const colorLabel = ({ slots }) => slots.length === 1 && slots[0] === 0
  ? 'Blanco (sin color)' : slots.map((i) => colors[i][0]).join(' · ');

export function orderLink(title, finish) {
  const link = new URL(whatsapp);
  if (finish.design) {
    const { name, inks, painted } = finish.design;
    if (painted) {
      link.searchParams.set('text', 'Hola, vi la referencia pintada «' + name + '» de «' + title + '». ¿Qué detalles y colores se pueden lograr en mi figura y cuánto costaría?');
      return link.href;
    }
    const details = inks.map(([ink, , zone]) => ink + ' (' + zone + ')').join(', ');
    link.searchParams.set('text', 'Hola, quiero cotizar «' + title + '» con el acabado Con diseño «' + name + '». Filamentos: ' + details + '.');
    return link.href;
  }
  const layers = finish.slots.length > 1 ? ' De la base a la parte superior.' : '';
  link.searchParams.set('text', 'Hola, quiero cotizar «' + title + '». Filamento: ' + colorLabel(finish) + '.' + layers);
  return link.href;
}

export function mountFilaments(container, onChange) {
  const single = container.querySelector('#single-color');
  const mix = container.querySelector('#mix-colors');
  const palette = container.querySelector('#swatches');
  const presets = container.querySelector('#color-presets');
  const help = container.querySelector('#color-help');
  const designed = container.querySelector('#piece-design');
  const legend = container.querySelector('#design-legend');
  const variants = container.querySelector('#design-choice');
  const painted = container.querySelector('#painted-view');
  const printed = container.querySelector('#filament-view');
  let available;
  let finish = white();

  function select(next) {
    show(next);
    onChange(next);
  }
  const swatches = colors.map(([name, hex], i) => {
    const button = el('button', 'filament-chip');
    button.type = 'button';
    button.style.setProperty('--swatch', hex);
    button.title = i === 0 ? 'Blanco (sin color)' : name;
    button.setAttribute('aria-label', button.title);
    button.onclick = () => {
      if (!finish.mix) return select({ mix: false, slots: [i] });
      const slots = finish.slots.includes(i)
        ? finish.slots.filter((slot) => slot !== i)
        : [...finish.slots, i];
      if (slots.length && slots.length <= 4) select({ mix: true, slots });
    };
    palette.append(button);
    return button;
  });
  const presetButtons = combinations.map(([name, slots]) => {
    const button = el('button', 'filament-preset');
    button.type = 'button';
    const dots = el('span', 'preset-dots');
    dots.setAttribute('aria-hidden', 'true');
    for (const index of slots) {
      const dot = el('i');
      dot.style.backgroundColor = colors[index][1];
      dots.append(dot);
    }
    button.append(dots, name);
    button.title = colorLabel({ slots });
    button.onclick = () => select({ mix: true, slots: [...slots] });
    presets.append(button);
    return button;
  });
  single.onclick = () => select({ mix: false, slots: [finish.slots[0]] });
  mix.onclick = () => select({ mix: true, slots: [...finish.slots] });

  designed.onclick = () => {
    if (available && !finish.design) select({ mix: false, slots: finish.slots, design: available });
  };
  painted.onclick = () => {
    if (available?.painted && !finish.design?.painted) select({ ...finish, design: available });
  };
  printed.onclick = () => {
    if (finish.design?.painted) select({ ...finish, design: { ...available, painted: null } });
  };
  function show(next, design = available) {
    available = design;
    designed.hidden = !available;
    designed.setAttribute('aria-pressed', String(Boolean(next.design)));
    palette.hidden = Boolean(next.design);
    variants.hidden = !next.design || !available?.painted;
    if (!variants.hidden) {
      painted.setAttribute('aria-pressed', String(Boolean(next.design.painted)));
      printed.setAttribute('aria-pressed', String(!next.design.painted));
      const preview = '/media/' + available.key + '-detalle.webp';
      const img = painted.querySelector('img');
      if (img.getAttribute('src') !== preview) img.src = preview;
      printed.querySelector('span').replaceChildren(...available.inks.map(([, hex]) => {
        const dot = el('i');
        dot.style.backgroundColor = hex;
        return dot;
      }));
    }
    container.querySelector('h4').textContent = available?.painted ? 'Color y acabado' : 'Color de impresión';
    legend.hidden = !next.design || Boolean(next.design.painted);
    legend.replaceChildren();
    if (!legend.hidden) {
      for (const [ink, hex, zone] of next.design.inks) {
        const entry = el('li');
        const chip = el('i');
        chip.style.backgroundColor = hex;
        entry.append(chip, el('strong', '', ink), el('span', '', zone));
        legend.append(entry);
      }
    }
    finish = next;
    single.setAttribute('aria-pressed', String(!finish.mix && !finish.design));
    mix.setAttribute('aria-pressed', String(finish.mix));
    presets.hidden = !finish.mix;
    help.textContent = finish.mix ? 'Elige hasta 4 colores, en orden desde la base.' : '';
    swatches.forEach((b, i) => {
      const position = finish.slots.indexOf(i);
      b.setAttribute('aria-pressed', String(position >= 0));
      b.disabled = finish.mix && position < 0 && finish.slots.length === 4;
      b.textContent = position < 0 ? '' : finish.mix ? String(position + 1) : '✓';
    });
    presetButtons.forEach((b, i) => b.setAttribute('aria-pressed',
      String(combinations[i][1].join() === finish.slots.join())));
    container.querySelector('#finish-name').textContent = finish.design?.name || colorLabel(finish);
  }
  return show;
}
