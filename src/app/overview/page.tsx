"use client";

import PrivateRoute from "@/components/PrivateRoute";
import OverviewRoute from "@/components/OverviewRoute";

export default function Page() {
  return (
    <PrivateRoute allowedRoles={["customer", "admin"]}>
      <OverviewRoute />
    </PrivateRoute>
  );
}
