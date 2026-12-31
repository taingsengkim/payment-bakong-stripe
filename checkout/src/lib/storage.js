export function readJson(key, fallback) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export const writeJson = (key, value) => sessionStorage.setItem(key, JSON.stringify(value));

// Display only. The amount to pay always comes from the Order Service.
export const saveOrderItems = (orderId, items) => writeJson("order:" + orderId, items);
export const loadOrderItems = (orderId) => readJson("order:" + orderId, []);
