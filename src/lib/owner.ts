import { timingSafeEqual, createHash } from "node:crypto";
const hash = (value: string) => createHash("sha256").update(value).digest();
export function owner(req: Request) {
  const secret = process.env.TRAINING_SECRET;
  const origin = req.headers.get("origin");
  const local =
    process.env.NODE_ENV === "development" &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");
  if (
    !origin ||
    !URL.canParse(origin) ||
    req.headers.get("host") !== new URL(origin).host ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    !(secret
      ? secret.length >= 32 &&
        timingSafeEqual(
          hash(secret),
          hash(req.headers.get("x-training-key") || ""),
        )
      : local)
  )
    return false;
  return true;
}
