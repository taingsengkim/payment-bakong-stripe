import React, { useRef, useState } from "react";
import { shopRequest, uploadProductImage } from "./api";

const MAX_BYTES = 5 * 1024 * 1024;

export function ProductPhoto({ product, className = "" }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = product.imageUrl;
  if (url && url !== failedUrl) {
    return <img className={"photo " + className} src={url} alt={product.name} onError={() => setFailedUrl(url)} />;
  }
  return (
    <div className={"photo photo-empty " + className} aria-hidden="true">
      <svg viewBox="0 0 48 48"><path d="M8 15 24 6l16 9v18l-16 9-16-9zM8 15l16 9 16-9M24 24v18M16 10.5l16 9" /></svg>
    </div>
  );
}

export function PhotoControls({ product, compact, onChange, onError }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    onError("");
    try {
      onChange(product.id, await action());
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) return onError("The image must be 5 MB or smaller.");
    run(async () => (await uploadProductImage(product.id, file)).imageUrl);
  }

  function remove() {
    if (!confirm("Remove the photo of " + product.name + "?")) return;
    run(async () => {
      await shopRequest("/products/" + product.id + "/image", { method: "DELETE" });
      return null;
    });
  }

  return (
    <div className="photo-controls">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choose}
        aria-label={"Photo of " + product.name} />
      <button className="quiet" disabled={busy} onClick={() => input.current.click()}>
        {busy ? "Saving…" : product.imageUrl ? "Change photo" : "Add photo"}
      </button>
      {product.imageUrl && !compact && !busy && <button className="quiet danger" onClick={remove}>Remove</button>}
    </div>
  );
}
