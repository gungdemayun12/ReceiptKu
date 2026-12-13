/**
 * Output paths for this app: Bluetooth thermal printing and PNG export.
 *
 * There is deliberately nothing else. The receipt exists to leave through a
 * thermal printer, so browser print, PDF, and WhatsApp were removed rather
 * than left in as unused buttons.
 *
 * Both paths read the same receipt description (src/lib/receipt.js): the PNG
 * from the rendered DOM, the printer from the node tree. Neither can drift
 * from the preview.
 */

import { safeFilename } from './format.js'
import { buildEscPos } from './bluetooth.js'

/* ------------------------------------------------------------------ */
/* PNG                                                                */
/* ------------------------------------------------------------------ */

/**
 * Rasterises the receipt DOM to a PNG blob at 3x for a crisp file.
 *
 * `fontEmbedCSS` is supplied explicitly because html-to-image's default path
 * reads `cssRules` off every stylesheet, and the browser blocks that for the
 * cross-origin Google Fonts sheet. That throws a SecurityError. We fetch the
 * font CSS ourselves (a normal CORS request, which is allowed) so the receipt
 * keeps its chosen font in the PNG without touching the blocked API.
 */
let fontCssPromise = null

async function getFontEmbedCss() {
  if (fontCssPromise) return fontCssPromise
  fontCssPromise = (async () => {
    try {
      const links = Array.from(document.querySelectorAll('link[rel="stylesheet"][href]'))
      const parts = await Promise.all(
        links.map(async (link) => {
          const res = await fetch(link.href, { mode: 'cors' })
          if (!res.ok) return ''
          const css = await res.text()
          // Only the font faces matter here; keep the payload small.
          return css.includes('@font-face') ? css : ''
        }),
      )
      return parts.join('\n')
    } catch {
      // If the fetch is blocked, html-to-image falls back to system fonts
      // rather than failing the export.
      return ''
    }
  })()
  return fontCssPromise
}

export async function receiptToPngBlob(node, pixelRatio = 3) {
  const { toBlob } = await import('html-to-image')
  const width = node.offsetWidth
  const fontEmbedCSS = await getFontEmbedCss()
  return toBlob(node, {
    pixelRatio,
    backgroundColor: '#ffffff',
    width,
    height: node.offsetHeight,
    style: { boxShadow: 'none', margin: '0' },
    ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
    filter: (el) => !(el instanceof HTMLElement && el.classList.contains('no-export')),
  })
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export async function exportPng(node, receiptNumber) {
  const blob = await receiptToPngBlob(node)
  if (!blob) throw new Error('Gambar struk gagal dibuat')
  downloadBlob(blob, `${safeFilename(receiptNumber || 'struk')}.png`)
}

/* ------------------------------------------------------------------ */
/* Bluetooth thermal print                                            */
/* ------------------------------------------------------------------ */

/**
 * Turns the receipt node tree into ESC/POS bytes.
 *
 * @param {Array}  nodes     from buildReceipt()
 * @param {object} settings  paper size drives the character width
 * @param {object} options   cutPaper, openDrawer
 */
export async function buildPrinterPayload(nodes, settings, logoImage, options = {}) {
  const charsPerLine = Number(settings.paperSize) >= 80 ? 48 : 32
  return buildEscPos(nodes, {
    charsPerLine,
    borderStyle: settings.borderStyle,
    emoticon: settings.emoticon,
    fontSize: Number(settings.fontSize) || 12,
    logoImage,
    cutPaper: options.cutPaper !== false,
    openDrawer: Boolean(options.openDrawer),
  })
}
