import type { LiveDataResponse, LiveDataSourceStatus } from "./live-data";

export interface ShuttleBusSchedule {
  id: string;
  routeName: string;
  startLocation: string;
  endLocation: string;
  stops?: string[];
  schedules: {
    mondayToThursday: string[];
    friday: string[];
    mondayToThursdayVacation: string[];
    fridayVacation: string[];
  };
  lastUpdated: string;
  additionalService?: ShuttleAdditionalService;
  regularProfiles?: ShuttleRegularProfile[];
}

export interface ShuttleRegularProfile {
  id: string;
  draftId?: string;
  name?: string;
  routeId: "shuttle-0" | "shuttle-1" | "shuttle-2";
  origin: "campus" | "hwarangdae" | "seokgye" | "byeollae";
  season: "semester" | "vacation";
  dayGroup: "mondayToThursday" | "friday";
  startDate: string;
  endDate: string;
  times: string[];
}

export type ShuttleScheduleType =
  | "mondayToThursday"
  | "friday"
  | "mondayToThursdayVacation"
  | "fridayVacation";

export type ShuttleAdditionalService = {
  destination: "hwarangdae" | "byeollae";
  vehicleCount: number;
} & (
  | { type: "window"; startTime: string; endTime: string }
  | { type: "departure"; time: string }
);

export interface ShuttleSpecialPeriod {
  id: string;
  name: string;
  nameEn?: string;
  noticeId?: string;
  startDate: string;
  endDate: string;
  description: string;
  type?: "add" | "replace";
  addedTimes?: string[];
  replacementSchedules?: Record<
    string,
    string[] | Partial<Record<ShuttleScheduleType, string[]>>
  >;
  applicableDates: string[];
  routes: string[];
  additionalServices?: ShuttleAdditionalService[];
  daytimeIntervals?: {
    changeTime: string;
    beforeMinutes: number;
    afterMinutes: number;
  };
  sourceUrl?: string;
}

interface ShuttleOperatingPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  scheduleType: "semester" | "vacation";
}

export interface ShuttleServiceException {
  date: string;
  routeId: string;
  times: string[];
  sourceUrl: string;
  verifiedAt: string;
}

interface ShuttleClosedDate {
  date: string;
  sourceUrl: string;
  verifiedAt: string;
}

export interface ShuttleSpecialPeriods {
  specialPeriods: ShuttleSpecialPeriod[];
  semesterPeriods: ShuttleOperatingPeriod[];
  vacationPeriods: ShuttleOperatingPeriod[];
  serviceExceptions?: ShuttleServiceException[];
  closedDates?: ShuttleClosedDate[];
}

export interface BusLocation {
  id: string;
  name: string;
  lat: string;
  lon: string;
  status: 0 | 1 | 2;
  routeid: 1 | 2 | 3 | 4;
  measuredAt?: number;
}

export interface BusStop {
  id: string;
  name: string;
  region: "seoul" | "gyeonggi";
  seoulArsId?: string;
  gyeonggiStationIds?: string[];
  lat: number;
  lon: number;
  direction: "up" | "down";
}

export interface BusRouteDestination {
  labelKo: string;
  labelEn: string;
  kind: "terminal" | "major-stop" | "current-stop-terminal";
}

export interface BusArrival {
  routeId: string;
  routeName: string;
  arrivalMsg1: string;
  arrivalMsg2: string;
  isLow1: boolean;
  isLow2: boolean;
  crowded1?: number;
  crowded2?: number;
  locationNo1?: number;
  locationNo2?: number;
  nextStation1?: string;
  nextStation2?: string;
  predictTime1?: number;
  predictTime2?: number;
  remainSeat1?: number;
  remainSeat2?: number;
  destination?: BusRouteDestination;
}

export interface BusArrivalsAtStop {
  stop: BusStop;
  arrivals: BusArrival[];
  lastUpdated: Date;
}
export type PublicTransitStopId = `${"jungmun" | "humun"}-${BusStop["direction"]}`;
export type PublicTransitProviderStatus = Exclude<LiveDataSourceStatus, "stale">;
export type PublicTransitProviders = Partial<Record<BusStop["region"], PublicTransitProviderStatus>>;

interface PublicTransitStopStatus {
  status: LiveDataSourceStatus;
  timestamp?: string;
  providers?: PublicTransitProviders;
}

export type PublicTransitStopStatuses = Partial<Record<PublicTransitStopId, PublicTransitStopStatus>>;
export type PublicTransitResponse<T = BusArrivalsAtStop[]> = LiveDataResponse<T> & {
  stopStatuses?: PublicTransitStopStatuses;
};
