"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Container } from "@/app/components/Container";
import { Button, buttonStyles } from "@/app/components/Button";
import { useLocale } from "@/app/components/LocaleProvider";
import { useStopArrivals } from "./use-stop-arrivals";
import PilotDiagnostics from "./PilotDiagnostics";
import { getKoreaDateTimeParts } from "@/lib/korea-time";
import { getShuttlePreviewCopy } from "@/lib/i18n/shuttle-preview";
import { getShuttleServiceCopy } from "@/lib/i18n/shuttle-service-preview";
import { localizePath } from "@/lib/i18n/routing";
import { trackCampusAnalytics } from "@/lib/campus-analytics";
import { koreaDateKey } from "./preview-timetable";
import { isShuttleReferenceOnly, receivedLocationState, serviceRoutes, serviceTimetable, type ShuttleLocationResponse, type ShuttleServiceData } from "./service-data";
import { demoDepartures, demoEventTime, demoLocations, demoProgress } from "./service-demo";
import { defaultServiceRoute, receivedProgress } from "./service-visits";
import ShuttlePreviewMap from "./ShuttlePreviewMap";
import ShuttleServiceSchedule from "./ShuttleServiceSchedule";
import ShuttleStopTimeline from "./ShuttleStopTimeline";
import { stopArrivalLabels } from "./service-arrival-labels";
import { shuttleRefreshDelay, withShuttleRequestDeadline } from "@/lib/shuttle-polling";
import { effectiveShuttlePlan, pilotRoutes, pilotVehicleStatuses } from "@/lib/shuttle-service-window";
import { estimatedProgress } from "./service-estimated-progress";
import { publicShuttleScheduleQuery } from "./public-schedule-query";

export default function ShuttleServicePreview({data:initialData,operatingPreview:requestedOperatingPreview=false,surface="preview"}:{data:ShuttleServiceData;operatingPreview?:boolean;surface?:"preview"|"production"}) {
  const operatingPreview=surface==="preview"&&requestedOperatingPreview;
  const schedule=useQuery({...publicShuttleScheduleQuery,enabled:!operatingPreview,refetchOnMount:"always"});
  const queryData=!operatingPreview&&schedule.data?.buses&&schedule.data.version!=="initial"?schedule.data:undefined;
  const olderQuery=queryData?.activeRevision!==undefined&&initialData.activeRevision!==undefined&&queryData.activeRevision<initialData.activeRevision;
  const publishedData=queryData&&!olderQuery?queryData:initialData;
  const data=useMemo(()=>!operatingPreview&&schedule.isError
    ?{...publishedData,referenceOnly:true as const}:publishedData,
  [operatingPreview,publishedData,schedule.isError]);
  const router=useRouter(),refreshAt=useRef(0);
  const locale=useLocale(),copy=getShuttlePreviewCopy(locale),live=getShuttleServiceCopy(locale);
  const [clock,setClock]=useState(()=>new Date(data.nowISO));
  const [chosenRouteId,setChosenRouteId]=useState<string|null>(null),[selected,setSelected]=useState<number|null>(null);
  const routeId=chosenRouteId??defaultServiceRoute(clock);
  const [elapsed,setElapsed]=useState(0),[nextAvailable,setNextAvailable]=useState(true),[delayedAt,setDelayedAt]=useState<number|null>(null),[playing,setPlaying]=useState(false);
  const delayed=delayedAt!==null;
  const [mapOpen,setMapOpen]=useState(false);
  const apiBase=surface==="production"?"/api/bus/shuttle":"/campus/bus-info/preview";
  const etaEndpoint=`${apiBase}/eta` as "/api/bus/shuttle/eta"|"/campus/bus-info/preview/eta";
  const now=operatingPreview?new Date(Date.parse(data.nowISO)+elapsed*1000):clock;
  const currentDay=koreaDateKey(now);
  const clockMinute=Math.floor(now.getTime()/60_000);
  const weekend=[0,6].includes(getKoreaDateTimeParts(now).dayOfWeek);
  const collectionOpen=data.source==="firebase-storage"&&!isShuttleReferenceOnly(data)&&pilotRoutes(now,data.buses,data.specialPeriods,data.holidays).length>0;
  const receive=!operatingPreview&&collectionOpen;
  const demoSchedules=useMemo(()=>Object.fromEntries(serviceRoutes.map(item=>[item.id,demoDepartures(item,data)])),[data]);
  const route=serviceRoutes.find(item=>item.id===routeId)!;
  const labels=useMemo(()=>route.stops.map((stop,index)=>`${copy[stop.name]}${stop.exit?` (${locale==="ko"?`${stop.exit}${copy.exit}`:`${copy.exit} ${stop.exit}`})`:!route.oneWay?` · ${index===0?copy.schoolDeparture:copy.schoolArrival}`:""}`),[route,copy,locale]);
  const positions=useQuery({queryKey:["shuttle-preview-locations",surface],queryFn:({signal})=>withShuttleRequestDeadline(signal,async requestSignal=>{
    const response=await fetch(`${apiBase}/locations`,{cache:"no-store",signal:requestSignal});
    if(!response.ok) throw new Error("Received positions unavailable");
    return await response.json() as ShuttleLocationResponse;
  }),enabled:receive,staleTime:5_000,refetchInterval:receive?shuttleRefreshDelay:false,refetchIntervalInBackground:false,
  retry:(failureCount,error)=>failureCount<1&&error.name!=="TimeoutError"});
  const state=receivedLocationState(receive?positions.data:undefined,receive&&positions.isError,now);
  const tracking=receive && positions.data?.collection!=="closed";
  const delayedPositions=state.globallyDelayed || state.delayedRouteIds.length>0;
  const canRetryPositions=tracking && !positions.isPending && (!state.available || delayedPositions);
  function emptyFleetMessage() {
    if (operatingPreview) return live.noLocations;
    if (!tracking) return live.locationsInactive;
    if (positions.isPending) return live.loadingLocation;
    if (delayedPositions) return live.locationsDelayed;
    return state.available ? live.noLocations : live.locationError;
  }
  const eligible=useMemo(()=>pilotVehicleStatuses(new Date(clockMinute*60_000),data.buses,data.specialPeriods,data.holidays),[clockMinute,data]);
  const fleet=useMemo(()=>{
    const locations=operatingPreview?serviceRoutes.flatMap(item=>demoLocations(item,delayedAt??elapsed,nextAvailable,demoSchedules[item.id]))
      :state.locations.filter(bus=>eligible.get(bus.routeid)?.includes(bus.status));
    return {locations,stale:operatingPreview?delayed:state.stale};
  },[operatingPreview,elapsed,nextAvailable,delayed,delayedAt,state.locations,state.stale,demoSchedules,eligible]);
  const received=useMemo(()=>({...fleet,locations:fleet.locations.filter(bus=>bus.routeid===route.locationRouteId)}),[fleet,route]);
  const locationDelayed=receive&&eligible.has(route.locationRouteId)&&!received.locations.length&&
    (state.globallyDelayed||state.delayedRouteIds.includes(route.locationRouteId));
  const today=serviceTimetable({route,date:koreaDateKey(now),now,data});
  const closed=!operatingPreview&&today.status==="closed";
  const pilotClosed=!collectionOpen||closed||positions.data?.collection==="closed";
  const estimates=useStopArrivals(now,!operatingPreview&&!weekend&&today.status==="ready",undefined,collectionOpen,etaEndpoint,data.version);
  const progress=useMemo(()=>operatingPreview?demoProgress(route,delayedAt??elapsed,nextAvailable,demoSchedules[route.id]):receivedProgress(route,received.locations,received.stale),[operatingPreview,route,received.locations,received.stale,delayedAt,elapsed,nextAvailable,demoSchedules]);
  const arrivals=stopArrivalLabels(route,locale,operatingPreview,elapsed,nextAvailable,delayed,closed,
    estimates.minutes,{now,departures:closed||today.status!=="ready"?[]:today.scheduledTimes,scheduled:estimates.scheduled,observations:estimates.observations,trips:estimates.trips,progress,demoDepartures:demoSchedules[route.id],demoEpoch:Date.parse(data.nowISO)});
  const expected=!operatingPreview&&!closed&&!progress.length&&arrivals.some(row=>row.source)?estimatedProgress(route,estimates.trips,now.getTime()):[];
  function routeStatus(item:typeof route) {
    const timetable=serviceTimetable({route:item,date:koreaDateKey(now),now,data});
    if(timetable.status==="unknown"||timetable.status==="unavailable") return live.checking;
    if(timetable.status==="closed"||!timetable.scheduledTimes.length) return live.noSchedule;
    const departure=(time:string)=>Date.parse(`${koreaDateKey(now)}T${time}:00+09:00`);
    if(now.getTime()<departure(timetable.scheduledTimes[0])) return live.scheduledStart;
    return now.getTime()<=departure(timetable.scheduledTimes.at(-1)!)?live.running:live.noSchedule;
  }
  const timeLabel=(date:Date)=>new Intl.DateTimeFormat(locale==="ko"?"ko-KR":"en-GB",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(date);
  useEffect(()=>{
    if(operatingPreview) return;
    const updateClock=()=>setClock(new Date());
    // A prefetched page can still carry the clock from the previous visit.
    if(surface==="production") updateClock();
    const timer=setInterval(updateClock,1000);
    return()=>clearInterval(timer);
  },[operatingPreview,surface]);
  useEffect(()=>{
    if(operatingPreview)return;
    const refresh=()=>{if(Date.now()-refreshAt.current<60_000)return;refreshAt.current=Date.now();router.refresh();};
    if(estimates.versionMismatch||currentDay!==koreaDateKey(new Date(data.nowISO)))refresh();
  },[operatingPreview,estimates.versionMismatch,currentDay,clockMinute,data.nowISO,router]);
  useEffect(()=>{
    if(operatingPreview)return;
    let hiddenAt:number|null=null;
    const visibility=()=>{
      if(document.hidden){hiddenAt=Date.now();return;}
      if(hiddenAt!==null&&Date.now()-hiddenAt>=60_000&&Date.now()-refreshAt.current>=60_000){refreshAt.current=Date.now();router.refresh();}
      hiddenAt=null;
    };
    document.addEventListener("visibilitychange",visibility);
    return()=>document.removeEventListener("visibilitychange",visibility);
  },[operatingPreview,router]);
  useEffect(()=>{if(!operatingPreview||!playing||delayed) return;const timer=setInterval(()=>setElapsed(value=>value+5),1000);return()=>clearInterval(timer);},[operatingPreview,playing,delayed]);
  function reset() {setElapsed(0);setNextAvailable(true);setDelayedAt(null);setPlaying(false);}
  function selectRoute(id:string) {
    setChosenRouteId(id);
    if(id!==routeId) setSelected(null);
    if (id !== routeId && surface === "production") trackCampusAnalytics("shuttle_schedule_view", "route");
  }
  function selectStop(index:number) {
    setChosenRouteId(routeId);
    setSelected(index);
  }
  return <Container data-shuttle-surface={surface} className="shuttle-preview shuttle-service-compact space-y-3 py-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-bold">{live.pageTitle}</h1>{surface==="preview"&&<Link href={localizePath(`/campus/bus-info/preview${operatingPreview?"":"?scenario=operating"}`,locale)} className={buttonStyles("ghost")}>{operatingPreview?live.returnCurrent:live.viewOperating}</Link>}</div>
    {operatingPreview&&<p className="text-xs text-neutral-600" role="note"><strong>{live.demoBadge}</strong> · <time dateTime={now.toISOString()}>{koreaDateKey(now)} {timeLabel(now)}</time><br />{live.demoShort}</p>}
    <div className="shuttle-preview-routes grid grid-cols-3 gap-2" role="group" aria-label={copy.routeSelect}>
      {serviceRoutes.map(item=><button key={item.id} type="button" aria-label={`${copy[item.name]} ${item.oneWay?copy.campusService:copy.loop}`} aria-describedby={`route-status-${item.id}`} aria-pressed={item.id===route.id} onClick={()=>selectRoute(item.id)} className="px-2 py-2 text-sm font-semibold"><span className="shuttle-route-name"><span className="shuttle-route-label"><span className="shuttle-preview-route-dot" aria-hidden="true" style={{backgroundColor:item.color}} />{copy[item.name]}</span><small id={`route-status-${item.id}`} className="shuttle-route-status">{routeStatus(item)}</small></span><span className="block text-xs font-normal">{item.oneWay?copy.campusService:copy.loop}</span></button>)}
    </div>
    <div className="shuttle-service-columns">
    <section aria-label={copy.routeDetails} className="shuttle-service-route space-y-3">
      <ShuttleStopTimeline route={route} locale={locale} labels={labels} selected={selected} onSelect={selectStop} delayedAt={delayedAt} sample={operatingPreview} closed={closed} arrivals={arrivals} progress={progress} expected={expected} onMapOpen={()=>setMapOpen(true)} />
      {locationDelayed&&<p role="status" className="px-3 text-sm text-neutral-600">{live.expiredReceipt}</p>}
      {today.status==="unknown"&&<p className="px-3 text-sm text-neutral-600">{live.dateUnknown}</p>}
    </section>
    <ShuttleServiceSchedule key={koreaDateKey(now)} route={route} now={now} data={data} />
    </div>
    {mapOpen&&<ShuttlePreviewMap received={fleet} now={now} locale={locale} data={data} etaEndpoint={etaEndpoint} onClose={()=>setMapOpen(false)}
      emptyMessage={emptyFleetMessage()} retrying={positions.isFetching}
      onRetry={canRetryPositions ? () => void positions.refetch({cancelRefetch:false}) : undefined}
      demo={operatingPreview?{elapsed:delayedAt??elapsed,nextAvailable,delayed,departuresByRoute:demoSchedules,epoch:Date.parse(data.nowISO)}:undefined}/>}
    {!operatingPreview&&surface==="preview"&&<PilotDiagnostics key={`${koreaDateKey(now)}:${pilotClosed}`} closed={pilotClosed} etaStatus={estimates.status}
      locations={received.locations} schoolDeparture={effectiveShuttlePlan("hwarangdae", now, data.buses, data.specialPeriods, data.holidays)?.schoolDepartureOpen}/>}
    {operatingPreview&&<details className="border-t border-neutral-200 pt-2"><summary className="cursor-pointer text-sm font-semibold">{live.demoControls}</summary>
      <p className="my-2 text-xs text-neutral-600">{koreaDateKey(now)} {timeLabel(now)} · {live.demoMapNote}</p>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={delayed} onClick={()=>setPlaying(value=>!value)}>{playing?copy.pause:live.demoPlay}</Button><Button variant="secondary" onClick={()=>setElapsed(value=>value+30)}>{live.stepShort}</Button><Button variant="secondary" onClick={()=>setElapsed(value=>value+300)}>{live.demoStep}</Button><Button variant="secondary" disabled={selected===null} onClick={()=>{setPlaying(false);setElapsed(demoEventTime(route,selected??0,false,nextAvailable?demoSchedules[route.id]:demoSchedules[route.id].slice(0,1),elapsed));}}>{live.demoArrive}</Button><Button variant="secondary" disabled={selected===null} onClick={()=>{setPlaying(false);setElapsed(demoEventTime(route,selected??0,true,nextAvailable?demoSchedules[route.id]:demoSchedules[route.id].slice(0,1),elapsed));}}>{live.demoPass}</Button><Button variant="ghost" onClick={reset}>{copy.reset}</Button></div>
      <div className="flex flex-wrap gap-4"><label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" checked={nextAvailable} onChange={event=>setNextAvailable(event.target.checked)} />{live.demoNext}</label><label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" checked={delayed} onChange={event=>{setPlaying(false);setDelayedAt(event.target.checked?elapsed:null);}} />{live.demoDelayed}</label></div>
    </details>}
  </Container>;
}
