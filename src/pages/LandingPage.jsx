import { useState } from "react";
import { useNavigate } from "react-router-dom";
import gardenArtwork from "../assets/landing-icon.jpeg";

const features = [
  {
    title: "Reserve equipment",
    description:
      "See open dates for equipment to rent, then book in a few taps.",
  },
  {
    title: "Join bulk orders",
    description: "Pool with other farmers to reach wholesale prices.",
  },
  {
    title: "Stay updated",
    description: "Get status updates in the app and by SMS.",
  },
];

function GardenFallback() {
  return (
    <svg
      aria-label="Garden illustration unavailable"
      className="h-full w-full"
      viewBox="0 0 640 360"
      role="img"
    >
      <rect width="640" height="360" fill="#d7dadd" />
      <circle cx="125" cy="90" r="34" fill="#f3c95e" />
      <path d="M120 287c55-110 345-119 403 0" fill="#dcefd2" />
      <path
        d="M205 278c34-88 202-87 235 0-61 35-174 35-235 0Z"
        fill="#76513f"
      />
      <path
        d="M320 263v-53m0 15c-19-23-39-21-45-20 5 18 20 31 45 31m0-11c18-22 38-20 45-19-5 18-20 30-45 30"
        fill="none"
        stroke="#478a47"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="9"
      />
      <text
        x="320"
        y="330"
        fill="#4c5155"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        fontSize="16"
        textAnchor="middle"
      >
        SakaSync garden
      </text>
    </svg>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-dvh bg-white text-[#080808]">
      <div className="mx-auto flex min-h-dvh w-full max-w-360 flex-col px-6 sm:px-9 lg:px-12">
        <header className="flex h-32.5 shrink-0 items-center justify-between sm:h-36.25">
          <a
            className="rounded-sm text-[22px] font-bold tracking-[-0.03em] outline-none focus-visible:ring-2 focus-visible:ring-[#3b7d43] focus-visible:ring-offset-4"
            href="#top"
          >
            SakaSync
          </a>
          <a
            className="hidden min-h-11 items-center rounded-sm px-2 text-base outline-none transition-colors hover:text-[#39733f] focus-visible:ring-2 focus-visible:ring-[#3b7d43] focus-visible:ring-offset-4 md:flex"
            href="#how-it-works"
          >
            How it works
          </a>
        </header>

        <main id="top" className="flex-1">
          <section className="grid items-center gap-7 pb-16 md:grid-cols-[0.94fr_1.06fr] lg:gap-8 lg:pb-20.5">
            <div className="max-w-155 lg:pl-3">
              <h1 className="max-w-150 text-[30px] leading-[1.16] font-bold tracking-[-0.035em] sm:text-[48px] lg:text-[58px]">
                Share equipment. Buy inputs together.
              </h1>
              <p className="mt-7 max-w-152.5 text-[15px] leading-[1.15] font-medium text-[#60605d] sm:mt-10 sm:text-[19px] lg:mt-11">
                Reserve cooperative machinery and join bulk input orders in one
                place, whether you are a member or not.
              </p>

              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 lg:mt-15.5">
                <button
                  className="min-h-12.5 w-full sm:w-auto rounded-[10px] bg-[#91f59a] px-8 py-3 text-[16px] font-medium outline-none transition-colors hover:bg-[#7ce989] focus-visible:ring-2 focus-visible:ring-[#286c34] focus-visible:ring-offset-3"
                  onClick={() => navigate("/login?role=farmer")}
                  type="button"
                >
                  Farmer Log In
                </button>
                <button
                  className="min-h-12.5 w-full sm:w-auto rounded-[10px] border border-black bg-white px-5 py-3 text-[16px] font-medium outline-none transition-colors hover:bg-[#f5f5f3] focus-visible:ring-2 focus-visible:ring-[#286c34] focus-visible:ring-offset-3"
                  onClick={() => navigate("/login?role=admin")}
                  type="button"
                >
                  Administrator Log In
                </button>
              </div>

              <p className="mt-8 text-[15px] text-[#656560] sm:mt-11">
                New to the cooperative?{" "}
                <button
                  className="min-h-11 rounded-sm font-semibold underline underline-offset-2 outline-none hover:text-black focus-visible:ring-2 focus-visible:ring-[#286c34]"
                  onClick={() => navigate("/register")}
                  type="button"
                >
                  Create a farmer account
                </button>
              </p>
            </div>

            <div className="order-first aspect-[1.79/1] w-full overflow-hidden rounded-[38px] bg-[#d8dade] md:order-0 lg:mt-0">
              {imageFailed ? (
                <GardenFallback />
              ) : (
                <img
                  alt="A cheerful garden with vegetables, sunflowers, a wheelbarrow, watering can, and a new seedling"
                  className="h-full w-full object-cover"
                  onError={() => setImageFailed(true)}
                  src={gardenArtwork}
                />
              )}
            </div>
          </section>

          <section
            aria-labelledby="features-heading"
            className="scroll-mt-8 pb-24 lg:px-14.5 lg:pb-43"
            id="how-it-works"
          >
            <h2 className="sr-only" id="features-heading">
              How SakaSync works
            </h2>
            <div className="grid gap-5 md:grid-cols-3 md:gap-8 lg:gap-15.5">
              {features.map((feature) => (
                <article
                  className="min-h-31.75 rounded-[17px] border border-[#1b1b1b] px-6 py-7"
                  key={feature.title}
                >
                  <h3 className="text-[20px] leading-tight font-bold">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-[16px] leading-tight">
                    {feature.description}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </main>

        <footer className="border-t border-stone-500 py-6 text-center text-sm text-stone-600">
          <p>
            &copy; {new Date().getFullYear()} Quartrix. All rights reserved.
          </p>
        </footer>
      </div>
    </div>
  );
}
