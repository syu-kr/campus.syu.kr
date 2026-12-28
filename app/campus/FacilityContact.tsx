export function FacilityContact({ title, phone }: { title: string; phone: string }) {
  return (
    <a
      href={`tel:${phone.replace(/-/g, "")}`}
      className="flex min-h-12 w-full flex-wrap items-center justify-between gap-x-2 py-2 hover:underline"
    >
      <span className="text-sm font-medium text-neutral-600">{title}</span>{" "}
      <span className="whitespace-nowrap font-semibold text-primary-700">{phone}</span>
    </a>
  );
}
