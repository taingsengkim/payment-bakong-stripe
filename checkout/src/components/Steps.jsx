const steps = ["Order placed", "Payment", "Paid"];

export default function Steps({ current }) {
  return (
    <ol className="steps">
      {steps.map((step, index) => (
        <li key={step} className={index <= current ? "done" : ""} aria-current={index === current ? "step" : undefined}>
          {step}
        </li>
      ))}
    </ol>
  );
}
