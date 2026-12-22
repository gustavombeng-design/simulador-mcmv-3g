# Simulador Minha Casa Minha Vida — 3G Imobiliária

Página pública, sem login, onde o cliente simula o financiamento do Programa Minha Casa, Minha Vida (recursos FGTS, Caixa) com as regras de Três Marias/MG.
O simulador cobre imóvel novo, imóvel usado e construção (terreno próprio, ou compra do terreno junto com a construção).

No ar em: https://simulador.3gimobiliaria.com.br

## Arquivos

São arquivos estáticos, sem build e sem dependências.

- `index.html`: a página.
- `estilo.css`: o visual.
- `app.js`: telas, perguntas, resultado e WhatsApp.
- `calc.js`: toda a conta (faixas, juros, subsídio estimado, Price/SAC, seguros, custos). Não depende da tela.
- `vercel.json`: cabeçalhos de cache e de segurança (CSP).
- `tests/calc.test.mjs`: testes da conta.

## Rodar no computador

```bash
python3 -m http.server 8765    # depois abra http://127.0.0.1:8765
node --test tests/calc.test.mjs # todos precisam passar antes de publicar
```

## De onde vêm as regras

A página chama a Edge Function `simulador` (endereço em `app.js`):

- **GET** devolve as regras vigentes (faixas, juros, tetos, custos).
- Se a função não responder, vale o `PARAMETROS_PADRAO` de `calc.js`.

Os leads (nome, WhatsApp e resumo da simulação) são gravados pela mesma função, via POST. Eles ficam no sistema interno da 3G, que não está neste repositório. A página não tem nenhuma chave: o banco só aceita gravar por essa função.

## Regras de negócio

Valores, faixas, textos e regras foram definidos por Gustavo Mendes Borges (3G Engenharia & Imobiliária). **Não mude sem falar com ele.**

## Como colocar no site 3gimobiliaria.com.br

1. **Recomendado:** um botão ou link para `https://simulador.3gimobiliaria.com.br`. Não precisa mudar nada aqui.
2. **Dentro de uma página do site (iframe):** hoje está bloqueado por `frame-ancestors 'none'` no `vercel.json`. Essa liberação só é feita a pedido do Gustavo.

## Contribuindo

Trabalhe numa branch e abra um pull request para a `main`. O Gustavo aprova antes de entrar.

Quem usa o Claude Code aqui tem uma trava em `.claude/`: ela barra comandos do Git que apagam ou sobrescrevem código (push forçado, `reset --hard`, `clean -f`). O `git push` normal passa. Precisa do Node instalado.

## Licença

O código está sob a licença MIT (veja `LICENSE`). O nome, a logo e a marca 3G Engenharia & Imobiliária (`logo-3g.webp`, `icone-192.png`) **não** fazem parte da licença e não podem ser usados em outros projetos.
