import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { useSetImage } from "../hooks/useProducts";
import { useText } from "../lib/i18n";
import ConfirmDialog from "./ConfirmDialog";
import ErrorMessage from "./ErrorMessage";
import ImageLinkField from "./ImageLinkField";
import Modal from "./Modal";

export default function PhotoControls({ product, compact = false }) {
  const t = useText();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const save = useSetImage();
  const label = product.imageUrl ? t.changePhoto : t.addPhoto;

  function edit() {
    save.reset();
    setEditing(true);
  }

  function submit(event) {
    event.preventDefault();
    const imageUrl = new FormData(event.currentTarget).get("imageUrl").trim();
    save.mutate({ productId: product.id, imageUrl }, { onSuccess: () => setEditing(false) });
  }

  return (
    <div className={compact ? "photo-controls compact" : "photo-controls"}>
      {compact ? (
        <button className="icon" onClick={edit} title={label} aria-label={t.photoOf(label, product.name)}>
          <ImagePlus aria-hidden="true" />
        </button>
      ) : (
        <button className="outline" onClick={edit}><ImagePlus aria-hidden="true" />{label}</button>
      )}
      {product.imageUrl && !compact && (
        <button className="outline danger" disabled={save.isPending} onClick={() => setConfirming(true)}>
          {t.removePhoto}
        </button>
      )}
      {save.error && !editing && <ErrorMessage>{save.error.message}</ErrorMessage>}
      <Modal open={editing} onClose={() => setEditing(false)} label={label} className="center">
        <form className="add-product" onSubmit={submit}>
          <h2>{t.photoOf(label, product.name)}</h2>
          <ImageLinkField label={t.imageLink} defaultValue={product.imageUrl ?? ""} required autoFocus />
          {save.error && <ErrorMessage>{save.error.message}</ErrorMessage>}
          <div className="form-actions">
            <button type="button" className="outline" onClick={() => setEditing(false)}>{t.cancel}</button>
            <button className="primary" disabled={save.isPending}>{save.isPending ? t.saving : t.save}</button>
          </div>
        </form>
      </Modal>
      {!compact && (
        <ConfirmDialog open={confirming} title={t.removePhotoTitle} action={t.removePhoto}
          onConfirm={() => save.mutate({ productId: product.id, imageUrl: null })} onClose={() => setConfirming(false)}>
          {t.removePhotoText(product.name)}
        </ConfirmDialog>
      )}
    </div>
  );
}
