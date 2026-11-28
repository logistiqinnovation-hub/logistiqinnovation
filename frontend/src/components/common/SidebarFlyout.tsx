/* eslint-disable react-refresh/only-export-components -- hook and component are used together */
/* eslint-disable @typescript-eslint/no-explicit-any -- sidebar link configs are loosely typed per portal */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, useLocation } from "react-router-dom";

// When a sidebar is collapsed to icons, parent menus (Settings, Resources...) have no room
// to expand. Hovering or clicking the parent icon opens this flyout with its sub-items.

type FlyoutPos = { key: string; top: number; left: number } | null;

export const useSidebarFlyout = (isCollapsed?: boolean) => {
    const location = useLocation();
    const [pos, setPos] = useState<FlyoutPos>(null);
    const timer = useRef<number | null>(null);

    const clear = () => { if (timer.current) window.clearTimeout(timer.current); };
    const open = useCallback((key: string, el: HTMLElement) => {
        clear();
        const r = el.getBoundingClientRect();
        setPos({ key, top: r.top, left: r.right + 8 });
    }, []);
    const scheduleClose = useCallback(() => {
        clear();
        timer.current = window.setTimeout(() => setPos(null), 150);
    }, []);
    const keepOpen = useCallback(() => clear(), []);
    const close = useCallback(() => { clear(); setPos(null); }, []);

    useEffect(() => { setPos(null); }, [isCollapsed, location.pathname]);
    useEffect(() => () => clear(), []);

    /** Spread onto the parent menu button. Expanded: normal toggle. Collapsed: flyout. */
    const parentProps = (key: string, toggle: () => void) => ({
        onClick: (e: React.MouseEvent<HTMLElement>) => (isCollapsed ? open(key, e.currentTarget) : toggle()),
        onMouseEnter: (e: React.MouseEvent<HTMLElement>) => { if (isCollapsed) open(key, e.currentTarget); },
        onMouseLeave: () => { if (isCollapsed) scheduleClose(); },
        "aria-haspopup": isCollapsed ? ("menu" as const) : undefined,
    });

    return { pos, isCollapsed: !!isCollapsed, keepOpen, scheduleClose, close, parentProps };
};

interface SidebarFlyoutProps {
    state: ReturnType<typeof useSidebarFlyout>;
    links: any[];
    /** How a child's NavLink `to` is built in this portal (defaults to child.key). */
    resolveTo?: (child: any) => string;
}

export const SidebarFlyout = ({ state, links, resolveTo = (c) => c.key }: SidebarFlyoutProps) => {
    const location = useLocation();
    if (!state.isCollapsed || !state.pos) return null;
    const parent = links.find((l) => l.key === state.pos!.key);
    if (!parent?.children?.length) return null;

    const maxTop = Math.max(8, window.innerHeight - (parent.children.length * 36 + 56));

    return createPortal(
        <div
            role="menu"
            onMouseEnter={state.keepOpen}
            onMouseLeave={state.scheduleClose}
            className="fixed z-[1000] min-w-[200px] max-h-[80vh] overflow-y-auto rounded-lg border border-theme bg-[var(--bg-card)] shadow-2xl py-2"
            style={{ top: Math.min(state.pos.top, maxTop), left: state.pos.left }}
        >
            <p className="px-4 pb-2 mb-1 text-xs font-semibold uppercase tracking-wide text-secondary border-b border-theme">
                {parent.label}
            </p>
            <ul className="px-1 mb-0 space-y-0.5">
                {parent.children.map((child: any) => {
                    const to = resolveTo(child);
                    const active = location.pathname === to || location.pathname.startsWith(to + "/");
                    return (
                        <li key={child.key}>
                            <NavLink
                                to={to}
                                role="menuitem"
                                onClick={state.close}
                                className={`flex items-center gap-3 px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-colors hover:bg-[rgba(13,71,200,0.15)] ${active ? "bg-[#06377a] text-white" : "text-primary"}`}
                            >
                                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 flex-shrink-0" />
                                {child.label}
                            </NavLink>
                        </li>
                    );
                })}
            </ul>
        </div>,
        document.body
    );
};
