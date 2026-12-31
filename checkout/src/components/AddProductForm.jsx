import { useState } from "react";
import { useAddProduct } from "../hooks/useProducts";
import { photoProblem } from "../lib/photo";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";

export default function AddProductForm({ onAdded, onClose }) {
  const t = useText();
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
      <h2>{t.addProductTitle}</h2>
      <label>{t.name}<input name="name" required maxLength={255} autoFocus /></label>
      <label>{t.price}<input name="price" type="number" required min="0.01" max="999999.99" step="0.01" /></label>
      <label className="wide">{t.photoOptional}
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
      </label>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="form-actions">
        <button type="button" className="outline" disabled={add.isPending} onClick={onClose}>{t.cancel}</button>
        <button className="primary" disabled={add.isPending}>{add.isPending ? t.adding : t.addProduct}</button>
      </div>
    </form>
  );
}
