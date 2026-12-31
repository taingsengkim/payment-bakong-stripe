import { money } from "../lib/format";
import { loadOrderItems } from "../lib/storage";
import ProductPhoto from "./ProductPhoto";

export default function OrderSummary({ order }) {
  return (
    <aside>
      <div className="summary">
        <h2>Order summary</h2>
        {loadOrderItems(order.order_id).map((item) => (
          <div className="cart-item" key={item.id}>
            <ProductPhoto product={item} className="thumb" />
            <div className="cart-text">
              <strong>{item.name}</strong>
              <span>{item.quantity} × {money(item.price, item.currency)}</span>
            </div>
          </div>
        ))}
        <div className="line"><span>Order ID</span><strong>{order.order_id}</strong></div>
        <div className="line total"><span>Total</span><strong>{money(order.amount, order.currency)}</strong></div>
      </div>
    </aside>
  );
}
