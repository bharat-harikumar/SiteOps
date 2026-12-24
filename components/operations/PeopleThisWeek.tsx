"use client";

import { useEffect, useRef, useState } from "react";

import { Card } from "@/components/ui/Surface";
import { CapsuleBars } from "@/components/ui/marks/CapsuleBars";
import { SectionHeading } from "@/components/ui/page-primitives";
import { parseDateValue } from "@/lib/ui/localDate";

import { useWeekCrew } from "./useWeekCrew";

/**
 * People logged on each of the last seven days. Loaded only when scrolled near,
 * so it costs nothing until looked for. If the figures would be missing or
 * short, it is left out rather than shown wrong.
 */
export function PeopleThisWeek({ siteId, siteName, className = "" }: { siteId: string; siteName?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const crew = useWeekCrew(siteId, near);
  const show = crew?.some((item) => item.people > 0);

  return (
    // While empty it takes back the gap the list gives it.
    <div ref={ref} className={`${show ? "" : "-mt-card"} ${className}`}>
      {show && (
        <Card>
          <SectionHeading aside={siteName && <span className="truncate text-sm text-ink-muted">{siteName}</span>}>
            People this week
          </SectionHeading>
          <div className="mt-3.5">
            <CapsuleBars
              look="wide"
              label="People logged per day, last 7 days"
              items={crew!.map(({ date, people }, index) => ({
                key: date,
                label: parseDateValue(date).toLocaleDateString("en-GB", { weekday: "short" }),
                value: people,
                display: people || "–",
                current: index === crew!.length - 1,
              }))}
            />
          </div>
        </Card>
      )}
    </div>
  );
}
