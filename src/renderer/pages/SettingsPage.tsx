import * as React from 'react'
import { Radio } from 'lucide-react'
import { WINDOWS_INTEGRATION_BOUNDARIES } from '@integrations/windows/contracts'
import { GhostLogo } from '@/components/brand/GhostLogo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ExpandableSection, SectionPanel } from '@/components/shared/SectionPanel'
import { useGhostBridge } from '@/hooks/use-ghost-bridge'
import { ipcClient } from '@/services/ipc-client'

export function SettingsPage(): React.JSX.Element {
  const { meta, ipcLatencyMs } = useGhostBridge()
  const [subtleMotion, setSubtleMotion] = React.useState(true)
  const [compactTables, setCompactTables] = React.useState(false)
  const [pingStatus, setPingStatus] = React.useState<string | null>(null)

  const handleTestIpc = async (): Promise<void> => {
    const t0 = performance.now()
    const res = await ipcClient.ping()
    const dt = Math.max(1, Math.round(performance.now() - t0))
    if (res?.ok) {
      setPingStatus(`IPC ativo (${dt}ms)`)
    } else {
      setPingStatus('Indisponível')
    }
  }

  return (
    <div className="space-y-5">
      {/* Identidade enxuta do aplicativo */}
      <SectionPanel>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <GhostLogo size="lg" />
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-white">GhostMode</h2>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  v{meta?.version ?? '0.1.0'}
                </Badge>
                {meta?.runtimeConnected && (
                  <Badge variant="emerald">Conectado</Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Monitoramento, otimização e personalização para Windows 10 e 11.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {pingStatus && (
              <span className="font-mono text-xs text-emerald-400">{pingStatus}</span>
            )}
            <Button variant="secondary" size="sm" onClick={() => void handleTestIpc()}>
              <Radio className="h-3.5 w-3.5" />
              Testar IPC
            </Button>
          </div>
        </div>
      </SectionPanel>

      {/* Preferências principais limpas */}
      <SectionPanel title="Interface e comportamento" noPadding>
        <div className="mt-2 divide-y divide-white/[0.05]">
          <div className="flex items-center justify-between gap-6 px-6 py-4">
            <div>
              <p className="text-[13px] font-medium text-white">Animações discretas</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Transições suaves ao navegar entre páginas e painéis.
              </p>
            </div>
            <Switch
              checked={subtleMotion}
              onCheckedChange={setSubtleMotion}
              aria-label="Animações discretas"
            />
          </div>

          <div className="flex items-center justify-between gap-6 px-6 py-4">
            <div>
              <p className="text-[13px] font-medium text-white">Listagens compactas</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Reduz a altura das linhas em tabelas futuras de processos e drivers.
              </p>
            </div>
            <Switch
              checked={compactTables}
              onCheckedChange={setCompactTables}
              aria-label="Listagens compactas"
            />
          </div>

          <div className="flex items-center justify-between gap-6 px-6 py-4">
            <div>
              <p className="text-[13px] font-medium text-white">Atualização do Dashboard</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Intervalo automático padrão definido para leitura de sensores.
              </p>
            </div>
            <span className="rounded-lg border border-white/[0.06] bg-[#101318] px-3 py-1 font-mono text-xs text-foreground/85">
              5 segundos
            </span>
          </div>
        </div>
      </SectionPanel>

      {/* Informações técnicas recolhidas por padrão */}
      <ExpandableSection
        title="Diagnóstico de segurança e arquitetura"
        subtitle="Isolamento Electron IPC e contratos preparados para integração com o Windows"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-3">
              <p className="text-[11px] text-muted-foreground">contextIsolation</p>
              <p className="mt-1 text-xs font-medium text-emerald-400">Ativo</p>
            </div>
            <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-3">
              <p className="text-[11px] text-muted-foreground">nodeIntegration</p>
              <p className="mt-1 text-xs font-medium text-emerald-400">Desabilitado</p>
            </div>
            <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-3">
              <p className="text-[11px] text-muted-foreground">Sandbox</p>
              <p className="mt-1 text-xs font-medium text-emerald-400">Ativo</p>
            </div>
            <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-3">
              <p className="text-[11px] text-muted-foreground">Latência IPC</p>
              <p className="mt-1 font-mono text-xs font-medium text-white">
                {ipcLatencyMs !== null ? `${ipcLatencyMs}ms` : 'OK'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.05] bg-[#101318] px-4">
            {WINDOWS_INTEGRATION_BOUNDARIES.map((boundary) => (
              <div
                key={boundary.boundaryName}
                className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-center"
              >
                <span className="font-mono text-foreground/90">{boundary.boundaryName}</span>
                <span className="text-muted-foreground">{boundary.summary}</span>
              </div>
            ))}
          </div>
        </div>
      </ExpandableSection>
    </div>
  )
}
