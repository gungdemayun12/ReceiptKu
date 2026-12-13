import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBluetooth } from '@fortawesome/free-brands-svg-icons'
import {
  faCircleCheck,
  faCircleExclamation,
  faPlug,
  faPlugCircleXmark,
  faPrint,
  faSpinner,
  faCircleInfo,
} from '@fortawesome/free-solid-svg-icons'
import { Alert } from './ui.jsx'
import { printer, BLUETOOTH_SUPPORTED, buildTestPrint } from '../lib/bluetooth.js'

/**
 * The Bluetooth panel: connect, show the live connection state, and send a
 * test print. This is the primary control in the app, so it states plainly
 * what is happening rather than hiding behind a toggle.
 */
export default function BluetoothPanel({ notify, onTestDone }) {
  const [status, setStatus] = useState(printer.connected ? 'connected' : 'idle')
  const [deviceName, setDeviceName] = useState(printer.deviceName)
  const [error, setError] = useState('')
  const [testing, setTesting] = useState(false)

  const supported = BLUETOOTH_SUPPORTED()

  const handleConnect = async () => {
    setError('')
    setStatus('connecting')
    try {
      const { name } = await printer.connect()
      setDeviceName(name)
      setStatus('connected')
      notify(`Terhubung ke ${name}`)
    } catch (err) {
      // A cancelled picker is not an error worth shouting about.
      if (err?.name === 'NotFoundError') {
        setStatus('idle')
        return
      }
      setStatus('idle')
      const message =
        err?.name === 'SecurityError'
          ? 'Izin Bluetooth ditolak. Buka pengaturan situs dan izinkan Bluetooth.'
          : err?.message || 'Gagal menghubungkan printer'
      setError(message)
      notify(message, 'error')
    }
  }

  const handleDisconnect = () => {
    printer.disconnect()
    setStatus('idle')
    setDeviceName('')
    notify('Printer diputuskan', 'info')
  }

  const handleTest = async () => {
    setError('')
    setTesting(true)
    try {
      if (!printer.connected) {
        const { name } = await printer.connect()
        setDeviceName(name)
        setStatus('connected')
      }
      await printer.write(buildTestPrint(printer.deviceName))
      notify('Uji cetak terkirim ke printer')
      onTestDone?.()
    } catch (err) {
      if (err?.name === 'NotFoundError') {
        setTesting(false)
        return
      }
      const message = err?.message || 'Uji cetak gagal'
      setError(message)
      notify(message, 'error')
    } finally {
      setTesting(false)
    }
  }

  if (!supported) {
    return (
      <Alert tone="warn">
        <strong>Browser ini belum mendukung Bluetooth.</strong> Buka aplikasi ini di Chrome pada HP Android
        atau komputer. Di iPhone, Bluetooth untuk printer thermal belum bisa dipakai dari browser.
      </Alert>
    )
  }

  const connected = status === 'connected'
  const connecting = status === 'connecting'

  return (
    <div className="bt-panel">
      <div className={`bt-state${connected ? ' is-on' : ''}`}>
        <span className="bt-icon" aria-hidden="true">
          <FontAwesomeIcon icon={connected ? faCircleCheck : faPlugCircleXmark} />
        </span>
        <div className="bt-text">
          <span className="bt-label">
            {connected ? 'Printer terhubung' : connecting ? 'Menghubungkan...' : 'Printer belum terhubung'}
          </span>
          <span className="bt-name">
            {connected && deviceName ? deviceName : connected ? 'Printer thermal' : 'Hubungkan dulu sebelum mencetak'}
          </span>
        </div>
        {connected && (
          <span className="badge badge-ok">
            Siap
          </span>
        )}
      </div>

      <div className="bt-actions">
        {connected ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDisconnect}>
              <FontAwesomeIcon icon={faPlugCircleXmark} aria-hidden="true" /> Putuskan
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleTest} disabled={testing}>
              <FontAwesomeIcon icon={testing ? faSpinner : faPrint} aria-hidden="true" spin={testing} />
              {testing ? 'Mengirim...' : 'Uji cetak'}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleConnect} disabled={connecting}>
            <FontAwesomeIcon icon={connecting ? faSpinner : faBluetooth} aria-hidden="true" spin={connecting} />
            {connecting ? 'Menghubungkan...' : 'Hubungkan printer'}
          </button>
        )}
      </div>

      {error && (
        <p className="bt-err" role="alert">
          <FontAwesomeIcon icon={faCircleExclamation} aria-hidden="true" /> {error}
        </p>
      )}

      {!connected && !error && (
        <p className="bt-hint">
          <FontAwesomeIcon icon={faCircleInfo} aria-hidden="true" /> Nyalakan printer, lalu tekan Hubungkan dan pilih
          nama printer dari daftar.
        </p>
      )}
    </div>
  )
}

/** A compact inline variant for the print bar. */
export function BluetoothStatus({ deviceName }) {
  const connected = printer.connected
  return (
    <span className={`bt-chip${connected ? ' is-on' : ''}`}>
      <FontAwesomeIcon icon={connected ? faCircleCheck : faPlug} aria-hidden="true" />
      {connected ? deviceName || 'Printer siap' : 'Belum terhubung'}
    </span>
  )
}
