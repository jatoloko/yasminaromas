// ===================================
// SISTEMA DE ARMAZENAMENTO ADAPTATIVO
// ===================================

// Detectar se está rodando no Electron
const isElectron = typeof window !== 'undefined' && window.electronAPI && window.electronAPI.isElectron;

// Sistema de armazenamento unificado
const StorageSystem = {
    // Salvar dados
    async save(key, data) {
        if (isElectron) {
            // Salvar em arquivo via Electron
            const result = await window.electronAPI.saveData(key, data);
            if (!result.success) {
                console.error(`Erro ao salvar ${key}:`, result.error);
            }
            return result.success;
        } else {
            // Salvar em localStorage (navegador)
            try {
                localStorage.setItem(key, JSON.stringify(data));
                return true;
            } catch (error) {
                console.error(`Erro ao salvar ${key}:`, error);
                return false;
            }
        }
    },

    // Carregar dados
    async load(key) {
        if (isElectron) {
            // Carregar de arquivo via Electron
            const result = await window.electronAPI.loadData(key);
            if (result.success) {
                return result.data;
            } else {
                console.error(`Erro ao carregar ${key}:`, result.error);
                return [];
            }
        } else {
            // Carregar de localStorage (navegador)
            try {
                const data = localStorage.getItem(key);
                return data ? JSON.parse(data) : [];
            } catch (error) {
                console.error(`Erro ao carregar ${key}:`, error);
                return [];
            }
        }
    }
};

// Log do sistema de armazenamento
console.log('📦 Sistema de Armazenamento:', isElectron ? 'ARQUIVOS (Electron)' : 'LocalStorage (Navegador)');

// ===================================
// GERENCIADORES DE DADOS
// ===================================

// Classe base para gerenciadores
class BaseManager {
    constructor(storageKey) {
        this.storageKey = storageKey;
        this.items = [];
        this.initialized = false;
    }

    async initialize() {
        if (!this.initialized) {
            this.items = await StorageSystem.load(this.storageKey);
            this.initialized = true;
        }
    }

    async loadFromStorage() {
        return await StorageSystem.load(this.storageKey);
    }

    async saveToStorage() {
        await StorageSystem.save(this.storageKey, this.items);
    }

    async adicionar(item) {
        const novoItem = {
            id: Date.now(),
            ...item
        };
        this.items.unshift(novoItem);
        await this.saveToStorage();
        return novoItem;
    }

    async atualizar(id, item) {
        const index = this.items.findIndex(i => i.id === id);
        if (index !== -1) {
            this.items[index] = { ...this.items[index], ...item };
            await this.saveToStorage();
            return true;
        }
        return false;
    }

    async excluir(id) {
        this.items = this.items.filter(i => i.id !== id);
        await this.saveToStorage();
    }

    buscarPorId(id) {
        return this.items.find(i => i.id === id);
    }

    listar() {
        return this.items;
    }
}

// Gerenciador de Produtos
class ProdutosManager extends BaseManager {
    constructor() {
        super('produtos');
    }

    async adicionar(produto) {
        const novoProduto = {
            ...produto,
            preco: this.calcularPreco(produto.custo, produto.margem),
            estoque: produto.estoque || 0
        };
        return await super.adicionar(novoProduto);
    }

    calcularPreco(custo, margem) {
        return parseFloat(custo) * (1 + parseFloat(margem) / 100);
    }

    async atualizarEstoque(id, quantidade, operacao = 'diminuir') {
        const produto = this.buscarPorId(id);
        if (!produto) return false;

        if (operacao === 'diminuir') {
            produto.estoque = Math.max(0, produto.estoque - quantidade);
        } else {
            produto.estoque += quantidade;
        }

        await this.atualizar(id, produto);
        return true;
    }

    buscar(termo) {
        const termoLower = termo.toLowerCase();
        return this.items.filter(p =>
            p.nome.toLowerCase().includes(termoLower) ||
            p.categoria.toLowerCase().includes(termoLower)
        );
    }

    filtrarPorCategoria(categoria) {
        return this.items.filter(p => p.categoria === categoria);
    }

    getEstoqueBaixo() {
        return this.items.filter(p => p.estoque <= p.estoqueMin && p.estoque > 0);
    }

    getEstoqueZerado() {
        return this.items.filter(p => p.estoque === 0);
    }
}

// Gerenciador de Clientes
class ClientesManager extends BaseManager {
    constructor() {
        super('clientes');
    }

    async adicionar(cliente) {
        const novoCliente = {
            ...cliente,
            dataCadastro: new Date().toISOString(),
            totalCompras: 0,
            ultimaCompra: null
        };
        return await super.adicionar(novoCliente);
    }

    buscar(termo) {
        const termoLower = termo.toLowerCase();
        return this.items.filter(c =>
            c.nome.toLowerCase().includes(termoLower) ||
            (c.telefone && c.telefone.includes(termo)) ||
            (c.email && c.email.toLowerCase().includes(termoLower))
        );
    }

    async registrarCompra(clienteNome, valor) {
        const cliente = this.items.find(c => c.nome === clienteNome);
        if (cliente) {
            cliente.totalCompras += valor;
            cliente.ultimaCompra = new Date().toISOString();
            await this.saveToStorage();
        }
    }

    getTopClientes(limite = 5) {
        return [...this.items]
            .sort((a, b) => b.totalCompras - a.totalCompras)
            .slice(0, limite);
    }

    getAniversariantes() {
        const hoje = new Date();
        const mesAtual = hoje.getMonth();
        const diaAtual = hoje.getDate();

        return this.items.filter(c => {
            if (!c.aniversario) return false;
            const aniv = new Date(c.aniversario);
            return aniv.getMonth() === mesAtual && 
                   Math.abs(aniv.getDate() - diaAtual) <= 7;
        });
    }
}

// Gerenciador de Vendas
class VendasManager extends BaseManager {
    constructor() {
        super('vendas');
    }

    async adicionar(venda) {
        const novaVenda = {
            dataHora: new Date().toISOString(),
            ...venda,
            total: venda.quantidade * venda.valor,
            custo: venda.custo || 0,
            lucro: (venda.quantidade * venda.valor) - (venda.custo * venda.quantidade)
        };
        return await super.adicionar(novaVenda);
    }

    buscar(termo) {
        const termoLower = termo.toLowerCase();
        return this.items.filter(v =>
            v.produto.toLowerCase().includes(termoLower) ||
            (v.cliente && v.cliente.toLowerCase().includes(termoLower))
        );
    }

    filtrarPorData(data) {
        return this.items.filter(v => {
            const vendaData = new Date(v.dataHora).toISOString().split('T')[0];
            return vendaData === data;
        });
    }

    getVendasHoje() {
        const hoje = new Date().toISOString().split('T')[0];
        return this.filtrarPorData(hoje);
    }

    getVendasMes(mes, ano) {
        if (!mes || !ano) {
            const hoje = new Date();
            mes = hoje.getMonth();
            ano = hoje.getFullYear();
        }

        return this.items.filter(v => {
            const vendaData = new Date(v.dataHora);
            return vendaData.getMonth() === mes && vendaData.getFullYear() === ano;
        });
    }

    getTotalVendas() {
        return this.items.reduce((total, v) => total + v.total, 0);
    }

    getLucroTotal() {
        return this.items.reduce((total, v) => total + (v.lucro || 0), 0);
    }

    getLucroMes() {
        return this.getVendasMes().reduce((total, v) => total + (v.lucro || 0), 0);
    }

    getProdutosMaisVendidos(limite = 5) {
        const produtos = {};
        this.items.forEach(v => {
            if (!produtos[v.produto]) {
                produtos[v.produto] = { quantidade: 0, valor: 0 };
            }
            produtos[v.produto].quantidade += v.quantidade;
            produtos[v.produto].valor += v.total;
        });

        return Object.entries(produtos)
            .sort((a, b) => b[1].quantidade - a[1].quantidade)
            .slice(0, limite);
    }

    getPagamentosDistribuicao() {
        const distribuicao = {};
        this.items.forEach(v => {
            distribuicao[v.pagamento] = (distribuicao[v.pagamento] || 0) + v.total;
        });
        return distribuicao;
    }
}

// Gerenciador de Encomendas
class EncomendasManager extends BaseManager {
    constructor() {
        super('encomendas');
    }

    async adicionar(encomenda) {
        const novaEncomenda = {
            dataPedido: new Date().toISOString(),
            ...encomenda,
            saldo: encomenda.valor - encomenda.entrada
        };
        return await super.adicionar(novaEncomenda);
    }

    buscar(termo) {
        const termoLower = termo.toLowerCase();
        return this.items.filter(e =>
            e.cliente.toLowerCase().includes(termoLower) ||
            e.produto.toLowerCase().includes(termoLower) ||
            (e.telefone && e.telefone.includes(termo))
        );
    }

    filtrarPorStatus(status) {
        return this.items.filter(e => e.status === status);
    }

    getEncomendasAtivas() {
        return this.items.filter(e => 
            e.status !== 'Entregue' && e.status !== 'Cancelado'
        );
    }

    getEncomendasProximas(dias = 3) {
        const hoje = new Date();
        const limite = new Date(hoje.getTime() + dias * 24 * 60 * 60 * 1000);

        return this.items.filter(e => {
            if (e.status === 'Entregue' || e.status === 'Cancelado') return false;
            const dataEntrega = new Date(e.dataEntrega);
            return dataEntrega <= limite && dataEntrega >= hoje;
        });
    }

    getValorAReceber() {
        return this.items
            .filter(e => e.status !== 'Entregue' && e.status !== 'Cancelado')
            .reduce((total, e) => total + e.saldo, 0);
    }
}

// Gerenciador de Despesas
class DespesasManager extends BaseManager {
    constructor() {
        super('despesas');
    }

    async adicionar(despesa) {
        const novaDespesa = {
            ...despesa,
            dataRegistro: new Date().toISOString()
        };
        return await super.adicionar(novaDespesa);
    }

    buscar(termo) {
        const termoLower = termo.toLowerCase();
        return this.items.filter(d =>
            d.descricao.toLowerCase().includes(termoLower) ||
            d.categoria.toLowerCase().includes(termoLower)
        );
    }

    filtrarPorCategoria(categoria) {
        return this.items.filter(d => d.categoria === categoria);
    }

    filtrarPorMes(mes, ano) {
        return this.items.filter(d => {
            const despesaData = new Date(d.data);
            return despesaData.getMonth() === mes && despesaData.getFullYear() === ano;
        });
    }

    getDespesasMes() {
        const hoje = new Date();
        return this.filtrarPorMes(hoje.getMonth(), hoje.getFullYear());
    }

    getTotalDespesas() {
        return this.items.reduce((total, d) => total + parseFloat(d.valor), 0);
    }

    getTotalDespesasMes() {
        return this.getDespesasMes().reduce((total, d) => total + parseFloat(d.valor), 0);
    }

    getDespesasPorCategoria() {
        const categorias = {};
        this.items.forEach(d => {
            categorias[d.categoria] = (categorias[d.categoria] || 0) + parseFloat(d.valor);
        });
        return categorias;
    }

    getDespesasPendentes() {
        return this.items.filter(d => d.status === 'Pendente');
    }
}

// Gerenciador de Composições (Calculadora)
class ComposicoesManager extends BaseManager {
    constructor() {
        super('composicoes');
    }

    async adicionar(composicao) {
        const novaComposicao = {
            ...composicao,
            dataCriacao: new Date().toISOString()
        };
        return await super.adicionar(novaComposicao);
    }
}

// Instanciar gerenciadores
const produtosManager = new ProdutosManager();
const clientesManager = new ClientesManager();
const vendasManager = new VendasManager();
const encomendasManager = new EncomendasManager();
const despesasManager = new DespesasManager();
const composicoesManager = new ComposicoesManager();

// ===================================
// INTERFACE DO USUÁRIO
// ===================================

// Atualizar data no cabeçalho
function atualizarData() {
    const dataElement = document.getElementById('currentDate');
    const agora = new Date();
    const opcoes = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    dataElement.textContent = agora.toLocaleDateString('pt-BR', opcoes);
}

// Navegação entre abas
function setupNavigation() {
    const tabs = document.querySelectorAll('.nav-tab');
    const sections = document.querySelectorAll('.content-section');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetTab = tab.dataset.tab;

            tabs.forEach(t => t.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));

            tab.classList.add('active');
            document.getElementById(`${targetTab}-section`).classList.add('active');

            // Atualizar conteúdo específico da aba
            if (targetTab === 'dashboard') {
                atualizarDashboard();
            } else if (targetTab === 'relatorios') {
                atualizarRelatorios();
            }
        });
    });
}

// ===================================
// DASHBOARD
// ===================================

function atualizarDashboard() {
    // Vendas hoje
    const vendasHoje = vendasManager.getVendasHoje();
    const totalHoje = vendasHoje.reduce((sum, v) => sum + v.total, 0);
    document.getElementById('dash-vendas-hoje').textContent = formatarMoeda(totalHoje);
    document.getElementById('dash-vendas-hoje-qtd').textContent = `${vendasHoje.length} vendas`;

    // Encomendas ativas
    const encomendasAtivas = encomendasManager.getEncomendasAtivas();
    const valorReceber = encomendasManager.getValorAReceber();
    document.getElementById('dash-encomendas-ativas').textContent = encomendasAtivas.length;
    document.getElementById('dash-encomendas-valor').textContent = `${formatarMoeda(valorReceber)} a receber`;

    // Produtos
    const produtos = produtosManager.listar();
    const totalEstoque = produtos.reduce((sum, p) => sum + p.estoque, 0);
    document.getElementById('dash-produtos-total').textContent = produtos.length;
    document.getElementById('dash-produtos-estoque').textContent = `${totalEstoque} em estoque`;

    // Lucro do mês
    const lucroMes = vendasManager.getLucroMes();
    const vendasMes = vendasManager.getVendasMes();
    const totalVendasMes = vendasMes.reduce((sum, v) => sum + v.total, 0);
    const margemMes = totalVendasMes > 0 ? ((lucroMes / totalVendasMes) * 100).toFixed(1) : 0;
    document.getElementById('dash-lucro-mes').textContent = formatarMoeda(lucroMes);
    document.getElementById('dash-margem').textContent = `${margemMes}% margem`;

    // Alertas
    atualizarAlertas();

    // Atividades recentes
    atualizarAtividadesRecentes();
}

function atualizarAlertas() {
    const alertsContainer = document.getElementById('alerts-container');
    const alertas = [];

    // Produtos com estoque baixo
    const estoqueBaixo = produtosManager.getEstoqueBaixo();
    if (estoqueBaixo.length > 0) {
        alertas.push({
            tipo: 'warning',
            mensagem: `${estoqueBaixo.length} produto(s) com estoque baixo`,
            icone: 'fa-exclamation-triangle'
        });
    }

    // Produtos sem estoque
    const estoqueZerado = produtosManager.getEstoqueZerado();
    if (estoqueZerado.length > 0) {
        alertas.push({
            tipo: 'danger',
            mensagem: `${estoqueZerado.length} produto(s) sem estoque`,
            icone: 'fa-times-circle'
        });
    }

    // Encomendas próximas
    const encomendasProximas = encomendasManager.getEncomendasProximas();
    if (encomendasProximas.length > 0) {
        alertas.push({
            tipo: 'info',
            mensagem: `${encomendasProximas.length} encomenda(s) para entregar nos próximos 3 dias`,
            icone: 'fa-calendar-check'
        });
    }

    // Despesas pendentes
    const despesasPendentes = despesasManager.getDespesasPendentes();
    if (despesasPendentes.length > 0) {
        const totalPendente = despesasPendentes.reduce((sum, d) => sum + parseFloat(d.valor), 0);
        alertas.push({
            tipo: 'warning',
            mensagem: `${despesasPendentes.length} despesa(s) pendente(s) - ${formatarMoeda(totalPendente)}`,
            icone: 'fa-file-invoice-dollar'
        });
    }

    // Aniversariantes
    const aniversariantes = clientesManager.getAniversariantes();
    if (aniversariantes.length > 0) {
        alertas.push({
            tipo: 'info',
            mensagem: `${aniversariantes.length} cliente(s) fazendo aniversário esta semana`,
            icone: 'fa-birthday-cake'
        });
    }

    if (alertas.length === 0) {
        alertsContainer.innerHTML = `
            <div class="alert-empty">
                <i class="fas fa-check-circle"></i>
                <p>Tudo em ordem! Nenhum alerta no momento.</p>
            </div>
        `;
    } else {
        alertsContainer.innerHTML = alertas.map(a => `
            <div class="alert-item alert-${a.tipo}">
                <i class="fas ${a.icone}"></i>
                <span>${a.mensagem}</span>
            </div>
        `).join('');
    }
}

function atualizarAtividadesRecentes() {
    const container = document.getElementById('recent-activity-list');
    const atividades = [];

    // Últimas vendas
    const vendasRecentes = vendasManager.listar().slice(0, 3);
    vendasRecentes.forEach(v => {
        atividades.push({
            icone: 'shopping-cart',
            texto: `Venda: ${v.produto} - ${formatarMoeda(v.total)}`,
            tempo: formatarTempoRelativo(v.dataHora)
        });
    });

    // Últimas encomendas
    const encomendasRecentes = encomendasManager.listar().slice(0, 2);
    encomendasRecentes.forEach(e => {
        atividades.push({
            icone: 'box',
            texto: `Encomenda: ${e.produto} - ${e.cliente}`,
            tempo: formatarTempoRelativo(e.dataPedido)
        });
    });

    if (atividades.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 20px;">Nenhuma atividade recente</p>';
    } else {
        container.innerHTML = atividades.map(a => `
            <div class="activity-item">
                <div class="activity-icon">
                    <i class="fas fa-${a.icone}"></i>
                </div>
                <div class="activity-content">
                    <p>${a.texto}</p>
                    <span class="activity-time">${a.tempo}</span>
                </div>
            </div>
        `).join('');
    }
}

// ===================================
// PRODUTOS
// ===================================

function setupProdutos() {
    const formContainer = document.getElementById('form-produto');
    const form = document.getElementById('produto-form');
    const btnNovo = document.getElementById('novoproduto');
    const btnClose = document.getElementById('close-produto-form');
    const btnCancel = document.getElementById('cancel-produto');

    btnNovo.addEventListener('click', () => {
        formContainer.style.display = 'block';
        form.reset();
        form.dataset.editId = '';
    });

    btnClose.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    btnCancel.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    // Calcular preço automaticamente
    const custoInput = document.getElementById('produto-custo');
    const margemInput = document.getElementById('produto-margem');
    const precoInput = document.getElementById('produto-preco');

    function calcularPreco() {
        const custo = parseFloat(custoInput.value) || 0;
        const margem = parseFloat(margemInput.value) || 0;
        const preco = custo * (1 + margem / 100);
        precoInput.value = preco.toFixed(2);
    }

    custoInput.addEventListener('input', calcularPreco);
    margemInput.addEventListener('input', calcularPreco);

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarProduto();
    });

    // Busca e filtros
    document.getElementById('search-produtos').addEventListener('input', (e) => {
        const termo = e.target.value;
        const produtos = termo ? produtosManager.buscar(termo) : produtosManager.listar();
        renderizarProdutos(produtos);
    });

    document.getElementById('filter-categoria').addEventListener('change', (e) => {
        const categoria = e.target.value;
        const produtos = categoria ? produtosManager.filtrarPorCategoria(categoria) : produtosManager.listar();
        renderizarProdutos(produtos);
    });

    renderizarProdutos(produtosManager.listar());
}

async function salvarProduto() {
    const form = document.getElementById('produto-form');
    const editId = form.dataset.editId;

    const produto = {
        nome: document.getElementById('produto-nome').value,
        categoria: document.getElementById('produto-categoria').value,
        custo: parseFloat(document.getElementById('produto-custo').value),
        margem: parseFloat(document.getElementById('produto-margem').value),
        preco: parseFloat(document.getElementById('produto-preco').value),
        estoque: parseInt(document.getElementById('produto-estoque').value) || 0,
        estoqueMin: parseInt(document.getElementById('produto-estoque-min').value) || 5,
        tempoProd: parseInt(document.getElementById('produto-tempo').value) || 1,
        descricao: document.getElementById('produto-descricao').value
    };

    if (editId) {
        await produtosManager.atualizar(parseInt(editId), produto);
    } else {
        await produtosManager.adicionar(produto);
    }

    document.getElementById('form-produto').style.display = 'none';
    form.reset();
    renderizarProdutos(produtosManager.listar());
    atualizarSelectsProdutos();
    mostrarNotificacao('Produto salvo com sucesso!', 'success');
}

function renderizarProdutos(produtos) {
    const tbody = document.getElementById('produtos-tbody');

    if (produtos.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="8">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhum produto encontrado</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = produtos.map(p => {
        let statusEstoque = 'stock-ok';
        let textoStatus = 'OK';
        
        if (p.estoque === 0) {
            statusEstoque = 'stock-out';
            textoStatus = 'Esgotado';
        } else if (p.estoque <= p.estoqueMin) {
            statusEstoque = 'stock-low';
            textoStatus = 'Baixo';
        }

        return `
            <tr>
                <td><strong>${p.nome}</strong></td>
                <td>${p.categoria}</td>
                <td>${formatarMoeda(p.custo)}</td>
                <td>${p.margem.toFixed(1)}%</td>
                <td><strong>${formatarMoeda(p.preco)}</strong></td>
                <td>${p.estoque}</td>
                <td><span class="stock-status ${statusEstoque}">${textoStatus}</span></td>
                <td>
                    <div class="action-buttons">
                        <button class="action-btn edit" onclick="editarProduto(${p.id})" title="Editar">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="action-btn delete" onclick="confirmarExclusaoProduto(${p.id})" title="Excluir">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function editarProduto(id) {
    const produto = produtosManager.buscarPorId(id);
    if (!produto) return;

    document.getElementById('produto-nome').value = produto.nome;
    document.getElementById('produto-categoria').value = produto.categoria;
    document.getElementById('produto-custo').value = produto.custo;
    document.getElementById('produto-margem').value = produto.margem;
    document.getElementById('produto-preco').value = produto.preco;
    document.getElementById('produto-estoque').value = produto.estoque;
    document.getElementById('produto-estoque-min').value = produto.estoqueMin;
    document.getElementById('produto-tempo').value = produto.tempoProd;
    document.getElementById('produto-descricao').value = produto.descricao || '';

    const form = document.getElementById('produto-form');
    form.dataset.editId = id;
    document.getElementById('form-produto').style.display = 'block';
}

function confirmarExclusaoProduto(id) {
    mostrarModalConfirmacao(
        'Tem certeza que deseja excluir este produto?',
        async () => {
            await produtosManager.excluir(id);
            renderizarProdutos(produtosManager.listar());
            atualizarSelectsProdutos();
            mostrarNotificacao('Produto excluído com sucesso!', 'success');
        }
    );
}

function atualizarSelectsProdutos() {
    const produtos = produtosManager.listar();
    const selectVenda = document.getElementById('venda-produto');
    const selectEncomenda = document.getElementById('encomenda-produto');

    const options = '<option value="">Selecione ou digite abaixo...</option>' +
        produtos.map(p => `<option value="${p.id}" data-preco="${p.preco}" data-custo="${p.custo}" data-estoque="${p.estoque}">${p.nome} - ${formatarMoeda(p.preco)}</option>`).join('');

    selectVenda.innerHTML = options;
    selectEncomenda.innerHTML = options;
}

// ===================================
// CALCULADORA DE CUSTOS
// ===================================

let materiaisAtivos = [];
let contadorMaterial = 0;

function setupCalculadora() {
    const calculatorContainer = document.getElementById('calculator-active');
    const btnNova = document.getElementById('nova-calculadora');
    const btnClose = document.getElementById('close-calculator');
    const btnLimpar = document.getElementById('limpar-calculo');
    const btnAddMaterial = document.getElementById('add-material');
    const btnSalvarComp = document.getElementById('salvar-composicao');
    const btnCriarProduto = document.getElementById('criar-produto-calc');

    btnNova.addEventListener('click', () => {
        calculatorContainer.style.display = 'block';
        limparCalculadora();
    });

    btnClose.addEventListener('click', () => {
        calculatorContainer.style.display = 'none';
    });

    btnLimpar.addEventListener('click', limparCalculadora);

    btnAddMaterial.addEventListener('click', adicionarMaterial);

    btnSalvarComp.addEventListener('click', salvarComposicao);

    btnCriarProduto.addEventListener('click', criarProdutoDeCalculo);

    // Listeners para recalcular
    document.getElementById('calc-quantidade-producao').addEventListener('input', calcularTotal);
    document.getElementById('calc-embalagem').addEventListener('input', calcularTotal);
    document.getElementById('calc-mao-obra').addEventListener('input', calcularTotal);
    document.getElementById('calc-outros').addEventListener('input', calcularTotal);

    // Setup do Conversor
    setupConversor();

    // Busca
    document.getElementById('search-composicoes').addEventListener('input', (e) => {
        const termo = e.target.value.toLowerCase();
        const composicoes = termo ? 
            composicoesManager.listar().filter(c => c.nome.toLowerCase().includes(termo)) : 
            composicoesManager.listar();
        renderizarComposicoes(composicoes);
    });

    renderizarComposicoes(composicoesManager.listar());
}

function adicionarMaterial() {
    contadorMaterial++;
    const id = `material-${contadorMaterial}`;
    
    const material = {
        id: id,
        nome: '',
        quantidade: 0,
        unidade: 'kg',
        custoUnitario: 0,
        subtotal: 0
    };

    materiaisAtivos.push(material);
    renderizarMateriais();
}

function renderizarMateriais() {
    const tbody = document.getElementById('materials-tbody');

    if (materiaisAtivos.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <i class="fas fa-inbox"></i>
                    <p>Clique em "Adicionar Material" para começar</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = materiaisAtivos.map(m => `
        <tr class="material-row">
            <td>
                <input type="text" value="${m.nome}" 
                    onchange="atualizarMaterial('${m.id}', 'nome', this.value)"
                    placeholder="Nome do material">
            </td>
            <td>
                <input type="number" value="${m.quantidade}" step="0.01" min="0"
                    onchange="atualizarMaterial('${m.id}', 'quantidade', parseFloat(this.value))">
            </td>
            <td>
                <select onchange="atualizarMaterial('${m.id}', 'unidade', this.value)">
                    <option value="kg" ${m.unidade === 'kg' ? 'selected' : ''}>kg</option>
                    <option value="g" ${m.unidade === 'g' ? 'selected' : ''}>g</option>
                    <option value="L" ${m.unidade === 'L' ? 'selected' : ''}>L</option>
                    <option value="ml" ${m.unidade === 'ml' ? 'selected' : ''}>ml</option>
                    <option value="un" ${m.unidade === 'un' ? 'selected' : ''}>un</option>
                    <option value="m" ${m.unidade === 'm' ? 'selected' : ''}>m</option>
                    <option value="cm" ${m.unidade === 'cm' ? 'selected' : ''}>cm</option>
                </select>
            </td>
            <td>
                <input type="number" value="${m.custoUnitario}" step="0.01" min="0"
                    onchange="atualizarMaterial('${m.id}', 'custoUnitario', parseFloat(this.value))"
                    placeholder="R$">
            </td>
            <td><strong>${formatarMoeda(m.subtotal)}</strong></td>
            <td>
                <button class="action-btn delete" onclick="removerMaterial('${m.id}')" title="Remover">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function atualizarMaterial(id, campo, valor) {
    const material = materiaisAtivos.find(m => m.id === id);
    if (!material) return;

    material[campo] = valor;
    
    // Recalcular subtotal
    material.subtotal = material.quantidade * material.custoUnitario;
    
    renderizarMateriais();
    calcularTotal();
}

function removerMaterial(id) {
    materiaisAtivos = materiaisAtivos.filter(m => m.id !== id);
    renderizarMateriais();
    calcularTotal();
}

function calcularTotal() {
    // Custo dos materiais
    const custoMateriais = materiaisAtivos.reduce((sum, m) => sum + m.subtotal, 0);

    // Custos adicionais
    const embalagem = parseFloat(document.getElementById('calc-embalagem').value) || 0;
    const maoObra = parseFloat(document.getElementById('calc-mao-obra').value) || 0;
    const outros = parseFloat(document.getElementById('calc-outros').value) || 0;
    const custosAdicionais = embalagem + maoObra + outros;

    // Total
    const custoTotal = custoMateriais + custosAdicionais;

    // Custo unitário
    const quantidade = parseFloat(document.getElementById('calc-quantidade-producao').value) || 1;
    const custoUnitario = custoTotal / quantidade;

    // Atualizar display
    document.getElementById('result-materiais').textContent = formatarMoeda(custoMateriais);
    document.getElementById('result-adicionais').textContent = formatarMoeda(custosAdicionais);
    document.getElementById('result-total').textContent = formatarMoeda(custoTotal);
    document.getElementById('result-unitario').textContent = formatarMoeda(custoUnitario);
}

function limparCalculadora() {
    document.getElementById('calc-produto-nome').value = '';
    document.getElementById('calc-quantidade-producao').value = '1';
    document.getElementById('calc-embalagem').value = '0';
    document.getElementById('calc-mao-obra').value = '0';
    document.getElementById('calc-outros').value = '0';
    
    materiaisAtivos = [];
    renderizarMateriais();
    calcularTotal();
}

async function salvarComposicao() {
    const nome = document.getElementById('calc-produto-nome').value.trim();
    
    if (!nome) {
        mostrarNotificacao('Digite o nome do produto!', 'error');
        return;
    }

    if (materiaisAtivos.length === 0) {
        mostrarNotificacao('Adicione pelo menos um material!', 'error');
        return;
    }

    const quantidade = parseFloat(document.getElementById('calc-quantidade-producao').value) || 1;
    const embalagem = parseFloat(document.getElementById('calc-embalagem').value) || 0;
    const maoObra = parseFloat(document.getElementById('calc-mao-obra').value) || 0;
    const outros = parseFloat(document.getElementById('calc-outros').value) || 0;

    const custoMateriais = materiaisAtivos.reduce((sum, m) => sum + m.subtotal, 0);
    const custosAdicionais = embalagem + maoObra + outros;
    const custoTotal = custoMateriais + custosAdicionais;
    const custoUnitario = custoTotal / quantidade;

    const composicao = {
        nome: nome,
        quantidade: quantidade,
        materiais: [...materiaisAtivos],
        custosAdicionais: {
            embalagem: embalagem,
            maoObra: maoObra,
            outros: outros
        },
        custoMateriais: custoMateriais,
        custosAdicionais: custosAdicionais,
        custoTotal: custoTotal,
        custoUnitario: custoUnitario
    };

    await composicoesManager.adicionar(composicao);
    renderizarComposicoes(composicoesManager.listar());
    mostrarNotificacao('Composição salva com sucesso!', 'success');
}

async function criarProdutoDeCalculo() {
    const nome = document.getElementById('calc-produto-nome').value.trim();
    
    if (!nome) {
        mostrarNotificacao('Digite o nome do produto!', 'error');
        return;
    }

    if (materiaisAtivos.length === 0) {
        mostrarNotificacao('Adicione pelo menos um material!', 'error');
        return;
    }

    // Calcular custo unitário
    const quantidade = parseFloat(document.getElementById('calc-quantidade-producao').value) || 1;
    const custoMateriais = materiaisAtivos.reduce((sum, m) => sum + m.subtotal, 0);
    const embalagem = parseFloat(document.getElementById('calc-embalagem').value) || 0;
    const maoObra = parseFloat(document.getElementById('calc-mao-obra').value) || 0;
    const outros = parseFloat(document.getElementById('calc-outros').value) || 0;
    const custosAdicionais = embalagem + maoObra + outros;
    const custoTotal = custoMateriais + custosAdicionais;
    const custoUnitario = custoTotal / quantidade;

    // Sugerir margem de 50% por padrão
    const margemSugerida = 50;
    const precoSugerido = custoUnitario * (1 + margemSugerida / 100);

    // Criar produto
    const produto = {
        nome: nome,
        categoria: 'Outros', // Pode ser alterado depois
        custo: custoUnitario,
        margem: margemSugerida,
        preco: precoSugerido,
        estoque: 0,
        estoqueMin: 5,
        tempoProd: 1,
        descricao: `Produto criado pela calculadora de custos. ${materiaisAtivos.length} materiais.`
    };

    await produtosManager.adicionar(produto);
    atualizarSelectsProdutos();
    mostrarNotificacao(`Produto "${nome}" criado com sucesso! Custo: ${formatarMoeda(custoUnitario)}`, 'success');
    
    // Perguntar se quer ir para produtos
    if (confirm('Produto criado! Deseja ir para a aba Produtos para editá-lo?')) {
        document.querySelector('[data-tab="produtos"]').click();
    }
}

function renderizarComposicoes(composicoes) {
    const tbody = document.getElementById('composicoes-tbody');

    if (composicoes.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhuma composição salva ainda</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = composicoes.map(c => `
        <tr>
            <td><strong>${c.nome}</strong></td>
            <td>${c.materiais.length} materiais</td>
            <td>${formatarMoeda(c.custoTotal)}</td>
            <td><strong>${formatarMoeda(c.custoUnitario)}</strong></td>
            <td>${formatarData(c.dataCriacao)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn" style="background: var(--info-color); color: white;" 
                        onclick="verDetalhesComposicao(${c.id})" title="Ver Detalhes">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn edit" onclick="carregarComposicao(${c.id})" title="Carregar">
                        <i class="fas fa-redo"></i>
                    </button>
                    <button class="action-btn delete" onclick="confirmarExclusaoComposicao(${c.id})" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function verDetalhesComposicao(id) {
    const comp = composicoesManager.buscarPorId(id);
    if (!comp) return;

    const detalhes = `
        <strong>${comp.nome}</strong><br><br>
        <strong>Materiais:</strong><br>
        ${comp.materiais.map(m => `• ${m.nome}: ${m.quantidade} ${m.unidade} × ${formatarMoeda(m.custoUnitario)} = ${formatarMoeda(m.subtotal)}`).join('<br>')}
        <br><br>
        <strong>Custos Adicionais:</strong><br>
        • Embalagem: ${formatarMoeda(comp.custosAdicionais.embalagem)}<br>
        • Mão de Obra: ${formatarMoeda(comp.custosAdicionais.maoObra)}<br>
        • Outros: ${formatarMoeda(comp.custosAdicionais.outros)}<br>
        <br>
        <strong>Quantidade Produzida:</strong> ${comp.quantidade} un<br>
        <strong>Custo Total:</strong> ${formatarMoeda(comp.custoTotal)}<br>
        <strong>Custo Unitário:</strong> ${formatarMoeda(comp.custoUnitario)}
    `;

    alert(detalhes.replace(/<br>/g, '\n').replace(/<strong>/g, '').replace(/<\/strong>/g, ''));
}

function carregarComposicao(id) {
    const comp = composicoesManager.buscarPorId(id);
    if (!comp) return;

    document.getElementById('calc-produto-nome').value = comp.nome;
    document.getElementById('calc-quantidade-producao').value = comp.quantidade;
    document.getElementById('calc-embalagem').value = comp.custosAdicionais.embalagem;
    document.getElementById('calc-mao-obra').value = comp.custosAdicionais.maoObra;
    document.getElementById('calc-outros').value = comp.custosAdicionais.outros;

    materiaisAtivos = [...comp.materiais];
    contadorMaterial = materiaisAtivos.length;

    document.getElementById('calculator-active').style.display = 'block';
    renderizarMateriais();
    calcularTotal();
    
    mostrarNotificacao('Composição carregada!', 'success');
}

function confirmarExclusaoComposicao(id) {
    mostrarModalConfirmacao(
        'Tem certeza que deseja excluir esta composição?',
        async () => {
            await composicoesManager.excluir(id);
            renderizarComposicoes(composicoesManager.listar());
            mostrarNotificacao('Composição excluída com sucesso!', 'success');
        }
    );
}

// ===================================
// CONVERSOR DE CUSTO POR PORÇÃO
// ===================================

function setupConversor() {
    const btnLimpar = document.getElementById('limpar-conversor');
    const btnAdicionar = document.getElementById('adicionar-conversor');

    // Listeners para recalcular automaticamente
    document.getElementById('conv-qtd-comprada').addEventListener('input', calcularPorcao);
    document.getElementById('conv-unidade-comprada').addEventListener('change', calcularPorcao);
    document.getElementById('conv-preco-pago').addEventListener('input', calcularPorcao);
    document.getElementById('conv-qtd-usada').addEventListener('input', calcularPorcao);
    document.getElementById('conv-unidade-usada').addEventListener('change', calcularPorcao);

    btnLimpar.addEventListener('click', limparConversor);
    btnAdicionar.addEventListener('click', adicionarDoConversor);
}

function converterParaUnidadeBase(valor, unidade) {
    // Converte tudo para unidade menor (g, ml, un)
    if (unidade === 'kg') return valor * 1000; // kg para g
    if (unidade === 'L') return valor * 1000; // L para ml
    return valor; // já está em g, ml ou un
}

function calcularPorcao() {
    const qtdComprada = parseFloat(document.getElementById('conv-qtd-comprada').value) || 0;
    const unidadeComprada = document.getElementById('conv-unidade-comprada').value;
    const precoPago = parseFloat(document.getElementById('conv-preco-pago').value) || 0;
    const qtdUsada = parseFloat(document.getElementById('conv-qtd-usada').value) || 0;
    const unidadeUsada = document.getElementById('conv-unidade-usada').value;

    if (qtdComprada === 0 || precoPago === 0 || qtdUsada === 0) {
        document.getElementById('conv-custo-porcao').textContent = 'R$ 0,00';
        document.getElementById('conv-rendimento').textContent = '0 porções';
        return;
    }

    // Verificar se as unidades são compatíveis
    const grupoComprada = (unidadeComprada === 'kg' || unidadeComprada === 'g') ? 'peso' : 
                         (unidadeComprada === 'L' || unidadeComprada === 'ml') ? 'volume' : 'unidade';
    const grupoUsada = (unidadeUsada === 'kg' || unidadeUsada === 'g') ? 'peso' : 
                      (unidadeUsada === 'L' || unidadeUsada === 'ml') ? 'volume' : 'unidade';

    if (grupoComprada !== grupoUsada) {
        document.getElementById('conv-custo-porcao').textContent = 'Unidades incompatíveis';
        document.getElementById('conv-rendimento').textContent = '-';
        return;
    }

    // Converter ambas para unidade base (g, ml ou un)
    const qtdCompradaBase = converterParaUnidadeBase(qtdComprada, unidadeComprada);
    const qtdUsadaBase = converterParaUnidadeBase(qtdUsada, unidadeUsada);
    
    // Calcular custo por unidade base
    const custoPorUnidadeBase = precoPago / qtdCompradaBase;
    
    // Calcular custo da porção
    const custoPorcao = custoPorUnidadeBase * qtdUsadaBase;
    
    // Calcular rendimento
    const rendimento = qtdCompradaBase / qtdUsadaBase;

    document.getElementById('conv-custo-porcao').textContent = formatarMoeda(custoPorcao);
    document.getElementById('conv-rendimento').textContent = `${rendimento.toFixed(1)} porções`;
}

function limparConversor() {
    document.getElementById('conv-material').value = '';
    document.getElementById('conv-qtd-comprada').value = '';
    document.getElementById('conv-preco-pago').value = '';
    document.getElementById('conv-qtd-usada').value = '';
    document.getElementById('conv-custo-porcao').textContent = 'R$ 0,00';
    document.getElementById('conv-rendimento').textContent = '0 porções';
}

function adicionarDoConversor() {
    const material = document.getElementById('conv-material').value.trim();
    const qtdUsada = parseFloat(document.getElementById('conv-qtd-usada').value) || 0;
    const unidadeUsada = document.getElementById('conv-unidade-usada').value;
    const custoText = document.getElementById('conv-custo-porcao').textContent;

    if (!material) {
        mostrarNotificacao('Digite o nome do material!', 'error');
        return;
    }

    if (qtdUsada === 0) {
        mostrarNotificacao('Digite a quantidade usada!', 'error');
        return;
    }

    if (custoText === 'R$ 0,00' || custoText === 'Unidades incompatíveis') {
        mostrarNotificacao('Complete todos os campos do conversor!', 'error');
        return;
    }

    // Extrair valor do custo
    const custoPorcao = parseFloat(custoText.replace('R$', '').replace('.', '').replace(',', '.').trim());

    // Adicionar como material
    contadorMaterial++;
    const id = `material-${contadorMaterial}`;
    
    const novoMaterial = {
        id: id,
        nome: material,
        quantidade: qtdUsada,
        unidade: unidadeUsada,
        custoUnitario: custoPorcao / qtdUsada,
        subtotal: custoPorcao
    };

    materiaisAtivos.push(novoMaterial);
    renderizarMateriais();
    calcularTotal();
    
    mostrarNotificacao(`${material} adicionado! Custo: ${formatarMoeda(custoPorcao)}`, 'success');
    limparConversor();
}

// ===================================
// CLIENTES
// ===================================

function setupClientes() {
    const formContainer = document.getElementById('form-cliente');
    const form = document.getElementById('cliente-form');
    const btnNovo = document.getElementById('novocliente');
    const btnClose = document.getElementById('close-cliente-form');
    const btnCancel = document.getElementById('cancel-cliente');

    btnNovo.addEventListener('click', () => {
        formContainer.style.display = 'block';
        form.reset();
        form.dataset.editId = '';
    });

    btnClose.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    btnCancel.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarCliente();
    });

    document.getElementById('search-clientes').addEventListener('input', (e) => {
        const termo = e.target.value;
        const clientes = termo ? clientesManager.buscar(termo) : clientesManager.listar();
        renderizarClientes(clientes);
    });

    renderizarClientes(clientesManager.listar());
}

async function salvarCliente() {
    const form = document.getElementById('cliente-form');
    const editId = form.dataset.editId;

    const cliente = {
        nome: document.getElementById('cliente-nome').value,
        telefone: document.getElementById('cliente-telefone').value,
        email: document.getElementById('cliente-email').value,
        aniversario: document.getElementById('cliente-aniversario').value,
        endereco: document.getElementById('cliente-endereco').value,
        observacoes: document.getElementById('cliente-observacoes').value
    };

    if (editId) {
        await clientesManager.atualizar(parseInt(editId), cliente);
    } else {
        await clientesManager.adicionar(cliente);
    }

    document.getElementById('form-cliente').style.display = 'none';
    form.reset();
    renderizarClientes(clientesManager.listar());
    atualizarSelectsClientes();
    mostrarNotificacao('Cliente salvo com sucesso!', 'success');
}

function renderizarClientes(clientes) {
    const tbody = document.getElementById('clientes-tbody');

    if (clientes.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhum cliente encontrado</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = clientes.map(c => `
        <tr>
            <td><strong>${c.nome}</strong></td>
            <td>${c.telefone}</td>
            <td>${c.email || '-'}</td>
            <td>${formatarMoeda(c.totalCompras)}</td>
            <td>${c.ultimaCompra ? formatarData(c.ultimaCompra) : '-'}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn" style="background: var(--info-color); color: white;" onclick="verDetalhesCliente(${c.id})" title="Ver Detalhes">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn edit" onclick="editarCliente(${c.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete" onclick="confirmarExclusaoCliente(${c.id})" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function editarCliente(id) {
    const cliente = clientesManager.buscarPorId(id);
    if (!cliente) return;

    document.getElementById('cliente-nome').value = cliente.nome;
    document.getElementById('cliente-telefone').value = cliente.telefone;
    document.getElementById('cliente-email').value = cliente.email || '';
    document.getElementById('cliente-aniversario').value = cliente.aniversario || '';
    document.getElementById('cliente-endereco').value = cliente.endereco || '';
    document.getElementById('cliente-observacoes').value = cliente.observacoes || '';

    const form = document.getElementById('cliente-form');
    form.dataset.editId = id;
    document.getElementById('form-cliente').style.display = 'block';
}

function confirmarExclusaoCliente(id) {
    mostrarModalConfirmacao(
        'Tem certeza que deseja excluir este cliente?',
        async () => {
            await clientesManager.excluir(id);
            renderizarClientes(clientesManager.listar());
            atualizarSelectsClientes();
            mostrarNotificacao('Cliente excluído com sucesso!', 'success');
        }
    );
}

function verDetalhesCliente(id) {
    const cliente = clientesManager.buscarPorId(id);
    if (!cliente) return;

    // Buscar histórico de compras
    const vendas = vendasManager.listar().filter(v => v.cliente === cliente.nome);
    const encomendas = encomendasManager.listar().filter(e => e.cliente === cliente.nome);

    const modal = document.getElementById('clienteDetalhesModal');
    const content = document.getElementById('clienteDetalhesContent');

    content.innerHTML = `
        <div class="client-details">
            <div class="client-info-grid">
                <div class="client-info-item">
                    <label>Nome</label>
                    <span>${cliente.nome}</span>
                </div>
                <div class="client-info-item">
                    <label>Telefone</label>
                    <span>${cliente.telefone}</span>
                </div>
                <div class="client-info-item">
                    <label>E-mail</label>
                    <span>${cliente.email || '-'}</span>
                </div>
                <div class="client-info-item">
                    <label>Aniversário</label>
                    <span>${cliente.aniversario ? formatarData(cliente.aniversario) : '-'}</span>
                </div>
                <div class="client-info-item">
                    <label>Total em Compras</label>
                    <span><strong>${formatarMoeda(cliente.totalCompras)}</strong></span>
                </div>
                <div class="client-info-item">
                    <label>Última Compra</label>
                    <span>${cliente.ultimaCompra ? formatarData(cliente.ultimaCompra) : '-'}</span>
                </div>
            </div>

            <div class="client-history">
                <h4>Histórico de Vendas (${vendas.length})</h4>
                ${vendas.length > 0 ? `
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Produto</th>
                                <th>Quantidade</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${vendas.slice(0, 5).map(v => `
                                <tr>
                                    <td>${formatarData(v.dataHora)}</td>
                                    <td>${v.produto}</td>
                                    <td>${v.quantidade}</td>
                                    <td>${formatarMoeda(v.total)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : '<p>Nenhuma venda registrada</p>'}
            </div>

            <div class="client-history" style="margin-top: 20px;">
                <h4>Encomendas (${encomendas.length})</h4>
                ${encomendas.length > 0 ? `
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Data Pedido</th>
                                <th>Produto</th>
                                <th>Valor</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${encomendas.slice(0, 5).map(e => `
                                <tr>
                                    <td>${formatarData(e.dataPedido)}</td>
                                    <td>${e.produto}</td>
                                    <td>${formatarMoeda(e.valor)}</td>
                                    <td><span class="status-badge status-${e.status.toLowerCase().replace(' ', '')}">${e.status}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : '<p>Nenhuma encomenda registrada</p>'}
            </div>
        </div>
    `;

    modal.style.display = 'flex';

    document.getElementById('closeClienteDetalhes').onclick = () => {
        modal.style.display = 'none';
    };

    modal.onclick = (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    };
}

function atualizarSelectsClientes() {
    const clientes = clientesManager.listar();
    const selectVenda = document.getElementById('venda-cliente');
    const selectEncomenda = document.getElementById('encomenda-cliente');

    const options = '<option value="">Selecione ou digite abaixo...</option>' +
        clientes.map(c => `<option value="${c.nome}">${c.nome} - ${c.telefone}</option>`).join('');

    selectVenda.innerHTML = options;
    selectEncomenda.innerHTML = options;
}

// ===================================
// VENDAS (ATUALIZADO)
// ===================================

function setupVendas() {
    const formContainer = document.getElementById('form-venda');
    const form = document.getElementById('venda-form');
    const btnNova = document.getElementById('novavenda');
    const btnClose = document.getElementById('close-venda-form');
    const btnCancel = document.getElementById('cancel-venda');

    btnNova.addEventListener('click', () => {
        formContainer.style.display = 'block';
        form.reset();
        form.dataset.editId = '';
    });

    btnClose.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    btnCancel.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    // Integração com produtos
    const produtoSelect = document.getElementById('venda-produto');
    const produtoManual = document.getElementById('venda-produto-manual');
    const valorInput = document.getElementById('venda-valor');
    const quantidadeInput = document.getElementById('venda-quantidade');
    const estoqueInfo = document.getElementById('venda-estoque-info');
    const custoInfo = document.getElementById('venda-custo-info');

    let produtoSelecionado = null;

    produtoSelect.addEventListener('change', (e) => {
        if (e.target.value) {
            const option = e.target.selectedOptions[0];
            const preco = parseFloat(option.dataset.preco);
            const custo = parseFloat(option.dataset.custo);
            const estoque = parseInt(option.dataset.estoque);

            valorInput.value = preco.toFixed(2);
            estoqueInfo.textContent = `Estoque disponível: ${estoque}`;
            custoInfo.textContent = `Custo: ${formatarMoeda(custo)} | Lucro: ${formatarMoeda(preco - custo)}`;

            produtoSelecionado = {
                id: parseInt(e.target.value),
                custo: custo,
                estoque: estoque
            };

            produtoManual.value = '';
            produtoManual.disabled = true;
        } else {
            produtoManual.disabled = false;
            estoqueInfo.textContent = '';
            custoInfo.textContent = '';
            produtoSelecionado = null;
        }
    });

    produtoManual.addEventListener('input', () => {
        if (produtoManual.value) {
            produtoSelect.value = '';
            produtoSelecionado = null;
            estoqueInfo.textContent = '';
            custoInfo.textContent = '';
        }
    });

    // Integração com clientes
    const clienteSelect = document.getElementById('venda-cliente');
    const clienteManual = document.getElementById('venda-cliente-manual');

    clienteSelect.addEventListener('change', () => {
        if (clienteSelect.value) {
            clienteManual.value = '';
            clienteManual.disabled = true;
        } else {
            clienteManual.disabled = false;
        }
    });

    clienteManual.addEventListener('input', () => {
        if (clienteManual.value) {
            clienteSelect.value = '';
        }
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarVenda();
    });

    document.getElementById('search-vendas').addEventListener('input', (e) => {
        const termo = e.target.value;
        const vendas = termo ? vendasManager.buscar(termo) : vendasManager.listar();
        renderizarVendas(vendas);
    });

    document.getElementById('filter-vendas-date').addEventListener('change', (e) => {
        const data = e.target.value;
        const vendas = data ? vendasManager.filtrarPorData(data) : vendasManager.listar();
        renderizarVendas(vendas);
    });

    renderizarVendas(vendasManager.listar());
}

async function salvarVenda() {
    const form = document.getElementById('venda-form');
    const editId = form.dataset.editId;

    const produtoSelect = document.getElementById('venda-produto');
    const produtoManual = document.getElementById('venda-produto-manual');
    const clienteSelect = document.getElementById('venda-cliente');
    const clienteManual = document.getElementById('venda-cliente-manual');

    const nomeProduto = produtoManual.value || 
        (produtoSelect.value ? produtoSelect.selectedOptions[0].text.split(' - ')[0] : '');
    const nomeCliente = clienteManual.value || clienteSelect.value;
    const quantidade = parseFloat(document.getElementById('venda-quantidade').value);

    // Verificar estoque
    const produtoSelecionadoId = produtoSelect.value ? parseInt(produtoSelect.value) : null;
    if (produtoSelecionadoId) {
        const produto = produtosManager.buscarPorId(produtoSelecionadoId);
        if (produto && produto.estoque < quantidade) {
            mostrarNotificacao('Estoque insuficiente!', 'error');
            return;
        }
    }

    const venda = {
        produto: nomeProduto,
        cliente: nomeCliente,
        quantidade: quantidade,
        valor: parseFloat(document.getElementById('venda-valor').value),
        pagamento: document.getElementById('venda-pagamento').value,
        observacoes: document.getElementById('venda-observacoes').value,
        custo: produtoSelecionadoId ? produtosManager.buscarPorId(produtoSelecionadoId).custo : 0
    };

    if (editId) {
        await vendasManager.atualizar(parseInt(editId), venda);
    } else {
        await vendasManager.adicionar(venda);

        // Atualizar estoque
        if (produtoSelecionadoId) {
            await produtosManager.atualizarEstoque(produtoSelecionadoId, quantidade, 'diminuir');
        }

        // Registrar compra do cliente
        if (nomeCliente) {
            await clientesManager.registrarCompra(nomeCliente, venda.quantidade * venda.valor);
        }
    }

    document.getElementById('form-venda').style.display = 'none';
    form.reset();
    renderizarVendas(vendasManager.listar());
    atualizarDashboard();
    mostrarNotificacao('Venda registrada com sucesso!', 'success');
}

function renderizarVendas(vendas) {
    const tbody = document.getElementById('vendas-tbody');

    if (vendas.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="8">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhuma venda encontrada</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = vendas.map(v => `
        <tr>
            <td>${formatarDataHora(v.dataHora)}</td>
            <td>${v.produto}</td>
            <td>${v.cliente || '-'}</td>
            <td>${v.quantidade}</td>
            <td>${formatarMoeda(v.valor)}</td>
            <td><strong>${formatarMoeda(v.total)}</strong></td>
            <td>${v.pagamento}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn delete" onclick="confirmarExclusaoVenda(${v.id})" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function confirmarExclusaoVenda(id) {
    mostrarModalConfirmacao(
        'Tem certeza que deseja excluir esta venda?',
        async () => {
            await vendasManager.excluir(id);
            renderizarVendas(vendasManager.listar());
            mostrarNotificacao('Venda excluída com sucesso!', 'success');
        }
    );
}

// ===================================
// ENCOMENDAS (ATUALIZADO)
// ===================================

function setupEncomendas() {
    const formContainer = document.getElementById('form-encomenda');
    const form = document.getElementById('encomenda-form');
    const btnNova = document.getElementById('novaencomenda');
    const btnClose = document.getElementById('close-encomenda-form');
    const btnCancel = document.getElementById('cancel-encomenda');

    btnNova.addEventListener('click', () => {
        formContainer.style.display = 'block';
        form.reset();
        form.dataset.editId = '';
    });

    btnClose.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    btnCancel.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    // Integração com produtos e clientes
    const produtoSelect = document.getElementById('encomenda-produto');
    const produtoManual = document.getElementById('encomenda-produto-manual');
    const clienteSelect = document.getElementById('encomenda-cliente');
    const clienteManual = document.getElementById('encomenda-cliente-manual');

    produtoSelect.addEventListener('change', () => {
        if (produtoSelect.value) {
            produtoManual.value = '';
            produtoManual.disabled = true;
        } else {
            produtoManual.disabled = false;
        }
    });

    produtoManual.addEventListener('input', () => {
        if (produtoManual.value) {
            produtoSelect.value = '';
        }
    });

    clienteSelect.addEventListener('change', () => {
        if (clienteSelect.value) {
            const cliente = clientesManager.listar().find(c => c.nome === clienteSelect.value);
            if (cliente && cliente.telefone) {
                document.getElementById('encomenda-telefone').value = cliente.telefone;
            }
            clienteManual.value = '';
            clienteManual.disabled = true;
        } else {
            clienteManual.disabled = false;
        }
    });

    clienteManual.addEventListener('input', () => {
        if (clienteManual.value) {
            clienteSelect.value = '';
        }
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarEncomenda();
    });

    document.getElementById('search-encomendas').addEventListener('input', (e) => {
        const termo = e.target.value;
        const encomendas = termo ? encomendasManager.buscar(termo) : encomendasManager.listar();
        renderizarEncomendas(encomendas);
    });

    document.getElementById('filter-status').addEventListener('change', (e) => {
        const status = e.target.value;
        const encomendas = status ? encomendasManager.filtrarPorStatus(status) : encomendasManager.listar();
        renderizarEncomendas(encomendas);
    });

    renderizarEncomendas(encomendasManager.listar());
}

async function salvarEncomenda() {
    const form = document.getElementById('encomenda-form');
    const editId = form.dataset.editId;

    const produtoSelect = document.getElementById('encomenda-produto');
    const produtoManual = document.getElementById('encomenda-produto-manual');
    const clienteSelect = document.getElementById('encomenda-cliente');
    const clienteManual = document.getElementById('encomenda-cliente-manual');

    const nomeProduto = produtoManual.value || 
        (produtoSelect.value ? produtoSelect.selectedOptions[0].text.split(' - ')[0] : '');
    const nomeCliente = clienteManual.value || clienteSelect.value;

    const encomenda = {
        cliente: nomeCliente,
        telefone: document.getElementById('encomenda-telefone').value,
        produto: nomeProduto,
        quantidade: parseFloat(document.getElementById('encomenda-quantidade').value),
        valor: parseFloat(document.getElementById('encomenda-valor').value),
        entrada: parseFloat(document.getElementById('encomenda-entrada').value),
        dataEntrega: document.getElementById('encomenda-entrega').value,
        status: document.getElementById('encomenda-status').value,
        observacoes: document.getElementById('encomenda-observacoes').value
    };

    if (editId) {
        await encomendasManager.atualizar(parseInt(editId), encomenda);
    } else {
        await encomendasManager.adicionar(encomenda);
    }

    document.getElementById('form-encomenda').style.display = 'none';
    form.reset();
    renderizarEncomendas(encomendasManager.listar());
    atualizarDashboard();
    mostrarNotificacao('Encomenda salva com sucesso!', 'success');
}

function renderizarEncomendas(encomendas) {
    const tbody = document.getElementById('encomendas-tbody');

    if (encomendas.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="11">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhuma encomenda encontrada</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = encomendas.map(e => `
        <tr>
            <td>${formatarData(e.dataPedido)}</td>
            <td>${e.cliente}</td>
            <td>${e.telefone || '-'}</td>
            <td>${e.produto}</td>
            <td>${e.quantidade}</td>
            <td>${formatarMoeda(e.valor)}</td>
            <td>${formatarMoeda(e.entrada)}</td>
            <td><strong>${formatarMoeda(e.saldo)}</strong></td>
            <td>${formatarData(e.dataEntrega)}</td>
            <td><span class="status-badge status-${e.status.toLowerCase().replace(' ', '')}">${e.status}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn edit" onclick="editarEncomenda(${e.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete" onclick="confirmarExclusaoEncomenda(${e.id})" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function editarEncomenda(id) {
    const encomenda = encomendasManager.buscarPorId(id);
    if (!encomenda) return;

    document.getElementById('encomenda-cliente-manual').value = encomenda.cliente;
    document.getElementById('encomenda-telefone').value = encomenda.telefone || '';
    document.getElementById('encomenda-produto-manual').value = encomenda.produto;
    document.getElementById('encomenda-quantidade').value = encomenda.quantidade;
    document.getElementById('encomenda-valor').value = encomenda.valor;
    document.getElementById('encomenda-entrada').value = encomenda.entrada;
    document.getElementById('encomenda-entrega').value = encomenda.dataEntrega;
    document.getElementById('encomenda-status').value = encomenda.status;
    document.getElementById('encomenda-observacoes').value = encomenda.observacoes || '';

    const form = document.getElementById('encomenda-form');
    form.dataset.editId = id;
    document.getElementById('form-encomenda').style.display = 'block';
}

function confirmarExclusaoEncomenda(id) {
    mostrarModalConfirmacao(
        'Tem certeza que deseja excluir esta encomenda?',
        async () => {
            await encomendasManager.excluir(id);
            renderizarEncomendas(encomendasManager.listar());
            mostrarNotificacao('Encomenda excluída com sucesso!', 'success');
        }
    );
}

// ===================================
// FINANCEIRO
// ===================================

function setupFinanceiro() {
    const formContainer = document.getElementById('form-despesa');
    const form = document.getElementById('despesa-form');
    const btnNova = document.getElementById('novadespesa');
    const btnClose = document.getElementById('close-despesa-form');
    const btnCancel = document.getElementById('cancel-despesa');

    // Definir data padrão como hoje
    document.getElementById('despesa-data').valueAsDate = new Date();

    btnNova.addEventListener('click', () => {
        formContainer.style.display = 'block';
        form.reset();
        document.getElementById('despesa-data').valueAsDate = new Date();
        form.dataset.editId = '';
    });

    btnClose.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    btnCancel.addEventListener('click', () => {
        formContainer.style.display = 'none';
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarDespesa();
    });

    document.getElementById('search-despesas').addEventListener('input', (e) => {
        const termo = e.target.value;
        const despesas = termo ? despesasManager.buscar(termo) : despesasManager.listar();
        renderizarDespesas(despesas);
    });

    document.getElementById('filter-despesa-categoria').addEventListener('change', (e) => {
        const categoria = e.target.value;
        const despesas = categoria ? despesasManager.filtrarPorCategoria(categoria) : despesasManager.listar();
        renderizarDespesas(despesas);
    });

    document.getElementById('filter-despesa-mes').addEventListener('change', (e) => {
        const valor = e.target.value;
        if (!valor) {
            renderizarDespesas(despesasManager.listar());
            return;
        }

        const [ano, mes] = valor.split('-').map(Number);
        const despesas = despesasManager.filtrarPorMes(mes - 1, ano);
        renderizarDespesas(despesas);
    });

    renderizarDespesas(despesasManager.listar());
}

async function salvarDespesa() {
    const form = document.getElementById('despesa-form');
    const editId = form.dataset.editId;

    const despesa = {
        descricao: document.getElementById('despesa-descricao').value,
        categoria: document.getElementById('despesa-categoria').value,
        valor: parseFloat(document.getElementById('despesa-valor').value),
        data: document.getElementById('despesa-data').value,
        pagamento: document.getElementById('despesa-pagamento').value,
        status: document.getElementById('despesa-status').value,
        observacoes: document.getElementById('despesa-observacoes').value
    };

    if (editId) {
        await despesasManager.atualizar(parseInt(editId), despesa);
    } else {
        await despesasManager.adicionar(despesa);
    }

    document.getElementById('form-despesa').style.display = 'none';
    form.reset();
    renderizarDespesas(despesasManager.listar());
    atualizarFinanceiro();
    mostrarNotificacao('Despesa salva com sucesso!', 'success');
}

function renderizarDespesas(despesas) {
    const tbody = document.getElementById('despesas-tbody');

    if (despesas.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="7">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhuma despesa encontrada</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = despesas.map(d => `
        <tr>
            <td>${formatarData(d.data)}</td>
            <td>${d.descricao}</td>
            <td>${d.categoria}</td>
            <td>${formatarMoeda(d.valor)}</td>
            <td>${d.pagamento}</td>
            <td><span class="status-badge status-${d.status.toLowerCase()}">${d.status}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn edit" onclick="editarDespesa(${d.id})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete" onclick="confirmarExclusaoDespesa(${d.id})" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function editarDespesa(id) {
    const despesa = despesasManager.buscarPorId(id);
    if (!despesa) return;

    document.getElementById('despesa-descricao').value = despesa.descricao;
    document.getElementById('despesa-categoria').value = despesa.categoria;
    document.getElementById('despesa-valor').value = despesa.valor;
    document.getElementById('despesa-data').value = despesa.data;
    document.getElementById('despesa-pagamento').value = despesa.pagamento;
    document.getElementById('despesa-status').value = despesa.status;
    document.getElementById('despesa-observacoes').value = despesa.observacoes || '';

    const form = document.getElementById('despesa-form');
    form.dataset.editId = id;
    document.getElementById('form-despesa').style.display = 'block';
}

function confirmarExclusaoDespesa(id) {
    mostrarModalConfirmacao(
        'Tem certeza que deseja excluir esta despesa?',
        async () => {
            await despesasManager.excluir(id);
            renderizarDespesas(despesasManager.listar());
            atualizarFinanceiro();
            mostrarNotificacao('Despesa excluída com sucesso!', 'success');
        }
    );
}

function atualizarFinanceiro() {
    const vendasMes = vendasManager.getVendasMes();
    const receitas = vendasMes.reduce((sum, v) => sum + v.total, 0);
    const despesas = despesasManager.getTotalDespesasMes();
    const saldo = receitas - despesas;

    document.getElementById('fin-receitas').textContent = formatarMoeda(receitas);
    document.getElementById('fin-despesas').textContent = formatarMoeda(despesas);
    document.getElementById('fin-saldo').textContent = formatarMoeda(saldo);
}

// ===================================
// RELATÓRIOS
// ===================================

function atualizarRelatorios() {
    // Vendas
    const vendasHoje = vendasManager.getVendasHoje();
    const vendasMes = vendasManager.getVendasMes();
    const totalVendas = vendasManager.getTotalVendas();

    const totalHoje = vendasHoje.reduce((sum, v) => sum + v.total, 0);
    const totalMes = vendasMes.reduce((sum, v) => sum + v.total, 0);

    document.getElementById('vendas-hoje').textContent = formatarMoeda(totalHoje);
    document.getElementById('vendas-mes').textContent = formatarMoeda(totalMes);
    document.getElementById('vendas-total').textContent = formatarMoeda(totalVendas);

    // Lucro
    const lucroHoje = vendasHoje.reduce((sum, v) => sum + (v.lucro || 0), 0);
    const lucroMes = vendasManager.getLucroMes();
    const margem = totalMes > 0 ? ((lucroMes / totalMes) * 100).toFixed(1) : 0;

    document.getElementById('lucro-hoje').textContent = formatarMoeda(lucroHoje);
    document.getElementById('lucro-mes').textContent = formatarMoeda(lucroMes);
    document.getElementById('margem-media').textContent = `${margem}%`;

    // Produtos mais vendidos
    renderizarProdutosMaisVendidos();

    // Top clientes
    renderizarTopClientes();

    // Formas de pagamento
    renderizarPagamentosChart();

    // Despesas por categoria
    renderizarDespesasChart();
}

function renderizarProdutosMaisVendidos() {
    const produtos = vendasManager.getProdutosMaisVendidos(5);
    const container = document.getElementById('produtos-mais-vendidos');

    if (produtos.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #6b7280;">Nenhum dado disponível</p>';
        return;
    }

    const maxQuantidade = Math.max(...produtos.map(p => p[1].quantidade));

    container.innerHTML = produtos.map(([nome, dados]) => {
        const percentual = (dados.quantidade / maxQuantidade * 100).toFixed(0);
        return `
            <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                    <span style="font-weight: 600;">${nome}</span>
                    <span style="color: #6366f1; font-weight: 700;">${dados.quantidade} vendidos</span>
                </div>
                <div style="background: #e5e7eb; border-radius: 10px; height: 10px; overflow: hidden;">
                    <div style="background: linear-gradient(135deg, #10b981, #059669); height: 100%; width: ${percentual}%; transition: width 0.3s ease;"></div>
                </div>
                <div style="text-align: right; font-size: 0.85rem; color: #6b7280; margin-top: 2px;">${formatarMoeda(dados.valor)}</div>
            </div>
        `;
    }).join('');
}

function renderizarTopClientes() {
    const clientes = clientesManager.getTopClientes(5);
    const container = document.getElementById('top-clientes');

    if (clientes.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #6b7280;">Nenhum dado disponível</p>';
        return;
    }

    const maxCompras = Math.max(...clientes.map(c => c.totalCompras));

    container.innerHTML = clientes.map(cliente => {
        const percentual = (cliente.totalCompras / maxCompras * 100).toFixed(0);
        return `
            <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                    <span style="font-weight: 600;">${cliente.nome}</span>
                    <span style="color: #6366f1; font-weight: 700;">${formatarMoeda(cliente.totalCompras)}</span>
                </div>
                <div style="background: #e5e7eb; border-radius: 10px; height: 10px; overflow: hidden;">
                    <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); height: 100%; width: ${percentual}%; transition: width 0.3s ease;"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderizarPagamentosChart() {
    const distribuicao = vendasManager.getPagamentosDistribuicao();
    const chartContainer = document.getElementById('pagamentos-chart');

    if (Object.keys(distribuicao).length === 0) {
        chartContainer.innerHTML = '<p style="text-align: center; color: #6b7280;">Nenhum dado disponível</p>';
        return;
    }

    const total = Object.values(distribuicao).reduce((sum, val) => sum + val, 0);

    chartContainer.innerHTML = Object.entries(distribuicao)
        .sort((a, b) => b[1] - a[1])
        .map(([metodo, valor]) => {
            const percentual = ((valor / total) * 100).toFixed(1);
            return `
                <div style="margin-bottom: 15px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                        <span style="font-weight: 600;">${metodo}</span>
                        <span style="color: #6366f1; font-weight: 700;">${formatarMoeda(valor)}</span>
                    </div>
                    <div style="background: #e5e7eb; border-radius: 10px; height: 10px; overflow: hidden;">
                        <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); height: 100%; width: ${percentual}%; transition: width 0.3s ease;"></div>
                    </div>
                    <div style="text-align: right; font-size: 0.85rem; color: #6b7280; margin-top: 2px;">${percentual}%</div>
                </div>
            `;
        }).join('');
}

function renderizarDespesasChart() {
    const distribuicao = despesasManager.getDespesasPorCategoria();
    const chartContainer = document.getElementById('despesas-chart');

    if (Object.keys(distribuicao).length === 0) {
        chartContainer.innerHTML = '<p style="text-align: center; color: #6b7280;">Nenhum dado disponível</p>';
        return;
    }

    const total = Object.values(distribuicao).reduce((sum, val) => sum + val, 0);

    chartContainer.innerHTML = Object.entries(distribuicao)
        .sort((a, b) => b[1] - a[1])
        .map(([categoria, valor]) => {
            const percentual = ((valor / total) * 100).toFixed(1);
            return `
                <div style="margin-bottom: 15px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                        <span style="font-weight: 600;">${categoria}</span>
                        <span style="color: #ef4444; font-weight: 700;">${formatarMoeda(valor)}</span>
                    </div>
                    <div style="background: #e5e7eb; border-radius: 10px; height: 10px; overflow: hidden;">
                        <div style="background: linear-gradient(135deg, #ef4444, #dc2626); height: 100%; width: ${percentual}%; transition: width 0.3s ease;"></div>
                    </div>
                    <div style="text-align: right; font-size: 0.85rem; color: #6b7280; margin-top: 2px;">${percentual}%</div>
                </div>
            `;
        }).join('');
}

// ===================================
// EXPORTAR/IMPORTAR
// ===================================

function setupExportImport() {
    const btnExportar = document.getElementById('btn-exportar');
    const modal = document.getElementById('exportModal');
    const btnClose = document.getElementById('closeExportModal');

    btnExportar.addEventListener('click', () => {
        modal.style.display = 'flex';
    });

    btnClose.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    // Exportar JSON
    document.getElementById('btn-export-json').addEventListener('click', exportarJSON);

    // Exportar CSV
    document.getElementById('btn-export-excel').addEventListener('click', exportarCSV);

    // Importar
    document.getElementById('btn-import-json').addEventListener('click', async () => {
        if (isElectron) {
            await importarJSON();
        } else {
            document.getElementById('import-file').click();
        }
    });

    if (!isElectron) {
        document.getElementById('import-file').addEventListener('change', importarJSON);
    }
    
    // Adicionar botão para abrir pasta de dados (só no Electron)
    if (isElectron) {
        const btnAbrirPasta = document.createElement('button');
        btnAbrirPasta.className = 'btn btn-info';
        btnAbrirPasta.innerHTML = '<i class="fas fa-folder-open"></i> Abrir Pasta de Dados';
        btnAbrirPasta.onclick = async () => {
            await window.electronAPI.openDataFolder();
        };
        document.querySelector('.export-section').appendChild(btnAbrirPasta);
    }
}

async function exportarJSON() {
    if (isElectron) {
        // Usar diálogo nativo do Electron
        const result = await window.electronAPI.exportBackup();
        if (result.success) {
            mostrarNotificacao('Backup exportado com sucesso!', 'success');
        } else if (!result.cancelled) {
            mostrarNotificacao('Erro ao exportar backup!', 'error');
        }
    } else {
        // Método tradicional para navegador
        const dados = {
            produtos: produtosManager.listar(),
            clientes: clientesManager.listar(),
            vendas: vendasManager.listar(),
            encomendas: encomendasManager.listar(),
            despesas: despesasManager.listar(),
            dataExportacao: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `yasminaromas-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        mostrarNotificacao('Backup exportado com sucesso!', 'success');
    }
}

function exportarCSV() {
    // Exportar vendas como CSV
    const vendas = vendasManager.listar();
    let csv = 'Data/Hora,Produto,Cliente,Quantidade,Valor Unit.,Total,Pagamento,Lucro\n';

    vendas.forEach(v => {
        csv += `${formatarDataHora(v.dataHora)},"${v.produto}","${v.cliente || ''}",${v.quantidade},${v.valor},${v.total},${v.pagamento},${v.lucro || 0}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yasminaromas-vendas-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    mostrarNotificacao('Dados exportados para CSV com sucesso!', 'success');
}

async function importarJSON(event) {
    if (isElectron && !event) {
        // Usar diálogo nativo do Electron
        const result = await window.electronAPI.importBackup();
        if (result.success) {
            mostrarNotificacao('Dados importados com sucesso! Recarregando...', 'success');
            setTimeout(() => location.reload(), 2000);
        } else if (!result.cancelled) {
            mostrarNotificacao('Erro ao importar arquivo!', 'error');
        }
    } else {
        // Método tradicional para navegador
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const dados = JSON.parse(e.target.result);

                if (confirm('ATENÇÃO: Isso substituirá TODOS os dados atuais. Deseja continuar?')) {
                    if (isElectron) {
                        // Salvar via Electron
                        if (dados.produtos) await window.electronAPI.saveData('produtos', dados.produtos);
                        if (dados.clientes) await window.electronAPI.saveData('clientes', dados.clientes);
                        if (dados.vendas) await window.electronAPI.saveData('vendas', dados.vendas);
                        if (dados.encomendas) await window.electronAPI.saveData('encomendas', dados.encomendas);
                        if (dados.despesas) await window.electronAPI.saveData('despesas', dados.despesas);
                    } else {
                        // Salvar via localStorage
                        if (dados.produtos) localStorage.setItem('produtos', JSON.stringify(dados.produtos));
                        if (dados.clientes) localStorage.setItem('clientes', JSON.stringify(dados.clientes));
                        if (dados.vendas) localStorage.setItem('vendas', JSON.stringify(dados.vendas));
                        if (dados.encomendas) localStorage.setItem('encomendas', JSON.stringify(dados.encomendas));
                        if (dados.despesas) localStorage.setItem('despesas', JSON.stringify(dados.despesas));
                    }

                    mostrarNotificacao('Dados importados com sucesso! Recarregando...', 'success');
                    setTimeout(() => location.reload(), 2000);
                }
            } catch (error) {
                mostrarNotificacao('Erro ao importar arquivo!', 'error');
            }
        };
        reader.readAsText(file);

        // Limpar input
        event.target.value = '';
    }
}

// ===================================
// MODAL DE CONFIRMAÇÃO
// ===================================

function mostrarModalConfirmacao(mensagem, onConfirm) {
    const modal = document.getElementById('confirmModal');
    const messageEl = document.getElementById('confirmMessage');
    const btnCancel = document.getElementById('confirmCancel');
    const btnDelete = document.getElementById('confirmDelete');

    messageEl.textContent = mensagem;
    modal.style.display = 'flex';

    const handleCancel = () => {
        modal.style.display = 'none';
        btnCancel.removeEventListener('click', handleCancel);
        btnDelete.removeEventListener('click', handleConfirm);
    };

    const handleConfirm = () => {
        onConfirm();
        modal.style.display = 'none';
        btnCancel.removeEventListener('click', handleCancel);
        btnDelete.removeEventListener('click', handleConfirm);
    };

    btnCancel.addEventListener('click', handleCancel);
    btnDelete.addEventListener('click', handleConfirm);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            handleCancel();
        }
    });
}

// ===================================
// NOTIFICAÇÕES
// ===================================

function mostrarNotificacao(mensagem, tipo = 'info') {
    const notif = document.createElement('div');
    notif.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${tipo === 'success' ? '#10b981' : '#ef4444'};
        color: white;
        padding: 15px 25px;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 2000;
        animation: slideIn 0.3s ease;
        font-weight: 600;
    `;
    notif.textContent = mensagem;

    document.body.appendChild(notif);

    setTimeout(() => {
        notif.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notif.remove(), 300);
    }, 3000);
}

// ===================================
// FUNÇÕES AUXILIARES
// ===================================

function formatarMoeda(valor) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(valor);
}

function formatarData(dataISO) {
    if (!dataISO) return '';
    const data = new Date(dataISO);
    return data.toLocaleDateString('pt-BR');
}

function formatarDataHora(dataISO) {
    const data = new Date(dataISO);
    return data.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatarTempoRelativo(dataISO) {
    const agora = new Date();
    const data = new Date(dataISO);
    const diff = agora - data;
    const segundos = Math.floor(diff / 1000);
    const minutos = Math.floor(segundos / 60);
    const horas = Math.floor(minutos / 60);
    const dias = Math.floor(horas / 24);

    if (dias > 0) return `há ${dias} dia${dias > 1 ? 's' : ''}`;
    if (horas > 0) return `há ${horas} hora${horas > 1 ? 's' : ''}`;
    if (minutos > 0) return `há ${minutos} minuto${minutos > 1 ? 's' : ''}`;
    return 'agora mesmo';
}

// ===================================
// INICIALIZAÇÃO
// ===================================

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Inicializando aplicação Yasminaromas...');
    
    // Inicializar gerenciadores (carregar dados)
    await Promise.all([
        produtosManager.initialize(),
        clientesManager.initialize(),
        vendasManager.initialize(),
        encomendasManager.initialize(),
        despesasManager.initialize(),
        composicoesManager.initialize()
    ]);
    
    console.log('✅ Dados carregados com sucesso!');
    
    atualizarData();
    setupNavigation();
    setupProdutos();
    setupCalculadora();
    setupClientes();
    setupVendas();
    setupEncomendas();
    // setupFinanceiro(); // Removido - Financeiro desabilitado
    setupExportImport();

    // Atualizar selects
    atualizarSelectsProdutos();
    atualizarSelectsClientes();

    // Carregar dashboard inicial
    atualizarDashboard();

    // Atualizar data a cada minuto
    setInterval(atualizarData, 60000);
    
    console.log('✅ Aplicação iniciada com sucesso!');
    
    // Mostrar informação sobre o armazenamento
    if (isElectron) {
        const dataPath = await window.electronAPI.getDataPath();
        console.log('📁 Pasta de dados:', dataPath);
        mostrarNotificacao('App Desktop carregado! Dados salvos em arquivos.', 'success');
    }
});

// Adicionar estilos de animação
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);
