import os from 'node:os'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import readline from 'node:readline'
import type { DeviceSpecifications, TelemetrySnapshot } from '@shared/ipc'

interface CpuTickTotals {
  idle: number
  total: number
}

interface RawSpecsPayload {
  cpuName?: string
  cpuCores?: number
  cpuThreads?: number
  cpuMaxMhz?: number
  gpuName?: string
  gpuVramMb?: number | null
  ramModules?: Array<{ capacity?: number; speed?: number; memoryType?: number }>
  disks?: Array<{ model?: string; size?: number }>
  osCaption?: string
  osBuild?: string
}

interface RawSamplePayload {
  cpuUtility?: number | null
  cpuPerfPct?: number | null
  cpuBaseMhz?: number | null
  cpuCurrentMhz?: number | null
  cpuTempC?: number | null
  gpuUsagePct?: number | null
  gpuVramUsedMb?: number | null
  gpuVramTotalMb?: number | null
  gpuTempC?: number | null
  diskReadBps?: number
  diskWriteBps?: number
  diskTotalBps?: number
  diskIdlePct?: number
  netName?: string | null
  netRxBytes?: number
  netTxBytes?: number
}

/**
 * Script PowerShell residente sem entrada externa: lê apenas comandos internos fixos
 * ("SPECS" ou "SAMPLE") via stdin e responde uma única linha JSON compacta por comando.
 */
const PS_WORKER_SCRIPT = `
$OutputEncoding = [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'
$hasNvidiaSmi = $null -ne (Get-Command 'nvidia-smi.exe' -ErrorAction SilentlyContinue)
$hasLhm = $null -ne (Get-CimInstance -Namespace 'root' -ClassName '__NAMESPACE' -Filter "Name='LibreHardwareMonitor'" 2>$null)
$hasOhm = $null -ne (Get-CimInstance -Namespace 'root' -ClassName '__NAMESPACE' -Filter "Name='OpenHardwareMonitor'" 2>$null)
$initialTz = Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation 2>$null | Select-Object -First 1
$hasThermalZone = $null -ne $initialTz

function Get-NvidiaMetrics {
  if (-not $hasNvidiaSmi) { return $null }
  $line = & nvidia-smi.exe --query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader,nounits 2>$null | Select-Object -First 1
  if (-not $line) { return $null }
  $parts = $line -split ','
  if ($parts.Count -lt 5) { return $null }
  return @{
    name = $parts[0].Trim()
    usage = [double]($parts[1].Trim())
    memUsed = [double]($parts[2].Trim())
    memTotal = [double]($parts[3].Trim())
    temp = [double]($parts[4].Trim())
  }
}

function Get-CpuTemperatureC {
  if ($hasLhm) {
    $lhm = Get-CimInstance -Namespace 'root/LibreHardwareMonitor' -ClassName Sensor -Filter "SensorType='Temperature'" 2>$null |
      Where-Object { $_.Name -match 'CPU|Package|Tctl|Tdie|Core' } | Select-Object -First 1
    if ($lhm -and $null -ne $lhm.Value) { return [math]::Round([double]$lhm.Value, 1) }
  }

  if ($hasOhm) {
    $ohm = Get-CimInstance -Namespace 'root/OpenHardwareMonitor' -ClassName Sensor -Filter "SensorType='Temperature'" 2>$null |
      Where-Object { $_.Name -match 'CPU|Package|Core' } | Select-Object -First 1
    if ($ohm -and $null -ne $ohm.Value) { return [math]::Round([double]$ohm.Value, 1) }
  }

  if ($hasThermalZone) {
    $tz = Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation 2>$null | Select-Object -First 1
    if ($tz) {
      if ($tz.HighPrecisionTemperature -gt 2732) {
        $c = ($tz.HighPrecisionTemperature / 10.0) - 273.15
        if ($c -gt 0 -and $c -lt 125) { return [math]::Round($c, 1) }
      }
      if ($tz.Temperature -gt 273) {
        $c2 = [double]$tz.Temperature - 273.15
        if ($c2 -gt 0 -and $c2 -lt 125) { return [math]::Round($c2, 1) }
      }
    }
  }
  return $null
}

while ($null -ne ($cmd = [Console]::In.ReadLine())) {
  $trimmed = $cmd.Trim()
  if ($trimmed -eq 'EXIT') { break }

  if ($trimmed -eq 'SPECS') {
    $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
    $nv = Get-NvidiaMetrics
    $gpuName = $null
    $gpuVramMb = $null

    if ($nv) {
      $gpuName = $nv.name
      $gpuVramMb = $nv.memTotal
    } else {
      $vc = Get-CimInstance Win32_VideoController |
        Where-Object { $_.Name -notmatch 'Remote|Basic|Virtual' } |
        Sort-Object -Property AdapterRAM -Descending | Select-Object -First 1
      if (-not $vc) { $vc = Get-CimInstance Win32_VideoController | Select-Object -First 1 }
      if ($vc) {
        $gpuName = $vc.Name
        if ($vc.AdapterRAM -gt 0) { $gpuVramMb = [math]::Round($vc.AdapterRAM / 1MB, 0) }
      }
    }

    $ramList = @(Get-CimInstance Win32_PhysicalMemory | ForEach-Object {
      @{
        capacity = [double]$_.Capacity
        speed = [int]$_.Speed
        memoryType = [int]$_.SMBIOSMemoryType
      }
    })

    $diskList = @(Get-CimInstance Win32_DiskDrive | ForEach-Object {
      @{
        model = [string]$_.Model
        size = [double]$_.Size
      }
    })

    $osInfo = Get-CimInstance Win32_OperatingSystem | Select-Object -First 1

    $payload = @{
      cpuName = if ($cpu) { ([string]$cpu.Name).Trim() } else { '' }
      cpuCores = if ($cpu) { [int]$cpu.NumberOfCores } else { 0 }
      cpuThreads = if ($cpu) { [int]$cpu.NumberOfLogicalProcessors } else { 0 }
      cpuMaxMhz = if ($cpu) { [int]$cpu.MaxClockSpeed } else { 0 }
      gpuName = if ($gpuName) { ([string]$gpuName).Trim() } else { '' }
      gpuVramMb = $gpuVramMb
      ramModules = $ramList
      disks = $diskList
      osCaption = if ($osInfo) { ([string]$osInfo.Caption).Trim() } else { '' }
      osBuild = if ($osInfo) { ([string]$osInfo.BuildNumber).Trim() } else { '' }
    }
    Write-Output ($payload | ConvertTo-Json -Compress -Depth 4)
    continue
  }

  if ($trimmed -eq 'SAMPLE') {
    $cpuPerf = Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'" 2>$null | Select-Object -First 1
    $cpuWin = $null
    if (-not $cpuPerf) {
      $cpuWin = Get-CimInstance Win32_Processor | Select-Object -First 1
    }

    $nv = Get-NvidiaMetrics
    $gpuUsage = $null
    $gpuMemUsed = $null
    $gpuMemTotal = $null
    $gpuTemp = $null

    if ($nv) {
      $gpuUsage = $nv.usage
      $gpuMemUsed = $nv.memUsed
      $gpuMemTotal = $nv.memTotal
      $gpuTemp = $nv.temp
    } else {
      $engines = @(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter "Name LIKE '%engtype_3D%'" 2>$null)
      if ($engines.Count -gt 0) {
        $sum3d = ($engines | Measure-Object -Property UtilizationPercentage -Sum).Sum
        $gpuUsage = [math]::Min(100, [math]::Max(0, [double]$sum3d))
      }
      $gpuMem = Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory 2>$null |
        Sort-Object -Property DedicatedUsage -Descending | Select-Object -First 1
      if ($gpuMem -and $gpuMem.DedicatedUsage -gt 0) {
        $gpuMemUsed = [math]::Round($gpuMem.DedicatedUsage / 1MB, 0)
      }
    }

    $dPerf = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'" 2>$null | Select-Object -First 1

    $netAdapters = @(Get-CimInstance Win32_PerfRawData_Tcpip_NetworkInterface 2>$null |
      Where-Object { $_.Name -notmatch 'Loopback|isatap|Teredo' })
    $primaryNetName = $null
    $rxSum = [double]0
    $txSum = [double]0
    foreach ($na in $netAdapters) {
      if (-not $primaryNetName -and $na.CurrentBandwidth -gt 0) {
        $primaryNetName = [string]$na.Name
      }
      $rxSum += [double]$na.BytesReceivedPersec
      $txSum += [double]$na.BytesSentPersec
    }

    $sample = @{
      cpuUtility = if ($cpuPerf -and $null -ne $cpuPerf.PercentProcessorUtility) { [double]$cpuPerf.PercentProcessorUtility } elseif ($cpuPerf -and $null -ne $cpuPerf.PercentProcessorTime) { [double]$cpuPerf.PercentProcessorTime } else { $null }
      cpuPerfPct = if ($cpuPerf -and $null -ne $cpuPerf.PercentProcessorPerformance) { [double]$cpuPerf.PercentProcessorPerformance } else { $null }
      cpuBaseMhz = if ($cpuPerf -and $cpuPerf.ProcessorFrequency -gt 0) { [double]$cpuPerf.ProcessorFrequency } else { $null }
      cpuCurrentMhz = if ($cpuWin -and $cpuWin.CurrentClockSpeed -gt 0) { [double]$cpuWin.CurrentClockSpeed } else { $null }
      cpuTempC = Get-CpuTemperatureC
      gpuUsagePct = $gpuUsage
      gpuVramUsedMb = $gpuMemUsed
      gpuVramTotalMb = $gpuMemTotal
      gpuTempC = $gpuTemp
      diskReadBps = if ($dPerf) { [double]$dPerf.DiskReadBytesPerSec } else { 0 }
      diskWriteBps = if ($dPerf) { [double]$dPerf.DiskWriteBytesPerSec } else { 0 }
      diskTotalBps = if ($dPerf) { [double]$dPerf.DiskBytesPerSec } else { 0 }
      diskIdlePct = if ($dPerf -and $null -ne $dPerf.PercentIdleTime) { [double]$dPerf.PercentIdleTime } else { 100 }
      netName = $primaryNetName
      netRxBytes = $rxSum
      netTxBytes = $txSum
    }
    Write-Output ($sample | ConvertTo-Json -Compress -Depth 3)
  }
}
`

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function readNodeCpuTotals(): CpuTickTotals {
  const cpus = os.cpus()
  let idle = 0
  let total = 0
  for (const cpu of cpus) {
    idle += cpu.times.idle
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle
  }
  return { idle, total }
}

function resolveMemoryTypeLabel(smbiosType?: number): string {
  switch (smbiosType) {
    case 34:
      return 'DDR5'
    case 26:
      return 'DDR4'
    case 24:
      return 'DDR3'
    default:
      return ''
  }
}

function formatDiskCapacity(bytes: number): string {
  const gb = bytes / 1024 ** 3
  if (gb >= 950) {
    return `${roundTo(gb / 1024, 2)} TB`
  }
  return `${Math.round(gb)} GB`
}

function computeHealthScore(params: {
  cpuUsage: number
  ramUsage: number
  gpuUsage: number | null
  diskActive: number
  gpuTemp: number | null
  cpuTemp: number | null
}): number {
  const cpuPenalty = params.cpuUsage * 0.34
  const ramPenalty = Math.max(0, params.ramUsage - 25) * 0.28
  const gpuPenalty = (params.gpuUsage ?? 0) * 0.2
  const diskPenalty = params.diskActive * 0.12

  const hottestTemp = Math.max(params.cpuTemp ?? 0, params.gpuTemp ?? 0)
  const thermalPenalty = hottestTemp > 72 ? (hottestTemp - 72) * 0.6 : 0

  const rawScore = 100 - (cpuPenalty + ramPenalty + gpuPenalty + diskPenalty + thermalPenalty)
  return Math.round(clamp(rawScore, 10, 100))
}

export class HardwareTelemetryProvider {
  private worker: ChildProcessWithoutNullStreams | null = null
  private pendingResolvers: Array<{
    resolve: (line: string) => void
    reject: (err: Error) => void
  }> = []
  private requestQueue: Promise<unknown> = Promise.resolve()

  private cachedSpecs: DeviceSpecifications | null = null
  private baseCpuMhzFallback: number = os.cpus()[0]?.speed ?? 0
  private prevCpuTicks: CpuTickTotals = readNodeCpuTotals()
  private prevNetSample: { rxBytes: number; txBytes: number; timestampMs: number } | null = null
  private disposed = false

  private ensureWorker(): ChildProcessWithoutNullStreams {
    if (this.worker && !this.worker.killed) {
      return this.worker
    }

    const encodedCommand = Buffer.from(PS_WORKER_SCRIPT, 'utf16le').toString('base64')
    const child = spawn(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodedCommand],
      {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe']
      }
    )

    const rl = readline.createInterface({ input: child.stdout })
    rl.on('line', (line) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('{')) return
      const next = this.pendingResolvers.shift()
      next?.resolve(trimmed)
    })

    const failPending = (reason: string): void => {
      while (this.pendingResolvers.length > 0) {
        const pending = this.pendingResolvers.shift()
        pending?.reject(new Error(reason))
      }
    }

    child.on('error', (err) => {
      failPending(`PowerShell telemetry worker error: ${err.message}`)
      this.worker = null
    })

    child.on('exit', (code) => {
      failPending(`PowerShell telemetry worker exited with code ${String(code)}`)
      this.worker = null
    })

    this.worker = child
    return child
  }

  private enqueueCommand<T>(command: 'SPECS' | 'SAMPLE'): Promise<T> {
    const run = async (): Promise<T> => {
      if (this.disposed) {
        throw new Error('HardwareTelemetryProvider já foi encerrado.')
      }

      const worker = this.ensureWorker()

      const jsonLine = await new Promise<string>((resolve, reject) => {
        const timeout = setTimeout(() => {
          const idx = this.pendingResolvers.findIndex((item) => item.resolve === wrappedResolve)
          if (idx >= 0) this.pendingResolvers.splice(idx, 1)
          reject(new Error(`Timeout ao aguardar comando ${command} do coletor Windows.`))
        }, 8000)

        const wrappedResolve = (line: string): void => {
          clearTimeout(timeout)
          resolve(line)
        }
        const wrappedReject = (err: Error): void => {
          clearTimeout(timeout)
          reject(err)
        }

        this.pendingResolvers.push({ resolve: wrappedResolve, reject: wrappedReject })
        worker.stdin.write(`${command}\n`)
      })

      return JSON.parse(jsonLine) as T
    }

    const nextPromise = this.requestQueue.then(run, run)
    this.requestQueue = nextPromise.then(
      () => undefined,
      () => undefined
    )
    return nextPromise
  }

  async getDeviceSpecifications(): Promise<DeviceSpecifications> {
    if (this.cachedSpecs) {
      return this.cachedSpecs
    }

    const cpus = os.cpus()
    const totalMemBytes = os.totalmem()
    const totalMemGb = Math.round(totalMemBytes / 1024 ** 3)

    try {
      const raw = await this.enqueueCommand<RawSpecsPayload>('SPECS')
      if (raw.cpuMaxMhz && raw.cpuMaxMhz > 0) {
        this.baseCpuMhzFallback = raw.cpuMaxMhz
      }

      const cpuModel = (raw.cpuName || cpus[0]?.model || 'Processador Desconhecido')
        .replace(/\s+/g, ' ')
        .replace(/\s+\d+-Core Processor$/i, '')
        .trim()
      const cpuCores = raw.cpuCores && raw.cpuCores > 0 ? raw.cpuCores : cpus.length
      const cpuThreads = raw.cpuThreads && raw.cpuThreads > 0 ? raw.cpuThreads : cpus.length

      const gpuModel = (raw.gpuName || 'Adaptador Gráfico Padrão').trim()
      const gpuVramTotalGb =
        raw.gpuVramMb && raw.gpuVramMb > 0 ? roundTo(raw.gpuVramMb / 1024, 1) : null

      const modules = raw.ramModules ?? []
      const ramType = resolveMemoryTypeLabel(modules[0]?.memoryType)
      const ramSpeed = modules.find((m) => (m.speed ?? 0) > 0)?.speed
      const ramParts = [`${totalMemGb} GB`]
      if (ramType) ramParts.push(ramType)
      if (ramSpeed) ramParts.push(`${ramSpeed} MHz`)
      const ramSummary = ramParts.join(' • ')

      const validDisks = (raw.disks ?? []).filter((d) => (d.size ?? 0) > 0)
      let storageSummary = 'Armazenamento Local'
      if (validDisks.length === 1) {
        const modelShort = (validDisks[0].model ?? 'Unidade').trim().split(/\s+/)[0]
        storageSummary = `${modelShort} ${formatDiskCapacity(validDisks[0].size ?? 0)}`
      } else if (validDisks.length > 1) {
        const totalDiskBytes = validDisks.reduce((acc, d) => acc + (d.size ?? 0), 0)
        storageSummary = `${formatDiskCapacity(totalDiskBytes)} (${validDisks.length} unidades)`
      }

      const cleanCaption = (raw.osCaption || os.version() || 'Windows')
        .replace(/^Microsoft\s+/i, '')
        .trim()
      const osSummary = raw.osBuild ? `${cleanCaption} (Build ${raw.osBuild})` : cleanCaption

      this.cachedSpecs = {
        cpuModel: `${cpuModel} (${cpuCores}C/${cpuThreads}T)`,
        cpuCores,
        cpuThreads,
        gpuModel: gpuVramTotalGb ? `${gpuModel} (${gpuVramTotalGb} GB)` : gpuModel,
        gpuVramTotalGb,
        ramTotalGb: totalMemGb,
        ramSummary,
        storageSummary,
        osSummary
      }
      return this.cachedSpecs
    } catch {
      const fallbackCpu = (cpus[0]?.model || 'Processador Local').replace(/\s+/g, ' ').trim()
      return {
        cpuModel: fallbackCpu,
        cpuCores: cpus.length,
        cpuThreads: cpus.length,
        gpuModel: 'N/D',
        gpuVramTotalGb: null,
        ramTotalGb: totalMemGb,
        ramSummary: `${totalMemGb} GB`,
        storageSummary: 'Unidade Local',
        osSummary: os.version() || `Windows (${os.release()})`
      }
    }
  }

  async collectSnapshot(): Promise<TelemetrySnapshot> {
    const now = Date.now()

    // Delta de ticks de CPU via node:os como fallback instantâneo e preciso
    const currTicks = readNodeCpuTotals()
    const idleDelta = currTicks.idle - this.prevCpuTicks.idle
    const totalDelta = currTicks.total - this.prevCpuTicks.total
    this.prevCpuTicks = currTicks
    const nodeCpuPercent =
      totalDelta > 0 ? clamp(Math.round((1 - idleDelta / totalDelta) * 100), 0, 100) : 0

    // Memória física exata via node:os
    const totalMemBytes = os.totalmem()
    const freeMemBytes = os.freemem()
    const usedMemBytes = Math.max(0, totalMemBytes - freeMemBytes)
    const totalGb = roundTo(totalMemBytes / 1024 ** 3, 1)
    const usedGb = roundTo(usedMemBytes / 1024 ** 3, 1)
    const availableGb = roundTo(freeMemBytes / 1024 ** 3, 1)
    const memUsagePercent = clamp(Math.round((usedMemBytes / totalMemBytes) * 100), 0, 100)

    let raw: RawSamplePayload = {}
    try {
      raw = await this.enqueueCommand<RawSamplePayload>('SAMPLE')
    } catch {
      raw = {}
    }

    const cpuUsagePercent =
      typeof raw.cpuUtility === 'number' && !Number.isNaN(raw.cpuUtility)
        ? clamp(Math.round(raw.cpuUtility), 0, 100)
        : nodeCpuPercent

    const baseMhz = raw.cpuBaseMhz || this.baseCpuMhzFallback || os.cpus()[0]?.speed || 0
    let speedGhz = baseMhz > 0 ? roundTo(baseMhz / 1000, 2) : 0
    if (baseMhz > 0 && typeof raw.cpuPerfPct === 'number' && raw.cpuPerfPct > 0) {
      speedGhz = roundTo((baseMhz * (raw.cpuPerfPct / 100)) / 1000, 2)
    } else if (typeof raw.cpuCurrentMhz === 'number' && raw.cpuCurrentMhz > 0) {
      speedGhz = roundTo(raw.cpuCurrentMhz / 1000, 2)
    }

    const cpuTempCelsius =
      typeof raw.cpuTempC === 'number' && raw.cpuTempC > 0 ? roundTo(raw.cpuTempC, 1) : null

    const gpuUsagePercent =
      typeof raw.gpuUsagePct === 'number' && !Number.isNaN(raw.gpuUsagePct)
        ? clamp(Math.round(raw.gpuUsagePct), 0, 100)
        : null

    const gpuVramUsedGb =
      typeof raw.gpuVramUsedMb === 'number' && raw.gpuVramUsedMb >= 0
        ? roundTo(raw.gpuVramUsedMb / 1024, 2)
        : null

    const gpuVramTotalGb =
      typeof raw.gpuVramTotalMb === 'number' && raw.gpuVramTotalMb > 0
        ? roundTo(raw.gpuVramTotalMb / 1024, 1)
        : this.cachedSpecs?.gpuVramTotalGb ?? null

    const gpuTempCelsius =
      typeof raw.gpuTempC === 'number' && raw.gpuTempC > 0 ? Math.round(raw.gpuTempC) : null

    const readMBps = roundTo(Math.max(0, raw.diskReadBps ?? 0) / (1024 * 1024), 2)
    const writeMBps = roundTo(Math.max(0, raw.diskWriteBps ?? 0) / (1024 * 1024), 2)
    const totalMBps = roundTo(
      Math.max(readMBps + writeMBps, Math.max(0, raw.diskTotalBps ?? 0) / (1024 * 1024)),
      2
    )
    const diskActivePercent = clamp(Math.round(100 - (raw.diskIdlePct ?? 100)), 0, 100)

    let downloadMbps = 0
    let uploadMbps = 0
    let downloadKBps = 0
    let uploadKBps = 0

    const rxBytes = raw.netRxBytes ?? 0
    const txBytes = raw.netTxBytes ?? 0

    if (this.prevNetSample && rxBytes >= this.prevNetSample.rxBytes && txBytes >= this.prevNetSample.txBytes) {
      const dtSeconds = Math.max(0.5, (now - this.prevNetSample.timestampMs) / 1000)
      const rxPerSec = (rxBytes - this.prevNetSample.rxBytes) / dtSeconds
      const txPerSec = (txBytes - this.prevNetSample.txBytes) / dtSeconds

      downloadKBps = Math.round(rxPerSec / 1024)
      uploadKBps = Math.round(txPerSec / 1024)
      downloadMbps = roundTo((rxPerSec * 8) / 1_000_000, 2)
      uploadMbps = roundTo((txPerSec * 8) / 1_000_000, 2)
    }

    if (rxBytes > 0 || txBytes > 0) {
      this.prevNetSample = { rxBytes, txBytes, timestampMs: now }
    }

    const healthScore = computeHealthScore({
      cpuUsage: cpuUsagePercent,
      ramUsage: memUsagePercent,
      gpuUsage: gpuUsagePercent,
      diskActive: diskActivePercent,
      gpuTemp: gpuTempCelsius,
      cpuTemp: cpuTempCelsius
    })

    return {
      timestamp: now,
      healthScore,
      cpu: {
        usagePercent: cpuUsagePercent,
        speedGhz,
        tempCelsius: cpuTempCelsius
      },
      memory: {
        usagePercent: memUsagePercent,
        usedGb,
        totalGb,
        availableGb
      },
      gpu: {
        usagePercent: gpuUsagePercent,
        vramUsedGb: gpuVramUsedGb,
        vramTotalGb: gpuVramTotalGb,
        tempCelsius: gpuTempCelsius
      },
      disk: {
        readMBps,
        writeMBps,
        totalMBps,
        activePercent: diskActivePercent
      },
      network: {
        interfaceName: raw.netName ?? null,
        downloadMbps,
        uploadMbps,
        downloadKBps,
        uploadKBps
      }
    }
  }

  dispose(): void {
    this.disposed = true
    if (this.worker && !this.worker.killed) {
      try {
        this.worker.stdin.write('EXIT\n')
        this.worker.kill()
      } catch {
        // Ignorar erro no encerramento
      }
    }
    this.worker = null
  }
}
