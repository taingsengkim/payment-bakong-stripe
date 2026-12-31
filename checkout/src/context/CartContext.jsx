import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { readJson, writeJson } from "../lib/storage";

export const MAX_QUANTITY = 99;
const CartContext = createContext(null);

export function CartProvider({ children }) {
  // Product ID to quantity. Names and prices always come from the product list.
  const [quantities, setQuantities] = useState(() => readJson("cart", {}));
  useEffect(() => writeJson("cart", quantities), [quantities]);

  const cart = useMemo(() => ({
    quantities,
    count: Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0),
    change: (productId, delta) => setQuantities((current) => ({
      ...current,
      [productId]: Math.min(MAX_QUANTITY, Math.max(0, (current[productId] ?? 0) + delta)),
    })),
    clear: () => setQuantities({}),
  }), [quantities]);
  return <CartContext value={cart}>{children}</CartContext>;
}

export const useCart = () => useContext(CartContext);
