"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Ported from App.jsx: shows the mobile hamburger toggle everywhere except
// the public/auth pages, and closes the sidebar on navigation/link click.
export default function MobileSidebarControl() {
  const path = usePathname();

  const hideOnPaths = ["/", "/home", "/home/", "/login", "/register", "/doctor/login", "/doctor/register", "/logout"];
  const shouldHide = hideOnPaths.includes(path ?? "");

  useEffect(() => {
    document.body.classList.remove("mobile-sidebar-open");
  }, [path]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest(".sidebar a, .crud-sidebar a");
      if (link) {
        document.body.classList.remove("mobile-sidebar-open");
      }
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  if (shouldHide) return null;

  return (
    <button
      type="button"
      className="mobile-menu-toggle"
      aria-label="Toggle sidebar menu"
      onClick={() => document.body.classList.toggle("mobile-sidebar-open")}
    >
      <span className="hamburger" aria-hidden="true">
        <span className="hamburger-bar" />
        <span className="hamburger-bar" />
        <span className="hamburger-bar" />
      </span>
    </button>
  );
}
