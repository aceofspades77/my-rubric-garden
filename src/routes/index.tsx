import { createFileRoute, redirect } from "@tanstack/react-router";

// The app is private: the home address goes straight to the garden, which asks for sign-in.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rubric Garden" },
      { name: "description", content: "A private workspace for turning a task prompt into a scored rubric." },
      { property: "og:title", content: "Rubric Garden" },
      { property: "og:description", content: "A private workspace for turning a task prompt into a scored rubric." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/garden" });
  },
});
