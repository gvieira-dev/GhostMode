# GhostMode

Aplicativo desktop independente para **Windows 10 e Windows 11**, projetado para monitoramento, otimização, personalização e manutenção do sistema operacional com interface moderna, minimalista e arquitetura focada em segurança.

> **Estágio Atual — Fundação Concluída & Módulo Dashboard Ativo:**
> A arquitetura desktop segura em Electron, a identidade visual em camadas translúcidas e o módulo **Dashboard** (com leitura real de especificações do dispositivo, monitoramento ao vivo de CPU, GPU, RAM, temperaturas, disco e rede a cada 5s e gráficos Recharts animados) estão implementados e funcionais. Os demais módulos serão conectados ao Windows incrementalmente.

---

## Sumário

1. [Visão Geral e Identidade Visual](#1-visão-geral-e-identidade-visual)
2. [Stack Tecnológica](#2-stack-tecnológica)
3. [Módulos e Funções](#3-módulos-e-funções)
4. [Usabilidade e Navegação](#4-usabilidade-e-navegação)
5. [Estrutura do Projeto](#5-estrutura-do-projeto)
6. [Arquitetura e Segurança](#6-arquitetura-e-segurança)
7. [Como Executar e Gerar o Instalador](#7-como-executar-e-gerar-o-instalador)

---

## 1. Visão Geral e Identidade Visual

O **GhostMode** opera em janela própria do Electron sem depender de navegador externo ou páginas web. Sua interface segue uma estética escura comercial inspirada em softwares desktop premium:

- **Símbolo principal:** fantasma minimalista vetorial representando a marca GhostMode.
- **Paleta de cores:** base neutra em preto/carbono (`#0a0c0f` e `#0d0f12`) com superfícies grafite foscas (`#13161b`–`#16191f`), destaque principal em **azul cobalto** (`#2563eb` / `#3b82f6`) e **verde esmeralda** (`#22c55e`) aplicado pontualmente para indicadores positivos.
- **Clareza visual:** informações agrupadas por relevância, gráficos integrados diretamente aos painéis e detalhes secundários organizados em seções expansíveis para evitar poluição visual.

---

## 2. Stack Tecnológica

| Camada | Tecnologia | Finalidade |
| :--- | :--- | :--- |
| **Linguagem** | TypeScript (`strict`) | Tipagem estática ponta a ponta (Main, Preload, Shared e Renderer) |
| **Runtime Desktop** | Electron 35 | Janela nativa Windows sem moldura, ciclo de vida e isolamento de processos |
| **Frontend & Bundler** | React 19 + Vite 6 (`electron-vite`) | Renderização rápida com Hot Module Replacement (HMR) e build otimizado |
| **Estilização** | Tailwind CSS + `tailwindcss-animate` | Sistema de design utilitário consistente e responsivo |
| **Componentes UI** | `shadcn/ui` + Radix UI | Abas, switches, tooltips, áreas de rolagem e botões acessíveis |
| **Ícones** | Lucide React + SVG autoral | Ícones minimalistas para módulos e símbolo oficial do fantasma |
| **Gráficos** | Recharts | Séries temporais e indicadores visuais integrados aos cards |
| **Comunicação** | Electron IPC + `contextBridge` | Ponte assíncrona validada entre interface React e processo principal |
| **Empacotamento** | Electron Builder (NSIS x64) | Geração de instalador `.exe` nativo para Windows |

---

## 3. Módulos e Funções

O sistema é organizado em **sete módulos**:

1. **Dashboard**
   - Visão consolidada do estado do sistema, card de **Especificações do Dispositivo** (Processador, Placa de Vídeo, Memória RAM, Armazenamento e Sistema), atalhos rápidos entre módulos, indicadores **Ao Vivo** independentes (**CPU**, **Memória**, **GPU** e **Rede**) com atualização automática a cada **5 segundos** e seção dinâmica **Unidades de Armazenamento** (1 card clicável por disco interno ou dispositivo USB, com detecção *hotplug*, notificação interna minimalista no próprio GhostMode ao conectar pendrives/HDs externos e abertura direta no Explorador de Arquivos).
2. **Debloat Windows**
   - Catálogo categorizado (*Todos*, *Apps Pré-instalados*, *Sugestões & Feeds* e *Recursos Opcionais*) para identificação e remoção segura e reversível de aplicativos e componentes desnecessários do Windows.
3. **Personalização**
   - Gerenciamento organizado por abas (*Tema & Cores*, *Barra de Tarefas*, *Explorador* e *Efeitos Visuais*) para ajustes de aparência e comportamento visual do Windows 10 e 11.
4. **Drivers**
   - Inventário filtrável por classe de hardware (*Todos*, *Vídeo*, *Chipset*, *Rede*, *Áudio* e *Armazenamento*) para inspeção de dispositivos instalados, fornecedores, versões e disponibilidade de atualizações.
5. **Memória RAM**
   - Monitoramento da alocação física (*Em uso*, *Cache Standby* e *Livre*), histórico gráfico em tempo real, detalhes expansíveis de pools do kernel e ferramentas futuras de liberação segura de memória.
6. **Desempenho**
   - Central dividida em quatro frentes (*Inicialização*, *Processos*, *Armazenamento* e *Sistema*) voltada à otimização de tempo de boot, governança de recursos e limpeza de arquivos temporários.
7. **Configurações**
   - Preferências visuais e comportamentais do próprio GhostMode, teste ao vivo de latência da ponte IPC e diagnóstico expansível de segurança e fronteiras arquiteturais.

---

## 4. Usabilidade e Navegação

- **Sidebar Compacta de Ícones (`64px`):** mantém o foco total na área de trabalho, com o símbolo do fantasma no topo, destaque azul cobalto no módulo ativo, *Configurações* ancorado na base e *tooltips* instantâneos ao passar o cursor.
- **Atalhos de Teclado Rápidos:** navegação direta entre todos os módulos utilizando `Alt+1` até `Alt+7`:
  - `Alt+1` Dashboard • `Alt+2` Debloat Windows • `Alt+3` Personalização • `Alt+4` Drivers • `Alt+5` Memória RAM • `Alt+6` Desempenho • `Alt+7` Configurações.
- **Acessos Rápidos no Dashboard:** cards interativos levam diretamente às ferramentas mais utilizadas com um clique.
- **Janela Desktop Independente:** barra superior arrastável integrada ao tema escuro com indicador de conexão/versão e controles nativos de minimizar, maximizar/restaurar e fechar.
- **Seções Expansíveis (`ExpandableSection`):** informações técnicas e políticas de segurança permanecem recolhidas por padrão e podem ser abertas sob demanda.

---

## 5. Estrutura do Projeto

```text
GhostMode/
├── resources/                        # Ícones oficiais da aplicação (.ico, .png, .svg)
├── scripts/                          # Utilitários de geração de ícone e inicialização do Electron
│   ├── ensure-electron.cjs           # Garante a disponibilidade do binário do Electron
│   ├── generate-icon.mjs             # Gera os ícones oficiais do fantasma GhostMode
│   └── run-electron-vite.cjs         # Limpa variáveis herdadas de IDEs antes de abrir a janela
├── src/
│   ├── main/                         # Electron Main Process
│   │   ├── index.ts                  # Ciclo de vida do app e trava de instância única
│   │   ├── window.ts                 # Criação e eventos da BrowserWindow principal
│   │   ├── security.ts               # WebPreferences seguras, CSP e bloqueio de navegação externa
│   │   └── ipc/
│   │       ├── register.ts           # Handlers IPC autorizados
│   │       └── validate.ts           # Validação de canal, frame remetente e payload
│   ├── preload/                      # Camada Preload isolada
│   │   ├── index.ts                  # Ponte imutável exposta em window.ghostmode
│   │   └── index.d.ts                # Declaração global de tipos para o Renderer
│   ├── shared/                       # Contratos compartilhados entre Main, Preload e Renderer
│   │   └── ipc.ts                    # Lista fechada de canais IPC e interfaces de resposta
│   ├── integrations/                 # Fronteira isolada para futuras integrações com o Windows
│   │   └── windows/
│   │       └── contracts.ts          # Contratos planejados para telemetria, Appx, drivers e RAM
│   └── renderer/                     # Aplicação Frontend em React
│       ├── index.html
│       ├── main.tsx
│       ├── App.tsx
│       ├── config/                   # Definições, ícones e atalhos dos 7 módulos
│       ├── types/                    # Tipagens de navegação e interface
│       ├── services/                 # Cliente tipado de comunicação com window.ghostmode
│       ├── hooks/                    # Hooks de estado da janela e conexão IPC
│       ├── layouts/                  # AppShell, TitleBar, Sidebar compacta e ModuleHeader
│       ├── components/
│       │   ├── brand/                # Componente vetorial GhostLogo / GhostMark
│       │   ├── shared/               # SectionPanel, ExpandableSection e TelemetryChartCanvas
│       │   └── ui/                   # Primitivos shadcn/ui (Button, Badge, Tabs, Switch, Tooltip...)
│       ├── pages/                    # Páginas individuais dos 7 módulos
│       └── styles/                   # Tema grafite/cobalto global em Tailwind CSS
├── components.json                   # Configuração do shadcn/ui
├── electron.vite.config.ts           # Configuração de build para Main, Preload e Renderer
├── electron-builder.yml              # Configuração do instalador Windows (.exe NSIS)
├── tailwind.config.ts                # Tokens visuais e animações do Tailwind
├── tsconfig.json                     # Referências TypeScript do projeto
├── tsconfig.node.json                # Tipagem para Main, Preload e contratos Node
└── tsconfig.web.json                 # Tipagem para o Renderer React
```

---

## 6. Arquitetura e Segurança

A fundação do GhostMode segue práticas estritas de segurança para aplicações Electron no Windows:

- **`contextIsolation: true` e `sandbox: true`:** o contexto JavaScript do React é completamente isolado do ambiente interno do Preload e do Node.js.
- **`nodeIntegration: false`:** nenhuma API nativa do Node (`fs`, `child_process`, `os`, `require`) fica acessível na interface gráfica.
- **API Preload Imutável:** `window.ghostmode` expõe apenas métodos assíncronos estritamente tipados e congelados com `Object.freeze`.
- **Validação de Mensagens IPC:** todo handler em `src/main/ipc/` valida se o canal pertence à lista permitida, se a chamada partiu exatamente da janela principal (`sender.id`), se a URL do `senderFrame` é confiável e se não há payloads inesperados.
- **Bloqueio de Navegação Externa:** `setWindowOpenHandler` e `will-navigate` impedem que a janela desktop abra pop-ups ou carregue páginas externas.
- **Separação de Responsabilidades:** interface (`src/renderer`), processo desktop (`src/main`), ponte (`src/preload`) e futuras integrações com o sistema operacional (`src/integrations/windows`) permanecem desacoplados para facilitar evolução e testes individuais.

---

## 7. Como Executar e Gerar o Instalador

### Pré-requisitos

- **Windows 10 ou Windows 11** (x64)
- **Node.js** 20+ e **npm**

### Instalação

```powershell
npm install
```

### Scripts Disponíveis

```powershell
# Inicia o aplicativo desktop em modo de desenvolvimento com HMR
npm run dev

# Executa a verificação completa de tipos (Main, Preload e Renderer)
npm run typecheck

# Compila os bundles de produção em dist-electron/
npm run build

# Abre o build de produção diretamente no Electron
npm run preview

# Regenera os ícones oficiais (.ico, .png e .svg) em resources/
npm run icons

# Gera o pacote descompactado de teste para Windows em release/
npm run dist:dir

# Compila o projeto e gera o instalador Windows (.exe NSIS) em release/
npm run dist:win
```
