import { expect, it } from "vitest";
import { registrationSchema } from "@/lib/validation";

it("step-2 style validation reports guardian rules for minors even with empty selects", () => {
  const r = registrationSchema.safeParse({
    groupIds: ["g1"],
    waitlistGroupIds: [],
    locale: "ka",
    idempotencyKey: "abcdefgh-1",
    guardianConsent: false,
    consent: true,
    website: "",
    firstName: "ტესტი",
    lastName: "სინთ",
    phone: "599000009",
    email: "",
    ageBand: "UNDER_18",
    grade: "",
    settlementId: "__other",
    settlementOther: "აგარა",
    guardianName: "",
    guardianPhone: "",
    gender: "",
    idpStatus: "",
    heardFrom: "",
    comment: "",
  });
  const paths = r.success ? [] : r.error.issues.map((i) => String(i.path[0]));
  expect(paths).toEqual(expect.arrayContaining(["guardianName", "guardianPhone", "guardianConsent"]));
});
