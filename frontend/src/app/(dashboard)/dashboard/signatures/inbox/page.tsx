"use client";
import { Inbox } from "lucide-react";

export default function InboxPage() {
  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Inbox</h1>
        <p>Signature requests waiting for your signature.</p>
      </div>
      <div className="dash-empty">
        <Inbox size={28} />
        <p>No pending requests in your inbox.</p>
      </div>
    </div>
  );
}
