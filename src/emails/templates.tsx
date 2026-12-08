import { Body, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";
import { render } from "@react-email/render";

type L = "ka" | "en" | "de";

export interface CourseLine {
  title: string;
  group: string;
  schedule: string;
  paid: boolean;
  waitlist: boolean;
}

export interface EmailContact {
  orgName: string;
  phone: string;
  email: string;
  address: string;
}

const t = {
  ka: {
    confirmSubject: (ref: string) => `განაცხადი მიღებულია — ${ref}`,
    hello: (n: string) => `გამარჯობა, ${n}!`,
    received: "თქვენი განაცხადი მიღებულია. ეს წერილი ადასტურებს მხოლოდ განაცხადს — ადგილი ჯერ არ არის დაჯავშნილი.",
    reference: "საცნობარო ნომერი",
    courses: "არჩეული კურსები",
    waitlist: "მოლოდინის სია",
    next: "შემდეგი ნაბიჯები",
    step1: "მოიტანეთ პირადობის მოწმობა ან დაბადების მოწმობა ცენტრში, რომ შეავსოთ განაცხადის ფორმა ადგილზე (არასრულწლოვნის შემთხვევაში ფორმას ავსებს მშობელი).",
    step2: "ფასიან კურსებზე ჩარიცხვა ხდება შესარჩევი ტესტით — ცენტრი დაგიკავშირდებათ ტესტის თარიღის შესახებ.",
    contact: "კონტაქტი",
    statusSubject: (ref: string) => `განაცხადის სტატუსი — ${ref}`,
    testScheduled: (when: string) => `შესარჩევი ტესტი დაინიშნა: ${when}.`,
    accepted: "მოხარულები ვართ გაცნობოთ, რომ მიღებული ხართ კურსზე.",
    waitlisted: "ამ ეტაპზე ჯგუფი შევსებულია. ჩაწერილი ხართ მოლოდინის სიაში და დაგიკავშირდებით, როგორც კი ადგილი გათავისუფლდება.",
    rejected: "სამწუხაროდ, ამჯერად ვერ შევძელით თქვენი ჩარიცხვა ამ კურსზე. დამატებითი ინფორმაციისთვის დაგვიკავშირდით.",
    adminSubject: (ref: string) => `ახალი განაცხადი ${ref}`,
    openAdmin: "გახსნა ადმინ პანელში",
    footer: "ეს წერილი გამოგზავნილია ავტომატურად.",
  },
  en: {
    confirmSubject: (ref: string) => `Application received — ${ref}`,
    hello: (n: string) => `Hello ${n},`,
    received: "We have received your application. This email confirms the application only — no seat is reserved yet.",
    reference: "Reference number",
    courses: "Selected courses",
    waitlist: "waiting list",
    next: "Next steps",
    step1: "Bring an ID card or birth certificate to the center to fill in the on-site application form (for minors, a parent fills it in).",
    step2: "Paid courses: admission is based on a placement test — the center will contact you with the date.",
    contact: "Contact",
    statusSubject: (ref: string) => `Application update — ${ref}`,
    testScheduled: (when: string) => `Your placement test is scheduled for ${when}.`,
    accepted: "We are glad to tell you that you have been accepted to the course.",
    waitlisted: "The group is full at the moment. You are on the waiting list and we will contact you as soon as a seat opens.",
    rejected: "Unfortunately we could not admit you to this course this time. Please contact us for more information.",
    adminSubject: (ref: string) => `New application ${ref}`,
    openAdmin: "Open in admin",
    footer: "This email was sent automatically.",
  },
  de: {
    confirmSubject: (ref: string) => `Anmeldung eingegangen — ${ref}`,
    hello: (n: string) => `Hallo ${n},`,
    received: "Wir haben Ihre Anmeldung erhalten. Diese E-Mail bestätigt nur die Anmeldung — ein Platz ist noch nicht reserviert.",
    reference: "Referenznummer",
    courses: "Gewählte Kurse",
    waitlist: "Warteliste",
    next: "Nächste Schritte",
    step1: "Bringen Sie einen Personalausweis oder eine Geburtsurkunde ins Zentrum, um vor Ort das Anmeldeformular auszufüllen (bei Minderjährigen füllt ein Elternteil es aus).",
    step2: "Kostenpflichtige Kurse: Die Aufnahme erfolgt über einen Einstufungstest — das Zentrum teilt Ihnen den Termin mit.",
    contact: "Kontakt",
    statusSubject: (ref: string) => `Neuigkeiten zu Ihrer Anmeldung — ${ref}`,
    testScheduled: (when: string) => `Ihr Einstufungstest ist am ${when}.`,
    accepted: "Wir freuen uns, Ihnen mitzuteilen, dass Sie in den Kurs aufgenommen wurden.",
    waitlisted: "Die Gruppe ist derzeit voll. Sie stehen auf der Warteliste; wir melden uns, sobald ein Platz frei wird.",
    rejected: "Leider konnten wir Sie diesmal nicht in diesen Kurs aufnehmen. Bitte kontaktieren Sie uns für weitere Informationen.",
    adminSubject: (ref: string) => `Neue Anmeldung ${ref}`,
    openAdmin: "Im Adminbereich öffnen",
    footer: "Diese E-Mail wurde automatisch versendet.",
  },
} as const;

const styles = {
  body: { backgroundColor: "#FAF8F2", fontFamily: "'Noto Sans Georgian', Arial, sans-serif", color: "#172622" },
  container: { maxWidth: "560px", margin: "0 auto", padding: "24px", backgroundColor: "#ffffff", borderRadius: "12px" },
  h1: { fontSize: "22px", color: "#155849", margin: "0 0 12px" },
  ref: { fontSize: "20px", fontWeight: 700, letterSpacing: "1px", color: "#172622" },
  text: { fontSize: "15px", lineHeight: "1.6" },
  small: { fontSize: "12px", color: "#5b6b66" },
};

function Shell({ preview, children, contact, locale }: { preview: string; children: React.ReactNode; contact: EmailContact; locale: L }) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          {children}
          <Hr />
          <Text style={styles.text}>
            <strong>{t[locale].contact}:</strong> {contact.orgName}
            <br />
            {contact.address}
            <br />
            <Link href={`tel:${contact.phone}`}>{contact.phone}</Link> · <Link href={`mailto:${contact.email}`}>{contact.email}</Link>
          </Text>
          <Text style={styles.small}>{t[locale].footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}

export async function renderConfirmation(p: {
  locale: L;
  firstName: string;
  reference: string;
  courses: CourseLine[];
  contact: EmailContact;
}) {
  const s = t[p.locale];
  const anyPaid = p.courses.some((c) => c.paid);
  const html = await render(
    <Shell preview={s.confirmSubject(p.reference)} contact={p.contact} locale={p.locale}>
      <Heading style={styles.h1}>{s.hello(p.firstName)}</Heading>
      <Text style={styles.text}>{s.received}</Text>
      <Text style={styles.text}>
        {s.reference}: <span style={styles.ref}>{p.reference}</span>
      </Text>
      <Section>
        <Text style={{ ...styles.text, fontWeight: 700 }}>{s.courses}</Text>
        {p.courses.map((c, i) => (
          <Text key={i} style={styles.text}>
            • {c.title} — {c.group}
            {c.waitlist ? ` (${s.waitlist})` : ""}
            {c.schedule ? <><br />{c.schedule}</> : null}
          </Text>
        ))}
      </Section>
      <Text style={{ ...styles.text, fontWeight: 700 }}>{s.next}</Text>
      <Text style={styles.text}>1. {s.step1}</Text>
      {anyPaid ? <Text style={styles.text}>2. {s.step2}</Text> : null}
    </Shell>,
  );
  return { subject: s.confirmSubject(p.reference), html };
}

export async function renderStatus(p: {
  locale: L;
  firstName: string;
  reference: string;
  courseTitle: string;
  kind: "TEST_SCHEDULED" | "ACCEPTED" | "WAITLIST" | "REJECTED";
  when?: string;
  contact: EmailContact;
}) {
  const s = t[p.locale];
  const body =
    p.kind === "TEST_SCHEDULED" ? s.testScheduled(p.when ?? "") : p.kind === "ACCEPTED" ? s.accepted : p.kind === "WAITLIST" ? s.waitlisted : s.rejected;
  const html = await render(
    <Shell preview={s.statusSubject(p.reference)} contact={p.contact} locale={p.locale}>
      <Heading style={styles.h1}>{s.hello(p.firstName)}</Heading>
      <Text style={styles.text}>
        <strong>{p.courseTitle}</strong>
      </Text>
      <Text style={styles.text}>{body}</Text>
      <Text style={styles.small}>
        {s.reference}: {p.reference}
      </Text>
    </Shell>,
  );
  return { subject: s.statusSubject(p.reference), html };
}

export async function renderAdminNotice(p: {
  reference: string;
  name: string;
  phone: string;
  courses: CourseLine[];
  adminUrl: string;
  contact: EmailContact;
}) {
  const s = t.ka;
  const html = await render(
    <Shell preview={s.adminSubject(p.reference)} contact={p.contact} locale="ka">
      <Heading style={styles.h1}>{s.adminSubject(p.reference)}</Heading>
      <Text style={styles.text}>
        {p.name} · {p.phone}
      </Text>
      {p.courses.map((c, i) => (
        <Text key={i} style={styles.text}>
          • {c.title} — {c.group}
          {c.waitlist ? ` (${s.waitlist})` : ""}
        </Text>
      ))}
      <Link href={p.adminUrl}>{s.openAdmin}</Link>
    </Shell>,
  );
  return { subject: s.adminSubject(p.reference), html };
}

export async function renderSimple(p: { subject: string; lines: string[]; contact: EmailContact }) {
  const html = await render(
    <Shell preview={p.subject} contact={p.contact} locale="ka">
      <Heading style={styles.h1}>{p.subject}</Heading>
      {p.lines.map((l, i) => (
        <Text key={i} style={styles.text}>
          {l}
        </Text>
      ))}
    </Shell>,
  );
  return { subject: p.subject, html };
}
