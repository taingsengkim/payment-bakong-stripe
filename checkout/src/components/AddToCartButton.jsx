import { MAX_QUANTITY, useCart } from "../context/CartContext";

export default function AddToCartButton({ productId }) {
  const { quantities, change } = useCart();
  const quantity = quantities[productId] ?? 0;
  return (
    <button className="primary" disabled={quantity === MAX_QUANTITY} onClick={() => change(productId, 1)}>
      {quantity ? `Add another (${quantity})` : "Add to cart"}
    </button>
  );
}
