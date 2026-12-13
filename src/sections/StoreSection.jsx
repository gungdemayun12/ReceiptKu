import { useRef } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faImage, faTrashCan, faUpload } from '@fortawesome/free-solid-svg-icons'
import { Field, TextInput, Select, Section, Alert } from '../components/ui.jsx'
import { PH } from '../lib/placeholders.js'

export default function StoreSection({ header, setHeader, settings, setSettings, logoImage, setLogoImage, errors, notify }) {
  const fileRef = useRef(null)
  const set = (patch) => setHeader({ ...header, ...patch })

  const onPickLogo = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('File logo harus berupa gambar (PNG atau JPG)', 'error')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Ukuran logo maksimal 2 MB', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      setLogoImage(String(ev.target?.result || ''))
      notify('Logo tersimpan di perangkat ini')
    }
    reader.onerror = () => notify('Logo gagal dibaca, coba file lain', 'error')
    reader.readAsDataURL(file)
  }

  return (
    <Section
      step="1"
      id="sec-store"
      title="Profil toko"
      note="Bagian ini tercetak di paling atas struk. Cukup diisi sekali, tersimpan otomatis untuk transaksi berikutnya."
    >
      <div className="fgrid">
        <Field
          label="Nama toko"
          htmlFor="store-name"
          required
          className="span-2"
          error={errors.storeName}
          hint="Pilih ukuran nama toko di samping kanan: Normal, Sedang (tinggi 2x), atau Besar (2x2)."
        >
          {({ id, invalid }) => (
            <div className="inp-row">
              <TextInput
                id={id}
                invalid={invalid}
                value={header.storeName}
                onChange={(v) => set({ storeName: v })}
                placeholder={PH.storeName}
                maxLength={60}
                autoComplete="organization"
              />
              <Select
                value={settings.storeNameSize || 'normal'}
                onChange={(v) => setSettings({ ...settings, storeNameSize: v })}
                aria-label="Ukuran nama toko"
                style={{ width: '108px' }}
              >
                <option value="normal">Normal</option>
                <option value="medium">Sedang</option>
                <option value="large">Besar</option>
              </Select>
            </div>
          )}
        </Field>

        <Field
          label="Teks di bawah nama toko"
          htmlFor="store-subheading"
          optional
          className="span-2"
          hint="Bebas isi apa saja (misal: slogan, cabang, atau keterangan). Tercetak di bawah nama toko tanpa label."
        >
          {({ id }) => (
            <TextInput
              id={id}
              multiline
              rows={2}
              value={header.storeSubheading || ''}
              onChange={(v) => set({ storeSubheading: v })}
              placeholder="Contoh: Cabang Kuta / Spesialis Masakan Bali"
              maxLength={160}
            />
          )}
        </Field>

        <Field
          label="Alamat toko"
          htmlFor="store-address"
          optional
          className="span-2"
          hint="Tulis satu baris per baris. Baris kedua tercetak di bawah baris pertama."
        >
          {({ id }) => (
            <TextInput
              id={id}
              multiline
              rows={2}
              value={header.storeAddress}
              onChange={(v) => set({ storeAddress: v })}
              placeholder={PH.storeAddress}
              maxLength={200}
            />
          )}
        </Field>

        <Field label="Nomor telepon" htmlFor="store-phone" optional error={errors.storePhone}>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.storePhone}
              onChange={(v) => set({ storePhone: v })}
              onClear={() => set({ storePhone: '' })}
              placeholder={PH.storePhone}
              inputMode="tel"
              autoComplete="tel"
            />
          )}
        </Field>

        <Field label="Nomor telepon kedua" htmlFor="store-phone2" optional error={errors.storePhone2}>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.storePhone2}
              onChange={(v) => set({ storePhone2: v })}
              onClear={() => set({ storePhone2: '' })}
              placeholder={PH.storePhone2}
              inputMode="tel"
            />
          )}
        </Field>

        <Field label="Email toko" htmlFor="store-email" optional error={errors.storeEmail}>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.storeEmail}
              onChange={(v) => set({ storeEmail: v })}
              onClear={() => set({ storeEmail: '' })}
              placeholder={PH.storeEmail}
              type="email"
              inputMode="email"
            />
          )}
        </Field>

        <Field label="Situs web" htmlFor="store-web" optional error={errors.storeWebsite}>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.storeWebsite}
              onChange={(v) => set({ storeWebsite: v })}
              onClear={() => set({ storeWebsite: '' })}
              placeholder={PH.storeWebsite}
              inputMode="url"
            />
          )}
        </Field>

        <Field label="NPWP" htmlFor="store-npwp" optional error={errors.storeNpwp} hint="15 digit, tampil kecil di bawah alamat.">
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.storeNpwp}
              onChange={(v) => set({ storeNpwp: v })}
              onClear={() => set({ storeNpwp: '' })}
              placeholder={PH.storeNpwp}
              inputMode="numeric"
            />
          )}
        </Field>

        <Field
          label="Baris tambahan di bawah alamat"
          htmlFor="store-extra"
          optional
          hint="Contoh: cabang, jam buka. Satu baris per baris."
        >
          {({ id }) => (
            <TextInput
              id={id}
              value={header.headerExtra}
              onChange={(v) => set({ headerExtra: v })}
              onClear={() => set({ headerExtra: '' })}
              placeholder={PH.headerExtra}
            />
          )}
        </Field>
      </div>

      <hr style={{ border: 0, borderTop: '1px solid var(--rule)', margin: '18px 0' }} />

      <div className="field" style={{ marginBottom: '10px' }}>
        <span className="field-label">
          <FontAwesomeIcon icon={faImage} aria-hidden="true" style={{ color: 'var(--ink-3)' }} />
          Logo toko
          <span className="opt">(opsional)</span>
        </span>
      </div>

      <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div
          style={{
            width: '84px',
            height: '84px',
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            border: '1px dashed var(--rule-strong)',
            borderRadius: 'var(--r-sm)',
            background: 'var(--surface-2)',
            overflow: 'hidden',
          }}
        >
          {logoImage ? (
            <img src={logoImage} alt="Logo toko yang diunggah" width={80} height={80} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          ) : (
            <FontAwesomeIcon icon={faImage} aria-hidden="true" style={{ fontSize: '22px', color: 'var(--ink-3)' }} />
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onPickLogo} hidden aria-label="Unggah logo toko" />
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <FontAwesomeIcon icon={faUpload} aria-hidden="true" /> {logoImage ? 'Ganti logo' : 'Unggah logo'}
          </button>
          {logoImage && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setLogoImage('')
                notify('Logo dihapus', 'info')
              }}
            >
              <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" /> Hapus
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end', marginLeft: 'auto' }}>
          <div className="field" style={{ minWidth: '120px' }}>
            <label className="field-label" htmlFor="logo-shape">Bentuk</label>
            <Select id="logo-shape" value={settings.logoShape} onChange={(v) => setSettings({ ...settings, logoShape: v })}>
              <option value="square">Kotak</option>
              <option value="rounded">Sudut membulat</option>
              <option value="circle">Lingkaran</option>
              <option value="capsule">Kapsul</option>
            </Select>
          </div>
          <div className="field" style={{ minWidth: '90px' }}>
            <label className="field-label" htmlFor="logo-size">Ukuran</label>
            <Select id="logo-size" value={settings.logoSize} onChange={(v) => setSettings({ ...settings, logoSize: Number(v) })}>
              <option value={64}>Kecil</option>
              <option value={96}>Sedang</option>
              <option value={128}>Besar</option>
            </Select>
          </div>
        </div>
      </div>

      {!logoImage && (
        <div style={{ marginTop: '12px' }}>
          <Field label="Atau tulis nama toko sebagai logo" htmlFor="logo-text" optional hint="Dipakai bila tidak ada file logo. Tercetak besar di atas nama toko.">
            {({ id }) => (
              <TextInput
                id={id}
                value={settings.logoText}
                onChange={(v) => setSettings({ ...settings, logoText: v })}
                onClear={() => setSettings({ ...settings, logoText: '' })}
                placeholder={PH.receiptPrefix}
                maxLength={20}
              />
            )}
          </Field>
        </div>
      )}

      <div style={{ marginTop: '12px' }}>
        <Alert tone="info">
          Logo disimpan di perangkat ini saja dan ikut tercetak. Format PNG atau JPG, maksimal 2 MB.
        </Alert>
      </div>
    </Section>
  )
}
