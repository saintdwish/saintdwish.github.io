// Tab TEKNIKAL di VIP Zone: data masuk lewat WebSocket, tanpa polling.
(function () {
  const STYLES = { scalping: 'SCALPING', intraday: 'INTRADAY', swing: 'SWING' };
  const OPEN_RUN = ['running', 'BE', 'BE2'];
  const setups = new Map();
  let history = [], price = null, vip = false, shownLimit = 5, showAll = false, showWatch = false;
  let style = localStorage.getItem('atk_style') || 'intraday';
  if (!STYLES[style]) style = 'intraday';
  let ws = null, retry = 1000, live = false, lastMsg = 0;

  // ---------- pasang tab & panel ----------
  const tabs = document.querySelector('#view-vip .tab-container');
  const tab = document.createElement('div');
  tab.id = 'tab-teknikal'; tab.className = 'tab-btn tab-inactive'; tab.textContent = 'TEKNIKAL';
  tab.onclick = () => switchEATab('TEKNIKAL');
  tabs.insertBefore(tab, tabs.children[1] || null);

  const panel = document.createElement('div');
  panel.id = 'teknikal-content'; panel.className = 'hidden';
  panel.innerHTML = `
    <div class="tab-container mb-3 glass-card" id="atk-styles">
      ${Object.entries(STYLES).map(([k, v]) => `<div class="tab-btn flex-1" data-style="${k}">${v}</div>`).join('')}
    </div>
    <p class="text-[10px] text-muted mb-4 pl-2" id="atk-conn">Menghubungkan...</p>
    <h2 class="text-[13px] text-white mb-3 font-bold uppercase tracking-widest border-l-2 border-amber-500 pl-2">SEDANG RUNNING</h2>
    <div class="flex flex-col gap-3 mb-6" id="atk-running"></div>
    <h2 class="text-[13px] text-white mb-3 font-bold uppercase tracking-widest border-l-2 border-amber-500 pl-2">WAITING</h2>
    <div class="flex flex-col gap-2 mb-6" id="atk-waiting"></div>
    <div class="glass-card p-4 mb-6" id="atk-watching"></div>
    <div class="glass-card p-4 mb-8">
      <h3 class="text-sm text-white mb-3 font-bold uppercase tracking-widest">Hari Ini</h3>
      <div id="atk-recap"></div>
    </div>`;
  document.getElementById('signal-content').after(panel);

  panel.querySelector('#atk-styles').addEventListener('click', e => {
    const b = e.target.closest('[data-style]');
    if (!b) return;
    style = b.dataset.style; showAll = false; localStorage.setItem('atk_style', style); render();
  });
  panel.addEventListener('click', e => {
    if (e.target.closest('[data-more]')) { showAll = !showAll; render(); }
    if (e.target.closest('[data-watch]')) { showWatch = !showWatch; render(); }
  });

  const baseSwitch = switchEATab;
  window.switchEATab = function (source) {
    const mine = source === 'TEKNIKAL';
    baseSwitch(source);
    tab.className = 'tab-btn ' + (mine ? 'tab-active' : 'tab-inactive');
    panel.classList.toggle('hidden', !mine);
    if (mine) { document.getElementById('signal-content').classList.add('hidden'); render(); }
  };

  // ---------- tampilan ----------
  const f = v => v == null ? '-' : Number(v).toFixed(2);
  const esc = v => escHtml(v);
  const sign = n => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10);
  const side = s => s.direction === 'BUY' ? 'text-success' : 'text-danger';
  const empty = t => `<p class="text-sm text-muted pl-2">${t}</p>`;
  const dist = s => price ? Math.abs(price.bid - (s.entry ?? s.level)) : 0;

  function card(s) {
    const running = OPEN_RUN.includes(s.status);
    const bg = running ? (s.direction === 'BUY' ? 'card-running-buy' : 'card-running-sell') : '';
    const tp = i => `<p class="text-gray-200">TP ${i}: ${f(s['tp' + i])} ${s.tp_hit >= i ? '<i class="fa-solid fa-check text-success ml-1"></i>' : ''}</p>`;
    const stop = s.status === 'BE' ? `SL VIRTUAL (entry) : ${f(s.vsl)}` : s.status === 'BE2' ? `SL VIRTUAL (TP1) : ${f(s.vsl)}` : `STOP LOSS (SL) : ${f(s.sl)}`;
    return `
      <div class="glass-card p-4 ${bg}">
        <div class="flex justify-between items-start gap-2">
          <div>
            <p class="${side(s)} font-bold text-[15px]">${esc(s.direction)} <span class="text-white font-normal text-sm">Limit ${f(s.entry)}</span></p>
            <p class="text-danger font-bold text-xs mt-1">${stop}</p>
            <p class="text-[10px] text-muted mt-2">${esc(s.status.toUpperCase())} • level ${f(s.level)} (${esc(s.level_tf)}) • ${s.pattern === 'mini_bos' ? 'Mini BOS' : 'Rejection'}</p>
          </div>
          <div class="text-right text-[11px] shrink-0">${tp(1)}${tp(2)}${tp(3)}</div>
        </div>
      </div>`;
  }

  function render() {
    panel.querySelectorAll('[data-style]').forEach(b => {
      b.className = 'tab-btn flex-1 ' + (b.dataset.style === style ? 'tab-active' : 'tab-inactive');
    });
    const conn = document.getElementById('atk-conn');
    conn.textContent = live ? '● Live' : '○ Terputus, menyambung ulang. Data di bawah mungkin tertinggal.';
    conn.className = 'text-[10px] mb-4 pl-2 ' + (live ? 'text-success' : 'text-danger');

    const mine = [...setups.values()].filter(s => s.style === style);
    const running = mine.filter(s => OPEN_RUN.includes(s.status));
    const waiting = mine.filter(s => s.status === 'waiting').sort((a, b) => dist(a) - dist(b));
    const watching = mine.filter(s => s.status === 'watching').sort((a, b) => dist(a) - dist(b));
    const limit = shownLimit > 0 && !showAll ? shownLimit : waiting.length;

    document.getElementById('atk-running').innerHTML = running.map(card).join('') || empty('Tidak ada posisi running.');
    document.getElementById('atk-waiting').innerHTML = (waiting.slice(0, limit).map(card).join('') || empty('Tidak ada sinyal waiting.'))
      + (shownLimit > 0 && waiting.length > shownLimit
        ? `<button data-more class="text-xs text-amber-300 py-2">${showAll ? 'Ringkas' : `Lihat ${waiting.length - shownLimit} lainnya`}</button>` : '');
    document.getElementById('atk-watching').innerHTML = `
      <button data-watch class="w-full text-left text-xs text-white font-bold uppercase tracking-widest">Level dipantau (${watching.length}) ${showWatch ? '▲' : '▼'}</button>`
      + (showWatch ? watching.map(s => `
        <p class="text-xs text-gray-300 mt-2"><span class="${side(s)} font-bold">${esc(s.direction)}</span> ${f(s.zone_lo)} - ${f(s.zone_hi)} <span class="text-muted">(${esc(s.level_tf)}${s.touched_t ? ', menunggu konfirmasi' : ''})</span></p>`).join('') : '');

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const done = history.filter(s => s.style === style && new Date(s.closed_at) >= today);
    const profit = done.filter(s => s.result_pips > 0).reduce((a, s) => a + s.result_pips, 0);
    const loss = done.filter(s => s.result_pips < 0).reduce((a, s) => a + s.result_pips, 0);
    const real = done.reduce((a, s) => a + s.realized_pips, 0);
    document.getElementById('atk-recap').innerHTML = `
      <p class="text-xs text-gray-300 mb-1">Profit <span class="text-success">${sign(profit)}</span> • SL <span class="text-danger">${sign(loss)}</span> • Total <span class="text-white font-bold">${sign(profit + loss)} pips</span></p>
      <p class="text-[10px] text-muted mb-3">Jika keluar di SL virtual (tanpa partial close): ${sign(real)} pips</p>`
      + (done.slice(0, 20).map(s => `
        <div class="flex justify-between text-sm py-2 border-b border-[#d97706]/20">
          <span class="text-gray-300">${esc(s.direction)} Limit ${f(s.entry)}</span>
          <span class="${s.result_pips > 0 ? 'text-success' : 'text-danger'}">${sign(s.result_pips)} • ${esc(s.status)}</span>
        </div>`).join('') || '<p class="text-xs text-muted">Belum ada riwayat hari ini.</p>');
  }

  // Bentuk yang dipahami rekap lama di halaman Dashboard
  function recapItems() {
    return history.map(s => ({
      source: 'AURION', arah: s.direction, entry: s.entry, tp1: s.tp1, pips: s.result_pips, waktu: s.closed_at,
      status: s.status.endsWith('(BE)') ? 'BE' + s.status[2] : s.status
    }));
  }

  function showPrice(p) {
    price = p;
    const el = document.getElementById('goldPrice'), chgEl = document.getElementById('priceChange');
    if (!el) return;
    const prev = parseFloat(el.innerText), chg = prev > 0 ? ((p.bid - prev) / p.bid) * 100 : 0;
    el.innerText = p.bid.toFixed(3);
    if (chgEl && chg !== 0) {
      chgEl.innerText = (chg > 0 ? '+' : '') + chg.toFixed(2) + ' %';
      chgEl.className = 'text-sm font-medium mt-1 ' + (chg > 0 ? 'text-success' : 'text-danger');
    }
  }

  let queued = false;
  function refresh(recap) {
    if (recap) renderDashboardCombined();
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  }

  // ---------- WebSocket ----------
  function connect() {
    const token = localStorage.getItem('sdw_token');
    if (!token) return;
    ws = new WebSocket(API_URL_VPS.replace(/^http/, 'ws') + '/ws/teknikal');
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token }));
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      lastMsg = Date.now(); retry = 1000;
      if (m.type === 'snapshot') {
        live = true; vip = m.vip; shownLimit = m.waitingShown;
        setups.clear(); m.setups.forEach(s => setups.set(s.id, s));
        history = m.history;
        if (m.price) showPrice(m.price);
        refresh(true);
      } else if (m.type === 'price') {
        showPrice(m);
      } else if (m.type === 'setup') {
        const s = m.setup, closed = !['watching', 'waiting', ...OPEN_RUN].includes(s.status);
        if (closed) {
          setups.delete(s.id);
          if (s.status !== 'expired') history = [s, ...history.filter(x => x.id !== s.id)];
        } else setups.set(s.id, s);
        refresh(closed);
      }
    };
    ws.onclose = () => {
      live = false; refresh(false);
      setTimeout(connect, retry); retry = Math.min(retry * 2, 30000);
    };
  }

  window.AurionTK = { recapItems, priceIsLive: () => live && Date.now() - lastMsg < 15000 };
  connect();
  render();
})();
