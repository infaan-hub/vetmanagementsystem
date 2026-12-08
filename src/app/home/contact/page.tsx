import type { Metadata } from "next";
import Contact from "@/legacy-pages/Contact";

export const metadata: Metadata = {
  title: "Contact Us — Veterinary Management System",
  description:
    "Contact the Veterinary Management System team by email, phone or WhatsApp, or send us a message about your pet.",
  alternates: { canonical: "/home/contact" },
  openGraph: {
    title: "Contact Us — Veterinary Management System🐾",
    description:
      "Contact the Veterinary Management System team by email, phone or WhatsApp, or send us a message about your pet.",
    url: "https://veterinarymanagementsystem.vercel.app/home/contact",
    siteName: "Veterinary Management System",
    type: "website",
  },
};

export default function Page() {
  return <Contact />;
}
