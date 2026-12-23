import ToolNav from "@/components/ToolNav";
import Footer from "@/components/Footer";
import CloudPickerFab from "@/components/CloudPickerFab";
import ClipboardPaste from "@/components/ClipboardPaste";
import ClientUsageTracker from "@/components/ClientUsageTracker";
import AuthedDownloadLinks from "@/components/AuthedDownloadLinks";

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lum-page" style={{ minHeight: "100vh" }}>
      <ToolNav />
      {children}
      <Footer />
      <CloudPickerFab />
      <ClipboardPaste />
      <ClientUsageTracker />
      <AuthedDownloadLinks />
    </div>
  );
}
