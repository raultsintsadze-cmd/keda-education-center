export const statusLabel: Record<string, string> = {
  NEW: "ახალი",
  CONTACTED: "დაკავშირებული",
  TEST_SCHEDULED: "ტესტი დანიშნულია",
  ACCEPTED: "მიღებული",
  ENROLLED: "ჩარიცხული",
  COMPLETED: "დასრულებული",
  WAITLIST: "მოლოდინის სია",
  REJECTED: "უარყოფილი",
  CANCELLED: "გაუქმებული",
};

export const intakeLabel: Record<string, string> = {
  DRAFT: "მონახაზი",
  SCHEDULED: "დაგეგმილი",
  OPEN: "ღიაა",
  CLOSED: "დახურულია",
  FULL: "შევსებულია",
};

export const ageBandLabel: Record<string, string> = {
  UNDER_18: "18-მდე",
  AGE_18_35: "18–35",
  AGE_36_PLUS: "36+",
};

export const statusBadge: Record<string, string> = {
  NEW: "badge-ochre",
  CONTACTED: "badge-neutral",
  TEST_SCHEDULED: "badge-neutral",
  ACCEPTED: "badge-open",
  ENROLLED: "badge-open",
  COMPLETED: "badge-neutral",
  WAITLIST: "badge-ochre",
  REJECTED: "badge-closed",
  CANCELLED: "badge-closed",
};

export const intakeBadge: Record<string, string> = {
  DRAFT: "badge-neutral",
  SCHEDULED: "badge-ochre",
  OPEN: "badge-open",
  CLOSED: "badge-closed",
  FULL: "badge-closed",
};

export const fmtAdmin = (d: Date | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("ka-GE", {
        timeZone: "Asia/Tbilisi",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(d)
    : "—";
