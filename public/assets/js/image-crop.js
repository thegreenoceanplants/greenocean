/* ================= ADMIN PHOTO CROP + RESIZE (original code, canvas only) =================
   One crop tool for every admin photo upload: product, category, blog cover,
   homepage banner/slider and the media library. No external library.
   - Drag to choose the part of the photo, zoom (buttons / slider / pinch /
     mouse wheel), rotate (buttons + fine slider).
   - Output width/height can be typed by hand, aspect can be locked or free.
   - One-tap size presets; the size stays editable after choosing a preset.
   - Cancel leaves the old photo untouched; "Full photo — no crop" uploads the
     whole photo fitted inside the chosen size, without cutting anything.
   - Output is compressed (WebP, JPEG fallback; PNG only where transparency
     matters, i.e. logo/favicon) so the site stays fast.
   The tool opens in its own overlay ABOVE the admin form modal, so the form
   underneath (and everything typed in it) is never destroyed.
   CSP-safe: no inline handlers, no eval, no external requests. */
(function () {
  'use strict';

  var MIN_SIDE = 16, MAX_SIDE = 4000, MAX_ZOOM = 4;
  /* Soft cap for the encoded photo. Well under the Worker's 6 MB media limit;
     quality is stepped down only if a very detailed photo exceeds it. */
  var MAX_DATAURL = 950000;

  var PRESETS = [
    { id: 'product',  label: 'Product 1:1',        w: 1200, h: 1200 },
    { id: 'banner',   label: 'Banner / Slider',    w: 979,  h: 322 },
    { id: 'category', label: 'Category 1:1',       w: 1000, h: 1000 },
    { id: 'blog',     label: 'Blog cover 3:2',     w: 1200, h: 800 },
    { id: 'free',     label: 'Free size',          w: 0,    h: 0 }
  ];

  /* ---------- pure maths (unit-tested in tests/image-crop.test.mjs) ---------- */
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function clampSide(v) {
    v = Math.round(Number(v) || 0);
    return clamp(v, MIN_SIDE, MAX_SIDE);
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function normalizeDeg(deg) {
    deg = ((Number(deg) || 0) % 360 + 360) % 360;
    return deg > 180 ? deg - 360 : deg;
  }
  /* Size of the axis-aligned box around a w×h image rotated by deg. */
  function rotatedBounds(w, h, deg) {
    var r = normalizeDeg(deg) * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    return { w: w * c + h * s, h: w * s + h * c };
  }
  /* Smallest scale at which the rotated image (centre offset by panX/panY in
     output pixels) still covers the whole outW×outH frame — no blank edges.
     Exact: every frame corner, inverse-rotated, must fall inside the image. */
  function neededScale(imgW, imgH, outW, outH, deg, panX, panY) {
    var r = normalizeDeg(deg) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), need = 0;
    var corners = [[-outW / 2, -outH / 2], [outW / 2, -outH / 2], [-outW / 2, outH / 2], [outW / 2, outH / 2]];
    for (var i = 0; i < 4; i++) {
      var dx = corners[i][0] - (panX || 0), dy = corners[i][1] - (panY || 0);
      var lx = dx * c + dy * s, ly = -dx * s + dy * c; /* inverse rotation */
      need = Math.max(need, 2 * Math.abs(lx) / imgW, 2 * Math.abs(ly) / imgH);
    }
    return need;
  }
  /* Keep the pan inside the rotated image box so dragging cannot fling the
     photo away; neededScale() then guarantees coverage at any angle. */
  function clampPan(imgW, imgH, outW, outH, deg, scale, panX, panY) {
    var b = rotatedBounds(imgW, imgH, deg);
    var mx = Math.max(0, (b.w * scale - outW) / 2), my = Math.max(0, (b.h * scale - outH) / 2);
    return { x: clamp(panX || 0, -mx, mx), y: clamp(panY || 0, -my, my) };
  }
  /* Scale at which the WHOLE rotated photo fits inside the frame — the
     first view. Pehli jhalak me plant kata nahi dikhna chahiye; admin
     zoom badhakar frame bharta hai, tab kinare kat-te hain. */
  function fitScale(imgW, imgH, outW, outH, deg) {
    var b = rotatedBounds(imgW, imgH, deg);
    return Math.min(outW / b.w, outH / b.h);
  }
  /* Full draw plan: zoom 1 = poora photo fit (kuch kata nahi). Zoom
     badhne par photo frame bharta hai aur kinare kat-te hain — preview
     aur output hamesha ek jaise. Max zoom = cover se MAX_ZOOM guna aage
     tak, taaki frame bharne ke baad bhi aur zoom mil sake. */
  function drawPlan(st) {
    var fit = fitScale(st.imgW, st.imgH, st.outW, st.outH, st.rotation);
    var cover = neededScale(st.imgW, st.imgH, st.outW, st.outH, st.rotation, 0, 0);
    var maxZoom = Math.max(1, (cover / fit) * MAX_ZOOM);
    var zoom = clamp(Number(st.zoom) || 1, 1, maxZoom);
    var scale = fit * zoom;
    var pan = clampPan(st.imgW, st.imgH, st.outW, st.outH, st.rotation, scale, st.panX, st.panY);
    return { fit: fit, cover: cover, zoom: zoom, maxZoom: maxZoom, scale: scale,
             panX: pan.x, panY: pan.y, rotation: normalizeDeg(st.rotation) };
  }
  /* Width/height editing with optional aspect lock. changed: 'w' | 'h'. */
  function resizeWithLock(w, h, changed, value, lock, ratio) {
    var r = ratio > 0 ? ratio : (h > 0 ? w / h : 1);
    if (changed === 'w') { w = clampSide(value); if (lock) h = clampSide(w / r); }
    else { h = clampSide(value); if (lock) w = clampSide(h * r); }
    return { w: w, h: h };
  }
  /* Free-size starting point: the photo's own size, capped so uploads stay light. */
  function freeSize(imgW, imgH) {
    var sc = Math.min(1, 2000 / Math.max(imgW, imgH));
    return { w: clampSide(imgW * sc), h: clampSide(imgH * sc) };
  }
  function outputMime(transparent) { return transparent ? 'image/png' : 'image/webp'; }
  /* Encode a canvas, stepping quality down only while it is too heavy.
     Falls back to JPEG where WebP encoding is unavailable (older Safari). */
  function encodeCanvas(cv, transparent) {
    if (transparent) return cv.toDataURL('image/png');
    var qualities = [0.88, 0.8, 0.72, 0.64], out = '';
    for (var i = 0; i < qualities.length; i++) {
      out = cv.toDataURL('image/webp', qualities[i]);
      if (out.indexOf('data:image/webp') !== 0) { /* no WebP encoder here */
        out = cv.toDataURL('image/jpeg', qualities[i]);
      }
      if (out.length <= MAX_DATAURL) break;
    }
    return out;
  }
  function approxKB(dataUrl) { return Math.max(1, Math.round(String(dataUrl || '').length * 3 / 4 / 1024)); }

  /* Preview box that fits the stage's inner width at the exact output
     aspect. Never wider than the space available: if the style width
     overflowed, CSS max-width would shrink only the width and leave the
     height, stretching the preview (and slowing drag on that axis). */
  function previewSize(availW, outW, outH) {
    var w = Number(availW) > 0 ? Math.min(600, Number(availW)) : 600;
    var h = w * outH / outW;
    if (h > 420) { h = 420; w = h * outW / outH; }
    return { w: w, h: h };
  }
  /* Stage inner (content) width: rendered width minus border and padding.
     Measured, not guessed from the card — card/stage padding differ between
     phone and desktop. `style` is injectable for tests. */
  function stageInnerWidth(stage, style) {
    if (!stage) return 0;
    var cs = style || null;
    if (!cs && typeof window !== 'undefined' && window.getComputedStyle) {
      try { cs = window.getComputedStyle(stage); } catch (e) { cs = null; }
    }
    function px(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
    var rectW = stage.getBoundingClientRect ? stage.getBoundingClientRect().width : 0;
    if (rectW > 0) {
      if (!cs) return rectW;
      return Math.max(0, rectW - px(cs.borderLeftWidth) - px(cs.borderRightWidth)
                              - px(cs.paddingLeft) - px(cs.paddingRight));
    }
    if (stage.clientWidth > 0) { /* clientWidth already excludes the border */
      return Math.max(0, stage.clientWidth - (cs ? px(cs.paddingLeft) + px(cs.paddingRight) : 0));
    }
    return 0;
  }
  /* CSS px on screen per output px, from the canvas's actual rendered size
     (not the style width we asked for), so drag speed matches what is seen
     even if CSS ever clamps the canvas. */
  function displayScale(displayPx, outPx, fallbackPx) {
    return (Number(displayPx) > 0 ? Number(displayPx) : fallbackPx) / outPx;
  }
  /* Which preset chip is lit after a size change. "Free size" has no fixed
     w/h to match, so it stays lit while it is the chosen mode; any other
     chip lights only when the size exactly equals that preset. */
  function activePresetAfter(activeId, outW, outH) {
    if (activeId === 'free') return 'free';
    for (var i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i];
      if (p.w && p.w === outW && p.h === outH) return p.id;
    }
    return null;
  }

  /* Draw the cropped view into ctx at exactly outW×outH (preview scales ctx). */
  function drawCropped(ctx, img, st) {
    var p = drawPlan(st);
    ctx.save();
    if (!st.transparent) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, st.outW, st.outH); }
    ctx.translate(st.outW / 2 + p.panX, st.outH / 2 + p.panY);
    ctx.rotate(p.rotation * Math.PI / 180);
    ctx.scale(p.scale, p.scale);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -st.imgW / 2, -st.imgH / 2, st.imgW, st.imgH);
    ctx.restore();
    return p;
  }
  /* "No crop": whole photo fitted inside the frame, nothing cut off. */
  function drawFullPhoto(ctx, img, outW, outH, transparent) {
    var sc = Math.min(outW / img.naturalWidth, outH / img.naturalHeight);
    var w = img.naturalWidth * sc, h = img.naturalHeight * sc;
    if (!transparent) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, outW, outH); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (outW - w) / 2, (outH - h) / 2, w, h);
  }

  /* ---------- UI ---------- */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function notify(msg, err) { if (typeof toast === 'function') toast(msg, err); }

  /* openImageCrop(file, opts, done, onCancel)
     opts: { title, outW, outH, presetId, transparent }
     done(dataUrl, {w,h,kb,mime,cropped}) — onCancel() leaves everything as-is. */
  function openImageCrop(file, opts, done, onCancel) {
    opts = opts || {};
    if (!file || !/^image\//.test(file.type || '')) { notify('Please choose a photo file', true); if (onCancel) onCancel(); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); notify('That photo could not be read', true); if (onCancel) onCancel(); };
    img.onload = function () { build(img, url, opts, done, onCancel); };
    img.src = url;
  }

  function build(img, url, opts, done, onCancel) {
    var preset = presetById(opts.presetId);
    var st = {
      imgW: img.naturalWidth, imgH: img.naturalHeight,
      outW: clampSide(opts.outW || (preset && preset.w) || 1200),
      outH: clampSide(opts.outH || (preset && preset.h) || 1200),
      zoom: 1, panX: 0, panY: 0, rotation: 0,
      transparent: !!opts.transparent
    };
    var lock = true, ratio = st.outW / st.outH, closed = false;
    var activePreset = activePresetAfter(preset ? preset.id : null, st.outW, st.outH);

    var ov = document.createElement('div');
    ov.className = 'go-crop-ov';
    ov.innerHTML =
      '<div class="go-crop-card" role="dialog" aria-modal="true" aria-label="Crop photo">' +
        '<div class="go-crop-h"><h3>' + escHtml(opts.title || 'Crop photo') + '</h3>' +
          '<button type="button" class="go-crop-x" data-crop="cancel" aria-label="Close">✕</button></div>' +
        '<p class="go-crop-help">Poora plant pehle dikh raha hai — kuch kata nahi. ' +
          'Frame bharna ho to Zoom badhao, fir photo ghaseet kar hissa chuno. ' +
          'Form me Save dabane se pehle kuch upload nahi hota.</p>' +
        '<div class="go-crop-stage"><canvas class="go-crop-canvas"></canvas></div>' +
        '<div class="go-crop-presets" role="group" aria-label="Photo size presets">' +
          PRESETS.map(function (p) {
            return '<button type="button" class="go-crop-chip" data-preset="' + p.id + '">' +
              escHtml(p.label) + (p.w ? ' <span>' + p.w + '×' + p.h + '</span>' : '') + '</button>';
          }).join('') +
        '</div>' +
        '<div class="go-crop-grid">' +
          '<label>Width (px)<input type="number" class="inp go-crop-w" min="' + MIN_SIDE + '" max="' + MAX_SIDE + '" inputmode="numeric"></label>' +
          '<label>Height (px)<input type="number" class="inp go-crop-ht" min="' + MIN_SIDE + '" max="' + MAX_SIDE + '" inputmode="numeric"></label>' +
          '<label class="go-crop-lock"><input type="checkbox" class="go-crop-lockbox" checked> Keep shape (lock ratio)</label>' +
        '</div>' +
        '<div class="go-crop-row">' +
          '<span class="go-crop-lab">Zoom</span>' +
          '<button type="button" class="btn btn-line btn-sq go-crop-btn" data-crop="zoom-out" aria-label="Zoom out">−</button>' +
          '<input type="range" class="go-crop-zoom" min="1" max="' + MAX_ZOOM + '" step="0.01" value="1" aria-label="Zoom">' +
          '<button type="button" class="btn btn-line btn-sq go-crop-btn" data-crop="zoom-in" aria-label="Zoom in">+</button>' +
        '</div>' +
        '<div class="go-crop-row">' +
          '<span class="go-crop-lab">Turn</span>' +
          '<button type="button" class="btn btn-line btn-sq go-crop-btn" data-crop="rot-l" aria-label="Turn left">⟲ 90°</button>' +
          '<input type="range" class="go-crop-rot" min="-180" max="180" step="1" value="0" aria-label="Rotate">' +
          '<button type="button" class="btn btn-line btn-sq go-crop-btn" data-crop="rot-r" aria-label="Turn right">⟳ 90°</button>' +
        '</div>' +
        '<p class="go-crop-info" aria-live="polite"></p>' +
        '<div class="go-crop-f">' +
          '<button type="button" class="btn btn-line btn-sq" data-crop="cancel">Cancel</button>' +
          '<button type="button" class="btn btn-line btn-sq" data-crop="skip">Full photo — no crop</button>' +
          '<button type="button" class="btn btn-primary btn-sq" data-crop="apply">Use this photo</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);

    var canvas = ov.querySelector('.go-crop-canvas');
    var wIn = ov.querySelector('.go-crop-w'), hIn = ov.querySelector('.go-crop-ht');
    var lockBox = ov.querySelector('.go-crop-lockbox');
    var zoomIn = ov.querySelector('.go-crop-zoom'), rotIn = ov.querySelector('.go-crop-rot');
    var info = ov.querySelector('.go-crop-info');

    function syncInputs() {
      wIn.value = st.outW; hIn.value = st.outH;
      zoomIn.value = st.zoom; rotIn.value = Math.round(st.rotation);
      ov.querySelectorAll('[data-preset]').forEach(function (b) {
        var p = presetById(b.getAttribute('data-preset'));
        var on = !!p && p.id === activePreset;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var plan = drawPlan(st);
      zoomIn.max = plan.maxZoom;
      info.textContent = 'Final photo size: ' + st.outW + ' × ' + st.outH + ' px · ' +
        (st.transparent ? 'Saaf kinare wali photo' : 'Halki photo — website jaldi khulegi') +
        ' · Original: ' + st.imgW + ' × ' + st.imgH + ' px' +
        (plan.scale < plan.cover - 1e-9
          ? ' · Poora plant dikh raha hai, kinare khali rahenge — frame bharna ho to Zoom badhao.'
          : ' · Frame bhara hua hai.');
    }
    function paint() {
      /* Preview width = the stage's measured inner width, so the canvas
         style box fits the space exactly and CSS max-width never has to
         shrink the width alone (which stretched the preview ~3-5%).
         Fallback (stage unmeasurable): card width minus card padding and
         stage border+padding — underestimates on phones, never overflows. */
      var availW = stageInnerWidth(ov.querySelector('.go-crop-stage'));
      if (!(availW > 0)) availW = (ov.querySelector('.go-crop-card').clientWidth || 600) - 58;
      var pv = previewSize(availW, st.outW, st.outH);
      var pw = pv.w, ph = pv.h;
      /* Phone par preview unchai seemit — poora plant + preset chips +
         Width/Height + "Use this photo" pehli screen par dikhein
         (Round 13: chips sticky footer ke peeche aadhe kate the,
         Width label pehli screen par tha hi nahi). */
      var maxPh = (window.innerWidth || 390) <= 700
        ? Math.min(230, Math.round((window.innerHeight || 844) * 0.27))
        : Math.min(320, Math.round((window.innerHeight || 844) * 0.36));
      if (ph > maxPh && ph > 0) { pw = Math.round(pw * maxPh / ph); ph = maxPh; }
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.style.width = pw + 'px'; canvas.style.height = ph + 'px';
      /* If CSS still clamped the width (e.g. a scrollbar just appeared),
         refit once to the rendered width so the aspect stays exact. */
      var rect0 = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      if (rect0 && rect0.width > 0 && rect0.width < pw - 0.5) {
        pv = previewSize(rect0.width, st.outW, st.outH); pw = pv.w; ph = pv.h;
        canvas.style.width = pw + 'px'; canvas.style.height = ph + 'px';
      }
      canvas.width = Math.round(pw * dpr); canvas.height = Math.round(ph * dpr);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(canvas.width / st.outW, 0, 0, canvas.height / st.outH, 0, 0);
      /* checkerboard behind transparent (logo) previews */
      if (st.transparent) {
        ctx.fillStyle = '#e8ede9'; ctx.fillRect(0, 0, st.outW, st.outH);
      }
      var plan = drawCropped(ctx, img, st);
      st.panX = plan.panX; st.panY = plan.panY;
      /* Drag scale from the rendered box, per axis — matches what is seen. */
      var rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      canvas._goScale = displayScale(rect && rect.width, st.outW, pw);
      canvas._goScaleY = displayScale(rect && rect.height, st.outH, ph);
      syncInputs();
    }
    function setSize(w, h, keepRatio) {
      st.outW = clampSide(w); st.outH = clampSide(h);
      if (keepRatio !== false) ratio = st.outW / st.outH;
      st.panX = 0; st.panY = 0; st.zoom = 1; /* naya size: pehle poora plant */
      paint();
    }
    function close() {
      if (closed) return; closed = true;
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', paint);
      ov.remove(); URL.revokeObjectURL(url);
    }
    function finish(cropped) {
      var cv = document.createElement('canvas');
      cv.width = st.outW; cv.height = st.outH;
      var ctx = cv.getContext('2d');
      if (cropped) drawCropped(ctx, img, st);
      else drawFullPhoto(ctx, img, st.outW, st.outH, st.transparent);
      var out = encodeCanvas(cv, st.transparent);
      var meta = { w: st.outW, h: st.outH, kb: approxKB(out), cropped: cropped,
                   mime: (out.match(/^data:([^;]+)/) || [])[1] || '' };
      close();
      if (done) done(out, meta);
    }
    function cancel() { close(); if (onCancel) onCancel(); }
    /* Bahar click / Escape se photo chup-chaap nahi jayegi — pehle poochho. */
    function confirmCancel() {
      if (window.confirm('Photo abhi save nahi hui hai. Crop band karne par ye photo chali jayegi. Band karun?')) cancel();
    }
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); confirmCancel(); } }
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', paint);

    ov.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-preset]');
      if (chip) {
        var p = presetById(chip.getAttribute('data-preset'));
        if (!p) return;
        activePreset = p.id;
        if (p.id === 'free') { var f = freeSize(st.imgW, st.imgH); lock = false; lockBox.checked = false; setSize(f.w, f.h); }
        else { lock = true; lockBox.checked = true; setSize(p.w, p.h); }
        return;
      }
      var btn = e.target.closest('[data-crop]');
      if (!btn) { if (e.target === ov) confirmCancel(); return; }
      var act = btn.getAttribute('data-crop');
      if (act === 'cancel') cancel();
      else if (act === 'apply') finish(true);
      else if (act === 'skip') finish(false);
      else if (act === 'zoom-in') { st.zoom = clamp(st.zoom * 1.2, 1, drawPlan(st).maxZoom); paint(); }
      else if (act === 'zoom-out') { st.zoom = clamp(st.zoom / 1.2, 1, drawPlan(st).maxZoom); paint(); }
      else if (act === 'rot-l') { st.rotation = normalizeDeg(st.rotation - 90); paint(); }
      else if (act === 'rot-r') { st.rotation = normalizeDeg(st.rotation + 90); paint(); }
    });

    wIn.addEventListener('change', function () {
      var r = resizeWithLock(st.outW, st.outH, 'w', wIn.value, lock, ratio);
      activePreset = activePresetAfter(activePreset, r.w, r.h);
      setSize(r.w, r.h, !lock);
    });
    hIn.addEventListener('change', function () {
      var r = resizeWithLock(st.outW, st.outH, 'h', hIn.value, lock, ratio);
      activePreset = activePresetAfter(activePreset, r.w, r.h);
      setSize(r.w, r.h, !lock);
    });
    lockBox.addEventListener('change', function () {
      lock = lockBox.checked;
      if (lock) ratio = st.outW / st.outH;
    });
    zoomIn.addEventListener('input', function () { st.zoom = clamp(+zoomIn.value || 1, 1, drawPlan(st).maxZoom); paint(); });
    rotIn.addEventListener('input', function () { st.rotation = normalizeDeg(+rotIn.value || 0); paint(); });

    /* Drag to pan + two-finger pinch to zoom (Pointer Events: mouse + touch). */
    var pointers = new Map(), lastPinch = 0;
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      var prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      var kx = 1 / (canvas._goScale || 1); /* CSS px -> output px, per axis */
      var ky = 1 / (canvas._goScaleY || canvas._goScale || 1);
      if (pointers.size === 1) {
        st.panX += (e.clientX - prev.x) * kx;
        st.panY += (e.clientY - prev.y) * ky;
        paint();
      } else if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinch > 0 && d > 0) st.zoom = clamp(st.zoom * d / lastPinch, 1, drawPlan(st).maxZoom);
        lastPinch = d;
        paint();
      }
    });
    function endPointer(e) { pointers.delete(e.pointerId); lastPinch = 0; }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      st.zoom = clamp(st.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 1, drawPlan(st).maxZoom);
      paint();
    }, { passive: false });

    paint();
    /* Crop khulte hi poora plant pehli jhalak me dikhe: focus card ko
       neeche ghaseet kar plant ko screen se upar na bheje. */
    var card = ov.querySelector('.go-crop-card');
    if (card) card.scrollTop = 0;
    var applyBtn = ov.querySelector('[data-crop="apply"]');
    if (applyBtn) { try { applyBtn.focus({ preventScroll: true }); } catch (e) { applyBtn.focus(); } }
    if (card) { card.scrollTop = 0;
      if (window.requestAnimationFrame) requestAnimationFrame(function () { card.scrollTop = 0; }); }
  }

  /* Wire a file input to the crop tool. The input value is cleared after use
     so choosing the same photo again re-opens the tool. Cancelling changes
     nothing — the form keeps whatever photo it already had. */
  function cropOnChange(input, opts, done) {
    if (!input) return;
    /* Native "No file chosen" crop ke baad jhooth bolta tha (value
       saaf karni padti hai taaki wahi photo dobara chuni ja sake).
       Us shabd ko chhupao, asal haal note me saaf likho. */
    input.classList.add('crop-file');
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      input.value = '';
      if (!f) return;
      openImageCrop(f, opts, function (url, meta) {
        var note = input.parentElement && input.parentElement.querySelector('.crop-ready-note');
        if (!note && input.parentElement) {
          note = document.createElement('span');
          note.className = 'crop-ready-note';
          note.setAttribute('role', 'status');
          input.insertAdjacentElement('afterend', note);
        }
        if (note) note.textContent = '✓ Photo taiyaar hai' +
          (meta && meta.w ? ' (' + meta.w + ' × ' + meta.h + ')' : '') +
          ' — ab Save dabao. Dusri photo chahiye to phir chuno.';
        input.dataset.ready = '1';
        done(url, meta);
      }, function () { notify('Photo unchanged'); });
    });
  }

  var api = {
    PRESETS: PRESETS, MIN_SIDE: MIN_SIDE, MAX_SIDE: MAX_SIDE, MAX_ZOOM: MAX_ZOOM,
    MAX_DATAURL: MAX_DATAURL,
    clampSide: clampSide, presetById: presetById, normalizeDeg: normalizeDeg,
    rotatedBounds: rotatedBounds, neededScale: neededScale, fitScale: fitScale, clampPan: clampPan,
    drawPlan: drawPlan, resizeWithLock: resizeWithLock, freeSize: freeSize,
    outputMime: outputMime, encodeCanvas: encodeCanvas, approxKB: approxKB,
    previewSize: previewSize, stageInnerWidth: stageInnerWidth,
    displayScale: displayScale, activePresetAfter: activePresetAfter,
    drawCropped: drawCropped, drawFullPhoto: drawFullPhoto,
    openImageCrop: openImageCrop, cropOnChange: cropOnChange
  };
  if (typeof window !== 'undefined') {
    window.GO_CROP = api;
    window.openImageCrop = openImageCrop;
    window.cropOnChange = cropOnChange;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
