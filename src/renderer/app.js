class ApiTesterApp {
  constructor() {
    this.currentRequest = {
      method: 'GET',
      url: '',
      headers: {},
      params: {},
      body: '',
      bodyType: 'none',
      auth: { type: 'none' }
    };
    this.settings = { requestTimeout: 30000 };
    this.testHistory = [];
    this.savedTests = [];
    this.lastResponse = null;

    this.initializeApp();
  }

  async initializeApp() {
    try {
      this.setupEventListeners();
      this.initializeTabs();
      this.initializeKeyValueEditors();
      await this.loadSavedTests();
      await this.loadTestHistory();
      this.addDefaultHeaders();
      this.handleBodyTypeChange('none');
      this.activateDefaultTabs();
      console.log('API Tester Pro initialized successfully');
    } catch (error) {
      console.error('Failed to initialize app:', error);
      this.showToast('Failed to initialize application', 'error');
    }
  }

  activateDefaultTabs() {
    const setActive = (containerSel, paneContainerSel) => {
      const firstBtn = document.querySelector(`${containerSel} .tab-btn`);
      const firstPane = document.querySelector(`${paneContainerSel} .tab-pane`);
      if (firstBtn && firstPane) {
        firstBtn.classList.add('active');
        firstPane.classList.add('active');
      }
    };
    setActive('.request-tabs', '.request-section');
    setActive('.response-tabs', '.response-section');
  }

  setupEventListeners() {
    const sendBtn = document.getElementById('send-btn');
    const saveTestBtn = document.getElementById('save-test-btn');
    if (sendBtn) sendBtn.addEventListener('click', () => this.sendRequest());
    if (saveTestBtn) saveTestBtn.addEventListener('click', () => this.showSaveTestModal());

    const newRequestBtn = document.getElementById('new-request-btn');
    const refreshTestsBtn = document.getElementById('refresh-tests-btn');
    const batchTestBtn = document.getElementById('batch-test-btn');
    const importBtn = document.getElementById('import-btn');
    const exportBtn = document.getElementById('export-btn');
    const settingsBtn = document.getElementById('settings-btn');
    const clearHistoryBtn = document.getElementById('clear-history-btn');

    if (newRequestBtn) newRequestBtn.addEventListener('click', () => this.newRequest());
    if (refreshTestsBtn) refreshTestsBtn.addEventListener('click', () => this.loadSavedTests());
    if (batchTestBtn) batchTestBtn.addEventListener('click', () => this.showBatchTestModal());
    if (importBtn) importBtn.addEventListener('click', () => this.importCollection());
    if (exportBtn) exportBtn.addEventListener('click', () => this.exportCollection());
    if (settingsBtn) settingsBtn.addEventListener('click', () => this.showSettingsModal());
    if (clearHistoryBtn) clearHistoryBtn.addEventListener('click', () => this.clearAllHistory());

    const methodFilter = document.getElementById('method-filter');
    const urlFilter = document.getElementById('url-filter');
    if (methodFilter) methodFilter.addEventListener('change', () => this.filterHistory());
    if (urlFilter) urlFilter.addEventListener('input', () => this.filterHistory());

    document.querySelectorAll('input[name="body-type"]').forEach(radio => {
      radio.addEventListener('change', (e) => this.handleBodyTypeChange(e.target.value));
    });
    document.querySelectorAll('input[name="auth-type"]').forEach(radio => {
      radio.addEventListener('change', (e) => this.handleAuthTypeChange(e.target.value));
    });

    this.setupFileUpload();
    this.setupFormDataEditor();
    this.setupModalEvents();

    const responseFormat = document.getElementById('response-format');
    if (responseFormat) {
      responseFormat.addEventListener('change', (e) => {
        this.formatResponse(this.lastResponse, e.target.value);
      });
    }

    const copyResponseBtn = document.getElementById('copy-response-btn');
    const downloadResponseBtn = document.getElementById('download-response-btn');
    if (copyResponseBtn) copyResponseBtn.addEventListener('click', () => this.copyResponse());
    if (downloadResponseBtn) downloadResponseBtn.addEventListener('click', () => this.downloadResponse());

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'Enter') { e.preventDefault(); this.sendRequest(); }
        else if (e.key === 's') { e.preventDefault(); this.showSaveTestModal(); }
      }
    });
  }

  initializeTabs() {
    // Request tabs: data-tab = params|headers|body|auth -> target id is `${val}-tab`
    document.querySelectorAll('.request-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-tab');
        document.querySelectorAll('.request-section .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.request-section .tab-pane').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const pane = document.getElementById(`${val}-tab`);
        if (pane) pane.classList.add('active');
      });
    });

    // Response tabs: data-tab matches target id
    document.querySelectorAll('.response-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab');
        document.querySelectorAll('.response-section .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.response-section .tab-pane').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const pane = document.getElementById(targetId);
        if (pane) pane.classList.add('active');
      });
    });
  }

  initializeKeyValueEditors() {
    const createRow = (key = '', value = '', desc = '') => {
      const row = document.createElement('div');
      row.className = 'kv-row';
      row.innerHTML = `
        <input type="text" class="kv-key" placeholder="Key" value="${this.escapeHtml(key)}">
        <input type="text" class="kv-value" placeholder="Value" value="${this.escapeHtml(value)}">
        <input type="text" class="kv-desc" placeholder="Description" value="${this.escapeHtml(desc)}">
        <button type="button" class="delete-btn btn btn-danger btn-small"><i class="fas fa-times"></i></button>
      `;
      row.querySelector('.delete-btn').addEventListener('click', () => row.remove());
      return row;
    };

    const paramsContainer = document.getElementById('params-editor');
    const headersContainer = document.getElementById('headers-editor');
    const addParamBtn = document.querySelector('.add-param-btn');
    const addHeaderBtn = document.querySelector('.add-header-btn');

    if (paramsContainer && addParamBtn) {
      addParamBtn.addEventListener('click', () => paramsContainer.appendChild(createRow()));
      paramsContainer.appendChild(createRow());
    }
    if (headersContainer && addHeaderBtn) {
      addHeaderBtn.addEventListener('click', () => headersContainer.appendChild(createRow()));
      headersContainer.appendChild(createRow());
    }
  }

  readKeyValueEditor(rootSel) {
    const root = document.querySelector(rootSel);
    const result = {};
    if (!root) return result;
    root.querySelectorAll('.kv-row').forEach(row => {
      const key = row.querySelector('.kv-key')?.value?.trim();
      if (!key) return;
      const val = row.querySelector('.kv-value')?.value ?? '';
      result[key] = val;
    });
    return result;
  }

  async loadTestHistory(filters = {}) {
    try {
      const res = await window.electronAPI.getTestHistory(filters);
      if (res?.success) {
        this.testHistory = res.data || [];
      } else {
        this.testHistory = [];
      }
      this.renderHistoryList();
    } catch (e) {
      console.error(e);
    }
  }

  renderHistoryList() {
    const list = document.getElementById('history-list');
    if (!list) return;
    list.innerHTML = '';
    this.testHistory.forEach((h, idx) => {
      const item = document.createElement('div');
      item.className = 'history-item';
      const date = new Date(h.timestamp).toLocaleString();
      item.innerHTML = `
        <div class="history-line">
          <span class="method ${this.escapeHtml(h.method)}">${this.escapeHtml(h.method)}</span>
          <span class="url">${this.escapeHtml(h.url)}</span>
        </div>
        <div class="history-meta">${this.escapeHtml(date)} · ${h.response?.responseTime || 0}ms · ${h.response?.status || ''}</div>
      `;
      item.addEventListener('click', () => this.loadRequestFromHistory(idx));
      list.appendChild(item);
    });
  }

  loadRequestFromHistory(index) {
    const h = this.testHistory[index];
    if (!h) return;
    document.getElementById('method-select').value = h.method;
    document.getElementById('url-input').value = h.url;

    // headers
    this.setKeyValueEditor('#headers-editor', h.headers || {});
    // params
    this.setKeyValueEditor('#params-editor', h.params || {});

    // body (stored as text in history)
    const body = h.body || '';
    const bodyType = this.detectBodyTypeFromHeaders(h.headers, body);
    this.handleBodyTypeChange(bodyType);
    if (bodyType === 'json' || bodyType === 'text') {
      document.getElementById('body-text').value = body;
    }
  }

  setKeyValueEditor(rootSel, obj) {
    const root = document.querySelector(rootSel);
    if (!root) return;
    root.innerHTML = '';
    const addRow = (k = '', v = '', d = '') => {
      const row = document.createElement('div');
      row.className = 'kv-row';
      row.innerHTML = `
        <input type="text" class="kv-key" placeholder="Key" value="${this.escapeHtml(k)}">
        <input type="text" class="kv-value" placeholder="Value" value="${this.escapeHtml(v)}">
        <input type="text" class="kv-desc" placeholder="Description" value="${this.escapeHtml(d)}">
        <button type="button" class="delete-btn btn btn-danger btn-small"><i class="fas fa-times"></i></button>
      `;
      row.querySelector('.delete-btn').addEventListener('click', () => row.remove());
      root.appendChild(row);
    };
    const keys = Object.keys(obj || {});
    if (!keys.length) { addRow(); return; }
    keys.forEach(k => addRow(k, obj[k], ''));
  }

  async loadSavedTests() {
    try {
      const res = await (window.electronAPI.getTests ? window.electronAPI.getTests() : Promise.resolve({ success: true, data: [] }));
      if (res?.success) this.savedTests = res.data || res;
      else this.savedTests = [];
      this.renderSavedTestsList();
    } catch (e) {
      console.error(e);
    }
  }

  renderSavedTestsList() {
    const list = document.getElementById('saved-tests-list');
    if (!list) return;
    list.innerHTML = '';
    this.savedTests.forEach(test => {
      const item = document.createElement('div');
      item.className = 'test-item';
      item.innerHTML = `
        <div class="test-title">${this.escapeHtml(test.name)}</div>
        <div class="test-desc">${this.escapeHtml(test.description || '')}</div>
      `;
      item.addEventListener('click', () => this.loadRequestFromSaved(test));
      list.appendChild(item);
    });
  }

  loadRequestFromSaved(test) {
    const req = test.request_data || {};
    document.getElementById('method-select').value = req.method || 'GET';
    document.getElementById('url-input').value = req.url || '';
    this.setKeyValueEditor('#headers-editor', req.headers || {});
    this.setKeyValueEditor('#params-editor', req.params || {});
    const bodyType = req.bodyType || this.detectBodyTypeFromHeaders(req.headers, req.body);
    this.handleBodyTypeChange(bodyType);
    if (bodyType === 'json' || bodyType === 'text') {
      document.getElementById('body-text').value = req.body || '';
    }
  }

  addDefaultHeaders() {
    const headers = this.readKeyValueEditor('#headers-editor');
    if (!Object.keys(headers).length) {
      this.setKeyValueEditor('#headers-editor', { Accept: 'application/json' });
    }
  }

  handleBodyTypeChange(type) {
    this.currentRequest.bodyType = type;
    const textC = document.getElementById('body-text-container');
    const formC = document.getElementById('body-form-container');
    const binC = document.getElementById('body-binary-container');
    if (!textC || !formC || !binC) return;
    textC.style.display = type === 'json' || type === 'text' ? 'block' : 'none';
    formC.style.display = type === 'form' ? 'block' : 'none';
    binC.style.display = type === 'binary' ? 'block' : 'none';
    // clear file on change to avoid IPC cloning
    if (type !== 'binary') this.currentRequest.file = null;
  }

  handleAuthTypeChange(type) {
    this.currentRequest.auth = { type };
    const container = document.getElementById('auth-fields');
    if (!container) return;
    container.innerHTML = '';
    if (type === 'basic') {
      container.innerHTML = `
        <input type="text" id="auth-username" placeholder="Username">
        <input type="password" id="auth-password" placeholder="Password">
      `;
    } else if (type === 'bearer') {
      container.innerHTML = `<input type="password" id="auth-token" placeholder="Bearer Token">`;
    } else if (type === 'api-key') {
      container.innerHTML = `
        <input type="text" id="api-key-name" placeholder="Key Name (e.g., X-API-Key)">
        <input type="password" id="api-key-value" placeholder="Key Value">
        <select id="api-key-add-to">
          <option value="header">Add to Header</option>
          <option value="query">Add to Query</option>
        </select>
      `;
    }
  }

  applyAuth(headers, params) {
    const t = this.currentRequest.auth?.type || 'none';
    if (t === 'basic') {
      const u = document.getElementById('auth-username')?.value || '';
      const p = document.getElementById('auth-password')?.value || '';
      const token = btoa(`${u}:${p}`);
      headers['Authorization'] = `Basic ${token}`;
    } else if (t === 'bearer') {
      const tok = document.getElementById('auth-token')?.value || '';
      if (tok) headers['Authorization'] = `Bearer ${tok}`;
    } else if (t === 'api-key') {
      const name = document.getElementById('api-key-name')?.value || '';
      const val = document.getElementById('api-key-value')?.value || '';
      const where = document.getElementById('api-key-add-to')?.value || 'header';
      if (name && val) {
        if (where === 'header') headers[name] = val;
        else params[name] = val;
      }
    }
  }

  newRequest() {
    document.getElementById('method-select').value = 'GET';
    document.getElementById('url-input').value = '';
    this.setKeyValueEditor('#headers-editor', {});
    this.setKeyValueEditor('#params-editor', {});
    document.getElementById('body-text').value = '';
    this.handleBodyTypeChange('none');
  }

  async sendRequest() {
    try {
      const method = document.getElementById('method-select').value;
      const url = document.getElementById('url-input').value.trim();
      if (!url) { this.showToast('Enter a URL', 'warning'); return; }

      const headers = this.readKeyValueEditor('#headers-editor');
      const params = this.readKeyValueEditor('#params-editor');
      this.applyAuth(headers, params);

      const bodyType = this.currentRequest.bodyType || 'none';
      const bodyPayload = await this.prepareRequestBody(bodyType);

      const requestData = {
        method,
        url,
        headers,
        params,
        bodyType,
        timeout: parseInt(document.getElementById('request-timeout')?.value || this.settings.requestTimeout, 10),
        ...bodyPayload
      };

      this.showLoading(true);
      const res = await window.electronAPI.sendRequest(requestData);
      this.lastResponse = res;
      this.displayResponse(res);
      await this.loadTestHistory();
    } catch (e) {
      console.error(e);
      this.showToast('Failed to send request', 'error');
    } finally {
      this.showLoading(false);
    }
  }

  async prepareRequestBody(bodyType) {
    // Remove any non-clonable objects before IPC
    delete this.currentRequest.fileData;

    if (bodyType === 'none') {
      return { body: '' };
    }
    if (bodyType === 'json' || bodyType === 'text') {
      const text = document.getElementById('body-text')?.value || '';
      if (bodyType === 'json') {
        try { JSON.parse(text || '{}'); } catch { throw new Error('Invalid JSON'); }
      }
      return { body: text };
    }
    if (bodyType === 'form') {
      const body = await this.collectFormData();
      // ensure no lingering file object
      delete this.currentRequest.file;
      return { body };
    }
    if (bodyType === 'binary') {
      const f = this.currentRequest.file;
      if (!f) return { body: '', fileData: null };
      const buf = new Uint8Array(await this.readFileAsArrayBuffer(f));
      const fileData = { name: f.name, type: f.type || 'application/octet-stream', size: f.size, data: Array.from(buf) };
      delete this.currentRequest.file;
      return { body: null, fileData };
    }
    return { body: '' };
  }

  async collectFormData() {
    const map = {};
    const rows = document.querySelectorAll('#form-data-editor .form-data-row');
    for (const row of rows) {
      const key = row.querySelector('.form-key')?.value?.trim();
      if (!key) continue;
      const typ = row.querySelector('.form-type')?.value || 'text';
      if (typ === 'text') {
        map[key] = { type: 'text', value: row.querySelector('.form-value')?.value || '' };
      } else {
        const fileInput = row.querySelector('.form-file');
        const file = fileInput?.files?.[0];
        if (file) {
          const u8 = new Uint8Array(await this.readFileAsArrayBuffer(file));
          map[key] = { type: 'file', file: { name: file.name, type: file.type, size: file.size, data: Array.from(u8) } };
        }
      }
    }
    return map;
  }

  setupFileUpload() {
    const fileInput = document.getElementById('file-input');
    const dropZone = document.getElementById('file-drop-zone');
    const selectFileBtn = document.getElementById('select-file-btn');
    const removeFileBtn = document.getElementById('remove-file-btn');
    const fileInfo = document.getElementById('selected-file-info');

    if (!fileInput || !dropZone) return;

    selectFileBtn?.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) this.handleFileSelection(file);
    });
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
    dropZone.addEventListener('dragleave', () => { dropZone.classList.remove('drag-over'); });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault(); dropZone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file) this.handleFileSelection(file);
    });
    removeFileBtn?.addEventListener('click', () => {
      if (fileInput) fileInput.value = '';
      if (fileInfo) fileInfo.style.display = 'none';
      this.currentRequest.file = null;
    });
    dropZone.addEventListener('click', () => fileInput.click());
  }

  handleFileSelection(file) {
    const fileInfo = document.getElementById('selected-file-info');
    const fileName = document.getElementById('file-name');
    const fileSize = document.getElementById('file-size');
    if (fileName) fileName.textContent = file.name;
    if (fileSize) fileSize.textContent = this.formatFileSize(file.size);
    if (fileInfo) fileInfo.style.display = 'block';
    this.currentRequest.file = file;
  }

  setupFormDataEditor() {
    const addBtn = document.querySelector('.add-form-data-btn');
    const container = document.getElementById('form-data-editor');
    if (!addBtn || !container) return;
    addBtn.addEventListener('click', () => this.addFormDataRow(container));
    this.addFormDataRow(container);
  }

  addFormDataRow(container) {
    const row = document.createElement('div');
    row.className = 'form-data-row';
    row.innerHTML = `
      <input type="text" placeholder="Key" class="form-key">
      <input type="text" placeholder="Value" class="form-value">
      <select class="form-type">
          <option value="text">Text</option>
          <option value="file">File</option>
      </select>
      <button type="button" class="delete-btn btn btn-danger btn-small"><i class="fas fa-times"></i></button>
    `;
    row.querySelector('.delete-btn').addEventListener('click', () => row.remove());
    container.appendChild(row);
    const typeSelect = row.querySelector('.form-type');
    const valueInput = row.querySelector('.form-value');
    typeSelect.addEventListener('change', (e) => {
      if (e.target.value === 'file') {
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.className = 'form-file';
        valueInput.style.display = 'none';
        valueInput.parentNode.insertBefore(fileInput, valueInput.nextSibling);
      } else {
        const fileInput = row.querySelector('.form-file');
        if (fileInput) fileInput.remove();
        valueInput.style.display = 'block';
      }
    });
  }

  setupModalEvents() {
    document.querySelectorAll('.close, .modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        if (modal) this.hideModal(modal.id);
      });
    });
    document.querySelectorAll('.modal').forEach(modal => {
      modal.addEventListener('click', (e) => { if (e.target === modal) this.hideModal(modal.id); });
    });

    document.getElementById('save-test-confirm')?.addEventListener('click', () => this.saveTest());
    document.getElementById('run-batch-confirm')?.addEventListener('click', () => this.runBatchTests());
    document.getElementById('select-all-tests')?.addEventListener('click', () => this.selectAllTests(true));
    document.getElementById('deselect-all-tests')?.addEventListener('click', () => this.selectAllTests(false));
    document.getElementById('save-settings')?.addEventListener('click', () => this.saveSettings());
    const delSaved = document.getElementById('delete-selected-saved');
    const delHistory = document.getElementById('delete-selected-history');
    const clrSaved = document.getElementById('clear-all-saved');
    const clrHistory = document.getElementById('clear-all-history');
    if (delSaved) delSaved.addEventListener('click', () => this.deleteSelectedSaved());
    if (delHistory) delHistory.addEventListener('click', () => this.deleteSelectedHistory());
    if (clrSaved) clrSaved.addEventListener('click', () => this.clearAllSaved());
    if (clrHistory) clrHistory.addEventListener('click', () => this.clearAllHistory());
  }

  async deleteSelectedSaved() {
    const ids = Array.from(document.querySelectorAll('#collection-preview .select-saved:checked')).map(el => parseInt(el.value, 10));
    if (!ids.length) { this.showToast('No saved tests selected', 'warning'); return; }
    if (!confirm(`Delete ${ids.length} saved test(s)?`)) return;
    for (const id of ids) { try { await window.electronAPI.deleteTest(id); } catch (e) { console.error(e); } }
    await this.loadSavedTests();
    this.renderCollectionSelection();
    this.showToast('Selected saved tests deleted', 'success');
  }

  async deleteSelectedHistory() {
    const idxs = Array.from(document.querySelectorAll('#collection-preview .select-history:checked')).map(el => parseInt(el.value, 10));
    if (!idxs.length) { this.showToast('No history selected', 'warning'); return; }
    if (!confirm(`Delete ${idxs.length} history record(s)?`)) return;
    const ids = idxs.map(i => this.testHistory[i]?.id).filter(Boolean);
    if (ids.length) {
      try { await window.electronAPI.deleteHistory(ids); } catch (e) { console.error(e); }
      await this.loadTestHistory();
    }
    this.renderCollectionSelection();
    this.showToast('Selected history deleted', 'success');
  }

  async clearAllSaved() {
    if (!this.savedTests.length) return;
    if (!confirm('Delete ALL saved tests?')) return;
    for (const t of this.savedTests) { try { await window.electronAPI.deleteTest(t.id); } catch (e) { console.error(e); } }
    await this.loadSavedTests();
    this.renderCollectionSelection();
    this.showToast('All saved tests deleted', 'success');
  }

  async clearAllHistory() {
    if (!this.testHistory.length) return;
    if (!confirm('Clear ALL history? This cannot be undone.')) return;
    try { await window.electronAPI.clearHistory(); } catch (e) { console.error(e); }
    await this.loadTestHistory();
    this.renderCollectionSelection();
    this.showToast('All history cleared', 'success');
  }

  showSaveTestModal() { this.showModal('save-test-modal'); }
  showBatchTestModal() { this.renderBatchList(); this.showModal('batch-test-modal'); }
  showSettingsModal() {
    document.getElementById('request-timeout').value = this.settings.requestTimeout || 30000;
    this.showModal('settings-modal');
  }

  showModal(id) { const m = document.getElementById(id); if (m) m.style.display = 'block'; }
  hideModal(id) { const m = document.getElementById(id); if (m) m.style.display = 'none'; }

  async saveTest() {
    try {
      const name = document.getElementById('test-name').value.trim();
      if (!name) { this.showToast('Enter a test name', 'warning'); return; }
      const description = document.getElementById('test-description').value;
      const tags = (document.getElementById('test-tags').value || '').split(',').map(s => s.trim()).filter(Boolean);

      const headers = this.readKeyValueEditor('#headers-editor');
      const params = this.readKeyValueEditor('#params-editor');
      const bodyType = this.currentRequest.bodyType || 'none';
      const body = (bodyType === 'json' || bodyType === 'text') ? (document.getElementById('body-text').value || '') : '';
      const request_data = { method: document.getElementById('method-select').value, url: document.getElementById('url-input').value.trim(), headers, params, bodyType, body };

      const res = await window.electronAPI.saveTest({ name, description, request_data, tags });
      if (res?.success) {
        this.hideModal('save-test-modal');
        await this.loadSavedTests();
        this.showToast('Test saved', 'success');
      } else {
        this.showToast('Failed to save test', 'error');
      }
    } catch (e) { console.error(e); this.showToast('Failed to save test', 'error'); }
  }

  renderBatchList() {
    const list = document.getElementById('batch-test-list');
    if (!list) return;
    list.innerHTML = '';
    this.savedTests.forEach(t => {
      const row = document.createElement('div');
      row.className = 'batch-row';
      row.innerHTML = `<label><input type="checkbox" class="batch-select" value="${t.id}"> ${this.escapeHtml(t.name)}</label>`;
      list.appendChild(row);
    });
  }

  selectAllTests(val) {
    document.querySelectorAll('#batch-test-list .batch-select').forEach(cb => { cb.checked = !!val; });
  }

  async runBatchTests() {
    const ids = Array.from(document.querySelectorAll('#batch-test-list .batch-select:checked')).map(cb => parseInt(cb.value, 10));
    if (!ids.length) { this.showToast('Select at least one test', 'warning'); return; }
    try {
      this.showLoading(true);
      const results = await window.electronAPI.runBatchTests(ids);
      console.log('Batch results', results);
      this.hideModal('batch-test-modal');
      this.showToast('Batch executed', 'success');
    } catch (e) { console.error(e); this.showToast('Batch failed', 'error'); }
    finally { this.showLoading(false); }
  }

  async importCollection() {
    try {
      const res = await window.electronAPI.importTestCollection();
      if (res?.success) { await this.loadSavedTests(); this.showToast(`Imported ${res.importedCount} test(s)`, 'success'); }
    } catch (e) { console.error(e); this.showToast('Import failed', 'error'); }
  }

  async exportCollection() {
    try {
      const ids = this.savedTests.map(t => t.id);
      const res = await window.electronAPI.exportTestCollection(ids);
      if (res?.success) this.showToast('Exported successfully', 'success');
    } catch (e) { console.error(e); this.showToast('Export failed', 'error'); }
  }

  async saveSettings() {
    try {
      const key = document.getElementById('gemini-api-key').value.trim();
      const timeout = parseInt(document.getElementById('request-timeout').value || '30000', 10);
      if (key) await window.electronAPI.setGeminiApiKey(key);
      this.settings.geminiApiKey = key;
      this.settings.requestTimeout = timeout;
      this.hideModal('settings-modal');
      this.showToast('Settings saved', 'success');
    } catch (e) { console.error(e); this.showToast('Failed to save settings', 'error'); }
  }

  renderCollectionSelection() {
    const container = document.getElementById('collection-preview');
    if (!container) return;
    const savedList = this.savedTests.map(t => `
      <div class="collect-row">
        <label><input type="checkbox" class="select-saved" value="${t.id}"> ${this.escapeHtml(t.name)}</label>
      </div>`).join('');

    const historyList = this.testHistory.map((h, idx) => `
      <div class="collect-row">
        <label><input type="checkbox" class="select-history" value="${idx}"> ${this.escapeHtml(h.method)} ${this.escapeHtml(h.url)}</label>
      </div>`).join('');

    container.innerHTML = `
      <div class="collect-section"><h4>Saved Tests</h4>${savedList || '<em>No saved tests</em>'}</div>
      <div class="collect-section"><h4>History</h4>${historyList || '<em>No history</em>'}</div>
    `;
  }

  async generateCollection() {
    const includeCurrent = document.getElementById('include-current')?.checked;
    const aiInstructions = document.getElementById('ai-generation-instructions')?.value || '';
    try {
      const selectedSavedIds = Array.from(document.querySelectorAll('#collection-preview .select-saved:checked')).map(el => parseInt(el.value, 10));
      const selectedHistoryIdxs = Array.from(document.querySelectorAll('#collection-preview .select-history:checked')).map(el => parseInt(el.value, 10));

      const selectedSaved = this.savedTests.filter(t => selectedSavedIds.includes(t.id));
      const selectedHistory = selectedHistoryIdxs.map(i => this.testHistory[i]).filter(Boolean);

      let currentBlock = null;
      if (includeCurrent) {
        currentBlock = {
          name: 'Current Request',
          request_data: {
            method: document.getElementById('method-select').value,
            url: document.getElementById('url-input').value.trim(),
            headers: JSON.stringify(this.readKeyValueEditor('#headers-editor')),
            body: document.getElementById('body-text')?.value || ''
          },
          sampleResponse: this.lastResponse ? { type: this.lastResponse.dataType, data: this.lastResponse.data } : null
        };
      }

      const selectedTests = [];
      if (currentBlock) {
        selectedTests.push({
          name: currentBlock.name,
          method: currentBlock.request_data.method,
          url: currentBlock.request_data.url,
          headers: JSON.parse(currentBlock.request_data.headers || '{}'),
          body: currentBlock.request_data.body,
          description: 'Current request',
          sampleResponse: currentBlock.sampleResponse || null
        });
      }
      selectedSaved.forEach(t => selectedTests.push({
        name: t.name,
        method: t.request_data.method,
        url: t.request_data.url,
        headers: JSON.parse(t.request_data.headers || '{}'),
        body: t.request_data.body,
        description: t.description || ''
      }));
      selectedHistory.forEach(h => selectedTests.push({
        name: 'History ' + (h.id || ''),
        method: h.method,
        url: h.url,
        headers: h.headers || {},
        body: h.body || '',
        description: 'History item generated on ' + new Date(h.timestamp).toLocaleString(),
        sampleResponse: h.response ? { type: h.response.dataType || h.response.type, data: h.response.data } : null
      }));

      if (!selectedTests.length) { this.showToast('Select at least one item', 'warning'); return; }

      this.showLoading(true);
      const gen = await window.electronAPI.generateCollection({ selectedTests, apiEndpoint: '', description: aiInstructions });
      if (!gen.success) throw new Error(gen.error || 'Generation failed');

      const blob = new Blob([gen.htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'api-test-collection.html'; a.click();
      URL.revokeObjectURL(url);

      this.hideModal('collection-modal');
      this.showToast('Frontend generated', 'success');
    } catch (error) {
      this.showToast('Failed to generate collection: ' + error.message, 'error');
    } finally {
      this.showLoading(false);
    }
  }

  async analyzeError() {
    if (!this.lastResponse || this.lastResponse.success) return;
    const errorData = {
      method: document.getElementById('method-select').value,
      url: document.getElementById('url-input').value.trim(),
      headers: this.readKeyValueEditor('#headers-editor'),
      bodyType: this.currentRequest.bodyType,
      body: document.getElementById('body-text')?.value || '',
      error: this.lastResponse,
      responseTime: this.lastResponse.responseTime,
      responseData: this.lastResponse.data
    };
    try {
      this.showLoading(true);
      const res = await window.electronAPI.analyzeError(errorData);
      const container = document.getElementById('error-analysis-content');
      if (res.success) {
        container.textContent = res.analysis;
      } else {
        container.textContent = res.error || 'Analysis failed';
      }
      document.getElementById('error-analysis').style.display = 'block';
    } catch (e) { console.error(e); }
    finally { this.showLoading(false); }
  }

  displayResponse(res) {
    const statusEl = document.getElementById('response-status');
    const timeEl = document.getElementById('response-time');
    const sizeEl = document.getElementById('response-size');
    if (statusEl) statusEl.textContent = `${res.status || 'ERR'} ${res.statusText || ''}`;
    if (timeEl) timeEl.textContent = `${res.responseTime || 0} ms`;
    if (sizeEl) sizeEl.textContent = res.size ? `${res.size} B` : '';

    this.formatResponse(res, document.getElementById('response-format')?.value || 'json');
    this.displayResponseHeaders(res.headers || {});

    const errSec = document.getElementById('error-analysis');
    if (errSec) errSec.style.display = res.success ? 'none' : 'block';
  }

  formatResponse(res, format) {
    const bodyEl = document.getElementById('response-body');
    if (!bodyEl) return;
    bodyEl.innerHTML = '';

    const type = res.dataType || format;
    if (type === 'image') {
      const img = document.createElement('img');
      img.src = res.data; img.style.maxWidth = '100%';
      bodyEl.appendChild(img);
      return;
    }

    const pre = document.createElement('pre');
    const code = document.createElement('code');
    if (type === 'json') code.className = 'language-json';
    else if (type === 'xml') code.className = 'language-xml';
    else if (type === 'html') code.className = 'language-html';
    else code.className = 'language-text';
    code.textContent = typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2);
    pre.appendChild(code); bodyEl.appendChild(pre);
    if (window.hljs) { try { window.hljs.highlightElement(code); } catch {} }
  }

  displayResponseHeaders(headers) {
    const container = document.getElementById('response-headers-content');
    if (!container) return;
    container.innerHTML = '';
    Object.entries(headers || {}).forEach(([k, v]) => {
      const row = document.createElement('div');
      row.className = 'header-row';
      row.innerHTML = `<span class="header-key">${this.escapeHtml(k)}</span><span class="header-value">${this.escapeHtml(String(v))}</span>`;
      container.appendChild(row);
    });
  }

  copyResponse() {
    if (!this.lastResponse) return;
    const text = typeof this.lastResponse.data === 'string' ? this.lastResponse.data : JSON.stringify(this.lastResponse.data, null, 2);
    navigator.clipboard.writeText(text).then(() => this.showToast('Response copied', 'success'));
  }

  downloadResponse() {
    if (!this.lastResponse) return;
    const blob = new Blob([typeof this.lastResponse.data === 'string' ? this.lastResponse.data : JSON.stringify(this.lastResponse.data, null, 2)], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'response.txt'; a.click(); URL.revokeObjectURL(url);
  }

  async filterHistory() {
    const method = document.getElementById('method-filter').value || '';
    const url = document.getElementById('url-filter').value || '';
    await this.loadTestHistory({ method, url });
  }

  detectBodyTypeFromHeaders(headers = {}, body = '') {
    const ct = Object.keys(headers || {}).find(k => k.toLowerCase() === 'content-type');
    const val = ct ? headers[ct] : '';
    if ((val || '').includes('application/json')) return 'json';
    if ((val || '').includes('multipart/form-data')) return 'form';
    if ((val || '').includes('application/octet-stream')) return 'binary';
    if ((val || '').includes('text/')) return 'text';
    if (body && body.trim().startsWith('{')) return 'json';
    return 'none';
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024; const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  async readFileAsArrayBuffer(file) { return await file.arrayBuffer(); }

  showLoading(val) {
    const ov = document.getElementById('loading-overlay');
    if (!ov) return; ov.style.display = val ? 'flex' : 'none';
  }

  showToast(message, type = 'info') {
    const cont = document.getElementById('toast-container');
    if (!cont) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`; toast.textContent = message;
    cont.appendChild(toast);
    setTimeout(() => { toast.classList.add('show'); }, 10);
    setTimeout(() => { toast.classList.remove('show'); toast.remove(); }, 3000);
  }

  escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  // eslint-disable-next-line no-new
  new ApiTesterApp();
});
