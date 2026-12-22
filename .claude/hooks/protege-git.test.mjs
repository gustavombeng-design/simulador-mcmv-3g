// Roda com: node --test .claude/hooks/protege-git.test.mjs
// Chama o script de verdade, do mesmo jeito que o Claude Code chama. Nenhum comando git é executado.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./protege-git.mjs', import.meta.url))
const chamar = (entrada) => spawnSync(process.execPath, [script], { input: entrada, encoding: 'utf8' })
const rodar = (command) => chamar(JSON.stringify({ tool_name: 'Bash', tool_input: { command } }))

const BLOQUEIA = [
  // envio que sobrescreve ou apaga no GitHub
  'git push --force',
  'git push -f origin main',
  'git push origin main -f',
  'git push -uf origin main',
  'git push --force-with-lease',
  'git push --force-with-lease=main:abc123 origin main',
  'git push origin +main',
  'git push origin +HEAD:main',
  'git push origin :main',
  'git push origin --delete main',
  'git push -d origin main',
  'git push --mirror',
  'git push --prune origin',
  // descarta alterações não salvas
  'git reset --hard',
  'git reset --hard HEAD~1',
  'git reset HEAD~1 --hard',
  'git reset --merge',
  'git clean -f',
  'git clean -fd',
  'git clean -xdf',
  'git clean -d --force',
  'git checkout .',
  'git checkout -- .',
  'git checkout HEAD -- ./',
  'git checkout -f main',
  'git checkout --force main',
  'git switch -f main',
  'git switch --discard-changes main',
  'git restore .',
  'git restore --worktree --staged .',
  'git restore -SW .',
  'git restore :/',
  'git stash drop',
  'git stash clear',
  // apaga ramo sem conferir
  'git branch -D teste',
  'git branch -d -f teste',
  'git branch --delete --force teste',
  // mesma coisa escrita de outro jeito
  'git -C app-3g push --force',
  'git -c user.name=x --no-pager reset --hard',
  'cd app-3g && git reset --hard',
  'git status; git clean -fd',
  'git fetch\ngit reset --hard origin/main',
  'git fetch || (git reset --hard)',
  'git push \\\n  --force origin main',
  'git push "--force"',
  '/usr/bin/git push --force',
  'sudo git clean -fd',
  'GIT_PAGER=cat git push -f',
  'env A=1 git push -f',
  'timeout 60 git push -f',
  'bash -c "git push --force"',
  "sh -lc 'cd x && git reset --hard'",
  'bash <<EOF\ngit reset --hard\nEOF',
  'echo "$(git reset --hard)"',
  'echo `git reset --hard`',
  'if true; then git reset --hard; fi',
  'git push --force 2>&1 | tail -3',
  'git push --force>/dev/null',
  'git.exe push --force',
]

const LIBERA = [
  // o backup e o trabalho normal
  'git push',
  'git push origin main',
  'git push -u origin claude/minha-branch',
  'git push origin HEAD:main',
  'git push --tags',
  'git push --follow-tags origin main',
  'git push -n origin main',
  'git add -A && git commit -m "backup" && git push -u origin main',
  'git status',
  'git pull --no-rebase origin main',
  'git fetch --force origin main',
  'git reset',
  'git reset --soft HEAD~1',
  'git reset HEAD app.js',
  'git clean -n',
  'git clean -nfd',
  'git clean --dry-run -fd',
  'git checkout main',
  'git checkout -b nova',
  'git checkout -B nova origin/main',
  'git checkout -- app.js',
  'git switch -c nova',
  'git restore app.js',
  'git restore --staged .',
  'git restore -S .',
  'git stash',
  'git stash pop',
  'git branch -d teste',
  'git branch --show-current',
  'git rm --cached -f .env',
  'git push origin feature-f',
  // só cita o comando, não executa
  'echo "git push --force"',
  "grep -rn 'git reset --hard' docs",
  'git commit -m "explica git push --force e git reset --hard"',
  'git log --grep="git clean -fd"',
  'echo oi # git push --force',
  "git commit -F - <<'EOF'\nnão use:\ngit reset --hard\nEOF",
  'git commit -m "$(cat <<\'EOF\'\nregra do (parêntese e do "aspas"\ngit push --force\nEOF\n)"',
  "cat > a.md <<-EOF\n\tgit clean -fd\n\tEOF\ngit push",
  'npm install --force',
  'ls -f; rm -f a.txt',
  'echo $((1 << 2)); git push',
  '',
]

for (const c of BLOQUEIA) {
  test(`bloqueia: ${JSON.stringify(c)}`, () => {
    const r = rodar(c)
    assert.equal(r.status, 2, r.stderr)
    assert.match(r.stderr, /BLOQUEADO/)
  })
}

for (const c of LIBERA) {
  test(`libera: ${JSON.stringify(c)}`, () => {
    const r = rodar(c)
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stderr, '')
  })
}

test('entrada que não dá para ler não trava o trabalho', () => {
  for (const e of ['', 'não é json', '{}', '{"tool_input":{}}']) assert.equal(chamar(e).status, 0)
})
