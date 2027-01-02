;

/* Caderno Cirúrgico — ecrã de entrada. Carregar no <head> do index.html. */
(() => {
  const URL_KEY = 'caderno_cirurgico_gas_url_v1';
  const TOKEN_KEY = 'cc_token';
  const getToken = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
  const clearToken = () => { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); };
  const nativeFetch = window.fetch.bind(window);

  // Todos os pedidos à Apps Script seguem por POST, com o token no corpo (nunca no URL)
  window.fetch = async (input, opts = {}) => {
    const url = String(input && input.url || input);
    if (!url.startsWith('https://script.google.com/')) return nativeFetch(input, opts);
    const body = opts.body ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
    const res = await nativeFetch(url.split('?')[0], post({ ...body, token: getToken() }));
    const data = await res.clone().json().catch(() => ({}));
    if (data.error === 'TOKEN_INVALIDO') { clearToken(); show('A sessão expirou. Introduza o token.'); }
    return res;
  };

  function post(body) {
    return { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) };
  }

  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (_) { return []; } };

  const css = `
  #ccAuth .row{display:flex;gap:8px;align-items:stretch}#ccAuth .row input{flex:1;min-width:0}
  #ccAuth button.mini{width:auto;margin-top:6px;background:var(--bg-subtle);color:var(--text-secondary);font-size:12px;padding:0 12px}
  #ccAuth{position:fixed;inset:0;z-index:100;display:flex;overflow:auto;padding:24px;background:radial-gradient(circle at 50% 0,var(--accent-soft),transparent 60%),var(--bg-app);color:var(--text-primary)}
  #ccAuth form{margin:auto;width:100%;max-width:360px;background:var(--bg-card);border:1px solid var(--border-color);border-radius:24px;padding:36px 30px;box-shadow:var(--shadow-hover)}
  #ccAuth .logo{width:48px;height:48px;margin:0 auto 18px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(135deg,#2563eb,#1e40af);color:#fff;font-size:28px;line-height:1}
  #ccAuth h1{font-size:20px;font-weight:700;letter-spacing:-.02em;text-align:center;margin:0}
  #ccAuth .sub{font-size:13px;color:var(--text-muted);text-align:center;margin:4px 0 26px}
  #ccAuth label{display:block;font-size:12px;font-weight:600;color:var(--text-secondary);margin:0 0 14px}
  #ccAuth input[type=password],#ccAuth input[type=url]{display:block;width:100%;margin-top:6px;padding:11px 13px;border-radius:12px;border:1px solid var(--border-strong);background:var(--bg-input);color:var(--text-primary);font-size:16px;font-weight:400}
  #ccAuth input:focus{outline:2px solid var(--accent);outline-offset:1px}
  #ccAuth details{margin-bottom:16px;font-size:12px;color:var(--text-muted)}
  #ccAuth summary{cursor:pointer;margin-bottom:12px}
  #ccAuth button{width:100%;border:0;border-radius:12px;padding:12px;font-weight:600;font-size:14px;cursor:pointer;background:var(--accent);color:#fff}
  #ccAuth button:disabled{opacity:.6}
  #ccAuth .cancel{background:transparent;color:var(--text-muted);margin-top:6px}
  #ccAuth .msg{min-height:18px;margin:12px 0 0;font-size:12px;text-align:center;color:#dc2626}`;

  function lock(on) {
    [...document.body.children].forEach(el => { if (el.id !== 'ccAuth') el.inert = on; });
  }

  function show(message = '', canCancel = false) {
    if (!document.body || document.getElementById('ccAuth')) return;
    const el = document.createElement('div');
    el.id = 'ccAuth';
          el.innerHTML = `
      <form>
        <div class="logo" aria-hidden="true">+</div>
        <h1>Caderno Cirúrgico</h1>
        <p class="sub">Acesso reservado · Bloco Operatório</p>
        <label>Token de acesso<span class="row"><input type="password" name="token" required autocomplete="current-password" placeholder="••••••••"><button type="button" class="mini" data-eye>Ver</button></span></label>
        <label>Link da Web App<span class="row"><input type="url" name="url" required placeholder="https://script.google.com/…/exec"><button type="button" class="mini" data-paste>Colar</button></span></label>
        <details><summary>Mudar a folha de cálculo</summary>
          <label>Link da folha (opcional)<input type="url" name="sheet" placeholder="https://docs.google.com/spreadsheets/d/…"></label></details>
        <button type="submit">Entrar</button>
        ${canCancel ? '<button type="button" class="cancel">Cancelar</button>' : ''}
        <p class="msg" role="alert"></p>
      </form>`;
    document.body.appendChild(el);
    lock(true);

    const f = el.querySelector('form');
    const msg = el.querySelector('.msg');
    msg.textContent = message;
    f.elements.url.value = localStorage.getItem(URL_KEY) || '';
    f.elements.token.value = canCancel ? getToken() : '';
    el.querySelector('details').open = !f.elements.url.value || canCancel;
    el.querySelector('[data-eye]').onclick = e => { f.elements.token.type = f.elements.token.type === 'password' ? 'text' : 'password'; e.target.textContent = f.elements.token.type === 'password' ? 'Ver' : 'Ocultar'; };
    el.querySelector('[data-paste]').onclick = async () => { try { f.elements.url.value = (await navigator.clipboard.readText()).trim(); } catch (_) { f.elements.url.focus(); msg.textContent = 'Cole o link manualmente no campo.'; } };
    const cancel = el.querySelector('.cancel');
    if (cancel) cancel.onclick = () => { el.remove(); lock(false); };

    f.onsubmit = async (e) => {
      e.preventDefault();
      const url = f.elements.url.value.trim();
      if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
        el.querySelector('details').open = true;
        msg.textContent = 'Indique o URL da Web App, terminado em /exec.';
        return;
      }
      // mesmo link e token: desbloqueia sem rede
      if (!canCancel && !f.elements.sheet.value.trim() && getToken() && f.elements.token.value.trim() === getToken() && url === localStorage.getItem(URL_KEY)) { el.remove(); lock(false); window.ccUnlocked?.(); return; }
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'A verificar…'; msg.textContent = '';
      try {
        const token = f.elements.token.value.trim();
        const res = await nativeFetch(url, post({ action: 'login', token, sheetUrl: f.elements.sheet.value.trim() }));
        let data = await res.json();
        if (!data.ok) throw new Error(data.error === 'TOKEN_INVALIDO' ? 'Token incorreto.' : data.error);
        if (!data.counts) throw new Error('A Web App ainda usa a versão antiga do código.');
        clearToken();
        localStorage.setItem(TOKEN_KEY, token);
        sessionStorage.setItem('cc_fresh', '1');
        localStorage.setItem(URL_KEY, url);
        // Folha nova: esquecer o que já foi enviado, para os dados locais não se perderem
        if (f.elements.sheet.value.trim()) localStorage.removeItem('cc_known:' + url);
        location.reload();
      } catch (err) {
        msg.textContent = err.message === 'Failed to fetch' ? 'Sem ligação. Verifique a rede e o URL.' : err.message;
        btn.disabled = false; btn.textContent = 'Entrar';
      }
    };
    f.elements.token.focus();
  }
  window.ccShow = show;

  document.addEventListener('DOMContentLoaded', () => {
    document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
    const config = document.getElementById('configView');
    config.insertAdjacentHTML('afterbegin', `<div class="flex flex-wrap gap-2">
      <button type="button" id="ccEdit" class="macos-card px-3.5 py-2 rounded-xl text-sm font-medium">Ligação à folha</button>
      <button type="button" id="ccLogout" class="macos-card px-3.5 py-2 rounded-xl text-sm font-medium">Terminar sessão</button></div>`);
    document.getElementById('ccEdit').onclick = () => show('', true);
    document.getElementById('ccLogout').onclick = () => { clearToken(); location.reload(); };
    if (!getToken()) show();
  });
})();
