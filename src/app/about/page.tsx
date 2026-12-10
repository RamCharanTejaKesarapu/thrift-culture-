import React from "react";
import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="bg-white">
      <section className="bg-[#0A0A0A] py-20 text-[#F5F0E6]">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <img
            src="/brand/tc-logo.jpg"
            alt="Thrift Culture"
            className="mx-auto h-40 w-auto object-contain"
          />
          <h1 className="mt-6 text-4xl font-bold tracking-[0.14em] uppercase">
            Buy • Wear • Repeat
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-neutral-300">
            Born in India, Thrift Culture exists to bridge high-street architectural tailoring and circular longevity. Every silhouette is designed in small batches using heavyweight organic cotton, recycled wool melton, and European flax linen.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          <div>
            <h2 className="text-xs font-bold tracking-[0.18em] uppercase">
              01. Architectural Minimalism
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-neutral-600">
              Clean monochromatic palettes anchored in Obsidian Black, Warm Cream, and seasonal earth tones that pair effortlessly across decades.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-bold tracking-[0.18em] uppercase">
              02. Circular Craft
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-neutral-600">
              We reject disposable fast fashion. Our 460 GSM fleece and rigid eco-washed denim are engineered to soften and improve with every wash.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-bold tracking-[0.18em] uppercase">
              03. Transparent Pricing
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-neutral-600">
              Direct-from-studio pricing in INR with GST included, pan-India doorstep delivery, and 14-day hassle-free returns.
            </p>
          </div>
        </div>

        <div className="mt-12 text-center">
          <Link
            href="/shop"
            className="inline-block bg-[#0A0A0A] px-8 py-3.5 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase"
          >
            Explore The Collection
          </Link>
        </div>
      </section>
    </div>
  );
}
