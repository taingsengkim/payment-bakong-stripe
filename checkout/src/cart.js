const read = (key, fallback) => {
  try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

export const loadCart = () => read("cart", {});
export const saveCart = (cart) => sessionStorage.setItem("cart", JSON.stringify(cart));

// Display only. The amount to pay always comes from the Order Service.
export const saveOrderItems = (orderId, items) =>
  sessionStorage.setItem("order:" + orderId, JSON.stringify(items));
export const loadOrderItems = (orderId) => read("order:" + orderId, []);
