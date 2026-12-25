import React, { useState } from "react";
import {
  FaSearch,
  FaShieldAlt,
  FaRupeeSign,
  FaMapMarkerAlt,
  FaCheckCircle,
  FaStar,
} from "react-icons/fa";

const MOMENTS = [
  {
    id: "find",
    title: "Find a morning ride",
    desc: "Pick your city pair and see verified cars already leaving at your hour.",
    icon: FaSearch,
    phoneHeader: "Delhi ➔ Jaipur · Tomorrow",
    badge: "3 verified cars",
    cardTitle: "Aarav Mehta · Honda City",
    cardSub: "Departs 07:15 AM · IFFCO Chowk",
    statLeft: "₹420 / seat",
    statRight: "2 seats left",
    actionLabel: "Select Window Seat",
    doneLabel: "Seat Held for 5 mins ✓",
  },
  {
    id: "verify",
    title: "Verify your co-traveller",
    desc: "Check government ID, licence status, and past trip ratings before you book.",
    icon: FaShieldAlt,
    phoneHeader: "Driver Profile Check",
    badge: "ID + DL Verified",
    cardTitle: "Aarav Mehta · 4.9★ (38 trips)",
    cardSub: "Govt ID ✓ · Driving Licence ✓ · Phone ✓",
    statLeft: "AC Sedan",
    statRight: "Max 2 in back",
    actionLabel: "Approve & Continue",
    doneLabel: "Driver Verified ✓",
  },
  {
    id: "split",
    title: "Split fuel fairly",
    desc: "No awkward bargaining. Fuel & toll share is calculated per seat upfront.",
    icon: FaRupeeSign,
    phoneHeader: "Trip Cost Breakdown",
    badge: "Saves ₹1,380",
    cardTitle: "Highway Fuel & Toll Share",
    cardSub: "270 km corridor · 1 seat reserved",
    statLeft: "Solo Cab: ~₹1,800",
    statRight: "You pay: ₹420",
    actionLabel: "Confirm ₹420 Split",
    doneLabel: "Booking Confirmed ✓",
  },
  {
    id: "checkin",
    title: "Live pickup check-in",
    desc: "Meet at the pinned highway junction with live ETA and 1-tap check-in.",
    icon: FaMapMarkerAlt,
    phoneHeader: "Pickup · Gate 2 Metro",
    badge: "Arriving in 4m",
    cardTitle: "Silver Honda City · DL 8C ** 4021",
    cardSub: "Driver is 600m away near IFFCO Chowk",
    statLeft: "OTP: 4829",
    statRight: "On time",
    actionLabel: "I'm at Pickup Point",
    doneLabel: "Checked In · Have a safe trip! ✓",
  },
];

/**
 * ResidentOne-style "Four ordinary moments. Tap through them." interactive phone simulator.
 */
export default function InteractivePhoneSimulator() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState({});

  const current = MOMENTS[activeIdx];
  const isDone = !!completedIds[current.id];

  const handleActionClick = () => {
    setCompletedIds((prev) => ({
      ...prev,
      [current.id]: !prev[current.id],
    }));
  };

  return (
    <section className="py-20 md:py-24 bg-[#F8FAF9] border-t border-black/[0.05]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-7 h-[2px] bg-forest rounded-full" />
              <span className="text-[12px] font-bold tracking-[0.16em] text-forest uppercase">
                Try it, right here
              </span>
            </div>
            <h2 className="font-display text-[clamp(30px,4vw,44px)] font-bold tracking-[-0.03em] leading-[1.12] text-[#1D1D1F]">
              Four ordinary moments.{" "}
              <span className="highlight-marker">Tap through them.</span>
            </h2>
          </div>
          <div className="lg:col-span-5 lg:text-right">
            <p className="text-[15px] text-[#525853] leading-relaxed">
              No account needed to see how a trip flows. Click any step on the left and tap the button inside the phone.
            </p>
          </div>
        </div>

        {/* Interactive Split: 4 Moment Cards + Phone Frame */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: 4 Clickable Moment Cards */}
          <div className="lg:col-span-7 space-y-3">
            {MOMENTS.map((m, idx) => {
              const Icon = m.icon;
              const active = idx === activeIdx;
              const done = !!completedIds[m.id];
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`w-full text-left p-5 rounded-[22px] border transition-all duration-200 cursor-pointer flex items-start gap-4 ${
                    active
                      ? "bg-white border-forest/30 shadow-[0_12px_30px_rgba(26,58,46,0.08)]"
                      : "bg-white/60 border-black/[0.05] hover:bg-white"
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                      active ? "bg-forest text-white" : "bg-[#ECF7F1] text-forest"
                    }`}
                  >
                    <Icon className="text-base" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-display text-[17px] font-bold text-[#1D1D1F]">
                        0{idx + 1}. {m.title}
                      </span>
                      {done && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                          <FaCheckCircle className="text-[10px]" /> Done
                        </span>
                      )}
                    </div>
                    <p className="text-[14px] text-[#525853] leading-relaxed">{m.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Rounded Phone Simulator + Handwritten Callout */}
          <div className="lg:col-span-5 flex flex-col items-center relative">
            <div className="font-hand text-[22px] text-forest mb-2 -rotate-2 flex items-center gap-1.5">
              <span>↙ tap it — it works</span>
            </div>

            <div className="w-full max-w-[330px] bg-[#111827] rounded-[40px] p-3 shadow-[0_24px_60px_rgba(17,24,39,0.24)] border-[3px] border-[#1F2937]">
              {/* Phone Notch & Status */}
              <div className="bg-[#F8FAF9] rounded-[30px] overflow-hidden">
                <div className="bg-forest text-white px-5 pt-4 pb-5">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] opacity-80 mb-2">
                    <span>SafarGo · Sample data</span>
                    <span>Live Preview</span>
                  </div>
                  <div className="font-display text-[17px] font-bold leading-snug">
                    {current.phoneHeader}
                  </div>
                </div>

                {/* Phone Body */}
                <div className="p-5 space-y-4">
                  <div className="bg-white rounded-2xl p-4 border border-black/[0.06] shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        {current.badge}
                      </span>
                      <span className="text-[11px] text-amber-600 font-bold flex items-center gap-1">
                        <FaStar className="text-[10px]" /> 4.9
                      </span>
                    </div>
                    <div className="font-display text-[15px] font-bold text-[#1D1D1F] mb-1">
                      {current.cardTitle}
                    </div>
                    <div className="text-[12.5px] text-stone-500 leading-snug">
                      {current.cardSub}
                    </div>
                  </div>

                  {/* Two Info Pills */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-[#ECF7F1] rounded-xl p-3 text-center">
                      <div className="text-[12.5px] font-bold text-forest">
                        {current.statLeft}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl p-3 text-center border border-black/[0.06]">
                      <div className="text-[12.5px] font-bold text-[#1D1D1F]">
                        {current.statRight}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Tap Button */}
                  <button
                    type="button"
                    onClick={handleActionClick}
                    className={`w-full py-3.5 rounded-2xl font-bold text-[14px] transition-all duration-200 cursor-pointer active:scale-95 ${
                      isDone
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "bg-forest text-white hover:bg-forest-light shadow-[0_6px_16px_rgba(26,58,46,0.22)]"
                    }`}
                  >
                    {isDone ? current.doneLabel : current.actionLabel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
