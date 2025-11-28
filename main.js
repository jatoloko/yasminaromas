const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs').promises;

let mainWindow;
const DATA_DIR = path.join(app.getPath('userData'), 'data');

// Criar diretório de dados se não existir
async function ensureDataDir() {
    try {
        await fs.access(DATA_DIR);
    } catch {
        await fs.mkdir(DATA_DIR, { recursive: true });
    }
}

// Criar janela principal
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 600,
        icon: path.join(__dirname, 'assets', 'icon.png'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        autoHideMenuBar: true,
        backgroundColor: '#667eea'
    });

    mainWindow.loadFile('index.html');

    // Abrir DevTools em modo desenvolvimento
    if (process.argv.includes('--dev')) {
        mainWindow.webContents.openDevTools();
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// Inicializar app
app.whenReady().then(async () => {
    await ensureDataDir();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

// Fechar app no Windows/Linux
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// ===================================
// SISTEMA DE ARQUIVOS
// ===================================

// Salvar dados em arquivo
ipcMain.handle('save-data', async (event, { type, data }) => {
    try {
        const filePath = path.join(DATA_DIR, `${type}.json`);
        await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
        console.log(`✅ Dados salvos: ${type}.json`);
        return { success: true };
    } catch (error) {
        console.error(`❌ Erro ao salvar ${type}:`, error);
        return { success: false, error: error.message };
    }
});

// Carregar dados de arquivo
ipcMain.handle('load-data', async (event, type) => {
    try {
        const filePath = path.join(DATA_DIR, `${type}.json`);
        const data = await fs.readFile(filePath, 'utf8');
        console.log(`✅ Dados carregados: ${type}.json`);
        return { success: true, data: JSON.parse(data) };
    } catch (error) {
        if (error.code === 'ENOENT') {
            // Arquivo não existe ainda, retornar array vazio
            console.log(`ℹ️ Arquivo ${type}.json não existe, criando novo...`);
            return { success: true, data: [] };
        }
        console.error(`❌ Erro ao carregar ${type}:`, error);
        return { success: false, error: error.message };
    }
});

// Obter caminho dos dados
ipcMain.handle('get-data-path', () => {
    return DATA_DIR;
});

// Abrir pasta de dados
ipcMain.handle('open-data-folder', async () => {
    try {
        const { shell } = require('electron');
        await shell.openPath(DATA_DIR);
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// Exportar backup completo
ipcMain.handle('export-backup', async () => {
    try {
        const { filePath } = await dialog.showSaveDialog(mainWindow, {
            title: 'Exportar Backup',
            defaultPath: `yasminaromas-backup-${new Date().toISOString().split('T')[0]}.json`,
            filters: [
                { name: 'JSON', extensions: ['json'] },
                { name: 'Todos os arquivos', extensions: ['*'] }
            ]
        });

        if (!filePath) return { success: false, cancelled: true };

        // Ler todos os arquivos de dados
        const tipos = ['produtos', 'clientes', 'vendas', 'encomendas', 'despesas'];
        const backup = {
            dataExportacao: new Date().toISOString(),
            versao: '2.0.0'
        };

        for (const tipo of tipos) {
            try {
                const data = await fs.readFile(path.join(DATA_DIR, `${tipo}.json`), 'utf8');
                backup[tipo] = JSON.parse(data);
            } catch {
                backup[tipo] = [];
            }
        }

        await fs.writeFile(filePath, JSON.stringify(backup, null, 2), 'utf8');
        return { success: true, path: filePath };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// Importar backup
ipcMain.handle('import-backup', async () => {
    try {
        const { filePaths } = await dialog.showOpenDialog(mainWindow, {
            title: 'Importar Backup',
            filters: [
                { name: 'JSON', extensions: ['json'] },
                { name: 'Todos os arquivos', extensions: ['*'] }
            ],
            properties: ['openFile']
        });

        if (!filePaths || filePaths.length === 0) {
            return { success: false, cancelled: true };
        }

        const data = await fs.readFile(filePaths[0], 'utf8');
        const backup = JSON.parse(data);

        // Salvar cada tipo de dado
        const tipos = ['produtos', 'clientes', 'vendas', 'encomendas', 'despesas'];
        for (const tipo of tipos) {
            if (backup[tipo]) {
                await fs.writeFile(
                    path.join(DATA_DIR, `${tipo}.json`),
                    JSON.stringify(backup[tipo], null, 2),
                    'utf8'
                );
            }
        }

        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// Exportar para CSV
ipcMain.handle('export-csv', async (event, { tipo, dados }) => {
    try {
        const { filePath } = await dialog.showSaveDialog(mainWindow, {
            title: 'Exportar para CSV',
            defaultPath: `yasminaromas-${tipo}-${new Date().toISOString().split('T')[0]}.csv`,
            filters: [
                { name: 'CSV', extensions: ['csv'] },
                { name: 'Todos os arquivos', extensions: ['*'] }
            ]
        });

        if (!filePath) return { success: false, cancelled: true };

        await fs.writeFile(filePath, dados, 'utf8');
        return { success: true, path: filePath };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// Log de inicialização
console.log('='.repeat(50));
console.log('🚀 Yasminaromas Desktop App');
console.log('📁 Pasta de dados:', DATA_DIR);
console.log('='.repeat(50));

