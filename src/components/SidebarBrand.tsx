import vmsLogo from "@/assets/vmslogo.jpeg";

// Brand block shown at the top of every app sidebar (logo + system name),
// replacing the old system title that used to sit in the main top header.
export default function SidebarBrand() {
  return (
    <div className="sidebar-brand">
      <img src={vmsLogo.src} alt="" className="sidebar-logo" width={46} height={46} />
      <span className="sidebar-brand-text">Veterinary Management System🐾</span>
    </div>
  );
}
