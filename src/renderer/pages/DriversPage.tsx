import * as React from 'react'
import { HardDriveDownload, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SectionPanel } from '@/components/shared/SectionPanel'
import { cn } from '@/lib/utils'

const DEVICE_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'display', label: 'Vídeo' },
  { id: 'chipset', label: 'Chipset' },
  { id: 'network', label: 'Rede' },
  { id: 'audio', label: 'Áudio' },
  { id: 'storage', label: 'Armazenamento' }
] as const

export function DriversPage(): React.JSX.Element {
  const [selectedClass, setSelectedClass] = React.useState<string>('all')
  const activeFilter =
    DEVICE_FILTERS.find((item) => item.id === selectedClass) ?? DEVICE_FILTERS[0]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="gm-glass-subtle inline-flex flex-wrap items-center gap-1 rounded-xl p-1"
          role="tablist"
          aria-label="Classes de dispositivos"
        >
          {DEVICE_FILTERS.map((cls) => {
            const active = cls.id === selectedClass
            return (
              <button
                key={cls.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedClass(cls.id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all',
                  active
                    ? 'bg-[#2563eb] text-white shadow-[0_2px_10px_-2px_rgba(37,99,235,0.6),inset_0_1px_0_rgba(255,255,255,0.2)]'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {cls.label}
              </button>
            )
          })}
        </div>

        <Button size="default" disabled>
          <RefreshCw className="h-3.5 w-3.5" />
          Verificar drivers
        </Button>
      </div>

      {/* Tabela de inventário em superfície sólida para máxima legibilidade tabular */}
      <SectionPanel surface="solid" noPadding>
        <div className="grid grid-cols-12 border-b border-white/[0.06] bg-white/[0.02] px-6 py-3 text-[11px] font-medium text-muted-foreground">
          <div className="col-span-5">Dispositivo ({activeFilter.label})</div>
          <div className="col-span-3">Fornecedor</div>
          <div className="col-span-2">Versão</div>
          <div className="col-span-2 text-right">Status</div>
        </div>

        <div className="flex min-h-[300px] flex-col items-center justify-center px-6 py-14 text-center">
          <div className="gm-well-solid flex h-11 w-11 items-center justify-center rounded-2xl text-cobalt-400">
            <HardDriveDownload className="h-5 w-5" />
          </div>
          <p className="mt-3.5 text-sm font-medium text-white">
            Dispositivos ainda não enumerados
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            O inventário real de dispositivos e versões instaladas para{' '}
            <span className="text-foreground/95">{activeFilter.label}</span> será carregado quando o
            módulo de drivers for conectado ao Windows.
          </p>
        </div>
      </SectionPanel>
    </div>
  )
}
