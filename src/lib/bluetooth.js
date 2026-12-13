/**
 * ESC/POS over Web Bluetooth.
 *
 * Why this exists: the receipt in this app is meant to leave through a
 * thermal printer, not a browser print dialog. Everything here talks to the
 * printer directly using the ESC/POS command set that generic 58 mm and 80 mm
 * thermal printers accept (EPPOS, Xprinter, RPP02N, Goojprt, and the rest).
 *
 * The command writer below consumes the same node tree that the on-screen
 * preview renders (src/lib/receipt.js), so the paper that comes out of the
 * printer is built from the same description as the paper on screen. That is
 * the guarantee the user asked for.
 *
 * Browser support: Web Bluetooth is Chrome/Edge on desktop and Android only.
 * iOS Safari has no Web Bluetooth at all, which is why the UI explains it
 * plainly instead of failing silently.
 */

/* ------------------------------------------------------------------ */
/* ESC/POS command constants                                          */
/* ------------------------------------------------------------------ */

const ESC = 0x1b
const GS = 0x1d
const LF = 0x0a

const CMD = {
  init: [ESC, 0x40],
  alignLeft: [ESC, 0x61, 0x00],
  alignCenter: [ESC, 0x61, 0x01],
  alignRight: [ESC, 0x61, 0x02],
  boldOn: [ESC, 0x45, 0x01],
  boldOff: [ESC, 0x45, 0x00],
  underlineOn: [ESC, 0x2d, 0x01],
  underlineOff: [ESC, 0x2d, 0x00],
  fontA: [ESC, 0x4d, 0x00],
  fontB: [ESC, 0x4d, 0x01],
  /* GS ! n : high nibble = width multiplier, low nibble = height multiplier */
  sizeNormal: [GS, 0x21, 0x00],
  /* Double HEIGHT only (0x01) keeps the character count per line identical to
     normal text, so padded "label .... value" rows still line up. Double
     WIDTH (0x10) halves the characters that fit, so it is reserved for the
     few genuinely huge lines such as the queue number. */
  sizeDoubleH: [GS, 0x21, 0x01],
  sizeDoubleW: [GS, 0x21, 0x10],
  sizeDouble: [GS, 0x21, 0x11],
  sizeTriple: [GS, 0x21, 0x22],
  /* Paper cut: GS V m. 0x41 = partial cut with feed, 0x00 = full cut. */
  cut: [GS, 0x56, 0x41, 0x10],
  feed: (n = 1) => [ESC, 0x64, Math.max(0, Math.min(255, n))],
  /* Kick the cash drawer connected to the printer's RJ11 port. */
  drawerKick: [ESC, 0x70, 0x00, 0x19, 0xfa],
}

/** A growable byte buffer with the text encoder attached. */
class ByteWriter {
  constructor() {
    this.chunks = []
    this.encoder = new TextEncoder()
  }

  bytes(arr) {
    this.chunks.push(new Uint8Array(arr))
    return this
  }

  /** Text is encoded as UTF-8; see `toPrinterText` for the ASCII fallback. */
  text(str) {
    if (!str) return this
    this.chunks.push(this.encoder.encode(str))
    return this
  }

  line(str = '') {
    this.text(str)
    this.bytes([LF])
    return this
  }

  get length() {
    return this.chunks.reduce((n, c) => n + c.length, 0)
  }

  toUint8Array() {
    const out = new Uint8Array(this.length)
    let at = 0
    for (const c of this.chunks) {
      out.set(c, at)
      at += c.length
    }
    return out
  }
}

/* ------------------------------------------------------------------ */
/* Text helpers                                                       */
/* ------------------------------------------------------------------ */

/**
 * Thermal printers in this class are CP437/CP850 machines. Characters outside
 * that set print as garbage, so anything not representable is folded to a
 * plain ASCII equivalent first. The result is ugly-but-readable rather than
 * a line of question marks on the customer's receipt.
 */
const FOLD = {
  // Punctuation / typography
  '\u00d7': 'x',
  '\u00b7': '-',
  '\u2013': '-',
  '\u2014': '-',
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2026': '...',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2191': '^',
  '\u2193': 'v',
  '\u2022': '*',
  // Legal / units
  '\u00ae': '(R)',
  '\u00a9': '(C)',
  '\u2122': '(TM)',
  '\u20ac': 'EUR',
  '\u00a3': 'GBP',
  '\u00a5': 'JPY',
  '\u00b0': 'deg',
  '\u00bd': '1/2',
  '\u00bc': '1/4',
  '\u00be': '3/4',
  // Common emoji used in receipt footer text (e.g. "Terima kasih \ud83d\ude0a")
  '\ud83d\ude0a': ':)',
  '\ud83d\ude00': ':D',
  '\ud83d\ude01': ':D',
  '\ud83d\ude0d': '<3',
  '\ud83e\udd70': '<3',
  '\u2764\ufe0f': '<3',
  '\u2764': '<3',
  '\ud83d\udc95': '<3',
  '\ud83d\udc96': '<3',
  '\ud83d\udc97': '<3',
  '\ud83d\udc99': '<3',
  '\ud83d\udc9a': '<3',
  '\ud83d\udc9b': '<3',
  '\ud83e\udde1': '<3',
  '\ud83d\udc9c': '<3',
  '\ud83e\udd0d': '<3',
  '\ud83d\udda4': '<3',
  '\u2b50': '*',
  '\ud83c\udf1f': '*',
  '\u2728': '*',
  '\u26a1': '*',
  '\ud83d\udd25': '*',
  '\ud83d\udc4d': '+1',
  '\ud83d\udc4e': '-1',
  '\ud83d\ude4f': '/\\',
  '\ud83c\udf89': '!',
  '\ud83c\udf8a': '!',
  '\u2705': 'OK',
  '\u274c': 'X',
  '\u26a0\ufe0f': '!',
  '\u26a0': '!',
  '\ud83d\udcde': 'Tel',
  '\ud83d\udcf1': 'HP',
  '\ud83d\udce7': 'Email',
  '\ud83c\udf10': 'Web',
  '\ud83d\udccd': 'Lokasi',
  '\ud83c\udfe0': 'Alamat',
  '\ud83d\udcb0': 'Rp',
  '\ud83d\udcb3': 'Kartu',
  '\ud83d\uded2': 'Belanja',
  '\ud83d\udecd': 'Belanja',
  '\ud83e\uddfe': 'Struk',
  '\ud83e\udd1d': 'Terima kasih',
}

export function toPrinterText(str) {
  let out = ''
  const chars = Array.from(String(str ?? ''))
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    // Check two-char sequences first (emoji + variation selector like U+FE0F)
    const two = ch + (chars[i + 1] || '')
    if (FOLD[two]) {
      out += FOLD[two]
      i++
      continue
    }
    if (FOLD[ch]) {
      out += FOLD[ch]
      continue
    }
    const code = ch.codePointAt(0)
    // Keep printable ASCII (0x20-0x7E) and Latin-1 Supplement (0xA0-0xFF)
    if (code >= 0x20 && code <= 0x7e) out += ch
    else if (code >= 0xa0 && code <= 0xff) out += ch
    else if (code === 0x09) out += ' '
    // Everything else (emoji, CJK, etc.) is silently dropped.
  }
  return out
}
/** Wraps a line to the printer's character width without breaking words. */
export function wrapText(str, width) {
  const text = toPrinterText(str)
  if (!text) return ['']
  const words = text.split(/\s+/).filter(Boolean)
  const lines = []
  let current = ''

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current)
        current = ''
      }
      for (let i = 0; i < word.length; i += width) lines.push(word.slice(i, i + width))
      continue
    }
    if (!current) current = word
    else if (current.length + 1 + word.length <= width) current += ` ${word}`
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['']
}

/** Left label, right value, padded to `width`. The receipt's core layout. */
export function padBetween(left, right, width) {
  const l = toPrinterText(left)
  const r = toPrinterText(right)
  if (l.length + r.length + 1 > width) {
    // Not enough room on one line: label on its own line, value right-aligned.
    return null
  }
  const gap = Math.max(1, width - l.length - r.length)
  return `${l}${' '.repeat(gap)}${r}`
}

/** Centre text inside the character width. */
export function centerText(str, width) {
  const t = toPrinterText(str)
  if (t.length >= width) return t
  const pad = Math.floor((width - t.length) / 2)
  return `${' '.repeat(pad)}${t}`
}

/* ------------------------------------------------------------------ */
/* Receipt node tree -> ESC/POS bytes                                 */
/* ------------------------------------------------------------------ */

/**
 * Converts the receipt node tree into printer bytes.
 *
 * @param {Array}  nodes        from buildReceipt()
 * @param {object} options
 * @param {number} options.charsPerLine  printable characters per line (32 for
 *                                       58 mm, 48 for 80 mm)
 * @param {boolean} options.cutPaper
 * @param {boolean} options.openDrawer
 * @param {string|null} options.logoRaster  pre-rasterised logo as a data URL
 */
export async function buildEscPos(nodes, options = {}) {
  const width = Number(options.charsPerLine) || 32
  const emoticon = options.emoticon || 'smile'
  const logoImage = options.logoImage || ''
  // fontSize from settings (px). Printer can't do arbitrary px, but we map:
  //   <=10  → Font B (smaller, denser — fits more per line)
  //   11-13 → Font A normal (default)
  //   14-15 → Font A + double height for body text feels "bigger"
  //   >=16  → Font A + size modifiers applied more aggressively
  const fontSize = Number(options.fontSize) || 12
  const useSmallFont = fontSize <= 10
  const useLargeFont = fontSize >= 16

  const w = new ByteWriter()

  w.bytes(CMD.init)
  // Pick base font based on fontSize setting
  w.bytes(useSmallFont ? CMD.fontB : CMD.fontA)
  w.bytes(CMD.alignLeft)

  // For large font setting, body text (size=1) gets double-height treatment
  // so the receipt visibly looks bigger than normal
  const baseMultiplier = useLargeFont ? 1.15 : 1.0

  /**
   * Maps a receipt font scale onto printer size commands.
   * Now accounts for the user's fontSize setting via baseMultiplier.
   */
  const setSize = (multiplier, ignoreBase = false) => {
    const effective = ignoreBase ? multiplier : multiplier * baseMultiplier
    if (effective >= 1.7) w.bytes(CMD.sizeTriple)
    else if (effective >= 1.3) w.bytes(CMD.sizeDouble)
    else if (effective > 1.08) w.bytes(CMD.sizeDoubleH)
    else w.bytes(CMD.sizeNormal)
  }

  const pushText = (text, { align = 'left', bold = false, size = 1, lockSize = false } = {}) => {
    w.bytes(align === 'center' ? CMD.alignCenter : align === 'right' ? CMD.alignRight : CMD.alignLeft)
    if (bold) w.bytes(CMD.boldOn)
    setSize(size, lockSize)
    // Double-width characters eat two columns, so wrap narrower. Double-height
    // only keeps the same character count and needs no adjustment.
    const wide = size >= 1.7 ? 3 : size >= 1.3 ? 2 : 1
    const effective = wide > 1 ? Math.max(10, Math.floor(width / wide)) : width
    wrapText(text, effective).forEach((line) => w.line(line))
    setSize(1)
    if (bold) w.bytes(CMD.boldOff)
  }

  const pushRule = (style) => {
    w.bytes(CMD.alignLeft)
    w.bytes(CMD.sizeNormal)
    const ch = style === 'equals' ? '=' : style === 'stars' ? '.' : '-'
    w.line(ch.repeat(width))
  }

  for (const node of nodes) {
    switch (node.type) {
      case 'logo': {
        const src = node.src || logoImage
        if (src) {
          // maxWidthPx: printer dots. 58mm printer = ~384 dots wide, 80mm = ~576.
          // We cap the logo at 60% of paper width so it doesn't bleed to edges.
          // logoSize setting (64/96/128 px screen) maps to small/med/large print.
          const paperDots = width * 8  // 1 char ≈ 8 dots on thermal
          const sizeRatio = (Number(node.size) || 96) / 128  // 0.5 / 0.75 / 1.0
          const maxDots = Math.round(paperDots * 0.6 * sizeRatio)
          const logoBytes = await imageToBitmap(src, Math.max(64, maxDots))
          if (logoBytes) {
            w.bytes(CMD.alignCenter)
            w.bytes(logoBytes)
            w.bytes(CMD.alignLeft)
            w.bytes(CMD.feed(1))
          }
        }
        break
      }

      case 'center':
        pushText(node.text, {
          align: node.align === 'left' || node.align === 'right' ? node.align : 'center',
          bold: node.bold,
          size: Number(node.printSize ?? node.size) || 1,
          lockSize: node.printSize != null,
        })
        break

      case 'note':
        pushText(node.text, { align: 'center', size: 1 })
        break

      case 'rule':
        pushRule(options.borderStyle || 'dashes')
        break

      case 'kv': {
        const line = padBetween(node.label, node.value, width)
        if (line) w.line(line)
        else {
          w.line(toPrinterText(node.label))
          pushText(node.value, { align: 'right' })
        }
        break
      }

      case 'indent':
        wrapText(node.text, width - 4).forEach((line) => w.line(`  ${line}`))
        break

      case 'between': {
        const line = padBetween(node.label, node.value, width)
        if (line) {
          if (node.bold) {
            w.bytes(CMD.boldOn)
            w.line(line)
            w.bytes(CMD.boldOff)
          } else {
            w.line(line)
          }
        } else {
          w.line(toPrinterText(node.label))
          pushText(node.value, { align: 'right', bold: node.bold })
        }
        break
      }

      case 'tableHead':
        w.bytes(CMD.boldOn)
        w.line(padBetween(node.cols[0], node.cols[2], width) || node.cols.join(' '))
        w.bytes(CMD.boldOff)
        break

      case 'item': {
        if (node.layout === 'table') {
          const left = `${node.name}`
          const mid = `${node.qty}`
          const right = node.net.toLocaleString('id-ID')
          const line = padBetween(`${left} ${mid}`, right, width)
          if (line) w.line(line)
          else {
            wrapText(left, width).forEach((l) => w.line(l))
            w.line(padBetween(`${mid}`, right, width) || `${mid} ${right}`)
          }
        } else if (node.layout === 'compact') {
          const unit = node.unit ? ` ${node.unit}` : ''
          const left = `${node.qty}${unit} x ${node.name}`
          const right = node.net.toLocaleString('id-ID')
          const line = padBetween(left, right, width)
          if (line) w.line(line)
          else {
            wrapText(left, width).forEach((l) => w.line(l))
            pushText(right, { align: 'right' })
          }
        } else {
          // classic and bold: name, then qty x price ....... amount
          if (node.layout === 'bold') w.bytes(CMD.boldOn)
          wrapText(node.name, width).forEach((l) => w.line(l))
          if (node.layout === 'bold') w.bytes(CMD.boldOff)

          const unit = node.unit ? ` ${node.unit}` : ''
          const left = `${node.qty}${unit} x ${node.price.toLocaleString('id-ID')}`
          const right = node.net.toLocaleString('id-ID')
          const line = padBetween(left, right, width)
          if (line) w.line(line)
          else {
            w.line(left)
            pushText(right, { align: 'right' })
          }
        }

        if (node.discount > 0) {
          w.line(toPrinterText(`  potongan ${node.discount.toLocaleString('id-ID')}`))
        }
        if (node.sku) w.line(toPrinterText(`  SKU ${node.sku}`))
        if (node.note) wrapText(node.note, width - 4).forEach((l) => w.line(`  ${l}`))
        break
      }

      case 'qr':
        // Native QR command: GS ( k. Works on most ESC/POS printers.
        w.bytes(CMD.alignCenter)
        w.bytes(buildNativeQr(node.value))
        w.bytes(CMD.alignLeft)
        break

      case 'barcode':
        w.bytes(CMD.alignCenter)
        w.bytes(buildNativeBarcode(node.value))
        w.bytes(CMD.alignLeft)
        break

      case 'emoticon': {
        /* Icons are rendered as a 1-bit raster image because ESC/POS printers
           have no emoji characters. The icon is drawn at 48x48 px, thresholded
           to black and white, then sent with the GS v 0 raster command. */
        const iconBytes = await iconToBitmap(emoticon, 48)
        if (iconBytes) {
          w.bytes(CMD.alignCenter)
          w.bytes(iconBytes)
          w.bytes(CMD.feed(1))
          w.bytes(CMD.alignLeft)
        }
        break
      }

      default:
        break
    }
  }

  w.bytes(CMD.alignLeft)
  w.bytes(CMD.sizeNormal)
  w.bytes(CMD.feed(3))
  if (options.openDrawer) w.bytes(CMD.drawerKick)
  if (options.cutPaper !== false) w.bytes(CMD.cut)

  return w.toUint8Array()
}

/**
 * Converts a canvas to a 1-bit ESC/POS raster bitmap.
 *
 * Uses GS v 0 (raster bit image) which is the most widely supported
 * command across thermal printer brands. The width must be a multiple
 * of 8 pixels (1 byte per 8 horizontal dots); we pad to enforce that.
 *
 * Format: GS 0x76 0x30 m xL xH yL yH d1...dk
 *   m=0  : normal density
 *   xL/xH: bytes per row (width / 8), little-endian
 *   yL/yH: number of rows (height), little-endian
 */
function canvasToEscPosRaster(canvas) {
  const rawW = canvas.width
  const rawH = canvas.height
  if (!rawW || !rawH) return null

  // Width must be a multiple of 8 (one byte = 8 horizontal dots)
  const w = Math.ceil(rawW / 8) * 8
  const h = rawH // height does not need to be aligned

  // Normalise to a clean white canvas of the required dimensions
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(canvas, 0, 0)

  const imgData = ctx.getImageData(0, 0, w, h)
  const px = imgData.data

  // Pack pixels: 1 bit per dot, MSB first (leftmost dot = bit 7 of byte 0)
  const bytesPerRow = w >> 3 // w / 8
  const bitmap = new Uint8Array(bytesPerRow * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pi = (y * w + x) * 4
      // Luminance threshold — dark pixels print as ink (bit = 1)
      const lum = 0.299 * px[pi] + 0.587 * px[pi + 1] + 0.114 * px[pi + 2]
      if (lum < 128) {
        bitmap[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7)
      }
    }
  }

  // GS v 0 command header
  // Note: the command byte is 0x76, then mode byte 0x30 (ASCII '0' = normal density)
  // Some docs write it as GS v 0 m — the mode parameter is 0x30 for normal density.
  const xL = bytesPerRow & 0xff
  const xH = (bytesPerRow >> 8) & 0xff
  const yL = h & 0xff
  const yH = (h >> 8) & 0xff
  const header = new Uint8Array([GS, 0x76, 0x30, 0x00, xL, xH, yL, yH])

  const out = new Uint8Array(header.length + bitmap.length)
  out.set(header)
  out.set(bitmap, header.length)
  return out
}

/**
 * Renders a simple icon to a canvas using primitives, then converts to ESC/POS
 * raster. We avoid SVG/Path2D because small canvases (48 px) do not always
 * render complex paths cleanly, and Path2D is not available in all environments.
 */
export async function iconToBitmap(iconName, size = 48) {
  const s = Math.max(24, Math.min(96, size))
  const canvas = document.createElement('canvas')
  canvas.width = s
  canvas.height = s
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  // White background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, s, s)

  ctx.fillStyle = '#000000'
  const cx = s / 2
  const cy = s / 2
  const r = s * 0.38 // radius of the main circle

  switch (iconName) {
    case 'heart': {
      // Draw a heart using two circles and a triangle
      const hr = s * 0.22
      const hy = cy - s * 0.08
      ctx.beginPath()
      ctx.arc(cx - hr * 0.9, hy, hr, 0, Math.PI * 2)
      ctx.arc(cx + hr * 0.9, hy, hr, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(cx - hr * 1.7, hy + hr * 0.3)
      ctx.lineTo(cx, cy + s * 0.42)
      ctx.lineTo(cx + hr * 1.7, hy + hr * 0.3)
      ctx.fill()
      break
    }
    case 'coffee': {
      // Cup body
      const cw = s * 0.6
      const ch = s * 0.5
      const cx2 = cx - cw / 2
      const cy2 = cy - ch / 2 + s * 0.05
      ctx.fillRect(cx2, cy2, cw, ch)
      // Handle
      ctx.beginPath()
      ctx.arc(cx2 + cw, cy2 + ch * 0.35, s * 0.12, -Math.PI / 2, Math.PI / 2)
      ctx.lineWidth = s * 0.06
      ctx.strokeStyle = '#000000'
      ctx.stroke()
      // Steam
      ctx.lineWidth = s * 0.04
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.moveTo(cx + i * s * 0.12, cy2 - s * 0.12)
        ctx.quadraticCurveTo(cx + i * s * 0.12 + s * 0.06, cy2 - s * 0.22, cx + i * s * 0.12, cy2 - s * 0.28)
        ctx.stroke()
      }
      break
    }
    case 'thumb': {
      // Thumb up: rectangle + circle for thumb
      const tw = s * 0.35
      const th = s * 0.55
      ctx.fillRect(cx - tw / 2, cy - th / 2 + s * 0.1, tw, th)
      ctx.beginPath()
      ctx.arc(cx, cy - th / 2 + s * 0.1, tw / 2, Math.PI, 0)
      ctx.fill()
      // Four fingers as small rectangles
      const fw = s * 0.08
      const fh = s * 0.25
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(cx + tw / 2 + i * fw * 1.1, cy - fh / 2 + s * 0.05, fw, fh)
      }
      break
    }
    case 'smile':
    default: {
      // Face circle
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.lineWidth = s * 0.05
      ctx.strokeStyle = '#000000'
      ctx.stroke()
      // Eyes
      const er = s * 0.06
      ctx.beginPath()
      ctx.arc(cx - s * 0.12, cy - s * 0.08, er, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx + s * 0.12, cy - s * 0.08, er, 0, Math.PI * 2)
      ctx.fill()
      // Smile
      ctx.beginPath()
      ctx.arc(cx, cy + s * 0.02, s * 0.18, 0.2 * Math.PI, 0.8 * Math.PI)
      ctx.lineWidth = s * 0.05
      ctx.stroke()
      break
    }
  }

  return canvasToEscPosRaster(canvas)
}

/**
 * Converts an image (from a data URL or URL) to ESC/POS raster bytes.
 *
 * The logo is uploaded by the user as a PNG/JPG and stored as a data URL in
 * localStorage, so it is always same-origin. We draw it to a canvas, convert
 * to 1-bit black/white, and pack the pixels for the printer.
 *
 * We scale the image so its printed width never exceeds `maxWidthPx` dots.
 * On a 58 mm printer at 203 dpi that is about 384 dots; on 80 mm about 576.
 * Keeping the image narrower than the paper prevents it being clipped.
 */
export async function imageToBitmap(dataUrl, maxWidthPx = 192) {
  if (!dataUrl) return null
  return new Promise((resolve) => {
    const img = new Image()

    img.onload = () => {
      if (!img.width || !img.height) { resolve(null); return }

      // Scale to fit within maxWidthPx while keeping aspect ratio
      const scale = Math.min(1, maxWidthPx / img.width)
      const drawW = Math.round(img.width * scale)
      const drawH = Math.round(img.height * scale)

      // Width must be a multiple of 8 for the raster command
      const canvasW = Math.ceil(drawW / 8) * 8
      const canvasH = drawH

      const canvas = document.createElement('canvas')
      canvas.width = canvasW
      canvas.height = canvasH
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) { resolve(null); return }

      // White background so transparent PNGs print correctly
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvasW, canvasH)
      ctx.drawImage(img, 0, 0, drawW, drawH)

      // Convert to true 1-bit: grayscale + threshold
      const imgData = ctx.getImageData(0, 0, canvasW, canvasH)
      const d = imgData.data
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
        const v = lum < 128 ? 0 : 255
        d[i] = d[i + 1] = d[i + 2] = v
        d[i + 3] = 255
      }
      ctx.putImageData(imgData, 0, 0)

      resolve(canvasToEscPosRaster(canvas))
    }

    img.onerror = () => resolve(null)

    // Data URLs are same-origin; external URLs would need crossOrigin.
    // For safety, set it only for non-data URLs to avoid tainting the canvas.
    if (!dataUrl.startsWith('data:')) {
      img.crossOrigin = 'anonymous'
    }
    img.src = dataUrl
  })
}

/**
 * Native QR code command (GS ( k).
 * Model 2, byte mode. Error correction level is selectable.
 */
export function buildNativeQr(value, size = 6, level = 'M') {
  const data = new TextEncoder().encode(toPrinterText(value))
  const len = data.length + 3
  const pL = len & 0xff
  const pH = (len >> 8) & 0xff
  const ecMap = { L: 48, M: 49, Q: 50, H: 51 }
  const ec = ecMap[level] || 49

  const out = new ByteWriter()
  // Select model 2
  out.bytes([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00])
  // Module size (1 to 16 dots)
  out.bytes([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, Math.max(1, Math.min(16, size))])
  // Error correction level
  out.bytes([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, ec])
  // Store the data
  out.bytes([GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30])
  out.bytes(Array.from(data))
  // Print the stored symbol
  out.bytes([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30])
  return out.toUint8Array()
}

/** Native Code128 barcode command (GS k, function B). */
export function buildNativeBarcode(value) {
  const text = toPrinterText(value).replace(/[^\x20-\x7e]/g, '')
  if (!text) return new Uint8Array()
  const out = new ByteWriter()
  out.bytes([GS, 0x68, 0x50]) // barcode height 80 dots
  out.bytes([GS, 0x77, 0x02]) // module width
  out.bytes([GS, 0x48, 0x02]) // print HRI below
  out.bytes([GS, 0x6b, 0x49, text.length + 2, 0x7b, 0x42])
  out.bytes(Array.from(new TextEncoder().encode(text)))
  return out.toUint8Array()
}

/* ------------------------------------------------------------------ */
/* Bluetooth transport                                                */
/* ------------------------------------------------------------------ */

/**
 * Service/characteristic pairs that thermal printers advertise. Most expose
 * the vendor-specific 0x18F0 service; some clone printers use the Nordic UART
 * or a generic serial profile. We probe all of them rather than asking the
 * user to know their printer's UUID.
 */
const KNOWN_SERVICES = [
  { service: '000018f0-0000-1000-8000-00805f9b34fb', write: '00002af1-0000-1000-8000-00805f9b34fb' },
  { service: '0000ff00-0000-1000-8000-00805f9b34fb', write: '0000ff02-0000-1000-8000-00805f9b34fb' },
  { service: '0000ffe0-0000-1000-8000-00805f9b34fb', write: '0000ffe1-0000-1000-8000-00805f9b34fb' },
  { service: '49535343-fe7d-4ae5-8fa9-9fafd205e455', write: '49535343-8841-43f4-a8d4-ecbe34729bb3' },
  { service: 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', write: 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f' },
]

export const BLUETOOTH_SUPPORTED = () =>
  typeof navigator !== 'undefined' && Boolean(navigator.bluetooth)

/**
 * Holds one printer connection for the lifetime of the page. Keeping it alive
 * matters: re-pairing on every print is slow and the browser prompt appears
 * each time, which is exactly the kind of friction that makes a shop owner
 * stop using the app.
 */
export class PrinterConnection {
  constructor() {
    this.device = null
    this.characteristic = null
    this.chunkSize = 180
  }

  get connected() {
    return Boolean(this.device?.gatt?.connected && this.characteristic)
  }

  get deviceName() {
    return this.device?.name || ''
  }

  /**
   * Opens the browser's device picker and connects to the chosen printer.
   * Must be called from a user gesture.
   */
  async connect() {
    if (!BLUETOOTH_SUPPORTED()) {
      throw new Error('Browser ini belum mendukung Bluetooth. Pakai Chrome di Android atau di komputer.')
    }

    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: KNOWN_SERVICES.map((k) => k.service),
    })

    const server = await device.gatt.connect()

    let found = null
    // First try the known vendor services, then fall back to scanning every
    // service the device exposes for a writable characteristic.
    for (const known of KNOWN_SERVICES) {
      try {
        const svc = await server.getPrimaryService(known.service)
        found = await svc.getCharacteristic(known.write)
        break
      } catch {
        /* this printer does not use that profile, try the next */
      }
    }

    if (!found) {
      const services = await server.getPrimaryServices()
      for (const svc of services) {
        const chars = await svc.getCharacteristics()
        const writable = chars.find(
          (c) => c.properties.write || c.properties.writeWithoutResponse,
        )
        if (writable) {
          found = writable
          break
        }
      }
    }

    if (!found) {
      device.gatt.disconnect()
      throw new Error('Printer terhubung tetapi tidak punya jalur tulis. Coba printer lain.')
    }

    this.device = device
    this.characteristic = found

    device.addEventListener('gattserverdisconnected', () => {
      this.characteristic = null
    })

    return { name: device.name || 'Printer thermal' }
  }

  disconnect() {
    try {
      this.device?.gatt?.disconnect()
    } catch {
      /* already gone */
    }
    this.device = null
    this.characteristic = null
  }

  /**
   * Writes bytes in chunks.
   *
   * BLE has a hard limit on a single write (often 20 bytes, sometimes 512).
   * Printers silently drop anything larger, which shows up as a receipt that
   * stops halfway. Writing in small chunks with a tiny pause between them is
   * the fix that actually holds across printer models.
   */
  async write(bytes, onProgress) {
    if (!this.characteristic) throw new Error('Printer belum terhubung')

    const total = bytes.length
    let sent = 0
    const supportsNoResponse = this.characteristic.properties.writeWithoutResponse
    // 100 bytes is comfortably within BLE MTU across printer models. Sending
    // larger slices at once risks silent buffer overruns on cheap printers.
    const CHUNK = 100

    // Detect ESC/POS raster headers (GS v 0 / GS * commands) so we can apply
    // a longer drain delay after bitmap data, which takes the printer more time
    // to process than plain text.
    const GS_BYTE = 0x1d
    let insideBitmap = false

    while (sent < total) {
      const slice = bytes.slice(sent, Math.min(sent + CHUNK, total))

      // Check if this slice starts or contains a GS raster command
      const hasRasterHeader =
        slice.some((b, i) => b === GS_BYTE && slice[i + 1] === 0x76)

      if (hasRasterHeader) insideBitmap = true

      if (supportsNoResponse) {
        await this.characteristic.writeValueWithoutResponse(slice)
      } else {
        await this.characteristic.writeValue(slice)
      }
      sent += slice.length
      if (onProgress) onProgress(sent / total)

      // After bitmap data the printer's raster decoder needs more time.
      // Plain text: 20 ms. Bitmap chunks: 50 ms. This prevents the printer
      // buffer from overflowing on 58 mm printers with small internal queues.
      const delay = insideBitmap ? 50 : 20
      await new Promise((r) => setTimeout(r, delay))

      // Once we see the first non-GS byte after a bitmap block, leave bitmap mode
      if (insideBitmap && !hasRasterHeader && slice[0] !== GS_BYTE) {
        insideBitmap = false
      }
    }
    return sent
  }

  async print(bytes, onProgress) {
    if (!this.connected) await this.connect()
    return this.write(bytes, onProgress)
  }
}

/** One shared connection for the whole app session. */
export const printer = new PrinterConnection()

/** Small test print so a shop owner can confirm the printer works. */
export function buildTestPrint(deviceName = '') {
  const w = new ByteWriter()
  w.bytes(CMD.init)
  w.bytes(CMD.alignCenter)
  w.bytes(CMD.boldOn)
  w.bytes(CMD.sizeDouble)
  w.line('UJI CETAK')
  w.bytes(CMD.sizeNormal)
  w.bytes(CMD.boldOff)
  w.line('')
  w.line(toPrinterText(deviceName || 'Printer thermal'))
  w.line('')
  w.bytes(CMD.alignLeft)
  w.line('-'.repeat(32))
  w.line('Jika kertas ini keluar,')
  w.line('printer Anda siap dipakai.')
  w.line('-'.repeat(32))
  w.line('')
  w.line('0123456789 ABCDEFGHIJ')
  w.line('abcdefghij .,:;!?@#%&*()')
  w.bytes(CMD.feed(3))
  w.bytes(CMD.cut)
  return w.toUint8Array()
}
