"use client";
import Link from 'next/link';
import {useDictionary,useLocale} from '@/app/components/LocaleProvider';
import {localizePath} from '@/lib/i18n';
import {findServices} from '@/lib/service-search';
import {useRoommatesEnabled} from './RoommatesAvailability';
import {useId} from 'react';
import {isCampusAnalyticsPrivatePath,pauseCampusAnalytics,trackCampusAnalytics} from '@/lib/campus-analytics';
export function ServiceSearchLinks({query,onNavigate}:{query:string;onNavigate?:()=>void}){
  const headingId=useId();
  const enabled=useRoommatesEnabled();
  const locale=useLocale(),dictionary=useDictionary(),items=findServices(query,enabled);if(!items.length)return null;
  return <section className="m3-service-results" aria-labelledby={headingId} aria-live="polite"><h2 id={headingId}>{dictionary.m3.serviceSearch}</h2><ul>{items.map(item=>{
    const privatePath=isCampusAnalyticsPrivatePath(item.path);
    return <li key={item.path}><Link data-search-result-id={`service:${item.path}`} href={localizePath(item.path,locale)} onNavigate={privatePath?pauseCampusAnalytics:undefined} onClick={event=>{
      if(!privatePath)trackCampusAnalytics("site_search_result_click","service");
      if(event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)onNavigate?.();
    }}><span>{locale==='en'?item.en:item.ko}</span><span aria-hidden="true">›</span></Link></li>;
  })}</ul></section>;
}

