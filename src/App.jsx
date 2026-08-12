import { useState, useRef, useCallback } from 'react'
import './App.css'
import { QRCodeSVG } from 'qrcode.react'
import QRCodeLib from 'qrcode'

function generateQRCodeData() {
  return 'INV-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase()
}

const FONT_OPTIONS = [
  { name: 'Courier Prime (Default)', value: "'Courier Prime', 'Courier New', monospace" },
  { name: 'Inconsolata', value: "'Inconsolata', monospace" },
  { name: 'VT323 (Retro)', value: "'VT323', monospace" },
  { name: 'Space Mono', value: "'Space Mono', monospace" },
  { name: 'Share Tech Mono', value: "'Share Tech Mono', monospace" },
  { name: 'Courier New', value: "'Courier New', Courier, monospace" },
  { name: 'Arial', value: "Arial, sans-serif" },
  { name: 'Times New Roman', value: "'Times New Roman', serif" },
  { name: 'Georgia', value: "Georgia, serif" },
  { name: 'Verdana', value: "Verdana, sans-serif" },
  { name: 'Tahoma', value: "Tahoma, sans-serif" },
  { name: 'Trebuchet MS', value: "'Trebuchet MS', sans-serif" },
  { name: 'Consolas', value: "Consolas, monospace" },
  { name: 'Lucida Console', value: "'Lucida Console', monospace" },
]

const FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24]
const FONT_WEIGHTS = [
  { name: 'Thin (100)', value: '100' },
  { name: 'Light (300)', value: '300' },
  { name: 'Normal (400)', value: '400' },
  { name: 'Medium (500)', value: '500' },
  { name: 'SemiBold (600)', value: '600' },
  { name: 'Bold (700)', value: '700' },
]

const COLORS = [
  { name: 'Hitam', value: '#000000' },
  { name: 'Biru Tua', value: '#1a237e' },
  { name: 'Merah', value: '#c62828' },
  { name: 'Hijau', value: '#2e7d32' },
  { name: 'Ungu', value: '#6a1b9a' },
  { name: 'Orange', value: '#e65100' },
  { name: 'Biru', value: '#1565c0' },
  { name: 'Abu-abu', value: '#424242' },
  { name: 'Coklat', value: '#4e342e' },
  { name: 'Emas', value: '#b8860b' },
]

const UNITS = ['Pcs', 'Kg', 'Gr', 'Liter', 'Ml', 'Meter', 'Cm', 'Box', 'Pack', 'Sak', 'Botol', 'Karton', 'Lembar', 'Pasang', 'Buah', 'Ikat', 'Kilo', 'Ons', 'Dus', 'Karung', 'Bungkus', 'Kaleng', 'Toples', 'Batang', 'Lusin', 'Rim', 'Gulung']

const PAYMENT_METHODS = ['Tunai', 'QRIS/OVO/GoPay', 'Kartu Debit', 'Kartu Kredit', 'Transfer Bank', 'Bayar di Tempat']

// Helper: Convert HTML Canvas to ESC/POS Raster Bitmap (GS v 0)
function canvasToESCPOSRaster(canvas) {
  const ctx = canvas.getContext('2d')
  const width = canvas.width
  const height = canvas.height
  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data

  const bytesPerLine = Math.ceil(width / 8)
  const xL = bytesPerLine & 0xFF
  const xH = (bytesPerLine >> 8) & 0xFF
  const yL = height & 0xFF
  const yH = (height >> 8) & 0xFF

  const header = [0x1D, 0x76, 0x30, 0x00, xL, xH, yL, yH]
  const rasterData = []

  for (let y = 0; y < height; y++) {
    for (let xByte = 0; xByte < bytesPerLine; xByte++) {
      let byte = 0
      for (let bit = 0; bit < 8; bit++) {
        const x = xByte * 8 + bit
        if (x < width) {
          const idx = (y * width + x) * 4
          const r = data[idx]
          const g = data[idx + 1]
          const b = data[idx + 2]
          const alpha = data[idx + 3]
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b
          if (alpha > 128 && luminance < 160) {
            byte |= (0x80 >> bit)
          }
        }
      }
      rasterData.push(byte)
    }
  }

  return new Uint8Array([...header, ...rasterData])
}

// Helper: Convert Image DataURL to ESC/POS Raster Bytes
function imageToESCPOSRaster(dataUrl, targetWidth = 160) {
  return new Promise((resolve) => {
    if (!dataUrl) { resolve(null); return }
    const img = new Image()
    img.crossOrigin = 'Anonymous'
    img.onload = () => {
      try {
        const w = Math.floor(targetWidth / 8) * 8 || 160
        const scale = w / img.width
        const h = Math.round(img.height * scale)

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)

        resolve(canvasToESCPOSRaster(canvas))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}

// Helper: Convert QR Code to ESC/POS Raster Bytes
function qrCodeToESCPOSRaster(qrText, targetWidth = 160) {
  return new Promise((resolve) => {
    if (!qrText) { resolve(null); return }
    try {
      const w = Math.floor(targetWidth / 8) * 8 || 160
      const canvas = document.createElement('canvas')
      QRCodeLib.toCanvas(canvas, qrText, { width: w, margin: 1, color: { dark: '#000000', light: '#ffffff' } }, (err) => {
        if (err) resolve(null)
        else resolve(canvasToESCPOSRaster(canvas))
      })
    } catch {
      resolve(null)
    }
  })
}

function App() {
  const [header, setHeader] = useState({
    storeName: 'OKA MARKET',
    storeSlogan: '',
    storeAddress: 'Jalan Raya Batubulan, 80582',
    storePhone: '0812-3456-7890',
    storePhone2: '',
    storeEmail: '',
    storeWebsite: '',
    receiptTitle: '',
    receiptNumber: 'OM/0022305241645/004',
    date: new Date().toISOString().slice(0, 16),
    cashier: 'Hafiz',
    customer: 'CASH',
    customerAddress: '',
    customerPhone: '',
    note: '',
      ticketNumber: '',
    socialMedia: '',
    wifiPassword: '',
    loyaltyPoints: '+10 Pts',
    headerLine1: 'Oka Market',
    headerLine2: 'Jalan Raya Batubulan',
    headerLine3: 'Gianyar, Bali 80582',
    customFields: [
      { id: 1, label: 'Date', value: '24-05-2023 16:45' },
      { id: 2, label: 'Cashier', value: 'Hafiz' },
      { id: 3, label: 'Trx No', value: 'OM/0022305241645/004' },
      { id: 4, label: 'Member', value: 'CASH' },
      { id: 5, label: 'Channel', value: 'Retail' }
    ],
    footer: '** Supported by bee.id **',
    footerLine2: '',
    footerLine3: '',
    footerLine4: '',
    footerLine5: '',
  })

  const addCustomField = () => {
    setHeader(prev => ({ ...prev, customFields: [...prev.customFields, { id: Date.now(), label: '', value: '' }] }))
  }

  const updateHeaderField = (field, val) => {
    let dateFormatted = val
    if (field === 'date' && val) {
      const d = new Date(val)
      if (!isNaN(d.getTime())) {
        const ds = d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')
        const ts = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
        dateFormatted = ds + ' ' + ts
      }
    }

    setHeader(prev => {
      let found = false
      const updatedFields = prev.customFields.map(cf => {
        const lbl = (cf.label || '').toLowerCase()
        if (field === 'cashier' && (lbl === 'cashier' || lbl === 'kasir')) { found = true; return { ...cf, value: val } }
        if (field === 'customer' && (lbl === 'member' || lbl === 'pelanggan' || lbl === 'customer')) { found = true; return { ...cf, value: val } }
        if (field === 'receiptNumber' && (lbl === 'trx no' || lbl === 'no. trx' || lbl === 'no struk' || lbl === 'no. struk')) { found = true; return { ...cf, value: val } }
        if (field === 'date' && (lbl === 'date' || lbl === 'tanggal')) { found = true; return { ...cf, value: dateFormatted } }
        return cf
      })

      if (!found) {
        if (field === 'cashier' && val) updatedFields.push({ id: Date.now(), label: 'Cashier', value: val })
        if (field === 'customer' && val) updatedFields.push({ id: Date.now() + 1, label: 'Member', value: val })
        if (field === 'receiptNumber' && val) updatedFields.push({ id: Date.now() + 2, label: 'Trx No', value: val })
        if (field === 'date' && val) updatedFields.push({ id: Date.now() + 3, label: 'Date', value: dateFormatted })
      }

      return {
        ...prev,
        [field]: val,
        customFields: updatedFields
      }
    })
  }

  const updateCustomField = (id, key, val) => {
    setHeader(prev => {
      const updatedCustomFields = prev.customFields.map(cf => cf.id === id ? { ...cf, [key]: val } : cf)
      const newHeader = { ...prev, customFields: updatedCustomFields }

      updatedCustomFields.forEach(cf => {
        const lbl = (cf.label || '').toLowerCase()
        if (lbl === 'cashier' || lbl === 'kasir') newHeader.cashier = cf.value
        else if (lbl === 'member' || lbl === 'pelanggan' || lbl === 'customer') newHeader.customer = cf.value
        else if (lbl === 'trx no' || lbl === 'no. trx' || lbl === 'no struk' || lbl === 'no. struk') newHeader.receiptNumber = cf.value
        else if (lbl === 'date' || lbl === 'tanggal') newHeader.date = cf.value
      })

      return newHeader
    })
  }

  const removeCustomField = (id) => {
    setHeader(prev => ({ ...prev, customFields: prev.customFields.filter(cf => cf.id !== id) }))
  }

  const [items, setItems] = useState([
    { id: 1, name: 'Beras Premium 5kg', qty: 2, unit: 'Pack', price: 68000 },
    { id: 2, name: 'Telur Ayam', qty: 1, unit: 'Kg', price: 32000 },
    { id: 3, name: 'Minyak Goreng 1L', qty: 3, unit: 'Botol', price: 18000 },
    { id: 4, name: 'Gula Pasir 1kg', qty: 2, unit: 'Pack', price: 17000 },
    { id: 5, name: 'Kopi Bubuk', qty: 1, unit: 'Pack', price: 25000 }
  ])

  const [settings, setSettings] = useState({
    paperSize: 58,
    fontFamily: "'Courier Prime', 'Courier New', monospace",
    fontSize: 12,
    fontWeight: '400',
    fontColor: '#000000',
    showQRCode: false,
    align: 'center',
    charPerLine: 32,
    showCustomer: true,
    showCashier: true,
    showPaymentMethod: true,
    showChange: true,
    showThankYou: true,
    thankYouText: '*** THANK YOU ***',
    showLogo: true,
    showHeaderLines: true,
    showTransactionInfo: true,
    logoText: '',
    logoWidth: 120,
    logoHeight: 120,
    logoShape: 'none',
    logoBorderWidth: 2,
    logoBorderColor: '#000000',
    logoBorderStyle: 'solid',
    logoBgColor: 'transparent',
    qrCodeText: '',
    qrCodeData: generateQRCodeData(),
    qrCodeSize: 160,
    qrCodeFgColor: '#000000',
    qrCodeBgColor: '#ffffff',
    qrCodeLevel: 'M',
    qrCodeBorder: false,
    qrCodeBorderWidth: 2,
    qrCodeBorderColor: '#000000',
    qrCodeFrameWidth: 4,
    borderStyle: 'equals', // equals, dashes, stars
    receiptLayout: 'layout1',
  })

  const [discount, setDiscount] = useState(0)
  const [discountType, setDiscountType] = useState('nominal')
  const [tax, setTax] = useState(11)
  const [taxType, setTaxType] = useState('percent')
  const [serviceCharge, setServiceCharge] = useState(0)
  const [serviceChargeType, setServiceChargeType] = useState('percent')
  const [payment, setPayment] = useState(200000)
  const [paymentMethod, setPaymentMethod] = useState('Tunai')

  const [tab, setTab] = useState('input')
  const [showSettings, setShowSettings] = useState(false)
  const [device, setDevice] = useState(null)
  const [connected, setConnected] = useState(false)
  const [notif, setNotif] = useState(null)
  const [showReset, setShowReset] = useState(false)
  const [receiptList, setReceiptList] = useState([])
  const [logoImage, setLogoImage] = useState('')

  const logoInputRef = useRef(null)
  const nextId = useRef(6)

  const msg = useCallback((text, type = 'success') => {
    setNotif({ text, type })
    setTimeout(() => setNotif(null), 2500)
  }, [])

  const subtotal = items.reduce((s, i) => s + (i.qty * i.price), 0)
  const discVal = discountType === 'percent' ? subtotal * (discount / 100) : discount
  const taxVal = taxType === 'percent' ? (subtotal - discVal) * (tax / 100) : tax
  const serviceChargeVal = serviceChargeType === 'percent' ? (subtotal - discVal) * (serviceCharge / 100) : serviceCharge
  const total = Math.max(0, subtotal - discVal + taxVal + serviceChargeVal)
  const change = payment > 0 ? payment - total : 0

  const fmt = (n) => {
    if (isNaN(n) || n === Infinity) return 'Rp0'
    return 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  }

  const getLogoBorderRadius = () => {
    switch(settings.logoShape) {
      case 'circle': return '50%'
      case 'rounded': return '12px'
      case 'capsule': return '999px'
      default: return '0px'
    }
  }

  const getLogoWrapperStyle = () => {
    const lw = settings.logoWidth
    const lh = settings.logoHeight
    let w = lw
    let h = lh

    if (settings.logoShape === 'circle') {
      const size = Math.max(20, Math.min(lw, lh))
      w = size
      h = size
    }

    const borderRadius = getLogoBorderRadius()
    const border = settings.logoBorderWidth > 0 && settings.logoBorderStyle !== 'none' ? `${settings.logoBorderWidth}px ${settings.logoBorderStyle} ${settings.logoBorderColor}` : 'none'
    const bg = settings.logoBgColor === 'transparent' ? 'transparent' : settings.logoBgColor

    return {
      width: w + 'px',
      height: h + 'px',
      borderRadius,
      border,
      backgroundColor: bg,
      overflow: 'hidden',
      display: 'inline-block',
      lineHeight: 0,
      padding: '2px',
      boxSizing: 'border-box',
    }
  }

  const getLogoImgStyle = () => {
    const objectFit = settings.logoShape === 'circle' ? 'cover' : 'contain'

    return {
      width: '100%',
      height: '100%',
      objectFit,
      display: 'block',
    }
  }

  // Handle logo image upload
  const handleLogoUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      msg('File harus berupa gambar!', 'error')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      msg('Ukuran gambar maksimal 2MB!', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      setLogoImage(ev.target.result)
      msg('Logo berhasil diupload')
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const removeLogo = () => {
    setLogoImage('')
    msg('Logo dihapus')
  }

  const addItem = () => {
    setItems([...items, { id: nextId.current, name: '', qty: 1, unit: '', price: 0 }])
    nextId.current++
  }

  const updItem = (id, field, val) => {
    setItems(items.map(i => i.id === id ? { ...i, [field]: val } : i))
  }

  const delItem = (id) => {
    if (items.length > 1) setItems(items.filter(i => i.id !== id))
  }

  const resetAll = () => {
    setHeader({
      storeName: 'OKA MARKET',
      storeSlogan: '',
      storeAddress: 'Jalan Raya Batubulan, 80582',
      storePhone: '0812-3456-7890',
      storePhone2: '',
      storeEmail: '',
      storeWebsite: '',
      receiptTitle: '',
      receiptNumber: 'OM/0022305241645/004',
      date: new Date().toISOString().slice(0, 16),
      cashier: 'Hafiz',
      customer: 'CASH',
      customerAddress: '',
      customerPhone: '',
      note: '',
    ticketNumber: '',
      socialMedia: '',
      wifiPassword: '',
      loyaltyPoints: '+10 Pts',
      headerLine1: 'Oka Market',
      headerLine2: 'Jalan Raya Batubulan',
      headerLine3: 'Gianyar, Bali 80582',
      customFields: [
        { id: 1, label: 'Date', value: '24-05-2023 16:45' },
        { id: 2, label: 'Cashier', value: 'Hafiz' },
        { id: 3, label: 'Trx No', value: 'OM/0022305241645/004' },
        { id: 4, label: 'Member', value: 'CASH' },
        { id: 5, label: 'Channel', value: 'Retail' }
      ],
      footer: '** Supported by bee.id **',
      footerLine2: '',
      footerLine3: '',
      footerLine4: '',
      footerLine5: '',
    })
    setItems([
      { id: 1, name: 'Beras Premium 5kg', qty: 2, unit: 'Pack', price: 68000 },
      { id: 2, name: 'Telur Ayam', qty: 1, unit: 'Kg', price: 32000 },
      { id: 3, name: 'Minyak Goreng 1L', qty: 3, unit: 'Botol', price: 18000 },
      { id: 4, name: 'Gula Pasir 1kg', qty: 2, unit: 'Pack', price: 17000 },
      { id: 5, name: 'Kopi Bubuk', qty: 1, unit: 'Pack', price: 25000 }
    ])
    setDiscount(0); setDiscountType('nominal')
    setTax(11); setTaxType('percent')
    setServiceCharge(0); setServiceChargeType('percent')
    setPayment(200000); setPaymentMethod('Tunai')
    setSettings(p => ({ ...p, showLogo: true, logoText: '', logoWidth: 120, logoHeight: 120, logoShape: 'none', logoBorderWidth: 2, logoBorderColor: '#000000', logoBorderStyle: 'solid', logoBgColor: 'transparent', showQRCode: false, qrCodeText: '', qrCodeData: generateQRCodeData(), qrCodeSize: 160, qrCodeFgColor: '#000000', qrCodeBgColor: '#ffffff', qrCodeLevel: 'M', qrCodeBorder: false, qrCodeBorderWidth: 2, qrCodeBorderColor: '#000000', qrCodeFrameWidth: 4, fontWeight: '400', showThankYou: true, thankYouText: '*** THANK YOU ***' }))
    setLogoImage('')
    nextId.current = 6
    setShowReset(false)
    msg('Data direset')
  }

  // Save receipt to history
  const saveReceipt = () => {
    const data = { header, items, discount, discountType, tax, taxType, payment, paymentMethod, total, date: new Date().toISOString() }
    setReceiptList(prev => [data, ...prev].slice(0, 20))
    msg('Struk disimpan ke riwayat')
  }

  const exportData = () => {
    const data = { header, items, discount, discountType, tax, taxType, serviceCharge, serviceChargeType, payment, paymentMethod, settings }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `receipt-${header.receiptNumber || 'data'}.json`
    a.click(); URL.revokeObjectURL(url)
    msg('Data di-export')
  }

  const importData = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target.result)
        if (d.header) setHeader(d.header)
        if (d.items) setItems(d.items)
        if (d.discount !== undefined) setDiscount(d.discount)
        if (d.discountType) setDiscountType(d.discountType)
        if (d.tax !== undefined) setTax(d.tax)
        if (d.taxType) setTaxType(d.taxType)
        if (d.serviceCharge !== undefined) setServiceCharge(d.serviceCharge)
        if (d.serviceChargeType) setServiceChargeType(d.serviceChargeType)
        if (d.payment !== undefined) setPayment(d.payment)
        if (d.paymentMethod) setPaymentMethod(d.paymentMethod)
        if (d.settings) setSettings(p => ({ ...p, ...d.settings }))
        msg('Data di-import')
      } catch { msg('File tidak valid', 'error') }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  // Generate QR Code SVG untuk print
  const genQRCodeSVG = async (w) => {
    if (!settings.showQRCode || !settings.qrCodeData) return ''
    try {
      const margin = settings.qrCodeFrameWidth || 4
      const result = await QRCodeLib.toString(settings.qrCodeData, {
        type: 'svg',
        width: w,
        margin,
        color: {
          dark: settings.qrCodeFgColor,
          light: settings.qrCodeBgColor,
        },
        errorCorrectionLevel: settings.qrCodeLevel,
      })
      if (settings.qrCodeBorder) {
        return result.replace(/<svg/, `<svg style="border:${settings.qrCodeBorderWidth}px solid ${settings.qrCodeBorderColor};border-radius:4px;padding:${margin}px;background:${settings.qrCodeBgColor}"`)
      }
      return result
    } catch { return '' }
  }

  // Generate HTML struk untuk print
  const genPrintHTML = (qrSVG = '') => {
    const fs = settings.fontSize
    const color = settings.fontColor
    const font = settings.fontFamily
    const w = 280

    let h = `<div style="width:${w}px;padding:16px 12px;background:#fff;color:${color};font-family:${font};font-size:${fs}px;font-weight:${settings.fontWeight || '400'};line-height:1.5;margin:auto;">`

    // Logo
    if (settings.showLogo && logoImage) {
      h += `<div style="text-align:center;margin-bottom:4px;"><div style="width:${settings.logoShape === 'circle' ? Math.max(20, Math.min(settings.logoWidth, settings.logoHeight)) : settings.logoWidth}px;height:${settings.logoShape === 'circle' ? Math.max(20, Math.min(settings.logoWidth, settings.logoHeight)) : settings.logoHeight}px;border-radius:${getLogoBorderRadius()};border:${settings.logoBorderWidth > 0 ? settings.logoBorderWidth + 'px ' + settings.logoBorderStyle + ' ' + settings.logoBorderColor : 'none'};background-color:${settings.logoBgColor};overflow:hidden;display:inline-block;line-height:0;padding:2px;box-sizing:border-box;"><img src="${logoImage}" style="width:100%;height:100%;object-fit:${settings.logoShape === 'circle' ? 'cover' : 'contain'};display:block;" /></div></div>`
    } else if (settings.showLogo && settings.logoText) {
      h += `<div style="text-align:center;font-size:${fs*1.5}px;font-weight:bold;margin-bottom:4px;">${settings.logoText}</div>`
    }

    // Store Name
    if (header.storeName) {
      h += `<div style="text-align:center;font-size:${fs*1.3}px;font-weight:bold;letter-spacing:1px;">${header.storeName}</div>`
    }

    // Header Lines (below store name)
    h += `<div style="text-align:center;font-size:${fs*0.95}px;margin-top:2px;">`
    if (header.headerLine1) h += `<div>${header.headerLine1}</div>`
    if (header.headerLine2) h += `<div>${header.headerLine2}</div>`
    if (header.headerLine3) h += `<div>${header.headerLine3}</div>`
    h += `</div>`

    // Receipt Title
    if (header.receiptTitle) {
      h += `<div style="border-bottom:${settings.borderStyle === 'equals' ? '3px double' : settings.borderStyle === 'stars' ? '2px dotted' : '1px dashed'} ${color};margin:6px 0;"></div>`
      h += `<div style="text-align:center;font-size:${fs*1.1}px;font-weight:bold;margin:4px 0;">${header.receiptTitle}</div>`
    }

    h += `<div style="border-bottom:${settings.borderStyle === 'equals' ? '3px double' : settings.borderStyle === 'stars' ? '2px dotted' : '1px dashed'} ${color};margin:6px 0;"></div>`

    // Transaction Info
    if (header.customFields && header.customFields.length > 0) {
      h += `<div style="font-size:${fs*0.95}px;margin:6px 0;">`
      header.customFields.forEach(cf => {
        if (cf.label && cf.value) {
          if (settings.receiptLayout === 'layout2') {
            h += `<div style="display:flex;justify-content:space-between;"><span>${cf.label}</span><span>${cf.value}</span></div>`
          } else {
            h += `<div style="display:flex;"><span style="min-width:72px;">${cf.label}</span><span>: ${cf.value}</span></div>`
          }
        }
      })
      h += `</div>`
      h += `<div style="border-bottom:${settings.borderStyle === 'equals' ? '3px double' : settings.borderStyle === 'stars' ? '2px dotted' : '1px dashed'} ${color};margin:6px 0;"></div>`
    }

    // Items Header for Layout 2
    if (settings.receiptLayout === 'layout2') {
      h += `<div style="display:flex;font-weight:bold;font-size:${fs*0.9}px;border-bottom:1px solid ${color};margin-bottom:4px;padding-bottom:2px;">`
      h += `<span style="flex:1;">Item</span><span style="width:40px;text-align:center;">Qty</span><span style="width:70px;text-align:right;">Total</span></div>`
    }

    // Items
    items.forEach(item => {
      if (!item.name) return
      const sub = item.qty * item.price
      const unitText = item.unit && item.unit !== 'Tanpa Satuan' ? item.unit.trim() + ' ' : ''
      h += `<div style="padding:2px 0;font-size:${fs*0.95}px;">`
      
      if (settings.receiptLayout === 'layout2') {
        h += `<div style="display:flex;">`
        h += `<span style="flex:1;padding-right:4px;">${item.name}</span>`
        h += `<span style="width:40px;text-align:center;">${item.qty}${unitText ? ' ' + unitText.trim() : ''}</span>`
        h += `<span style="width:70px;text-align:right;">${fmt(sub).replace('Rp', '')}</span>`
        h += `</div>`
      } else if (settings.receiptLayout === 'layout3') {
        h += `<div style="display:flex;justify-content:space-between;">`
        h += `<span>${item.qty} ${unitText}x ${item.name}</span>`
        h += `<span>${fmt(sub).replace('Rp', '')}</span>`
        h += `</div>`
      } else if (settings.receiptLayout === 'layout4') {
        h += `<div style="display:flex;justify-content:space-between;align-items:center;">`
        h += `<div style="flex:1;"><div style="font-weight:bold;">${item.name}</div><div style="font-size:${fs*0.85}px;color:#555;">${item.qty} ${unitText}x ${fmt(item.price).replace('Rp', '')}</div></div>`
        h += `<div style="font-weight:bold;font-size:${fs*1.05}px;">${fmt(sub).replace('Rp', '')}</div>`
        h += `</div>`
      } else if (settings.receiptLayout === 'layout5') {
        h += `<div style="display:flex;justify-content:space-between;">`
        h += `<span style="letter-spacing:1px;font-weight:600;">${item.name}</span>`
        h += `<span style="font-weight:bold;">${fmt(sub).replace('Rp', '')}</span>`
        h += `</div>`
        h += `<div style="font-size:${fs*0.85}px;color:#777;letter-spacing:1px;">${item.qty} ${unitText}x ${fmt(item.price).replace('Rp', '')}</div>`
      } else {
        // Layout 1 (Classic)
        h += `<div>${item.name}</div>`
        h += `<div style="display:flex;justify-content:space-between;padding-left:8px;">`
        h += `<span>${item.qty} ${unitText}x ${fmt(item.price).replace('Rp', '')}</span>`
        h += `<span>${fmt(sub).replace('Rp', '')}</span>`
        h += `</div>`
      }
      h += `</div>`
    })

    h += `<div style="border-bottom:${settings.borderStyle === 'equals' ? '3px double' : settings.borderStyle === 'stars' ? '2px dotted' : '1px dashed'} ${color};margin:6px 0;"></div>`

    // Totals
    h += `<div style="font-size:${fs*0.95}px;">`
    h += `<div style="display:flex;justify-content:space-between;padding:1px 0;"><span>Subtotal</span><span>${fmt(subtotal).replace('Rp', '')}</span></div>`
    if (discVal > 0) {
      const label = discountType === 'percent' ? `Discount (${discount}%)` : 'Discount'
      h += `<div style="display:flex;justify-content:space-between;padding:1px 0;"><span>${label}</span><span>-${fmt(discVal).replace('Rp', '')}</span></div>`
    }
     if (taxVal > 0) {
       const label = taxType === 'percent' ? `Tax (${tax}%)` : 'Tax'
       h += `<div style="display:flex;justify-content:space-between;padding:1px 0;"><span>${label}</span><span>${fmt(taxVal).replace('Rp', '')}</span></div>`
     }
     if (serviceChargeVal > 0) {
       const label = serviceChargeType === 'percent' ? `Service Charge (${serviceCharge}%)` : 'Service Charge'
       h += `<div style="display:flex;justify-content:space-between;padding:1px 0;"><span>${label}</span><span>${fmt(serviceChargeVal).replace('Rp', '')}</span></div>`
     }
     h += `<div style="display:flex;justify-content:space-between;padding:2px 0;font-weight:bold;"><span>Total</span><span>${fmt(total).replace('Rp', '')}</span></div>`
    if (payment > 0) {
      const payLabel = paymentMethod === 'Tunai' ? 'CASH' : paymentMethod.toUpperCase()
      h += `<div style="display:flex;justify-content:space-between;padding:1px 0;"><span>${payLabel}</span><span>${fmt(payment).replace('Rp', '')}</span></div>`
      if (settings.showChange) {
        h += `<div style="display:flex;justify-content:space-between;padding:1px 0;"><span>Change</span><span>${fmt(change).replace('Rp', '')}</span></div>`
      }
    }
    if (header.loyaltyPoints) {
      h += `<div style="display:flex;justify-content:space-between;padding:1px 0;margin-top:2px;border-top:1px solid ${color};"><span>Points</span><span>${header.loyaltyPoints}</span></div>`
    }
    h += `</div>`

    h += `<div style="border-bottom:${settings.borderStyle === 'equals' ? '3px double' : settings.borderStyle === 'stars' ? '2px dotted' : '1px dashed'} ${color};margin:6px 0;"></div>`

    // QR Code
    if (qrSVG) {
      if (settings.qrCodeText) {
        h += `<div style="text-align:center;font-size:${fs*0.9}px;margin-top:6px;font-weight:bold;">${settings.qrCodeText}</div>`
      }
      h += `<div style="text-align:center;margin:2px 0 2px;">${qrSVG}</div>`
    }

    // Note
    if (header.note) {
      h += `<div style="text-align:center;font-size:${fs*0.9}px;font-style:italic;color:#555;margin:4px 0;">${header.note.replace(/\n/g, '<br>')}</div>`
    }

    // Footer
    if (header.socialMedia || header.wifiPassword || header.footer || header.footerLine2 || header.footerLine3 || header.footerLine4 || header.footerLine5) {
      h += `<div style="text-align:center;font-size:${fs*0.95}px;margin-top:2px;line-height:1.5;">`
      if (header.socialMedia) h += `<div style="font-weight:bold;margin-bottom:2px;">📱 ${header.socialMedia}</div>`
      if (header.wifiPassword) h += `<div style="margin-bottom:4px;">📶 WiFi: ${header.wifiPassword}</div>`
      if (header.footer) h += `<div>${header.footer}</div>`
      if (header.footerLine2) h += `<div>${header.footerLine2}</div>`
      if (header.footerLine3) h += `<div>${header.footerLine3}</div>`
      if (header.footerLine4) h += `<div>${header.footerLine4}</div>`
      if (header.footerLine5) h += `<div>${header.footerLine5}</div>`
      h += `</div>`
    }

    // Thank You
    if (settings.showThankYou && settings.thankYouText) {
      h += `<div style="text-align:center;margin-top:2px;font-size:${fs}px;font-weight:bold;">${settings.thankYouText}</div>`
    }

    h += `</div>`
    return h
  }

  const handlePrint = async () => {
    const pw = window.open('', '_blank')
    if (!pw) { msg('Izinkan popup!', 'error'); return }
    let qrSVG = ''
    if (settings.showQRCode && settings.qrCodeData) {
      qrSVG = await genQRCodeSVG(300)
    }
    pw.document.write(`<!DOCTYPE html><html><head><title>Cetak Struk - ${header.storeName}</title>
      <style>@page{margin:0}body{margin:0;padding:0;display:flex;justify-content:center;background:#f0f0f0}@media print{body{background:#fff}}</style>
      <link href="https://fonts.googleapis.com/css2?family=Inconsolata&family=VT323&family=Space+Mono&family=Share+Tech+Mono&family=Courier+Prime&display=swap" rel="stylesheet">
      </head><body>${genPrintHTML(qrSVG)}<script>window.onload=function(){window.print();window.close()}</script></body></html>`)
    pw.document.close()
  }

  // Bluetooth
  const connectBT = async () => {
    if (!navigator.bluetooth) { msg('Web Bluetooth hanya di Chrome/Edge Android', 'error'); return }
    try {
      const d = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          '000018f0-0000-1000-8000-00805f9b34fb',
          '49535343-fe7d-4ae5-8fa9-9fafd205e455',
          '0000e025-0000-1000-8000-00805f9b34fb',
          '0000ff00-0000-1000-8000-00805f9b34fb',
          '0000ff02-0000-1000-8000-00805f9b34fb'
        ]
      })
      if (d.addEventListener) {
        d.addEventListener('gattserverdisconnected', () => {
          setConnected(false)
          msg('Koneksi Bluetooth terputus', 'info')
        })
      }
      setDevice(d); setConnected(true)
      msg(`Terhubung ke ${d.name || 'Printer'}`)
    } catch (e) { if (e.name !== 'NotFoundError') msg('Gagal: ' + e.message, 'error') }
  }

  const disconnectBT = () => {
    if (device && device.gatt) device.gatt.disconnect()
    setDevice(null); setConnected(false); msg('Bluetooth terputus', 'info')
  }

  const printBT = async () => {
    if (!connected || !device) { msg('Belum terhubung ke Bluetooth printer', 'error'); return }
    try {
      const server = device.gatt.connected ? device.gatt : await device.gatt.connect()
      
      const serviceUUIDs = [
        '000018f0-0000-1000-8000-00805f9b34fb',
        '49535343-fe7d-4ae5-8fa9-9fafd205e455',
        '0000e025-0000-1000-8000-00805f9b34fb',
        '0000ff00-0000-1000-8000-00805f9b34fb',
        '0000ff02-0000-1000-8000-00805f9b34fb'
      ]

      let char = null
      for (const serviceUuid of serviceUUIDs) {
        try {
          const svc = await server.getPrimaryService(serviceUuid)
          const characteristics = await svc.getCharacteristics()
          for (const c of characteristics) {
            if (c.properties.write || c.properties.writeWithoutResponse) {
              char = c
              break
            }
          }
          if (char) break
        } catch {
          // Try next service UUID
        }
      }

      if (!char) {
        const svc = await server.getPrimaryService('000018f0-0000-1000-8000-00805f9b34fb')
        char = await svc.getCharacteristic('00002af1-0000-1000-8000-00805f9b34fb')
      }

      const data = await generateESCPOS()
      const chunkSize = 100 // Split into 100-byte chunks to avoid Web Bluetooth 512 bytes limit
      for (let i = 0; i < data.length; i += chunkSize) {
        const chunk = data.slice(i, i + chunkSize)
        if (char.writeValueWithResponse) {
          await char.writeValueWithResponse(chunk)
        } else if (char.writeValueWithoutResponse) {
          await char.writeValueWithoutResponse(chunk)
        } else {
          await char.writeValue(chunk)
        }
      }
      msg('Cetak Bluetooth berhasil!')
    } catch (e) { msg('Gagal cetak: ' + e.message, 'error') }
  }

  const generateESCPOS = async () => {
    const enc = new TextEncoder()
    const p = []
    const cp = settings.charPerLine
    const sep = '-'.repeat(cp)

    p.push(0x1B, 0x40) // Initialize
    p.push(0x1B, 0x61, 0x01) // Center align

    // Logo (Gambar atau Teks)
    if (settings.showLogo && logoImage) {
      const logoRaster = await imageToESCPOSRaster(logoImage, Math.min(200, Math.max(80, settings.logoWidth || 160)))
      if (logoRaster) {
        p.push(...logoRaster)
        p.push(...enc.encode('\n'))
      }
    } else if (settings.showLogo && settings.logoText) {
      p.push(0x1B, 0x45, 0x01) // Bold
      p.push(...enc.encode(settings.logoText + '\n'))
      p.push(0x1B, 0x45, 0x00)
    }

    // Nama Toko
    if (header.storeName) {
      p.push(0x1B, 0x45, 0x01) // Bold
      p.push(...enc.encode(header.storeName + '\n'))
      p.push(0x1B, 0x45, 0x00)
    }

    // Header Lines (1, 2, 3)
    if (header.headerLine1) p.push(...enc.encode(header.headerLine1 + '\n'))
    if (header.headerLine2) p.push(...enc.encode(header.headerLine2 + '\n'))
    if (header.headerLine3) p.push(...enc.encode(header.headerLine3 + '\n'))

    const parts = []
    if (header.storeAddress) parts.push(header.storeAddress.replace(/\n/g, ', '))
    if (header.storePhone) parts.push(header.storePhone)
    if (header.storePhone2) parts.push(header.storePhone2)
    if (parts.length > 0) p.push(...enc.encode(parts.join(', ') + '\n'))

    // Judul Struk
    if (header.receiptTitle) {
      p.push(...enc.encode('\n' + sep + '\n'))
      p.push(0x1B, 0x45, 0x01)
      p.push(...enc.encode(header.receiptTitle + '\n'))
      p.push(0x1B, 0x45, 0x00)
    }

    p.push(...enc.encode(sep + '\n'))
    p.push(0x1B, 0x61, 0x00) // Left align

    // Info Transaksi & Custom Fields
    const infoRow = (label, value) => {
      p.push(...enc.encode(label.padEnd(8) + ': ' + value + '\n'))
    }

    if (header.customFields && header.customFields.length > 0) {
      header.customFields.forEach(cf => {
        if (cf.label && cf.value) infoRow(cf.label.substring(0, 8), cf.value)
      })
    } else {
      if (header.date) {
        const d = new Date(header.date)
        const ds = isNaN(d.getTime()) ? header.date : d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')
        const ts = isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
        infoRow('Date', ds + (ts ? ' ' + ts : ''))
      }
      if (header.cashier && settings.showCashier) infoRow('Cashier', header.cashier)
      if (header.receiptNumber) infoRow('Trx No', header.receiptNumber)
      if (header.customer && settings.showCustomer) infoRow('Member', header.customer)
      if (header.ticketNumber) infoRow('Ticket', header.ticketNumber)
    }

    p.push(...enc.encode(sep + '\n'))

    // Items
    items.forEach(item => {
      if (!item.name) return
      const sub = item.qty * item.price
      p.push(...enc.encode(`${item.name}\n`))
      const unitText = item.unit && item.unit !== 'Tanpa Satuan' ? item.unit.trim() + ' ' : ''
      const qtyStr = ` ${item.qty} ${unitText}x ${fmt(item.price).replace('Rp', '')}`
      const subStr = fmt(sub).replace('Rp', '')
      const spaceLen = Math.max(1, cp - qtyStr.length - subStr.length)
      p.push(...enc.encode(`${qtyStr}${' '.repeat(spaceLen)}${subStr}\n`))
    })

    p.push(...enc.encode(sep + '\n'))

    // Totals
    const totalRow = (label, value) => {
      const vStr = typeof value === 'number' ? fmt(value).replace('Rp', '') : String(value)
      const spaceLen = Math.max(1, cp - label.length - vStr.length)
      p.push(...enc.encode(`${label}${' '.repeat(spaceLen)}${vStr}\n`))
    }

    totalRow('Subtotal', subtotal)
    if (discVal > 0) totalRow(discountType === 'percent' ? `Discount (${discount}%)` : 'Discount', -discVal)
    if (taxVal > 0) totalRow(taxType === 'percent' ? `Tax (${tax}%)` : 'Tax', taxVal)
    if (serviceChargeVal > 0) totalRow(serviceChargeType === 'percent' ? `Service Charge (${serviceCharge}%)` : 'Service Charge', serviceChargeVal)
    totalRow('Total', total)
    if (payment > 0) {
      const payLabel = paymentMethod === 'Tunai' ? 'CASH' : paymentMethod.toUpperCase()
      totalRow(payLabel, payment)
      if (settings.showChange) totalRow('Change', change)
    }
    if (header.loyaltyPoints) {
      totalRow('Points', header.loyaltyPoints)
    }

    p.push(...enc.encode(sep + '\n'))

    // QR Code / Barcode Gambar
    if (settings.showQRCode && settings.qrCodeData) {
      p.push(0x1B, 0x61, 0x01) // Center align
      if (settings.qrCodeText) {
        p.push(...enc.encode(settings.qrCodeText + '\n'))
      }
      const qrRaster = await qrCodeToESCPOSRaster(settings.qrCodeData, 192)
      if (qrRaster) {
        p.push(...qrRaster)
        p.push(...enc.encode('\n'))
      } else {
        p.push(...enc.encode('QR: ' + settings.qrCodeData + '\n'))
      }
    }

    // Catatan
    if (header.note) {
      p.push(0x1B, 0x61, 0x01)
      p.push(...enc.encode('\n' + header.note + '\n'))
    }

    // Footer Info
    if (header.socialMedia || header.wifiPassword || header.footer || header.footerLine2 || header.footerLine3 || header.footerLine4 || header.footerLine5) {
      p.push(0x1B, 0x61, 0x01)
      p.push(...enc.encode('\n'))
      if (header.socialMedia) p.push(...enc.encode('Social: ' + header.socialMedia + '\n'))
      if (header.wifiPassword) p.push(...enc.encode('WiFi: ' + header.wifiPassword + '\n'))
      if (header.footer) p.push(...enc.encode(header.footer + '\n'))
      if (header.footerLine2) p.push(...enc.encode(header.footerLine2 + '\n'))
      if (header.footerLine3) p.push(...enc.encode(header.footerLine3 + '\n'))
      if (header.footerLine4) p.push(...enc.encode(header.footerLine4 + '\n'))
      if (header.footerLine5) p.push(...enc.encode(header.footerLine5 + '\n'))
      p.push(...enc.encode('\n'))
    }

    // Ucapan Terima Kasih
    if (settings.showThankYou && settings.thankYouText) {
      p.push(0x1B, 0x61, 0x01)
      p.push(0x1B, 0x45, 0x01)
      p.push(...enc.encode('\n' + settings.thankYouText + '\n'))
      p.push(0x1B, 0x45, 0x00)
    }

    // Spacing ekstra (6 baris kosong) agar teks 'THANK YOU' berada di luar pisau pemotong
    p.push(...enc.encode('\n\n\n\n\n\n'))
    p.push(0x1D, 0x56, 0x00) // Cut paper
    return new Uint8Array(p)
  }

  return (
    <div className="app">
      {/* HEADER */}
      <header className="app-header">
        <div className="h-top">
          <div className="h-logo">
            <div className="h-icon">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="3" width="20" height="18" rx="2"/><path d="M6 7h12"/><path d="M6 11h12"/><path d="M6 15h8"/>
              </svg>
            </div>
            <div>
              <h1>Receipt Generator</h1>
              <span className="h-sub">Cetak Struk Online</span>
            </div>
          </div>
          <div className="h-btns">
            <button className="btn-ico" onClick={() => setShowSettings(!showSettings)} title="Pengaturan">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
            </button>
            <button className="btn-ico" onClick={() => setShowReset(true)} title="Reset">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
              </svg>
            </button>
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === 'input' ? 'on' : ''}`} onClick={() => setTab('input')}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
            Input Data
          </button>
          <button className={`tab ${tab === 'preview' ? 'on' : ''}`} onClick={() => setTab('preview')}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
            Preview & Cetak
          </button>
        </div>
      </header>

      <main>
        {/* ==================== TAB INPUT ==================== */}
        {tab === 'input' && (
          <div className="tab-in">
            {/* LOGO UPLOAD */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg><h3>Logo Toko</h3></div>
              <div className="grid-2">
                <div className="fg full">
                  <div className="logo-upload-row">
                    <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoUpload} hidden />
                    <button className="btn-sec" onClick={() => logoInputRef.current?.click()}>
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      Pilih Gambar Logo
                    </button>
                    {logoImage && (
                      <button className="btn-dgr" onClick={removeLogo}>
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        Hapus Logo
                      </button>
                    )}
                    <label className="cb" style={{ marginLeft: '8px' }}>
                      <input type="checkbox" checked={settings.showLogo} onChange={e => setSettings({...settings, showLogo: e.target.checked})} />
                      <span className="cb-box"></span>
                      Tampilkan di Struk
                    </label>
                  </div>
                  <div className="grid-2" style={{ marginTop: '12px' }}>
                    <div className="fg">
                      <label>Teks Logo (jika tanpa gambar)</label>
                      <input value={settings.logoText} onChange={e => setSettings({...settings, logoText: e.target.value})} placeholder="Contoh: TOKO ANDA" />
                    </div>
                    <div className="fg">
                      <label>Bentuk Logo</label>
                      <select value={settings.logoShape} onChange={e => setSettings({...settings, logoShape: e.target.value})}>
                        <option value="none">Kotak (Default)</option>
                        <option value="rounded">Sudut Membulat</option>
                        <option value="circle">Lingkaran</option>
                        <option value="capsule">Kapsul / Pil</option>
                      </select>
                    </div>
                    <div className="fg">
                      <label>Ukuran Logo (px)</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input type="number" min="20" max="300" value={settings.logoWidth} onChange={e => setSettings({...settings, logoWidth: e.target.value === '' ? '' : Number(e.target.value)})} style={{ width: '80px', padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none' }} placeholder="Lebar" />
                        <span style={{ color: 'var(--text-muted)' }}>×</span>
                        <input type="number" min="20" max="300" value={settings.logoHeight} onChange={e => setSettings({...settings, logoHeight: e.target.value === '' ? '' : Number(e.target.value)})} style={{ width: '80px', padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none' }} placeholder="Tinggi" />
                        <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>px</span>
                      </div>
                    </div>
                    <div className="fg">
                      <label>Garis Pinggir (Border)</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input type="number" min="0" max="15" value={settings.logoBorderWidth} onChange={e => setSettings({...settings, logoBorderWidth: Math.max(0, Math.min(15, Number(e.target.value)))})} style={{ width: '60px', padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none' }} placeholder="0" />
                        <input type="color" value={settings.logoBorderColor} onChange={e => setSettings({...settings, logoBorderColor: e.target.value})} style={{ width: '36px', height: '34px', padding: '2px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                        <select value={settings.logoBorderStyle} onChange={e => setSettings({...settings, logoBorderStyle: e.target.value})} style={{ padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none', flex: 1 }}>
                          <option value="none">Tanpa Garis</option>
                          <option value="solid">Garis Penuh</option>
                          <option value="dashed">Garis Putus-putus</option>
                          <option value="dotted">Titik-titik</option>
                          <option value="double">Ganda</option>
                        </select>
                      </div>
                    </div>
                    <div className="fg full">
                      <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'none', letterSpacing: 'normal' }}>Warna Latar Logo:</label>
                          <input type="color" value={settings.logoBgColor === 'transparent' ? '#ffffff' : settings.logoBgColor} onChange={e => setSettings({...settings, logoBgColor: e.target.value})} style={{ width: '36px', height: '34px', padding: '2px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                        </div>
                        <label className="cb">
                          <input type="checkbox" checked={settings.logoBgColor !== 'transparent'} onChange={e => setSettings({...settings, logoBgColor: e.target.checked ? '#ffffff' : 'transparent'})} />
                          <span className="cb-box"></span>
                          Aktifkan Latar Belakang
                        </label>
                      </div>
                    </div>
                  </div>
                  {logoImage && (
                    <div className="logo-preview-box" style={{ flexDirection: 'row', alignItems: 'center', gap: '16px', marginTop: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
                        <div style={getLogoWrapperStyle()}>
                          <img src={logoImage} alt="Logo" style={getLogoImgStyle()} />
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <span className="hint">Pratinjau Logo</span>
                        <span className="hint" style={{ fontSize: '10px' }}>Logo akan tampil di paling atas struk</span>
                      </div>
                    </div>
                  )}
                  {!logoImage && (
                    <div className="logo-preview-box" style={{ marginTop: '12px', padding: '12px', background: 'var(--bg)', borderRadius: 'var(--radius-sm)' }}>
                      {settings.logoText ? (
                        <div style={{ fontSize: '28px', fontWeight: 'bold', letterSpacing: '3px', color: 'var(--text)', textAlign: 'center' }}>{settings.logoText}</div>
                      ) : (
                        <span className="hint" style={{ display: 'block', textAlign: 'center' }}>Upload logo toko Anda (format PNG/JPG, max 2MB) atau isi teks logo di atas. Logo akan tampil di atas nama toko pada struk.</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* HEADER TOKO */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M8 6h8"/><path d="M8 10h8"/><path d="M8 14h5"/><path d="M8 18h2"/></svg><h3>Header Struk (Informasi Toko)</h3></div>
              <div className="grid-2">
                <div className="fg full"><label>Nama Toko / Brand (Paling Atas, Bold) <span className="req">*</span></label><input value={header.storeName} onChange={e => setHeader({...header, storeName: e.target.value})} placeholder="Contoh: BEEPOS" /></div>
                <div className="fg full"><label>Header Baris 1 (di bawah nama toko)</label><input value={header.headerLine1} onChange={e => setHeader({...header, headerLine1: e.target.value})} placeholder="Contoh: Cafe Bee" /></div>
                <div className="fg full"><label>Header Baris 2</label><input value={header.headerLine2} onChange={e => setHeader({...header, headerLine2: e.target.value})} placeholder="Contoh: Jl. Kemang Selatan I No.20" /></div>
                <div className="fg full"><label>Header Baris 3</label><input value={header.headerLine3} onChange={e => setHeader({...header, headerLine3: e.target.value})} placeholder="Contoh: Surabaya, 021-33335800" /></div>
                <div className="fg full"><label>Judul Struk (opsional, jika ingin ada judul tengah)</label><input value={header.receiptTitle} onChange={e => setHeader({...header, receiptTitle: e.target.value})} placeholder="Contoh: STRUK PENJUALAN" /></div>
              </div>
              <span className="hint" style={{marginTop: '8px', display: 'block'}}>Header baris 1-3 akan tampil di bawah nama toko pada struk. Isi sesuai kebutuhan (nama cabang, alamat, telepon, dll).</span>
            </section>

            {/* INFORMASI TERSEMBUNYI TOKO (untuk export/data) */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg><h3>Data Toko (Tersimpan)</h3></div>
              <div className="grid-2">
                <div className="fg"><label>No. Telepon 1</label><input value={header.storePhone} onChange={e => setHeader({...header, storePhone: e.target.value})} placeholder="(021) 1234-5678" /></div>
                <div className="fg"><label>No. Telepon 2 (HP)</label><input value={header.storePhone2} onChange={e => setHeader({...header, storePhone2: e.target.value})} placeholder="0812-3456-7890" /></div>
                <div className="fg"><label>Email</label><input value={header.storeEmail} onChange={e => setHeader({...header, storeEmail: e.target.value})} placeholder="email@toko.com" /></div>
                <div className="fg"><label>Website</label><input value={header.storeWebsite} onChange={e => setHeader({...header, storeWebsite: e.target.value})} placeholder="www.tokoanda.com" /></div>
                <div className="fg full"><label>Alamat Lengkap (untuk data)</label><textarea rows="2" value={header.storeAddress} onChange={e => setHeader({...header, storeAddress: e.target.value})} placeholder="Alamat lengkap" /></div>
              </div>
            </section>

            {/* INFO KASIR & PELANGGAN */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><h3>Info Kasir & Pelanggan (Data)</h3></div>
              <div className="grid-2">
                <div className="fg"><label>Nama Kasir</label><input value={header.cashier} onChange={e => updateHeaderField('cashier', e.target.value)} placeholder="Nama Kasir" /></div>
                <div className="fg"><label>Member / Pelanggan</label><input value={header.customer} onChange={e => updateHeaderField('customer', e.target.value)} placeholder="CASH / Nama pelanggan" /></div>
                <div className="fg"><label>Nomor Struk / Transaksi</label><input value={header.receiptNumber} onChange={e => updateHeaderField('receiptNumber', e.target.value)} placeholder="INV-001" /></div>
                <div className="fg"><label>Tanggal & Waktu</label><input type="datetime-local" value={header.date} onChange={e => updateHeaderField('date', e.target.value)} /></div>
                <div className="fg full"><label>Alamat Pelanggan</label><textarea rows="2" value={header.customerAddress} onChange={e => setHeader({...header, customerAddress: e.target.value})} placeholder="Alamat pelanggan (opsional)" /></div>
                <div className="fg"><label>No. HP Pelanggan</label><input value={header.customerPhone} onChange={e => setHeader({...header, customerPhone: e.target.value})} placeholder="No. HP pelanggan" /></div>
                <div className="fg full"><label>Catatan / Note (tampil di struk)</label><textarea rows="2" value={header.note} onChange={e => setHeader({...header, note: e.target.value})} placeholder="Catatan tambahan (opsional)" /></div>
              </div>
            </section>

            {/* INFORMASI TAMBAHAN */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg><h3>Informasi Tambahan (Opsional)</h3></div>
              <div className="grid-2">
                <div className="fg">
                  <label>Nomor Tiket / Antrean</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input value={header.ticketNumber} onChange={e => setHeader({...header, ticketNumber: e.target.value})} placeholder="Contoh: A-012" style={{ flex: 1 }} />
                    <button className="btn-sec" onClick={() => setHeader({...header, ticketNumber: Math.random().toString(36).substring(2, 6).toUpperCase()})} title="Acak Nomor Tiket">🎲 Acak</button>
                  </div>
                  <span className="hint">Tampil besar di bawah Barcode/QR</span>
                </div>
                <div className="fg">
                  <label>Poin Loyalitas (Loyalty)</label>
                  <input value={header.loyaltyPoints} onChange={e => setHeader({...header, loyaltyPoints: e.target.value})} placeholder="Contoh: +10 Pts" />
                  <span className="hint">Tampil di bawah total harga</span>
                </div>
                <div className="fg">
                  <label>Sosial Media</label>
                  <input value={header.socialMedia} onChange={e => setHeader({...header, socialMedia: e.target.value})} placeholder="Contoh: IG: @tokosaya" />
                  <span className="hint">Tampil di bagian bawah (footer)</span>
                </div>
                <div className="fg">
                  <label>Password WiFi</label>
                  <input value={header.wifiPassword} onChange={e => setHeader({...header, wifiPassword: e.target.value})} placeholder="Contoh: gratis123" />
                  <span className="hint">Tampil di bagian bawah (footer)</span>
                </div>
              </div>
            </section>

            {/* CUSTOM FIELDS / KETERANGAN TRANSAKSI */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg><h3>Keterangan Transaksi (Label : Isi)</h3></div>
              <div className="fg full">
                <span className="hint" style={{marginBottom: '12px', display: 'block'}}>Ini adalah baris-baris info yang tampil di struk. Kolom KIRI = Judul/Label, kolom KANAN = Isi/Value. Contoh: Tanggal : 24-05-2023, Kasir : Hafiz, dll. Tambah/hapus sesuai kebutuhan.</span>
              </div>
              {header.customFields.map((cf, idx) => (
                <div className="item-row" key={cf.id} style={{marginBottom: '12px'}}>
                  <div className="item-num">{idx + 1}</div>
                  <div className="item-body" style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%'}}>
                    <div className="fg" style={{marginBottom: 0}}><label style={{fontSize:'10px'}}>LABEL (KIRI)</label><input value={cf.label} onChange={e => updateCustomField(cf.id, 'label', e.target.value)} placeholder="Judul (cth: Tanggal)" /></div>
                    <div className="fg" style={{marginBottom: 0}}><label style={{fontSize:'10px'}}>ISI (KANAN)</label><input value={cf.value} onChange={e => updateCustomField(cf.id, 'value', e.target.value)} placeholder="Isi (cth: 24-05-2023)" /></div>
                  </div>
                  <button className="btn-del" onClick={() => removeCustomField(cf.id)}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
              <button className="btn-add" onClick={addCustomField}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Tambah Baris Keterangan
              </button>
            </section>

            {/* ITEMS */}
            <section className="card">
              <div className="card-h">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2">
                  <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
                </svg>
                <h3>Daftar Barang</h3>
                <span className="badge">{items.length} item</span>
              </div>
              {items.map((item, idx) => (
                <div className="item-row" key={item.id}>
                  <div className="item-num">{idx + 1}</div>
                  <div className="item-body">
                    <div className="fg"><label>Nama Barang <span className="req">*</span></label><input value={item.name} onChange={e => updItem(item.id, 'name', e.target.value)} placeholder="Nama barang" /></div>
                    <div className="item-detail">
                      <div className="fg"><label>Jumlah</label><input type="number" min="0" value={item.qty} onChange={e => updItem(item.id, 'qty', Math.max(0, Number(e.target.value)))} /></div>
                      <div className="fg"><label>Satuan (opsional)</label><select value={item.unit || ''} onChange={e => updItem(item.id, 'unit', e.target.value)}><option value="">- Tanpa Satuan -</option>{UNITS.map(u => <option key={u} value={u}>{u}</option>)}</select></div>
                      <div className="fg"><label>Harga Satuan</label><input type="number" min="0" value={item.price} onChange={e => updItem(item.id, 'price', Math.max(0, Number(e.target.value)))} placeholder="0" /></div>
                    </div>
                    <div className="item-sub">Subtotal: <b>{fmt(item.qty * item.price)}</b></div>
                  </div>
                  <button className="btn-del" onClick={() => delItem(item.id)} disabled={items.length <= 1}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
              <button className="btn-add" onClick={addItem}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Tambah Barang
              </button>
            </section>

            {/* DISKON & PAJAK */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg><h3>Diskon & Pajak</h3></div>
              <div className="grid-2">
                <div className="fg">
                  <label>Diskon</label>
                  <div className="input-grp">
                    <input type="number" min="0" value={discount} onChange={e => setDiscount(Math.max(0, Number(e.target.value)))} placeholder="0" />
                    <select value={discountType} onChange={e => setDiscountType(e.target.value)}>
                      <option value="nominal">Rp</option><option value="percent">%</option>
                    </select>
                  </div>
                </div>
                 <div className="fg">
                   <label>Pajak</label>
                   <div className="input-grp">
                     <input type="number" min="0" value={tax} onChange={e => setTax(Math.max(0, Number(e.target.value)))} placeholder="0" />
                     <select value={taxType} onChange={e => setTaxType(e.target.value)}>
                       <option value="percent">%</option><option value="nominal">Rp</option>
                     </select>
                   </div>
                 </div>
                 <div className="fg">
                   <label>Biaya Layanan</label>
                   <div className="input-grp">
                     <input type="number" min="0" value={serviceCharge} onChange={e => setServiceCharge(Math.max(0, Number(e.target.value)))} placeholder="0" />
                     <select value={serviceChargeType} onChange={e => setServiceChargeType(e.target.value)}>
                       <option value="percent">%</option><option value="nominal">Rp</option>
                     </select>
                   </div>
                 </div>
               </div>
            </section>

            {/* PEMBAYARAN */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg><h3>Pembayaran</h3></div>
              <div className="grid-2">
                <div className="fg">
                  <label>Metode Pembayaran</label>
                  <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                    {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div className="fg">
                  <label>Jumlah Dibayar</label>
                  <input type="number" min="0" value={payment} onChange={e => setPayment(Math.max(0, Number(e.target.value)))} placeholder="0" />
                </div>
              </div>
              {payment > 0 && (
                <div className="pay-summary">
                  <span>Total: <b>{fmt(total)}</b></span>
                  <span>Bayar: <b>{fmt(payment)}</b></span>
                  <span className={change < 0 ? 'red' : ''}>Kembali: <b>{fmt(change)}</b></span>
                  <span>Metode: <b>{paymentMethod}</b></span>
                </div>
              )}
            </section>

            {/* FOOTER */}
            <section className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M3 15h18"/><path d="M3 19h18"/><path d="M3 11h18"/><path d="M3 7h18"/></svg><h3>Footer Struk (Bagian Bawah)</h3></div>
               <div className="grid-2">
                 <div className="fg full">
                   <label>Footer Baris 1</label>
                   <input value={header.footer} onChange={e => setHeader({...header, footer: e.target.value})} placeholder="Contoh: ** Supported by bee.id **" />
                 </div>
                 <div className="fg full">
                   <label>Footer Baris 2 (opsional)</label>
                   <input value={header.footerLine2 || ''} onChange={e => setHeader({...header, footerLine2: e.target.value})} placeholder="Contoh: Terima kasih atas kunjungan Anda" />
                 </div>
                 <div className="fg full">
                   <label>Footer Baris 3 (opsional)</label>
                   <input value={header.footerLine3 || ''} onChange={e => setHeader({...header, footerLine3: e.target.value})} placeholder="Contoh: Barang yang sudah dibeli tidak dapat dikembalikan" />
                 </div>
                 <div className="fg full">
                   <label>Footer Baris 4 (opsional)</label>
                   <input value={header.footerLine4 || ''} onChange={e => setHeader({...header, footerLine4: e.target.value})} placeholder="Contoh: Hubungi kami: 0812-xxxx-xxxx" />
                 </div>
                 <div className="fg full">
                   <label>Footer Baris 5 (opsional)</label>
                   <input value={header.footerLine5 || ''} onChange={e => setHeader({...header, footerLine5: e.target.value})} placeholder="Contoh: www.tokokita.com" />
                 </div>
                  <div className="fg full">
                    <label>Catatan / Note (tampil miring)</label>
                    <textarea rows="2" value={header.note} onChange={e => setHeader({...header, note: e.target.value})} placeholder="Catatan tambahan (opsional)" />
                  </div>
                  <div className="fg full">
                    <label>Teks Terima Kasih</label>
                    <input value={settings.thankYouText} onChange={e => setSettings({...settings, thankYouText: e.target.value})} placeholder="Contoh: *** THANK YOU ***" />
                    <span className="hint">Teks yang ditampilkan di bagian paling bawah struk</span>
                  </div>
                </div>
              <span className="hint" style={{marginTop: '8px', display: 'block'}}>Footer tampil di bagian paling bawah struk sebelum "Terima Kasih"</span>
            </section>

            {/* TOMBOL SIMPAN */}
            <button className="btn-save" onClick={saveReceipt}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
              Simpan ke Riwayat Struk
            </button>
          </div>
        )}

        {/* ==================== TAB PREVIEW ==================== */}
        {tab === 'preview' && (
          <div className="tab-prev">
            <div className="prev-ctrl">
              <div className="prev-btns">
                <button className="btn-pri" onClick={handlePrint}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>
                  </svg>
                  🖨️ Cetak Printer
                </button>
                {connected ? (
                  <button className="btn-bt connected" onClick={printBT}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="6 7 18 13 12 17 12 1 18 5 6 11"/>
                    </svg>
                    📡 Cetak Bluetooth
                  </button>
                ) : (
                  <button className="btn-bt" onClick={connectBT}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="6 7 18 13 12 17 12 1 18 5 6 11"/>
                    </svg>
                    🔗 Hubungkan Bluetooth
                  </button>
                )}
                {connected && <button className="btn-sec" onClick={disconnectBT}>✖ Putuskan</button>}
                <button className="btn-sec" onClick={() => { setTab('input'); setShowSettings(true) }}>
                  ⚙️ Pengaturan
                </button>
              </div>
              <div className="prev-info">
                <span>📄 58mm</span>
                <span>✏️ {settings.fontFamily.split(',')[0].replace(/'/g, '')}</span>
                <span>📏 {settings.fontSize}px</span>
                <span>💰 {fmt(total)}</span>
                <span>📦 {items.length} item</span>
                {settings.showQRCode ? <span>🔲 QR Code ON</span> : <span>🔳 QR Code OFF</span>}
              </div>
            </div>

            {/* STRUK PREVIEW */}
            <div className="prev-wrap">
              <div className="struk" style={{
                width: '280px',
                fontFamily: settings.fontFamily,
                color: settings.fontColor,
                fontSize: settings.fontSize + 'px',
                fontWeight: settings.fontWeight || '400',
              }}>
                {/* LOGO */}
                {settings.showLogo && logoImage && (
                  <div style={{ textAlign: 'center', marginBottom: '4px' }}>
                    <div style={getLogoWrapperStyle()}>
                      <img src={logoImage} alt="Logo" style={getLogoImgStyle()} />
                    </div>
                  </div>
                )}
                {settings.showLogo && !logoImage && settings.logoText && (
                  <div style={{ textAlign: 'center', fontSize: '1.5em', fontWeight: 'bold', marginBottom: '4px' }}>{settings.logoText}</div>
                )}

                {/* STORE NAME */}
                {header.storeName && (
                  <div style={{ textAlign: 'center', fontSize: '1.3em', fontWeight: 'bold', letterSpacing: '1px' }}>{header.storeName}</div>
                )}

                {/* HEADER LINES */}
                <div style={{ textAlign: 'center', fontSize: '0.9em', marginTop: '2px' }}>
                  {header.headerLine1 && <div>{header.headerLine1}</div>}
                  {header.headerLine2 && <div>{header.headerLine2}</div>}
                  {header.headerLine3 && <div>{header.headerLine3}</div>}
                </div>

                {/* RECEIPT TITLE */}
                {header.receiptTitle && (
                  <>
                    <div style={{ borderBottom: settings.borderStyle === 'equals' ? '3px double currentColor' : settings.borderStyle === 'stars' ? '2px dotted currentColor' : '1px dashed currentColor', margin: '6px 0' }}></div>
                    <div style={{ textAlign: 'center', fontSize: '1.1em', fontWeight: 'bold', margin: '4px 0' }}>{header.receiptTitle}</div>
                  </>
                )}

                <div style={{ borderBottom: settings.borderStyle === 'equals' ? '3px double currentColor' : settings.borderStyle === 'stars' ? '2px dotted currentColor' : '1px dashed currentColor', margin: '6px 0' }}></div>

                {/* TRANSACTION INFO */}
                {header.customFields && header.customFields.length > 0 && (
                  <>
                    <div style={{ fontSize: '0.9em', margin: '6px 0' }}>
                      {header.customFields.map(cf => (
                        cf.label && cf.value && (
                          <div key={cf.id} style={{ display: 'flex', justifyContent: settings.receiptLayout === 'layout2' ? 'space-between' : 'flex-start' }}>
                            {settings.receiptLayout === 'layout2' ? (
                              <>
                                <span>{cf.label}</span>
                                <span>{cf.value}</span>
                              </>
                            ) : (
                              <>
                                <span style={{ minWidth: '72px' }}>{cf.label}</span>
                                <span>: {cf.value}</span>
                              </>
                            )}
                          </div>
                        )
                      ))}
                    </div>
                    <div style={{ borderBottom: settings.borderStyle === 'equals' ? '3px double currentColor' : settings.borderStyle === 'stars' ? '2px dotted currentColor' : '1px dashed currentColor', margin: '6px 0' }}></div>
                  </>
                )}

                {/* ITEMS HEADER (Layout 2) */}
                {settings.receiptLayout === 'layout2' && items.some(i => i.name) && (
                  <div style={{ display: 'flex', fontWeight: 'bold', fontSize: '0.9em', borderBottom: '1px solid currentColor', marginBottom: '4px', paddingBottom: '2px' }}>
                    <span style={{ flex: 1 }}>Item</span>
                    <span style={{ width: '40px', textAlign: 'center' }}>Qty</span>
                    <span style={{ width: '70px', textAlign: 'right' }}>Total</span>
                  </div>
                )}

                {/* ITEMS */}
                {items.map((item, i) => {
                  const unitText = item.unit && item.unit !== 'Tanpa Satuan' ? item.unit.trim() + ' ' : ''
                  return (
                  <div key={i} style={{ padding: '2px 0', fontSize: '0.9em' }}>
                    {item.name ? (
                      settings.receiptLayout === 'layout2' ? (
                        <div style={{ display: 'flex' }}>
                          <span style={{ flex: 1, paddingRight: '4px' }}>{item.name}</span>
                          <span style={{ width: '40px', textAlign: 'center' }}>{item.qty}{unitText ? ' ' + unitText.trim() : ''}</span>
                          <span style={{ width: '70px', textAlign: 'right' }}>{fmt(item.qty * item.price).replace('Rp', '')}</span>
                        </div>
                      ) : settings.receiptLayout === 'layout3' ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>{item.qty} {unitText}x {item.name}</span>
                          <span>{fmt(item.qty * item.price).replace('Rp', '')}</span>
                        </div>
                      ) : settings.receiptLayout === 'layout4' ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 'bold' }}>{item.name}</div>
                            <div style={{ fontSize: '0.85em', color: '#555' }}>{item.qty} {unitText}x {fmt(item.price).replace('Rp', '')}</div>
                          </div>
                          <div style={{ fontWeight: 'bold', fontSize: '1.05em' }}>{fmt(item.qty * item.price).replace('Rp', '')}</div>
                        </div>
                      ) : settings.receiptLayout === 'layout5' ? (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ letterSpacing: '1px', fontWeight: '600' }}>{item.name}</span>
                            <span style={{ fontWeight: 'bold' }}>{fmt(item.qty * item.price).replace('Rp', '')}</span>
                          </div>
                          <div style={{ fontSize: '0.85em', color: '#777', letterSpacing: '1px' }}>{item.qty} {unitText}x {fmt(item.price).replace('Rp', '')}</div>
                        </>
                      ) : (
                        <>
                          <div>{item.name}</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '8px' }}>
                            <span>{item.qty} {unitText}x {fmt(item.price).replace('Rp', '')}</span>
                            <span>{fmt(item.qty * item.price).replace('Rp', '')}</span>
                          </div>
                        </>
                      )
                    ) : (
                      <div className="s-empty">(empty)</div>
                    )}
                  </div>
                  )
                })}

                <div style={{ borderBottom: settings.borderStyle === 'equals' ? '3px double currentColor' : settings.borderStyle === 'stars' ? '2px dotted currentColor' : '1px dashed currentColor', margin: '6px 0' }}></div>

                {/* TOTALS */}
                <div style={{ fontSize: '0.9em' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}><span>Subtotal</span><span>{fmt(subtotal).replace('Rp', '')}</span></div>
                  {discVal > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}><span>{discountType === 'percent' ? `Discount (${discount}%)` : 'Discount'}</span><span>-{fmt(discVal).replace('Rp', '')}</span></div>}
                  {taxVal > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}><span>{taxType === 'percent' ? `Tax (${tax}%)` : 'Tax'}</span><span>{fmt(taxVal).replace('Rp', '')}</span></div>}
                  {serviceChargeVal > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}><span>{serviceChargeType === 'percent' ? `Service Charge (${serviceCharge}%)` : 'Service Charge'}</span><span>{fmt(serviceChargeVal).replace('Rp', '')}</span></div>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontWeight: 'bold' }}><span>Total</span><span>{fmt(total).replace('Rp', '')}</span></div>
                  {payment > 0 && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}><span style={{ textTransform: 'uppercase' }}>{paymentMethod === 'Tunai' ? 'CASH' : paymentMethod}</span><span>{fmt(payment).replace('Rp', '')}</span></div>
                      {settings.showChange && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}><span>Change</span><span>{fmt(change).replace('Rp', '')}</span></div>}
                    </>
                  )}
                  {header.loyaltyPoints && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0', marginTop: '2px', borderTop: '1px solid currentColor' }}><span>Points</span><span>{header.loyaltyPoints}</span></div>}
                </div>

                <div style={{ borderBottom: settings.borderStyle === 'equals' ? '3px double currentColor' : settings.borderStyle === 'stars' ? '2px dotted currentColor' : '1px dashed currentColor', margin: '6px 0' }}></div>

                {/* QR CODE */}
                {settings.showQRCode && settings.qrCodeData && (
                  <div style={{ textAlign: 'center' }}>
                    {settings.qrCodeText && (
                      <div style={{ fontSize: '0.9em', marginTop: '6px', fontWeight: 'bold' }}>{settings.qrCodeText}</div>
                    )}
                    <div className="s-barcode" style={{ border: settings.qrCodeBorder ? `${settings.qrCodeBorderWidth}px solid ${settings.qrCodeBorderColor}` : 'none', borderRadius: '4px', padding: `${settings.qrCodeFrameWidth}px`, margin: '2px auto', background: settings.qrCodeBgColor, display: 'inline-block', maxWidth: '100%' }}>
                      <QRCodeSVG
                        value={settings.qrCodeData}
                        size={settings.qrCodeSize}
                        fgColor={settings.qrCodeFgColor}
                        bgColor={settings.qrCodeBgColor}
                        level={settings.qrCodeLevel}
                        includeMargin={true}
                        style={{ display: 'block', margin: '0 auto', maxWidth: '100%' }}
                      />
                    </div>
                  </div>
                )}

                {/* NOTE */}
                {header.note && (
                  <div style={{ textAlign: 'center', fontSize: '0.85em', fontStyle: 'italic', color: '#555', margin: '4px 0' }}>
                    {header.note.split('\n').map((l, i) => <div key={i}>{l}</div>)}
                  </div>
                )}

                 {/* FOOTER */}
                 {(header.socialMedia || header.wifiPassword || header.footer || header.footerLine2 || header.footerLine3 || header.footerLine4 || header.footerLine5) && (
                   <div style={{ textAlign: 'center', fontSize: '0.9em', marginTop: '2px', lineHeight: '1.5' }}>
                     {header.socialMedia && <div style={{ fontWeight: 'bold', marginBottom: '2px' }}>📱 {header.socialMedia}</div>}
                     {header.wifiPassword && <div style={{ marginBottom: '4px' }}>📶 WiFi: {header.wifiPassword}</div>}
                     {header.footer && <div>{header.footer}</div>}
                     {header.footerLine2 && <div>{header.footerLine2}</div>}
                     {header.footerLine3 && <div>{header.footerLine3}</div>}
                     {header.footerLine4 && <div>{header.footerLine4}</div>}
                     {header.footerLine5 && <div>{header.footerLine5}</div>}
                   </div>
                 )}

                 {/* TERIMA KASIH */}
                 {settings.showThankYou && settings.thankYouText && (
                   <div style={{ textAlign: 'center', marginTop: '2px', fontWeight: 'bold', fontSize: '1em' }}>{settings.thankYouText}</div>
                 )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== SETTINGS PANEL ==================== */}
        {showSettings && (
          <div className="settings">
            <div className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><h3>Pengaturan Tampilan Struk</h3></div>
              <div className="grid-2">
                <div className="fg">
                  <label>Jenis Font</label>
                  <select value={settings.fontFamily} onChange={e => setSettings({...settings, fontFamily: e.target.value})}>
                    {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.name}</option>)}
                  </select>
                </div>
                <div className="fg">
                  <label>Ukuran Font</label>
                  <select value={settings.fontSize} onChange={e => setSettings({...settings, fontSize: Number(e.target.value)})}>
                    {FONT_SIZES.map(s => <option key={s} value={s}>{s} px</option>)}
                  </select>
                </div>
                <div className="fg">
                  <label>Ketebalan Font</label>
                  <select value={settings.fontWeight} onChange={e => setSettings({...settings, fontWeight: e.target.value})}>
                    {FONT_WEIGHTS.map(fw => <option key={fw.value} value={fw.value}>{fw.name}</option>)}
                  </select>
                </div>
                <div className="fg">
                  <label>Warna Font</label>
                  <div className="color-row">
                    <input type="color" value={settings.fontColor} onChange={e => setSettings({...settings, fontColor: e.target.value})} />
                    {COLORS.map(c => (
                      <button key={c.value} className={`cd ${settings.fontColor === c.value ? 'on' : ''}`} style={{ background: c.value }} onClick={() => setSettings({...settings, fontColor: c.value})} title={c.name} />
                    ))}
                  </div>
                </div>
                <div className="fg full">
                  <label>Desain Tata Letak (Layout) Struk</label>
                  <select value={settings.receiptLayout} onChange={e => setSettings({...settings, receiptLayout: e.target.value})} style={{ padding: '10px', fontSize: '14px', fontWeight: 'bold' }}>
                    <option value="layout1">Tipe 1: Standar Klasik (Dua Baris per Item)</option>
                    <option value="layout2">Tipe 2: Modern (Format Tabel Rata Kanan Kiri)</option>
                    <option value="layout3">Tipe 3: Kompak (Satu Baris per Item Lebih Padat)</option>
                    <option value="layout4">Tipe 4: Modern Digital (Bersih & Rapi)</option>
                    <option value="layout5">Tipe 5: Premium Minimalist (Butik Mewah)</option>
                  </select>
                  <span className="hint">Pilih layout yang berbeda untuk mengubah cara item dan info ditampilkan.</span>
                </div>
                <div className="fg">
                  <label>Garis Pemisah</label>
                  <select value={settings.borderStyle} onChange={e => setSettings({...settings, borderStyle: e.target.value})}>
                    <option value="equals">===== (Sama Dengan)</option>
                    <option value="dashes">----- (Strip)</option>
                    <option value="stars">***** (Bintang)</option>
                  </select>
                </div>
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showQRCode} onChange={e => setSettings({...settings, showQRCode: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan QR Code
                  </label>
                  <span className="hint">QR Code kotak untuk struk</span>
                </div>
                {settings.showQRCode && (
                  <>
                    <div className="fg">
                      <label>Teks di atas QR Code</label>
                      <input value={settings.qrCodeText} onChange={e => setSettings({...settings, qrCodeText: e.target.value})} placeholder="Contoh: Scan untuk detail" />
                      <span className="hint">Teks ini muncul persis di bawah garis pemisah sebelum gambar QR.</span>
                    </div>
                    <div className="fg">
                      <label>Data QR Code</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input value={settings.qrCodeData} onChange={e => setSettings({...settings, qrCodeData: e.target.value})} placeholder="Contoh: INV-001" style={{ flex: 1 }} />
                        <button className="btn-sec" onClick={() => setSettings({...settings, qrCodeData: generateQRCodeData()})} title="Generate kode acak">
                          🎲 Acak
                        </button>
                      </div>
                      <span className="hint">Data yang akan di-encode ke QR Code</span>
                    </div>
                <div className="fg">
                  <label>Ukuran QR Code (px)</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="number" min="80" max="400" value={settings.qrCodeSize} onChange={e => setSettings({...settings, qrCodeSize: Math.max(80, Math.min(400, Number(e.target.value)))})} style={{ width: '70px', padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none' }} />
                    <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>px</span>
                  </div>
                  <span className="hint">Semakin besar semakin rapat modulnya</span>
                </div>
                <div className="fg">
                  <label>Frame / Bingkai QR</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <label className="cb">
                      <input type="checkbox" checked={settings.qrCodeBorder} onChange={e => setSettings({...settings, qrCodeBorder: e.target.checked})} />
                      <span className="cb-box"></span>
                      Tampilkan Bingkai
                    </label>
                    {settings.qrCodeBorder && (
                      <>
                        <input type="number" min="0" max="10" value={settings.qrCodeBorderWidth} onChange={e => setSettings({...settings, qrCodeBorderWidth: Math.max(0, Math.min(10, Number(e.target.value)))})} style={{ width: '50px', padding: '6px 8px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '12px', outline: 'none' }} />
                        <input type="color" value={settings.qrCodeBorderColor} onChange={e => setSettings({...settings, qrCodeBorderColor: e.target.value})} style={{ width: '30px', height: '28px', padding: '1px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                      </>
                    )}
                  </div>
                </div>
                <div className="fg">
                  <label>Lebar Frame (px)</label>
                  <select value={settings.qrCodeFrameWidth} onChange={e => setSettings({...settings, qrCodeFrameWidth: Number(e.target.value)})}>
                    <option value={2}>2 - Ketat</option>
                    <option value={4}>4 - Normal</option>
                    <option value={6}>6 - Lebar</option>
                    <option value={8}>8 - Sangat Lebar</option>
                  </select>
                </div>
                <div className="fg">
                  <label>Warna QR Code</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="color" value={settings.qrCodeFgColor} onChange={e => setSettings({...settings, qrCodeFgColor: e.target.value})} style={{ width: '36px', height: '34px', padding: '2px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                    <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Foreground</span>
                    <input type="color" value={settings.qrCodeBgColor} onChange={e => setSettings({...settings, qrCodeBgColor: e.target.value})} style={{ width: '36px', height: '34px', padding: '2px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                    <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Background</span>
                  </div>
                </div>
                <div className="fg">
                  <label>Level Koreksi Error</label>
                  <select value={settings.qrCodeLevel} onChange={e => setSettings({...settings, qrCodeLevel: e.target.value})}>
                    <option value="L">L - Rendah (7%)</option>
                    <option value="M">M - Sedang (15%)</option>
                    <option value="Q">Q - Tinggi (25%)</option>
                    <option value="H">H - Sangat Tinggi (30%)</option>
                  </select>
                  <span className="hint">Semakin tinggi, semakin tahan terhadap kerusakan</span>
                </div>
                  </>
                )}
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showCustomer} onChange={e => setSettings({...settings, showCustomer: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan Info Pelanggan
                  </label>
                </div>
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showCashier} onChange={e => setSettings({...settings, showCashier: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan Nama Kasir
                  </label>
                </div>
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showPaymentMethod} onChange={e => setSettings({...settings, showPaymentMethod: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan Metode Bayar
                  </label>
                </div>
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showChange} onChange={e => setSettings({...settings, showChange: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan Kembalian
                  </label>
                </div>
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showThankYou} onChange={e => setSettings({...settings, showThankYou: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan "Terima Kasih"
                  </label>
                </div>
                {settings.showThankYou && (
                  <div className="fg full">
                    <label>Teks Terima Kasih</label>
                    <input value={settings.thankYouText} onChange={e => setSettings({...settings, thankYouText: e.target.value})} placeholder="Contoh: *** THANK YOU ***" />
                    <span className="hint">Teks yang ditampilkan di bagian bawah struk</span>
                  </div>
                )}
                <div className="fg">
                  <label className="cb">
                    <input type="checkbox" checked={settings.showLogo} onChange={e => setSettings({...settings, showLogo: e.target.checked})} />
                    <span className="cb-box"></span>
                    Tampilkan Logo Gambar
                  </label>
                  <span className="hint">Upload gambar logo (max 2MB, format PNG/JPG)</span>
                </div>
                {settings.showLogo && (
                  <>
                    <div className="fg full logo-upload-section">
                      <label>Upload Logo</label>
                      <div className="logo-upload-row">
                        <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoUpload} hidden />
                        <button className="btn-sec" onClick={() => logoInputRef.current?.click()}>
                          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                          Pilih Gambar
                        </button>
                        {logoImage && (
                          <button className="btn-dgr" onClick={removeLogo}>
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                            Hapus
                          </button>
                        )}
                      </div>
                      {logoImage && (
                        <div className="logo-preview-box">
                          <div style={getLogoWrapperStyle()}>
                            <img src={logoImage} alt="Logo" style={getLogoImgStyle()} />
                          </div>
                          <span className="hint">Logo akan tampil di atas nama toko</span>
                        </div>
                      )}
                      {!logoImage && (
                        <span className="hint">Belum ada logo. Klik "Pilih Gambar" untuk upload.</span>
                      )}
                    </div>
                    <div className="fg">
                      <label>Teks Logo (tanpa gambar)</label>
                      <input value={settings.logoText} onChange={e => setSettings({...settings, logoText: e.target.value})} placeholder="Contoh: TOKO ANDA" />
                    </div>
                    <div className="fg">
                      <label>Bentuk Logo</label>
                      <select value={settings.logoShape} onChange={e => setSettings({...settings, logoShape: e.target.value})}>
                        <option value="none">Kotak</option>
                        <option value="rounded">Sudut Membulat</option>
                        <option value="circle">Lingkaran</option>
                        <option value="capsule">Kapsul</option>
                      </select>
                    </div>
                    <div className="fg">
                      <label>Ukuran Logo (px)</label>
                      <div className="input-grp">
                        <input type="number" min="20" max="300" value={settings.logoWidth} onChange={e => setSettings({...settings, logoWidth: e.target.value === '' ? '' : Number(e.target.value)})} placeholder="L" />
                        <span className="input-sep">×</span>
                        <input type="number" min="20" max="300" value={settings.logoHeight} onChange={e => setSettings({...settings, logoHeight: e.target.value === '' ? '' : Number(e.target.value)})} placeholder="T" />
                      </div>
                    </div>
                    <div className="fg">
                      <label>Border - Tebal (px)</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input type="number" min="0" max="15" value={settings.logoBorderWidth} onChange={e => setSettings({...settings, logoBorderWidth: Math.max(0, Math.min(15, Number(e.target.value)))})} style={{ width: '60px', padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none' }} placeholder="0" />
                        <input type="color" value={settings.logoBorderColor} onChange={e => setSettings({...settings, logoBorderColor: e.target.value})} style={{ width: '36px', height: '34px', padding: '2px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                        <select value={settings.logoBorderStyle} onChange={e => setSettings({...settings, logoBorderStyle: e.target.value})} style={{ padding: '8px 10px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', color: 'var(--text)', fontSize: '13px', outline: 'none', flex: 1 }}>
                          <option value="none">Tanpa Garis</option>
                          <option value="solid">Penuh</option>
                          <option value="dashed">Putus-putus</option>
                          <option value="dotted">Titik</option>
                          <option value="double">Ganda</option>
                        </select>
                      </div>
                    </div>
                    <div className="fg full">
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <label style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'none', letterSpacing: 'normal' }}>Warna Latar:</label>
                        <input type="color" value={settings.logoBgColor === 'transparent' ? '#ffffff' : settings.logoBgColor} onChange={e => setSettings({...settings, logoBgColor: e.target.value})} style={{ width: '36px', height: '34px', padding: '2px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)', cursor: 'pointer' }} />
                        <label className="cb">
                          <input type="checkbox" checked={settings.logoBgColor !== 'transparent'} onChange={e => setSettings({...settings, logoBgColor: e.target.checked ? '#ffffff' : 'transparent'})} />
                          <span className="cb-box"></span>
                          Latar Belakang Putih
                        </label>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* EXPORT/IMPORT */}
            <div className="card">
              <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><h3>Export / Import Data</h3></div>
              <div className="data-act">
                <button className="btn-sec" onClick={exportData}>
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  Export JSON
                </button>
                <label className="btn-sec file-lb">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  Import JSON
                  <input type="file" accept=".json" onChange={importData} hidden />
                </label>
              </div>
            </div>

            {/* RIWAYAT STRUK */}
            {receiptList.length > 0 && (
              <div className="card">
                <div className="card-h"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><h3>Riwayat Struk Tersimpan</h3><span className="badge">{receiptList.length}</span></div>
                <div className="history-list">
                  {receiptList.map((r, i) => (
                    <div className="history-item" key={i}>
                      <span><b>{r.header.receiptNumber}</b> - {r.header.storeName}</span>
                      <span>{fmt(r.total)}</span>
                      <span className="h-date">{new Date(r.date).toLocaleString('id-ID')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* NOTIF */}
      {notif && <div className={`notif ${notif.type}`}>{notif.text}</div>}

      {/* MODAL RESET */}
      {showReset && (
        <div className="modal-bg" onClick={() => setShowReset(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-icon">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#fdcb6e" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <h3>Reset Semua Data?</h3>
            <p>Semua data input akan dihapus dan kembali ke pengaturan awal.</p>
            <div className="modal-act">
              <button className="btn-sec" onClick={() => setShowReset(false)}>Batal</button>
              <button className="btn-dgr" onClick={resetAll}>Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App