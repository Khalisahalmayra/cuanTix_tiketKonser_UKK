const supabase = require("../config/database");
const midtrans = require("../services/midtrans");

function getRowLabel(rowIndex) {
  if (rowIndex < 26) {
    return String.fromCharCode(65 + rowIndex);
  }
  const first = String.fromCharCode(64 + Math.floor(rowIndex / 26));
  const second = String.fromCharCode(65 + (rowIndex % 26));
  return `${first}${second}`;
}

function formatSeatCode(zone, rowIndex, colIndex) {
  const rowLetter = getRowLabel(rowIndex);
  const colNum = colIndex + 1;
  const prefix = String(zone?.rowPrefix || "").trim().toUpperCase();

  if (!prefix || prefix === "A") {
    return `${rowLetter}${colNum}`;
  }
  return `${prefix}${rowLetter}${colNum}`;
}

function buildValidSeatCodesForZone(zone) {
  if (!zone || zone.type !== "seated" || zone.isNumbered === false) {
    return new Map();
  }

  const rows = Math.max(1, Math.min(30, Number(zone.rows) || 4));
  const cols = Math.max(1, Math.min(40, Number(zone.cols) || 10));
  const validMap = new Map();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const code = formatSeatCode(zone, r, c);
      validMap.set(code.toUpperCase(), code);
    }
  }
  return validMap;
}

function getInteractiveZones(seatingLayout) {
  if (
    !seatingLayout ||
    seatingLayout.image_url ||
    !Array.isArray(seatingLayout.zones) ||
    seatingLayout.zones.length === 0
  ) {
    return [];
  }
  return seatingLayout.zones;
}

function doesZoneMatchTicketName(zone, ticketName) {
  const target = String(ticketName || "").trim().toLowerCase();
  if (!target) return false;
  const zTicket = String(zone?.ticketName || "").trim().toLowerCase();
  const zName = String(zone?.name || "").trim().toLowerCase();
  return zTicket === target || (!zTicket && zName === target);
}

function getNumberedZonesForTicket(zones, ticketName) {
  return zones.filter(
    (z) =>
      doesZoneMatchTicketName(z, ticketName) &&
      z.type === "seated" &&
      z.isNumbered !== false
  );
}

function validateAndNormalizeOrderSeats({ event, items, ticketTypes }) {
  const zones = getInteractiveZones(event?.seating_layout);
  const seenSeats = new Set();
  const seatsByItemIndex = new Map();

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const ticketType = ticketTypes.find(
      (t) => Number(t.id) === Number(item.ticket_type_id)
    );
    const qty = Number(item.quantity);
    const rawSeats = item.selected_seats;
    const hasProvidedSeats = Array.isArray(rawSeats) && rawSeats.length > 0;

    if (rawSeats !== undefined && !Array.isArray(rawSeats)) {
      return {
        ok: false,
        status: 400,
        message: "Format selected_seats tidak valid.",
      };
    }

    const numberedZones = ticketType
      ? getNumberedZonesForTicket(zones, ticketType.name)
      : [];

    if (numberedZones.length === 0) {
      if (hasProvidedSeats) {
        return {
          ok: false,
          status: 400,
          message: `Kategori "${ticketType?.name || "Tiket"}" tidak menggunakan pemilihan kursi bernomor.`,
        };
      }
      seatsByItemIndex.set(idx, []);
      continue;
    }

    if (!Array.isArray(rawSeats) || rawSeats.length !== qty) {
      return {
        ok: false,
        status: 400,
        message: `Kategori "${ticketType.name}" memerlukan tepat ${qty} kursi bernomor yang dipilih.`,
      };
    }

    const normalizedForItem = [];
    for (const s of rawSeats) {
      if (!s || typeof s !== "object") {
        return {
          ok: false,
          status: 400,
          message: "Data kursi terpilih tidak valid.",
        };
      }

      const rawZoneId = String(s.zone_id ?? s.zoneId ?? "").trim();
      const rawSection = String(s.section ?? "").trim();
      const rawSeatCode = String(s.seat_code ?? s.seat ?? "").trim();

      if (!rawZoneId || !rawSection || !rawSeatCode) {
        return {
          ok: false,
          status: 400,
          message: "Setiap kursi wajib menyertakan zone_id, section, dan seat_code.",
        };
      }

      const matchedZone = numberedZones.find((z) => z.id === rawZoneId);
      if (!matchedZone) {
        return {
          ok: false,
          status: 400,
          message: `Zona "${rawSection}" tidak valid untuk kategori tiket "${ticketType.name}".`,
        };
      }

      if (matchedZone.name.trim().toLowerCase() !== rawSection.toLowerCase()) {
        return {
          ok: false,
          status: 400,
          message: `Nama section "${rawSection}" tidak sesuai dengan zona "${matchedZone.name}".`,
        };
      }

      const validSeatCodes = buildValidSeatCodesForZone(matchedZone);
      const canonicalSeat = validSeatCodes.get(rawSeatCode.toUpperCase());
      if (!canonicalSeat) {
        return {
          ok: false,
          status: 400,
          message: `Kode kursi "${rawSeatCode}" tidak tersedia pada zona "${matchedZone.name}".`,
        };
      }

      const dedupeKey = `${matchedZone.name.toLowerCase()}::${canonicalSeat.toUpperCase()}`;
      if (seenSeats.has(dedupeKey)) {
        return {
          ok: false,
          status: 400,
          message: `Kursi ${canonicalSeat} pada zona "${matchedZone.name}" dipilih lebih dari satu kali.`,
        };
      }
      seenSeats.add(dedupeKey);

      normalizedForItem.push({
        zone_id: matchedZone.id,
        section: matchedZone.name,
        seat_code: canonicalSeat,
      });
    }

    seatsByItemIndex.set(idx, normalizedForItem);
  }

  return { ok: true, seatsByItemIndex };
}

function isUniqueSeatConstraintError(error) {
  if (!error) return false;
  const msg = String(error.message || "").toLowerCase();
  const details = String(error.details || "").toLowerCase();
  return (
    error.code === "23505" ||
    msg.includes("uq_seat_reservations_active_seat") ||
    msg.includes("duplicate key") ||
    details.includes("uq_seat_reservations_active_seat")
  );
}

async function releaseOrderSeatReservations(orderId) {
  if (!orderId) return;
  const { error } = await supabase
    .from("seat_reservations")
    .update({ status: "released" })
    .eq("order_id", orderId)
    .eq("status", "held");

  if (error) {
    console.warn("[Release Seat Reservations Warning]:", error.message);
  }
}

async function cleanupExpiredHeldReservationsForEvent({
  eventId,
  onPaidOrder,
  onOrderExpired,
}) {
  if (!eventId) return;
  const nowIso = new Date().toISOString();

  const { data: expiredHolds, error } = await supabase
    .from("seat_reservations")
    .select("order_id")
    .eq("event_id", eventId)
    .eq("status", "held")
    .lte("expires_at", nowIso);

  if (error || !expiredHolds || expiredHolds.length === 0) {
    return;
  }

  const orderIds = [...new Set(expiredHolds.map((h) => h.order_id).filter(Boolean))];
  if (orderIds.length === 0) return;

  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id, order_code, user_id, total_amount, status, expires_at")
    .in("id", orderIds);

  if (ordersError || !orders) return;

  for (const order of orders) {
    if (order.status === "paid") {
      if (typeof onPaidOrder === "function") {
        await onPaidOrder(order);
      } else {
        await supabase
          .from("seat_reservations")
          .update({ status: "booked", expires_at: null })
          .eq("order_id", order.id)
          .eq("status", "held");
      }
      continue;
    }

    if (order.status === "cancelled" || order.status === "expired") {
      await releaseOrderSeatReservations(order.id);
      continue;
    }

    if (order.status === "pending") {
      const orderExpired =
        !order.expires_at ||
        new Date(order.expires_at).getTime() <= Date.now();
      if (!orderExpired) continue;

      let paidInMidtrans = false;
      if (midtrans.isConfigured()) {
        try {
          const mtStatus = await midtrans.checkTransactionStatus(order.order_code);
          if (mtStatus) {
            const mapped = midtrans.mapMidtransStatus(
              mtStatus.transaction_status,
              mtStatus.fraud_status
            );
            const paidAmount = Number(mtStatus.gross_amount);
            const orderAmount = Number(order.total_amount);
            const validAmount =
              Number.isFinite(paidAmount) &&
              Number.isFinite(orderAmount) &&
              Math.round(paidAmount) === Math.round(orderAmount);

            if (mapped === "paid" && validAmount) {
              paidInMidtrans = true;
              if (typeof onPaidOrder === "function") {
                await onPaidOrder(order, mtStatus.payment_type || "midtrans");
              } else {
                await supabase
                  .from("seat_reservations")
                  .update({ status: "booked", expires_at: null })
                  .eq("order_id", order.id)
                  .eq("status", "held");
              }
            }
          }
        } catch (err) {
          console.warn("[Expired Hold Midtrans Check Warning]:", err.message);
        }
      }

      if (!paidInMidtrans) {
        const { data: updatedOrder } = await supabase
          .from("orders")
          .update({ status: "expired" })
          .eq("id", order.id)
          .eq("status", "pending")
          .select("id")
          .maybeSingle();

        if (updatedOrder) {
          await releaseOrderSeatReservations(order.id);
          if (typeof onOrderExpired === "function") {
            await onOrderExpired(order);
          }
        }
      }
    }
  }
}

async function getActiveBookedSeatsForEvent(eventId) {
  if (!eventId) return [];
  await cleanupExpiredHeldReservationsForEvent({ eventId });

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("seat_reservations")
    .select("section, seat_code, ticket_type_id, status, expires_at")
    .eq("event_id", eventId)
    .in("status", ["held", "booked"]);

  if (error || !data) {
    if (error) {
      console.warn("[Get Active Booked Seats Warning]:", error.message);
    }
    return [];
  }

  return data
    .filter(
      (r) =>
        r.status === "booked" ||
        (r.status === "held" && (!r.expires_at || r.expires_at > nowIso))
    )
    .map((r) => ({
      section: r.section,
      seat: r.seat_code,
      ticket_type_id: r.ticket_type_id,
    }));
}

module.exports = {
  formatSeatCode,
  buildValidSeatCodesForZone,
  getInteractiveZones,
  validateAndNormalizeOrderSeats,
  isUniqueSeatConstraintError,
  releaseOrderSeatReservations,
  cleanupExpiredHeldReservationsForEvent,
  getActiveBookedSeatsForEvent,
};
