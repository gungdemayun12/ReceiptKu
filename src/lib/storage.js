/**
 * Storage + default state for Nota.
 * Everything lives in localStorage on this device. No account, no server.
 */

import { toDateTimeInput } from './format.js'

export const STORAGE_KEY = 'nota-app-v2'
export const HISTORY_KEY = 'nota-history-v2'
export const LEGACY_KEY = 'receipt-generator-v1'
export const LEGACY_HISTORY_KEY = 'receipt-generator-history-v1'
export const HISTORY_LIMIT = 100

export const DEFAULT_SETTINGS = {
  // Paper & print
  paperSize: 58,
  storeNameSize: 'normal',
  fontSize: 12,
  fontFamily: "'Courier Prime', 'Courier New', monospace",
  fontWeight: '400',
  fontColor: '#14110d',
  borderStyle: 'dashes',
  receiptLayout: 'classic',
  charPerLine: 32,
  printMargin: 8,

  // Receipt content
  showLogo: true,
  logoShape: 'rounded',
  logoSize: 96,
  logoText: '',
  showCustomer: true,
  showCashier: true,
  showPaymentMethod: true,
  showChange: true,
  showDineIn: true,
  showTerbilang: false,
  showOrderType: true,
  showTableNumber: true,
  showItemSku: false,
  showItemNote: true,
  showThankYou: false,
  thankYouText: '',
  showEmoticon: false,
  emoticonPosition: 'footer',
  emoticonColor: '#a8322a',

  // QR
  showQRCode: false,
  qrCodeText: '',
  qrCodeBottomText: '',
  qrCodeMode: 'text',
  qrCodeData: '',
  qrCodeSize: 132,
  qrCodeFgColor: '#14110d',
  qrCodeBgColor: '#ffffff',
  qrCodeLevel: 'M',
  qrCodeBorder: false,

  // Barcode
  showBarcode: false,
  barcodeText: '',
  barcodeTopText: '',
  barcodeBottomText: '',

  /* Renamed receipt labels. Empty by default: every label prints its Indonesian
     default until the user clicks it and types something else. See lib/labels.js. */
  labels: {},

  // App
  uiTheme: 'system',
}

/**
 * A blank receipt. Everything starts empty because this is a custom receipt
 * tool: the user decides what goes on the paper. The date is the one value
 * that is pre-filled, since typing today's date by hand is pure friction.
 */
export const createHeader = () => ({
  storeName: '',
  storeSubheading: '',
  storeAddress: '',
  storePhone: '',
  storePhone2: '',
  storeEmail: '',
  storeWebsite: '',
  storeNpwp: '',
  receiptTitle: '',
  receiptNumber: '',
  receiptPrefix: '',
  date: toDateTimeInput(),
  cashier: '',
  orderType: '',
  tableNumber: '',
  customer: '',
  customerAddress: '',
  customerPhone: '',
  loyaltyPoints: '',
  note: '',
  ticketNumber: '',
  socialMedia: '',
  wifiPassword: '',
  headerExtra: '',
  footer: '',
  dineInType: '',
  /* Custom footer lines: the thing shop owners actually ask for. Each row can
     be centred, left, or right, and bold or normal, so a footer like
     "Barang yang sudah dibeli tidak dapat ditukar" plus a phone number plus a
     thank you can all coexist without fighting the fixed fields above. */
  customLines: [],
})

export const createCustomLine = (overrides = {}) => ({
  id: `cl-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
  text: '',
  align: 'center',
  bold: false,
  ...overrides,
})

/**
 * A blank bill. Tax starts at 0 rather than the Indonesian default of 11%:
 * a custom receipt should not silently add a charge the user never asked for.
 */
export const createBill = () => ({
  discount: 0,
  discountType: 'nominal',
  tax: 0,
  taxType: 'percent',
  taxLabel: '',
  serviceCharge: 0,
  serviceChargeType: 'percent',
  serviceLabel: '',
  roundingEnabled: false,
  roundingStep: 100,
  payment: 0,
  paymentMethod: 'Tunai',
})

let idSeed = 1
export const nextItemId = () => {
  idSeed += 1
  return `it-${Date.now()}-${idSeed}`
}

export const createItem = (overrides = {}) => ({
  id: nextItemId(),
  name: '',
  qty: 1,
  unit: 'Pcs',
  price: 0,
  discount: 0,
  discountType: 'nominal',
  sku: '',
  note: '',
  ...overrides,
})

/** Empty transaction: the state a shop owner starts a new sale from. */
export const emptyTransaction = () => ({
  header: { ...createHeader(), receiptNumber: '', date: toDateTimeInput() },
  items: [createItem()],
  bill: createBill(),
})

/* ------------------------------------------------------------------ */
/* Read / write                                                       */
/* ------------------------------------------------------------------ */

const readJson = (key) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Merges saved slices over the defaults so a new field never breaks an old save. */
const hydrate = (saved) => {
  if (!saved || typeof saved !== 'object') return null
  const header = { ...createHeader(), ...(saved.header || {}) }
  // Custom lines arrive from older saves as a plain string or not at all.
  if (!Array.isArray(header.customLines)) {
    header.customLines = String(header.footer || '')
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => createCustomLine({ text }))
  } else {
    header.customLines = header.customLines
      .filter((l) => l && typeof l === 'object')
      .map((l) => createCustomLine(l))
  }
  return {
    header,
    items: Array.isArray(saved.items) && saved.items.length
      ? saved.items.map((i) => ({ ...createItem(), ...i }))
      : [createItem()],
    bill: { ...createBill(), ...(saved.bill || {}) },
    settings: {
      ...DEFAULT_SETTINGS,
      ...(saved.settings || {}),
      // Labels are a flat map of overrides; an older save has none, which is
      // exactly the "all defaults" state.
      labels: { ...DEFAULT_SETTINGS.labels, ...(saved.settings?.labels || {}) },
    },
    logoImage: typeof saved.logoImage === 'string' ? saved.logoImage : '',
  }
}

/** One-time migration from the old v1 shape, so nobody loses their store profile. */
const migrateLegacy = (legacy) => {
  if (!legacy || typeof legacy !== 'object') return null
  const s = legacy.settings || {}
  const h = legacy.header || {}
  return hydrate({
    header: {
      ...createHeader(),
      storeName: h.storeName || '',
      storeAddress: h.storeAddress || '',
      storePhone: h.storePhone || '',
      storePhone2: h.storePhone2 || '',
      storeEmail: h.storeEmail || '',
      storeWebsite: h.storeWebsite || '',
      receiptTitle: h.receiptTitle || '',
      receiptNumber: h.receiptNumber || '',
      receiptPrefix: h.receiptCode || 'INV',
      date: h.date || toDateTimeInput(),
      cashier: h.cashier || '',
      customer: h.customer === 'CASH' ? '' : h.customer || '',
      customerAddress: h.customerAddress || '',
      customerPhone: h.customerPhone || '',
      loyaltyPoints: h.loyaltyPoints || '',
      note: h.note || '',
      ticketNumber: h.ticketNumber || '',
      socialMedia: h.socialMedia || '',
      wifiPassword: h.wifiPassword || '',
      headerExtra: [h.headerLine1, h.headerLine2, h.headerLine3].filter(Boolean).join('\n'),
      footer: [h.footer, h.footerLine2, h.footerLine3, h.footerLine4, h.footerLine5].filter(Boolean).join('\n'),
    },
    items: (legacy.items || []).map((i) =>
      createItem({
        name: i.name || '',
        qty: Number(i.qty) || 1,
        unit: i.unit || 'Pcs',
        price: Number(i.price) || 0,
      }),
    ),
    bill: {
      discount: legacy.discount || 0,
      discountType: legacy.discountType || 'nominal',
      tax: legacy.tax ?? 11,
      taxType: legacy.taxType || 'percent',
      serviceCharge: legacy.serviceCharge || 0,
      serviceChargeType: legacy.serviceChargeType || 'percent',
      payment: legacy.payment || 0,
      paymentMethod: legacy.paymentMethod || 'Tunai',
    },
    settings: {
      paperSize: s.paperSize ?? 58,
      fontSize: s.fontSize ?? 12,
      fontFamily: s.fontFamily || DEFAULT_SETTINGS.fontFamily,
      fontWeight: s.fontWeight || '400',
      fontColor: s.fontColor || '#14110d',
      borderStyle: s.borderStyle === 'equals' ? 'equals' : s.borderStyle === 'stars' ? 'stars' : 'dashes',
      showCustomer: s.showCustomer ?? true,
      showCashier: s.showCashier ?? true,
      showPaymentMethod: s.showPaymentMethod ?? true,
      showChange: s.showChange ?? true,
      showTerbilang: s.showTerbilang ?? false,
      showLogo: s.showLogo ?? true,
      logoShape: s.logoShape === 'none' ? 'square' : s.logoShape || 'rounded',
      logoSize: s.logoWidth || 96,
      logoText: s.logoText || '',
      showThankYou: s.showThankYou ?? true,
      thankYouText: s.thankYouText || DEFAULT_SETTINGS.thankYouText,
      showQRCode: s.showQRCode ?? false,
      qrCodeText: s.qrCodeText || '',
      qrCodeData: s.qrCodeData || '',
      qrCodeSize: s.qrCodeSize || 132,
      qrCodeLevel: s.qrCodeLevel || 'M',
      uiTheme: s.uiTheme || 'system',
    },
    logoImage: legacy.logoImage || '',
  })
}

export const loadState = () => {
  const current = hydrate(readJson(STORAGE_KEY))
  if (current) return current
  const migrated = migrateLegacy(readJson(LEGACY_KEY))
  return migrated
}

export const saveState = (state) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export const loadHistory = () => {
  const current = readJson(HISTORY_KEY)
  if (Array.isArray(current)) return current
  const legacy = readJson(LEGACY_HISTORY_KEY)
  if (Array.isArray(legacy)) {
    return legacy.map((r) => ({
      id: `h-${Math.random().toString(36).slice(2)}`,
      savedAt: r.date || new Date().toISOString(),
      receiptNumber: r.header?.receiptNumber || '',
      storeName: r.header?.storeName || '',
      customer: r.header?.customer || '',
      date: r.header?.date || r.date || '',
      total: Number(r.total) || 0,
      paymentMethod: r.paymentMethod || '',
      snapshot: {
        header: { ...createHeader(), ...(r.header || {}) },
        items: (r.items || []).map((i) => ({ ...createItem(), ...i })),
        bill: {
          ...createBill(),
          discount: r.discount ?? 0,
          discountType: r.discountType || 'nominal',
          tax: r.tax ?? 11,
          taxType: r.taxType || 'percent',
          serviceCharge: r.serviceCharge ?? 0,
          serviceChargeType: r.serviceChargeType || 'percent',
          payment: r.payment ?? 0,
          paymentMethod: r.paymentMethod || 'Tunai',
        },
      },
    }))
  }
  return []
}

export const saveHistory = (list) => {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

/* Saved store profile, so the next sale starts with the shop already filled in */
export const PROFILE_KEY = 'nota-profile-v1'

export const loadProfile = () => readJson(PROFILE_KEY)

export const saveProfile = (header, settings, logoImage) => {
  try {
    const keys = [
      'storeName', 'storeAddress', 'storePhone', 'storePhone2', 'storeEmail',
      'storeWebsite', 'storeNpwp', 'receiptPrefix', 'cashier', 'socialMedia',
      'wifiPassword', 'footer', 'headerExtra',
    ]
    const profile = { header: {}, settings: { ...settings }, logoImage }
    keys.forEach((k) => { profile.header[k] = header[k] ?? '' })
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}

export const clearAll = () => {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(HISTORY_KEY)
    localStorage.removeItem(PROFILE_KEY)
  } catch {
    /* storage blocked: nothing to clear */
  }
}
