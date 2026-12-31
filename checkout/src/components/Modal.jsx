import { useEffect, useRef, useState } from "react";

/** A native dialog, so the browser handles focus, Escape and the page behind it. */
export default function Modal({ open, onClose, label, className = "", children }) {
  const dialog = useRef(null);
  // Keep the content until the closing animation ends.
  const [visible, setVisible] = useState(open);
  if (open && !visible) setVisible(true);

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  return (
    <dialog ref={dialog} className={"modal " + className} aria-label={label} onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onTransitionEnd={(event) => { if (event.target === event.currentTarget && !open) setVisible(false); }}>
      {visible && <div className="modal-body">{children}</div>}
    </dialog>
  );
}
