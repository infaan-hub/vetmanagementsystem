"use client";

import PrivateRoute from "@/components/PrivateRoute";
import OverviewRoute from "@/components/OverviewRoute";

export default function Page() {
  return (
    <PrivateRoute allowedRoles={["doctor", "admin"]}>
      <OverviewRoute />
    </PrivateRoute>
  );
}
