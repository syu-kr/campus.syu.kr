import { Icon } from "@/app/components/Icon";

type FacilityNoticeProps = {
  title: string;
  message: string;
  tone: "emergency" | "warning";
};

export function FacilityNotice({ title, message, tone }: FacilityNoticeProps) {
  const emergency = tone === "emergency";
  const colors = emergency ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900";

  return (
    <section className={`mb-6 rounded-xl p-4 ${colors}`}>
      <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
        <Icon name={emergency ? "alert-circle" : "alert-triangle"} size={20} className="shrink-0" />
        {title}
      </h2>
      <p className="text-sm leading-6">{message}</p>
    </section>
  );
}
