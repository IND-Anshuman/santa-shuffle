import { useEffect } from 'react';

const HOVERABLE = 'a, button, [role="button"], input, select, textarea, label, .tile, .postcard, .sky__hit';
const FLAKES = ['❄', '✦', '❅'];

/**
 * Mouse-only polish: a dot and ring that follow the pointer (growing over
 * things you can press), a short snowflake trail, and a spotlight plus slight
 * tilt on cards under the pointer. Does nothing on touch screens or when the
 * person prefers reduced motion. Writes CSS variables directly, never React state.
 */
export function CursorFx() {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || calm) return;

    const root = document.documentElement;
    // Everything lives in one layer. Sheets are native <dialog>s, which the
    // browser draws in its "top layer" above any z-index, so the cursor joins
    // that layer too (as a popover) and is re-shown on top whenever a dialog opens.
    const layer = document.createElement('div');
    const dot = document.createElement('div');
    const ring = document.createElement('div');
    layer.className = 'cfx-layer';
    dot.className = 'cfx-dot';
    ring.className = 'cfx-ring';
    layer.append(dot, ring);
    layer.setAttribute('popover', 'manual');
    document.body.append(layer);
    const toTop = () => {
      try {
        if (layer.matches(':popover-open')) layer.hidePopover();
        layer.showPopover();
      } catch {
        /* no popover support: the z-index still keeps it above normal content */
      }
    };
    toTop();
    // The browser adds a dialog to the top layer just after it gets its `open`
    // attribute, so re-show on the next frame too, once the order has settled.
    const watch = new MutationObserver(() => {
      toTop();
      requestAnimationFrame(() => requestAnimationFrame(toTop));
    });
    watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    root.classList.add('has-cursor-fx');

    let x = -100, y = -100, rx = -100, ry = -100, raf = 0, last = 0;

    const frame = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      dot.style.transform = `translate(${x}px, ${y}px)`;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      raf = requestAnimationFrame(frame);
    };

    const flake = (px: number, py: number) => {
      const f = document.createElement('span');
      f.className = 'cfx-flake';
      f.textContent = FLAKES[Math.floor(Math.random() * FLAKES.length)];
      f.style.left = `${px}px`;
      f.style.top = `${py}px`;
      f.style.setProperty('--dx', `${(Math.random() - 0.5) * 36}px`);
      layer.append(f);
      f.addEventListener('animationend', () => f.remove(), { once: true });
    };

    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const target = e.target as Element | null;
      ring.classList.toggle('is-over', !!target?.closest(HOVERABLE));

      const now = performance.now();
      if (now - last > 70) {
        last = now;
        flake(x, y);
      }
    };
    const down = () => ring.classList.add('is-down');
    const up = () => ring.classList.remove('is-down');
    const leave = () => {
      x = rx = -100;
      y = ry = -100;
    };

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.removeEventListener('pointerleave', leave);
      watch.disconnect();
      root.classList.remove('has-cursor-fx');
      layer.remove();
    };
  }, []);

  return null;
}
