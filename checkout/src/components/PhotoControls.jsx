import { useRef, useState } from "react";
import { useDeletePhoto, useSavePhoto } from "../hooks/useProducts";
import { photoProblem } from "../lib/photo";

export default function PhotoControls({ product, compact = false }) {
  const input = useRef(null);
  const [problem, setProblem] = useState("");
  const save = useSavePhoto();
  const remove = useDeletePhoto();
  const busy = save.isPending || remove.isPending;
  const error = problem || save.error?.message || remove.error?.message;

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

  function confirmRemove() {
    if (!confirm("Remove the photo of " + product.name + "?")) return;
    reset();
    remove.mutate({ productId: product.id });
  }

  return (
    <div className="photo-controls">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choose}
        aria-label={"Photo of " + product.name} />
      <button className="quiet" disabled={busy} onClick={() => input.current.click()}>
        {busy ? "Saving…" : product.imageUrl ? "Change photo" : "Add photo"}
      </button>
      {product.imageUrl && !compact && !busy && (
        <button className="quiet danger" onClick={confirmRemove}>Remove</button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
