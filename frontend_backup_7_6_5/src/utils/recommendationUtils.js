
export const PRIORITY_LABELS = {
  high: "Alta",
  medium: "Media",
  low: "Bassa",
  review: "Da verificare",
  expired: "Scaduto",
  none: "Nessuna"
};

const priorityOrder = {
  expired: 0,
  review: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4
};


export function normalizePriorityResponse(data) {

  const recommendations =
    data?.recommendations ??
    data?.recommendation ??
    data?.reccomendations ??
    data?.reccomendation ??
    data?.reccomandations ??
    data?.reccomandation;

  if (
    !Array.isArray(recommendations) ||
    !Array.isArray(data?.expired_to_review)
  ) {
    console.error(
      "Risposta API raccomandazioni non valida:",
      data
    );

    throw new Error(
      "Formato raccomandazioni per lotto non valido."
    );
  }

  return {
    ...data,

    recommendations,

    recommendations_count:
      data.recommendations_count ??
      data.reccomendations_count ??
      data.reccomandations_count ??
      recommendations.length
  };
}


export function normalizeProductResponse(data) {

  if (!Array.isArray(data?.products)) {
    throw new Error(
      "Formato raccomandazioni per prodotto non valido."
    );
  }

  return data;
}

export function normalizeActionResponse(data) {

  if (
    !Array.isArray(data?.actions) ||
    !Array.isArray(data?.expired_to_review)
  ) {
    throw new Error(
      "Formato raccomandazioni operative non valido."
    );
  }

  return data;
}

export function getRecommendationProductName(item) {

  return (
    item.product_name ??
    (
      typeof item.product === "string"
        ? item.product
        : item.product?.name
    ) ??
    `Prodotto #${item.product_id ?? "N/D"}`
  );
}

export function sortRecommendations(items) {

  return [...items].sort((a, b) => {

    const dateA =
      a.next_expiry_date ??
      a.expiry_date ??
      "9999-12-31";

    const dateB =
      b.next_expiry_date ??
      b.expiry_date ??
      "9999-12-31";

    return (
      (priorityOrder[a.priority] ?? 99) -
      (priorityOrder[b.priority] ?? 99) ||

      dateA.localeCompare(dateB) ||

      getRecommendationProductName(a)
        .localeCompare(
          getRecommendationProductName(b),
          "it"
        )
    );
  });
}

export function getDaysMessage(days) {

  if (
    days == null ||
    !Number.isFinite(Number(days))
  ) {
    return "Scadenza non disponibile";
  }

  const value = Number(days);

  if (value < 0) {
    return Math.abs(value) === 1
      ? "Scaduto da 1 giorno"
      : `Scaduto da ${Math.abs(value)} giorni`;
  }

  if (value === 0) {
    return "Scade oggi";
  }

  if (value === 1) {
    return "Scade domani";
  }

  return `Scade tra ${value} giorni`;
}
