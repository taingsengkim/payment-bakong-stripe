import { Camera, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import { useDeletePhoto, useSavePhoto } from "../hooks/useProducts";
import { photoProblem } from "../lib/photo";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";

export default function PhotoControls({ product, compact = false }) {
  const t = useText();
  const input = useRef(null);
  const [problem, setProblem] = useState("");
  const [confirming, setConfirming] = useState(false);
  const save = useSavePhoto();
  const remove = useDeletePhoto();
  const busy = save.isPending || remove.isPending;
  const error = problem || save.error?.message || remove.error?.message;

  const label = product.imageUrl ? t.changePhoto : t.addPhoto;

  function reset() {
    setProblem("");
    save.reset();
    remove.reset();
  }

  function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    reset();
    const found = photoProblem(file);
    if (found) setProblem(found);
    else save.mutate({ productId: product.id, file });
  }

  function removePhoto() {
    reset();
    remove.mutate({ productId: product.id });
  }

  return (
    <div className={compact ? "photo-controls compact" : "photo-controls"}>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choose}
        aria-label={t.photoOf(label, product.name)} />
      {compact ? (
        <button className="icon" disabled={busy} onClick={() => input.current.click()}
          title={label} aria-label={t.photoOf(label, product.name)}>
          {busy ? <LoaderCircle className="spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
        </button>
      ) : (
        <button className="outline" disabled={busy} onClick={() => input.current.click()}>
          <Camera aria-hidden="true" />{busy ? t.saving : label}
        </button>
      )}
      {product.imageUrl && !compact && !busy && (
        <button className="outline danger" onClick={() => setConfirming(true)}>{t.removePhoto}</button>
      )}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {!compact && (
        <ConfirmDialog open={confirming} title={t.removePhotoTitle} action={t.removePhoto}
          onConfirm={removePhoto} onClose={() => setConfirming(false)}>
          {t.removePhotoText(product.name)}
        </ConfirmDialog>
      )}
    </div>
  );
}
