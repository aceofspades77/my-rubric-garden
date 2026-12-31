import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createPreviewHost, previewDocument } from "@/lib/garden-preview";

// The public entry uses an isolated, temporary host. /garden still requires sign-in.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rubric Garden" },
      { name: "description", content: "Preview Rubric Garden without signing in. Turn task prompts into scored rubrics." },
      { property: "og:title", content: "Rubric Garden" },
      { property: "og:description", content: "Preview Rubric Garden without signing in. Turn task prompts into scored rubrics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Preview,
});

function Preview() {
  const [html, setHtml] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const host = createPreviewHost();
    const controller = new AbortController();
    window.__garden = host;
    fetch("/rg/index.html", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Preview did not open");
      const text = await response.text();
      if (!controller.signal.aborted) setHtml(previewDocument(text));
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (window.__garden === host) delete window.__garden;
    };
  }, []);
  return (
    <div className="garden-preview">
      <header className="garden-preview-bar">
        <div><strong>Rubric Garden preview</strong><p>Try the workspace without signing in. Changes last only until you reload. AI, uploads, and connected accounts require sign-in.</p></div>
        <Link to="/garden">Open your private workspace</Link>
      </header>
      {html ? <iframe className="garden-frame" title="Rubric Garden preview" srcDoc={html} allow="clipboard-read; clipboard-write; fullscreen" /> : <p className="garden-note">{failed ? "The preview did not open. Reload to try again." : "Opening preview…"}</p>}
    </div>
  );
}
