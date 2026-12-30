/** A percentage with a mark at the target. The number beside it is the label. */
export default function AttendanceBar({ value, target }: { value: number; target: number }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className="relative h-1.5 rounded-full bg-surface-tertiary" aria-hidden>
      <span
        className={`absolute inset-y-0 left-0 rounded-full ${value >= target ? "bg-mint" : "bg-coral"}`}
        style={{ width: `${width}%` }}
      />
      <span className="absolute -inset-y-1 w-0.5 bg-text-primary" style={{ left: `${target}%` }} />
    </div>
  );
}
