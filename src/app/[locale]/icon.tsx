import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Dataspace GovernanceOps AI";
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return (
    <ImageResponse
      width={64}
      height={64}
    >
      {/* White logo for favicon (works on both light/dark browser chrome) */}
      <img
        src="/dss-logo-white.png"
        width={56}
        height={56}
        style={{
          position: "absolute",
          top: 4,
          left: 4,
          objectFit: "contain" as const,
        }}
      />
    </ImageResponse>
  );
}
