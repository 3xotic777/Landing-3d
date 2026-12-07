import { el } from './shared.js';
import { isTurntable, showTurntable } from './turntable.js';

// A pending viewer may finish after the visitor has already selected another piece.
export function createModelDisplay() {
  let mount, viewer;
  function close() {
    viewer?.dispose();
    mount?.remove();
    mount = null;
    viewer = null;
  }
  return {
    close,
    get active() {
      return Boolean(mount);
    },
    async open(container, id) {
      close();
      const host = el('div', 'model-canvas');
      host.setAttribute('aria-label', 'Modelo 3D. Arrastra para girar.');
      mount = host;
      container.replaceChildren(host);
      try {
        const show = isTurntable(id)
          ? showTurntable
          : (await import('./viewer.js')).showModel;
        if (mount !== host) return false;
        const loaded = await show(host, id);
        if (mount !== host) {
          loaded.dispose();
          return false;
        }
        viewer = loaded;
        return true;
      } catch (error) {
        if (mount !== host) return false;
        close();
        throw error;
      }
    },
  };
}
