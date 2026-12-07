/*
 * Přibližování a posouvání obrázku v rámečku.
 * Ctrl + kolečko (i gesto na touchpadu) přibližuje k místu kurzoru, tažení posouvá,
 * dvojklik přepíná přiblížení a celý obrázek. Kolečko bez Ctrl posouvá přiblížený obrázek.
 */
(function (root) {
  'use strict';
  root.HKZoom = function (stage, img, opts) {
    opts = opts || {};
    let s = 1, x = 0, y = 0, fit = 1, atFit = true, drag = null;
    const MAX = 12;
    stage.classList.add('hkz-stage'); img.classList.add('hkz-img');

    const nat = () => ({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    function clamp() {
      const cw = stage.clientWidth, ch = stage.clientHeight, { w, h } = nat(), iw = w * s, ih = h * s;
      x = iw <= cw ? (cw - iw) / 2 : Math.min(0, Math.max(cw - iw, x));
      y = ih <= ch ? (ch - ih) / 2 : Math.min(0, Math.max(ch - ih, y));
    }
    function apply() {
      clamp();
      img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      stage.classList.toggle('hkz-zoomed', !atFit);
      if (opts.onChange) opts.onChange(Math.round(s * 100), atFit);
    }
    function reset() {
      if (!img.naturalWidth) return;
      const cw = stage.clientWidth || 1, ch = stage.clientHeight || 1, { w, h } = nat();
      fit = Math.min(cw / w, ch / h, opts.upscale ? Infinity : 1);
      s = fit; atFit = true; x = 0; y = 0; apply();
    }
    function zoomAt(factor, cx, cy) {
      if (!img.naturalWidth) return;
      const ns = Math.max(fit, Math.min(Math.max(fit * MAX, 4), s * factor));
      x = cx - (cx - x) * (ns / s); y = cy - (cy - y) * (ns / s);
      s = ns; atFit = Math.abs(s - fit) < 1e-4; apply();
    }
    const center = () => [stage.clientWidth / 2, stage.clientHeight / 2];
    const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    stage.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const k = e.deltaMode === 1 ? 0.05 : 0.0018;
        zoomAt(Math.exp(-e.deltaY * k), ...local(e));
      } else if (!atFit) {
        e.preventDefault(); x -= e.deltaX; y -= e.deltaY; apply();
      }
    }, { passive: false });
    stage.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x, y };
      stage.setPointerCapture(e.pointerId); stage.classList.add('hkz-drag');
    });
    stage.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      x = drag.x + e.clientX - drag.sx; y = drag.y + e.clientY - drag.sy; apply();
    });
    const end = e => { if (drag && e.pointerId === drag.id) { drag = null; stage.classList.remove('hkz-drag'); } };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('dblclick', e => {
      if (e.target.closest('button')) return;
      if (atFit) zoomAt(2.5, ...local(e)); else reset();
    });
    img.addEventListener('load', reset);
    if ('ResizeObserver' in root) new ResizeObserver(() => { if (atFit) reset(); else apply(); }).observe(stage);

    return {
      reset,
      zoomIn: () => zoomAt(1.4, ...center()),
      zoomOut: () => zoomAt(1 / 1.4, ...center()),
      isFit: () => atFit,
    };
  };
})(window);
