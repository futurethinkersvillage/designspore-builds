import { OFFER } from "../offer";

export function GET() {
  return new Response(JSON.stringify(OFFER, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Robots-Tag": "noindex", // in review; remove at launch
    },
  });
}
