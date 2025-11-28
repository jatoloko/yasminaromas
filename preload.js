const { contextBridge, ipcRenderer } = require('electron');

// Expor API segura para o renderer
contextBridge.exposeInMainWorld('electronAPI', {
    // Salvar dados
    saveData: (type, data) => ipcRenderer.invoke('save-data', { type, data }),
    
    // Carregar dados
    loadData: (type) => ipcRenderer.invoke('load-data', type),
    
    // Obter caminho dos dados
    getDataPath: () => ipcRenderer.invoke('get-data-path'),
    
    // Abrir pasta de dados
    openDataFolder: () => ipcRenderer.invoke('open-data-folder'),
    
    // Exportar backup
    exportBackup: () => ipcRenderer.invoke('export-backup'),
    
    // Importar backup
    importBackup: () => ipcRenderer.invoke('import-backup'),
    
    // Exportar CSV
    exportCSV: (tipo, dados) => ipcRenderer.invoke('export-csv', { tipo, dados }),
    
    // Verificar se está em ambiente Electron
    isElectron: true
});

console.log('✅ Preload script carregado - API Electron disponível');

