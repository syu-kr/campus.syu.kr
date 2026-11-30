import type { ShuttleSpecialPeriods } from "@/types";
import { shuttleAdminWinter } from "@/lib/shuttle-regular";

export function withPublishedWinter(calendar: ShuttleSpecialPeriods): ShuttleSpecialPeriods {
  const periods=calendar.vacationPeriods??[];
  if(periods.some(p=>p.startDate<=shuttleAdminWinter.endDate && p.endDate>=shuttleAdminWinter.startDate))return calendar;
  return {...calendar,vacationPeriods:[...periods,shuttleAdminWinter]};
}
