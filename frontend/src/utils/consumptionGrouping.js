
export function getEventId(event) {
  return (
    event.event_id ??
    event.consumption_id ??
    event.id
  );
}

export function getProductName(event) {
  return (
    event.product_name ??
    (
      typeof event.product === "string"
        ? event.product
        : event.product?.name
    ) ??
    `${event.product_id ?? "N/D"}`
  );
}

function getOperationStatus(events) {
  const cancelled = events.filter(
    event => event.is_cancelled === true
  ).length;

  const active = events.filter(
    event => event.is_cancelled === false
  ).length;

  if (active + cancelled !== events.length) {
    return "unknown";
  }

  if (cancelled === events.length) {
    return "cancelled";
  }

  if (cancelled > 0) {
    return "partially_cancelled";
  }

  return "active";
}

function sumNutrition(events) {
  const fields = [
    "kcal",
    "protein",
    "carbs",
    "fat"
  ];

  const totals = {};

  for (const field of fields) {
    const values = events.map(event => {
      const nutrition = event.nutrition ?? event;
      return nutrition[field];
    });

    const allValid = values.every(value =>
      value != null &&
      Number.isFinite(Number(value))
    );

    totals[field] = allValid
      ? values.reduce(
          (sum, value) => sum + Number(value),
          0
        )
      : null;
  }

  return totals;
}

export function groupConsumptions(events) {
  const groups = new Map();

  for (const event of events) {

    const isFefo = Boolean(event.operation_id);

    const key = isFefo
      ? `fefo-${event.operation_id}`
      : `manual-${getEventId(event)}`;

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        type: isFefo ? "fefo" : "manual",
        operation_id: event.operation_id ?? null,
        product_id: event.product_id,
        product: getProductName(event),
        unit: event.unit,
        consumed_at: event.consumed_at,
        events: []
      });
    }

    const group = groups.get(key);

    group.events.push(event);

    if (
      new Date(event.consumed_at) >
      new Date(group.consumed_at)
    ) {
      group.consumed_at = event.consumed_at;
    }
  }

  return Array.from(groups.values())
    .map(group => {

      const activeEvents = group.events.filter(
        event => event.is_cancelled === false
      );

      const cancelledEvents = group.events.filter(
        event => event.is_cancelled === true
      );

      const originalQuantity = group.events.reduce(
        (sum, event) =>
          sum + Number(event.quantity),
        0
      );

      const activeQuantity = activeEvents.reduce(
        (sum, event) =>
          sum + Number(event.quantity),
        0
      );

      const status = getOperationStatus(
        group.events
      );

      return {
        ...group,

        status,

        quantity_consumed: originalQuantity,

        quantity_active:
          status === "unknown"
            ? null
            : activeQuantity,

        total_events: group.events.length,

        active_events: activeEvents.length,

        cancelled_events: cancelledEvents.length,

        batches_used: new Set(
          group.events.map(event => event.batch_id)
        ).size,

        nutrition:
          status === "unknown"
            ? {
                kcal: null,
                protein: null,
                carbs: null,
                fat: null
              }
            : sumNutrition(activeEvents)
      };
    })
    .sort((a, b) =>
      new Date(b.consumed_at) -
      new Date(a.consumed_at)
    );
}
