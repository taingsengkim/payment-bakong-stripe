import { setLocale, useLocale, useText } from "../lib/i18n";

const languages = [{ locale: "en", label: "English" }, { locale: "km", label: "ខ្មែរ" }];

export default function LanguageSwitcher() {
  const current = useLocale();
  const { language } = useText();
  return (
    <div className="languages" role="group" aria-label={language}>
      {languages.map(({ locale, label }) => (
        <button key={locale} lang={locale} title={label} aria-label={label} aria-pressed={locale === current}
          onClick={() => setLocale(locale)}>
          <img src={import.meta.env.BASE_URL + "images/flags/" + locale + ".webp"} alt="" width="26" height="16" />
        </button>
      ))}
    </div>
  );
}
