import { useText } from "../lib/i18n";
export default function Steps({ current }) {
  const t = useText();
  return (
    <ol className="steps">
      {t.steps.map((step, index) => (
        <li key={step} className={index <= current ? "done" : ""} aria-current={index === current ? "step" : undefined}>
          {step}
        </li>
      ))}
    </ol>
  );
}
