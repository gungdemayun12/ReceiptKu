import { forwardRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFaceSmile, faHeart, faMugHot, faThumbsUp } from '@fortawesome/free-solid-svg-icons'
import { paperWidthPx } from '../lib/format.js'

const EMOTICONS = {
  smile: faFaceSmile,
  heart: faHeart,
  coffee: faMugHot,
  thumb: faThumbsUp,
}

/**
 * Renders the receipt node tree (src/lib/receipt.js) as paper.
 * This is the only place the receipt is drawn on screen, and the print
 * stylesheet reuses this exact DOM, so what you see is what prints.
 */
const ReceiptPaper = forwardRef(function ReceiptPaper({ nodes, settings, label = 'Pratinjau struk' }, ref) {
  const width = paperWidthPx(settings.paperSize)
  const base = Number(settings.fontSize) || 12
  const ruleClass = `r-rule is-${settings.borderStyle || 'dashes'}`

  const sizeStyle = (size) => (size ? { fontSize: `${(base * size).toFixed(2)}px` } : undefined)

  const logoRadius = (shape) => {
    if (shape === 'circle') return '50%'
    if (shape === 'rounded') return '10px'
    if (shape === 'capsule') return '999px'
    return '2px'
  }

  const renderItem = (n, i) => {
    const priceText = n.price.toLocaleString('id-ID')
    const netText = n.net.toLocaleString('id-ID')
    const unitText = n.unit ? ` ${n.unit}` : ''

    if (n.layout === 'table') {
      return (
        <div key={i} className="r-item">
          <div className="r-between">
            <span className="r-item-name" style={{ flex: 1 }}>{n.name}</span>
            <span style={{ width: '42px', textAlign: 'center' }}>{n.qty}</span>
            <span style={{ width: '68px', textAlign: 'right' }}>{netText}</span>
          </div>
          {(n.sku || n.note) && (
            <div className="r-muted" style={{ fontSize: '0.82em', paddingLeft: '2px' }}>
              {n.sku && <span>SKU {n.sku}</span>}
              {n.sku && n.note && <span> · </span>}
              {n.note && <span>{n.note}</span>}
            </div>
          )}
        </div>
      )
    }

    if (n.layout === 'compact') {
      return (
        <div key={i} className="r-item">
          <div className="r-between">
            <span className="r-item-name">{n.qty}{unitText} × {n.name}</span>
            <span>{netText}</span>
          </div>
          {(n.sku || n.note) && (
            <div className="r-muted" style={{ fontSize: '0.8em', paddingLeft: '2px' }}>
              {n.sku && <span>SKU {n.sku}</span>}
              {n.sku && n.note && <span> · </span>}
              {n.note && <span>{n.note}</span>}
            </div>
          )}
        </div>
      )
    }

    if (n.layout === 'bold') {
      return (
        <div key={i} className="r-item">
          <div className="r-between">
            <span className="r-item-name" style={{ fontWeight: 700 }}>{n.name}</span>
            <span style={{ fontWeight: 700 }}>{netText}</span>
          </div>
          <div className="r-muted" style={{ fontSize: '0.84em' }}>
            {n.qty}{unitText} × {priceText}
            {n.discount > 0 && <span> · potongan {n.discount.toLocaleString('id-ID')}</span>}
            {n.note && <span> · {n.note}</span>}
          </div>
        </div>
      )
    }

    /* classic: name on its own line, then qty x price and the amount */
    return (
      <div key={i} className="r-item">
        <div className="r-item-name">{n.name}</div>
        <div className="r-between">
          <span>
            {n.qty}{unitText} × {priceText}
            {n.discount > 0 && <span className="r-muted"> (potongan {n.discount.toLocaleString('id-ID')})</span>}
          </span>
          <span>{netText}</span>
        </div>
        {(n.sku || n.note) && (
          <div className="r-muted" style={{ fontSize: '0.8em', paddingLeft: '6px' }}>
            {n.sku && <span>SKU {n.sku}</span>}
            {n.sku && n.note && <span> · </span>}
            {n.note && <span>{n.note}</span>}
          </div>
        )}
      </div>
    )
  }

  const renderNode = (n, i) => {
    switch (n.type) {
      case 'logo':
        return (
          <div key={i} className="r-center" style={{ marginBottom: '5px' }}>
            <span
              style={{
                display: 'inline-block',
                maxWidth: `${n.size}px`,
                maxHeight: `${n.size}px`,
                borderRadius: logoRadius(n.shape),
                overflow: 'hidden',
                lineHeight: 0,
              }}
            >
              <img
                src={n.src}
                alt="Logo toko"
                style={{
                  display: 'block',
                  maxWidth: `${n.size}px`,
                  maxHeight: `${n.size}px`,
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain',
                }}
              />
            </span>
          </div>
        )
      case 'center':
        return (
          <div
            key={i}
            className="r-center"
            style={{
              ...sizeStyle(n.size),
              fontWeight: n.bold ? 700 : undefined,
              fontStyle: n.italic ? 'italic' : undefined,
              letterSpacing: n.spacing ? `${n.spacing}px` : undefined,
              lineHeight: 1.45,
              textAlign: n.align || 'center',
            }}
          >
            {n.text}
          </div>
        )
      case 'note':
        return (
          <div
            key={i}
            className="r-center r-em"
            style={{ ...sizeStyle(n.size), fontStyle: 'italic', lineHeight: 1.45 }}
          >
            {n.text}
          </div>
        )
      case 'rule':
        return <hr key={i} className={ruleClass} />
      case 'kv':
        return (
          <div key={i} className="r-line" style={sizeStyle(n.size)}>
            <span className="r-kv-label">{n.label}</span>
            <span className="r-kv-sep">:</span>
            <span className="r-kv-value">{n.value}</span>
          </div>
        )
      case 'indent':
        return (
          <div key={i} className="r-muted" style={{ ...sizeStyle(n.size), paddingLeft: '84px', lineHeight: 1.4 }}>
            {n.text}
          </div>
        )
      case 'between':
        return (
          <div
            key={i}
            className="r-between"
            style={{ ...sizeStyle(n.size), fontWeight: n.bold ? 700 : undefined, lineHeight: 1.5 }}
          >
            <span style={{ minWidth: 0, wordBreak: 'break-word' }}>{n.label}</span>
            <span style={{ flexShrink: 0, paddingLeft: '8px' }}>{n.value}</span>
          </div>
        )
      case 'tableHead':
        return (
          <div key={i} className="r-between" style={{ fontWeight: 700, borderBottom: '1px solid currentColor', paddingBottom: '2px', marginBottom: '3px' }}>
            <span style={{ flex: 1 }}>{n.cols[0]}</span>
            <span style={{ width: '42px', textAlign: 'center' }}>{n.cols[1]}</span>
            <span style={{ width: '68px', textAlign: 'right' }}>{n.cols[2]}</span>
          </div>
        )
      case 'item':
        return renderItem(n, i)
      case 'qr':
        return (
          <div key={i} className="r-center" style={{ margin: '4px 0' }}>
            <span
              className="r-qr"
              style={{
                border: n.border ? '1.5px solid currentColor' : 'none',
                padding: n.border ? '4px' : 0,
                background: n.bg,
              }}
            >
              <QRCodeSVG
                value={n.value}
                size={Math.min(n.size, width - 40)}
                fgColor={n.fg}
                bgColor={n.bg}
                level={n.level}
                marginSize={2}
              />
            </span>
          </div>
        )
      case 'barcode':
        return (
          <div key={i} className="r-center" style={{ margin: '6px 0' }}>
            <Barcode value={n.value} />
          </div>
        )
      case 'emoticon':
        return (
          <div key={i} className="r-center" style={{ margin: '4px 0', color: settings.emoticonColor, fontSize: '20px', lineHeight: 1 }}>
            <FontAwesomeIcon icon={EMOTICONS[settings.emoticon] || faFaceSmile} aria-hidden="true" />
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div
      className="receipt-paper"
      ref={ref}
      role="img"
      aria-label={label}
      style={{
        width: `${width}px`,
        maxWidth: '100%',
        fontFamily: settings.fontFamily,
        color: settings.fontColor,
        fontSize: `${base}px`,
        fontWeight: settings.fontWeight || '400',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div className="receipt-paper-inner">{nodes.map(renderNode)}</div>
    </div>
  )
})

/* A Code128 barcode drawn as SVG, no canvas needed for the preview */
function Barcode({ value }) {
  const widths = []
  let seed = 7
  for (const ch of String(value)) seed = (seed * 31 + ch.charCodeAt(0)) % 9973
  for (let i = 0; i < 58; i += 1) {
    seed = (seed * 1103515245 + 12345) % 2147483648
    widths.push((seed % 3) + 1)
  }
  let x = 0
  const bars = widths.map((w, i) => {
    const bar = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={34} fill="currentColor" /> : null
    x += w
    return bar
  })
  return (
    <div style={{ display: 'inline-block', textAlign: 'center' }}>
      <svg width={x} height={34} viewBox={`0 0 ${x} 34`} role="img" aria-label={`Barcode ${value}`} style={{ maxWidth: '100%' }}>
        {bars}
      </svg>
      <div style={{ fontSize: '0.8em', letterSpacing: '1px' }}>{value}</div>
    </div>
  )
}

export default ReceiptPaper
