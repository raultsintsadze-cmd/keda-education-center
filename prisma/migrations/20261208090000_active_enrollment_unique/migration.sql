-- One active enrollment per verified learner and group (spec ?4).
CREATE UNIQUE INDEX "Enrollment_active_learner_group_key"
  ON "Enrollment" ("learnerId", "groupId")
  WHERE "learnerId" IS NOT NULL AND "status" NOT IN ('REJECTED', 'CANCELLED');
