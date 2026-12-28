'use strict';
/* Raiz da Serra — app da família (fase 1: pedidos, entrega parcial, lista para separar, fotos e vídeos) */

const CFG = window.RAIZ_CONFIG || {};
const DEMO = !CFG.supabaseUrl || /SEU-PROJETO/.test(CFG.supabaseUrl);
const VEIO_DE_LINK = /type=(invite|recovery|signup|magiclink)/.test(location.hash);
const sb = DEMO ? null : window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);

const app = document.querySelector('#app');
const dlg = document.querySelector('#dlg');
const S = { assinantes: [], abaAss: 'falta', form: {}, tipoNovo: 'avulso', planoNovo: 'mesa', eu: '', produtos: [], pedidos: [], midias: [], pix: '', carrinho: {}, busca: '', buscaPed: '', soFav: false, verEntregues: false, periodo: 30, cfg: { dias: 14, margem: 25, desc: 20 } };

const PESSOAS = { 'raizdaserra.ec@gmail.com': 'Carmona', 'carmonalarc@gmail.com': 'Luis Alberto', 'raquel.morais.carmona@gmail.com': 'Raquel', 'luis.carmona@suhaiseguradora.com': 'Luis Antônio' };
const nomeDe = email => PESSOAS[String(email || '').toLowerCase()] || String(email || '').split('@')[0] || '';
const PASTAS = ['Queijos', 'Torresmo', 'Doces', 'Ovos e banha', 'Pão de queijo e quitandas', 'Gonçalves e a serra', 'Família e bastidores'];
const VENDIDO = ['pago', 'entrega', 'finalizado'];
const NOME_ETAPA = { novo: 'Novo pedido', pagamento: 'Aguardando pagamento', pago: 'Pago', entrega: 'Entrega parcial', finalizado: 'Entregue', cancelado: 'Cancelado' };
const LIMITE_MB = 50;

/* ---------- assinatura da serra ---------- */
const PLANOS = {
  mesa: { nome: 'Mesa Farta', preco: 150, teto: 175, regra: { A: 2, B: 2, C: 1, D: 1 }, extra: 'Prioridade na reserva dos queijos e um mimo surpresa' },
  serra: { nome: 'Serra', preco: 100, teto: 115, regra: { A: 1, B: 1, C: 1, D: 1 } },
  raiz: { nome: 'Raiz', preco: 50, teto: 55, regra: { B: 1, C: 1 } }
};
const CATS = ['A', 'B', 'C', 'D'];
const ehAss = o => o && o.tipo === 'assinatura';
const planoDe = o => PLANOS[o?.plano] || null;
const regraTxt = pl => CATS.filter(c => pl.regra[c]).map(c => `${pl.regra[c]} ${c}`).join(' + ');
const REGIOES = ['Guarulhos', 'Zona Norte', 'Zona Oeste', 'Zona Sul', 'Zona Leste', 'Centro', 'Outra cidade'];
const BAIRROS_SP = {
  'Zona Norte': ['jardim sao paulo', 'santana', 'tucuruvi', 'mandaqui', 'casa verde', 'limao', 'freguesia do o', 'vila guilherme', 'vila maria', 'tremembe', 'parada inglesa', 'vila mazzei', 'lauzane', 'imirim', 'cachoeirinha', 'brasilandia', 'pirituba', 'jacana', 'agua fria', 'vila medeiros', 'carandiru', 'horto florestal', 'jardim franca', 'vila galvao sp', 'chora menino', 'barro branco', 'jardim andarai', 'vila nova cachoeirinha', 'jaragua', 'perus', 'vila sabrina', 'jardim brasil', 'vila constanca'],
  'Zona Oeste': ['lapa', 'pinheiros', 'perdizes', 'pompeia', 'butanta', 'vila madalena', 'barra funda', 'agua branca', 'vila leopoldina', 'alto de pinheiros', 'jaguare', 'sumare', 'rio pequeno', 'vila sonia', 'jardim paulistano', 'alto da lapa', 'vila romana'],
  'Centro': ['bom retiro', 'santa cecilia', 'bela vista', 'republica', 'se', 'consolacao', 'liberdade', 'higienopolis', 'cambuci', 'luz', 'campos eliseos', 'pacaembu'],
  'Zona Sul': ['moema', 'vila mariana', 'saude', 'ipiranga', 'santo amaro', 'campo belo', 'brooklin', 'jabaquara', 'morumbi', 'vila olimpia', 'itaim bibi', 'paraiso', 'aclimacao', 'interlagos', 'campo limpo', 'cursino', 'jardins'],
  'Zona Leste': ['tatuape', 'mooca', 'penha', 'carrao', 'vila formosa', 'belem', 'bras', 'itaquera', 'analia franco', 'vila prudente', 'aricanduva', 'vila matilde', 'sao mateus', 'agua rasa', 'cangaiba', 'ermelino matarazzo', 'sao miguel paulista', 'guaianases']
};

/* ---------- utilidades ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
const agora = () => new Date().toISOString();
const dataCurta = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clone = o => JSON.parse(JSON.stringify(o));
const falta = o => o.itens.reduce((s, i) => s + Math.max(0, i.qtd - (i.entregue || 0)), 0);
const entregue = o => o.itens.reduce((s, i) => s + (i.entregue || 0), 0);
const pago = o => VENDIDO.includes(o.status);
const achar = id => S.pedidos.find(p => String(p.id) === String(id));

let toastT;
function toast(msg) {
  const t = document.querySelector('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}
async function copiar(texto, aviso) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const ta = document.createElement('textarea'); ta.value = texto; document.body.append(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  toast(aviso || 'Copiado');
}
function confirmar(titulo, texto, rotulo, perigo) {
  return new Promise(res => {
    dlg.innerHTML = `<h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
      <button class="btn ${perigo ? 'perigo' : 'p'}" data-r="1">${esc(rotulo)}</button>
      <button class="btn s" data-r="0">Voltar, não fazer nada</button>`;
    dlg.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { dlg.close(); res(b.dataset.r === '1'); } };
    dlg.oncancel = () => res(false);
    dlg.showModal();
  });
}

/* ---------- dados: Supabase ou demonstração ---------- */
const DEMO_PRODUTOS = [
  ['RS01', 'Queijo Araucária (aprox. 400 g)', 28], ['RS02', 'Combo 2 Queijos Araucária', 50], ['RS03', 'Torresmo da Cachoeira 150 g', 18],
  ['RS04', 'Banha de Porco Caseira 300 g', 20], ['RS05', 'Ovos Caipira da Serra (dúzia)', 25], ['RS06', 'Sal Marinho 500 g', 10],
  ['RS10', 'Pão de Queijo Caseiro 600 g', 25], ['RS11', 'Biscoito de Polvilho (palitinho) 70 g', 5],
  ['RS12', 'Doce de Leite Sem Adição de Açúcar 400 g', 30], ['RS13', 'Cocada Cremosa com Maracujá Sem Adição de Açúcar 400 g', 30],
  ['RS14', 'Goiabada Cascão Sem Adição de Açúcar 400 g', 25], ['RS15', 'Doce de Abóbora com Coco Sem Adição de Açúcar 400 g', 25],
  ['RS16', 'Doce de Leite com Açúcar 600 g', 28], ['RS17', 'Cocada Cremosa com Maracujá com Açúcar 600 g', 28],
  ['RS18', 'Queijo Meia Cura Meia Banda (aprox. 450 g)', 28], ['RS19', 'Queijo Meia Cura Peça Inteira (aprox. 900 g)', 50],
  ['RS20', 'Requeijão do Norte 300 g', 28], ['RS21', 'Queijo Mussarela Nozinho (aprox. 280 g)', 25]
].map(([codigo, nome, preco]) => ({ codigo, nome, preco, categoria: preco > 35 ? 'A' : preco > 25 ? 'B' : preco > 15 ? 'C' : 'D', custo: null, estoque: null, minimo: 2, ativo: true, criado_em: new Date(Date.now() - 30 * 864e5).toISOString() }));

function demoInicial() {
  const it = (c, q, e) => { const p = DEMO_PRODUTOS.find(x => x.codigo === c); return { codigo: c, nome: p.nome, preco: p.preco, qtd: q, entregue: e || 0 }; };
  const ped = (numero, cliente, status, itens, obs) => ({
    id: 'demo-' + numero, numero, cliente, telefone: '', status, itens, obs: obs || '', entregas: [], baixado: pago({ status }),
    total: itens.reduce((s, i) => s + i.preco * i.qtd, 0), historico: [{ em: agora(), status, por: S.eu }], vendido_em: null, criado_em: agora(), atualizado_em: agora(), atualizado_por: S.eu
  });
  return {
    pix: '000.000.000-00', produtos: DEMO_PRODUTOS,
    pedidos: [
      ped(1, 'Maria (exemplo)', 'novo', [it('RS03', 2), it('RS12', 1)]),
      ped(2, 'João (exemplo)', 'pagamento', [it('RS18', 1), it('RS10', 1)]),
      ped(3, 'Ana (exemplo)', 'entrega', [it('RS16', 2, 2), it('RS05', 1, 0)], 'Ovos na semana que vem')
    ]
  };
}

const apiDemo = {
  _d: null,
  _salvar() { localStorage.setItem('raiz-demo', JSON.stringify(this._d)); },
  async carregar() {
    try { this._d = JSON.parse(localStorage.getItem('raiz-demo')); } catch { this._d = null; }
    if (!this._d) { this._d = demoInicial(); this._salvar(); }
    S.produtos = this._d.produtos; S.pedidos = this._d.pedidos; S.pix = this._d.pix; S.cfg = this._d.cfg || S.cfg;
    S.assinantes = this._d.assinantes = this._d.assinantes || [];
  },
  async salvarAssinante(a) {
    a.atualizado_em = agora();
    if (!a.id) { a.id = 'ass-' + Date.now(); a.criado_em = agora(); this._d.assinantes.push(a); }
    else this._d.assinantes[this._d.assinantes.findIndex(x => x.id === a.id)] = a;
    this._salvar(); return a;
  },
  async salvarPedido(o) {
    o.atualizado_em = agora();
    if (!o.id) { o.numero = Math.max(0, ...this._d.pedidos.map(p => p.numero)) + 1; o.id = 'demo-' + o.numero; this._d.pedidos.push(o); }
    else this._d.pedidos[this._d.pedidos.findIndex(p => p.id === o.id)] = o;
    this._salvar(); return o;
  },
  async ajustarEstoque() { },
  async salvarProduto(codigo, patch) { const p = this._d.produtos.find(x => x.codigo === codigo); Object.assign(p, patch, { atualizado_em: agora() }); this._salvar(); return p; },
  async novoProduto(p) { const n = { ...p, criado_em: agora() }; this._d.produtos.push(n); this._salvar(); return n; },
  async salvarCfg(c) { this._d.cfg = c; this._salvar(); },
  async salvarPix(v) { this._d.pix = v; this._salvar(); },
  async enviarMidia(file, pasta, tipo, duracao) {
    const m = { id: 'm' + Date.now() + Math.random(), pasta, nome: file.name.replace(/\.[^.]+$/, ''), tipo, duracao, favorito: false, criado_em: agora(), url: URL.createObjectURL(file) };
    S.midias.unshift(m);
  },
  async atualizarMidia(m, patch) { Object.assign(m, patch); },
  async apagarMidia(m) { S.midias = S.midias.filter(x => x !== m); },
  async urls() { },
  async sair() { localStorage.removeItem('raiz-demo'); location.reload(); }
};

function checar({ data, error }) { if (error) throw new Error(error.message); return data; }
const urlCache = new Map();
const apiSb = {
  async carregar() {
    const [prod, ped, aj, mid, ass] = await Promise.all([
      sb.from('produtos').select('*').order('codigo'),
      sb.from('pedidos').select('*').order('numero', { ascending: false }),
      sb.from('ajustes').select('*'),
      sb.from('midias').select('*').order('criado_em', { ascending: false }),
      sb.from('assinantes').select('*').order('criado_em')
    ]);
    S.assinantes = checar(ass);
    S.produtos = checar(prod); S.pedidos = checar(ped); S.midias = checar(mid);
    const ajustes = checar(aj), v = k => (ajustes.find(a => a.chave === k) || {}).valor;
    S.pix = v('pix') || '';
    S.cfg = { dias: +v('dias_parado') || 14, margem: v('margem_min') != null ? +v('margem_min') : 25, desc: v('desc_max') != null ? +v('desc_max') : 20 };
  },
  async salvarProduto(codigo, patch) {
    const d = checar(await sb.from('produtos').update({ ...patch, atualizado_em: agora(), atualizado_por: S.eu }).eq('codigo', codigo).select());
    if (!d.length) throw new Error('Não encontrei esse produto.');
    return d[0];
  },
  async novoProduto(p) { return checar(await sb.from('produtos').insert({ ...p, atualizado_por: S.eu }).select().single()); },
  async salvarCfg(c) {
    checar(await sb.from('ajustes').upsert([{ chave: 'dias_parado', valor: String(c.dias) }, { chave: 'margem_min', valor: String(c.margem) }, { chave: 'desc_max', valor: String(c.desc) }]));
  },
  async salvarPedido(o) {
    const antes = o.atualizado_em;
    const linha = { ...o, atualizado_em: agora(), atualizado_por: S.eu };
    if (!o.id) {
      delete linha.id; delete linha.numero; // o banco dá o próximo número, sem repetir
      return checar(await sb.from('pedidos').insert(linha).select().single());
    }
    const data = checar(await sb.from('pedidos').update(linha).eq('id', o.id).eq('atualizado_em', antes).select());
    if (!data.length) throw new Error('Esse pedido foi alterado em outro celular. Atualizei a tela, confira e tente de novo.');
    return data[0];
  },
  async salvarAssinante(a) {
    const linha = { ...a, atualizado_em: agora(), atualizado_por: S.eu };
    if (!a.id) { delete linha.id; return checar(await sb.from('assinantes').insert(linha).select().single()); }
    return checar(await sb.from('assinantes').update(linha).eq('id', a.id).select().single());
  },
  async ajustarEstoque(itens, sinal) {
    for (const i of itens) checar(await sb.rpc('ajustar_estoque', { p_codigo: i.codigo, p_delta: sinal * i.qtd }));
  },
  async salvarPix(v) { checar(await sb.from('ajustes').upsert({ chave: 'pix', valor: v })); },
  async enviarMidia(file, pasta, tipo, duracao) {
    const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, tipo === 'video' ? 'mp4' : 'jpg'])[1].toLowerCase();
    const caminho = `${slug(pasta)}/${crypto.randomUUID()}.${ext}`;
    checar(await sb.storage.from('midias').upload(caminho, file, { contentType: file.type || undefined }));
    const m = checar(await sb.from('midias').insert({ pasta, nome: file.name.replace(/\.[^.]+$/, ''), caminho, tipo, duracao }).select().single());
    S.midias.unshift(m);
  },
  async atualizarMidia(m, patch) { checar(await sb.from('midias').update(patch).eq('id', m.id)); Object.assign(m, patch); },
  async apagarMidia(m) {
    checar(await sb.storage.from('midias').remove([m.caminho]));
    checar(await sb.from('midias').delete().eq('id', m.id));
    S.midias = S.midias.filter(x => x !== m);
  },
  async urls(lista) { // links temporários (1 hora) para arquivos privados
    const t = Date.now();
    const pedir = lista.filter(m => !(urlCache.get(m.caminho)?.ate > t));
    if (pedir.length) {
      const data = checar(await sb.storage.from('midias').createSignedUrls(pedir.map(m => m.caminho), 3600));
      data.forEach(d => { if (d.signedUrl) urlCache.set(d.path, { url: d.signedUrl, ate: t + 50 * 60000 }); });
    }
    lista.forEach(m => { m.url = urlCache.get(m.caminho)?.url || ''; });
  },
  async sair() { await sb.auth.signOut(); location.reload(); }
};
const api = DEMO ? apiDemo : apiSb;

async function recarregar() { await api.carregar(); }
async function gravar(o) {
  try {
    const salvo = await api.salvarPedido(o);
    const i = S.pedidos.findIndex(p => p.id === salvo.id);
    if (i >= 0) S.pedidos[i] = salvo; else S.pedidos.unshift(salvo);
    return salvo;
  } catch (e) {
    toast(e.message || 'Não consegui salvar. Confira a internet.');
    try { await recarregar(); } catch { }
    rota(); return null;
  }
}

/* ---------- textos prontos ---------- */
const linhaItem = (i, comPreco) => `${i.qtd}x ${i.nome}` + (comPreco ? ` (${brl(i.preco * i.qtd)})` : '');
function msgCobranca(o) {
  const cab = ehAss(o) ? `Oi, ${o.cliente.split(' ')[0]}! Que alegria ter você na Assinatura da Serra 🧡\n\nPlano ${planoDe(o)?.nome}:\n` : `Oi, ${o.cliente.split(' ')[0]}! Obrigado pelo pedido 🧡\n\n`;
  return `${cab}${o.itens.map(i => linhaItem(i)).join('\n')}\n\n${ehAss(o) ? 'Valor do plano' : 'Total'}: ${brl(o.total)}\n\n` +
    'Pra pagar é só fazer o Pix na chave que vou mandar logo abaixo, sozinha, pra facilitar copiar.\n\n' +
    'Quando fizer, me manda o comprovante por aqui que eu já separo tudo e combino a entrega com você';
}
function msgGrupo(o) {
  const ass = ehAss(o);
  return `*${ass ? 'NOVA ASSINATURA' : 'NOVO PEDIDO'} #${o.numero}*\n\nCliente: ${o.cliente}${ass ? `\nPlano: ${planoDe(o)?.nome} (${brl(o.total)})` : ''}\n\nItens:\n${o.itens.map(i => linhaItem(i, !ass)).join('\n')}\n\n` +
    (ass ? `Produtos valem: ${brl(o.valor_produtos)}` : `Total: ${brl(o.total)}`) +
    `\n\nEntrega: ${o.bairro ? `${o.bairro}${o.regiao ? ' (' + o.regiao + ')' : ''}` : 'Em mãos'} (pedido de ${dataCurta(o.criado_em)})\n\nEtapa: ${NOME_ETAPA[o.status]}`;
}
function separar() {
  const m = new Map();
  S.pedidos.filter(o => !['cancelado', 'finalizado'].includes(o.status)).forEach(o => o.itens.forEach(i => {
    const f = i.qtd - (i.entregue || 0); if (f <= 0) return;
    const r = m.get(i.codigo) || { nome: i.nome, pagos: 0, aguardando: 0 };
    r[pago(o) ? 'pagos' : 'aguardando'] += f; m.set(i.codigo, r);
  }));
  return [...m.values()].sort((a, b) => (b.pagos + b.aguardando) - (a.pagos + a.aguardando));
}

/* ---------- telas ---------- */
function tela(titulo, corpo, voltar) {
  app.innerHTML = (DEMO ? '<div class="demo">Modo demonstração: os dados ficam só neste aparelho</div>' : '') +
    `<header class="topo ${voltar ? '' : 'inicio'}">${voltar ? `<button class="voltar" data-ir="${voltar}">‹ Voltar</button>` : ''}<h1>${esc(titulo)}</h1></header>${S.eu && !DEMO ? `<div class="quem">Perfil: <b>${esc(S.eu)}</b></div>` : ''}<main>${corpo}</main>`;
  window.scrollTo(0, 0);
}

function telaInicio() {
  const n = e => S.pedidos.filter(o => o.status === e).length;
  const paraEntregar = n('pago') + n('entrega');
  const acao = n('novo') + n('pagamento') + paraEntregar;
  const av = [];
  const pl = (q, um, varios) => `${q} ${q === 1 ? um : varios}`;
  if (n('novo')) av.push(pl(n('novo'), 'pedido novo para cobrar', 'pedidos novos para cobrar'));
  if (n('pagamento')) av.push(pl(n('pagamento'), 'pedido esperando pagamento', 'pedidos esperando pagamento'));
  if (paraEntregar) av.push(pl(paraEntregar, 'pedido para entregar', 'pedidos para entregar'));
  tela('Raiz da Serra', `
    <img class="logo" src="icons/logo.png" alt="Raiz da Serra, Empório Caipira">
    <p class="lema">De Gonçalves, para você</p>
    <button class="btn s grande" data-ir="#/buscar">Buscar pedidos<small>Por cliente ou por produto</small></button>
    <button class="btn p grande" data-ir="#/pedidos">Pedidos<small>${acao ? acao + ' para cuidar' : 'Tudo em dia'}</small></button>
    <button class="btn s grande" data-ir="#/assinantes">Assinantes<small>${S.assinantes.filter(a => a.status === 'ativa').length} ativos · ${S.assinantes.filter(a => sitAss(a, cicloAtual()) === 'falta').length} falta escolher a cesta de ${nomeMes(cicloAtual())}</small></button>
    <button class="btn s grande" data-ir="#/rotas">Rotas de entrega<small>${paraRota().length} para entregar, por região</small></button>
    <button class="btn v grande" data-ir="#/fotos">Fotos e vídeos<small>${S.midias.length} guardados</small></button>
    <button class="btn s grande" data-ir="#/controle">Controle da loja<small>Produtos, preços, margem e vendas</small></button>
    <button class="btn s grande" disabled>Criar post<small>Chega na próxima versão</small></button>
    <div class="aviso"><ul>${av.length ? av.map(a => `<li>${a}</li>`).join('') : '<li>Nenhum pedido esperando por você.</li>'}</ul></div>
    <button class="btn s" data-ir="#/ajustes">Ajustes</button>`);
}

function botaoPasso(o) {
  if (o.status === 'novo') return `<button class="btn p" data-act="cobrei" data-id="${o.id}">Já mandei a cobrança</button>`;
  if (o.status === 'pagamento') return `<button class="btn p" data-act="pagou" data-id="${o.id}">Já pagou</button>`;
  if (o.status === 'pago' || o.status === 'entrega') return `<button class="btn p" data-act="entrega" data-id="${o.id}">Registrar entrega</button>`;
  return '';
}
function pills(o) {
  const t = o.itens.reduce((s, i) => s + i.qtd, 0), e = entregue(o); let h = '';
  if (ehAss(o)) h += `<span class="pill ass">Assinatura · ${esc(planoDe(o)?.nome || o.plano)}</span>`;
  if (o.status === 'cancelado') return h + '<span class="pill">Cancelado</span>';
  h += pago(o) ? '<span class="pill ok">Pago</span>' : '<span class="pill al">Falta pagamento</span>';
  if (e && e < t) h += `<span class="pill al">Entrega parcial ${e}/${t}</span>`;
  if (e && e === t) h += '<span class="pill ok">Tudo entregue</span>';
  return h;
}
function cardPedido(o) {
  return `<div class="card"><div role="link" tabindex="0" data-ir="#/pedido/${o.id}">
    <div class="linha1"><span>#${o.numero} ${esc(o.cliente)}</span><span>${brl(o.total)}</span></div>
    <div class="itens">${o.itens.map(i => esc(linhaItem(i))).join('<br>')}${o.bairro ? `<br><span class="hist">${esc(o.bairro)}${o.regiao ? ' · ' + esc(o.regiao) : ''}</span>` : ''}</div>${pills(o)}</div>
    ${botaoPasso(o)}<button class="btn s" data-ir="#/pedido/${o.id}">Abrir pedido</button></div>`;
}
function telaPedidos() {
  const g = (titulo, etapas, vazio) => {
    const l = S.pedidos.filter(o => etapas.includes(o.status)).sort((a, b) => a.numero - b.numero);
    return `<h2 class="grupo">${titulo} (${l.length})</h2>` + (l.length ? l.map(cardPedido).join('') : `<p class="vazio">${vazio}</p>`);
  };
  const fim = S.pedidos.filter(o => ['finalizado', 'cancelado'].includes(o.status));
  tela('Pedidos', `
    <button class="btn v" data-ir="#/novo">+ Novo pedido</button>
    <button class="btn s" data-ir="#/separar">Lista para separar</button>
    <button class="btn s" data-ir="#/rotas">Rotas de entrega por região</button>
    <button class="btn s" data-ir="#/buscar">Buscar por cliente ou produto</button>
    ${g('Novos', ['novo'], 'Nenhum pedido novo.')}
    ${g('Aguardando pagamento', ['pagamento'], 'Ninguém devendo.')}
    ${g('Pagos, falta entregar', ['pago'], 'Nada aqui.')}
    ${g('Para entregar o restante', ['entrega'], 'Nada aqui.')}
    <h2 class="grupo">Entregues e cancelados (${fim.length})</h2>
    ${S.verEntregues ? fim.map(cardPedido).join('') || '<p class="vazio">Nada aqui.</p>' : `<button class="btn s" data-act="verEntregues">Mostrar entregues e cancelados</button>`}`, '#/');
}

/* ---------- busca central de pedidos pelo nome ---------- */
const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const GRUPOS_BUSCA = [
  ['Para pagar', ['novo', 'pagamento']],
  ['Para entregar', ['pago', 'entrega']],
  ['Entregues', ['finalizado']],
  ['Cancelados', ['cancelado']]
];
function pintarBusca() {
  const caixa = document.querySelector('#resBusca'); if (!caixa) return;
  const q = semAcento(S.buscaPed);
  if (q.length < 2) { caixa.innerHTML = '<p class="vazio">Digite o nome do cliente ou de um produto (ex.: doce de leite). A busca olha todos os pedidos: para pagar, para entregar, entregues e cancelados.</p>'; return; }
  const temProd = i => semAcento(i.nome).includes(q);
  const achados = S.pedidos.filter(o => semAcento(o.cliente).includes(q) || o.itens.some(temProd) || String(o.numero) === q);
  const unid = achados.filter(o => o.status !== 'cancelado').reduce((s, o) => s + o.itens.filter(temProd).reduce((t, i) => t + i.qtd, 0), 0);
  if (!achados.length) { caixa.innerHTML = '<p class="vazio">Nenhum pedido com esse cliente ou produto.</p>'; return; }
  const aPagar = achados.filter(o => ['novo', 'pagamento'].includes(o.status)).reduce((s, o) => s + o.total, 0);
  caixa.innerHTML = `<div class="aviso"><ul><li>${achados.length} ${achados.length === 1 ? 'pedido encontrado' : 'pedidos encontrados'}</li>${unid ? `<li>${unid} ${unid === 1 ? 'unidade' : 'unidades'} de "${esc(S.buscaPed.trim())}" (sem contar cancelados)</li>` : ''}${aPagar ? `<li>Falta receber ${brl(aPagar)}</li>` : ''}</ul></div>` +
    GRUPOS_BUSCA.map(([titulo, etapas]) => {
      const l = achados.filter(o => etapas.includes(o.status)).sort((a, b) => b.numero - a.numero);
      return l.length ? `<h2 class="grupo">${titulo} (${l.length})</h2>` + l.map(cardPedido).join('') : '';
    }).join('');
}
function telaBuscar() {
  tela('Buscar pedidos', `<label class="campo">Cliente ou produto<input type="search" id="buscaPed" value="${esc(S.buscaPed)}" autocomplete="off" enterkeyhint="search"></label>
    <div id="resBusca"></div>`, '#/');
  const i = document.querySelector('#buscaPed');
  i.oninput = e => { S.buscaPed = e.target.value; pintarBusca(); };
  pintarBusca(); if (!S.buscaPed) i.focus();
}

function telaPedido(id) {
  const o = achar(id);
  if (!o) return tela('Pedido', '<p class="vazio">Não encontrei esse pedido.</p>', '#/pedidos');
  const aberto = !['finalizado', 'cancelado'].includes(o.status);
  const podeEntregar = aberto && falta(o) > 0 && !['pago', 'entrega'].includes(o.status);
  tela(`Pedido #${o.numero}`, `
    <h2 class="grupo" style="margin-top:4px">${esc(o.cliente)}</h2>
    <p class="hist">${NOME_ETAPA[o.status]}${o.telefone ? ' · ' + esc(o.telefone) : ''} · feito em ${dataCurta(o.criado_em)}</p>${o.atualizado_por ? `<p class="hist">Atualização realizada por ${esc(o.atualizado_por)}, ${dataCurta(o.atualizado_em)}</p>` : ''}${pills(o)}
    <table><tr><th>Produto</th><th class="n">Entregue</th><th class="n">Valor</th></tr>
    ${o.itens.map(i => `<tr><td>${esc(i.nome)}</td><td class="n">${i.entregue || 0} de ${i.qtd}</td><td class="n">${brl(i.preco * i.qtd)}</td></tr>`).join('')}</table>
    ${ehAss(o) ? `<p class="hist">Cesta de ${nomeMes(o.mes_ref)}. Os produtos valem ${brl(o.valor_produtos)}. O cliente paga o plano ${esc(planoDe(o)?.nome || '')}.</p>${o.assinante_id ? `<button class="btn s" data-ir="#/assinante/${o.assinante_id}">Ver o cadastro do assinante</button>` : ''}` : ''}
    <div class="total"><span>${ehAss(o) ? 'Plano ' + esc(planoDe(o)?.nome || '') : 'Total'}</span><span>${brl(o.total)}</span></div>
    ${o.endereco || o.bairro ? `<div class="card end"><b>Entrega</b><br>${esc(o.endereco)}${o.bairro ? '<br>' + esc(o.bairro) : ''}${o.cidade ? ', ' + esc(o.cidade) : ''}${o.regiao ? `<br><span class="pill">${esc(o.regiao)}</span>` : ''}
      <a class="btn s" href="${mapaUrl(o)}" target="_blank" rel="noopener">Abrir no mapa</a></div>` : `<p class="hist">Sem endereço de entrega. Use "Editar pedido" para colocar.</p>`}
    ${botaoPasso(o)}
    ${o.status === 'novo' ? `<button class="btn s" data-act="pagou" data-id="${o.id}">Já pagou</button>` : ''}
    ${podeEntregar ? `<button class="btn s" data-act="entrega" data-id="${o.id}">Registrar entrega (antes de pagar)</button>` : ''}
    <h2 class="grupo">Mensagens prontas</h2>
    <button class="btn s" data-act="copCobranca" data-id="${o.id}">Copiar mensagem de cobrança</button>
    <button class="btn s" data-act="copPix">Copiar só a chave Pix</button>
    <button class="btn s" data-act="copGrupo" data-id="${o.id}">Copiar aviso para o grupo</button>
    <label class="campo">Observações<textarea id="obs">${esc(o.obs)}</textarea></label>
    <button class="btn s" data-act="salvarObs" data-id="${o.id}">Salvar observações</button>
    <h2 class="grupo">Histórico</h2>
    ${(o.historico || []).map(h => `<p class="hist">${dataCurta(h.em)} · ${NOME_ETAPA[h.status] || esc(h.status)}${h.por ? ' · ' + esc(h.por) : ''}</p>`).join('')}
    ${(o.entregas || []).map(e => `<p class="hist">${dataCurta(e.em)} · Entrega: ${e.itens.map(i => `${i.qtd}x ${esc(i.nome)}`).join(', ')}</p>`).join('')}
    ${(o.entregas || []).length && o.status !== 'cancelado' ? `<button class="btn s" data-act="desfazer" data-id="${o.id}">Desfazer a última entrega</button>` : ''}
    ${o.status !== 'cancelado' ? `<button class="btn s" data-ir="#/editar/${o.id}">Editar pedido</button>` : ''}
    ${aberto ? `<button class="btn perigo" data-act="cancelar" data-id="${o.id}">Cancelar este pedido</button>` : ''}`, '#/pedidos');
}

function passo(chave, valor, max) {
  return `<div class="passo" data-chave="${esc(chave)}" data-max="${max ?? 99}">
    <button type="button" data-act="menos" aria-label="Diminuir">−</button><output>${valor}</output>
    <button type="button" data-act="mais" aria-label="Aumentar">+</button></div>`;
}
function regiaoAuto(bairro, cidade) {
  const c = semAcento(cidade), b = semAcento(bairro);
  if (c.includes('guarulhos')) return 'Guarulhos';
  if (!b) return '';
  const ant = S.pedidos.find(o => o.regiao && semAcento(o.bairro) === b && semAcento(o.cidade) === c); // aprende com os pedidos anteriores
  if (ant) return ant.regiao;
  if (!c || c === 'sao paulo' || c === 'sp') { for (const [r, l] of Object.entries(BAIRROS_SP)) if (l.includes(b)) return r; return ''; }
  return 'Outra cidade';
}
const CAMPOS_FORM = ['cliente', 'telefone', 'obs', 'endereco', 'bairro', 'cidade', 'regiao'];
function lerForm() { CAMPOS_FORM.forEach(k => { const el = document.querySelector('#' + k); if (el) S.form[k] = el.value; }); const m = document.querySelector('#mesRef'); if (m) S.mesRefNovo = m.value; }
const numAss = p => Number(String(p.cod_ass || '').slice(1)) || 99;
const prodCat = c => S.produtos.find(x => x.codigo === c)?.categoria || null;
function contaCat() {
  const n = { A: 0, B: 0, C: 0, D: 0 };
  Object.entries(S.carrinho).forEach(([c, q]) => { const k = prodCat(c); if (k && q) n[k] += q; });
  return n;
}
function pintarPlano() {
  const box = document.querySelector('#statusPlano'); if (!box) return;
  const pl = PLANOS[S.planoNovo], n = contaCat(), v = totalCarrinho();
  box.innerHTML = CATS.filter(c => pl.regra[c]).map(c => `<span class="pill ${n[c] === pl.regra[c] ? 'ok' : 'al'}">${c}: ${n[c]} de ${pl.regra[c]}</span>`).join('') +
    `<p class="hist">Valor dos produtos: <b>${brl(v)}</b> de no máximo ${brl(pl.teto)}. O cliente paga ${brl(pl.preco)}.</p>`;
}
function telaNovo(o, as) {
  const chave = o ? 'ed' + o.id : as ? 'ass' + as.id : 'novo';
  if (S.carrinhoDe !== chave) {
    S.carrinhoDe = chave; S.carrinho = {}; S.precoFix = {};
    S.tipoNovo = o ? (o.tipo || 'avulso') : as ? 'assinatura' : 'avulso'; S.planoNovo = o?.plano || as?.plano || 'mesa';
    S.assinanteNovo = o?.assinante_id || as?.id || null; S.mesRefNovo = o?.mes_ref || cicloAtual();
    const base = o || as;
    S.form = base ? { cliente: base.cliente, telefone: base.telefone || '', obs: o?.obs || '', endereco: base.endereco || '', bairro: base.bairro || '', cidade: base.cidade || '', regiao: base.regiao || '' } : { cidade: 'São Paulo' };
    if (o) o.itens.forEach(i => { S.carrinho[i.codigo] = i.qtd; S.precoFix[i.codigo] = i.preco; });
    if (as) (as.ultima_cesta || []).forEach(i => { if (S.produtos.some(p => p.codigo === i.codigo && p.categoria)) S.carrinho[i.codigo] = i.qtd; });
  }
  const ass = S.tipoNovo === 'assinatura', pl = PLANOS[S.planoNovo], F = S.form;
  let lista = S.produtos.filter(p => p.ativo !== false || S.carrinho[p.codigo] > 0);
  if (o) o.itens.forEach(i => { if (!lista.some(p => p.codigo === i.codigo)) lista.push({ codigo: i.codigo, nome: i.nome, preco: i.preco }); });
  if (ass) lista = lista.filter(p => p.categoria || S.carrinho[p.codigo] > 0);
  const minimo = c => o ? (o.itens.find(i => i.codigo === c)?.entregue || 0) : 0;
  const linhaProd = p => `<div class="prod" data-busca="${esc(semAcento(p.codigo + ' ' + (p.cod_ass || '') + ' ' + p.nome))}"><div class="nome">${p.categoria && ass ? `<span class="cat cat${p.categoria}">${esc(p.cod_ass || p.categoria)}</span>` : ''}${esc(p.nome)}<small>${esc(p.codigo)} · ${ass ? 'vale ' : ''}${brl(precoDe(p))}${minimo(p.codigo) ? ` · ${minimo(p.codigo)} já entregue` : ''}</small></div>${passo(p.codigo, S.carrinho[p.codigo] || 0)}</div>`;
  const produtos = ass
    ? CATS.filter(c => pl.regra[c] || lista.some(p => p.categoria === c && S.carrinho[p.codigo] > 0)).map(c => `<h2 class="grupo cat-h"><span class="cat cat${c}">${c}</span>Categoria ${c} · escolha ${pl.regra[c] || 0}</h2>` + lista.filter(p => p.categoria === c).sort((a, b) => numAss(a) - numAss(b)).map(linhaProd).join('')).join('')
    : lista.map(linhaProd).join('');
  const opReg = REGIOES.map(r => `<option ${F.regiao === r ? 'selected' : ''}>${r}</option>`).join('');
  tela(o ? `Editar pedido #${o.numero}` : 'Novo pedido', `
    ${o && pago(o) ? '<p class="hist">Este pedido já foi pago. Se mudar os itens, combine a diferença com o cliente.</p>' : ''}
    <h2 class="grupo" style="margin-top:4px">Tipo de venda</h2>
    <div class="abas"><button type="button" class="${ass ? '' : 'on'}" data-act="tipoVenda" data-t="avulso">Avulsa</button><button type="button" class="${ass ? 'on' : ''}" data-act="tipoVenda" data-t="assinatura">Assinatura</button></div>
    ${ass ? `<div class="planos">${Object.entries(PLANOS).map(([k, p]) => `<button type="button" class="plano ${k === S.planoNovo ? 'on' : ''}" data-act="escolherPlano" data-p="${k}"><b>${p.nome}</b><span>${brl(p.preco)}/mês</span><small>${regraTxt(p)} · até ${brl(p.teto)}</small></button>`).join('')}</div>
      ${pl.extra ? `<p class="hist">Bônus do plano ${pl.nome}: ${esc(pl.extra)}.</p>` : ''}
      <label class="campo">Cesta de qual mês<select id="mesRef">${[...new Set([...ciclosOpcoes(), S.mesRefNovo])].sort().map(r => `<option value="${r}" ${r === S.mesRefNovo ? 'selected' : ''}>${nomeMes(r)}</option>`).join('')}</select></label>` : ''}
    <label class="campo">Nome do cliente<input type="text" id="cliente" autocomplete="off" enterkeyhint="done" value="${esc(F.cliente || '')}"></label>
    <label class="campo">Telefone${ass ? '' : ' (se quiser)'}<input type="tel" id="telefone" autocomplete="off" value="${esc(F.telefone || '')}"></label>
    <h2 class="grupo">Endereço de entrega${ass ? '' : ' (se quiser)'}</h2>
    <label class="campo">Rua, número e complemento<input type="text" id="endereco" autocomplete="off" value="${esc(F.endereco || '')}" placeholder="Ex.: Rua das Araucárias, 120, apto 31"></label>
    <label class="campo">Bairro<input type="text" id="bairro" autocomplete="off" value="${esc(F.bairro || '')}" placeholder="Ex.: Vila Galvão"></label>
    <label class="campo">Cidade<input type="text" id="cidade" autocomplete="off" value="${esc(F.cidade || '')}" placeholder="Ex.: Guarulhos"></label>
    <label class="campo">Região da rota (o app escolhe sozinho pelo bairro e cidade)<select id="regiao"><option value="">Escolha a região</option>${opReg}</select></label>
    <h2 class="grupo">${ass ? 'Escolha os produtos do plano' : 'Toque no + para escolher os produtos'}</h2>
    ${ass ? '<div id="statusPlano"></div>' : ''}
    <label class="campo">Buscar produto<input type="search" id="buscaProd" placeholder="${ass ? 'Código do cliente (ex.: B6) ou nome' : 'Nome ou código (ex.: doce, RS05)'}" autocomplete="off" enterkeyhint="search"></label>
    <p class="vazio" id="semProd" hidden>Nenhum produto com esse nome ou código.</p>
    ${produtos}
    <label class="campo">Observações (se quiser)<textarea id="obs">${esc(F.obs || '')}</textarea></label>
    <div class="total"><span>${ass ? 'Plano ' + esc(pl.nome) : 'Total'}</span><span id="totalNovo">${ass ? brl(pl.preco) : brl(totalCarrinho())}</span></div>
    ${o ? `<button class="btn p" data-act="salvarEdicao" data-id="${o.id}">Salvar alterações</button><button class="btn s" data-ir="#/pedido/${o.id}">Voltar sem salvar</button>`
        : '<button class="btn p" data-act="salvarNovo">Salvar pedido</button>'}`, o ? '#/pedido/' + o.id : '#/pedidos');
  if (ass) pintarPlano();
  const b = document.querySelector('#buscaProd');
  b.oninput = () => {
    const q = semAcento(b.value); let vistos = 0;
    const exato = /^[a-d]\d{1,2}$/.test(q); // código da assinatura: B1 não deve trazer B10
    document.querySelectorAll('.prod[data-busca]').forEach(r => { const ok = !q || (exato ? r.dataset.busca.split(' ').includes(q) : r.dataset.busca.includes(q)); r.style.display = ok ? '' : 'none'; if (ok) vistos++; });
    document.querySelector('#semProd').hidden = vistos > 0;
  };
  const reg = () => { const r = regiaoAuto(document.querySelector('#bairro').value, document.querySelector('#cidade').value); if (r) document.querySelector('#regiao').value = r; };
  document.querySelector('#bairro').onchange = reg; document.querySelector('#cidade').onchange = reg;
  document.querySelector('#cliente').onchange = e => { // cliente que já pediu antes: traz o endereço
    const q = semAcento(e.target.value), ant = S.pedidos.find(x => x.endereco && semAcento(x.cliente) === q);
    if (!ant) return;
    [['telefone', ant.telefone], ['endereco', ant.endereco], ['bairro', ant.bairro], ['cidade', ant.cidade], ['regiao', ant.regiao]].forEach(([k, v]) => { const el = document.querySelector('#' + k); if (el && !el.value.trim() && v) el.value = v; });
    if (ant.cidade) document.querySelector('#cidade').value = ant.cidade;
    toast('Endereço do último pedido preenchido');
  };
}
const precoDe = p => Number(S.precoFix?.[p.codigo] ?? p.preco);
const totalCarrinho = () => Object.entries(S.carrinho).reduce((s, [c, q]) => {
  if (!q) return s; const p = S.produtos.find(x => x.codigo === c) || { codigo: c, preco: S.precoFix?.[c] || 0 };
  return s + precoDe(p) * q;
}, 0);

/* ---------- assinantes: ciclo do mês, lembretes, pulos e marcos ---------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesRef = (d, soma) => { const x = new Date(d.getFullYear(), d.getMonth() + soma, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const cicloAtual = () => { const d = new Date(); return mesRef(d, d.getDate() <= 15 ? 1 : 2); }; // escolhe até dia 15, recebe até dia 10 do mês seguinte
const ciclosOpcoes = () => { const d = new Date(); return [0, 1, 2].map(k => mesRef(d, k)); };
const nomeMes = r => { if (!r) return ''; const [a, m] = r.split('-'); return MESES[+m - 1] + (a !== String(new Date().getFullYear()) ? ' de ' + a : ''); };
const cicloAnt = (r, k) => { const [a, m] = r.split('-').map(Number); return mesRef(new Date(a, m - 1, 1), -k); };
const fone = t => { let d = String(t || '').replace(/\D/g, ''); if (d.length === 10 || d.length === 11) d = '55' + d; return d; };
const waLink = (t, txt) => fone(t) ? `https://wa.me/${fone(t)}?text=${encodeURIComponent(txt)}` : '';
const pedidosAss = a => S.pedidos.filter(o => o.assinante_id === a.id && o.status !== 'cancelado');
const pedidoDoCiclo = (a, c) => pedidosAss(a).find(o => o.mes_ref === c);
const mesesAss = a => new Set(pedidosAss(a).map(o => o.mes_ref).filter(Boolean)).size;
function sitAss(a, c) {
  if (a.status !== 'ativa') return 'cancelada';
  if (pedidoDoCiclo(a, c)) return 'escolheu';
  if ((a.pulos || []).includes(c)) return 'pulou';
  return 'falta';
}
const esfriando = (a, c) => a.status === 'ativa' && ((sitAss(a, c) === 'falta' && new Date().getDate() >= 13 && new Date().getDate() <= 15) ||
  ((a.pulos || []).includes(cicloAnt(c, 1)) && (a.pulos || []).includes(cicloAnt(c, 2))));
function marcoPendente(a) {
  const n = mesesAss(a);
  if (n >= 6 && !(a.marcos || []).includes('m6')) return { k: 'm6', n: 6, txt: 'um queijo extra' };
  if (n >= 3 && !(a.marcos || []).includes('m3')) return { k: 'm3', n: 3, txt: 'um mimo da serra' };
  return null;
}
const cestaTxt = a => (a.ultima_cesta || []).map(i => { const p = S.produtos.find(x => x.codigo === i.codigo); return `${i.qtd > 1 ? i.qtd + 'x ' : ''}${p?.cod_ass || i.codigo} ${p?.nome || ''}`.trim(); }).join('\n');
const cestaCods = a => (a.ultima_cesta || []).flatMap(i => Array(i.qtd).fill(S.produtos.find(x => x.codigo === i.codigo)?.cod_ass || i.codigo)).join(', ');
const primeiro = n => String(n || '').trim().split(' ')[0];
function msgLembrete(a, c) {
  const pl = PLANOS[a.plano];
  return `Oi, ${primeiro(a.cliente)}! Aqui é do Raiz da Serra 🌲\n\nJá está aberta a escolha da sua cesta de ${nomeMes(c)} do plano ${pl.nome}.\n\n` +
    ((a.ultima_cesta || []).length ? `Quer repetir a do mês passado?\n${cestaTxt(a)}\n\nÉ só responder *REPETE*. Se quiser trocar, manda os novos códigos (${regraTxt(pl)}).` : `Me manda os códigos que você quer (${regraTxt(pl)}). O cardápio está no nosso catálogo.`) +
    `\n\nA escolha e o pagamento vão até o dia 15, e a entrega é até o dia 10.\n\nPrecisa de uma folga? Responde *PULAR* que esse mês fica sem cesta e sem cobrança, e você não perde a sua vaga 😉`;
}
const msgConfirma = (a, o) => `Prontinho, ${primeiro(a.cliente)}! Sua cesta de ${nomeMes(o.mes_ref)} está anotada 🧡\n\n${o.itens.map(i => `${i.qtd}x ${S.produtos.find(x => x.codigo === i.codigo)?.cod_ass || ''} ${i.nome}`.replace('  ', ' ')).join('\n')}\n\nValor do plano ${PLANOS[a.plano].nome}: ${brl(PLANOS[a.plano].preco)}. A chave Pix vai logo abaixo, sozinha, pra facilitar copiar.`;
const msgPulo = (a, c) => `Combinado, ${primeiro(a.cliente)}! Sua cesta de ${nomeMes(c)} fica de folga, sem cobrança. Sua vaga continua garantida e no mês seguinte eu te chamo de novo 🌲`;
const msgMarco = (a, m) => `Oi, ${primeiro(a.cliente)}! Você está completando ${m.n} meses com a gente na Assinatura da Serra 🧡\n\nPra agradecer, na sua próxima cesta vai ${m.txt} por nossa conta. Obrigado por fazer parte da nossa mesa!`;
const msgOi = a => `Oi, ${primeiro(a.cliente)}, tudo bem por aí? Aqui é do Raiz da Serra 🌲\n\nSentimos sua falta nas últimas cestas. Está tudo certo com os produtos e com o plano? Se for melhor, dá pra trocar de plano ou dar uma pausa, é só me falar.`;

async function salvarAss(a, txt) {
  if (txt) a.historico = [...(a.historico || []), { em: agora(), txt, por: S.eu }];
  try {
    const salvo = await api.salvarAssinante(a);
    const i = S.assinantes.findIndex(x => x.id === salvo.id); if (i >= 0) S.assinantes[i] = salvo; else S.assinantes.push(salvo);
    return salvo;
  } catch (e) { toast('Não consegui salvar o assinante: ' + e.message); return null; }
}
async function sincAssinante(o) { // cria ou atualiza o assinante a partir do pedido de assinatura
  let a = S.assinantes.find(x => x.id === o.assinante_id) ||
    S.assinantes.find(x => x.status === 'ativa' && ((fone(x.telefone) && fone(x.telefone) === fone(o.telefone)) || semAcento(x.cliente) === semAcento(o.cliente)));
  const novo = !a;
  a = novo ? { cliente: o.cliente, telefone: '', plano: o.plano, status: 'ativa', fundador: S.assinantes.filter(x => x.fundador).length < 10, inicio: agora().slice(0, 10),
    ultima_cesta: [], pulos: [], lembretes: {}, marcos: [], historico: [], motivo_saida: '', obs: '' } : clone(a);
  const mudouPlano = !novo && a.plano !== o.plano;
  Object.assign(a, { cliente: o.cliente, plano: o.plano, ultima_cesta: o.itens.map(i => ({ codigo: i.codigo, qtd: i.qtd })) });
  ['telefone', 'endereco', 'bairro', 'cidade', 'regiao'].forEach(k => { if (o[k]) a[k] = o[k]; });
  if (o.mes_ref) a.pulos = (a.pulos || []).filter(c => c !== o.mes_ref);
  return salvarAss(a, novo ? `Entrou no plano ${PLANOS[o.plano].nome}${a.fundador ? ' (fundador)' : ''}` : mudouPlano ? `Mudou para o plano ${PLANOS[o.plano].nome}` : `Cesta de ${nomeMes(o.mes_ref)}`);
}
function cestaDe(a) { // monta os itens da última cesta com os preços de hoje
  const pl = PLANOS[a.plano], itens = [], n = { A: 0, B: 0, C: 0, D: 0 };
  for (const i of a.ultima_cesta || []) {
    const p = S.produtos.find(x => x.codigo === i.codigo);
    if (!p || p.ativo === false || !p.categoria) return { erro: `${p?.nome || i.codigo} não está mais na assinatura` };
    n[p.categoria] += i.qtd; itens.push({ codigo: p.codigo, nome: p.nome, preco: Number(p.preco), qtd: i.qtd, entregue: 0 });
  }
  if (!itens.length) return { erro: 'Esse assinante ainda não tem cesta anterior' };
  if (CATS.some(c => (pl.regra[c] || 0) !== n[c])) return { erro: `A última cesta não fecha com o plano ${pl.nome} (${regraTxt(pl)})` };
  if (itens.reduce((s, i) => s + i.preco * i.qtd, 0) > pl.teto + 0.001) return { erro: `Com os preços de hoje a cesta passa de ${brl(pl.teto)}` };
  return { itens };
}

function telaAssinantes() {
  const c = cicloAtual(), ativos = S.assinantes.filter(a => a.status === 'ativa');
  const grupos = { falta: [], escolheu: [], pulou: [], todos: S.assinantes.slice() };
  ativos.forEach(a => grupos[sitAss(a, c)].push(a));
  const receita = ativos.reduce((s, a) => s + PLANOS[a.plano].preco, 0);
  const aba = S.abaAss, lista = grupos[aba].sort((x, y) => semAcento(x.cliente).localeCompare(semAcento(y.cliente)));
  const nomeAba = { falta: 'Falta escolher', escolheu: 'Já escolheram', pulou: 'Pularam', todos: 'Todos' };
  const card = a => {
    const st = sitAss(a, c), pl = PLANOS[a.plano], m = marcoPendente(a), env = a.lembretes?.[c];
    const btns = [];
    if (st === 'falta') {
      const w = waLink(a.telefone, msgLembrete(a, c));
      btns.push(w ? `<a class="btn p" href="${w}" target="_blank" rel="noopener" data-act="lembrete" data-id="${a.id}">${env ? 'Mandar o lembrete de novo' : 'Mandar lembrete pelo WhatsApp'}</a>` : '<p class="hist">Sem telefone. Coloque no cadastro para mandar o lembrete.</p>');
      if ((a.ultima_cesta || []).length) btns.push(`<button class="btn s" data-act="repetirCesta" data-id="${a.id}">Respondeu REPETE: repetir a cesta</button>`);
      btns.push(`<button class="btn s" data-ir="#/novo/ass/${a.id}">Montar cesta nova</button>`, `<button class="btn s" data-act="pularMes" data-id="${a.id}">Respondeu PULAR: pular ${nomeMes(c)}</button>`);
    } else if (st === 'escolheu') btns.push(`<button class="btn s" data-ir="#/pedido/${pedidoDoCiclo(a, c).id}">Ver o pedido de ${nomeMes(c)}</button>`);
    else if (st === 'pulou') btns.push(`<button class="btn s" data-act="desfazerPulo" data-id="${a.id}">Desfazer o pulo de ${nomeMes(c)}</button>`);
    if (m && a.status === 'ativa') { const w = waLink(a.telefone, msgMarco(a, m)); btns.push(`<p class="hist alerta">🎁 Completou ${m.n} meses: vai ${m.txt} na próxima cesta.</p>${w ? `<a class="btn s" href="${w}" target="_blank" rel="noopener">Avisar o cliente</a>` : ''}<button class="btn s" data-act="marcoFeito" data-id="${a.id}" data-k="${m.k}">Já separei ${m.txt}</button>`); }
    if (esfriando(a, c)) { const w = waLink(a.telefone, msgOi(a)); btns.push(`<p class="hist alerta">⚠️ Esfriando: ${st === 'falta' ? 'ainda não escolheu e o prazo acaba dia 15' : 'pulou os dois últimos meses'}. Vale mandar um oi.</p>${w ? `<a class="btn s" href="${w}" target="_blank" rel="noopener">Mandar um oi</a>` : ''}`); }
    return `<div class="card"><div role="link" tabindex="0" data-ir="#/assinante/${a.id}">
      <div class="linha1"><span>${esc(a.cliente)}</span><span>${brl(pl.preco)}</span></div>
      <div class="itens">Plano ${esc(pl.nome)} · ${mesesAss(a)} ${mesesAss(a) === 1 ? 'mês' : 'meses'}${a.bairro ? ' · ' + esc(a.bairro) : ''}${(a.ultima_cesta || []).length ? `<br>Última cesta: ${esc(cestaCods(a))}` : ''}${env ? `<br>Lembrete enviado em ${dataCurta(env)}` : ''}</div>
      ${a.fundador ? '<span class="pill ass">Fundador · preço garantido 2027</span>' : ''}${a.status !== 'ativa' ? '<span class="pill">Cancelada</span>' : st === 'escolheu' ? '<span class="pill ok">Escolheu</span>' : st === 'pulou' ? '<span class="pill">Pulou o mês</span>' : '<span class="pill al">Falta escolher</span>'}</div>
      ${btns.join('')}</div>`;
  };
  tela('Assinantes', `
    <p class="hist">Cesta de <b>${nomeMes(c)}</b>: escolha e pagamento até o dia 15, entrega até o dia 10. Todo dia 12, mande o lembrete para quem falta escolher.</p>
    <div class="kpis"><div class="kpi"><b>${ativos.length}</b><small>assinaturas ativas</small></div><div class="kpi"><b>${brl(receita)}</b><small>receita garantida por mês</small></div>
      <div class="kpi"><b>${grupos.escolheu.length}</b><small>já escolheram</small></div><div class="kpi ${grupos.falta.length ? 'al' : ''}"><b>${grupos.falta.length}</b><small>falta escolher</small></div></div>
    <div class="regs">${Object.keys(nomeAba).map(k => `<button class="${k === aba ? 'on' : ''}" data-act="abaAss" data-a="${k}">${nomeAba[k]} <small>${grupos[k].length}</small></button>`).join('')}</div>
    ${lista.length ? lista.map(card).join('') : `<p class="vazio">${aba === 'falta' ? 'Todo mundo já escolheu a cesta deste mês 🎉' : 'Ninguém aqui.'}</p>`}
    <p class="hist">Assinante novo entra sozinho quando você salva um pedido do tipo Assinatura. Os 10 primeiros viram fundadores.</p>`, '#/');
}
function telaAssinante(id) {
  const a = S.assinantes.find(x => x.id === id); if (!a) return telaAssinantes();
  const pl = PLANOS[a.plano], peds = pedidosAss(a).sort((x, y) => (y.mes_ref || '').localeCompare(x.mes_ref || ''));
  tela(a.cliente, `
    ${a.fundador ? '<span class="pill ass">Fundador · preço garantido em 2027</span>' : ''}<span class="pill ${a.status === 'ativa' ? 'ok' : ''}">${a.status === 'ativa' ? 'Ativa' : 'Cancelada'}</span>
    <p class="hist">Desde ${String(a.inicio || '').split('-').reverse().join('/')} · ${mesesAss(a)} ${mesesAss(a) === 1 ? 'mês' : 'meses'} com a gente${a.motivo_saida ? ' · Motivo da saída: ' + esc(a.motivo_saida) : ''}</p>
    <h2 class="grupo">Plano</h2>
    <div class="planos">${Object.entries(PLANOS).map(([k, p]) => `<button type="button" class="plano ${k === a.plano ? 'on' : ''}" data-act="mudarPlanoAss" data-id="${a.id}" data-p="${k}"><b>${p.nome}</b><span>${brl(p.preco)}/mês</span><small>${regraTxt(p)} · até ${brl(p.teto)}</small></button>`).join('')}</div>
    <p class="hist">Consumiu mais? Suba de plano. Sobrou? Desça para um mais simples. Vale a partir da próxima cesta.</p>
    <h2 class="grupo">Cadastro</h2>
    <label class="campo">Telefone<input type="tel" id="aTel" value="${esc(a.telefone || '')}"></label>
    <label class="campo">Rua, número e complemento<input type="text" id="aEnd" value="${esc(a.endereco || '')}"></label>
    <label class="campo">Bairro<input type="text" id="aBairro" value="${esc(a.bairro || '')}"></label>
    <label class="campo">Cidade<input type="text" id="aCidade" value="${esc(a.cidade || '')}"></label>
    <label class="campo">Região da rota<select id="aReg"><option value="">Escolha a região</option>${REGIOES.map(r => `<option ${a.regiao === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    <label class="campo">Observações<textarea id="aObs">${esc(a.obs || '')}</textarea></label>
    <label class="campo"><input type="checkbox" id="aFund" ${a.fundador ? 'checked' : ''}> Assinante fundador (preço garantido em 2027)</label>
    <button class="btn p" data-act="salvarAssCad" data-id="${a.id}">Salvar cadastro</button>
    <h2 class="grupo">Última cesta</h2>
    <p>${(a.ultima_cesta || []).length ? esc(cestaTxt(a)).replace(/\n/g, '<br>') : 'Ainda não tem.'}</p>
    <h2 class="grupo">Cestas</h2>
    ${peds.length ? peds.map(o => `<button class="btn s" data-ir="#/pedido/${o.id}">${nomeMes(o.mes_ref) || 'sem mês'} · #${o.numero} · ${NOME_ETAPA[o.status]}</button>`).join('') : '<p class="hist">Nenhuma cesta ainda.</p>'}
    ${(a.pulos || []).length ? `<p class="hist">Meses pulados: ${a.pulos.map(nomeMes).join(', ')}</p>` : ''}
    <h2 class="grupo">Histórico</h2>
    ${(a.historico || []).slice().reverse().map(h => `<p class="hist">${dataCurta(h.em)} · ${esc(h.txt)}${h.por ? ' · ' + esc(h.por) : ''}</p>`).join('')}
    ${a.status === 'ativa' ? `<button class="btn perigo" data-act="cancelarAss" data-id="${a.id}">Cancelar assinatura</button>` : `<button class="btn s" data-act="reativarAss" data-id="${a.id}">Reativar assinatura</button>`}`, '#/assinantes');
}

/* ---------- rotas de entrega por região ---------- */
const mapaUrl = o => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([o.endereco, o.bairro, o.cidade].filter(Boolean).join(', '));
const paraRota = () => S.pedidos.filter(o => !['cancelado', 'finalizado'].includes(o.status) && falta(o) > 0);
function textoRota(r) {
  const l = paraRota().filter(o => (o.regiao || 'Sem região') === r).sort((a, b) => semAcento(a.bairro).localeCompare(semAcento(b.bairro)));
  return `*ROTA ${r.toUpperCase()}* (${l.length} ${l.length === 1 ? 'entrega' : 'entregas'})\n\n` + l.map((o, n) =>
    `${n + 1}. ${o.cliente}${o.telefone ? ' · ' + o.telefone : ''}\n${o.endereco || 'sem endereço'}${o.bairro ? ', ' + o.bairro : ''}${o.cidade ? ', ' + o.cidade : ''}\n` +
    o.itens.filter(i => i.qtd > (i.entregue || 0)).map(i => `  ${i.qtd - (i.entregue || 0)}x ${i.nome}`).join('\n') + (pago(o) ? '' : '\n  ⚠️ falta pagamento')).join('\n\n');
}
function telaRotas() {
  const l = paraRota(), grupos = {};
  l.forEach(o => { const r = o.regiao || 'Sem região'; (grupos[r] = grupos[r] || []).push(o); });
  const ordem = [...REGIOES, 'Sem região'].filter(r => grupos[r]);
  if (!S.rotaReg || !grupos[S.rotaReg]) S.rotaReg = ordem[0];
  const sel = (grupos[S.rotaReg] || []).sort((a, b) => semAcento(a.bairro).localeCompare(semAcento(b.bairro)));
  const comEnd = sel.filter(o => o.endereco);
  const dir = comEnd.length ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent([comEnd.at(-1).endereco, comEnd.at(-1).bairro, comEnd.at(-1).cidade].filter(Boolean).join(', ')) +
    (comEnd.length > 1 ? '&waypoints=' + comEnd.slice(0, -1).slice(0, 9).map(o => encodeURIComponent([o.endereco, o.bairro, o.cidade].filter(Boolean).join(', '))).join('%7C') : '') : '';
  tela('Rotas de entrega', ordem.length ? `
    <p class="hist">Pedidos que ainda têm algo para entregar, separados pela região. Escolha a região do dia.</p>
    <div class="regs">${ordem.map(r => `<button class="${r === S.rotaReg ? 'on' : ''}" data-act="rotaReg" data-r="${esc(r)}">${esc(r)} <small>${grupos[r].length}</small></button>`).join('')}</div>
    <div class="kpis"><div class="kpi"><b>${sel.length}</b><small>${sel.length === 1 ? 'entrega' : 'entregas'} em ${esc(S.rotaReg)}</small></div><div class="kpi"><b>${sel.filter(ehAss).length}</b><small>de assinatura</small></div></div>
    <button class="btn p" data-act="copRota" data-r="${esc(S.rotaReg)}">Copiar a rota para o WhatsApp</button>
    ${dir ? `<a class="btn s" href="${dir}" target="_blank" rel="noopener">Abrir a rota no Google Maps${comEnd.length > 10 ? ' (10 primeiras paradas)' : ''}</a>` : ''}
    ${sel.map(o => `<div class="card"><div role="link" tabindex="0" data-ir="#/pedido/${o.id}">
      <div class="linha1"><span>#${o.numero} ${esc(o.cliente)}</span><span>${esc(o.bairro || '')}</span></div>
      <div class="itens">${o.endereco ? esc(o.endereco) + (o.cidade ? ', ' + esc(o.cidade) : '') : '<b>Sem endereço</b>'}<br>${o.itens.filter(i => i.qtd > (i.entregue || 0)).map(i => `${i.qtd - (i.entregue || 0)}x ${esc(i.nome)}`).join('<br>')}</div>${pills(o)}</div>
      ${o.endereco ? `<a class="btn s" href="${mapaUrl(o)}" target="_blank" rel="noopener">Abrir no mapa</a>` : `<button class="btn s" data-ir="#/editar/${o.id}">Colocar endereço</button>`}${botaoPasso(o)}</div>`).join('')}`
    : '<p class="vazio">Nenhuma entrega pendente agora.</p>', '#/pedidos');
}

function telaSeparar() {
  const l = separar();
  const texto = '*LISTA PARA SEPARAR*\n\n' + l.map(r => `${r.nome}: ${r.pagos + r.aguardando}` + (r.aguardando ? ` (${r.aguardando} aguardando pagamento)` : '')).join('\n');
  tela('Lista para separar', l.length ? `
    <p>Soma do que ainda falta entregar em todos os pedidos abertos.</p>
    <table><tr><th>Produto</th><th class="n">Total</th><th class="n">Pagos</th><th class="n">Aguard.</th></tr>
    ${l.map(r => `<tr><td>${esc(r.nome)}</td><td class="n">${r.pagos + r.aguardando}</td><td class="n">${r.pagos}</td><td class="n">${r.aguardando}</td></tr>`).join('')}</table>
    <button class="btn p" id="copSeparar">Copiar a lista</button>` : '<p class="vazio">Não há nada para separar agora.</p>', '#/pedidos');
  const b = document.querySelector('#copSeparar'); if (b) b.onclick = () => copiar(texto, 'Lista copiada');
}

/* ---------- fotos e vídeos ---------- */
const dur = s => s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '';
function cardMidia(m) {
  const corpo = !m.url ? '<img alt="">' : m.tipo === 'video'
    ? `<video src="${esc(m.url)}#t=0.5" preload="metadata" muted playsinline></video>` : `<img src="${esc(m.url)}" alt="" loading="lazy">`;
  return `<button class="midia" data-act="abrirMidia" data-id="${esc(m.id)}">${corpo}
    ${m.tipo === 'video' ? `<span class="tag">Vídeo ${dur(m.duracao)}</span>` : ''}${m.favorito ? '<span class="fav">Favorita</span>' : ''}
    <div class="leg">${esc(m.nome)}</div></button>`;
}
function filtrar(pasta) {
  const q = slug(S.busca);
  return S.midias.filter(m => (!pasta || m.pasta === pasta) && (!S.soFav || m.favorito) && (!q || slug(m.nome).includes(q)));
}
async function pintarGrade(pasta) {
  const g = document.querySelector('#grade'); if (!g) return;
  const filtrando = S.busca.trim() || S.soFav;
  const pastas = document.querySelector('#pastas'); if (pastas) pastas.hidden = !!filtrando;
  const sem = document.querySelector('#semMidia');
  if (!pasta && !filtrando) { g.innerHTML = ''; sem.hidden = true; return; } // na tela das pastas, a grade só aparece na busca
  const l = filtrar(pasta);
  try { await api.urls(l); } catch (e) { toast('Não consegui carregar as imagens.'); }
  if (!document.body.contains(g)) return;
  g.innerHTML = l.map(cardMidia).join('');
  sem.hidden = l.length > 0;
}
function telaFotos(pasta) {
  const busca = `<label class="campo">Buscar pelo nome<input type="search" id="busca" value="${esc(S.busca)}" autocomplete="off"></label>
    <button class="btn s" data-act="soFav">${S.soFav ? 'Mostrando só as favoritas (toque para ver todas)' : 'Ver só as favoritas'}</button>`;
  if (!pasta) {
    tela('Fotos e vídeos', `${busca}
      <div id="pastas"><h2 class="grupo">Pastas</h2>${PASTAS.map(p => `<button class="btn s" style="justify-content:space-between" data-ir="#/fotos/${encodeURIComponent(p)}"><span>${esc(p)}</span><span>${S.midias.filter(m => m.pasta === p).length}</span></button>`).join('')}</div>
      <div class="grade" id="grade"></div><p class="vazio" id="semMidia" hidden>Nada encontrado.</p>`, '#/');
  } else {
    tela(pasta, `<label class="btn v">Enviar fotos ou vídeos<input type="file" id="arquivos" accept="image/*,video/*" multiple hidden></label>
      <p class="hist" id="progresso"></p>${busca}
      <div class="grade" id="grade"></div><p class="vazio" id="semMidia" hidden>Nenhuma foto ou vídeo aqui ainda.</p>`, '#/fotos');
    document.querySelector('#arquivos').onchange = e => enviar([...e.target.files], pasta);
  }
  pintarGrade(pasta);
  document.querySelector('#busca').oninput = e => { S.busca = e.target.value; pintarGrade(pasta); };
}

function duracaoVideo(file) {
  return new Promise(res => {
    const v = document.createElement('video'); v.preload = 'metadata';
    const fim = d => { URL.revokeObjectURL(v.src); res(d); };
    v.onloadedmetadata = () => fim(isFinite(v.duration) ? Math.round(v.duration) : null);
    v.onerror = () => fim(null); setTimeout(() => fim(null), 8000);
    v.src = URL.createObjectURL(file);
  });
}
async function enviar(files, pasta) {
  const prog = document.querySelector('#progresso'); let ok = 0; const erros = [];
  for (const [n, f] of files.entries()) {
    if (prog) prog.textContent = `Enviando ${n + 1} de ${files.length}...`;
    const tipo = f.type.startsWith('video') ? 'video' : 'foto';
    if (f.size > LIMITE_MB * 1048576) { erros.push(`${f.name} (maior que ${LIMITE_MB} MB)`); continue; }
    try { await api.enviarMidia(f, pasta, tipo, tipo === 'video' ? await duracaoVideo(f) : null); ok++; }
    catch (e) { erros.push(`${f.name} (${e.message})`); }
  }
  if (prog) prog.textContent = erros.length ? 'Não foi: ' + erros.join('; ') : '';
  toast(`${ok} arquivo(s) guardado(s)` + (erros.length ? `, ${erros.length} com erro` : ''));
  pintarGrade(pasta);
}
function abrirMidia(m) {
  dlg.onclick = null; dlg.oncancel = null;
  dlg.innerHTML = `${m.tipo === 'video' ? `<video class="ver" src="${esc(m.url)}" controls playsinline></video>` : `<img class="ver" src="${esc(m.url)}" alt="">`}
    <label class="campo">Nome<input type="text" id="nomeMidia" value="${esc(m.nome)}"></label>
    <button class="btn s" data-m="nome">Salvar nome</button>
    <button class="btn s" data-m="fav">${m.favorito ? 'Tirar das favoritas' : 'Marcar como favorita'}</button>
    <a class="btn s" href="${esc(m.url)}" download="${esc(m.nome)}" target="_blank" rel="noopener">Baixar para o celular</a>
    <button class="btn perigo" data-m="apagar">Apagar</button>
    <button class="btn p" data-m="fechar">Fechar</button>`;
  dlg.onclick = async e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const pasta = decodeURIComponent((location.hash.match(/^#\/fotos\/(.+)/) || [])[1] || '') || null;
    try {
      if (b.dataset.m === 'nome') { await api.atualizarMidia(m, { nome: document.querySelector('#nomeMidia').value.trim() || m.nome }); toast('Nome salvo'); }
      if (b.dataset.m === 'fav') { await api.atualizarMidia(m, { favorito: !m.favorito }); toast(m.favorito ? 'Marcada como favorita' : 'Tirada das favoritas'); }
      if (b.dataset.m === 'apagar') {
        dlg.close();
        if (!await confirmar('Apagar este arquivo?', `"${m.nome}" será apagado de vez e não dá para recuperar.`, 'Sim, apagar', true)) return abrirMidia(m);
        await api.apagarMidia(m); toast('Apagado');
      }
    } catch (err) { toast('Não consegui: ' + err.message); }
    if (dlg.open) dlg.close();
    pintarGrade(pasta);
  };
  dlg.showModal();
}

/* ---------- ajustes e entrada ---------- */
function telaAjustes() {
  tela('Ajustes', `
    <label class="campo">Chave Pix (vai sozinha na mensagem para o cliente copiar)<input type="text" id="pix" value="${esc(S.pix)}" autocomplete="off"></label>
    <button class="btn p" data-act="salvarPix">Salvar chave Pix</button>
    <h2 class="grupo">Regras do controle</h2>
    <label class="campo">Dias sem vender para avisar que o produto está parado<input type="text" inputmode="numeric" id="cfgDias" value="${S.cfg.dias}"></label>
    <label class="campo">Lucro mínimo sobre o custo nas ofertas (%)<input type="text" inputmode="numeric" id="cfgMargem" value="${S.cfg.margem}"></label>
    <label class="campo">Desconto máximo nas ofertas (%)<input type="text" inputmode="numeric" id="cfgDesc" value="${S.cfg.desc}"></label>
    <button class="btn p" data-act="salvarCfg">Salvar regras</button>
    <button class="btn s" data-act="atualizar">Atualizar os dados agora</button>
    <button class="btn s" data-act="sair">${DEMO ? 'Apagar os dados de demonstração' : 'Sair da conta'}</button>
    <p class="hist" style="margin-top:20px">Raiz da Serra, versão 1.1${DEMO ? ' (demonstração)' : ''}</p>`, '#/');
}
function telaLogin(msg) {
  tela('Raiz da Serra', `<img class="logo" src="icons/logo.png" alt="Raiz da Serra">
    <p class="lema">Entre uma vez e o app lembra de você</p>
    ${msg ? `<div class="aviso">${esc(msg)}</div>` : ''}
    <form id="login"><label class="campo">E-mail<input type="email" id="email" autocomplete="username" required></label>
    <label class="campo">Senha<input type="password" id="senha" autocomplete="current-password" required></label>
    <button class="btn p">Entrar</button></form>
    <button class="btn s" id="esqueci" type="button">Primeiro acesso ou esqueci a senha</button>`);
  document.querySelector('#esqueci').onclick = async () => {
    const email = document.querySelector('#email').value.trim();
    if (!email) return telaLogin('Digite seu e-mail e toque de novo em "Primeiro acesso ou esqueci a senha".');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    telaLogin(error ? 'Não consegui enviar o e-mail agora. Tente daqui a pouco.' : 'Pronto! Enviei um e-mail para ' + email + '. Abra e toque no link para criar sua senha.');
  };
  document.querySelector('#login').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.signInWithPassword({ email: document.querySelector('#email').value.trim(), password: document.querySelector('#senha').value });
    if (error) return telaLogin('E-mail ou senha não conferem. Tente de novo.');
    iniciar();
  };
}

function telaNovaSenha(msg) {
  tela('Crie sua senha', `<img class="logo" src="icons/logo.png" alt="Raiz da Serra">
    <p class="lema">Escolha uma senha para entrar no app. Use pelo menos 8 letras ou números.</p>
    ${msg ? `<div class="aviso">${esc(msg)}</div>` : ''}
    <form id="nova"><label class="campo">Nova senha<input type="password" id="n1" autocomplete="new-password" minlength="8" required></label>
    <label class="campo">Repita a senha<input type="password" id="n2" autocomplete="new-password" minlength="8" required></label>
    <button class="btn p">Salvar senha</button></form>`);
  document.querySelector('#nova').onsubmit = async e => {
    e.preventDefault();
    const a = document.querySelector('#n1').value, b = document.querySelector('#n2').value;
    if (a !== b) return telaNovaSenha('As duas senhas não são iguais. Digite de novo.');
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return telaNovaSenha('Não consegui salvar: ' + error.message);
    sessionStorage.setItem('senha-ok', '1'); history.replaceState(null, '', location.pathname); iniciar();
  };
}


/* ---------- controle da loja: produtos, margem, vendas ---------- */
const DIA = 864e5;
const num = v => { const t = String(v ?? '').trim().replace(/[^\d,.-]/g, ''); if (!t) return null; const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return isNaN(n) ? null : n; };
const dec = v => v == null ? '' : String(v).replace('.', ',');
const ativos = () => S.produtos.filter(p => p.ativo !== false);
const margemDe = p => (p.preco > 0 && p.custo != null) ? (p.preco - p.custo) / p.preco : null;
const pct = m => m == null ? 'sem custo' : Math.round(m * 100) + '%';
const vendidos = () => S.pedidos.filter(pago);
const dataVenda = o => o.vendido_em || o.criado_em;
function ultimaVenda(codigo) {
  let u = null;
  vendidos().forEach(o => { if (o.itens.some(i => i.codigo === codigo)) { const d = dataVenda(o); if (!u || d > u) u = d; } });
  return u;
}
function resumoVendas(dias) {
  const desde = Date.now() - dias * DIA, por = {}; let fat = 0, n = 0, lucro = 0, lucroCompleto = true;
  let fatAss = 0, nAss = 0;
  vendidos().forEach(o => {
    if (Date.parse(dataVenda(o)) < desde) return; n++;
    // na assinatura o cliente paga o plano: cada item entra pela parte dele no valor do plano
    const f = ehAss(o) && o.valor_produtos > 0 ? o.total / o.valor_produtos : 1;
    if (ehAss(o)) { fatAss += o.total; nAss++; }
    o.itens.forEach(i => {
      const pr = i.preco * f, sub = i.qtd * pr; fat += sub;
      const p = S.produtos.find(x => x.codigo === i.codigo);
      if (p && p.custo != null) lucro += (pr - p.custo) * i.qtd; else lucroCompleto = false;
      const r = por[i.codigo] || (por[i.codigo] = { codigo: i.codigo, nome: i.nome, qtd: 0, fat: 0 }); r.qtd += i.qtd; r.fat += sub;
    });
  });
  return { fat, n, ticket: n ? fat / n : 0, lucro, lucroCompleto, por, fatAss, nAss };
}
function oferta(p) {
  if (!(p.preco > 0)) return null;
  const mm = (S.cfg.margem || 0) / 100;
  let alvo = p.preco * (1 - (S.cfg.desc || 0) / 100);
  if (p.custo != null) alvo = Math.max(alvo, p.custo * (1 + mm));
  alvo = Math.round(alvo * 10) / 10; // preço redondo, de 10 em 10 centavos
  if (alvo >= p.preco) return { preco: null };
  return { preco: alvo, margem: p.custo != null ? (alvo - p.custo) / alvo : null };
}
function parados() {
  const lim = S.cfg.dias || 14, out = [];
  ativos().forEach(p => {
    if (!(p.estoque > 0)) return;
    const u = ultimaVenda(p.codigo), ref = u || p.criado_em || p.atualizado_em; if (!ref) return;
    const dias = Math.floor((Date.now() - Date.parse(ref)) / DIA);
    if (dias >= lim) out.push({ p, dias, nunca: !u, oferta: oferta(p) });
  });
  return out.sort((a, b) => b.dias - a.dias);
}
function situacao(p) {
  if (p.ativo === false) return '<span class="pill">Fora do catálogo</span>';
  if (p.estoque == null) return '<span class="pill">Estoque não contado</span>';
  if (p.estoque <= 0) return '<span class="pill al">Esgotado</span>';
  if (p.estoque <= (p.minimo ?? 0)) return '<span class="pill al">Repor</span>';
  return '<span class="pill ok">Em estoque</span>';
}

function telaControle(aba) {
  const rs = resumoVendas(30), baixo = ativos().filter(p => p.estoque != null && p.estoque <= (p.minimo ?? 0)).length, par = parados().length;
  const abas = [['produtos', 'Produtos'], ['vendas', 'Vendas'], ['parados', 'Parados' + (par ? ` (${par})` : '')]];
  const topo = `<div class="kpis">
    <div class="kpi"><b>${brl(rs.fat)}</b><small>vendido em 30 dias (${rs.n} ${rs.n === 1 ? 'pedido' : 'pedidos'})</small></div>
    <div class="kpi ${baixo ? 'al' : ''}"><b>${baixo}</b><small>${baixo === 1 ? 'produto para repor' : 'produtos para repor'}</small></div></div>
    <div class="abas">${abas.map(([k, t]) => `<button class="${k === aba ? 'on' : ''}" data-ir="#/controle${k === 'produtos' ? '' : '/' + k}">${t}</button>`).join('')}</div>`;
  const corpo = aba === 'vendas' ? vistaVendas() : aba === 'parados' ? vistaParados() : vistaProdutos();
  tela('Controle', topo + corpo, '#/');
}

function vistaProdutos() {
  const lista = [...S.produtos].sort((a, b) => (a.ativo === false) - (b.ativo === false) || a.codigo.localeCompare(b.codigo, 'pt', { numeric: true }));
  return `<button class="btn v" data-act="novoProd">+ Novo produto</button>
    <p class="hist">Toque em um produto para mudar preço, custo e estoque. O estoque baixa sozinho quando você marca "Já pagou" e volta se o pedido for cancelado.</p>
    ${lista.map(p => `<div class="card ${p.ativo === false ? 'apagado' : ''}" role="link" tabindex="0" data-act="editarProd" data-c="${esc(p.codigo)}">
      <div class="linha1"><span>${p.categoria ? `<span class="cat cat${p.categoria}">${esc(p.cod_ass || p.categoria)}</span>` : ''}${esc(p.nome)}</span><span>${brl(p.preco)}</span></div>
      <div class="itens">${p.custo != null ? `Custo ${brl(p.custo)} · Margem ${pct(margemDe(p))}` : 'Custo e margem não informados'}<br>Estoque ${p.estoque != null ? p.estoque : 'não contado'}${p.minimo ? ` (mínimo ${p.minimo})` : ''}</div>${situacao(p)}</div>`).join('')}`;
}

/* ---------- calendário de vendas ---------- */
const diaChave = iso => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const nomeDia = k => { const [a, m, d] = k.split('-').map(Number); const x = new Date(a, m - 1, d); return `${SEMANA[x.getDay()]}, ${d} de ${MESES[m - 1]}`; };
function vendasPorDia() {
  const por = {};
  vendidos().forEach(o => { const k = diaChave(dataVenda(o)); const r = por[k] || (por[k] = { k, fat: 0, pedidos: [] }); r.fat += o.total; r.pedidos.push(o); });
  return por;
}
function vistaCalendario() {
  const hoje = new Date(), por = vendasPorDia();
  if (!S.calMes) S.calMes = [hoje.getFullYear(), hoje.getMonth()];
  const [ano, mes] = S.calMes, pre = `${ano}-${String(mes + 1).padStart(2, '0')}-`;
  const doMes = Object.values(por).filter(r => r.k.startsWith(pre));
  const max = Math.max(1, ...doMes.map(r => r.fat)), totMes = doMes.reduce((s, r) => s + r.fat, 0);
  const nPed = doMes.reduce((s, r) => s + r.pedidos.length, 0);
  const inicio = new Date(ano, mes, 1).getDay(), ndias = new Date(ano, mes + 1, 0).getDate(), hk = diaChave(hoje.toISOString());
  let cel = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span class="cab">${x}</span>`).join('') + '<span></span>'.repeat(inicio);
  for (let d = 1; d <= ndias; d++) {
    const k = pre + String(d).padStart(2, '0'), r = por[k], a = r ? 0.18 + 0.82 * r.fat / max : 0;
    cel += `<button class="dia${r ? ' tem' : ''}${a > 0.55 ? ' forte' : ''}${k === S.calDia ? ' sel' : ''}${k === hk ? ' hoje' : ''}" style="${r ? `background:rgba(76,91,62,${a.toFixed(2)})` : ''}" data-act="calDia" data-k="${k}"><b>${d}</b>${r ? `<small>${Math.round(r.fat)}</small>` : ''}</button>`;
  }
  const rank = [...doMes].sort((a, b) => b.fat - a.fat).slice(0, 10), rmax = rank[0]?.fat || 1;
  const sel = S.calDia && por[S.calDia];
  let det = '';
  if (S.calDia) {
    const itens = {};
    (sel ? sel.pedidos : []).forEach(o => o.itens.forEach(i => { const x = itens[i.codigo] || (itens[i.codigo] = { nome: i.nome, qtd: 0 }); x.qtd += i.qtd; }));
    det = `<h2 class="grupo" id="diaDet">${nomeDia(S.calDia)}</h2>` + (sel
      ? `<div class="kpis"><div class="kpi"><b>${brl(sel.fat)}</b><small>vendido no dia</small></div><div class="kpi"><b>${sel.pedidos.length}</b><small>${sel.pedidos.length === 1 ? 'pedido pago' : 'pedidos pagos'}</small></div></div>
        <p class="hist">${Object.values(itens).sort((a, b) => b.qtd - a.qtd).map(x => `${x.qtd}x ${esc(x.nome)}`).join(', ')}</p>
        ${sel.pedidos.sort((a, b) => b.numero - a.numero).map(cardPedido).join('')}`
      : '<p class="vazio">Nenhuma venda paga nesse dia.</p>');
  }
  return `<div class="calnav"><button class="btn s" data-act="calMes" data-d="-1" aria-label="Mês anterior">‹</button><b>${MESES[mes]} de ${ano}</b><button class="btn s" data-act="calMes" data-d="1" aria-label="Próximo mês">›</button></div>
    <div class="kpis"><div class="kpi"><b>${brl(totMes)}</b><small>vendido no mês</small></div><div class="kpi"><b>${nPed}</b><small>${nPed === 1 ? 'pedido pago' : 'pedidos pagos'}</small></div></div>
    <div class="cal">${cel}</div>
    <p class="hist">Quanto mais escuro o dia, mais vendeu. O número embaixo é o total do dia em reais. Toque em um dia para ver os pedidos.</p>
    ${det}
    <h2 class="grupo">Dias que mais venderam no mês</h2>
    ${rank.length ? rank.map((r, n) => `<div class="rank" role="link" tabindex="0" data-act="calDia" data-k="${r.k}"><div class="linha1"><span>${n + 1}º · ${nomeDia(r.k)}</span><span>${brl(r.fat)}</span></div>
      <div class="barra"><i style="width:${Math.max(4, r.fat / rmax * 100)}%"></i></div><div class="hist">${r.pedidos.length} ${r.pedidos.length === 1 ? 'pedido' : 'pedidos'}</div></div>`).join('') : '<p class="vazio">Nenhuma venda paga nesse mês.</p>'}`;
}

function vistaVendas() {
  const abasP = `<div class="abas pequeno">${[7, 30, 90].map(d => `<button class="${d === S.periodo ? 'on' : ''}" data-act="periodo" data-d="${d}">${d} dias</button>`).join('')}<button class="${S.periodo === 'cal' ? 'on' : ''}" data-act="periodo" data-d="cal">Calendário</button></div>`;
  if (S.periodo === 'cal') return abasP + vistaCalendario();
  const r = resumoVendas(S.periodo), rank = Object.values(r.por).sort((a, b) => b.qtd - a.qtd || b.fat - a.fat), max = rank[0]?.qtd || 1;
  const sem = ativos().filter(p => !r.por[p.codigo]);
  return `${abasP}
    <div class="kpis">
      <div class="kpi"><b>${brl(r.fat)}</b><small>faturamento</small></div>
      <div class="kpi"><b>${r.n}</b><small>${r.n === 1 ? 'pedido pago' : 'pedidos pagos'}</small></div>
      <div class="kpi"><b>${r.n ? brl(r.ticket) : '-'}</b><small>ticket médio</small></div>
      <div class="kpi"><b>${r.n && (r.lucroCompleto || r.lucro) ? brl(r.lucro) : '-'}</b><small>${r.lucroCompleto ? 'lucro estimado' : 'lucro (falta custo de alguns)'}</small></div>
      <div class="kpi"><b>${brl(r.fat - r.fatAss)}</b><small>venda avulsa (${r.n - r.nAss})</small></div>
      <div class="kpi"><b>${brl(r.fatAss)}</b><small>assinaturas (${r.nAss})</small></div></div>
    <h2 class="grupo">O que mais sai</h2>
    ${rank.length ? rank.map(x => `<div class="rank"><div class="linha1"><span>${esc(x.nome)}</span><span>${x.qtd}</span></div>
      <div class="barra"><i style="width:${Math.max(4, x.qtd / max * 100)}%"></i></div><div class="hist">${brl(x.fat)} em vendas</div></div>`).join('') : '<p class="vazio">Ainda não há pedidos pagos nesse período.</p>'}
    ${sem.length && rank.length ? `<h2 class="grupo">Sem venda no período</h2><p class="hist">${sem.map(p => esc(p.nome)).join(', ')}</p>` : ''}
    <button class="btn s" data-ir="#/separar">Lista para separar</button>`;
}

function vistaParados() {
  const l = parados();
  if (!l.length) return `<p class="vazio">Nenhum produto parado. O aviso aparece quando um item com estoque passa ${S.cfg.dias} dias sem vender. Para isso, conte o estoque na aba Produtos.</p>`;
  return `<p class="hist">Produtos com estoque que não saem há ${S.cfg.dias} dias ou mais.</p>` + l.map(({ p, dias, nunca, oferta: o }) => {
    const txt = o && o.preco != null ? `Oferta Raiz da Serra: ${p.nome} de ${brl(p.preco)} por ${brl(o.preco)}, enquanto durar o estoque. Peça pelo nosso catálogo ou responda esta mensagem.` : '';
    const linha = !o ? 'Sem preço cadastrado.' : o.preco == null ? `Com esse custo não dá para baixar o preço sem ficar abaixo do lucro mínimo de ${S.cfg.margem}% sobre o custo.`
      : `Oferta sugerida: <b>${brl(o.preco)}</b> (de ${brl(p.preco)}${o.margem != null ? `, margem de ${Math.round(o.margem * 100)}%` : ', informe o custo para conferir a margem'})`;
    return `<div class="card"><div class="linha1"><span>${esc(p.nome)}</span><span>${p.estoque} un.</span></div>
      <div class="itens">${dias} dias ${nunca ? 'sem nenhuma venda' : 'sem vender'}<br>${linha}</div>
      ${txt ? `<button class="btn s" data-act="copiar" data-t="${esc(txt)}">Copiar texto da oferta</button><button class="btn s" data-act="usarOferta" data-c="${esc(p.codigo)}" data-v="${o.preco}">Usar ${brl(o.preco)} como preço</button>` : ''}</div>`;
  }).join('');
}

function formProduto(p) {
  const novo = !p;
  const prox = 'RS' + String(Math.max(0, ...S.produtos.map(x => +(x.codigo.match(/\d+/) || [0])[0])) + 1).padStart(2, '0');
  dlg.innerHTML = `<h2>${novo ? 'Novo produto' : esc(p.nome)}</h2>
    ${novo ? `<label class="campo">Código<input type="text" id="fCod" value="${prox}" autocomplete="off"></label>
    <label class="campo">Nome do produto<input type="text" id="fNome" autocomplete="off"></label>` : `<p class="hist">${esc(p.codigo)}</p>${p.atualizado_por ? `<p class="hist">Atualização realizada por ${esc(p.atualizado_por)}, ${dataCurta(p.atualizado_em)}</p>` : ''}`}
    <label class="campo">Preço de venda (R$)<input type="text" inputmode="decimal" id="fPreco" value="${dec(p?.preco)}"></label>
    <label class="campo">Custo, quanto você paga (R$)<input type="text" inputmode="decimal" id="fCusto" value="${dec(p?.custo)}"></label>
    <p class="hist" id="fMargem"></p>
    <label class="campo">Categoria na assinatura<select id="fCat"><option value="">Fora da assinatura</option>${CATS.map(c => `<option ${p?.categoria === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="campo">Código na assinatura (ex.: B6)<input type="text" id="fCodAss" autocomplete="off" value="${esc(p?.cod_ass || '')}"></label>
    <p class="hist">A ≈ R$ 40 (35 a 45) · B ≈ R$ 30 (25 a 35) · C ≈ R$ 20 (15 a 25) · D ≈ R$ 10 (até 15)</p>
    <label class="campo">Estoque atual (deixe vazio se não controla)<input type="text" inputmode="numeric" id="fEst" value="${p?.estoque ?? ''}"></label>
    <label class="campo">Estoque mínimo, para avisar que precisa repor<input type="text" inputmode="numeric" id="fMin" value="${p?.minimo ?? 2}"></label>
    ${novo ? '' : '<p class="hist">Pedidos já feitos mantêm o preço da época. O catálogo do WhatsApp não muda sozinho: ajuste o preço lá também.</p>'}
    <button class="btn p" data-f="salvar">Salvar</button>
    ${novo ? '' : `<button class="btn s" data-f="ativo">${p.ativo === false ? 'Voltar para o catálogo' : 'Tirar do catálogo (esconde dos novos pedidos)'}</button>`}
    <button class="btn s" data-f="x">Fechar</button>`;
  const margem = () => { const pr = num(dlg.querySelector('#fPreco').value), cu = num(dlg.querySelector('#fCusto').value); dlg.querySelector('#fMargem').textContent = pr > 0 && cu != null ? `Margem: ${Math.round((pr - cu) / pr * 100)}% (lucro de ${brl(pr - cu)} por unidade)` : 'Informe preço e custo para ver a margem.'; };
  dlg.oninput = margem; margem();
  dlg.oncancel = null;
  dlg.onclick = async e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    if (b.dataset.f === 'x') return dlg.close();
    const q = id => dlg.querySelector(id).value;
    try {
      if (b.dataset.f === 'ativo') { const salvo = await api.salvarProduto(p.codigo, { ativo: p.ativo === false }); Object.assign(p, salvo); dlg.close(); toast(p.ativo === false ? 'Tirado do catálogo' : 'De volta ao catálogo'); return rota(); }
      const preco = num(q('#fPreco')); if (!(preco > 0)) return toast('Escreva o preço de venda');
      const dados = { preco, categoria: q('#fCat') || null, cod_ass: (q('#fCodAss') || '').toUpperCase().replace(/\s/g, '') || null, custo: num(q('#fCusto')), estoque: q('#fEst').trim() === '' ? null : Math.max(0, Math.round(num(q('#fEst')) ?? 0)), minimo: Math.max(0, Math.round(num(q('#fMin')) ?? 0)) };
      if (novo) {
        const codigo = q('#fCod').trim().toUpperCase(), nome = q('#fNome').trim();
        if (!codigo || !nome) return toast('Escreva o código e o nome');
        if (S.produtos.some(x => x.codigo === codigo)) return toast('Esse código já existe');
        S.produtos.push(await api.novoProduto({ codigo, nome, ativo: true, ...dados }));
        toast('Produto cadastrado');
      } else { Object.assign(p, await api.salvarProduto(p.codigo, dados)); toast('Produto salvo'); }
      dlg.close(); rota();
    } catch (err) { toast('Não consegui salvar: ' + err.message); }
  };
  dlg.addEventListener('close', () => { dlg.oninput = null; }, { once: true });
  dlg.showModal();
}

/* ---------- ações ---------- */
function dadosForm() { // lê a tela de novo pedido / edição e confere as regras da assinatura
  lerForm(); const F = S.form, ass = S.tipoNovo === 'assinatura', pl = PLANOS[S.planoNovo];
  const cliente = (F.cliente || '').trim();
  if (!cliente) { toast('Escreva o nome do cliente'); document.querySelector('#cliente').focus(); return null; }
  const d = { cliente, telefone: (F.telefone || '').trim(), obs: (F.obs || '').trim(), endereco: (F.endereco || '').trim(), bairro: (F.bairro || '').trim(), cidade: (F.cidade || '').trim(), regiao: F.regiao || '' };
  if (!d.regiao && d.bairro) d.regiao = regiaoAuto(d.bairro, d.cidade);
  d.tipo = ass ? 'assinatura' : 'avulso'; d.plano = ass ? S.planoNovo : null; d.mes_ref = ass ? S.mesRefNovo : null; d.assinante_id = ass ? S.assinanteNovo : null;
  if (ass) {
    if (!d.endereco || !d.bairro || !d.regiao) { toast('Na assinatura, preencha endereço, bairro e região'); return null; }
    const n = contaCat(), faltam = CATS.filter(c => (pl.regra[c] || 0) !== n[c]);
    if (faltam.length) { toast(`Falta acertar a categoria ${faltam.join(', ')} do plano ${pl.nome} (${regraTxt(pl)})`); return null; }
    if (totalCarrinho() > pl.teto + 0.001) { toast(`Os produtos passam de ${brl(pl.teto)}`); return null; }
    const dup = S.pedidos.find(o => o.status !== 'cancelado' && o.mes_ref === d.mes_ref && d.assinante_id && o.assinante_id === d.assinante_id && o.id !== (S.carrinhoDe || '').slice(2));
    if (dup) { toast(`Esse assinante já tem a cesta de ${nomeMes(d.mes_ref)} (pedido #${dup.numero})`); return null; }
  }
  return d;
}
const fecharTotal = (o, itens) => { const v = itens.reduce((s, i) => s + i.preco * i.qtd, 0); o.valor_produtos = ehAss(o) ? v : null; o.total = ehAss(o) ? PLANOS[o.plano].preco : v; };
function mudar(o, status) {
  o.status = status; o.historico = [...(o.historico || []), { em: agora(), status, por: S.eu }];
  if (VENDIDO.includes(status) && !o.vendido_em) o.vendido_em = agora();
}
const ACOES = {
  async cobrei(d) { const o = clone(achar(d.id)); mudar(o, 'pagamento'); if (await gravar(o)) { toast('Marcado: aguardando pagamento'); rota(); } },
  async pagou(d) {
    const a = achar(d.id);
    if (!await confirmar(`${a.cliente} já pagou?`, `Pedido #${a.numero}, ${brl(a.total)}.`, 'Sim, já pagou')) return;
    const o = clone(a);
    mudar(o, falta(o) === 0 ? 'finalizado' : entregue(o) ? 'entrega' : 'pago');
    const baixar = !o.baixado; o.baixado = true;
    if (await gravar(o)) {
      if (baixar) try { await api.ajustarEstoque(o.itens, -1); } catch (e) { toast('Pago, mas não consegui dar baixa no estoque.'); }
      toast('Pagamento registrado'); rota();
    }
  },
  entrega(d) {
    const o = achar(d.id);
    dlg.onclick = null; dlg.oncancel = null;
    dlg.innerHTML = `<h2>O que foi entregue agora?</h2><p>Pedido #${o.numero}, ${esc(o.cliente)}. Deixe em 0 o que ainda não saiu.</p>
      ${o.itens.map((i, n) => { const f = i.qtd - (i.entregue || 0); return f > 0 ? `<div class="prod"><div class="nome">${esc(i.nome)}<small>faltam ${f}</small></div>${passo('e' + n, f, f)}</div>` : ''; }).join('')}
      <button class="btn p" data-e="ok">Salvar entrega</button><button class="btn s" data-e="x">Voltar, não fazer nada</button>`;
    dlg.onclick = async e => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      if (b.dataset.e === 'x') return dlg.close();
      const c = clone(o), saiu = [];
      dlg.querySelectorAll('.passo').forEach(p => {
        const n = +p.dataset.chave.slice(1), q = +p.querySelector('output').textContent, i = c.itens[n];
        if (q > 0) { i.entregue = (i.entregue || 0) + q; saiu.push({ idx: n, codigo: i.codigo, nome: i.nome, qtd: q }); }
      });
      if (!saiu.length) return toast('Marque pelo menos 1 item entregue');
      c.entregas = [...(c.entregas || []), { em: agora(), itens: saiu }];
      if (falta(c) === 0) { if (pago(c)) mudar(c, 'finalizado'); }
      else if (c.status === 'pago') mudar(c, 'entrega');
      dlg.close();
      if (await gravar(c)) { toast(falta(c) === 0 ? 'Tudo entregue' : 'Entrega parcial registrada'); rota(); }
    };
    dlg.showModal();
  },
  async desfazer(d) {
    const a = achar(d.id), u = a.entregas[a.entregas.length - 1];
    if (!await confirmar('Desfazer a última entrega?', u.itens.map(i => `${i.qtd}x ${i.nome}`).join(', ') + ' voltam para "falta entregar".', 'Sim, desfazer')) return;
    const o = clone(a);
    o.entregas.pop().itens.forEach(s => { const i = o.itens.find(x => x.codigo === s.codigo) ?? o.itens[s.idx]; if (i) i.entregue = Math.max(0, (i.entregue || 0) - s.qtd); });
    if (o.status === 'finalizado' || o.status === 'entrega') mudar(o, entregue(o) ? 'entrega' : 'pago');
    if (await gravar(o)) { toast('Entrega desfeita'); rota(); }
  },
  async cancelar(d) {
    const a = achar(d.id);
    if (!await confirmar('Cancelar este pedido?', `Pedido #${a.numero} de ${a.cliente}. Ele sai da lista de pedidos abertos.`, 'Sim, cancelar o pedido', true)) return;
    const o = clone(a); const devolver = o.baixado; mudar(o, 'cancelado'); o.baixado = false;
    if (await gravar(o)) {
      if (devolver) try { await api.ajustarEstoque(o.itens, 1); } catch { }
      toast('Pedido cancelado'); location.hash = '#/pedidos';
    }
  },
  copCobranca(d) { copiar(msgCobranca(achar(d.id)), 'Cobrança copiada. Agora cole no WhatsApp.'); },
  copGrupo(d) { copiar(msgGrupo(achar(d.id)), 'Aviso copiado. Agora cole no grupo.'); },
  copPix() { S.pix ? copiar(S.pix, 'Chave Pix copiada') : toast('Cadastre a chave Pix em Ajustes'); },
  async salvarObs(d) { const o = clone(achar(d.id)); o.obs = document.querySelector('#obs').value.trim(); if (await gravar(o)) toast('Observações salvas'); },
  verEntregues() { S.verEntregues = true; rota(); },
  novoProd() { formProduto(null); },
  editarProd(d) { const p = S.produtos.find(x => x.codigo === d.c); if (p) formProduto(p); },
  periodo(d) { S.periodo = d.d === 'cal' ? 'cal' : +d.d; rota(); },
  calMes(d) { let [a, m] = S.calMes; m += +d.d; if (m < 0) { m = 11; a--; } if (m > 11) { m = 0; a++; } S.calMes = [a, m]; S.calDia = null; rota(); },
  calDia(d) { S.calDia = S.calDia === d.k ? null : d.k; rota(); if (S.calDia) document.querySelector('#diaDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  copiar(d) { copiar(d.t, 'Texto da oferta copiado'); },
  async usarOferta(d) {
    const p = S.produtos.find(x => x.codigo === d.c);
    if (!await confirmar('Mudar o preço?', `${p.nome} passa de ${brl(p.preco)} para ${brl(+d.v)} aqui no app. Lembre de ajustar no catálogo do WhatsApp.`, 'Sim, mudar o preço')) return;
    try { Object.assign(p, await api.salvarProduto(p.codigo, { preco: +d.v })); toast('Preço atualizado'); rota(); } catch (e) { toast('Não consegui salvar: ' + e.message); }
  },
  async salvarCfg() {
    const c = { dias: Math.max(1, Math.round(num(document.querySelector('#cfgDias').value) || 14)), margem: Math.max(0, num(document.querySelector('#cfgMargem').value) ?? 25), desc: Math.min(90, Math.max(0, num(document.querySelector('#cfgDesc').value) ?? 20)) };
    try { await api.salvarCfg(c); S.cfg = c; toast('Regras salvas'); } catch (e) { toast('Não consegui salvar: ' + e.message); }
  },
  mais(d, el) { passoMudar(el, 1); }, menos(d, el) { passoMudar(el, -1); },
  async salvarNovo(d, el) {
    const f = dadosForm(); if (!f) return;
    const itens = S.produtos.filter(p => S.carrinho[p.codigo] > 0).map(p => ({ codigo: p.codigo, nome: p.nome, preco: precoDe(p), qtd: S.carrinho[p.codigo], entregue: 0 }));
    if (!itens.length) return toast('Escolha pelo menos 1 produto');
    el.disabled = true;
    const n = { ...f, status: 'novo', itens, entregas: [], historico: [{ em: agora(), status: 'novo', por: S.eu }], baixado: false, vendido_em: null, criado_em: agora() };
    fecharTotal(n, itens);
    if (ehAss(n)) { const a = await sincAssinante(n); if (!a) { el.disabled = false; return; } n.assinante_id = a.id; }
    const o = await gravar(n);
    if (!o) el.disabled = false;
    if (o) { S.carrinho = {}; S.carrinhoDe = null; toast(`Pedido #${o.numero} salvo`); location.hash = '#/pedido/' + o.id; }
  },
  async salvarEdicao(d, el) {
    const a = achar(d.id); if (!a) return;
    const f = dadosForm(); if (!f) return;
    const itens = [];
    for (const i of a.itens) {
      const q = S.carrinho[i.codigo] || 0;
      if (q < (i.entregue || 0)) return toast(`${i.nome}: já foram entregues ${i.entregue}, não dá para pedir menos que isso`);
      if (q > 0) itens.push({ ...i, qtd: q });
    }
    for (const [c, q] of Object.entries(S.carrinho)) {
      if (!q || a.itens.some(i => i.codigo === c)) continue;
      const p = S.produtos.find(x => x.codigo === c); if (!p) continue;
      itens.push({ codigo: c, nome: p.nome, preco: Number(p.preco), qtd: q, entregue: 0 });
    }
    if (!itens.length) return toast('O pedido precisa ter pelo menos 1 produto. Para desistir, use Cancelar pedido.');
    const o = clone(a);
    Object.assign(o, f); o.itens = itens; fecharTotal(o, itens);
    if (ehAss(o)) { const as = await sincAssinante(o); if (!as) return; o.assinante_id = as.id; }
    o.historico = [...(o.historico || []), { em: agora(), status: 'Pedido editado', por: S.eu }];
    if (pago(o)) { const novo = falta(o) === 0 ? 'finalizado' : entregue(o) ? 'entrega' : 'pago'; if (novo !== o.status) mudar(o, novo); }
    const dif = [];
    if (a.baixado) {
      const cods = new Set([...a.itens, ...itens].map(i => i.codigo));
      cods.forEach(c => { const q = (itens.find(i => i.codigo === c)?.qtd || 0) - (a.itens.find(i => i.codigo === c)?.qtd || 0); if (q) dif.push({ codigo: c, qtd: q }); });
    }
    el.disabled = true;
    if (await gravar(o)) {
      if (dif.length) try { await api.ajustarEstoque(dif, -1); } catch { toast('Pedido salvo, mas não consegui acertar o estoque.'); }
      S.carrinho = {}; S.carrinhoDe = null; toast('Pedido atualizado'); location.hash = '#/pedido/' + o.id;
    } else el.disabled = false;
  },
  soFav() { S.soFav = !S.soFav; rota(); },
  tipoVenda(d) { lerForm(); S.tipoNovo = d.t; if (d.t === 'assinatura') return ACOES.escolherPlano({ p: S.planoNovo }); rota(); },
  escolherPlano(d) {
    lerForm(); const pl = PLANOS[d.p];
    // ao trocar de plano, tira o que não cabe nas regras do novo plano
    const n = { A: 0, B: 0, C: 0, D: 0 }; let v = 0;
    Object.entries(S.carrinho).forEach(([c, q]) => {
      const k = prodCat(c), p = S.produtos.find(x => x.codigo === c); if (!q || !k || !p) { if (!k) delete S.carrinho[c]; return; }
      let fica = 0; for (let i = 0; i < q; i++) if (n[k] < (pl.regra[k] || 0) && v + precoDe(p) <= pl.teto + 0.001) { n[k]++; v += precoDe(p); fica++; }
      S.carrinho[c] = fica;
    });
    S.planoNovo = d.p; rota();
  },
  rotaReg(d) { S.rotaReg = d.r; rota(); },
  abaAss(d) { S.abaAss = d.a; rota(); },
  async lembrete(d) { // o link do WhatsApp abre sozinho; aqui só anota que foi enviado
    const a = clone(S.assinantes.find(x => x.id === d.id)); const c = cicloAtual();
    a.lembretes = { ...(a.lembretes || {}), [c]: agora() };
    await salvarAss(a, `Lembrete da cesta de ${nomeMes(c)}`); setTimeout(rota, 400);
  },
  async repetirCesta(d) {
    const a = S.assinantes.find(x => x.id === d.id), c = cicloAtual();
    const r = cestaDe(a); if (r.erro) return toast(r.erro + '. Use "Montar cesta nova".');
    if (pedidoDoCiclo(a, c)) return toast(`Já existe a cesta de ${nomeMes(c)}`);
    if (!await confirmar('Repetir a cesta?', `${a.cliente}, plano ${PLANOS[a.plano].nome}, cesta de ${nomeMes(c)}: ${cestaCods(a)}.`, 'Sim, repetir')) return;
    const n = { cliente: a.cliente, telefone: a.telefone, obs: '', endereco: a.endereco, bairro: a.bairro, cidade: a.cidade, regiao: a.regiao, tipo: 'assinatura', plano: a.plano, mes_ref: c, assinante_id: a.id,
      status: 'novo', itens: r.itens, entregas: [], historico: [{ em: agora(), status: 'novo', por: S.eu }], baixado: false, vendido_em: null, criado_em: agora() };
    fecharTotal(n, r.itens);
    const as = await sincAssinante(n); if (!as) return;
    const o = await gravar(n);
    if (o) { toast(`Cesta repetida no pedido #${o.numero}`); location.hash = '#/pedido/' + o.id; setTimeout(() => copiar(msgConfirma(as, o), 'Mensagem de confirmação copiada. Cole no WhatsApp do cliente.'), 300); }
  },
  async pularMes(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id)), c = cicloAtual();
    if (!await confirmar(`Pular ${nomeMes(c)}?`, `${a.cliente} fica sem cesta e sem cobrança em ${nomeMes(c)}, e continua com a vaga.`, 'Sim, pular este mês')) return;
    a.pulos = [...new Set([...(a.pulos || []), c])];
    if (await salvarAss(a, `Pulou a cesta de ${nomeMes(c)}`)) { rota(); copiar(msgPulo(a, c), 'Mensagem de confirmação copiada. Cole no WhatsApp do cliente.'); }
  },
  async desfazerPulo(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id)), c = cicloAtual();
    a.pulos = (a.pulos || []).filter(x => x !== c);
    if (await salvarAss(a, `Voltou para a cesta de ${nomeMes(c)}`)) rota();
  },
  async marcoFeito(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id));
    a.marcos = [...new Set([...(a.marcos || []), d.k])];
    if (await salvarAss(a, d.k === 'm6' ? 'Separado o queijo extra dos 6 meses' : 'Separado o mimo dos 3 meses')) rota();
  },
  async mudarPlanoAss(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id)); if (a.plano === d.p) return;
    const de = PLANOS[a.plano].nome; a.plano = d.p;
    if (await salvarAss(a, `Mudou do plano ${de} para o ${PLANOS[d.p].nome}`)) { toast(`Plano mudou para ${PLANOS[d.p].nome}. Vale a partir da próxima cesta.`); rota(); }
  },
  async salvarAssCad(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id)), q = id => document.querySelector(id);
    Object.assign(a, { telefone: q('#aTel').value.trim(), endereco: q('#aEnd').value.trim(), bairro: q('#aBairro').value.trim(), cidade: q('#aCidade').value.trim(), regiao: q('#aReg').value || regiaoAuto(q('#aBairro').value, q('#aCidade').value), obs: q('#aObs').value.trim(), fundador: q('#aFund').checked });
    if (await salvarAss(a, 'Cadastro atualizado')) { toast('Cadastro salvo'); rota(); }
  },
  async cancelarAss(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id));
    if (!await confirmar('Antes de cancelar', `Ofereça primeiro pular um mês ou descer para um plano mais simples. Muita gente só precisa de uma folga. Se mesmo assim ${primeiro(a.cliente)} quiser sair, toque em continuar.`, 'Continuar e cancelar', true)) return;
    const motivo = prompt('Qual foi o motivo da saída? (ajuda a melhorar os planos)') || '';
    a.status = 'cancelada'; a.motivo_saida = motivo.trim();
    if (await salvarAss(a, 'Cancelou a assinatura' + (motivo ? ': ' + motivo.trim() : ''))) { toast('Assinatura cancelada'); rota(); }
  },
  async reativarAss(d) {
    const a = clone(S.assinantes.find(x => x.id === d.id)); a.status = 'ativa'; a.motivo_saida = '';
    if (await salvarAss(a, 'Voltou para a assinatura')) { toast('Assinatura reativada'); rota(); }
  },
  copRota(d) { copiar(textoRota(d.r), 'Rota copiada. Cole no WhatsApp do entregador.'); },
  abrirMidia(d) { const m = S.midias.find(x => String(x.id) === d.id); if (m) abrirMidia(m); },
  async salvarPix() { try { const v = document.querySelector('#pix').value.trim(); await api.salvarPix(v); S.pix = v; toast('Chave Pix salva'); } catch (e) { toast('Não consegui salvar: ' + e.message); } },
  async atualizar() { try { await recarregar(); toast('Dados atualizados'); rota(); } catch (e) { toast('Sem conexão. Tente de novo.'); } },
  async sair() { if (await confirmar(DEMO ? 'Apagar os dados de demonstração?' : 'Sair da conta?', DEMO ? 'Os pedidos de exemplo voltam ao começo.' : 'Para voltar, será preciso digitar e-mail e senha.', DEMO ? 'Sim, apagar' : 'Sim, sair')) api.sair(); }
};
function passoMudar(el, delta) {
  const p = el.closest('.passo'), out = p.querySelector('output'), c = p.dataset.chave;
  const ass = !c.startsWith('e') && S.tipoNovo === 'assinatura' && /^#\/(novo|editar)/.test(location.hash);
  if (ass && delta > 0) {
    const pl = PLANOS[S.planoNovo], k = prodCat(c), prod = S.produtos.find(x => x.codigo === c);
    if (!k) return toast('Esse produto não faz parte da assinatura');
    if (contaCat()[k] >= (pl.regra[k] || 0)) return toast(`O plano ${pl.nome} leva ${pl.regra[k] || 0} da categoria ${k}`);
    if (prod && totalCarrinho() + precoDe(prod) > pl.teto + 0.001) return toast(`Passa do limite de ${brl(pl.teto)} do plano ${pl.nome}. Escolha outro produto.`);
  }
  const v = Math.min(+p.dataset.max, Math.max(0, +out.textContent + delta)); out.textContent = v;
  if (!c.startsWith('e')) { S.carrinho[c] = v; if (ass) pintarPlano(); else { const t = document.querySelector('#totalNovo'); if (t) t.textContent = brl(totalCarrinho()); } }
}

document.addEventListener('click', e => {
  const ir = e.target.closest('[data-ir]'); if (ir) { location.hash = ir.dataset.ir; return; }
  if (e.target.closest('dialog')?.id === 'dlg' && !e.target.closest('.passo')) return; // dentro do diálogo, cada diálogo cuida dos seus botões
  const el = e.target.closest('[data-act]'); if (el && ACOES[el.dataset.act]) ACOES[el.dataset.act](el.dataset, el);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[role=link]')) { if (e.target.dataset.ir) location.hash = e.target.dataset.ir; else if (e.target.dataset.act && ACOES[e.target.dataset.act]) ACOES[e.target.dataset.act](e.target.dataset, e.target); } });

function rota() {
  const h = location.hash || '#/';
  let m;
  if ((m = h.match(/^#\/pedido\/(.+)/))) return telaPedido(decodeURIComponent(m[1]));
  if (h === '#/pedidos') return telaPedidos();
  if (h === '#/buscar') return telaBuscar();
  if (h === '#/novo') return telaNovo();
  if (h.startsWith('#/novo/ass/')) { const a = S.assinantes.find(x => x.id === h.split('/')[3]); return a ? telaNovo(null, a) : telaAssinantes(); }
  if (h === '#/assinantes') return telaAssinantes();
  if (h.startsWith('#/assinante/')) return telaAssinante(h.split('/')[2]);
  if (h.startsWith('#/editar/')) { const o = achar(h.split('/')[2]); return o && o.status !== 'cancelado' ? telaNovo(o) : telaPedido(h.split('/')[2]); }
  if (h === '#/separar') return telaSeparar();
  if (h === '#/rotas') return telaRotas();
  if ((m = h.match(/^#\/fotos\/(.+)/))) return telaFotos(decodeURIComponent(m[1]));
  if (h === '#/fotos') return telaFotos(null);
  if (h === '#/controle' || h.startsWith('#/controle/')) return telaControle(h.split('/')[2] || 'produtos');
  if (h === '#/ajustes') return telaAjustes();
  telaInicio();
}
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/fotos')) { S.busca = ''; S.soFav = false; } if ((S.carrinhoDe?.startsWith('ed') && !location.hash.startsWith('#/editar/')) || (S.carrinhoDe?.startsWith('ass') && !location.hash.startsWith('#/novo/ass/'))) S.carrinhoDe = null; rota(); });

async function iniciar() {
  try {
    if (!DEMO) {
      const { data } = await sb.auth.getSession();
      if (!data.session) return telaLogin();
      S.eu = nomeDe(data.session.user && data.session.user.email);
      if (VEIO_DE_LINK && !sessionStorage.getItem('senha-ok')) return telaNovaSenha();
      const { data: ok, error } = await sb.rpc('eh_permitido');
      if (error) throw new Error(error.message);
      if (!ok) { await sb.auth.signOut(); return telaLogin('Este e-mail não tem permissão para usar o app. Fale com o Luís.'); }
    }
    await recarregar(); rota();
  } catch (e) {
    app.innerHTML = `<main><div class="aviso">Não consegui abrir os dados. Confira a internet e tente de novo.<br><small>${esc(e.message)}</small></div><button class="btn p" onclick="location.reload()">Tentar de novo</button></main>`;
  }
}
let ultimaVez = Date.now();
document.addEventListener('visibilitychange', async () => { // ao voltar para o app, busca o que mudou nos outros celulares
  if (document.hidden || dlg.open || Date.now() - ultimaVez < 60000) return;
  if (/^#\/(novo|ajustes|pedido\/|controle\/?$)/.test(location.hash)) return; // não atrapalha quem está digitando
  ultimaVez = Date.now();
  try { await recarregar(); rota(); } catch { }
});
/* atualização automática: a cada minuto, se alguma coisa mudou (ex.: pedido novo achado pela varredura), a tela se refaz sozinha */
const assinatura = () => S.pedidos.map(o => o.id + o.atualizado_em).join() + '|' + S.produtos.map(p => p.codigo + p.atualizado_em).join();
setInterval(async () => {
  if (DEMO || document.hidden || dlg.open) return;
  if (/^#\/(novo|ajustes|pedido\/|fotos)/.test(location.hash)) return; // não atrapalha quem está digitando ou olhando fotos
  const antes = assinatura();
  try { await recarregar(); } catch { return; }
  if (assinatura() !== antes) { const y = window.scrollY; rota(); window.scrollTo(0, y); toast('Chegou novidade, tela atualizada'); }
}, 60000);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
iniciar();
