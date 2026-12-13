/**
 * Pure helpers for Nota. No React, no DOM: everything here is testable
 * and shared by the form, the receipt preview, the print path and ESC/POS.
 */

/** 1234567 -> "1.234.567" (Indonesian thousands separator). */
export const groupDigits = (n) => {
  const v = Math.round(Number(n) || 0)
  return v.toLocaleString('id-ID')
}

/** "Rp1.234.567" for UI text. Always carries the currency. */
export const rupiah = (n) => {
  const v = Number(n) || 0
  const neg = v < 0
  return `${neg ? '-' : ''}Rp${groupDigits(Math.abs(v))}`
}

/** Bare number for receipt columns, where the column header already says Rp. */
export const bareNumber = (n) => groupDigits(n)

/** Parse "12.500" or "12500" or "Rp 12.500" into 12500. */
export const parseNumber = (raw) => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0
  const cleaned = String(raw ?? '').replace(/[^\d,-]/g, '').replace(/,/g, '.')
  const n = Number.parseFloat(cleaned)
  return Number.isFinite(n) ? n : 0
}

/** Clamp helper used by every numeric input. */
export const clamp = (n, min, max) => Math.min(max, Math.max(min, Number(n) || 0))

/* ------------------------------------------------------------------ */
/* Date                                                               */
/* ------------------------------------------------------------------ */

const pad2 = (n) => String(n).padStart(2, '0')

/** Value for <input type="datetime-local"> from a Date. */
export const toDateTimeInput = (d = new Date()) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`

/** "12-12-2026 13:06" for the receipt. Accepts datetime-local or ISO. */
export const formatReceiptDate = (raw) => {
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return String(raw)
  return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** Long human form for history rows. */
export const formatHistoryDate = (raw) => {
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "2026-12-12" key for grouping / filtering by day. */
export const dayKey = (raw) => {
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/* ------------------------------------------------------------------ */
/* Terbilang (amount in words, Indonesian)                            */
/* ------------------------------------------------------------------ */

const TERBILANG_UNITS = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas']

const under1000 = (n) => {
  if (n < 12) return TERBILANG_UNITS[n]
  if (n < 20) return `${TERBILANG_UNITS[n - 10]} Belas`
  if (n < 100) {
    const r = n % 10
    return `${TERBILANG_UNITS[Math.floor(n / 10)]} Puluh${r ? ` ${TERBILANG_UNITS[r]}` : ''}`
  }
  const r = n % 100
  return `${TERBILANG_UNITS[Math.floor(n / 100)]} Ratus${r ? ` ${under1000(r)}` : ''}`
}

export const terbilang = (value) => {
  const n = Math.floor(Math.abs(Number(value) || 0))
  if (n === 0) return 'Nol'
  const scales = [
    [1e12, 'Triliun'],
    [1e9, 'Miliar'],
    [1e6, 'Juta'],
    [1e3, 'Ribu'],
  ]
  let rest = n
  const parts = []
  for (const [div, name] of scales) {
    const q = Math.floor(rest / div)
    if (q > 0) {
      parts.push(`${under1000(q)} ${name}`)
      rest %= div
    }
  }
  if (rest > 0) parts.push(under1000(rest))
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

/* ------------------------------------------------------------------ */
/* Receipt math                                                       */
/* ------------------------------------------------------------------ */

/**
 * Round to the nearest whole rupiah, or to a chosen step (pembulatan).
 * The receipt must never show a total that its own lines do not add up to,
 * so every line is rounded once here and reused everywhere.
 */
export const roundToStep = (value, step = 1) => {
  const s = Number(step) > 0 ? Number(step) : 1
  return Math.round((Number(value) || 0) / s) * s
}

/** Line total after the per-item discount. */
export const itemGross = (item) => {
  const qty = Number(item?.qty) || 0
  const price = Number(item?.price) || 0
  return qty * price
}

export const itemDiscountValue = (item) => {
  const gross = itemGross(item)
  const val = Math.max(0, Number(item?.discount) || 0)
  if (!val) return 0
  const raw = item?.discountType === 'percent' ? (gross * val) / 100 : val
  return Math.min(gross, Math.round(raw))
}

export const itemNet = (item) => Math.max(0, itemGross(item) - itemDiscountValue(item))

/**
 * The single source of truth for every number on the receipt.
 * Order: subtotal -> item discounts already applied -> bill discount ->
 * service charge -> tax -> rounding -> total. Tax and service are computed
 * on the post-discount base, which is what the receipt states.
 */
export function computeTotals({ items = [], bill = {} }) {
  const live = items.filter((i) => String(i?.name ?? '').trim())

  const subtotal = live.reduce((s, i) => s + itemNet(i), 0)
  const itemDiscountTotal = live.reduce((s, i) => s + itemDiscountValue(i), 0)

  const discountValue = Math.max(0, Number(bill.discount) || 0)
  const discountAmount = Math.min(
    subtotal,
    Math.round(bill.discountType === 'percent' ? (subtotal * discountValue) / 100 : discountValue),
  )

  const afterDiscount = Math.max(0, subtotal - discountAmount)

  const serviceValue = Math.max(0, Number(bill.serviceCharge) || 0)
  const serviceAmount =
    bill.serviceChargeType === 'percent'
      ? Math.round((afterDiscount * serviceValue) / 100)
      : Math.round(serviceValue)

  const taxValue = Math.max(0, Number(bill.tax) || 0)
  const taxAmount =
    bill.taxType === 'percent' ? Math.round((afterDiscount * taxValue) / 100) : Math.round(taxValue)

  const beforeRounding = afterDiscount + serviceAmount + taxAmount
  const rounding = bill.roundingEnabled ? roundToStep(beforeRounding, bill.roundingStep) - beforeRounding : 0
  const total = Math.max(0, beforeRounding + rounding)

  const paid = Math.max(0, Number(bill.payment) || 0)
  const change = paid > 0 ? paid - total : 0

  return {
    subtotal,
    itemDiscountTotal,
    discountAmount,
    afterDiscount,
    serviceAmount,
    taxAmount,
    rounding,
    total,
    paid,
    change,
    itemCount: live.length,
    qtyCount: live.reduce((s, i) => s + (Number(i.qty) || 0), 0),
  }
}

/* ------------------------------------------------------------------ */
/* Validation                                                         */
/* ------------------------------------------------------------------ */

const digitsOnly = (s) => String(s ?? '').replace(/\D/g, '')

export const validatePhone = (value) => {
  const v = String(value ?? '').trim()
  if (!v) return ''
  const d = digitsOnly(v)
  if (!d.startsWith('08')) return 'Nomor HP Indonesia diawali 08'
  if (d.length < 10 || d.length > 15) return 'Panjang nomor HP 10 sampai 15 digit'
  return ''
}

export const validateEmail = (value) => {
  const v = String(value ?? '').trim()
  if (!v) return ''
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Format email belum benar, contoh: toko@email.com'
}

export const validateWebsite = (value) => {
  const v = String(value ?? '').trim()
  if (!v) return ''
  return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v) ? '' : 'Format alamat web belum benar'
}

export const validateNpwp = (value) => {
  const v = String(value ?? '').trim()
  if (!v) return ''
  const d = digitsOnly(v)
  return d.length === 15 ? '' : 'NPWP terdiri dari 15 digit angka'
}

/**
 * Store name is optional. This is a custom receipt tool: some users print a
 * receipt with no shop header at all, so a blank name is a valid choice.
 * A name that IS entered still has to make sense.
 */
export const validateStoreName = (value) => {
  const v = String(value ?? '').trim()
  if (!v) return ''
  if (v.length < 3) return 'Nama toko minimal 3 huruf'
  if (/^\d+$/.test(v)) return 'Nama toko tidak boleh hanya angka'
  return ''
}

/**
 * Collects every field error in one pass, so the form can mark all of them
 * at once instead of one per submit.
 */
export function collectErrors({ header, items, tableNumber }) {
  const e = {}
  const nameErr = validateStoreName(header.storeName)
  if (nameErr) e.storeName = nameErr

  const phone = validatePhone(header.storePhone)
  if (phone) e.storePhone = phone
  const phone2 = validatePhone(header.storePhone2)
  if (phone2) e.storePhone2 = phone2

  const email = validateEmail(header.storeEmail)
  if (email) e.storeEmail = email

  const web = validateWebsite(header.storeWebsite)
  if (web) e.storeWebsite = web

  const npwp = validateNpwp(header.storeNpwp)
  if (npwp) e.storeNpwp = npwp

  const cPhone = validatePhone(header.customerPhone)
  if (cPhone) e.customerPhone = cPhone

  if (String(tableNumber ?? '').trim() && !(Number(tableNumber) >= 1 && Number(tableNumber) <= 99)) {
    e.tableNumber = 'Nomor meja 1 sampai 99'
  }

  if (!header.date) e.date = 'Tanggal dan waktu wajib diisi'

  const live = items.filter((i) => String(i?.name ?? '').trim() || Number(i?.price) > 0 || Number(i?.qty) !== 1)
  if (live.length === 0) {
    e.items = 'Tambahkan minimal satu barang'
  } else {
    live.forEach((item) => {
      const key = `item-${item.id}`
      if (!String(item.name ?? '').trim()) {
        e[key] = 'Nama barang wajib diisi'
      } else if (Number(item.qty) < 1) {
        e[key] = 'Jumlah minimal 1'
      } else if (Number(item.price) < 0) {
        e[key] = 'Harga tidak boleh negatif'
      }
    })
  }
  return e
}

export const hasErrors = (errors) => Object.keys(errors).length > 0

/* ------------------------------------------------------------------ */
/* Misc                                                               */
/* ------------------------------------------------------------------ */

export const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

export const safeFilename = (s) =>
  String(s || '')
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'struk'

const RANDOM_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const randomCodeBlock = (len = 4) => {
  const pick = () => RANDOM_ALPHABET[Math.floor(Math.random() * RANDOM_ALPHABET.length)]
  return Array.from({ length: len }, pick).join('')
}
const randomDigits = (len) =>
  Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('')

export const generateReceiptNumber = (prefix = 'INV') => {
  const code = String(prefix || 'INV').trim().toUpperCase() || 'INV'
  return `${code}/${randomDigits(6)}/${randomDigits(2)}`
}

/**
 * A short random code for the receipt number, e.g. `8K3M-7QX2`.
 *
 * For shop owners who want a unique number but have no numbering scheme, and
 * who would otherwise type "1", "2", "3" and lose track. The alphabet omits
 * lookalikes (0/O, 1/I/L) because the code gets read aloud and copied by hand.
 */
export const randomReceiptCode = () => `${randomCodeBlock(4)}-${randomCodeBlock(4)}`

/** Pure random alphanumeric code for QR generation (no date/time or URLs). */
export const randomQrCode = () => `${randomCodeBlock(4)}-${randomCodeBlock(4)}-${randomCodeBlock(4)}`

/** Units that make sense for a shop, grouped so the list is scannable. */
export const UNIT_GROUPS = [
  { label: 'Satuan', units: ['Pcs', 'Buah', 'Unit', 'Set', 'Pasang', 'Lusin', 'Kodi', 'Rim'] },
  { label: 'Berat', units: ['Kg', 'Gram', 'Ons', 'Ton', 'Kuintal'] },
  { label: 'Volume', units: ['Liter', 'Ml', 'Galon', 'Botol', 'Kaleng', 'Toples'] },
  { label: 'Kemasan', units: ['Pack', 'Box', 'Dus', 'Karton', 'Sak', 'Karung', 'Bungkus', 'Ikat', 'Gulung'] },
  { label: 'Panjang', units: ['Meter', 'Cm', 'Lembar', 'Batang'] },
  { label: 'Jasa', units: ['Jam', 'Hari', 'Kali', 'Orang'] },
]

export const UNITS = UNIT_GROUPS.flatMap((g) => g.units)

export const ORDER_TYPES = [
  'Makanan',
  'Minuman',
  'Buah',
  'Sayur',
  'Kue & Roti',
  'Sembako',
  'Obat & Kesehatan',
  'Kosmetik',
  'Pakaian',
  'Elektronik',
  'ATK',
  'Jasa',
  'Laundry',
  'Retail',
  'Lainnya',
]
export const DINE_IN_TYPES = ['Dine In', 'Take Away', 'Delivery', 'Drive Thru', 'Pick Up']

export const PAYMENT_METHODS = [
  'Tunai',
  'Cash',
  'QRIS',
  'Kartu Debit',
  'Kartu Kredit',
  'Transfer Bank',
  'E-Wallet',
  'Bayar di Tempat',
]

export const PAPER_SIZES = [
  { value: 58, label: '58 mm', note: 'Printer thermal kecil', width: 220 },
  { value: 80, label: '80 mm', note: 'Printer thermal besar', width: 300 },
  { value: 100, label: 'A5 / lebar', note: 'Struk lebar, nota', width: 440 },
]

export const paperWidthPx = (size) => PAPER_SIZES.find((p) => p.value === Number(size))?.width ?? 220
