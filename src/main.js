const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');
const Database = require('./database');

class ApiTesterApp {
  constructor() {
    this.mainWindow = null;
    this.db = new Database();
    this.setupEventHandlers();
  }

  async createWindow() {
    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      },
      icon: path.join(__dirname, 'assets', 'icon.png')
    });

    await this.mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

    if (process.argv.includes('--dev')) {
      this.mainWindow.webContents.openDevTools();
    }

    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });
  }

  setupEventHandlers() {
    app.whenReady().then(() => this.createWindow());

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createWindow();
      }
    });

    ipcMain.handle('send-request', this.handleSendRequest.bind(this));
    ipcMain.handle('save-test', this.handleSaveTest.bind(this));
    ipcMain.handle('get-test-history', this.handleGetTestHistory.bind(this));
    ipcMain.handle('get-tests', this.handleGetTests.bind(this));
    ipcMain.handle('delete-test', this.handleDeleteTest.bind(this));
    ipcMain.handle('run-batch-tests', this.handleRunBatchTests.bind(this));
    ipcMain.handle('export-test-collection', this.handleExportTestCollection.bind(this));
    ipcMain.handle('import-test-collection', this.handleImportTestCollection.bind(this));
    ipcMain.handle('delete-history', this.handleDeleteHistory.bind(this));
    ipcMain.handle('clear-history', this.handleClearHistory.bind(this));
  }

  async handleSendRequest(event, requestData) {
    try {
      const startTime = Date.now();
      const config = {
        method: requestData.method.toLowerCase(),
        url: requestData.url,
        headers: requestData.headers || {},
        timeout: requestData.timeout || 30000,
        validateStatus: () => true
      };

      if (requestData.method.toLowerCase() !== 'get') {
        await this.prepareRequestBody(config, requestData);
      }

      if (requestData.params) {
        config.params = requestData.params;
      }

      const contentType = requestData.headers?.Accept || '';
      if (contentType.includes('image/') || contentType.includes('application/pdf') || contentType.includes('application/octet-stream')) {
        config.responseType = 'arraybuffer';
      }

      const response = await axios(config);
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      const formattedResponse = await this.formatResponseData(response);

      const result = {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        data: formattedResponse.formatted,
        dataType: formattedResponse.type,
        size: formattedResponse.size,
        responseTime,
        timestamp: new Date().toISOString(),
        success: response.status >= 200 && response.status < 400
      };

      await this.db.saveRequest({
        ...requestData,
        response: result,
        timestamp: result.timestamp
      });

      return result;

    } catch (error) {
      const errorResult = {
        success: false,
        error: error.message,
        code: error.code,
        timestamp: new Date().toISOString(),
        responseTime: 0
      };

      await this.db.saveRequest({
        ...requestData,
        response: errorResult,
        timestamp: errorResult.timestamp
      });

      return errorResult;
    }
  }

  async prepareRequestBody(config, requestData) {
    const bodyType = requestData.bodyType || 'text';
    switch (bodyType) {
      case 'json':
        if (requestData.body) {
          try {
            JSON.parse(requestData.body);
            config.data = requestData.body;
            config.headers['Content-Type'] = 'application/json';
          } catch (error) {
            throw new Error('Invalid JSON format');
          }
        }
        break;
      case 'text':
        config.data = requestData.body;
        break;
      case 'form':
        if (requestData.body) {
          const formData = new FormData();
          for (const [key, field] of Object.entries(requestData.body)) {
            if (field.type === 'text') {
              formData.append(key, field.value);
            } else if (field.type === 'file' && field.file) {
              const buffer = Buffer.from(field.file.data);
              formData.append(key, buffer, {
                filename: field.file.name,
                contentType: field.file.type
              });
            }
          }
          config.data = formData;
          delete config.headers['Content-Type'];
          Object.assign(config.headers, formData.getHeaders());
        }
        break;
      case 'binary':
        if (requestData.fileData) {
          config.data = Buffer.from(requestData.fileData.data);
          config.headers['Content-Type'] = requestData.fileData.type || 'application/octet-stream';
        }
        break;
      default:
        if (requestData.body) {
          config.data = requestData.body;
        }
    }
  }

  async detectResponseType(response) {
    const contentType = response.headers['content-type'] || '';
    if (contentType.includes('application/json')) {
      return 'json';
    } else if (contentType.includes('text/html')) {
      return 'html';
    } else if (contentType.includes('text/')) {
      return 'text';
    } else if (contentType.includes('image/')) {
      return 'image';
    } else if (contentType.includes('application/xml') || contentType.includes('text/xml')) {
      return 'xml';
    } else if (contentType.includes('application/pdf')) {
      return 'pdf';
    } else {
      return 'binary';
    }
  }

  async formatResponseData(response) {
    const responseType = await this.detectResponseType(response);
    try {
      switch (responseType) {
        case 'json':
          if (typeof response.data === 'string') {
            return { formatted: JSON.stringify(JSON.parse(response.data), null, 2), type: 'json' };
          } else {
            return { formatted: JSON.stringify(response.data, null, 2), type: 'json' };
          }
        case 'html':
        case 'xml':
          return { formatted: this.formatXML(response.data), type: responseType };
        case 'image':
          if (Buffer.isBuffer(response.data)) {
            const base64 = response.data.toString('base64');
            const contentType = response.headers['content-type'];
            return {
              formatted: `data:${contentType};base64,${base64}`,
              type: 'image',
              size: response.data.length
            };
          }
          return { formatted: response.data, type: 'image' };
        case 'pdf':
        case 'binary':
          if (Buffer.isBuffer(response.data)) {
            return {
              formatted: `Binary data (${response.data.length} bytes)`,
              type: 'binary',
              size: response.data.length,
              data: response.data.toString('base64')
            };
          }
          return { formatted: 'Binary data', type: 'binary' };
        default:
          return { formatted: response.data, type: 'text' };
      }
    } catch (error) {
      return { formatted: response.data, type: 'text' };
    }
  }

  formatXML(xmlString) {
    try {
      const formatted = xmlString.replace(/></g, '>\n<');
      let indent = 0;
      return formatted.split('\n').map(line => {
        if (line.includes('</')) indent--;
        const indentedLine = '  '.repeat(Math.max(0, indent)) + line.trim();
        if (line.includes('<') && !line.includes('</') && !line.includes('/>')) indent++;
        return indentedLine;
      }).join('\n');
    } catch (error) {
      return xmlString;
    }
  }

  async handleSaveTest(event, testData) {
    try {
      const id = await this.db.saveTest(testData);
      return { success: true, id };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleGetTestHistory(event, filters = {}) {
    try {
      const history = await this.db.getRequestHistory(filters);
      return { success: true, data: history };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleGetTests(event) {
    try {
      const tests = await this.db.getTests();
      return { success: true, data: tests };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleDeleteTest(event, testId) {
    try {
      await this.db.deleteTest(testId);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleRunBatchTests(event, testIds) {
    const results = [];
    for (const testId of testIds) {
      try {
        const test = await this.db.getTest(testId);
        if (test) {
          const result = await this.handleSendRequest(event, test.request_data);
          results.push({
            testId,
            testName: test.name,
            result,
            success: result.success
          });
        }
      } catch (error) {
        results.push({
          testId,
          result: { success: false, error: error.message },
          success: false
        });
      }
    }
    return results;
  }

  async handleExportTestCollection(event, testIds) {
    try {
      const tests = [];
      for (const testId of testIds) {
        const test = await this.db.getTest(testId);
        if (test) {
          tests.push(test);
        }
      }

      const collection = {
        name: `API Tests Export - ${new Date().toISOString()}`,
        tests,
        exportedAt: new Date().toISOString(),
        version: '1.0'
      };

      const { filePath } = await dialog.showSaveDialog(this.mainWindow, {
        title: 'Export Test Collection',
        defaultPath: 'api-tests.json',
        filters: [
          { name: 'JSON Files', extensions: ['json'] }
        ]
      });

      if (filePath) {
        fs.writeFileSync(filePath, JSON.stringify(collection, null, 2));
        return { success: true, path: filePath };
      }

      return { success: false, error: 'Export cancelled' };

    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleImportTestCollection(event) {
    try {
      const { filePaths } = await dialog.showOpenDialog(this.mainWindow, {
        title: 'Import Test Collection',
        filters: [
          { name: 'JSON Files', extensions: ['json'] }
        ],
        properties: ['openFile']
      });

      if (filePaths && filePaths.length > 0) {
        const fileContent = fs.readFileSync(filePaths[0], 'utf8');
        const collection = JSON.parse(fileContent);

        const importedIds = [];
        for (const test of collection.tests) {
          const id = await this.db.saveTest({
            ...test,
            name: `${test.name} (Imported)`,
            created_at: new Date().toISOString()
          });
          importedIds.push(id);
        }

        return { success: true, importedCount: importedIds.length };
      }

      return { success: false, error: 'Import cancelled' };

    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleDeleteHistory(event, ids = []) {
    try {
      const changes = await this.db.deleteHistoryByIds(ids);
      return { success: true, deleted: changes };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async handleClearHistory() {
    try {
      const changes = await this.db.clearHistory();
      return { success: true, deleted: changes };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

new ApiTesterApp();
