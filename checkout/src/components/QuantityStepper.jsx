import { Minus, Plus } from "lucide-react";
import { MAX_QUANTITY, useCart } from "../context/CartContext";
import { useText } from "../lib/i18n";

export default function QuantityStepper({ product, disabled = false }) {
  const t = useText();
  const { quantities, change } = useCart();
  const quantity = quantities[product.id] ?? 0;
  return (
    <div className="quantity">
      <button disabled={disabled} aria-label={t.removeOne(product.name)} onClick={() => change(product.id, -1)}>
        <Minus aria-hidden="true" />
      </button>
      <span aria-live="polite">{quantity}</span>
      <button disabled={disabled || quantity === MAX_QUANTITY} aria-label={t.addOne(product.name)}
        onClick={() => change(product.id, 1)}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}
