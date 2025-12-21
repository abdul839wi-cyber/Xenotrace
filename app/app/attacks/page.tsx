/* app/attacks/page.tsx */
"use client";

import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  Phone,
  MessageCircle,
  AlertTriangle,
  ShieldAlert,
  Copy,
  FileText,
  X,
  MapPin,
  Globe,
  Laptop,
  Banknote,
  Link as LinkIcon,
} from "lucide-react";
import { useTheme } from "../theme-context";

/* ----------------------------- types ----------------------------- */

type RangeKey = "24h" | "7d" | "30d" | "custom";
type AttackRisk = "High" | "Medium" | "Low";
type AttackStatus = "New" | "Reviewed" | "Flagged";
type Channel = "Email" | "Voice" | "WhatsApp";

type EvidenceItem = { label: string; note: string };

type BankTrail = {
  bankName: string;
  accountName?: string;
  accountNo: string;
  ifsc: string;
  utrOrTxnId?: string;
  txnDate?: string; // dd-mm-yyyy
  amountINR?: number;
};

type AttackerMeta = {
  ip: string;
  city: string;
  region: string;
  country: string;
  approxLat?: number;
  approxLng?: number;
  isp: string;
  asn?: string;
  device?: string;
  os?: string;
  browser?: string;
  userAgent?: string;
  language?: string;
  timezone?: string;
  networkType?: "Mobile" | "Broadband" | "VPN/Proxy suspected" | "Unknown";
};

type Attack = {
  id: number;
  icon: React.ReactNode;
  title: string;
  channel: Channel;
  risk: AttackRisk;
  time: string; // UI string
  incidentDate: string; // dd-mm-yyyy
  incidentTime: string; // hh:mm am/pm
  status: AttackStatus;

  // what happened
  narrative: string; // human readable
  redFlags: string[];
  iocs: {
    phoneNumbers?: string[];
    emails?: string[];
    urls?: string[];
    whatsappHandles?: string[];
    skypeId?: string;
    upiIds?: string[];
  };

  attacker: AttackerMeta;

  // impact
  isFinancialFraud: boolean;
  amountLostINR?: number;
  bankTrail?: BankTrail;

  // evidence you want to show in UI
  evidence: EvidenceItem[];
  recommendedActions: string[];
};

/* ----------------------------- constants ----------------------------- */

const ranges: { label: string; key: RangeKey }[] = [
  { label: "Last 24 hours", key: "24h" },
  { label: "Last 7 days", key: "7d" },
  { label: "Last 30 days", key: "30d" },
  { label: "Custom", key: "custom" },
];

/**
 * NOTE:
 * These are  attacks for demo/UI.
 * The metadata is realistic-looking but not real.
 */
const Attacks: Attack[] = [
  {
    id: 1,
    icon: <Mail size={18} />,
    title: "Fake vendor invoice sent to Finance team (urgent wire transfer)",
    channel: "Email",
    risk: "High",
    time: "Today · 2:14 PM",
    incidentDate: "21-12-2025",
    incidentTime: "02:14 PM",
    status: "New",
    narrative:
      "An email spoofing a known supplier requested an urgent invoice settlement and instructed staff to transfer funds to a ‘new’ beneficiary account. The message used pressure tactics and a fake signature block that matched the real vendor branding.",
    redFlags: [
      "Sender domain mismatch (lookalike)",
      "Urgency + confidentiality pressure",
      "Bank details changed in the same email",
      "Attachment name mimics prior invoices",
    ],
    iocs: {
      emails: ["billing@acm3-vendors.com"],
      urls: ["https://acm3-vendors.com/invoice/view?id=77128"],
    },
    attacker: {
      ip: "185.220.101.74",
      city: "Frankfurt",
      region: "Hesse",
      country: "DE",
      approxLat: 50.1109,
      approxLng: 8.6821,
      isp: "Hosting Provider (VPS)",
      asn: "AS206499",
      device: "Desktop",
      os: "Windows 10",
      browser: "Chrome 122",
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
      language: "en-US",
      timezone: "UTC+1",
      networkType: "VPN/Proxy suspected",
    },
    isFinancialFraud: true,
    amountLostINR: 149950,
    bankTrail: {
      bankName: "Punjab National Bank",
      accountName: "M/s K. Logistics Pvt Ltd (claimed)",
      accountNo: "3335002100021930",
      ifsc: "PUNB0436400",
      utrOrTxnId: "UTR124991220251221A91",
      txnDate: "21-12-2025",
      amountINR: 149950,
    },
    evidence: [
      { label: "Email headers (.eml)", note: "Save full headers to prove spoofing route." },
      { label: "Invoice PDF attachment", note: "Preserve original file + hash if possible." },
      { label: "Payment confirmation screenshot", note: "UTR/Txn ID must be visible." },
      { label: "Domain/URL screenshot", note: "Capture the invoice link page." },
    ],
    recommendedActions: [
      "Call the real vendor using a known number to verify invoice and bank change.",
      "Raise immediate recall request with your bank (if transfer done).",
      "Block sender domain and add DMARC/SPF checks (or tighten policy).",
      "Preserve evidence and generate cybercrime complaint draft for submission.",
    ],
  },
  {
    id: 2,
    icon: <Phone size={18} />,
    title: "Caller pretending to be HR/IT demanding OTP for password reset",
    channel: "Voice",
    risk: "Medium",
    time: "Today · 11:03 AM",
    incidentDate: "21-12-2025",
    incidentTime: "11:03 AM",
    status: "Reviewed",
    narrative:
      "A caller claimed to be from internal HR/IT and attempted to convince staff to share OTP codes for an account reset. The caller used employee names and job titles found from public sources.",
    redFlags: [
      "Asked for OTP/password (policy violation)",
      "Threat of account lockout if not complied",
      "Refused to raise official ticket/email",
    ],
    iocs: {
      phoneNumbers: ["+91 7065 882 104"],
    },
    attacker: {
      ip: "103.112.240.18",
      city: "Bengaluru",
      region: "Karnataka",
      country: "IN",
      approxLat: 12.9716,
      approxLng: 77.5946,
      isp: "Mobile Carrier",
      asn: "AS24560",
      device: "Mobile",
      os: "Android 14",
      browser: "Unknown (voice call)",
      language: "en-IN",
      timezone: "UTC+5:30",
      networkType: "Mobile",
    },
    isFinancialFraud: false,
    evidence: [
      { label: "Call log screenshot", note: "Include timestamp + number." },
      { label: "Employee statement", note: "Short note describing what was asked." },
      { label: "Any recorded voicemail", note: "If available, keep file under 10MB for portal." },
    ],
    recommendedActions: [
      "Warn staff: never share OTP/passwords. Enforce MFA phishing-resistant methods if possible.",
      "Block/report the number to telecom spam registry.",
      "Mark incident as social engineering attempt and add to training examples.",
      "Generate complaint draft if repeated or if compromise occurred.",
    ],
  },
  {
    id: 3,
    icon: <MessageCircle size={18} />,
    title: "GST refund link sent to owner via WhatsApp (credential steal)",
    channel: "WhatsApp",
    risk: "High",
    time: "Yesterday · 5:22 PM",
    incidentDate: "20-12-2025",
    incidentTime: "05:22 PM",
    status: "Flagged",
    narrative:
      "A WhatsApp message claimed a pending GST refund and urged immediate verification through a short link. The page mimicked a government portal and attempted to capture PAN/Aadhaar + banking details.",
    redFlags: [
      "Shortened URL + urgent deadline",
      "Asks for PAN/Aadhaar/bank details together",
      "Domain not matching official GST sites",
    ],
    iocs: {
      whatsappHandles: ["+91 9012 440 118"],
      urls: ["https://gst-refund-verify.in/track/8h2k"],
      upiIds: ["refund.verification@upi"],
    },
    attacker: {
      ip: "45.141.84.233",
      city: "Bucharest",
      region: "Bucharest",
      country: "RO",
      approxLat: 44.4268,
      approxLng: 26.1025,
      isp: "Hosting Provider",
      asn: "AS202425",
      device: "Desktop",
      os: "Linux",
      browser: "Chrome 121",
      language: "en-GB",
      timezone: "UTC+2",
      networkType: "VPN/Proxy suspected",
    },
    isFinancialFraud: false,
    evidence: [
      { label: "WhatsApp chat export", note: "Include message + number + link." },
      { label: "Website screenshots", note: "Capture landing page + form fields." },
      { label: "URL reputation screenshot", note: "Optional: show it’s a suspicious domain." },
    ],
    recommendedActions: [
      "Do not open the link on primary phone. Use isolated device/sandbox if investigating.",
      "Block sender + report on WhatsApp. Add URL to blocklist.",
      "Notify staff/owner and rotate any credentials if entered.",
      "Generate complaint draft with full link and sender details.",
    ],
  },
  {
    id: 4,
    icon: <Mail size={18} />,
    title: "Password expiry phishing email (fake Microsoft login)",
    channel: "Email",
    risk: "Low",
    time: "Yesterday · 9:10 AM",
    incidentDate: "20-12-2025",
    incidentTime: "09:10 AM",
    status: "New",
    narrative:
      "A generic ‘password expires today’ email attempted to redirect staff to a fake login page. The tone was generic and the branding slightly off.",
    redFlags: [
      "Generic greeting",
      "Suspicious login URL",
      "Mismatch between display name and sender address",
    ],
    iocs: {
      emails: ["security@micros0ft-support.com"],
      urls: ["https://microsoft-secure-login.support-reset.com/auth"],
    },
    attacker: {
      ip: "89.248.165.16",
      city: "Amsterdam",
      region: "North Holland",
      country: "NL",
      approxLat: 52.3676,
      approxLng: 4.9041,
      isp: "Hosting Provider",
      asn: "AS9009",
      device: "Desktop",
      os: "Windows 11",
      browser: "Edge 121",
      language: "en-US",
      timezone: "UTC+1",
      networkType: "VPN/Proxy suspected",
    },
    isFinancialFraud: false,
    evidence: [
      { label: "Email screenshot", note: "Include sender address + CTA button." },
      { label: "Email headers (.eml)", note: "Keep original for analysis." },
      { label: "URL screenshot", note: "Capture the fake login page (if opened safely)." },
    ],
    recommendedActions: [
      "Mark as phishing and report in mail system (if available).",
      "Add sender/domain to blocklist and educate staff.",
      "If anyone entered password, reset and revoke sessions immediately.",
    ],
  },
];

/* ----------------------------- helpers ----------------------------- */

function formatINR(n?: number) {
  if (typeof n !== "number") return "—";
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

/** Cybercrime portal wants 200+ chars and NO special chars like #$@^*`’’~|! */
function sanitizeForPortal(input: string) {
  // remove disallowed special characters and any non-ascii fancy quotes
  return input
    .replace(/[#\$@^\*`~\|!]/g, "")
    .replace(/[’‘“”]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function buildIncidentDetails200Plus(attack: Attack) {
  const parts: string[] = [
    `Incident channel ${attack.channel}.`,
    `Summary ${attack.narrative}`,
    `Red flags ${attack.redFlags.join(", ")}.`,
  ];

  const iocs: string[] = [];
  if (attack.iocs.phoneNumbers?.length) iocs.push(`Phone ${attack.iocs.phoneNumbers.join(", ")}`);
  if (attack.iocs.emails?.length) iocs.push(`Email ${attack.iocs.emails.join(", ")}`);
  if (attack.iocs.urls?.length) iocs.push(`URL ${attack.iocs.urls.join(", ")}`);
  if (attack.iocs.upiIds?.length) iocs.push(`UPI ${attack.iocs.upiIds.join(", ")}`);
  if (attack.iocs.whatsappHandles?.length) iocs.push(`WhatsApp ${attack.iocs.whatsappHandles.join(", ")}`);
  if (attack.iocs.skypeId) iocs.push(`Skype ${attack.iocs.skypeId}`);

  if (iocs.length) parts.push(`Indicators ${iocs.join(". ")}.`);

  if (attack.isFinancialFraud && attack.bankTrail) {
    parts.push(
      `Financial fraud suspected. Amount INR ${attack.bankTrail.amountINR ?? attack.amountLostINR ?? 0}. Bank ${attack.bankTrail.bankName}. Account ${attack.bankTrail.accountNo}. IFSC ${attack.bankTrail.ifsc}. UTR ${attack.bankTrail.utrOrTxnId ?? "not available"}.`
    );
  }

  const raw = parts.join(" ");
  const cleaned = sanitizeForPortal(raw);

  // ensure >= 200 chars
  if (cleaned.length >= 200) return cleaned;

  // pad with safe detail if too short
  const pad =
    " I request necessary legal action and investigation. I am ready to provide evidence such as screenshots call logs email headers and transaction references as required.";
  return sanitizeForPortal(cleaned + pad);
}

type Complainant = {
  fullName: string;
  parentName: string;
  age: string;
  addressLine: string;
  city: string;
  pincode: string;
  phone: string;
};

function buildComplaintLetter(params: {
  attack: Attack;
  complainant: Complainant;
  amountINR?: number;
}) {
  const { attack, complainant } = params;

  const amount = params.amountINR ?? attack.amountLostINR ?? attack.bankTrail?.amountINR ?? 0;

  const incidentDetails = buildIncidentDetails200Plus(attack);

  const suspectBits: string[] = [];
  if (attack.iocs.phoneNumbers?.length) suspectBits.push(`Mobile No: ${attack.iocs.phoneNumbers.join(", ")}`);
  if (attack.iocs.emails?.length) suspectBits.push(`Email Id: ${attack.iocs.emails.join(", ")}`);
  if (attack.iocs.urls?.length) suspectBits.push(`URLs: ${attack.iocs.urls.join(", ")}`);
  if (attack.iocs.upiIds?.length) suspectBits.push(`UPI Ids: ${attack.iocs.upiIds.join(", ")}`);
  if (attack.bankTrail) {
    suspectBits.push(
      `Bank Account: ${attack.bankTrail.bankName}, A/c ${attack.bankTrail.accountNo}, IFSC ${attack.bankTrail.ifsc}`
    );
  }

  // “Device/IP/Location”  detail section
  const attacker = attack.attacker;
  const techBlock = [
    `Attacker technical indicators (from honeypot telemetry / logs):`,
    `IP Address: ${attacker.ip}`,
    `Approx Location: ${attacker.city}, ${attacker.region}, ${attacker.country}`,
    `ISP/Network: ${attacker.isp}${attacker.asn ? ` (${attacker.asn})` : ""}, ${attacker.networkType ?? "Unknown"}`,
    `Device/Client: ${attacker.device ?? "Unknown"} | OS: ${attacker.os ?? "Unknown"} | Browser: ${attacker.browser ?? "Unknown"}`,
  ].join("\n");

  const txnTable =
    attack.isFinancialFraud && attack.bankTrail
      ? [
          "",
          "Transaction detail:",
          `Date of transaction: ${attack.bankTrail.txnDate ?? "—"}`,
          `Debited bank account: (Complainant bank account)`,
          `Transaction / UTR No: ${attack.bankTrail.utrOrTxnId ?? "—"}`,
          `Amount lost: Rs ${formatINR(amount)}/-`,
          `Credited bank: ${attack.bankTrail.bankName}`,
          `Credited account number: ${attack.bankTrail.accountNo}`,
          `IFSC Code: ${attack.bankTrail.ifsc}`,
        ].join("\n")
      : "";

  const letter = [
    "To",
    "Assistant Commissioner of Police,",
    "Cyber Crime Police Station",
    "Basheerbagh,",
    "Hyderabad.",
    "",
    `Subject: Cyber Crime complaint regarding loss of Rs ${formatINR(amount)}/-`,
    "",
    "Respected Sir,",
    `I, ${complainant.fullName}, S/o / D/o ${complainant.parentName}, aged ${complainant.age} years, resident of ${complainant.addressLine}, ${complainant.city} - ${complainant.pincode}, Ph: ${complainant.phone}.`,
    "",
    `This is to bring to your kind notice that on ${attack.incidentDate} at ${attack.incidentTime}, I encountered a suspected cyber fraud / social engineering attack via ${attack.channel}.`,
    "",
    "Incident details (for portal field, 200+ chars, without special characters):",
    incidentDetails,
    "",
    "Suspect / Indicators available (if any):",
    suspectBits.length ? suspectBits.map((x) => `- ${x}`).join("\n") : "- Not available",
    "",
    techBlock,
    txnTable,
    "",
    "I have realized that I was cheated / targeted through online scammers using deception and forged communication. I request you to kindly register my complaint and take necessary legal action to investigate and help recover the loss (if any).",
    "",
    "Thanking You,",
    "Yours faithfully,",
    complainant.fullName,
  ].join("\n");

  return letter;
}

/* ----------------------------- ui subcomponents ----------------------------- */

function Pill({
  children,
  active,
  isDark,
  onClick,
}: {
  children: React.ReactNode;
  active?: boolean;
  isDark: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={
        active
          ? `rounded-full border border-sky-500 px-4 py-1.5 text-sm font-medium shadow-sm ${
              isDark ? "bg-sky-500/20 text-sky-100 shadow-sky-500/40" : "bg-sky-50 text-sky-700 shadow-sky-200"
            }`
          : `rounded-full border px-4 py-1.5 text-sm ${
              isDark
                ? "border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`
      }
    >
      {children}
    </button>
  );
}

function SummaryCard({
  label,
  value,
  change,
  color,
  isDark,
}: {
  label: string;
  value: string;
  change: string;
  color: string; // tailwind gradient classes
  isDark: boolean;
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -3 }}
      transition={{ type: "spring", stiffness: 220, damping: 18 }}
      className={`rounded-2xl border p-4 shadow-lg backdrop-blur ${
        isDark
          ? "border-slate-800 bg-slate-950/60 text-slate-100"
          : "border-slate-200 bg-white/90 text-slate-900 shadow-sky-200/70"
      }`}
    >
      <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className={`mt-1 text-xs ${isDark ? "text-sky-300" : "text-sky-600"}`}>{change}</p>
      <div className={`mt-3 h-1.5 w-full rounded-full bg-gradient-to-r ${color}`} />
    </motion.div>
  );
}

function InfoCard({
  title,
  isDark,
  children,
}: {
  title: string;
  isDark: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 backdrop-blur ${
        isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-white/90"
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>{title}</p>
      </div>
      {children}
    </div>
  );
}

/* ----------------------------- page ----------------------------- */

export default function AttacksPage() {
  const [range, setRange] = useState<RangeKey>("24h");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [selectedId, setSelectedId] = useState<number>(Attacks[0]?.id ?? 1);
  const selected = useMemo(
    () => Attacks.find((a) => a.id === selectedId) ?? Attacks[0],
    [selectedId]
  );

  const [complainant, setComplainant] = useState<Complainant>({
    fullName: "__________",
    parentName: "__________",
    age: "__",
    addressLine: "________________________",
    city: "Hyderabad",
    pincode: "5000__",
    phone: "__________",
  });

  const [generated, setGenerated] = useState<string>("");
  const [openReport, setOpenReport] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");

  const listCardClasses = isDark
    ? "rounded-2xl border border-slate-800 bg-slate-950/60 p-4 shadow-[0_18px_45px_rgba(15,23,42,0.75)] backdrop-blur"
    : "rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-lg shadow-sky-200/70 backdrop-blur";

  async function generateReportForAttack(attack: Attack) {
    // Optional: if you later create an API route that uses OpenAI for polishing,
    // you can switch to fetch() here. For now we generate a correct, portal-friendly draft locally.
    const text = buildComplaintLetter({
      attack,
      complainant,
      amountINR: attack.amountLostINR ?? attack.bankTrail?.amountINR,
    });
    setGenerated(text);
    setOpenReport(true);
    setCopyState("idle");
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(generated);
      setCopyState("copied");
      setTimeout(() => setCopyState("idle"), 1200);
    } catch {
      // ignore
    }
  }

  function downloadTxt() {
    const blob = new Blob([generated], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `xenotrace_cybercrime_complaint_attack_${selected?.id ?? "report"}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={`p-6 pb-10 md:p-8 ${isDark ? "text-slate-200" : "text-slate-900"}`}>
      {/* Page heading */}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Attacks</h1>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] ${
            isDark ? "bg-slate-900/70 text-slate-400" : "bg-slate-100 text-slate-500"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Honeypot feed ·  data
        </span>
      </div>

      {/* SUMMARY CARDS */}
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Total attacks" value="128" change="+12 today" color="from-sky-500 to-cyan-400" isDark={isDark} />
        <SummaryCard label="High-risk alerts" value="34" change="↑ 4 today" color="from-rose-500 to-orange-400" isDark={isDark} />
        <SummaryCard label="Blocked at honeypot" value="94%" change="Before staff saw it" color="from-emerald-500 to-teal-400" isDark={isDark} />
        <SummaryCard label="Channels monitored" value="3" change="Email · Voice · WhatsApp" color="from-indigo-500 to-blue-400" isDark={isDark} />
      </div>

      {/* RANGE FILTERS */}
      <div className="mt-10 flex flex-wrap gap-3">
        {ranges.map((r) => (
          <Pill key={r.key} active={range === r.key} isDark={isDark} onClick={() => setRange(r.key)}>
            {r.label}
          </Pill>
        ))}
      </div>

      {/* BODY: list + details */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* LIST */}
        <div className="lg:col-span-1">
          <div className={`mb-3 flex items-center justify-between text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            <span>Showing  attacks for selected window.</span>
            <span className="hidden md:inline">Click an item to view details.</span>
          </div>

          <div className="space-y-4">
            {Attacks.map((a) => (
              <motion.button
                key={a.id}
                whileHover={{ scale: 1.01, y: -2 }}
                transition={{ type: "spring", stiffness: 220, damping: 18 }}
                onClick={() => setSelectedId(a.id)}
                className={`${listCardClasses} w-full text-left ${
                  selectedId === a.id ? (isDark ? "ring-1 ring-sky-500/50" : "ring-1 ring-sky-400/60") : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      isDark ? "bg-slate-900 text-sky-400" : "bg-slate-100 text-sky-500"
                    }`}
                  >
                    {a.icon}
                  </div>

                  <div className="flex-1">
                    <p className={`text-sm font-medium ${isDark ? "text-slate-100" : "text-slate-900"}`}>{a.title}</p>
                    <p className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      {a.channel} · {a.time}
                    </p>

                    <div className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${isDark ? "bg-slate-900" : "bg-slate-100"}`}>
                      <AlertTriangle
                        size={12}
                        className={a.risk === "High" ? "text-red-400" : a.risk === "Medium" ? "text-yellow-400" : "text-emerald-400"}
                      />
                      <span className={a.risk === "High" ? "text-red-400" : a.risk === "Medium" ? "text-yellow-400" : "text-emerald-400"}>
                        {a.risk} risk
                      </span>
                    </div>
                  </div>

                  <div
                    className={`mt-1 rounded-full px-3 py-1 text-xs font-medium ${
                      a.status === "New"
                        ? isDark
                          ? "bg-sky-500/20 text-sky-300"
                          : "bg-sky-100 text-sky-700"
                        : a.status === "Reviewed"
                        ? isDark
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-emerald-100 text-emerald-700"
                        : isDark
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {a.status}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* DETAILS */}
        <div className="lg:col-span-2">
          {selected ? (
            <div className="space-y-5">
              {/* Header card */}
              <InfoCard title="Attack details" isDark={isDark}>
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className={selected.risk === "High" ? "text-red-400" : selected.risk === "Medium" ? "text-yellow-400" : "text-emerald-400"} size={18} />
                      <p className={`text-base font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>{selected.title}</p>
                    </div>
                    <p className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Channel: {selected.channel} · Incident: {selected.incidentDate} {selected.incidentTime}
                    </p>
                    <p className={`mt-3 text-sm leading-relaxed ${isDark ? "text-slate-200" : "text-slate-700"}`}>{selected.narrative}</p>

                    {selected.isFinancialFraud && (
                      <div className={`mt-3 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                        isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"
                      }`}>
                        <Banknote size={16} className={isDark ? "text-emerald-300" : "text-emerald-600"} />
                        <span>
                          Financial impact: <span className="font-semibold">Rs {formatINR(selected.amountLostINR ?? selected.bankTrail?.amountINR)}/-</span>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      onClick={() => generateReportForAttack(selected)}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
                        isDark
                          ? "bg-sky-500/20 text-sky-100 ring-1 ring-sky-500/40 hover:bg-sky-500/25"
                          : "bg-sky-600 text-white hover:bg-sky-700"
                      }`}
                    >
                      <FileText size={16} />
                      Generate cybercrime report
                    </button>
                  </div>
                </div>
              </InfoCard>

              {/* Attacker meta */}
              <InfoCard title="Attacker telemetry ()" isDark={isDark}>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className={`rounded-2xl border p-4 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Globe size={16} className={isDark ? "text-sky-300" : "text-sky-600"} />
                      Network
                    </div>
                    <div className={`mt-2 space-y-1 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      <div>IP: <span className="font-semibold">{selected.attacker.ip}</span></div>
                      <div>ISP: {selected.attacker.isp}{selected.attacker.asn ? ` (${selected.attacker.asn})` : ""}</div>
                      <div>Network type: {selected.attacker.networkType ?? "Unknown"}</div>
                      <div>Language/Timezone: {selected.attacker.language ?? "—"} / {selected.attacker.timezone ?? "—"}</div>
                    </div>
                  </div>

                  <div className={`rounded-2xl border p-4 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <MapPin size={16} className={isDark ? "text-sky-300" : "text-sky-600"} />
                      Location (approx)
                    </div>
                    <div className={`mt-2 space-y-1 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      <div>
                        {selected.attacker.city}, {selected.attacker.region}, {selected.attacker.country}
                      </div>
                      <div>
                        Lat/Lng:{" "}
                        {selected.attacker.approxLat != null && selected.attacker.approxLng != null
                          ? `${selected.attacker.approxLat}, ${selected.attacker.approxLng}`
                          : "—"}
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-2xl border p-4 md:col-span-2 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Laptop size={16} className={isDark ? "text-sky-300" : "text-sky-600"} />
                      Client fingerprint (approx)
                    </div>
                    <div className={`mt-2 space-y-2 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      <div>
                        Device: <span className="font-semibold">{selected.attacker.device ?? "—"}</span> · OS:{" "}
                        <span className="font-semibold">{selected.attacker.os ?? "—"}</span> · Browser:{" "}
                        <span className="font-semibold">{selected.attacker.browser ?? "—"}</span>
                      </div>
                      <div className={`rounded-xl border p-3 text-xs ${isDark ? "border-slate-800 bg-slate-950/60 text-slate-300" : "border-slate-200 bg-white text-slate-600"}`}>
                        UA: {selected.attacker.userAgent ?? "—"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* IOCs */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className={`rounded-2xl border p-4 ${isDark ? "border-slate-800 bg-slate-950/40" : "border-slate-200 bg-white"}`}>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <LinkIcon size={16} className={isDark ? "text-sky-300" : "text-sky-600"} />
                      Indicators (IOCs)
                    </div>
                    <div className={`mt-2 space-y-2 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      {selected.iocs.emails?.length ? <div><span className="font-semibold">Emails:</span> {selected.iocs.emails.join(", ")}</div> : null}
                      {selected.iocs.phoneNumbers?.length ? <div><span className="font-semibold">Phones:</span> {selected.iocs.phoneNumbers.join(", ")}</div> : null}
                      {selected.iocs.whatsappHandles?.length ? <div><span className="font-semibold">WhatsApp:</span> {selected.iocs.whatsappHandles.join(", ")}</div> : null}
                      {selected.iocs.upiIds?.length ? <div><span className="font-semibold">UPI IDs:</span> {selected.iocs.upiIds.join(", ")}</div> : null}
                      {selected.iocs.urls?.length ? (
                        <div>
                          <span className="font-semibold">URLs:</span>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                            {selected.iocs.urls.map((u) => (
                              <li key={u} className={isDark ? "text-slate-300" : "text-slate-600"}>{u}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {!selected.iocs.emails?.length &&
                      !selected.iocs.phoneNumbers?.length &&
                      !selected.iocs.urls?.length &&
                      !selected.iocs.whatsappHandles?.length &&
                      !selected.iocs.upiIds?.length ? (
                        <div className={isDark ? "text-slate-400" : "text-slate-500"}>No indicators captured.</div>
                      ) : null}
                    </div>
                  </div>

                  <div className={`rounded-2xl border p-4 ${isDark ? "border-slate-800 bg-slate-950/40" : "border-slate-200 bg-white"}`}>
                    <div className="text-sm font-semibold">Red flags observed</div>
                    <ul className={`mt-2 list-disc space-y-1 pl-5 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                      {selected.redFlags.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Bank trail */}
                {selected.isFinancialFraud && selected.bankTrail ? (
                  <div className="mt-4">
                    <InfoCard title="Financial trail ()" isDark={isDark}>
                      <div className={`grid grid-cols-1 gap-2 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                        <div>Bank: <span className="font-semibold">{selected.bankTrail.bankName}</span></div>
                        <div>Account No: <span className="font-semibold">{selected.bankTrail.accountNo}</span></div>
                        <div>IFSC: <span className="font-semibold">{selected.bankTrail.ifsc}</span></div>
                        <div>Txn/UTR: <span className="font-semibold">{selected.bankTrail.utrOrTxnId ?? "—"}</span></div>
                        <div>Txn date: <span className="font-semibold">{selected.bankTrail.txnDate ?? "—"}</span></div>
                        <div>Amount: <span className="font-semibold">Rs {formatINR(selected.bankTrail.amountINR)}/-</span></div>
                      </div>
                    </InfoCard>
                  </div>
                ) : null}
              </InfoCard>

              {/* Actions + evidence */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <InfoCard title="Recommended actions" isDark={isDark}>
                  <ul className={`list-disc space-y-1 pl-5 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                    {selected.recommendedActions.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </InfoCard>

                <InfoCard title="Evidence checklist" isDark={isDark}>
                  <div className="grid gap-2">
                    {selected.evidence.map((e, i) => (
                      <div
                        key={i}
                        className={`rounded-xl border px-3 py-2 ${
                          isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <p className="text-sm font-medium">{e.label}</p>
                        <p className={`mt-0.5 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}>{e.note}</p>
                      </div>
                    ))}
                  </div>

                  <p className={`mt-3 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                    Note: For submission, attach ID proof (jpeg/jpg/png ≤ 5MB) and evidence files (≤ 10MB each).
                  </p>
                </InfoCard>
              </div>

              {/* Complainant inputs */}
              <InfoCard title="Complainant details (for report draft)" isDark={isDark}>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field isDark={isDark} label="Full name" value={complainant.fullName} onChange={(v) => setComplainant((p) => ({ ...p, fullName: v }))} />
                  <Field isDark={isDark} label="S/o or D/o" value={complainant.parentName} onChange={(v) => setComplainant((p) => ({ ...p, parentName: v }))} />
                  <Field isDark={isDark} label="Age" value={complainant.age} onChange={(v) => setComplainant((p) => ({ ...p, age: v }))} />
                  <Field isDark={isDark} label="Phone" value={complainant.phone} onChange={(v) => setComplainant((p) => ({ ...p, phone: v }))} />
                  <Field isDark={isDark} label="Address line" value={complainant.addressLine} onChange={(v) => setComplainant((p) => ({ ...p, addressLine: v }))} />
                  <Field isDark={isDark} label="City" value={complainant.city} onChange={(v) => setComplainant((p) => ({ ...p, city: v }))} />
                  <Field isDark={isDark} label="Pincode" value={complainant.pincode} onChange={(v) => setComplainant((p) => ({ ...p, pincode: v }))} />
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => selected && generateReportForAttack(selected)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
                      isDark ? "bg-sky-500/20 text-sky-100 ring-1 ring-sky-500/40 hover:bg-sky-500/25" : "bg-sky-600 text-white hover:bg-sky-700"
                    }`}
                  >
                    <FileText size={16} />
                    Generate report draft
                  </button>
                  <span className={`self-center text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Draft is portal-friendly (200+ chars incident field, special chars removed).
                  </span>
                </div>
              </InfoCard>
            </div>
          ) : null}
        </div>
      </div>

      {/* REPORT MODAL */}
      <AnimatePresence>
        {openReport ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <motion.div
              initial={{ y: 10, scale: 0.98, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 10, scale: 0.98, opacity: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 22 }}
              className={`w-full max-w-4xl overflow-hidden rounded-2xl border shadow-2xl ${
                isDark ? "border-slate-800 bg-slate-950" : "border-slate-200 bg-white"
              }`}
            >
              <div className={`flex items-center justify-between border-b px-4 py-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>Cybercrime complaint draft</p>
                  <p className={`mt-0.5 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Copy and submit later on the cybercrime portal / station.
                  </p>
                </div>
                <button
                  onClick={() => setOpenReport(false)}
                  className={`rounded-xl p-2 ${isDark ? "hover:bg-slate-900" : "hover:bg-slate-100"}`}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-0 md:grid-cols-3">
                <div className={`md:col-span-2 ${isDark ? "bg-slate-950" : "bg-white"}`}>
                  <textarea
                    value={generated}
                    readOnly
                    className={`h-[60vh] w-full resize-none p-4 font-mono text-xs outline-none ${
                      isDark ? "bg-slate-950 text-slate-200" : "bg-white text-slate-800"
                    }`}
                  />
                </div>

                <div className={`border-l p-4 ${isDark ? "border-slate-800 bg-slate-950" : "border-slate-200 bg-white"}`}>
                  <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>Submission checklist</p>

                  <div className={`mt-3 space-y-2 text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>
                    <div>1. Incident date and time</div>
                    <div>2. Incident details (200+ chars, no special chars)</div>
                    <div>3. Your ID proof image (≤ 5MB)</div>
                    <div>4. Financial details (if fraud): bank, UTR, date, amount</div>
                    <div>5. Evidence files (≤ 10MB each)</div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      onClick={copyReport}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
                        isDark ? "bg-slate-900 text-slate-100 hover:bg-slate-800" : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                      }`}
                    >
                      <Copy size={16} />
                      {copyState === "copied" ? "Copied" : "Copy report"}
                    </button>

                    <button
                      onClick={downloadTxt}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
                        isDark ? "bg-sky-500/20 text-sky-100 ring-1 ring-sky-500/40 hover:bg-sky-500/25" : "bg-sky-600 text-white hover:bg-sky-700"
                      }`}
                    >
                      <FileText size={16} />
                      Download .txt
                    </button>

                    <div className={`mt-2 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Tip: If the portal rejects special chars, use the “Incident details” paragraph already sanitized inside the draft.
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ----------------------------- small field component ----------------------------- */

function Field({
  label,
  value,
  onChange,
  isDark,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  isDark: boolean;
}) {
  return (
    <label className="grid gap-1">
      <span className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 rounded-xl border px-3 text-sm outline-none ${
          isDark
            ? "border-slate-800 bg-slate-900/40 text-slate-100 placeholder:text-slate-500 focus:border-sky-600"
            : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-500"
        }`}
        placeholder={label}
      />
    </label>
  );
}
