/* Securities Academy - figures in lesson cards. A fenced block in a card's markdown

     ```figure
     { "type": "plot", ... }
     ```

   is drawn as an inline SVG in the theme colours. Types: plot (functions, points, bars), timeline (cash flows on a time
   axis), flow (boxes and arrows on a grid), stack (a ranking, top to bottom) and tree (a probability tree). The spec is
   JSON; see app/CONTENT-CONTRACT.md. SA.figure.svg(spec) returns the SVG markup and throws on a bad spec. */
(function (root) {
  'use strict';
  const SA = root.SA || (root.SA = {});
  const FS = 13, CW = 7.1; // font size, average character width
  let W = 480; // view width: the screen's width up to 480, so the text keeps its size on a phone
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const r1 = (x) => Math.round(x * 10) / 10;
  const lines = (s) => String(s == null ? '' : s).split('\n');
  const textW = (s) => Math.max.apply(null, lines(s).map((l) => l.length * CW));
  // text, one tspan per line; v: 'top' | 'mid' | 'bottom' anchors the block vertically
  function text(x, y, s, o) {
    o = o || {}; const L = lines(s), lh = o.lh || FS + 3, a = o.anchor || 'middle';
    const y0 = o.v === 'mid' ? y - (L.length - 1) * lh / 2 + FS * 0.35 : o.v === 'bottom' ? y - (L.length - 1) * lh : o.v === 'top' ? y + FS * 0.8 : y;
    return '<text x="' + r1(x) + '" y="' + r1(y0) + '" text-anchor="' + a + '"' + (o.cls ? ' class="' + o.cls + '"' : '') + '>' +
      L.map((l, i) => '<tspan x="' + r1(x) + '" dy="' + (i ? lh : 0) + '">' + esc(l) + '</tspan>').join('') + '</text>';
  }
  const line = (x1, y1, x2, y2, cls) => '<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '" class="' + cls + '"/>';
  // arrow heads in fixed sizes: id (grey), id-1 (accent), id-2 (dark), whatever the line width
  const head = (id, cls, w) => '<marker id="' + id + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" markerWidth="' + w + '" markerHeight="' + w + '" orient="auto-start-reverse"><path d="M0,0.5 L10,5 L0,9.5 z" class="' + cls + '"/></marker>';
  const arrowDefs = (id) => '<defs>' + head(id, 'fig-head', 9) + head(id + '-1', 'fig-head fig-head1', 11) + head(id + '-2', 'fig-head fig-head2', 11) + head(id + '-3', 'fig-head fig-head3', 11) + '</defs>';
  let uid = 0;
  const svg = (h, body, label) => '<svg class="fig-svg" viewBox="0 0 ' + W + ' ' + Math.ceil(h) + '" role="img" aria-label="' + esc(label || '') + '">' + body + '</svg>';

  /* numbers: 1,000 / 0.5 / -2 */
  function fmt(v) {
    if (Math.abs(v) < 1e-12) return '0';
    const d = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 2 : 3;
    let s = (+v.toFixed(d)).toString();
    const p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.').replace('-', '−');
  }
  function niceStep(span, n) { const raw = span / (n || 5), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; }
  function ticks(lo, hi, given, n) {
    if (Array.isArray(given)) return given;
    const st = given > 0 ? given : niceStep(hi - lo, n), out = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9 * st; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
    return out;
  }
  function fn(expr) {
    const E = SA.calcEngine; if (!E) throw new Error('figure: calculator engine not loaded');
    return (x) => { const r = E.evaluate(expr, { vars: { x } }); return r && r.ok ? r.v : NaN; };
  }

  /* plot: { x:[lo,hi], y:[lo,hi], xticks, yticks (step or list), xlabel, ylabel, logy, h,
             series:[{f:'1000*1.04^x' | points:[[x,y]] | bars:[[x,h]], label, at (x of the label), tone:1-3, dash, dots, line,
                      from, to, area:true}],
             hlines:[{y, label}], vlines:[{x, label}], marks:[{x, y, label, pos:'ne'|'nw'|'se'|'sw'|'n'|'s'|'e'|'w'}] } */
  function plot(s) {
    const H = (s.h || 250) + (s.ylabel ? 12 : 0), L = 56, R = 18, T = s.ylabel ? 28 : 14, B = s.xlabel ? 44 : 28;
    const [x0, x1] = s.x, [y0, y1] = s.y, log = !!s.logy;
    if (!(x1 > x0) || !(y1 > y0) || (log && y0 <= 0)) throw new Error('figure: bad plot range');
    const ty = (v) => (log ? Math.log10(v) : v), Y0 = ty(y0), Y1 = ty(y1);
    const px = (x) => L + (x - x0) / (x1 - x0) * (W - L - R), py = (y) => T + (Y1 - ty(y)) / (Y1 - Y0) * (H - T - B);
    const id = 'fc' + (++uid);
    let g = '<defs><clipPath id="' + id + '"><rect x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' + (H - T - B) + '"/></clipPath></defs>';
    const xt = ticks(x0, x1, s.xticks, 6);
    const yt = log ? (Array.isArray(s.yticks) ? s.yticks : (() => { const o = []; for (let e = Math.ceil(Math.log10(y0)); e <= Math.floor(Math.log10(y1)); e++) o.push(Math.pow(10, e)); return o; })()) : ticks(y0, y1, s.yticks, 5);
    const xl = s.xnames || {};
    const bars = (s.series || []).some((sr) => sr.bars);
    xt.forEach((v) => { g += (bars ? '' : line(px(v), T, px(v), H - B, 'fig-grid')) + text(px(v), H - B + 16, xl[v] != null ? xl[v] : fmt(v), { cls: 'fig-tick' }); });
    yt.forEach((v) => { g += line(L, py(v), W - R, py(v), 'fig-grid') + text(L - 6, py(v) + 4, fmt(v), { anchor: 'end', cls: 'fig-tick' }); });
    // axes: at zero when zero is in range, else at the edge
    const ax = !log && y0 < 0 && y1 > 0 ? py(0) : H - B, ay = s.yaxis !== 'left' && x0 < 0 && x1 > 0 ? px(0) : L;
    g += line(L, ax, W - R, ax, 'fig-axis') + line(ay, T, ay, H - B, 'fig-axis');
    if (s.xlabel) g += text(L + (W - L - R) / 2, H - 8, s.xlabel, { cls: 'fig-lab' });
    if (s.ylabel) g += text(L - 6, 13, s.ylabel, { anchor: 'start', cls: 'fig-lab' });
    let over = '';
    (s.hlines || []).forEach((h) => { g += line(L, py(h.y), W - R, py(h.y), 'fig-ref'); if (h.label) over += text(W - R - 4, py(h.y) - 6, h.label, { anchor: 'end', cls: 'fig-note' }); });
    (s.vlines || []).forEach((v) => { g += line(px(v.x), T, px(v.x), H - B, 'fig-ref'); if (v.label) over += mark(px(v.x) - 3, T + 12 + (v.row || 0) * 16, v.label, 'e', 'fig-note'); });
    let body = '';
    (s.series || []).forEach((sr) => {
      const tone = ' fig-t' + (sr.tone || 1) + (sr.dash ? ' fig-dash' : '');
      let pts = [];
      if (sr.f) {
        const f = fn(sr.f), a = sr.from != null ? sr.from : x0, b = sr.to != null ? sr.to : x1, n = sr.n || 240;
        if (sr.step) { for (let x = a; x <= b + 1e-9; x += sr.step) pts.push([x, f(x)]); }
        else for (let k = 0; k <= n; k++) { const x = a + (b - a) * k / n; pts.push([x, f(x)]); }
      } else if (sr.points) pts = sr.points.slice();
      pts = pts.filter((p) => isFinite(p[1]) && (!log || p[1] > 0));
      if (sr.f && !pts.length) throw new Error('figure: ' + sr.f + ' has no value in range');
      if (sr.bars) {
        const bw = (sr.width || 0.8) * (W - L - R) / (x1 - x0) * (sr.unit || 1);
        sr.bars.forEach(([x, hgt, from]) => { const top = py(hgt), base = py(from != null ? from : log ? y0 : Math.max(y0, 0)); body += '<rect x="' + r1(px(x) - bw / 2) + '" y="' + r1(Math.min(top, base)) + '" width="' + r1(bw) + '" height="' + r1(Math.abs(base - top)) + '" class="fig-bar' + tone + '"/>'; });
      }
      if (sr.area && pts.length) {
        const base = py(log ? y0 : Math.max(y0, 0));
        body += '<path d="M' + r1(px(pts[0][0])) + ',' + r1(base) + pts.map((p) => 'L' + r1(px(p[0])) + ',' + r1(py(p[1]))).join('') + 'L' + r1(px(pts[pts.length - 1][0])) + ',' + r1(base) + 'Z" class="fig-area' + tone + '"/>';
      }
      if (pts.length > 1 && sr.line !== false && !sr.area) body += '<polyline points="' + pts.map((p) => r1(px(p[0])) + ',' + r1(py(p[1]))).join(' ') + '" class="fig-line' + tone + '"/>';
      if (sr.dots || (sr.points && sr.line === false)) pts.forEach((p) => { body += '<circle cx="' + r1(px(p[0])) + '" cy="' + r1(py(p[1])) + '" r="3.6" class="fig-dot' + tone + '"/>'; });
      if (sr.label) {
        let p = pts[pts.length - 1];
        if (sr.at != null) { const f = sr.f ? fn(sr.f) : null; p = f ? [sr.at, f(sr.at)] : along(pts, sr.at); }
        if (p) {
          let lx = px(p[0]), ly = Math.max(T + 10, Math.min(H - B - 6, py(p[1])));
          const pos = sr.pos || 'nw';
          over += mark(lx, ly, sr.label, pos, 'fig-lab fig-c' + (sr.tone || 1));
        }
      }
    });
    (s.notes || []).forEach((m) => { over += text(px(m.x), py(m.y), m.text, { anchor: m.anchor || 'middle', v: 'mid', cls: m.tone ? 'fig-lab fig-c' + m.tone : 'fig-note' }); });
    (s.marks || []).forEach((m) => { if (m.dot !== false) body += '<circle cx="' + r1(px(m.x)) + '" cy="' + r1(py(m.y)) + '" r="4" class="fig-dot fig-t' + (m.tone || 1) + '"/>'; if (m.label) over += mark(px(m.x), py(m.y), m.label, m.pos || 'ne', 'fig-note'); });
    return svg(H, g + '<g clip-path="url(#' + id + ')">' + body + '</g>' + over, s.alt);
  }
  // the point at x on a polyline (the nearest vertex when x is outside it)
  function along(pts, x) {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      if (a[0] !== b[0] && (x - a[0]) * (x - b[0]) <= 0) return [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])];
    }
    return pts.reduce((a, q) => (Math.abs(q[0] - x) < Math.abs(a[0] - x) ? q : a));
  }
  // a label beside a point, kept inside the view
  function mark(x, y, s, pos, cls) {
    const w = textW(s), n = lines(s).length, d = 8;
    let ax = 'middle', tx = x, tyy = y, v = 'mid';
    if (/e/.test(pos) && x + d + w > W - 4) pos = pos.replace('e', 'w').replace(/^[ns]/, (c) => (c === 'n' ? 's' : 'n'));
    else if (/w/.test(pos) && x - d - w < 4) pos = pos.replace('w', 'e').replace(/^[ns]/, (c) => (c === 'n' ? 's' : 'n'));
    if (/e/.test(pos)) { ax = 'start'; tx = x + d; } else if (/w/.test(pos)) { ax = 'end'; tx = x - d; }
    if (/^n/.test(pos)) { tyy = y - d; v = 'bottom'; } else if (/^s/.test(pos)) { tyy = y + d + FS * 0.8; v = null; }
    if (ax === 'start' && tx + w > W - 4) { ax = 'end'; tx = x - d; }
    if (ax === 'end' && tx - w < 4) { ax = 'start'; tx = x + d; }
    if (ax === 'middle') tx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, tx));
    if (v === 'bottom' && tyy - (n - 1) * (FS + 3) - FS < 2) { tyy = y + d + FS * 0.8; v = null; }
    return text(tx, tyy, s, { anchor: ax, cls, v });
  }

  /* timeline: { n: 5 (periods 0..n), labels:['0','1',...] (a label may have two lines), unit:'Years',
                flows:[{at, amount, dir:'in'|'out', tone}], points:[{at, label}] (labels above the axis),
                arcs:[{from, to, label}] (drawn under the axis: compounding or discounting between two dates) } */
  function timeline(s) {
    const n = s.n, L = 40, R = s.unit ? 30 + textW(s.unit) : 40, step = (W - L - R) / n, px = (t) => L + t * step, LH = FS + 3, GAP = 28;
    const flows = s.flows || [], pts = s.points || [], arcs = s.arcs || [];
    const ups = flows.some((f) => f.dir !== 'out'), downs = flows.some((f) => f.dir === 'out');
    const ptLines = pts.reduce((a, p) => Math.max(a, lines(p.label).length), 0), labLines = (s.labels || []).reduce((a, l) => Math.max(a, lines(l).length), 1);
    const upLen = flows.filter((f) => f.dir !== 'out').reduce((a, f) => Math.max(a, f.len || 40), 0);
    const axY = 10 + (ups ? upLen + 24 : 0) + (ptLines ? ptLines * LH + 14 : 0);
    const tickBottom = axY + 12 + labLines * LH, downBottom = tickBottom + (downs ? 58 : 0);
    const lvl = (a, k) => (a.level != null ? a.level : k), arcDepth = arcs.length ? 22 + Math.max.apply(null, arcs.map(lvl)) * GAP : 0, H = downBottom + (arcs.length ? arcDepth + LH + 12 : 6);
    const id = 'ft' + (++uid);
    let g = arrowDefs(id) + line(L - 14, axY, W - R + 12, axY, 'fig-axis');
    for (let t = 0; t <= n; t++) {
      g += line(px(t), axY - 5, px(t), axY + 5, 'fig-axis');
      const lab = s.labels ? s.labels[t] : String(t);
      if (lab != null && lab !== '') g += text(px(t), axY + 12, lab, { v: 'top', cls: 'fig-tick' });
    }
    if (s.unit) g += text(W - R + 18, axY, s.unit, { anchor: 'start', v: 'mid', cls: 'fig-note' });
    pts.forEach((p) => { g += '<circle cx="' + r1(px(p.at)) + '" cy="' + axY + '" r="4.5" class="fig-dot fig-t' + (p.tone || 1) + '"/>'; if (p.label) g += text(px(p.at), axY - 12, p.label, { v: 'bottom', cls: 'fig-lab' }); });
    flows.forEach((f) => {
      const up = f.dir !== 'out', len = f.len || 40, tone = f.tone || (up ? 1 : 2);
      const y1 = up ? axY - 7 : tickBottom + 2, y2 = up ? axY - 7 - len : tickBottom + 2 + len;
      g += '<line x1="' + r1(px(f.at)) + '" y1="' + r1(up ? y2 : y1) + '" x2="' + r1(px(f.at)) + '" y2="' + r1(up ? y1 : y2) + '" class="fig-flow fig-t' + tone + '" marker-' + (up ? 'start' : 'end') + '="url(#' + id + '-' + tone + ')"/>';
      if (f.amount != null) g += text(px(f.at), up ? y2 - 6 : y2 + 15, f.amount, { cls: 'fig-lab fig-c' + tone });
    });
    arcs.forEach((a, k) => {
      const xa = px(a.from) + (a.to < a.from ? -3 : 3), xb = px(a.to) + (a.to < a.from ? 3 : -3), y = downBottom + 4, d = 22 + lvl(a, k) * GAP;
      g += '<path d="M' + r1(xa) + ',' + r1(y) + ' C' + r1(xa) + ',' + r1(y + d * 1.3) + ' ' + r1(xb) + ',' + r1(y + d * 1.3) + ' ' + r1(xb) + ',' + r1(y) + '" class="fig-arc" marker-end="url(#' + id + ')"/>';
      if (a.label) g += text((xa + xb) / 2, y + d + 13, a.label, { cls: 'fig-note' });
    });
    return svg(H, g, s.alt);
  }

  /* balance: { left:{title, items:[{label, value}]}, right:{...} } - two columns, block heights in proportion */
  function balance(s) {
    const cols = [s.left, s.right], tot = Math.max.apply(null, cols.map((c) => c.items.reduce((a, it) => a + it.value, 0)));
    const top = 26, Hh = s.h || 190, colW = (W - 60) / 2, H = top + Hh + 8;
    let g = '';
    cols.forEach((c, ci) => {
      const x = ci ? W / 2 + 30 : 0; let y = top;
      g += text(x + colW / 2, top - 8, c.title, { cls: 'fig-lab' });
      c.items.forEach((it, k) => {
        const h = Math.max(22, it.value / tot * Hh);
        g += '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(colW) + '" height="' + r1(h) + '" class="fig-box' + (it.tone ? ' fig-box' + it.tone : '') + '"/>';
        g += text(x + colW / 2, y + h / 2, it.label, { v: 'mid', cls: 'fig-box-t' });
        y += h;
      });
    });
    g += text(W / 2, top + Hh / 2, '=', { v: 'mid', cls: 'fig-lab fig-eq' });
    return svg(H, g, s.alt);
  }

  /* flow: { nodes:[{id, label, col, row, tone, w}], edges:[{from, to, label, both, dash}], cols, rows, h } */
  function flow(s) {
    const nodes = s.nodes, cols = s.cols || Math.max.apply(null, nodes.map((n) => n.col)) + 1, rows = s.rows || Math.max.apply(null, nodes.map((n) => n.row)) + 1;
    const need = Math.max.apply(null, nodes.map((n) => Math.max(textW(n.label) * 1.12 + 26, n.sub ? textW(n.sub) * 0.92 + 26 : 0))) * cols + 8;
    W = Math.max(W, Math.min(560, need));
    const rowH = s.rowH || 82, H = rows * rowH + 8, colW = W / cols, id = 'ff' + (++uid);
    const box = {};
    nodes.forEach((n) => {
      const L = lines(n.label).length + (n.sub ? lines(n.sub).length : 0);
      const w = Math.min(colW - 14, Math.max(n.w || 0, textW(n.label) * 1.12 + 24, n.sub ? textW(n.sub) * 0.92 + 22 : 0)), hh = 18 + L * (FS + 3);
      box[n.id] = { x: (n.col + 0.5) * colW, y: 4 + (n.row + 0.5) * rowH, w, h: hh, n };
    });
    let g = arrowDefs(id);
    // edge end points on the box borders, along the line between the centres
    const edgePt = (b, tx, ty) => { const dx = tx - b.x, dy = ty - b.y; if (!dx && !dy) return [b.x, b.y]; const k = Math.min(Math.abs((b.w / 2 + 3) / (dx || 1e-9)), Math.abs((b.h / 2 + 3) / (dy || 1e-9))); return [b.x + dx * k, b.y + dy * k]; };
    (s.edges || []).forEach((e) => {
      const a = box[e.from], b = box[e.to]; if (!a || !b) throw new Error('figure: edge ' + e.from + ' -> ' + e.to);
      const off = e.offset || 0, nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1, ox = nx / nl * off, oy = ny / nl * off;
      const p = edgePt(a, b.x + ox, b.y + oy), q = edgePt(b, a.x + ox, a.y + oy);
      const P = [p[0] + ox, p[1] + oy], Q = [q[0] + ox, q[1] + oy];
      g += '<line x1="' + r1(P[0]) + '" y1="' + r1(P[1]) + '" x2="' + r1(Q[0]) + '" y2="' + r1(Q[1]) + '" class="fig-edge' + (e.dash ? ' fig-dash' : '') + '" marker-end="url(#' + id + ')"' + (e.both ? ' marker-start="url(#' + id + ')"' : '') + '/>';
      if (e.label) {
        const mx = (P[0] + Q[0]) / 2, my = (P[1] + Q[1]) / 2, horiz = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]);
        const side = e.side || (horiz ? 'n' : 'e');
        g += mark(mx, my, e.label, side, 'fig-note');
      }
    });
    nodes.forEach((n) => {
      const b = box[n.id];
      g += '<rect x="' + r1(b.x - b.w / 2) + '" y="' + r1(b.y - b.h / 2) + '" width="' + r1(b.w) + '" height="' + r1(b.h) + '" rx="7" class="fig-box' + (n.tone ? ' fig-box' + n.tone : '') + '"/>';
      if (n.sub) {
        const nl = lines(n.label).length, total = (nl + lines(n.sub).length) * (FS + 3);
        g += text(b.x, b.y - total / 2 + FS, n.label, { cls: 'fig-box-t' }) + text(b.x, b.y - total / 2 + FS + nl * (FS + 3), n.sub, { cls: 'fig-box-s' });
      } else g += text(b.x, b.y, n.label, { v: 'mid', cls: 'fig-box-t' });
    });
    return svg(H, g, s.alt);
  }

  /* stack: { items:[{label, sub, tone}], top:'Paid first', bottom:'Paid last' } - a ranking, first at the top */
  function stack(s) {
    const items = s.items, bh = s.bh || 40, gap = 6, L = 120, R = 16, H = items.length * (bh + gap) + 8, id = 'fs' + (++uid);
    let g = arrowDefs(id);
    items.forEach((it, k) => {
      const y = 4 + k * (bh + gap);
      g += '<rect x="' + L + '" y="' + y + '" width="' + (W - L - R) + '" height="' + bh + '" rx="7" class="fig-box' + (it.tone ? ' fig-box' + it.tone : '') + '"/>';
      g += text(L + 14, y + bh / 2 + (it.sub ? -7 : 0), it.label, { anchor: 'start', v: 'mid', cls: 'fig-box-t' });
      if (it.sub) g += text(L + 14, y + bh / 2 + 9, it.sub, { anchor: 'start', v: 'mid', cls: 'fig-box-s' });
    });
    g += line(L - 26, 10, L - 26, H - 12, 'fig-edge').replace('/>', ' marker-end="url(#' + id + ')"/>');
    if (s.top) g += text(L - 36, 14, s.top, { anchor: 'end', cls: 'fig-note', v: 'top' });
    if (s.bottom) g += text(L - 36, H - 10, s.bottom, { anchor: 'end', cls: 'fig-note', v: 'bottom' });
    return svg(H, g, s.alt);
  }

  /* tree: { root:'Start', branches:[{label:'Up  0.6', node:'Up', end:'0.36', children:[...]}] } - left to right */
  function tree(s) {
    const leaves = (b) => (b.children && b.children.length ? b.children.reduce((a, c) => a + leaves(c), 0) : 1);
    const depth = (b) => 1 + (b.children && b.children.length ? Math.max.apply(null, b.children.map(depth)) : 0);
    const rootB = { children: s.branches }, nLeaves = leaves(rootB), D = depth(rootB) - 1, rowH = s.rowH || 34;
    // room for each column's node labels, so branches start after the label
    const labW = new Array(D + 1).fill(0); let endW = 0;
    (function walk(b, d) { (b.children || []).forEach((c) => { if (c.node) labW[d + 1] = Math.max(labW[d + 1], textW(c.node) * 1.08 + 14); if (c.end) endW = Math.max(endW, textW(c.end) * 1.08 + 10); walk(c, d + 1); }); })(rootB, 0);
    const H = nLeaves * rowH + 18, L = 14 + textW(s.root || '') * 1.08, used = labW.reduce((a, v) => a + v, 0);
    const E = Math.max(36, (W - L - 12 - used - endW) / D);
    W = Math.max(W, Math.min(560, L + 12 + used + endW + E * D));
    let g = '', k = 0;
    function place(b) { // returns y of this node
      if (!b.children || !b.children.length) { const y = 18 + (k + 0.5) * rowH; k++; return y; }
      const ys = b.children.map(place);
      b._ys = ys; return (ys[0] + ys[ys.length - 1]) / 2;
    }
    const y0 = place(rootB);
    function draw(b, x, y, d) {
      const xs = x + 6 + labW[d];
      (b.children || []).forEach((c, i) => {
        const cx = xs + E, cy = b._ys[i];
        g += line(xs, y, cx - 6, cy, 'fig-edge');
        if (c.label) g += mark((xs + cx) / 2, (y + cy) / 2, c.label, cy < y ? 'nw' : cy > y ? 'sw' : 'n', 'fig-note');
        g += '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="3.5" class="fig-dot fig-t1"/>';
        if (c.node) g += text(cx + 8, cy + 4, c.node, { anchor: 'start', cls: 'fig-lab' });
        if (c.children && c.children.length) draw(c, cx, cy, d + 1);
        else if (c.end) g += text(W - 6, cy + 4, c.end, { anchor: 'end', cls: 'fig-lab fig-c1' });
      });
    }
    g += '<circle cx="' + r1(L) + '" cy="' + r1(y0) + '" r="3.5" class="fig-dot fig-t2"/>';
    if (s.root) g += text(L - 8, y0 + 4, s.root, { anchor: 'end', cls: 'fig-lab' });
    draw(rootB, L, y0, 0);
    if (s.endLabel) g += text(W - 6, 2, s.endLabel, { anchor: 'end', v: 'top', cls: 'fig-note' });
    return svg(H, g, s.alt);
  }

  const TYPES = { plot, timeline, flow, stack, tree, balance };
  function draw(spec) {
    const s = typeof spec === 'string' ? JSON.parse(spec) : spec;
    const f = TYPES[s.type]; if (!f) throw new Error('figure: unknown type ' + s.type);
    const vw = root.innerWidth || 800; W = Math.max(330, Math.min(480, vw - 34));
    return f(s);
  }
  // for the markdown renderer: a figure, or nothing if the spec is broken (the content validator reports it)
  function html(src) {
    try { const s = JSON.parse(src); return '<figure class="fig fig-' + esc(s.type) + '">' + draw(s) + (s.caption ? '<figcaption>' + esc(s.caption) + '</figcaption>' : '') + '</figure>'; } catch (e) { return ''; }
  }
  SA.figure = { svg: draw, html };
  if (typeof module !== 'undefined' && module.exports) module.exports = SA.figure;
})(typeof globalThis !== 'undefined' ? globalThis : this);
