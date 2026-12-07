/* KOR HVAC — drag & drop for every screen (office system, rebate projects, customer & partner portal).
   1) Drop files from the computer anywhere near an upload button and they go into that upload,
      exactly as if picked with the button (same checks, same folder, same file types).
   2) Drag a stored file link out of the page straight into a folder on the computer (Chrome / Edge).
   Screens that handle drops themselves (they call preventDefault) are left alone. */
(() => {
  if (window.__korDnd) return; window.__korDnd = 1;
  const hasFiles = e => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files');
  const shown = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  // What the user sees for a hidden <input type=file>: its label/button, else its parent.
  const face = i => (shown(i) ? i : (i.closest('label') || (i.id && document.querySelector(`label[for="${i.id}"]`)) || i.parentElement));
  const usable = i => !i.disabled && shown(face(i));
  // Topmost open layer (modal / overlay) wins, so a drop never lands in the page behind it.
  function layer() {
    const ov = [...document.querySelectorAll('body *')].filter(el => {
      const s = getComputedStyle(el); return (s.position === 'fixed') && +s.zIndex >= 100 && el.getClientRects().length && el.querySelector('input[type=file]');
    });
    return ov.length ? ov[ov.length - 1] : document.body;
  }
  function dist(el, x, y) { const r = el.getBoundingClientRect(); const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom); return Math.hypot(dx, dy); }
  let ROOT = null; // worked out once per drag, not on every mouse move
  function pick(e) {
    const root = ROOT || (ROOT = layer());
    for (let n = e.target; n && n !== document.documentElement; n = n.parentElement) {
      if (!root.contains(n) && n !== root) continue;
      const ins = n.matches && n.matches('input[type=file]') ? [n] : [...(n.querySelectorAll ? n.querySelectorAll('input[type=file]') : [])].filter(usable);
      if (ins.length) return ins.length === 1 ? ins[0] : ins.sort((a, b) => dist(face(a), e.clientX, e.clientY) - dist(face(b), e.clientX, e.clientY))[0];
      if (n === root) break;
    }
    return null;
  }
  const okType = (f, acc) => !acc || acc.split(',').some(a => {
    a = a.trim().toLowerCase(); if (!a) return false;
    if (a.startsWith('.')) return f.name.toLowerCase().endsWith(a);
    if (a.endsWith('/*')) return (f.type || '').toLowerCase().startsWith(a.slice(0, -1));
    return (f.type || '').toLowerCase() === a;
  });
  let lit = null;
  const glow = el => { if (lit === el) return; unglow(); if (!el) return; lit = el; el.dataset.dndOld = el.style.outline || ''; el.style.outline = '3px dashed #2563eb'; el.style.outlineOffset = '3px'; };
  const unglow = () => { if (lit) { lit.style.outline = lit.dataset.dndOld || ''; lit.style.outlineOffset = ''; delete lit.dataset.dndOld; } lit = null; };
  const say = m => { try { (window.toast || alert)(m); } catch (_) {} };

  document.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    if (e.defaultPrevented) return; // this screen handles its own drop
    e.preventDefault(); // stop the browser from opening the dropped file instead
    const i = pick(e); e.dataTransfer.dropEffect = i ? 'copy' : 'none'; glow(i ? face(i) : null);
  });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) { unglow(); ROOT = null; } });
  document.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    unglow(); ROOT = null;
    if (e.defaultPrevented) return; // this screen already took the drop
    e.preventDefault();
    const i = pick(e);
    if (!i) { say('Drop the files on a section that has an upload button'); return; }
    let files = [...e.dataTransfer.files];
    const acc = i.getAttribute('accept'); const all = files.length;
    files = files.filter(f => okType(f, acc));
    if (!files.length) { say(`Those files can't go here${acc ? ' (allowed: ' + acc.replace(/,/g, ', ') + ')' : ''}`); return; }
    if (!i.multiple) files = files.slice(0, 1);
    const dt = new DataTransfer(); files.forEach(f => dt.items.add(f));
    i.files = dt.files;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
    if (files.length < all) say(`${all - files.length} file(s) skipped — wrong type for this upload`);
  });
  document.addEventListener('dragend', () => { unglow(); ROOT = null; });

  // Drag a stored-file link (<a href="…/storage/v1/object/…">) out as the real file, not a shortcut.
  document.addEventListener('dragstart', e => {
    if (!e.dataTransfer || !e.target || !e.target.closest) return;
    if (e.target.closest('[data-drag]')) return; // screens with their own drag-out handle it
    const a = e.target.closest('a[href]'); if (!a) return;
    const u = a.href; if (!/^https?:\/\/[^/]+\/storage\/v1\/object\//i.test(u) && !/^blob:/i.test(u)) return;
    let n = a.getAttribute('download') || decodeURIComponent((u.split('?')[0].split('/').pop() || 'file')).replace(/^\d{13}-/, '').replace(/^[0-9a-f]{8}-/, '');
    n = n.replace(/[:\\/]/g, '-');
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('DownloadURL', `application/octet-stream:${n}:${u}`);
  });
})();
