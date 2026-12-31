import { Plus } from "lucide-react";
import { useCart } from "../context/CartContext";
import QuantityStepper from "./QuantityStepper";
import { useText } from "../lib/i18n";

export default function AddToCartButton({ product, className = "outline" }) {
  const t = useText();
  const { quantities, change } = useCart();
  if (quantities[product.id]) return <QuantityStepper product={product} />;
  return (
    <button className={className} onClick={() => change(product.id, 1)}><Plus aria-hidden="true" />{t.addToCart}</button>
  );
}
