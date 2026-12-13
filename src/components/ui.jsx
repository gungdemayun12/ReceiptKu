import { useEffect, useId, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faCircleExclamation,
  faXmark,
  faCircleCheck,
  faCircleInfo,
  faTriangleExclamation,
  faPen,
  faRotateLeft,
} from '@fortawesome/free-solid-svg-icons'
import { groupDigits, parseNumber } from '../lib/format.js'
import { DEFAULT_LABELS } from '../lib/labels.js'

/* ------------------------------------------------------------------ */
/* EditableLabel                                                       */
/* ------------------------------------------------------------------ */

/**
 * A field label that the user can rename by clicking it.
 *
 * Why: the receipt is a custom document. A shop serving foreign guests needs
 * "Nomor HP" to read "Phone", and there is no reason to make them ask a
 * developer. Clicking the label swaps it for an input in place; Enter or
 * clicking away saves, Escape cancels.
 *
 * The visible text is always a `<label for=...>`, so clicking it still focuses
 * the input and screen readers still announce the association. The edit
 * affordance is a separate button, which keeps the label itself semantic.
 *
 * @param {string}   labelKey   key into the label set (see lib/labels.js)
 * @param {string}   value      the label text currently in effect
 * @param {function} onChange   called with the new text ('' restores default)
 * @param {string}   htmlFor    id of the control this label belongs to
 */
function EditableLabel({ labelKey, value, onChange, htmlFor, required, optional }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef(null)
  const fallback = useId()

  const isCustom = typeof value === 'string' && value !== DEFAULT_LABELS[labelKey]
  const describedBy = `lbl-help-${labelKey || fallback.replace(/[:]/g, '')}`

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  const startEditing = () => {
    setDraft('')
    setEditing(true)
  }

  const commit = () => {
    const next = draft.trim()
    // Kosong = tidak ada perubahan, pakai nilai sebelumnya
    if (!next) {
      setEditing(false)
      return
    }
    onChange(next === DEFAULT_LABELS[labelKey] ? '' : next)
    setEditing(false)
  }

  const cancel = () => {
    setDraft(value)
    setEditing(false)
  }

  const reset = () => {
    onChange('')
    setEditing(false)
  }

  if (editing) {
    return (
      <span className="field-label field-label-edit">
        <input
          ref={inputRef}
          className="label-input"
          value={draft}
          placeholder={value}
          aria-label="Ubah label ini"
          maxLength={28}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              cancel()
            }
          }}
        />
        <span className="label-edit-hint" id={describedBy}>
          Ketik label baru · Enter simpan · Esc batal
        </span>
      </span>
    )
  }

  return (
    <span className="field-label-row">
      <label className="field-label" htmlFor={htmlFor} title="Klik untuk mengubah label ini">
        {value}
        {required && <span className="req-mark" aria-hidden="true">*</span>}
        {optional && <span className="opt">(opsional)</span>}
      </label>
      <button
        type="button"
        className={`label-btn${isCustom ? ' is-custom' : ''}`}
        onClick={startEditing}
        title={`Ubah label "${value}"`}
        aria-label={`Ubah label ${value}`}
      >
        <FontAwesomeIcon icon={faPen} aria-hidden="true" />
      </button>
      {isCustom && (
        <button
          type="button"
          className="label-btn label-btn-reset"
          onClick={reset}
          title={`Kembalikan label ke "${DEFAULT_LABELS[labelKey]}"`}
          aria-label={`Kembalikan label ${value} ke bawaan`}
        >
          <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" />
        </button>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Field: label + control + hint + error, in one consistent shape.     */
/* Every input in the app goes through this so no field is ever       */
/* missing a label (R-39) or an error slot (R-27).                     */
/* ------------------------------------------------------------------ */
export function Field({
  label,
  htmlFor,
  required,
  optional,
  hint,
  error,
  children,
  className = '',
  id,
  /* Pass these two to make the label renameable. The label text then comes
     from `labelValue`, and edits flow back through `onLabelChange`. */
  labelKey,
  labelValue,
  onLabelChange,
}) {
  const fallback = useId()
  const controlId = htmlFor || id || fallback
  const editable = Boolean(labelKey && onLabelChange)

  return (
    <div className={`field ${className}`}>
      {editable ? (
        <EditableLabel
          labelKey={labelKey}
          value={labelValue || DEFAULT_LABELS[labelKey] || ''}
          onChange={onLabelChange}
          htmlFor={controlId}
          required={required}
          optional={optional}
        />
      ) : (
        label && (
          <label className="field-label" htmlFor={controlId}>
            {label}
            {required && <span className="req-mark" aria-hidden="true">*</span>}
            {optional && <span className="opt">(opsional)</span>}
          </label>
        )
      )}
      {children({ id: controlId, invalid: Boolean(error) })}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span className="field-err" role="alert">
          <FontAwesomeIcon icon={faCircleExclamation} aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Text input with an optional clear button                            */
/* ------------------------------------------------------------------ */
export function TextInput({ id, invalid, value, onChange, onClear, multiline = false, rows, ...rest }) {
  const Tag = multiline ? 'textarea' : 'input'
  const cls = `${multiline ? 'txa' : 'inp'}${invalid ? ' is-err' : ''}`
  const hasValue = String(value ?? '').length > 0

  if (!onClear) {
    return <Tag id={id} className={cls} value={value ?? ''} onChange={(e) => onChange(e.target.value)} rows={rows} aria-invalid={invalid || undefined} {...rest} />
  }

  return (
    <div className="inp-wrap">
      <Tag
        id={id}
        className={cls}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        aria-invalid={invalid || undefined}
        {...rest}
      />
      {hasValue && (
        <button type="button" className="inp-clear" onClick={onClear} aria-label="Kosongkan isian">
          <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Money input: shows grouped digits while typing, stores a number.    */
/* The caret never jumps because we only reformat on blur-free input.  */
/* Pass `prefix={null}` for a percent field: "Rp 11 %" reads as a lie, */
/* so the caller decides which unit sign belongs in front.             */
/* ------------------------------------------------------------------ */
/**
 * Money input. The placeholder is blank by default: this tool starts with an
 * empty receipt, and a "0" sitting in a money field reads as a real value.
 */
export function MoneyInput({ id, invalid, value, onChange, suffix, prefix = 'Rp', placeholder = '', min = 0, max = 999999999 }) {
  const [draft, setDraft] = useState(() => (value ? groupDigits(value) : ''))
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setDraft(value ? groupDigits(value) : '')
  }, [value])

  const handleChange = (raw) => {
    const digits = raw.replace(/[^\d]/g, '')
    const num = Math.min(max, Math.max(min, Number(digits) || 0))
    setDraft(digits ? groupDigits(num) : '')
    onChange(num)
  }

  const hasPrefix = Boolean(prefix)

  return (
    <div className={`money${suffix ? ' has-suffix' : ''}${hasPrefix ? '' : ' no-prefix'}`}>
      {hasPrefix && <span className="money-prefix" aria-hidden="true">{prefix}</span>}
      <input
        id={id}
        className={`inp${invalid ? ' is-err' : ''}`}
        inputMode="numeric"
        autoComplete="off"
        value={draft}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        onFocus={() => { focused.current = true }}
        onBlur={() => {
          focused.current = false
          setDraft(value ? groupDigits(value) : '')
        }}
        onChange={(e) => handleChange(e.target.value)}
      />
      {suffix && <span className="money-suffix" aria-hidden="true">{suffix}</span>}
    </div>
  )
}

/* A plain numeric input (qty, percent, table number) */
export function NumberInput({ id, invalid, value, onChange, min = 0, max = 9999, step = 1, ...rest }) {
  return (
    <input
      id={id}
      type="number"
      className={`inp${invalid ? ' is-err' : ''}`}
      inputMode="numeric"
      value={value ?? ''}
      min={min}
      max={max}
      step={step}
      aria-invalid={invalid || undefined}
      onChange={(e) => {
        const raw = e.target.value
        if (raw === '') { onChange(''); return }
        onChange(Math.min(max, Math.max(min, parseNumber(raw))))
      }}
      {...rest}
    />
  )
}

/* Select with the shared styling */
export function Select({ id, invalid, value, onChange, children, ...rest }) {
  return (
    <select
      id={id}
      className={`sel${invalid ? ' is-err' : ''}`}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {children}
    </select>
  )
}

/* ------------------------------------------------------------------ */
/* Checkbox: native input, styled box, real label                      */
/* ------------------------------------------------------------------ */
export function Check({ checked, onChange, children, sub, disabled }) {
  return (
    <label className="check">
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className="check-box" aria-hidden="true">
        <FontAwesomeIcon icon={faCircleCheck} />
      </span>
      <span className="check-txt">
        {children}
        {sub && <small>{sub}</small>}
      </span>
    </label>
  )
}

/* ------------------------------------------------------------------ */
/* Section shell with a numbered heading                               */
/* ------------------------------------------------------------------ */
export function Section({ step, title, meta, note, children, id }) {
  return (
    <section className="sec" id={id} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="sec-head">
        {step != null && <span className="sec-num" aria-hidden="true">{step}</span>}
        <h2 className="sec-title" id={id ? `${id}-title` : undefined}>{title}</h2>
        {meta && <div className="sec-meta">{meta}</div>}
      </div>
      <div className="sec-body">
        {note && <p className="sec-note">{note}</p>}
        {children}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Alert: only for real states                                         */
/* ------------------------------------------------------------------ */
const ALERT_ICON = {
  ok: faCircleCheck,
  danger: faCircleExclamation,
  warn: faTriangleExclamation,
  info: faCircleInfo,
}

export function Alert({ tone = 'info', children }) {
  return (
    <div className={`alert alert-${tone}`} role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'}>
      <FontAwesomeIcon className="alert-icon" icon={ALERT_ICON[tone] || faCircleInfo} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Escape closes, focus moves in, backdrop click closes         */
/* ------------------------------------------------------------------ */
export function Modal({ open, title, children, onClose, actions, labelledBy }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => {
      const focusable = ref.current?.querySelector('button, [href], input, select, textarea')
      focusable?.focus()
    }, 20)
    return () => {
      document.removeEventListener('keydown', onKey)
      clearTimeout(t)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || 'modal-title'}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={labelledBy || 'modal-title'}>{title}</h2>
        <div>{children}</div>
        {actions && <div className="modal-acts">{actions}</div>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Empty state that says why and what to do next (R-27)                */
/* ------------------------------------------------------------------ */
export function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <p className="empty-text">{children}</p>}
      {action}
    </div>
  )
}
