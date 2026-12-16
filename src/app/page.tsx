import { JourneyApp } from "@/components/JourneyApp";
import { journey } from "@/content/journey.config";
import { validateConfig } from "@/engine/validateConfig";

if (process.env.NODE_ENV !== "production") {
  validateConfig(journey);
}

export default function Home() {
  return <JourneyApp />;
}
