"use client";

import { Card } from "@/app/components/Card";
import { Container } from "@/app/components/Container";
import { useDictionary } from "@/app/components/LocaleProvider";

export default function HealthCenterPage() {
  const dictionary = useDictionary();
  const text = dictionary.pages.healthCenter;

  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-6 text-2xl font-bold text-neutral-900 sm:text-3xl">
        {text.title}
      </h1>

      <Card className="mb-6 border border-neutral-200 bg-white" hover={false}>
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.locationContact}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="font-semibold text-neutral-900">{text.location}</p>
            <p className="text-neutral-700">{text.locationName}</p>
          </div>
          <a
            href="tel:0233993182"
            className="flex min-h-12 w-fit flex-col font-semibold hover:underline"
          >
            <span className="text-neutral-900">{text.phone}</span>{" "}
            <span className="text-lg text-primary-700">02-3399-3182</span>
          </a>
        </div>
      </Card>

      <Card
        className="mb-6 border border-red-200 bg-red-50/70"
        hover={false}
      >
        <p className="text-sm leading-6 text-red-900">
          {text.emergencyNotice}
        </p>
      </Card>

      <div className="mb-6">
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.operatingHours}
        </h2>
        <Card>
          <dl className="grid w-fit grid-cols-[minmax(0,auto)_max-content] gap-x-5 gap-y-3 text-sm sm:gap-x-10">
            {text.schedule.map((item) => (
              <div key={item.day} className="col-span-2 grid grid-cols-subgrid">
                <dt className="font-medium text-neutral-900">{item.day}</dt>
                <dd className="text-neutral-600 tabular-nums">{item.time}</dd>
              </div>
            ))}
          </dl>
          <div className="text-xs text-neutral-500 border-t pt-3 mt-3">
            {text.vacationNoticeLine1}
            <br />
            {text.vacationNoticeLine2}
          </div>
        </Card>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.servicesTitle}
        </h2>
        <ul className="rounded-card grid grid-cols-2 bg-white px-4 md:grid-cols-3">
          {text.services.map((service) => (
            <li
              key={service.title}
              className="min-w-0 border-[var(--sys-outline-variant)] px-1 py-4 max-md:nth-[n+3]:border-t md:nth-[n+4]:border-t"
            >
              <h3 className="mb-1 text-sm font-semibold text-neutral-900">
                {service.title}
              </h3>
              <p className="text-xs text-neutral-600">
                {service.description}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <Card className="mb-6 border border-neutral-200 bg-white" hover={false}>
        <h2 className="text-lg font-bold text-neutral-900 mb-4">
          {text.processTitle}
        </h2>
        <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {text.processSteps.map((step) => (
            <li key={step.num} className="text-center">
              <div className="mx-auto mb-2 flex size-[34px] items-center justify-center rounded-full bg-[var(--sys-surface-low)] text-[15px] font-bold text-[var(--sys-primary)]">
                {step.num}
              </div>
              <p className="text-sm font-semibold text-neutral-900">
                {step.title}
              </p>
            </li>
          ))}
        </ol>
      </Card>

      <div>
        <h2 className="text-lg font-bold text-neutral-900 mb-4 flex items-center gap-2">
          {text.noticesTitle}
        </h2>
        <Card>
          <div className="grid gap-4 md:grid-cols-2">
            {text.notices.map((notice) => (
              <div key={notice.title}>
                <h3 className="font-semibold text-neutral-900 mb-2">
                  {notice.title}
                </h3>
                <p className="text-sm text-neutral-600">
                  {notice.body}
                  {notice.note && (
                    <>
                      <br />
                      <span className="text-xs text-neutral-500">
                        {notice.note}
                      </span>
                    </>
                  )}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </Container>
  );
}
