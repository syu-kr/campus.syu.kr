"use client";
import { useState } from "react";
import { Badge } from "@/app/components/Badge";
import { Button } from "@/app/components/Button";
import { SourceAttribution } from "@/app/components/SourceAttribution";
import { useLocale } from "@/app/components/LocaleProvider";
import { getShuttlePreviewCopy } from "@/lib/i18n/shuttle-preview";
import { getShuttleServiceCopy } from "@/lib/i18n/shuttle-service-preview";
import { formatShuttleAdditionalService, isReplacementSpecialPeriod } from "@/lib/shuttle-schedule";
import { schoolBusSource, serviceTimetable, type ServiceRoute, type ShuttleServiceData } from "./service-data";
import { referenceTables, referenceTimes } from "./service-reference";
import type { ShuttleRegularProfile } from "@/types";

export default function ShuttleServiceSchedule({route,now,data}:{route:ServiceRoute;now:Date;data:ShuttleServiceData}) {
  const locale=useLocale(),copy=getShuttlePreviewCopy(locale),live=getShuttleServiceCopy(locale);
  const context=referenceTables(route,now,data);
  const [choice,setChoice]=useState<{key:string;friday:boolean;date?:string}|null>(null);
  const friday=choice?.friday??context.defaultFriday;
  const specialDate=choice?.key==="exception"&&choice.date&&context.specialDates.includes(choice.date)?choice.date:context.defaultSpecialDate;
  const categories=[{key:"semester",label:live.semester},...(context.hasVacation?[{key:"vacation",label:live.vacation}]:[]),...(context.period?[{key:"online",label:live.online}]:[]),...(context.specialDates.length?[{key:"exception",label:live.specialName}]:[])];
  const selectedKey=choice?.key??context.defaultKey,key=categories.some(item=>item.key===selectedKey)?selectedKey:context.defaultKey;
  const segmentedCategories=categories.length===2 && !categories.some(item=>item.key===context.currentKey);
  const selectedSpecial=key==="exception"&&specialDate?serviceTimetable({route,date:specialDate,now,data,view:"special"}):undefined;
  const period=key==="online"?context.period:selectedSpecial?.period;
  const vacations=[...(data.specialPeriods.vacationPeriods??[])].sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const regularDates=key==="semester"||key==="vacation"?context.regularDates(key):[];
  const regularDate=choice?.key===key&&choice.date&&regularDates.includes(choice.date)?choice.date:undefined;
  const vacation=vacations.find(p=>p.startDate<=(regularDate??context.date)&&(regularDate??context.date)<=p.endDate)
    ??vacations.find(p=>p.endDate>=context.date)??vacations.at(-1);
  const departureDate=key==="exception"?specialDate:regularDate??(key==="vacation"&&!context.vacation?vacation?.startDate:undefined);
  const times=selectedSpecial?.scheduledTimes??referenceTimes(route,now,data,key,friday,departureDate);
  const isEssay=period?.id.startsWith("essay-exam-");
  const replacement=period?.replacementSchedules?.[route.scheduleId];
  const noService=key==="exception"&&Array.isArray(replacement)&&replacement.length===0;
  const mode=period?noService?live.specialSuspend:isReplacementSpecialPeriod(period)?live.specialReplace:period.addedTimes?.length?live.specialAdd:undefined:undefined;
  const periodTitle=isEssay?live.essayTimetable
    :period?.noticeId?(locale==="ko"?period.name:period.nameEn??mode)
    :period?.id==="verified-final-fall-2026"?live.finalsExtension:undefined;
  const title=periodTitle??categories.find(item=>item.key===key)!.label;
  const otherOrigin: ShuttleRegularProfile["origin"] | undefined = key==="vacation"&&route.id==="hwarangdae"?"campus"
    :key==="semester"&&route.id==="byeollae"?"byeollae":undefined;
  const otherTimes=otherOrigin?referenceTimes(route,now,data,key,friday,departureDate,otherOrigin):[];
  const directional=otherOrigin&&otherTimes.length>0;
  const groups=directional?(otherOrigin==="campus"
    ? [{label:copy.schoolDeparture,times:otherTimes,planned:false},{label:live.stationDeparts,times,planned:false}]
    : [{label:copy.schoolDeparture,times,planned:false},{label:live.byeollaeDeparts,times:otherTimes,planned:true}])
    : [{label:title,times,planned:false}];
  const applied=(context.current.status==="ready"||context.current.suspended)&&key===context.currentKey
    &&(key==="exception"?specialDate===context.date:!regularDate&&friday===context.defaultFriday);
  return <section id="preview-timetable" tabIndex={-1} aria-label={copy.departureTimetable} className="shuttle-timetable p-4 space-y-3">
    <h2 className="text-base font-bold">{directional&&route.id==="hwarangdae"?live.vacationRoute:route.oneWay?`${copy.hwarangdae} → ${copy.school}`:`${copy.school} → ${copy[route.name]} → ${copy.school}`}</h2>
    {categories.length>1&&<div
      className={segmentedCategories?"m3-segmented":"shuttle-table-categories"}
      role="group"
      aria-label={live.tableCategory}
      data-category-count={categories.length}
      data-selected-index={segmentedCategories?categories.findIndex(item=>item.key===key):undefined}
    >
      {categories.map(item=><button key={item.key} type="button" aria-label={`${item.label}${context.currentKey===item.key?` ${live.current}`:""}`} aria-pressed={key===item.key} onClick={()=>setChoice({key:item.key,friday})}>{item.label}{context.currentKey===item.key&&<small data-current-table={item.key}>{live.current}</small>}</button>)}
    </div>}
    {key!=="exception"&&<div className="m3-segmented" role="group" aria-label={live.weekdayTable} data-selected-index={friday?1:0}>
      {[false,true].map(value=><button key={String(value)} type="button" aria-pressed={friday===value} onClick={()=>setChoice({key,friday:value,date:regularDate})}>{value?live.friday:live.weekdays}</button>)}
    </div>}
    {regularDates.length>0&&<div className="flex flex-wrap gap-2" role="group" aria-label={live.regularDates}>
      <Button type="button" variant={!regularDate?"primary":"secondary"} aria-pressed={!regularDate} onClick={()=>setChoice({key,friday})}>{live.defaultRegularDates}</Button>
      {regularDates.map(date=><Button key={date} type="button" variant={date===regularDate?"primary":"secondary"} aria-pressed={date===regularDate} onClick={()=>setChoice({key,friday,date})}><time dateTime={date}>{date}</time></Button>)}
    </div>}
    {key==="exception"&&<div className="flex flex-wrap gap-2" role="group" aria-label={live.specialDates}>
      {context.specialDates.map(date=>{
        const label=`${date.slice(5).replace("-","/")}(${new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"Asia/Seoul"}).format(new Date(`${date}T12:00:00+09:00`))})`;
        return <Button key={date} variant={date===specialDate?"primary":"secondary"} aria-label={label} aria-pressed={date===specialDate} onClick={()=>setChoice({key,friday,date})}><time dateTime={date}>{label}</time></Button>;
      })}
    </div>}
    <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">{title}</h3><Badge color="blue">{applied?live.appliedToday:copy.referenceTable}</Badge>{period?.noticeId&&mode&&mode!==title&&<span className="text-xs">{mode}</span>}{context.current.status==="closed"&&<span className="text-xs">{live.dayClosed}</span>}</div>
    {period&&!isEssay&&<p className="text-xs text-neutral-600">{period.startDate} ~ {period.endDate}{key==="online"&&!context.affects?` · ${live.sameSemester}`:""}</p>}
    {period?.noticeId&&period.description&&(selectedSpecial?.status!=="closed"||selectedSpecial.suspended)&&<p lang="ko" className="whitespace-pre-line break-words text-sm text-neutral-700">{period.description}</p>}
    {selectedSpecial?.status==="unknown"&&<p className="text-sm text-neutral-700">{copy.unknownDay}</p>}
    {key==="vacation"&&vacation&&<p className="text-xs text-neutral-600">{vacation.startDate} ~ {vacation.endDate}</p>}
    <p className="text-xs text-neutral-600">{live.departureTableNote}</p>
    {!applied&&context.current.period?.id.startsWith("essay-exam-")&&<p className="text-xs text-neutral-600">{live.referenceNotice}</p>}
    {groups.map(group=>{
      const departureAt=(time:string)=>Date.parse(`${context.date}T${time}:00+09:00`);
      const next=applied?group.times.find(time=>departureAt(time)>=now.getTime()):undefined;
      return group.times.length?<div key={group.label}>
      {directional&&<h4 className="text-sm font-semibold">{group.label}</h4>}
      {group.planned&&<p className="text-xs text-neutral-600">{live.originTimeNote}</p>}
      <ul role="list" className="shuttle-timetable-grid" aria-label={group.label}>
        {group.times.map(time=><li key={time} data-past={applied&&departureAt(time)<now.getTime()} data-next={time===next} aria-current={time===next?"true":undefined}><time>{time}</time>{time===group.times.at(-1)&&<small>{copy.lastDeparture}</small>}</li>)}
      </ul>
    </div>:<p key={group.label} className="text-sm text-neutral-600">{data.source==="unavailable"||!data.buses.some(bus=>bus.id===route.scheduleId)?live.sourceUnavailable:selectedSpecial?.status==="closed"?live.closedDay:key==="vacation"?live.noVacation:key==="online"?live.noOnline:copy.unavailableDay}</p>;})}
    {selectedSpecial?.status!=="closed"&&(period?.additionalServices??[]).filter(item=>item.destination===route.id).map((item,index)=>{const entry=formatShuttleAdditionalService(item,locale);return <p key={index} className="text-sm">{live.extraService} · {entry.value}</p>;})}
    <SourceAttribution sources={[{name:live.sourceSchool,url:schoolBusSource},...(period?.sourceUrl&&period.sourceUrl!==schoolBusSource?[{name:live.sourceSpecial,url:period.sourceUrl}]:[])]} />
  </section>;
}
