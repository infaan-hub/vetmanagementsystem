import { redirect } from "next/navigation";

// Convenience alias so /doctor/dashboard works too.
export default function DoctorDashboardAliasPage() {
  redirect("/doctor-dashboard");
}
