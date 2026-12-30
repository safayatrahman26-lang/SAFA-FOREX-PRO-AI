export async function getForexData(pair = "EUR/USD") {
  return {
    status: "API_NOT_CONNECTED",
    pair,
    message: "Secure API connection pending"
  };
}
