export const DELIVERY_TIME_SLOTS = [
  { id: "morning", label: "Morning", window: "08:00 – 12:00" },
  { id: "afternoon", label: "Afternoon", window: "12:00 – 16:00" },
  { id: "evening", label: "Evening", window: "16:00 – 19:00" },
] as const;

export type DeliveryTimeSlotId = (typeof DELIVERY_TIME_SLOTS)[number]["id"];

export type DeliveryTimeSlot = {
  id: string;
  label: string;
  window: string;
};

/** How far ahead a customer may request a delivery date. */
export const DELIVERY_SCHEDULE_MAX_DAYS = 14;

export function getDeliveryTimeSlots(): DeliveryTimeSlot[] {
  return DELIVERY_TIME_SLOTS.map((slot) => ({ ...slot }));
}

export function findDeliveryTimeSlot(id: string | null | undefined): DeliveryTimeSlot | null {
  if (!id) return null;
  const slot = DELIVERY_TIME_SLOTS.find((entry) => entry.id === id);
  return slot ? { ...slot } : null;
}

export function formatDeliverySchedule(
  slotId: string | null | undefined,
  preferredDate: string | null | undefined,
): string {
  const slot = findDeliveryTimeSlot(slotId);
  const parts: string[] = [];
  if (slot) parts.push(`${slot.label} (${slot.window})`);
  if (preferredDate) parts.push(preferredDate);
  return parts.join(", ");
}
