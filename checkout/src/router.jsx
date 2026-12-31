import { createBrowserRouter, redirect } from "react-router";
import AppLayout from "./components/AppLayout";
import ShopLayout from "./components/ShopLayout";
import { completeSignIn } from "./lib/auth";
import { writeJson } from "./lib/storage";
import CheckoutPage from "./pages/CheckoutPage";
import ErrorPage, { NotFoundPage } from "./pages/ErrorPage";
import LoadingPage from "./pages/LoadingPage";
import ProductPage from "./pages/ProductPage";
import SignInPage from "./pages/SignInPage";
import StorePage from "./pages/StorePage";

/** IAM and Stripe both return to the base address, so send those visits to the right page. */
async function entryLoader({ request }) {
  const params = new URL(request.url).searchParams;
  if (params.has("code") || params.has("error")) {
    sessionStorage.removeItem("sign_in_error");
    try {
      return redirect(await completeSignIn(params));
    } catch (error) {
      writeJson("sign_in_error", error.message);
      return redirect("/sign-in");
    }
  }
  const orderId = params.get("order_id")?.trim();
  if (orderId) {
    params.delete("order_id");
    return redirect("/orders/" + encodeURIComponent(orderId) + (params.size ? "?" + params : ""));
  }
  return null;
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    HydrateFallback: LoadingPage,
    children: [
      {
        element: <ShopLayout />,
        children: [
          { index: true, loader: entryLoader, element: <StorePage /> },
          { path: "products/:productId", element: <ProductPage /> },
        ],
      },
      { path: "orders/:orderId", element: <CheckoutPage /> },
      { path: "sign-in", element: <SignInPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
], { basename: import.meta.env.BASE_URL });
