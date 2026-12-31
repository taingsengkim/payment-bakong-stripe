import { useMutation } from "@tanstack/react-query";
import { ShoppingBag, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { useCart } from "../context/CartContext";
import { useCartDrawer } from "../hooks/useCartDrawer";
import { useProducts } from "../hooks/useProducts";
import { placeOrder } from "../lib/api";
import { money } from "../lib/format";
import { useSignedIn } from "../lib/session";
import { saveOrderItems } from "../lib/storage";
import Modal from "./Modal";
import ProductPhoto from "./ProductPhoto";
import QuantityStepper from "./QuantityStepper";
import SignInButton from "./SignInButton";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";

export default function CartDrawer() {
  const t = useText();
  const { data: products = [] } = useProducts();
  const { quantities, clear } = useCart();
  const { open, hide } = useCartDrawer();
  const { pathname } = useLocation();
  const signedIn = useSignedIn();
  const navigate = useNavigate();
  const items = products
    .filter((product) => quantities[product.id])
    .map((product) => ({ ...product, quantity: quantities[product.id] }));
  const total = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  const order = useMutation({
    mutationFn: () => placeOrder(items.map((item) => ({ productId: item.id, quantity: item.quantity }))),
    onSuccess: ({ id }) => {
      saveOrderItems(id, items);
      clear();
      navigate("/orders/" + encodeURIComponent(id), { replace: true });
    },
  });
  const busy = order.isPending;

  return (
    <Modal open={open} onClose={hide} label={t.yourCart} className="drawer">
      <div className="modal-head">
        <h2>{t.yourCart}</h2>
        <button className="icon" onClick={hide} aria-label={t.closeCart}><X aria-hidden="true" /></button>
      </div>
      {!items.length ? (
        <div className="empty">
          <ShoppingBag aria-hidden="true" />
          <p>{t.cartEmpty}</p>
          <button className="outline" onClick={hide}>{t.browse}</button>
        </div>
      ) : (
        <>
          <ul className="cart-items">
            {items.map((item) => (
              <li key={item.id} className="cart-item">
                <ProductPhoto product={item} className="thumb" />
                <div className="cart-text">
                  <strong>{item.name}</strong>
                  <span>{money(item.price * item.quantity, item.currency)}</span>
                </div>
                <QuantityStepper product={item} disabled={busy} />
              </li>
            ))}
          </ul>
          <div className="drawer-foot">
            <div className="line total"><span>{t.total}</span><strong>{money(total, "USD")}</strong></div>
            {order.error && <ErrorMessage>{order.error.message}</ErrorMessage>}
            {signedIn ? (
              <button className="primary" disabled={busy} onClick={() => order.mutate()}>
                {busy ? t.placingOrder : t.placeOrder}
              </button>
            ) : (
              <>
                <SignInButton destination={pathname + "?cart=open"}>{t.signInToOrder}</SignInButton>
                <p className="muted">{t.cartKept}</p>
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
