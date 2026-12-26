import PhonePageClient from "@/app/features/phone/PhonePageClient";
import { getHomePhoneNumbers } from "@/lib/server/home-data";

export async function PhonePage() {
  const initialPhoneNumbers = await getHomePhoneNumbers();
  return <PhonePageClient initialPhoneNumbers={initialPhoneNumbers} />;
}
