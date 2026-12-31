import { useAddProduct } from "../hooks/useProducts";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";
import ImageLinkField from "./ImageLinkField";

export default function AddProductForm({ onAdded, onClose }) {
  const t = useText();
  const add = useAddProduct();

  function submit(event) {
    event.preventDefault();
    const { name, price, imageUrl } = Object.fromEntries(new FormData(event.currentTarget));
    add.mutate({ name, price, imageUrl: imageUrl.trim() || null }, { onSuccess: onAdded });
  }

  return (
    <form className="add-product" onSubmit={submit}>
      <h2>{t.addProductTitle}</h2>
      <label>{t.name}<input name="name" required maxLength={255} autoFocus /></label>
      <label>{t.price}<input name="price" type="number" required min="0.01" max="999999.99" step="0.01" /></label>
      <ImageLinkField label={t.imageLinkOptional} />
      {add.error && <ErrorMessage>{add.error.message}</ErrorMessage>}
      <div className="form-actions">
        <button type="button" className="outline" disabled={add.isPending} onClick={onClose}>{t.cancel}</button>
        <button className="primary" disabled={add.isPending}>{add.isPending ? t.adding : t.addProduct}</button>
      </div>
    </form>
  );
}
