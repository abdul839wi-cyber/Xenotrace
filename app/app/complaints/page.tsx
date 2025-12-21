"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Phone, MessageCircle, Folder } from "lucide-react";
import { useTheme } from "../theme-context";

type ComplaintStatus = "Active" | "Escalated" | "Resolved";
type FilterKey = ComplaintStatus | "All";

type Complaint = {
  id: string;
  icon: React.ReactNode;
  title: string;
  linkedTo: string;
  status: ComplaintStatus;
  filed: string;
  assigned: string;
};

const filters: { label: string; key: FilterKey }[] = [
  { label: "All", key: "All" },
  { label: "Active", key: "Active" },
  { label: "Escalated", key: "Escalated" },
  { label: "Resolved", key: "Resolved" },
];

const Complaints: Complaint[] = [
  {
    id: "C-1021",
    icon: <Mail size={18} />,
    title: "Fraudulent vendor invoice — phishing attempt",
    linkedTo: "Attack #A-542",
    status: "Escalated",
    filed: "Today · 1:40 PM",
    assigned: "Cybercell",
  },
  {
    id: "C-1019",
    icon: <MessageCircle size={18} />,
    title: "WhatsApp refund scam message",
    linkedTo: "Attack #A-531",
    status: "Active",
    filed: "Yesterday · 3:10 PM",
    assigned: "Internal team",
  },
  {
    id: "C-1012",
    icon: <Phone size={18} />,
    title: "Voice call vishing attempt pretending to be bank",
    linkedTo: "Attack #A-518",
    status: "Resolved",
    filed: "2 days ago",
    assigned: "Cybercell",
  },
  {
    id: "C-1004",
    icon: <Mail size={18} />,
    title: "Password expiry phishing email",
    linkedTo: "Attack #A-496",
    status: "Resolved",
    filed: "4 days ago",
    assigned: "Internal team",
  },
];

export default function ComplaintsPage() {
  const [filter, setFilter] = useState<FilterKey>("All");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const filtered =
    filter === "All"
      ? Complaints
      : Complaints.filter((c) => c.status === filter);

  const listCardClasses = isDark
    ? "rounded-2xl border border-slate-800 bg-slate-950/60 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.75)] backdrop-blur"
    : "rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-lg shadow-sky-200/70 backdrop-blur";

  const summaryCardBorder =
    "rounded-2xl border p-4 shadow-lg backdrop-blur";

  return (
    <div
      className={`p-6 pb-12 md:p-8 ${
        isDark ? "text-slate-200" : "text-slate-900"
      }`}
    >
      {/* Title */}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Complaints
        </h1>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
            isDark ? "bg-slate-900/70 text-slate-400" : "bg-slate-100 text-slate-500"
          }`}
        >
          <Folder size={12} />
          Logged from honeypot alerts
        </span>
      </div>

      {/* Summary Cards */}
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Total complaints"
          value="7"
          change="+1 today"
          color="from-sky-500 to-cyan-400"
          isDark={isDark}
          baseClass={summaryCardBorder}
        />
        <SummaryCard
          label="Escalated"
          value="3"
          change="Pending authority review"
          color="from-rose-500 to-orange-400"
          isDark={isDark}
          baseClass={summaryCardBorder}
        />
        <SummaryCard
          label="Resolved"
          value="12"
          change="Last 30 days"
          color="from-emerald-500 to-teal-400"
          isDark={isDark}
          baseClass={summaryCardBorder}
        />
        <SummaryCard
          label="Avg. resolution time"
          value="14 hrs"
          change="Benchmark improving"
          color="from-indigo-500 to-blue-400"
          isDark={isDark}
          baseClass={summaryCardBorder}
        />
      </div>

      {/* Filters */}
      <div className="mt-10 flex flex-wrap gap-3">
        {filters.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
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
              {f.label}
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="mt-8 space-y-4">
        {filtered.map((c) => (
          <motion.div
            key={c.id}
            whileHover={{ scale: 1.01, y: -2 }}
            transition={{ type: "spring", stiffness: 240, damping: 20 }}
            className={listCardClasses}
          >
            <div className="flex items-start gap-4">
              {/* Icon */}
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  isDark ? "bg-slate-900 text-sky-400" : "bg-slate-100 text-sky-500"
                }`}
              >
                {c.icon}
              </div>

              {/* Main content */}
              <div className="flex-1">
                <p
                  className={`text-sm font-medium ${
                    isDark ? "text-slate-100" : "text-slate-900"
                  }`}
                >
                  {c.title}
                </p>

                <p
                  className={`mt-1 text-xs ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Linked to:{" "}
                  <span
                    className={isDark ? "text-slate-300" : "text-slate-800"}
                  >
                    {c.linkedTo}
                  </span>
                </p>

                <p
                  className={`mt-1 text-xs ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Filed: {c.filed}
                </p>

                <p
                  className={`mt-1 text-xs ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Assigned to:{" "}
                  <span
                    className={isDark ? "text-slate-300" : "text-slate-800"}
                  >
                    {c.assigned}
                  </span>
                </p>
              </div>

              {/* Status */}
              <div
                className={`mt-1 rounded-full px-3 py-1 text-xs font-medium ${
                  c.status === "Active"
                    ? isDark
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-amber-100 text-amber-700"
                    : c.status === "Escalated"
                    ? isDark
                      ? "bg-red-500/20 text-red-300"
                      : "bg-red-100 text-red-700"
                    : isDark
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {c.status}
              </div>
            </div>
          </motion.div>
        ))}

        {filtered.length === 0 && (
          <div
            className={`mt-16 text-center text-sm ${
              isDark ? "text-slate-500" : "text-slate-500"
            }`}
          >
            No complaints match this filter.
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------- Summary Card ------------------------- */

function SummaryCard({
  label,
  value,
  change,
  color,
  isDark,
  baseClass,
}: {
  label: string;
  value: string;
  change: string;
  color: string;
  isDark: boolean;
  baseClass: string;
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -3 }}
      transition={{ type: "spring", stiffness: 220, damping: 18 }}
      className={`${baseClass} ${
        isDark
          ? "border-slate-800 bg-slate-950/60 text-slate-100"
          : "border-slate-200 bg-white/90 text-slate-900"
      }`}
    >
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p
        className={`mt-1 text-xs ${
          isDark ? "text-sky-300" : "text-sky-600"
        }`}
      >
        {change}
      </p>
      <div
        className={`mt-3 h-1.5 w-full rounded-full bg-gradient-to-r ${color}`}
      />
    </motion.div>
  );
}
