// Trava de segurança do Git para o Claude Code (hook PreToolUse).
// Barra só o comando que apaga ou sobrescreve código. O envio normal (git push) passa.
// Lê o comando como o terminal leria, então citar "git push --force" num texto não bloqueia.
// Adaptado de git-guardrails-claude-code, de Matt Pocock (MIT):
// https://github.com/mattpocock/skills/tree/main/skills/misc/git-guardrails-claude-code
// É proteção contra descuido, não contra má-fé: não vê apelidos do git, scripts nem comandos montados com variáveis.
import { readFileSync } from 'node:fs'

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash'])
const PREFIXOS = new Set(['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'timeout', 'nice', 'xargs'])
const PALAVRAS_DO_SHELL = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{'])
const GIT_COM_VALOR = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env'])
const TUDO = new Set(['.', './', ':/', ':/*', '*'])

const nome = (p = '') => p.split(/[\\/]/).pop().replace(/\.exe$/i, '')

// Separa o texto em comandos: [{ palavras, entradas }], onde entradas são os textos de <<EOF.
function separar(texto) {
  const comandos = []

  function ler(i, fim) {
    let palavras = []
    let entradas = []
    let palavra = null
    let pularProxima = false
    const heredocs = []

    const fechaPalavra = () => {
      if (palavra === null) return
      if (pularProxima) pularProxima = false
      else palavras.push(palavra)
      palavra = null
    }
    const fechaComando = () => {
      fechaPalavra()
      if (palavras.length) comandos.push({ palavras, entradas })
      palavras = []
      entradas = []
      pularProxima = false
    }
    // $( ), $(( )) ou crase a partir de i; devolve a posição seguinte, ou i se não for nenhum deles.
    const substituicao = (i) => {
      if (texto.startsWith('$((', i)) {
        const f = texto.indexOf('))', i)
        return f < 0 ? texto.length : f + 2
      }
      if (texto.startsWith('$(', i)) return ler(i + 2, ')')
      if (texto[i] === '`') {
        const f = texto.indexOf('`', i + 1)
        comandos.push(...separar(texto.slice(i + 1, f < 0 ? undefined : f)))
        return f < 0 ? texto.length : f + 1
      }
      return i
    }

    while (i < texto.length) {
      const c = texto[i]
      if (c === fim) {
        fechaComando()
        return i + 1
      }
      const depois = substituicao(i)
      if (depois > i) {
        palavra ??= ''
        i = depois
      } else if (c === '\\') {
        if (texto[i + 1] !== '\n') palavra = (palavra ?? '') + (texto[i + 1] ?? '')
        i += 2
      } else if (c === "'") {
        const f = texto.indexOf("'", i + 1)
        palavra = (palavra ?? '') + texto.slice(i + 1, f < 0 ? undefined : f)
        i = f < 0 ? texto.length : f + 1
      } else if (c === '"') {
        palavra ??= ''
        i++
        while (i < texto.length && texto[i] !== '"') {
          const d = substituicao(i)
          if (d > i) i = d
          else {
            if (texto[i] === '\\') i++
            palavra += texto[i++] ?? ''
          }
        }
        i++
      } else if (c === '#' && palavra === null) {
        while (i < texto.length && texto[i] !== '\n') i++
      } else if (c === '\n') {
        const donas = entradas
        fechaComando()
        i++
        for (const { marca, comTab } of heredocs.splice(0)) {
          const corpo = []
          while (i < texto.length) {
            const f = texto.indexOf('\n', i)
            const linha = texto.slice(i, f < 0 ? undefined : f)
            i = f < 0 ? texto.length : f + 1
            if ((comTab ? linha.replace(/^\t+/, '') : linha) === marca) break
            corpo.push(linha)
          }
          donas.push(corpo.join('\n'))
        }
      } else if (/\s/.test(c)) {
        fechaPalavra()
        i++
      } else if (texto.startsWith('<<', i) && texto[i + 2] !== '<') {
        fechaPalavra()
        const m = /^<<(-?)[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|\\?([^\s;&|<>()]+))/.exec(texto.slice(i))
        if (m) heredocs.push({ marca: m[2] ?? m[3] ?? m[4], comTab: m[1] === '-' })
        i += m ? m[0].length : 2
      } else if (c === '<' || c === '>' || (c === '&' && texto[i + 1] === '>')) {
        if (/^\d+$/.test(palavra ?? '')) palavra = null
        fechaPalavra()
        i += /^[<>&|]+/.exec(texto.slice(i))[0].length
        if (texto[i] === '(') i = ler(i + 1, ')')
        else pularProxima = true
      } else if (c === ';' || c === '&' || c === '|') {
        fechaComando()
        i++
      } else if (c === '(') {
        fechaComando()
        i = ler(i + 1, ')')
      } else {
        palavra = (palavra ?? '') + c
        i++
      }
    }
    fechaComando()
    return i
  }

  ler(0, null)
  return comandos
}

// Diz se a lista de argumentos tem a opção curta (também junto, como em -fd) ou longa.
// comValor: letras que levam um valor grudado; o que vem depois delas não é opção.
function leitorDeOpcoes(args, comValor = '') {
  const corte = args.indexOf('--')
  const opcoes = (corte < 0 ? args : args.slice(0, corte)).filter((a) => a.startsWith('-'))
  const letras = new Set()
  for (const o of opcoes) {
    if (o.startsWith('--')) continue
    for (const l of o.slice(1)) {
      letras.add(l)
      if (comValor.includes(l)) break
    }
  }
  return (...nomes) =>
    nomes.some((n) => (n.length === 1 ? letras.has(n) : opcoes.some((o) => o === n || o.startsWith(`${n}=`))))
}

// Devolve o que o comando git destruiria, ou null se for seguro.
function perigoDoGit(palavras) {
  let i = 0
  while (palavras[i]?.startsWith('-')) i += GIT_COM_VALOR.has(palavras[i]) ? 2 : 1
  const [sub, ...args] = palavras.slice(i)
  const soltos = args.filter((a) => !a.startsWith('-'))
  const pegaTudo = soltos.some((a) => TUDO.has(a))

  if (sub === 'push') {
    const tem = leitorDeOpcoes(args, 'o')
    if (tem('n', '--dry-run')) return null
    if (tem('f', '--force', '--force-with-lease') || soltos.some((a) => a.startsWith('+')))
      return 'sobrescreve o código que está no GitHub'
    if (tem('d', '--delete', '--mirror', '--prune') || soltos.some((a) => /^:./.test(a)))
      return 'apaga ramos no GitHub'
  }
  if (sub === 'reset' && leitorDeOpcoes(args)('--hard', '--merge')) return 'descarta alterações não salvas'
  if (sub === 'clean') {
    const tem = leitorDeOpcoes(args, 'e')
    if (tem('f', '--force') && !tem('n', '--dry-run')) return 'apaga arquivos que ainda não foram salvos no Git'
  }
  if (sub === 'checkout' || sub === 'switch') {
    if (pegaTudo || leitorDeOpcoes(args, 'bBcC')('f', '--force', '--discard-changes'))
      return 'descarta alterações não salvas'
  }
  if (sub === 'restore' && pegaTudo) {
    const tem = leitorDeOpcoes(args, 's')
    if (!tem('S', '--staged') || tem('W', '--worktree')) return 'descarta alterações não salvas'
  }
  if (sub === 'stash' && ['drop', 'clear'].includes(args[0])) return 'apaga alterações guardadas'
  if (sub === 'branch') {
    const tem = leitorDeOpcoes(args, 'u')
    if (tem('D') || (tem('d', '--delete') && tem('f', '--force')))
      return 'apaga um ramo sem conferir se o código já foi incorporado'
  }
  return null
}

function perigo(texto) {
  for (const { palavras, entradas } of separar(texto)) {
    let p = palavras
    while (p.length && (PALAVRAS_DO_SHELL.has(p[0]) || /^\w+=/.test(p[0]))) p = p.slice(1)
    if (PREFIXOS.has(nome(p[0]))) {
      p = p.slice(p.findIndex((x) => ['git', 'eval'].includes(nome(x)) || SHELLS.has(nome(x))))
    }
    const programa = nome(p[0])
    let achado = null
    if (programa === 'git') achado = perigoDoGit(p.slice(1))
    else if (programa === 'eval') achado = perigo(p.slice(1).join(' '))
    else if (SHELLS.has(programa)) {
      const c = p.findIndex((x) => /^-[a-z]*c$/.test(x))
      achado = c > 0 ? perigo(p[c + 1] ?? '') : perigo(entradas.join('\n'))
    }
    if (achado) return achado
  }
  return null
}

let achado = null
try {
  achado = perigo(JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '')
} catch {
  // Entrada que não dá para ler não pode travar o trabalho.
}
if (achado) {
  console.error(
    `BLOQUEADO pela trava do Git: este comando ${achado}. Não tente outro caminho para o mesmo efeito. ` +
      'Use uma saída que não apaga nada: git stash para guardar alterações, git revert para desfazer um commit, ' +
      'um ramo novo no lugar de um envio forçado. Se só este comando resolver, explique ao responsável pelo projeto o que ' +
      'será perdido e deixe que ele mesmo rode. O git push normal continua liberado.',
  )
  process.exitCode = 2
}
