import { Outlet } from "react-router";
import { useProducts } from "../hooks/useProducts";
import CartPanel from "./CartPanel";

export default function ShopLayout() {
  const { data: products, error, isPending, refetch } = useProducts();
  if (isPending) return <p role="status">Loading the store…</p>;
  if (!products) {
    return (
      <section className="entry">
        <h1>Store unavailable</h1>
        <p role="alert">{error.message}</p>
        <button className="primary" onClick={() => refetch()}>Retry</button>
      </section>
    );
  }
  return (
    <div className="store">
      <section className="catalog"><Outlet /></section>
      <CartPanel products={products} />
    </div>
  );
}
