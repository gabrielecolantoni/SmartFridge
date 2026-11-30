
function getProductKey(batch) {
  if (batch.product_id != null) {
    return `product-${batch.product_id}`;
  }

  if (batch.barcode) {
    return `barcode-${batch.barcode}`;
  }

  return `batch-${batch.batch_id}`;
}

export function groupInventory(batches) {
  const groups = new Map();

  for (const batch of batches) {
    const key = getProductKey(batch);

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        product_id: batch.product_id ?? null,
        product: batch.product,
        barcode: batch.barcode ?? null,
        batches: [],
        quantities: {},
        locations: new Set(),
        total_batches: 0,
        active_batches: 0,
        empty_batches: 0,
        next_expiry_date: null
      });
    }

    const group = groups.get(key);

    const quantity = Number(batch.quantity_remaining);
    const unit = batch.unit;

    // Aggiungiamo il lotto al gruppo
    group.batches.push(batch);
    group.total_batches += 1;

    // Registriamo la posizione
    if (batch.location) {
      group.locations.add(batch.location);
    }

    // Inizializziamo la quantità per unità
    if (!(unit in group.quantities)) {
      group.quantities[unit] = 0;
    }

    if (quantity > 0) {
      group.active_batches += 1;

      group.quantities[unit] += quantity;

      // Individuiamo la scadenza più vicina
      if (
        batch.expiry_date &&
        (
          !group.next_expiry_date ||
          batch.expiry_date < group.next_expiry_date
        )
      ) {
        group.next_expiry_date = batch.expiry_date;
      }

    } else {
      group.empty_batches += 1;
    }
  }

  return Array.from(groups.values()).map(group => ({
    ...group,
    locations: Array.from(group.locations).sort()
  }));
}
