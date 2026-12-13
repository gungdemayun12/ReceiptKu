import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faShuffle, faClock, faReceipt, faDice, faUtensils } from '@fortawesome/free-solid-svg-icons'
import { Field, TextInput, Select, Section } from '../components/ui.jsx'
import { ORDER_TYPES, DINE_IN_TYPES, toDateTimeInput, generateReceiptNumber, randomReceiptCode } from '../lib/format.js'
import { PH } from '../lib/placeholders.js'
import { labelProps } from '../lib/labels.js'

export default function TransactionSection({ header, setHeader, errors, notify, labels, onLabelChange }) {
  const set = (patch) => setHeader({ ...header, ...patch })
  const L = (key) => labelProps(key, labels, onLabelChange)

  const makeNumber = () => {
    const num = generateReceiptNumber(header.receiptPrefix || 'INV', header.date ? new Date(header.date) : new Date())
    set({ receiptNumber: num })
    notify(`Nomor struk dibuat: ${num}`, 'info')
  }


  const makeRandomNumber = () => {
    const code = randomReceiptCode()
    set({ receiptNumber: code })
    notify(`Nomor acak dibuat: ${code}`, 'info')
  }

  return (
    <Section
      step="2"
      id="sec-transaction"
      title="Data transaksi"
      note="Data di bagian ini tercetak di bawah nama toko: nomor struk, tanggal, kasir, dan pelanggan."
    >
      <div className="fgrid">
        <Field
          {...L('receiptNumber')}
          label="Nomor struk"
          htmlFor="trx-number"
          optional
          className="span-2"
          hint="Kosongkan bila tidak perlu nomor. Buat memberi nomor dari awalan, Acak memberi kode acak."
        >
          {({ id }) => (
            <div className="inp-row">
              <TextInput
                id={id}
                value={header.receiptNumber}
                onChange={(v) => set({ receiptNumber: v })}
                onClear={() => set({ receiptNumber: '' })}
                placeholder={PH.receiptNumber}
                maxLength={50}
              />
              <button type="button" className="btn btn-secondary" onClick={makeNumber} title="Buat nomor dari awalan dan tanggal">
                <FontAwesomeIcon icon={faShuffle} aria-hidden="true" /> Buat
              </button>
              <button type="button" className="btn btn-secondary" onClick={makeRandomNumber} title="Buat nomor acak">
                <FontAwesomeIcon icon={faDice} aria-hidden="true" /> Acak
              </button>
            </div>
          )}
        </Field>

        <Field label="Awalan nomor" htmlFor="trx-prefix" optional hint="Dipakai tombol Buat, contoh: INV atau TBJ.">
          {({ id }) => (
            <TextInput
              id={id}
              value={header.receiptPrefix}
              onChange={(v) => set({ receiptPrefix: v.toUpperCase().slice(0, 8) })}
              placeholder={PH.receiptPrefix}
              maxLength={8}
            />
          )}
        </Field>

        <Field {...L('date')} label="Tanggal dan waktu" htmlFor="trx-date" required error={errors.date}>
          {({ id, invalid }) => (
            <div className="inp-row">
              <TextInput
                id={id}
                invalid={invalid}
                type="datetime-local"
                value={typeof header.date === 'string' && header.date.includes('T') ? header.date : ''}
                onChange={(v) => set({ date: v })}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => set({ date: toDateTimeInput() })}
                title="Isi dengan tanggal dan jam sekarang"
              >
                <FontAwesomeIcon icon={faClock} aria-hidden="true" /> Sekarang
              </button>
            </div>
          )}
        </Field>

        <Field {...L('cashier')} label="Nama kasir" htmlFor="trx-cashier" optional>
          {({ id }) => (
            <TextInput
              id={id}
              value={header.cashier}
              onChange={(v) => set({ cashier: v })}
              onClear={() => set({ cashier: '' })}
              placeholder={PH.cashier}
              maxLength={40}
            />
          )}
        </Field>

        <Field {...L('orderType')} label="Jenis pesanan" htmlFor="trx-order-type" optional>
          {({ id }) => (
            <Select id={id} value={header.orderType} onChange={(v) => set({ orderType: v })}>
              <option value="">Tidak ditulis</option>
              {ORDER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          )}
        </Field>

        <Field {...L('tableNumber')} label="Nomor meja" htmlFor="trx-table" optional error={errors.tableNumber}>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.tableNumber}
              onChange={(v) => set({ tableNumber: v.replace(/[^\d]/g, '').slice(0, 2) })}
              onClear={() => set({ tableNumber: '' })}
              placeholder={PH.tableNumber}
              inputMode="numeric"
            />
          )}
        </Field>

        <Field {...L('dineIn')} label="Dine In / Take Away" htmlFor="trx-dine-in" optional>
          {({ id }) => (
            <Select id={id} value={header.dineInType || ''} onChange={(v) => set({ dineInType: v })}>
              <option value="">Tidak ditulis</option>
              {DINE_IN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          )}
        </Field>

        <Field label="Judul struk" htmlFor="trx-title" optional className="span-2" hint="Tercetak tebal di tengah, misalnya STRUK PEMBELIAN atau NOTA LAUNDRY.">
          {({ id }) => (
            <TextInput
              id={id}
              value={header.receiptTitle}
              onChange={(v) => set({ receiptTitle: v })}
              onClear={() => set({ receiptTitle: '' })}
              placeholder={PH.receiptTitle}
              maxLength={40}
            />
          )}
        </Field>
      </div>

      <hr style={{ border: 0, borderTop: '1px solid var(--rule)', margin: '18px 0' }} />

      <h3 style={{ fontSize: '14px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '7px' }}>
        <FontAwesomeIcon icon={faReceipt} aria-hidden="true" style={{ color: 'var(--ink-3)' }} />
        Pelanggan
        <span className="opt" style={{ fontWeight: 500, fontSize: '12px', color: 'var(--ink-3)' }}>(opsional)</span>
      </h3>
      <p className="field-hint" style={{ marginBottom: '14px' }}>
        Kosongkan untuk penjualan tunai tanpa nama. Isi bila pelanggan ingin struk atas namanya.
      </p>

      <div className="fgrid">
        <Field {...L('customer')} label="Nama pelanggan" htmlFor="cust-name">
          {({ id }) => (
            <TextInput
              id={id}
              value={header.customer}
              onChange={(v) => set({ customer: v })}
              onClear={() => set({ customer: '' })}
              placeholder={PH.customer}
              maxLength={50}
              autoComplete="name"
            />
          )}
        </Field>

        <Field {...L('customerPhone')} label="Nomor HP pelanggan" htmlFor="cust-phone" error={errors.customerPhone}>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={header.customerPhone}
              onChange={(v) => set({ customerPhone: v })}
              onClear={() => set({ customerPhone: '' })}
              placeholder={PH.customerPhone}
              inputMode="tel"
            />
          )}
        </Field>

        <Field label="Alamat pelanggan" htmlFor="cust-address" className="span-2">
          {({ id }) => (
            <TextInput
              id={id}
              value={header.customerAddress}
              onChange={(v) => set({ customerAddress: v })}
              onClear={() => set({ customerAddress: '' })}
              placeholder={PH.customerAddress}
              maxLength={200}
            />
          )}
        </Field>
      </div>
    </Section>
  )
}
