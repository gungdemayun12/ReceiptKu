import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faMinus, faTrashCan, faBoxOpen, faChevronDown } from '@fortawesome/free-solid-svg-icons'
import { Field, TextInput, MoneyInput, Select, Section, EmptyState } from '../components/ui.jsx'
import { UNIT_GROUPS, UNITS, rupiah, itemNet } from '../lib/format.js'
import { createItem } from '../lib/storage.js'
import { PH } from '../lib/placeholders.js'
import { labelProps } from '../lib/labels.js'
import { useState } from 'react'

function ItemRow({ item, index, onChange, onRemove, canRemove, errors, labels, onLabelChange }) {
  const [expanded, setExpanded] = useState(Boolean(item.sku || item.note || item.discount))
  const net = itemNet(item)
  const gross = (Number(item.qty) || 0) * (Number(item.price) || 0)
  const err = errors[`item-${item.id}`]
  const L = (key) => labelProps(key, labels, onLabelChange)

  const set = (patch) => onChange({ ...item, ...patch })

  return (
    <div className="item">
      <div className="item-top">
        <span className="item-idx" aria-hidden="true">{index + 1}</span>
        <div className="item-name">
          <Field {...L('itemName')} label="Nama barang" htmlFor={`item-name-${item.id}`} required error={err}>
            {({ id, invalid }) => (
              <TextInput
                id={id}
                invalid={invalid}
                value={item.name}
                onChange={(v) => set({ name: v })}
                placeholder={PH.itemName}
                maxLength={80}
              />
            )}
          </Field>
        </div>
        <button
          type="button"
          className="row-del"
          onClick={() => onRemove(item.id)}
          disabled={!canRemove}
          aria-label={`Hapus barang nomor ${index + 1}`}
          title={canRemove ? 'Hapus barang' : 'Minimal satu barang'}
        >
          <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
        </button>
      </div>

      <div className="item-line">
        <Field {...L('itemQty')} label="Jumlah" htmlFor={`item-qty-${item.id}`}>
          {({ id }) => (
            <div className="qty-stepper">
              <button type="button" onClick={() => set({ qty: Math.max(1, (Number(item.qty) || 1) - 1) })} aria-label="Kurangi jumlah">
                <FontAwesomeIcon icon={faMinus} aria-hidden="true" />
              </button>
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min="1"
                max="9999"
                value={item.qty}
                onChange={(e) => set({ qty: e.target.value === '' ? '' : Math.max(0, Math.min(9999, Number(e.target.value))) })}
              />
              <button type="button" onClick={() => set({ qty: Math.min(9999, (Number(item.qty) || 0) + 1) })} aria-label="Tambah jumlah">
                <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
              </button>
            </div>
          )}
        </Field>

        <Field label="Satuan" htmlFor={`item-unit-${item.id}`}>
          {({ id }) => (
            <Select id={id} value={item.unit} onChange={(v) => set({ unit: v })}>
              <option value="">Tanpa satuan</option>
              {UNIT_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.units.map((u) => <option key={u} value={u}>{u}</option>)}
                </optgroup>
              ))}
            </Select>
          )}
        </Field>

        <Field {...L('itemAmount')} label="Harga satuan" htmlFor={`item-price-${item.id}`} required>
          {({ id }) => (
            <MoneyInput id={id} value={item.price} onChange={(v) => set({ price: v })} />
          )}
        </Field>

        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Sembunyikan detail barang' : 'Tampilkan detail barang'}
          title="Diskon, SKU, dan catatan barang"
        >
          <FontAwesomeIcon icon={faChevronDown} aria-hidden="true" style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
        </button>
      </div>

      {expanded && (
        <div className="item-extra">
          <Field {...L('itemDiscount')} label="Potongan" htmlFor={`item-disc-${item.id}`}>
            {({ id }) => (
              <div className="inp-row">
                <input
                  id={id}
                  className="inp"
                  inputMode="numeric"
                  value={item.discount || ''}
                  placeholder={PH.itemPrice}
                  onChange={(e) => set({ discount: Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0) })}
                />
                <select
                  className="sel sel-type"
                  value={item.discountType}
                  onChange={(e) => set({ discountType: e.target.value })}
                  aria-label="Jenis potongan barang"
                >
                  <option value="nominal">Rp</option>
                  <option value="percent">%</option>
                </select>
              </div>
            )}
          </Field>
          <Field {...L('itemSku')} label="SKU / kode barang" htmlFor={`item-sku-${item.id}`} optional>
            {({ id }) => (
              <TextInput id={id} value={item.sku} onChange={(v) => set({ sku: v.toUpperCase() })} placeholder={PH.itemSku} maxLength={30} />
            )}
          </Field>
          <Field label="Catatan barang" htmlFor={`item-note-${item.id}`} optional>
            {({ id }) => (
              <TextInput id={id} value={item.note} onChange={(v) => set({ note: v })} placeholder={PH.itemNote} maxLength={50} />
            )}
          </Field>
        </div>
      )}

      <div className="item-sum">
        <span>
          {item.discount > 0 && gross > 0 && (
            <>Harga {rupiah(gross)} · potongan {rupiah(gross - net)} · </>
          )}
          Jumlah baris
        </span>
        <strong>{rupiah(net)}</strong>
      </div>
    </div>
  )
}

export default function ItemsSection({ items, setItems, errors, labels, onLabelChange }) {
  const update = (next) => setItems(items.map((i) => (i.id === next.id ? next : i)))
  const remove = (id) => setItems(items.filter((i) => i.id !== id))
  const add = () => setItems([...items, createItem()])

  const liveCount = items.filter((i) => String(i.name || '').trim()).length

  return (
    <Section
      step="3"
      id="sec-items"
      title="Barang dan jasa"
      note="Isi nama barang, jumlah, satuan, lalu harga satuan. Baris yang namanya masih kosong tidak ikut tercetak."
      meta={<span className="badge badge-accent">{liveCount} barang</span>}
    >
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada barang di struk ini"
          action={<button type="button" className="btn btn-primary" onClick={add}><FontAwesomeIcon icon={faPlus} aria-hidden="true" /> Tambah barang pertama</button>}
        >
          Struk butuh minimal satu barang. Tambahkan barang yang dibeli pelanggan.
        </EmptyState>
      ) : (
        <>
          <div className="items">
            {items.map((item, idx) => (
              <ItemRow
                key={item.id}
                item={item}
                index={idx}
                onChange={update}
                onRemove={remove}
                canRemove={items.length > 1}
                errors={errors}
                labels={labels}
                onLabelChange={onLabelChange}
              />
            ))}
          </div>
          {errors.items && <div className="field-err" role="alert" style={{ marginTop: '10px' }}>{errors.items}</div>}
          <button type="button" className="btn-add" onClick={add} style={{ marginTop: '12px' }}>
            <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" /> Tambah barang lain
          </button>
        </>
      )}
    </Section>
  )
}

export { UNITS }
