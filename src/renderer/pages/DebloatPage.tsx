import * as React from 'react'
import { PackageSearch, Search, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ExpandableSection, SectionPanel } from '@/components/shared/SectionPanel'
import { cn } from '@/lib/utils'

const DEBLOAT_SCOPES = [
  {
    id: 'all',
    label: 'Todos',
    summary: 'Pacotes pré-instalados e recursos opcionais passíveis de auditoria segura.'
  },
  {
    id: 'preinstalled',
    label: 'Apps Pré-instalados',
    summary: 'Aplicativos empacotados de fábrica sem dependência com o núcleo do Windows.'
  },
  {
    id: 'feeds',
    label: 'Sugestões & Feeds',
    summary: 'Conteúdo promocional, widgets secundários e sugestões da interface.'
  },
  {
    id: 'optional',
    label: 'Recursos Opcionais',
    summary: 'Componentes legados ou secundários raramente utilizados no dia a dia.'
  }
] as const

export function DebloatPage(): React.JSX.Element {
  const [selectedScopeId, setSelectedScopeId] = React.useState<string>('all')
  const activeScope =
    DEBLOAT_SCOPES.find((item) => item.id === selectedScopeId) ?? DEBLOAT_SCOPES[0]

  return (
    <div className="space-y-5">
      {/* Barra única minimalista de filtro e pesquisa */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.06] bg-[#12151a] p-1"
          role="tablist"
          aria-label="Categorias de Debloat"
        >
          {DEBLOAT_SCOPES.map((scope) => {
            const active = scope.id === selectedScopeId
            return (
              <button
                key={scope.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedScopeId(scope.id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all',
                  active
                    ? 'bg-[#2563eb] text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {scope.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            disabled
            placeholder="Buscar pacote..."
            className="h-9 w-full rounded-xl border border-white/[0.06] bg-[#12151a] pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground/70 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
      </div>

      {/* Superfície principal limpa de catálogo */}
      <SectionPanel noPadding>
        <div className="flex items-center justify-between border-b border-white/[0.05] px-6 py-4">
          <div>
            <h3 className="text-[13px] font-medium text-white">
              Catálogo — {activeScope.label}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{activeScope.summary}</p>
          </div>
          <Button size="sm" disabled>
            Analisar sistema
          </Button>
        </div>

        <div className="flex min-h-[280px] flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.07] bg-[#1a1e26] text-cobalt-400">
            <PackageSearch className="h-5 w-5" />
          </div>
          <p className="mt-3.5 text-sm font-medium text-white">
            Nenhuma varredura realizada
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            Os pacotes instalados no computador serão listados aqui quando a leitura nativa deste
            módulo for implementada.
          </p>
        </div>
      </SectionPanel>

      {/* Informações secundárias recolhidas por padrão */}
      <ExpandableSection
        title="Política de segurança e reversibilidade"
        subtitle="Critérios aplicados antes de qualquer remoção de pacote"
      >
        <div className="grid grid-cols-1 gap-4 text-xs text-muted-foreground md:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p>
              Serviços essenciais do Windows, Microsoft Store base e componentes de segurança
              permanecem protegidos contra remoção.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-400" />
            <p>
              Toda operação exigirá confirmação explícita e validação de ponto de restauração antes
              de ser aplicada.
            </p>
          </div>
        </div>
      </ExpandableSection>
    </div>
  )
}
