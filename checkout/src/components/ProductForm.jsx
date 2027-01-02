import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";
import ImageLinkField from "./ImageLinkField";

/** Adds a product, or edits the one in `product`. */
export default function ProductForm({ product, title, action, save, onSaved, onClose }) {
  const t = useText();

  function submit(event) {
    event.preventDefault();
    const { name, price, imageUrl } = Object.fromEntries(new FormData(event.currentTarget));
    save.mutate({ ...(product && { id: product.id }), name, price, imageUrl: imageUrl.trim() || null },
      { onSuccess: onSaved });
  }

  return (
    <form className="product-form" onSubmit={submit}>
      <h2>{title}</h2>
      <label>{t.name}<input name="name" required maxLength={255} defaultValue={product?.name} autoFocus /></label>
      <label>{t.price}
        <input name="price" type="number" required min="0.01" max="999999.99" step="0.01"
          defaultValue={product && Number(product.price).toFixed(2)} />
      </label>
      <ImageLinkField label={t.imageLinkOptional} defaultValue={product?.imageUrl ?? ""} />
      {save.error && <ErrorMessage>{save.error.message}</ErrorMessage>}
      <div className="form-actions">
        <button type="button" className="outline" disabled={save.isPending} onClick={onClose}>{t.cancel}</button>
        <button className="primary" disabled={save.isPending}>{save.isPending ? t.saving : action}</button>
      </div>
    </form>
  );
}
