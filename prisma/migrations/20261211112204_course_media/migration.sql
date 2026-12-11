-- CreateTable
CREATE TABLE "CourseMedia" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "avifUrl" TEXT,
    "thumbUrl" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "blurDataUrl" TEXT,
    "alt" JSONB NOT NULL,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "consentConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "sourceHash" TEXT,
    "seedKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CourseMedia_seedKey_key" ON "CourseMedia"("seedKey");

-- CreateIndex
CREATE INDEX "CourseMedia_courseId_sortOrder_idx" ON "CourseMedia"("courseId", "sortOrder");

-- AddForeignKey
ALTER TABLE "CourseMedia" ADD CONSTRAINT "CourseMedia_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Approved course photos (2026-12-11). Files are in Vercel Blob; originals are not in git.
-- Guarded: rows are added only if missing, for courses that exist.
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-inglisuri-ena-03', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/inglisuri-ena/inglisuri-ena-03-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/inglisuri-ena/inglisuri-ena-03-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/inglisuri-ena/inglisuri-ena-03-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRnQAAABXRUJQVlA4IGgAAAAQAgCdASoQAAwAA4BaJYwC7AYww3nx1tgAAP60AOssOZbERTQfPEUz9Lc3ZeFVCQsWiJmb53byHiz/RVTGYDViyQ+M7yPGUWmML3t5PoMQugCbSbdBtFMczeseT927mkiZT63BQwAAAA==', '{"ka":"ინგლისური ენის გაკვეთილი: მსმენელები სამუშაო ფურცლებზე წერენ","en":"English lesson: learners writing on worksheets","de":"Englischunterricht: Lernende schreiben auf Arbeitsblättern"}'::jsonb, true, 0, true, '674e8ac3b8bae1fe43ab369ec926d1dda13baf73b282fdc89215c405a2b2d0da', 'photo-inglisuri-ena-03', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'inglisuri-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-inglisuri-ena-01', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/inglisuri-ena/inglisuri-ena-01-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/inglisuri-ena/inglisuri-ena-01-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/inglisuri-ena/inglisuri-ena-01-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAAAQAgCdASoQAAwAA4BaJQBadCPoIap9dEkAAP6YJEX640/z1VbAKrr5I55CKHCFRHWcZRBVLynqzo2zLT4Z/FxO35ZnFA1pziSVuw5JiNFNiuqzXcUMT1gwChfMYtyLdcAAAA==', '{"ka":"ინგლისური ენის გაკვეთილი საკლასო ოთახში, მასწავლებელი პროექტორთან","en":"English lesson in the classroom, with the teacher at the projector","de":"Englischunterricht im Kursraum, die Lehrkraft am Beamer"}'::jsonb, false, 1, true, '9dfd4df2c517944fc5776be9c39e5defb7cb7e3c445962b49a40d218f17d3a31', 'photo-inglisuri-ena-01', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'inglisuri-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-matematika-02', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/matematika/matematika-02-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/matematika/matematika-02-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/matematika/matematika-02-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRmoAAABXRUJQVlA4IF4AAAAQAgCdASoQAAwAA4BaJYwCw7DJ/UMbV/QAAP7rVuG4jIIVEsD+ok4DqVw3zHLB0ZxvH3x9REIM6wDGvfWorZTukLQ+w3ZJX4k7LMk2YRcBIkT+tUo6q9Yc7LQJABAA', '{"ka":"მათემატიკის გაკვეთილი: მასწავლებელი დაფასთან გრაფიკებს ხსნის","en":"Maths lesson: the teacher explains graphs at the flip chart","de":"Mathematikunterricht: Die Lehrkraft erklärt Graphen am Flipchart"}'::jsonb, true, 0, true, 'c33dfeaf5ca846da57774c2d092f237d4f42e228a6ff32bb7dd035b62358cb68', 'photo-matematika-02', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'matematika'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-matematika-01', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/matematika/matematika-01-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/matematika/matematika-01-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/matematika/matematika-01-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRmQAAABXRUJQVlA4IFgAAADQAQCdASoQAAwAA4BaJQBOgBSTECwR4AD+4UC9Xnoq6xyPOmF0XO+4wfM5gfwFuqvoglsqZV7FvFJf/ShdLpgAioOri5fP3pyAhLDOQEpuPGHczu3uQAAA', '{"ka":"მათემატიკის გაკვეთილი: მსმენელები მასწავლებლის ახსნას უსმენენ","en":"Maths lesson: learners follow the teacher''s explanation","de":"Mathematikunterricht: Lernende folgen der Erklärung der Lehrkraft"}'::jsonb, false, 1, true, 'b69b8c729b0450a66c9ce52b80c6765b1317be93847195ee1544e2c3d7bdb03d', 'photo-matematika-01', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'matematika'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-qartuli-ena-04', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-04-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-04-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-04-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAAAwAgCdASoQAAwAA4BaJYgCdADxNK4tayoMAAD+xdQj76n8X67NH96smU/ft8HvlqTToLTacQxnDkWWh1FsLxVCgTbHo71BLARAFa/LGbUystpGDga6hmBEKTQnqtYEAAA=', '{"ka":"ქართული ენის მეცადინეობა: მსმენელები კალმით წერენ დავალებას","en":"Georgian language class: learners writing an exercise with pens","de":"Georgischkurs: Lernende schreiben eine Übung mit dem Stift"}'::jsonb, true, 0, true, '1afc51786b07184b0cf2ffc5f35146c18bccad93de73ce4ba543fc9519f4185a', 'photo-qartuli-ena-04', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'qartuli-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-qartuli-ena-02', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-02-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-02-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-02-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRmYAAABXRUJQVlA4IFoAAAAwAgCdASoQAAwAA4BaJZQC7AYwxWZVjz2wAAD+1bbyUxwZFHF7It8RwWsg+QEKz1xYVUJzmsOMzeygzf3dv2dZTKD4T5u91jSoccy1EQVavPZkjze+MoPQAAA=', '{"ka":"ქართული ენის მეცადინეობა სავსე საკლასო ოთახში","en":"Georgian language class in a full classroom","de":"Georgischkurs in einem vollen Kursraum"}'::jsonb, false, 1, true, '667de75731815e715dea05c760ebb02c56050d72597c8028163232d4216934a9', 'photo-qartuli-ena-02', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'qartuli-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-qartuli-ena-03', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-03-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-03-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-03-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRmQAAABXRUJQVlA4IFgAAADQAQCdASoQAAwAA4BaJZQAAeiSX/IZAAD+tf98kApITIAzXMbTQrj+x/Q43Cq2rbUwGcSgxJqOvhnSDfh7btfpMUwTnBS77AxnLsGcPmTANxg84NFwAAAA', '{"ka":"მსმენელები მერხებთან წერით დავალებას ასრულებენ","en":"Learners working on a written task at their desks","de":"Lernende bearbeiten an ihren Tischen eine schriftliche Aufgabe"}'::jsonb, false, 2, true, '0a0edb95f579706a590df768a45fe21a84bc4e41b9c46c60f30a8a6fefafa9ca', 'photo-qartuli-ena-03', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'qartuli-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-qartuli-ena-05', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-05-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-05-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-05-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAADwAQCdASoQAAwAA4BaJYwC7ADp5kYfZCwA/sXh/PNFh6O5E7iFTrqR7O+gpc57a4M7npMxIsc9fxllP0iWvU2l2ovg2aMkv9ZN/8YlHsg3XCsHGltzWt0UO0ysP4c9HzwQ4AAA', '{"ka":"ორი მსმენელი წერს ცენტრის საკლასო ოთახში","en":"Two learners writing in the center''s classroom","de":"Zwei Lernende schreiben im Kursraum des Zentrums"}'::jsonb, false, 3, true, '6a56a7cf959a28a5e3c4460eaff48fa6e3d991c7e5c9c22a2c1401407e3c27ab', 'photo-qartuli-ena-05', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'qartuli-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-qartuli-ena-01', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-01-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-01-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qartuli-ena/qartuli-ena-01-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRmAAAABXRUJQVlA4IFQAAADwAQCdASoQAAwAA4BaJZwAAsQMIZ3O9AAA/pggpP+LPOV7XivlYOgoNiAAXsbpdaU9QWfk9OsS9RTlxXO+I5qTUihINJ3ZTcevuykLHtW/MPe8XAA=', '{"ka":"ქართული ენის მეცადინეობა: მსმენელები წერით სამუშაოზე","en":"Georgian language class: learners doing written work","de":"Georgischkurs: Lernende bei einer schriftlichen Arbeit"}'::jsonb, false, 4, true, '7de9e467b8673219619567973b8ea77bd9087b62ae07829c8ff7ba288a543a90', 'photo-qartuli-ena-01', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'qartuli-ena'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-qsova-02', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qsova/qsova-02-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qsova/qsova-02-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/qsova/qsova-02-400.webp', 1600, 1200, 'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAAAQAgCdASoQAAwAA4BaJQBOgMYJqAVCBmkAAMnyAJmM61aHaGjTOJMP2+ujSVN3zmDlnR04iL8FX8fBlNO5A2VO3X3mHFyzZ7m3zVAppCCWNcUKUoC8U74uTxgLBAa1QEc6d8AA', '{"ka":"ქსოვის წრე: ხელები ჩხირებით ქსოვენ, მაგიდაზე ფერადი ძაფია","en":"Knitting circle: hands knitting with needles, colourful yarn on the table","de":"Strickrunde: Hände stricken mit Nadeln, bunte Wolle auf dem Tisch"}'::jsonb, true, 0, true, '9a10c72b6da9ceaa0b37687ac908edf74cea15c33e844750479fe95fd7b36f8e', 'photo-qsova-02', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'qsova'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-jvaredini-qargva-01', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-01-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-01-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-01-400.webp', 1600, 1067, 'data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAABQAgCdASoQAAsAA4BaJZQC7AYrTdZfagDFb9AA/kY03BCTwawXke8iZN4n7BXZEp9OV/xN0seVxcyUPwUt1uHxYvHZ3GSP/iUFhYNd74192j5pu/zSY9Tjq+RQaXNSdOyAAA==', '{"ka":"ჯვარედინი ქარგვა: ხელები ტილოს ჩანთაზე ნახატს ქარგავენ","en":"Cross-stitch: hands embroidering a design onto a canvas tote bag","de":"Kreuzstich: Hände sticken ein Motiv auf eine Stofftasche"}'::jsonb, true, 0, true, 'da4a982091e7d287456552f09ff7052917ac05919e4465c8d54e887f9135b4c6', 'photo-jvaredini-qargva-01', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'jvaredini-qargva'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-jvaredini-qargva-02', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-02-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-02-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-02-400.webp', 1600, 1067, 'data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAAAwAgCdASoQAAsAA4BaJZQAD40uIlbjdNR6YADiH5BGp4DmVqTnjfLo7OKqXd4o4frKEEJa8ORIsycTqWPCJx7zTLhBc+RBoa60d8bTJIkl9PcfbmFS2oEekXq2XHqQrYAAAA==', '{"ka":"ქარგვის მეცადინეობა: მონაწილეები მაგიდასთან, ინსტრუქტორი ეხმარება","en":"Embroidery class: participants at the table, the instructor helping","de":"Stickkurs: Teilnehmende am Tisch, die Kursleitung hilft"}'::jsonb, false, 1, true, '2b0dd6641e9d528c346415e7765ff4c6b089462bc0a388e9807440d8b7a5d0ad', 'photo-jvaredini-qargva-02', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'jvaredini-qargva'
ON CONFLICT ("seedKey") DO NOTHING;
INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT 'cm-jvaredini-qargva-03', c."id", 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-03-1600.webp', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-03-1600.avif', 'https://vmdnq1rbmps4b0f8.public.blob.vercel-storage.com/courses/jvaredini-qargva/jvaredini-qargva-03-400.webp', 1600, 1067, 'data:image/webp;base64,UklGRnYAAABXRUJQVlA4IGoAAABQAgCdASoQAAsAA4BaJbAC7AYsjgJ0SUt1yJAA/thl51AKytUOqHlfzhgOTxvfAMNjkrdghx44pqSbE27R4i1jrshINO1jprvHzBvUfe9XuxjW9RvzHmauLV7KQHYidp5b3tSHn9ygQ8AA', '{"ka":"მონაწილეები ქარგავენ, მაგიდაზე ფერადი ძაფებია","en":"Participants embroidering, with coloured threads on the table","de":"Teilnehmende sticken, bunte Fäden liegen auf dem Tisch"}'::jsonb, false, 2, true, 'f1bd7e5146c1065be1a426f6c32e723b93a288e422988feb9067eba8a59bab29', 'photo-jvaredini-qargva-03', CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = 'jvaredini-qargva'
ON CONFLICT ("seedKey") DO NOTHING;
-- Home page hero photo (hands embroidering). Kept if staff already chose another.
INSERT INTO "Setting" ("key","value","updatedAt") SELECT 'heroMediaId', to_jsonb('cm-jvaredini-qargva-01'::text), CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "CourseMedia" WHERE "id" = 'cm-jvaredini-qargva-01')
ON CONFLICT ("key") DO NOTHING;
