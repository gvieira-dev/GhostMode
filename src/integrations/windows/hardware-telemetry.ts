import os from 'node:os'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import readline from 'node:readline'
import type {
  DeviceSpecifications,
  StorageMediaKind,
  StorageVolumeInfo,
  TelemetrySnapshot
} from '@shared/ipc'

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

interface RawVolumePayload {
  mount?: string
  label?: string
  fileSystem?: string
  driveType?: number
  totalBytes?: number
  freeBytes?: number
  model?: string
  mediaTypeCode?: number
  busTypeCode?: number
  isUsb?: boolean
  readBps?: number
  writeBps?: number
  totalBps?: number
  idlePct?: number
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
  volumes?: RawVolumePayload[]
  netName?: string | null
  netRxBytes?: number
  netTxBytes?: number
}

/**
 * Worker PowerShell residente com cache inteligente de topologia física de discos:
 * recalcula o cruzamento partição <-> disco físico automaticamente sempre que o conjunto
 * de letras de unidades montadas muda (ex.: conexão/remoção de pendrive ou HD externo USB).
 */
const PS_WORKER_SCRIPT = `
$OutputEncoding = [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'
$hasNvidiaSmi = $null -ne (Get-Command 'nvidia-smi.exe' -ErrorAction SilentlyContinue)
$hasLhm = $null -ne (Get-CimInstance -Namespace 'root' -ClassName '__NAMESPACE' -Filter "Name='LibreHardwareMonitor'" 2>$null)
$hasOhm = $null -ne (Get-CimInstance -Namespace 'root' -ClassName '__NAMESPACE' -Filter "Name='OpenHardwareMonitor'" 2>$null)
$initialTz = Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation 2>$null | Select-Object -First 1
$hasThermalZone = $null -ne $initialTz

$script:cachedMountsKey = ''
$script:mountTopology = @{}

function Update-VolumeTopology {
  param([string[]]$currentMounts)
  $key = ($currentMounts | Sort-Object) -join ','
  if ($key -eq $script:cachedMountsKey -and $script:mountTopology.Count -gt 0) {
    return
  }

  $physMap = @{}
  Get-CimInstance -Namespace 'root/Microsoft/Windows/Storage' -ClassName MSFT_PhysicalDisk -Property DeviceId,FriendlyName,MediaType,BusType 2>$null | ForEach-Object {
    $physMap[[string]$_.DeviceId] = @{
      friendlyName = ([string]$_.FriendlyName).Trim()
      mediaType = [int]$_.MediaType
      busType = [int]$_.BusType
    }
  }

  $diskDrives = @{}
  Get-CimInstance Win32_DiskDrive -Property DeviceID,Index,Model,InterfaceType,PNPDeviceID 2>$null | ForEach-Object {
    $idx = [string]$_.Index
    $pInfo = $physMap[$idx]
    $modelText = ([string]$_.Model).Trim()
    if (-not $modelText -and $pInfo -and $pInfo.friendlyName) {
      $modelText = $pInfo.friendlyName
    }
    $diskDrives[[string]$_.DeviceID] = @{
      model = $modelText
      interfaceType = ([string]$_.InterfaceType).Trim()
      pnpId = ([string]$_.PNPDeviceID).Trim()
      mediaTypeCode = if ($pInfo) { [int]$pInfo.mediaType } else { 0 }
      busTypeCode = if ($pInfo) { [int]$pInfo.busType } else { 0 }
    }
  }

  $partToDisk = @{}
  Get-CimInstance Win32_DiskDriveToDiskPartition 2>$null | ForEach-Object {
    $ant = [string]$_.Antecedent.DeviceID
    $dep = [string]$_.Dependent.DeviceID
    if ($ant -and $dep) { $partToDisk[$dep] = $ant }
  }

  $newTopo = @{}
  Get-CimInstance Win32_LogicalDiskToPartition 2>$null | ForEach-Object {
    $partId = [string]$_.Antecedent.DeviceID
    $mountId = ([string]$_.Dependent.DeviceID).Trim().ToUpper()
    if ($partId -and $mountId) {
      $diskId = $partToDisk[$partId]
      if ($diskId -and $diskDrives.ContainsKey($diskId)) {
        $newTopo[$mountId] = $diskDrives[$diskId]
      }
    }
  }

  $script:mountTopology = $newTopo
  $script:cachedMountsKey = $key
}

function Get-MountedVolumesSnapshot {
  $logicalList = @(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2 OR DriveType=3" -Property DeviceID,VolumeName,FileSystem,DriveType,Size,FreeSpace 2>$null |
    Where-Object { $_.Size -gt 0 })

  $mounts = @($logicalList | ForEach-Object { ([string]$_.DeviceID).Trim().ToUpper() })
  Update-VolumeTopology -currentMounts $mounts

  $perfMap = @{}
  Get-CimInstance Win32_PerfFormattedData_PerfDisk_LogicalDisk -Property Name,DiskBytesPerSec,DiskReadBytesPerSec,DiskWriteBytesPerSec,PercentIdleTime 2>$null |
    Where-Object { $_.Name -match '^[A-Z]:$' } | ForEach-Object {
      $perfMap[([string]$_.Name).Trim().ToUpper()] = $_
    }

  $result = @()
  foreach ($ld in ($logicalList | Sort-Object -Property DeviceID)) {
    $m = ([string]$ld.DeviceID).Trim().ToUpper()
    $dInfo = $script:mountTopology[$m]
    $perf = $perfMap[$m]

    $dType = [int]$ld.DriveType
    $isUsb = ($dType -eq 2) -or ($null -ne $dInfo -and (
      $dInfo.interfaceType -eq 'USB' -or
      $dInfo.busTypeCode -eq 7 -or
      $dInfo.pnpId -match '^USB'
    ))

    $result += @{
      mount = $m
      label = ([string]$ld.VolumeName).Trim()
      fileSystem = ([string]$ld.FileSystem).Trim()
      driveType = $dType
      totalBytes = [double]$ld.Size
      freeBytes = [double]$ld.FreeSpace
      model = if ($dInfo -and $dInfo.model) { [string]$dInfo.model } else { '' }
      mediaTypeCode = if ($dInfo) { [int]$dInfo.mediaTypeCode } else { 0 }
      busTypeCode = if ($dInfo) { [int]$dInfo.busTypeCode } else { 0 }
      isUsb = [bool]$isUsb
      readBps = if ($perf) { [double]$perf.DiskReadBytesPerSec } else { 0 }
      writeBps = if ($perf) { [double]$perf.DiskWriteBytesPerSec } else { 0 }
      totalBps = if ($perf) { [double]$perf.DiskBytesPerSec } else { 0 }
      idlePct = if ($perf -and $null -ne $perf.PercentIdleTime) { [double]$perf.PercentIdleTime } else { 100 }
    }
  }
  return ,$result
}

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

  if ($trimmed -eq 'INVALIDATE_TOPO') {
    $script:cachedMountsKey = ''
    Write-Output '{"ok":true}'
    continue
  }

  if ($trimmed -eq 'SPECS') {
    $cpu = Get-CimInstance Win32_Processor -Property Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed | Select-Object -First 1
    $nv = Get-NvidiaMetrics
    $gpuName = $null
    $gpuVramMb = $null

    if ($nv) {
      $gpuName = $nv.name
      $gpuVramMb = $nv.memTotal
    } else {
      $vc = Get-CimInstance Win32_VideoController -Property Name,AdapterRAM |
        Where-Object { $_.Name -notmatch 'Remote|Basic|Virtual' } |
        Sort-Object -Property AdapterRAM -Descending | Select-Object -First 1
      if (-not $vc) { $vc = Get-CimInstance Win32_VideoController -Property Name,AdapterRAM | Select-Object -First 1 }
      if ($vc) {
        $gpuName = $vc.Name
        if ($vc.AdapterRAM -gt 0) { $gpuVramMb = [math]::Round($vc.AdapterRAM / 1MB, 0) }
      }
    }

    $ramList = @(Get-CimInstance Win32_PhysicalMemory -Property Capacity,Speed,SMBIOSMemoryType | ForEach-Object {
      @{
        capacity = [double]$_.Capacity
        speed = [int]$_.Speed
        memoryType = [int]$_.SMBIOSMemoryType
      }
    })

    $diskList = @(Get-CimInstance Win32_DiskDrive -Property Model,Size | ForEach-Object {
      @{
        model = [string]$_.Model
        size = [double]$_.Size
      }
    })

    $osInfo = Get-CimInstance Win32_OperatingSystem -Property Caption,BuildNumber | Select-Object -First 1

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
    $cpuPerf = Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'" -Property PercentProcessorUtility,PercentProcessorTime,PercentProcessorPerformance,ProcessorFrequency 2>$null | Select-Object -First 1
    $cpuWin = $null
    if (-not $cpuPerf) {
      $cpuWin = Get-CimInstance Win32_Processor -Property CurrentClockSpeed | Select-Object -First 1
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
      $engines = @(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter "Name LIKE '%engtype_3D%'" -Property UtilizationPercentage 2>$null)
      if ($engines.Count -gt 0) {
        $sum3d = ($engines | Measure-Object -Property UtilizationPercentage -Sum).Sum
        $gpuUsage = [math]::Min(100, [math]::Max(0, [double]$sum3d))
      }
      $gpuMem = Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory -Property DedicatedUsage 2>$null |
        Sort-Object -Property DedicatedUsage -Descending | Select-Object -First 1
      if ($gpuMem -and $gpuMem.DedicatedUsage -gt 0) {
        $gpuMemUsed = [math]::Round($gpuMem.DedicatedUsage / 1MB, 0)
      }
    }

    $dPerf = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'" -Property DiskReadBytesPerSec,DiskWriteBytesPerSec,DiskBytesPerSec,PercentIdleTime 2>$null | Select-Object -First 1
    $volumesSnap = Get-MountedVolumesSnapshot

    $netAdapters = @(Get-CimInstance Win32_PerfRawData_Tcpip_NetworkInterface -Property Name,CurrentBandwidth,BytesReceivedPersec,BytesSentPersec 2>$null |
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
      volumes = $volumesSnap
      netName = $primaryNetName
      netRxBytes = $rxSum
      netTxBytes = $txSum
    }
    Write-Output ($sample | ConvertTo-Json -Compress -Depth 4)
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

function resolveMediaKind(raw: RawVolumePayload): StorageMediaKind {
  if (raw.isUsb) return 'USB'
  if (raw.busTypeCode === 17) return 'NVMe'
  if (raw.mediaTypeCode === 4) return 'SSD'
  if (raw.mediaTypeCode === 3) return 'HDD'
  return 'Disco'
}

function mapRawVolume(raw: RawVolumePayload): StorageVolumeInfo | null {
  const mount = (raw.mount ?? '').trim().toUpperCase()
  if (!/^[A-Z]:$/.test(mount)) return null

  const totalBytes = Math.max(0, raw.totalBytes ?? 0)
  if (totalBytes <= 0) return null

  const freeBytes = clamp(raw.freeBytes ?? 0, 0, totalBytes)
  const usedBytes = Math.max(0, totalBytes - freeBytes)

  const totalGb = roundTo(totalBytes / 1024 ** 3, 1)
  const freeGb = roundTo(freeBytes / 1024 ** 3, 1)
  const usedGb = roundTo(usedBytes / 1024 ** 3, 1)
  const usedPercent = clamp(Math.round((usedBytes / totalBytes) * 100), 0, 100)

  const isUsb = Boolean(raw.isUsb)
  const mediaKind = resolveMediaKind(raw)
  const rawLabel = (raw.label ?? '').trim()
  const label = rawLabel || (isUsb ? 'Unidade USB' : 'Disco Local')
  const model = (raw.model ?? '').replace(/\s+/g, ' ').trim() || (isUsb ? 'Armazenamento Removível USB' : 'Unidade de Armazenamento')
  const fileSystem = (raw.fileSystem ?? '').trim() || 'Volume'

  const readMBps = roundTo(Math.max(0, raw.readBps ?? 0) / (1024 * 1024), 2)
  const writeMBps = roundTo(Math.max(0, raw.writeBps ?? 0) / (1024 * 1024), 2)
  const totalMBps = roundTo(
    Math.max(readMBps + writeMBps, Math.max(0, raw.totalBps ?? 0) / (1024 * 1024)),
    2
  )
  const activePercent = clamp(Math.round(100 - (raw.idlePct ?? 100)), 0, 100)

  return {
    mount,
    label,
    model,
    fileSystem,
    mediaKind,
    isUsb,
    totalGb,
    usedGb,
    freeGb,
    usedPercent,
    readMBps,
    writeMBps,
    totalMBps,
    activePercent
  }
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
  private activeMounts = new Set<string>()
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

  private enqueueCommand<T>(command: 'SPECS' | 'SAMPLE' | 'INVALIDATE_TOPO'): Promise<T> {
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

  async invalidateStorageTopology(): Promise<void> {
    try {
      await this.enqueueCommand<{ ok: boolean }>('INVALIDATE_TOPO')
    } catch {
      // Ignorar falha transitória
    }
  }

  isKnownMountedVolume(mount: string): boolean {
    return this.activeMounts.has(mount.trim().toUpperCase())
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

    const currTicks = readNodeCpuTotals()
    const idleDelta = currTicks.idle - this.prevCpuTicks.idle
    const totalDelta = currTicks.total - this.prevCpuTicks.total
    this.prevCpuTicks = currTicks
    const nodeCpuPercent =
      totalDelta > 0 ? clamp(Math.round((1 - idleDelta / totalDelta) * 100), 0, 100) : 0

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

    const volumes: StorageVolumeInfo[] = []
    const nextMounts = new Set<string>()
    for (const item of raw.volumes ?? []) {
      const parsed = mapRawVolume(item)
      if (parsed) {
        volumes.push(parsed)
        nextMounts.add(parsed.mount)
      }
    }
    this.activeMounts = nextMounts

    // Atualiza também o resumo estático caso o número total de discos mude (ex.: USB plugado)
    if (this.cachedSpecs && volumes.length > 0) {
      const sumGb = volumes.reduce((acc, v) => acc + v.totalGb, 0)
      const capStr = sumGb >= 950 ? `${roundTo(sumGb / 1024, 2)} TB` : `${Math.round(sumGb)} GB`
      const usbCount = volumes.filter((v) => v.isUsb).length
      const unitLabel = volumes.length === 1 ? '1 unidade' : `${volumes.length} unidades`
      const usbSuffix = usbCount > 0 ? ` • ${usbCount} USB` : ''
      this.cachedSpecs = {
        ...this.cachedSpecs,
        storageSummary: `${capStr} (${unitLabel}${usbSuffix})`
      }
    }

    let downloadMbps = 0
    let uploadMbps = 0
    let downloadKBps = 0
    let uploadKBps = 0

    const rxBytes = raw.netRxBytes ?? 0
    const txBytes = raw.netTxBytes ?? 0

    if (
      this.prevNetSample &&
      rxBytes >= this.prevNetSample.rxBytes &&
      txBytes >= this.prevNetSample.txBytes
    ) {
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
      volumes,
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
