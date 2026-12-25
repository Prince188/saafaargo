import React, { useState } from "react";
import { FaCheckCircle, FaShieldAlt, FaMapMarkerAlt } from "react-icons/fa";

const SAMPLE_CORRIDORS = [
  {
    id: "del-jai",
    label: "Delhi ➔ Jaipur",
    fare: "₹420",
    time: "4h 30m",
    driver: "Aarav M. · 4.9★",
    pickup: "IFFCO Chowk · 07:15 AM",
    seats: "2 seats left",
  },
  {
    id: "bom-pun",
    label: "Mumbai ➔ Pune",
    fare: "₹310",
    time: "2h 50m",
    driver: "Sneha R. · 4.9★",
    pickup: "Vashi Plaza · 08:00 AM",
    seats: "1 seat left",
  },
  {
    id: "blr-mys",
    label: "Bengaluru ➔ Mysuru",
    fare: "₹260",
    time: "2h 30m",
    driver: "Karthik N. · 4.8★",
    pickup: "Silk Board · 06:45 AM",
    seats: "3 seats left",
  },
];

/**
 * Custom flat geometric SVG hero illustration inside a rounded arch
 * with dot-grid backdrop, interactive corridor toggle, and floating live pills.
 */
export default function HeroCarpoolIllustration({ onSelectCorridor }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const corridor = SAMPLE_CORRIDORS[activeIdx];

  const handlePick = (idx) => {
    setActiveIdx(idx);
    if (onSelectCorridor) {
      const [from, to] = SAMPLE_CORRIDORS[idx].label.split(" ➔ ");
      onSelectCorridor(from, to);
    }
  };

  return (
    <div className="relative w-full max-w-[490px] mx-auto select-none">
      {/* Handwritten Caveat annotation */}
      <div className="hidden sm:flex items-center gap-1.5 justify-end mb-2 pr-4 font-hand text-[20px] text-forest/80 -rotate-2">
        <span>tap a route below to preview</span>
        <svg width="26" height="22" viewBox="0 0 26 22" fill="none" className="text-forest/70 translate-y-1">
          <path
            d="M4 3C12 4 19 9 20 18M20 18L15 14M20 18L24 13"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Rounded Arch Container with Dot-Grid Backdrop */}
      <div className="relative rounded-t-[220px] rounded-b-[32px] bg-[#ECF7F1] border border-forest/10 p-5 sm:p-7 pb-6 shadow-[0_20px_50px_rgba(26,58,46,0.08)] overflow-visible dot-grid-bg">
        {/* Soft Sun Circle */}
        <div className="absolute top-10 right-12 w-16 h-16 rounded-full bg-[#FDE68A]/70 blur-[1px] pointer-events-none" />

        {/* Interactive Corridor Switcher Pills */}
        <div className="relative z-10 flex flex-wrap justify-center gap-1.5 mb-4">
          {SAMPLE_CORRIDORS.map((item, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(idx)}
                className={`px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-forest text-white shadow-sm scale-[1.03]"
                    : "bg-white/85 text-forest/80 hover:bg-white border border-forest/10"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Custom Flat Geometric Carpool Highway Scene (SVG) */}
        <svg
          viewBox="0 0 420 230"
          className="w-full h-auto relative z-10 drop-shadow-sm"
          role="img"
          aria-label="Illustrated intercity carpool route with pickup and destination"
        >
          {/* Distant Hills */}
          <path
            d="M0 170 Q80 120 175 162 T360 148 L420 165 L420 210 L0 210 Z"
            fill="#CFE6D8"
          />
          <path
            d="M0 182 Q130 146 250 175 T420 168 L420 210 L0 210 Z"
            fill="#B8DBC6"
          />

          {/* Stylised Trees */}
          <g transform="translate(38, 128)">
            <rect x="7" y="24" width="4" height="18" rx="2" fill="#1A3A2E" opacity="0.65" />
            <circle cx="9" cy="18" r="13" fill="#5D8B6F" />
          </g>
          <g transform="translate(358, 124)">
            <rect x="8" y="26" width="4" height="18" rx="2" fill="#1A3A2E" opacity="0.65" />
            <circle cx="10" cy="18" r="14" fill="#4B7A5E" />
          </g>

          {/* Curved Highway Road */}
          <rect x="12" y="176" width="396" height="32" rx="16" fill="#1A3A2E" />
          <line
            x1="32"
            y1="192"
            x2="388"
            y2="192"
            stroke="#FDE68A"
            strokeWidth="2.5"
            strokeDasharray="10 10"
            className="animate-dash-flow"
          />

          {/* Animated Route Arc above Car */}
          <path
            d="M72 152 Q210 62 348 148"
            fill="none"
            stroke="#055035"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            className="animate-dash-flow"
          />

          {/* Origin Pin */}
          <g transform="translate(56, 126)">
            <circle cx="16" cy="26" r="6" fill="#055035" opacity="0.2" />
            <path
              d="M16 0C9.4 0 4 5.4 4 12C4 20.4 16 28 16 28C16 28 28 20.4 28 12C28 5.4 22.6 0 16 0Z"
              fill="#055035"
            />
            <circle cx="16" cy="12" r="4.5" fill="#FFFFFF" />
          </g>

          {/* Destination Pin */}
          <g transform="translate(332, 122)">
            <circle cx="16" cy="26" r="6" fill="#C4A484" opacity="0.3" />
            <path
              d="M16 0C9.4 0 4 5.4 4 12C4 20.4 16 28 16 28C16 28 28 20.4 28 12C28 5.4 22.6 0 16 0Z"
              fill="#D97706"
            />
            <circle cx="16" cy="12" r="4.5" fill="#FFFFFF" />
          </g>

          {/* Flat Geometric Carpool Sedan in Center */}
          <g transform="translate(148, 128)">
            {/* Car Shadow */}
            <ellipse cx="62" cy="48" rx="54" ry="5" fill="#0B1F17" opacity="0.28" />
            {/* Car Body */}
            <path
              d="M12 28 L24 10 C27 6 33 4 40 4 L82 4 C89 4 95 7 99 12 L111 26 C116 27 119 31 119 36 L119 42 C119 45 117 47 114 47 L10 47 C7 47 5 45 5 42 L5 34 C5 30 8 28 12 28 Z"
              fill="#FFFFFF"
              stroke="#1A3A2E"
              strokeWidth="2.5"
            />
            {/* Windows */}
            <path
              d="M28 11 L56 11 L56 24 L19 24 Z"
              fill="#DCE8D4"
              stroke="#1A3A2E"
              strokeWidth="1.5"
            />
            <path
              d="M62 11 L85 11 L96 24 L62 24 Z"
              fill="#DCE8D4"
              stroke="#1A3A2E"
              strokeWidth="1.5"
            />
            {/* Co-traveller Silhouettes inside Car */}
            <circle cx="40" cy="18" r="4" fill="#1A3A2E" />
            <circle cx="77" cy="18" r="4" fill="#055035" />
            {/* Headlight & Taillight */}
            <rect x="112" y="31" width="6" height="5" rx="2" fill="#FDE047" />
            <rect x="6" y="31" width="5" height="5" rx="2" fill="#FB7185" />
            {/* Wheels */}
            <circle cx="31" cy="46" r="10" fill="#1F2937" />
            <circle cx="31" cy="46" r="4.5" fill="#E5E7EB" />
            <circle cx="93" cy="46" r="10" fill="#1F2937" />
            <circle cx="93" cy="46" r="4.5" fill="#E5E7EB" />
          </g>
        </svg>

        {/* Floating Live Status Pill 1 (Top Left) */}
        <div className="mt-3 sm:mt-0 sm:absolute sm:-left-6 sm:top-24 bg-white/95 backdrop-blur-md px-3.5 py-2.5 rounded-2xl border border-black/[0.06] shadow-[0_12px_28px_rgba(26,58,46,0.12)] flex items-center gap-2.5 z-20">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <FaCheckCircle className="text-sm" />
          </div>
          <div className="text-left">
            <div className="text-[12px] font-bold text-[#1D1D1F] leading-tight">
              Seat confirmed · {corridor.fare}
            </div>
            <div className="text-[10.5px] text-stone-500 font-medium">
              {corridor.seats} · {corridor.time}
            </div>
          </div>
        </div>

        {/* Floating Live Status Pill 2 (Bottom Right) */}
        <div className="mt-2 sm:mt-0 sm:absolute sm:-right-5 sm:-bottom-4 bg-white/95 backdrop-blur-md px-3.5 py-2.5 rounded-2xl border border-black/[0.06] shadow-[0_12px_28px_rgba(26,58,46,0.12)] flex items-center gap-2.5 z-20">
          <div className="w-8 h-8 rounded-xl bg-forest/10 text-forest flex items-center justify-center shrink-0">
            <FaShieldAlt className="text-sm" />
          </div>
          <div className="text-left">
            <div className="text-[12px] font-bold text-[#1D1D1F] leading-tight">
              {corridor.driver}
            </div>
            <div className="text-[10.5px] text-stone-500 font-medium flex items-center gap-1">
              <FaMapMarkerAlt className="text-[9px] text-forest" />
              <span>{corridor.pickup}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
