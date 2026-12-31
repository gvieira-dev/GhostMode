import * as React from 'react'
import type { ModuleId } from '@/types/navigation'
import { AppShell } from '@/layouts/AppShell'
import { StartupSplash } from '@/components/brand/StartupSplash'
import { DashboardPage } from '@/pages/DashboardPage'
import { DebloatPage } from '@/pages/DebloatPage'
import { PersonalizationPage } from '@/pages/PersonalizationPage'
import { DriversPage } from '@/pages/DriversPage'
import { RamPage } from '@/pages/RamPage'
import { PerformancePage } from '@/pages/PerformancePage'
import { SettingsPage } from '@/pages/SettingsPage'

export function App(): React.JSX.Element {
  const [activeModule, setActiveModule] = React.useState<ModuleId>('dashboard')
  const [introComplete, setIntroComplete] = React.useState(false)
  const handleIntroFinished = React.useCallback(() => setIntroComplete(true), [])

  const renderPage = (): React.JSX.Element => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveModule} introComplete={introComplete} />
      case 'debloat':
        return <DebloatPage />
      case 'personalization':
        return <PersonalizationPage />
      case 'drivers':
        return <DriversPage />
      case 'ram':
        return <RamPage />
      case 'performance':
        return <PerformancePage />
      case 'settings':
        return <SettingsPage />
    }
  }

  return (
    <>
      <StartupSplash onFinished={handleIntroFinished} />
      <AppShell activeModule={activeModule} onSelectModule={setActiveModule}>
        {renderPage()}
      </AppShell>
    </>
  )
}
