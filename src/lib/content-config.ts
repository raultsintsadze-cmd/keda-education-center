/** Field definitions for the generic content editor in /admin/content. */
export type FieldType = "i18n" | "i18nText" | "text" | "int" | "bool" | "date" | "datetime" | "image" | "file" | "select" | "slug";

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  hint?: string;
}

export interface ContentKind {
  key: string;
  label: string;
  model: "newsPost" | "activity" | "project" | "teamMember" | "partner" | "document" | "yearStat" | "historicalCertificate" | "settlement" | "madoKnowledge";
  titleField: string;
  orderBy: Record<string, "asc" | "desc">[];
  fields: FieldDef[];
  /** Path(s) on the public site to revalidate after a change. */
  publicPaths: string[];
}

export const contentKinds: ContentKind[] = [
  {
    key: "news",
    label: "სიახლეები და ღონისძიებები",
    model: "newsPost",
    titleField: "title",
    orderBy: [{ publishedAt: "desc" }],
    publicPaths: ["/[locale]/news", "/[locale]"],
    fields: [
      { name: "title", label: "სათაური", type: "i18n", required: true },
      { name: "slug", label: "მისამართი (slug)", type: "slug" },
      { name: "excerpt", label: "მოკლე ტექსტი", type: "i18nText" },
      { name: "body", label: "ტექსტი", type: "i18nText" },
      { name: "coverUrl", label: "სურათი", type: "image" },
      { name: "publishedAt", label: "გამოქვეყნების თარიღი", type: "datetime" },
      { name: "eventDate", label: "ღონისძიების დრო (თუ ღონისძიებაა)", type: "datetime" },
      { name: "eventLocation", label: "ღონისძიების ადგილი", type: "i18n" },
      { name: "published", label: "გამოქვეყნებული", type: "bool" },
    ],
  },
  {
    key: "activities",
    label: "აქტივობები (ახალგაზრდული / სოციო-კულტურული)",
    model: "activity",
    titleField: "title",
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }],
    publicPaths: ["/[locale]/programs"],
    fields: [
      {
        name: "category",
        label: "კატეგორია",
        type: "select",
        required: true,
        options: [
          { value: "YOUTH", label: "ახალგაზრდული" },
          { value: "SOCIO_CULTURAL", label: "სოციო-კულტურული" },
        ],
      },
      { name: "title", label: "სათაური", type: "i18n", required: true },
      { name: "description", label: "აღწერა", type: "i18nText" },
      { name: "sortOrder", label: "რიგი", type: "int" },
      { name: "published", label: "გამოქვეყნებული", type: "bool" },
    ],
  },
  {
    key: "projects",
    label: "პროექტები",
    model: "project",
    titleField: "title",
    orderBy: [{ sortOrder: "asc" }],
    publicPaths: ["/[locale]/achievements", "/[locale]/about"],
    fields: [
      { name: "title", label: "სათაური", type: "i18n", required: true },
      { name: "description", label: "აღწერა", type: "i18nText" },
      { name: "years", label: "წლები", type: "text" },
      { name: "beneficiaries", label: "ბენეფიციარები", type: "int" },
      { name: "partner", label: "პარტნიორი / დონორი", type: "text" },
      { name: "sortOrder", label: "რიგი", type: "int" },
    ],
  },
  {
    key: "team",
    label: "გუნდი",
    model: "teamMember",
    titleField: "name",
    orderBy: [{ sortOrder: "asc" }],
    publicPaths: ["/[locale]/about"],
    fields: [
      { name: "name", label: "სახელი", type: "i18n", required: true },
      { name: "role", label: "პოზიცია", type: "i18n" },
      { name: "bio", label: "მოკლე ბიოგრაფია", type: "i18nText" },
      { name: "photoUrl", label: "ფოტო (მხოლოდ თანხმობით)", type: "image" },
      { name: "sortOrder", label: "რიგი", type: "int" },
      { name: "published", label: "გამოქვეყნებული", type: "bool" },
    ],
  },
  {
    key: "partners",
    label: "პარტნიორები",
    model: "partner",
    titleField: "name",
    orderBy: [{ sortOrder: "asc" }],
    publicPaths: ["/[locale]", "/[locale]/about"],
    fields: [
      { name: "name", label: "სახელი", type: "i18n", required: true },
      { name: "url", label: "ვებგვერდი", type: "text", hint: "მხოლოდ გადამოწმებული, პარტნიორის ოფიციალური მისამართი (https://…). თუ არ იცი — დატოვე ცარიელი." },
      { name: "logoUrl", label: "ლოგო", type: "image" },
      { name: "sortOrder", label: "რიგი", type: "int" },
    ],
  },
  {
    key: "documents",
    label: "დოკუმენტები",
    model: "document",
    titleField: "title",
    orderBy: [{ year: "desc" }, { sortOrder: "asc" }],
    publicPaths: ["/[locale]/documents"],
    fields: [
      { name: "title", label: "სათაური", type: "i18n", required: true },
      { name: "description", label: "აღწერა", type: "i18nText" },
      { name: "fileUrl", label: "ფაილი (PDF/DOCX)", type: "file", required: true },
      { name: "year", label: "წელი", type: "int" },
      { name: "sortOrder", label: "რიგი", type: "int" },
      { name: "published", label: "გამოქვეყნებული", type: "bool" },
    ],
  },
  {
    key: "stats",
    label: "წლიური სტატისტიკა",
    model: "yearStat",
    titleField: "year",
    orderBy: [{ year: "desc" }],
    publicPaths: ["/[locale]/achievements", "/[locale]"],
    fields: [
      { name: "year", label: "წელი", type: "int", required: true },
      { name: "trained", label: "გადამზადებული", type: "int" },
      { name: "participants", label: "მონაწილე", type: "int" },
      { name: "note", label: "შენიშვნა", type: "i18n" },
    ],
  },
  {
    key: "certificates",
    label: "სერტიფიკატები (არქივი 2021–2025)",
    model: "historicalCertificate",
    titleField: "course",
    orderBy: [{ sortOrder: "asc" }],
    publicPaths: ["/[locale]/achievements"],
    fields: [
      { name: "period", label: "პერიოდი (მაგ. 2021 ან 2023–2025)", type: "text", required: true },
      { name: "course", label: "კურსი", type: "i18n", required: true },
      { name: "count", label: "სერტიფიკატების რაოდენობა", type: "int", required: true },
      { name: "fundedBy", label: "დაფინანსება (თუ არის)", type: "i18n" },
      { name: "sortOrder", label: "რიგი", type: "int" },
    ],
  },
  {
    key: "settlements",
    label: "დასახლებები (რეგისტრაციის სია)",
    model: "settlement",
    titleField: "name",
    orderBy: [{ sortOrder: "asc" }],
    publicPaths: ["/[locale]/register"],
    fields: [
      { name: "name", label: "სახელი", type: "i18n", required: true },
      { name: "sortOrder", label: "რიგი", type: "int" },
      { name: "active", label: "აქტიური", type: "bool" },
      { name: "verified", label: "მართლწერა გადამოწმებულია", type: "bool" },
    ],
  },
];

export const madoKind: ContentKind = {
  key: "mado-faq",
  label: "მადოს ხშირი კითხვები",
  model: "madoKnowledge",
  titleField: "question",
  orderBy: [{ sortOrder: "asc" }],
  publicPaths: [],
  fields: [
    { name: "question", label: "კითხვა", type: "i18n", required: true },
    { name: "answer", label: "პასუხი", type: "i18nText", required: true },
    { name: "sortOrder", label: "რიგი", type: "int" },
    { name: "active", label: "აქტიური", type: "bool" },
  ],
};

export function findKind(key: string): ContentKind | undefined {
  return key === madoKind.key ? madoKind : contentKinds.find((k) => k.key === key);
}
