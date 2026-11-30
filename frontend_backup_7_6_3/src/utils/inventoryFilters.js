
function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getExpiryStatus(expiryDate, warningDays = 7) {
  if (!expiryDate) {
    return "no_expiry";
  }

  const now = new Date();
  const today = localDateString(now);

  const warningDate = new Date(now);
  warningDate.setDate(warningDate.getDate() + warningDays);

  const warningLimit = localDateString(warningDate);

  if (expiryDate < today) {
    return "expired";
  }

  if (expiryDate === today) {
    return "expiring_today";
  }

  if (expiryDate <= warningLimit) {
    return "expiring_soon";
  }

  return "ok";
}

export function filterInventory(
  batches,
  {
    search = "",
    location = "all",
    expiryStatus = "all",
    showEmpty = false,
    sortBy = "expiry_asc"
  } = {}
) {
  const query = search.trim().toLowerCase();

  const filtered = batches.filter(batch => {

    // Escludiamo i lotti esauriti
    if (
      !showEmpty &&
      Number(batch.quantity_remaining) <= 0
    ) {
      return false;
    }

    // Ricerca per nome o barcode
    const name = String(
      batch.product ?? ""
    ).toLowerCase();

    const barcode = String(
      batch.barcode ?? ""
    ).toLowerCase();

    if (
      query &&
      !name.includes(query) &&
      !barcode.includes(query)
    ) {
      return false;
    }

    // Filtro posizione
    if (
      location !== "all" &&
      batch.location !== location
    ) {
      return false;
    }

    // Filtro scadenza
    if (
      expiryStatus !== "all" &&
      getExpiryStatus(batch.expiry_date) !== expiryStatus
    ) {
      return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    switch (sortBy) {

      case "name_asc":
        return String(a.product ?? "").localeCompare(
          String(b.product ?? ""),
          "it"
        );

      case "name_desc":
        return String(b.product ?? "").localeCompare(
          String(a.product ?? ""),
          "it"
        );

      case "quantity_asc":
        return (
          String(a.unit).localeCompare(String(b.unit)) ||
          Number(a.quantity_remaining) -
          Number(b.quantity_remaining)
        );

      case "quantity_desc":
        return (
          String(a.unit).localeCompare(String(b.unit)) ||
          Number(b.quantity_remaining) -
          Number(a.quantity_remaining)
        );

      case "expiry_desc":
        if (!a.expiry_date) return b.expiry_date ? 1 : 0;
        if (!b.expiry_date) return -1;

        return b.expiry_date.localeCompare(a.expiry_date);

      case "expiry_asc":
      default:
        if (!a.expiry_date) return b.expiry_date ? 1 : 0;
        if (!b.expiry_date) return -1;

        return a.expiry_date.localeCompare(b.expiry_date);
    }
  });
}
