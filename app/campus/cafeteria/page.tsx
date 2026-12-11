import { unstable_rethrow } from "next/navigation";

import { CafeteriaPageClient } from "@/app/features/cafeteria/CafeteriaPageClient";
import type { StudentRestaurantInitialData } from "@/app/features/cafeteria/useStudentRestaurantMenu";
import { getKoreaNow } from "@/lib/home";
import { getHomeCafeteriaSnapshot } from "@/lib/server/home-data";
import { readPublicDataBundle } from "@/lib/server/public-data";
import { publicDataFirebaseEnabled } from "@/lib/server/public-data-storage";
import { parseStudentRestaurantMenu, parseStudentRestaurantPublicUrl } from "@/lib/student-restaurant";

async function getStudentRestaurantInitialData(firebaseDataEnabled: boolean): Promise<StudentRestaurantInitialData | undefined> {
  try {
    if (!firebaseDataEnabled) parseStudentRestaurantPublicUrl(process.env.NEXT_PUBLIC_CAFETERIA_JSON_URL?.trim() ?? "");
    const file = "student-restaurant-1.json";
    const { data, source } = await readPublicDataBundle([file]);
    const menu = parseStudentRestaurantMenu(data[file]);
    return {
      menu: firebaseDataEnabled && source === "bundled-fallback" ? { ...menu, firebaseFallback: true } : menu,
      fetchedAt: Date.now(),
    };
  } catch (error) {
    unstable_rethrow(error);
    return undefined;
  }
}

export default async function CafeteriaPage({
  searchParams,
}: { searchParams: Promise<{ restaurant?: string | string[] }> }) {
  const { restaurant } = await searchParams;
  const selectedRestaurant = Array.isArray(restaurant) ? restaurant[0] : restaurant;
  const firebaseDataEnabled = publicDataFirebaseEnabled();
  const [initialSnapshot, initialStudentRestaurant] = await Promise.all([
    getHomeCafeteriaSnapshot(),
    selectedRestaurant === "manna" ? getStudentRestaurantInitialData(firebaseDataEnabled) : undefined,
  ]);
  const now = getKoreaNow();

  return (
    <CafeteriaPageClient
      initialSnapshot={initialSnapshot}
      initialNowIso={now.toISOString()}
      firebaseDataEnabled={firebaseDataEnabled}
      initialStudentRestaurant={initialStudentRestaurant}
    />
  );
}
