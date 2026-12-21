// Tela do Simulador MCMV (página pública). A conta fica em calc.js; aqui só perguntas e resultado.
// Fluxo (revisão de 15/12/2026): 1) nome + WhatsApp (o lead já nasce no CRM), 2) como simular, 3) perguntas
// com as palavras do simulador da Caixa, 4) resultado (gravado na mesma linha do lead) e botão do WhatsApp.
import { faixaDaRenda, idadeDe, MODALIDADES, obraMaxima, PARAMETROS_PADRAO, simularImovel, simularParcela } from './calc.js'

const FUNCAO = 'https://fzjoxepsmiwogqxnetfd.supabase.co/functions/v1/simulador'
const WHATS_3G = '5538988652360' // WhatsApp da empresa 3G (38) 98865-2360: casos fora do MCMV, como SBPE (Gustavo, 21/12/2026)
const WHATS_CREDITO = '553888247833' // Vera, aprovação de crédito (Gustavo, 16/12/2026: a 3G não é correspondente bancário)
const VIDEO_CONSTRUCAO = 'https://www.instagram.com/share/O828ndEh6'
const VIDEO_CASA_3G = 'https://www.instagram.com/share/QC8qT0KRV' // exemplo de casa construída pela 3G Engenharia // vídeo do Gustavo explicando o financiamento da construção
const app = document.getElementById('app')
let P = PARAMETROS_PADRAO
const r$ = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const r0 = (v) => 'R$ ' + Math.round(v || 0).toLocaleString('pt-BR')
const pct = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const dataBR = (iso) => iso.split('-').reverse().join('/')

const d = {} // respostas
const lead = JSON.parse(sessionStorage.getItem('lead3g') || 'null') || {} // { nome, whatsapp, id, token }
let passo = 0
let sistema = 'price'
let area3G = null // metragem do exemplo da 3G (começa no padrão de 50 m², o cliente pode mudar)
let resultado = null

async function chamar(corpo, ms = 6000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms)
  try {
    const res = await fetch(FUNCAO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: ctl.signal })
    return await res.json().catch(() => ({}))
  } catch { return {} } finally { clearTimeout(t) }
}

// Perguntas, na ordem. "quando" pula a pergunta se não fizer sentido.
const construcao = () => d.modalidade === 'construcao'
const PERGUNTAS = [
  { id: 'modalidade', tipo: 'opcoes', titulo: 'O que você quer financiar?', opcoes: Object.entries(MODALIDADES), extra: () => linkVideo('Vai construir? Veja no meu vídeo como funciona o financiamento da construção pela Caixa') },
  { id: 'terrenoProprio', tipo: 'sim-nao', quando: construcao, titulo: 'Você já tem o terreno?', ajuda: 'Pela Caixa dá para construir no seu terreno ou comprar o terreno e construir no mesmo financiamento.', sim: 'Sim, o terreno já é meu', nao: 'Não, vou comprar o terreno', extra: () => linkVideo('Entenda o processo da construção no meu vídeo') },
  { id: 'renda', tipo: 'dinheiro', titulo: 'Qual é a renda familiar bruta mensal?', ajuda: 'Some a renda de todos que vão entrar no financiamento (antes dos descontos).', extra: () => construcao() ? tabelaFaixas() : '' }, // Gustavo, 16/12/2026: tabela só aqui e só na construção
  { id: 'cotista', tipo: 'sim-nao', titulo: 'Você tem, somando todos os empregos, pelo menos 3 anos de trabalho com depósito de FGTS?', ajuda: 'Quem tem paga juros menores.', sim: 'Sim, tenho 3 anos ou mais', nao: 'Não, tenho menos de 3 anos' },
  { id: 'nascimento', tipo: 'data', titulo: 'Data de nascimento', ajuda: 'Se tiver mais de um comprador, use a do mais velho. A idade define o prazo e o seguro.' },
  { id: 'maisDeUm', tipo: 'sim-nao', titulo: 'Possui mais de um comprador e/ou dependente na proposta?', ajuda: 'Dependente: filho, cônjuge ou outra pessoa que mora com você.', sim: 'Sim', nao: 'Não, só eu' },
  { id: 'jaRecebeuSubsidio', tipo: 'sim-nao', titulo: 'Você já recebeu algum subsídio do governo (FGTS/União) a partir de maio de 2005?', sim: 'Sim', nao: 'Não',
    ajuda: 'Subsídio é um desconto que o governo dá no valor do imóvel para rendas de até R$ 4 mil. Ele não é devolvido e diminui a entrada. Cada pessoa só recebe uma vez: se você já recebeu antes, o simulador não conta esse desconto.' },
  { id: 'temFinanciamento', tipo: 'sim-nao', titulo: 'Você tem algum financiamento habitacional?', sim: 'Sim, tenho', nao: 'Não tenho' },
  { id: 'temImovel', tipo: 'sim-nao', titulo: 'Você possui outro imóvel na mesma cidade?', sim: 'Sim, tenho', nao: 'Não tenho' },
  { id: 'valorImovel', tipo: 'dinheiro', quando: () => d.modo === 'imovel' && !construcao(), titulo: 'Qual o valor do imóvel?', ajuda: 'O preço de venda do imóvel que você tem em vista.' },
  { id: 'terreno', tipo: 'dinheiro', quando: construcao, titulo: () => d.terrenoProprio === false ? 'Qual o valor do terreno que você pretende comprar?' : 'Qual o valor do seu terreno?',
    ajuda: () => d.terrenoProprio === false
      ? 'Se ainda não tem um terreno em vista, coloque o valor aproximado de um terreno na região onde quer construir.'
      : 'O valor de mercado do seu terreno. Ele precisa estar no seu nome e conta como parte da entrada.' },
  { id: 'obra', tipo: 'dinheiro', quando: () => d.modo === 'imovel' && construcao(), titulo: 'Qual o valor estimado da obra?',
    ajuda: 'É só uma estimativa para a simulação. Se ainda não sabe quanto vai custar, deixamos preenchido o valor máximo que a sua renda permite: é só confirmar ou mudar.',
    sugestao: () => obraMaxima(entradaDaConta(), P) },
  { id: 'guardado', tipo: 'dinheiro', opcional: true, titulo: 'Tem algum dinheiro guardado para a entrada?', ajuda: 'Pode somar o saldo do FGTS. Se não tiver ou não souber, é só pular.' },
]
const ativas = () => PERGUNTAS.filter((q) => !q.quando || q.quando())
const txt = (v) => (typeof v === 'function' ? v() : v)
const linkVideo = (texto) => `<a class="video" href="${VIDEO_CONSTRUCAO}" target="_blank" rel="noopener">▶ ${esc(texto)}</a>`
const tetoDaRenda = () => { if (!(Number(d.renda) > 0)) return null; const f = faixaDaRenda(Number(d.renda), P); return f ? { faixa: f, teto: P.teto[f] } : null }

// Tabela das faixas do MCMV em Três Marias (a mesma do Gustavo, data-base 16/12/2026), com a linha do cliente em destaque.
function tabelaFaixas() {
  const minha = tetoDaRenda()
  const renda = Number(d.renda) || 0
  const n2 = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  let de = 0
  const linhas = P.juros.map((j) => {
    const f = faixaDaRenda(j.ate, P)
    const sel = renda > de && renda <= j.ate
    const nome = f === 4 ? 'Classe média' : `Faixa ${f}`
    const sub = f <= 2 && j.ate <= (P.subsidio.rendaCorte ?? 4000) ? 'Possível' : 'Não'
    const l = `<tr class="${sel ? 'sel' : ''}"><td>${nome}</td><td>${de ? `${r0(de)} a ` : 'até '}${r0(j.ate)}</td><td>${n2(j.cotista)}% / ${n2(j.nao)}%</td><td>${r0(P.teto[f])}</td><td>${sub}</td></tr>`
    de = j.ate
    return l
  }).join('')
  return `${minha ? `<p class="ajuda" style="margin:10px 0 8px">Com a sua renda você está na <b>${minha.faixa === 4 ? 'Classe média (Faixa 4)' : `Faixa ${minha.faixa}`}</b>: terreno mais obra podem ir até <b>${r0(minha.teto)}</b>.</p>` : ''}
    <div class="faixas-box"><table class="faixas"><thead><tr><th>Faixa</th><th>Renda familiar</th><th>Juros ao ano<br><small>com FGTS / sem</small></th><th>Imóvel até</th><th>Subsídio</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <p class="ajuda" style="margin-top:6px">Minha Casa, Minha Vida em Três Marias/MG. Com 3 anos de FGTS ou mais o juro é menor (no celular, deite a tela para ver os juros). Teto das Faixas 1 e 2 a confirmar na tabela da Caixa.</p>`
}

// 1) Nome e WhatsApp antes de tudo.
function cadastro() {
  app.innerHTML = `
    <h1>Simulador Minha Casa Minha Vida</h1>
    <p class="sub">Descubra em 1 minuto sua faixa, o subsídio do governo, a entrada e a parcela do financiamento pela Caixa.</p>
    <div class="cartao">
      <h2 style="margin-bottom:6px">Para começar</h2>
      <p class="ajuda" style="margin:0 0 12px">Seus dados ficam só com a 3G, para conferir a simulação com você.</p>
      <label class="campo txt"><input id="nome" autocomplete="name" placeholder="Seu nome" maxlength="80" aria-label="Seu nome" value="${esc(lead.nome)}"></label>
      <label class="campo txt"><input id="zap" inputmode="tel" autocomplete="tel" placeholder="WhatsApp com DDD" maxlength="16" aria-label="WhatsApp com DDD" value="${esc(lead.whatsapp)}"></label>
      <input class="escondido" id="site" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label class="check"><input type="checkbox" id="ok" ${lead.id ? 'checked' : ''}> Autorizo a 3G Imobiliária a entrar em contato comigo sobre esta simulação.</label>
      <p class="erro" id="erro"></p>
      <button class="bt ouro" id="comecar" style="width:100%;margin-top:6px">Começar a simulação</button>
    </div>
    <p class="aviso">Simulação aproximada do ${esc(P.programa || 'Programa Minha Casa, Minha Vida - Recursos FGTS')}, com as regras de Três Marias/MG. Os valores finais dependem da análise de crédito da Caixa.</p>`
  document.getElementById('comecar').onclick = async () => {
    const nome = document.getElementById('nome').value.replace(/\s+/g, ' ').trim()
    const zap = document.getElementById('zap').value.replace(/\D/g, '')
    const erro = document.getElementById('erro')
    if (nome.length < 2) { erro.textContent = 'Informe seu nome.'; return }
    if (zap.length < 10 || zap.length > 13) { erro.textContent = 'Informe o WhatsApp com DDD.'; return }
    if (!document.getElementById('ok').checked) { erro.textContent = 'Marque a autorização de contato.'; return }
    const bt = document.getElementById('comecar'); bt.disabled = true; bt.textContent = 'Um instante...'
    if (!(lead.id && lead.whatsapp === zap && lead.nome === nome)) {
      const r = await chamar({ acao: 'iniciar', nome, whatsapp: zap, consentimento: true, site: document.getElementById('site').value })
      if (r.erro && /WhatsApp|nome|autorizar/i.test(r.erro)) { erro.textContent = r.erro; bt.disabled = false; bt.textContent = 'Começar a simulação'; return }
      Object.assign(lead, { nome, whatsapp: zap, id: r.id || null, token: r.token || null })
      sessionStorage.setItem('lead3g', JSON.stringify(lead))
    }
    escolha()
  }
}

// 2) Como simular.
function escolha() {
  passo = 0; resultado = null
  for (const k of Object.keys(d)) delete d[k]
  app.innerHTML = `
    <h1>Olá, ${esc(lead.nome.split(' ')[0])}!</h1>
    <p class="sub">Como você quer simular?</p>
    <button class="cartao escolha" data-modo="imovel"><b>🏠 Tenho um imóvel em vista</b><span>Informe o valor do imóvel (ou do terreno e da obra) e veja a entrada e a parcela.</span></button>
    <button class="cartao escolha" data-modo="parcela"><b>💰 Quero saber quanto posso comprar</b><span>Veja o máximo que a Caixa pode liberar com a sua renda. No resultado você pode mudar a prestação.</span></button>
    <button class="link" id="trocar">Não é ${esc(lead.nome.split(' ')[0])}? Trocar nome e WhatsApp</button>`
  app.querySelectorAll('[data-modo]').forEach((b) => b.onclick = () => { d.modo = b.dataset.modo; delete d.parcela; passo = 0; pergunta() })
  document.getElementById('trocar').onclick = () => { sessionStorage.removeItem('lead3g'); for (const k of Object.keys(lead)) delete lead[k]; cadastro() }
}

const soNumeros = (s) => Number(String(s).replace(/\D/g, '')) || 0
function mascaraDinheiro(input) {
  input.addEventListener('input', () => {
    const n = soNumeros(input.value)
    input.value = n ? n.toLocaleString('pt-BR') : ''
  })
}

function pergunta() {
  const lista = ativas()
  const q = lista[passo]
  if (!q) return calcular()
  const total = lista.length
  let corpo = ''
  if (q.tipo === 'sim-nao' || q.tipo === 'opcoes') {
    const ops = q.tipo === 'opcoes' ? q.opcoes : [['1', q.sim], ['0', q.nao]]
    const atual = q.tipo === 'opcoes' ? d[q.id] : d[q.id] === undefined ? undefined : d[q.id] ? '1' : '0'
    corpo = `<div class="opcoes">${ops.map(([v, t]) => `<button class="op ${atual === v ? 'sel' : ''}" data-v="${v}">${esc(t)}</button>`).join('')}</div>`
  } else if (q.tipo === 'data') {
    corpo = `<label class="campo txt"><input id="valor" type="date" min="1940-01-01" max="2010-12-31" value="${esc(d[q.id] || '')}" aria-label="${esc(q.titulo)}"></label><p class="erro" id="erro"></p>`
  } else {
    const v = d[q.id] || (q.sugestao ? q.sugestao() : '')
    corpo = `<label class="campo"><span>R$</span>
      <input id="valor" inputmode="numeric" autocomplete="off" placeholder="0" value="${v ? Number(v).toLocaleString('pt-BR') : ''}" aria-label="${esc(q.titulo)}"></label>
      <p class="erro" id="erro"></p>`
  }
  app.innerHTML = `
    <p class="passo-n">PERGUNTA ${passo + 1} DE ${total}</p>
    <div class="progresso"><i style="width:${(passo / total) * 100}%"></i></div>
    <h2>${esc(txt(q.titulo))}</h2>${q.ajuda ? `<p class="ajuda">${esc(txt(q.ajuda))}</p>` : ''}
    ${corpo}${q.extra ? q.extra() : ''}
    <div class="botoes"><button class="bt linha" id="voltar">Voltar</button>
    ${q.tipo === 'sim-nao' || q.tipo === 'opcoes' ? '' : `<button class="bt ouro" id="seguir">${q.opcional ? 'Continuar' : 'Próxima'}</button>`}</div>
    ${q.opcional ? '<button class="link" id="pular">Não tenho / pular</button>' : ''}`
  document.getElementById('voltar').onclick = () => { if (passo === 0) escolha(); else { passo--; pergunta() } }
  if (q.tipo === 'sim-nao' || q.tipo === 'opcoes') {
    app.querySelectorAll('.op').forEach((b) => b.onclick = () => {
      d[q.id] = q.tipo === 'opcoes' ? b.dataset.v : b.dataset.v === '1'
      // Já tem financiamento habitacional: para aqui (fora do MCMV), Gustavo 16/12/2026.
      if ((q.id === 'temFinanciamento' || q.id === 'temImovel') && d[q.id]) { calcular(); return }
      passo++; pergunta()
    })
    return
  }
  const input = document.getElementById('valor')
  if (q.tipo === 'dinheiro') mascaraDinheiro(input)
  input.focus()
  const seguir = () => {
    const erro = document.getElementById('erro')
    if (q.tipo === 'data') {
      const v = input.value
      const ano = Number(v.slice(0, 4))
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || ano < 1940 || ano > 2008) { erro.textContent = 'Informe uma data de nascimento válida (18 anos ou mais).'; return }
      d[q.id] = v
      // Mais de 60 anos: para aqui mesmo, sem as outras perguntas (Gustavo, 16/12/2026).
      if (q.id === 'nascimento' && idadeDe(v, new Date()) > (P.idadeMaximaContratacao ?? 60)) { calcular(); return }
    } else {
      const n = soNumeros(input.value)
      if (!n && !q.opcional) { erro.textContent = 'Preencha para continuar.'; return }
      if (q.id === 'renda' && n < 300) { erro.textContent = 'Informe a renda mensal em reais (ex.: 3.500).'; return }
      if (q.id === 'renda' && n > 30000) { erro.textContent = 'Esse valor parece o preço de um imóvel. Aqui vai a renda mensal da família (salários somados), por exemplo 3.500.'; return }
      if (q.id === 'renda' && n > P.faixas.at(-1).ate && erro.dataset.ok !== String(n)) {
        erro.dataset.ok = String(n)
        erro.textContent = `Confira: a renda é o valor que a família ganha por mês. O Minha Casa Minha Vida vai até ${r0(P.faixas.at(-1).ate)}. Se estiver certo, toque em Próxima de novo.`
        return
      }
      d[q.id] = n || ''
    }
    passo++; pergunta()
  }
  document.getElementById('seguir').onclick = seguir
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') seguir() })
  const pular = document.getElementById('pular')
  if (pular) pular.onclick = () => { d[q.id] = ''; passo++; pergunta() }
}

function entradaDaConta() {
  return { ...d, sozinho: d.maisDeUm === false, guardado: d.guardado === '' ? undefined : d.guardado }
}

function calcular() {
  const e = entradaDaConta()
  // Pela prestação: começa no máximo que a Caixa aceita (30% da renda); no resultado o cliente muda o valor.
  if (d.modo === 'parcela' && !(Number(d.parcela) > 0)) e.parcela = Math.floor((Number(d.renda) || 0) * P.comprometimento)
  resultado = d.modo === 'imovel' ? simularImovel(e, P) : simularParcela(e, P)
  sistema = 'price'
  mostrar()
  gravarResultado()
}

// Grava o resultado na mesma linha do lead (Começou → Simulou). Se falhar, o cliente segue normalmente.
function gravarResultado() {
  if (!lead.id || !lead.token) return
  const r = resultado
  const x = r?.ok ? r.sistemas[sistema] : null
  chamar({
    acao: 'resultado', id: lead.id, token: lead.token,
    modo: d.modo, modalidade: d.modalidade, renda: d.renda, faixa: r?.faixa ?? null,
    valor_imovel: x?.valorImovel ?? d.valorImovel ?? null, financiado: x?.financiado ?? null, subsidio: x?.subsidio ?? null,
    entrada: x?.entrada ?? null, parcela: x?.parcela ?? null, sistema: x ? sistema : null,
    dados: { respostas: d, juros: r?.anoPct ?? null, prazo: r?.n ?? null, motivo: r?.ok ? null : r?.motivo, regras: P.vigencia,
      terreno: x?.terreno || null, obra: x?.obra ?? null, custos: x?.custos?.total ?? null },
  })
}

function mostrar() {
  const r = resultado
  if (!r.ok) {
    app.innerHTML = `<h2>Vamos ver juntos</h2>
      <div class="alerta">${esc(r.motivo)}</div>
      ${r.foraDoTeto && d.modo === 'imovel' && !construcao() ? `<div class="botoes"><button class="bt ouro" id="teto">Simular com ${r0(r.teto)}</button></div>` : ''}
      <div class="botoes"><button class="bt zap" id="enviar">${r.contato3G ? 'Falar com a 3G Engenharia no WhatsApp' : 'Aprovar meu crédito com a Vera no WhatsApp'}</button></div>
      <div class="botoes"><button class="bt linha" id="refazer">Refazer a simulação</button></div>`
    const t = document.getElementById('teto')
    if (t) t.onclick = () => { d.valorImovel = r.teto; calcular() }
    ligarBotoes()
    return
  }
  const x = r.sistemas[sistema]
  const usoPct = Math.min(100, Math.round(x.comprometimento * 1000) / 10)
  const limitePct = Math.round(P.comprometimento * 100)
  const cor = x.cabe ? 'var(--verde)' : 'var(--vermelho)'
  const obra = r.modalidade === 'construcao'
  const avisos = []
  if (r.modo === 'parcela' && r.acimaDoLimite) avisos.push(`A Caixa aceita parcela de até ${limitePct}% da renda. Por isso usamos ${r$(r.parcelaUsada)} em vez de ${r$(r.desejada)}.`)
  if (r.modo === 'imovel' && x.limitadoPelaRenda) avisos.push(`Para a parcela caber em ${limitePct}% da sua renda, o valor financiado foi ajustado e a entrada ficou maior.`)
  if (r.acimaDoTeto) avisos.push(`O imóvel de ${r0(x.valorImovel)} passa do limite de ${r0(r.teto)} da Faixa ${r.faixa}. Na simulação, a Caixa financia no máximo ${Math.round(r.cota * 100)}% de ${r0(r.teto)} (e o que a sua renda permite), sem subsídio, e o restante entra como entrada. Confirme com a Vera, da aprovação de crédito, se esse imóvel entra no Minha Casa Minha Vida ou em outra linha da Caixa.`)
  if (x.limitadoPeloTeto) avisos.push(`Na Faixa ${r.faixa}, o ${obra ? 'terreno mais a obra pode' : 'imóvel pode'} ir até ${r0(r.teto)} em Três Marias.`)
  if (!obra && x.faltaEntrada > 0 && r.guardado > 0) avisos.push(`Com o que você tem guardado, ainda faltam ${r0(x.faltaEntrada)} para a entrada.`)
  if (r.semEstimativaSubsidio) avisos.push('Para quem compra sozinho, sem outro comprador nem dependente, a Caixa costuma dar subsídio pequeno ou nenhum. A 3G confirma o valor na proposta.')
  if (d.jaRecebeuSubsidio && r.faixa <= 2) avisos.push('Quem já recebeu subsídio do governo não recebe de novo.')
  // Gustavo, 16/12/2026: quem diz que tem FGTS (ou soma o saldo na entrada) precisa conferir o saldo que pode resgatar.
  if (d.cotista || Number(d.guardado) > 0) avisos.push('Sobre o FGTS: confira no app FGTS o saldo disponível para resgate. Não é possível confirmar que todo o valor informado poderá ser usado no financiamento: isso depende das regras do FGTS e da análise da Caixa.')
  const c = x.custos
  app.innerHTML = `
    <h1>Sua simulação</h1>
    <p class="passo-n" style="margin-bottom:8px">${esc(r.programa || P.programa)} • ${esc(MODALIDADES[r.modalidade])}</p>
    <div class="pilula"><b>FAIXA ${r.faixa}</b><span>Renda ${r$(r.renda)}</span></div>
    <div class="abas"><button class="aba ${sistema === 'price' ? 'sel' : ''}" data-s="price">Tabela PRICE</button><button class="aba ${sistema === 'sac' ? 'sel' : ''}" data-s="sac">SAC</button></div>
    <div class="grade">
      <div class="mini"><small>${obra ? (r.modo === 'parcela' ? 'TERRENO + OBRA ATÉ' : 'TERRENO + OBRA') : r.modo === 'parcela' ? 'IMÓVEL ATÉ' : 'VALOR DO IMÓVEL'}</small><strong>${r0(x.valorImovel)}</strong></div>
      <div class="mini"><small>FINANCIADO PELA CAIXA</small><strong>${r0(x.financiado)}</strong></div>
      ${obra
        ? (x.terrenoProprio
          ? `<div class="mini"><small>SEU TERRENO</small><strong>${r0(x.terreno)}</strong></div>`
          : `<div class="mini"><small>VOCÊ PAGA DO LOTE (20%)</small><strong>${r0(x.loteCliente)}</strong></div>`)
        : `<div class="mini"><small>ENTRADA</small><strong>${r0(x.entrada)}</strong></div>`}
      <div class="mini"><small>+ SUBSÍDIO (ESTIMADO)</small><strong>${r.semEstimativaSubsidio ? 'a confirmar' : r0(x.subsidio)}</strong></div>
    </div>
    ${obra ? `<div class="cartao"><p class="passo-n">PARA ONDE VAI O DINHEIRO</p><ul class="lista">
      ${x.terrenoProprio ? `<li>Seu terreno (já é seu)<b>${r0(x.terreno)}</b></li>` : `<li>Lote: a Caixa paga 80%<b>${r0(x.loteCaixa)}</b></li>
      <li>Lote: você paga 20% direto ao vendedor<b>${r0(x.loteCliente)}</b></li>`}
      <li><span><b>Para a obra (financiamento${x.subsidio ? ' + subsídio' : ''})</b></span><b>${r0(x.obraCaixa)}</b></li></ul>
      ${x.terrenoProprio ? '' : `<p style="font-size:13.5px;color:var(--claro);margin-top:8px">Por que você paga ${r0(x.loteCliente)} do lote? A Caixa paga só 80% do valor do lote. Os outros 20% você paga direto ao vendedor. Se tiver FGTS, pode resgatar o saldo para completar esses 20%.</p>`}
      <p style="font-size:13.5px;color:var(--claro);margin-top:8px">Se a obra for feita com equipe própria, sem contratar uma construtora, o certo é primeiro aprovar o crédito e depois analisar com o Gustavo a viabilidade de um projeto que caiba na sua condição financeira.</p>
      <p style="margin-top:6px">${linkVideo('Veja no meu vídeo como funciona o financiamento da construção')}</p></div>` : ''}
    <div class="grande"><small>${obra ? 'DEPOIS DA OBRA: ' : ''}${sistema === 'sac' ? '1ª PARCELA (DIMINUI TODO MÊS)' : 'PARCELA FIXA'}</small>
      <strong>${r$(x.parcela)}</strong>
      <p>em até <b>${r.n} meses</b> • juros de <b>${pct(r.anoPct)} a.a.</b> (${pct(r.efetivo)} efetivos)${sistema === 'sac' ? ` • última ${r$(x.ultima)}` : ''}</p></div>
    ${obra ? `<div class="cartao"><p class="passo-n">DURANTE A OBRA (CERCA DE ${x.obraMeses} MESES)</p>
      <p style="font-size:14px;color:var(--claro);margin-top:6px">Durante a obra, a prestação paga à Caixa é proporcional ao valor do crédito aprovado que a Caixa já repassou. Quando a obra for concluída, ou seja, com 100% executado, você passa a pagar a prestação integral do crédito aprovado: <b>${r$(x.parcela)}</b>.</p></div>` : ''}
    <p class="linha-renda">A parcela usa <b>${pct(usoPct)}</b> da renda (limite da Caixa: ${limitePct}%)</p>
    <div class="barra"><i style="width:${Math.min(100, (usoPct / limitePct) * 100)}%;background:${cor}"></i></div>
    <p class="aviso">${sistema === 'sac' ? 'No SAC a parcela começa maior e diminui a cada mês.' : 'Na Price a parcela fica igual do começo ao fim.'} Seguros (MIP e DFI) e taxa de administração já estão incluídos.</p>
    ${avisos.map((a) => `<div class="alerta">${esc(a)}</div>`).join('')}
    <div class="cartao"><p class="passo-n">SIMULE PELA PRESTAÇÃO</p>
      <p style="font-size:14px;color:var(--claro);margin:6px 0 10px">Mude o valor da prestação que pretende pagar por mês e veja quanto a Caixa pode financiar${obra ? '' : ' e até quanto pode ser o imóvel'}. O máximo aceito é ${r$(r.parcelaMax)} (${limitePct}% da renda).</p>
      <label class="campo"><span>R$</span><input id="nova-parcela" inputmode="numeric" autocomplete="off" value="${Math.round(r.modo === 'parcela' ? r.parcelaUsada : x.parcela).toLocaleString('pt-BR')}" aria-label="Prestação por mês"></label>
      <p class="erro" id="erro-parcela"></p>
      <div class="botoes" style="margin-top:4px"><button class="bt ouro" id="recalcular">Ver quanto consigo financiar</button></div></div>
    <div class="cartao"><p class="passo-n" style="margin-bottom:6px">OUTROS CUSTOS (ESTIMADOS)</p><ul class="lista">
      ${c.itbi ? `<li>ITBI (prefeitura)<b>${r0(c.itbi)}</b></li>` : ''}
      ${(c.registros || [['Cartório (registro)', c.cartorio]]).map(([n, v]) => `<li>${esc(n)}<b>${r0(v)}</b></li>`).join('')}
      <li>Tarifa de avaliação da Caixa<b>${r0(c.avaliacao)}</b></li>
      ${c.documentacao ? `<li>Documentação de engenharia (3G)<b>${r0(c.documentacao)}</b></li>` : ''}
      <li><span><b>Total</b></span><b>${r0(c.total)}</b></li></ul>
      ${c.cartorioAproximado ? '<p style="font-size:13px;color:var(--claro);margin-top:8px">O registro no cartório é um valor aproximado: cerca de R$ 3.500 nas Faixas 1 e 2, R$ 4.500 na Faixa 3 e R$ 5.000 na Faixa 4. O valor oficial deve ser consultado no cartório de registro.</p>' : ''}</div>
    <div class="cartao"><ul class="lista">
      <li>Juros ao ano (${d.cotista ? 'com' : 'sem'} 3 anos de FGTS)<b>${pct(r.anoPct)}</b></li>
      <li>Valor máximo na sua faixa<b>${r0(r.teto)}</b></li></ul></div>
    ${!r.semEstimativaSubsidio && x.subsidio > 0 ? '<p class="aviso">Subsídio é o desconto do governo no valor do imóvel: não é devolvido e diminui a entrada.</p>' : ''}
    ${obra && x.exemplo3G ? `<div class="cartao"><p class="passo-n">CONSTRUINDO COM A 3G ENGENHARIA</p>
      <p style="font-size:14px;color:var(--claro);margin:6px 0 8px">A 3G Engenharia cuida de todo o processo da construção. Só para você ter uma noção, veja um exemplo. Mude o tamanho da casa e o cálculo é refeito na hora:</p>
      <label class="campo"><input id="area3g" inputmode="numeric" autocomplete="off" maxlength="4" value="${area3G ?? x.exemplo3G.area}" aria-label="Tamanho da casa em metros quadrados"><span style="margin:0 0 0 8px">m²</span></label>
      <div id="exemplo3g">${exemplo3G(x)}</div>
      <p style="margin-top:6px"><a class="video" href="${VIDEO_CASA_3G}" target="_blank" rel="noopener">▶ Veja como fica uma casa construída pela 3G</a></p></div>` : ''}
    <p class="aviso">Simulação aproximada. Os valores finais dependem da análise de crédito e da avaliação do imóvel pela Caixa. O subsídio exato só sai na proposta.</p>
    <div class="botoes"><button class="bt zap" id="enviar">Aprovar meu crédito com a Vera no WhatsApp</button></div>
    <div class="botoes"><button class="bt linha" id="refazer">Refazer a simulação</button></div>`
  app.querySelectorAll('.aba').forEach((b) => b.onclick = () => { sistema = b.dataset.s; mostrar() })
  const np = document.getElementById('nova-parcela')
  mascaraDinheiro(np)
  const recalcular = () => {
    const v = soNumeros(np.value)
    if (v < 100) { document.getElementById('erro-parcela').textContent = 'Informe a prestação por mês (ex.: 900).'; return }
    const s0 = sistema
    d.modo = 'parcela'; d.parcela = v
    calcular(); sistema = s0; mostrar()
  }
  document.getElementById('recalcular').onclick = recalcular
  np.addEventListener('keydown', (e) => { if (e.key === 'Enter') recalcular() })
  const a3 = document.getElementById('area3g')
  if (a3) a3.oninput = () => {
    a3.value = a3.value.replace(/\D/g, '').slice(0, 4)
    area3G = Number(a3.value) || 0
    document.getElementById('exemplo3g').innerHTML = exemplo3G(x)
  }
  ligarBotoes()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Exemplo da 3G: metragem × preço do m², menos o que a Caixa libera para a obra; a diferença é paga 50% + 50%.
function exemplo3G(x) {
  const area = area3G ?? x.exemplo3G.area
  const precoM2 = x.exemplo3G.precoM2
  if (!(area > 0)) return '<p class="ajuda">Informe o tamanho da casa em m².</p>'
  const total = area * precoM2
  const diferenca = Math.max(0, total - x.obraCaixa)
  const metade = Math.round(diferenca / 2)
  return `<ul class="lista">
      <li>${area} m² × ${r0(precoM2)}/m² (preço 2027)<b>${r0(total)}</b></li>
      <li>A Caixa libera para a obra<b>${r0(x.obraCaixa)}</b></li>
      <li><span><b>Você completa com a 3G</b></span><b>${r0(diferenca)}</b></li></ul>
    ${diferenca > 0 ? `<p style="font-size:13.5px;color:var(--claro);margin-top:8px">Forma de pagamento: 50% na assinatura do contrato (${r0(metade)}) e 50% no habite-se e entrega das chaves (${r0(diferenca - metade)}).</p>` : '<p style="font-size:13.5px;color:var(--claro);margin-top:8px">Nesse exemplo o valor liberado pela Caixa já cobre a casa.</p>'}`
}

function mensagemWhats() {
  const nome = (lead.nome || '').split(' ')[0]
  const r = resultado
  if (r?.contato3G) return `Olá! Sou ${nome} e fiz a simulação no site da 3G Imobiliária. ${d.temFinanciamento ? 'Já tenho financiamento habitacional pela Caixa' : 'Já tenho outro imóvel na cidade'} e quero simular uma condição no SBPE. Renda familiar: ${r$(d.renda)}.`
  if (!r || !r.ok) return `Olá, Vera! Sou ${nome} e fiz a simulação do Minha Casa Minha Vida no site da 3G Imobiliária. Renda familiar: ${r$(d.renda)}. Quero ajuda para ver minha situação.`
  const x = r.sistemas[sistema]
  return [`Olá, Vera! Sou ${nome} e fiz a simulação do Minha Casa Minha Vida no site da 3G Imobiliária.`,
    `${r.programa || P.programa} • ${MODALIDADES[r.modalidade]}`,
    `Renda familiar: ${r$(r.renda)} (Faixa ${r.faixa})`,
    ...(r.modalidade === 'construcao' ? [x.terrenoProprio ? 'Terreno próprio' : `Vai comprar o terreno (Caixa paga ${r0(x.loteCaixa)}, eu pago ${r0(x.loteCliente)})`, `Para a obra: ${r0(x.obraCaixa)}`] : []),
    `${r.modalidade === 'construcao' ? 'Terreno + obra' : r.modo === 'parcela' ? 'Imóvel até' : 'Imóvel'}: ${r0(x.valorImovel)}`,
    `Financiado: ${r0(x.financiado)} • Subsídio estimado: ${r.semEstimativaSubsidio ? 'a confirmar' : r0(x.subsidio)} • Entrada: ${r0(x.entrada)}`,
    `Parcela ${sistema.toUpperCase()}: ${r$(x.parcela)} em ${r.n} meses`,
    'Quero aprovar meu crédito!'].join('\n')
}

function ligarBotoes() {
  // Recarrega a página: assim uma aba aberta há dias pega a versão nova do simulador (o nome e o WhatsApp ficam guardados).
  document.getElementById('refazer').onclick = () => { location.href = '/?r=' + Date.now() }
  document.getElementById('enviar').onclick = () => {
    gravarResultado() // guarda a opção (Price/SAC) que o cliente estava vendo
    location.href = `https://wa.me/${resultado?.contato3G ? WHATS_3G : WHATS_CREDITO}?text=${encodeURIComponent(mensagemWhats())}`
  }
}

async function carregarRegras() {
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 4000)
    const res = await fetch(FUNCAO, { signal: ctl.signal })
    if (res.ok) { const j = await res.json(); if (j?.regras?.faixas) P = { ...PARAMETROS_PADRAO, ...j.regras } }
  } catch { /* fica com a cópia de segurança */ }
  document.getElementById('regras').textContent = `Regras de ${dataBR(P.vigencia)}. ${P.fonte}`
}

if (lead.id && lead.nome) escolha(); else cadastro()
carregarRegras()
