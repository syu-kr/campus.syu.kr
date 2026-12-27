"use client";

import { Card } from "@/app/components/Card";
import { Container } from "@/app/components/Container";
import { useDictionary } from "@/app/components/LocaleProvider";

interface GymFacility {
  name: string;
  description: string;
  specs: string;
}

export default function GymPage() {
  const dictionary = useDictionary();
  const text = dictionary.pages.gym;

  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-6 text-2xl font-bold text-neutral-900 sm:text-3xl">
        {text.title}
      </h1>

      <Card className="mb-6 border border-neutral-200 bg-white" hover={false}>
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.locationContact}
        </h2>
        <div className="space-y-4">
          <div>
            <p className="font-semibold text-neutral-900">{text.location}</p>
            <p className="text-neutral-700">{text.locationName}</p>
          </div>
          <div className="grid divide-y divide-[var(--sys-outline-variant)] border-t border-[var(--sys-outline-variant)] lg:grid-cols-3 lg:gap-x-8 lg:divide-y-0">
            {text.contactInfo.map((info) => (
              <a
                key={info.title}
                href={`tel:${info.phone.replace(/-/g, "")}`}
                className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 py-2 hover:underline"
              >
                <span className="text-sm font-medium text-neutral-600">{info.title}</span>{" "}
                <span className="whitespace-nowrap font-semibold text-primary-700">{info.phone}</span>
              </a>
            ))}
          </div>
        </div>
      </Card>

      <Card
        className="mb-6 border border-amber-200 bg-amber-50/70"
        hover={false}
      >
        <p className="text-sm leading-6 text-amber-900">{text.notice}</p>
      </Card>

      <FacilitySection
        title={text.sections.firstFloor}
        facilities={text.firstFloor}
      />
      <FacilitySection
        title={text.sections.secondFloor}
        facilities={text.secondFloor}
      />
      <FacilitySection title={text.sections.outdoor} facilities={text.outdoor} />

      <Card className="mb-6 border border-neutral-200 bg-white" hover={false}>
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.usage.title}
        </h2>
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <UsageBlock
            title={text.usage.registrationTitle}
            items={text.usage.registrationItems}
          />
          <UsageBlock
            title={text.usage.registrationTimeTitle}
            items={text.usage.registrationTimeItems}
          />
          <UsageBlock
            title={text.usage.refundTitle}
            items={text.usage.refundItems}
          />
          <UsageBlock
            title={text.usage.classChangeTitle}
            items={text.usage.classChangeItems}
          />
        </div>
      </Card>

      <Card className="border border-neutral-200 bg-white" hover={false}>
        <h2 className="text-lg font-bold text-neutral-900 mb-3">
          {text.program.title}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="https://www.syu.ac.kr/sportscenter/program/program-guide/"
            target="_blank"
            rel="noopener noreferrer"
            className="ui-button ui-button-primary inline-flex items-center justify-center rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          >
            {text.program.programLink}
          </a>
          <a
            href="https://www.syu.ac.kr/sportscenter/facilities/"
            target="_blank"
            rel="noopener noreferrer"
            className="ui-button ui-button-primary inline-flex items-center justify-center rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          >
            {text.program.facilitiesLink}
          </a>
        </div>
      </Card>
    </Container>
  );
}

function FacilitySection({
  title,
  facilities,
}: {
  title: string;
  facilities: readonly GymFacility[];
}) {
  return (
    <div className="mb-8">
      <h2 className="mb-3 text-lg font-bold text-neutral-900">
        {title}
      </h2>
      <ul aria-label={title} className="rounded-card grid bg-white px-4 md:grid-cols-2 md:gap-x-6">
        {facilities.map((facility) => (
          <li
            key={facility.name}
            className="border-[var(--sys-outline-variant)] py-3 max-md:nth-[n+2]:border-t md:nth-[n+3]:border-t"
          >
            <h3 className="mb-1 text-base font-semibold text-neutral-900">
              {facility.name}
            </h3>
            <p className="text-sm text-neutral-600 mb-2">
              {facility.description}
            </p>
            <p className="text-xs text-neutral-500">{facility.specs}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UsageBlock({
  title,
  items,
}: {
  title: string;
  items: readonly string[];
}) {
  return (
    <div>
      <h3 className="font-semibold text-neutral-900 mb-2">{title}</h3>
      <ul className="text-neutral-700 space-y-1 ml-4 list-disc">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
