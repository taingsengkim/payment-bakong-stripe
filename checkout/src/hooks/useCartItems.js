import { useCart } from "../context/CartContext";
import { useProducts } from "./useProducts";

/** Cart lines for products that are still in the store. Removed products drop out of the cart. */
export function useCartItems() {
  const { data: products = [] } = useProducts();
  const { quantities } = useCart();
  return products
    .filter((product) => quantities[product.id])
    .map((product) => ({ ...product, quantity: quantities[product.id] }));
}
