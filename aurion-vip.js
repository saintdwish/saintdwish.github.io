// VIP Zone AURION: pair + TF + Scalping/Intraday/Swing (hasil dalam R). Dimuat SETELAH teknikal-ui.js.
(function () {
  const API = 'https://appeasing-rental-compacter.ngrok-free.dev';
  const NGH = { 'ngrok-skip-browser-warning': 'true' };
  const PAIRS = ['XAUUSD', 'NASDAQ'], TFS = ['5', '15'];
  const MODE = { SCALPING: 'Scalping', INTRADAY: 'Intraday', SWING: 'Swing' };
  let pair = localStorage.getItem('avip_pair'), tf = localStorage.getItem('avip_tf');
  if (!PAIRS.includes(pair)) pair = 'XAUUSD';
  if (!TFS.includes(tf)) tf = '5';
  let tab = 'MAPPING', data = null, ok = true, lvOpen = false;

  const view = document.getElementById('view-vip');
  const sc = document.getElementById('signal-content');
  const strat = view.querySelector('.tab-container');
  const oldTab = document.getElementById('tab-teknikal');
  if (oldTab) oldTab.style.display = 'none';

  const mkRow = (items, fmt) => {
    const d = document.createElement('div');
    d.className = 'tab-container mb-3 glass-card';
    d.innerHTML = items.map((v) => `<div class="tab-btn flex-1" data-v="${v}">${fmt(v)}</div>`).join('');
    return d;
  };
  const pairRow = mkRow(PAIRS, (v) => v), tfRow = mkRow(TFS, (v) => 'M' + v);
  strat.before(pairRow, tfRow);

  function paint() {
    [[pairRow, pair], [tfRow, tf]].forEach(([r, cur]) => r.querySelectorAll('.tab-btn').forEach((b) => {
      b.className = 'tab-btn flex-1 ' + (b.dataset.v === cur ? 'tab-active' : 'tab-inactive');
    }));
    tfRow.style.display = MODE[tab] ? '' : 'none';
  }
  pairRow.onclick = tfRow.onclick = (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    if (e.currentTarget === pairRow) { pair = b.dataset.v; localStorage.setItem('avip_pair', pair); }
    else { tf = b.dataset.v; localStorage.setItem('avip_tf', tf); }
    window.switchEATab(tab);
  };
  sc.addEventListener('toggle', (e) => { lvOpen = e.target.open; }, true);

  const f = (v) => (v == null ? '-' : Number(v).toFixed(2));
  const R = (n) => (n > 0 ? '+' : '') + Math.round(n * 100) / 100 + 'R';
  const col = (s) => (s === 'BUY' ? 'text-success' : 'text-danger');
  const none = (t) => `<p class="text-sm text-muted pl-2">${t}</p>`;
  const head = (t) => `<h2 class="text-[13px] text-white mb-3 font-bold uppercase tracking-widest border-l-2 border-amber-500 pl-2">${t}</h2>`;

  const runCard = (s) => `
    <div class="glass-card p-4 ${s.side === 'BUY' ? 'card-running-buy' : 'card-running-sell'}">
      <div class="flex justify-between items-start gap-2">
        <div><p class="${col(s.side)} font-bold text-[15px]">${s.side} <span class="text-white font-normal text-sm">@ ${f(s.entry)}</span></p>
          <p class="text-danger font-bold text-xs mt-1">STOP LOSS (SL) : ${f(s.sl)}</p></div>
        <div class="text-right text-[11px] shrink-0 text-gray-200">${[1, 2, 3].map((i) =>
          `<p>TP ${i}: ${f(s['tp' + i])}${s.tpHit >= i ? ' <i class="fa-solid fa-check text-success"></i>' : ''}</p>`).join('')}</div>
      </div></div>`;
  const waitCard = (s) => `
    <div class="glass-card p-4">
      <p class="${col(s.side)} font-bold text-[15px]">${s.side} <span class="text-white font-normal text-sm">Limit ${f(s.entry)}</span></p>
      <p class="text-danger font-bold text-xs mt-1">STOP LOSS (SL) : ${f(s.sl)}</p></div>`;

  function render() {
    if (!MODE[tab]) return;
    let status = '', body = '';
    if (!ok) status = '<span class="text-danger">○ Terputus, menyambung ulang. Data di bawah mungkin tertinggal.</span>';
    else if (!data) status = '<span class="text-muted">Memuat...</span>';
    else if (data.denied) status = '<span class="text-danger">Akses VIP diperlukan.</span>';
    else if (!data.updated) status = '<span class="text-muted">Menunggu data pertama dari server.</span>';
    else if (data.error) status = '<span class="text-danger">Error: ' + escHtml(data.error) + '</span>';
    else if (Date.now() - data.updated > 20 * 60e3) status = '<span class="text-danger">Data tertinggal, MT5 mungkin tidak terhubung.</span>';
    else status = '<span class="text-success">● Live</span>';

    const d = data && data.updated && !data.error ? data : {};
    const lv = d.levels || {}, t = d.today || { profit: 0, sl: 0, totalR: 0, history: [] };
    const levels = [['SUPPORT', lv.support, 'BUY'], ['RESISTANCE', lv.resistance, 'SELL']].filter((x) => x[1] != null);
    body = `
      <p class="text-[10px] mb-4 pl-2">${status}</p>
      ${head('SEDANG RUNNING')}<div class="flex flex-col gap-3 mb-6">${d.running ? runCard(d.running) : none('Tidak ada posisi running.')}</div>
      ${head('WAITING')}<div class="flex flex-col gap-2 mb-6">${d.waiting ? waitCard(d.waiting) : none('Tidak ada sinyal waiting.')}</div>
      <details class="glass-card p-4 mb-6" ${lvOpen ? 'open' : ''}>
        <summary class="text-xs text-white font-bold uppercase tracking-widest cursor-pointer">Level dipantau (${levels.length})</summary>
        ${levels.map(([n, v, s]) => `<p class="text-xs text-gray-300 mt-2"><span class="${col(s)} font-bold">${n}</span> ${f(v)}</p>`).join('')}
      </details>
      <div class="glass-card p-4 mb-8">
        <h3 class="text-sm text-white mb-3 font-bold uppercase tracking-widest">Hari Ini</h3>
        <p class="text-xs text-gray-300 mb-3">Profit <span class="text-success">${t.profit}</span> • SL <span class="text-danger">${t.sl}</span> • Total <span class="text-white font-bold">${R(t.totalR)}</span></p>
        ${t.history.slice().reverse().map((h) => `
          <div class="flex justify-between text-sm py-2 border-b border-[#d97706]/20">
            <span class="text-gray-300">${new Date(h.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} • ${escHtml(h.side)}</span>
            <span class="${h.r > 0 ? 'text-success' : h.r < 0 ? 'text-danger' : 'text-muted'}">${h.r === 0 ? 'BE' : R(h.r)}</span>
          </div>`).join('') || '<p class="text-xs text-muted">Belum ada riwayat hari ini.</p>'}
      </div>`;
    sc.innerHTML = body;
  }

  let ws = null, retry = 1000;
  const curKey = () => pair + '|' + tf + '|' + MODE[tab];
  function sendSub() {
    if (ws && ws.readyState === 1 && MODE[tab]) ws.send(JSON.stringify({ type: 'auth', token: localStorage.getItem('sdw_token'), pair, tf, mode: MODE[tab] }));
  }
  function connect() {
    ws = new WebSocket(API.replace(/^http/, 'ws') + '/ws');
    ws.onopen = () => { retry = 1000; ok = true; sendSub(); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.type === 'denied') { data = { denied: true }; ok = true; render(); }
      else if (m.type === 'data' && MODE[tab] && m.key === curKey()) { data = m.data; ok = true; render(); }
    };
    ws.onclose = () => { ok = false; render(); setTimeout(connect, retry); retry = Math.min(retry * 2, 30000); };
  }

  const prev = window.switchEATab;
  window.switchEATab = function (source) {
    tab = source; data = null;
    prev(source);
    if (oldTab) oldTab.className = 'tab-btn tab-inactive';
    if (source === 'MAPPING' && pair === 'NASDAQ') {
      document.getElementById('mapping-content').classList.add('hidden');
      sc.classList.remove('hidden');
      sc.innerHTML = '<p class="text-sm text-muted text-center py-10">Mapping NASDAQ belum tersedia.</p>';
    } else if (MODE[source]) { render(); sendSub(); }
    paint();
  };
  paint();
  connect();

  // Notifikasi: kunci VAPID diambil dari server baru, jadi tidak perlu diedit di dashboard.html
  window.requestNotifPermission = async function (toggle) {
    const url = API, token = localStorage.getItem('sdw_token');
    try {
      const reg = await navigator.serviceWorker.ready;
      if (!toggle.checked) {
        const s = await reg.pushManager.getSubscription();
        if (s) { await fetch(url + '/unsubscribe', { method: 'POST', headers: NGH, body: JSON.stringify({ endpoint: s.endpoint }) }); await s.unsubscribe(); }
        return;
      }
      if (!('PushManager' in window)) throw new Error('Di iPhone, buka lewat Add to Home Screen dulu.');
      if ((await Notification.requestPermission()) !== 'granted') throw new Error('Izin notifikasi ditolak.');
      const { key } = await (await fetch(url + '/vapid-public-key', { headers: NGH })).json();
      const old = await reg.pushManager.getSubscription();
      if (old) await old.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
      const r = await fetch(url + '/subscribe', { method: 'POST', headers: NGH, body: JSON.stringify({ token, sub }) });
      if (!r.ok) throw new Error('Akun belum VIP atau server tidak merespons.');
    } catch (e) {
      toggle.checked = false;
      alert('Notifikasi gagal: ' + e.message);
    }
  };
})();

// Memuat menu Script (khusus admin)
(function () { const s = document.createElement('script'); s.src = 'aurion-script.js'; document.body.appendChild(s); })();
