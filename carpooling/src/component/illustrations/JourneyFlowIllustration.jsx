import React, { useState } from "react";
import { FaShieldAlt, FaCheckCircle } from "react-icons/fa";

const STAGES = {
  passengers: [
    { label: "01. Search", note: "Pick your city pair & time", badge: "40+ corridors" },
    { label: "02. Verify", note: "Check driver ID & rating", badge: "ID + DL checked" },
    { label: "03. Meet", note: "Pin at metro or toll plaza", badge: "Zero detours" },
    { label: "04. Split", note: "Fair per-seat fuel share", badge: "Save up to 70%" },
  ],
  drivers: [
    { label: "01. Publish", note: "List empty seats in 60s", badge: "Auto-fare guide" },
    { label: "02. Approve", note: "Pick verified co-travellers", badge: "You stay in control" },
    { label: "03. Drive", note: "Pick up along your route", badge: "In-app check-in" },
    { label: "04. Recover", note: "Offset fuel & FASTag tolls", badge: "Up to 80% covered" },
  ],
};

/**
 * Interactive SVG journey flow illustration for HowWeWork.jsx.
 */
export default function JourneyFlowIllustration({ mode = "passengers" }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const stages = STAGES[mode] || STAGES.passengers;
  const current = stages[selectedIdx];

  return (
    <div className="bg-[#ECF7F1] rounded-[28px] p-5 sm:p-7 border border-forest/10 dot-grid-bg relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <span className="font-hand text-[20px] text-forest -rotate-1">
          tap any milestone along the road ↙
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-forest bg-white px-3 py-1 rounded-full border border-forest/10">
          <FaShieldAlt className="text-[10px]" /> {current.badge}
        </span>
      </div>

      {/* Interactive SVG Highway with 4 Milestones */}
      <svg viewBox="0 0 520 120" className="w-full h-auto mb-4" aria-label="Interactive journey timeline">
        <rect x="20" y="56" width="480" height="16" rx="8" fill="#1A3A2E" />
        <line
          x1="36"
          y1="64"
          x2="484"
          y2="64"
          stroke="#FDE68A"
          strokeWidth="2"
          strokeDasharray="8 8"
          className="animate-dash-flow"
        />

        {stages.map((s, idx) => {
          const cx = 65 + idx * 130;
          const active = idx === selectedIdx;
          return (
            <g
              key={s.label}
              onClick={() => setSelectedIdx(idx)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
            >
              <circle
                cx={cx}
                cy="64"
                r={active ? 18 : 13}
                fill={active ? "#055035" : "#FFFFFF"}
                stroke="#1A3A2E"
                strokeWidth="2.5"
              />
              <text
                x={cx}
                y="68"
                textAnchor="middle"
                fill={active ? "#FFFFFF" : "#1A3A2E"}
                fontSize="11"
                fontWeight="bold"
                fontFamily="Lexend, sans-serif"
              >
                0{idx + 1}
              </text>
              <text
                x={cx}
                y="102"
                textAnchor="middle"
                fill="#1D1D1F"
                fontSize="11.5"
                fontWeight={active ? "700" : "500"}
                fontFamily="Figtree, sans-serif"
              >
                {s.label.replace(/^0\d\.\s/, "")}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Active Milestone Detail Pill */}
      <div className="bg-white rounded-2xl p-4 border border-black/[0.06] shadow-sm flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-forest text-white flex items-center justify-center shrink-0">
            <FaCheckCircle className="text-sm" />
          </div>
          <div>
            <div className="font-display text-[15px] font-bold text-[#1D1D1F]">{current.label}</div>
            <div className="text-[13px] text-[#525853]">{current.note}</div>
          </div>
        </div>
        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 shrink-0">
          {mode === "passengers" ? "Rider Flow" : "Driver Flow"}
        </span>
      </div>
    </div>
  );
}
