import { getToken, setToken } from "./session";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function send(path, { method = "GET", json, file, signal } = {}) {
  const token = getToken();
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (json) headers["Content-Type"] = "application/json";
  if (file) headers["Content-Type"] = file.type;
  let response;
  try {
    response = await fetch("/api" + path, {
      method, headers, signal, cache: "no-store", body: json ? JSON.stringify(json) : file,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("Could not reach the server. Check your connection and try again.");
  }
  if (response.ok) return response;
  if (response.status === 401 && token) setToken(null);
  const detail = (await response.json().catch(() => null))?.detail;
  if (typeof detail === "string") throw new ApiError(detail, response.status);
  throw new ApiError(
    response.status === 422
      ? "Check the values you entered and try again."
      : "The payment service is unavailable.",
    response.status,
  );
}

const request = async (path, options) => (await send(path, options)).json();
const id = encodeURIComponent;

export const getLoginConfig = () => request("/shop/config");
export const exchangeCode = (json) => request("/shop/login", { method: "POST", json });
export const getProfile = ({ signal }) => request("/shop/me", { signal });
export const getProducts = ({ signal }) => request("/shop/products", { signal });
export const getProduct = (productId, signal) => request("/shop/products/" + id(productId), { signal });
export const createProduct = (json) => request("/shop/products", { method: "POST", json });
export const uploadPhoto = (productId, file) =>
  request("/shop/products/" + id(productId) + "/image", { method: "PUT", file });
export const deletePhoto = (productId) => send("/shop/products/" + id(productId) + "/image", { method: "DELETE" });
export const placeOrder = (items) => request("/shop/orders", { method: "POST", json: { items } });

export const getOrder = (orderId, signal) => request("/payments/checkout/" + id(orderId), { signal });
export const getPayment = (paymentId, signal) => request("/payments/" + id(paymentId), { signal });
export const createPayment = (json) => request("/payments", { method: "POST", json });
export const cancelPayment = (paymentId) => request("/payments/" + id(paymentId) + "/cancel", { method: "POST" });
export const getQrImage = async (paymentId, signal) =>
  (await send("/payments/" + id(paymentId) + "/qr", { signal })).blob();
