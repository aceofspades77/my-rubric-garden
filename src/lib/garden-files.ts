/** Where the grader pictures and videos are kept. */
export const FILES = {
  bucket: "garden-files",
  /** The cookie that shows the storage who is asking, for /_blob/<id> only. */
  cookie: "garden-files",
  id: /^[A-Za-z0-9_-]{8,80}$/,
  types: [
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "image/svg+xml",
    "video/mp4",
    "video/webm",
  ],
  maxBytes: 20 * 1024 * 1024,
};
