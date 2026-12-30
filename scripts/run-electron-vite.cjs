const path = require('node:path')
const childProcess = require('node:child_process')

// Remove ELECTRON_RUN_AS_NODE caso herdado de terminais integrados (VS Code / IDEs baseadas em Electron)
const cleanEnv = { ...process.env }
delete cleanEnv.ELECTRON_RUN_AS_NODE

const mode = process.argv[2] || 'dev'
const cliPath = path.resolve(__dirname, '../node_modules/electron-vite/bin/electron-vite.js')

const child = childProcess.spawn(process.execPath, [cliPath, mode], {
  stdio: 'inherit',
  env: cleanEnv
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
