import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileMenu } from "./MobileMenu";
import { Logo } from "./Logo";

export async function Header({ orgName, phone }: { orgName: string; phone: string }) {
  const t = await getTranslations("nav");
  const items = [
    { href: "/courses", label: t("courses") },
    { href: "/programs", label: t("programs") },
    { href: "/about", label: t("about") },
    { href: "/news", label: t("news") },
    { href: "/contact", label: t("contact") },
  ] as const;
  const extra = [
    { href: "/achievements", label: t("achievements") },
    { href: "/documents", label: t("documents") },
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur-sm">
      <div className="container-page flex items-center gap-3 py-2 min-h-16">
        <Link href="/" className="flex items-center gap-2.5 min-w-0 no-underline" aria-label={orgName}>
          <Logo className="h-10 w-10 shrink-0" />
          <span className="font-serif font-semibold text-[0.95rem] leading-tight text-ink max-w-[13rem] sm:max-w-[16rem]">{orgName}</span>
        </Link>
        <nav aria-label={t("menu")} className="ml-auto hidden xl:block">
          <ul className="flex items-center gap-1">
            {items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} className="whitespace-nowrap px-3 py-2 rounded-md hover:bg-forest-tint no-underline font-medium">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto xl:ml-2 flex items-center gap-1">
          <LanguageSwitcher />
          <MobileMenu items={[...items, ...extra]} registerLabel={t("register")} menuLabel={t("menu")} closeLabel={t("close")} phone={phone} />
        </div>
      </div>
    </header>
  );
}
