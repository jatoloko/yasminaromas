# 🖥️ Yasminaromas - Versão Desktop (Electron)

## ✅ IMPLEMENTADO COM SUCESSO!

Seu aplicativo agora funciona de **DUAS FORMAS**:

---

## 📱 **Modo 1: Navegador (como antes)**
Abra `index.html` diretamente no navegador:
- ✅ Dados salvos em **localStorage** (navegador)
- ✅ Funciona offline
- ✅ Simples e rápido

---

## 🖥️ **Modo 2: App Desktop (NOVO!)** ⭐

### O que mudou?
Agora seus dados são salvos em **ARQUIVOS JSON REAIS** no seu computador!

### 📁 **Onde os dados ficam salvos?**

```
C:\Users\joao.silva\AppData\Roaming\yasminaromas-desktop\data\
```

Você terá estes arquivos:
- `produtos.json` - Todos os produtos
- `clientes.json` - Todos os clientes
- `vendas.json` - Todas as vendas
- `encomendas.json` - Todas as encomendas
- `despesas.json` - Todas as despesas

### 🚀 **Como usar o App Desktop:**

#### 1. Iniciar o aplicativo:
```bash
npm start
```

#### 2. O aplicativo abrirá em uma janela dedicada (como um programa normal!)

#### 3. Tudo que você fizer é salvo automaticamente em arquivos!

---

## 🎯 **Vantagens do App Desktop:**

### ✅ **Arquivos Visíveis**
- Você pode ver os arquivos JSON na pasta
- Pode fazer backup copiando a pasta
- Pode abrir os arquivos em qualquer editor

### ✅ **Mais Profissional**
- Janela dedicada (não é navegador)
- Ícone na barra de tarefas
- Pode minimizar/maximizar

### ✅ **Backup Facilitado**
- Botão "Abrir Pasta de Dados" (só no desktop)
- Exportar/Importar com diálogo nativo
- Copiar arquivos manualmente

### ✅ **Multi-dispositivo**
- Copie a pasta `data` para outro computador
- Use Dropbox/OneDrive na pasta para sincronizar
- Backup automático se a pasta estiver na nuvem

---

## 📊 **Como funciona?**

O sistema detecta automaticamente onde está rodando:

```javascript
// No navegador:
localStorage.setItem('produtos', [...])

// No Electron:
window.electronAPI.saveData('produtos', [...])
// → Salva em: produtos.json
```

**INTELIGENTE:** O mesmo código funciona nos dois modos! 🧠

---

## 🛠️ **Comandos Disponíveis:**

### Desenvolvimento:
```bash
npm start              # Inicia o app
npm run dev            # Inicia com DevTools aberto
```

### Gerar Executável:
```bash
npm run build          # Gera .exe para Windows
npm run build-win      # Mesmo que acima
```

Isso criará:
- `dist/Yasminaromas Setup.exe` - Instalador
- `dist/Yasminaromas.exe` - Versão portátil (não precisa instalar!)

---

## 📦 **Estrutura do Projeto:**

```
Projeto Yasminaromas/
├── index.html          # Interface (igual para ambos)
├── styles.css          # Estilos (igual para ambos)
├── script.js           # Lógica ADAPTATIVA ⭐
├── main.js             # Processo principal Electron
├── preload.js          # Bridge seguro
├── package.json        # Configurações
├── README.md           # Documentação original
└── COMO-USAR-DESKTOP.md # Este arquivo!
```

---

## 🔄 **Sistema Adaptativo:**

O `script.js` foi atualizado para funcionar em ambos os ambientes:

### 1. **Detecção Automática:**
```javascript
const isElectron = window.electronAPI && window.electronAPI.isElectron;
```

### 2. **Salvamento Inteligente:**
```javascript
if (isElectron) {
    // Salvar em arquivo JSON
    await window.electronAPI.saveData('produtos', dados);
} else {
    // Salvar em localStorage
    localStorage.setItem('produtos', JSON.stringify(dados));
}
```

### 3. **Tudo Funciona Automaticamente!**
- Adicionar produto → Salva no arquivo
- Registrar venda → Salva no arquivo
- Atualizar estoque → Salva no arquivo
- **AUTOMÁTICO E INSTANTÂNEO!**

---

## 🎯 **Funcionalidades Exclusivas do Desktop:**

### 1. **Botão "Abrir Pasta de Dados"**
- Aparece na aba de Exportar/Importar
- Abre a pasta onde estão os arquivos JSON
- Acesso direto aos seus dados!

### 2. **Diálogos Nativos**
- Exportar: escolhe onde salvar
- Importar: escolhe arquivo
- Interface do Windows (não do navegador)

### 3. **Performance**
- Mais rápido que navegador
- Menos uso de memória
- Dedicado só para seu app

---

## 💾 **Backup dos Dados:**

### Método 1: Copiar Pasta (RECOMENDADO)
```
Copie toda a pasta:
C:\Users\joao.silva\AppData\Roaming\yasminaromas-desktop\data\

Para:
- Pen drive
- Dropbox
- OneDrive
- Google Drive
```

### Método 2: Usar Botão no App
1. Clique em "Exportar Dados"
2. Escolha onde salvar
3. Um arquivo .json com tudo

### Método 3: Sincronização Automática
Crie um link simbólico para nuvem:
```bash
mklink /D "C:\Users\joao.silva\AppData\Roaming\yasminaromas-desktop\data" "C:\Users\joao.silva\Dropbox\YasminaromasBackup"
```

---

## 🚀 **Distribuir para Outros:**

### Gerar Executável:
```bash
npm run build
```

### Arquivos gerados:
- `dist/Yasminaromas Setup.exe` → Para instalar
- `dist/Yasminaromas.exe` → Portátil (recomendado!)

### Usar versão portátil:
1. Copie `Yasminaromas.exe` para qualquer pasta
2. Duplo clique
3. Pronto! Funciona sem instalar

### Cada computador terá seus dados em:
```
C:\Users\[usuario]\AppData\Roaming\yasminaromas-desktop\data\
```

---

## 🔧 **Troubleshooting:**

### App não inicia?
```bash
# Reinstale dependências
rm -rf node_modules
npm install
npm start
```

### Dados não aparecem?
- Verifique a pasta de dados
- Clique em "Abrir Pasta de Dados" no app
- Arquivos devem estar lá

### Erro ao salvar?
- Verifique permissões da pasta
- Execute como administrador (se necessário)

---

## 📈 **Próximos Passos:**

### Já funcionando:
✅ Salvamento automático em arquivos
✅ App desktop completo
✅ Backup facilitado
✅ Compatibilidade com navegador

### Opcional (melhorias futuras):
- [ ] Sincronização com nuvem automática
- [ ] Múltiplos usuários
- [ ] Versão para Mac/Linux
- [ ] Impressão de relatórios

---

## 🎉 **Resumo:**

### Antes:
- Dados em localStorage (invisível)
- Só no navegador
- Backup manual complicado

### Agora:
- ✅ Dados em arquivos JSON (visível)
- ✅ App desktop profissional
- ✅ Backup = copiar pasta
- ✅ Ainda funciona no navegador!

---

## 📞 **Comandos Rápidos:**

```bash
# Iniciar app
npm start

# Gerar executável
npm run build

# Limpar e reinstalar
rm -rf node_modules dist
npm install

# Ver logs do app
# (aparecem no console quando executa npm start)
```

---

## 🌟 **IMPORTANTE:**

**O aplicativo agora funciona perfeitamente em MODO DUPLO:**

1. **Navegador:** Abre `index.html` → usa localStorage
2. **Desktop:** Executa `npm start` → usa arquivos JSON

**Escolha o que preferir!** Os dois modos são totalmente funcionais! 🚀

---

**Desenvolvido com ❤️ - Versão Desktop 2.0**  
*Agora seus dados são arquivos REAIS que você pode ver e controlar!*

