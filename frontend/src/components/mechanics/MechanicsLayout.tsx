import { useState } from "react";
import { Outlet } from "react-router-dom";
import MechanicsSidebar from "./MechanicsSidebar";
import MechanicsHeader from "./MechanicsHeader";

interface MechanicsLayoutProps {
  basePath?: string;
}

function MechanicsLayout({ basePath = "/admin/mechanics" }: MechanicsLayoutProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640); // start collapsed on phones

  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  return (
    <div className="flex h-screen bg-[#eeeeee]">
      <div className="flex-shrink-0 h-screen overflow-hidden">
        <MechanicsSidebar isCollapsed={isSidebarCollapsed} basePath={basePath} onToggle={() => setIsSidebarCollapsed((c) => !c)} />
      </div>

      <div className="flex flex-col flex-1 h-full overflow-hidden">
        <div className="flex-shrink-0 fleet-header-container">
          <MechanicsHeader isSidebarCollapsed={isSidebarCollapsed} onToggleSidebar={toggleSidebar} basePath={basePath} />
        </div>

        <main className="flex-1 overflow-y-auto pb-24">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MechanicsLayout;

