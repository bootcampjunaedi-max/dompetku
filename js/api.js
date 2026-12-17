/* Klien REST API ke Google Apps Script + sesi + cache lokal (SWR).
 * POST selalu memakai Content-Type text/plain agar bebas preflight CORS. */
(function () {
  const CFG = window.APP_CONFIG || {};
  const URL_OK = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(CFG.GAS_URL || ''));
  const BACA = /^(boot|bulan|sync|ping|pub\.|laporan\.|admin\.(ringkasan|pengguna|pengaturan$|antrian))/;
  const inflight = {};
  let epoch = 0;

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };

  const Api = {
    siap: URL_OK,
    get demo() { return ls.get('gd_demo', false) === true; },
    setDemo(v) { if (v) ls.set('gd_demo', true); else ls.del('gd_demo'); },
    tokenUser() { const s = ls.get('gd_sesi'); return s && s.token; },
    tokenAdmin() { const s = ls.get('gd_admin'); return s && s.token; },
    onAuthExpired: null,
    /** Panggil API. opts.admin = pakai token admin. */
    call(action, data, opts) {
      opts = opts || {};
      const token = opts.publik ? '' : (opts.admin ? Api.tokenAdmin() : Api.tokenUser());
      if (!BACA.test(action)) { epoch++; return kirim(action, data, token, opts); }
      const k = epoch + '|' + action + '|' + (opts.admin ? 'a' : 'u') + '|' + JSON.stringify(data || {});
      if (inflight[k]) return inflight[k];
      const p = kirim(action, data, token, opts);
      inflight[k] = p;
      p.then(() => delete inflight[k], () => delete inflight[k]);
      return p;
    }
  };

  async function kirim(action, data, token, opts) {
    let res;
    if (Api.demo && !opts.admin) res = await window.DemoApi.call(action, data || {});
    else {
      if (!URL_OK) throw new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js.');
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const to = setTimeout(() => ctl && ctl.abort(), opts.timeout || 30000);
      try {
        const r = await fetch(CFG.GAS_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token, data: data || {} }), signal: ctl ? ctl.signal : undefined });
        const t = await r.text();
        try { res = JSON.parse(t); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec & akses "Siapa saja".'); }
      } catch (e) {
        if (e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Coba lagi.');
        if (/tidak valid/.test(e.message)) throw e;
        throw new Error(navigator.onLine === false ? 'Kamu sedang offline.' : 'Tidak bisa terhubung ke server.');
      } finally { clearTimeout(to); }
    }
    if (res && res.code === 'AUTH' && !opts.publik) { if (Api.onAuthExpired) Api.onAuthExpired(opts.admin); }
    if (!res || !res.success) { const er = new Error((res && res.message) || 'Terjadi kesalahan.'); er.code = res && res.code; throw er; }
    return res;
  }

  /* ---------- Cache lokal per pengguna (stale-while-revalidate) */
  const Store = {
    key(uid) { return 'gd_c_' + uid; },
    load(uid) { return ls.get(Store.key(uid), null); },
    save(uid, s) {
      const bulan = {};
      Object.keys(s.bulan || {}).sort().reverse().slice(0, 6).forEach((p) => { bulan[p] = s.bulan[p]; });
      ls.set(Store.key(uid), { data: s.data, bulan });
    },
    clear(uid) { ls.del(Store.key(uid)); }
  };

  window.Api = Api; window.Store = Store; window.LS = ls;
})();
