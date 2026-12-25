import { Link, useNavigate } from "react-router-dom";
import { FiArrowLeft, FiHome } from "react-icons/fi";

const NotFound = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-[#F8FAF9] font-sans flex items-center justify-center relative overflow-hidden py-16 px-4">
            <div className="max-w-[760px] mx-auto text-center relative z-10">
                {/* Custom Flat SVG Detour Illustration */}
                <div className="max-w-[320px] mx-auto mb-6 relative">
                    <div className="font-hand text-[22px] text-forest -rotate-3 mb-1">
                        wrong highway exit ↙
                    </div>
                    <div className="bg-[#ECF7F1] rounded-t-[140px] rounded-b-[28px] p-6 border border-forest/10 dot-grid-bg">
                        <svg viewBox="0 0 280 150" className="w-full h-auto" aria-hidden="true">
                            <path d="M10 120 Q 140 90 270 120" fill="none" stroke="#1A3A2E" strokeWidth="14" strokeLinecap="round" />
                            <path d="M10 120 Q 140 90 270 120" fill="none" stroke="#FDE68A" strokeWidth="2.5" strokeDasharray="8 8" className="animate-dash-flow" />
                            {/* Road Sign 404 */}
                            <rect x="196" y="42" width="4" height="58" rx="2" fill="#1A3A2E" />
                            <rect x="166" y="22" width="64" height="32" rx="8" fill="#FDE68A" stroke="#1A3A2E" strokeWidth="2.5" />
                            <text x="198" y="43" textAnchor="middle" fill="#1A3A2E" fontWeight="bold" fontSize="15" fontFamily="Lexend, sans-serif">404</text>
                            {/* Mini Car */}
                            <g transform="translate(52, 74)">
                                <path d="M8 20 L18 6 C20 3 25 2 30 2 L62 2 C68 2 72 4 75 8 L84 19 C88 20 90 23 90 27 L90 32 C90 34 88 36 86 36 L6 36 C4 36 2 34 2 32 L2 25 C2 22 5 20 8 20 Z" fill="#FFFFFF" stroke="#1A3A2E" strokeWidth="2.2" />
                                <circle cx="22" cy="35" r="7" fill="#1F2937" />
                                <circle cx="70" cy="35" r="7" fill="#1F2937" />
                            </g>
                        </svg>
                    </div>
                </div>

                <h1 className="font-display text-[clamp(28px,5vw,42px)] font-bold text-[#1D1D1F] tracking-[-0.03em] mb-3">
                    Looks like you took a{" "}
                    <span className="highlight-marker">wrong turn.</span>
                </h1>
                <p className="text-[16px] text-[#525853] leading-relaxed max-w-[460px] mx-auto mb-8">
                    This page has moved or doesn't exist yet. Let's get you back onto your highway route.
                </p>

                <div className="flex flex-wrap gap-3 justify-center mb-8">
                    <button
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center justify-center gap-2 bg-white text-forest px-6 py-3 rounded-full font-semibold text-sm border border-forest/20 cursor-pointer transition-all hover:bg-[#ECF7F1]"
                    >
                        <FiArrowLeft className="text-sm" />
                        Go Back
                    </button>
                    <Link
                        to="/"
                        className="inline-flex items-center justify-center gap-2 bg-forest text-white px-6 py-3 rounded-full font-semibold text-sm transition-all hover:bg-forest-light no-underline shadow-sm"
                    >
                        <FiHome className="text-sm" />
                        Back to Home
                    </Link>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-[#525853]">
                    <Link to="/help" className="text-forest font-semibold no-underline hover:underline">
                        Help & Support
                    </Link>
                    <span>•</span>
                    <Link to="/search" className="text-forest font-semibold no-underline hover:underline">
                        Find a Ride
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default NotFound;
