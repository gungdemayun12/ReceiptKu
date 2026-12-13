import { useMemo, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faPalette,
  faTableCellsLarge,
  faFileLines,
  faPrint,
  faSliders,
  faMagnifyingGlass,
  faFileExport,
  faFileImport,
  faTrashCan,
  faRotateLeft,
  faDownload,
  faDice,
  faLanguage,
} from '@fortawesome/free-solid-svg-icons'
import { Field, TextInput, Select, Section, Check, Alert, EmptyState } from '../components/ui.jsx'
import { PAPER_SIZES, rupiah, formatHistoryDate, groupDigits, randomReceiptCode, randomQrCode } from '../lib/format.js'
import { PH } from '../lib/placeholders.js'
import { labelOf, LABEL_GROUPS, DEFAULT_LABELS, ENGLISH_LABELS } from '../lib/labels.js'

const SUBTABS = [
  { key: 'look', label: 'Tampilan', icon: faPalette },
  { key: 'layout', label: 'Tata letak', icon: faTableCellsLarge },
  { key: 'content', label: 'Isi struk', icon: faFileLines },
  { key: 'print', label: 'Cetak & QR', icon: faPrint },
  { key: 'labels', label: 'Label', icon: faLanguage },
  { key: 'data', label: 'Riwayat & data', icon: faSliders },
]

const FONTS = [
  { value: "'Courier Prime', 'Courier New', monospace", label: 'Courier Prime', note: 'Klasik, seperti struk kasir' },
  { value: "'Space Mono', 'Courier New', monospace", label: 'Space Mono', note: 'Modern, tegas' },
  { value: "'Inconsolata', 'Courier New', monospace", label: 'Inconsolata', note: 'Rapat, muat banyak' },
  { value: "'Share Tech Mono', 'Courier New', monospace", label: 'Share Tech Mono', note: 'Ringan, tipis' },
  { value: "'VT323', 'Courier New', monospace", label: 'VT323', note: 'Gaya dot matrix' },
]

const INK_COLORS = [
  { value: '#14110d', label: 'Hitam' },
  { value: '#1f3a5f', label: 'Biru tua' },
  { value: '#4a2e1a', label: 'Coklat' },
  { value: '#2f4f2f', label: 'Hijau tua' },
  { value: '#5c1a1a', label: 'Merah tua' },
]

const LAYOUTS = [
  { value: 'classic', label: 'Klasik', desc: 'Nama barang, lalu jumlah dan harga di baris bawah.' },
  { value: 'table', label: 'Tabel', desc: 'Barang, jumlah, dan total dalam kolom rapi.' },
  { value: 'compact', label: 'Ringkas', desc: 'Satu baris per barang, hemat kertas.' },
  { value: 'bold', label: 'Tegas', desc: 'Nama dan total tebal, cocok untuk kafe.' },
]

/**
 * Mini receipt preview inside a layout card.
 * Renders a simplified struk mockup scaled to fit the card,
 * with a paper-size selector (58 mm / 80 mm) so the user sees
 * how the layout looks on each paper width.
 */
function LayoutPreview({ variant }) {
  const [paper, setPaper] = useState(58)
  // 58 mm ≈ 32 chars wide, 80 mm ≈ 48 chars — we scale the preview proportionally
  const wide = paper >= 80

  const Line = ({ w = 60, dark = false, style }) => (
    <span
      className={`cp-bar ${dark ? 'dark' : ''}`}
      style={{ width: `${w}%`, ...style }}
    />
  )
  const Row = ({ children }) => <div className="cp-row">{children}</div>
  const Rule = () => <span className="cp-rule" />

  // Each variant renders a realistic item-list section
  const Items = () => {
    if (variant === 'classic') return (
      <>
        <Line w={wide ? 55 : 65} dark />
        <Row><Line w={wide ? 35 : 40} /><Line w={wide ? 25 : 30} /></Row>
        <Rule />
        <Line w={wide ? 55 : 65} dark />
        <Row><Line w={wide ? 35 : 40} /><Line w={wide ? 25 : 30} /></Row>
      </>
    )
    if (variant === 'table') return (
      <>
        <Row><Line w={wide ? 50 : 55} dark /><Line w={wide ? 15 : 15} dark /><Line w={wide ? 25 : 22} dark /></Row>
        <Rule />
        <Row><Line w={wide ? 48 : 53} /><Line w={wide ? 15 : 15} /><Line w={wide ? 25 : 22} /></Row>
        <Row><Line w={wide ? 48 : 53} /><Line w={wide ? 15 : 15} /><Line w={wide ? 25 : 22} /></Row>
      </>
    )
    if (variant === 'compact') return (
      <>
        <Row><Line w={wide ? 60 : 65} /><Line w={wide ? 28 : 28} /></Row>
        <Row><Line w={wide ? 60 : 65} /><Line w={wide ? 28 : 28} /></Row>
        <Row><Line w={wide ? 60 : 65} /><Line w={wide ? 28 : 28} /></Row>
      </>
    )
    // bold
    return (
      <>
        <Row><Line w={wide ? 55 : 60} dark /><Line w={wide ? 28 : 30} dark /></Row>
        <Line w={wide ? 35 : 40} />
        <Row><Line w={wide ? 55 : 60} dark /><Line w={wide ? 28 : 30} dark /></Row>
        <Line w={wide ? 35 : 40} />
      </>
    )
  }

  return (
    <span className="choice-preview-wrap" aria-hidden="true">
      {/* Paper-size toggle — tiny buttons inside the card */}
      <span className="cp-size-toggle" onClick={(e) => e.stopPropagation()}>
        {[58, 80].map((s) => (
          <button
            key={s}
            type="button"
            className={`cp-size-btn${paper === s ? ' active' : ''}`}
            onClick={(e) => { e.stopPropagation(); setPaper(s) }}
          >
            {s}
          </button>
        ))}
      </span>

      {/* Receipt paper mockup */}
      <span className={`choice-preview cp-${paper}`}>
        {/* Store header */}
        <Line w={wide ? 55 : 65} dark />
        <Line w={wide ? 40 : 50} />
        <Rule />
        {/* Items area */}
        <Items />
        <Rule />
        {/* Totals */}
        <Row><Line w={wide ? 35 : 40} /><Line w={wide ? 28 : 30} /></Row>
        <Row><Line w={wide ? 25 : 28} dark /><Line w={wide ? 30 : 35} dark /></Row>
      </span>
    </span>
  )
}

export default function SettingsPage({
  settings,
  setSettings,
  history,
  onLoadHistory,
  onDeleteHistory,
  onClearHistory,
  onExportJson,
  onImportJson,
  onSaveProfile,
  onResetAll,
  notify,
}) {
  const [tab, setTab] = useState(() => {
    const saved = sessionStorage.getItem('nota-settings-tab')
    return ['look', 'layout', 'content', 'print', 'labels', 'data'].includes(saved) ? saved : 'look'
  })

  const saveTab = (t) => {
    sessionStorage.setItem('nota-settings-tab', t)
    setTab(t)
  }
  const [query, setQuery] = useState('')
  const [dateFilter, setDateFilter] = useState('all')
  const importRef = useRef(null)

  const patch = (p) => setSettings({ ...settings, ...p })

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase()
    return history.filter((h) => {
      if (dateFilter === 'today') {
        const d = new Date(h.savedAt)
        const now = new Date()
        if (d.toDateString() !== now.toDateString()) return false
      }
      if (!q) return true
      return (
        String(h.receiptNumber || '').toLowerCase().includes(q) ||
        String(h.storeName || '').toLowerCase().includes(q) ||
        String(h.customer || '').toLowerCase().includes(q)
      )
    })
  }, [history, query, dateFilter])

  const handleImport = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result))
        onImportJson(data)
      } catch {
        notify('File tidak bisa dibaca. Pastikan file JSON hasil ekspor aplikasi ini.', 'error')
      }
    }
    reader.readAsText(file)
  }

  return (
    <>
      <nav className="subtabs" aria-label="Kategori pengaturan" role="tablist">
        {SUBTABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            className="subtab"
            aria-selected={tab === t.key}
            onClick={() => saveTab(t.key)}
          >
            <FontAwesomeIcon icon={t.icon} aria-hidden="true" /> {t.label}
          </button>
        ))}
      </nav>

      {tab === 'look' && (
        <>
          <Section step={null} title="Tema aplikasi" note="Struk selalu tampil sebagai kertas putih, apa pun tema aplikasinya.">
            <div className="choice-grid">
              {[
                { value: 'light', label: 'Terang', desc: 'Latar kertas krem, nyaman di ruangan terang.' },
                { value: 'dark', label: 'Gelap', desc: 'Latar gelap, nyaman malam hari.' },
                { value: 'system', label: 'Ikuti HP', desc: 'Mengikuti pengaturan perangkat.' },
              ].map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className="choice"
                  aria-pressed={(settings.uiTheme || 'system') === o.value}
                  onClick={() => patch({ uiTheme: o.value })}
                >
                  <span className="choice-name">{o.label}</span>
                  <span className="choice-desc">{o.desc}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section step={null} title="Huruf struk" note="Pilih huruf yang paling mudah dibaca pelanggan Anda.">
            <div className="fgrid">
              <Field label="Jenis huruf" htmlFor="set-font">
                {({ id }) => (
                  <Select id={id} value={settings.fontFamily} onChange={(v) => patch({ fontFamily: v })}>
                    {FONTS.map((f) => <option key={f.value} value={f.value}>{f.label} - {f.note}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Ukuran huruf" htmlFor="set-fsize">
                {({ id }) => (
                  <Select id={id} value={settings.fontSize} onChange={(v) => patch({ fontSize: Number(v) })}>
                    {[9, 10, 11, 12, 13, 14, 16, 18].map((s) => <option key={s} value={s}>{s} px</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Ketebalan huruf" htmlFor="set-fweight">
                {({ id }) => (
                  <Select id={id} value={settings.fontWeight} onChange={(v) => patch({ fontWeight: v })}>
                    <option value="400">Normal</option>
                    <option value="600">Tebal sedang</option>
                    <option value="700">Tebal</option>
                  </Select>
                )}
              </Field>
              <Field label="Warna tinta" htmlFor="set-fcolor" hint="Warna huruf di struk.">
                {({ id }) => (
                  <div className="swatches">
                    <input
                      id={id}
                      type="color"
                      className="color-inp"
                      value={settings.fontColor}
                      onChange={(e) => patch({ fontColor: e.target.value })}
                      aria-label="Warna huruf khusus"
                    />
                    {INK_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        className="swatch"
                        style={{ background: c.value }}
                        aria-pressed={settings.fontColor === c.value}
                        aria-label={`Warna ${c.label}`}
                        title={c.label}
                        onClick={() => patch({ fontColor: c.value })}
                      />
                    ))}
                  </div>
                )}
              </Field>
            </div>
          </Section>
        </>
      )}

      {tab === 'layout' && (
        <Section step={null} title="Tata letak struk" note="Pilih susunan daftar barang. Perubahan langsung terlihat di pratinjau.">
          <div className="choice-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
            {LAYOUTS.map((l) => (
              <button
                key={l.value}
                type="button"
                className="choice"
                aria-pressed={settings.receiptLayout === l.value}
                onClick={() => patch({ receiptLayout: l.value })}
              >
                <LayoutPreview variant={l.value} />
                <span className="choice-name">{l.label}</span>
                <span className="choice-desc">{l.desc}</span>
              </button>
            ))}
          </div>

          <div style={{ marginTop: '18px' }}>
            <Field label="Garis pemisah" htmlFor="set-rule" hint="Bentuk garis antar bagian struk.">
              {({ id }) => (
                <Select id={id} value={settings.borderStyle} onChange={(v) => patch({ borderStyle: v })}>
                  <option value="dashes">Garis putus-putus</option>
                  <option value="equals">Garis ganda</option>
                  <option value="stars">Garis titik</option>
                  <option value="solid">Garis penuh</option>
                </Select>
              )}
            </Field>
          </div>
        </Section>
      )}

      {tab === 'content' && (
        <>
          <Section step={null} title="Bagian yang tercetak" note="Matikan bagian yang tidak dipakai toko Anda supaya struk lebih ringkas.">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '2px 24px' }}>
              <Check checked={settings.showCashier} onChange={(v) => patch({ showCashier: v })}>Nama kasir</Check>
              <Check checked={settings.showCustomer} onChange={(v) => patch({ showCustomer: v })}>Data pelanggan</Check>
              <Check checked={settings.showOrderType} onChange={(v) => patch({ showOrderType: v })}>Jenis pesanan</Check>
              <Check checked={settings.showTableNumber} onChange={(v) => patch({ showTableNumber: v })}>Nomor meja</Check>
              <Check checked={settings.showDineIn !== false} onChange={(v) => patch({ showDineIn: v })}>Dine In / Take Away</Check>
              <Check checked={settings.showPaymentMethod} onChange={(v) => patch({ showPaymentMethod: v })}>Metode pembayaran</Check>
              <Check checked={settings.showChange} onChange={(v) => patch({ showChange: v })}>Kembalian</Check>
              <Check checked={settings.showTerbilang} onChange={(v) => patch({ showTerbilang: v })}>Kalimat terbilang</Check>
              <Check checked={settings.showItemSku} onChange={(v) => patch({ showItemSku: v })}>Kode SKU barang</Check>
              <Check checked={settings.showItemNote} onChange={(v) => patch({ showItemNote: v })}>Catatan barang</Check>
              <Check checked={settings.showLogo} onChange={(v) => patch({ showLogo: v })}>Logo toko</Check>
            </div>
          </Section>

          <Section step={null} title="Ikon kecil di struk" note="Opsional. Hanya tampil di pratinjau dan gambar PNG, karena printer thermal tidak bisa mencetak ikon.">
            <Check checked={settings.showEmoticon} onChange={(v) => patch({ showEmoticon: v })}>Tampilkan ikon</Check>
            {settings.showEmoticon && (
              <div className="fgrid" style={{ marginTop: '12px' }}>
                <Field label="Posisi ikon" htmlFor="set-emo-pos">
                  {({ id }) => (
                    <Select id={id} value={settings.emoticonPosition} onChange={(v) => patch({ emoticonPosition: v })}>
                      <option value="top">Atas, di bawah nama toko</option>
                      <option value="footer">Bawah, sebelum terima kasih</option>
                    </Select>
                  )}
                </Field>
                <Field label="Warna ikon" htmlFor="set-emo-color">
                  {({ id }) => (
                    <input id={id} type="color" className="color-inp" value={settings.emoticonColor} onChange={(e) => patch({ emoticonColor: e.target.value })} />
                  )}
                </Field>
              </div>
            )}
          </Section>
        </>
      )}

      {tab === 'print' && (
        <>
          <Section step={null} title="Kertas dan printer" note="Pilih ukuran kertas sesuai printer Anda. Pratinjau mengikuti ukuran ini.">
            <div className="fgrid">
              <Field label="Ukuran kertas" htmlFor="set-paper">
                {({ id }) => (
                  <Select
                    id={id}
                    value={settings.paperSize}
                    onChange={(v) => {
                      const size = Number(v)
                      patch({ paperSize: size, charPerLine: size >= 80 ? 48 : 32 })
                    }}
                  >
                    {PAPER_SIZES.map((p) => <option key={p.value} value={p.value}>{p.label} - {p.note}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Margin kertas" htmlFor="set-margin" hint="Jarak tepi kertas pada pratinjau dan gambar PNG.">
                {({ id }) => (
                  <Select id={id} value={settings.printMargin} onChange={(v) => patch({ printMargin: Number(v) })}>
                    {[0, 2, 4, 6, 8, 10].map((m) => <option key={m} value={m}>{m} mm</option>)}
                  </Select>
                )}
              </Field>
            </div>
            <div style={{ marginTop: '14px' }}>
              <Alert tone="info">
                Pilih ukuran yang sama dengan kertas di printer Anda. Kertas 58 mm memuat 32 huruf per baris,
                kertas 80 mm memuat 48 huruf. Bila hasil cetak terpotong di kanan, coba ukuran yang lebih kecil.
              </Alert>
            </div>
          </Section>

          <Section step={null} title="Kode QR" note="Tempelkan QR berisi tautan ulasan, menu digital, atau nomor WhatsApp toko.">
            <Check checked={settings.showQRCode} onChange={(v) => patch({ showQRCode: v })}>Tampilkan kode QR di struk</Check>

            {settings.showQRCode && (
              <div style={{ marginTop: '14px' }}>
                <div className="fgrid">
                  <Field label="Isi kode QR" htmlFor="set-qr-data" className="span-2" hint="Bisa teks biasa, nomor WhatsApp, atau alamat web lengkap.">
                    {({ id }) => (
                      <div className="inp-row">
                        <TextInput
                          id={id}
                          value={settings.qrCodeData}
                          onChange={(v) => patch({ qrCodeData: v })}
                          onClear={() => patch({ qrCodeData: '' })}
                          placeholder={PH.qrData}
                        />
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => patch({ qrCodeData: randomQrCode() })}
                          title="Buat kode QR acak"
                        >
                          <FontAwesomeIcon icon={faDice} aria-hidden="true" /> Buat
                        </button>
                      </div>
                    )}
                  </Field>
                  <Field label="Teks di atas QR" htmlFor="set-qr-text" optional>
                    {({ id }) => (
                      <TextInput
                        id={id}
                        value={settings.qrCodeText}
                        onChange={(v) => patch({ qrCodeText: v })}
                        onClear={() => patch({ qrCodeText: '' })}
                        placeholder={PH.qrText}
                        maxLength={40}
                      />
                    )}
                  </Field>
                  <Field label="Teks di bawah QR" htmlFor="set-qr-bottom-text" optional className="span-2" hint="Bebas isi keterangan atau nomor tiket di bawah QR.">
                    {({ id }) => (
                      <TextInput
                        id={id}
                        multiline
                        rows={2}
                        value={settings.qrCodeBottomText || ''}
                        onChange={(v) => patch({ qrCodeBottomText: v })}
                        placeholder="Contoh: No. Tiket / Berlaku hari ini"
                        maxLength={120}
                      />
                    )}
                  </Field>
                  <Field label="Ukuran QR" htmlFor="set-qr-size">
                    {({ id }) => (
                      <Select id={id} value={settings.qrCodeSize} onChange={(v) => patch({ qrCodeSize: Number(v) })}>
                        <option value={100}>Kecil</option>
                        <option value={132}>Sedang</option>
                        <option value={168}>Besar</option>
                      </Select>
                    )}
                  </Field>
                  <Field label="Tingkat koreksi" htmlFor="set-qr-level" hint="Lebih tinggi berarti QR tetap terbaca walau sedikit kotor.">
                    {({ id }) => (
                      <Select id={id} value={settings.qrCodeLevel} onChange={(v) => patch({ qrCodeLevel: v })}>
                        <option value="L">Rendah (7%)</option>
                        <option value="M">Sedang (15%)</option>
                        <option value="Q">Tinggi (25%)</option>
                        <option value="H">Sangat tinggi (30%)</option>
                      </Select>
                    )}
                  </Field>
                  <Field label="Warna QR" htmlFor="set-qr-color">
                    {({ id }) => (
                      <div className="swatches">
                        <input id={id} type="color" className="color-inp" value={settings.qrCodeFgColor} onChange={(e) => patch({ qrCodeFgColor: e.target.value })} aria-label="Warna kode QR" />
                        <span className="field-hint">Warna gelap QR</span>
                      </div>
                    )}
                  </Field>
                </div>
                <div style={{ marginTop: '12px' }}>
                  <Check checked={settings.qrCodeBorder} onChange={(v) => patch({ qrCodeBorder: v })}>Beri bingkai di sekitar QR</Check>
                </div>
              </div>
            )}
          </Section>

          <Section step={null} title="Barcode nomor struk" note="Berguna bila kasir perlu memindai ulang struk.">
            <Check checked={settings.showBarcode} onChange={(v) => patch({ showBarcode: v })}>Tampilkan barcode</Check>
            {settings.showBarcode && (
              <div className="fgrid" style={{ marginTop: '12px' }}>
                <Field label="Isi barcode" htmlFor="set-barcode" className="span-2" hint="Kosongkan untuk memakai nomor struk.">
                  {({ id }) => (
                    <div className="inp-row">
                      <TextInput
                        id={id}
                        value={settings.barcodeText}
                        onChange={(v) => patch({ barcodeText: v })}
                        onClear={() => patch({ barcodeText: '' })}
                        placeholder={PH.barcode}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => patch({ barcodeText: randomReceiptCode() })}
                        title="Buat kode acak"
                      >
                        <FontAwesomeIcon icon={faDice} aria-hidden="true" /> Acak
                      </button>
                    </div>
                  )}
                </Field>
                <Field label="Teks di atas barcode" htmlFor="set-barcode-top" optional>
                  {({ id }) => (
                    <TextInput
                      id={id}
                      value={settings.barcodeTopText || ''}
                      onChange={(v) => patch({ barcodeTopText: v })}
                      onClear={() => patch({ barcodeTopText: '' })}
                      placeholder="Contoh: Kode Transaksi"
                      maxLength={40}
                    />
                  )}
                </Field>
                <Field label="Teks di bawah barcode" htmlFor="set-barcode-bottom" optional hint="Bebas isi keterangan tambahan di bawah barcode.">
                  {({ id }) => (
                    <TextInput
                      id={id}
                      multiline
                      rows={2}
                      value={settings.barcodeBottomText || ''}
                      onChange={(v) => patch({ barcodeBottomText: v })}
                      placeholder="Contoh: Simpan struk ini sebagai bukti"
                      maxLength={120}
                    />
                  )}
                </Field>
              </div>
            )}
          </Section>
        </>
      )}

      {tab === 'labels' && (
        <>
          <Section
            step={null}
            title="Label struk"
            note="Ubah bahasa atau kata-kata yang tercetak di struk. Kosongkan untuk kembali ke bawaan."
          >
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => patch({ labels: { ...ENGLISH_LABELS } })}
              >
                <FontAwesomeIcon icon={faLanguage} aria-hidden="true" /> Paket bahasa Inggris
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => patch({ labels: {} })}
              >
                <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" /> Kembalikan ke Indonesia
              </button>
            </div>

            {LABEL_GROUPS.map((g) => (
              <div key={g.id} style={{ marginBottom: '18px' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 8px', color: 'var(--ink)' }}>{g.title}</h3>
                <div className="fgrid" style={{ gap: '10px' }}>
                  {g.keys.map(([key, desc]) => {
                    const current = labelOf(settings.labels, key)
                    const isCustom = current !== DEFAULT_LABELS[key]
                    return (
                      <Field
                        key={key}
                        label={desc}
                        htmlFor={`lbl-${key}`}
                        className="span-2"
                      >
                        {({ id }) => (
                          <div className="inp-row">
                            <TextInput
                              id={id}
                              value={isCustom ? current : ''}
                              onChange={(v) => patch({ labels: { ...(settings.labels || {}), [key]: v } })}
                              onClear={() => {
                                const next = { ...(settings.labels || {}) }
                                delete next[key]
                                patch({ labels: next })
                              }}
                              placeholder={DEFAULT_LABELS[key]}
                              maxLength={28}
                            />
                            {isCustom && (
                              <span className="badge badge-accent" style={{ flexShrink: 0 }}>Diubah</span>
                            )}
                          </div>
                        )}
                      </Field>
                    )
                  })}
                </div>
              </div>
            ))}
          </Section>
        </>
      )}

      {tab === 'data' && (
        <>
          <Section step={null} title="Simpan profil toko" note="Simpan nama, alamat, dan pengaturan sekali, lalu pakai lagi untuk setiap transaksi baru.">
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={onSaveProfile}>
                <FontAwesomeIcon icon={faDownload} aria-hidden="true" /> Simpan sebagai profil toko
              </button>
              <button type="button" className="btn btn-secondary" onClick={onExportJson}>
                <FontAwesomeIcon icon={faFileExport} aria-hidden="true" /> Ekspor data JSON
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => importRef.current?.click()}>
                <FontAwesomeIcon icon={faFileImport} aria-hidden="true" /> Impor data JSON
              </button>
              <input ref={importRef} type="file" accept="application/json,.json" onChange={handleImport} hidden />
            </div>
          </Section>

          <Section
            step={null}
            title="Riwayat struk"
            meta={<span className="badge">{history.length} struk</span>}
            note="Struk tersimpan di perangkat ini saja. Maksimal 100 struk terakhir."
          >
            {history.length === 0 ? (
              <EmptyState title="Belum ada struk tersimpan">
                Tekan "Simpan struk" di halaman isian setelah selesai satu transaksi. Struk akan muncul di sini untuk dicari dan dicetak ulang.
              </EmptyState>
            ) : (
              <>
                <div className="hist-tools">
                  <div className="inp-wrap">
                    <input
                      className="inp"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Cari nomor struk, toko, atau pelanggan"
                      aria-label="Cari riwayat struk"
                    />
                    <span className="inp-clear" aria-hidden="true" style={{ pointerEvents: 'none' }}>
                      <FontAwesomeIcon icon={faMagnifyingGlass} />
                    </span>
                  </div>
                  <select className="sel" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} aria-label="Saring berdasarkan tanggal">
                    <option value="all">Semua tanggal</option>
                    <option value="today">Hari ini</option>
                  </select>
                </div>

                {filteredHistory.length === 0 ? (
                  <EmptyState title="Tidak ada struk yang cocok">
                    Coba kata kunci lain atau ubah saringan tanggal.
                  </EmptyState>
                ) : (
                  <div className="hist-list">
                    {filteredHistory.map((h) => (
                      <div className="hist-row" key={h.id}>
                        <div className="hist-main">
                          <div className="hist-num">{h.receiptNumber || 'Tanpa nomor'}</div>
                          <div className="hist-meta">
                            <span>{formatHistoryDate(h.savedAt)}</span>
                            {h.customer && <span>{h.customer}</span>}
                            {h.paymentMethod && <span>{h.paymentMethod}</span>}
                          </div>
                        </div>
                        <span className="hist-amt">{rupiah(h.total)}</span>
                        <div className="hist-acts">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onLoadHistory(h)}>Buka</button>
                          <button type="button" className="row-del" onClick={() => onDeleteHistory(h.id)} aria-label={`Hapus struk ${h.receiptNumber || ''}`}>
                            <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ marginTop: '14px' }}>
                  <button type="button" className="btn btn-danger btn-sm" onClick={onClearHistory}>
                    Hapus semua riwayat
                  </button>
                </div>
              </>
            )}
          </Section>

          <Section step={null} title="Mulai ulang" note="Kembalikan aplikasi ke kondisi awal. Data di perangkat ini akan hilang.">
            <button type="button" className="btn btn-danger" onClick={onResetAll}>
              <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" /> Hapus semua data dan mulai baru
            </button>
          </Section>
        </>
      )}

      <p className="field-hint" style={{ marginTop: '18px' }}>
        Semua data disimpan di perangkat ini, tidak dikirim ke server mana pun. Gunakan Ekspor JSON untuk mencadangkan sebelum mengganti perangkat.
        {' '}Pengaturan huruf memakai ukuran {groupDigits(settings.fontSize)} px.
      </p>
    </>
  )
}
