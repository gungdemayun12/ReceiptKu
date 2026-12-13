/**
 * Receipt labels that the user is allowed to rename.
 *
 * Why this exists: the receipt is a custom document, and a shop with foreign
 * guests needs "No. Struk" to read "Receipt No." without editing code. Every
 * printed label on the receipt comes from here, so renaming one changes the
 * preview, the PNG, and the thermal print at the same time.
 *
 * Shape: `labels` is a flat object of key -> string. A missing or blank entry
 * falls back to the Indonesian default in `DEFAULT_LABELS`, so an untouched
 * receipt prints exactly as before.
 */

/** The label keys the app understands, grouped for the settings UI. */
export const LABEL_GROUPS = [
  {
    id: 'txn',
    title: 'Transaksi',
    keys: [
      ['receiptNumber', 'Nomor struk'],
      ['date', 'Tanggal'],
      ['cashier', 'Kasir'],
      ['orderType', 'Jenis pesanan'],
      ['tableNumber', 'Nomor meja'],
      ['customer', 'Pelanggan'],
      ['customerPhone', 'Nomor HP pelanggan'],
      ['dineIn', 'Tipe pesanan'],
    ],
  },
  {
    id: 'items',
    title: 'Daftar barang',
    keys: [
      ['itemName', 'Kolom nama barang'],
      ['itemQty', 'Kolom jumlah'],
      ['itemAmount', 'Kolom jumlah uang'],
      ['itemDiscount', 'Potongan per barang'],
      ['itemSku', 'SKU barang'],
    ],
  },
  {
    id: 'totals',
    title: 'Perhitungan',
    keys: [
      ['subtotal', 'Subtotal'],
      ['itemDiscountTotal', 'Hemat item'],
      ['discount', 'Diskon'],
      ['service', 'Biaya layanan'],
      ['tax', 'Pajak'],
      ['rounding', 'Pembulatan'],
      ['total', 'Total'],
      ['payment', 'Metode bayar'],
      ['change', 'Kembali'],
      ['shortfall', 'Kurang bayar'],
      ['loyalty', 'Poin loyalitas'],
      ['terbilang', 'Terbilang'],
    ],
  },
  {
    id: 'footer',
    title: 'Penutup',
    keys: [
      ['ticketHeading', 'Judul nomor antrean'],
      ['wifi', 'Kata sandi WiFi'],
    ],
  },
]

/** Every key, flat, in display order. */
export const LABEL_KEYS = LABEL_GROUPS.flatMap((g) => g.keys.map(([k]) => k))

/**
 * The Indonesian defaults. These are what prints when the user never touches
 * a label, and what "Kembalikan ke bawaan" restores.
 */
export const DEFAULT_LABELS = {
  receiptNumber: 'No. Struk',
  date: 'Tanggal',
  cashier: 'Kasir',
  orderType: 'Jenis',
  tableNumber: 'Meja',
  customer: 'Pelanggan',
  customerPhone: 'HP',
  dineIn: 'Tipe',

  itemName: 'Barang',
  itemQty: 'Jml',
  itemAmount: 'Jumlah',
  itemDiscount: 'potongan',
  itemSku: 'SKU',

  subtotal: 'Subtotal',
  itemDiscountTotal: 'Hemat item',
  discount: 'Diskon',
  service: 'Biaya Layanan',
  tax: 'Pajak',
  rounding: 'Pembulatan',
  total: 'TOTAL',
  payment: 'Pembayaran',
  change: 'Kembali',
  shortfall: 'Kurang',
  loyalty: 'Poin',
  terbilang: 'Terbilang',

  ticketHeading: 'NOMOR ANTREAN',
  wifi: 'WiFi',
}

/**
 * Resolves one label: the user's text if present, otherwise the default.
 * Blank strings count as "not set" so clearing a field restores the default
 * instead of printing an empty label.
 */
export function labelOf(labels, key) {
  const custom = labels?.[key]
  if (typeof custom === 'string' && custom.trim()) return custom.trim()
  return DEFAULT_LABELS[key] ?? key
}

/** A complete label set: defaults with the user's overrides applied. */
export function resolveLabels(labels) {
  const out = {}
  for (const key of LABEL_KEYS) out[key] = labelOf(labels, key)
  return out
}

/** True when the user has renamed at least one label. */
export function hasCustomLabels(labels) {
  if (!labels || typeof labels !== 'object') return false
  return LABEL_KEYS.some((k) => {
    const v = labels[k]
    return typeof v === 'string' && v.trim() && v.trim() !== DEFAULT_LABELS[k]
  })
}

/** How many labels differ from the default, for the settings badge. */
export function countCustomLabels(labels) {
  if (!labels || typeof labels !== 'object') return 0
  return LABEL_KEYS.filter((k) => {
    const v = labels[k]
    return typeof v === 'string' && v.trim() && v.trim() !== DEFAULT_LABELS[k]
  }).length
}

/**
 * An English set, offered as a starting point for shops serving tourists.
 * Applied only when the user asks for it; nothing changes by itself.
 */
export const ENGLISH_LABELS = {
  receiptNumber: 'Receipt No.',
  date: 'Date',
  cashier: 'Cashier',
  orderType: 'Type',
  tableNumber: 'Table',
  customer: 'Customer',
  customerPhone: 'Phone',
  dineIn: 'Type',

  itemName: 'Item',
  itemQty: 'Qty',
  itemAmount: 'Amount',
  itemDiscount: 'discount',
  itemSku: 'SKU',

  subtotal: 'Subtotal',
  itemDiscountTotal: 'Item savings',
  discount: 'Discount',
  service: 'Service charge',
  tax: 'Tax',
  rounding: 'Rounding',
  total: 'TOTAL',
  payment: 'Payment',
  change: 'Change',
  shortfall: 'Short by',
  loyalty: 'Points',
  terbilang: 'In words',

  ticketHeading: 'QUEUE NUMBER',
  wifi: 'WiFi',
}

/**
 * Props to spread onto a `Field` so its label becomes renameable.
 *
 * Keeps every section from repeating the same three-property lookup:
 *
 *     <Field {...labelProps('receiptNumber')} ...>
 *
 * Returns `{}` when the section was not given a label setter, so a caller that
 * does not support labels simply keeps the fixed label.
 */
export function labelProps(key, labels, onLabelChange) {
  if (!onLabelChange) return {}
  return {
    labelKey: key,
    labelValue: labelOf(labels, key),
    onLabelChange: (text) => onLabelChange(key, text),
  }
}
