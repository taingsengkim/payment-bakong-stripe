import { useState } from "react";
import { useAddProduct } from "../hooks/useProducts";
import { photoProblem } from "../lib/photo";

export default function AddProductForm({ onAdded, onClose }) {
  const [problem, setProblem] = useState("");
  const add = useAddProduct();
  const error = problem || add.error?.message;

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("photo");
    const photo = file.size ? file : null;
    const found = photo ? photoProblem(photo) : "";
    setProblem(found);
    if (!found) add.mutate({ name: form.get("name"), price: form.get("price"), photo }, { onSuccess: onAdded });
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
        <button className="primary" disabled={add.isPending}>{add.isPending ? "Adding…" : "Add product"}</button>
        <button type="button" className="quiet" disabled={add.isPending} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
