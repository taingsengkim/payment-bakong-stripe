import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { money } from "../lib/format";
import { useText } from "../lib/i18n";

export default function FeaturedProduct({ product }) {
  const t = useText();
  return (
    <section className="hero" aria-label={t.featured}>
      <div>
        <h1>{product.name}</h1>
        <p>{t.featuredText}</p>
        <p className="hero-price">{money(product.price, product.currency)}</p>
        <Link className="button" to={"/products/" + product.id}>{t.viewProduct}<ArrowRight aria-hidden="true" /></Link>
      </div>
      <img src={product.imageUrl} alt="" />
    </section>
  );
}
