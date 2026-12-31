import { useSearchParams } from "react-router";

/** The address keeps the open cart (?cart=open), so it is still open after signing in. */
export function useCartDrawer() {
  const [params, setParams] = useSearchParams();
  const open = params.has("cart");
  function set(next) {
    if (next === open) return;
    setParams((current) => {
      if (next) current.set("cart", "open");
      else current.delete("cart");
      return current;
    }, { replace: !next, preventScrollReset: true });
  }
  return { open, show: () => set(true), hide: () => set(false) };
}
