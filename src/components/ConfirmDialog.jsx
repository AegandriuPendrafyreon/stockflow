import Modal from "./Modal.jsx"

export default function ConfirmDialog({ title, message, confirmLabel, tone = "danger", busy = false, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onClose} size="sm">
      <p className="confirm-copy">{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose} autoFocus disabled={busy}>
          Cancel
        </button>
        <button type="button" className={tone === "danger" ? "btn btn-danger" : "btn btn-primary"} onClick={onConfirm} disabled={busy}>
          {busy ? "Working..." : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
