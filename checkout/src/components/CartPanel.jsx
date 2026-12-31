import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { MAX_QUANTITY, useCart } from "../context/CartContext";
import { placeOrder } from "../lib/api";
import { money } from "../lib/format";
import { useSignedIn } from "../lib/session";
import { saveOrderItems } from "../lib/storage";
import ProductPhoto from "./ProductPhoto";
import SignInButton from "./SignInButton";

export default function CartPanel({ products }) {
  const { quantities, change, clear } = useCart();
  const signedIn = useSignedIn();
  const navigate = useNavigate();
  const items = products
    .filter((product) => quantities[product.id])
    .map((product) => ({ ...product, quantity: quantities[product.id] }));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = money(items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), "USD");

  const order = useMutation({
    mutationFn: () => placeOrder(items.map((item) => ({ productId: item.id, quantity: item.quantity }))),
    onSuccess: ({ id }) => {
      saveOrderItems(id, items);
      clear();
      navigate("/orders/" + encodeURIComponent(id));
    },
  });
  const busy = order.isPending;

  return (
    <>
      <aside className="basket" id="cart">
        <h2>Your cart{count > 0 && <span className="count">{count}</span>}</h2>
        {!items.length && <p className="muted">Your cart is empty. Add a product to place an order.</p>}
        {items.map((item) => (
          <div key={item.id} className="cart-item">
            <ProductPhoto product={item} className="thumb" />
            <div className="cart-text">
              <strong>{item.name}</strong>
              <span>{money(item.price * item.quantity, item.currency)}</span>
            </div>
            <div className="quantity">
              <button disabled={busy} aria-label={"Remove one " + item.name} onClick={() => change(item.id, -1)}>−</button>
              <span>{item.quantity}</span>
              <button disabled={busy || item.quantity === MAX_QUANTITY} aria-label={"Add one " + item.name}
                onClick={() => change(item.id, 1)}>+</button>
            </div>
          </div>
        ))}
        {items.length > 0 && (
          <>
            <div className="line total"><span>Total</span><strong>{total}</strong></div>
            {signedIn ? (
              <button className="primary" disabled={busy} onClick={() => order.mutate()}>
                {busy ? "Placing order…" : "Place order"}
              </button>
            ) : (
              <>
                <SignInButton>Sign in to place order</SignInButton>
                <p className="muted">Your cart is kept while you sign in.</p>
              </>
            )}
            {order.error && <p role="alert">{order.error.message}</p>}
          </>
        )}
      </aside>
      {items.length > 0 && (
        <a className="cart-bar" href="#cart"><span>View cart ({count})</span><strong>{total}</strong></a>
      )}
    </>
  );
}
