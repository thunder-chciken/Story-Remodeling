import { ImageResponse } from "next/og";

/** Home-screen icon. Replace with the real logo once provided. */
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  const px = Math.min(1024, Math.max(64, parseInt(size, 10) || 512));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1c1c1e",
          color: "white",
          fontSize: px * 0.52,
          fontWeight: 700,
          letterSpacing: -px * 0.02,
        }}
      >
        S
      </div>
    ),
    { width: px, height: px },
  );
}
