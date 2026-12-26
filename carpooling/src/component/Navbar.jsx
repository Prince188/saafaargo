import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
    FaPlus,
    FaBars,
    FaTimes,
    FaChevronRight,
    FaShieldAlt
} from "react-icons/fa";

const NAV_LINKS = [
    { to: "/", label: "Home" },
    { to: "/how-it-works", label: "How it works" },
    { to: "/about-us", label: "About" },
];

const Navbar = () => {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [user, setUser] = useState(null);
    const [unreadCount, setUnreadCount] = useState(0);

    const location = useLocation();

    const loadUser = () => {
        try {
            const storedUser = JSON.parse(localStorage.getItem("user") || "null");
            setUser(storedUser);
        } catch {
            setUser(null);
        }
    };

    useEffect(() => {
        loadUser();
        setMobileMenuOpen(false);
        window.addEventListener("authChange", loadUser);
        return () => window.removeEventListener("authChange", loadUser);
    }, [location]);

    const fetchUnreadCount = async () => {
        try {
            const token = localStorage.getItem("token");
            if (!token) return;
            const res = await fetch(`${process.env.REACT_APP_API_URL}/notifications`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (res.ok) setUnreadCount(data.unreadCount || 0);
        } catch (err) {}
    };

    useEffect(() => {
        if (user) {
            fetchUnreadCount();
            const interval = setInterval(fetchUnreadCount, 30000);
            return () => clearInterval(interval);
        }
        setUnreadCount(0);
    }, [user]);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 8);
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        if (!mobileMenuOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape") setMobileMenuOpen(false);
        };
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [mobileMenuOpen]);

    const isAdmin = user?.role === "admin";
    const isActive = (path) => location.pathname.toLowerCase() === path.toLowerCase();

    const getInitials = () => {
        if (!user) return "";
        return ((user.firstName?.[0] || "") + (user.lastName?.[0] || "")).toUpperCase() || "?";
    };

    return (
        <>
            <header className="sticky top-0 left-0 right-0 z-[1000] px-3 sm:px-6 pt-2.5 pb-1 bg-transparent pointer-events-none">
                <div
                    className={`pointer-events-auto max-w-[1220px] mx-auto px-4 sm:px-6 h-14 sm:h-16 rounded-full bg-white/92 backdrop-blur-xl border transition-all duration-200 flex items-center justify-between gap-6 ${
                        scrolled
                            ? "border-black/[0.08] shadow-[0_10px_30px_rgba(26,58,46,0.10)]"
                            : "border-black/[0.06] shadow-[0_4px_16px_rgba(26,58,46,0.05)]"
                    }`}
                >
                    {/* LEFT: LOGO + TEXT NAVIGATION */}
                    <div className="flex items-center gap-8 lg:gap-10">
                        <Link
                            to="/"
                            className="flex items-center gap-2.5 shrink-0 no-underline focus:outline-none"
                            aria-label="SafarGo home"
                        >
                            <img
                                src="/logo.png"
                                alt="SafarGo"
                                width="112"
                                height="32"
                                decoding="async"
                                className="h-7 sm:h-8 w-auto object-contain"
                            />
                        </Link>

                        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
                            {NAV_LINKS.map((item) => {
                                const active = isActive(item.to);
                                return (
                                    <Link
                                        key={item.to}
                                        to={item.to}
                                        className={`relative py-2 px-1 text-[14px] transition-colors duration-150 no-underline font-display ${
                                            active
                                                ? "text-forest font-semibold"
                                                : "text-[#525853] font-medium hover:text-forest"
                                        }`}
                                    >
                                        <span>{item.label}</span>
                                        {active && (
                                            <span className="absolute -bottom-0.5 left-0 right-0 h-[2px] bg-forest rounded-full" />
                                        )}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>

                    {/* RIGHT: ACTIONS & ACCOUNT */}
                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <Link
                            to="/offer-ride"
                            className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-[13.5px] font-semibold transition-all duration-150 no-underline ${
                                user
                                    ? "bg-forest text-white hover:bg-forest-light shadow-sm"
                                    : "bg-[#ECF7F1] text-forest hover:bg-[#DCF1E5] border border-forest/15"
                            }`}
                        >
                            <FaPlus className="text-[10px]" />
                            <span className="hidden sm:inline">Offer a ride</span>
                            <span className="sm:hidden">Offer</span>
                        </Link>

                        {user ? (
                            <div className="flex items-center gap-2">
                                {isAdmin && (
                                    <Link
                                        to="/admin/dashboard"
                                        className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold text-forest bg-[#F5F2EB] hover:bg-[#EBE5D9] border border-[#E3DDD1] rounded-lg transition-colors duration-150 no-underline"
                                    >
                                        <FaShieldAlt className="text-[11px] text-sage" />
                                        <span>Admin</span>
                                    </Link>
                                )}

                                <Link
                                    to="/dashboard"
                                    className={`inline-flex items-center gap-2.5 pl-1.5 pr-2 sm:pr-3 py-1 rounded-full border transition-colors duration-150 no-underline ${
                                        isActive("/dashboard") || location.pathname.startsWith("/dashboard/")
                                            ? "bg-white border-forest text-forest"
                                            : "bg-white border-[#E3DDD1] hover:border-forest/40 text-charcoal"
                                    }`}
                                    aria-label="Account dashboard"
                                >
                                    <div className="relative w-7 h-7 rounded-full overflow-hidden bg-forest text-white flex items-center justify-center shrink-0">
                                        {user.profilePic ? (
                                            <img src={user.profilePic} alt="" width="28" height="28" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="text-[11px] font-bold tracking-tight">{getInitials()}</span>
                                        )}
                                    </div>
                                    <span className="hidden md:inline text-[13.5px] font-medium max-w-[110px] truncate">
                                        {user.firstName || "Dashboard"}
                                    </span>
                                    {unreadCount > 0 && (
                                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-forest text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                                            {unreadCount > 9 ? "9+" : unreadCount}
                                        </span>
                                    )}
                                </Link>
                            </div>
                        ) : (
                            <div className="hidden sm:flex items-center gap-2 pl-1">
                                <Link
                                    to="/login"
                                    className="px-3.5 py-2 text-[13.5px] font-medium text-[#37413C] hover:text-forest rounded-lg hover:bg-[#F5F2EB] transition-colors duration-150 no-underline"
                                >
                                    Log in
                                </Link>
                                <Link
                                    to="/register"
                                    className="px-4 py-2 text-[13.5px] font-semibold text-white bg-forest hover:bg-forest-light rounded-lg transition-colors duration-150 no-underline"
                                >
                                    Sign up
                                </Link>
                            </div>
                        )}

                        {/* MOBILE MENU BUTTON */}
                        <button
                            type="button"
                            className="lg:hidden w-9 h-9 rounded-lg border border-[#E3DDD1] bg-white hover:bg-[#F5F2EB] flex items-center justify-center cursor-pointer transition-colors duration-150"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Open menu"
                        >
                            <FaBars className="text-sm text-forest" />
                        </button>
                    </div>
                </div>
            </header>

            {/* MOBILE DRAWER */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-[2000] lg:hidden">
                    <div
                        className="absolute inset-0 bg-[#1A3A2E]/35 transition-opacity"
                        onClick={() => setMobileMenuOpen(false)}
                    />
                    <div className="absolute top-0 right-0 bottom-0 w-[300px] max-w-[85vw] bg-[#FDFBF7] border-l border-[#E3DDD1] shadow-[-12px_0_32px_rgba(26,58,46,0.12)] flex flex-col">
                        {/* Drawer Header */}
                        <div className="flex items-center justify-between px-5 h-16 border-b border-[#E3DDD1]">
                            <Link
                                to="/"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex items-center no-underline"
                            >
                                <img
                                    src="/logo.png"
                                    alt="SafarGo"
                                    className="h-8 w-auto object-contain"
                                />
                            </Link>
                            <button
                                type="button"
                                className="w-8 h-8 rounded-lg border border-[#E3DDD1] bg-white hover:bg-[#F5F2EB] flex items-center justify-center cursor-pointer transition-colors"
                                onClick={() => setMobileMenuOpen(false)}
                                aria-label="Close menu"
                            >
                                <FaTimes className="text-xs text-forest" />
                            </button>
                        </div>

                        {/* Navigation Links */}
                        <nav className="flex-1 overflow-y-auto px-4 py-5 flex flex-col justify-between">
                            <div className="space-y-1">
                                {NAV_LINKS.map((item) => {
                                    const active = isActive(item.to);
                                    return (
                                        <Link
                                            key={item.to}
                                            to={item.to}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className={`flex items-center justify-between px-3.5 py-3 rounded-lg text-[15px] no-underline transition-colors ${
                                                active
                                                    ? "bg-forest text-white font-semibold"
                                                    : "text-[#2A332D] font-medium hover:bg-[#F5F2EB]"
                                            }`}
                                        >
                                            <span>{item.label}</span>
                                            <FaChevronRight className={`text-[10px] ${active ? "text-white/70" : "text-[#9CA3AF]"}`} />
                                        </Link>
                                    );
                                })}

                                <Link
                                    to="/offer-ride"
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={`flex items-center justify-between px-3.5 py-3 rounded-lg text-[15px] no-underline transition-colors ${
                                        isActive("/offer-ride")
                                            ? "bg-forest text-white font-semibold"
                                            : "text-forest font-semibold bg-[#F5F2EB] hover:bg-[#EBE5D9]"
                                    }`}
                                >
                                    <span>Offer a ride</span>
                                    <FaPlus className="text-[11px]" />
                                </Link>
                            </div>

                            {/* Account Section */}
                            <div className="pt-5 mt-6 border-t border-[#E3DDD1] space-y-2.5">
                                {user ? (
                                    <>
                                        <Link
                                            to="/dashboard"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="flex items-center justify-between px-3.5 py-3 rounded-lg bg-white border border-[#E3DDD1] text-charcoal hover:border-forest/40 no-underline transition-colors"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-8 h-8 rounded-full bg-forest text-white flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
                                                    {user.profilePic ? (
                                                        <img src={user.profilePic} alt="" width="28" height="28" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                                                    ) : (
                                                        getInitials()
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[14px] font-semibold text-forest truncate">
                                                        {user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "My Account"}
                                                    </p>
                                                    <p className="text-[12px] text-[#6B7280]">View dashboard</p>
                                                </div>
                                            </div>
                                            {unreadCount > 0 && (
                                                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-forest text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                                                    {unreadCount > 9 ? "9+" : unreadCount}
                                                </span>
                                            )}
                                        </Link>

                                        {isAdmin && (
                                            <Link
                                                to="/admin/dashboard"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#F5F2EB] text-forest text-[14px] font-semibold no-underline hover:bg-[#EBE5D9] transition-colors"
                                            >
                                                <span>Admin dashboard</span>
                                                <FaShieldAlt className="text-xs text-sage" />
                                            </Link>
                                        )}
                                    </>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <Link
                                            to="/login"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="py-2.5 px-3 text-center rounded-lg border border-[#E3DDD1] bg-white text-[14px] font-semibold text-forest hover:bg-[#F5F2EB] no-underline transition-colors"
                                        >
                                            Log in
                                        </Link>
                                        <Link
                                            to="/register"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="py-2.5 px-3 text-center rounded-lg bg-forest text-white text-[14px] font-semibold hover:bg-forest-light no-underline transition-colors"
                                        >
                                            Sign up
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </nav>
                    </div>
                </div>
            )}
        </>
    );
};

export default Navbar;
