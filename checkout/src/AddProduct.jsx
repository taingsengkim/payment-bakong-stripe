import React, { useState } from "react";
import { shopRequest, uploadProductImage } from "./api";

export default function AddProduct({ onCreated, onClose }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const photo = form.get("photo");
    if (photo.size > 5 * 1024 * 1024) return setError("The image must be 5 MB or smaller.");
    setBusy(true);
    setError("");
    try {
      const product = await shopRequest("/products", {
        method: "POST", body: { name: form.get("name"), price: form.get("price") },
      });
      let photoError = "";
      if (photo.size) {
        // The product already exists here, so a failed photo must not lead to creating it twice.
        try {
          product.imageUrl = (await uploadProductImage(product.id, photo)).imageUrl;
        } catch (err) {
          photoError = err.message;
        }
      }
      onCreated(product, photoError);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="add-product" onSubmit={submit}>
      <h2>Add a product</h2>
      <label>Name<input name="name" required maxLength={255} autoFocus /></label>
      <label>Price (USD)<input name="price" type="number" required min="0.01" max="999999.99" step="0.01" /></label>
      <label className="wide">Photo (optional)
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="form-actions">
        <button className="primary" disabled={busy}>{busy ? "Adding…" : "Add product"}</button>
        <button type="button" className="quiet" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
