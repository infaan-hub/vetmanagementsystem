"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Hamburger toggle for the sidebar drawer on narrow viewports: shows the
// sidebar opening from the side (overlay) instead of stacked below content.
// Hidden on public/auth pages; closes on navigation, sidebar link click, or Escape.
export default function MobileSidebarControl() {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const hideOnPaths = ["/", "/home", "/home/", "/home/contact", "/login", "/register", "/doctor/login", "/doctor/register", "/admin/login", "/logout"];
  const shouldHide = hideOnPaths.includes(path ?? "");

  function closeSidebar() {
    setOpen(false);
    document.body.classList.remove("mobile-sidebar-open");
  }

  useEffect(() => {
    closeSidebar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest(".sidebar a, .crud-sidebar a");
      if (link) {
        closeSidebar();
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeSidebar();
      }
    };

    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (shouldHide) return null;

  return (
    <button
      type="button"
      className="mobile-menu-toggle"
      aria-label="Toggle sidebar menu"
      aria-expanded={open}
      onClick={() => {
        const next = !open;
        setOpen(next);
        document.body.classList.toggle("mobile-sidebar-open", next);
      }}
    >
      <span className="hamburger" aria-hidden="true">
        <span className="hamburger-bar" />
        <span className="hamburger-bar" />
        <span className="hamburger-bar" />
      </span>
    </button>
  );
}
