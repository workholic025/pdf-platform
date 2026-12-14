"use client";

import { useState, useEffect } from "react";
import { Receipt, Download } from "lucide-react";
import { dashApi, Invoice } from "@/lib/auth-api";

const STATUS_STYLES: Record<string, { bg: string; color: string }> = {
  paid:    { bg: "rgba(16,185,129,0.1)",  color: "#10b981" },
  pending: { bg: "rgba(245,158,11,0.1)",  color: "#f59e0b" },
  failed:  { bg: "rgba(239,68,68,0.1)",   color: "#ef4444" },
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashApi.getInvoices().then(setInvoices).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Invoices</h1>
        <p>Your billing history and downloadable receipts.</p>
      </div>

      {loading ? (
        <div className="dash-empty">Loading…</div>
      ) : invoices.length === 0 ? (
        <div className="dash-empty">
          <Receipt size={28} />
          <p>No invoices yet. Invoices appear here after upgrading to a paid plan.</p>
        </div>
      ) : (
        <div className="dash-panel">
          <div className="dash-table-head">
            <span>Invoice</span>
            <span>Description</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Date</span>
            <span />
          </div>
          {invoices.map(inv => {
            const st = STATUS_STYLES[inv.status] ?? STATUS_STYLES.pending;
            return (
              <div key={inv.id} className="dash-table-row">
                <span style={{ fontFamily: "monospace", fontSize: 12 }}>{inv.invoice_number}</span>
                <span style={{ color: "#64748b", fontSize: 13 }}>{inv.description}</span>
                <span style={{ fontWeight: 600 }}>
                  {inv.currency} {inv.amount.toFixed(2)}
                </span>
                <span>
                  <span className="dash-status-badge" style={{ background: st.bg, color: st.color }}>
                    {inv.status}
                  </span>
                </span>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                  {new Date(inv.created_at).toLocaleDateString()}
                </span>
                <button className="dash-revoke-btn" title="Download invoice">
                  <Download size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
