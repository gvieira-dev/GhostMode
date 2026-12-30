const fs = require('node:fs')
const path = require('node:path')
const childProcess = require('node:child_process')

async function ensureElectronBinary() {
  const electronDir = path.resolve(__dirname, '../node_modules/electron')
  const pathTxt = path.join(electronDir, 'path.txt')
  const exePath = path.join(electronDir, 'dist', 'electron.exe')

  if (fs.existsSync(pathTxt) && fs.existsSync(exePath)) {
    return
  }

  const { downloadArtifact } = require(path.resolve(__dirname, '../node_modules/@electron/get'))
  const pkg = require(path.join(electronDir, 'package.json'))
  const checksums = require(path.join(electronDir, 'checksums.json'))
  const distDir = path.join(electronDir, 'dist')

  console.log(`[GhostMode] Preparando binário do Electron v${pkg.version}...`)
  const zipPath = await downloadArtifact({
    version: pkg.version,
    artifactName: 'electron',
    checksums,
    platform: process.platform,
    arch: process.arch
  })

  fs.rmSync(distDir, { recursive: true, force: true })
  fs.mkdirSync(distDir, { recursive: true })
  childProcess.execFileSync('tar.exe', ['-xf', zipPath, '-C', distDir], { stdio: 'inherit' })

  const srcTypeDef = path.join(distDir, 'electron.d.ts')
  if (fs.existsSync(srcTypeDef)) {
    fs.renameSync(srcTypeDef, path.join(electronDir, 'electron.d.ts'))
  }

  fs.writeFileSync(pathTxt, 'electron.exe', 'utf-8')
}

ensureElectronBinary().catch((err) => {
  console.error('[GhostMode] Falha ao preparar binário do Electron:', err)
  process.exit(1)
})
