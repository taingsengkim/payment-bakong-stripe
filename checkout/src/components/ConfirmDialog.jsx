import Modal from "./Modal";
import { useText } from "../lib/i18n";

export default function ConfirmDialog({ open, title, action, onConfirm, onClose, children }) {
  const t = useText();
  return (
    <Modal open={open} onClose={onClose} label={title} className="center small">
      <div className="confirm">
        <h2>{title}</h2>
        <p className="muted">{children}</p>
        <div className="form-actions">
          <button className="outline" onClick={onClose}>{t.cancel}</button>
          <button className="destructive" onClick={() => { onClose(); onConfirm(); }}>{action}</button>
        </div>
      </div>
    </Modal>
  );
}
