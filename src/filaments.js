import { el, whatsapp } from './shared.js';

const colors = [
  ['Blanco', '#faf9f5'], ['Negro', '#333237'], ['Turquesa', '#00aaa3'],
  ['Azul', '#4176d1'], ['Lila', '#ab89d0'], ['Coral', '#ec745c'],
  ['Amarillo', '#efbf48'], ['Verde', '#54815f'],
];
const combinations = [
  ['Marea', [3, 2]], ['Atardecer', [4, 5, 6]], ['Aurora', [1, 3, 2, 0]],
];
export const white = () => ({ mix: false, slots: [0] });
export const hexColors = ({ slots }) => slots.map((i) => colors[i][1]);
export const colorLabel = ({ slots }) => slots.length === 1 && slots[0] === 0
  ? 'Blanco (sin color)' : slots.map((i) => colors[i][0]).join(' · ');

export function orderLink(title, finish) {
  const link = new URL(whatsapp);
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

  function show(next) {
    finish = next;
    single.setAttribute('aria-pressed', String(!finish.mix));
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
    container.querySelector('#finish-name').textContent = colorLabel(finish);
  }
  return show;
}
