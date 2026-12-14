"use client";

import { Check, Zap } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const PLANS = [
  {
    name: "Free",
    price: { monthly: 0, yearly: 0 },
    color: "#64748b",
    features: [
      "38 PDF tools, unlimited use",
      "In-browser processing (no uploads)",
      "5 server-side conversions/day",
      "10 MB max file size (server tools)",
      "Task history (7 days)",
    ],
  },
  {
    name: "Pro",
    price: { monthly: 9, yearly: 7 },
    color: "#4f46e5",
    popular: true,
    features: [
      "Everything in Free",
      "Unlimited server-side conversions",
      "100 MB max file size",
      "Task history (90 days)",
      "Priority processing",
      "E-signature (10 requests/month)",
    ],
  },
  {
    name: "Business",
    price: { monthly: 29, yearly: 23 },
    color: "#f59e0b",
    features: [
      "Everything in Pro",
      "500 MB max file size",
      "Unlimited e-signatures",
      "Team management",
      "Custom processing region",
      "API access",
      "Priority support",
    ],
  },
];

export default function PlansPage() {
  const { user } = useAuth();
  const currentPlan = user?.plan_tier ?? "free";

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Plans &amp; Pricing</h1>
        <p>Choose the plan that fits your workflow. All plans include all 38 PDF tools.</p>
      </div>

      <div className="dash-plans-grid">
        {PLANS.map(plan => {
          const isCurrent = plan.name.toLowerCase() === currentPlan;
          return (
            <div key={plan.name} className={`dash-plan-card ${plan.popular ? "popular" : ""} ${isCurrent ? "current" : ""}`}>
              {plan.popular && <div className="dash-plan-badge">Most popular</div>}
              {isCurrent && <div className="dash-plan-badge" style={{ background: "#10b981" }}>Current plan</div>}

              <div className="dash-plan-name" style={{ color: plan.color }}>{plan.name}</div>
              <div className="dash-plan-price">
                <span className="dash-plan-amount">${plan.price.monthly}</span>
                <span className="dash-plan-period">/month</span>
              </div>
              {plan.price.yearly > 0 && (
                <p className="dash-plan-yearly">${plan.price.yearly}/mo billed annually</p>
              )}

              <ul className="dash-plan-features">
                {plan.features.map(f => (
                  <li key={f}>
                    <Check size={14} color={plan.color} style={{ flexShrink: 0, marginTop: 1 }} />
                    {f}
                  </li>
                ))}
              </ul>

              <button
                className={`dash-plan-btn ${isCurrent ? "current" : ""}`}
                style={!isCurrent ? { background: plan.color } : undefined}
                disabled={isCurrent}
              >
                {isCurrent ? "Current plan" : plan.name === "Free" ? "Downgrade" : `Upgrade to ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      <div className="dash-panel" style={{ marginTop: 24, textAlign: "center" }}>
        <Zap size={20} color="#f59e0b" style={{ margin: "0 auto 8px" }} />
        <p style={{ fontSize: 14, color: "#334155", fontWeight: 500 }}>All tools are free and unlimited for in-browser processing.</p>
        <p style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>Server-side tools (PDF to Word, OCR, etc.) have plan-based limits.</p>
      </div>
    </div>
  );
}
