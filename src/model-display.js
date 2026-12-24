import { el } from './shared.js';
import { filamentSheet, isTurntable, showTurntable } from './turntable.js';

// A pending viewer may finish after the visitor has already selected another piece.
export function createModelDisplay() {
  let mount, viewer, colors;
  function close() {
    viewer?.dispose();
    mount?.remove();
    mount = null;
    viewer = null;
  }
  return {
    close,
    getPose: () => viewer?.getPose?.(),
    get active() {
      return Boolean(mount);
    },
    setColors(next) {
      colors = next;
      viewer?.setColors?.(next);
    },
    async open(container, id, options = {}) {
      close();
      colors = options.colors;
      const host = el('div', 'model-canvas');
      host.setAttribute('aria-label', 'Modelo 3D. Arrastra para girar.');
      mount = host;
      container.replaceChildren(host);
      try {
        const turntable = isTurntable(id, options.design);
        const show = turntable
          ? showTurntable
          : (await import('./viewer.js')).showModel;
        if (mount !== host) return false;
        let loaded;
        try {
          loaded = await show(host, id, options);
        } catch (error) {
          if (mount !== host) return false;
          if (turntable || !colors || !filamentSheet(id)) throw error;
          loaded = await showTurntable(host, id, { ...options, colors });
        }
        if (mount !== host) {
          loaded.dispose();
          return false;
        }
        viewer = loaded;
        if (colors && colors !== options.colors) viewer.setColors?.(colors);
        return true;
      } catch (error) {
        if (mount !== host) return false;
        close();
        throw error;
      }
    },
  };
}
