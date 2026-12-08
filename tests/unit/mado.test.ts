import { describe, expect, it } from "vitest";
import { groupFacts } from "@/lib/mado/knowledge";
import { computeIntake } from "@/lib/intake";
import type { CourseWithGroups, GroupWithIntake } from "@/lib/catalog";

const course = { slug: "english", title: { ka: "ინგლისური ენა", en: "English" } } as unknown as CourseWithGroups;

function group(over: Partial<GroupWithIntake>, reserved = 0): GroupWithIntake {
  const g = {
    id: "g1",
    label: { ka: "აბიტურიენტები" },
    feeMonthly: 125,
    timetable: { ka: "ორშ/ოთხ 16:00" },
    startDate: new Date("2027-02-01T00:00:00Z"),
    capacity: 10,
    intakeState: "OPEN",
    regOpensAt: null,
    regClosesAt: null,
    minGrade: 11,
    maxGrade: 12,
    venue: null,
    instructor: null,
    sessionLengthMin: 80,
    requiresPlacementTest: true,
    ...over,
  } as unknown as GroupWithIntake;
  return { ...g, intake: computeIntake(g, reserved) };
}

describe("Mado grounding follows the live registration state", () => {
  it("open group: fee, timetable and a registration link", () => {
    const f = groupFacts(course, group({}), "ka");
    expect(f.feeMonthlyGEL).toBe(125);
    expect(f.status).toBe("რეგისტრაცია ღიაა");
    expect(f.registerLink).toBe("/ka/register?group=g1");
  });
  it("scheduled group: opening date, no registration link", () => {
    const f = groupFacts(course, group({ intakeState: "SCHEDULED", regOpensAt: new Date(Date.now() + 864e5 * 10) }), "ka");
    expect(f.status).toContain("ჯერ არ გახსნილა");
    expect(f.opensAt).toBeTruthy();
    expect(f.registerLink).toBeNull();
  });
  it("closed by admin: reported as closed immediately", () => {
    const f = groupFacts(course, group({ intakeState: "CLOSED" }), "en");
    expect(f.status).toBe("registration closed");
    expect(f.registerLink).toBeNull();
  });
  it("full group: waitlist", () => {
    const f = groupFacts(course, group({}, 10), "en");
    expect(f.status).toContain("waitlist");
    expect(f.seatsLeft).toBe(0);
  });
});
