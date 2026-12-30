import type { BrowserWindow, Session, WebPreferences } from 'electron'

export function createSecureWebPreferences(preloadPath: string): WebPreferences {
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    spellcheck: false
  }
}

export function applyWindowNavigationGuards(win: BrowserWindow, allowedDevOrigin?: string): void {
  // Bloqueia abertura de novas janelas ou navegador externo não autorizado
  win.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' }
  })

  // Bloqueia navegação da janela desktop para páginas externas
  win.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl)
      if (allowedDevOrigin && parsed.origin === new URL(allowedDevOrigin).origin) {
        return
      }
      if (parsed.protocol === 'file:') {
        return
      }
    } catch {
      // URL inválida: bloquear
    }
    event.preventDefault()
  })
}

export function applySessionSecurityHeaders(session: Session, isDev: boolean): void {
  if (isDev) {
    return
  }

  session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';"
        ]
      }
    })
  })
}
