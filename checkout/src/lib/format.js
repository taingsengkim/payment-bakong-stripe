export function money(amount, currency) {
  const digits = currency === "KHR" ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "USD" ? "symbol" : "code",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(amount);
}

export const displayName = (profile) =>
  [profile.givenName, profile.familyName].filter(Boolean).join(" ") || profile.username;
