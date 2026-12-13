import { forwardRef, useEffect, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBluetooth } from '@fortawesome/free-brands-svg-icons'
import {
  faImage,
  faReceipt,
  faBox,
  faQrcode,
  faSpinner,
  faPenToSquare,
  faCircleInfo,
  faSliders,
  faArrowRight,
} from '@fortawesome/free-solid-svg-icons'
import ReceiptPaper from './ReceiptPaper.jsx'
import BluetoothPanel from './BluetoothPanel.jsx'
import { rupiah, PAPER_SIZES, paperWidthPx } from '../lib/format.js'

/**
 * Shows the receipt at its true paper width, scaled down to fit its container.
 *
 * Without this, a narrow container squeezes the paper and every row reflows
 * into one character per line, which is unreadable. A transform keeps the
 * layout identical to what prints and only shrinks the picture.
 */
function ReceiptFit({ children, naturalWidth }) {
  const boxRef = useRef(null)
  const innerRef = useRef(null)
  const [scale, setScale] = useState(1)
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const box = boxRef.current
    const inner = innerRef.current
    if (!box || !inner) return

    const measure = () => {
      const avail = box.clientWidth
      if (!avail) return
      const next = Math.min(1, avail / naturalWidth)
      setScale(next)
      // Reserve the scaled height so the surrounding panel scrolls correctly.
      setHeight(inner.offsetHeight * next)
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    ro.observe(inner)
    return () => ro.disconnect()
  }, [naturalWidth])

  /* The paper is scaled with `transform-origin: top left`, so the visible width
     is `naturalWidth * scale`. Reserving exactly that width and letting the
     flex parent centre it keeps the paper in the middle of the panel at any
     zoom, including when it is narrower than the frame (58 mm on a phone). */
  const visibleWidth = naturalWidth * scale

  return (
    <div className="receipt-fit" ref={boxRef} style={{ height: height || undefined }}>
      <div
        className="receipt-fit-inner"
        ref={innerRef}
        style={{
          width: `${visibleWidth}px`,
        }}
      >
        <div
          style={{
            width: `${naturalWidth}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

/** The live paper, shared by the preview panel and the PNG export. */
export const ReceiptPreview = forwardRef(function ReceiptPreview({ nodes, settings, className = '' }, ref) {
  const naturalWidth = paperWidthPx(settings.paperSize)
  return (
    <div className={`receipt-stage ${className}`}>
      <ReceiptFit naturalWidth={naturalWidth}>
        <div
          data-receipt-print
          data-paper-size={settings.paperSize}
          data-margin={settings.printMargin || 4}
          style={{ display: 'contents' }}
        >
          <ReceiptPaper ref={ref} nodes={nodes} settings={settings} />
        </div>
      </ReceiptFit>
    </div>
  )
})

function Specs({ settings, totals }) {
  const paper = PAPER_SIZES.find((p) => p.value === Number(settings.paperSize))
  return (
    <div className="spec-list">
      <span className="spec"><FontAwesomeIcon icon={faReceipt} aria-hidden="true" /> {paper?.label || `${settings.paperSize} mm`}</span>
      <span className="spec"><FontAwesomeIcon icon={faBox} aria-hidden="true" /> {totals.itemCount} barang</span>
      <span className="spec"><FontAwesomeIcon icon={faQrcode} aria-hidden="true" /> QR {settings.showQRCode ? 'aktif' : 'mati'}</span>
      <span className="spec"><strong style={{ color: 'var(--ink)' }}>{rupiah(totals.total)}</strong></span>
    </div>
  )
}

/**
 * The two output buttons. Bluetooth printing is primary because it is the
 * point of the app; PNG is the single secondary path for sharing a picture.
 */
export function PrintActions({ onPrint, onPng, busy, progress }) {
  const printing = busy && progress > 0
  return (
    <div className="print-actions">
      <button type="button" className="btn btn-primary btn-block" onClick={onPrint} disabled={busy}>
        <FontAwesomeIcon icon={printing ? faSpinner : faBluetooth} spin={printing} aria-hidden="true" />
        {printing ? `Mengirim ${Math.round(progress * 100)}%` : 'Cetak ke printer'}
      </button>
      <button type="button" className="btn btn-secondary btn-block" onClick={onPng} disabled={busy}>
        <FontAwesomeIcon icon={faImage} aria-hidden="true" /> Simpan gambar PNG
      </button>
      {printing && (
        <div className="print-progress" role="status" aria-live="polite">
          <span style={{ width: `${Math.round(progress * 100)}%` }} />
          <span className="sr-only">Mengirim struk ke printer, {Math.round(progress * 100)} persen</span>
        </div>
      )}
    </div>
  )
}

/**
 * The preview and print panel: one focused screen with the paper on the left
 * and everything that acts on it (printer connection, print, export, receipt
 * settings) on the right.
 */
export function PreviewPage({
  nodes,
  settings,
  totals,
  onPrint,
  onPng,
  onBack,
  onEditSettings,
  busy,
  progress,
  receiptRef,
  notify,
  showingDummy,
  onStartFilling,
}) {
  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h1 className="panel-title">Preview &amp; cetak</h1>
          <p className="panel-sub">
            Periksa tampilannya, lalu cetak ke printer Bluetooth. Yang terlihat di sini persis yang keluar dari printer.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" /> Kembali ke input
        </button>
      </div>

      {showingDummy && (
        <div className="dummy-note" role="status">
          <span className="dummy-icon" aria-hidden="true">
            <FontAwesomeIcon icon={faCircleInfo} />
          </span>
          <div>
            <strong>Ini contoh struk.</strong> Belum ada data yang Anda isi, jadi yang tampil adalah gambaran
            struk. Begitu Anda mulai mengisi, preview berubah memakai data Anda.
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onStartFilling}>
            Mulai isi data <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="preview-grid">
        <div className="preview-paper">
          <ReceiptPreview nodes={nodes} settings={settings} ref={receiptRef} />
        </div>

        <div className="preview-side">
          <div className="preview-block">
            <h2 className="preview-block-title">Printer Bluetooth</h2>
            <BluetoothPanel notify={notify} />
            <PrintActions onPrint={onPrint} onPng={onPng} busy={busy} progress={progress} />
          </div>

          <div className="preview-block">
            <h2 className="preview-block-title">Struk</h2>
            <Specs settings={settings} totals={totals} />
            <button type="button" className="btn btn-secondary btn-block" onClick={onEditSettings} style={{ marginTop: '10px' }}>
              <FontAwesomeIcon icon={faSliders} aria-hidden="true" /> Atur tampilan struk
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
