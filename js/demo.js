/* Mode demo: meniru REST API di browser dengan data contoh (tersimpan di localStorage).
 * Dipakai untuk mencoba tampilan tanpa backend. Tidak ada data yang dikirim ke server. */
(function () {
  const KEY = 'gd_demo_db';
  const KAT = [
    ['K01', 'Makanan & Minuman', 'keluar', 'utensils', '#F97316'], ['K02', 'Transportasi', 'keluar', 'car', '#0EA5E9'],
    ['K03', 'Belanja', 'keluar', 'shopping-bag', '#8B5CF6'], ['K04', 'Tagihan & Utilitas', 'keluar', 'zap', '#6366F1'],
    ['K05', 'Tempat Tinggal', 'keluar', 'home', '#A16207'], ['K06', 'Kesehatan', 'keluar', 'heart-pulse', '#14B8A6'],
    ['K07', 'Pendidikan', 'keluar', 'graduation-cap', '#2563EB'], ['K08', 'Hiburan', 'keluar', 'clapperboard', '#EC4899'],
    ['K09', 'Sosial & Donasi', 'keluar', 'hand-heart', '#D946EF'], ['K10', 'Cicilan', 'keluar', 'credit-card', '#DC2626'],
    ['K11', 'Lainnya', 'keluar', 'more-horizontal', '#94A3B8'], ['M01', 'Gaji', 'masuk', 'banknote', '#16A34A'],
    ['M02', 'Usaha/Penjualan', 'masuk', 'store', '#0D9488'], ['M03', 'Bonus', 'masuk', 'gift', '#CA8A04'],
    ['M04', 'Kiriman', 'masuk', 'send', '#0891B2'], ['M05', 'Lainnya', 'masuk', 'more-horizontal', '#94A3B8']
  ].map((k) => ({ id: k[0], nama: k[1], tipe: k[2], ikon: k[3], warna: k[4], kustom: false, aktif: true }));
  const KAMUS = { K01: 'makan,kopi,bakso,nasi,mie,sarapan,jajan,teh,roti,snack,warteg,gofood,minum,martabak', K02: 'bensin,grab,gojek,parkir,tol,ojek,krl,kereta,taksi,bus,isi bensin', K03: 'belanja,indomaret,alfamart,baju,sabun,shopee,tokopedia,pasar,beras', K04: 'listrik,pln,token,pulsa,kuota,wifi,internet,pdam,air,bpjs', K05: 'kos,kost,sewa,kontrakan', K06: 'obat,dokter,apotek,klinik,vitamin', K07: 'buku,kursus,spp,kuliah', K08: 'nonton,film,game,netflix,spotify', K09: 'donasi,sedekah,zakat,kado', K10: 'cicilan,kredit,paylater', M01: 'gaji,gajian', M02: 'jual,jualan,proyek', M03: 'bonus,thr', M04: 'ortu,kiriman,transfer' };

  const pad = (n) => (n < 10 ? '0' : '') + n;
  function hariIni() { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; }
  function geser(per, n) { const [y, m] = per.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1); }
  function tglMinus(t, n) { const [y, m, d] = t.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d - n)); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  function seed() {
    const today = hariIni(), cur = today.slice(0, 7), prev = geser(cur, -1), trx = [];
    let no = 0;
    const add = (tgl, tipe, nominal, ket, kat, src) => trx.push({ no: ++no, tipe, nominal, ket, kat, tgl, src: src || 'wa', at: tgl + 'T05:00:00Z' });
    [prev, cur].forEach((per, pi) => {
      const r = rnd(pi ? 4242 : 1717), last = per === cur ? Number(today.slice(8)) : new Date(Date.UTC(+per.slice(0, 4), +per.slice(5), 0)).getUTCDate();
      const d = (n) => per + '-' + pad(Math.min(n, last));
      add(d(1), 'masuk', 5000000, 'Gaji Bulanan', 'M01', 'web');
      if (last >= 10) add(d(10), 'masuk', pi ? 1000000 : 800000, 'Bonus proyek desain', 'M03');
      if (last >= 5) add(d(5), 'keluar', 350000, 'Listrik PLN', 'K04');
      if (last >= 6) add(d(6), 'keluar', 1200000, 'Bayar kos', 'K05', 'web');
      for (let day = 1; day <= last; day++) {
        const t = d(day);
        add(t, 'keluar', Math.round((15 + r() * 35) / 1) * 1000, ['Makan siang', 'Nasi padang', 'Bakso', 'Mie ayam', 'Warteg'][Math.floor(r() * 5)], 'K01');
        if (r() < 0.55) add(t, 'keluar', Math.round(18 + r() * 30) * 1000, ['Kopi susu', 'Kopi Kenangan & Roti', 'Es teh & gorengan'][Math.floor(r() * 3)], 'K01');
        if (r() < 0.6) add(t, 'keluar', Math.round(15 + r() * 25) * 1000, ['GoRide ke kantor', 'Isi bensin', 'Grab pulang', 'Parkir & tol'][Math.floor(r() * 4)], 'K02');
        if (r() < 0.18) add(t, 'keluar', Math.round(60 + r() * 220) * 1000, ['Belanja kebutuhan rumah', 'Indomaret', 'Shopee'][Math.floor(r() * 3)], 'K03');
        if (r() < 0.1) add(t, 'keluar', Math.round(35 + r() * 90) * 1000, ['Nonton bioskop', 'Langganan Spotify', 'Top up game'][Math.floor(r() * 3)], 'K08');
        if (r() < 0.05) add(t, 'keluar', Math.round(30 + r() * 80) * 1000, 'Obat & vitamin', 'K06');
      }
      if (last >= 15) add(d(15), 'keluar', 202500, 'Token Listrik PLN', 'K04');
      if (last >= 16) add(d(16), 'masuk', 1500000, 'Pembayaran Proyek Desain', 'M02');
      if (last >= 12) add(d(12), 'keluar', 245000, 'Belanja bulanan', 'K03', 'web');
    });
    trx.sort((a, b) => (a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : a.no - b.no));
    trx.forEach((t, i) => { t.no = i + 1; });
    return {
      me: { uid: 'DEMO', nama: 'Budi Santoso', wa: '0812••••890', zona: 'Asia/Jakarta', saldoAwal: 1500000, pengingat: true, jamPengingat: '20', mingguan: true, bulanan: true, role: 'user' },
      kategori: KAT.concat([{ id: 'CKOPI', nama: 'Kopi & Nongkrong', tipe: 'keluar', ikon: 'coffee', warna: '#F59E0B', kustom: true, aktif: true }]),
      aturan: [{ id: 'A1', kunci: 'kopi', kat: 'K01' }, { id: 'A2', kunci: 'grab', kat: 'K02' }, { id: 'A3', kunci: 'listrik', kat: 'K04' }, { id: 'A4', kunci: 'indomaret', kat: 'K03' }],
      trx, no: trx.length, ver: String(Date.now()), dibuat: today
    };
  }
  function db() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!d || d.dibuat.slice(0, 7) !== hariIni().slice(0, 7)) { d = seed(); simpan(d); } return d; }
  function simpan(d) { d.ver = String(Date.now()); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } }
  const ok = (data, message) => ({ success: true, data, message: message || '' });
  const fail = (message) => ({ success: false, message });
  const perKat = (l) => { const m = {}; l.forEach((t) => { if (t.tipe === 'keluar') m[t.kat] = (m[t.kat] || 0) + t.nominal; }); return m; };
  function paket(d, per) {
    const list = d.trx.filter((t) => t.tgl.slice(0, 7) === per), lalu = d.trx.filter((t) => t.tgl.slice(0, 7) === geser(per, -1));
    const s = (l, tp) => l.filter((t) => t.tipe === tp).reduce((a, b) => a + b.nominal, 0);
    return { periode: per, trx: list, lalu: { masuk: s(lalu, 'masuk'), keluar: s(lalu, 'keluar'), n: lalu.length, perKat: perKat(lalu) } };
  }
  const net = (d) => d.trx.reduce((a, t) => a + (t.tipe === 'masuk' ? t.nominal : -t.nominal), 0);

  function parseNominal(s) {
    const m = s.match(/(?:^|[\s+\-:])(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(ribu|rb|k|juta|jt)?(?![a-z\d])/i);
    if (!m) return null;
    let num = m[1], v;
    const mult = { ribu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jt: 1e6 }[(m[2] || '').toLowerCase()] || 1;
    if (/^\d{1,3}([.,]\d{3})+$/.test(num)) v = Number(num.replace(/[.,]/g, '')); else v = Number(num.replace(',', '.'));
    v = Math.round(v * mult);
    if (mult === 1 && v < 1000) v *= 1000;
    return { v, sisa: s.replace(m[0], ' ').trim() };
  }
  function parse(line, d) {
    const today = hariIni();
    let s = ' ' + line.toLowerCase() + ' ', tgl = today;
    if (/\s(kemarin|kmrn)\s/.test(s)) { tgl = tglMinus(today, 1); s = s.replace(/\s(kemarin|kmrn)\s/, ' '); }
    const n = parseNominal(s.trim());
    if (!n) return null;
    let tipe = /^\s*\+|\s(masuk|terima|gaji|dapat|jual|bonus)\s/.test(s) ? 'masuk' : 'keluar';
    let ket = n.sisa.replace(/^[+\-]\s*/, '').replace(/^(masuk|keluar)\s+/, '').trim();
    let kat = null;
    d.aturan.forEach((a) => { if ((' ' + ket + ' ').includes(' ' + a.kunci + ' ')) kat = a.kat; });
    if (!kat) Object.keys(KAMUS).some((k) => KAMUS[k].split(',').some((w) => (' ' + ket + ' ').includes(' ' + w + ' ') && (kat = k)));
    if (kat && kat[0] === 'M' && !/^\s*-/.test(s)) tipe = 'masuk';
    if (!kat || (kat[0] === 'M') !== (tipe === 'masuk')) kat = tipe === 'masuk' ? 'M05' : 'K11';
    ket = ket ? ket[0].toUpperCase() + ket.slice(1) : (tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran');
    return { tipe, nominal: n.v, ket, kat, tgl };
  }

  const H = {
    'pub.config': () => ok({ BOT_WA_NUMBER: '', BOT_WA_62: '', APP_URL: '' }),
    'auth.otpKirim': () => ok({ jeda: 45, demo: true }, 'Mode demo: gunakan kode 123456.'),
    'auth.otpVerif': (x) => (String(x.kode) === '123456' ? ok({ token: 'demo', me: db().me }) : fail('Kode salah. Di mode demo, kodenya 123456.')),
    'auth.link': () => ok({ token: 'demo', me: db().me }),
    'auth.keluarSemua': () => ok(null, 'Semua perangkat sudah keluar.'),
    boot: (x, d) => ok({ me: d.me, ver: d.ver, hariIni: hariIni(), saldoAkhir: d.me.saldoAwal + net(d), kategori: d.kategori, aturan: d.aturan, bulan: paket(d, x.periode || hariIni().slice(0, 7)), pub: { BOT_WA_NUMBER: '', BOT_WA_62: '', APP_URL: '' } }),
    bulan: (x, d) => ok(paket(d, x.periode)),
    sync: (x, d) => ok({ ver: d.ver, saldoAkhir: d.me.saldoAwal + net(d) }),
    'trx.tambah': (x, d) => { const t = { no: ++d.no, tipe: x.tipe, nominal: Math.round(x.nominal), ket: x.ket || 'Transaksi', kat: x.kat, tgl: x.tgl || hariIni(), src: 'web', at: new Date().toISOString() }; if (!(t.nominal > 0)) return fail('Nominal harus lebih dari 0.'); d.trx.push(t); simpan(d); return ok({ trx: t, ver: d.ver }, 'Tercatat #' + t.no); },
    'trx.teks': (x, d) => { const items = String(x.teks || '').split(/\n+/).map((l) => parse(l, d)).filter(Boolean); if (!items.length) return fail('Nominal tidak terbaca. Contoh: keluar 25rb makan siang'); const out = items.map((it) => { const t = Object.assign({ no: ++d.no, src: 'web', at: new Date().toISOString() }, it); d.trx.push(t); return t; }); simpan(d); return ok({ trx: out, ver: d.ver }, out.length + ' transaksi tercatat.'); },
    'trx.ubah': (x, d) => { const t = d.trx.find((y) => y.no === x.no); if (!t) return fail('Transaksi tidak ditemukan.'); ['nominal', 'tipe', 'kat', 'ket', 'tgl'].forEach((k) => { if (x[k] !== undefined && x[k] !== '') t[k] = k === 'nominal' ? Math.round(x[k]) : x[k]; }); simpan(d); return ok({ trx: t, ver: d.ver }, 'Transaksi #' + t.no + ' diperbarui.'); },
    'trx.hapus': (x, d) => { const i = d.trx.findIndex((y) => y.no === x.no); if (i < 0) return fail('Transaksi tidak ditemukan.'); d.trx.splice(i, 1); simpan(d); return ok({ no: x.no, ver: d.ver }, 'Transaksi #' + x.no + ' dihapus.'); },
    'kategori.simpan': (x, d) => { if (!x.nama) return fail('Nama kategori wajib diisi.'); if (x.id) { const k = d.kategori.find((y) => y.id === x.id); Object.assign(k, { nama: x.nama, ikon: x.ikon || k.ikon, warna: x.warna || k.warna }); } else d.kategori.push({ id: 'C' + Date.now(), nama: x.nama, tipe: x.tipe, ikon: x.ikon || 'tag', warna: x.warna || '#F59E0B', kustom: true, aktif: true }); simpan(d); return ok({ kategori: d.kategori }, 'Kategori tersimpan.'); },
    'kategori.hapus': (x, d) => { const k = d.kategori.find((y) => y.id === x.id); if (k) k.aktif = false; simpan(d); return ok({ kategori: d.kategori }, 'Kategori diarsipkan.'); },
    'aturan.simpan': (x, d) => { if (!x.kunci) return fail('Kata kunci wajib diisi.'); if (x.id) Object.assign(d.aturan.find((a) => a.id === x.id), { kunci: x.kunci.toLowerCase(), kat: x.kat }); else d.aturan.push({ id: 'A' + Date.now(), kunci: x.kunci.toLowerCase(), kat: x.kat }); simpan(d); return ok({ aturan: d.aturan }, 'Kata kunci tersimpan.'); },
    'aturan.hapus': (x, d) => { d.aturan = d.aturan.filter((a) => a.id !== x.id); simpan(d); return ok({ aturan: d.aturan }, 'Kata kunci dihapus.'); },
    'profil.simpan': (x, d) => { if (x.nama !== undefined) d.me.nama = x.nama; ['zona', 'saldoAwal', 'pengingat', 'mingguan', 'bulanan'].forEach((k) => { if (x[k] !== undefined) d.me[k] = x[k]; }); if (x.jamPengingat !== undefined) d.me.jamPengingat = String(x.jamPengingat); simpan(d); return ok({ me: d.me, saldoAkhir: d.me.saldoAwal + net(d) }, 'Perubahan tersimpan.'); },
    'laporan.riwayat': (x, d) => { const cur = hariIni().slice(0, 7), out = []; for (let i = 1; i <= 2; i++) { const p = paket(d, geser(cur, -i)); const m = p.trx.filter((t) => t.tipe === 'masuk').reduce((a, b) => a + b.nominal, 0), k = p.trx.filter((t) => t.tipe === 'keluar').reduce((a, b) => a + b.nominal, 0); if (p.trx.length) out.push({ periode: p.periode, masuk: m, keluar: k, dikirim: geser(cur, -i + 1) + '-01T02:00:00Z' }); } return ok(out); },
    'data.unduh': (x, d) => ok({ profil: d.me, kategori: d.kategori, aturan: d.aturan, transaksi: d.trx, diunduh: new Date().toISOString() }),
    'data.imporCsv': (x, d) => { const rows = String(x.csv || '').trim().split(/\r?\n/).slice(1).filter(Boolean); if (x.dryRun !== false) return ok({ valid: rows.length, nSalah: 0, salah: [] }, rows.length + ' baris siap diimpor.'); rows.forEach((r) => { const c = r.split(/[;,]/); const n = Number(String(c[2] || '').replace(/\D/g, '')); if (n > 0) d.trx.push({ no: ++d.no, tipe: /masuk/i.test(c[1]) ? 'masuk' : 'keluar', nominal: n, ket: c[3] || 'Impor', kat: /masuk/i.test(c[1]) ? 'M05' : 'K11', tgl: /^\d{4}-\d{2}-\d{2}$/.test(c[0]) ? c[0] : hariIni(), src: 'web', at: new Date().toISOString() }); }); simpan(d); return ok({ ditambah: rows.length, nSalah: 0, ver: d.ver }, rows.length + ' transaksi diimpor.'); },
    'akun.hapus': () => { localStorage.removeItem(KEY); return ok(null, 'Data demo direset.'); }
  };
  window.DemoApi = {
    call(action, data) {
      return new Promise((res) => setTimeout(() => {
        const h = H[action];
        if (!h) return res(fail('Fitur ini tidak tersedia di mode demo.'));
        try { const d = db(); res(h(data || {}, d)); } catch (e) { res(fail(e.message)); }
      }, 60 + Math.random() * 80));
    },
    reset() { localStorage.removeItem(KEY); }
  };
})();
