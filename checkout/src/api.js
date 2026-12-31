const base = "/api/payments";

export async function request(path, { method = "GET", body, signal } = {}, prefix = base) {
  const token = sessionStorage.getItem("access_token");
  const headers = body ? { "Content-Type": "application/json" } : {};
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(prefix + path, {
    method,
    body: body ? JSON.stringify(body) : undefined,
    headers,
    cache: "no-store",
    signal,
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok || (response.status !== 204 && !payload)) {
    if (response.status === 401) sessionStorage.removeItem("access_token");
    const detail = payload?.detail;
    if (response.status === 422) throw new Error("Check the values you entered and try again.");
    throw new Error(typeof detail === "string" ? detail : "The payment service is unavailable.");
  }
  return payload;
}

export const getOrder = (id, signal) => request("/checkout/" + encodeURIComponent(id), { signal });
export const getPayment = (id, signal) => request("/" + encodeURIComponent(id), { signal });
export const createPayment = (body) => request("", { method: "POST", body });
export const cancelPayment = (id) => request("/" + encodeURIComponent(id) + "/cancel", { method: "POST" });
export const shopRequest = (path, options) => request(path, options, "/api/shop");

export async function uploadProductImage(id, file) {
  const response = await fetch("/api/shop/products/" + encodeURIComponent(id) + "/image", {
    method: "PUT",
    headers: { Authorization: "Bearer " + sessionStorage.getItem("access_token"), "Content-Type": file.type },
    body: file,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(typeof payload?.detail === "string" ? payload.detail : "Could not save the photo.");
  }
  return payload;
}

export async function loadQr(id, signal) {
  const token = sessionStorage.getItem("access_token");
  const response = await fetch(base + "/" + encodeURIComponent(id) + "/qr", {
    signal, headers: token ? {Authorization: "Bearer " + token} : {}, cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not load the QR.");
  return URL.createObjectURL(await response.blob());
}

export function money({ amount, currency }) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "USD" ? "symbol" : "code",
    maximumFractionDigits: currency === "KHR" ? 0 : 2,
    minimumFractionDigits: currency === "KHR" ? 0 : 2,
  }).format(amount);
}
