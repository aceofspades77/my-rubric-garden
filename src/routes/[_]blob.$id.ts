import { createFileRoute } from "@tanstack/react-router";

import { FILES } from "@/lib/garden-files";
import { backend, subjectOf } from "@/lib/owner.server";

/**
 * Grader pictures and videos, at the address the page knows: /_blob/<id>. An <img> cannot send a sign-in along, so the
 * page's host keeps it in a cookie that is only sent here. The storage checks it, and its rules let the owner in and nobody else.
 */
export const Route = createFileRoute("/_blob/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const none = () =>
          new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
        const token = new RegExp(`(?:^|;\\s*)${FILES.cookie}=([^;]+)`).exec(
          request.headers.get("cookie") ?? "",
        )?.[1];
        const owner = subjectOf(token);
        if (!token || !owner || !FILES.id.test(params.id)) return none();
        const { url, key } = backend();
        const range = request.headers.get("range");
        const file = await fetch(
          `${url}/storage/v1/object/authenticated/${FILES.bucket}/${owner}/${params.id}`,
          {
            headers: { apikey: key, authorization: `Bearer ${token}`, ...(range ? { range } : {}) },
            signal: request.signal,
          },
        );
        if (!file.ok || !file.body) return none();
        const headers = new Headers({
          "cache-control": "private, max-age=31536000, immutable",
          "x-content-type-options": "nosniff",
          // a picture that is really a page (svg) may draw itself and do nothing else
          "content-security-policy":
            "default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src 'self'; sandbox",
        });
        for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
          const v = file.headers.get(h);
          if (v) headers.set(h, v);
        }
        return new Response(file.body, { status: file.status, headers });
      },
    },
  },
});
