import React from "react";
import { FaCheckCircle } from "react-icons/fa";

export default function AuthWelcomePanel({ mode = "login" }) {
  const isRegister = mode === "register";

  return (
    <div className="hidden lg:flex flex-col justify-between bg-[#ECF7F1] rounded-[28px] p-8 border border-forest/10 dot-grid-bg">
      <div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-[11px] font-bold tracking-[0.16em] text-forest uppercase bg-white px-3 py-1 rounded-full border border-forest/10">
            {isRegister ? "JOIN THE COMMUNITY" : "WELCOME BACK"}
          </span>
          <span className="font-hand text-[20px] text-forest -rotate-2">
            {isRegister ? "takes 30 seconds ↙" : "good to see you!"}
          </span>
        </div>

        <h2 className="font-display text-[28px] font-bold tracking-[-0.02em] text-[#1D1D1F] leading-tight mb-3">
          {isRegister
            ? "Share empty seats, not the stress."
            : "Your next highway ride is waiting."}
        </h2>
        <p className="text-[14.5px] text-[#525853] leading-relaxed mb-6">
          {isRegister
            ? "Connect with verified drivers and co-travellers heading along the same Indian expressways."
            : "Check your upcoming bookings, chat with co-travellers, or offer empty seats in seconds."}
        </p>

        {/* Custom Flat SVG Carpool Illustration */}
        <div className="bg-white/90 rounded-2xl p-5 border border-black/[0.06] shadow-sm mb-6">
          <svg viewBox="0 0 300 135" className="w-full h-auto" aria-hidden="true">
            <rect x="12" y="102" width="276" height="16" rx="8" fill="#1A3A2E" />
            <line
              x1="28"
              y1="110"
              x2="272"
              y2="110"
              stroke="#FDE68A"
              strokeWidth="2"
              strokeDasharray="8 8"
              className="animate-dash-flow"
            />
            <path
              d="M42 78 Q 150 18 258 78"
              fill="none"
              stroke="#055035"
              strokeWidth="2"
              strokeDasharray="5 5"
              className="animate-dash-flow"
            />
            <circle cx="42" cy="78" r="6" fill="#055035" />
            <circle cx="258" cy="78" r="6" fill="#D97706" />
            <g transform="translate(96, 56)">
              <path
                d="M10 22 L20 6 C23 3 28 2 34 2 L72 2 C78 2 83 4 86 9 L96 21 C100 22 103 25 103 29 L103 35 C103 37 101 39 98 39 L8 39 C5 39 3 37 3 35 L3 27 C3 24 6 22 10 22 Z"
                fill="#FFFFFF"
                stroke="#1A3A2E"
                strokeWidth="2.2"
              />
              <circle cx="32" cy="14" r="3.5" fill="#1A3A2E" />
              <circle cx="64" cy="14" r="3.5" fill="#055035" />
              <circle cx="25" cy="39" r="8" fill="#1F2937" />
              <circle cx="81" cy="39" r="8" fill="#1F2937" />
            </g>
          </svg>
        </div>
      </div>

      <div className="space-y-2.5 text-[13.5px] font-medium text-[#1D1D1F]">
        <div className="flex items-center gap-2.5">
          <FaCheckCircle className="text-forest shrink-0" />
          <span>Govt ID & driving licence verified profiles</span>
        </div>
        <div className="flex items-center gap-2.5">
          <FaCheckCircle className="text-forest shrink-0" />
          <span>Fair per-seat fuel split — zero surge pricing</span>
        </div>
      </div>
    </div>
  );
}
