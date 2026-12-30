import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { resolve } from 'node:path'

const SIZE = 256

function crc32(buf) {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcInput = Buffer.concat([typeBuf, data])
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(crcInput), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v))
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r
  const qy = Math.abs(py - cy) - hh + r
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
  const inDist = Math.min(Math.max(qx, qy), 0)
  return outDist + inDist - r
}

function encodeRgbaToPng(width, height, rgba) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1)
    raw[rowStart] = 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function renderGhostIcon(size) {
  const rgba = Buffer.alloc(size * size * 4)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 32
      const v = ((y + 0.5) / size) * 32

      const badgeDist = sdRoundedBox(u, v, 16, 16, 14.2, 14.2, 6.8)
      const badgeAlpha = clamp01(0.5 - badgeDist * (size / 32))

      if (badgeAlpha <= 0) continue

      // Graphite carbon base (#161a21 -> #0c0e12)
      const bgT = v / 32
      let r = Math.round(22 * (1 - bgT) + 12 * bgT)
      let g = Math.round(26 * (1 - bgT) + 14 * bgT)
      let b = Math.round(33 * (1 - bgT) + 18 * bgT)

      // Subtle cobalt blue ambient light at top
      const glowD = Math.hypot(u - 16, v - 11) / 15
      const glow = Math.max(0, 1 - glowD)
      r = Math.min(255, Math.round(r + glow * 14))
      g = Math.min(255, Math.round(g + glow * 34))
      b = Math.min(255, Math.round(b + glow * 78))

      // Crisp subtle border highlight
      const borderMask = clamp01(1 - Math.abs(badgeDist + 0.35) * 2.2)
      r = Math.round(r * (1 - borderMask * 0.35) + 59 * (borderMask * 0.35))
      g = Math.round(g * (1 - borderMask * 0.35) + 130 * (borderMask * 0.35))
      b = Math.round(b * (1 - borderMask * 0.35) + 246 * (borderMask * 0.35))

      // Minimalist white/silver Ghost silhouette
      const domeDist = Math.hypot(u - 16, v - 14.2) - 8.2
      const waveY = 23.8 + Math.cos(((u - 16) / 8.2) * Math.PI * 2.0) * 1.35
      const bodyBox = Math.max(Math.abs(u - 16) - 8.2, Math.max(14.2 - v, v - waveY))
      const ghostDist = Math.min(domeDist, bodyBox)
      const ghostAlpha = clamp01(0.5 - ghostDist * (size / 32) * 0.85)

      if (ghostAlpha > 0) {
        const gt = clamp01((v - 6) / 20)
        const gr = Math.round(255 * (1 - gt) + 203 * gt)
        const gg = Math.round(255 * (1 - gt) + 213 * gt)
        const gb = Math.round(255 * (1 - gt) + 225 * gt)

        r = Math.round(r * (1 - ghostAlpha) + gr * ghostAlpha)
        g = Math.round(g * (1 - ghostAlpha) + gg * ghostAlpha)
        b = Math.round(b * (1 - ghostAlpha) + gb * ghostAlpha)

        const leftEye = sdRoundedBox(u, v, 13.0, 14.2, 1.15, 1.85, 1.1)
        const rightEye = sdRoundedBox(u, v, 19.0, 14.2, 1.15, 1.85, 1.1)
        const eyeDist = Math.min(leftEye, rightEye)
        const eyeAlpha = clamp01(0.5 - eyeDist * (size / 32) * 0.9)

        if (eyeAlpha > 0) {
          r = Math.round(r * (1 - eyeAlpha) + 13 * eyeAlpha)
          g = Math.round(g * (1 - eyeAlpha) + 15 * eyeAlpha)
          b = Math.round(b * (1 - eyeAlpha) + 19 * eyeAlpha)
        }
      }

      const idx = (y * size + x) * 4
      rgba[idx] = r
      rgba[idx + 1] = g
      rgba[idx + 2] = b
      rgba[idx + 3] = Math.round(badgeAlpha * 255)
    }
  }

  return encodeRgbaToPng(size, size, rgba)
}

function wrapPngInIco(pngBuffer) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)

  const dir = Buffer.alloc(16)
  dir[0] = 0
  dir[1] = 0
  dir[2] = 0
  dir[3] = 0
  dir.writeUInt16LE(1, 4)
  dir.writeUInt16LE(32, 6)
  dir.writeUInt32LE(pngBuffer.length, 8)
  dir.writeUInt32LE(22, 12)

  return Buffer.concat([header, dir, pngBuffer])
}

const outDir = resolve('resources')
mkdirSync(outDir, { recursive: true })

const png = renderGhostIcon(SIZE)
const ico = wrapPngInIco(png)

writeFileSync(resolve(outDir, 'icon.png'), png)
writeFileSync(resolve(outDir, 'icon.ico'), ico)

const svg = `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#13161C" stroke="#3B82F6" stroke-opacity="0.32"/>
  <defs>
    <linearGradient id="g" x1="16" y1="5" x2="16" y2="27" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="70%" stop-color="#E2E8F0"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <path d="M16 5.5C11.03 5.5 7 9.53 7 14.5V24.7C7 25.55 7.98 26.01 8.63 25.46L10.65 23.75C11.15 23.33 11.88 23.35 12.36 23.78L14.82 26.02C15.49 26.63 16.51 26.63 17.18 26.02L19.64 23.78C20.12 23.35 20.85 23.33 21.35 23.75L23.37 25.46C24.02 26.01 25 25.55 25 24.7V14.5C25 9.53 20.97 5.5 16 5.5Z" fill="url(#g)"/>
  <rect x="11.9" y="13" width="2.4" height="3.8" rx="1.2" fill="#0D0F13"/>
  <rect x="17.7" y="13" width="2.4" height="3.8" rx="1.2" fill="#0D0F13"/>
</svg>\n`

writeFileSync(resolve(outDir, 'icon.svg'), svg, 'utf-8')
console.log('Updated GhostMode graphite/cobalt icons')
