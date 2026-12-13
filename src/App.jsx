import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faMoon,
  faSun,
  faDisplay,
  faSliders,
  faArrowRight,
  faArrowLeft,
  faPrint,
  faFloppyDisk,
  faPlus,
  faReceipt,
  faPenToSquare,
  faCircleCheck,
  faCircleExclamation,
  faXmark,
  faCircleInfo,
  faSpinner,
  faPlug,
  faPlugCircleXmark,
} from '@fortawesome/free-solid-svg-icons'
import { faBluetooth } from '@fortawesome/free-brands-svg-icons'
import './App.css'

import { PreviewPage } from './components/ReceiptRail.jsx'
import StoreSection from './sections/StoreSection.jsx'
import TransactionSection from './sections/TransactionSection.jsx'
import ItemsSection from './sections/ItemsSection.jsx'
import PaymentSection from './sections/PaymentSection.jsx'
import FooterSection from './sections/FooterSection.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import { Modal, Alert } from './components/ui.jsx'

import {
  computeTotals,
  collectErrors,
  hasErrors,
  toDateTimeInput,
  generateReceiptNumber,
  rupiah,
} from './lib/format.js'
import {
  loadState,
  saveState,
  loadHistory,
  saveHistory,
  loadProfile,
  saveProfile,
  clearAll,
  createHeader,
  createBill,
  createItem,
  emptyTransaction,
  DEFAULT_SETTINGS,
  HISTORY_LIMIT,
  STORAGE_KEY,
} from './lib/storage.js'
import { buildReceipt } from './lib/receipt.js'
import {
  exportPng, buildPrinterPayload,
} from './lib/output.js'
import { printer, BLUETOOTH_SUPPORTED } from './lib/bluetooth.js'
import {
  DUMMY_HEADER,
  DUMMY_ITEMS,
  DUMMY_BILL,
  DUMMY_CUSTOM_LINES,
  isReceiptEmpty,
} from './lib/placeholders.js'
import { createCustomLine } from './lib/storage.js'

/**
 * A compact Bluetooth button in the app bar.
 * Shows connection state at a glance and connects/disconnects on click.
 */
function BluetoothHeaderBtn({ notify }) {
  const [connected, setConnected] = useState(printer.connected)
  const [connecting, setConnecting] = useState(false)

  // Sync state when the GATT connection drops unexpectedly
  useEffect(() => {
    const check = () => setConnected(printer.connected)
    const interval = setInterval(check, 1500)
    return () => clearInterval(interval)
  }, [])

  const handle = async () => {
    if (connecting) return
    if (connected) {
      printer.disconnect()
      setConnected(false)
      notify('Printer diputuskan', 'info')
      return
    }
    if (!BLUETOOTH_SUPPORTED()) {
      notify('Browser ini belum mendukung Bluetooth. Pakai Chrome.', 'error')
      return
    }
    setConnecting(true)
    try {
      const { name } = await printer.connect()
      setConnected(true)
      notify(`Terhubung ke ${name}`)
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        notify(err?.message || 'Gagal menghubungkan printer', 'error')
      }
    } finally {
      setConnecting(false)
    }
  }

  return (
    <button
      type="button"
      className={`bt-header-btn${connected ? ' is-on' : ''}${connecting ? ' is-connecting' : ''}`}
      onClick={handle}
      title={connected ? `Terhubung ke ${printer.deviceName || 'printer'} — klik untuk putuskan` : 'Hubungkan printer Bluetooth'}
      aria-label={connected ? 'Printer terhubung, klik untuk putuskan' : 'Hubungkan printer Bluetooth'}
    >
      <FontAwesomeIcon
        icon={connecting ? faSpinner : connected ? faBluetooth : faPlugCircleXmark}
        spin={connecting}
        aria-hidden="true"
      />
      <span className="bt-header-label">
        {connecting ? 'Menghubungkan...' : connected ? printer.deviceName || 'Terhubung' : 'Printer'}
      </span>
    </button>
  )
}

/* Two focused panels rather than one crowded page: the user asked for a panel
   that only handles data entry and a panel that only handles preview/print,
   switched with tabs. */
const STEPS = [
  { key: 'input', num: 1, label: 'Input data', icon: faPenToSquare },
  { key: 'preview', num: 2, label: 'Preview & Cetak', icon: faReceipt },
]

const THEME_CYCLE = { system: 'light', light: 'dark', dark: 'system' }

/** Reads the saved session once, before the first render. */
function useInitialState() {
  return useMemo(() => {
    const saved = loadState()
    if (saved) return saved
    // First run starts completely empty: this is a custom receipt tool, so the
    // form must not arrive looking pre-filled. The preview shows a dummy
    // receipt instead (see DUMMY_*), so the user still sees what they get.
    return {
      header: createHeader(),
      items: [createItem()],
      bill: createBill(),
      settings: { ...DEFAULT_SETTINGS },
      logoImage: '',
    }
  }, [])
}

export default function App() {
  const initial = useInitialState()

  const [header, setHeader] = useState(initial.header)
  const [items, setItems] = useState(initial.items)
  const [bill, setBill] = useState(initial.bill)
  const [settings, setSettings] = useState(initial.settings)
  const [logoImage, setLogoImage] = useState(initial.logoImage || '')

  const [history, setHistory] = useState(() => loadHistory())
  const [step, setStep] = useState(() => {
    const s = sessionStorage.getItem('nota-step')
    return ['input', 'preview', 'settings'].includes(s) ? s : 'input'
  })
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  /* 0..1 while the receipt is streaming to the printer, 0 when idle. */
  const [printProgress, setPrintProgress] = useState(0)

  const receiptRef = useRef(null)
  const toastTimer = useRef(null)

  /* ---------------------------------------------------------------- */
  /* Toast                                                             */
  /* ---------------------------------------------------------------- */
  const saveStep = useCallback((s) => {
    sessionStorage.setItem('nota-step', s)
    setStep(s)
  }, [])

  const notify = useCallback((message, tone = 'ok') => {
    setToast({ message, tone, id: Date.now() })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 3800)
  }, [])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  /* ---------------------------------------------------------------- */
  /* Theme: applied to <html data-theme>, follows the OS when 'system' */
  /* ---------------------------------------------------------------- */
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const mode = settings.uiTheme || 'system'
      const resolved = mode === 'system' ? (mq.matches ? 'dark' : 'light') : mode
      document.documentElement.dataset.theme = resolved
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', resolved === 'dark' ? '#16130f' : '#a8322a')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings.uiTheme])

  const cycleTheme = () => {
    const next = THEME_CYCLE[settings.uiTheme || 'system']
    setSettings((s) => ({ ...s, uiTheme: next }))
    notify(`Tema: ${next === 'system' ? 'ikut perangkat' : next === 'dark' ? 'gelap' : 'terang'}`, 'info')
  }

  /**
   * Renames one receipt label, or restores it when `text` is empty.
   *
   * Labels live inside settings because they belong to the receipt design, not
   * to one transaction: a shop that prints in English wants every receipt to
   * print in English.
   */
  const setLabel = (key, text) => {
    setSettings((s) => {
      const next = { ...(s.labels || {}) }
      const trimmed = String(text || '').trim()
      if (trimmed) next[key] = trimmed
      else delete next[key]
      return { ...s, labels: next }
    })
  }

  /* ---------------------------------------------------------------- */
  /* Persistence: debounced, so typing never blocks                    */
  /* ---------------------------------------------------------------- */
  useEffect(() => {
    const t = setTimeout(() => {
      saveState({ header, items, bill, settings, logoImage })
    }, 350)
    return () => clearTimeout(t)
  }, [header, items, bill, settings, logoImage])

  // Say once, after mount, that the previous session was restored.
  useEffect(() => {
    const t = setTimeout(() => {
      if (loadState()?.header?.storeName) notify('Data transaksi terakhir dipulihkan', 'info')
    }, 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------------------------------------------------------- */
  /* Derived values                                                    */
  /* ---------------------------------------------------------------- */
  const totals = useMemo(() => computeTotals({ items, bill }), [items, bill])
  const errors = useMemo(
    () => collectErrors({ header, items, tableNumber: header.tableNumber }),
    [header, items],
  )
  const errorList = useMemo(() => Object.values(errors), [errors])
  const visibleErrors = showErrors ? errors : {}

  const nodes = useMemo(
    () => buildReceipt({ header, items, bill, settings, totals, logoImage }),
    [header, items, bill, settings, totals, logoImage],
  )

  /* The preview must be viewable before anything is typed, so when the form is
     still empty it renders a complete example receipt instead. As soon as the
     user enters a store name, a receipt number, or an item, this flips to
     their real data. */
  const showingDummy = useMemo(() => isReceiptEmpty({ header, items }), [header, items])

  const previewNodes = useMemo(() => {
    if (!showingDummy) return nodes
    const dummyTotals = computeTotals({ items: DUMMY_ITEMS, bill: DUMMY_BILL })
    return buildReceipt({
      header: { ...createHeader(), ...DUMMY_HEADER, customLines: DUMMY_CUSTOM_LINES.map((l) => createCustomLine(l)) },
      items: DUMMY_ITEMS,
      bill: DUMMY_BILL,
      settings,
      totals: dummyTotals,
      logoImage: '',
    })
  }, [showingDummy, nodes, settings])

  /* ---------------------------------------------------------------- */
  /* Navigation: remember scroll position per tab                      */
  /* ---------------------------------------------------------------- */
  /**
   * Moving between panels is always allowed. The preview must be viewable at
   * any time, including before anything is filled in (it shows a dummy
   * receipt), because that is how a first-time user learns what the tool
   * does. Validation is enforced only when printing.
   *
   * We save the current scroll Y under the current step key before switching,
   * then restore the saved position for the next step — or go to the top when
   * there is no saved position yet. This means coming back to the input panel
   * from the preview lands you exactly where you left off.
   */
  const scrollMemory = useRef({})

  const goTo = (next) => {
    // Save current scroll position for the tab we're leaving
    scrollMemory.current[step] = window.scrollY
    saveStep(next)
    // Restore saved position for the tab we're going to, or top if first visit
    const saved = scrollMemory.current[next]
    requestAnimationFrame(() => {
      window.scrollTo({ top: saved ?? 0, behavior: saved != null ? 'instant' : 'smooth' })
    })
  }

  /* ---------------------------------------------------------------- */
  /* Output handlers                                                   */
  /* ---------------------------------------------------------------- */
  /**
   * Whether the receipt is worth printing.
   *
   * Only genuinely broken data blocks a print. Because this is a custom
   * receipt tool, an empty optional field is not an error: the user decides
   * what goes on the paper. What must be blocked is printing nothing at all,
   * or printing the dummy example as if it were a real sale.
   */
  const canPrint = () => {
    if (showingDummy) {
      notify('Isi dulu data struk sebelum mencetak', 'error')
      saveStep('input')
      return false
    }
    if (hasErrors(errors)) {
      setShowErrors(true)
      saveStep('input')
      notify('Ada isian yang perlu diperbaiki dulu', 'error')
      return false
    }
    return true
  }

  /**
   * The main action: send the receipt to the thermal printer.
   *
   * The bytes come from `buildPrinterPayload(previewNodes, ...)`, and
   * `previewNodes` is the exact same tree the preview renders. That is why
   * what leaves the printer matches what is on screen.
   */
  const handlePrint = async () => {
    if (!canPrint()) return
    if (!BLUETOOTH_SUPPORTED()) {
      notify('Browser ini belum mendukung Bluetooth. Pakai Chrome di Android atau komputer.', 'error')
      return
    }

    setBusy(true)
    setPrintProgress(0)
    try {
      // Connect on demand so the first print never needs a separate step.
      if (!printer.connected) {
        const { name } = await printer.connect()
        notify(`Terhubung ke ${name}`, 'info')
      }
      const bytes = await buildPrinterPayload(previewNodes, settings, logoImage)
      await printer.write(bytes, (p) => setPrintProgress(p))
      notify('Struk terkirim ke printer')
    } catch (err) {
      if (err?.name === 'NotFoundError') {
        // The picker was dismissed. Not an error, just nothing happened.
        setBusy(false)
        setPrintProgress(0)
        return
      }
      const message =
        err?.name === 'SecurityError'
          ? 'Izin Bluetooth ditolak. Buka pengaturan situs dan izinkan Bluetooth.'
          : err?.message || 'Gagal mengirim struk ke printer'
      notify(message, 'error')
    } finally {
      setBusy(false)
      setPrintProgress(0)
    }
  }

  /**
   * Saves the receipt as a picture.
   *
   * Deliberately not gated on validation: a PNG is just a snapshot of what is
   * already on screen, including the example receipt, which is useful for
   * showing a customer the design before any data exists.
   */
  const handlePng = async () => {
    if (!receiptRef.current) {
      notify('Struk belum siap, buka panel preview dulu', 'error')
      return
    }
    setBusy(true)
    try {
      await exportPng(receiptRef.current, header.receiptNumber || 'contoh-struk')
      notify('Gambar struk disimpan')
    } catch (err) {
      notify(err?.message || 'Gagal membuat gambar struk', 'error')
    } finally {
      setBusy(false)
    }
  }

  /* ---------------------------------------------------------------- */
  /* History                                                           */
  /* ---------------------------------------------------------------- */
  const saveToHistory = () => {
    if (hasErrors(errors)) {
      setShowErrors(true)
      notify('Lengkapi isian dulu sebelum menyimpan', 'error')
      return
    }
    const entry = {
      id: `h-${Date.now()}`,
      savedAt: new Date().toISOString(),
      receiptNumber: header.receiptNumber || '(tanpa nomor)',
      storeName: header.storeName,
      customer: header.customer,
      date: header.date,
      total: totals.total,
      paymentMethod: bill.paymentMethod,
      snapshot: { header, items, bill, logoImage },
    }
    const next = [entry, ...history].slice(0, HISTORY_LIMIT)
    setHistory(next)
    saveHistory(next)
    notify('Struk disimpan ke riwayat')
  }

  const loadFromHistory = (entry) => {
    const snap = entry.snapshot
    if (!snap) {
      notify('Struk ini tidak punya data lengkap', 'error')
      return
    }
    setHeader({ ...createHeader(), ...snap.header })
    setItems((snap.items || []).length ? snap.items.map((i) => ({ ...createItem(), ...i })) : [createItem()])
    setBill({ ...createBill(), ...snap.bill })
    if (typeof snap.logoImage === 'string') setLogoImage(snap.logoImage)
    setShowErrors(false)
    saveStep('input')
    notify('Struk dibuka dari riwayat')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const deleteHistory = (id) => {
    const next = history.filter((h) => h.id !== id)
    setHistory(next)
    saveHistory(next)
    notify('Struk dihapus dari riwayat', 'info')
  }

  const clearHistory = () => {
    setHistory([])
    saveHistory([])
    notify('Riwayat struk dikosongkan', 'info')
  }

  /* ---------------------------------------------------------------- */
  /* New sale / profile / import / reset                               */
  /* ---------------------------------------------------------------- */
  const startNewSale = () => {
    const profile = loadProfile()
    const fresh = emptyTransaction()
    const nextHeader = {
      ...fresh.header,
      ...(profile?.header || {}),
      receiptNumber: generateReceiptNumber(profile?.header?.receiptPrefix || 'INV'),
      date: toDateTimeInput(),
      customer: '',
      customerPhone: '',
      customerAddress: '',
      orderType: '',
      tableNumber: '',
      loyaltyPoints: '',
      note: '',
      ticketNumber: '',
    }
    setHeader(nextHeader)
    setItems([createItem()])
    setBill({ ...createBill() })
    if (profile?.settings) setSettings((s) => ({ ...s, ...profile.settings }))
    setShowErrors(false)
    saveStep('input')
    notify('Transaksi baru siap diisi')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSaveProfile = () => {
    const ok = saveProfile(header, settings, logoImage)
    notify(ok ? 'Profil toko tersimpan untuk transaksi berikutnya' : 'Gagal menyimpan profil', ok ? 'ok' : 'error')
  }

  const handleExportJson = () => {
    const payload = {
      app: 'nota-receipt-generator',
      version: 2,
      exportedAt: new Date().toISOString(),
      state: { header, items, bill, settings, logoImage },
      history,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nota-cadangan-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    notify('Cadangan JSON diunduh')
  }

  const handleImportJson = (data) => {
    const state = data?.state || data
    if (!state || typeof state !== 'object' || !state.header) {
      notify('Isi file tidak dikenali sebagai cadangan Nota', 'error')
      return
    }
    setHeader({ ...createHeader(), ...state.header })
    if (Array.isArray(state.items) && state.items.length) {
      setItems(state.items.map((i) => ({ ...createItem(), ...i })))
    }
    if (state.bill) setBill({ ...createBill(), ...state.bill })
    if (state.settings) setSettings({ ...DEFAULT_SETTINGS, ...state.settings })
    if (typeof state.logoImage === 'string') setLogoImage(state.logoImage)
    if (Array.isArray(data.history)) {
      setHistory(data.history)
      saveHistory(data.history)
    }
    setShowErrors(false)
    notify('Data berhasil dimuat dari cadangan')
  }

  const handleResetAll = () => {
    clearAll()
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* storage blocked */
    }
    const seeded = emptyTransaction()
    setHeader({ ...seeded.header, receiptNumber: generateReceiptNumber('INV') })
    setItems([createItem()])
    setBill(createBill())
    setSettings(DEFAULT_SETTINGS)
    setLogoImage('')
    setHistory([])
    setShowErrors(false)
    setResetOpen(false)
    saveStep('input')
    notify('Semua data dihapus, aplikasi kembali baru', 'info')
  }

  /* ---------------------------------------------------------------- */
  /* Keyboard: Ctrl/Cmd+P sends the receipt to the printer             */
  /* ---------------------------------------------------------------- */
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        handlePrint()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const themeIcon = settings.uiTheme === 'dark' ? faMoon : settings.uiTheme === 'light' ? faSun : faDisplay
  const themeLabel =
    settings.uiTheme === 'dark' ? 'Tema gelap' : settings.uiTheme === 'light' ? 'Tema terang' : 'Ikut perangkat'
  const errorCount = errorList.length

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Lompat ke isian
      </a>

      {/* ---------------- App bar ---------------- */}
      <header className="app-bar">
        <div className="app-bar-in">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <img src="/logo.svg" alt="" />
            </span>
            <span className="brand-txt">
              <span className="brand-name">ReceiptKu</span>
              <span className="brand-sub">
                {header.storeName ? header.storeName : 'Struk toko, cepat dan rapi'}
              </span>
            </span>
          </div>

          <nav className="steps" aria-label="Pilih panel">
            {STEPS.map((s) => (
              <button
                key={s.key}
                type="button"
                className="step"
                aria-current={step === s.key ? 'page' : undefined}
                onClick={() => goTo(s.key)}
              >
                <span className="step-num" aria-hidden="true">
                  <FontAwesomeIcon icon={s.icon} />
                </span>
                {s.label}
              </button>
            ))}
            <button
              type="button"
              className="step"
              aria-current={step === 'settings' ? 'page' : undefined}
              onClick={() => goTo('settings')}
            >
              <span className="step-num" aria-hidden="true">
                <FontAwesomeIcon icon={faSliders} />
              </span>
              Pengaturan
            </button>
          </nav>

          <span className="app-bar-spacer" />

          <div className="app-bar-tools">
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              title={`${themeLabel}. Klik untuk ganti.`}
              aria-label={`${themeLabel}, ganti tema`}
            >
              <FontAwesomeIcon icon={themeIcon} aria-hidden="true" />
            </button>
            <BluetoothHeaderBtn notify={notify} />
          </div>
        </div>
      </header>

      <main className="workbench" id="main">
        {step === 'settings' ? (
          <SettingsPage
            settings={settings}
            setSettings={setSettings}
            history={history}
            onLoadHistory={loadFromHistory}
            onDeleteHistory={deleteHistory}
            onClearHistory={clearHistory}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onSaveProfile={handleSaveProfile}
            onResetAll={() => setResetOpen(true)}
            notify={notify}
          />
        ) : step === 'preview' ? (
          <PreviewPage
            nodes={previewNodes}
            settings={settings}
            totals={showingDummy ? computeTotals({ items: DUMMY_ITEMS, bill: DUMMY_BILL }) : totals}
            onPrint={handlePrint}
            onPng={handlePng}
            onBack={() => goTo('input')}
            onEditSettings={() => goTo('settings')}
            busy={busy}
            progress={printProgress}
            receiptRef={receiptRef}
            notify={notify}
            showingDummy={showingDummy}
            onStartFilling={() => goTo('input')}
          />
        ) : (
          <div className="panel">
            <div className="panel-head">
              <div>
                <h1 className="panel-title">Input data struk</h1>
                <p className="panel-sub">
                  Isi bagian yang Anda butuhkan saja. Semua kolom opsional, kosongkan bila tidak dipakai.
                </p>
              </div>
              <span className="panel-count">{totals.itemCount} barang</span>
            </div>

            {showErrors && errorCount > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <Alert tone="danger">
                  <strong>{errorCount} isian perlu diperbaiki.</strong> Periksa kolom yang ditandai merah di bawah.
                </Alert>
              </div>
            )}

            <StoreSection
              header={header}
              setHeader={setHeader}
              settings={settings}
              setSettings={setSettings}
              logoImage={logoImage}
              setLogoImage={setLogoImage}
              errors={visibleErrors}
              notify={notify}
            />

            <TransactionSection
              header={header}
              setHeader={setHeader}
              errors={visibleErrors}
              notify={notify}
              labels={settings.labels}
              onLabelChange={setLabel}
            />

            <ItemsSection
              items={items}
              setItems={setItems}
              errors={visibleErrors}
              labels={settings.labels}
              onLabelChange={setLabel}
            />

            <PaymentSection
              bill={bill}
              setBill={setBill}
              settings={settings}
              setSettings={setSettings}
              totals={totals}
              labels={settings.labels}
              onLabelChange={setLabel}
            />

            <FooterSection
              header={header}
              setHeader={setHeader}
              settings={settings}
              setSettings={setSettings}
              labels={settings.labels}
              onLabelChange={setLabel}
            />

            <div className="panel-foot">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => goTo('preview')}>
                <FontAwesomeIcon icon={faReceipt} aria-hidden="true" /> Lihat preview & cetak
                <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={saveToHistory}>
                <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" /> Simpan struk
              </button>
              <button type="button" className="btn btn-ghost btn-lg" onClick={startNewSale}>
                <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> Transaksi baru
              </button>
            </div>
          </div>
        )}

        <footer className="app-footer">
          Powered by <strong>AGM Digital</strong>
        </footer>
      </main>

      {/* ---------------- Phone bottom bar ---------------- */}
      {step !== 'settings' && (
        <div className="mobile-bar">
          {step === 'input' ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => goTo('settings')}>
                <FontAwesomeIcon icon={faSliders} aria-hidden="true" /> Pengaturan
              </button>
              <button type="button" className="btn btn-primary" onClick={() => goTo('preview')}>
                <FontAwesomeIcon icon={faReceipt} aria-hidden="true" /> Preview & cetak
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => goTo('input')}>
                <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" /> Input data
              </button>
              <button type="button" className="btn btn-primary" onClick={handlePrint} disabled={busy}>
                <FontAwesomeIcon icon={busy ? faSpinner : faPrint} spin={busy} aria-hidden="true" />
                {busy ? 'Mengirim...' : 'Cetak'}
              </button>
            </>
          )}
        </div>
      )}

      {/* ---------------- Toast ---------------- */}
      {toast && (
        <div
          className={`toast is-${toast.tone}`}
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <FontAwesomeIcon
            icon={
              toast.tone === 'error'
                ? faCircleExclamation
                : toast.tone === 'info'
                  ? faCircleInfo
                  : faCircleCheck
            }
            aria-hidden="true"
          />
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-x"
            onClick={() => setToast(null)}
            aria-label="Tutup pemberitahuan"
          >
            <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ---------------- Reset confirmation ---------------- */}
      <Modal
        open={resetOpen}
        title="Hapus semua data?"
        onClose={() => setResetOpen(false)}
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setResetOpen(false)}>
              <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> Batal
            </button>
            <button type="button" className="btn btn-danger" onClick={handleResetAll}>
              Ya, hapus semua
            </button>
          </>
        }
      >
        <p>
          Profil toko, pengaturan struk, dan seluruh riwayat akan dihapus dari perangkat ini. Tindakan ini tidak bisa
          dibatalkan. Bila ingin menyimpan cadangan, tutup jendela ini lalu pilih Ekspor data JSON di halaman
          Pengaturan.
        </p>
      </Modal>
    </div>
  )
}
