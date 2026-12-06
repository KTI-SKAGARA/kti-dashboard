export default function StatCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string | number;
  subtext?: string;
}) {
  return (
    <div className="px-3 py-3">
      <p className="eyebrow">{label}</p>
      <p className="num mt-1 text-[19px] font-semibold leading-none text-foreground">
        {value}
      </p>
      {subtext && (
        <p className="mt-1.5 text-[10.5px] leading-snug text-muted">{subtext}</p>
      )}
    </div>
  );
}
