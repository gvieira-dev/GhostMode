import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      preserveSymlinks: true,
      alias: {
        '@shared': resolve('src/shared'),
        '@integrations': resolve('src/integrations')
      }
    },
    build: {
      outDir: 'dist-electron/main'
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      preserveSymlinks: true,
      alias: {
        '@shared': resolve('src/shared')
      }
    },
    build: {
      outDir: 'dist-electron/preload'
    }
  },
  renderer: {
    resolve: {
      preserveSymlinks: true,
      alias: {
        '@': resolve('src/renderer'),
        '@shared': resolve('src/shared'),
        '@integrations': resolve('src/integrations')
      }
    },
    plugins: [react()],
    build: {
      outDir: 'dist-electron/renderer'
    }
  }
})
