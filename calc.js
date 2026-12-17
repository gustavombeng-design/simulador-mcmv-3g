// Conta do Simulador MCMV da 3G Imobiliária. Regra pura: sem tela, sem banco.
// Os parâmetros vêm da tabela mcmv_parametros (Supabase). PARAMETROS_PADRAO é a cópia
// de segurança, usada quando o banco não responde. Juros da tabela são nominais ao ano:
// a taxa do mês é a nominal / 12 (como a Caixa faz); o efetivo ao ano é (1 + i)^12 - 1.

export const PARAMETROS_PADRAO = {
  vigencia: '2026-12-16',
  programa: 'Programa Minha Casa, Minha Vida - Recursos FGTS',
  fonte: 'Ministério das Cidades (28/10/2026), Portaria MCID 333/2026 e Manual FGTS (12/11/2026). Conferir no simulador da Caixa.',
  faixas: [
    { faixa: 1, ate: 3200 },
    { faixa: 2, ate: 5000 },
    { faixa: 3, ate: 9600 },
    { faixa: 4, ate: 13000 },
  ],
  // Sudeste. cotista = 3 anos ou mais de FGTS.
  juros: [
    { ate: 2160, cotista: 4.25, nao: 4.75 },
    { ate: 2850, cotista: 4.5, nao: 5.0 },
    { ate: 3200, cotista: 4.75, nao: 5.25 },
    { ate: 3500, cotista: 5.0, nao: 5.5 },
    { ate: 4000, cotista: 5.5, nao: 6.0 },
    { ate: 5000, cotista: 6.5, nao: 7.0 },
    { ate: 9600, cotista: 7.66, nao: 8.16 },
    { ate: 13000, cotista: 10.0, nao: 10.0 },
  ],
  // Teto do imóvel por faixa em Três Marias/MG (F1 e F2: município < 100 mil hab., a confirmar).
  teto: { 1: 210000, 2: 210000, 3: 400000, 4: 600000 },
  subsidio: {
    maximo: 55000,
    rendaPlena: 1750, valorPleno: 50000, // até essa renda, subsídio cheio da curva
    rendaFim: 3700, valorFim: 1900, // cai em linha reta até aqui
    rendaCorte: 4000, // acima disso, sem subsídio
    piso: 1500, // abaixo disso não é concedido
    fatorSozinho: 0.3, // pessoa sozinha: -70%
    fatorUsado: 0.5, // imóvel usado: -50% (aproximado)
    // Quem compra sozinho (sem outro comprador nem dependente): a Caixa deu R$ 0 com renda de R$ 3.200
    // (simulação oficial de 15/12/2026). Até calibrar com mais casos, o app não estima subsídio para essa pessoa.
    sozinhoSemEstimativa: true,
  },
  // Construção (Gustavo, 16/12/2026): a Caixa paga 80% do lote; o resto do financiamento vai para a obra.
  // Exemplo com a 3G Engenharia: casa de 50 m² a R$ 3.100/m² (preço 2027), 50% na assinatura e 50% no habite-se.
  construcao: { fatorSubsidio: 0.8, mesesObra: 12, cotaLote: 0.8, precoM2_3G: 3100, areaExemplo: 50 }, // construção em terreno próprio: subsídio -20%
  cota: { padrao: 0.8, faixa4Usado: 0.6 },
  cartorioAproximado: { 1: 3500, 2: 3500, 3: 4500, 4: 5000 }, // fora de custos: o banco substitui custos inteiro
  prazoMaxMeses: 420,
  idadeMaxMeses: 80 * 12 + 6, // idade + prazo até 80 anos e 6 meses
  comprometimento: 0.3,
  idadeMaximaContratacao: 60, // acima disso o simulador não dá resultado (sem seguradora na Caixa, 16/12/2026)
  // MIP: % ao mês do saldo, pela idade. 36-40 e 41-45 conferidos na simulação oficial da Caixa (15/12/2026);
  // as outras faixas são estimativa até chegarem mais simulações. DFI: % ao mês do valor do imóvel.
  seguros: {
    mipPorIdade: [
      { ate: 30, taxa: 0.0001 }, { ate: 35, taxa: 0.00012 }, { ate: 40, taxa: 0.0001439 }, { ate: 45, taxa: 0.000244 },
      { ate: 50, taxa: 0.00034 }, { ate: 55, taxa: 0.00048 }, { ate: 60, taxa: 0.00065 }, { ate: 65, taxa: 0.00085 }, { ate: 81, taxa: 0.0011 },
    ],
    dfiMes: 0.000071, taxaAdm: 25,
  },
  // Cartório: Tabela 4 de emolumentos de MG 2026, item 5.e (registro com conteúdo financeiro), total ao usuário com
  // ISSQN 5% (emolumentos + TFJ). Averbação da construção = metade (item 1.j). Primeiro imóvel pelo SFH/MCMV: 50% de
  // desconto (Lei 6.015/73 art. 290 e Lei MG 15.424/2004). Fonte: registrodeimoveisonline.com.br (tabela MG 2026).
  // ITBI de Três Marias (Gustavo, 16/12/2026): 0,5% da parte financiada + 1,5% da parte com recurso próprio.
  // Tarifa de avaliação da Caixa: R$ 800 (Gustavo, 16/12/2026).
  custos: { itbiFinanciado: 0.005, itbiProprio: 0.015, tarifaAvaliacao: 800, documentacaoConstrucao: 5000, descontoPrimeiroImovel: 0.5,
    registroMG: [[1400, 227.95], [2720, 371.84], [5440, 538.85], [7000, 745.98], [14000, 994.78], [28000, 1285.21],
      [42000, 1616.57], [56000, 1989.94], [70000, 2404.60], [105000, 3026.34], [140000, 3839.67], [175000, 4106.03],
      [210000, 4372.88], [280000, 4914.86], [350000, 5050.25], [420000, 5186.26], [560000, 5677.78], [700000, 5989.84],
      [840000, 6302.53], [1120000, 7046.73]] },
}

const r2 = (v) => Math.round(v * 100) / 100

export function faixaDaRenda(renda, p = PARAMETROS_PADRAO) {
  const f = p.faixas.find((x) => renda <= x.ate)
  return f ? f.faixa : null
}

export function jurosAno(renda, cotista, p = PARAMETROS_PADRAO) {
  const j = p.juros.find((x) => renda <= x.ate)
  if (!j) return null
  return cotista ? j.cotista : j.nao
}

export const taxaMes = (anoPct) => anoPct / 100 / 12
export const efetivoAno = (anoPct) => (Math.pow(1 + taxaMes(anoPct), 12) - 1) * 100

export function prazoMeses(idade, p = PARAMETROS_PADRAO) {
  const sobra = p.idadeMaxMeses - Math.round(idade * 12)
  return Math.max(0, Math.min(p.prazoMaxMeses, sobra))
}

// Subsídio estimado (o valor exato só sai na proposta da Caixa).
export function subsidioEstimado({ renda, sozinho = false, usado = false }, p = PARAMETROS_PADRAO) {
  const s = p.subsidio
  if (renda > s.rendaCorte) return 0
  let v
  if (renda <= s.rendaPlena) v = s.valorPleno
  else if (renda >= s.rendaFim) v = s.valorFim
  else v = s.valorPleno - ((renda - s.rendaPlena) / (s.rendaFim - s.rendaPlena)) * (s.valorPleno - s.valorFim)
  if (sozinho) v *= s.fatorSozinho
  if (usado) v *= s.fatorUsado
  v = Math.min(v, s.maximo)
  return v < s.piso ? 0 : Math.round(v)
}

export function mipDaIdade(idade, p = PARAMETROS_PADRAO) {
  const t = p.seguros.mipPorIdade
  if (!t) return p.seguros.mipMes ?? 0.00025
  return (t.find((x) => idade <= x.ate) || t.at(-1)).taxa
}

// Idade em anos (com fração) na data de hoje, a partir de 'AAAA-MM-DD'.
export function idadeDe(nascimento, hoje = new Date()) {
  const [a, m, d] = String(nascimento).split('-').map(Number)
  if (!a || !m || !d) return null
  let anos = hoje.getFullYear() - a
  const fez = hoje.getMonth() + 1 > m || (hoje.getMonth() + 1 === m && hoje.getDate() >= d)
  if (!fez) anos--
  const ultimo = new Date(hoje.getFullYear() - (fez ? 0 : 1), m - 1, d)
  return anos + Math.min(0.999, (hoje - ultimo) / (365.25 * 864e5))
}

// Parcela total do 1º mês (amortização + juros + seguros + taxa), e a última no SAC.
export function parcelas(financiado, valorImovel, anoPct, n, p = PARAMETROS_PADRAO, idade = 35) {
  const i = taxaMes(anoPct)
  const { dfiMes, taxaAdm } = p.seguros
  const mipMes = mipDaIdade(idade, p)
  const extras = mipMes * financiado + dfiMes * valorImovel + taxaAdm
  const fatorPrice = i === 0 ? 1 / n : i / (1 - Math.pow(1 + i, -n))
  const amort = financiado / n
  return {
    price: r2(financiado * fatorPrice + extras),
    sac: r2(amort + financiado * i + extras),
    sacUltima: r2(amort * (1 + i) + mipMes * amort + dfiMes * valorImovel + taxaAdm),
  }
}

// Quanto dá para financiar com uma parcela total (já com seguros e taxa).
export function financiavelPelaParcela(parcela, valorImovel, anoPct, n, sistema, p = PARAMETROS_PADRAO, idade = 35) {
  const i = taxaMes(anoPct)
  const { dfiMes, taxaAdm } = p.seguros
  const mipMes = mipDaIdade(idade, p)
  const livre = parcela - dfiMes * valorImovel - taxaAdm
  if (livre <= 0 || n <= 0) return 0
  const fator = sistema === 'price' ? (i === 0 ? 1 / n : i / (1 - Math.pow(1 + i, -n))) : 1 / n + i
  return livre / (fator + mipMes)
}

export const MODALIDADES = { novo: 'Imóvel novo', usado: 'Imóvel usado', construcao: 'Aquisição de terreno e construção ou construção em terreno próprio' }

function base(d, p) {
  const renda = Number(d.renda) || 0
  if (renda <= 0) return { ok: false, motivo: 'Informe a renda familiar.' }
  if (d.temImovel) return { ok: false, contato3G: true, motivo: 'Quem já tem outro imóvel na mesma cidade não pode financiar pelo Minha Casa Minha Vida, e este simulador é só para o MCMV. Por isso não é possível continuar a simulação. Entre em contato com a 3G Engenharia para simular uma condição específica no SBPE.' }
  if (d.temFinanciamento) return { ok: false, contato3G: true, motivo: 'Quem já tem financiamento habitacional pela Caixa não pode fazer outro pelo Minha Casa Minha Vida, e este simulador é só para o MCMV. Por isso não é possível continuar a simulação. Entre em contato com a 3G Engenharia para simular uma condição específica no SBPE.' }
  const faixa = faixaDaRenda(renda, p)
  if (!faixa) return { ok: false, motivo: `O Minha Casa Minha Vida vai até R$ ${p.faixas.at(-1).ate.toLocaleString('pt-BR')} de renda familiar. Fale com a Vera, da aprovação de crédito: dá para simular outras linhas da Caixa.` }
  const idade = d.nascimento ? idadeDe(d.nascimento, d.hoje ? new Date(d.hoje + 'T12:00:00') : new Date()) : Number(d.idade) || 0
  if (!idade || idade < 18) return { ok: false, motivo: 'Informe a data de nascimento de quem vai entrar no financiamento.' }
  // Gustavo, 16/12/2026: hoje a Caixa não está contratando para quem tem mais de 60 anos (sem seguradora que aceite).
  if (idade > (p.idadeMaximaContratacao ?? 60)) return { ok: false, motivo: `No momento a Caixa não está autorizando financiamento imobiliário para pessoas com mais de ${p.idadeMaximaContratacao ?? 60} anos, porque não há seguro que aceite fazer a contratação. O melhor caminho para seguir com a aprovação de crédito é fazer a simulação com outra pessoa com menos de 50 anos como compradora. Fale com a Vera, da aprovação de crédito, para ver como fazer.` }
  const n = prazoMeses(idade, p)
  if (n < 12) return { ok: false, motivo: 'Pela idade informada, o prazo fica curto demais para o financiamento. Fale com a Vera, da aprovação de crédito, para ver outra composição de renda.' }
  const modalidade = MODALIDADES[d.modalidade] ? d.modalidade : (d.usado ? 'usado' : 'novo')
  const usado = modalidade === 'usado'
  // Faixa 4 (classe média) também tem construção e aquisição de terreno e construção (Caixa, 05/05/2025), juros 10% a.a. e cota de 80%.
  const anoPct = jurosAno(renda, !!d.cotista, p)
  const teto = p.teto[faixa]
  const cota = faixa === 4 && usado ? p.cota.faixa4Usado : p.cota.padrao
  let subsidio = 0
  let semEstimativaSubsidio = false
  if (faixa <= 2 && !d.jaRecebeuSubsidio) {
    if (d.sozinho && p.subsidio.sozinhoSemEstimativa) semEstimativaSubsidio = true
    else {
      subsidio = subsidioEstimado({ renda, sozinho: !!d.sozinho, usado }, p)
      if (modalidade === 'construcao') subsidio = Math.round(subsidio * (p.construcao?.fatorSubsidio ?? 0.8))
      subsidio = Math.floor(subsidio / 1000) * 1000 // Gustavo, 16/12/2026: subsídio também em mil cheio, para baixo
    }
  }
  const parcelaMax = r2(renda * p.comprometimento)
  // Construção: com terreno próprio, o terreno conta como entrada e a Caixa financia só a obra.
  // Comprando o terreno (aquisição de terreno e construção), a Caixa financia até a cota de terreno + obra.
  const valorTerreno = modalidade === 'construcao' ? Number(d.terreno) || 0 : 0
  const terrenoProprio = modalidade === 'construcao' && d.terrenoProprio !== false
  const terreno = terrenoProprio ? valorTerreno : 0
  const guardado = (Number(d.guardado) || 0) + (Number(d.fgts) || 0)
  return { ok: true, renda, faixa, n, idade, anoPct, efetivo: r2(efetivoAno(anoPct)), teto, cota, subsidio, semEstimativaSubsidio,
    parcelaMax, modalidade, terreno, valorTerreno, terrenoProprio, guardado, recursos: guardado + terreno, programa: p.programa }
}

function custosExtras(valor, financiado, b, p) {
  const c = p.custos
  const construcao = b.modalidade === 'construcao'
  // ITBI sobre o valor total: 0,5% do financiado + 1,5% do resto (recurso próprio). Terreno próprio não tem compra.
  const semCompra = construcao && b.terrenoProprio
  const itbi = semCompra ? 0 : Math.round(financiado * (c.itbiFinanciado ?? 0.005) + Math.max(0, valor - financiado) * (c.itbiProprio ?? 0.015))
  const cartorio = registros(valor, financiado, b, p)
  const avaliacao = c.tarifaAvaliacao ?? 0
  const documentacao = construcao ? (c.documentacaoConstrucao ?? 0) : 0
  return { itbi, cartorio: cartorio.total, registros: cartorio.itens, cartorioAproximado: !!cartorio.aproximado, avaliacao, documentacao, total: itbi + cartorio.total + avaliacao + documentacao }
}

// Valor de um registro pela tabela de MG (faixa do valor do título).
export function registroMG(valor, p = PARAMETROS_PADRAO) {
  const t = p.custos.registroMG
  if (!t?.length || !(valor > 0)) return 0
  const f = t.find(([ate]) => valor <= ate)
  return f ? f[1] : t.at(-1)[1]
}

// Cartório de Três Marias (Gustavo, 16/12/2026): um registro do contrato sobre o valor total do imóvel
// (na construção, terreno + obra, como casa pronta), com o desconto do primeiro imóvel.
// Gustavo, 16/12/2026: mostrar um valor aproximado por faixa (F1/F2 3.500, F3 4.500, F4 5.000), com nota de que
// o valor oficial é o do cartório de registro. Sem a tabela por faixa, cai no cálculo pela tabela de MG.
function registros(valor, financiado, b, p) {
  const fixo = p.cartorioAproximado?.[b.faixa]
  if (fixo) return { itens: [['Registro no cartório (aproximado)', fixo]], total: fixo, aproximado: true }
  const desc = 1 - (p.custos.descontoPrimeiroImovel ?? 0)
  const itens = [['Registro do contrato no cartório', Math.round(registroMG(valor, p) * desc)]]
  return { itens, total: itens[0][1] }
}

function montar(b, valor, financiado, sistema, p, extra = {}) {
  const obra = b.modalidade === 'construcao' ? Math.max(0, valor - b.valorTerreno) : null
  let fin = Math.max(0, Math.floor(financiado))
  if (obra !== null && b.terrenoProprio) fin = Math.min(fin, Math.floor(obra)) // terreno próprio: a Caixa financia só a obra
  fin = Math.floor(fin / 1000) * 1000 // Gustavo, 16/12/2026: financiado sempre em mil cheio, para baixo
  const subsidio = Math.floor(Math.min(b.subsidio, Math.max(0, valor - fin - b.terreno)) / 1000) * 1000
  // Entrada em dinheiro: o que falta depois do financiamento, do subsídio e do terreno (na construção).
  const entrada = Math.max(0, Math.round(valor - fin - subsidio - b.terreno))
  const pr = parcelas(fin, valor, b.anoPct, b.n, p, b.idade)
  const parcela = sistema === 'price' ? pr.price : pr.sac
  const r = {
    sistema, valorImovel: Math.round(valor), financiado: fin, subsidio, entrada, terreno: b.valorTerreno, terrenoProprio: b.terrenoProprio, obra: obra === null ? null : Math.round(obra),
    parcela, ultima: sistema === 'sac' ? pr.sacUltima : pr.price,
    comprometimento: r2(parcela / b.renda), cabe: parcela <= b.parcelaMax + 0.01,
    faltaEntrada: Math.max(0, entrada - b.guardado),
    custos: custosExtras(valor, fin, b, p), ...extra,
  }
  if (obra !== null) {
    // Durante a obra a prestação já é cobrada sobre o valor liberado e cresce a cada medição até a parcela cheia
    // (regra informada pelo Gustavo em 16/12/2026: "só juros na obra" valeu apenas na pandemia).
    r.obraMeses = p.construcao?.mesesObra ?? 12
    // Para onde vai o dinheiro: lote (Caixa paga até 80%, o cliente paga o resto direto ao vendedor) e obra.
    const k = p.construcao || {}
    const loteCaixa = b.terrenoProprio ? 0 : Math.min(fin, Math.round(b.valorTerreno * (k.cotaLote ?? 0.8)))
    r.loteCaixa = loteCaixa
    r.loteCliente = b.terrenoProprio ? 0 : Math.max(0, Math.round(b.valorTerreno - loteCaixa))
    r.obraCaixa = Math.max(0, fin - loteCaixa) + subsidio
    const area = k.areaExemplo ?? 50
    const precoM2 = k.precoM2_3G ?? 3100
    const total = area * precoM2
    const diferenca = Math.max(0, total - r.obraCaixa)
    r.exemplo3G = { area, precoM2, total, diferenca, metade: Math.round(diferenca / 2) }
  }
  return r
}

// Modo 1: o cliente tem um imóvel em vista (ou, na construção, o terreno e o orçamento da obra).
export function simularImovel(d, p = PARAMETROS_PADRAO) {
  const b = base(d, p)
  if (!b.ok) return b
  const valor = b.modalidade === 'construcao' ? (Number(d.terreno) || 0) + (Number(d.obra) || 0) : Number(d.valorImovel) || 0
  if (b.modalidade === 'construcao' && !(Number(d.obra) > 0)) return { ok: false, motivo: 'Informe o valor da obra (orçamento da construção).' }
  if (valor <= 0) return { ok: false, motivo: 'Informe o valor do imóvel.' }
  const geral = { ...b, modo: 'imovel' }
  // Gustavo, 16/12/2026: em imóvel novo ou usado, simular com o valor real do imóvel. Acima do teto da faixa
  // a Caixa financia pela cota sobre o teto (e a renda), sem subsídio, e o resto vira entrada.
  const acimaDoTeto = valor > b.teto && b.modalidade !== 'construcao'
  if (acimaDoTeto) { b.subsidio = 0; b.semEstimativaSubsidio = false }
  if (valor > b.teto && !acimaDoTeto) {
    return { ...geral, ok: false, foraDoTeto: true,
      motivo: `Na Faixa ${b.faixa}, o ${b.modalidade === 'construcao' ? 'terreno mais a obra pode' : 'imóvel pode'} ir até R$ ${b.teto.toLocaleString('pt-BR')} em Três Marias. Simule um valor até esse limite ou fale com a Vera, da aprovação de crédito.` }
  }
  const sistemas = {}
  for (const s of ['sac', 'price']) {
    const pelaRenda = financiavelPelaParcela(b.parcelaMax, valor, b.anoPct, b.n, s, p, b.idade)
    const semRenda = Math.min(b.cota * Math.min(valor, b.teto), valor - b.subsidio - b.terreno, b.terrenoProprio ? valor - b.terreno : Infinity)
    sistemas[s] = montar(b, valor, Math.min(semRenda, pelaRenda), s, p, { limitadoPelaRenda: pelaRenda < semRenda })
  }
  return { ...geral, subsidio: b.subsidio, semEstimativaSubsidio: b.semEstimativaSubsidio, acimaDoTeto, sistemas }
}

// Modo 2: o cliente diz a parcela que quer pagar; o app acha o financiado e o imóvel máximos.
export function simularParcela(d, p = PARAMETROS_PADRAO) {
  const b = base(d, p)
  if (!b.ok) return b
  const desejada = Number(d.parcela) || 0
  if (desejada <= 0) return { ok: false, motivo: 'Informe a parcela que quer pagar.' }
  const usada = Math.min(desejada, b.parcelaMax)
  // Só o terreno próprio limita o valor pela entrada (ele já é a entrada). O dinheiro guardado não limita:
  // o app mostra o máximo que a renda permite e avisa quanto falta para a entrada (bug de 16/12/2026:
  // renda 5 mil + R$ 10 mil guardados davam só R$ 50 mil de terreno + obra).
  const informouRecursos = b.terrenoProprio
  const sistemas = {}
  for (const s of ['sac', 'price']) {
    let valor = 150000
    let fin = 0
    for (let k = 0; k < 8; k++) { // o seguro DFI depende do valor do imóvel: poucas voltas bastam
      const pv = financiavelPelaParcela(usada, valor, b.anoPct, b.n, s, p, b.idade)
      let v = informouRecursos
        ? Math.min(pv + b.subsidio + b.recursos, (b.subsidio + b.recursos) / (1 - b.cota))
        : Math.max(pv / b.cota, pv + b.subsidio)
      v = Math.floor(Math.min(v, b.teto) / 1000) * 1000 // mil cheio para baixo (Gustavo, 16/12/2026): nunca valor quebrado
      fin = Math.min(pv, b.cota * v, v - b.subsidio - b.terreno)
      valor = v
    }
    sistemas[s] = montar(b, valor, fin, s, p, { limitadoPeloTeto: valor >= b.teto - 1 })
  }
  return { ...b, modo: 'parcela', desejada, parcelaUsada: usada, acimaDoLimite: desejada > b.parcelaMax, sistemas }
}

// Maior valor de obra que a renda permite (Price, parcela no limite de 30%), sem passar do teto da faixa.
// Serve para deixar a pergunta da obra já preenchida; o cliente só confirma ou muda.
export function obraMaxima(d, p = PARAMETROS_PADRAO) {
  const b = base({ ...d, modalidade: 'construcao' }, p)
  if (!b.ok) return 0
  const r = simularParcela({ ...d, modalidade: 'construcao', parcela: b.parcelaMax }, p)
  if (!r.ok) return 0
  const obra = r.sistemas.price.valorImovel - b.valorTerreno
  return Math.max(0, Math.floor(obra / 1000) * 1000)
}
