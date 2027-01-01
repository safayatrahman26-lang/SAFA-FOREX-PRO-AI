
exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS"
  };

  const output = (data) => ({
    statusCode: 200,
    headers,
    body: JSON.stringify(data)
  });

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  try {
    const key = process.env.TWELVE_DATA_API_KEY;

    if (!key) {
      return output({
        ok: false,
        error: "API key not configured"
      });
    }

    const params = event.queryStringParameters || {};
    const action = params.action || "health";

    if (action === "health") {
      return output({
        ok: true,
        message: "SAFA Forex API connected"
      });
    }

    if (action !== "signal") {
      return output({ ok: false, error: "Unknown action" });
    }

    const symbol = params.symbol || "EUR/USD";
    const tf = params.tf || "M5";

    const intervals = {
      M1: "1min",
      M5: "5min",
      M15: "15min",
      M30: "30min",
      H1: "1h",
      H4: "4h",
      D1: "1day"
    };

    const interval = intervals[tf];

    if (!interval) {
      return output({ ok: false, error: "Invalid timeframe" });
    }

    const url =
      "https://api.twelvedata.com/time_series?symbol=" +
      encodeURIComponent(symbol) +
      "&interval=" + interval +
      "&outputsize=50&apikey=" + encodeURIComponent(key);

    const response = await fetch(url);
    const data = await response.json();

    if (!data.values) {
      return output({
        ok: false,
        error: data.message || "No market data"
      });
    }

    const closes = data.values
      .map(x => Number(x.close))
      .reverse();

    function ema(values, period) {
      const k = 2 / (period + 1);
      let result = values.slice(0, period)
        .reduce((a, b) => a + b, 0) / period;

      for (let i = period; i < values.length; i++) {
        result = values[i] * k + result * (1 - k);
      }
      return result;
    }

    const e9 = ema(closes, 9);
    const e21 = ema(closes, 21);
    const last = closes[closes.length - 1];

    let signal = "WAIT";

    if (e9 > e21 && last > e9) signal = "BUY";
    if (e9 < e21 && last < e9) signal = "SELL";

    return output({
      ok: true,
      symbol,
      timeframe: tf,
      signal,
      close: last,
      ema9: e9,
      ema21: e21
    });

  } catch (error) {
    return output({
      ok: false,
      error: error.message
    });
  }
};
