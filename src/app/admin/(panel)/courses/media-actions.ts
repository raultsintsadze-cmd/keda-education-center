"use server";

import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bool, i18n, str } from "@/lib/admin-form";
import { revalidatePublic } from "@/lib/intake-sync";
import { deleteCoursePhotoFiles, uploadCoursePhoto } from "@/lib/course-media";
import { getSettingsFresh } from "@/lib/settings";

const back = (courseId: string, q: string) => `/admin/courses/${courseId}?${q}#photos`;

/** One photo per call (the browser shrinks and sends them one by one, below the platform body limit). */
export async function uploadCoursePhotoAction(fd: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  const courseId = str(fd, "courseId");
  const file = fd.get("photo");
  if (!courseId || !(file instanceof File) || file.size === 0) return { ok: false, error: "ფაილი არ არის არჩეული." };
  const course = await db.course.findUnique({ where: { id: courseId }, select: { slug: true } });
  if (!course) return { ok: false, error: "კურსი ვერ მოიძებნა." };
  try {
    const up = await uploadCoursePhoto(course.slug, file);
    const dup = await db.courseMedia.findFirst({ where: { courseId, sourceHash: up.sourceHash } });
    if (dup) {
      await deleteCoursePhotoFiles(up);
      return { ok: false, error: "ეს ფოტო ამ კურსზე უკვე ატვირთულია." };
    }
    const last = await db.courseMedia.aggregate({ where: { courseId }, _max: { sortOrder: true } });
    const m = await db.courseMedia.create({
      data: {
        courseId,
        ...up,
        alt: {},
        // New uploads stay off the public site until staff confirm consent.
        consentConfirmed: bool(fd, "consentConfirmed"),
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    await audit({ userId: user.id, action: "media.upload", entity: "CourseMedia", entityId: m.id, details: { courseId, consent: m.consentConfirmed } });
    revalidatePublic();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "ატვირთვა ვერ მოხერხდა." };
  }
}

export async function saveCoursePhoto(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const m = await db.courseMedia.findUniqueOrThrow({ where: { id } });
  const consentConfirmed = bool(fd, "consentConfirmed");
  await db.courseMedia.update({ where: { id }, data: { alt: i18n(fd, "alt") ?? {}, consentConfirmed } });
  await audit({ userId: user.id, action: "media.update", entity: "CourseMedia", entityId: id, details: consentConfirmed !== m.consentConfirmed ? { consentConfirmed } : undefined });
  revalidatePublic();
  redirect(back(m.courseId, "ok=photo"));
}

export async function setCoursePhotoCover(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const m = await db.courseMedia.findUniqueOrThrow({ where: { id } });
  await db.$transaction([
    db.courseMedia.updateMany({ where: { courseId: m.courseId }, data: { isCover: false } }),
    db.courseMedia.update({ where: { id }, data: { isCover: true } }),
  ]);
  await audit({ userId: user.id, action: "media.cover", entity: "CourseMedia", entityId: id });
  revalidatePublic();
  redirect(back(m.courseId, "ok=photo"));
}

export async function moveCoursePhoto(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const m = await db.courseMedia.findUniqueOrThrow({ where: { id } });
  const list = await db.courseMedia.findMany({ where: { courseId: m.courseId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (j >= 0 && j < list.length) {
    [list[i], list[j]] = [list[j], list[i]];
    await db.$transaction(list.map((x, n) => db.courseMedia.update({ where: { id: x.id }, data: { sortOrder: n } })));
    await audit({ userId: user.id, action: "media.reorder", entity: "CourseMedia", entityId: id, details: { to: j } });
    revalidatePublic();
  }
  redirect(back(m.courseId, "ok=photo"));
}

export async function deleteCoursePhoto(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const m = await db.courseMedia.findUniqueOrThrow({ where: { id } });
  await db.courseMedia.delete({ where: { id } });
  await deleteCoursePhotoFiles(m);
  const settings = await getSettingsFresh();
  if (settings.heroMediaId === id) {
    await db.setting.upsert({ where: { key: "heroMediaId" }, create: { key: "heroMediaId", value: "" }, update: { value: "" } });
    revalidateTag("settings", "max");
  }
  await audit({ userId: user.id, action: "media.delete", entity: "CourseMedia", entityId: id, details: { courseId: m.courseId } });
  revalidatePublic();
  redirect(back(m.courseId, "ok=photo-deleted"));
}

/** Uses this photo as the home page hero, or clears the choice (back to the illustration). */
export async function setHeroPhoto(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const clear = bool(fd, "clear");
  const m = await db.courseMedia.findUniqueOrThrow({ where: { id } });
  const value = clear ? "" : id;
  await db.setting.upsert({ where: { key: "heroMediaId" }, create: { key: "heroMediaId", value }, update: { value } });
  revalidateTag("settings", "max");
  await audit({ userId: user.id, action: clear ? "media.hero.clear" : "media.hero", entity: "CourseMedia", entityId: id });
  revalidatePublic();
  redirect(back(m.courseId, "ok=photo"));
}
