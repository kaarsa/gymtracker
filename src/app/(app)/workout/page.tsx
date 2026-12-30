import type { Metadata } from "next";
import { WorkoutView } from "@/components/views/workout-view";

export const metadata: Metadata = { title: "Workout" };

export default function Page() {
  return <WorkoutView />;
}
