import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Always refresh the ignored build input, including on cached Vercel builds.
const destination = fileURLToPath(new URL('../ui', import.meta.url))
const local = process.env.ROOTNET_UI
const checkout = local ? undefined : mkdtempSync(join(tmpdir(), 'rootnet-client-'))
try {
  if (checkout) {
    execFileSync('git', ['clone', '--depth=1', '--branch=main', 'https://github.com/onrootnet/client.git', checkout], { stdio: 'inherit' })
  }
  const source = local || join(checkout, 'ui')
  if (!statSync(source).isDirectory()) throw Error('missing client ui directory')
  rmSync(destination, { recursive: true, force: true })
  cpSync(source, destination, { recursive: true })
} finally {
  if (checkout) rmSync(checkout, { recursive: true, force: true })
}
