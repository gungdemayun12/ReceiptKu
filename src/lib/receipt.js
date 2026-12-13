/**
 * One receipt, described once as data.
 *
 * The preview, the print sheet, the PNG export and the ESC/POS writer all read
 * this same tree. Before, each of those four paths re-implemented the layout in
 * its own code, so they drifted apart. Now there is one description and four
 * renderers.
 *
 * Node shapes:
 *   { type: 'center' | 'line' | 'between' | 'item', ... , size, bold, italic, muted }
 *   { type: 'rule', style }
 *   { type: 'logo', src, size, shape }
 *   { type: 'qr', value, size, ... }
 *   { type: 'barcode', value }
 *   { type: 'spacer', h }
 */

import { formatReceiptDate, bareNumber, terbilang } from './format.js'
import { resolveLabels } from './labels.js'

const s = (v) => String(v ?? '').trim()

/**
 * The label a payment method prints under.
 *
 * "Tunai" is a value the user typed, not a label, so it is passed through.
 * An empty method falls back to the user's own label for "payment", which is
 * how a shop that renamed it to "Payment" or "Metode" gets that word.
 */
const paymentLabel = (method, labels) => {
  const m = s(method)
  if (m) return m
  return labels.payment || 'Pembayaran'
}

/**
 * @param {object} input
 * @param {object} input.header
 * @param {Array}  input.items
 * @param {object} input.bill
 * @param {object} input.settings
 * @param {object} input.totals  from computeTotals()
 * @param {string} input.logoImage
 */
export function buildReceipt({ header, items, bill, settings, totals, logoImage }) {
  const nodes = []
  const layout = settings.receiptLayout || 'classic'
  const money = (n) => bareNumber(n)
  /* Every printed word that the user may rename comes from here. Untouched
     keys resolve to their Indonesian default, so a receipt nobody has
     customised prints exactly as before. */
  const L = resolveLabels(settings.labels)

  /* ---- Header: logo, name, address, contacts ---- */
  if (settings.showLogo) {
    if (logoImage) {
      nodes.push({ type: 'logo', src: logoImage, size: Number(settings.logoSize) || 96, shape: settings.logoShape || 'rounded' })
    } else if (s(settings.logoText)) {
      nodes.push({ type: 'center', text: s(settings.logoText), size: 1.5, bold: true })
    }
  }

  const STORE_NAME_SCALE = {
    normal: { preview: 1.05, print: 1.0 },
    medium: { preview: 1.22, print: 1.15 },
    large: { preview: 1.35, print: 1.35 },
  }
  const nameScale = STORE_NAME_SCALE[settings.storeNameSize] || STORE_NAME_SCALE.normal

  if (s(header.storeName)) {
    nodes.push({
      type: 'center',
      text: s(header.storeName),
      size: nameScale.preview,
      bold: true,
      spacing: 0.5,
      printSize: nameScale.print,
    })
  }

  s(header.storeSubheading).split('\n').map(s).filter(Boolean).forEach((line) => {
    nodes.push({ type: 'center', text: line, size: 0.92 })
  })

  const addressLines = s(header.storeAddress).split('\n').map(s).filter(Boolean)
  const extraLines = s(header.headerExtra).split('\n').map(s).filter(Boolean)
  const seen = new Set()
  ;[...addressLines, ...extraLines].forEach((line) => {
    const k = line.toLowerCase()
    if (seen.has(k)) return
    seen.add(k)
    nodes.push({ type: 'center', text: line, size: 0.92 })
  })

  const contacts = [header.storePhone, header.storePhone2].map(s).filter(Boolean)
  if (contacts.length) nodes.push({ type: 'center', text: contacts.join(' / '), size: 0.88 })
  if (s(header.storeEmail)) nodes.push({ type: 'center', text: s(header.storeEmail), size: 0.88 })
  if (s(header.storeWebsite)) nodes.push({ type: 'center', text: s(header.storeWebsite), size: 0.88 })
  if (s(header.storeNpwp)) nodes.push({ type: 'center', text: `NPWP ${s(header.storeNpwp)}`, size: 0.85 })

  if (settings.showEmoticon && settings.emoticonPosition === 'top') {
    nodes.push({ type: 'emoticon', position: 'top' })
  }

  if (s(header.receiptTitle)) {
    nodes.push({ type: 'rule' })
    nodes.push({ type: 'center', text: s(header.receiptTitle), size: 1.05, bold: true })
  }

  nodes.push({ type: 'rule' })

  /* ---- Transaction info ---- */
  const txnRows = []
  if (s(header.receiptNumber)) txnRows.push([L.receiptNumber, s(header.receiptNumber)])
  if (s(header.date)) txnRows.push([L.date, formatReceiptDate(header.date)])
  if (settings.showCashier && s(header.cashier)) txnRows.push([L.cashier, s(header.cashier)])
  if (settings.showOrderType && s(header.orderType)) txnRows.push([L.orderType, s(header.orderType)])
  if (settings.showTableNumber && s(header.tableNumber)) txnRows.push([L.tableNumber, s(header.tableNumber)])
  if (settings.showDineIn && s(header.dineInType)) txnRows.push([L.dineIn, s(header.dineInType)])

  if (txnRows.length) {
    txnRows.forEach(([label, value]) => {
      nodes.push({ type: layout === 'table' ? 'between' : 'kv', label, value, size: 0.92 })
    })
    nodes.push({ type: 'rule' })
  }

  /* ---- Customer ---- */
  if (settings.showCustomer && (s(header.customer) || s(header.customerAddress) || s(header.customerPhone))) {
    if (s(header.customer)) nodes.push({ type: 'kv', label: L.customer, value: s(header.customer), size: 0.92 })
    s(header.customerAddress).split('\n').map(s).filter(Boolean).forEach((line) => {
      nodes.push({ type: 'indent', text: line, size: 0.88 })
    })
    if (s(header.customerPhone)) nodes.push({ type: 'indent', text: `${L.customerPhone} ${s(header.customerPhone)}`, size: 0.88 })
    nodes.push({ type: 'rule' })
  }

  /* ---- Items ---- */
  const live = items.filter((i) => s(i.name))
  if (layout === 'table' && live.length) {
    nodes.push({ type: 'tableHead', cols: [L.itemName, L.itemQty, L.itemAmount] })
  }

  live.forEach((item) => {
    const qty = Number(item.qty) || 0
    const gross = qty * (Number(item.price) || 0)
    const discRaw = Math.max(0, Number(item.discount) || 0)
    const discVal = discRaw
      ? Math.min(gross, Math.round(item.discountType === 'percent' ? (gross * discRaw) / 100 : discRaw))
      : 0
    const net = Math.max(0, gross - discVal)

    nodes.push({
      type: 'item',
      layout,
      name: s(item.name),
      qty,
      unit: s(item.unit),
      price: Number(item.price) || 0,
      net,
      discount: discVal,
      discountLabel: L.itemDiscount,
      skuLabel: L.itemSku,
      sku: settings.showItemSku ? s(item.sku) : '',
      note: settings.showItemNote ? s(item.note) : '',
    })
  })

  nodes.push({ type: 'rule' })

  /* ---- Totals ---- */
  nodes.push({ type: 'between', label: L.subtotal, value: money(totals.subtotal), size: 0.95 })

  if (totals.itemDiscountTotal > 0) {
    nodes.push({ type: 'between', label: L.itemDiscountTotal, value: `-${money(totals.itemDiscountTotal)}`, size: 0.95 })
  }

  if (totals.discountAmount > 0) {
    const label = bill.discountType === 'percent' ? `${L.discount} (${bill.discount}%)` : L.discount
    nodes.push({ type: 'between', label, value: `-${money(totals.discountAmount)}`, size: 0.95 })
  }

  if (totals.serviceAmount > 0) {
    const base = s(bill.serviceLabel) || L.service
    const label = bill.serviceChargeType === 'percent' ? `${base} (${bill.serviceCharge}%)` : base
    nodes.push({ type: 'between', label, value: money(totals.serviceAmount), size: 0.95 })
  }

  if (totals.taxAmount > 0) {
    const base = s(bill.taxLabel) || L.tax
    const label = bill.taxType === 'percent' ? `${base} (${bill.tax}%)` : base
    nodes.push({ type: 'between', label, value: money(totals.taxAmount), size: 0.95 })
  }

  if (totals.rounding !== 0) {
    nodes.push({
      type: 'between',
      label: L.rounding,
      value: `${totals.rounding > 0 ? '+' : '-'}${money(Math.abs(totals.rounding))}`,
      size: 0.95,
    })
  }

  nodes.push({ type: 'between', label: L.total, value: money(totals.total), size: 1.12, bold: true })

  if (totals.paid > 0) {
    nodes.push({ type: 'between', label: paymentLabel(bill.paymentMethod, L), value: money(totals.paid), size: 0.95 })
    if (totals.change < 0) {
      nodes.push({ type: 'between', label: L.shortfall, value: money(Math.abs(totals.change)), size: 0.95, bold: true })
    } else if (settings.showChange) {
      nodes.push({ type: 'between', label: L.change, value: money(totals.change), size: 0.95 })
    }
  }

  if (settings.showTerbilang && totals.total > 0) {
    nodes.push({ type: 'note', text: `${L.terbilang}: ${terbilang(totals.total)} Rupiah`, size: 0.85, italic: true })
  }

  if (s(header.loyaltyPoints)) {
    nodes.push({ type: 'between', label: L.loyalty, value: s(header.loyaltyPoints), size: 0.9 })
  }

  nodes.push({ type: 'rule' })

  /* ---- QR, barcode, ticket ---- */
  if (settings.showQRCode && s(settings.qrCodeData)) {
    if (s(settings.qrCodeText)) {
      s(settings.qrCodeText).split('\n').map(s).filter(Boolean).forEach((line) => {
        nodes.push({ type: 'center', text: line, size: 0.88, bold: true })
      })
    }
    nodes.push({
      type: 'qr',
      value: s(settings.qrCodeData),
      size: Number(settings.qrCodeSize) || 132,
      fg: settings.qrCodeFgColor,
      bg: settings.qrCodeBgColor,
      level: settings.qrCodeLevel || 'M',
      border: Boolean(settings.qrCodeBorder),
    })
    if (s(settings.qrCodeBottomText)) {
      s(settings.qrCodeBottomText).split('\n').map(s).filter(Boolean).forEach((line) => {
        nodes.push({ type: 'center', text: line, size: 0.88 })
      })
    }
  }

  if (settings.showBarcode && s(settings.barcodeText || header.receiptNumber)) {
    if (s(settings.barcodeTopText)) nodes.push({ type: 'center', text: s(settings.barcodeTopText), size: 0.88, bold: true })
    nodes.push({ type: 'barcode', value: s(settings.barcodeText || header.receiptNumber) })
    if (s(settings.barcodeBottomText)) {
      s(settings.barcodeBottomText).split('\n').map(s).filter(Boolean).forEach((line) => {
        nodes.push({ type: 'center', text: line, size: 0.88 })
      })
    }
  }

  if (s(header.ticketNumber)) {
    nodes.push({ type: 'center', text: L.ticketHeading, size: 0.72, spacing: 1.5 })
    nodes.push({ type: 'center', text: s(header.ticketNumber), size: 1.7, bold: true })
  }

  /* ---- Footer ---- */
  if (s(header.note)) {
    s(header.note).split('\n').map(s).filter(Boolean).forEach((line) => {
      nodes.push({ type: 'note', text: line, size: 0.88, italic: true })
    })
  }

  if (s(header.socialMedia)) nodes.push({ type: 'center', text: s(header.socialMedia), size: 0.9, bold: true })
  if (s(header.wifiPassword)) nodes.push({ type: 'center', text: `${L.wifi}: ${s(header.wifiPassword)}`, size: 0.88 })

  s(header.footer).split('\n').map(s).filter(Boolean).forEach((line) => {
    nodes.push({ type: 'center', text: line, size: 0.9 })
  })

  /* Custom footer lines, in the order the shop owner arranged them. */
  const customLines = Array.isArray(header.customLines) ? header.customLines : []
  customLines.forEach((line) => {
    const text = s(line?.text)
    if (!text) return
    const align = line.align === 'left' || line.align === 'right' ? line.align : 'center'
    // A custom line may itself contain newlines; each becomes its own row.
    text.split('\n').map(s).filter(Boolean).forEach((part) => {
      nodes.push({ type: 'center', text: part, size: 0.9, bold: Boolean(line.bold), align })
    })
  })

  if (settings.showEmoticon && settings.emoticonPosition === 'footer') {
    nodes.push({ type: 'emoticon', position: 'footer' })
  }

  if (settings.showThankYou && s(settings.thankYouText)) {
    nodes.push({ type: 'center', text: s(settings.thankYouText), size: 0.95, bold: true })
  }

  return nodes
}

