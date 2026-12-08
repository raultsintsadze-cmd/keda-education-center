/**
 * Intake state of a course group (section A).
 * The admin picks a mode (DRAFT / SCHEDULED / OPEN / CLOSED) and optional open/close times.
 * The public state is computed at request time, so groups open and close exactly on schedule
 * without depending on a cron job. FULL is derived from capacity.
 */
export type PublicIntake = "DRAFT" | "SCHEDULED" | "OPEN" | "CLOSED" | "FULL";

export interface IntakeInput {
  intakeState: "DRAFT" | "SCHEDULED" | "OPEN" | "CLOSED";
  regOpensAt: Date | null;
  regClosesAt: Date | null;
  capacity: number | null;
  startDate: Date | null;
  timetable: unknown;
}

export interface IntakeResult {
  state: PublicIntake;
  /** True when time-based state says OPEN (ignoring capacity). */
  windowOpen: boolean;
  seatsLeft: number | null;
  opensAt: Date | null;
  closesAt: Date | null;
}

export function computeIntake(g: IntakeInput, reservedSeats: number, now: Date = new Date()): IntakeResult {
  const seatsLeft = g.capacity == null ? null : Math.max(0, g.capacity - reservedSeats);
  let base: "DRAFT" | "SCHEDULED" | "OPEN" | "CLOSED";
  const closedByTime = g.regClosesAt != null && now >= g.regClosesAt;

  switch (g.intakeState) {
    case "DRAFT":
      base = "DRAFT";
      break;
    case "CLOSED":
      base = "CLOSED";
      break;
    case "OPEN":
      base = closedByTime ? "CLOSED" : "OPEN";
      break;
    case "SCHEDULED":
      if (!g.regOpensAt) base = "SCHEDULED";
      else if (now < g.regOpensAt) base = "SCHEDULED";
      else base = closedByTime ? "CLOSED" : "OPEN";
      break;
  }
  const windowOpen = base === "OPEN";
  const state: PublicIntake = windowOpen && seatsLeft === 0 ? "FULL" : base;
  return { state, windowOpen, seatsLeft, opensAt: g.regOpensAt, closesAt: g.regClosesAt };
}

/** Fields that must be filled before a group may be opened. Returns the missing field keys. */
export function missingForOpening(g: Pick<IntakeInput, "startDate" | "timetable" | "capacity">): string[] {
  const missing: string[] = [];
  if (!g.startDate) missing.push("startDate");
  const tt = g.timetable as Record<string, string> | null | undefined;
  if (!tt || !tt.ka || !String(tt.ka).trim()) missing.push("timetable");
  if (g.capacity == null || g.capacity <= 0) missing.push("capacity");
  return missing;
}

export const missingLabelsKa: Record<string, string> = {
  startDate: "კურსის დაწყების თარიღი",
  timetable: "ცხრილი (ქართულად)",
  capacity: "ადგილების რაოდენობა",
};

/** Statuses that reserve a seat. */
export const SEAT_STATUSES = ["ACCEPTED", "ENROLLED"] as const;
