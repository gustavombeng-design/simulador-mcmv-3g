import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faixaDaRenda, jurosAno, prazoMeses, subsidioEstimado, parcelas, financiavelPelaParcela, simularImovel, simularParcela, obraMaxima } from '../calc.js'

test('faixas e juros', () => {
  assert.equal(faixaDaRenda(2000), 1)
  assert.equal(faixaDaRenda(3200), 1)
  assert.equal(faixaDaRenda(3200.01), 2)
  assert.equal(faixaDaRenda(9600), 3)
  assert.equal(faixaDaRenda(13000.01), null)
  assert.equal(jurosAno(2000, true), 4.25)
  assert.equal(jurosAno(4200, true), 6.5)
  assert.equal(jurosAno(4200, false), 7)
  assert.equal(jurosAno(7000, false), 8.16)
})

test('prazo pela idade', () => {
  assert.equal(prazoMeses(32), 420)
  assert.equal(prazoMeses(50), 366)
  assert.equal(prazoMeses(80.5), 0)
})

test('subsídio estimado', () => {
  assert.equal(subsidioEstimado({ renda: 1500 }), 50000)
  assert.equal(subsidioEstimado({ renda: 3700 }), 1900)
  assert.equal(subsidioEstimado({ renda: 4200 }), 0)
  assert.equal(subsidioEstimado({ renda: 1500, sozinho: true }), 15000)
  assert.equal(subsidioEstimado({ renda: 3700, usado: true }), 0) // 950 < piso
})

test('parcela e conta inversa batem', () => {
  const pr = parcelas(150000, 200000, 6.5, 420)
  for (const s of ['sac', 'price']) {
    const pv = financiavelPelaParcela(pr[s], 200000, 6.5, 420, s)
    assert.ok(Math.abs(pv - 150000) < 1, `${s}: ${pv}`)
  }
  assert.ok(pr.sac > pr.price)
})

test('exemplo da pesquisa: renda 4.200, FGTS, 32 anos, imóvel novo de 200 mil', () => {
  const r = simularImovel({ renda: 4200, cotista: true, idade: 32, valorImovel: 200000 })
  assert.equal(r.ok, true)
  assert.equal(r.faixa, 2)
  assert.equal(r.anoPct, 6.5)
  assert.equal(r.subsidio, 0)
  for (const s of ['sac', 'price']) {
    const x = r.sistemas[s]
    assert.equal(x.entrada + x.financiado + x.subsidio, 200000)
    assert.ok(x.cabe, `${s} parcela ${x.parcela} > ${r.parcelaMax}`)
    assert.ok(x.financiado <= 160000)
  }
  assert.ok(r.sistemas.price.financiado >= r.sistemas.sac.financiado)
})

test('Faixa 1 com subsídio grande: entrada nunca negativa e soma fecha', () => {
  const r = simularImovel({ renda: 2000, cotista: true, idade: 25, valorImovel: 180000 })
  const x = r.sistemas.sac
  assert.ok(r.subsidio > 40000)
  assert.ok(x.entrada >= 0)
  assert.equal(x.entrada + x.financiado + x.subsidio, 180000)
  assert.ok(x.cabe)
})

test('Faixa 3 sem subsídio e imóvel acima do teto', () => {
  const ok = simularImovel({ renda: 7000, cotista: false, idade: 40, valorImovel: 300000 })
  assert.equal(ok.subsidio, 0)
  assert.equal(ok.anoPct, 8.16)
  const fora = simularImovel({ renda: 3000, cotista: true, idade: 30, valorImovel: 250000 })
  assert.equal(fora.ok, true) // agora simula com o valor real (Gustavo, 16/12/2026)
  assert.equal(fora.acimaDoTeto, true)
  const obra = simularImovel({ renda: 3000, cotista: true, idade: 30, modalidade: 'construcao', terreno: 60000, obra: 200000 })
  assert.equal(obra.foraDoTeto, true) // construção continua limitada ao teto
})

test('fora do programa', () => {
  assert.equal(simularImovel({ renda: 15000, idade: 30, valorImovel: 300000 }).ok, false)
  assert.equal(simularImovel({ renda: 3000, idade: 30, valorImovel: 150000, temImovel: true }).ok, false)
  assert.equal(simularImovel({ renda: 3000, idade: 80, valorImovel: 150000 }).ok, false)
})

test('modo parcela: respeita 30% da renda, cota e teto', () => {
  const r = simularParcela({ renda: 4200, cotista: true, idade: 32, parcela: 2000 })
  assert.equal(r.acimaDoLimite, true)
  assert.equal(r.parcelaUsada, 1260)
  for (const s of ['sac', 'price']) {
    const x = r.sistemas[s]
    assert.ok(x.parcela <= 1260.5, `${s} ${x.parcela}`)
    assert.ok(x.financiado <= 0.8 * x.valorImovel + 1)
    assert.ok(x.valorImovel <= 210000)
    assert.equal(x.entrada + x.financiado + x.subsidio, x.valorImovel)
  }
  const pouco = simularParcela({ renda: 4200, cotista: true, idade: 32, parcela: 800 })
  assert.ok(pouco.sistemas.price.valorImovel < r.sistemas.price.valorImovel)
})

test('modo parcela: dinheiro guardado não limita o imóvel, só mostra quanto falta de entrada', () => {
  const r = simularParcela({ renda: 6000, cotista: true, idade: 35, parcela: 1500, guardado: 10000 })
  const x = r.sistemas.price
  assert.ok(x.valorImovel > 200000)
  assert.equal(x.faltaEntrada, x.entrada - 10000)
})

// Simulações OFICIAIS da Caixa (Programa MCMV - Recursos FGTS), Três Marias/MG.
// Tolerância: R$ 5 na parcela, R$ 1.000 no subsídio. Novas simulações do Gustavo entram aqui.
const CAIXA = [
  { nome: '15/12/2026: renda 3.200, sem 3 anos de FGTS, só eu, 38 anos, novo de 210 mil',
    entrada: { renda: 3200, cotista: false, nascimento: '1988-05-12', hoje: '2026-12-15', sozinho: true, modalidade: 'novo', valorImovel: 210000 },
    caixa: { juros: 5.25, financiado: 168000, subsidio: 0, entrada: 42000, price: 938.93 } },
]
for (const c of CAIXA) {
  test('Caixa: ' + c.nome, () => {
    const r = simularImovel(c.entrada)
    assert.equal(r.ok, true)
    assert.equal(r.anoPct, c.caixa.juros)
    const x = r.sistemas.price
    assert.equal(x.financiado, c.caixa.financiado)
    assert.ok(Math.abs(x.subsidio - c.caixa.subsidio) <= 1000, `subsídio ${x.subsidio}`)
    assert.ok(Math.abs(x.entrada - c.caixa.entrada) <= 1000, `entrada ${x.entrada}`)
    assert.ok(Math.abs(x.parcela - c.caixa.price) <= 5, `parcela ${x.parcela} x Caixa ${c.caixa.price}`)
    assert.equal(x.custos.avaliacao, 800) // Gustavo, 16/12/2026 (o PDF da Caixa mostrava 2.520)
  })
}

test('construção em terreno próprio: terreno conta como entrada, só a obra é financiada, R$ 5.000 de documentação', () => {
  const r = simularImovel({ renda: 3000, cotista: true, idade: 30, modalidade: 'construcao', terreno: 40000, obra: 150000 })
  assert.equal(r.ok, true)
  const x = r.sistemas.price
  assert.equal(x.valorImovel, 190000)
  assert.ok(x.financiado <= 150000 && x.financiado <= 0.8 * 190000)
  assert.equal(x.entrada + x.financiado + x.subsidio + x.terreno, 190000)
  assert.equal(x.custos.documentacao, 5000)
  assert.equal(x.custos.itbi, 0)
  assert.equal(x.obraMeses, 12)
  const novo = simularImovel({ renda: 3000, cotista: true, idade: 30, modalidade: 'novo', valorImovel: 190000 })
  assert.ok(r.subsidio < novo.subsidio, 'construção tem subsídio menor')
  assert.equal(novo.sistemas.price.custos.documentacao, 0)
})

test('quem já recebeu subsídio ou tem financiamento', () => {
  assert.equal(simularImovel({ renda: 2000, idade: 30, valorImovel: 150000, jaRecebeuSubsidio: true }).subsidio, 0)
  assert.equal(simularImovel({ renda: 2000, idade: 30, valorImovel: 150000, temFinanciamento: true }).ok, false)
  const s = simularImovel({ renda: 2000, idade: 30, valorImovel: 150000, sozinho: true })
  assert.equal(s.subsidio, 0)
  assert.equal(s.semEstimativaSubsidio, true)
})

test('construção: comprando o terreno a Caixa financia terreno + obra (até 80%) e cobra ITBI sobre o total', () => {
  const base = { renda: 3200, cotista: true, nascimento: '1988-05-12', sozinho: false, modalidade: 'construcao', terreno: 60000, obra: 120000, hoje: '2026-12-16' }
  const proprio = simularImovel(base).sistemas.price
  const compra = simularImovel({ ...base, terrenoProprio: false }).sistemas.price
  assert.ok(proprio.financiado <= 120000)
  assert.equal(proprio.custos.itbi, 0)
  assert.equal(compra.financiado, 144000)
  assert.equal(compra.custos.itbi, 720 + 540) // 0,5% de 144 mil + 1,5% de 36 mil
  assert.equal(compra.entrada, 180000 - 144000 - compra.subsidio)
  assert.equal(obraMaxima(base), 150000) // teto 210 mil - terreno 60 mil
})

test('construção também vale na Faixa 4 (classe média), sem subsídio, cota 80%', () => {
  const r = simularImovel({ renda: 10000, cotista: false, nascimento: '1988-05-12', modalidade: 'construcao', terrenoProprio: false, terreno: 100000, obra: 300000, hoje: '2026-12-16' })
  assert.equal(r.ok, true)
  assert.equal(r.faixa, 4)
  assert.equal(r.subsidio, 0)
  const x = r.sistemas.price
  assert.equal(x.financiado, 320000) // 80% de 400 mil
  assert.equal(x.loteCaixa, 80000) // 80% do lote
  assert.equal(x.obraCaixa, 240000)
  assert.ok(obraMaxima({ renda: 10000, cotista: false, nascimento: '1988-05-12', terreno: 100000, hoje: '2026-12-16' }) > 0)
})

test('custos de Três Marias: ITBI 0,5% financiado + 1,5% próprio, cartório aproximado por faixa, avaliação 800', () => {
  const r = simularImovel({ renda: 3200, cotista: false, nascimento: '1988-05-12', sozinho: true, modalidade: 'novo', valorImovel: 210000, hoje: '2026-12-16' })
  const c = r.sistemas.price.custos
  assert.equal(c.itbi, 840 + 630) // exemplo do Gustavo
  assert.equal(c.cartorio, 3500) // Faixa 1/2: aproximado R$ 3.500
  assert.equal(c.cartorioAproximado, true)
  assert.equal(c.avaliacao, 800)
  const o = simularImovel({ renda: 3200, cotista: true, nascimento: '1988-05-12', modalidade: 'construcao', terreno: 60000, obra: 150000, hoje: '2026-12-16' })
  assert.equal(o.sistemas.price.custos.cartorio, 3500)
  assert.equal(o.sistemas.price.custos.itbi, 0) // terreno próprio
})

test('mais de 60 anos: sem resultado (Caixa sem seguradora para contratar)', () => {
  const base = { renda: 3200, cotista: true, sozinho: false, modalidade: 'novo', valorImovel: 200000, hoje: '2026-12-16' }
  assert.equal(simularImovel({ ...base, nascimento: '1965-01-10' }).ok, false) // 61 anos
  assert.match(simularImovel({ ...base, nascimento: '1965-01-10' }).motivo, /mais de 60 anos/)
  assert.equal(simularImovel({ ...base, nascimento: '1966-12-17' }).ok, true) // 59 anos
})

test('pela parcela, dinheiro guardado não limita o valor (caso do Gustavo: renda 5 mil, comprando terreno de 80 mil)', () => {
  const r = simularParcela({ renda: 5000, cotista: false, nascimento: '1988-05-12', sozinho: false, modalidade: 'construcao',
    terrenoProprio: false, terreno: 80000, guardado: 10000, parcela: 1500, hoje: '2026-12-16' })
  const x = r.sistemas.price
  assert.equal(r.faixa, 2)
  assert.ok(x.valorImovel >= 200000, `valor ${x.valorImovel}`)
  assert.ok(x.faltaEntrada > 0)
})

test('já tem financiamento habitacional: para e manda falar com a 3G (SBPE)', () => {
  const r = simularImovel({ renda: 3200, cotista: true, nascimento: '1988-05-12', temFinanciamento: true, modalidade: 'novo', valorImovel: 200000 })
  assert.equal(r.ok, false)
  assert.equal(r.contato3G, true)
  assert.match(r.motivo, /SBPE/)
})

test('já tem outro imóvel na cidade: mesmo tratamento (3G, SBPE)', () => {
  const r = simularImovel({ renda: 3200, cotista: true, nascimento: '1988-05-12', temImovel: true, modalidade: 'novo', valorImovel: 200000 })
  assert.equal(r.contato3G, true)
  assert.match(r.motivo, /SBPE/)
})

test('construção: exemplo do Gustavo (lote 60 mil, total 210 mil, renda 3.500, sem FGTS)', () => {
  const r = simularImovel({ renda: 3500, cotista: false, nascimento: '1988-05-12', sozinho: true, modalidade: 'construcao',
    terrenoProprio: false, terreno: 60000, obra: 150000, hoje: '2026-12-16' })
  const x = r.sistemas.price
  assert.equal(x.financiado, 168000)
  assert.equal(x.loteCaixa, 48000) // Caixa paga 80% do lote
  assert.equal(x.loteCliente, 12000) // 20% direto ao vendedor
  assert.equal(x.obraCaixa, 120000)
  assert.equal(x.exemplo3G.total, 155000) // 50 m² x 3.100
  assert.equal(x.exemplo3G.diferenca, 35000)
})

test('arredonda para baixo em mil cheio e cartório da Faixa 4 é R$ 5.000', () => {
  const r = simularParcela({ renda: 10000, cotista: false, nascimento: '1988-05-12', modalidade: 'construcao', terrenoProprio: false, terreno: 80000, parcela: 3000, hoje: '2026-12-16' })
  for (const s of ['price', 'sac']) {
    const x = r.sistemas[s]
    assert.equal(x.valorImovel % 1000, 0)
    assert.equal(x.financiado % 1000, 0)
    assert.equal(x.loteCliente, 16000)
    assert.equal(x.custos.cartorio, 5000)
  }
})

test('subsídio estimado sai em mil cheio, para baixo', () => {
  for (const renda of [2000, 2700, 3300, 4000]) {
    const r = simularImovel({ renda, cotista: true, nascimento: '1990-01-01', modalidade: 'novo', valorImovel: 187350, hoje: '2026-12-16' })
    assert.equal(r.subsidio % 1000, 0)
    for (const s of ['price', 'sac']) assert.equal(r.sistemas[s].subsidio % 1000, 0)
  }
})

test('imóvel novo acima do teto: simula com o valor real, financia sobre o teto e o resto é entrada', () => {
  const r = simularImovel({ renda: 3400, cotista: true, nascimento: '1990-01-01', modalidade: 'novo', valorImovel: 250000, hoje: '2026-12-16' })
  assert.equal(r.ok, true)
  assert.equal(r.acimaDoTeto, true)
  for (const s of ['price', 'sac']) {
    const x = r.sistemas[s]
    assert.equal(x.valorImovel, 250000)
    assert.ok(x.financiado <= 0.8 * 210000)
    assert.equal(x.subsidio, 0)
    assert.equal(x.entrada, 250000 - x.financiado)
  }
})
