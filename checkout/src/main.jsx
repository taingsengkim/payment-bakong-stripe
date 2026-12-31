import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/kantumruy-pro";
import { RouterProvider } from "react-router/dom";
import { CartProvider } from "./context/CartContext";
import { queryClient } from "./lib/queryClient";
import { router } from "./router";
import "./styles/main.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <RouterProvider router={router} />
      </CartProvider>
    </QueryClientProvider>
  </StrictMode>,
);
