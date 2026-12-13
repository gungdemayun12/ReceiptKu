import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faTicket,
  faCommentDots,
  faWifi,
  faPlus,
  faTrashCan,
  faArrowUp,
  faArrowDown,
  faAlignLeft,
  faAlignCenter,
  faAlignRight,
  faBold,
  faGripLines,
} from '@fortawesome/free-solid-svg-icons'
import { Field, TextInput, Section, Check } from '../components/ui.jsx'
import { createCustomLine } from '../lib/storage.js'
import { PH, clinePlaceholder } from '../lib/placeholders.js'
import { labelProps } from '../lib/labels.js'

/** One editable footer line: text, alignment, weight, and reorder controls. */
function CustomLineRow({ line, index, total, onChange, onRemove, onMove }) {
  const set = (patch) => onChange({ ...line, ...patch })

  return (
    <div className="cline">
      <div className="cline-top">
        <span className="cline-num" aria-hidden="true">
          <FontAwesomeIcon icon={faGripLines} />
        </span>

        <div className="cline-input">
          <label className="sr-only" htmlFor={`cline-${line.id}`}>
            Teks baris tambahan {index + 1}
          </label>
          <input
            id={`cline-${line.id}`}
            className="inp"
            value={line.text}
            onChange={(e) => set({ text: e.target.value })}
            placeholder={clinePlaceholder(index)}
            maxLength={120}
          />
        </div>

        <div className="cline-tools">
          <div className="seg" role="group" aria-label={`Perataan baris ${index + 1}`}>
            {[
              { v: 'left', icon: faAlignLeft, label: 'Rata kiri' },
              { v: 'center', icon: faAlignCenter, label: 'Rata tengah' },
              { v: 'right', icon: faAlignRight, label: 'Rata kanan' },
            ].map((o) => (
              <button
                key={o.v}
                type="button"
                className="seg-btn"
                aria-pressed={(line.align || 'center') === o.v}
                aria-label={`${o.label} baris ${index + 1}`}
                title={o.label}
                onClick={() => set({ align: o.v })}
              >
                <FontAwesomeIcon icon={o.icon} aria-hidden="true" />
              </button>
            ))}
          </div>

          <button
            type="button"
            className="seg-btn seg-single"
            aria-pressed={Boolean(line.bold)}
            aria-label={`Tebalkan baris ${index + 1}`}
            title="Tebal"
            onClick={() => set({ bold: !line.bold })}
          >
            <FontAwesomeIcon icon={faBold} aria-hidden="true" />
          </button>

          <div className="cline-move">
            <button
              type="button"
              className="seg-btn"
              onClick={() => onMove(index, -1)}
              disabled={index === 0}
              aria-label={`Naikkan baris ${index + 1}`}
              title="Naikkan"
            >
              <FontAwesomeIcon icon={faArrowUp} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="seg-btn"
              onClick={() => onMove(index, 1)}
              disabled={index === total - 1}
              aria-label={`Turunkan baris ${index + 1}`}
              title="Turunkan"
            >
              <FontAwesomeIcon icon={faArrowDown} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="row-del"
            onClick={() => onRemove(line.id)}
            aria-label={`Hapus baris tambahan ${index + 1}`}
            title="Hapus baris"
          >
            <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function FooterSection({ header, setHeader, settings, setSettings, labels, onLabelChange }) {
  const set = (patch) => setHeader({ ...header, ...patch })
  const L = (key) => labelProps(key, labels, onLabelChange)

  const lines = Array.isArray(header.customLines) ? header.customLines : []

  const addLine = () => set({ customLines: [...lines, createCustomLine()] })
  const updateLine = (next) => set({ customLines: lines.map((l) => (l.id === next.id ? next : l)) })
  const removeLine = (id) => set({ customLines: lines.filter((l) => l.id !== id) })
  const moveLine = (index, dir) => {
    const target = index + dir
    if (target < 0 || target >= lines.length) return
    const next = [...lines]
    ;[next[index], next[target]] = [next[target], next[index]]
    set({ customLines: next })
  }

  return (
    <Section
      step="5"
      id="sec-footer"
      title="Penutup struk"
      note="Bagian paling bawah struk. Semua opsional, kosongkan bila tidak diperlukan."
    >
      <div className="fgrid">
        <Field {...L('ticketHeading')} label="Nomor antrean" htmlFor="foot-ticket" optional hint="Tercetak besar di bawah QR, berguna untuk kedai dan layanan cepat.">
          {({ id }) => (
            <div className="inp-row">
              <TextInput
                id={id}
                value={header.ticketNumber}
                onChange={(v) => set({ ticketNumber: v.toUpperCase().slice(0, 8) })}
                onClear={() => set({ ticketNumber: '' })}
                placeholder={PH.ticketNumber}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => set({ ticketNumber: Math.random().toString(36).slice(2, 5).toUpperCase() })}
                title="Buat nomor antrean acak"
              >
                <FontAwesomeIcon icon={faTicket} aria-hidden="true" /> Acak
              </button>
            </div>
          )}
        </Field>

        <Field {...L('loyalty')} label="Poin loyalitas" htmlFor="foot-points" optional hint="Contoh: 120 poin atau sisa 3 stamp.">
          {({ id }) => (
            <TextInput
              id={id}
              value={header.loyaltyPoints}
              onChange={(v) => set({ loyaltyPoints: v })}
              onClear={() => set({ loyaltyPoints: '' })}
              placeholder={PH.loyaltyPoints}
              maxLength={30}
            />
          )}
        </Field>

        <Field label="Media sosial" htmlFor="foot-social" optional>
          {({ id }) => (
            <div className="inp-row">
              <TextInput
                id={id}
                value={header.socialMedia}
                onChange={(v) => set({ socialMedia: v })}
                onClear={() => set({ socialMedia: '' })}
                placeholder={PH.socialMedia}
                maxLength={60}
              />
              <span className="btn btn-ghost btn-icon" aria-hidden="true" style={{ minHeight: 'auto' }}>
                <FontAwesomeIcon icon={faCommentDots} />
              </span>
            </div>
          )}
        </Field>

        <Field {...L('wifi')} label="Kata sandi WiFi" htmlFor="foot-wifi" optional>
          {({ id }) => (
            <div className="inp-row">
              <TextInput
                id={id}
                value={header.wifiPassword}
                onChange={(v) => set({ wifiPassword: v })}
                onClear={() => set({ wifiPassword: '' })}
                placeholder={PH.wifiPassword}
                maxLength={50}
              />
              <span className="btn btn-ghost btn-icon" aria-hidden="true" style={{ minHeight: 'auto' }}>
                <FontAwesomeIcon icon={faWifi} />
              </span>
            </div>
          )}
        </Field>

        <Field label="Catatan tambahan" htmlFor="foot-note" optional className="span-2" hint="Tercetak miring. Contoh: barang yang sudah dibeli tidak dapat ditukar.">
          {({ id }) => (
            <TextInput
              id={id}
              multiline
              rows={2}
              value={header.note}
              onChange={(v) => set({ note: v })}
              placeholder={PH.note}
              maxLength={200}
            />
          )}
        </Field>
      </div>

      <hr style={{ border: 0, borderTop: '1px solid var(--rule)', margin: '18px 0' }} />

      {/* The custom line editor: the part shop owners asked for most. */}
      <div className="cline-head">
        <div>
          <h3 className="cline-title">Baris tambahan di footer</h3>
          <p className="field-hint">
            Tambahkan baris bebas di bagian paling bawah struk, misalnya syarat penukaran, nomor WhatsApp, atau
            kalimat promosi. Urutannya bisa diatur.
          </p>
        </div>
        <span className="badge">{lines.length} baris</span>
      </div>

      {lines.length > 0 && (
        <div className="clines">
          {lines.map((line, idx) => (
            <CustomLineRow
              key={line.id}
              line={line}
              index={idx}
              total={lines.length}
              onChange={updateLine}
              onRemove={removeLine}
              onMove={moveLine}
            />
          ))}
        </div>
      )}

      <button type="button" className="btn-add" onClick={addLine} style={{ marginTop: lines.length ? '10px' : '0' }}>
        <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> Tambah baris footer
      </button>

      <hr style={{ border: 0, borderTop: '1px solid var(--rule)', margin: '18px 0' }} />

      <Check checked={settings.showThankYou} onChange={(v) => setSettings({ ...settings, showThankYou: v })}>
        Tampilkan ucapan terima kasih
      </Check>
      {settings.showThankYou && (
        <div style={{ marginTop: '10px' }}>
          <Field label="Teks ucapan" htmlFor="foot-thanks">
            {({ id }) => (
              <TextInput
                id={id}
                value={settings.thankYouText}
                onChange={(v) => setSettings({ ...settings, thankYouText: v })}
                onClear={() => setSettings({ ...settings, thankYouText: '' })}
                placeholder={PH.thankYou}
                maxLength={80}
              />
            )}
          </Field>
        </div>
      )}
    </Section>
  )
}
