import { Moon, Sun } from "lucide-react";
import { setDark, useDark } from "../lib/theme";
import { useText } from "../lib/i18n";

export default function ThemeToggle() {
  const t = useText();
  const dark = useDark();
  const label = dark ? t.lightMode : t.darkMode;
  return (
    <button className="outline square" aria-label={label} title={label} onClick={() => setDark(!dark)}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  );
}
