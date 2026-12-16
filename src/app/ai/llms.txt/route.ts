import { offerAsLlmsTxt } from "../offer";

export function GET() {
  return new Response(offerAsLlmsTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex", // in review; remove at launch
    },
  });
}
