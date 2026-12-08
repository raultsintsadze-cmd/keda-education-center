"use client";

import { useTranslations } from "next-intl";
import { SimpleForm } from "./SimpleForm";
import { sendContact, sendLearnWish, sendTeachOffer } from "@/app/[locale]/forms-actions";

export function LearnWishForm({ locale }: { locale: string }) {
  const t = useTranslations("community");
  return (
    <SimpleForm
      testId="learn-form"
      locale={locale}
      action={sendLearnWish}
      submitLabel={t("send")}
      successTitle={t("receiptTitle")}
      successText={(r) => t("receiptText", { reference: r ?? "" })}
      errorText={t("error")}
      groupTitles={{ cb: t("callbackTitle") }}
      fields={[
        { name: "topic", label: t("topic"), required: true },
        { name: "village", label: t("village"), required: true },
        { name: "preferredTime", label: t("preferredTime") },
        { name: "contactName", label: t("contactName"), group: "cb", autoComplete: "name" },
        { name: "contactPhone", label: t("contactPhone"), type: "tel", group: "cb", autoComplete: "tel" },
      ]}
    />
  );
}

export function TeachOfferForm({ locale }: { locale: string }) {
  const t = useTranslations("community");
  return (
    <SimpleForm
      testId="teach-form"
      locale={locale}
      action={sendTeachOffer}
      submitLabel={t("send")}
      successTitle={t("receiptTitle")}
      successText={(r) => t("receiptText", { reference: r ?? "" })}
      errorText={t("error")}
      fields={[
        { name: "topic", label: t("topic"), required: true },
        { name: "audience", label: t("audience"), required: true },
        { name: "details", label: t("details"), type: "textarea" },
        { name: "village", label: t("village") },
        { name: "contactName", label: t("contactName"), required: true, autoComplete: "name" },
        { name: "contactMethod", label: t("contactMethod"), required: true },
      ]}
    />
  );
}

export function ContactForm({ locale }: { locale: string }) {
  const t = useTranslations("contact");
  return (
    <SimpleForm
      testId="contact-form"
      locale={locale}
      action={sendContact}
      submitLabel={t("send")}
      successTitle={t("sent")}
      successText={() => ""}
      errorText={t("error")}
      fields={[
        { name: "name", label: t("name"), required: true, autoComplete: "name" },
        { name: "phone", label: t("phoneOptional"), type: "tel", autoComplete: "tel" },
        { name: "email", label: t("emailOptional"), type: "email", autoComplete: "email" },
        { name: "message", label: t("message"), type: "textarea", required: true },
      ]}
    />
  );
}
