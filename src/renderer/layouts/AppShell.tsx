import * as React from 'react'
import { GHOST_MODULES, getModuleById } from '@/config/modules'
import type { ModuleId } from '@/types/navigation'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ScrollArea } from '@/components/ui/scroll-area'
import { UsbToastHost } from '@/components/shared/UsbToastHost'
import { TitleBar } from './TitleBar'
import { Sidebar } from './Sidebar'
import { ModuleHeader } from './ModuleHeader'

interface AppShellProps {
  activeModule: ModuleId
  onSelectModule: (id: ModuleId) => void
  children: React.ReactNode
}

export function AppShell({
  activeModule,
  onSelectModule,
  children
}: AppShellProps): React.JSX.Element {
  const currentModule = getModuleById(activeModule)
  const hasModuleHeader =
    currentModule.label.trim().length > 0 || currentModule.subtitle.trim().length > 0

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (!event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return
      const index = Number(event.key) - 1
      if (index >= 0 && index < GHOST_MODULES.length) {
        event.preventDefault()
        onSelectModule(GHOST_MODULES[index].id)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onSelectModule])

  return (
    <TooltipProvider>
      <div className="gm-ambient-stage flex h-screen w-screen overflow-hidden text-foreground">
        <Sidebar activeModule={activeModule} onSelectModule={onSelectModule} />

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <TitleBar />

          <ScrollArea className="h-full w-full">
            <div
              key={activeModule}
              className={`mx-auto w-full max-w-[1320px] pb-8 animate-fade-in ${
                hasModuleHeader ? 'pt-8' : 'pt-12'
              }`}
            >
              <ModuleHeader module={currentModule} />
              <main className="px-8">{children}</main>
            </div>
          </ScrollArea>

          <UsbToastHost />
        </div>
      </div>
    </TooltipProvider>
  )
}
