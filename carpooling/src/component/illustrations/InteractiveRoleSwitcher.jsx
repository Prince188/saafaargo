import React, { useState } from "react";
import { FaCheck, FaArrowRight } from "react-icons/fa";
import { Link } from "react-router-dom";

const ROLES = [
  {
    id: "passenger",
    tab: "Daily Commuter",
    eyebrow: "FOR PASSENGERS",
    headline: "Skip crowded buses and 3x surge cabs.",
    summary:
      "Book a verified front or window seat on a car already heading down your highway. Know the exact pickup point, car model, and fuel share upfront.",
    points: [
      "Verified government ID & driving licence on every driver",
      "Transparent per-seat fuel share — no surge pricing",
      "Pickups right along highway junctions & metro gates",
    ],
    quote:
      "“I used to pay ₹1,800 for a solo cab from Jaipur to Gurgaon. Now I pay ₹420 and share the ride with two engineers.”",
    author: "Rohan S., Product Designer",
    ctaLabel: "Find a ride",
    ctaTo: "/search",
    accent: "bg-[#ECF7F1]",
  },
  {
    id: "driver",
    tab: "Car Owner",
    eyebrow: "FOR DRIVERS",
    headline: "Empty seats shouldn't burn your fuel budget.",
    summary:
      "Driving to another city with 2 or 3 empty seats? Publish your route in 60 seconds, approve who rides with you, and recover up to 75% of your fuel & toll costs.",
    points: [
      "You choose who gets in — review profiles before approving",
      "Set stopovers along your exact highway route",
      "Instant seat confirmation with zero awkward cash haggling",
    ],
    quote:
      "“My weekend Mumbai–Pune drives used to cost ₹1,400 in fuel and tolls. Two co-travellers cover almost the whole trip.”",
    author: "Meera K., Architect",
    ctaLabel: "Offer empty seats",
    ctaTo: "/offer-ride",
    accent: "bg-[#FDF8EC]",
  },
  {
    id: "weekend",
    tab: "Weekend Traveller",
    eyebrow: "FOR INTERCITY TRIPS",
    headline: "Door-to-junction comfort without train waitlists.",
    summary:
      "Last-minute plan home or a weekend getaway? Find verified intercity carpools leaving early morning or post-work, with luggage space and AC comfort.",
    points: [
      "Filter by departure time, luggage allowance & AC",
      "Direct in-app coordination with your co-travellers",
      "Cut your trip's carbon footprint by sharing one car",
    ],
    quote:
      "“Tatkal failed again on Friday morning. Found a carpool leaving Silk Board at 7 AM and reached Mysuru in 2.5 hours.”",
    author: "Ananya V., Grad Student",
    ctaLabel: "Explore routes",
    ctaTo: "/how-it-works",
    accent: "bg-[#F3F6FA]",
  },
];

/**
 * ResidentOne-style "Pick your chair / Pick your seat" interactive role switcher.
 */
export default function InteractiveRoleSwitcher() {
  const [activeRole, setActiveRole] = useState("passenger");
  const role = ROLES.find((r) => r.id === activeRole) || ROLES[0];

  return (
    <section className="py-20 md:py-24 bg-white border-t border-black/[0.05]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Split Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-7 h-[2px] bg-forest rounded-full" />
              <span className="text-[12px] font-bold tracking-[0.16em] text-forest uppercase">
                Pick your seat
              </span>
            </div>
            <h2 className="font-display text-[clamp(30px,4vw,44px)] font-bold tracking-[-0.03em] leading-[1.12] text-[#1D1D1F]">
              Built for both sides of the{" "}
              <span className="relative inline-block">
                <span className="relative z-10">windshield.</span>
                <svg
                  viewBox="0 0 180 12"
                  className="w-full h-2.5 absolute -bottom-1 left-0 text-forest/40"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 7 Q 45 2, 90 7 T 178 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h2>
          </div>
          <div className="lg:col-span-5 flex items-center justify-between lg:justify-end gap-4">
            <p className="text-[15px] text-[#525853] leading-relaxed max-w-[360px]">
              Whether you hold the steering wheel or need a comfortable window seat, SafarGo adapts to your trip.
            </p>
            <span className="hidden sm:inline-block font-hand text-[22px] text-forest -rotate-3 shrink-0">
              go on, pick yours ↙
            </span>
          </div>
        </div>

        {/* Role Tabs */}
        <div className="flex flex-wrap gap-2.5 mb-8" role="tablist" aria-label="Traveler roles">
          {ROLES.map((item) => {
            const active = item.id === activeRole;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveRole(item.id)}
                className={`px-5 py-2.5 rounded-full text-[14px] font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-forest text-white shadow-[0_6px_18px_rgba(26,58,46,0.22)]"
                    : "bg-[#F5F7F5] text-[#454D47] hover:bg-[#E9EFEA] border border-black/[0.05]"
                }`}
              >
                {item.tab}
              </button>
            );
          })}
        </div>

        {/* Active Role Panel */}
        <div
          key={role.id}
          className={`rounded-[28px] ${role.accent} border border-black/[0.06] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center transition-all duration-300 animate-fade-in-up`}
        >
          <div className="lg:col-span-7">
            <span className="inline-block text-[11px] font-bold tracking-[0.16em] text-forest uppercase mb-2.5">
              {role.eyebrow}
            </span>
            <h3 className="font-display text-[26px] sm:text-[32px] font-bold tracking-[-0.02em] text-[#1D1D1F] leading-[1.18] mb-3.5">
              {role.headline}
            </h3>
            <p className="text-[15.5px] text-[#4A524C] leading-relaxed mb-6 max-w-[560px]">
              {role.summary}
            </p>

            <ul className="space-y-2.5 mb-7">
              {role.points.map((pt, i) => (
                <li key={i} className="flex items-start gap-2.5 text-[14.5px] text-[#1D1D1F] font-medium">
                  <span className="w-5 h-5 rounded-full bg-forest text-white flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                    <FaCheck />
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <Link
              to={role.ctaTo}
              className="inline-flex items-center gap-2.5 bg-forest text-white px-6 py-3 rounded-full text-[14px] font-semibold hover:bg-forest-light transition-all duration-200 no-underline shadow-sm group"
            >
              <span>{role.ctaLabel}</span>
              <FaArrowRight className="text-xs transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Right: Persona Quote Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-[22px] p-6 sm:p-7 border border-black/[0.06] shadow-[0_12px_32px_rgba(26,58,46,0.07)] relative">
              <div className="paper-tape w-20 h-5 mx-auto -mt-9 mb-4 rounded-sm rotate-1" />
              <p className="text-[16px] leading-relaxed text-[#1D1D1F] font-medium mb-4">
                {role.quote}
              </p>
              <div className="flex items-center justify-between pt-3 border-t border-black/[0.06]">
                <span className="text-[13px] font-semibold text-forest">{role.author}</span>
                <span className="font-hand text-[18px] text-stone-500">verified trip</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
