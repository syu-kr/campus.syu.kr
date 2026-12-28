import { Icon } from "@/app/components/Icon";

export function AdminChoiceButton({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="flex min-h-12 items-center justify-center gap-1 text-sm"
    >
      <span className="size-4 shrink-0">
        {selected && <Icon name="check-circle" size={16} />}
      </span>
      <span>{label}</span>
    </button>
  );
}
