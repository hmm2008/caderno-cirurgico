
    const STORAGE_KEYS = {
      RECORDS: 'caderno_cirurgico_records_v5',
      HABITS: 'caderno_cirurgico_habits_v5',
      MATERIAL: 'caderno_cirurgico_material_v1',
      SPECIALTIES: 'caderno_cirurgico_specialties_v5',
      SCRIPT_URL: 'caderno_cirurgico_gas_url_v1',
      SYNC_QUEUE: 'caderno_cirurgico_sync_queue_v1',
      LAST_SYNC: 'caderno_cirurgico_last_sync_v1',
      THEME: 'caderno_cirurgico_theme_v1'
    };

    const NEW_SPECIALTY_VALUE = '__NOVA_ESPECIALIDADE__';

    const DEFAULT_SPECIALTIES = [
      'Ortopedia', 'Cirurgia Geral', 'Urologia', 'Otorrinolaringologia',
      'Ginecologia / Obstetrícia', 'Cirurgia Vascular', 'Neurocirurgia',
      'Oftalmologia', 'Cirurgia Plástica', 'Cirurgia Pediátrica'
    ];

    const DEMO_SURGEON_HABITS = [
      {
        cirurgiao: 'Dr. André Martins',
        especialidade: 'Ortopedia',
        habitos: 'Luvas: Biogel nº 7.5 (dupla luva em artroplastias e ligamentoplastias).\nMesa de instrumentação: Prefere mesa de preparação de enxertos montada à esquerda.\nEquipamentos: Torre artroscópica 4K a 50 mmHg; garrote pneumático sempre com proteção tubular dupla.\nEncerramento: Fio Vicryl 1 para fáscia, Vicryl 2-0 subcutâneo e Monocryl 3-0 intradérmico.',
        atualizacao: '2026-12-05'
      }
    ];

    const DEMO_RECORDS = [
      {
        id: 'REC-DEMO-01',
        dataRegisto: '2026-12-05',
        hospital: 'CUF Coimbra',
        especialidade: 'Ortopedia',
        cirurgiao: 'Dr. André Martins',
        abordagemOuVia: 'Artroscopia',
        cirurgia: 'Reconstrução do Ligamento Cruzado Anterior (LCA)',
        posicionamento: 'Decúbito dorsal, suporte lateral coxa, garrote 300 mmHg',
        duracao: '75 min',
        materiais: [
          { nome: 'Sistema Suspensão Cortical Femoral (EndoButton)', qtd: '1', nota: 'Loop 15/20mm' },
          { nome: 'Parafuso Interferência Bioabsorvível', qtd: '1', nota: '8x25mm / 9x25mm' },
          { nome: 'Lâmina Shaver Torpedo', qtd: '1', nota: '4.5mm' },
          { nome: 'Ponteira Radiofrequência 90°', qtd: '1', nota: 'Aspiração integrada' },
          { nome: 'Fio Ultrabraid nº 2', qtd: '2', nota: 'Preparação enxerto' }
        ],
        fotos: [],
        resumoCirurgia: 'Colheita de tendões semitendinoso e gracilis. Túnel femoral transportal e túnel tibial a 55°. Fixação cortical femoral e parafuso interferência tibial.',
        notas: 'Verificar disponibilidade de brocas canuladas de 4.5mm e 7 a 9mm antes da indução anestésica.',
        tags: 'joelho, artroscopia, lca, desportiva'
      }
    ];

    const RICH_FIELD_IDS = [
      'matAnestesia', 'matPosicionamento', 'matInstrumental',
      'matArmazem', 'matEsterilizacao', 'matImplantes',
      'matFios', 'matPenso', 'matObservacoes'
    ];

    let state = {
      activeNav: 'cirurgias',
      records: [],
      materialRecords: [],
      surgeonHabits: [],
      specialties: [],
      formPhotos: [],
      syncQueue: [],
      scriptUrl: localStorage.getItem(STORAGE_KEYS.SCRIPT_URL) || '',
      lastSync: localStorage.getItem(STORAGE_KEYS.LAST_SYNC) || '',
      isSyncing: false,
      activeDetailId: null,
      activeMaterialDetailId: null,
      pendingDeleteId: null,
      pendingDeleteType: 'cirurgias',
      viewFilters: {
        cirurgias: { q: '', hospital: '', specialty: '', surgeon: '', sort: 'date-desc' },
        material: { q: '', hospital: '', specialty: '', surgeon: '', sort: 'date-desc' }
      },
      pdfZoom: 'fit',
      currentPage: 1,
      pageSize: 12,
      viewMode: 'cards'
    };

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    function generateId(prefix = 'REC') {
      return prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    }
    function todayISO() { return new Date().toLocaleDateString('sv-SE'); }
    function nowISO() { return new Date().toISOString(); }
    function formatDatePT(iso) {
      if (!iso) return '—';
      const parts = String(iso).split('-');
      return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
    }
    function formatTimePT(iso) {
      if (!iso) return 'Nunca';
      try {
        const d = new Date(iso);
        return d.toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      } catch (_) { return iso; }
    }
    function escapeHTML(str) {
      if (str === null || str === undefined) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }
    function normalizeKey(str) { return String(str || '').trim().toLowerCase(); }

    /* ==========================================================================
       EDITORES RICOS (ENTER PARÁGRAFOS, BOLINHAS, NÚMEROS, NEGRITO, ITÁLICO)
       ========================================================================== */
    function initRichEditors() {
      $$('[data-rich-field]').forEach(container => {
        const id = container.dataset.richField;
        const label = container.dataset.label;
        const placeholder = container.dataset.placeholder || '';
        container.innerHTML = `
          <label class="block text-xs font-semibold mb-1" style="color: var(--text-secondary);">${escapeHTML(label)}</label>
          <div class="rich-editor-wrap">
            <div class="rich-toolbar" role="toolbar" aria-label="Formatação de ${escapeHTML(label)}">
              <button type="button" class="rich-btn" data-cmd="bold" title="Negrito"><strong>N</strong></button>
              <button type="button" class="rich-btn" data-cmd="italic" title="Itálico"><em>I</em></button>
              <span class="w-px h-4 mx-0.5" style="background: var(--border-color);"></span>
              <button type="button" class="rich-btn" data-cmd="insertUnorderedList" title="Lista com bolinhas">• Lista</button>
              <button type="button" class="rich-btn" data-cmd="insertOrderedList" title="Lista numerada">1. Lista</button>
              <span class="w-px h-4 mx-0.5" style="background: var(--border-color);"></span>
              <button type="button" class="rich-btn" data-cmd="removeFormat" title="Limpar formatação">Limpar</button>
            </div>
            <div id="${id}" class="rich-content" contenteditable="true" data-placeholder="${escapeHTML(placeholder)}"></div>
          </div>
        `;
        const editor = container.querySelector('.rich-content');
        container.querySelectorAll('.rich-btn').forEach(btn => {
          btn.addEventListener('mousedown', (e) => {
            e.preventDefault(); // mantém foco no editor
            editor.focus();
            document.execCommand(btn.dataset.cmd, false, null);
          });
        });
      });
    }

    function sanitizeRichHTML(raw) {
      if (!raw) return '';
      const str = String(raw).trim();
      if (!str) return '';
      // Se for texto simples antigo (sem tags HTML), converte quebras de linha em <p>
      const hasTags = /<\/?(p|br|ul|ol|li|b|strong|i|em|div|span)\b/i.test(str);
      if (!hasTags) {
        return str.split(/\r?\n/).map(line => `<p>${escapeHTML(line) || '<br>'}</p>`).join('');
      }
      const parser = new DOMParser();
      const doc = parser.parseFromString(str, 'text/html');
      const allowed = new Set(['P', 'BR', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'U', 'DIV']);
      function clean(node) {
        if (node.nodeType === Node.TEXT_NODE) return escapeHTML(node.textContent);
        if (node.nodeType !== Node.ELEMENT_NODE) return '';
        const tag = node.tagName.toUpperCase();
        const inner = Array.from(node.childNodes).map(clean).join('');
        if (!allowed.has(tag)) return inner;
        if (tag === 'BR') return '<br>';
        const lower = tag.toLowerCase();
        return `<${lower}>${inner}</${lower}>`;
      }
      return Array.from(doc.body.childNodes).map(clean).join('');
    }

    function stripHTML(raw) {
      return raw ? new DOMParser().parseFromString(String(raw), 'text/html').body.textContent.trim() : '';
    }

    function setRichValue(id, value) {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = sanitizeRichHTML(value || '');
    }

    function getRichValue(id) {
      const el = document.getElementById(id);
      if (!el) return '';
      const plain = stripHTML(el.innerHTML);
      if (!plain) return '';
      return sanitizeRichHTML(el.innerHTML);
    }

    function showToast(message, type = 'default') {
      const container = $('#toastContainer');
      const el = document.createElement('div');
      const bgClass = type === 'success' ? 'bg-emerald-600 text-white' : type === 'error' ? 'bg-red-600 text-white' : 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900';
      el.className = `${bgClass} px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium shadow-lg pointer-events-auto transition-opacity duration-200 max-w-xs`;
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 3000);
    }

    function setSyncStatus(status, label) {
      const dots = [$('#syncDot'), $('#sidebarSyncDot')].filter(Boolean);
      const texts = [$('#syncStatusText'), $('#sidebarSyncText')].filter(Boolean);
      dots.forEach(dot => {
        dot.className = 'w-2 h-2 rounded-full';
        if (status === 'synced') dot.classList.add('bg-emerald-500');
        else if (status === 'syncing') dot.classList.add('bg-blue-500', 'animate-pulse-dot');
        else if (status === 'error') dot.classList.add('bg-red-500');
        else dot.classList.add('bg-amber-500');
      });
      texts.forEach(t => { t.textContent = label; });
      const cfgState = $('#cfgSyncState');
      if (cfgState) cfgState.textContent = label;
      const cfgQueue = $('#cfgQueueCount');
      if (cfgQueue) cfgQueue.textContent = `${state.syncQueue.length} pendentes`;
      const cfgLast = $('#cfgLastSync');
      if (cfgLast) cfgLast.textContent = formatTimePT(state.lastSync);
      const qBadge = $('#sidebarQueueBadge');
      if (qBadge) {
        if (state.syncQueue.length > 0) {
          qBadge.textContent = state.syncQueue.length;
          qBadge.classList.remove('hidden');
        } else {
          qBadge.classList.add('hidden');
        }
      }
    }

    function saveCurrentViewFilters() {
      if (state.activeNav === 'cirurgias' || state.activeNav === 'material') {
        state.viewFilters[state.activeNav] = {
          q: $('#searchInput').value,
          hospital: $('#filterHospital').value,
          specialty: $('#filterSpecialty').value,
          surgeon: $('#filterSurgeon').value,
          sort: $('#sortSelect').value
        };
      }
    }
    function restoreViewFilters(view) {
      const f = state.viewFilters[view] || { q: '', hospital: '', specialty: '', surgeon: '', sort: 'date-desc' };
      $('#searchInput').value = f.q;
      $('#filterHospital').value = f.hospital;
      $('#filterSpecialty').value = f.specialty;
      $('#filterSurgeon').value = f.surgeon;
      $('#sortSelect').value = f.sort;
    }

    function switchNav(view) {
      saveCurrentViewFilters();
      state.activeNav = view;
      state.currentPage = 1;
      if (view === 'cirurgias' || view === 'material') restoreViewFilters(view);
      $$('[data-nav]').forEach(btn => btn.classList.toggle('active', btn.dataset.nav === view));
      $('#listView').classList.add('hidden');
      $('#medicosView').classList.add('hidden');
      $('#configView').classList.add('hidden');

      if (view === 'cirurgias') {
        $('#listView').classList.remove('hidden');
        $('#btnNewRecord').classList.remove('hidden');
        $('#pageTitle').textContent = 'Registos Cirúrgicos';
        $('#pageSubtitle').textContent = 'Protocolos técnicos, materiais e preferências';
        $('#btnNewRecordLabel').textContent = 'Novo Registo';
        renderCards();
      } else if (view === 'material') {
        $('#listView').classList.remove('hidden');
        $('#btnNewRecord').classList.remove('hidden');
        $('#pageTitle').textContent = 'Material por Cirurgia';
        $('#pageSubtitle').textContent = 'Anestesia, instrumental, armazém, implantes e penso';
        $('#btnNewRecordLabel').textContent = 'Novo Material';
        renderCards();
      } else if (view === 'medicos') {
        $('#medicosView').classList.remove('hidden');
        $('#btnNewRecord').classList.add('hidden');
        $('#pageTitle').textContent = 'Médicos & Hábitos Gerais';
        $('#pageSubtitle').textContent = 'Preferências transversais por cirurgião';
        renderSurgeonHabitsList();
      } else if (view === 'config') {
        $('#configView').classList.remove('hidden');
        $('#btnNewRecord').classList.add('hidden');
        $('#pageTitle').textContent = 'Configurações';
        $('#pageSubtitle').textContent = 'Sincronização Google Sheets, cópias e aparência';
        $('#appsScriptUrlInput').value = state.scriptUrl;
        setSyncStatus(state.scriptUrl ? (state.isSyncing ? 'syncing' : 'synced') : 'local', state.scriptUrl ? 'Configurado' : 'Modo Local');
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    function loadLocalData() {
      try {
        const rawRecords = localStorage.getItem(STORAGE_KEYS.RECORDS);
        if (rawRecords) state.records = JSON.parse(rawRecords);
        else { state.records = [...DEMO_RECORDS]; saveLocalRecords(); }

        const rawHabits = localStorage.getItem(STORAGE_KEYS.HABITS);
        if (rawHabits) state.surgeonHabits = JSON.parse(rawHabits);
        else { state.surgeonHabits = [...DEMO_SURGEON_HABITS]; saveLocalHabits(); }

        const rawMaterial = localStorage.getItem(STORAGE_KEYS.MATERIAL);
        state.materialRecords = rawMaterial ? JSON.parse(rawMaterial) : [];

        const rawQueue = localStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
        state.syncQueue = rawQueue ? JSON.parse(rawQueue) : [];

        const rawSpecs = localStorage.getItem(STORAGE_KEYS.SPECIALTIES);
        mergeSpecialtiesList(rawSpecs ? JSON.parse(rawSpecs) : []);
      } catch (e) {
        state.records = [...DEMO_RECORDS];
        state.surgeonHabits = [...DEMO_SURGEON_HABITS];
        state.materialRecords = [];
        state.syncQueue = [];
        mergeSpecialtiesList([]);
      }
    }

    function saveLocalRecords() {
      try { localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(state.records)); }
      catch (_) { showToast('Aviso: limite de memória local atingido (reduza o nº de fotos).', 'error'); }
    }
    function saveLocalMaterial() {
      try { localStorage.setItem(STORAGE_KEYS.MATERIAL, JSON.stringify(state.materialRecords)); }
      catch (_) { showToast('Aviso: limite de memória local atingido ao guardar materiais.', 'error'); }
    }
    function saveLocalHabits() {
      try { localStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(state.surgeonHabits)); }
      catch (_) { showToast('Aviso: limite de memória local atingido ao guardar hábitos.', 'error'); }
    }
    function saveSyncQueue() { try { localStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(state.syncQueue)); } catch (_) {} }

    function enqueueSync(type, data) {
      const entityKey = (opType, opData) => {
        if (!opData) return '';
        if (opType === 'upsertRecord' || opType === 'deleteRecord') return `record:${opData.id || ''}`;
        if (opType === 'upsertMaterial' || opType === 'deleteMaterial') return `material:${opData.id || ''}`;
        if (opType === 'upsertHabit' || opType === 'deleteHabit') return `habit:${normalizeKey(opData.cirurgiao)}`;
        return '';
      };
      const key = entityKey(type, data);
      if (key) {
        state.syncQueue = state.syncQueue.filter(op => entityKey(op.type, op.data) !== key);
      }
      state.syncQueue.push({ opId: generateId('OP'), type, data, timestamp: nowISO() });
      saveSyncQueue();
      setSyncStatus(state.scriptUrl ? 'syncing' : 'local', state.scriptUrl ? 'Pendente...' : 'Modo Local');
      if (state.scriptUrl && navigator.onLine) syncWithCloud(true);
    }

    function mergeSpecialtiesList(extraList = []) {
      const set = new Set(DEFAULT_SPECIALTIES);
      extraList.forEach(s => { if (s && String(s).trim()) set.add(String(s).trim()); });
      state.records.forEach(r => { if (r.especialidade && r.especialidade.trim()) set.add(r.especialidade.trim()); });
      state.materialRecords.forEach(m => { if (m.especialidade && m.especialidade.trim()) set.add(m.especialidade.trim()); });
      state.surgeonHabits.forEach(h => { if (h.especialidade && h.especialidade.trim()) set.add(h.especialidade.trim()); });
      state.specialties = Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
      try { localStorage.setItem(STORAGE_KEYS.SPECIALTIES, JSON.stringify(state.specialties)); } catch (_) {}
    }

    async function addNewSpecialty(name) {
      const clean = String(name || '').trim();
      if (!clean) return '';
      const existing = state.specialties.find(s => normalizeKey(s) === normalizeKey(clean));
      if (existing) return existing;
      state.specialties.push(clean);
      state.specialties.sort((a, b) => a.localeCompare(b, 'pt'));
      try { localStorage.setItem(STORAGE_KEYS.SPECIALTIES, JSON.stringify(state.specialties)); } catch (_) {}
      return clean;
    }

    function findSurgeonHabit(surgeonName) {
      const key = normalizeKey(surgeonName);
      if (!key) return null;
      return state.surgeonHabits.find(h => normalizeKey(h.cirurgiao) === key) || null;
    }

    function upsertSurgeonHabit(cirurgiao, especialidade, habitos, queueSync = true) {
      const cleanName = String(cirurgiao || '').trim();
      const cleanHabits = String(habitos || '').trim();
      if (!cleanName) return;
      const idx = state.surgeonHabits.findIndex(h => normalizeKey(h.cirurgiao) === normalizeKey(cleanName));
      if (!cleanHabits) {
        if (idx !== -1) {
          state.surgeonHabits.splice(idx, 1);
          saveLocalHabits();
          if (queueSync) enqueueSync('deleteHabit', { cirurgiao: cleanName });
        }
        return;
      }
      const entry = {
        cirurgiao: cleanName,
        especialidade: String(especialidade || '').trim() || (idx !== -1 ? state.surgeonHabits[idx].especialidade : ''),
        habitos: cleanHabits,
        atualizacao: todayISO()
      };
      if (idx !== -1) state.surgeonHabits[idx] = entry;
      else state.surgeonHabits.unshift(entry);
      saveLocalHabits();
      if (queueSync) enqueueSync('upsertHabit', entry);
    }

    function normalizeMaterials(mat) {
      if (Array.isArray(mat)) return mat;
      if (typeof mat === 'string' && mat.trim()) {
        try { const parsed = JSON.parse(mat); if (Array.isArray(parsed)) return parsed; }
        catch (_) { return mat.split(/\n|;/).map(s => s.trim()).filter(Boolean).map(nome => ({ nome, qtd: '1', nota: '' })); }
      }
      return [];
    }
    function normalizePhotos(photos) {
      if (Array.isArray(photos)) return photos;
      if (typeof photos === 'string' && photos.trim()) {
        try { const parsed = JSON.parse(photos); if (Array.isArray(parsed)) return parsed; } catch (_) { return []; }
      }
      return [];
    }

    async function testCloudConnection() {
      const url = $('#appsScriptUrlInput').value.trim();
      const box = $('#syncTestResult');
      box.classList.remove('hidden', 'bg-emerald-500/10', 'border-emerald-500/30', 'text-emerald-700', 'bg-red-500/10', 'border-red-500/30', 'text-red-700');
      state.scriptUrl = url;
      localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, url);
      if (!url) {
        setSyncStatus('local', 'Modo Local');
        box.textContent = 'URL removido. A aplicação está em modo exclusivamente local.';
        box.classList.add('bg-amber-500/10', 'border-amber-500/30', 'text-amber-700');
        return;
      }
      setSyncStatus('syncing', 'A testar...');
      try {
        const res = await cloudFetch(`${url}?action=ping`, { method: 'GET', redirect: 'follow' });
        const data = await res.json();
        if (!data.ok && data.status !== 'ok') throw new Error(data.error || 'Resposta inválida');
        box.textContent = 'Ligação ao Google Sheets confirmada! A sincronizar dados...';
        box.classList.add('bg-emerald-500/10', 'border-emerald-500/30', 'text-emerald-700');
        await syncWithCloud(false);
      } catch (err) {
        setSyncStatus('error', 'Erro na ligação');
        box.textContent = `Falha na ligação: ${err.message}. Verifique se o URL termina em /exec e se a Web App está publicada como "Qualquer pessoa".`;
        box.classList.add('bg-red-500/10', 'border-red-500/30', 'text-red-700');
      }
    }

    // O token e o formato do pedido são tratados pelo ecrã de entrada (no <head>)
    const cloudFetch = (url, opts) => fetch(url, opts);

    const itemKey = (type, d) => /Habit$/.test(type) ? 'h:' + normalizeKey(d.cirurgiao) : d.id;

    async function syncWithCloud(silent = false) {
      if (!state.scriptUrl) { setSyncStatus('local', 'Modo Local'); return; }
      if (state.isSyncing) return;
      state.isSyncing = true;
      setSyncStatus('syncing', 'A sincronizar...');
      let again = false;
      try {
        // Itens locais que a nuvem desconhece (primeira ligação, importação) são enviados
        const knownKey = 'cc_known:' + state.scriptUrl;
        const known = new Set(JSON.parse(localStorage.getItem(knownKey) || '[]'));
        const queued = new Set(state.syncQueue.map(o => itemKey(o.type, o.data)));
        const add = (type, data) => {
          const k = itemKey(type, data);
          if (!known.has(k) && !queued.has(k)) state.syncQueue.push({ opId: generateId('OP'), type, data });
        };
        state.records.filter(r => r.id !== 'REC-DEMO-01').forEach(r => add('upsertRecord', r));
        state.materialRecords.forEach(m => add('upsertMaterial', m));
        state.surgeonHabits.filter(h => h.habitos !== DEMO_SURGEON_HABITS[0].habitos).forEach(h => add('upsertHabit', h));
        saveSyncQueue();

        const ops = [...state.syncQueue];
        const res = ops.length
          ? await cloudFetch(state.scriptUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'batchSync', operations: ops }) })
          : await cloudFetch(state.scriptUrl + '?action=getAll');
        const remote = await res.json();
        if (!remote.ok) throw new Error(remote.error);

        const sent = new Set(ops.map(o => o.opId));
        state.syncQueue = state.syncQueue.filter(o => !sent.has(o.opId));
        saveSyncQueue();
        // Houve alterações durante o envio: não substituir os dados locais, repetir
        if (state.syncQueue.length) { again = true; return; }

        state.records = remote.records.map(r => ({ ...r, materiais: normalizeMaterials(r.materiais), fotos: normalizePhotos(r.fotos) }));
        state.materialRecords = remote.materialRecords;
        state.surgeonHabits = remote.surgeonHabits;
        saveLocalRecords(); saveLocalMaterial(); saveLocalHabits();
        localStorage.setItem(knownKey, JSON.stringify([
          ...remote.records.map(r => r.id), ...remote.materialRecords.map(m => m.id),
          ...remote.surgeonHabits.map(h => itemKey('upsertHabit', h))
        ]));
        mergeSpecialtiesList(state.specialties);
        state.lastSync = nowISO();
        localStorage.setItem(STORAGE_KEYS.LAST_SYNC, state.lastSync);
        setSyncStatus('synced', 'Sincronizado');
        refreshUI();
        if (!silent) showToast('Sincronizado com o Google Sheets.', 'success');
      } catch (err) {
        setSyncStatus('error', 'Erro (Local)');
        if (!silent) showToast('Falha na sincronização: ' + err.message, 'error');
      } finally {
        state.isSyncing = false;
        if (again) setTimeout(() => syncWithCloud(silent), 0);
      }
    }

    async function forcePushAllToCloud() {
      if (!state.scriptUrl) { showToast('Configure primeiro o URL do Apps Script.', 'error'); return; }
      const ops = [];
      state.records.forEach(r => ops.push({ type: 'upsertRecord', data: r }));
      state.materialRecords.forEach(m => ops.push({ type: 'upsertMaterial', data: m }));
      state.surgeonHabits.forEach(h => ops.push({ type: 'upsertHabit', data: h }));
      state.syncQueue = ops;
      saveSyncQueue();
      await syncWithCloud(false);
    }

    function compressImageFile(file, maxWidth = 820, quality = 0.72) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            let width = img.width, height = img.height;
            const f = Math.min(1, maxWidth / Math.max(width, height)); // limita também fotos ao alto
            width = Math.round(width * f); height = Math.round(height * f);
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          };
          img.onerror = reject;
          img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    function renderFormPhotos() {
      const container = $('#formPhotosGrid');
      if (!state.formPhotos.length) {
        container.innerHTML = `<div id="emptyPhotoDropzone" class="col-span-full py-5 px-4 rounded-xl text-center text-xs cursor-pointer transition hover:bg-blue-500/10" style="color: var(--text-secondary);">Ainda sem fotografias neste registo. Clique aqui ou em <strong>"Escolher / Tirar Fotos"</strong>.</div>`;
        const dz = $('#emptyPhotoDropzone');
        if (dz) dz.addEventListener('click', () => $('#fieldPhotosInput').click());
        return;
      }
      container.innerHTML = state.formPhotos.map((photo, idx) => `
        <div class="macos-subtle rounded-xl p-2.5 border flex flex-col gap-2" style="border-color: var(--border-color);">
          <div class="relative aspect-video rounded-lg overflow-hidden bg-black/10">
            <img src="${photo.dataUrl}" alt="Pré-visualização ${idx + 1}" class="w-full h-full object-cover" />
            <button type="button" data-remove-photo="${idx}" aria-label="Remover fotografia"
              class="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/70 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center transition cursor-pointer">✕</button>
          </div>
          <input type="text" data-photo-caption="${idx}" value="${escapeHTML(photo.legenda || '')}"
            placeholder="Legenda (ex.: Mesa de instrumentação...)"
            class="macos-input w-full px-2.5 py-1.5 rounded-lg text-xs" />
        </div>`).join('');
    }

    function openLightbox(dataUrl, caption) {
      $('#lightboxImage').src = dataUrl;
      $('#lightboxCaption').textContent = caption || 'Fotografia do Registo';
      openModal('photoLightboxModal');
    }

    async function saveRecord(recordData, surgeonHabitsText, isEdit) {
      recordData.updatedAt = nowISO();
      if (isEdit) {
        const idx = state.records.findIndex(r => r.id === recordData.id);
        if (idx !== -1) state.records[idx] = recordData;
      } else { state.records.unshift(recordData); }
      await addNewSpecialty(recordData.especialidade);
      upsertSurgeonHabit(recordData.cirurgiao, recordData.especialidade, surgeonHabitsText, true);
      saveLocalRecords();
      refreshUI();
      closeModal('formModal');
      enqueueSync('upsertRecord', recordData);
      showToast(isEdit ? 'Registo atualizado.' : 'Novo registo guardado.', 'success');
    }

    async function saveMaterialRecord(matData, isEdit) {
      matData.updatedAt = nowISO();
      if (isEdit) {
        const idx = state.materialRecords.findIndex(m => m.id === matData.id);
        if (idx !== -1) state.materialRecords[idx] = matData;
      } else { state.materialRecords.unshift(matData); }
      await addNewSpecialty(matData.especialidade);
      saveLocalMaterial();
      refreshUI();
      closeModal('materialFormModal');
      enqueueSync('upsertMaterial', matData);
      showToast(isEdit ? 'Protocolo de material atualizado.' : 'Novo protocolo de material guardado.', 'success');
    }

    function deleteRecord(id) {
      state.records = state.records.filter(r => r.id !== id);
      saveLocalRecords(); refreshUI(); closeModal('confirmModal'); closeModal('detailModal');
      enqueueSync('deleteRecord', { id });
      showToast('Registo eliminado.');
    }

    function deleteMaterialRecord(id) {
      state.materialRecords = state.materialRecords.filter(m => m.id !== id);
      saveLocalMaterial(); refreshUI(); closeModal('confirmModal'); closeModal('materialDetailModal');
      enqueueSync('deleteMaterial', { id });
      showToast('Protocolo de material eliminado.');
    }

    function addMaterialRow(item = { nome: '', qtd: '1', nota: '' }) {
      const container = $('#materialsRowsContainer');
      const row = document.createElement('div');
      row.className = 'grid grid-cols-12 gap-2 items-center material-row';
      row.innerHTML = `
        <input type="text" data-field="nome" placeholder="Material / Implante" value="${escapeHTML(item.nome)}"
          class="macos-input col-span-12 sm:col-span-5 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm" />
        <input type="text" data-field="qtd" placeholder="Qtd." value="${escapeHTML(item.qtd || '1')}"
          class="macos-input col-span-4 sm:col-span-2 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm" />
        <input type="text" data-field="nota" placeholder="Ref. / Tamanho / Nota" value="${escapeHTML(item.nota || '')}"
          class="macos-input col-span-6 sm:col-span-4 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm" />
        <button type="button" aria-label="Remover item"
          class="col-span-2 sm:col-span-1 py-1.5 rounded-lg bg-red-500/15 text-red-600 hover:bg-red-600 hover:text-white text-xs font-bold transition cursor-pointer">✕</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        row.remove();
        if (container.children.length === 0) addMaterialRow();
      });
      container.appendChild(row);
    }

    function getMaterialsFromForm() {
      const items = [];
      $$('#materialsRowsContainer .material-row').forEach(row => {
        const nome = row.querySelector('[data-field="nome"]').value.trim();
        const qtd = row.querySelector('[data-field="qtd"]').value.trim();
        const nota = row.querySelector('[data-field="nota"]').value.trim();
        if (nome) items.push({ nome, qtd: qtd || '1', nota });
      });
      return items;
    }

    function renderSpecialtyFormSelect(selectedValue = '') {
      const select = $('#fieldSpecialtySelect');
      const sortedSpec = [...state.specialties].sort((a, b) => a.localeCompare(b, 'pt'));
      select.innerHTML =
        `<option value="">Selecione a especialidade...</option>` +
        sortedSpec.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('') +
        `<option value="${NEW_SPECIALTY_VALUE}">+ Nova especialidade...</option>`;
      if (selectedValue) select.value = selectedValue;
      $('#newSpecialtyWrapper').classList.add('hidden');
      $('#fieldNewSpecialtyInput').value = '';
    }

    function populateFilterOptions() {
      const surgeons = new Set(), hospitals = new Set();
      state.records.forEach(r => { if (r.cirurgiao) surgeons.add(r.cirurgiao.trim()); if (r.hospital) hospitals.add(r.hospital.trim()); });
      state.materialRecords.forEach(m => { if (m.cirurgiao) surgeons.add(m.cirurgiao.trim()); if (m.hospital) hospitals.add(m.hospital.trim()); });
      state.surgeonHabits.forEach(h => { if (h.cirurgiao) surgeons.add(h.cirurgiao.trim()); });

      const sortedSpec = [...state.specialties].sort((a, b) => a.localeCompare(b, 'pt'));
      const sortedSurg = Array.from(surgeons).sort((a, b) => a.localeCompare(b, 'pt'));
      const sortedHosp = Array.from(hospitals).sort((a, b) => a.localeCompare(b, 'pt'));

      $('#specialtySuggestions').innerHTML = sortedSpec.map(s => `<option value="${escapeHTML(s)}">`).join('');
      $('#surgeonSuggestions').innerHTML = sortedSurg.map(s => `<option value="${escapeHTML(s)}">`).join('');
      $('#hospitalSuggestions').innerHTML = sortedHosp.map(h => `<option value="${escapeHTML(h)}">`).join('');

      const curHosp = $('#filterHospital').value;
      $('#filterHospital').innerHTML = `<option value="">Todos os hospitais</option>` + sortedHosp.map(h => `<option value="${escapeHTML(h)}">${escapeHTML(h)}</option>`).join('');
      $('#filterHospital').value = curHosp;

      const curSpec = $('#filterSpecialty').value;
      $('#filterSpecialty').innerHTML = `<option value="">Todas as especialidades</option>` + sortedSpec.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('');
      $('#filterSpecialty').value = curSpec;

      const curSurg = $('#filterSurgeon').value;
      $('#filterSurgeon').innerHTML = `<option value="">Todos os cirurgiões</option>` + sortedSurg.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('');
      $('#filterSurgeon').value = curSurg;
    }

    function getFilteredRecords(sourceList, isMaterial) {
      const q = $('#searchInput').value.trim().toLowerCase();
      const hosp = $('#filterHospital').value;
      const spec = $('#filterSpecialty').value;
      const surg = $('#filterSurgeon').value;
      const sort = $('#sortSelect').value;

      const filtered = sourceList.filter(r => {
        if (hosp && (r.hospital || '') !== hosp) return false;
        if (spec && r.especialidade !== spec) return false;
        if (surg && r.cirurgiao !== surg) return false;
        if (q) {
          let hay = '';
          if (isMaterial) {
            hay = [r.cirurgia, r.especialidade, r.cirurgiao, r.hospital, stripHTML(r.anestesia), stripHTML(r.posicionamento), stripHTML(r.instrumental), stripHTML(r.materialArmazem), stripHTML(r.materialEsterilizacao), stripHTML(r.implantes), stripHTML(r.fiosSutura), stripHTML(r.penso), stripHTML(r.observacoes)].join(' ').toLowerCase();
          } else {
            const matStr = (r.materiais || []).map(m => `${m.nome} ${m.nota}`).join(' ');
            const habitObj = findSurgeonHabit(r.cirurgiao);
            hay = [r.cirurgia, r.especialidade, r.cirurgiao, r.hospital, r.abordagemOuVia, r.posicionamento, r.duracao, matStr, r.resumoCirurgia, r.notas, r.tags, habitObj ? habitObj.habitos : ''].join(' ').toLowerCase();
          }
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      filtered.sort((a, b) => {
        if (sort === 'date-desc') return (b.dataRegisto || '').localeCompare(a.dataRegisto || '');
        if (sort === 'date-asc') return (a.dataRegisto || '').localeCompare(b.dataRegisto || '');
        if (sort === 'surgery-asc') return (a.cirurgia || '').localeCompare(b.cirurgia || '', 'pt');
        if (sort === 'specialty-asc') return (a.especialidade || '').localeCompare(b.especialidade || '', 'pt');
        return 0;
      });
      return filtered;
    }

    function updateNavCounts() {
      $('#navCountCirurgias').textContent = state.records.length;
      $('#navCountMaterial').textContent = state.materialRecords.length;
      $('#navCountMedicos').textContent = state.surgeonHabits.length;
    }

    function updateViewModeUI() {
      $$('.view-mode-btn').forEach(btn => {
        const active = btn.dataset.viewMode === state.viewMode;
        btn.classList.toggle('macos-card', active);
        btn.classList.toggle('font-semibold', active);
        btn.classList.toggle('font-medium', !active);
        btn.style.color = active ? 'var(--text-primary)' : 'var(--text-secondary)';
      });
    }

    function renderCards() {
      updateNavCounts();
      updateViewModeUI();
      const grid = $('#recordsGrid');
      const pagBar = $('#paginationBar');
      const isMat = state.activeNav === 'material';
      const allItems = getFilteredRecords(isMat ? state.materialRecords : state.records, isMat);
      const total = allItems.length;
      const isList = state.viewMode === 'list';

      grid.className = isList
        ? 'flex flex-col gap-2.5'
        : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';

      const size = state.pageSize === 'all' ? total || 1 : Number(state.pageSize) || 12;
      const totalPages = Math.max(1, Math.ceil(total / size));
      if (state.currentPage > totalPages) state.currentPage = totalPages;
      if (state.currentPage < 1) state.currentPage = 1;

      const startIdx = state.pageSize === 'all' ? 0 : (state.currentPage - 1) * size;
      const items = state.pageSize === 'all' ? allItems : allItems.slice(startIdx, startIdx + size);

      $('#resultsCount').textContent = total === 0
        ? '0 registos encontrados'
        : `${total} ${total === 1 ? 'registo encontrado' : 'registos encontrados'}${totalPages > 1 ? ` • a mostrar ${startIdx + 1}–${startIdx + items.length}` : ''}`;

      if (pagBar) {
        if (total > 0 && state.pageSize !== 'all' && totalPages > 1) {
          pagBar.classList.remove('hidden');
          $('#paginationInfo').textContent = `Página ${state.currentPage} de ${totalPages}`;
          $('#btnPagePrev').disabled = state.currentPage <= 1;
          $('#btnPageNext').disabled = state.currentPage >= totalPages;
        } else {
          pagBar.classList.add('hidden');
        }
      }

      if (!items.length) {
        grid.className = 'grid grid-cols-1';
        grid.innerHTML = `
          <div class="col-span-full macos-card rounded-2xl p-12 text-center border-dashed">
            <h3 class="text-base font-bold mb-1">${isMat ? 'Sem protocolos de material' : 'Nenhum registo encontrado'}</h3>
            <p class="text-xs sm:text-sm" style="color: var(--text-muted);">${isMat ? 'Clique em "Novo Material" para criar o primeiro protocolo.' : 'Crie um novo registo técnico ou limpe os filtros atuais.'}</p>
          </div>`;
        return;
      }

      if (isMat) {
        if (isList) {
          grid.innerHTML = items.map(m => {
            const filledFields = [m.anestesia, m.posicionamento, m.instrumental, m.materialArmazem, m.materialEsterilizacao, m.implantes, m.fiosSutura, m.penso, m.observacoes].filter(v => stripHTML(v)).length;
            return `
              <article data-mat-id="${escapeHTML(m.id)}" tabindex="0" role="button" aria-label="Ver protocolo de ${escapeHTML(m.cirurgia)}"
                class="material-card macos-card rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">${escapeHTML(m.especialidade)}</span>
                    <h3 class="text-sm font-bold truncate">${escapeHTML(m.cirurgia)}</h3>
                  </div>
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs" style="color: var(--text-secondary);">
                    ${m.hospital ? `<span class="font-medium text-blue-600 dark:text-blue-400">${escapeHTML(m.hospital)}</span>` : ''}
                    ${m.cirurgiao ? `<span>${escapeHTML(m.cirurgiao)}</span>` : ''}
                    <span style="color: var(--text-muted);">${formatDatePT(m.dataRegisto)}</span>
                    <span class="font-semibold">${filledFields}/9 secções</span>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" data-mat-action="edit" data-mat-id="${escapeHTML(m.id)}" class="macos-subtle px-2.5 py-1 rounded-lg text-xs font-medium hover:opacity-80 cursor-pointer">Editar</button>
                </div>
              </article>`;
          }).join('');
          return;
        }
        grid.innerHTML = items.map(m => {
          const filledFields = [m.anestesia, m.posicionamento, m.instrumental, m.materialArmazem, m.materialEsterilizacao, m.implantes, m.fiosSutura, m.penso, m.observacoes].filter(v => stripHTML(v)).length;
          const anestPlain = stripHTML(m.anestesia);
          return `
            <article data-mat-id="${escapeHTML(m.id)}" tabindex="0" role="button" aria-label="Ver protocolo de ${escapeHTML(m.cirurgia)}"
              class="material-card macos-card rounded-2xl p-5 flex flex-col justify-between gap-3.5 cursor-pointer">
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">${escapeHTML(m.especialidade)}</span>
                  <span class="text-xs" style="color: var(--text-muted);">${formatDatePT(m.dataRegisto)}</span>
                </div>
                <h3 class="text-base font-bold mt-2.5 leading-snug">${escapeHTML(m.cirurgia)}</h3>
                ${m.hospital ? `<div class="text-xs font-medium text-blue-600 dark:text-blue-400 mt-1">${escapeHTML(m.hospital)}</div>` : ''}
                ${m.cirurgiao ? `<div class="text-xs mt-1" style="color: var(--text-secondary);">${escapeHTML(m.cirurgiao)}</div>` : ''}
                ${anestPlain ? `<div class="mt-2"><span class="macos-subtle inline-block px-2 py-0.5 rounded text-xs line-clamp-1" style="color: var(--text-muted);">Anest.: ${escapeHTML(anestPlain)}</span></div>` : ''}
              </div>
              <div class="macos-subtle px-3 py-2 rounded-xl flex items-center justify-between text-xs">
                <span style="color: var(--text-secondary);">Secções preenchidas</span>
                <span class="font-bold">${filledFields} / 9</span>
              </div>
              <div class="pt-2.5 border-t flex justify-end gap-2" style="border-color: var(--border-color);">
                <button type="button" data-mat-action="edit" data-mat-id="${escapeHTML(m.id)}" class="macos-subtle px-2.5 py-1 rounded-lg text-xs font-medium hover:opacity-80 cursor-pointer">Editar</button>
              </div>
            </article>`;
        }).join('');
        return;
      }

      if (isList) {
        grid.innerHTML = items.map(r => {
          const matCount = (r.materiais || []).length;
          const photoCount = (r.fotos || []).length;
          const hasHabits = Boolean(findSurgeonHabit(r.cirurgiao));
          return `
            <article data-id="${escapeHTML(r.id)}" tabindex="0" role="button" aria-label="Ver detalhes de ${escapeHTML(r.cirurgia)}"
              class="record-card macos-card rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300">${escapeHTML(r.especialidade)}</span>
                  <h3 class="text-sm font-bold truncate">${escapeHTML(r.cirurgia)}</h3>
                  ${hasHabits ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">★ Hábitos</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs" style="color: var(--text-secondary);">
                  ${r.hospital ? `<span class="font-medium text-emerald-700 dark:text-emerald-400">${escapeHTML(r.hospital)}</span>` : ''}
                  <span>${escapeHTML(r.cirurgiao)}</span>
                  <span style="color: var(--text-muted);">${formatDatePT(r.dataRegisto)}</span>
                  ${photoCount ? `<span class="text-blue-600 dark:text-blue-400 font-semibold">📷 ${photoCount}</span>` : ''}
                  <span class="font-semibold">${matCount} ${matCount === 1 ? 'item' : 'itens'}</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0" onclick="event.stopPropagation()">
                <button type="button" data-action="edit" data-id="${escapeHTML(r.id)}" class="macos-subtle px-2.5 py-1 rounded-lg text-xs font-medium hover:opacity-80 cursor-pointer">Editar</button>
              </div>
            </article>`;
        }).join('');
        return;
      }

      grid.innerHTML = items.map(r => {
        const matCount = (r.materiais || []).length;
        const photoCount = (r.fotos || []).length;
        const previewText = r.notas || r.resumoCirurgia || 'Sem notas adicionais registadas.';
        const tags = (r.tags || '').split(',').map(t => t.trim()).filter(Boolean);
        const hasHabits = Boolean(findSurgeonHabit(r.cirurgiao));
        return `
          <article data-id="${escapeHTML(r.id)}" tabindex="0" role="button" aria-label="Ver detalhes de ${escapeHTML(r.cirurgia)}"
            class="record-card macos-card rounded-2xl p-5 flex flex-col justify-between gap-3.5 cursor-pointer">
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300">${escapeHTML(r.especialidade)}</span>
                <span class="text-xs" style="color: var(--text-muted);">${formatDatePT(r.dataRegisto)}</span>
              </div>
              <h3 class="text-base font-bold mt-2.5 leading-snug">${escapeHTML(r.cirurgia)}</h3>
              ${r.hospital ? `<div class="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-1.5">${escapeHTML(r.hospital)}</div>` : ''}
              <div class="flex flex-wrap items-center justify-between gap-1.5 mt-1.5">
                <span class="text-xs sm:text-sm" style="color: var(--text-secondary);">${escapeHTML(r.cirurgiao)}</span>
                ${hasHabits ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">★ Hábitos</span>` : ''}
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${r.abordagemOuVia ? `<span class="macos-subtle inline-block px-2 py-0.5 rounded text-xs" style="color: var(--text-muted);">${escapeHTML(r.abordagemOuVia)}</span>` : ''}
                ${r.duracao ? `<span class="macos-subtle inline-block px-2 py-0.5 rounded text-xs" style="color: var(--text-muted);">⏱ ${escapeHTML(r.duracao)}</span>` : ''}
              </div>
            </div>
            <p class="text-xs sm:text-sm line-clamp-2" style="color: var(--text-secondary);">${escapeHTML(previewText)}</p>
            <div class="macos-subtle px-3 py-2 rounded-xl flex items-center justify-between text-xs">
              <span style="color: var(--text-secondary);">Materiais / Implantes</span>
              <div class="flex items-center gap-2.5">
                ${photoCount ? `<span class="text-blue-600 dark:text-blue-400 font-semibold">📷 ${photoCount}</span>` : ''}
                <span class="font-bold">${matCount} ${matCount === 1 ? 'item' : 'itens'}</span>
              </div>
            </div>
            ${tags.length ? `<div class="flex flex-wrap gap-1.5">${tags.map(t => `<span class="macos-subtle px-2 py-0.5 rounded-full text-[11px]" style="color: var(--text-muted);">#${escapeHTML(t)}</span>`).join('')}</div>` : ''}
            <div class="pt-2.5 border-t flex justify-end gap-2" style="border-color: var(--border-color);" onclick="event.stopPropagation()">
              <button type="button" data-action="edit" data-id="${escapeHTML(r.id)}" class="macos-subtle px-2.5 py-1 rounded-lg text-xs font-medium hover:opacity-80 cursor-pointer">Editar</button>
            </div>
          </article>`;
      }).join('');
    }

    function renderSurgeonHabitsList() {
      updateNavCounts();
      const container = $('#surgeonHabitsList');
      const query = $('#habitSearchInput').value.trim().toLowerCase();
      const list = state.surgeonHabits
        .filter(h => !query || `${h.cirurgiao} ${h.especialidade} ${h.habitos}`.toLowerCase().includes(query))
        .sort((a, b) => a.cirurgiao.localeCompare(b.cirurgiao, 'pt'));
      if (!list.length) {
        container.innerHTML = `<p class="col-span-full text-xs sm:text-sm py-8 text-center macos-card rounded-2xl" style="color: var(--text-muted);">Nenhum perfil de hábitos encontrado.</p>`;
        return;
      }
      container.innerHTML = list.map(h => `
        <div class="macos-card rounded-2xl p-4 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <strong class="text-sm">${escapeHTML(h.cirurgiao)}</strong>
              ${h.especialidade ? `<span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">${escapeHTML(h.especialidade)}</span>` : ''}
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-habit-edit="${escapeHTML(h.cirurgiao)}" class="macos-subtle px-2.5 py-1 rounded-lg text-xs font-medium hover:opacity-80 cursor-pointer">Editar</button>
              <button type="button" data-habit-del="${escapeHTML(h.cirurgiao)}" class="px-2.5 py-1 rounded-lg text-xs font-medium bg-red-500/15 text-red-600 hover:bg-red-600 hover:text-white transition cursor-pointer">Remover</button>
            </div>
          </div>
          <p class="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed" style="color: var(--text-secondary);">${escapeHTML(h.habitos)}</p>
        </div>`).join('');
    }

    function refreshUI() {
      populateFilterOptions();
      updateNavCounts();
      if (state.activeNav === 'medicos') renderSurgeonHabitsList();
      else if (state.activeNav === 'cirurgias' || state.activeNav === 'material') renderCards();
    }

    function openModal(id) { const el = document.getElementById(id); el.classList.remove('hidden'); el.classList.add('flex'); }
    function closeModal(id) { const el = document.getElementById(id); el.classList.add('hidden'); el.classList.remove('flex'); }

    function syncSurgeonHabitsFieldInForm() {
      const surgeonName = $('#fieldSurgeon').value;
      const existing = findSurgeonHabit(surgeonName);
      const statusEl = $('#surgeonHabitStatus');
      if (existing) { $('#fieldSurgeonHabits').value = existing.habitos; statusEl.textContent = 'Perfil carregado'; }
      else { if (statusEl.textContent === 'Perfil carregado') $('#fieldSurgeonHabits').value = '';
        statusEl.textContent = surgeonName.trim() ? 'Novo perfil de médico' : ''; }
    }

    function openRecordForm(record = null, isDuplicate = false) {
      $('#recordForm').reset();
      $('#materialsRowsContainer').innerHTML = '';
      state.formPhotos = [];
      if (record) {
        $('#formModalTitle').textContent = isDuplicate ? 'Duplicar Registo Cirúrgico' : 'Editar Registo Cirúrgico';
        $('#fieldId').value = isDuplicate ? '' : record.id;
        $('#fieldDate').value = isDuplicate ? todayISO() : (record.dataRegisto || todayISO());
        $('#fieldHospital').value = record.hospital || '';
        renderSpecialtyFormSelect(record.especialidade || '');
        $('#fieldSurgeon').value = record.cirurgiao || '';
        $('#fieldApproach').value = record.abordagemOuVia || '';
        $('#fieldSurgery').value = record.cirurgia || '';
        $('#fieldPositioning').value = record.posicionamento || '';
        $('#fieldDuration').value = record.duracao || '';
        $('#fieldSummary').value = record.resumoCirurgia || '';
        $('#fieldNotes').value = record.notas || '';
        $('#fieldTags').value = record.tags || '';
        state.formPhotos = normalizePhotos(record.fotos).map(p => ({ ...p }));
        renderFormPhotos();
        const existingHabit = findSurgeonHabit(record.cirurgiao);
        $('#fieldSurgeonHabits').value = existingHabit ? existingHabit.habitos : '';
        $('#surgeonHabitStatus').textContent = existingHabit ? 'Perfil carregado' : '';
        (record.materiais && record.materiais.length ? record.materiais : [{ nome: '', qtd: '1', nota: '' }]).forEach(m => addMaterialRow(m));
      } else {
        $('#formModalTitle').textContent = 'Novo Registo Cirúrgico';
        $('#fieldId').value = '';
        $('#fieldDate').value = todayISO();
        renderSpecialtyFormSelect('');
        $('#surgeonHabitStatus').textContent = '';
        renderFormPhotos();
        addMaterialRow();
      }
      openModal('formModal');
    }

    function openMaterialForm(item = null, isDuplicate = false) {
      $('#materialForm').reset();
      RICH_FIELD_IDS.forEach(id => setRichValue(id, ''));
      if (item) {
        $('#materialFormModalTitle').textContent = isDuplicate ? 'Duplicar Protocolo de Material' : 'Editar Protocolo de Material';
        $('#matId').value = isDuplicate ? '' : item.id;
        $('#matDate').value = isDuplicate ? todayISO() : (item.dataRegisto || todayISO());
        $('#matHospital').value = item.hospital || '';
        $('#matSpecialty').value = item.especialidade || '';
        $('#matSurgeon').value = item.cirurgiao || '';
        $('#matSurgery').value = item.cirurgia || '';
        setRichValue('matAnestesia', item.anestesia);
        setRichValue('matPosicionamento', item.posicionamento);
        setRichValue('matInstrumental', item.instrumental);
        setRichValue('matArmazem', item.materialArmazem);
        setRichValue('matEsterilizacao', item.materialEsterilizacao);
        setRichValue('matImplantes', item.implantes);
        setRichValue('matFios', item.fiosSutura);
        setRichValue('matPenso', item.penso);
        setRichValue('matObservacoes', item.observacoes);
      } else {
        $('#materialFormModalTitle').textContent = 'Novo Protocolo de Material por Cirurgia';
        $('#matId').value = '';
        $('#matDate').value = todayISO();
      }
      openModal('materialFormModal');
    }

    function openDetailModal(id) {
      const r = state.records.find(item => item.id === id);
      if (!r) return;
      state.activeDetailId = id;
      $('#detailSpecialty').textContent = r.especialidade;
      const hospBadge = $('#detailHospitalBadge');
      if (r.hospital) { hospBadge.textContent = r.hospital; hospBadge.classList.remove('hidden'); hospBadge.classList.add('inline-block'); }
      else { hospBadge.classList.add('hidden'); hospBadge.classList.remove('inline-block'); }
      $('#detailTitle').textContent = r.cirurgia;
      const surgeonHabit = findSurgeonHabit(r.cirurgiao);
      const photos = normalizePhotos(r.fotos);
      const matsHtml = (r.materiais && r.materiais.length)
        ? `<div class="overflow-x-auto"><table class="w-full text-left border-collapse text-xs sm:text-sm"><thead><tr class="border-b" style="border-color: var(--border-color); color: var(--text-muted);"><th class="py-2 pr-2 font-semibold w-8 text-center">Prep.</th><th class="py-2 pr-3 font-semibold">Material / Implante</th><th class="py-2 px-2 font-semibold w-16">Qtd.</th><th class="py-2 pl-2 font-semibold">Referência / Nota</th></tr></thead><tbody>${r.materiais.map((m, idx) => `<tr class="border-b last:border-b-0 transition-opacity" style="border-color: var(--border-color);"><td class="py-2 pr-2 text-center"><input type="checkbox" class="prep-check w-4 h-4 rounded accent-blue-600 cursor-pointer" data-idx="${idx}" /></td><td class="py-2 pr-3 font-medium prep-label">${escapeHTML(m.nome)}</td><td class="py-2 px-2">${escapeHTML(m.qtd || '1')}</td><td class="py-2 pl-2" style="color: var(--text-secondary);">${escapeHTML(m.nota || '—')}</td></tr>`).join('')}</tbody></table></div>`
        : `<p class="text-xs sm:text-sm" style="color: var(--text-muted);">Nenhum material registado.</p>`;
      const photosHtml = photos.length
        ? `<div class="macos-subtle rounded-xl p-4"><h4 class="text-xs font-bold uppercase tracking-wider mb-2.5" style="color: var(--text-muted);">Fotografias de Referência (${photos.length})</h4><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${photos.map((p, idx) => `<figure class="macos-card rounded-xl overflow-hidden cursor-zoom-in" data-lightbox-idx="${idx}"><div class="aspect-video bg-black/10 overflow-hidden"><img src="${p.dataUrl}" alt="${escapeHTML(p.legenda || 'Fotografia ' + (idx + 1))}" class="w-full h-full object-cover" /></div>${p.legenda ? `<figcaption class="px-3 py-2 text-xs font-medium">${escapeHTML(p.legenda)}</figcaption>` : ''}</figure>`).join('')}</div></div>`
        : '';
      $('#detailBody').innerHTML = `
        <div class="flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm" style="color: var(--text-secondary);">
          ${r.hospital ? `<div><strong>Hospital:</strong> ${escapeHTML(r.hospital)}</div>` : ''}
          <div><strong>Cirurgião:</strong> ${escapeHTML(r.cirurgiao)}</div>
          <div><strong>Data:</strong> ${formatDatePT(r.dataRegisto)}</div>
          ${r.abordagemOuVia ? `<div><strong>Abordagem/Via:</strong> ${escapeHTML(r.abordagemOuVia)}</div>` : ''}
          ${r.posicionamento ? `<div><strong>Posicionamento:</strong> ${escapeHTML(r.posicionamento)}</div>` : ''}
          ${r.duracao ? `<div><strong>Duração Est.:</strong> ${escapeHTML(r.duracao)}</div>` : ''}
        </div>
        ${surgeonHabit ? `<div class="rounded-xl p-4 bg-indigo-500/10 border border-indigo-500/25"><h4 class="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 mb-1.5">★ Hábitos &amp; Preferências Gerais — ${escapeHTML(surgeonHabit.cirurgiao)}</h4><p class="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">${escapeHTML(surgeonHabit.habitos)}</p></div>` : ''}
        <div class="macos-subtle rounded-xl p-4"><h4 class="text-xs font-bold uppercase tracking-wider mb-2.5" style="color: var(--text-muted);">Checklist de Materiais &amp; Equipamentos</h4>${matsHtml}</div>
        ${photosHtml}
        ${r.resumoCirurgia ? `<div class="macos-subtle rounded-xl p-4"><h4 class="text-xs font-bold uppercase tracking-wider mb-1.5" style="color: var(--text-muted);">Resumo Técnico da Cirurgia</h4><p class="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">${escapeHTML(r.resumoCirurgia)}</p></div>` : ''}
        ${r.notas ? `<div class="macos-subtle rounded-xl p-4"><h4 class="text-xs font-bold uppercase tracking-wider mb-1.5" style="color: var(--text-muted);">Notas Específicas desta Cirurgia</h4><p class="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">${escapeHTML(r.notas)}</p></div>` : ''}
        ${r.tags ? `<div class="flex flex-wrap gap-1.5">${r.tags.split(',').map(t => t.trim()).filter(Boolean).map(t => `<span class="macos-subtle px-2.5 py-0.5 rounded-full text-xs" style="color: var(--text-muted);">#${escapeHTML(t)}</span>`).join('')}</div>` : ''}
      `;
      $$('#detailBody .prep-check').forEach(chk => {
        chk.addEventListener('change', (e) => {
          const row = e.target.closest('tr');
          row.style.opacity = e.target.checked ? '0.5' : '1';
          row.querySelector('.prep-label').style.textDecoration = e.target.checked ? 'line-through' : 'none';
        });
      });
      $$('#detailBody [data-lightbox-idx]').forEach(fig => {
        fig.addEventListener('click', () => {
          const photo = photos[Number(fig.dataset.lightboxIdx)];
          if (photo) openLightbox(photo.dataUrl, photo.legenda);
        });
      });
      openModal('detailModal');
    }

    function matSectionBlock(label, value) {
      if (!stripHTML(value)) return '';
      return `<div class="macos-subtle rounded-xl p-3.5"><h4 class="text-xs font-bold uppercase tracking-wider mb-1.5" style="color: var(--text-muted);">${escapeHTML(label)}</h4><div class="rich-view text-xs sm:text-sm leading-relaxed">${sanitizeRichHTML(value)}</div></div>`;
    }

    function openMaterialDetailModal(id) {
      const m = state.materialRecords.find(item => item.id === id);
      if (!m) return;
      state.activeMaterialDetailId = id;
      $('#matDetailSpecialty').textContent = m.especialidade;
      const hospBadge = $('#matDetailHospitalBadge');
      if (m.hospital) { hospBadge.textContent = m.hospital; hospBadge.classList.remove('hidden'); hospBadge.classList.add('inline-block'); }
      else { hospBadge.classList.add('hidden'); hospBadge.classList.remove('inline-block'); }
      $('#matDetailTitle').textContent = m.cirurgia;
      $('#materialDetailBody').innerHTML = `
        <div class="flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm" style="color: var(--text-secondary);">
          ${m.hospital ? `<div><strong>Hospital:</strong> ${escapeHTML(m.hospital)}</div>` : ''}
          ${m.cirurgiao ? `<div><strong>Cirurgião:</strong> ${escapeHTML(m.cirurgiao)}</div>` : ''}
          <div><strong>Data:</strong> ${formatDatePT(m.dataRegisto)}</div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${matSectionBlock('Anestesia', m.anestesia)}
          ${matSectionBlock('Posicionamento', m.posicionamento)}
        </div>
        ${matSectionBlock('Instrumental', m.instrumental)}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${matSectionBlock('Material Individual Armazém', m.materialArmazem)}
          ${matSectionBlock('Material Individual Esterilização', m.materialEsterilizacao)}
        </div>
        ${matSectionBlock('Implantes', m.implantes)}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${matSectionBlock('Fios de sutura', m.fiosSutura)}
          ${matSectionBlock('Penso', m.penso)}
        </div>
        ${matSectionBlock('Observações', m.observacoes)}
      `;
      openModal('materialDetailModal');
    }


    /* ==========================================================================
       PDF MODERNO, MINIMALISTA E PROFISSIONAL — MATERIAL POR CIRURGIA
       ========================================================================== */
    const MATERIAL_PDF_SECTIONS = [
      { key: 'cabecalhoMeta', label: 'Hospital, Cirurgião e Data', alwaysMeta: true },
      { key: 'anestesia', label: 'Anestesia' },
      { key: 'posicionamento', label: 'Posicionamento' },
      { key: 'instrumental', label: 'Instrumental' },
      { key: 'materialArmazem', label: 'Material Individual Armazém' },
      { key: 'materialEsterilizacao', label: 'Material Individual Esterilização' },
      { key: 'implantes', label: 'Implantes' },
      { key: 'fiosSutura', label: 'Fios de sutura' },
      { key: 'penso', label: 'Penso' },
      { key: 'observacoes', label: 'Observações' }
    ];

    function applyPdfPreviewZoom() {
      const wrap = $('#materialPdfPreviewWrap');
      if (!wrap) return;
      const z = state.pdfZoom;
      if (z === 'fit') {
        wrap.style.transform = '';
        wrap.style.transformOrigin = 'top center';
        wrap.style.width = '100%';
      } else {
        const scale = Number(z) || 1;
        wrap.style.transform = `scale(${scale})`;
        wrap.style.transformOrigin = 'top center';
        wrap.style.width = '210mm';
      }
      $$('.pdf-zoom-btn').forEach(btn => {
        const active = btn.dataset.pdfZoom === String(z);
        btn.classList.toggle('macos-card', active);
        btn.classList.toggle('font-semibold', active);
        btn.classList.toggle('macos-subtle', !active);
        btn.classList.toggle('font-medium', !active);
      });
    }

    function updateMaterialPdfPreview() {
      const m = state.materialRecords.find(item => item.id === state.activeMaterialDetailId);
      const previewEl = $('#materialPdfPreview');
      const countEl = $('#pdfPreviewCount');
      if (!m || !previewEl) return;
      const selected = getSelectedPdfSections();
      if (selected.size === 0) {
        if (countEl) countEl.textContent = '0 secções selecionadas';
        previewEl.innerHTML = `<div style="padding:48px 20px;text-align:center;color:#64748b;font-size:13px;">Selecione pelo menos uma secção à esquerda para pré-visualizar o documento PDF.</div>`;
        return;
      }
      previewEl.innerHTML = buildMaterialPdfHTML(m, selected);
      applyPdfPreviewZoom();
      requestAnimationFrame(() => {
        const h = previewEl.scrollHeight;
        const estPages = Math.max(1, Math.ceil(h / 1040));
        if (countEl) {
          countEl.textContent = `${selected.size} ${selected.size === 1 ? 'secção' : 'secções'} • ~${estPages} ${estPages === 1 ? 'página A4' : 'páginas A4'}`;
        }
      });
    }

    function openMaterialPdfModal(id) {
      const m = state.materialRecords.find(item => item.id === id);
      if (!m) return;
      state.activeMaterialDetailId = id;
      const box = $('#materialPdfCheckboxes');
      box.innerHTML = MATERIAL_PDF_SECTIONS.map(sec => {
        const hasContent = sec.alwaysMeta
          ? Boolean(m.hospital || m.cirurgiao || m.dataRegisto)
          : Boolean(stripHTML(m[sec.key]));
        const disabledAttr = hasContent ? '' : 'disabled';
        const checkedAttr = hasContent ? 'checked' : '';
        return `
          <label class="macos-subtle px-3 py-2.5 rounded-xl border flex items-center gap-2.5 text-xs sm:text-sm ${hasContent ? 'cursor-pointer hover:opacity-90' : 'opacity-45 cursor-not-allowed'}"
            style="border-color: var(--border-color);">
            <input type="checkbox" class="mat-pdf-chk w-4 h-4 rounded accent-emerald-600 cursor-pointer"
              value="${sec.key}" ${checkedAttr} ${disabledAttr} />
            <span class="flex-1 font-medium">${escapeHTML(sec.label)}</span>
            ${hasContent ? '' : '<span class="text-[10px]" style="color: var(--text-muted);">Vazio</span>'}
          </label>`;
      }).join('');
      updateMaterialPdfPreview();
      openModal('materialPdfModal');
    }

    function getSelectedPdfSections() {
      const set = new Set();
      $$('#materialPdfCheckboxes .mat-pdf-chk:checked').forEach(chk => set.add(chk.value));
      return set;
    }

    function buildMaterialPdfHTML(m, selectedKeys) {
      const renderBlock = (title, raw, fullWidth = false) => {
        if (!selectedKeys.has(raw.key) || !stripHTML(m[raw.key])) return '';
        return `
          <div style="
            ${fullWidth ? 'grid-column: 1 / -1;' : ''}
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-left: 3px solid #059669;
            border-radius: 8px;
            padding: 12px 14px;
            break-inside: avoid;
            page-break-inside: avoid;
          ">
            <div style="
              font-size: 9px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              color: #0f766e;
              margin-bottom: 6px;
            ">${escapeHTML(title)}</div>
            <div class="pdf-rich" style="font-size: 11px; line-height: 1.55; color: #1e293b;">
              ${sanitizeRichHTML(m[raw.key])}
            </div>
          </div>`;
      };

      const metaItems = [];
      if (selectedKeys.has('cabecalhoMeta')) {
        if (m.hospital) metaItems.push(`<div><span style="color:#64748b;font-weight:600;text-transform:uppercase;font-size:8.5px;letter-spacing:0.06em;">Hospital / Unidade</span><div style="font-size:11px;font-weight:600;color:#0f172a;margin-top:2px;">${escapeHTML(m.hospital)}</div></div>`);
        if (m.cirurgiao) metaItems.push(`<div><span style="color:#64748b;font-weight:600;text-transform:uppercase;font-size:8.5px;letter-spacing:0.06em;">Cirurgião</span><div style="font-size:11px;font-weight:600;color:#0f172a;margin-top:2px;">${escapeHTML(m.cirurgiao)}</div></div>`);
        if (m.dataRegisto) metaItems.push(`<div><span style="color:#64748b;font-weight:600;text-transform:uppercase;font-size:8.5px;letter-spacing:0.06em;">Data do Registo</span><div style="font-size:11px;font-weight:600;color:#0f172a;margin-top:2px;">${formatDatePT(m.dataRegisto)}</div></div>`);
      }

      const blocks = [
        renderBlock('Anestesia', { key: 'anestesia' }, false),
        renderBlock('Posicionamento', { key: 'posicionamento' }, false),
        renderBlock('Instrumental', { key: 'instrumental' }, true),
        renderBlock('Material Individual Armazém', { key: 'materialArmazem' }, false),
        renderBlock('Material Individual Esterilização', { key: 'materialEsterilizacao' }, false),
        renderBlock('Implantes', { key: 'implantes' }, true),
        renderBlock('Fios de sutura', { key: 'fiosSutura' }, false),
        renderBlock('Penso', { key: 'penso' }, false),
        renderBlock('Observações', { key: 'observacoes' }, true)
      ].filter(Boolean).join('');

      const generatedAt = new Date().toLocaleDateString('pt-PT');

      return `
        <div id="materialPdfSheet" style="width:100%;max-width:190mm;margin:0 auto;padding:8px 4px;background:#ffffff;color:#0f172a;font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;">
          <!-- Cabeçalho Minimalista -->
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding-bottom:14px;border-bottom:2px solid #0f172a;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
                <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#d1fae5;color:#065f46;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">${escapeHTML(m.especialidade || 'Especialidade')}</span>
                <span style="font-size:9px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Protocolo de Material</span>
              </div>
              <h1 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#0f172a;line-height:1.25;">${escapeHTML(m.cirurgia || 'Cirurgia')}</h1>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:10px;font-weight:700;color:#0f172a;">Caderno Cirúrgico</div>
              <div style="font-size:9px;color:#64748b;margin-top:2px;">Bloco Operatório</div>
            </div>
          </div>

          ${metaItems.length ? `
          <div style="display:grid;grid-template-columns:repeat(${Math.min(metaItems.length, 3)}, 1fr);gap:12px;margin-top:14px;margin-bottom:16px;padding:10px 14px;background:#f1f5f9;border-radius:8px;">
            ${metaItems.join('')}
          </div>` : '<div style="height:14px;"></div>'}

          <!-- Grelha de Secções -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            ${blocks}
          </div>

          <!-- Rodapé Discreto -->
          <div style="margin-top:22px;padding-top:10px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;font-size:8.5px;color:#94a3b8;">
            <span>Documento técnico de apoio • Sem dados identificativos de doentes</span>
            <span>Emitido em ${generatedAt}</span>
          </div>
        </div>`;
    }

    function printMaterialPdf() {
      const m = state.materialRecords.find(item => item.id === state.activeMaterialDetailId);
      if (!m) return;
      const selected = getSelectedPdfSections();
      if (selected.size === 0) {
        showToast('Selecione pelo menos uma secção para imprimir.', 'error');
        return;
      }
      const root = $('#materialPdfPrintRoot');
      root.innerHTML = buildMaterialPdfHTML(m, selected);
      closeModal('materialPdfModal');
      document.body.classList.add('printing-material-pdf');
      setTimeout(() => {
        window.print();
        setTimeout(() => {
          document.body.classList.remove('printing-material-pdf');
          root.innerHTML = '';
        }, 300);
      }, 150);
    }

    async function downloadMaterialPdf() {
      const m = state.materialRecords.find(item => item.id === state.activeMaterialDetailId);
      if (!m) return;
      const selected = getSelectedPdfSections();
      if (selected.size === 0) {
        showToast('Selecione pelo menos uma secção para descarregar.', 'error');
        return;
      }
      if (typeof html2pdf === 'undefined') {
        showToast('Biblioteca de PDF indisponível offline. A abrir impressão...', 'error');
        printMaterialPdf();
        return;
      }
      const btn = $('#btnMatPdfDownload');
      const originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span>A gerar PDF...</span>';

      const safeName = (m.cirurgia || 'material-cirurgia')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
      const filename = `material-${safeName || 'protocolo'}-${m.dataRegisto || todayISO()}.pdf`;

      const tempWrap = document.createElement('div');
      tempWrap.style.position = 'fixed';
      tempWrap.style.left = '-9999px';
      tempWrap.style.top = '0';
      tempWrap.style.width = '190mm';
      tempWrap.style.background = '#ffffff';
      tempWrap.innerHTML = buildMaterialPdfHTML(m, selected);
      document.body.appendChild(tempWrap);

      try {
        await html2pdf().set({
          margin: [10, 10, 10, 10],
          filename,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        }).from(tempWrap.firstElementChild).save();
        closeModal('materialPdfModal');
        showToast('PDF descarregado com sucesso.', 'success');
      } catch (err) {
        showToast('Erro ao gerar o PDF. Tente a opção Imprimir.', 'error');
      } finally {
        tempWrap.remove();
        btn.disabled = false;
        btn.innerHTML = originalHtml;
      }
    }

    function downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    function exportJSON() {
      const backup = { exportedAt: nowISO(), records: state.records, materialRecords: state.materialRecords, surgeonHabits: state.surgeonHabits, specialties: state.specialties, device: Object.fromEntries(['cc_lib', 'cc_hist', 'cc_trash', 'cc_fav', 'cc_prep'].map(k => [k, localStorage.getItem(k)])) };
      downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `caderno-cirurgico-${todayISO()}.json`);
      showToast('Cópia de segurança JSON exportada.');
    }

    function exportCSV() {
      const headers = ['ID', 'Data', 'Hospital', 'Especialidade', 'Cirurgiao', 'Habitos_Gerais_Cirurgiao', 'Cirurgia', 'Abordagem', 'Posicionamento', 'Duracao', 'Materiais', 'Resumo', 'Notas_Especificas', 'Tags'];
      const rows = state.records.map(r => {
        const matStr = (r.materiais || []).map(m => `${m.nome} (x${m.qtd}${m.nota ? ' - ' + m.nota : ''})`).join('; ');
        const habitObj = findSurgeonHabit(r.cirurgiao);
        return [r.id, r.dataRegisto, r.hospital, r.especialidade, r.cirurgiao, habitObj ? habitObj.habitos : '', r.cirurgia, r.abordagemOuVia, r.posicionamento, r.duracao, matStr, r.resumoCirurgia, r.notas, r.tags]
          .map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(';');
      });
      downloadBlob(new Blob(['\uFEFF' + [headers.join(';'), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' }), `caderno-cirurgico-${todayISO()}.csv`);
      showToast('Ficheiro CSV (Excel) exportado.');
    }

    function applyThemeLabel() {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const lbl = $('#sidebarThemeLabel');
      if (lbl) lbl.textContent = isDark ? 'Modo Claro' : 'Modo Escuro';
    }
    function initTheme() {
      document.documentElement.setAttribute('data-theme', localStorage.getItem(STORAGE_KEYS.THEME) || 'light');
      applyThemeLabel();
    }
    function toggleTheme() {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(STORAGE_KEYS.THEME, next);
      applyThemeLabel();
    }

    document.addEventListener('DOMContentLoaded', () => {
      initTheme();
      initRichEditors();
      loadLocalData();
      refreshUI();

      if (state.scriptUrl) {
        $('#appsScriptUrlInput').value = state.scriptUrl;
        syncWithCloud(true);
      } else {
        setSyncStatus('local', 'Modo Local');
      }

      $$('[data-nav]').forEach(btn => btn.addEventListener('click', () => switchNav(btn.dataset.nav)));
      $$('[data-settings-card] .settings-card-header').forEach(hdr => hdr.addEventListener('click', () => hdr.closest('[data-settings-card]').classList.toggle('open')));
      $('#btnThemeToggle').addEventListener('click', toggleTheme);
      $('#btnSidebarTheme').addEventListener('click', toggleTheme);
      $('#btnConfigThemeToggle').addEventListener('click', toggleTheme);

      $('#btnNewRecord').addEventListener('click', () => {
        if (state.activeNav === 'material') openMaterialForm();
        else openRecordForm();
      });

      $('#btnSyncNow').addEventListener('click', () => syncWithCloud(false));
      $('#btnConfigSyncNow').addEventListener('click', () => syncWithCloud(false));
      $('#btnForcePushAll').addEventListener('click', forcePushAllToCloud);
      $('#syncStatusBadge').addEventListener('click', () => switchNav('config'));
      $('#sidebarSyncBadge').addEventListener('click', () => switchNav('config'));
      $('#btnSaveUrl').addEventListener('click', testCloudConnection);

      let searchTimer;
      const resetPageAndRender = () => { state.currentPage = 1; renderCards(); };
      $('#searchInput').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(resetPageAndRender, 150); });
      $('#filterHospital').addEventListener('change', resetPageAndRender);
      $('#filterSpecialty').addEventListener('change', resetPageAndRender);
      $('#filterSurgeon').addEventListener('change', resetPageAndRender);
      $('#sortSelect').addEventListener('change', resetPageAndRender);
      $('#btnClearFilters').addEventListener('click', () => {
        $('#searchInput').value = ''; $('#filterHospital').value = ''; $('#filterSpecialty').value = ''; $('#filterSurgeon').value = ''; $('#sortSelect').value = 'date-desc';
        resetPageAndRender();
      });
      $$('.view-mode-btn').forEach(btn => btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.viewMode;
        renderCards();
      }));
      $('#pageSizeSelect').addEventListener('change', (e) => {
        state.pageSize = e.target.value === 'all' ? 'all' : Number(e.target.value) || 12;
        resetPageAndRender();
      });
      $('#btnPagePrev').addEventListener('click', () => {
        if (state.currentPage > 1) {
          state.currentPage--;
          renderCards();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
      $('#btnPageNext').addEventListener('click', () => {
        state.currentPage++;
        renderCards();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      $('#fieldSpecialtySelect').addEventListener('change', (e) => {
        if (e.target.value === NEW_SPECIALTY_VALUE) { $('#newSpecialtyWrapper').classList.remove('hidden'); $('#fieldNewSpecialtyInput').focus(); }
        else { $('#newSpecialtyWrapper').classList.add('hidden'); }
      });
      async function handleCreateNewSpecialty() {
        const raw = $('#fieldNewSpecialtyInput').value.trim();
        if (!raw) { showToast('Escreva o nome da nova especialidade.', 'error'); return; }
        const savedSpec = await addNewSpecialty(raw);
        renderSpecialtyFormSelect(savedSpec);
        populateFilterOptions();
        showToast(`Especialidade "${savedSpec}" guardada.`, 'success');
      }
      $('#btnConfirmNewSpecialty').addEventListener('click', handleCreateNewSpecialty);
      $('#fieldNewSpecialtyInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateNewSpecialty(); } });

      $('#recordsGrid').addEventListener('click', (e) => {
        const matBtn = e.target.closest('[data-mat-action]');
        if (matBtn) {
          e.preventDefault();
          e.stopPropagation();
          const targetId = String(matBtn.dataset.matId || '').trim();
          const item = state.materialRecords.find(m => String(m.id || '').trim() === targetId);
          if (!item) {
            showToast('Não foi possível localizar o protocolo de material.', 'error');
            return;
          }
          if (matBtn.dataset.matAction === 'edit') openMaterialForm(item, false);
          else if (matBtn.dataset.matAction === 'duplicate') openMaterialForm(item, true);
          return;
        }
        const matCard = e.target.closest('.material-card');
        if (matCard) { openMaterialDetailModal(matCard.dataset.matId); return; }

        const btn = e.target.closest('[data-action]');
        if (btn) {
          const rec = state.records.find(r => r.id === btn.dataset.id);
          if (!rec) return;
          if (btn.dataset.action === 'edit') openRecordForm(rec, false);
          if (btn.dataset.action === 'duplicate') openRecordForm(rec, true);
          return;
        }
        const card = e.target.closest('.record-card');
        if (card) openDetailModal(card.dataset.id);
      });
      $('#recordsGrid').addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const matCard = e.target.closest('.material-card');
        if (matCard && e.target === matCard) {
          e.preventDefault();
          openMaterialDetailModal(matCard.dataset.matId);
          return;
        }
        const card = e.target.closest('.record-card');
        if (card && e.target === card) {
          e.preventDefault();
          openDetailModal(card.dataset.id);
        }
      });

      $('#fieldSurgeon').addEventListener('input', syncSurgeonHabitsFieldInForm);
      $('#fieldSurgeon').addEventListener('change', syncSurgeonHabitsFieldInForm);

      $('#btnAddMaterialRow').addEventListener('click', () => addMaterialRow());
      $('#btnQuickPaste').addEventListener('click', () => {
        const input = $('#quickPasteInput');
        const items = input.value.split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
        if (!items.length) return;
        const rows = $$('#materialsRowsContainer .material-row');
        if (rows.length === 1 && !rows[0].querySelector('[data-field="nome"]').value.trim()) rows[0].remove();
        items.forEach(nome => addMaterialRow({ nome, qtd: '1', nota: '' }));
        input.value = '';
      });

      $('#btnAddPhotos').addEventListener('click', () => {
        if (state.formPhotos.length >= 4) { showToast('Limite máximo de 4 fotografias por registo.', 'error'); return; }
        $('#fieldPhotosInput').click();
      });
      $('#fieldPhotosInput').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        for (const file of files.slice(0, 4 - state.formPhotos.length)) {
          try { state.formPhotos.push({ dataUrl: await compressImageFile(file), legenda: '' }); }
          catch (_) { showToast(`Erro ao processar ${file.name}.`, 'error'); }
        }
        renderFormPhotos();
        e.target.value = '';
      });
      $('#formPhotosGrid').addEventListener('click', (e) => {
        const removeBtn = e.target.closest('[data-remove-photo]');
        if (removeBtn) { state.formPhotos.splice(Number(removeBtn.dataset.removePhoto), 1); renderFormPhotos(); }
      });
      $('#formPhotosGrid').addEventListener('input', (e) => {
        const captionInput = e.target.closest('[data-photo-caption]');
        if (captionInput && state.formPhotos[Number(captionInput.dataset.photoCaption)]) {
          state.formPhotos[Number(captionInput.dataset.photoCaption)].legenda = captionInput.value;
        }
      });

      $('#recordForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const existingId = $('#fieldId').value;
        const surgeonHabitsText = $('#fieldSurgeonHabits').value;
        let specialtyVal = $('#fieldSpecialtySelect').value;
        if (specialtyVal === NEW_SPECIALTY_VALUE) {
          const newSpec = $('#fieldNewSpecialtyInput').value.trim();
          if (!newSpec) { showToast('Escreva o nome da nova especialidade.', 'error'); return; }
          specialtyVal = await addNewSpecialty(newSpec);
        }
        const recordData = {
          id: existingId || generateId('REC'),
          dataRegisto: $('#fieldDate').value || todayISO(),
          hospital: $('#fieldHospital').value.trim(),
          especialidade: specialtyVal.trim(),
          cirurgiao: $('#fieldSurgeon').value.trim(),
          abordagemOuVia: $('#fieldApproach').value.trim(),
          cirurgia: $('#fieldSurgery').value.trim(),
          posicionamento: $('#fieldPositioning').value.trim(),
          duracao: $('#fieldDuration').value.trim(),
          materiais: getMaterialsFromForm(),
          fotos: state.formPhotos.map(p => ({ ...p })),
          resumoCirurgia: $('#fieldSummary').value.trim(),
          notas: $('#fieldNotes').value.trim(),
          tags: $('#fieldTags').value.trim()
        };
        if (!recordData.especialidade || !recordData.cirurgiao || !recordData.cirurgia) {
          showToast('Preencha Especialidade, Cirurgião e Cirurgia.', 'error');
          return;
        }
        saveRecord(recordData, surgeonHabitsText, Boolean(existingId));
      });

      $('#materialForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const existingId = $('#matId').value;
        const matData = {
          id: existingId || generateId('MAT'),
          dataRegisto: $('#matDate').value || todayISO(),
          hospital: $('#matHospital').value.trim(),
          especialidade: $('#matSpecialty').value.trim(),
          cirurgiao: $('#matSurgeon').value.trim(),
          cirurgia: $('#matSurgery').value.trim(),
          anestesia: getRichValue('matAnestesia'),
          posicionamento: getRichValue('matPosicionamento'),
          instrumental: getRichValue('matInstrumental'),
          materialArmazem: getRichValue('matArmazem'),
          materialEsterilizacao: getRichValue('matEsterilizacao'),
          implantes: getRichValue('matImplantes'),
          fiosSutura: getRichValue('matFios'),
          penso: getRichValue('matPenso'),
          observacoes: getRichValue('matObservacoes')
        };
        if (!matData.especialidade || !matData.cirurgia) {
          showToast('Preencha Especialidade e Cirurgia.', 'error');
          return;
        }
        saveMaterialRecord(matData, Boolean(existingId));
      });

      $('#btnDetailEdit').addEventListener('click', () => { const rec = state.records.find(r => r.id === state.activeDetailId); closeModal('detailModal'); if (rec) openRecordForm(rec, false); });
      $('#btnDetailPrint').addEventListener('click', () => window.print());
      $('#btnDetailDelete').addEventListener('click', () => { if (state.activeDetailId) { state.pendingDeleteId = state.activeDetailId; state.pendingDeleteType = 'cirurgias'; openModal('confirmModal'); } });

      $('#btnMatDetailEdit').addEventListener('click', () => { const item = state.materialRecords.find(m => m.id === state.activeMaterialDetailId); closeModal('materialDetailModal'); if (item) openMaterialForm(item, false); });
      $('#btnMatDetailPrint').addEventListener('click', () => { if (state.activeMaterialDetailId) openMaterialPdfModal(state.activeMaterialDetailId); });
      $('#materialPdfCheckboxes').addEventListener('change', (e) => {
        if (e.target.classList.contains('mat-pdf-chk')) updateMaterialPdfPreview();
      });
      $('#btnPdfSelectAll').addEventListener('click', () => {
        $$('#materialPdfCheckboxes .mat-pdf-chk:not(:disabled)').forEach(chk => { chk.checked = true; });
        updateMaterialPdfPreview();
      });
      $('#btnPdfSelectNone').addEventListener('click', () => {
        $$('#materialPdfCheckboxes .mat-pdf-chk:not(:disabled)').forEach(chk => { chk.checked = false; });
        updateMaterialPdfPreview();
      });
      $$('.pdf-zoom-btn').forEach(btn => btn.addEventListener('click', () => {
        state.pdfZoom = btn.dataset.pdfZoom;
        applyPdfPreviewZoom();
      }));
      $('#btnMatPdfPrint').addEventListener('click', printMaterialPdf);
      $('#btnMatPdfDownload').addEventListener('click', downloadMaterialPdf);
      $('#btnMatDetailDelete').addEventListener('click', () => { if (state.activeMaterialDetailId) { state.pendingDeleteId = state.activeMaterialDetailId; state.pendingDeleteType = 'material'; openModal('confirmModal'); } });

      $('#btnConfirmAction').addEventListener('click', () => {
        if (!state.pendingDeleteId) return;
        if (state.pendingDeleteType === 'material') deleteMaterialRecord(state.pendingDeleteId);
        else deleteRecord(state.pendingDeleteId);
      });

      $('#surgeonHabitForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = $('#habitSurgeonName').value.trim();
        const spec = $('#habitSurgeonSpecialty').value.trim();
        const text = $('#habitSurgeonText').value.trim();
        if (!name || !text) return;
        if (spec) await addNewSpecialty(spec);
        upsertSurgeonHabit(name, spec, text, true);
        $('#surgeonHabitForm').reset();
        renderSurgeonHabitsList();
        populateFilterOptions();
        showToast(`Hábitos de ${name} guardados.`, 'success');
      });
      $('#btnClearHabitForm').addEventListener('click', () => $('#surgeonHabitForm').reset());
      $('#habitSearchInput').addEventListener('input', renderSurgeonHabitsList);
      $('#surgeonHabitsList').addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-habit-edit]');
        if (editBtn) {
          const item = findSurgeonHabit(editBtn.dataset.habitEdit);
          if (item) {
            $('#habitSurgeonName').value = item.cirurgiao;
            $('#habitSurgeonSpecialty').value = item.especialidade || '';
            $('#habitSurgeonText').value = item.habitos;
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        const delBtn = e.target.closest('[data-habit-del]');
        if (delBtn) {
          const name = delBtn.dataset.habitDel;
          if (!confirm(`Remover os hábitos de ${name}?`)) return;
          upsertSurgeonHabit(name, '', '', true);
          renderSurgeonHabitsList();
          populateFilterOptions();
          showToast(`Hábitos de ${name} removidos.`);
        }
      });

      $('#btnResetDemoData').addEventListener('click', () => {
        if (!confirm('Substituir os registos deste aparelho pelos exemplos?')) return;
        state.records = [...DEMO_RECORDS]; state.surgeonHabits = [...DEMO_SURGEON_HABITS];
        mergeSpecialtiesList([]); saveLocalRecords(); saveLocalHabits(); refreshUI();
        showToast('Exemplos clínicos repostos.', 'success');
      });
      $('#btnExportJson').addEventListener('click', exportJSON);
      $('#btnExportCsv').addEventListener('click', exportCSV);
      $('#btnTriggerImport').addEventListener('click', () => { if (confirm('A importação substitui os dados deste aparelho. Continuar?')) $('#importJsonFile').click(); });
      $('#importJsonFile').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const parsed = JSON.parse(ev.target.result);
            const importedRecords = Array.isArray(parsed) ? parsed : parsed.records;
            if (!Array.isArray(importedRecords)) throw new Error();
            state.records = importedRecords.map(r => ({ ...r, id: r.id || generateId('REC'), materiais: normalizeMaterials(r.materiais), fotos: normalizePhotos(r.fotos) }));
            if (Array.isArray(parsed.materialRecords)) {
              state.materialRecords = parsed.materialRecords.map(m => ({
                ...m,
                id: m.id || generateId('MAT'),
                dataRegisto: m.dataRegisto || todayISO(),
                especialidade: String(m.especialidade || '').trim(),
                cirurgia: String(m.cirurgia || '').trim()
              }));
              saveLocalMaterial();
            }
            if (Array.isArray(parsed.surgeonHabits)) { state.surgeonHabits = parsed.surgeonHabits; saveLocalHabits(); }
            mergeSpecialtiesList(Array.isArray(parsed.specialties) ? parsed.specialties : []);
            saveLocalRecords(); refreshUI();
            Object.entries(parsed.device || {}).forEach(([k, v]) => { if (k.startsWith('cc_') && k !== 'cc_token' && v) localStorage.setItem(k, v); });
            // sem isto, a sincronização seguinte anulava o que foi importado
            localStorage.removeItem('cc_known:' + state.scriptUrl);
            syncWithCloud(true);
            showToast(`Importado: ${state.records.length} registos, ${state.materialRecords.length} materiais, ${state.surgeonHabits.length} médicos.`, 'success');
          } catch (_) { showToast('Ficheiro JSON inválido.', 'error'); }
        };
        reader.readAsText(file);
        e.target.value = '';
      });

      $$('[data-close-modal]').forEach(btn => btn.addEventListener('click', () => closeModal(btn.dataset.closeModal)));
      ['formModal', 'materialFormModal', 'detailModal', 'materialDetailModal', 'materialPdfModal', 'confirmModal', 'photoLightboxModal'].forEach(id => {
        const el = document.getElementById(id);
        el.addEventListener('click', (e) => { if (e.target === el && !['formModal', 'materialFormModal'].includes(id)) closeModal(id); });
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          const editing = ['formModal', 'materialFormModal'].some(id => !document.getElementById(id).classList.contains('hidden'));
          if (editing && !confirm('Fechar e perder o que não foi guardado?')) return;
          ['photoLightboxModal', 'materialPdfModal', 'formModal', 'materialFormModal', 'detailModal', 'materialDetailModal', 'confirmModal'].forEach(closeModal);
          return;
        }
        if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (state.activeNav === 'cirurgias' || state.activeNav === 'material')) {
          const modalOpen = ['photoLightboxModal', 'materialPdfModal', 'formModal', 'materialFormModal', 'detailModal', 'materialDetailModal', 'confirmModal']
            .some(id => !document.getElementById(id).classList.contains('hidden'));
          if (modalOpen) return;
          if (e.key === 'ArrowLeft' && !$('#btnPagePrev').disabled) {
            e.preventDefault();
            $('#btnPagePrev').click();
          } else if (e.key === 'ArrowRight' && !$('#btnPageNext').disabled) {
            e.preventDefault();
            $('#btnPageNext').click();
          }
        }
      });

      window.addEventListener('online', () => {
        if (state.scriptUrl && state.syncQueue.length > 0) syncWithCloud(true);
      });
    });
  
;

(() => {
const VERSION = '7.2';
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const today = () => new Date().toLocaleDateString('sv');
const hoje = () => { const h = get('cc_today', {}); return h.date === today() ? h.ids : []; };
const rec = id => state.records.find(r => r.id === id);
const protocol = r => {
  const same = state.materialRecords.filter(m => normalizeKey(m.cirurgia) === normalizeKey(r.cirurgia));
  return same.find(m => normalizeKey(m.cirurgiao) === normalizeKey(r.cirurgiao)) || same.find(m => !m.cirurgiao);
};
const protocolHTML = r => {
  const m = protocol(r); if (!m) return '';
  return [['Anestesia','anestesia'],['Posicionamento','posicionamento'],['Instrumental','instrumental'],['Armazém','materialArmazem'],['Esterilização','materialEsterilizacao'],['Implantes','implantes'],['Fios','fiosSutura'],['Penso','penso'],['Observações','observacoes']].map(([l, k]) => matSectionBlock(l, m[k])).join('');
};
const check = (key, name, extra = '') => `<label><input type="checkbox" data-k="${escapeHTML(key)}" data-n="${escapeHTML(name)}" ${get('cc_prep', {})[key]?.includes(name) ? 'checked' : ''}><span>${escapeHTML(name)}${extra}</span></label>`;

let wake;
const keepAwake = async () => { try { wake = await navigator.wakeLock.request('screen'); } catch (_) {} };
const close = () => { document.getElementById('ccFull')?.remove(); wake?.release(); };
function full(title, html, resetKeys, redraw) {
  close();
  const el = document.createElement('div'); el.id = 'ccFull';
  el.innerHTML = `<div><div class="flex gap-2 items-center justify-between"><h2 class="font-bold text-xl">${escapeHTML(title)}</h2><button class="cc-btn" data-x>Fechar</button></div>${html}<button class="cc-btn mt-4" data-new>Nova preparação</button></div>`;
  el.onclick = e => {
    if (e.target.closest('[data-x]')) close();
    if (e.target.closest('[data-new]') && confirm('Limpar todos os vistos?')) { const p = get('cc_prep', {}); resetKeys.forEach(k => delete p[k]); put('cc_prep', p); redraw(); }
    const up = e.target.closest('[data-up]');
    if (up) { const ids = hoje(), i = ids.indexOf(up.dataset.up); if (i > 0) { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; put('cc_today', { date: today(), ids }); redraw(); } }
    const out = e.target.closest('[data-out]');
    if (out) { put('cc_today', { date: today(), ids: hoje().filter(i => i !== out.dataset.out) }); redraw(); }
  };
  document.body.appendChild(el); keepAwake();
}
document.addEventListener('change', e => {
  const c = e.target; if (!c.dataset?.k) return;
  const p = get('cc_prep', {}), s = new Set(p[c.dataset.k]);
  c.checked ? s.add(c.dataset.n) : s.delete(c.dataset.n);
  p[c.dataset.k] = [...s]; put('cc_prep', p);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.getElementById('ccFull')) keepAwake(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

function prepare(id) {
  const r = rec(id); if (!r) return close();
  const h = findSurgeonHabit(r.cirurgiao);
  const box = (t, v) => v ? `<section><h3>${t}</h3><p class="whitespace-pre-wrap">${escapeHTML(v)}</p></section>` : '';
  full(r.cirurgia, box('Posicionamento', r.posicionamento) + box(escapeHTML(r.cirurgiao), h?.habitos) +
    `<section><h3>Material</h3>${(r.materiais || []).map(m => check(r.id, m.nome, ` × ${escapeHTML(m.qtd || '1')} ${escapeHTML(m.nota || '')}`)).join('') || 'Sem material.'}</section>` +
    box('Notas', r.notas) + protocolHTML(r), [r.id], () => prepare(id));
}

function showToday() {
  const list = hoje().map(rec).filter(Boolean), sum = new Map();
  list.forEach(r => (r.materiais || []).forEach(m => {
    const k = m.nome + (m.nota ? ' · ' + m.nota : ''), n = parseFloat(m.qtd) || 1;
    sum.set(k, (sum.get(k) || 0) + n);
  }));
  const key = 'dia:' + today();
  full('Cirurgias de hoje', list.length ? `<section>${list.map(r => `<div class="flex justify-between gap-2 py-1"><span>${escapeHTML(r.cirurgia)} · ${escapeHTML(r.cirurgiao)}</span><span class="flex gap-2"><button class="cc-btn" data-up="${escapeHTML(r.id)}" aria-label="Subir">↑</button><button class="cc-btn" data-out="${escapeHTML(r.id)}">Retirar</button></span></div>`).join('')}</section><section><h3>Material total</h3>${[...sum].map(([k, n]) => check(key, k, ` × ${n}`)).join('')}</section>${(() => { const c = new Map(); list.forEach(r => { const m = protocol(r); if (!m) return; new Set(['instrumental','materialArmazem','materialEsterilizacao','implantes','fiosSutura','penso'].flatMap(f => { const d = document.createElement('div'); d.innerHTML = sanitizeRichHTML(m[f]).replace(/<\/(p|li|div)>|<br>/g, '$&\n'); return d.textContent.split('\n').map(x => x.trim()).filter(Boolean); })).forEach(x => c.set(x, (c.get(x) || 0) + 1)); }); return c.size ? `<section><h3>Material dos protocolos</h3>${[...c].map(([x, n]) => check(key, x, n > 1 ? ` (${n} cirurgias)` : '')).join('')}</section>` : ''; })()}${list.filter(protocol).map(r => `<details><summary class="cc-btn mt-3">Protocolo: ${escapeHTML(r.cirurgia)}</summary>${protocolHTML(r)}</details>`).join('')}` : '<section>Abra um registo e toque em "+ Hoje".</section>', [key], showToday);
}

function strip() {
  const el = document.getElementById('ccStrip'); if (!el) return;
  const fav = get('cc_fav', []), ids = [...new Set([...fav, ...get('cc_recent', [])])].filter(rec).slice(0, 8);
  el.innerHTML = `<button class="cc-btn" data-today>Hoje (${hoje().filter(rec).length})</button><button class="cc-btn" id="ccFilters">Filtros</button>` +
    ids.map(i => `<button class="cc-btn" data-open="${escapeHTML(i)}">${fav.includes(i) ? '★ ' : ''}${escapeHTML(rec(i).cirurgia)}</button>`).join('');
  el.classList.toggle('hidden', state.activeNav !== 'cirurgias');
}

const baseRender = renderCards;
renderCards = () => { baseRender(); strip(); };

const baseDetail = openDetailModal;
openDetailModal = id => {
  baseDetail(id);
  const r = rec(id); if (!r) return;
  put('cc_recent', [id, ...get('cc_recent', []).filter(i => i !== id)].slice(0, 5));
  const body = $('#detailBody');
  body.querySelectorAll('.prep-check').forEach(c => {
    const name = r.materiais[c.dataset.idx].nome;
    c.dataset.k = id; c.dataset.n = name;
    if (get('cc_prep', {})[id]?.includes(name)) { c.checked = true; c.dispatchEvent(new Event('change')); }
  });
  const parts = [...body.children].map(el => {
    const t = el.querySelector('h4')?.textContent || '';
    el.dataset.tab = /Fotografias/.test(t) ? 'Fotos' : /Resumo|Notas/.test(t) ? 'Técnica' : 'Preparação';
    return el;
  });
  const show = tab => {
    parts.forEach(el => el.classList.toggle('hidden', el.dataset.tab !== tab));
    [...nav.children].forEach(b => b.style.background = b.textContent === tab ? 'var(--accent-soft)' : '');
  };
  const nav = document.createElement('div'); nav.className = 'flex gap-2';
  ['Preparação', 'Técnica', 'Fotos'].forEach(t => { const b = document.createElement('button'); b.className = 'cc-btn flex-1'; b.textContent = t; b.onclick = () => show(t); nav.appendChild(b); });
  body.prepend(nav); show('Preparação');
  $('#ccFav').textContent = get('cc_fav', []).includes(id) ? '★ Favorito' : '☆ Favorito';
  strip();
};

document.addEventListener('DOMContentLoaded', () => {
  $('#btnResetDemoData')?.remove();
  $('#filtersSection').insertAdjacentHTML('beforebegin', '<div id="ccStrip" class="flex gap-2 overflow-x-auto mb-3 whitespace-nowrap"></div>');
  $('#ccStrip').onclick = e => {
    if (e.target.closest('[data-today]')) showToday();
    if (e.target.id === 'ccFilters') $('#filtersSection').classList.toggle('open');
    const o = e.target.closest('[data-open]'); if (o) openDetailModal(o.dataset.open);
  };
  $('#btnDetailEdit').insertAdjacentHTML('beforebegin', '<button class="cc-btn" id="ccPrep">Modo Preparação</button><button class="cc-btn" id="ccFav"></button><button class="cc-btn" id="ccAdd">+ Hoje</button>');
  $('#ccPrep').onclick = () => { closeModal('detailModal'); prepare(state.activeDetailId); };
  $('#ccAdd').onclick = () => { put('cc_today', { date: today(), ids: [...new Set([...hoje(), state.activeDetailId])] }); strip(); showToast('Adicionado a hoje.', 'success'); };
  $('#ccFav').onclick = () => {
    const id = state.activeDetailId, f = get('cc_fav', []), on = !f.includes(id);
    put('cc_fav', on ? [...f, id] : f.filter(i => i !== id));
    $('#ccFav').textContent = on ? '★ Favorito' : '☆ Favorito'; strip();
  };
  $('#surgeonHabitsList').addEventListener('click', e => {
    const b = e.target.closest('[data-habit-del]');
    if (b && !confirm(`Remover os hábitos de ${b.dataset.habitDel}?`)) e.stopImmediatePropagation();
  }, true);
  $('#formPhotosGrid').insertAdjacentHTML('beforebegin', '<p class="text-xs mb-2">Sem pulseiras, etiquetas ou monitores com dados de doentes.</p>');
  $('#configView').insertAdjacentHTML('beforeend', `<p class="text-xs text-center">Caderno Cirúrgico · versão ${VERSION}</p>`);
  $('#desktopSidebar p').textContent += ' · v' + VERSION;
  document.head.insertAdjacentHTML('beforeend', `<style>#ccAuth form::after{content:'v${VERSION}';display:block;text-align:center;font-size:11px;opacity:.6}</style>`);
  strip();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
});
})();

;

(() => {
const token = () => localStorage.getItem('cc_token') || sessionStorage.getItem('cc_token') || '';
const minutes = () => Number(localStorage.getItem('cc_idle')) || 5;
let last = Date.now();
function lockNow() {
  if (!token()) return;
  const open = document.getElementById('ccAuth');
  if (open && !open.querySelector('.cancel')) return;
  open?.remove();
  document.activeElement?.blur();
  window.ccShow?.();
}
window.ccUnlocked = () => { last = Date.now(); };
const expired = () => Date.now() - last > minutes() * 60000;
const touch = e => { if (expired()) { lockNow(); } last = Date.now(); };
['pointerdown', 'keydown', 'input', 'scroll', 'pointermove'].forEach(t => document.addEventListener(t, touch, true));
setInterval(() => { if (expired()) lockNow(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && expired()) lockNow(); });

document.addEventListener('DOMContentLoaded', () => {
  const icon = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  $('#btnSidebarTheme').insertAdjacentHTML('afterend', `<button type="button" class="nav-item" id="ccLockSide" title="Bloquear">${icon}<span>Bloquear</span></button>`);
  $('#desktopSidebar > div').insertAdjacentHTML('beforeend', '<button type="button" id="ccMin" class="macos-subtle rounded-lg w-8 h-8 shrink-0" title="Recolher ou expandir menu" aria-label="Recolher ou expandir menu"></button>');
  $('#btnNewRecord').insertAdjacentHTML('beforebegin', `<button type="button" id="ccLockTop" class="lg:hidden macos-card p-2 rounded-xl" aria-label="Bloquear">${icon}</button>`);
  $('#ccLockSide').onclick = $('#ccLockTop').onclick = lockNow;
  $$('#desktopSidebar [data-nav]').forEach(b => b.title = b.querySelector('span').textContent);
  const root = document.documentElement;
  root.classList.toggle('cc-min', localStorage.getItem('cc_min') === '1');
  const arrow = () => $('#ccMin').textContent = root.classList.contains('cc-min') ? '»' : '«';
  $('#ccMin').onclick = () => { localStorage.setItem('cc_min', root.classList.toggle('cc-min') ? '1' : '0'); arrow(); };
  arrow();
  $('#configView').insertAdjacentHTML('afterbegin', `<label class="block text-sm font-medium">Bloquear após inatividade
    <select id="ccIdle" class="macos-input rounded-lg px-2 py-1 ml-2">${[1, 2, 5, 10, 15, 30].map(n => `<option value="${n}">${n} min</option>`).join('')}</select></label>`);
  $('#ccIdle').value = minutes();
  $('#ccIdle').onchange = e => localStorage.setItem('cc_idle', e.target.value);
  // pede o token em cada abertura, exceto logo após um login bem-sucedido
  if (sessionStorage.getItem('cc_fresh')) sessionStorage.removeItem('cc_fresh');
  else lockNow();
});
})();

;

(() => {
const V = '7.1', ls = localStorage;
const pref = (k, d) => ls.getItem('cc_p_' + k) ?? d;
const small = innerWidth < 641 ? '0' : '1';
const root = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)');
function apply() {
  const t = pref('theme', 'auto');
  root.dataset.theme = t === 'auto' ? (dark.matches ? 'dark' : 'light') : t;
  root.style.fontSize = pref('size', '100') + '%';
  const a = pref('accent', '');
  a ? root.style.setProperty('--accent', a) : root.style.removeProperty('--accent');
  ['notes', 'mat', 'tags'].forEach(k => root.classList.toggle('cc-no-' + k, pref(k, small) === '0'));
}
dark.addEventListener('change', apply);

// aviso de versão da Apps Script
const prevFetch = window.fetch;
let warned;
window.fetch = async (u, o) => {
  const r = await prevFetch(u, o);
  if (!warned && String(u).startsWith('https://script.google.com/')) r.clone().json().then(d => {
    if (d.ok && d.version !== V) { warned = true; showToast('A Apps Script está desatualizada. Publique o Codigo.gs ' + V + '.', 'error'); }
  }).catch(() => {});
  return r;
};

// rascunhos automáticos (texto; as fotografias não são incluídas)
const FORMS = { recordForm: ['formModal', 'fieldId'], materialForm: ['materialFormModal', 'matId'] };
const fields = f => [...document.getElementById(f).querySelectorAll('input:not([type=file]):not([type=hidden]),textarea,select,[contenteditable]')].filter(e => e.id);
const saveDraft = f => {
  const d = { id: $('#' + FORMS[f][1]).value, v: {} };
  fields(f).forEach(e => d.v[e.id] = e.isContentEditable ? e.innerHTML : e.value);
  if (f === 'recordForm') d.m = getMaterialsFromForm();
  try { ls.setItem('cc_draft_' + f, JSON.stringify(d)); } catch (_) {}
};
const drop = f => ls.removeItem('cc_draft_' + f);
function restore(f) {
  let d; try { d = JSON.parse(ls.getItem('cc_draft_' + f)); } catch (_) {}
  if (!d || d.id !== $('#' + FORMS[f][1]).value || !confirm('Existe um rascunho não guardado. Recuperar?')) return;
  Object.entries(d.v).forEach(([id, v]) => {
    const e = document.getElementById(id); if (!e) return;
    if (e.isContentEditable) e.innerHTML = sanitizeRichHTML(v); else e.value = v;
  });
  if (d.m?.length) { $('#materialsRowsContainer').innerHTML = ''; d.m.forEach(m => addMaterialRow(m)); }
}
const withHospital = id => { if (!$('#' + id).value) $('#' + id).value = pref('hospital', ''); };
const oR = openRecordForm, oM = openMaterialForm, sR = saveRecord, sM = saveMaterialRecord;
openRecordForm = (r, dup) => { oR(r, dup); if (!r) withHospital('fieldHospital'); restore('recordForm'); };
openMaterialForm = (r, dup) => { oM(r, dup); if (!r) withHospital('matHospital'); restore('materialForm'); };
saveRecord = (...a) => { drop('recordForm'); return sR(...a); };
saveMaterialRecord = (...a) => { drop('materialForm'); return sM(...a); };

document.addEventListener('DOMContentLoaded', () => {
  Object.entries(FORMS).forEach(([f, [modal]]) => {
    document.getElementById(f).addEventListener('input', () => saveDraft(f));
    $$(`#${modal} button[data-close-modal]`).forEach(b => b.addEventListener('click', () => drop(f)));
  });
  const photos = $('#fieldPhotosInput');
  $('#btnAddPhotos').addEventListener('click', () => photos.removeAttribute('capture'), true);
  $('#btnAddPhotos').insertAdjacentHTML('afterend', '<button type="button" id="ccCam" class="macos-card px-3 py-2 rounded-xl text-xs font-semibold">Câmara</button>');
  $('#ccCam').onclick = () => { if (state.formPhotos.length >= 4) return showToast('Máximo de 4 fotografias.', 'error'); photos.setAttribute('capture', 'environment'); photos.click(); };

  const sel = (k, label, opts, d) => `<label>${label}<select data-p="${k}" class="macos-input rounded-lg px-2 py-1">${opts.map(([v, t]) => `<option value="${v}" ${pref(k, d) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const yn = [['1', 'Mostrar'], ['0', 'Ocultar']];
  $('#configView').insertAdjacentHTML('afterbegin', `<div id="ccPrefs" class="macos-card"><h3 class="font-bold mb-1">Personalizar este dispositivo</h3>${
    sel('theme', 'Tema', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']], 'auto') +
    sel('accent', 'Cor principal', [['', 'Azul'], ['#0f766e', 'Verde-azulado'], ['#6d28d9', 'Violeta'], ['#be123c', 'Bordô'], ['#334155', 'Grafite']], '') +
    sel('size', 'Tamanho do texto', [['100', 'Normal'], ['112', 'Grande'], ['125', 'Muito grande']], '100') +
    sel('start', 'Ecrã inicial', [['cirurgias', 'Registos'], ['material', 'Material'], ['medicos', 'Médicos']], 'cirurgias') +
    sel('view', 'Vista', [['cards', 'Cartões'], ['list', 'Lista']], 'cards') +
    sel('sort', 'Ordenação', [['date-desc', 'Recentes'], ['date-asc', 'Antigos'], ['surgery-asc', 'Cirurgia A-Z']], 'date-desc') +
    sel('notes', 'Notas nos cartões', yn, small) + sel('mat', 'Material nos cartões', yn, small) + sel('tags', 'Tags nos cartões', yn, small)
  }<label>Hospital por defeito<input data-p="hospital" list="hospitalSuggestions" value="${escapeHTML(pref('hospital', ''))}" class="macos-input rounded-lg px-2 py-1 min-w-0"></label></div>`);
  const view = () => { state.viewMode = pref('view', 'cards'); $('#sortSelect').value = pref('sort', 'date-desc'); };
  $('#ccPrefs').onchange = e => { ls.setItem('cc_p_' + e.target.dataset.p, e.target.value); apply(); view(); };
  ['#btnThemeToggle', '#btnSidebarTheme', '#btnConfigThemeToggle'].forEach(s => $(s).addEventListener('click', () => ls.setItem('cc_p_theme', root.dataset.theme)));
  apply(); view(); renderCards();
  if (pref('start', 'cirurgias') !== 'cirurgias') switchNav(pref('start'));
});
})();

;

(() => {
// ---------- Reciclagem (30 dias, neste dispositivo) ----------
const read = () => { let l = []; try { l = JSON.parse(localStorage.getItem('cc_trash')) || []; } catch (_) {} return l.filter(x => Date.now() - x.at < 30 * 864e5); };
const write = l => localStorage.setItem('cc_trash', JSON.stringify(l));
function bin(type, data) {
  if (!data) return;
  const item = { tid: generateId('T'), type, data, at: Date.now() };
  try { write([item, ...read()]); }
  catch (_) {
    try { write([{ ...item, data: { ...data, fotos: [] } }, ...read()]); showToast('Memória cheia: guardado na reciclagem sem fotografias.', 'error'); }
    catch (_) { showToast('Memória cheia: não foi possível guardar na reciclagem.', 'error'); }
  }
  render();
}
const T = {
  record: ['Registo', () => state.records, saveLocalRecords, 'upsertRecord'],
  material: ['Protocolo', () => state.materialRecords, saveLocalMaterial, 'upsertMaterial'],
  habit: ['Hábitos', () => state.surgeonHabits, saveLocalHabits, 'upsertHabit']
};
const dR = deleteRecord, dM = deleteMaterialRecord, uH = upsertSurgeonHabit;
deleteRecord = id => { bin('record', state.records.find(r => r.id === id)); dR(id); };
deleteMaterialRecord = id => { bin('material', state.materialRecords.find(m => m.id === id)); dM(id); };
upsertSurgeonHabit = (n, e, h, q) => { if (!String(h || '').trim()) bin('habit', findSurgeonHabit(n)); uH(n, e, h, q); };
function render() {
  const box = document.getElementById('ccTrash'); if (!box) return;
  const l = read();
  box.innerHTML = l.length ? l.map(x => `<div class="flex flex-wrap items-center justify-between gap-2 mt-3"><span class="text-sm">${T[x.type][0]}: ${escapeHTML(x.data.cirurgia || x.data.cirurgiao)} · ${new Date(x.at).toLocaleDateString('pt-PT')}</span><span class="flex gap-2"><button class="cc-btn" data-res="${x.tid}">Restaurar</button><button class="cc-btn" data-del="${x.tid}">Apagar</button></span></div>`).join('') : '<p class="text-xs mt-3">A reciclagem está vazia.</p>';
}
function onTrash(e) {
  const b = e.target.closest('button'); if (!b) return;
  const l = read(), x = l.find(i => i.tid === (b.dataset.res || b.dataset.del)); if (!x) return;
  if (b.dataset.del && !confirm('Apagar definitivamente?')) return;
  if (b.dataset.res) {
    const [, list, save, op] = T[x.type];
    const same = i => x.type === 'habit' ? normalizeKey(i.cirurgiao) === normalizeKey(x.data.cirurgiao) : i.id === x.data.id;
    if (list().some(same)) return showToast('Já existe um item igual. Não foi substituído.', 'error');
    const data = { ...x.data, updatedAt: nowISO() };
    list().unshift(data); save(); enqueueSync(op, data); refreshUI();
    showToast('Restaurado.', 'success');
  }
  write(l.filter(i => i.tid !== x.tid)); render();
}

// ---------- Partilha do protocolo ----------
const current = () => state.materialRecords.find(m => m.id === state.activeMaterialDetailId);
const plain = v => { const d = document.createElement('div'); d.innerHTML = sanitizeRichHTML(v).replace(/<li>/g, '<li>• ').replace(/<\/(p|li|div)>|<br>/g, '$&\n'); return d.textContent.replace(/\n{2,}/g, '\n').trim(); };
let mode = 'pdf', part = 0, file = null;
function text() {
  const m = current(), sel = getSelectedPdfSections();
  const meta = sel.has('cabecalhoMeta') ? [m.hospital, m.cirurgiao, formatDatePT(m.dataRegisto)].filter(Boolean).join(' · ') : '';
  return [m.cirurgia, meta, ...MATERIAL_PDF_SECTIONS.filter(s => !s.alwaysMeta && sel.has(s.key)).map(s => `\n${s.label.toUpperCase()}\n${plain(m[s.key])}`)].filter(Boolean).join('\n');
}
function draw() {
  const qr = document.getElementById('ccQR');
  qr.style.display = mode === 'qr' ? 'block' : 'none';
  $('#materialPdfPreviewWrap').style.display = mode === 'qr' ? 'none' : '';
  $('#ccMode').textContent = mode === 'qr' ? 'Ver PDF' : 'Código QR';
  if (mode !== 'qr' || !current()) return;
  if (!getSelectedPdfSections().size) { qr.textContent = 'Selecione pelo menos uma secção.'; return; }
  const chunks = text().match(/[\s\S]{1,600}/g);
  part = Math.min(part, chunks.length - 1);
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const code = qrcode(0, 'M'); code.addData(chunks[part]); code.make();
  qr.innerHTML = `<div style="max-width:360px;margin:auto;background:#fff;color:#111;padding:12px;border-radius:12px;text-align:center">${code.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}
    <p class="text-sm">Código ${part + 1} de ${chunks.length}</p>${chunks.length > 1 ? '<div class="flex gap-2 justify-between"><button class="cc-btn" style="color:var(--text-primary)" data-q="-1">Anterior</button><button class="cc-btn" style="color:var(--text-primary)" data-q="1">Seguinte</button></div>' : ''}</div>
    <p class="text-xs mt-3">Quem ler o código vê este texto:</p><pre class="text-xs" style="white-space:pre-wrap">${escapeHTML(chunks[part])}</pre>`;
}
async function sharePdf(btn) {
  const m = current();
  if (!getSelectedPdfSections().size) return showToast('Selecione pelo menos uma secção.', 'error');
  if (!file) {
    if (typeof html2pdf === 'undefined') return showToast('PDF indisponível sem rede. Use Imprimir.', 'error');
    btn.disabled = true; btn.textContent = 'A preparar…';
    const wrap = document.createElement('div'); wrap.innerHTML = buildMaterialPdfHTML(m, getSelectedPdfSections());
    try {
      const blob = await html2pdf().set({ margin: 10, html2canvas: { scale: 2 }, jsPDF: { unit: 'mm', format: 'a4' } }).from(wrap.firstElementChild).outputPdf('blob');
      file = new File([blob], 'protocolo.pdf', { type: 'application/pdf' });
    } catch (_) { showToast('Erro ao gerar o PDF.', 'error'); }
    btn.disabled = false; btn.textContent = file ? 'Enviar agora' : 'Partilhar PDF';
    return;
  }
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: m.cirurgia }); } catch (_) {} }
  else { downloadBlob(file, file.name); showToast('Partilha não suportada: PDF descarregado.'); }
}
const reset = () => { file = null; part = 0; const b = document.getElementById('ccShare'); if (b) b.textContent = 'Partilhar PDF'; };

document.addEventListener('DOMContentLoaded', () => {
  $('#configView').insertAdjacentHTML('beforeend', '<div class="macos-card rounded-2xl p-4"><h3 class="font-bold">Reciclagem</h3><p class="text-xs">Itens eliminados neste dispositivo, durante 30 dias.</p><div id="ccTrash"></div></div>');
  $('#ccTrash').onclick = onTrash; render();
  $('#materialPdfPreviewWrap').insertAdjacentHTML('afterend', '<div id="ccQR" style="display:none"></div>');
  $('#btnMatPdfDownload').insertAdjacentHTML('beforebegin', '<button type="button" class="cc-btn" id="ccMode">Código QR</button><button type="button" class="cc-btn" id="ccShare">Partilhar PDF</button>');
  $('#btnMatDetailPrint').textContent = 'Partilhar / PDF';
  $('#ccMode').onclick = () => { mode = mode === 'qr' ? 'pdf' : 'qr'; draw(); };
  $('#ccShare').onclick = e => sharePdf(e.target);
  $('#ccQR').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { part = Math.max(0, part + Number(b.dataset.q)); draw(); } };
  const changed = () => { reset(); draw(); };
  $('#materialPdfCheckboxes').addEventListener('change', changed);
  $('#btnPdfSelectAll').addEventListener('click', changed);
  $('#btnPdfSelectNone').addEventListener('click', changed);
  $('#btnMatDetailPrint').addEventListener('click', () => { mode = 'pdf'; changed(); });
});
})();

;

(() => {
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { showToast('Memória do dispositivo cheia.', 'error'); } };
const close = () => document.getElementById('ccX')?.remove();
function panel(title, html) {
  close();
  const el = document.createElement('div'); el.id = 'ccX';
  el.style.cssText = 'position:fixed;inset:0;z-index:57;overflow:auto;background:var(--bg-app);padding:16px 16px 60px';
  el.innerHTML = `<div style="max-width:720px;margin:auto"><div class="flex justify-between items-center gap-2"><h2 class="font-bold text-xl">${escapeHTML(title)}</h2><button class="cc-btn" data-x>Fechar</button></div>${html}</div>`;
  el.querySelector('[data-x]').onclick = close;
  document.body.appendChild(el); return el;
}
const card = h => `<div class="macos-card rounded-2xl p-4 mt-3">${h}</div>`;

// ---------- Histórico (10 versões por ficha, sem fotografias) ----------
const keep = old => { if (!old) return; const h = get('cc_hist', {}); const { fotos, ...data } = old; h[old.id] = [{ at: Date.now(), data }, ...(h[old.id] || [])].slice(0, 10); put('cc_hist', h); };
const sR = saveRecord, sM = saveMaterialRecord;
saveRecord = (d, t, edit) => { keep(state.records.find(r => r.id === d.id)); return sR(d, t, edit); };
saveMaterialRecord = (d, edit) => { keep(state.materialRecords.find(m => m.id === d.id)); return sM(d, edit); };
function history(id, mat) {
  const versions = get('cc_hist', {})[id] || [];
  const el = panel('Histórico', versions.map((v, i) => card(`<p class="font-semibold">Versão anterior a ${new Date(v.at).toLocaleString('pt-PT')}</p><pre class="text-xs" style="white-space:pre-wrap">${escapeHTML(Object.entries(v.data).filter(([k, x]) => x && !['id', 'updatedAt'].includes(k)).map(([k, x]) => k + ': ' + (Array.isArray(x) ? x.map(m => m.nome).join(', ') : stripHTML(x))).join('\n'))}</pre><button class="cc-btn" data-v="${i}">Repor esta versão</button>`)).join('') || card('Ainda sem versões anteriores.'));
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b || !confirm('Repor esta versão?')) return;
    const list = mat ? state.materialRecords : state.records, i = list.findIndex(x => x.id === id); if (i < 0) return;
    keep(list[i]);
    list[i] = { ...versions[b.dataset.v].data, fotos: list[i].fotos, updatedAt: nowISO() };
    mat ? saveLocalMaterial() : saveLocalRecords();
    enqueueSync(mat ? 'upsertMaterial' : 'upsertRecord', list[i]); refreshUI(); close(); showToast('Versão reposta.', 'success');
  });
}

// ---------- QR que abre a ficha ----------
function ficheQR(id, title) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#ficha=' + encodeURIComponent(id)); q.make();
  panel(title, `<div style="max-width:300px;margin:16px auto;background:#fff;color:#111;padding:12px;text-align:center">${q.createSvgTag({ cellSize: 5, margin: 20, scalable: true })}<p class="font-bold">${escapeHTML(title)}</p></div><p class="text-sm">Faça uma captura de ecrã para imprimir. Quem o ler precisa do token.</p>`);
}
function openHash() {
  const id = decodeURIComponent((location.hash.match(/^#ficha=(.+)/) || [])[1] || '');
  if (!id || document.getElementById('ccAuth')) return;
  if (state.records.some(r => r.id === id)) openDetailModal(id);
  else if (state.materialRecords.some(m => m.id === id)) openMaterialDetailModal(id);
  else return;
  window.history.replaceState(null, '', location.pathname);
}
const unlocked = window.ccUnlocked;
window.ccUnlocked = () => { unlocked?.(); openHash(); };
addEventListener('hashchange', openHash);

// ---------- Estudo ----------
function study() {
  const r = state.records[Math.floor(Math.random() * state.records.length)];
  if (!r) return panel('Modo de estudo', card('Ainda não há registos.'));
  const el = panel('Modo de estudo', card(`<p class="font-bold">${escapeHTML(r.cirurgia)} · ${escapeHTML(r.cirurgiao)}</p><p class="mt-3">Qual o posicionamento, o material e os cuidados?</p>`) +
    `<div class="hidden" data-a>${card(`<p><b>Posicionamento:</b> ${escapeHTML(r.posicionamento || '—')}</p><p class="mt-3"><b>Material:</b> ${escapeHTML((r.materiais || []).map(m => m.nome).join(', ') || '—')}</p><p class="mt-3" style="white-space:pre-wrap"><b>Notas:</b> ${escapeHTML(r.notas || '—')}</p>`)}</div><div class="flex gap-2 mt-3"><button class="cc-btn" data-s>Mostrar resposta</button><button class="cc-btn" data-n>Seguinte</button></div>`);
  el.querySelector('[data-s]').onclick = () => el.querySelector('[data-a]').classList.remove('hidden');
  el.querySelector('[data-n]').onclick = study;
}

// ---------- Biblioteca de material ----------
const names = () => [...new Set([...Object.keys(get('cc_lib', {})), ...state.records.flatMap(r => (r.materiais || []).map(m => m.nome))])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt'));
const fillList = () => { document.getElementById('ccMats').innerHTML = names().map(n => `<option value="${escapeHTML(n)}">`).join(''); };
function library() {
  const lib = get('cc_lib', {});
  const row = n => `<div data-item="${escapeHTML(n)}"><p class="font-semibold">${escapeHTML(n)}</p><div class="flex flex-wrap gap-2 mt-1"><input data-f="ref" placeholder="Referência" value="${escapeHTML(lib[n]?.ref || '')}" class="macos-input rounded-lg px-2 py-1"><input data-f="local" placeholder="Local no armazém" value="${escapeHTML(lib[n]?.local || '')}" class="macos-input rounded-lg px-2 py-1"></div></div>`;
  const el = panel('Biblioteca de material', '<div class="flex gap-2 mt-3"><input data-new placeholder="Novo material" class="macos-input rounded-lg px-2 py-1 flex-1"><button class="cc-btn" data-add>Adicionar</button></div>' + names().map(n => card(row(n))).join(''));
  el.addEventListener('change', e => { const i = e.target.closest('[data-item]'); if (!i) return; const l = get('cc_lib', {}); (l[i.dataset.item] ||= {})[e.target.dataset.f] = e.target.value.trim(); put('cc_lib', l); });
  el.querySelector('[data-add]').onclick = () => { const n = el.querySelector('[data-new]').value.trim(); if (!n) return; const l = get('cc_lib', {}); l[n] ||= {}; put('cc_lib', l); fillList(); library(); };
}
const addRow = addMaterialRow;
addMaterialRow = item => {
  addRow(item);
  const row = $('#materialsRowsContainer').lastElementChild, n = row.querySelector('[data-field="nome"]');
  n.setAttribute('list', 'ccMats');
  n.addEventListener('change', () => { const x = get('cc_lib', {})[n.value.trim()], nota = row.querySelector('[data-field="nota"]'); if (x && !nota.value) nota.value = [x.ref, x.local].filter(Boolean).join(' · '); });
};

// ---------- Números sobre as fotografias ----------
function mark(idx) {
  const el = panel('Marcar fotografia', '<p class="text-sm mt-2">Toque na imagem para colocar 1, 2, 3…</p><canvas style="width:100%;margin-top:8px"></canvas><button class="cc-btn mt-3" data-tool>Ferramenta: números</button> <button class="cc-btn mt-3" data-ok>Guardar marcas</button>');
  el.style.zIndex = 58;
  const c = el.querySelector('canvas'), g = c.getContext('2d'), img = new Image(); let n = 0;
  img.onload = () => { c.width = img.width; c.height = img.height; g.drawImage(img, 0, 0); };
  img.src = state.formPhotos[idx].dataUrl;
  c.onclick = e => {
    const b = c.getBoundingClientRect(), x = (e.clientX - b.left) * c.width / b.width, y = (e.clientY - b.top) * c.height / b.height, s = c.width / 30;
    if (arrow) {
      if (!from) { from = [x, y]; return; }
      const a = Math.atan2(y - from[1], x - from[0]);
      g.strokeStyle = '#facc15'; g.lineWidth = s / 3; g.beginPath(); g.moveTo(...from); g.lineTo(x, y);
      [-0.5, 0.5].forEach(d => { g.moveTo(x, y); g.lineTo(x - s * 1.5 * Math.cos(a + d), y - s * 1.5 * Math.sin(a + d)); });
      g.stroke(); from = null; return;
    }
    g.fillStyle = '#1d4ed8'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = `bold ${s * 1.2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(++n, x, y);
  };
  let arrow = false, from = null;
  el.querySelector('[data-tool]').onclick = e => { arrow = !arrow; from = null; e.target.textContent = 'Ferramenta: ' + (arrow ? 'setas (2 toques)' : 'números'); };
  el.querySelector('[data-ok]').onclick = () => { state.formPhotos[idx].dataUrl = c.toDataURL('image/jpeg', .8); renderFormPhotos(); close(); };
}
const rP = renderFormPhotos;
renderFormPhotos = () => { rP(); $$('#formPhotosGrid [data-photo-caption]').forEach(i => i.insertAdjacentHTML('afterend', `<button type="button" class="cc-btn" data-mark="${i.dataset.photoCaption}">Marcar números</button>`)); };

document.addEventListener('DOMContentLoaded', () => {
  document.body.insertAdjacentHTML('beforeend', '<datalist id="ccMats"></datalist>'); fillList();
  $('#formPhotosGrid').addEventListener('click', e => { const b = e.target.closest('[data-mark]'); if (b) mark(Number(b.dataset.mark)); });
  $('#configView').insertAdjacentHTML('afterbegin', '<div class="flex flex-wrap gap-2"><button class="cc-btn" id="ccStudy">Modo de estudo</button><button class="cc-btn" id="ccLib">Biblioteca de material</button></div>');
  $('#ccStudy').onclick = study; $('#ccLib').onclick = library;
  [['#btnDetailEdit', 'detailModal', false], ['#btnMatDetailEdit', 'materialDetailModal', true]].forEach(([sel, modal, mat]) => {
    const add = (label, fn) => {
      const b = document.createElement('button'); b.className = 'cc-btn'; b.textContent = label;
      b.onclick = () => { const id = mat ? state.activeMaterialDetailId : state.activeDetailId; const x = (mat ? state.materialRecords : state.records).find(i => i.id === id); closeModal(modal); fn(id, x); };
      $(sel).before(b);
    };
    add('Histórico', id => history(id, mat));
    add('QR da ficha', (id, x) => ficheQR(id, x.cirurgia));
    if (!mat) add('Protocolo', (id, r) => {
      const found = state.materialRecords.filter(m => normalizeKey(m.cirurgia) === normalizeKey(r.cirurgia));
      const m = found.find(i => normalizeKey(i.cirurgiao) === normalizeKey(r.cirurgiao)) || found.find(i => !i.cirurgiao);
      if (m) return openMaterialDetailModal(m.id);
      openMaterialForm({ ...r, id: '', anestesia: '', implantes: '', instrumental: (r.materiais || []).map(i => i.qtd + ' × ' + i.nome).join('\n') }, true);
      $('#materialFormModalTitle').textContent = 'Novo protocolo a partir do registo';
    });
  });
  setTimeout(openHash, 0);
});
})();

;
(() => {
  // só aceitar imagens embebidas (dados vindos da folha ou de importação)
  const np = normalizePhotos;
  normalizePhotos = p => np(p).filter(x => /^data:image\/[a-z+]+;base64,[A-Za-z0-9+\/=]+$/.test(x && x.dataUrl));
  // atalhos no computador: / pesquisa, N novo
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (document.querySelector('#ccAuth,#ccX,#ccFull,[role=dialog].flex')) return;
    if (e.key === '/') { e.preventDefault(); $('#searchInput').focus(); }
    if (e.key.toLowerCase() === 'n') { e.preventDefault(); $('#btnNewRecord:not(.hidden)')?.click(); }
  });
})();

;
(() => {
  // no computador quem faz scroll é a área de conteúdo, não a janela
  const toTop = window.scrollTo.bind(window);
  window.scrollTo = (...a) => { toTop(...a); document.querySelector('.app-main-wrap')?.scrollTo?.(...a); };
  // editar médico e hábitos a partir do detalhe do registo
  const base = openDetailModal;
  openDetailModal = id => {
    base(id);
    const r = state.records.find(x => x.id === id); if (!r) return;
    const box = $('#detailBody .bg-indigo-500\\/10') || $('#detailBody [data-tab="Preparação"]');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cc-btn mt-3'; b.textContent = 'Editar médico e hábitos';
    b.onclick = () => {
      const h = findSurgeonHabit(r.cirurgiao);
      closeModal('detailModal'); switchNav('medicos');
      $('#habitSurgeonName').value = r.cirurgiao;
      $('#habitSurgeonSpecialty').value = h?.especialidade || r.especialidade || '';
      $('#habitSurgeonText').value = h?.habitos || '';
      $('#habitSurgeonText').focus();
    };
    box?.appendChild(b);
  };
})();
