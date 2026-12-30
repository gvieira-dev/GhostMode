import { useCallback, useEffect, useState } from 'react'
import { ipcClient } from '@/services/ipc-client'

export function useWindowState() {
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    let mounted = true

    void ipcClient.isWindowMaximized().then((val) => {
      if (mounted) setIsMaximized(val)
    })

    const unsubscribe = ipcClient.onMaximizedChange((val) => {
      if (mounted) setIsMaximized(val)
    })

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  const minimize = useCallback(() => {
    void ipcClient.minimizeWindow()
  }, [])

  const toggleMaximize = useCallback(() => {
    void ipcClient.toggleMaximizeWindow().then(setIsMaximized)
  }, [])

  const close = useCallback(() => {
    void ipcClient.closeWindow()
  }, [])

  return {
    isMaximized,
    minimize,
    toggleMaximize,
    close
  }
}
