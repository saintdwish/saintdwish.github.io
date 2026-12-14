// Menu SCRIPT (khusus admin): tambah indikator Pine, atur input, lihat kemampuan script.
(function () {
  const API = 'https://appeasing-rental-compacter.ngrok-free.dev';
  const hdr = () => ({ Authorization: 'Bearer ' + localStorage.getItem('sdw_token'), 'ngrok-skip-browser-warning': 'true', 'Content-Type': 'application/json' });
  const call = async (path, body) => {
    const r = await fetch(API + path, body ? { method: 'POST', headers: hdr(), body: JSON.stringify(body) } : { headers: hdr() });
    return r.json();
  };

  // Menu Bookmap diganti Script, hanya tampil untuk ADMIN
  const nav = document.getElementById('nav-bookmap');
  if (!nav) return;
  nav.id = 'nav-script';
  nav.setAttribute('onclick', "switchView('script', this)");
  nav.querySelector('i').className = 'fa-solid fa-code text-lg';
  nav.querySelector('span').textContent = 'SCRIPT';
  nav.style.display = 'none';
  let tries = 0;
  const wait = setInterval(() => {
    if (typeof currentUserRole !== 'undefined' && currentUserRole === 'ADMIN') { nav.style.display = ''; clearInterval(wait); }
    if (++tries > 40) clearInterval(wait);
  }, 500);

  const view = document.createElement('div');
  view.id = 'view-script';
  view.className = 'view-section hidden relative';
  document.getElementById('view-bookmap').after(view);
  const baseSwitch = window.switchView;
  window.switchView = function (v, b) { baseSwitch(v, b); if (v === 'script') showList(); };

  const E = (s) => escHtml(s);
  const head = (t, back) => `
    <div class="relative flex items-center justify-center mb-6">
      ${back ? `<button data-act="${back}" class="absolute left-0 w-8 h-8 rounded-full glass-card flex items-center justify-center text-muted hover:text-white"><i class="fa-solid fa-arrow-left text-sm"></i></button>` : ''}
      <h1 class="text-xl font-extrabold text-white tracking-widest uppercase">${t}</h1>
    </div>`;
  const btn = (act, label, cls = 'bg-amber-600 hover:bg-amber-500') => `<button data-act="${act}" class="${cls} text-white font-bold py-3 rounded-xl text-sm px-4">${label}</button>`;
  const field = 'bg-transparent outline-none w-full text-white text-sm';
  let cur = null, msg = '';

  async function showList() {
    view.innerHTML = head('Script') + '<p class="text-sm text-muted">Memuat...</p>';
    const list = await call('/scripts').catch(() => null);
    if (!Array.isArray(list)) { view.innerHTML = head('Script') + '<p class="text-sm text-danger">Gagal memuat. Pastikan server menyala dan kamu login sebagai ADMIN.</p>'; return; }
    const info = (s) => [s.caps.running ? 'Posisi' : null, s.caps.waiting ? 'Limit' : null, s.caps.levels ? 'Level' : null, s.modes ? s.modes.join('/') : null].filter(Boolean).join(' • ');
    view.innerHTML = head('Script') + `
      <div class="flex flex-col gap-3 mb-6">${list.map((s) => `
        <div class="glass-card p-4">
          <p class="text-white font-bold">${E(s.title)}</p>
          <p class="text-[11px] text-muted mb-3">${E(info(s))}</p>
          <div class="flex gap-2">${btn('settings:' + s.id, 'Setelan', 'bg-amber-700')}${btn('code:' + s.id, 'Kode', 'bg-gray-700')}${btn('del:' + s.id, 'Hapus', 'bg-red-700')}</div>
        </div>`).join('') || '<p class="text-sm text-muted">Belum ada script.</p>'}</div>
      ${btn('new', '+ Script baru')}`;
  }

  function showEditor(sc) {
    cur = sc;
    view.innerHTML = head(sc.id ? 'Edit Kode' : 'Script Baru', 'list') + `
      <p class="text-xs text-muted mb-1">Judul</p>
      <div class="glass-card px-4 py-3 mb-4"><input id="sc-title" class="${field}" placeholder="mis. Wyckoff"></div>
      <p class="text-xs text-muted mb-1">Pine Script (ketik atau tempel)</p>
      <div class="glass-card p-3 mb-3"><textarea id="sc-src" rows="14" spellcheck="false" class="${field} font-mono text-xs" placeholder="//@version=6&#10;indicator(&quot;My script&quot;, overlay = true)"></textarea></div>
      <label class="block mb-4 text-xs text-amber-300 cursor-pointer">Atau unggah file .pine / .txt
        <input id="sc-file" type="file" accept=".pine,.txt" class="block mt-2 text-xs text-gray-300"></label>
      <p id="sc-msg" class="text-xs text-danger mb-3">${E(msg)}</p>
      <div class="flex gap-2">${btn('save-code', 'Simpan & lanjut')}${btn('list', 'Batal', 'bg-gray-700')}</div>`;
    document.getElementById('sc-title').value = sc.title || '';
    document.getElementById('sc-src').value = sc.source || '';
    document.getElementById('sc-file').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const t = await f.text();
      document.getElementById('sc-src').value = t;
      const ti = document.getElementById('sc-title');
      if (!ti.value) ti.value = (/indicator\(\s*"([^"]+)"/.exec(t) || [])[1] || f.name.replace(/\.\w+$/, '');
    };
  }

  function showSettings(d, note) {
    cur = d;
    const groups = [...new Set(d.fields.map((f) => f.group || 'Umum'))];
    const ctl = (f) => {
      const v = f.name in d.settings ? d.settings[f.name] : f.def, id = 'f-' + f.name;
      if (f.options) return `<select id="${id}" class="${field}">${f.options.map((o) => `<option ${o === v ? 'selected' : ''}>${E(o)}</option>`).join('')}</select>`;
      if (f.type === 'bool') return `<input id="${id}" type="checkbox" ${v ? 'checked' : ''}>`;
      if (f.type === 'int' || f.type === 'float') return `<input id="${id}" type="number" value="${v}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} step="${f.step || (f.type === 'int' ? 1 : 'any')}" class="${field}">`;
      if (f.type === 'color' && /^#[0-9a-fA-F]{6}$/.test(v)) return `<input id="${id}" type="color" value="${v}">`;
      return `<input id="${id}" type="text" value="${E(v)}" class="${field}">`;
    };
    const sum = [d.caps.running ? 'Posisi: ada' : 'Posisi: TIDAK ADA', d.caps.waiting ? 'Limit: ada' : 'Limit: tidak', d.caps.levels ? 'Level: ada' : 'Level: tidak', d.modes ? 'Tab: ' + d.modes.join(', ') : 'Tab: tidak ada'].join(' • ');
    const strs = d.fields.filter((f) => f.options);
    view.innerHTML = head(E(d.title), 'list') + `
      <p class="text-[11px] text-amber-300 mb-1">${E(sum)}</p>
      ${note ? `<p class="text-[11px] text-success mb-3">${E(note)}</p>` : ''}
      <p id="sc-msg" class="text-xs text-danger mb-3">${E(msg)}</p>
      <div class="glass-card p-4 mb-4">
        <p class="text-xs text-white font-bold mb-2">Tab strategi</p>
        <select id="sc-mode" class="${field}">
          <option value="auto" ${d.modeInput === 'auto' ? 'selected' : ''}>Otomatis (Scalping/Intraday/Swing jika ada)</option>
          <option value="none" ${d.modeInput === 'none' ? 'selected' : ''}>Tanpa tab</option>
          ${strs.map((f) => `<option value="${E(f.name)}" ${d.modeInput === f.name ? 'selected' : ''}>Pakai input: ${E(f.title)}</option>`).join('')}
        </select>
        <p class="text-xs text-white font-bold mt-4 mb-2">Jumlah candle</p>
        <input id="sc-bars" type="number" min="100" max="5000" value="${d.bars}" class="${field}">
        <p class="text-[10px] text-muted mt-1">Tidak bisa melebihi jumlah candle yang dikirim EA (bawaan 1000).</p>
      </div>
      ${groups.map((g) => `
        <p class="text-[11px] text-muted uppercase tracking-widest mb-2 mt-4">${E(g)}</p>
        <div class="glass-card p-3 flex flex-col gap-3">${d.fields.filter((f) => (f.group || 'Umum') === g).map((f) => `
          <div class="flex items-center justify-between gap-3">
            <div class="text-xs text-white">${E(f.title)}${f.tooltip ? `<p class="text-[10px] text-muted">${E(f.tooltip)}</p>` : ''}</div>
            <div class="shrink-0 w-36">${ctl(f)}</div>
          </div>`).join('')}</div>`).join('')}
      <div class="flex gap-2 mt-6 mb-10">${btn('save-set', 'Simpan')}${btn('reset', 'Pulihkan default', 'bg-gray-700')}${btn('list', 'Batal', 'bg-gray-700')}</div>`;
  }

  async function saveSettings() {
    const settings = {};
    for (const f of cur.fields) {
      const el = document.getElementById('f-' + f.name);
      if (!el) continue;
      const v = f.type === 'bool' ? el.checked : (f.type === 'int' || f.type === 'float') ? Number(el.value) : el.value;
      if (v !== f.def) settings[f.name] = v;
    }
    const r = await call('/admin/save', { id: cur.id, settings, bars: Number(document.getElementById('sc-bars').value), modeInput: document.getElementById('sc-mode').value });
    if (!r.ok) { msg = r.error || 'Gagal menyimpan.'; document.getElementById('sc-msg').textContent = msg; return; }
    msg = ''; showSettings(r, 'Tersimpan. Script sedang dihitung ulang.');
  }

  view.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const [act, id] = b.dataset.act.split(':');
    msg = '';
    if (act === 'list') return showList();
    if (act === 'new') return showEditor({});
    if (act === 'code') return showEditor(await call('/admin/script?id=' + id));
    if (act === 'settings') return showSettings(await call('/admin/script?id=' + id));
    if (act === 'del') { if (confirm('Hapus script ini?')) { await call('/admin/delete', { id }); showList(); } return; }
    if (act === 'reset') { cur.settings = {}; return showSettings(cur); }
    if (act === 'save-set') return saveSettings();
    if (act === 'save-code') {
      const title = document.getElementById('sc-title').value, source = document.getElementById('sc-src').value;
      const m = document.getElementById('sc-msg'); m.textContent = 'Menguji script...';
      const r = await call('/admin/save', { id: cur.id, title, source });
      if (!r.ok) { msg = r.error || 'Gagal.'; m.textContent = msg; return; }
      showSettings(r, 'Script lolos pengujian. Atur setelan di bawah lalu Simpan.');
    }
  });
})();
