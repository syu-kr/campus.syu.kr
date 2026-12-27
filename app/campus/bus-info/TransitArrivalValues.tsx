import clsx from "clsx";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";

export function TransitArrivalValues({
  stops,
  minutes,
  next = false,
  detail = false,
}: {
  stops?: number;
  minutes: number;
  next?: boolean;
  detail?: boolean;
}) {
  const text = useDictionary().pages.busInfo;
  const space = useLocale() === "ko" ? "" : " ";
  const prefix = next && !detail ? text.next + " " : "";
  const hasStops = stops !== undefined && stops > 0;

  return (
    <>
      {hasStops && (
        <span className="whitespace-nowrap">
          {prefix}{stops}{space}{stops === 1 ? text.stopBefore : text.stopsBefore}
        </span>
      )}{" "}
      <span className={clsx("whitespace-nowrap", detail && "text-xl font-bold", detail && !next && "text-blue-600")}>
        {!hasStops && prefix}{Math.ceil(minutes)}{space}{detail ? text.minutesUnit : text.minutesAfter}
      </span>
    </>
  );
}
