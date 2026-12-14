"use client";

import Link from "next/link";
import {
  Layers,
  Scissors,
  Trash2,
  ArrowUpDown,
  LayoutGrid,
  RotateCw,
  Minimize2,
  Wrench,
  Eye,
  Archive,
  FileText,
  Monitor,
  Table,
  Globe,
  Camera,
  FileSearch,
  Edit3,
  Hash,
  Droplets,
  Crop,
  ClipboardList,
  PenTool,
  Lock,
  Unlock,
  EyeOff,
  Copy,
  ArrowLeftRight,
  Download,
  FileCode,
  Zap,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import { Image as ImageIcon } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Layers,
  Scissors,
  Trash2,
  ArrowUpDown,
  LayoutGrid,
  RotateCw,
  Minimize2,
  Wrench,
  Eye,
  Archive,
  FileText,
  Monitor,
  Table,
  Image: ImageIcon,
  Globe,
  Camera,
  FileSearch,
  Edit3,
  Hash,
  Droplets,
  Crop,
  ClipboardList,
  PenTool,
  Lock,
  Unlock,
  EyeOff,
  Copy,
  ArrowLeftRight,
  Download,
  FileCode,
  Zap,
  MessageSquare,
};

interface ToolCardProps {
  slug: string;
  name: string;
  description: string;
  icon: string;
  engine: "client" | "server";
  privacyNote: string;
  index?: number;
}

export default function ToolCard({
  slug,
  name,
  description,
  icon,
  engine,
  privacyNote,
  index = 0,
}: ToolCardProps) {
  const Icon = ICON_MAP[icon] ?? FileText;
  const isLocal = engine === "client";

  return (
    <Link
      href={`/${slug}`}
      className="tool-card hairline-all block rounded-sm bg-[#0A0C0E] p-5 group animate-slide-up"
      style={{ animationDelay: `${Math.min(index * 40, 480)}ms` }}
    >
      {/* Icon + engine badge */}
      <div className="mb-4 flex items-start justify-between">
        <div
          style={{
            backgroundColor: isLocal
              ? "rgba(46, 107, 114, 0.14)"
              : "rgba(232, 145, 60, 0.11)",
          }}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-sm"
        >
          <Icon
            className={`h-5 w-5 ${isLocal ? "text-[#2E6B72]" : "text-[#E8913C]"}`}
            strokeWidth={1.5}
          />
        </div>
        <span
          className={`micro-label ${
            isLocal ? "text-[#2E6B72]" : "text-[#9EA5A8]"
          }`}
        >
          {isLocal ? "LOCAL" : "SERVER"}
        </span>
      </div>

      {/* Name */}
      <h3 className="font-display text-sm font-bold leading-tight text-[#EDE7DC] transition-colors group-hover:text-[#E8913C]">
        {name}
      </h3>

      {/* Description */}
      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6C7378]">
        {description}
      </p>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between">
        <span className="micro-label text-[#6C7378]/50">{privacyNote}</span>
        <span className="micro-label text-[#E8913C] opacity-0 transition-opacity group-hover:opacity-100">
          OPEN →
        </span>
      </div>
    </Link>
  );
}
