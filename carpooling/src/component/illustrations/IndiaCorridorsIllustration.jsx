import React, { useState } from "react";
import { FaLeaf, FaRupeeSign, FaArrowRight } from "react-icons/fa";

const CORRIDORS = [
  { id: "del-jai", name: "Delhi ➔ Jaipur", km: "270 km", save: "₹1,350", co2: "38 kg CO₂", x1: 110, y1: 68, x2: 88, y2: 115 },
  { id: "del-chd", name: "Delhi ➔ Chandigarh", km: "250 km", save: "₹1,200", co2: "35 kg CO₂", x1: 110, y1: 68, x2: 112, y2: 34 },
  { id: "bom-pun", name: "Mumbai ➔ Pune", km: "150 km", save: "₹820", co2: "21 kg CO₂", x1: 66, y1: 185, x2: 96, y2: 196 },
  { id: "blr-che", name: "Bengaluru ➔ Chennai", km: "340 km", save: "₹1,650", co2: "47 kg CO₂", x1: 120, y1: 248, x2: 162, y2: 244 },
];

/**
 * Interactive India Highway Corridors SVG illustration for AboutUs.jsx.
 */
export default function IndiaCorridorsIllustration({ onSearchRoute }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const active = CORRIDORS[activeIdx];

  return (
    <div className="bg-[#ECF7F1] rounded-[28px] p-6 border border-forest/10 dot-grid-bg">
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="text-[11px] font-bold tracking-[0.16em] text-forest uppercase">
          INTERACTIVE CORRIDOR MAP
        </span>
        <span className="font-hand text-[19px] text-forest -rotate-2">
          click a route ↙
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        {/* Stylized SVG Corridor Network */}
        <div className="sm:col-span-6 bg-white rounded-2xl p-4 border border-black/[0.06] shadow-sm">
          <svg viewBox="0 0 240 285" className="w-full max-w-[220px] mx-auto h-auto" aria-label="Indian carpooling corridors">
            {/* Soft stylized India silhouette backdrop */}
            <path
              d="M112 14 L145 38 L165 74 L204 102 L196 142 L175 186 L166 244 L126 276 L98 242 L68 188 L46 135 L68 88 L95 45 Z"
              fill="#ECF7F1"
              stroke="#B8DBC6"
              strokeWidth="2"
            />
            {CORRIDORS.map((c, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <g key={c.id} onClick={() => setActiveIdx(idx)} className="cursor-pointer">
                  <line
                    x1={c.x1}
                    y1={c.y1}
                    x2={c.x2}
                    y2={c.y2}
                    stroke={isSelected ? "#055035" : "#9CA3AF"}
                    strokeWidth={isSelected ? "3.5" : "2"}
                    strokeDasharray={isSelected ? "6 4" : "none"}
                    className={isSelected ? "animate-dash-flow" : ""}
                  />
                  <circle cx={c.x1} cy={c.y1} r={isSelected ? 6 : 4} fill={isSelected ? "#055035" : "#6B7280"} />
                  <circle cx={c.x2} cy={c.y2} r={isSelected ? 6 : 4} fill={isSelected ? "#D97706" : "#6B7280"} />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Corridor Selector & Live Stats */}
        <div className="sm:col-span-6 space-y-2.5">
          {CORRIDORS.map((c, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`w-full text-left px-4 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? "bg-forest text-white border-forest shadow-sm"
                    : "bg-white text-[#1D1D1F] border-black/[0.06] hover:bg-white/90"
                }`}
              >
                <span className="font-display text-[13.5px] font-bold">{c.name}</span>
                <span className={`text-[11.5px] font-medium ${isSelected ? "text-white/80" : "text-stone-500"}`}>
                  {c.km}
                </span>
              </button>
            );
          })}

          <div className="bg-white rounded-xl p-3.5 border border-black/[0.06] mt-2 flex items-center justify-between text-[12.5px]">
            <span className="font-semibold text-forest flex items-center gap-1">
              <FaRupeeSign className="text-[11px]" /> {active.save} saved
            </span>
            <span className="font-semibold text-emerald-700 flex items-center gap-1">
              <FaLeaf className="text-[11px]" /> {active.co2}
            </span>
            {onSearchRoute && (
              <button
                type="button"
                onClick={() => {
                  const [from, to] = active.name.split(" ➔ ");
                  onSearchRoute(from, to);
                }}
                className="text-forest font-bold inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                Search <FaArrowRight className="text-[10px]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
