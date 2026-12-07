export default function ProgressBar({
  label,
  current,
  max,
  colorStart,
  colorEnd,
}) {
  const safeMax = max > 0 ? max : 100;
  const percent = Math.min(Math.max((current / safeMax) * 100, 0), 100);
  const fill = colorEnd || colorStart || "#10B981";

  return (
    <div style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "12px",
          marginBottom: "6px",
          color: "#8B95A5",
          fontWeight: "600",
          letterSpacing: "0.02em",
        }}
      >
        <span style={{ flex: 1, marginRight: "10px" }}>{label}</span>
        <span
          style={{
            color: "#F1F5F9",
            fontFamily: "var(--font-mono)",
            fontSize: "12px",
            fontWeight: "700",
          }}
        >
          {current} <span style={{ color: "#64748B" }}>/ {max}</span>
        </span>
      </div>
      <div
        style={{
          background: "#0D0F12",
          height: "8px",
          borderRadius: "4px",
          overflow: "hidden",
          border: "1px solid #222631",
        }}
      >
        <div
          style={{
            background: fill,
            height: "100%",
            width: `${percent}%`,
            borderRadius: "3px",
            transition: "width 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      </div>
    </div>
  );
}
