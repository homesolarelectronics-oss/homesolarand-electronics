import { describe, expect, it } from "vitest";
import {
  DELIVERY_SCHEDULE_MAX_DAYS,
  DELIVERY_TIME_SLOTS,
  findDeliveryTimeSlot,
  formatDeliverySchedule,
} from "@/lib/delivery-slots";
import { validateDeliverySchedule } from "@/lib/delivery";
import { zonedCalendarDate } from "@/lib/time";

function dateKey(offsetDays: number) {
  const date = zonedCalendarDate(new Date());
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

describe("delivery time slots", () => {
  it("finds a configured slot and formats the schedule", () => {
    const slot = DELIVERY_TIME_SLOTS[0];
    expect(findDeliveryTimeSlot(slot.id)).toEqual(slot);
    expect(findDeliveryTimeSlot("unknown")).toBeNull();
    expect(formatDeliverySchedule(slot.id, "2026-01-05")).toBe(
      `${slot.label} (${slot.window}), 2026-01-05`,
    );
    expect(formatDeliverySchedule("", "")).toBe("");
  });

  it("accepts an empty schedule and a valid slot and date", () => {
    expect(validateDeliverySchedule("", "")).toEqual({
      ok: true,
      slot: null,
      preferredDate: "",
    });
    const result = validateDeliverySchedule("morning", dateKey(2));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.slot?.id).toBe("morning");
      expect(result.preferredDate).toBe(dateKey(2));
    }
  });

  it("rejects unknown slots and out-of-range dates", () => {
    const unknown = validateDeliverySchedule("midnight", "");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.field).toBe("delivery.timeSlot");

    const past = validateDeliverySchedule("", dateKey(-1));
    expect(past.ok).toBe(false);
    if (!past.ok) expect(past.field).toBe("delivery.preferredDate");

    const tooFar = validateDeliverySchedule("", dateKey(DELIVERY_SCHEDULE_MAX_DAYS + 1));
    expect(tooFar.ok).toBe(false);

    const invalid = validateDeliverySchedule("", "2026-02-31");
    expect(invalid.ok).toBe(false);
  });
});
