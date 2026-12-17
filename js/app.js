/* Gas Dompetku — aplikasi satu halaman (SPA) tanpa framework.
 * Prinsip cepat: render dari cache lokal dulu (0 ms), segarkan di latar,
 * tulis secara optimistis, semua hitungan laporan dilakukan di browser. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const h = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const rp = (n) => { n = Math.round(Number(n) || 0); return (n < 0 ? '-Rp' : 'Rp') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const rpS = (t) => (t.tipe === 'masuk' ? '+' : '-') + rp(t.nominal);
  const tglP = (t) => { const p = String(t).split('-'); return +p[2] + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; };
  const tglS = (t) => { const p = String(t).split('-'); return +p[2] + ' ' + BLN[+p[1] - 1]; };
  const perNama = (p) => BULAN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4);
  const perPendek = (p) => BLN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4);
  const geserPer = (per, n) => { const [y, m] = per.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1); };
  const hariDalam = (per) => new Date(Date.UTC(+per.slice(0, 4), +per.slice(5, 7), 0)).getUTCDate();
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const pctStr = (a, b) => (b ? String(Math.round((a / b) * 1000) / 10).replace('.', ',') : '0');
  function hariIniTz(tz) { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; }
  function parseNom(s) {
    s = String(s || '').toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '');
    const m = s.match(/^(\d+(?:[.,]\d+)*)(ribu|rb|k|juta|jt)?$/);
    if (!m) return NaN;
    const mult = { ribu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jt: 1e6 }[m[2]] || 1;
    const v = /^\d{1,3}([.,]\d{3})+$/.test(m[1]) ? Number(m[1].replace(/[.,]/g, '')) : Number(m[1].replace(',', '.'));
    return Math.round(v * mult);
  }

  /* ============ STATE ============ */
  const S = {
    sesi: LS.get('gd_sesi', null), data: null, bulan: {}, per: null, riwayat: null,
    f: { q: '', kat: '', tipe: '', hal: 1 }, ui: { chart: 'harian', katTab: 'keluar', set: null },
    lastSync: 0, installEvt: null, pub: LS.get('gd_pub', null)
  };
  const app = $('#app');
  const uid = () => S.sesi && S.sesi.me && S.sesi.me.uid;
  const today = () => (S.data && S.data.hariIni) || hariIniTz(S.sesi && S.sesi.me && S.sesi.me.zona);
  const katMap = () => { const m = {}; ((S.data && S.data.kategori) || []).forEach((k) => { m[k.id] = k; }); return m; };
  const katOf = (id) => katMap()[id] || { nama: 'Lainnya', warna: '#94A3B8', ikon: 'more-horizontal', tipe: 'keluar' };
  const listBulan = (per) => (S.bulan[per] && S.bulan[per].trx) || [];
  function ringkas(l) { let m = 0, k = 0; l.forEach((t) => { if (t.tipe === 'masuk') m += t.nominal; else k += t.nominal; }); return { m, k, s: m - k, n: l.length }; }
  function persist() { if (uid()) Store.save(uid(), { data: S.data, bulan: S.bulan }); }

  /* ============ UTIL UI ============ */
  let tt;
  function toast(msg, opt) {
    opt = opt || {};
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = (opt.err ? ic('alert-triangle', 'sm') : ic('check', 'sm')) + '<span>' + h(msg) + '</span>' + (opt.aksi ? '<button type="button">' + h(opt.aksi) + '</button>' : '');
    t.style.background = opt.err ? '#9F1239' : '';
    if (opt.aksi) $('button', t).onclick = () => { t.classList.remove('on'); opt.fn(); };
    t.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), opt.lama || 2600);
  }
  function dialog(judul, isi, opt) {
    opt = opt || {};
    const o = document.createElement('div');
    o.className = 'ovl';
    o.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" aria-label="' + h(judul) + '"><div class="dlg-h"><h3>' + h(judul) + '</h3><button class="icon-btn" data-x aria-label="Tutup">' + ic('x') + '</button></div>' + isi + '</div>';
    document.body.appendChild(o);
    const tutup = () => { o.remove(); document.removeEventListener('keydown', esc); if (opt.onClose) opt.onClose(); };
    const esc = (e) => { if (e.key === 'Escape') tutup(); };
    o.addEventListener('mousedown', (e) => { if (e.target === o) tutup(); });
    $('[data-x]', o).onclick = tutup;
    document.addEventListener('keydown', esc);
    setTimeout(() => { const f = $('[autofocus]', o) || $('input,select,textarea', o); if (f && window.innerWidth > 767) f.focus(); }, 30);
    o.tutup = tutup;
    return o;
  }
  function konfirmasi(judul, pesan, label, bahaya) {
    return new Promise((res) => {
      let jawab = false;
      const d = dialog(judul, '<div class="dlg-b"><p style="margin:0;color:#475569;line-height:22px">' + pesan + '</p></div><div class="dlg-f"><button class="btn" data-no>Batal</button><button class="btn ' + (bahaya ? 'danger' : 'pri') + '" data-ok>' + h(label || 'Ya') + '</button></div>', { onClose: () => res(jawab) });
      $('[data-no]', d).onclick = () => d.tutup();
      $('[data-ok]', d).onclick = () => { jawab = true; d.tutup(); };
    });
  }
  function unduh(nama, isi, tipe) {
    const b = new Blob([isi], { type: tipe }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = nama; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function swap(el, html) {
    const ae = document.activeElement, id = ae && ae.id, pos = ae && ae.selectionStart;
    el.innerHTML = html;
    if (id) { const n = document.getElementById(id); if (n && n !== ae) { n.focus({ preventScroll: true }); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) { } } }
  }
  const waLink = (teks) => { const p = S.pub || {}; return p.BOT_WA_62 ? 'https://wa.me/' + p.BOT_WA_62 + '?text=' + encodeURIComponent(teks || 'halo') : '#/masuk'; };
  async function muatPub() {
    if (Api.demo || !Api.siap) return;
    try { const r = await Api.call('pub.config', {}, { publik: true }); S.pub = r.data; LS.set('gd_pub', r.data); $$('a[data-wa]').forEach((a) => { a.href = waLink(); a.target = '_blank'; }); } catch (e) { }
  }

  /* ============ DATA ============ */
  function terapkanBoot(d) {
    S.data = { me: d.me, ver: d.ver, hariIni: d.hariIni, saldoAkhir: d.saldoAkhir, kategori: d.kategori, aturan: d.aturan, pub: d.pub, at: Date.now() };
    S.sesi.me = d.me; LS.set('gd_sesi', S.sesi);
    if (d.pub) { S.pub = d.pub; LS.set('gd_pub', d.pub); }
    S.bulan[d.bulan.periode] = Object.assign(d.bulan, { at: Date.now() });
    persist();
  }
  let booting = null;
  function segarkan(paksa) {
    if (booting) return booting;
    const per = S.per || today().slice(0, 7);
    setSync(true);
    booting = Api.call('boot', { periode: per }).then((r) => {
      terapkanBoot(r.data); S.lastSync = Date.now();
      if (!S.per) S.per = r.data.bulan.periode;
      gambarUlang();
      const lalu = geserPer(S.per, -1);
      if (!S.bulan[lalu]) setTimeout(() => muatBulan(lalu, true), 400);       // pra-muat bulan lalu
    }).catch((e) => { if (paksa || !S.data) toast(e.message, { err: true }); }).finally(() => { booting = null; setSync(false); });
    return booting;
  }
  const muatBulanJalan = {};
  function muatBulan(per, diam) {
    if (muatBulanJalan[per]) return muatBulanJalan[per];
    if (!diam) setSync(true);
    muatBulanJalan[per] = Api.call('bulan', { periode: per }).then((r) => {
      S.bulan[per] = Object.assign(r.data, { at: Date.now() }); persist();
      if (per === S.per) gambarUlang();
    }).catch((e) => { if (!diam) toast(e.message, { err: true }); }).finally(() => { delete muatBulanJalan[per]; setSync(false); });
    return muatBulanJalan[per];
  }
  function setSync(on) { const d = $('#syncDot'); if (d) d.classList.toggle('on', on); }
  async function sinkron() {
    if (!S.sesi || !S.data || document.visibilityState !== 'visible' || !APP_PAGES[route().name]) return;
    if (Date.now() - S.lastSync < 20000) return;
    S.lastSync = Date.now();
    try {
      const r = await Api.call('sync', {});
      if (r.data.ver !== S.data.ver) { S.riwayat = null; segarkan(); }
    } catch (e) { }
  }
  setInterval(sinkron, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sinkron(); });
  Api.onAuthExpired = (admin) => {
    if (admin) { LS.del('gd_admin'); if (route().name === 'admin') render(); return; }
    keluar(true);
    toast('Sesi berakhir. Silakan masuk lagi.', { err: true });
  };
  function keluar(diam) {
    if (uid()) Store.clear(uid());
    S.sesi = null; S.data = null; S.bulan = {}; S.per = null; S.riwayat = null;
    LS.del('gd_sesi'); Api.setDemo(false);
    location.hash = '#/masuk';
    if (!diam) toast('Kamu sudah keluar.');
  }
  /* Mutasi lokal (optimistis) */
  function pasangLokal(t) {
    const per = t.tgl.slice(0, 7);
    Object.keys(S.bulan).forEach((p) => { S.bulan[p].trx = S.bulan[p].trx.filter((x) => x.no !== t.no); });
    if (S.bulan[per]) { S.bulan[per].trx.push(t); S.bulan[per].trx.sort((a, b) => (a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : a.no - b.no)); }
  }
  function cariLokal(no) { for (const p of Object.keys(S.bulan)) { const t = S.bulan[p].trx.find((x) => x.no === no); if (t) return t; } return null; }
  function hapusLokal(no) { Object.keys(S.bulan).forEach((p) => { S.bulan[p].trx = S.bulan[p].trx.filter((x) => x.no !== no); }); }
  function setelahTulis(ver) { if (ver && S.data) S.data.ver = ver; S.riwayat = null; persist(); hitungSaldoLokal(); }
  function hitungSaldoLokal() { /* saldo dompet diperbarui saat sinkron berikutnya */ }

  /* ============ ROUTER ============ */
  function route() {
    const hs = location.hash || '#/';
    const [path, qs] = hs.slice(1).split('?');
    const parts = path.split('/').filter(Boolean);
    return { name: parts[0] || '', sub: parts[1] || '', q: new URLSearchParams(qs || '') };
  }
  const APP_PAGES = {
    ringkasan: { t: 'Ringkasan', ic: 'layout-dashboard', bulan: true },
    transaksi: { t: 'Transaksi', ic: 'receipt', bulan: true },
    laporan: { t: 'Laporan', ic: 'bar-chart', bulan: true },
    kategori: { t: 'Kategori', ic: 'shapes', bulan: true },
    pengaturan: { t: 'Pengaturan', ic: 'settings', bulan: false }
  };
  let halamanTerakhir = '';
  function render() {
    const r = route();
    document.querySelectorAll('.ovl').forEach((o) => o.remove());
    if (r.name === 'admin') { muatAdmin(r); return; }
    if (r.name === 'masuk') { vMasuk(r); return; }
    if (r.name === 'privasi') { vPrivasi(); return; }
    if (APP_PAGES[r.name]) {
      if (!S.sesi || !S.sesi.token) { location.replace('#/masuk'); return; }
      if (!S.data) {
        const c = Store.load(uid());
        if (c && c.data) { S.data = c.data; S.bulan = c.bulan || {}; }
      }
      if (!S.per) S.per = today().slice(0, 7);
      gambarApp(r.name);
      if (!S.data || Date.now() - (S.data.at || 0) > 60000 || !S.bulan[S.per]) segarkan();
      if (halamanTerakhir !== r.name) { window.scrollTo(0, 0); halamanTerakhir = r.name; }
      return;
    }
    vLanding();
  }
  function gambarUlang() { const r = route(); if (APP_PAGES[r.name]) gambarApp(r.name, true); }
  window.addEventListener('hashchange', render);

  /* ============ SHELL ============ */
  function gambarApp(nama, ulang) {
    const pg = APP_PAGES[nama], me = (S.data && S.data.me) || (S.sesi && S.sesi.me) || {};
    const inisial = String(me.nama || 'GD').split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
    const kini = today().slice(0, 7);
    const isi = S.data && S.bulan[S.per] ? VIEWS[nama]() : skeleton();
    if (ulang && $('#page')) {
      swap($('#page'), isi);
      const mp = $('#mpLabel'); if (mp) mp.innerHTML = ic('calendar') + '<span class="hide-m">' + perNama(S.per) + '</span><span class="sm-only">' + perPendek(S.per) + '</span>';
      const nx = $('[data-act="bulanNext"]'); if (nx) nx.disabled = S.per >= kini;
      return;
    }
    const nav = Object.keys(APP_PAGES).map((k) => '<a href="#/' + k + '" class="' + (k === nama ? 'on' : '') + '">' + ic(APP_PAGES[k].ic) + APP_PAGES[k].t + '</a>').join('');
    const bnav = ['ringkasan', 'transaksi', 'laporan'].map((k) => '<a href="#/' + k + '" class="' + (k === nama ? 'on' : '') + '">' + ic(APP_PAGES[k].ic) + APP_PAGES[k].t + '</a>').join('') +
      '<a href="#" data-act="lainnya" class="' + (['kategori', 'pengaturan'].indexOf(nama) > -1 ? 'on' : '') + '">' + ic('more-horizontal') + 'Lainnya</a>';
    app.innerHTML =
      '<div class="shell"><aside class="side"><a class="brand" href="#/ringkasan"><span class="logo">' + ic('wallet') + '</span><span><b>Gas Dompetku</b><small>Catatan Keuangan</small></span></a>' +
      '<nav class="nav" aria-label="Menu utama">' + nav + '</nav><div class="foot nav">' + (Api.demo ? '<a href="#/masuk" data-act="keluar">' + ic('rotate-ccw') + 'Keluar demo</a>' : '<a href="#" data-act="keluar">' + ic('log-out') + 'Keluar</a>') + '</div></aside>' +
      '<div class="main"><header class="topbar" id="topbar"><h1>' + pg.t + '</h1><span class="sync" id="syncDot" title="Menyinkronkan"></span>' +
      (Api.demo ? '<span class="pill amb hide-m">Mode demo</span>' : (nama === 'transaksi' || nama === 'pengaturan' ? '<span class="wa-ok hide-m"><span class="dot"></span>WhatsApp Terhubung</span>' : '')) +
      (pg.bulan ? '<div class="monthpick"><button data-act="bulanPrev" aria-label="Bulan sebelumnya">' + ic('chevron-left') + '</button><span id="mpLabel">' + ic('calendar') + '<span class="hide-m">' + perNama(S.per) + '</span><span class="sm-only">' + perPendek(S.per) + '</span></span><button data-act="bulanNext" aria-label="Bulan berikutnya"' + (S.per >= kini ? ' disabled' : '') + '>' + ic('chevron-right') + '</button></div>' : '') +
      '<a class="avatar" href="#/pengaturan" title="' + h(me.nama || '') + '">' + h(inisial) + '</a></header>' +
      '<main class="page" id="page">' + isi + '</main></div>' +
      '<nav class="bnav" aria-label="Menu">' + bnav + '</nav>' +
      (nama !== 'pengaturan' ? '<button class="fab" data-act="tambah" aria-label="Tambah transaksi">' + ic('plus') + '</button>' : '') + '</div>';
    const tb = $('#topbar');
    window.onscroll = () => tb && tb.classList.toggle('scrolled', window.scrollY > 4);
  }
  function skeleton() {
    return '<div class="kpis">' + [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:18px;width:40%"></div><div class="skel" style="height:36px;width:70%;margin-top:18px"></div></div>').join('') + '</div><div class="card"><div class="skel" style="height:260px"></div></div>';
  }

  /* ============ RINGKASAN ============ */
  function hitungRekap(per) {
    const l = listBulan(per), r = ringkas(l), km = katMap(), lalu = (S.bulan[per] && S.bulan[per].lalu) || { masuk: 0, keluar: 0, perKat: {} };
    const pk = {}; l.forEach((t) => { if (t.tipe === 'keluar') pk[t.kat] = (pk[t.kat] || 0) + t.nominal; });
    const kats = Object.keys(pk).map((id) => ({ id, k: km[id] || katOf(id), v: pk[id], lalu: (lalu.perKat || {})[id] || 0 })).sort((a, b) => b.v - a.v);
    const perHari = {}; l.forEach((t) => { if (t.tipe === 'keluar') perHari[t.tgl] = (perHari[t.tgl] || 0) + t.nominal; });
    let top = null; Object.keys(perHari).forEach((d) => { if (!top || perHari[d] > top.v) top = { d, v: perHari[d] }; });
    const t = today(), jalan = per === t.slice(0, 7) ? +t.slice(8, 10) : hariDalam(per);
    return { l, r, kats, top, rata: Math.round(r.k / Math.max(1, jalan)), jalan, lalu, aktif: new Set(l.map((x) => x.tgl)).size };
  }
  function delta(now, lalu, balik) {
    if (!lalu) return '';
    const p = Math.round(((now - lalu) / lalu) * 100), naik = p >= 0, baik = balik ? !naik : naik;
    return '<span class="pill ' + (baik ? 'inc' : 'exp') + '">' + ic(naik ? 'trending-up' : 'trending-down', 'sm') + (naik ? '+' : '') + p + '%<span class="hide-m">&nbsp;dari bulan lalu</span><span class="sm-only">&nbsp;vs bln lalu</span></span>';
  }
  function vRingkasan() {
    const R = hitungRekap(S.per), { r } = R;
    if (!R.l.length) return kosongBulan();
    const pakai = pct(r.k, r.m);
    const kpi = '<div class="kpis">' +
      '<div class="card kpi-card"><div class="t">Pemasukan<span class="kpi-ic" style="background:#E8F7EE;color:var(--inc)">' + ic('arrow-down') + '</span></div><div class="v num">' + rp(r.m) + '</div><div>' + delta(r.m, R.lalu.masuk) + '</div></div>' +
      '<div class="card kpi-card"><div class="t">Pengeluaran<span class="kpi-ic" style="background:#FDECEF;color:var(--exp)">' + ic('arrow-up') + '</span></div><div class="v num">' + rp(r.k) + '</div><div>' + delta(r.k, R.lalu.keluar, true) + '</div></div>' +
      '<div class="card kpi-card hero"><div class="t">Selisih Bulan Ini<span class="kpi-ic">' + ic('piggy-bank') + '</span></div><div class="v num">' + rp(r.s) + '</div><div style="display:grid;gap:8px"><div class="meter"><i style="width:' + Math.min(100, pakai) + '%"></i></div><div style="display:flex;justify-content:space-between;font-size:13px;opacity:.9"><span>' + pakai + '% pemasukan terpakai</span><span>' + Math.max(0, 100 - pakai) + '% tersisa</span></div></div></div></div>';
    const chart = '<div class="card"><div class="card-h"><div><h3>Pemasukan vs Pengeluaran</h3><p>Perbandingan arus kas ' + perNama(S.per) + '</p></div><div class="seg dark"><button data-act="chart" data-v="harian" class="' + (S.ui.chart === 'harian' ? 'on' : '') + '">Harian</button><button data-act="chart" data-v="mingguan" class="' + (S.ui.chart === 'mingguan' ? 'on' : '') + '">Mingguan</button></div></div>' +
      barChart(dataGrafik(R.l), { w: window.innerWidth < 600 ? 380 : 680, h: window.innerWidth < 600 ? 240 : 320, label: 'Pemasukan dan pengeluaran ' + perNama(S.per) }) +
      '<div class="legend" style="margin-top:12px"><span><i class="dot" style="background:var(--inc)"></i>Pemasukan</span><span><i class="dot" style="background:var(--exp)"></i>Pengeluaran</span></div></div>';
    const top6 = R.kats.slice(0, 5), sisa = R.kats.slice(5).reduce((a, b) => a + b.v, 0);
    const segs = top6.map((x) => ({ v: x.v, c: x.k.warna, n: x.k.nama })); if (sisa) segs.push({ v: sisa, c: '#94A3B8', n: 'Lainnya' });
    const donutC = '<div class="card"><div class="card-h"><div><h3>Pengeluaran per kategori</h3><p>Distribusi ' + (S.per === today().slice(0, 7) ? 'bulan ini' : perNama(S.per)) + '</p></div></div><div class="donut-wrap">' + donut(segs, 'Total', rp(r.k)) +
      '<div class="kat-list">' + (segs.length ? segs.map((s) => '<div><i class="dot" style="background:' + s.c + '"></i>' + h(s.n) + '<b>' + pctStr(s.v, r.k) + '%</b></div>').join('') : '<p class="muted" style="text-align:center">Belum ada pengeluaran.</p>') + '</div></div></div>';
    const chips = '<div class="chips"><span class="chip">' + ic('calendar', 'sm') + 'Rata-rata per hari <b>' + rp(R.rata) + '</b></span>' +
      (R.top ? '<span class="chip">' + ic('flame', 'sm') + 'Hari terboros <b>' + tglS(R.top.d) + ' · ' + rp(R.top.v) + '</b></span>' : '') +
      (R.kats[0] ? '<span class="chip">' + ic(R.kats[0].k.ikon, 'sm') + 'Kategori terbesar <b>' + h(R.kats[0].k.nama) + '</b></span>' : '') + '</div>';
    const baru = R.l.slice().sort((a, b) => (a.tgl > b.tgl ? -1 : a.tgl < b.tgl ? 1 : b.no - a.no)).slice(0, 5);
    const recent = '<div class="card"><div class="card-h"><h3>Transaksi terbaru</h3><a href="#/transaksi" class="btn ghost sm">Lihat semua ' + ic('arrow-right', 'sm') + '</a></div><div class="tx-list">' + baru.map(barisTx).join('') + '</div></div>';
    return kpi + '<div class="grid-2-1">' + chart + donutC + '</div>' + chips + recent;
  }
  function barisTx(t) {
    const k = katOf(t.kat);
    return '<div class="tx' + (t.pending ? ' pending' : '') + '"><span class="ic-circle" style="background:' + k.warna + '1A;color:' + k.warna + '">' + ic(k.ikon) + '</span>' +
      '<div style="min-width:0"><div class="nm">' + h(t.ket) + '</div><div class="meta">' + h(k.nama) + ' · ' + tglP(t.tgl) + '</div></div>' +
      '<div class="amt"><span class="' + (t.tipe === 'masuk' ? 'inc-t' : 'exp-t') + '">' + rpS(t) + '</span>' + sumber(t) + '</div></div>';
  }
  const sumber = (t) => (t.src === 'web' ? '<span class="pill web">' + ic('globe', 'sm') + 'Web</span>' : '<span class="pill wa">' + ic('message-text', 'sm') + 'WhatsApp</span>');
  function dataGrafik(l) {
    const per = S.per, t = today(), akhir = per === t.slice(0, 7) ? +t.slice(8, 10) : hariDalam(per);
    const harian = {}; l.forEach((x) => { const d = +x.tgl.slice(8, 10); harian[d] = harian[d] || { m: 0, k: 0 }; harian[d][x.tipe === 'masuk' ? 'm' : 'k'] += x.nominal; });
    if (S.ui.chart === 'mingguan') {
      const out = [];
      for (let w = 0; w * 7 + 1 <= hariDalam(per); w++) {
        let m = 0, k = 0; for (let d = w * 7 + 1; d <= Math.min(w * 7 + 7, hariDalam(per)); d++) { if (harian[d]) { m += harian[d].m; k += harian[d].k; } }
        out.push({ l: 'Mg ' + (w + 1), m, k, title: 'Minggu ' + (w + 1) + ': masuk ' + rp(m) + ', keluar ' + rp(k) });
      }
      return out;
    }
    const n = window.innerWidth < 600 ? 7 : 10, mulai = Math.max(1, akhir - n + 1), out = [];
    let maxK = 0; for (let d = mulai; d <= akhir; d++) if (harian[d] && harian[d].k > maxK) maxK = harian[d].k;
    for (let d = mulai; d <= akhir; d++) { const x = harian[d] || { m: 0, k: 0 }; out.push({ l: window.innerWidth < 600 ? String(d) : d + ' ' + BLN[+per.slice(5) - 1], m: x.m, k: x.k, hl: x.k && x.k === maxK, title: d + ' ' + BLN[+per.slice(5) - 1] + ': masuk ' + rp(x.m) + ', keluar ' + rp(x.k) }); }
    return out;
  }
  function kosongBulan() {
    const ini = S.per === today().slice(0, 7);
    return '<div class="card empty">' + ic('message-text') + '<h3 style="color:var(--ink);margin-bottom:6px">' + (ini ? 'Belum ada catatan bulan ini' : 'Tidak ada transaksi di ' + perNama(S.per)) + '</h3>' +
      '<p style="max-width:420px;margin:0 auto 18px">Kirim pesan seperti <b>"keluar 25rb makan siang"</b> ke bot WhatsApp, atau tambahkan langsung dari sini.</p>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn pri" data-act="tambah">' + ic('plus') + 'Tambah transaksi</button>' + (S.pub && S.pub.BOT_WA_62 ? '<a class="btn wa" target="_blank" rel="noopener" href="' + waLink('halo') + '">' + ic('message-circle') + 'Buka WhatsApp</a>' : '') + '</div></div>';
  }

  /* ============ TRANSAKSI ============ */
  function vTransaksi() {
    const kats = ((S.data && S.data.kategori) || []).filter((k) => k.aktif !== false);
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><p class="pg-sub" style="margin:0">Kelola seluruh catatan pemasukan dan pengeluaran dari WhatsApp maupun web.</p><button class="btn pri hide-m" data-act="tambah">' + ic('plus') + 'Tambah transaksi</button></div>' +
      '<div class="card" style="padding:18px"><div class="filters"><label class="in-icon grow">' + ic('search') + '<span class="sr">Cari</span><input class="input" id="fQ" placeholder="Cari transaksi…" value="' + h(S.f.q) + '" autocomplete="off"></label>' +
      '<select class="input" id="fKat" style="width:auto;min-width:170px" aria-label="Kategori"><option value="">Semua Kategori</option>' + kats.map((k) => '<option value="' + k.id + '"' + (S.f.kat === k.id ? ' selected' : '') + '>' + h(k.nama) + (k.tipe === 'masuk' ? ' (masuk)' : '') + '</option>').join('') + '</select>' +
      '<div class="seg" role="group" aria-label="Jenis">' + [['', 'Semua'], ['masuk', 'Pemasukan'], ['keluar', 'Pengeluaran']].map((x) => '<button data-act="fTipe" data-v="' + x[0] + '" class="' + (S.f.tipe === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<button class="btn ghost sm" data-act="fReset">' + ic('rotate-ccw', 'sm') + 'Reset</button></div></div>' +
      '<div id="txWrap">' + tabelTx() + '</div>';
  }
  function filterTx() {
    const q = S.f.q.trim().toLowerCase();
    return listBulan(S.per).filter((t) => (!S.f.tipe || t.tipe === S.f.tipe) && (!S.f.kat || t.kat === S.f.kat) &&
      (!q || (t.ket + ' ' + katOf(t.kat).nama + ' #' + t.no + ' ' + t.nominal).toLowerCase().indexOf(q.replace(/^#/, '#')) > -1))
      .sort((a, b) => (a.tgl > b.tgl ? -1 : a.tgl < b.tgl ? 1 : b.no - a.no));
  }
  function tabelTx() {
    const l = filterTx(), r = ringkas(l), per = 10, nh = Math.max(1, Math.ceil(l.length / per));
    if (S.f.hal > nh) S.f.hal = nh;
    const hal = l.slice((S.f.hal - 1) * per, S.f.hal * per);
    if (!listBulan(S.per).length) return kosongBulan();
    const sum = '<b>' + l.length + ' transaksi</b> · Masuk <b class="inc-t">' + rp(r.m) + '</b> · Keluar <b class="exp-t">' + rp(r.k) + '</b>';
    const rows = hal.map((t) => { const k = katOf(t.kat); return '<tr class="' + (t.pending ? 'pending' : '') + '"><td class="muted">#' + (t.no > 0 ? t.no : '…') + '</td><td>' + tglP(t.tgl) + '</td><td class="ket">' + h(t.ket) + '</td>' +
      '<td><span class="pill"><i class="dot" style="background:' + k.warna + '"></i>' + h(k.nama) + '</span></td><td><span class="pill ' + (t.tipe === 'masuk' ? 'inc' : 'exp') + '">' + (t.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran') + '</span></td>' +
      '<td class="n ' + (t.tipe === 'masuk' ? 'inc-t' : 'exp-t') + '">' + rpS(t) + '</td><td>' + sumber(t) + '</td><td style="text-align:right">' + (t.no > 0 ? '<button class="icon-btn" data-act="edit" data-no="' + t.no + '" aria-label="Ubah #' + t.no + '">' + ic('pencil') + '</button><button class="icon-btn del" data-act="hapus" data-no="' + t.no + '" aria-label="Hapus #' + t.no + '">' + ic('trash') + '</button>' : '') + '</td></tr>'; }).join('');
    const pager = nh > 1 ? '<div class="pager"><button data-act="hal" data-v="' + (S.f.hal - 1) + '"' + (S.f.hal <= 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + ic('chevron-left') + '</button>' +
      Array.from({ length: nh }, (_, i) => i + 1).filter((i) => i === 1 || i === nh || Math.abs(i - S.f.hal) <= 1).map((i, j, arr) => (j && i - arr[j - 1] > 1 ? '<span class="muted">…</span>' : '') + '<button data-act="hal" data-v="' + i + '" class="' + (i === S.f.hal ? 'on' : '') + '">' + i + '</button>').join('') +
      '<button data-act="hal" data-v="' + (S.f.hal + 1) + '"' + (S.f.hal >= nh ? ' disabled' : '') + ' aria-label="Berikutnya">' + ic('chevron-right') + '</button></div>' : '';
    const cards = '<div class="tx-cards"><div class="sumbar">' + sum + '</div>' + (l.length ? l.slice(0, S.f.hal * per).map((t) => { const k = katOf(t.kat); return '<div class="tx-card' + (t.pending ? ' pending' : '') + '" data-act="' + (t.no > 0 ? 'edit' : '') + '" data-no="' + t.no + '"><span class="ic-circle" style="background:' + k.warna + '1A;color:' + k.warna + '">' + ic(k.ikon) + '</span><div style="min-width:0"><div class="nm"><span>' + h(t.ket) + '</span>' + sumber(t) + '</div><div class="meta">' + h(k.nama) + ' · ' + tglP(t.tgl) + '</div></div><div class="amt ' + (t.tipe === 'masuk' ? 'inc-t' : 'exp-t') + '">' + rpS(t) + '</div></div>'; }).join('') + (l.length > S.f.hal * per ? '<button class="btn block" data-act="hal" data-v="' + (S.f.hal + 1) + '">Muat lebih banyak</button>' : '') : '<div class="empty">Tidak ada transaksi yang cocok.</div>') + '</div>';
    return '<div class="card resp" style="padding:24px"><div class="tbl-wrap resp"><table class="tbl"><thead><tr><th>No</th><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Jenis</th><th style="text-align:right">Nominal</th><th>Sumber</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="8" class="empty">Tidak ada transaksi yang cocok.</td></tr>') + '</tbody></table></div><div class="tbl-foot resp"><span>' + sum + '</span>' + pager + '</div>' + cards + '</div>';
  }

  /* ============ LAPORAN ============ */
  function teksRekap(per, R) {
    const g = ['📊 Rekap Keuangan ' + perNama(per), '', 'Halo! Ini ringkasan dompetmu bulan ini:', '', '🟢 Masuk: ' + rp(R.r.m) + (R.lalu.masuk ? ' (' + (R.r.m >= R.lalu.masuk ? '+' : '') + Math.round(((R.r.m - R.lalu.masuk) / R.lalu.masuk) * 100) + '%)' : ''),
      '🔴 Keluar: ' + rp(R.r.k) + (R.lalu.keluar ? ' (' + (R.r.k >= R.lalu.keluar ? '+' : '') + Math.round(((R.r.k - R.lalu.keluar) / R.lalu.keluar) * 100) + '%)' : ''), '💰 Selisih: ' + rp(R.r.s)];
    if (R.kats.length) { g.push('', 'Top 3 Pengeluaran:'); R.kats.slice(0, 3).forEach((k, i) => g.push((i + 1) + '. ' + k.k.nama + ' (' + pct(k.v, R.r.k) + '%)')); }
    return g.join('\n');
  }
  function vLaporan() {
    const R = hitungRekap(S.per), { r } = R;
    if (!R.l.length) return kosongBulan();
    const vs = (now, l, balik) => { if (!l) return ''; const p = Math.round(((now - l) / l) * 100), baik = balik ? p <= 0 : p >= 0; return '<span class="pill ' + (baik ? 'inc' : 'exp') + '">' + ic(p >= 0 ? 'arrow-up' : 'arrow-down', 'sm') + (p >= 0 ? '+' : '') + p + '%</span>'; };
    const blnLalu = BLN[+geserPer(S.per, -1).slice(5) - 1];
    const head = '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><p class="pg-sub" style="margin:0">Ringkasan arus kas & rincian kategori pengeluaran ' + perNama(S.per) + '</p>' +
      '<div style="position:relative" class="no-print"><button class="btn" data-act="eksporMenu">' + ic('download') + 'Ekspor' + ic('chevron-down', 'sm') + '</button></div></div>';
    const tot = '<div class="card tot3"><div><div style="display:flex;justify-content:space-between;align-items:center">Total Masuk ' + vs(r.m, R.lalu.masuk) + '</div><div class="v">' + rp(r.m) + '</div><div class="muted">Dibandingkan bulan lalu (' + rp(R.lalu.masuk) + ')</div></div>' +
      '<div><div style="display:flex;justify-content:space-between;align-items:center">Total Keluar ' + vs(r.k, R.lalu.keluar, true) + '</div><div class="v">' + rp(r.k) + '</div><div class="muted">Dibandingkan bulan lalu (' + rp(R.lalu.keluar) + ')</div></div>' +
      '<div><div style="display:flex;justify-content:space-between;align-items:center">Selisih (' + (r.s >= 0 ? 'Surplus' : 'Defisit') + ') <span class="pill teal">' + ic('trending-up', 'sm') + pctStr(Math.max(0, r.s), r.m) + '% ditabung</span></div><div class="v" style="color:' + (r.s >= 0 ? 'var(--primary-d)' : 'var(--exp)') + '">' + rp(r.s) + '</div><div class="muted">Arus kas bersih ' + (r.s >= 0 ? 'positif' : 'negatif') + ' bulan ini</div></div></div>';
    const maxV = Math.max(1, ...R.kats.map((x) => x.v));
    const bars = '<div class="card"><div class="card-h"><div><h3>Pengeluaran per Kategori</h3><p>Diurutkan dari pengeluaran terbesar bulan ' + perNama(S.per) + '</p></div><span class="pill">' + R.kats.length + ' Kategori</span></div><div class="cat-bars">' +
      R.kats.map((x) => { const d = x.lalu ? Math.round(((x.v - x.lalu) / x.lalu) * 100) : null; return '<div class="cat-bar"><div class="row1"><i class="dot" style="background:' + x.k.warna + ';width:10px;height:10px"></i><b>' + h(x.k.nama) + '</b>' + (d === null ? '<span class="pill teal">baru</span>' : '<span class="pill ' + (d > 0 ? 'exp' : 'inc') + '">' + (d > 0 ? '+' : '') + d + '% vs ' + blnLalu + '</span>') + '<span class="amt">' + rp(x.v) + '</span><span class="pc">' + pct(x.v, r.k) + '%</span></div><div class="bar"><i style="width:' + Math.max(2, (x.v / maxV) * 100) + '%;background:' + x.k.warna + '"></i></div></div>'; }).join('') + '</div></div>';
    const top3 = R.kats.slice(0, 3), top3v = top3.reduce((a, b) => a + b.v, 0);
    const ins = '<div class="ins3"><div class="card ins"><div class="k">' + ic('pie-chart', 'sm') + '3 kategori terbesar</div><div class="v">' + pct(top3v, r.k) + '% total keluar</div><div class="muted">' + top3.map((x) => h(x.k.nama.split(' ')[0])).join(', ') + '</div></div>' +
      '<div class="card ins"><div class="k">' + ic('calendar', 'sm') + 'Rata-rata harian</div><div class="v">' + rp(R.rata) + '</div><div class="muted">Berdasarkan ' + R.jalan + ' hari</div></div>' +
      '<div class="card ins"><div class="k">' + ic('flame', 'sm') + 'Hari pengeluaran tertinggi</div><div class="v">' + (R.top ? tglS(R.top.d) + ' · ' + rp(R.top.v) : '–') + '</div><div class="muted">' + (R.top ? dominan(R.top.d) : '') + '</div></div></div>';
    let riw = '<div class="card"><div class="card-h"><h3>Riwayat rekap</h3><span class="muted">Arsip otomatis via WhatsApp</span></div><div id="riwayat">';
    if (S.riwayat === null) { riw += '<div class="skel" style="height:56px"></div>'; muatRiwayat(); }
    else riw += S.riwayat.length ? S.riwayat.map((x) => '<div class="rkp"><span class="ic-circle" style="background:#EEF2FF;color:#4338CA">' + ic('file-text') + '</span><div style="flex:1;min-width:0"><b style="font-weight:600">' + perNama(x.periode) + '</b><div class="muted">' + (x.dikirim ? 'Dikirim ' + tglP(x.dikirim.slice(0, 10)) + ' · ' : '') + 'Selisih ' + rp(x.masuk - x.keluar) + '</div></div><span class="pill teal">' + (x.dikirim ? 'Terkirim' : 'Tersimpan') + '</span><button class="btn ghost sm" data-act="keBulan" data-v="' + x.periode + '">Lihat</button></div>').join('') : '<p class="muted" style="margin:0">Rekap pertama dibuat otomatis setiap tanggal 1.</p>';
    riw += '</div></div>';
    const waP = '<div class="card"><div class="card-h"><h3>Pratinjau pesan WhatsApp</h3>' + ic('message-text') + '</div><div class="wa-prev"><div class="h"><span class="av">GD</span><span><b>Gas Dompetku Bot</b><small>online</small></span></div><div class="w"><div class="bub">' + h(teksRekap(S.per, R)) + '<time>09:00</time></div></div></div><p class="hint" style="margin:12px 0 0">Ketik <b>laporan</b> di WhatsApp kapan saja untuk menerima rekap ini.</p></div>';
    return head + tot + '<div class="lap-grid"><div style="display:grid;gap:24px;min-width:0">' + bars + ins + riw + '</div><div style="display:grid;gap:24px;min-width:0">' + waP + '</div></div>';
  }
  function dominan(tgl) {
    const pk = {}; listBulan(S.per).filter((t) => t.tgl === tgl && t.tipe === 'keluar').forEach((t) => { pk[t.kat] = (pk[t.kat] || 0) + t.nominal; });
    const top = Object.keys(pk).sort((a, b) => pk[b] - pk[a]).slice(0, 2).map((id) => katOf(id).nama.toLowerCase());
    return top.length ? 'Dominan ' + top.join(' & ') : '';
  }
  function muatRiwayat() {
    if (muatRiwayat.jalan) return; muatRiwayat.jalan = true;
    Api.call('laporan.riwayat', {}).then((r) => { S.riwayat = r.data; gambarUlang(); }).catch(() => { S.riwayat = []; }).finally(() => { muatRiwayat.jalan = false; });
  }
  function ekspor(jenis) {
    const per = S.per, l = listBulan(per).slice().sort((a, b) => (a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : a.no - b.no));
    const nama = 'gas-dompetku-' + per;
    if (jenis === 'csv') {
      const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
      const rows = [['No', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal', 'Sumber']].concat(l.map((t) => [t.no, t.tgl, t.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran', katOf(t.kat).nama, t.ket, t.nominal, t.src === 'web' ? 'Web' : 'WhatsApp']));
      unduh(nama + '.csv', '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    } else if (jenis === 'xls') {
      const R = hitungRekap(per), x = (s) => h(s);
      const cell = (v, t) => '<Cell' + (t ? ' ss:StyleID="' + t + '"' : '') + '><Data ss:Type="' + (typeof v === 'number' ? 'Number' : 'String') + '">' + x(v) + '</Data></Cell>';
      const ws = (n, rows) => '<Worksheet ss:Name="' + n + '"><Table>' + rows.map((r) => '<Row>' + r.join('') + '</Row>').join('') + '</Table></Worksheet>';
      const ring = [[cell('Rekap ' + perNama(per), 'b')], [cell('Total Masuk'), cell(R.r.m, 'rp')], [cell('Total Keluar'), cell(R.r.k, 'rp')], [cell('Selisih'), cell(R.r.s, 'rp')], [cell('Rata-rata harian'), cell(R.rata, 'rp')], [], [cell('Kategori', 'b'), cell('Nominal', 'b'), cell('Persen', 'b')]].concat(R.kats.map((k) => [cell(k.k.nama), cell(k.v, 'rp'), cell(pct(k.v, R.r.k) / 100, 'pc')]));
      const trx = [['No', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal', 'Sumber'].map((v) => cell(v, 'b'))].concat(l.map((t) => [cell(t.no), cell(t.tgl), cell(t.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran'), cell(katOf(t.kat).nama), cell(t.ket), cell(t.tipe === 'masuk' ? t.nominal : -t.nominal, 'rp'), cell(t.src === 'web' ? 'Web' : 'WhatsApp')]));
      const xml = '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="b"><Font ss:Bold="1"/></Style><Style ss:ID="rp"><NumberFormat ss:Format="&quot;Rp&quot;#,##0"/></Style><Style ss:ID="pc"><NumberFormat ss:Format="0%"/></Style></Styles>' + ws('Ringkasan', ring) + ws('Transaksi', trx) + '</Workbook>';
      unduh(nama + '.xls', xml, 'application/vnd.ms-excel');
    } else {
      if (route().name !== 'laporan') location.hash = '#/laporan';
      setTimeout(() => window.print(), 150);
    }
  }

  /* ============ KATEGORI ============ */
  function vKategori() {
    const tab = S.ui.katTab, l = listBulan(S.per), n = {};
    l.forEach((t) => { n[t.kat] = (n[t.kat] || 0) + 1; });
    const kats = S.data.kategori.filter((k) => k.tipe === tab && k.aktif !== false);
    const cards = kats.map((k) => '<div class="card kat-card"><div class="top"><span class="ic-circle" style="width:56px;height:56px;background:' + k.warna + '1F;color:' + k.warna + '">' + ic(k.ikon, 'lg') + '</span><span class="pill ' + (k.kustom ? 'amb' : '') + '">' + (k.kustom ? 'Kustom' : 'Bawaan') + '</span></div><div><h4>' + h(k.nama) + '</h4><div class="muted" style="margin-top:4px;font-size:15px">' + (n[k.id] || 0) + ' transaksi ' + (S.per === today().slice(0, 7) ? 'bulan ini' : perPendek(S.per)) + '</div></div>' +
      (k.kustom ? '<div class="acts"><button class="icon-btn" data-act="katEdit" data-id="' + k.id + '" aria-label="Ubah kategori">' + ic('pencil', 'sm') + '</button><button class="icon-btn del" data-act="katHapus" data-id="' + k.id + '" aria-label="Arsipkan kategori">' + ic('trash', 'sm') + '</button></div>' : '') + '</div>').join('');
    const ar = S.data.aturan || [];
    const tabel = '<div class="card" style="padding:0;overflow:hidden"><div style="overflow-x:auto"><table class="tbl"><thead><tr><th style="text-transform:none;letter-spacing:0;font-size:14px">Kata kunci</th><th style="text-transform:none;letter-spacing:0;font-size:14px">Kategori tujuan</th><th style="text-align:right;text-transform:none;letter-spacing:0;font-size:14px">Aksi</th></tr></thead><tbody>' +
      (ar.length ? ar.map((a) => { const k = katOf(a.kat); return '<tr><td style="font-weight:500">"' + h(a.kunci) + '"</td><td><span class="pill"><i class="dot" style="background:' + k.warna + '"></i>' + h(k.nama) + '</span></td><td style="text-align:right"><button class="icon-btn" data-act="atEdit" data-id="' + a.id + '" aria-label="Ubah">' + ic('pencil') + '</button><button class="icon-btn del" data-act="atHapus" data-id="' + a.id + '" aria-label="Hapus">' + ic('trash') + '</button></td></tr>'; }).join('') : '<tr><td colspan="3" class="muted" style="white-space:normal">Belum ada aturan personal. Aturan otomatis dibuat saat kamu mengoreksi kategori, misalnya “ubah #12 kategori hiburan”.</td></tr>') +
      '</tbody></table></div><div style="padding:16px 18px;border-top:1px solid var(--line)"><button class="btn ghost" data-act="atTambah" style="color:var(--primary-d)">' + ic('plus-circle') + 'Tambah kata kunci</button></div></div>';
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><p class="pg-sub" style="margin:0">Kelola kategori pengeluaran, pemasukan, dan aturan kata kunci otomatis dari WhatsApp.</p><button class="btn pri" data-act="katBaru">' + ic('plus') + 'Kategori baru</button></div>' +
      '<div class="tabs-line"><button data-act="katTab" data-v="keluar" class="' + (tab === 'keluar' ? 'on' : '') + '">Pengeluaran</button><button data-act="katTab" data-v="masuk" class="' + (tab === 'masuk' ? 'on' : '') + '">Pemasukan</button></div>' +
      '<div class="kat-grid">' + cards + '</div><div><h2 style="font-size:24px">Kata kunci pintar</h2><p class="muted" style="margin:6px 0 16px;font-size:15px">Aturan otomatis yang dipelajari dari koreksi catatan WhatsApp kamu.</p>' + tabel + '</div>';
  }
  const IKON_PILIHAN = ['tag', 'coffee', 'utensils', 'car', 'shopping-bag', 'zap', 'home', 'heart-pulse', 'graduation-cap', 'clapperboard', 'gift', 'banknote', 'store', 'credit-card', 'smartphone', 'users', 'sparkles', 'piggy-bank'];
  const WARNA = ['#F97316', '#F59E0B', '#16A34A', '#14B8A6', '#0EA5E9', '#6366F1', '#8B5CF6', '#EC4899', '#E11D48', '#64748B'];
  function dlgKategori(k) {
    let ikon = (k && k.ikon) || 'tag', warna = (k && k.warna) || '#F59E0B', tipe = (k && k.tipe) || S.ui.katTab;
    const d = dialog(k ? 'Ubah kategori' : 'Kategori baru', '<form class="dlg-b" id="fKatF"><label class="field"><span>Nama kategori</span><input class="input" id="kNama" maxlength="40" required value="' + h(k ? k.nama : '') + '" placeholder="mis. Kopi & Nongkrong" autofocus></label>' +
      (k ? '' : '<div class="field"><span class="lbl">Jenis</span><div class="tipe-tog"><button type="button" data-t="keluar" class="k ' + (tipe === 'keluar' ? 'on' : '') + '">Pengeluaran</button><button type="button" data-t="masuk" class="m ' + (tipe === 'masuk' ? 'on' : '') + '">Pemasukan</button></div></div>') +
      '<div class="field"><span class="lbl">Ikon</span><div class="kat-pick" id="kIk">' + IKON_PILIHAN.map((i) => '<button type="button" data-i="' + i + '" class="' + (i === ikon ? 'on' : '') + '" aria-label="' + i + '">' + ic(i, 'sm') + '</button>').join('') + '</div></div>' +
      '<div class="field"><span class="lbl">Warna</span><div class="kat-pick" id="kWr">' + WARNA.map((w) => '<button type="button" data-w="' + w + '" class="' + (w === warna ? 'on' : '') + '" aria-label="Warna ' + w + '"><i class="dot" style="background:' + w + ';width:16px;height:16px"></i></button>').join('') + '</div></div>' +
      '</form><div class="dlg-f"><button class="btn" data-x2>Batal</button><button class="btn pri" form="fKatF" type="submit">Simpan</button></div>');
    $$('[data-t]', d).forEach((b) => (b.onclick = () => { tipe = b.dataset.t; $$('[data-t]', d).forEach((x) => x.classList.toggle('on', x === b)); }));
    $$('[data-i]', d).forEach((b) => (b.onclick = () => { ikon = b.dataset.i; $$('[data-i]', d).forEach((x) => x.classList.toggle('on', x === b)); }));
    $$('[data-w]', d).forEach((b) => (b.onclick = () => { warna = b.dataset.w; $$('[data-w]', d).forEach((x) => x.classList.toggle('on', x === b)); }));
    $('[data-x2]', d).onclick = () => d.tutup();
    $('#fKatF', d).onsubmit = async (e) => {
      e.preventDefault();
      const nama = $('#kNama', d).value.trim(); if (!nama) return;
      const btn = $('button[type=submit]', d); btn.disabled = true;
      try { const r = await Api.call('kategori.simpan', { id: k && k.id, nama, tipe, ikon, warna }); S.data.kategori = r.data.kategori; persist(); d.tutup(); gambarUlang(); toast(r.message); }
      catch (er) { toast(er.message, { err: true }); btn.disabled = false; }
    };
  }
  function dlgAturan(a) {
    const kats = S.data.kategori.filter((k) => k.aktif !== false);
    const d = dialog(a ? 'Ubah kata kunci' : 'Tambah kata kunci', '<form class="dlg-b" id="fAt"><label class="field"><span>Kata kunci</span><input class="input" id="aK" maxlength="40" required value="' + h(a ? a.kunci : '') + '" placeholder="mis. indomaret" autofocus><span class="hint">Pesan yang mengandung kata ini otomatis masuk ke kategori pilihan.</span></label>' +
      '<label class="field"><span>Kategori tujuan</span><select class="input" id="aKat">' + kats.map((k) => '<option value="' + k.id + '"' + (a && a.kat === k.id ? ' selected' : '') + '>' + h(k.nama) + (k.tipe === 'masuk' ? ' (pemasukan)' : '') + '</option>').join('') + '</select></label></form>' +
      '<div class="dlg-f"><button class="btn" data-x2>Batal</button><button class="btn pri" form="fAt" type="submit">Simpan</button></div>');
    $('[data-x2]', d).onclick = () => d.tutup();
    $('#fAt', d).onsubmit = async (e) => {
      e.preventDefault();
      try { const r = await Api.call('aturan.simpan', { id: a && a.id, kunci: $('#aK', d).value, kat: $('#aKat', d).value }); S.data.aturan = r.data.aturan; persist(); d.tutup(); gambarUlang(); toast(r.message); }
      catch (er) { toast(er.message, { err: true }); }
    };
  }

  /* ============ PENGATURAN ============ */
  function vPengaturan() {
    const me = S.data.me;
    if (!S.ui.set) S.ui.set = { nama: me.nama, zona: me.zona, saldoAwal: me.saldoAwal, pengingat: me.pengingat, jamPengingat: me.jamPengingat, mingguan: me.mingguan, bulanan: me.bulanan };
    const f = S.ui.set, dirty = JSON.stringify(f) !== JSON.stringify({ nama: me.nama, zona: me.zona, saldoAwal: me.saldoAwal, pengingat: me.pengingat, jamPengingat: me.jamPengingat, mingguan: me.mingguan, bulanan: me.bulanan });
    const sw = (k) => '<label class="switch"><input type="checkbox" data-set="' + k + '"' + (f[k] ? ' checked' : '') + '><i></i><span class="sr">' + k + '</span></label>';
    return '<div class="set-grid"><nav class="card set-nav" aria-label="Bagian pengaturan"><a href="#s-profil" data-scroll class="on">' + ic('user') + 'Profil</a><a href="#s-pengingat" data-scroll>' + ic('bell') + 'Pengingat</a><a href="#s-data" data-scroll>' + ic('shield') + 'Data & privasi</a><a href="#s-bahaya" data-scroll class="red">' + ic('alert-triangle') + 'Zona bahaya</a></nav>' +
      '<div style="display:grid;gap:24px;min-width:0">' +
      '<section class="card set-sec" id="s-profil"><div class="card-h"><div><h3>Profil</h3><p>Atur informasi akun dan preferensi dasar dompetmu.</p></div></div><div class="form-2">' +
      '<label class="field"><span>Nama panggilan</span><input class="input" data-set="nama" id="sNama" maxlength="40" value="' + h(f.nama) + '"></label>' +
      '<label class="field"><span>Nomor WhatsApp</span><div class="in-icon" style="position:relative"><input class="input" readonly value="' + h(me.wa || '') + '" style="padding-left:14px">' + '</div><span class="hint">Terhubung otomatis dengan bot WhatsApp Gas Dompetku.</span></label>' +
      '<label class="field"><span>Zona waktu</span><select class="input" data-set="zona">' + [['Asia/Jakarta', 'WIB (UTC+7)'], ['Asia/Makassar', 'WITA (UTC+8)'], ['Asia/Jayapura', 'WIT (UTC+9)']].map((z) => '<option value="' + z[0] + '"' + (f.zona === z[0] ? ' selected' : '') + '>' + z[1] + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Saldo awal</span><input class="input num" data-set="saldoAwal" id="sSaldo" inputmode="numeric" value="' + h(rp(f.saldoAwal)) + '"><span class="hint">Saldo dompet saat ini: <b>' + rp((S.data.saldoAkhir || 0) + (f.saldoAwal - me.saldoAwal)) + '</b></span></label></div></section>' +
      '<section class="card set-sec" id="s-pengingat"><div class="card-h"><div><h3>Pengingat</h3><p>Atur notifikasi WhatsApp agar catatan keuanganmu selalu rapi.</p></div></div>' +
      '<div class="set-row"><div class="tx-in"><b>Pengingat harian</b><span class="muted">Dikirim hanya jika hari itu belum ada catatan.</span></div><select class="input" data-set="jamPengingat" style="width:110px" aria-label="Jam pengingat">' + Array.from({ length: 24 }, (_, j) => '<option value="' + j + '"' + (String(f.jamPengingat) === String(j) ? ' selected' : '') + '>' + pad(j) + '.00</option>').join('') + '</select>' + sw('pengingat') + '</div>' +
      '<div class="set-row"><div class="tx-in"><b>Ringkasan mingguan (Senin pagi)</b><span class="muted">Total pengeluaran dan kategori terbesar minggu lalu.</span></div>' + sw('mingguan') + '</div>' +
      '<div class="set-row"><div class="tx-in"><b>Rekap bulanan otomatis (tanggal 1)</b><span class="muted">Ringkasan pemasukan, pengeluaran, dan sisa saldo setiap awal bulan.</span></div>' + sw('bulanan') + '</div></section>' +
      '<section class="card set-sec" id="s-data"><div class="card-h"><div><h3>Data & privasi</h3><p>Datamu milikmu: unduh, impor, atau keluarkan semua perangkat kapan saja.</p></div></div>' +
      '<div class="set-row"><div class="tx-in"><b>Unduh semua data</b><span class="muted">Seluruh riwayat transaksi dalam format CSV atau JSON.</span></div><button class="btn" data-act="unduhSemua" data-v="csv">' + ic('download') + 'CSV</button><button class="btn" data-act="unduhSemua" data-v="json">JSON</button></div>' +
      '<div class="set-row"><div class="tx-in"><b>Impor dari CSV</b><span class="muted">Kolom: tanggal, jenis, nominal, keterangan, kategori.</span></div><button class="btn" data-act="imporCsv">' + ic('upload') + 'Impor</button></div>' +
      '<div class="set-row"><div class="tx-in"><b>Keluar dari semua perangkat</b><span class="muted">Semua sesi dashboard berakhir. WhatsApp tetap aktif.</span></div><button class="btn" data-act="keluarSemua">' + ic('log-out') + 'Keluarkan</button></div>' +
      (S.installEvt ? '<div class="set-row"><div class="tx-in"><b>Pasang aplikasi</b><span class="muted">Buka dashboard seperti aplikasi dari layar utama.</span></div><button class="btn pri" data-act="pasang">' + ic('smartphone') + 'Pasang</button></div>' : '') +
      '<div class="set-row"><div class="tx-in"><b>Kebijakan privasi</b><span class="muted">Data tidak dijual dan tidak dipakai untuk iklan.</span></div><a class="btn ghost" href="#/privasi">Baca</a></div></section>' +
      '<section class="card set-sec danger-card" id="s-bahaya"><div class="card-h"><div><h3 style="color:var(--exp)">Zona bahaya</h3><p>Hapus akun beserta seluruh catatan secara permanen. Tindakan ini tidak bisa dibatalkan.</p></div><button class="btn danger" data-act="hapusAkun">' + ic('trash') + (Api.demo ? 'Reset data demo' : 'Hapus akun') + '</button></div></section>' +
      (dirty ? '<div class="savebar"><span class="muted">Pastikan perubahanmu sudah sesuai sebelum disimpan.</span><div style="display:flex;gap:8px"><button class="btn" data-act="setBatal">Batal</button><button class="btn pri" data-act="setSimpan">' + ic('check') + 'Simpan perubahan</button></div></div>' : '') +
      '</div></div>';
  }

  /* ============ DIALOG TRANSAKSI ============ */
  function dlgTrx(t) {
    const edit = !!t;
    let tipe = t ? t.tipe : 'keluar', kat = t ? t.kat : 'K01', mode = 'form';
    const tglMax = today();
    const katBtns = () => S.data.kategori.filter((k) => k.tipe === tipe && (k.aktif !== false || k.id === kat)).map((k) => '<button type="button" data-k="' + k.id + '" class="' + (k.id === kat ? 'on' : '') + '"><i class="dot" style="background:' + k.warna + '"></i>' + h(k.nama) + '</button>').join('');
    const isiForm = () => '<form class="dlg-b" id="fTrx" autocomplete="off"><div class="tipe-tog"><button type="button" data-tp="keluar" class="k ' + (tipe === 'keluar' ? 'on' : '') + '">' + ic('arrow-up', 'sm') + 'Pengeluaran</button><button type="button" data-tp="masuk" class="m ' + (tipe === 'masuk' ? 'on' : '') + '">' + ic('arrow-down', 'sm') + 'Pemasukan</button></div>' +
      '<label class="field"><span>Nominal</span><input class="input nom-in" id="tNom" inputmode="text" placeholder="Rp0  (boleh 25rb, 1,5jt)" value="' + (t ? rp(t.nominal) : '') + '" required autofocus><span class="err" id="tNomErr"></span></label>' +
      '<div class="field"><span class="lbl">Kategori</span><div class="kat-pick" id="tKat">' + katBtns() + '</div></div>' +
      '<label class="field"><span>Keterangan</span><input class="input" id="tKet" maxlength="120" placeholder="mis. Makan siang" value="' + h(t ? t.ket : '') + '"></label>' +
      '<label class="field"><span>Tanggal</span><input class="input" type="date" id="tTgl" max="' + tglMax + '" value="' + (t ? t.tgl : tglMax) + '" required></label></form>';
    const isiCepat = '<form class="dlg-b" id="fCepat"><label class="field"><span>Ketik seperti chat WhatsApp</span><textarea class="input" id="tTeks" rows="4" placeholder="keluar 25rb makan siang&#10;isi bensin 50 ribu kemarin&#10;+150rb jual headset" autofocus></textarea><span class="hint">Satu baris = satu transaksi. Kategori ditebak otomatis.</span></label></form>';
    const d = dialog(edit ? 'Ubah transaksi #' + t.no : 'Tambah transaksi', (edit ? '' : '<div class="tabs-mini"><button data-md="form" class="on">Formulir</button><button data-md="cepat">' + ic('sparkles', 'sm') + ' Ketik cepat</button></div>') +
      '<div id="tBody">' + isiForm() + '</div><div class="dlg-f">' + (edit ? '<button class="btn ghost" data-del style="color:var(--exp);margin-right:auto">' + ic('trash', 'sm') + 'Hapus</button>' : '') + '<button class="btn" data-x2>Batal</button><button class="btn pri" data-ok>' + ic('check', 'sm') + 'Simpan</button></div>');
    const ikat = () => {
      $$('[data-tp]', d).forEach((b) => (b.onclick = () => { tipe = b.dataset.tp; const km = katMap(); if (!km[kat] || km[kat].tipe !== tipe) kat = tipe === 'masuk' ? 'M01' : 'K01'; $$('[data-tp]', d).forEach((x) => x.classList.toggle('on', x === b)); $('#tKat', d).innerHTML = katBtns(); ikatKat(); }));
      ikatKat();
      const nom = $('#tNom', d);
      if (nom) nom.onblur = () => { const v = parseNom(nom.value); if (v > 0) nom.value = rp(v); };
      if (nom) nom.oninput = () => { $('#tNomErr', d).textContent = ''; };
      const f = $('form', d); if (f) f.onsubmit = (e) => { e.preventDefault(); simpan(); };
    };
    const ikatKat = () => $$('[data-k]', d).forEach((b) => (b.onclick = () => { kat = b.dataset.k; $$('[data-k]', d).forEach((x) => x.classList.toggle('on', x === b)); }));
    $$('[data-md]', d).forEach((b) => (b.onclick = () => { mode = b.dataset.md; $$('[data-md]', d).forEach((x) => x.classList.toggle('on', x === b)); $('#tBody', d).innerHTML = mode === 'form' ? isiForm() : isiCepat; ikat(); const f = $('#tBody input, #tBody textarea', d); if (f) f.focus(); }));
    $('[data-x2]', d).onclick = () => d.tutup();
    if (edit) $('[data-del]', d).onclick = () => { d.tutup(); aksiHapus(t.no); };
    $('[data-ok]', d).onclick = simpan;
    ikat();
    async function simpan() {
      if (mode === 'cepat') {
        const teks = $('#tTeks', d).value.trim(); if (!teks) return;
        const btn = $('[data-ok]', d); btn.disabled = true;
        try {
          const r = await Api.call('trx.teks', { teks });
          r.data.trx.forEach(pasangLokal); setelahTulis(r.data.ver); d.tutup(); gambarUlang(); toast(r.message);
        } catch (e) { toast(e.message, { err: true }); btn.disabled = false; }
        return;
      }
      const nominal = parseNom($('#tNom', d).value);
      if (!(nominal > 0)) { $('#tNomErr', d).textContent = 'Isi nominal, mis. 25000 atau 25rb.'; $('#tNom', d).focus(); return; }
      const data = { tipe, nominal, kat, ket: $('#tKet', d).value.trim() || katOf(kat).nama, tgl: $('#tTgl', d).value || today() };
      d.tutup();
      if (edit) {                                                          // optimistis: ubah dulu, kembalikan bila gagal
        const lama = Object.assign({}, t), baru = Object.assign({}, t, data, { pending: true });
        pasangLokal(baru); gambarUlang();
        try { const r = await Api.call('trx.ubah', Object.assign({ no: t.no }, data)); pasangLokal(Object.assign(r.data.trx)); setelahTulis(r.data.ver); toast(r.message); }
        catch (e) { pasangLokal(lama); toast(e.message, { err: true }); }
        gambarUlang();
      } else {
        const tmp = Object.assign({ no: -Date.now(), src: 'web', pending: true, at: new Date().toISOString() }, data);
        pasangLokal(tmp); if (tmp.tgl.slice(0, 7) !== S.per && S.bulan[tmp.tgl.slice(0, 7)]) S.per = tmp.tgl.slice(0, 7); gambarUlang();
        try { const r = await Api.call('trx.tambah', data); hapusLokal(tmp.no); pasangLokal(r.data.trx); setelahTulis(r.data.ver); toast(r.message); }
        catch (e) { hapusLokal(tmp.no); toast(e.message, { err: true }); }
        gambarUlang();
      }
    }
  }
  async function aksiHapus(no) {
    const t = cariLokal(no); if (!t) return;
    const ok = await konfirmasi('Hapus transaksi #' + no + '?', '<b>' + h(t.ket) + '</b> · ' + rpS(t) + ' · ' + tglP(t.tgl) + '<br>Saldo langsung diperbarui.', 'Hapus', true);
    if (!ok) return;
    hapusLokal(no); gambarUlang();
    try { const r = await Api.call('trx.hapus', { no }); setelahTulis(r.data.ver); toast(r.message); }
    catch (e) { pasangLokal(t); gambarUlang(); toast(e.message, { err: true }); }
  }
  function dlgImporCsv() {
    const d = dialog('Impor dari CSV', '<div class="dlg-b"><p class="muted" style="margin:0">Baris pertama berisi judul kolom: <code>tanggal,jenis,nominal,keterangan,kategori</code>. Tanggal <code>2026-12-17</code> atau <code>17/12/2026</code>.</p>' +
      '<input type="file" accept=".csv,text/csv" class="input" id="cFile" style="padding-top:10px"><div id="cHasil" class="hint"></div><button class="btn ghost sm" data-tpl style="justify-self:start">' + ic('download', 'sm') + 'Unduh templat</button></div>' +
      '<div class="dlg-f"><button class="btn" data-x2>Batal</button><button class="btn pri" data-ok disabled>Impor</button></div>');
    let csv = '';
    $('[data-x2]', d).onclick = () => d.tutup();
    $('[data-tpl]', d).onclick = () => unduh('templat-impor.csv', '\ufefftanggal,jenis,nominal,keterangan,kategori\r\n' + today() + ',keluar,25000,Makan siang,Makanan & Minuman\r\n' + today() + ',masuk,5000000,Gaji,Gaji\r\n', 'text/csv');
    $('#cFile', d).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      csv = await f.text();
      $('#cHasil', d).textContent = 'Memeriksa…';
      try { const r = await Api.call('data.imporCsv', { csv, dryRun: true }); $('#cHasil', d).innerHTML = '<b>' + r.data.valid + '</b> baris siap diimpor' + (r.data.nSalah ? ', <span class="err">' + r.data.nSalah + ' baris dilewati</span> (baris ' + r.data.salah.slice(0, 8).join(', ') + ')' : '') + '.'; $('[data-ok]', d).disabled = !r.data.valid; }
      catch (er) { $('#cHasil', d).innerHTML = '<span class="err">' + h(er.message) + '</span>'; }
    };
    $('[data-ok]', d).onclick = async () => {
      $('[data-ok]', d).disabled = true;
      try { const r = await Api.call('data.imporCsv', { csv, dryRun: false }, { timeout: 90000 }); d.tutup(); toast(r.message); S.bulan = {}; segarkan(true); }
      catch (er) { toast(er.message, { err: true }); $('[data-ok]', d).disabled = false; }
    };
  }

  /* ============ AKSI (delegasi klik) ============ */
  const ACT = {
    tambah: () => { if (!S.data) return; dlgTrx(null); },
    edit: (el) => { const t = cariLokal(Number(el.dataset.no)); if (t) dlgTrx(t); },
    hapus: (el) => aksiHapus(Number(el.dataset.no)),
    bulanPrev: () => gantiBulan(geserPer(S.per, -1)),
    bulanNext: () => gantiBulan(geserPer(S.per, 1)),
    keBulan: (el) => { gantiBulan(el.dataset.v); },
    chart: (el) => { S.ui.chart = el.dataset.v; gambarUlang(); },
    fTipe: (el) => { S.f.tipe = el.dataset.v; S.f.hal = 1; gambarUlang(); },
    fReset: () => { S.f = { q: '', kat: '', tipe: '', hal: 1 }; gambarUlang(); },
    hal: (el) => { S.f.hal = Math.max(1, Number(el.dataset.v)); swap($('#txWrap'), tabelTx()); },
    katTab: (el) => { S.ui.katTab = el.dataset.v; gambarUlang(); },
    katBaru: () => dlgKategori(null),
    katEdit: (el) => dlgKategori(S.data.kategori.find((k) => k.id === el.dataset.id)),
    katHapus: async (el) => {
      const k = S.data.kategori.find((x) => x.id === el.dataset.id);
      if (!(await konfirmasi('Arsipkan kategori?', 'Kategori <b>' + h(k.nama) + '</b> disembunyikan. Transaksi lama tetap tersimpan.', 'Arsipkan', true))) return;
      try { const r = await Api.call('kategori.hapus', { id: k.id }); S.data.kategori = r.data.kategori; persist(); gambarUlang(); toast(r.message); } catch (e) { toast(e.message, { err: true }); }
    },
    atTambah: () => dlgAturan(null),
    atEdit: (el) => dlgAturan(S.data.aturan.find((a) => a.id === el.dataset.id)),
    atHapus: async (el) => {
      const a = S.data.aturan.find((x) => x.id === el.dataset.id);
      if (!(await konfirmasi('Hapus kata kunci?', '"' + h(a.kunci) + '" tidak lagi dipetakan otomatis.', 'Hapus', true))) return;
      try { const r = await Api.call('aturan.hapus', { id: a.id }); S.data.aturan = r.data.aturan; persist(); gambarUlang(); toast(r.message); } catch (e) { toast(e.message, { err: true }); }
    },
    eksporMenu: (el) => {
      const ada = $('.menu-pop'); if (ada) { ada.remove(); return; }
      const m = document.createElement('div'); m.className = 'menu-pop';
      m.innerHTML = '<button data-x="csv">' + ic('file-text', 'sm') + 'CSV</button><button data-x="xls">' + ic('sheet', 'sm') + 'Excel (.xls)</button><button data-x="pdf">' + ic('printer', 'sm') + 'PDF / Cetak</button>';
      el.parentNode.appendChild(m);
      m.onclick = (e) => { const b = e.target.closest('button'); if (b) { m.remove(); ekspor(b.dataset.x); } };
      setTimeout(() => document.addEventListener('click', function tutup(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', tutup); } }), 0);
    },
    lainnya: (el, e) => {
      e.preventDefault();
      const d = dialog('Menu lainnya', '<div class="dlg-b" style="gap:8px"><a class="btn block" href="#/kategori" style="justify-content:flex-start">' + ic('shapes') + 'Kategori</a><a class="btn block" href="#/pengaturan" style="justify-content:flex-start">' + ic('settings') + 'Pengaturan</a>' +
        (S.pub && S.pub.BOT_WA_62 ? '<a class="btn block" target="_blank" rel="noopener" href="' + waLink('bantuan') + '" style="justify-content:flex-start">' + ic('message-circle') + 'Buka bot WhatsApp</a>' : '') +
        '<button class="btn block" data-out style="justify-content:flex-start;color:var(--exp)">' + ic('log-out') + 'Keluar</button></div>');
      $$('a', d).forEach((a) => a.addEventListener('click', () => d.tutup()));
      $('[data-out]', d).onclick = () => { d.tutup(); keluar(); };
    },
    keluar: (el, e) => { e.preventDefault(); keluar(); },
    setBatal: () => { S.ui.set = null; gambarUlang(); },
    setSimpan: async () => {
      const f = S.ui.set, btn = $('[data-act="setSimpan"]'); if (btn) btn.disabled = true;
      try { const r = await Api.call('profil.simpan', { nama: f.nama, zona: f.zona, saldoAwal: f.saldoAwal, pengingat: f.pengingat, jamPengingat: Number(f.jamPengingat), mingguan: f.mingguan, bulanan: f.bulanan }); S.data.me = r.data.me; S.data.saldoAkhir = r.data.saldoAkhir; S.sesi.me = r.data.me; LS.set('gd_sesi', S.sesi); S.ui.set = null; persist(); gambarApp('pengaturan'); toast(r.message); }
      catch (e) { toast(e.message, { err: true }); if (btn) btn.disabled = false; }
    },
    unduhSemua: async (el) => {
      try {
        const r = await Api.call('data.unduh', {}), d = r.data;
        if (el.dataset.v === 'json') unduh('gas-dompetku-semua-data.json', JSON.stringify(d, null, 2), 'application/json');
        else { const km = {}; d.kategori.forEach((k) => { km[k.id] = k.nama; }); unduh('gas-dompetku-semua-transaksi.csv', '\ufeffNo,Tanggal,Jenis,Kategori,Keterangan,Nominal,Sumber\r\n' + d.transaksi.map((t) => [t.no, t.tgl, t.tipe, km[t.kat] || 'Lainnya', '"' + String(t.ket).replace(/"/g, '""') + '"', t.nominal, t.src].join(',')).join('\r\n'), 'text/csv;charset=utf-8'); }
      } catch (e) { toast(e.message, { err: true }); }
    },
    imporCsv: () => dlgImporCsv(),
    keluarSemua: async () => {
      if (!(await konfirmasi('Keluar dari semua perangkat?', 'Semua sesi dashboard (termasuk di perangkat ini) akan berakhir.', 'Keluarkan', true))) return;
      try { await Api.call('auth.keluarSemua', {}); keluar(true); toast('Semua perangkat sudah keluar.'); } catch (e) { toast(e.message, { err: true }); }
    },
    hapusAkun: () => {
      const d = dialog(Api.demo ? 'Reset data demo' : 'Hapus akun permanen', '<div class="dlg-b"><p style="margin:0;line-height:22px">Seluruh transaksi, kategori kustom, kata kunci, dan profilmu akan dihapus <b>permanen</b>. Ketik <b>HAPUS</b> untuk melanjutkan.</p><input class="input" id="hKonf" autocomplete="off" placeholder="HAPUS"></div><div class="dlg-f"><button class="btn" data-x2>Batal</button><button class="btn danger" data-ok disabled>Hapus permanen</button></div>');
      $('#hKonf', d).oninput = (e) => { $('[data-ok]', d).disabled = e.target.value.trim().toUpperCase() !== 'HAPUS'; };
      $('[data-x2]', d).onclick = () => d.tutup();
      $('[data-ok]', d).onclick = async () => { try { await Api.call('akun.hapus', { konfirmasi: 'HAPUS' }); d.tutup(); keluar(true); toast('Akun dan seluruh data sudah dihapus.'); } catch (e) { toast(e.message, { err: true }); } };
    },
    pasang: async () => { if (!S.installEvt) return; S.installEvt.prompt(); await S.installEvt.userChoice; S.installEvt = null; gambarUlang(); },
    demo: () => masukDemo()
  };
  function gantiBulan(per) {
    if (per > today().slice(0, 7)) return;
    S.per = per; S.f.hal = 1;
    gambarUlang();
    if (!S.bulan[per] || Date.now() - (S.bulan[per].at || 0) > 60000) muatBulan(per);
    const lalu = geserPer(per, -1); if (!S.bulan[lalu]) setTimeout(() => muatBulan(lalu, true), 300);
  }
  document.addEventListener('click', (e) => {
    const sc = e.target.closest('[data-scroll]');
    if (sc) { e.preventDefault(); const t = $(sc.getAttribute('href')); if (t) t.scrollIntoView({ behavior: 'smooth' }); $$('[data-scroll]').forEach((x) => x.classList.toggle('on', x === sc)); return; }
    const el = e.target.closest('[data-act]');
    if (!el || !el.dataset.act || !ACT[el.dataset.act]) return;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    ACT[el.dataset.act](el, e);
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'fQ') { S.f.q = t.value; S.f.hal = 1; swap($('#txWrap'), tabelTx()); return; }
    if (t.dataset && t.dataset.set && S.ui.set) {
      const k = t.dataset.set;
      if (t.type === 'checkbox') S.ui.set[k] = t.checked;
      else if (k === 'saldoAwal') { const v = parseNom(t.value.replace(/^Rp/i, '')); S.ui.set[k] = isNaN(v) ? 0 : v; }
      else S.ui.set[k] = t.value;
      if (t.type === 'checkbox' || t.tagName === 'SELECT') gambarUlang(); else jadwalUlang();
    }
  });
  let jt; function jadwalUlang() { clearTimeout(jt); jt = setTimeout(gambarUlang, 350); }
  document.addEventListener('change', (e) => {
    if (e.target.id === 'fKat') { S.f.kat = e.target.value; S.f.hal = 1; swap($('#txWrap'), tabelTx()); }
    if (e.target.id === 'sSaldo') e.target.value = rp(S.ui.set.saldoAwal);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || '')) && APP_PAGES[route().name] && !$('.ovl')) { e.preventDefault(); ACT.tambah(); }
  });
  const VIEWS = { ringkasan: vRingkasan, transaksi: vTransaksi, laporan: vLaporan, kategori: vKategori, pengaturan: vPengaturan };

  /* ============ LANDING ============ */
  function vLanding() {
    const masuk = S.sesi ? '#/ringkasan' : '#/masuk';
    const wa = waLink('halo'), waAttr = S.pub && S.pub.BOT_WA_62 ? ' target="_blank" rel="noopener"' : '';
    const feats = [['zap', 'Catat 1 pesan', 'Tidak perlu isi form panjang. Kirim satu pesan singkat, transaksi langsung tersimpan.'], ['tag', 'Kategori otomatis', 'Makanan, transportasi, tagihan, hingga belanja langsung dikelompokkan secara otomatis.'], ['pencil', 'Ubah & hapus mudah', 'Salah ketik nominal? Cukup balas “ubah #12 30rb” atau edit langsung lewat dashboard.'], ['file-text', 'Rekap bulanan', 'Ringkasan total pemasukan, pengeluaran, dan pos terbesar dikirim setiap tanggal 1.'], ['layout-dashboard', 'Dashboard web', 'Pantau grafik tren pengeluaran dan riwayat transaksi lengkap kapan saja dari browser.'], ['bell', 'Pengingat', 'Pengingat harian ringan agar kamu tidak lupa mencatat pengeluaran kecil sehari-hari.']];
    const faq = [['Apakah harus install aplikasi tambahan?', 'Tidak perlu. Semua pencatatan dilakukan langsung lewat WhatsApp yang sudah ada di ponselmu. Dashboard web bisa dibuka lewat browser kapan saja, dan bisa dipasang ke layar utama seperti aplikasi.'], ['Apakah format pesannya harus kaku?', 'Tidak. Tulis seperti chat biasa: “keluar 25rb makan siang”, “-18k kopi”, “masuk 5jt gaji”, atau “isi bensin 50 ribu kemarin”. Bot paham rb, k, jt, dan kata seperti kemarin.'], ['Bagaimana cara menghapus atau mengubah catatan yang salah?', 'Ketik “hapus” untuk menghapus catatan terakhir, “hapus #12” untuk nomor tertentu, atau “ubah #12 30rb” untuk mengganti nominal. Bisa juga lewat dashboard.'], ['Apakah data keuangan saya aman dan privat?', 'Data tersimpan terenkripsi di server, tidak dijual, dan tidak dipakai untuk iklan. Kamu bisa mengunduh atau menghapus seluruh data kapan saja dengan perintah “hapus akun”.']];
    app.innerHTML = '<div class="ld"><header class="ld-nav"><div class="ld-in"><a class="ld-logo" href="#/"><span>' + ic('wallet', 'sm') + '</span>Gas Dompetku</a><nav class="ld-links"><a href="#cara" data-scroll>Cara Kerja</a><a href="#contoh" data-scroll>Contoh Pesan</a><a href="#fitur" data-scroll>Fitur</a><a href="#faq" data-scroll>FAQ</a></nav>' +
      '<a class="btn ghost hide-m" href="' + masuk + '">' + (S.sesi ? 'Buka Dashboard' : 'Masuk Dashboard') + '</a><a class="btn wa" data-wa href="' + wa + '"' + waAttr + '>' + ic('message-circle', 'sm') + 'Mulai di WhatsApp</a></div></header>' +
      '<section class="hero"><div class="ld-in"><div><span class="pill teal">' + ic('sparkles', 'sm') + 'Catat keuangan semudah kirim chat</span><h1>Catat duit sambil chat.</h1><p class="lead">Kirim pesan singkat ke WhatsApp, rekap bulanan jadi otomatis. Tanpa aplikasi tambahan.</p>' +
      '<div class="ctas"><a class="btn wa lg" data-wa href="' + wa + '"' + waAttr + '>' + ic('message-circle') + 'Mulai di WhatsApp</a><a class="btn ghost lg" href="#contoh" data-scroll>Lihat contoh pesan ' + ic('arrow-down', 'sm') + '</a></div>' +
      '<p class="muted" style="margin-top:18px">Sudah pakai? <a href="' + masuk + '"><b>Masuk dashboard</b></a>' + (!S.sesi ? ' · <a href="#" data-act="demo">Coba demo tanpa daftar</a>' : '') + '</p></div>' +
      '<div style="position:relative"><div class="phone"><div class="ph-h"><span class="avatar" style="width:36px;height:36px;font-size:12px;border:0;background:rgba(255,255,255,.18)">GD</span><span><b style="font:600 15px var(--f-head)">Gas Dompetku</b><br><small style="opacity:.8">online · siap catat</small></span></div>' +
      '<div class="ph-b"><span class="pill" style="justify-self:center;background:#fff">Hari ini</span><div class="bub out" style="max-width:80%">keluar 25rb makan siang<time>12:14 ✓✓</time></div><div class="bub" style="max-width:85%">✅ <b>Tercatat #2</b>\nPengeluaran Rp25.000 · Makanan & Minuman · 17 Des\nSaldo bulan ini: <b>Rp4.975.000</b><time>12:14</time></div><div class="bub out" style="max-width:70%">saldo<time>12:15 ✓✓</time></div><div class="bub" style="max-width:85%">💰 <b>Saldo Desember 2026</b>\nPemasukan    Rp5.000.000\nPengeluaran  Rp25.000\nSisa bulan ini <b>Rp4.975.000</b><time>12:15</time></div></div>' +
      '<div class="ph-f"><span>Ketik transaksi…</span><i>' + ic('send', 'sm') + '</i></div></div>' +
      '<span class="float-chip" style="left:-8px;top:70px"><i class="dot" style="background:var(--inc)"></i>+Rp5.000.000 Gaji</span><span class="float-chip" style="right:-10px;bottom:120px"><i class="dot" style="background:var(--exp)"></i>-Rp25.000 Makan siang</span></div></div></section>' +
      '<section class="ld-sec" id="cara"><div class="ld-in"><h2>Cara Kerja</h2><p class="sub">Tiga langkah singkat untuk merapikan catatan keuangan harianmu tanpa ribet.</p><div class="g3">' +
      [['message-square', '1. Kirim pesan', 'Chat seperti biasa ke WhatsApp Gas Dompetku. Cukup tulis nominal dan keterangannya dalam satu kalimat singkat.'], ['sparkles', '2. Tercatat otomatis', 'Sistem langsung mengenali pemasukan atau pengeluaran, nominal, tanggal, serta kategorinya dalam hitungan detik.'], ['pie-chart', '3. Terima rekap bulanan', 'Lihat ringkasan arus kas langsung di WhatsApp atau buka dashboard web untuk grafik pengeluaran yang lebih lengkap.']].map((x) => '<div class="card feat"><div class="ic">' + ic(x[0]) + '</div><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>').join('') + '</div></div></section>' +
      '<section class="ld-sec alt" id="contoh"><div class="ld-in"><h2>Contoh Pesan</h2><p class="sub">Bahasa santai sehari-hari langsung dipahami dan dicatat rapi.</p><div class="card" style="max-width:820px;margin:0 auto;padding:8px 24px">' +
      [['keluar 25rb makan siang', 'exp', 'Pengeluaran Rp25.000 · Makanan & Minuman'], ['masuk 5jt gaji', 'inc', 'Pemasukan Rp5.000.000 · Gaji'], ['isi bensin 50 ribu kemarin', 'exp', 'Pengeluaran Rp50.000 · Transportasi · kemarin'], ['+150rb jual headset', 'inc', 'Pemasukan Rp150.000 · Usaha/Penjualan'], ['bayar listrik 350.000', 'exp', 'Pengeluaran Rp350.000 · Tagihan & Utilitas']].map((x) => '<div class="ex-row"><code>' + x[0] + '</code>' + ic('arrow-right', 'sm') + '<span class="pill ' + x[1] + ' res"><i class="dot" style="background:var(--' + x[1] + ')"></i>' + x[2] + '</span></div>').join('') + '</div></div></section>' +
      '<section class="ld-sec" id="fitur"><div class="ld-in"><h2>Fitur Unggulan</h2><p class="sub">Semua yang kamu butuhkan untuk memantau keuangan pribadi tanpa terasa seperti tugas akuntansi.</p><div class="g3">' + feats.map((x) => '<div class="card feat"><div class="ic">' + ic(x[0]) + '</div><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>').join('') + '</div></div></section>' +
      '<div class="privacy-strip"><div class="ld-in">' + ic('shield-check', 'sm') + ' Datamu aman. Hapus semua datamu kapan saja dengan perintah <b>hapus akun</b>.</div></div>' +
      '<section class="ld-sec" id="faq"><div class="ld-in"><h2>Pertanyaan Umum</h2><p class="sub">Hal-hal yang sering ditanyakan sebelum mulai menggunakan Gas Dompetku.</p><div class="faq">' + faq.map((x, i) => '<details' + (i === 0 ? ' open' : '') + '><summary>' + x[0] + ic('chevron-down', 'sm') + '</summary><p>' + x[1] + '</p></details>').join('') + '</div></div></section>' +
      '<section class="cta-band"><div class="ld-in"><h2>Siap rapikan keuanganmu?</h2><p>Mulai catat pengeluaran dan pemasukanmu dalam hitungan detik langsung dari WhatsApp.</p><a class="btn amb lg" data-wa href="' + wa + '"' + waAttr + ' style="border-radius:999px">' + ic('message-circle') + 'Mulai Gratis di WhatsApp</a></div></section>' +
      '<footer class="ld-foot"><div class="ld-in"><b style="color:#fff;font-family:var(--f-head)">Gas Dompetku</b><span>· Catatan Keuangan WhatsApp</span><span style="margin-left:auto;display:flex;gap:18px;flex-wrap:wrap"><a href="#cara" data-scroll>Cara Kerja</a><a href="#fitur" data-scroll>Fitur</a><a href="#/privasi">Privasi</a><a href="#/admin">Admin</a></span><span>© ' + new Date().getFullYear() + ' Gas Dompetku</span></div></footer></div>';
    muatPub();
  }
  function vPrivasi() {
    app.innerHTML = '<div class="ld"><header class="ld-nav"><div class="ld-in"><a class="ld-logo" href="#/"><span>' + ic('wallet', 'sm') + '</span>Gas Dompetku</a><span style="margin-left:auto"></span><a class="btn ghost" href="javascript:history.back()">' + ic('chevron-left', 'sm') + 'Kembali</a></div></header>' +
      '<section class="ld-sec"><div class="ld-in prose"><h1 style="font-size:36px">Kebijakan Privasi</h1><p class="muted">Berlaku untuk layanan Gas Dompetku (bot WhatsApp & dashboard web). Mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.</p>' +
      '<h2>Data yang kami simpan</h2><p>Nomor WhatsApp (sebagai identitas akun), nama panggilan, zona waktu, saldo awal opsional, serta catatan transaksi yang kamu kirim (nominal, jenis, kategori, keterangan, tanggal, dan teks pesan asli untuk perbaikan pembacaan).</p>' +
      '<h2>Persetujuan</h2><p>Data baru disimpan setelah kamu membalas <b>SETUJU</b> pada pesan pertama. Tanpa persetujuan, tidak ada data yang disimpan.</p>' +
      '<h2>Penggunaan data</h2><p>Data hanya dipakai untuk mencatat, merangkum, dan mengirim rekap atau pengingat yang kamu aktifkan. Data <b>tidak dijual</b>, tidak dibagikan ke pengiklan, dan tidak dipakai untuk iklan.</p>' +
      '<h2>Hak kamu</h2><p>Kamu dapat mengunduh seluruh data (Pengaturan → Data & privasi), mengubah atau menghapus catatan, berhenti menerima pesan otomatis dengan perintah <b>berhenti</b>, dan menghapus akun beserta seluruh data dengan perintah <b>hapus akun</b>.</p>' +
      '<h2>Keamanan</h2><p>Komunikasi memakai HTTPS. Masuk dashboard memakai kode sekali pakai yang dikirim ke WhatsApp-mu. Kunci rahasia layanan disimpan terpisah dari kode dan database.</p>' +
      '<h2>Penyimpanan</h2><p>Transaksi yang kamu hapus disimpan sementara selama 30 hari untuk pemulihan, lalu dihapus permanen.</p></div></section></div>';
    window.scrollTo(0, 0);
  }

  /* ============ MASUK (OTP) ============ */
  function vMasuk(r) {
    if (S.sesi && S.sesi.token && !r.q.get('t')) { location.replace('#/ringkasan'); return; }
    const belum = !Api.siap;
    app.innerHTML = '<div class="auth"><div class="auth-card"><div class="bar-top"></div><div class="in" id="authIn">' +
      '<div class="logo-b">' + ic('wallet', 'lg') + '</div><div class="name">Gas Dompetku</div><h1>Masuk ke dashboard</h1><p class="sub">Kami kirim kode 6 digit ke WhatsApp-mu.</p>' +
      (belum ? '<p class="pill amb" style="height:auto;padding:8px 12px;white-space:normal;line-height:18px">Server belum dihubungkan (isi GAS_URL di js/config.js). Kamu tetap bisa mencoba mode demo.</p>' : '') +
      '<form id="fWa" style="display:grid;gap:14px"><label class="field"><span>Nomor WhatsApp</span><div class="phone-in"><span>🇮🇩 +62</span><input id="inWa" inputmode="tel" autocomplete="tel" placeholder="812 3456 7890" value="' + h(LS.get('gd_wa', '')) + '" required></div></label>' +
      '<button class="btn pri lg block" id="btnKirim"' + (belum ? ' disabled' : '') + '>Kirim kode ' + ic('arrow-right', 'sm') + '</button></form>' +
      '<div id="otpBox" class="hide" style="display:grid;gap:14px"><div class="divider">Verifikasi Kode OTP</div><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Masukkan 6 digit kode</span><span class="pill inc"><i class="dot" style="background:var(--inc)"></i>Terkirim via WA</span></div>' +
      '<div class="otp" id="otp">' + [0, 1, 2, 3, 4, 5].map((i) => '<input inputmode="numeric" maxlength="1" aria-label="Digit ' + (i + 1) + '" autocomplete="' + (i === 0 ? 'one-time-code' : 'off') + '">').join('') + '</div>' +
      '<p class="err" id="otpErr" style="margin:0;text-align:center"></p><p style="text-align:center;margin:0" class="muted" id="cd"></p></div>' +
      '<button class="btn ghost block" data-act="demo">' + ic('sparkles', 'sm') + 'Coba mode demo tanpa daftar</button></div>' +
      '<div class="foot">Belum punya akun? <a data-wa href="' + waLink('halo') + '"' + (S.pub && S.pub.BOT_WA_62 ? ' target="_blank" rel="noopener"' : '') + '><b>Mulai di WhatsApp</b></a> · <a href="#/">Beranda</a></div></div></div>';
    muatPub();
    const t = r.q.get('t');
    if (t) {
      $('#authIn').insertAdjacentHTML('afterbegin', '<p class="pill teal" id="lnkMsg" style="justify-self:center">Memeriksa tautan…</p>');
      Api.call('auth.link', { t }, { publik: true }).then((res) => mulaiSesi(res.data)).catch((e) => { $('#lnkMsg').textContent = e.message; $('#lnkMsg').className = 'pill exp'; });
    }
    let waNorm = '', timer;
    $('#fWa').onsubmit = async (e) => {
      e.preventDefault();
      let v = $('#inWa').value.replace(/\D/g, '');
      if (v.indexOf('62') === 0) v = v.slice(2); if (v.indexOf('0') === 0) v = v.slice(1);
      if (!/^8\d{7,12}$/.test(v)) { toast('Nomor tidak valid. Contoh: 812 3456 7890', { err: true }); return; }
      waNorm = '0' + v; LS.set('gd_wa', $('#inWa').value);
      const b = $('#btnKirim'); b.disabled = true; b.textContent = 'Mengirim…';
      try {
        const res = await Api.call('auth.otpKirim', { wa: waNorm }, { publik: true });
        $('#otpBox').classList.remove('hide'); b.innerHTML = 'Kirim ulang kode';
        toast(res.message, { lama: 4000 });
        $$('#otp input')[0].focus();
        let n = (res.data && res.data.jeda) || 45; clearInterval(timer);
        const tick = () => { $('#cd').innerHTML = n > 0 ? 'Kirim ulang dalam <b>00:' + pad(n) + '</b>' : 'Belum menerima kode? Tekan <b>Kirim ulang kode</b>.'; b.disabled = n > 0; if (n-- <= 0) clearInterval(timer); };
        tick(); timer = setInterval(tick, 1000);
      } catch (er) { toast(er.message, { err: true }); b.disabled = false; b.innerHTML = 'Kirim kode'; }
    };
    const kotak = $$('#otp input');
    const verif = async () => {
      const kode = kotak.map((x) => x.value).join('');
      if (kode.length < 6) return;
      $('#otpErr').textContent = ''; kotak.forEach((x) => (x.disabled = true));
      try { const res = await Api.call('auth.otpVerif', { wa: waNorm, kode }, { publik: true }); clearInterval(timer); mulaiSesi(res.data); }
      catch (er) { $('#otpErr').textContent = er.message; kotak.forEach((x) => { x.disabled = false; x.value = ''; }); kotak[0].focus(); }
    };
    kotak.forEach((inp, i) => {
      inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(-1); if (inp.value && kotak[i + 1]) kotak[i + 1].focus(); verif(); };
      inp.onkeydown = (e) => { if (e.key === 'Backspace' && !inp.value && kotak[i - 1]) kotak[i - 1].focus(); };
      inp.onpaste = (e) => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (d.length) { e.preventDefault(); d.split('').forEach((c, j) => { if (kotak[j]) kotak[j].value = c; }); verif(); } };
    });
  }
  function mulaiSesi(d) {
    S.sesi = { token: d.token, me: d.me }; LS.set('gd_sesi', S.sesi);
    S.data = null; S.bulan = {}; S.per = null; S.riwayat = null; S.ui.set = null;
    location.replace('#/ringkasan');
    toast('Selamat datang, ' + (d.me.nama || '') + '!');
  }
  async function masukDemo() {
    Api.setDemo(true);
    const r = await Api.call('auth.otpVerif', { wa: '0812', kode: '123456' }, { publik: true });
    mulaiSesi(r.data);
  }

  /* ============ ADMIN (dimuat saat dibuka) ============ */
  function muatAdmin(r) {
    if (window.AdminUI) { window.AdminUI.render(r); return; }
    app.innerHTML = '<div class="auth"><div class="skel" style="width:300px;height:200px;border-radius:20px"></div></div>';
    const s = document.createElement('script'); s.src = './js/admin.js?v=' + (window.APP_VERSION || '1'); s.onload = () => window.AdminUI.render(route()); s.onerror = () => toast('Gagal memuat modul admin.', { err: true });
    document.head.appendChild(s);
  }
  window.GD = { $, $$, h, rp, tglP, perNama, ic: window.ic, toast, dialog, konfirmasi, unduh, Api, LS, route };

  /* ============ PWA ============ */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { }));
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; });
  window.addEventListener('error', (e) => { if (e.message && !/ResizeObserver/.test(e.message)) console.error(e.message); });
  window.addEventListener('online', () => { toast('Kembali online.'); segarkan(); });
  window.addEventListener('offline', () => toast('Kamu sedang offline. Data terakhir tetap bisa dilihat.', { err: true, lama: 4000 }));
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (route().name === 'ringkasan') gambarUlang(); }, 200); });

  render();
})();
