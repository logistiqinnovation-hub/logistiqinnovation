import React, { useState, useCallback, useRef, useEffect, memo } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { AdminSidebarLinks } from "../../utils/AdminSidebarLinks";
import { FaChevronDown, FaChevronRight, FaUser } from "react-icons/fa";
import NewLoad from "../../pages/admin/dispatch/NewLoad";
import Logo from "../../assets/images/LI.png";
import FullLogo from "../../assets/FleetGo.png";
import { getDashboardRoute } from "../../utils/auth";
import { useSelector, shallowEqual } from "react-redux";
import type { RootState } from "../../redux/store";

// Match a whole route segment, so "company" does not also match "company-documents".
const isAdminPathMatch = (pathname: string, key: string) => {
  const base = `/admin/${key}`;
  return pathname === base || pathname.startsWith(`${base}/`);
};

interface SidebarProps {
  isCollapsed?: boolean;
  onToggle?: () => void;
}

type Flyout = { key: string; top: number; left: number } | null;

const Sidebar: React.FC<SidebarProps> = ({ isCollapsed = false, onToggle }) => {
  const location = useLocation();
  const [openMenus, setOpenMenus] = useState<string[]>(() =>
    // Auto-open the parent whose child route is currently active
    AdminSidebarLinks.filter(l => l.children?.some(c => isAdminPathMatch(window.location.pathname, c.key))).map(l => l.key)
  );
  const [flyout, setFlyout] = useState<Flyout>(null);
  const flyoutTimer = useRef<number | null>(null);

  const isChildActive = useCallback((child: { key: string }) =>
    isAdminPathMatch(location.pathname, child.key), [location.pathname]);

  const openFlyout = useCallback((key: string, el: HTMLElement) => {
    if (flyoutTimer.current) window.clearTimeout(flyoutTimer.current);
    const r = el.getBoundingClientRect();
    setFlyout({ key, top: r.top, left: r.right + 8 });
  }, []);

  const scheduleCloseFlyout = useCallback(() => {
    if (flyoutTimer.current) window.clearTimeout(flyoutTimer.current);
    flyoutTimer.current = window.setTimeout(() => setFlyout(null), 150);
  }, []);

  const keepFlyout = useCallback(() => {
    if (flyoutTimer.current) window.clearTimeout(flyoutTimer.current);
  }, []);

  // Close flyout when sidebar expands or route changes
  useEffect(() => { setFlyout(null); }, [isCollapsed, location.pathname]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const { userInfo } = useSelector((state: RootState) => state.userAuth, shallowEqual);
  

  // Toggle expand/collapse for parent menus
  const toggleMenu = useCallback((key: string) => {
    setOpenMenus((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }, []);

  // Helper function to check if route is active
  const isActiveLink = (linkKey: string, isActive: boolean, pathname: string) => {
    // Handle dashboard route (can be index or /admin/dashboard)
    if (linkKey === "dashboard" || linkKey === "/admin/dashboard") {
      return pathname === "/admin/" || pathname === "/admin/dashboard";
    }
    return isActive;
  };

  // Handle link click: either navigate or open drawer
  const handleClick = useCallback((link: any) => {
    if (link.action === "open-new-load") {
      setSidebarOpen(true);
    }
  }, []);

  return (
    <>
      <style>{`
        .sidebar-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .sidebar-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.08);
          border-radius: 2px;
        }
        .sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.15);
        }
        .sidebar-item-active {
          background: linear-gradient(to right, #06377a 0%, #06377a 55%, #121A2B 100%);
          border-radius: 8px;
        }
        .sidebar-item-hover:hover:not(.sidebar-item-active) {
          background: rgba(13, 71, 200, 0.15);
          border-radius: 8px;
        }
        .sidebar-icon-active {
          filter: drop-shadow(0 0 5px rgba(255,255,255,0.7)) brightness(1.3);
        }
      `}</style>

      <aside className={`h-screen flex flex-col bg-[var(--bg-card)] text-[var(--text-primary)] relative z-10 shadow-sm transition-all duration-300 ${isCollapsed ? 'w-20' : 'w-56'
        }`}>
        {/* Logo - fixed at top */}
        <div className={`flex-shrink-0 flex items-center border-b border-theme py-4 ${isCollapsed ? 'flex-col gap-3 px-2' : 'justify-between pl-4 pr-2 gap-2'}`}>
          <div
            className="cursor-pointer flex items-center justify-center min-w-0"
            onClick={() => navigate(getDashboardRoute())}
          >
            {isCollapsed ? (
              <img
                src={Logo}
                alt="FleetGo Logo"
                className="h-auto w-6 transition-all duration-300"
              />
            ) : (
              <img
                src={FullLogo}
                alt="FleetGo Logo"
                className="h-auto max-h-10 max-w-[140px] transition-all duration-300"
              />
            )}
          </div>
          {onToggle && (
            <button
              onClick={onToggle}
              className="header-btn flex-shrink-0"
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          )}
        </div>

        {/* Menu with scroll */}
        <div
          className="flex-1 flex flex-col relative overflow-y-auto overflow-x-hidden sidebar-scroll min-h-0"
          style={{
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(255,255,255,0.08) transparent'
          }}
        >
          <div className="flex-1">
            <ul className="py-2 space-y-0.5">
              {AdminSidebarLinks.map((link) => (
                <li
                  key={link.key || link.label}
                  className={`px-2 ${isCollapsed ? '' : ''}`}
                >
                  {link.children ? (
                    // --- PARENT MENU ---
                    <>
                      {(() => {
                        const parentActive = link.children.some(isChildActive);
                        const isOpen = openMenus.includes(link.key);
                        return (
                      <button
                        onClick={(e) => isCollapsed ? openFlyout(link.key, e.currentTarget) : toggleMenu(link.key)}
                        onMouseEnter={(e) => isCollapsed && openFlyout(link.key, e.currentTarget)}
                        onMouseLeave={() => isCollapsed && scheduleCloseFlyout()}
                        data-menu-key={link.key}
                        aria-haspopup={isCollapsed ? "menu" : undefined}
                        aria-expanded={isCollapsed ? flyout?.key === link.key : isOpen}
                        className={`w-full transition-all duration-200 group rounded-lg sidebar-item-hover ${isCollapsed
                          ? 'flex flex-col items-center justify-center px-2 py-2'
                          : 'flex items-center px-3 py-2 gap-3'
                          } ${parentActive && (isCollapsed || !isOpen) ? 'sidebar-item-active' : ''}`}
                        title={isCollapsed ? undefined : link.label}
                      >
                        <span className={`transition-all duration-200 flex-shrink-0 ${isCollapsed ? 'text-2xl mb-1' : 'text-xl'}
                          ${parentActive || isOpen ? 'text-white' : 'text-secondary group-hover:text-white'} ${parentActive ? 'sidebar-icon-active' : ''}`}>
                          {link.icon}
                        </span>
                        {!isCollapsed && (
                          <>
                            <span className={`flex-1 text-sm font-medium text-left transition-colors
                              ${parentActive || isOpen ? 'text-white' : 'text-primary group-hover:text-white'}`}>
                              {link.label}
                            </span>
                            <span className={`flex-shrink-0 text-xs ${isOpen ? 'text-white/70' : 'text-secondary'}`}>
                              {openMenus.includes(link.key) ? <FaChevronDown /> : <FaChevronRight />}
                            </span>
                          </>
                        )}
                      </button>
                        );
                      })()}

                      {/* Expanded children */}
                      {!isCollapsed && openMenus.includes(link.key) && (
                        <ul className="mt-0.5 space-y-0.5">
                          {link.children.map((child) => {
                            const activeState = isChildActive(child);
                            return (
                              <li key={child.key} className="px-1">
                                <NavLink
                                  to={`/admin/${child.key}`}
                                  className={`flex items-center w-full px-3 py-1.5 pl-9 gap-3 text-sm font-medium rounded-lg transition-all duration-200 group sidebar-item-hover
                                    ${activeState ? 'sidebar-item-active text-white' : 'text-secondary'}`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 flex-shrink-0" />
                                  <span className="flex-1 text-left truncate">{child.label}</span>
                                </NavLink>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </>
                  ) : link.action ? (
                    // --- SPECIAL ACTION ---
                    <button
                      onClick={() => handleClick(link)}
                      className={`w-full transition-all duration-200 group rounded-lg sidebar-item-hover ${isCollapsed
                        ? 'flex flex-col items-center justify-center px-2 py-2'
                        : 'flex items-center px-3 py-2 gap-3'}`}
                      title={link.label}
                    >
                      <span className={`transition-all duration-200 flex-shrink-0 ${isCollapsed ? 'text-2xl mb-1' : 'text-xl'} text-secondary group-hover:text-white`}>
                        {link.icon}
                      </span>
                      {!isCollapsed && (
                        <span className="flex-1 text-sm font-medium text-primary group-hover:text-white text-left">
                          {link.label}
                        </span>
                      )}
                    </button>
                  ) : (
                    // --- NORMAL LINK ---
                    <NavLink
                      to={link.key === "dashboard" ? "/admin/" : link.key.startsWith("/") ? link.key : `/admin/${link.key}`}
                      className={({ isActive }) => {
                        const pathname = window.location.pathname;
                        const activeState = isActiveLink(link.key, isActive, pathname);
                        return `w-full transition-all duration-200 group rounded-lg sidebar-item-hover ${isCollapsed
                          ? 'flex flex-col items-center justify-center px-2 py-2'
                          : 'flex items-center px-3 py-2 gap-3'
                          } ${activeState ? 'sidebar-item-active' : ''}`;
                      }}
                      title={link.label}
                    >
                      {({ isActive }) => {
                        const pathname = window.location.pathname;
                        const activeState = isActiveLink(link.key, isActive, pathname);
                        return (
                          <>
                            <span className={`transition-all duration-200 flex-shrink-0 ${isCollapsed ? 'text-2xl mb-1' : 'text-xl'}
                              ${activeState ? 'text-white sidebar-icon-active' : 'text-secondary group-hover:text-white'}`}>
                              {link.icon}
                            </span>
                            {!isCollapsed && (
                              <span className={`flex-1 text-sm font-medium text-left
                                ${activeState ? 'text-white' : 'text-primary group-hover:text-white'}`}>
                                {link.label}
                              </span>
                            )}
                          </>
                        );
                      }}
                    </NavLink>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Profile section — fixed at bottom, outside scroll */}
        <div className="flex-shrink-0 border-t border-[rgba(255,255,255,0.08)]">
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2 py-3 px-2">
              <button
                onClick={() => navigate('/admin/profile')}
                className="w-9 h-9 rounded-full bg-[#42aeec]/20 flex items-center justify-center text-[#42aeec] hover:bg-[#42aeec]/30 transition-all"
                title={userInfo?.userData?.name || 'Profile'}
              >
                <FaUser size={14} />
              </button>


            </div>
          ) : (
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="w-9 h-9 rounded-full bg-[#42aeec]/20 flex-shrink-0 flex items-center justify-center text-[#42aeec]">
                <FaUser size={14} />
              </div>
              <button
                onClick={() => navigate('/admin/profile')}
                className="flex-1 text-left min-w-0 hover:opacity-80 transition-opacity"
              >
                <p className="text-sm font-semibold text-primary truncate">
                  {userInfo?.userData?.name || 'Admin'}
                </p>
                <p className="text-xs text-secondary truncate">
                  Administrator
                </p>
              </button>

            </div>
          )}
        </div>
      </aside>

      {/* --- Collapsed-sidebar flyout for parent menus (e.g. Settings) --- */}
      {isCollapsed && flyout && (() => {
        const parent = AdminSidebarLinks.find(l => l.key === flyout.key);
        if (!parent?.children) return null;
        const maxTop = Math.max(8, window.innerHeight - (parent.children.length * 36 + 56));
        return (
          <div
            role="menu"
            onMouseEnter={keepFlyout}
            onMouseLeave={scheduleCloseFlyout}
            className="fixed z-[60] min-w-[200px] rounded-lg border border-theme bg-[var(--bg-card)] shadow-2xl py-2"
            style={{ top: Math.min(flyout.top, maxTop), left: flyout.left }}
          >
            <p className="px-4 pb-2 mb-1 text-xs font-semibold uppercase tracking-wide text-secondary border-b border-theme">
              {parent.label}
            </p>
            <ul className="px-1 mb-0 space-y-0.5">
              {parent.children.map(child => {
                const active = isChildActive(child);
                return (
                  <li key={child.key}>
                    <NavLink
                      to={`/admin/${child.key}`}
                      role="menuitem"
                      onClick={() => setFlyout(null)}
                      className={`flex items-center gap-3 px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap sidebar-item-hover ${active ? 'sidebar-item-active text-white' : 'text-primary'}`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 flex-shrink-0" />
                      {child.label}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })()}

      {/* --- Drawer for New Load --- */}
      <div
        className={`fixed top-0 right-0 h-full max-w-5xl w-full bg-[var(--bg-card)] text-[var(--text-primary)] bg-opacity-95 backdrop-blur-xl shadow-2xl transform transition-transform duration-500 ease-out z-[9999] border-l border-theme border-opacity-50 ${sidebarOpen ? "translate-x-0" : "translate-x-full"
          }`}
      >
        <NewLoad onClose={() => setSidebarOpen(false)} />
      </div>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[9998] bg-gray-900/50 backdrop-blur-sm transition-all duration-500"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </>
  );
};

export default memo(Sidebar);