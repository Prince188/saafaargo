import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import SEO from "../component/SEO";
import RoleEntryModal, {
    hasSeenRolePrompt,
    markRolePromptSeen,
} from "../component/RoleEntryModal";
import HeroCarpoolIllustration from "../component/illustrations/HeroCarpoolIllustration";
import InteractiveRoleSwitcher from "../component/illustrations/InteractiveRoleSwitcher";
import InteractivePhoneSimulator from "../component/illustrations/InteractivePhoneSimulator";
import InteractiveFareSplitCard from "../component/illustrations/InteractiveFareSplitCard";
import { showWarning } from "../utils/toastConfig";
import {
    FaMapPin,
    FaCalendar,
    FaUsers,
    FaShieldAlt,
    FaArrowRight,
    FaPlus,
    FaMinus,
    FaRoute,
    FaClock,
    FaCheck,
    FaTimes,
} from "react-icons/fa";

// ResidentOne-style Rotating Words in Hero Title
const ROTATING_WORDS = [
    { word: "Smarter.", tag: "Verified Highway Corridors" },
    { word: "Greener.", tag: "Cut Highway Carbon" },
    { word: "Together.", tag: "Trusted Co-Travellers" },
    { word: "Affordable.", tag: "Split Fuel, Save 70%" },
    { word: "Safer.", tag: "ID & Licence Checked" },
];

const DAILY_TIMELINE = [
    {
        time: "06:45",
        role: "PASSENGER",
        title: "Checks 3 verified cars leaving for Jaipur",
        detail: "No bus stand rush. Picks a front seat near IFFCO Chowk with fuel share shown upfront.",
    },
    {
        time: "07:10",
        role: "DRIVER",
        title: "Approves 2 co-travellers in one tap",
        detail: "Reviews verified profiles before accepting — empty back seats now cover 70% of fuel.",
    },
    {
        time: "09:30",
        role: "ON THE HIGHWAY",
        title: "Smooth expressway run, zero detours",
        detail: "Picked up at a highway junction along the route, shared tea at a midway stop.",
    },
    {
        time: "11:20",
        role: "ARRIVAL",
        title: "Drops off, splits fuel fairly, done",
        detail: "Everyone saves ₹1,300+ compared to a solo cab, with 34 kg less CO₂ on the road.",
    },
];

const FAMILIAR_NOTES = [
    {
        quote: "“Every Friday I post in 4 different WhatsApp groups asking if anyone is driving to Pune. Half the time nobody replies.”",
        who: "Saurabh, IT Consultant · Mumbai",
        tilt: "-rotate-1",
    },
    {
        quote: "“Solo intercity cabs cost ₹2,200 one way, and last-minute train tickets are always on waitlist.”",
        who: "Neha, Architect · Bengaluru",
        tilt: "rotate-1",
    },
    {
        quote: "“I drive 260 km every second weekend with three completely empty seats. It feels wasteful not to share.”",
        who: "Vikram, Car Owner · Delhi NCR",
        tilt: "-rotate-1",
    },
];

export default function Home() {
    // ---- ROTATING WORDS STATE ----
    const [wordIdx, setWordIdx] = useState(0);
    const [animatingWord, setAnimatingWord] = useState(false);

    // ---- SEARCH STATE ----
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [popularRoutes, setPopularRoutes] = useState([
        { from: "Jaipur", to: "Delhi" },
        { from: "Delhi", to: "Chandigarh" },
        { from: "Mumbai", to: "Pune" },
        { from: "Bengaluru", to: "Chennai" },
        { from: "Ahmedabad", to: "Surat" },
    ]);
    const [selectedDate, setSelectedDate] = useState(null);
    const [selectedTime, setSelectedTime] = useState(null);
    const [guests, setGuests] = useState(1);
    const [guestsOpen, setGuestsOpen] = useState(false);
    const [showRoleModal, setShowRoleModal] = useState(false);

    const fromRef = useRef(null);
    const toRef = useRef(null);
    const searchSectionRef = useRef(null);

    const navigate = useNavigate();

    // Cycle rotating words in Hero Title
    useEffect(() => {
        const timer = setInterval(() => {
            setAnimatingWord(true);
            setTimeout(() => {
                setWordIdx((prev) => (prev + 1) % ROTATING_WORDS.length);
                setAnimatingWord(false);
            }, 250);
        }, 2800);
        return () => clearInterval(timer);
    }, []);

    const currentWord = ROTATING_WORDS[wordIdx];

    const handleSearch = (e) => {
        e.preventDefault();
        if (!from || !to || !selectedDate || !selectedTime) {
            showWarning("Please select pickup, destination, date, and preferred time");
            return;
        }

        const formattedTime = selectedTime.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });

        const searchPayload = {
            from: from.trim(),
            to: to.trim(),
            date: selectedDate.toLocaleDateString("en-CA"),
            time: formattedTime,
            seats: guests,
        };

        const token = localStorage.getItem("token");
        if (!token) {
            navigate("/login", {
                state: {
                    redirect: "/search",
                    searchState: searchPayload,
                },
            });
            return;
        }

        navigate("/search", {
            state: searchPayload,
        });
    };

    // Google Maps Autocomplete
    useEffect(() => {
        if (!window.google) return;

        const fromAutocomplete = new window.google.maps.places.Autocomplete(fromRef.current, {
            componentRestrictions: { country: "in" },
        });

        const toAutocomplete = new window.google.maps.places.Autocomplete(toRef.current, {
            componentRestrictions: { country: "in" },
        });

        fromAutocomplete.addListener("place_changed", () => {
            const place = fromAutocomplete.getPlace();
            if (place && place.formatted_address) {
                setFrom(place.formatted_address);
            }
        });

        toAutocomplete.addListener("place_changed", () => {
            const place = toAutocomplete.getPlace();
            if (place && place.formatted_address) {
                setTo(place.formatted_address);
            }
        });
    }, []);

    // Fetch top dynamic searched routes from backend
    useEffect(() => {
        fetch(`${process.env.REACT_APP_API_URL}/rides/popular-routes`)
            .then((res) => res.json())
            .then((data) => {
                if (data.success && Array.isArray(data.routes) && data.routes.length > 0) {
                    setPopularRoutes(data.routes);
                }
            })
            .catch((err) => {
                console.warn("[Home] Could not load dynamic popular routes, using default fallback corridors:", err);
            });
    }, []);

    // Visitor Tracking
    useEffect(() => {
        const isLocalhost =
            window.location.hostname === "localhost" ||
            window.location.hostname === "127.0.0.1" ||
            window.location.hostname.startsWith("192.168.");

        if (isLocalhost) {
            return;
        }

        const getOrGenerateVisitorId = () => {
            let visitorId = localStorage.getItem("safar_visitor_id");
            if (!visitorId) {
                if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
                    visitorId = crypto.randomUUID();
                } else {
                    visitorId =
                        "visitor_" +
                        Math.random().toString(36).substring(2, 15) +
                        Math.random().toString(36).substring(2, 15);
                }
                localStorage.setItem("safar_visitor_id", visitorId);
            }
            return visitorId;
        };

        const visitorId = getOrGenerateVisitorId();
        const storedUser = JSON.parse(localStorage.getItem("user") || "null");

        const payload = {
            visitorId,
            userId: storedUser ? storedUser._id || storedUser.id : "guest",
            email: storedUser ? storedUser.email : "guest",
        };

        fetch(`${process.env.REACT_APP_API_URL}/visitor/track-visitor`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.visitorId && data.visitorId !== visitorId) {
                    localStorage.setItem("safar_visitor_id", data.visitorId);
                }
            })
            .catch((err) => {
                console.warn("Visitor tracking failed (likely network/offline):", err.message);
            });
    }, []);

    // Close guest dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (guestsOpen && !e.target.closest(".guest-dropdown-container")) {
                setGuestsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [guestsOpen]);

    // Show Driver / Passenger prompt once per session on direct Home entry
    useEffect(() => {
        if (!hasSeenRolePrompt()) {
            setShowRoleModal(true);
        }
    }, []);

    const handleSelectPassenger = () => {
        markRolePromptSeen();
        setShowRoleModal(false);
    };

    const handleSelectDriver = () => {
        markRolePromptSeen();
        setShowRoleModal(false);
        navigate("/offer-ride");
    };

    const handleCloseRoleModal = () => {
        markRolePromptSeen();
        setShowRoleModal(false);
    };

    return (
        <div className="min-h-screen bg-[#F8FAF9] text-[#1D1D1F] overflow-x-hidden font-sans selection:bg-forest selection:text-white">
            <RoleEntryModal
                isOpen={showRoleModal}
                onSelectPassenger={handleSelectPassenger}
                onSelectDriver={handleSelectDriver}
                onClose={handleCloseRoleModal}
            />
            <SEO
                title="Intercity Carpooling & Verified Ridesharing in India"
                description="SafarGo is India's trusted intercity carpooling platform. Share empty car seats, halve travel costs, and ride with verified co-travellers across India."
                keywords={[
                    "carpooling India",
                    "intercity carpool",
                    "rideshare India",
                    "share empty car seats",
                    "split fuel costs",
                    "verified carpool drivers",
                    "Delhi Jaipur carpool",
                    "Mumbai Pune rideshare",
                    "SafarGo",
                ]}
                schema={{
                    "@context": "https://schema.org",
                    "@type": "WebPage",
                    name: "SafarGo — Intercity Carpooling & Ridesharing in India",
                    description:
                        "Share empty car seats, halve your travel costs, and connect with trusted co-travellers on every highway route across India.",
                    url: "https://safargo.com/",
                }}
            />

            {/* HERO SECTION: Editorial Split + Interactive SVG Illustration + Search Bar */}
            <section className="relative pt-8 pb-16 md:pt-14 md:pb-24 overflow-hidden">
                {/* Soft Ambient Background Glow */}
                <div className="absolute w-[480px] h-[480px] rounded-full bg-[#DCE8D4]/55 blur-[130px] pointer-events-none -top-[120px] -right-[100px] z-0" />
                <div className="absolute w-[400px] h-[400px] rounded-full bg-[#FDE68A]/25 blur-[130px] pointer-events-none -bottom-[100px] -left-[100px] z-0" />

                <div className="relative z-10 max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center mb-12 md:mb-14">
                        {/* Left Column: Human-Friendly Copy */}
                        <div className="lg:col-span-7 text-center lg:text-left">
                            <div className="inline-flex items-center gap-2.5 bg-white px-4 py-1.5 rounded-full mb-6 border border-black/[0.06] shadow-sm">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-radar-pulse absolute inline-flex h-full w-full rounded-full bg-forest opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-forest" />
                                </span>
                                <span className="text-[11.5px] font-bold tracking-[0.14em] text-forest uppercase">
                                    {currentWord.tag}
                                </span>
                            </div>

                            <h1 className="font-display text-[clamp(38px,5.6vw,64px)] font-bold leading-[1.08] tracking-[-0.03em] mb-5 text-[#1D1D1F]">
                                Don't travel alone.
                                <span className="block mt-1">
                                    Carpool{" "}
                                    <span
                                        key={currentWord.word}
                                        className={`italic text-forest inline-block relative transition-all duration-300 ${
                                            animatingWord
                                                ? "opacity-0 -translate-y-2 scale-95"
                                                : "opacity-100 translate-y-0 scale-100"
                                        }`}
                                    >
                                        {currentWord.word}
                                        <svg
                                            viewBox="0 0 180 12"
                                            className="w-full h-2.5 absolute -bottom-1 left-0 text-forest/35"
                                            preserveAspectRatio="none"
                                        >
                                            <path
                                                d="M2 8 Q 45 2, 90 7 T 178 6"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="3.2"
                                                strokeLinecap="round"
                                            />
                                        </svg>
                                    </span>
                                </span>
                            </h1>

                            <p className="text-[16.5px] sm:text-[18px] leading-relaxed text-[#525853] max-w-[560px] mx-auto lg:mx-0 mb-6">
                                Built for{" "}
                                <span className="highlight-marker font-semibold text-[#1D1D1F]">
                                    Indian highway travellers
                                </span>
                                . Share empty car seats between cities, split fuel fairly, and ride with ID-verified co-travellers.
                            </p>

                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 text-[13.5px] text-[#454D47] font-medium">
                                <span className="inline-flex items-center gap-1.5">
                                    <FaShieldAlt className="text-forest text-xs" /> Govt ID & DL checked
                                </span>
                                <span className="text-stone-300">•</span>
                                <span>Up to 70% cheaper than cabs</span>
                                <span className="text-stone-300">•</span>
                                <Link
                                    to="/offer-ride"
                                    className="text-forest font-semibold underline decoration-forest/40 underline-offset-4 hover:decoration-forest"
                                >
                                    Driving? Offer empty seats →
                                </Link>
                            </div>
                        </div>

                        {/* Right Column: Interactive Hero SVG Illustration */}
                        <div className="lg:col-span-5">
                            <HeroCarpoolIllustration
                                onSelectCorridor={(f, t) => {
                                    setFrom(f);
                                    setTo(t);
                                }}
                            />
                        </div>
                    </div>

                    {/* SEARCH BAR CARD */}
                    <div ref={searchSectionRef} className="max-w-[1160px] mx-auto relative z-30">
                        <form
                            className="bg-white/95 backdrop-blur-2xl rounded-[26px] sm:rounded-[30px] p-3 sm:p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2 shadow-[0_14px_44px_rgba(26,58,46,0.09)] border border-black/[0.06] transition-all duration-300 hover:shadow-[0_20px_50px_rgba(26,58,46,0.13)]"
                            onSubmit={handleSearch}
                        >
                            {/* FROM INPUT */}
                            <div className="flex-1 min-w-0 relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-colors hover:bg-black/[0.025] focus-within:bg-black/[0.03]">
                                <div className="w-8 h-8 rounded-full bg-forest/5 flex items-center justify-center shrink-0">
                                    <FaMapPin className="text-sage text-sm" />
                                </div>
                                <div className="flex-1 min-w-0 text-left">
                                    <label className="block text-[10px] font-bold tracking-[0.14em] text-stone-400 uppercase leading-none mb-1">
                                        PICKUP
                                    </label>
                                    <input
                                        ref={fromRef}
                                        type="text"
                                        value={from}
                                        onChange={(e) => setFrom(e.target.value)}
                                        placeholder="City or location"
                                        className="w-full bg-transparent border-none text-[14px] font-semibold text-[#1D1D1F] placeholder-stone-400 p-0 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="hidden lg:block w-px h-8 bg-black/[0.06]" />

                            {/* TO INPUT */}
                            <div className="flex-1 min-w-0 relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-colors hover:bg-black/[0.025] focus-within:bg-black/[0.03]">
                                <div className="w-8 h-8 rounded-full bg-forest/5 flex items-center justify-center shrink-0">
                                    <FaRoute className="text-sage text-sm" />
                                </div>
                                <div className="flex-1 min-w-0 text-left">
                                    <label className="block text-[10px] font-bold tracking-[0.14em] text-stone-400 uppercase leading-none mb-1">
                                        DESTINATION
                                    </label>
                                    <input
                                        ref={toRef}
                                        type="text"
                                        value={to}
                                        onChange={(e) => setTo(e.target.value)}
                                        placeholder="Where to?"
                                        className="w-full bg-transparent border-none text-[14px] font-semibold text-[#1D1D1F] placeholder-stone-400 p-0 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="hidden lg:block w-px h-8 bg-black/[0.06]" />

                            {/* DATE INPUT */}
                            <div className="flex-1 min-w-0 relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-colors hover:bg-black/[0.025] focus-within:bg-black/[0.03]">
                                <div className="w-8 h-8 rounded-full bg-forest/5 flex items-center justify-center shrink-0">
                                    <FaCalendar className="text-sage text-sm" />
                                </div>
                                <div className="flex-1 min-w-0 text-left">
                                    <label className="block text-[10px] font-bold tracking-[0.14em] text-stone-400 uppercase leading-none mb-1">
                                        DATE
                                    </label>
                                    <DatePicker
                                        selected={selectedDate}
                                        onChange={(date) => setSelectedDate(date)}
                                        dateFormat="dd MMM yyyy"
                                        placeholderText="Add date"
                                        minDate={new Date()}
                                        className="w-full bg-transparent border-none text-[14px] font-semibold text-[#1D1D1F] placeholder-stone-400 p-0 cursor-pointer focus:outline-none"
                                        wrapperClassName="w-full"
                                        popperClassName="custom-datepicker-popper"
                                    />
                                </div>
                            </div>

                            <div className="hidden lg:block w-px h-8 bg-black/[0.06]" />

                            {/* TIME INPUT */}
                            <div className="flex-1 min-w-0 relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-colors hover:bg-black/[0.025] focus-within:bg-black/[0.03]">
                                <div className="w-8 h-8 rounded-full bg-forest/5 flex items-center justify-center shrink-0">
                                    <FaClock className="text-sage text-sm" />
                                </div>
                                <div className="flex-1 min-w-0 text-left">
                                    <label className="block text-[10px] font-bold tracking-[0.14em] text-stone-400 uppercase leading-none mb-1">
                                        TIME
                                    </label>
                                    <DatePicker
                                        selected={selectedTime}
                                        onChange={(time) => setSelectedTime(time)}
                                        showTimeSelect
                                        showTimeSelectOnly
                                        timeIntervals={30}
                                        timeCaption="Time"
                                        dateFormat="h:mm aa"
                                        placeholderText="Add time"
                                        className="w-full bg-transparent border-none text-[14px] font-semibold text-[#1D1D1F] placeholder-stone-400 p-0 cursor-pointer focus:outline-none"
                                        wrapperClassName="w-full"
                                        popperClassName="custom-datepicker-popper"
                                    />
                                </div>
                            </div>

                            <div className="hidden lg:block w-px h-8 bg-black/[0.06]" />

                            {/* GUESTS INPUT */}
                            <div className="flex-1 min-w-0 relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-colors hover:bg-black/[0.025] guest-dropdown-container">
                                <div className="w-8 h-8 rounded-full bg-forest/5 flex items-center justify-center shrink-0">
                                    <FaUsers className="text-sage text-sm" />
                                </div>
                                <div className="flex-1 text-left">
                                    <label className="block text-[10px] font-bold tracking-[0.14em] text-stone-400 uppercase leading-none mb-1">
                                        PASSENGERS
                                    </label>
                                    <button
                                        type="button"
                                        className="w-full text-left bg-transparent border-none text-[14px] font-semibold text-[#1D1D1F] p-0 cursor-pointer"
                                        onClick={() => setGuestsOpen((v) => !v)}
                                    >
                                        {guests} {guests === 1 ? "seat" : "seats"}
                                    </button>

                                    {guestsOpen && (
                                        <div className="absolute top-[calc(100%+12px)] left-0 min-w-[230px] bg-white/95 backdrop-blur-2xl rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.12)] border border-black/[0.06] p-4 z-[100] animate-slide-down">
                                            <span className="block text-[10px] font-extrabold tracking-[0.14em] text-stone-400 uppercase mb-3">
                                                Seats required
                                            </span>
                                            <div className="flex items-center justify-between gap-4">
                                                <button
                                                    type="button"
                                                    className="w-9 h-9 rounded-full bg-black/[0.05] hover:bg-black/[0.1] active:scale-90 flex items-center justify-center text-forest transition-all duration-150 cursor-pointer"
                                                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                                                >
                                                    <FaMinus className="text-xs" />
                                                </button>
                                                <span className="text-[17px] font-bold text-forest min-w-[32px] text-center">
                                                    {guests}
                                                </span>
                                                <button
                                                    type="button"
                                                    className="w-9 h-9 rounded-full bg-black/[0.05] hover:bg-black/[0.1] active:scale-90 flex items-center justify-center text-forest transition-all duration-150 cursor-pointer"
                                                    onClick={() => setGuests((g) => Math.min(8, g + 1))}
                                                >
                                                    <FaPlus className="text-xs" />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* SEARCH BUTTON */}
                            <button
                                type="submit"
                                className="flex items-center justify-center gap-2.5 bg-forest hover:bg-forest-light text-white px-7 py-3.5 rounded-full font-semibold text-[14px] tracking-tight transition-all duration-200 active:scale-95 shadow-[0_4px_16px_rgba(26,58,46,0.28)] shrink-0 cursor-pointer group"
                            >
                                <span>Search Rides</span>
                                <FaArrowRight className="text-xs transition-transform duration-200 group-hover:translate-x-1" />
                            </button>
                        </form>

                        {/* POPULAR CARPOOL ROUTES */}
                        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
                            <span className="text-[#525853] font-medium mr-1 flex items-center gap-1.5 text-[12.5px]">
                                <FaRoute className="text-forest" /> Popular corridors:
                            </span>
                            {popularRoutes.map((route, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                        setFrom(route.from);
                                        setTo(route.to);
                                    }}
                                    className="bg-white hover:bg-[#ECF7F1] active:scale-95 text-[#1D1D1F] border border-black/[0.07] hover:border-forest/30 px-3.5 py-1.5 rounded-full font-medium transition-all duration-200 shadow-sm text-[12px] cursor-pointer flex items-center gap-1.5 group"
                                    title={`Carpool between ${route.from} and ${route.to}`}
                                >
                                    <span>{route.from}</span>
                                    <span className="text-stone-400 group-hover:text-forest transition-colors">⇄</span>
                                    <span>{route.to}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* DEEP FOREST TRUST BAR */}
            <section className="bg-forest text-white py-10 border-y border-forest-light/30">
                <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center lg:text-left">
                    <div>
                        <div className="font-display text-[22px] sm:text-[26px] font-bold">100% Checked</div>
                        <div className="text-[13px] text-white/75 mt-0.5">Govt ID & driving licence verification</div>
                    </div>
                    <div>
                        <div className="font-display text-[22px] sm:text-[26px] font-bold">Up to 70% Less</div>
                        <div className="text-[13px] text-white/75 mt-0.5">Than solo intercity cabs & surges</div>
                    </div>
                    <div>
                        <div className="font-display text-[22px] sm:text-[26px] font-bold">Zero Detours</div>
                        <div className="text-[13px] text-white/75 mt-0.5">Pickups along your exact highway</div>
                    </div>
                    <div>
                        <div className="font-display text-[22px] sm:text-[26px] font-bold">Verified Peers</div>
                        <div className="text-[13px] text-white/75 mt-0.5">Rated drivers & co-travellers</div>
                    </div>
                </div>
            </section>

            {/* THE OLD WAY VS. WITH SAFARGO + INTERACTIVE FARE CALCULATOR */}
            <section className="py-20 md:py-24 bg-[#FDFBF7]">
                <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
                        <div className="lg:col-span-7">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="w-7 h-[2px] bg-forest rounded-full" />
                                <span className="text-[12px] font-bold tracking-[0.16em] text-forest uppercase">
                                    Why switch
                                </span>
                            </div>
                            <h2 className="font-display text-[clamp(30px,4vw,44px)] font-bold tracking-[-0.03em] leading-[1.12] text-[#1D1D1F]">
                                Stop coordinating rides in{" "}
                                <span className="relative inline-block text-stone-400 line-through decoration-rose-500/70 decoration-2">
                                    4 WhatsApp groups
                                    <span className="font-hand text-[22px] text-forest no-underline absolute -top-6 right-0 rotate-2 whitespace-nowrap">
                                        one verified ride ↓
                                    </span>
                                </span>
                            </h2>
                        </div>
                        <div className="lg:col-span-5 lg:text-right">
                            <p className="text-[15px] text-[#525853] leading-relaxed">
                                SafarGo puts route matching, identity checks, and fair fuel splitting in one calm place.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                        {/* Left: Old Way vs With SafarGo Comparison */}
                        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="bg-white rounded-[24px] p-6 border border-black/[0.06]">
                                <span className="text-[11px] font-bold tracking-[0.14em] text-stone-400 uppercase block mb-4">
                                    THE OLD WAY
                                </span>
                                <ul className="space-y-3.5 text-[14px] text-[#525853]">
                                    <li className="flex items-start gap-2.5">
                                        <FaTimes className="text-rose-500 mt-1 shrink-0 text-xs" />
                                        <span>Endless messages in random Telegram & WhatsApp groups</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <FaTimes className="text-rose-500 mt-1 shrink-0 text-xs" />
                                        <span>No idea who is driving or if the car is verified</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <FaTimes className="text-rose-500 mt-1 shrink-0 text-xs" />
                                        <span>3x cab surge prices on Friday evenings</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <FaTimes className="text-rose-500 mt-1 shrink-0 text-xs" />
                                        <span>Awkward cash haggling at the toll plaza</span>
                                    </li>
                                </ul>
                            </div>

                            <div className="bg-[#ECF7F1] rounded-[24px] p-6 border border-forest/15">
                                <span className="text-[11px] font-bold tracking-[0.14em] text-forest uppercase block mb-4">
                                    WITH SAFARGO
                                </span>
                                <ul className="space-y-3.5 text-[14px] text-[#1D1D1F] font-medium">
                                    <li className="flex items-start gap-2.5">
                                        <FaCheck className="text-forest mt-1 shrink-0 text-xs" />
                                        <span>See verified cars & timings on your corridor in seconds</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <FaCheck className="text-forest mt-1 shrink-0 text-xs" />
                                        <span>Govt ID & driving licence checked upfront</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <FaCheck className="text-forest mt-1 shrink-0 text-xs" />
                                        <span>Fair, predictable per-seat fuel sharing</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <FaCheck className="text-forest mt-1 shrink-0 text-xs" />
                                        <span>Clear highway pickup pins & live check-in</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Right: Interactive Dark-Slate Fuel & Carbon Split Widget */}
                        <div className="lg:col-span-6">
                            <InteractiveFareSplitCard />
                        </div>
                    </div>
                </div>
            </section>

            {/* PICK YOUR SEAT: INTERACTIVE ROLE SWITCHER */}
            <InteractiveRoleSwitcher />

            {/* FOUR ORDINARY MOMENTS: INTERACTIVE PHONE SIMULATOR */}
            <InteractivePhoneSimulator />

            {/* A HIGHWAY TRIP, ROUGHLY (Timestamped Narrative) + SOUND FAMILIAR (Taped Notes) */}
            <section className="py-20 md:py-24 bg-white border-t border-black/[0.05]">
                <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                        {/* Left: Timestamped Timeline */}
                        <div className="lg:col-span-6">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="w-7 h-[2px] bg-forest rounded-full" />
                                <span className="text-[12px] font-bold tracking-[0.16em] text-forest uppercase">
                                    The rhythm
                                </span>
                            </div>
                            <h2 className="font-display text-[clamp(28px,3.6vw,38px)] font-bold tracking-[-0.03em] text-[#1D1D1F] mb-8">
                                A highway trip,{" "}
                                <span className="relative inline-block">
                                    roughly.
                                    <svg
                                        viewBox="0 0 120 10"
                                        className="w-full h-2 absolute -bottom-1 left-0 text-forest/40"
                                        preserveAspectRatio="none"
                                    >
                                        <path
                                            d="M2 6 Q 60 1, 118 6"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2.8"
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                </span>
                            </h2>

                            <div className="divide-y divide-black/[0.07] border-y border-black/[0.07]">
                                {DAILY_TIMELINE.map((item) => (
                                    <div key={item.time} className="py-5 flex items-start gap-5">
                                        <span className="font-display text-[15px] font-bold text-forest tabular-nums shrink-0 pt-0.5">
                                            {item.time}
                                        </span>
                                        <div>
                                            <span className="text-[10px] font-bold tracking-[0.15em] text-stone-400 uppercase block mb-0.5">
                                                {item.role}
                                            </span>
                                            <div className="font-display text-[16px] font-bold text-[#1D1D1F] mb-1">
                                                {item.title}
                                            </div>
                                            <p className="text-[13.5px] text-[#525853] leading-relaxed">
                                                {item.detail}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Right: Taped Paper Quote Cards */}
                        <div className="lg:col-span-6">
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <span className="text-[12px] font-bold tracking-[0.16em] text-forest uppercase block mb-1">
                                        REAL TRAVELLERS
                                    </span>
                                    <h3 className="font-display text-[26px] font-bold text-[#1D1D1F]">
                                        Sound familiar?
                                    </h3>
                                </div>
                                <span className="font-hand text-[22px] text-forest -rotate-3">
                                    ↙ every weekend
                                </span>
                            </div>

                            <div className="space-y-6">
                                {FAMILIAR_NOTES.map((note, idx) => (
                                    <div
                                        key={idx}
                                        className={`bg-[#FDFBF5] rounded-[18px] p-6 border border-[#E6DFD1] shadow-[0_8px_24px_rgba(26,58,46,0.06)] relative ${note.tilt} transition-transform duration-200 hover:rotate-0`}
                                    >
                                        <div className="paper-tape w-20 h-4 mx-auto -mt-8 mb-3 rounded-sm" />
                                        <p className="text-[15px] text-[#1D1D1F] leading-relaxed mb-3 font-medium">
                                            {note.quote}
                                        </p>
                                        <span className="text-[12.5px] font-semibold text-forest">
                                            — {note.who}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* CLOSING CTA SECTION */}
            <section className="py-16 md:py-24 bg-[#F8FAF9]">
                <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="bg-forest rounded-[32px] py-14 px-8 sm:px-14 text-center text-white relative overflow-hidden shadow-[0_20px_50px_rgba(26,58,46,0.22)]">
                        <div className="relative z-10 max-w-[620px] mx-auto">
                            <div className="inline-block text-[11px] font-bold tracking-[0.2em] bg-white/15 px-4 py-1.5 rounded-full mb-5 uppercase">
                                SHAPE SAFARGO WITH US
                            </div>
                            <h2 className="font-display text-[clamp(28px,4.2vw,42px)] font-bold tracking-[-0.03em] leading-tight mb-4">
                                Ready for a calmer intercity ride?
                            </h2>
                            <p className="text-[15.5px] text-white/85 mb-8 leading-relaxed">
                                Offer your empty seats in 60 seconds, or tell us which highway corridor we should grow next.
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-3.5">
                                <Link
                                    to="/offer-ride"
                                    className="inline-flex items-center gap-2.5 bg-white text-forest px-7 py-3.5 rounded-full font-bold text-[14px] transition-all duration-200 hover:bg-[#ECF7F1] no-underline shadow-sm group"
                                >
                                    <span>Offer a Ride</span>
                                    <FaArrowRight className="text-xs transition-transform group-hover:translate-x-1" />
                                </Link>
                                <a
                                    href="https://docs.google.com/forms/d/e/1FAIpQLSfw4w_fBdX_0S6urZTIYavT5F4PvTiL4FNGpqk4UNFNYciP3w/viewform?usp=publish-editor"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/25 px-7 py-3.5 rounded-full font-semibold text-[14px] transition-all duration-200 no-underline"
                                >
                                    <span>Share Feedback</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
