import { Outlet } from "react-router";
import { useProducts } from "../hooks/useProducts";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";

export default function ShopLayout() {
  const t = useText();
  const { data: products, error, isPending, refetch } = useProducts();
  if (isPending) {
    return (
      <div className="grid loading" role="status" aria-label={t.loadingProducts}>
        {[1, 2, 3, 4].map((item) => <div className="skeleton" key={item} />)}
      </div>
    );
  }
  if (!products) {
    return (
      <section className="entry">
        <h1>{t.storeUnavailable}</h1>
        <ErrorMessage>{error.message}</ErrorMessage>
        <button className="primary" onClick={() => refetch()}>{t.tryAgain}</button>
      </section>
    );
  }
  return <Outlet />;
}
