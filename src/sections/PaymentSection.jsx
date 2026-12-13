import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faWallet, faCircleInfo } from '@fortawesome/free-solid-svg-icons'
import { Field, MoneyInput, Select, Section, Check, Alert } from '../components/ui.jsx'
import { rupiah, terbilang } from '../lib/format.js'
import { PH } from '../lib/placeholders.js'
import { labelProps } from '../lib/labels.js'

const roundSteps = [
  { value: 100, label: 'Rp100' },
  { value: 500, label: 'Rp500' },
  { value: 1000, label: 'Rp1.000' },
]

export default function PaymentSection({ bill, setBill, settings, setSettings, totals, labels, onLabelChange }) {
  const set = (patch) => setBill({ ...bill, ...patch })
  const L = (key) => labelProps(key, labels, onLabelChange)

  // Cash shortcuts scale with the total so they are actually useful
  const suggestions = (() => {
    const t = totals.total
    if (t <= 0) return [50000, 100000, 200000]
    const set1 = new Set([Math.ceil(t / 1000) * 1000, Math.ceil(t / 5000) * 5000])
    ;[10000, 20000, 50000, 100000].forEach((step) => set1.add(Math.ceil(t / step) * step))
    return [...set1].filter((v) => v >= t).sort((a, b) => a - b).slice(0, 4)
  })()

  return (
    <Section
      step="4"
      id="sec-payment"
      title="Potongan, pajak, dan pembayaran"
      note="Atur diskon, pajak, dan biaya layanan di sini. Angka total di bawah diperbarui langsung saat Anda mengetik."
    >
      <div className="fgrid">
        <Field
          {...L('discount')}
          label="Diskon transaksi"
          htmlFor="bill-discount"
          optional
          hint="Potongan untuk seluruh nota, bukan per barang."
        >
          {({ id }) => (
            <div className="inp-row">
              <MoneyInput id={id} value={bill.discount} onChange={(v) => set({ discount: v })} />
              <Select
                value={bill.discountType}
                onChange={(v) => set({ discountType: v })}
                aria-label="Jenis diskon" className="sel sel-type"
              >
                <option value="nominal">Rp</option>
                <option value="percent">%</option>
              </Select>
            </div>
          )}
        </Field>

        <Field
          {...L('tax')}
          label="Pajak"
          htmlFor="bill-tax"
          optional
          hint={bill.taxType === 'percent' ? 'Dihitung dari harga setelah diskon.' : 'Nominal tetap.'}
        >
          {({ id }) => (
            <div className="inp-row">
              <MoneyInput
                id={id}
                value={bill.tax}
                onChange={(v) => set({ tax: v })}
                prefix={bill.taxType === 'percent' ? null : 'Rp'}
                suffix={bill.taxType === 'percent' ? '%' : undefined}
                max={bill.taxType === 'percent' ? 100 : 999999999}
              />
              <Select
                value={bill.taxType}
                onChange={(v) => set({ taxType: v })}
                aria-label="Jenis pajak" className="sel sel-type"
              >
                <option value="percent">%</option>
                <option value="nominal">Rp</option>
              </Select>
            </div>
          )}
        </Field>

        <Field label="Nama pajak" htmlFor="bill-tax-label" optional hint="Tercetak di struk, contoh: PPN atau PB1.">
          {({ id }) => (
            <input
              id={id}
              className="inp"
              value={bill.taxLabel}
              onChange={(e) => set({ taxLabel: e.target.value })}
              placeholder={PH.taxLabel}
              maxLength={16}
            />
          )}
        </Field>

        <Field
          {...L('service')}
          label="Biaya layanan"
          htmlFor="bill-service"
          optional
          hint="Untuk restoran atau jasa, misalnya 5 persen."
        >
          {({ id }) => (
            <div className="inp-row">
              <MoneyInput
                id={id}
                value={bill.serviceCharge}
                onChange={(v) => set({ serviceCharge: v })}
                prefix={bill.serviceChargeType === 'percent' ? null : 'Rp'}
                suffix={bill.serviceChargeType === 'percent' ? '%' : undefined}
                max={bill.serviceChargeType === 'percent' ? 100 : 999999999}
              />
              <Select
                value={bill.serviceChargeType}
                onChange={(v) => set({ serviceChargeType: v })}
                aria-label="Jenis biaya layanan" className="sel sel-type"
              >
                <option value="percent">%</option>
                <option value="nominal">Rp</option>
              </Select>
            </div>
          )}
        </Field>
      </div>

      <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <Check
          checked={bill.roundingEnabled}
          onChange={(v) => set({ roundingEnabled: v })}
          sub="Membulatkan total ke nominal terdekat agar mudah dibayar tunai."
        >
          Bulatkan total pembayaran
        </Check>
        {bill.roundingEnabled && (
          <div className="field" style={{ maxWidth: '220px', marginLeft: '32px' }}>
            <label className="field-label" htmlFor="bill-round-step">Pembulatan ke</label>
            <Select id="bill-round-step" value={bill.roundingStep} onChange={(v) => set({ roundingStep: Number(v) })}>
              {roundSteps.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </div>
        )}
      </div>

      <hr style={{ border: 0, borderTop: '1px solid var(--rule)', margin: '18px 0' }} />

      <div className="totals" aria-live="polite">
        <div className="trow">
          <span>Subtotal</span>
          <span>{rupiah(totals.subtotal)}</span>
        </div>
        {totals.itemDiscountTotal > 0 && (
          <div className="trow">
            <span>Potongan barang <span className="muted">(sudah masuk harga baris)</span></span>
            <span>-{rupiah(totals.itemDiscountTotal)}</span>
          </div>
        )}
        {totals.discountAmount > 0 && (
          <div className="trow">
            <span>Diskon</span>
            <span>-{rupiah(totals.discountAmount)}</span>
          </div>
        )}
        {totals.serviceAmount > 0 && (
          <div className="trow">
            <span>{bill.serviceLabel || 'Biaya layanan'}</span>
            <span>+{rupiah(totals.serviceAmount)}</span>
          </div>
        )}
        {totals.taxAmount > 0 && (
          <div className="trow">
            <span>{bill.taxLabel || 'Pajak'}</span>
            <span>+{rupiah(totals.taxAmount)}</span>
          </div>
        )}
        {totals.rounding !== 0 && (
          <div className="trow">
            <span>Pembulatan</span>
            <span>{totals.rounding > 0 ? '+' : '-'}{rupiah(Math.abs(totals.rounding))}</span>
          </div>
        )}
        <div className="trow is-total">
          <span>Total</span>
          <span>{rupiah(totals.total)}</span>
        </div>
      </div>

      <div className="fgrid" style={{ marginTop: '16px' }}>
        <Field {...L('payment')} label="Metode pembayaran" htmlFor="bill-method">
          {({ id }) => (
            <Select id={id} value={bill.paymentMethod} onChange={(v) => set({ paymentMethod: v })}>
              {['Tunai', 'QRIS', 'Kartu Debit', 'Kartu Kredit', 'Transfer Bank', 'E-Wallet', 'Bayar di Tempat'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          )}
        </Field>

        <Field {...L('change')} label="Uang diterima" htmlFor="bill-paid" hint="Isi nominal yang diserahkan pelanggan untuk menghitung kembalian.">
          {({ id }) => (
            <MoneyInput id={id} value={bill.payment} onChange={(v) => set({ payment: v })} />
          )}
        </Field>
      </div>

      <div className="quick-pay" style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => set({ payment: totals.total })}>
          <FontAwesomeIcon icon={faWallet} aria-hidden="true" /> Uang pas
        </button>
        {suggestions.map((amount) => (
          <button key={amount} type="button" className="btn btn-secondary btn-sm" onClick={() => set({ payment: amount })}>
            {rupiah(amount)}
          </button>
        ))}
      </div>

      {totals.paid > 0 && (
        <div className="totals" style={{ marginTop: '14px' }}>
          <div className="trow">
            <span>Dibayar</span>
            <span>{rupiah(totals.paid)}</span>
          </div>
          <div className={`trow ${totals.change < 0 ? 'is-due' : 'is-ok'}`}>
            <span>{totals.change < 0 ? 'Kurang bayar' : 'Kembalian'}</span>
            <span>{rupiah(Math.abs(totals.change))}</span>
          </div>
        </div>
      )}

      {totals.paid > 0 && totals.change < 0 && (
        <div style={{ marginTop: '12px' }}>
          <Alert tone="warn">
            Uang yang diterima kurang <strong>{rupiah(Math.abs(totals.change))}</strong> dari total. Struk akan tertulis "Kurang" sebesar itu.
          </Alert>
        </div>
      )}

      {totals.total > 0 && (
        <p className="field-hint" style={{ marginTop: '12px', display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
          <FontAwesomeIcon icon={faCircleInfo} aria-hidden="true" style={{ marginTop: '3px', flexShrink: 0 }} />
          <span>
            <strong style={{ color: 'var(--ink)' }}>{terbilang(totals.total)} rupiah.</strong>{' '}
            Aktifkan "Terbilang" di Pengaturan bila ingin kalimat ini tercetak di struk.
          </span>
        </p>
      )}

      <div style={{ marginTop: '10px' }}>
        <Check checked={settings.showTerbilang} onChange={(v) => setSettings({ ...settings, showTerbilang: v })}>
          Cetak kalimat terbilang di struk
        </Check>
      </div>
    </Section>
  )
}
