import type { Metadata } from "next";
import Home from "@/legacy-pages/Home";

export const metadata: Metadata = {
  title: "Veterinary Management System — Pet Care, Appointments & Medical Records",
  description:
    "Manage pets, appointments, treatments, allergy alerts, vital signs and medical records in one secure platform for veterinary doctors and pet owners.",
  alternates: { canonical: "/home/" },
  openGraph: {
    title: "Veterinary Management System🐾",
    description:
      "Manage pets, appointments, treatments, and medical records in one secure and easy platform for doctors and customers.",
    url: "https://veterinarymanagementsystem.vercel.app/home/",
    siteName: "Veterinary Management System",
    type: "website",
  },
};

export default function Page() {
  return <Home />;
}
