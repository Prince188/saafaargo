import React, { useEffect } from "react";
import { FaArrowRight, FaCar, FaTimes, FaUserFriends } from "react-icons/fa";

export const ROLE_PROMPT_SEEN_KEY = "safargo_role_prompt_seen";

export function hasSeenRolePrompt() {
    try {
        return sessionStorage.getItem(ROLE_PROMPT_SEEN_KEY) === "true";
    } catch {
        return false;
    }
}

export function markRolePromptSeen() {
    try {
        sessionStorage.setItem(ROLE_PROMPT_SEEN_KEY, "true");
    } catch {
        // Ignore sessionStorage errors in restricted browsing modes
    }
}

/**
 * First-visit role selection modal shown on the Home screen when arriving
 * directly from outside, routing drivers to /offer-ride and keeping passengers on Home.
 */
export default function RoleEntryModal({
    isOpen,
    onSelectPassenger,
    onSelectDriver,
    onClose,
}) {
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                onClose();
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-entry-title"
        >
            <div
                className="relative w-full sm:max-w-[540px] bg-[#FDFBF7] rounded-t-[28px] sm:rounded-[30px] border border-black/[0.06] shadow-[0_24px_64px_rgba(26,58,46,0.22)] p-6 sm:p-8 animate-fade-in-up"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close role selection popup"
                    className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center text-[#525853] transition-colors cursor-pointer"
                >
                    <FaTimes className="text-sm" />
                </button>

                <div className="text-center mb-6 pr-6 sm:pr-0">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-forest/10 text-forest text-[11px] font-bold tracking-[0.14em] uppercase mb-3">
                        Welcome to SafarGo
                    </span>
                    <h2
                        id="role-entry-title"
                        className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1D1D1F] leading-tight"
                    >
                        How are you travelling today?
                    </h2>
                    <p className="text-[14px] text-[#6E6E73] mt-1.5">
                        Choose an option so we can take you to the right place.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Passenger Option */}
                    <button
                        type="button"
                        onClick={onSelectPassenger}
                        className="group text-left bg-white hover:bg-[#F5F8F6] border border-black/[0.08] hover:border-forest/40 rounded-2xl p-5 transition-all duration-200 shadow-[0_4px_16px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_28px_rgba(26,58,46,0.12)] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer flex flex-col justify-between"
                    >
                        <div>
                            <div className="w-11 h-11 rounded-xl bg-forest/10 text-forest flex items-center justify-center text-lg mb-4 group-hover:scale-105 transition-transform">
                                <FaUserFriends />
                            </div>
                            <h3 className="text-[17px] font-bold text-[#1D1D1F] mb-1">
                                I'm a Passenger
                            </h3>
                            <p className="text-[13px] text-[#6E6E73] leading-relaxed">
                                Find available rides on your route and book verified seats.
                            </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-black/[0.05] flex items-center justify-between text-[13px] font-semibold text-forest">
                            <span>Search Rides</span>
                            <FaArrowRight className="text-xs transition-transform duration-200 group-hover:translate-x-1" />
                        </div>
                    </button>

                    {/* Driver Option */}
                    <button
                        type="button"
                        onClick={onSelectDriver}
                        className="group text-left bg-gradient-primary text-white border border-forest rounded-2xl p-5 transition-all duration-200 shadow-[0_8px_24px_rgba(26,58,46,0.25)] hover:shadow-[0_14px_32px_rgba(26,58,46,0.34)] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer flex flex-col justify-between"
                    >
                        <div>
                            <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center text-lg mb-4 group-hover:scale-105 transition-transform">
                                <FaCar />
                            </div>
                            <h3 className="text-[17px] font-bold text-white mb-1">
                                I'm a Driver
                            </h3>
                            <p className="text-[13px] text-white/80 leading-relaxed">
                                Driving with empty seats? Publish your ride and split fuel costs.
                            </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-[13px] font-semibold text-white">
                            <span>Offer a Ride</span>
                            <FaArrowRight className="text-xs transition-transform duration-200 group-hover:translate-x-1" />
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}
