import Modal from './Modal'

export default function ConfirmDialog({ title = 'Вы уверены?', message, danger = false, confirmLabel = 'Удалить', onConfirm, onClose }) {
  return <Modal title={title} onClose={onClose} size="sm"><div className="modal-body"><p className="muted">{message}</p><div className="modal-actions"><button className="button button-ghost" onClick={onClose}>Отмена</button><button className={`button ${danger ? 'button-danger' : 'button-primary'}`} onClick={onConfirm}>{confirmLabel}</button></div></div></Modal>
}
