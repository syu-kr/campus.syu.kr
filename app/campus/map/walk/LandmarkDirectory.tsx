"use client";

import { memo, useState } from "react";
import { Button } from "@/app/components/Button";
import { Icon } from "@/app/components/Icon";
import { useDictionary } from "@/app/components/LocaleContext";
import { FacilityPanel } from "../components/FacilityPanel";
import { getBuildingById } from "../lib/mapData";
import type { Destination } from "./stops";

export default memo(function LandmarkDirectory({ place, buildingId }: { place: Destination; buildingId: string }) {
  const text = useDictionary().pages.map.walk;
  const [open, setOpen] = useState(false);
  const action = getBuildingById(buildingId)?.guide ? text.buildingGuide : text.facilities;
  return (
    <div className="mt-4">
      <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="building" size={18} />
        {text[place]} · {action}
      </Button>
      {open && <div className="mt-3"><FacilityPanel buildingId={buildingId} /></div>}
    </div>
  );
});
