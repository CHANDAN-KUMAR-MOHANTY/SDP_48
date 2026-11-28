const routes = {
  contractor: "/contractorservice/api",
  equipment: "/equipmentservice/api",
  rentals: "/rentalservice/api",
  dispatch: "/dispatchservice/api",
  notifications: "/notificationservice/api/notifications",
  payments: "/paymentservice/api/payments",
};

export async function request(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the API gateway. Check that the services and gateway are running on port 8000.");
  }

  const raw = await response.text();
  let result = raw;
  try {
    result = JSON.parse(raw);
  } catch {
    // Keep non-JSON responses, such as the HTML receipt, as text.
  }
  if (typeof result === "string") {
    try {
      result = JSON.parse(result);
    } catch {
      // The gateway serializes downstream JSON as a JSON string.
    }
  }

  if (!response.ok || (result && typeof result === "object" && Number(result.code) >= 400)) {
    const message = result?.message || result?.status || `Request failed (${response.status})`;
    throw new Error(message);
  }
  return result;
}

export const endpoints = routes;
