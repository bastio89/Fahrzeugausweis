import {
  BellRing,
  BookOpen,
  Calculator,
  Car,
  Download,
  FileText,
  Fuel,
  Languages,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Feature keys refer to features.{key}Title / features.{key}Text in the messages. */
export const FEATURES: { key: string; icon: LucideIcon; highlight?: boolean }[] = [
  { key: "scan", icon: ScanLine, highlight: true },
  { key: "garage", icon: Car, highlight: true },
  { key: "reminders", icon: BellRing, highlight: true },
  { key: "documents", icon: FileText, highlight: true },
  { key: "costs", icon: Wallet, highlight: true },
  { key: "fuel", icon: Fuel, highlight: true },
  { key: "explain", icon: BookOpen },
  { key: "privacy", icon: ShieldCheck },
  { key: "languages", icon: Languages },
  { key: "export", icon: Download },
  { key: "pwa", icon: Smartphone },
  { key: "tools", icon: Calculator },
];
