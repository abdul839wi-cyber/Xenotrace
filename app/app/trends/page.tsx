"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Activity,
  BarChart3,
  Clock3,
  Mail,
  Phone,
  MessageCircle,
} from "lucide-react";
import { useTheme } from "../theme-context";

type RangeKey = "30d" | "3m" | "6m";

const ranges: { label: string; key: RangeKey }[] = [
  { label: "Last 30 days", key: "30d" },
  { label: "Last 3 months", key: "3m" },
  { label: "Last 6 months", key: "6m" },
];

type Highlight = {
  title: string;
  description: string;
  tag: string;
};

const highlights: Highlight[] = [
  {
    title: "Rise in WhatsApp payment link scams",
    description:
      "+32% month-on-month, especially from unknown business accounts.",
    tag: "WhatsApp · High growth",
  },
  {
    title: "New GST refund template spotted across cities",
    description:
      "Similar wording in 6 cities, targeting owners and directors directly.",
    tag: "Email · Template reuse",
  },
  {
    title: "Owners increasingly targeted for bank detail changes",
    description:
      "11% of incidents in this period tried to change account numbers for payouts.",
    tag: "Multi-channel · High risk",
  },
];

export default function TrendsPage() {
  const [range, setRange] = useState<RangeKey>("30d");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // simple  series (you can later swap based on `range`)
  const volumeSeries = [18, 22, 16, 24, 29, 21, 27, 19, 25, 31, 28, 23];
  const maxVolume = Math.max(...volumeSeries);

  const channelMix = [
    { label: "Email", icon: <Mail size={16} />, value: 58 },
    { label: "Voice (vishing)", icon: <Phone size={16} />, value: 24 },
    { label: "WhatsApp", icon: <MessageCircle size={16} />, value: 14 },
    { label: "Other", icon: <Activity size={16} />, value: 4 },
  ];

  const sectionCardClasses = isDark
    ? "rounded-2xl border border-slate-800 bg-slate-950/60 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.75)] backdrop-blur"
    : "rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-lg shadow-sky-200/70 backdrop-blur";

  const chipBg = isDark ? "bg-slate-900 text-slate-400" : "bg-slate-100 text-slate-500";

  return (
    <div
      className={`p-6 pb-12 md:p-8 ${
        isDark ? "text-slate-200" : "text-slate-900"
      }`}
    >
      {/* Title row */}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Trends
        </h1>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
            isDark ? "bg-slate-900/70 text-slate-400" : "bg-slate-100 text-slate-500"
          }`}
        >
          <TrendingUp size={12} />
           tenant insights
        </span>
      </div>

      {/* Summary strip */}
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={<BarChart3 size={16} />}
          label="Attack volume"
          value="128"
          desc="Last 30 days"
          isDark={isDark}
        />
        <SummaryCard
          icon={<Activity size={16} />}
          label="High-risk incidents"
          value="34%"
          desc="Need owner attention"
          isDark={isDark}
        />
        <SummaryCard
          icon={<Mail size={16} />}
          label="Top channel"
          value="Phishing email"
          desc="58% of attacks"
          isDark={isDark}
        />
        <SummaryCard
          icon={<Clock3 size={16} />}
          label="Active scam campaigns"
          value="4"
          desc="Repeated templates"
          isDark={isDark}
        />
      </div>

      {/* Range filters */}
      <div className="mt-10 flex flex-wrap gap-3">
        {ranges.map((r) => {
          const active = range === r.key;
          return (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={
                active
                  ? `rounded-full border border-sky-500 px-4 py-1.5 text-sm font-medium shadow-sm ${
                      isDark
                        ? "bg-sky-500/20 text-sky-100 shadow-sky-500/40"
                        : "bg-sky-50 text-sky-700 shadow-sky-200"
                    }`
                  : `rounded-full border px-4 py-1.5 text-sm ${
                      isDark
                        ? "border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`
              }
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {/* Main grid: volume + channel mix + highlights */}
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,2fr)]">
        {/* Volume trend card */}
        <motion.div
          whileHover={{ scale: 1.01, y: -2 }}
          transition={{ type: "spring", stiffness: 220, damping: 18 }}
          className={sectionCardClasses}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p
                className={`text-sm font-semibold ${
                  isDark ? "text-slate-100" : "text-slate-900"
                }`}
              >
                Attack volume over time
              </p>
              <p
                className={`mt-1 text-xs ${
                  isDark ? "text-slate-400" : "text-slate-500"
                }`}
              >
                 events · spikes suggest coordinated campaigns.
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] ${chipBg}`}
            >
              Spikes = scam bursts
            </span>
          </div>

          <div className="mt-6 flex h-40 items-end gap-1.5">
            {volumeSeries.map((v, idx) => (
              <div key={idx} className="flex-1">
                <div
                  className="mx-auto w-2 rounded-full bg-gradient-to-t from-sky-500 via-cyan-400 to-emerald-400"
                  style={{ height: `${(v / maxVolume) * 82}%` }}
                />
              </div>
            ))}
          </div>

          <p
            className={`mt-3 text-[11px] ${
              isDark ? "text-slate-500" : "text-slate-500"
            }`}
          >
            You’ll later plug real metrics here: daily attacks, per-channel
            breakdown, and anomaly scores.
          </p>
        </motion.div>

        {/* Channel mix + highlights stacked */}
        <div className="space-y-5">
          {/* Channel mix card */}
          <motion.div
            whileHover={{ scale: 1.01, y: -2 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className={sectionCardClasses}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p
                  className={`text-sm font-semibold ${
                    isDark ? "text-slate-100" : "text-slate-900"
                  }`}
                >
                  Channel mix
                </p>
                <p
                  className={`mt-1 text-xs ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Share of attacks by entry channel.
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] ${chipBg}`}
              >
                Email-heavy tenant
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {channelMix.map((c) => (
                <div key={c.label} className="flex items-center gap-3 text-xs">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      isDark
                        ? "bg-slate-900 text-sky-400"
                        : "bg-slate-100 text-sky-500"
                    }`}
                  >
                    {c.icon}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span
                        className={
                          isDark ? "text-slate-100" : "text-slate-900"
                        }
                      >
                        {c.label}
                      </span>
                      <span
                        className={
                          isDark ? "text-slate-400" : "text-slate-500"
                        }
                      >
                        {c.value}%
                      </span>
                    </div>
                    <div
                      className={`mt-1 h-1.5 w-full rounded-full ${
                        isDark ? "bg-slate-900" : "bg-slate-100"
                      }`}
                    />
                    <div
                      className="-mt-1.5 h-1.5 rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400"
                      style={{ width: `${c.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Highlights card */}
          <motion.div
            whileHover={{ scale: 1.01, y: -2 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className={sectionCardClasses}
          >
            <div className="flex items-center justify-between">
              <p
                className={`text-sm font-semibold ${
                  isDark ? "text-slate-100" : "text-slate-900"
                }`}
              >
                Pattern highlights
              </p>
              <button
                className={`text-[11px] ${
                  isDark
                    ? "text-sky-400 hover:text-sky-300"
                    : "text-sky-600 hover:text-sky-500"
                }`}
              >
                View in dashboard
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {highlights.map((h) => (
                <div key={h.title} className="flex gap-3">
                  <div className="mt-1 h-8 w-1 rounded-full bg-gradient-to-b from-sky-500 via-cyan-400 to-emerald-400" />
                  <div className="flex-1">
                    <p
                      className={`text-[13px] font-medium ${
                        isDark ? "text-slate-100" : "text-slate-900"
                      }`}
                    >
                      {h.title}
                    </p>
                    <p
                      className={`mt-1 text-[11px] ${
                        isDark ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      {h.description}
                    </p>
                    <p
                      className={`mt-1 text-[10px] ${
                        isDark ? "text-sky-300" : "text-sky-600"
                      }`}
                    >
                      {h.tag}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/* ------------------ Reusable summary card ------------------ */

function SummaryCard({
  icon,
  label,
  value,
  desc,
  isDark,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  desc: string;
  isDark: boolean;
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -3 }}
      transition={{ type: "spring", stiffness: 220, damping: 18 }}
      className={`flex items-start gap-3 rounded-2xl border p-4 backdrop-blur ${
        isDark
          ? "border-slate-800 bg-slate-950/60 shadow-lg shadow-slate-900/60"
          : "border-slate-200 bg-white/90 shadow-md shadow-sky-200/70"
      }`}
    >
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
          isDark ? "bg-slate-900 text-sky-400" : "bg-slate-100 text-sky-500"
        }`}
      >
        {icon}
      </div>
      <div>
        <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
          {label}
        </p>
        <p
          className={`mt-1 text-xl font-semibold ${
            isDark ? "text-slate-100" : "text-slate-900"
          }`}
        >
          {value}
        </p>
        <p
          className={`mt-1 text-[11px] ${
            isDark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          {desc}
        </p>
      </div>
    </motion.div>
  );
}
