import Topbar from "@/components/layout/Topbar";
import Container from "@/components/ui/Container";
import ProformaBDashboard from "@/components/proforma-b/ProformaBDashboard";

// B प्रोफ़ार्मा dashboard: filing coverage for the home-district surrendered register only.
// Data comes from GET /stats/proforma-b (admin+, scope-bounded server-side).
export default function ProformaBPage() {
  return (
    <>
      <Topbar title="B प्रोफ़ार्मा" subtitle="आत्मसमर्पित माओवादी ( जिला बीजापुर ) — दो-मासिक B प्रोफ़ार्मा की स्थिति" showSearch={false} />

      <div style={{ paddingBlock: "var(--space-8)" }}>
        <Container>
          <ProformaBDashboard />
        </Container>
      </div>
    </>
  );
}
