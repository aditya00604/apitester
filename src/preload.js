const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  sendRequest: (requestData) => ipcRenderer.invoke('send-request', requestData),
  saveTest: (testData) => ipcRenderer.invoke('save-test', testData),
  getTestHistory: (filters) => ipcRenderer.invoke('get-test-history', filters),
  getTests: () => ipcRenderer.invoke('get-tests'),
  deleteTest: (testId) => ipcRenderer.invoke('delete-test', testId),
  runBatchTests: (testIds) => ipcRenderer.invoke('run-batch-tests', testIds),
  exportTestCollection: (testIds) => ipcRenderer.invoke('export-test-collection', testIds),
  importTestCollection: () => ipcRenderer.invoke('import-test-collection'),
  deleteHistory: (ids) => ipcRenderer.invoke('delete-history', ids),
  clearHistory: () => ipcRenderer.invoke('clear-history')
});
