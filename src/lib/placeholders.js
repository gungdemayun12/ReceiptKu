/**
 * Two separate jobs, deliberately kept apart:
 *
 *  - `PH`: the grey hint inside an empty field. Deliberately EMPTY for every
 *    text field, because this is a custom receipt tool: the user must see a
 *    clean form, not one that looks pre-filled. Only numeric fields that
 *    genuinely need a format hint carry one.
 *
 *  - `DUMMY_*`: a complete example receipt used ONLY by the preview when the
 *    user has not typed anything yet. The user asked to be able to see what a
 *    receipt looks like before filling anything in. The moment they type,
 *    the preview switches to their own data.
 */

/* ------------------------------------------------------------------ */
/* Field placeholders                                                 */
/* ------------------------------------------------------------------ */

/** Every text placeholder is intentionally blank. */
export const PH = {
  storeName: '',
  storeAddress: '',
  storePhone: '',
  storePhone2: '',
  storeEmail: '',
  storeWebsite: '',
  storeNpwp: '',
  headerExtra: '',

  receiptNumber: '',
  receiptPrefix: '',
  cashier: '',
  receiptTitle: '',

  customer: '',
  customerPhone: '',
  customerAddress: '',

  itemName: '',
  itemSku: '',
  itemNote: '',
  itemPrice: '',
  tableNumber: '',

  taxLabel: '',
  paymentReceived: '',

  ticketNumber: '',
  loyaltyPoints: '',
  socialMedia: '',
  wifiPassword: '',
  note: '',
  thankYou: '',

  qrData: '',
  qrText: '',
  barcode: '',

  /* Custom footer lines also start blank. */
  cline: '',
}

/** Always blank; kept as a function so callers do not need to change. */
export const clinePlaceholder = () => ''

/* ------------------------------------------------------------------ */
/* The dummy receipt shown before the user types anything             */
/* ------------------------------------------------------------------ */

/**
 * A realistic shop receipt. This is what a user sees on the preview panel
 * while the form is still empty, so the tool explains itself without words.
 */
export const DUMMY_HEADER = {
  storeName: 'Toko Berkah Jaya',
  storeAddress: 'Jl. Raya Batubulan No. 12\nGianyar, Bali 80582',
  storePhone: '081234567890',
  storeEmail: 'tokoberkahjaya@email.com',
  receiptTitle: 'Struk Pembelian',
  receiptNumber: 'TBJ/20261212/01',
  date: '2026-12-12T10:30',
  cashier: 'Ayu Lestari',
  orderType: 'Retail',
  customer: 'I Made Suryawan',
  customerPhone: '081298765432',
  customerAddress: 'Jl. Danau Tamblingan No. 45, Sanur',
  socialMedia: '@tokoberkahjaya',
  note: 'Terima kasih sudah berbelanja di toko kami',
  ticketNumber: 'A-012',
}

export const DUMMY_ITEMS = [
  { name: 'Beras Premium 5kg', qty: 2, unit: 'Sak', price: 68000, sku: 'BRG-0001' },
  { name: 'Minyak Goreng 2L', qty: 1, unit: 'Pouch', price: 36000, sku: 'BRG-0002' },
  { name: 'Telur Ayam', qty: 1, unit: 'Kg', price: 30000, sku: 'BRG-0003' },
]

export const DUMMY_BILL = {
  discount: 0,
  discountType: 'nominal',
  tax: 0,
  taxType: 'percent',
  payment: 200000,
  paymentMethod: 'Tunai',
}

export const DUMMY_CUSTOM_LINES = [
  { text: 'Barang yang sudah dibeli tidak dapat ditukar', align: 'center', bold: false },
  { text: 'Garansi tukar 3 hari dengan struk asli', align: 'center', bold: false },
  { text: 'Pesan antar: 0812-3456-7890', align: 'center', bold: true },
]

/** True when the user has not filled in anything that would produce a receipt. */
export function isReceiptEmpty({ header, items }) {
  const h = header || {}
  const named = Boolean(String(h.storeName || '').trim())
  const numbered = Boolean(String(h.receiptNumber || '').trim())
  const hasItem = (items || []).some((i) => String(i?.name || '').trim())
  return !named && !numbered && !hasItem
}
