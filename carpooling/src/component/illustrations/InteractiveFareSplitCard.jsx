import React, { useState } from "react";
import { FaLeaf, FaGasPump } from "react-icons/fa";

/**
 * High-contrast dark-slate interactive fare & CO2 split card
 * inspired by ResidentOne's dark invoice/receipt preview widget.
 */
export default function InteractiveFareSplitCard() {
  const [distanceKm, setDistanceKm] = useState(240);
  const [coTravellers, setCoTravellers] = useState(2);

  // Realistic Indian highway fuel + toll estimate (~₹8/km total running cost)
  const totalTripCost = Math.round(distanceKm * 7.5);
  const perPersonCost = Math.round(totalTripCost / (coTravellers + 1));
  const soloCabCost = Math.round(distanceKm * 13);
  const savedAmount = Math.max(0, soloCabCost - perPersonCost);
  const co2SavedKg = Math.round(distanceKm * 0.14 * coTravellers);

  return (
    <div className="bg-[#0B1220] text-white rounded-[28px] p-6 sm:p-8 border border-white/10 shadow-[0_24px_50px_rgba(11,18,32,0.28)]">
      <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-white/10">
        <div>
          <span className="text-[10.5px] font-bold tracking-[0.18em] text-emerald-400 uppercase block mb-1">
            LIVE FUEL & CARBON SPLIT
          </span>
          <h3 className="font-display text-[20px] font-bold text-white">
            See what one shared ride saves
          </h3>
        </div>
        <span className="text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full shrink-0">
          Interactive
        </span>
      </div>

      {/* Sliders */}
      <div className="space-y-5 mb-6">
        <div>
          <div className="flex items-center justify-between text-[13px] mb-2">
            <span className="text-slate-300 font-medium">Highway distance</span>
            <span className="font-bold text-white tabular-nums">{distanceKm} km</span>
          </div>
          <input
            type="range"
            min={50}
            max={450}
            step={10}
            value={distanceKm}
            onChange={(e) => setDistanceKm(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
            aria-label="Highway distance in kilometers"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[13px] mb-2">
            <span className="text-slate-300 font-medium">Co-travellers sharing seats</span>
            <span className="font-bold text-white">
              {coTravellers} {coTravellers === 1 ? "passenger" : "passengers"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCoTravellers(n)}
                className={`py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                  coTravellers === n
                    ? "bg-emerald-500 text-[#0B1220] shadow-sm"
                    : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10"
                }`}
              >
                +{n} {n === 1 ? "seat" : "seats"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Receipt Breakdown */}
      <div className="bg-white/[0.04] rounded-2xl p-4 border border-white/10 space-y-2.5 text-[13.5px]">
        <div className="flex items-center justify-between text-slate-300">
          <span>Typical solo cab / train + auto</span>
          <span className="line-through text-slate-400 tabular-nums">₹{soloCabCost}</span>
        </div>
        <div className="flex items-center justify-between text-white font-semibold">
          <span className="flex items-center gap-1.5">
            <FaGasPump className="text-emerald-400 text-xs" />
            SafarGo per-seat fuel share
          </span>
          <span className="text-[18px] font-bold text-emerald-400 tabular-nums">
            ₹{perPersonCost}
          </span>
        </div>
        <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-[12.5px]">
          <span className="text-emerald-300 font-medium flex items-center gap-1.5">
            <FaLeaf className="text-xs" />
            {co2SavedKg} kg CO₂ kept off the highway
          </span>
          <span className="font-bold text-amber-300 tabular-nums">
            You save ₹{savedAmount}
          </span>
        </div>
      </div>
    </div>
  );
}
