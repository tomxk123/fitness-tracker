// 예제 코드 종류 판별 — 파이썬만 브라우저에서 실행하고, 터미널 명령어·설정 파일은 복사·체크리스트로
export type CodeLang = 'python' | 'shell' | 'json' | 'markdown' | 'text'

export const LANG_TITLE: Record<CodeLang, string> = {
  python: 'Python',
  shell: '터미널 명령어',
  json: '설정 파일 (JSON)',
  markdown: '문서 (Markdown)',
  text: '예제',
}

const SHELL_CMDS = [
  'git', 'cd', 'ls', 'dir', 'pwd', 'mkdir', 'rm', 'cp', 'mv', 'cat', 'echo', 'touch', 'export', 'set', 'source', 'which', 'where',
  'npm', 'npx', 'pnpm', 'yarn', 'bun', 'node', 'pip', 'pip3', 'uv', 'uvx', 'brew', 'winget', 'choco', 'scoop', 'apt', 'apt-get', 'sudo', 'curl', 'wget',
  'claude', 'codex', 't3', 'orca', 'herdr', 'gh', 'code', 'tmux', 'ssh', 'chmod', 'open', 'start', 'mise', 'docker', 'python -m', 'python3 -m', 'py -m',
]

function isShellLine(l: string): boolean {
  const t = l.trim().replace(/^\$\s+/, '').replace(/^>\s+/, '')
  if (!t) return false
  if (/^\$\s/.test(l.trim()) || /^PS [^>]*>/.test(l.trim())) return true
  return SHELL_CMDS.some((c) => t === c || t.startsWith(`${c} `)) || /^\/[a-z][\w-]*(\s|$)/.test(t) // /init 같은 슬래시 명령
}

export function detectLang(code: string): CodeLang {
  const lines = code.split('\n').filter((l) => l.trim() && !/^\s*#(?!!)/.test(l) && !/^\s*\/\//.test(l))
  if (!lines.length) return 'text'
  const first = code.trim()
  if (/^[{[]/.test(first)) {
    try {
      JSON.parse(first)
      return 'json'
    } catch {
      /* 아래에서 계속 */
    }
    if (/^\{\s*"/.test(first)) return 'json'
  }
  const shell = lines.filter(isShellLine).length
  if (shell / lines.length >= 0.5) return 'shell'
  const py = lines.filter((l) => /(^\s*(def|class|import|from|if|elif|else|for|while|try|except|return|with|print)\b)|(^\s*\w+\s*=\s*)|\bprint\(|\w\(.*\)\s*$/.test(l)).length
  if (/^\s*#\s/m.test(code) && /^\s*[-*]\s/m.test(code) && py / lines.length < 0.5) return 'markdown'
  if (py / lines.length >= 0.4) return 'python'
  return shell > 0 ? 'shell' : 'text'
}

/** 명령어 한 줄씩 (주석·빈 줄·'$ ' 기호 제거) — 복사용 */
export function shellCommands(code: string): string[] {
  return code
    .split('\n')
    .map((l) => l.trim().replace(/^\$\s+/, ''))
    .filter((l) => l && !l.startsWith('#'))
}
