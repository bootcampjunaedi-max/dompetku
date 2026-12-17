/* Panel admin Gas Dompetku (dimuat hanya saat #/admin dibuka).
 * Masuk dengan akses admin (sandi dari log setup). Rahasia hanya ditampilkan tersamar. */
(function () {
  const { $, $$, h, rp, toast, konfirmasi, Api, LS } = window.GD;
  const ic = window.ic, app = document.getElementById('app');
  const A = { tab: 'ringkasan', data: {} };
  const call = (action, data) => Api.call(action, data || {}, { admin: true, timeout: 120000 });
  const TABS = {
    ringkasan: ['Ringkasan', 'layout-dashboard'], pengguna: ['Pengguna', 'users'], blast: ['Blast', 'megaphone'],
    antrian: ['Antrean', 'list'], integrasi: ['Integrasi WA', 'link'], impor: ['Migrasi data', 'database'], keamanan: ['Keamanan', 'key']
  };
  const tgl = (iso) => { if (!iso) return '–'; const d = new Date(iso); return isNaN(d) ? String(iso).slice(0, 10) : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };

  function render(r) {
    if (!Api.tokenAdmin()) return login();
    A.tab = TABS[r.sub] ? r.sub : 'ringkasan';
    const nav = Object.keys(TABS).map((k) => '<a href="#/admin/' + k + '" class="' + (k === A.tab ? 'on' : '') + '">' + ic(TABS[k][1]) + TABS[k][0] + '</a>').join('');
    app.innerHTML = '<div class="shell"><aside class="side"><a class="brand" href="#/admin"><span class="logo">' + ic('shield') + '</span><span><b>Gas Dompetku</b><small>Panel Admin</small></span></a><nav class="nav">' + nav + '</nav><div class="foot nav"><a href="#/">' + ic('home') + 'Beranda</a><a href="#" id="admOut">' + ic('log-out') + 'Keluar admin</a></div></aside>' +
      '<div class="main"><header class="topbar"><h1>' + TABS[A.tab][0] + '</h1><select class="input" id="admTab" style="width:auto" aria-label="Menu admin">' + Object.keys(TABS).map((k) => '<option value="' + k + '"' + (k === A.tab ? ' selected' : '') + '>' + TABS[k][0] + '</option>').join('') + '</select></header><main class="page" id="admPage"><div class="card"><div class="skel" style="height:120px"></div></div></main></div></div>';
    $('#admOut').onclick = (e) => { e.preventDefault(); LS.del('gd_admin'); location.hash = '#/'; };
    $('#admTab').onchange = (e) => { location.hash = '#/admin/' + e.target.value; };
    $('#admTab').classList.toggle('hide', window.innerWidth > 1023);
    VIEW[A.tab]();
  }
  function login() {
    app.innerHTML = '<div class="auth"><div class="auth-card"><div class="bar-top"></div><form class="in" id="fAdm"><div class="logo-b">' + ic('shield', 'lg') + '</div><h1>Masuk Admin</h1><p class="sub">Gunakan akses admin dari log <code>setupAppEnvironment</code>.</p>' +
      '<label class="field"><span>Nama pengguna</span><input class="input" id="aU" autocomplete="username" value="admin" required></label><label class="field"><span>Kata sandi</span><input class="input" id="aP" type="password" autocomplete="current-password" required></label>' +
      '<button class="btn pri lg block">Masuk</button>' + (Api.demo || !Api.siap ? '<p class="hint" style="text-align:center">Panel admin membutuhkan backend asli (tidak tersedia di mode demo).</p>' : '') + '</form><div class="foot"><a href="#/">Kembali ke beranda</a></div></div></div>';
    $('#fAdm').onsubmit = async (e) => {
      e.preventDefault();
      const b = $('#fAdm button'); b.disabled = true;
      try { const r = await Api.call('auth.darurat', { username: $('#aU').value.trim(), password: $('#aP').value }, { publik: true, admin: true }); LS.set('gd_admin', { token: r.data.token }); render(GD.route()); }
      catch (er) { toast(er.message, { err: true }); b.disabled = false; }
    };
  }
  const page = (html) => { const p = $('#admPage'); if (p) p.innerHTML = html; };
  const gagal = (e) => page('<div class="card empty">' + ic('alert-triangle') + '<p>' + h(e.message) + '</p></div>');

  const VIEW = {
    async ringkasan() {
      try {
        const d = (await call('admin.ringkasan')).data;
        const st = (k, v, sub) => '<div class="card stat"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (sub ? '<div class="hint">' + sub + '</div>' : '') + '</div>';
        page('<div class="stat-grid">' + st('Total pengguna', d.pengguna, d.onboarding + ' masih onboarding') + st('Aktif 7 hari', d.aktif7) + st('Aktif 30 hari', d.aktif30) + st('Berhenti langganan', d.optOut) + st('Transaksi bulan ini', d.trxBulanIni.toLocaleString('id-ID'), d.periode) + st('Antrean pesan', d.antrian.antri, d.antrian.terkirim + ' terkirim · ' + d.antrian.gagal + ' gagal') + '</div>' +
          '<div class="card"><div class="card-h"><h3>Status integrasi</h3></div><div class="set-row"><div class="tx-in"><b>Penyedia WhatsApp</b><span class="muted">' + h(d.provider) + '</span></div><span class="pill ' + (d.tokenAda ? 'inc' : 'exp') + '">' + (d.tokenAda ? 'Token terpasang' : 'Token belum diisi') + '</span></div>' +
          '<div class="set-row"><div class="tx-in"><b>Webhook bot</b><span class="muted">Pesan masuk dari WhatsApp diteruskan ke server ini.</span></div><span class="pill ' + (d.webhookAda ? 'inc' : 'exp') + '">' + (d.webhookAda ? 'Rahasia webhook aktif' : 'Belum dibuat') + '</span></div>' +
          '<div class="set-row"><div class="tx-in"><b>Versi backend</b></div><span class="pill">' + h(d.versi) + '</span></div>' +
          (!d.tokenAda ? '<p class="pill amb" style="height:auto;padding:10px 12px;white-space:normal">Lengkapi di menu <a href="#/admin/integrasi"><b>Integrasi WA</b></a> agar bot bisa membalas.</p>' : '') + '</div>');
      } catch (e) { gagal(e); }
    },
    async pengguna() {
      page('<div class="card" style="padding:18px"><label class="in-icon">' + ic('search') + '<input class="input" id="uQ" placeholder="Cari nama atau nomor…"></label></div><div class="card" id="uList"><div class="skel" style="height:200px"></div></div>');
      const muat = async (q) => {
        try {
          const d = (await call('admin.pengguna', { q })).data;
          $('#uList').innerHTML = '<div class="card-h"><h3>' + d.total + ' pengguna</h3><div style="display:flex;gap:8px"><button class="btn sm" id="uCek">' + ic('check-check', 'sm') + 'Cek nomor WA</button><button class="btn sm" id="uCsv">' + ic('download', 'sm') + 'CSV</button></div></div><div class="tbl-wrap" style="margin:0 -24px -24px"><table class="tbl"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Status</th><th>Nomor WA</th><th>Pesan otomatis</th><th class="n">Transaksi</th><th>Terakhir catat</th><th>Terakhir aktif</th></tr></thead><tbody>' +
            d.list.map((u) => '<tr><td style="font-weight:500">' + h(u.nama || '–') + '</td><td class="num">' + h(u.wa) + '</td><td><span class="pill ' + (u.status === 'Aktif' ? 'inc' : 'amb') + '">' + h(u.status) + '</span></td><td>' + h(u.statusWA || '–') + '</td><td>' + (u.optOut ? '<span class="pill exp">Berhenti</span>' : (u.pengingat ? 'Pengingat aktif' : 'Rekap saja')) + '</td><td class="n">' + u.jumlahTrx + '</td><td>' + h(u.terakhirCatat || '–') + '</td><td>' + tgl(u.terakhirAktif) + '</td></tr>').join('') + '</tbody></table></div>';
          $('#uCsv').onclick = () => GD.unduh('pengguna-gas-dompetku.csv', '\ufeffNama,WhatsApp,Status,StatusWA,OptOut,Transaksi,TerakhirCatat,TerakhirAktif\r\n' + d.list.map((u) => ['"' + String(u.nama).replace(/"/g, '""') + '"', "'" + u.wa, u.status, u.statusWA, u.optOut ? 'YA' : '', u.jumlahTrx, u.terakhirCatat, u.terakhirAktif].join(',')).join('\r\n'), 'text/csv');
          $('#uCek').onclick = async () => { $('#uCek').disabled = true; try { const r = await call('admin.cekWA'); toast(r.message + ' Terdaftar ' + r.data.terdaftar + ', tidak ' + r.data.tidak + '.'); muat($('#uQ').value); } catch (e) { toast(e.message, { err: true }); $('#uCek').disabled = false; } };
        } catch (e) { $('#uList').innerHTML = '<p class="err">' + h(e.message) + '</p>'; }
      };
      let t; $('#uQ').oninput = (e) => { clearTimeout(t); t = setTimeout(() => muat(e.target.value), 300); };
      muat('');
    },
    async blast() {
      page('<div class="lap-grid"><form class="card" id="fBl" style="display:grid;gap:16px"><div class="card-h" style="margin:0"><div><h3>Kirim pengumuman</h3><p>Dikirim bertahap lewat antrean (batch & jeda acak) agar nomor aman. Pengguna yang berhenti langganan tidak dikirimi.</p></div></div>' +
        '<label class="field"><span>Judul (catatan internal)</span><input class="input" id="bJ" maxlength="80" placeholder="mis. Fitur baru Desember"></label>' +
        '<label class="field"><span>Isi pesan</span><textarea class="input" id="bP" rows="6" placeholder="Halo {nama}! …" required></textarea><span class="hint">Gunakan <code>{nama}</code> untuk nama panggilan. Catatan cara berhenti ditambahkan otomatis.</span></label>' +
        '<label class="field"><span>Sasaran</span><select class="input" id="bS"><option value="semua">Semua pengguna aktif</option><option value="aktif7">Aktif 7 hari terakhir</option><option value="aktif30">Aktif 30 hari terakhir</option><option value="tes">Tes (1 penerima)</option></select></label>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn" type="button" id="bCek">Hitung penerima</button><button class="btn pri">' + ic('send', 'sm') + 'Kirim ke antrean</button></div></form>' +
        '<div class="card"><div class="card-h"><h3>Pratinjau</h3></div><div class="wa-prev"><div class="h"><span class="av">GD</span><span><b>Gas Dompetku</b><small>online</small></span></div><div class="w"><div class="bub" id="bPrev">Isi pesan akan tampil di sini.</div></div></div></div></div><div class="card" id="bRiw"></div>');
      const prev = () => { $('#bPrev').textContent = ($('#bP').value || 'Isi pesan akan tampil di sini.').replace(/\{nama\}/g, 'Budi') + '\n\nBerhenti menerima pengumuman: ketik berhenti'; };
      $('#bP').oninput = prev;
      const data = () => ({ judul: $('#bJ').value, pesan: $('#bP').value, sasaran: $('#bS').value });
      $('#bCek').onclick = async () => { try { const r = await call('admin.blast', Object.assign(data(), { dryRun: true })); toast(r.message); } catch (e) { toast(e.message, { err: true }); } };
      $('#fBl').onsubmit = async (e) => {
        e.preventDefault();
        if (!(await konfirmasi('Kirim pengumuman?', 'Pesan akan masuk antrean dan dikirim bertahap oleh pemicu setiap menit.', 'Kirim'))) return;
        try { const r = await call('admin.blast', data()); toast(r.message, { lama: 4000 }); $('#bP').value = ''; prev(); riwayat(); } catch (er) { toast(er.message, { err: true }); }
      };
      const riwayat = async () => {
        try {
          const d = (await call('admin.antrian')).data;
          $('#bRiw').innerHTML = '<div class="card-h"><h3>Riwayat blast</h3></div>' + (d.blast.length ? '<div class="tbl-wrap" style="margin:0 -24px -24px"><table class="tbl"><thead><tr><th>Judul</th><th>Tanggal</th><th class="n">Total</th><th class="n">Terkirim</th><th class="n">Gagal</th><th>Status</th><th></th></tr></thead><tbody>' +
            d.blast.map((b) => '<tr><td>' + h(b.judul) + '</td><td>' + tgl(b.tanggal) + '</td><td class="n">' + b.total + '</td><td class="n">' + b.terkirim + '</td><td class="n">' + b.gagal + '</td><td><span class="pill ' + (b.status === 'Selesai' ? 'inc' : b.status === 'Berjalan' ? 'amb' : 'exp') + '">' + h(b.status) + '</span></td><td>' + (b.status === 'Berjalan' ? '<button class="btn sm" data-stop="' + h(b.id) + '">Hentikan</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted">Belum ada blast.</p>');
          $$('[data-stop]').forEach((b) => (b.onclick = async () => { try { const r = await call('admin.blastHenti', { id: b.dataset.stop }); toast(r.message); riwayat(); } catch (e) { toast(e.message, { err: true }); } }));
        } catch (e) { $('#bRiw').innerHTML = '<p class="err">' + h(e.message) + '</p>'; }
      };
      riwayat();
    },
    async antrian() {
      try {
        const d = (await call('admin.antrian')).data;
        page('<div class="card"><div class="card-h"><div><h3>60 pesan terakhir</h3><p>Diproses pemicu <code>prosesAntrianNotif</code> setiap menit. Gagal dicoba ulang hingga 3 kali.</p></div><button class="btn sm" id="aRef">' + ic('refresh', 'sm') + 'Muat ulang</button></div><div class="tbl-wrap" style="margin:0 -24px -24px"><table class="tbl"><thead><tr><th>Dibuat</th><th>Tujuan</th><th>Jenis</th><th>Status</th><th class="n">Coba</th><th>Respons</th></tr></thead><tbody>' +
          (d.antrian.length ? d.antrian.map((a) => '<tr><td>' + tgl(a.dibuat) + '</td><td class="num">' + h(a.tujuan) + '</td><td>' + h(a.event) + '</td><td><span class="pill ' + (a.status === 'Terkirim' ? 'inc' : a.status === 'Antri' ? 'amb' : 'exp') + '">' + h(a.status) + '</span></td><td class="n">' + h(a.percobaan) + '</td><td class="muted" style="white-space:normal;max-width:320px">' + h(a.respon) + '</td></tr>').join('') : '<tr><td colspan="6" class="empty">Antrean kosong.</td></tr>') + '</tbody></table></div></div>');
        $('#aRef').onclick = () => VIEW.antrian();
      } catch (e) { gagal(e); }
    },
    async integrasi() {
      try {
        const d = (await call('admin.pengaturan')).data, s = d.set;
        let matriks = {}; try { matriks = JSON.parse(s.NOTIF_MATRIKS || '{}'); } catch (e) { }
        const rahasia = (k, label, hint) => '<div class="secret-row"><b>' + label + '</b><div><input class="input" type="password" autocomplete="off" data-rh="' + k + '" placeholder="' + (d.rahasia[k].ada ? h(d.rahasia[k].samar) + ' (tersimpan)' : 'Belum diisi') + '">' + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div><div style="display:flex;gap:6px"><button class="btn sm pri" data-rs="' + k + '">Simpan</button>' + (d.rahasia[k].ada ? '<button class="btn sm" data-rd="' + k + '">Hapus</button>' : '') + '</div></div>';
        page('<div class="card"><div class="card-h"><div><h3>Penyedia & token</h3><p>Token disimpan di Script Properties dan hanya ditampilkan tersamar.</p></div></div>' +
          '<div class="form-2"><label class="field"><span>Penyedia WhatsApp</span><select class="input" data-s="WA_PROVIDER"><option value="fonnte"' + (s.WA_PROVIDER !== 'meta' ? ' selected' : '') + '>Fonnte (disarankan untuk Apps Script)</option><option value="meta"' + (s.WA_PROVIDER === 'meta' ? ' selected' : '') + '>Meta Cloud API (eksperimental)</option></select></label>' +
          '<label class="field"><span>Nomor WhatsApp bot</span><input class="input" data-s="BOT_WA_NUMBER" value="' + h(s.BOT_WA_NUMBER) + '" placeholder="0812…"><span class="hint">Dipakai tombol “Mulai di WhatsApp”.</span></label>' +
          '<label class="field" style="grid-column:1/-1"><span>Alamat situs (GitHub Pages)</span><input class="input" data-s="APP_URL" value="' + h(s.APP_URL) + '" placeholder="https://username.github.io/gas-dompetku"><span class="hint">Dipakai untuk tautan masuk dari perintah “dashboard”.</span></label></div>' +
          rahasia('FONNTE_TOKEN', 'Token Fonnte', 'Dari dashboard fonnte.com → Device → Token.') + rahasia('META_TOKEN', 'Meta access token') + rahasia('META_PHONE_ID', 'Meta Phone Number ID') + rahasia('META_VERIFY_TOKEN', 'Meta verify token', 'Teks bebas, samakan dengan isian Verify token di Meta.') +
          '<div class="set-row"><div class="tx-in"><b>Tes kirim</b><span class="muted">Kirim pesan uji ke nomor ini.</span></div><input class="input" id="tesWa" placeholder="0812…" style="max-width:200px"><button class="btn sm" id="tesBtn">' + ic('send', 'sm') + 'Kirim</button></div></div>' +
          '<div class="card"><div class="card-h"><div><h3>URL webhook bot</h3><p>Tempel di Fonnte (Device → Webhook) atau Meta (Callback URL). URL memuat rahasia, ditampilkan sekali saat dibuat.</p></div><button class="btn" id="whBaru">' + ic('refresh', 'sm') + (d.webhookAda ? 'Buat URL baru' : 'Buat URL') + '</button></div><div id="whOut" class="hint">' + (d.webhookAda ? 'Rahasia webhook sudah aktif. Membuat URL baru akan memutus URL lama.' : '') + '</div></div>' +
          '<div class="card"><div class="card-h"><div><h3>Pesan otomatis</h3><p>Saklar utama + saklar per kejadian. Diproses pemicu per jam & per menit.</p></div></div>' +
          '<div class="set-row"><div class="tx-in"><b>Saklar utama pesan otomatis</b></div><label class="switch"><input type="checkbox" data-s="NOTIF_WA_AKTIF"' + (s.NOTIF_WA_AKTIF === 'YA' ? ' checked' : '') + '><i></i></label></div>' +
          d.events.map((e) => '<div class="set-row"><div class="tx-in"><b>' + h(e.label) + '</b><textarea class="input" rows="3" data-s="TPL_' + e.kode + '" style="margin-top:8px">' + h(s['TPL_' + e.kode]) + '</textarea></div><label class="switch"><input type="checkbox" data-m="' + e.kode + '"' + (matriks[e.kode] !== false ? ' checked' : '') + '><i></i></label></div>').join('') +
          '<div class="form-2" style="margin-top:12px"><label class="field"><span>Ukuran batch per menit</span><select class="input" data-s="BLAST_BATCH">' + ['10', '20', '50'].map((v) => '<option' + (s.BLAST_BATCH === v ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label><label class="field"><span>Jeda rata-rata blast (detik)</span><input class="input" type="number" min="1" max="15" data-s="BLAST_JEDA" value="' + h(s.BLAST_JEDA) + '"></label>' +
          '<label class="field"><span>Jam ringkasan mingguan (Senin)</span><input class="input" type="number" min="0" max="23" data-s="JAM_RINGKASAN_MINGGUAN" value="' + h(s.JAM_RINGKASAN_MINGGUAN) + '"></label><label class="field"><span>Jam rekap bulanan (tanggal 1)</span><input class="input" type="number" min="0" max="23" data-s="JAM_REKAP_BULANAN" value="' + h(s.JAM_REKAP_BULANAN) + '"></label></div>' +
          '<div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn pri" id="setSave">' + ic('check', 'sm') + 'Simpan pengaturan</button></div></div>');
        $('#setSave').onclick = async () => {
          const set = {}, m = {};
          $$('[data-s]').forEach((el) => { set[el.dataset.s] = el.type === 'checkbox' ? (el.checked ? 'YA' : 'TIDAK') : el.value; });
          $$('[data-m]').forEach((el) => { m[el.dataset.m] = el.checked; });
          set.NOTIF_MATRIKS = JSON.stringify(m);
          try { const r = await call('admin.pengaturanSimpan', { set }); toast(r.message); } catch (e) { toast(e.message, { err: true }); }
        };
        $$('[data-rs]').forEach((b) => (b.onclick = async () => {
          const inp = $('[data-rh="' + b.dataset.rs + '"]'); if (!inp.value.trim()) { toast('Isi nilainya dulu.', { err: true }); return; }
          try { const r = await call('admin.rahasiaSimpan', { kunci: b.dataset.rs, nilai: inp.value }); inp.value = ''; inp.placeholder = r.data.samar + ' (tersimpan)'; toast('Tersimpan: ' + r.data.samar); } catch (e) { toast(e.message, { err: true }); }
        }));
        $$('[data-rd]').forEach((b) => (b.onclick = async () => { if (!(await konfirmasi('Hapus rahasia?', 'Bot tidak bisa mengirim pesan sampai token diisi lagi.', 'Hapus', true))) return; try { await call('admin.rahasiaSimpan', { kunci: b.dataset.rd, nilai: '__HAPUS__' }); VIEW.integrasi(); } catch (e) { toast(e.message, { err: true }); } }));
        $('#tesBtn').onclick = async () => { try { const r = await call('admin.tesKirim', { wa: $('#tesWa').value }); toast(r.message); } catch (e) { toast(e.message, { err: true }); } };
        $('#whBaru').onclick = async () => {
          if (d.webhookAda && !(await konfirmasi('Buat URL webhook baru?', 'URL lama langsung tidak berlaku. Perbarui juga di Fonnte/Meta.', 'Buat baru', true))) return;
          try { const r = await call('admin.webhookBaru'); $('#whOut').innerHTML = '<div class="code-box">' + h(r.data.url) + '</div><button class="btn sm" id="whCopy" style="margin-top:8px">' + ic('copy', 'sm') + 'Salin</button> <span class="err">Salin sekarang — tidak akan ditampilkan lagi.</span>'; $('#whCopy').onclick = () => navigator.clipboard.writeText(r.data.url).then(() => toast('URL tersalin')); } catch (e) { toast(e.message, { err: true }); }
        };
      } catch (e) { gagal(e); }
    },
    impor() {
      page('<div class="card" style="display:grid;gap:16px"><div class="card-h" style="margin:0"><div><h3>Impor dari spreadsheet lama</h3><p>Sumber hanya <b>dibaca</b>. Aman diulang (data yang sudah ada dilewati) — jalankan sekali lagi tepat sebelum pindah untuk menangkap data terbaru.</p></div></div>' +
        '<label class="field"><span>URL atau ID spreadsheet lama</span><input class="input" id="iSrc" placeholder="https://docs.google.com/spreadsheets/d/…"><span class="hint">Harus milik akun Google yang sama dengan backend ini. Sheet yang dikenali: Users, Kategori, KataKunci, LaporanBulanan, TRX_YYYYMM, atau satu sheet “Transaksi”.</span></label>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn" id="iScan">' + ic('search', 'sm') + 'Pindai (dry-run)</button><button class="btn pri" id="iRun">' + ic('database', 'sm') + 'Jalankan impor</button></div><div id="iOut"></div></div>');
      const jalan = async (dry) => {
        const src = $('#iSrc').value.trim(); if (!src) { toast('Tempel URL spreadsheet lama.', { err: true }); return; }
        if (!dry && !(await konfirmasi('Jalankan impor?', 'Data baru dari spreadsheet lama akan ditambahkan. Data yang sudah ada tidak ditimpa.', 'Impor'))) return;
        $('#iOut').innerHTML = '<div class="skel" style="height:80px"></div>';
        try {
          const d = (await call('admin.impor', { source: src, dryRun: dry })).data;
          $('#iOut').innerHTML = '<p><b>' + h(d.sumber) + '</b> · ' + (d.dryRun ? 'hasil pindai (belum ditulis)' : 'impor selesai') + '</p><table class="tbl"><thead><tr><th>Data</th><th class="n">Di app lama</th><th class="n">Ditambah</th><th class="n">Dilewati</th></tr></thead><tbody>' +
            Object.keys(d.report).map((k) => '<tr><td>' + k + '</td><td class="n">' + d.report[k].sumber + '</td><td class="n">' + d.report[k].ditambah + '</td><td class="n">' + d.report[k].dilewati + '</td></tr>').join('') + '</tbody></table>' + (d.warnings.length ? '<ul class="err">' + d.warnings.map((w) => '<li>' + h(w) + '</li>').join('') + '</ul>' : '');
        } catch (e) { $('#iOut').innerHTML = '<p class="err">' + h(e.message) + '</p>'; }
      };
      $('#iScan').onclick = () => jalan(true); $('#iRun').onclick = () => jalan(false);
    },
    keamanan() {
      page('<form class="card" id="fPw" style="display:grid;gap:16px;max-width:560px"><div class="card-h" style="margin:0"><div><h3>Ganti sandi admin</h3><p>Wajib setelah masuk pertama kali (sandi awal tercatat di log eksekusi Apps Script). Semua sesi admin lama dikeluarkan.</p></div></div>' +
        '<label class="field"><span>Sandi baru</span><input class="input" type="password" id="pw1" autocomplete="new-password" minlength="12" required><span class="hint">Minimal 12 karakter, berisi huruf dan angka.</span></label><label class="field"><span>Ulangi sandi baru</span><input class="input" type="password" id="pw2" autocomplete="new-password" required></label>' +
        '<div style="display:flex;justify-content:flex-end"><button class="btn pri">Ganti sandi</button></div></form>' +
        '<div class="card"><div class="card-h"><div><h3>Lupa sandi admin?</h3><p>Buka editor Apps Script → pilih fungsi <code>resetAksesDarurat</code> → Jalankan. Sandi baru muncul di log eksekusi.</p></div></div></div>');
      $('#fPw').onsubmit = async (e) => {
        e.preventDefault();
        if ($('#pw1').value !== $('#pw2').value) { toast('Sandi tidak sama.', { err: true }); return; }
        try { const r = await call('admin.gantiSandi', { sandiBaru: $('#pw1').value }); toast(r.message); LS.del('gd_admin'); render(GD.route()); } catch (er) { toast(er.message, { err: true }); }
      };
    }
  };
  window.AdminUI = { render };
})();
