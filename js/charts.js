/* Grafik SVG ringan (tanpa pustaka): batang pemasukan vs pengeluaran & donat kategori */
(function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function singkat(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.0', '').replace('.', ',') + 'M';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '').replace('.', ',') + 'jt';
    if (n >= 1e3) return Math.round(n / 1e3) + 'rb';
    return String(n);
  }
  /** data: [{l:'10 Des', m:masuk, k:keluar, hl:bool, title}] */
  window.barChart = function (data, opt) {
    opt = opt || {};
    const W = opt.w || 680, H = opt.h || 300, padL = 44, padB = 34, padT = 12, ch = H - padB - padT, cw = W - padL - 8;
    const max = Math.max(1, ...data.map((d) => Math.max(d.m, d.k)));
    const step = Math.pow(10, Math.floor(Math.log10(max))), nice = Math.ceil(max / step) * step;
    const slot = cw / Math.max(1, data.length), bw = Math.min(18, slot / 3.2), gap = Math.min(6, bw / 3);
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.label || 'Grafik pemasukan dan pengeluaran')}">`;
    for (let i = 0; i <= 4; i++) {
      const y = padT + ch - (ch * i) / 4;
      s += `<line x1="${padL}" x2="${W - 4}" y1="${y}" y2="${y}" stroke="#EEF2F7" stroke-width="1"/>`;
      s += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end">${singkat((nice * i) / 4)}</text>`;
    }
    data.forEach((d, i) => {
      const cx = padL + slot * i + slot / 2;
      const hm = (d.m / nice) * ch, hk = (d.k / nice) * ch;
      const xm = cx - bw - gap / 2, xk = cx + gap / 2;
      s += `<g${d.hl ? ' class="hl"' : ''}><title>${esc(d.title || d.l)}</title>`;
      if (d.m > 0) s += `<rect x="${xm}" y="${padT + ch - hm}" width="${bw}" height="${Math.max(3, hm)}" rx="${bw / 2}" fill="#16A34A"/>`;
      if (d.k > 0) s += `<rect x="${xk}" y="${padT + ch - hk}" width="${bw}" height="${Math.max(3, hk)}" rx="${bw / 2}" fill="#E11D48"/>`;
      s += `<text x="${cx}" y="${H - 10}" text-anchor="middle">${esc(d.l)}</text></g>`;
    });
    return s + '</svg>';
  };
  /** segs: [{v, c, n}] */
  window.donut = function (segs, label, value) {
    const R = 90, r = 58, C = 110, tot = segs.reduce((a, b) => a + b.v, 0);
    let s = `<svg class="chart" viewBox="0 0 220 220" style="max-width:240px" role="img" aria-label="Diagram pengeluaran per kategori">`;
    if (!tot) s += `<circle cx="${C}" cy="${C}" r="${(R + r) / 2}" fill="none" stroke="#EEF2F7" stroke-width="${R - r}"/>`;
    let a0 = -Math.PI / 2;
    segs.forEach((g) => {
      if (!g.v) return;
      const a1 = a0 + (g.v / tot) * Math.PI * 2 - (segs.length > 1 ? 0.012 : 0);
      const big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rad, ang) => [C + rad * Math.cos(ang), C + rad * Math.sin(ang)];
      if (g.v === tot) {
        s += `<circle cx="${C}" cy="${C}" r="${(R + r) / 2}" fill="none" stroke="${g.c}" stroke-width="${R - r}"><title>${esc(g.n || '')}</title></circle>`;
      } else {
        const [x1, y1] = p(R, a0), [x2, y2] = p(R, a1), [x3, y3] = p(r, a1), [x4, y4] = p(r, a0);
        s += `<path d="M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${big} 0 ${x4} ${y4}Z" fill="${g.c}"><title>${esc(g.n || '')}</title></path>`;
      }
      a0 = a1 + (segs.length > 1 ? 0.012 : 0);
    });
    s += `<text x="${C}" y="${C - 6}" text-anchor="middle" style="font-size:12px">${esc(label)}</text>`;
    s += `<text x="${C}" y="${C + 16}" text-anchor="middle" style="font:700 15px Inter,sans-serif;fill:#0F172A">${esc(value)}</text>`;
    return s + '</svg>';
  };
})();
