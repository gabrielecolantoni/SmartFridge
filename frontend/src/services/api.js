
const API_BASE_URL = "/api";

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function formatErrorDetail(detail) {
  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.join(".")
          : "Richiesta";

        return `${field}: ${item.msg || "Valore non valido"}`;
      })
      .join("; ");
  }

  return detail
    ? JSON.stringify(detail)
    : "Errore sconosciuto";
}

export async function apiRequest(path, options = {}) {
  const { body, headers, ...rest } = options;

  const requestOptions = {
    ...rest,
    headers: { ...headers }
  };

  if (body !== undefined) {
    requestOptions.body = JSON.stringify(body);
    requestOptions.headers["Content-Type"] =
      "application/json";
  }

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${path}`,
      requestOptions
    );
  } catch (error) {
    throw new ApiError(
      `Impossibile contattare SmartFridge: ${error.message}`,
      0
    );
  }

  const contentType =
    response.headers.get("content-type") || "";

  let data = null;

  if (response.status !== 204) {
    if (contentType.includes("application/json")) {
      try {
        data = await response.json();
      } catch {
        throw new ApiError(
          "Il server ha restituito un JSON non valido.",
          response.status
        );
      }
    } else {
      data = await response.text();
    }
  }

  if (!response.ok) {
    const detail =
      data && typeof data === "object"
        ? data.detail
        : data;

    throw new ApiError(
      formatErrorDetail(detail) ||
        `Errore HTTP ${response.status}`,
      response.status,
      data
    );
  }

  return data;
}
