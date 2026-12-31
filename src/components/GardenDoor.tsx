import type { ReactNode } from "react";

const petals = [0, 60, 120, 180, 240, 300];

/** The panel around the sign-in pages. */
export function GardenDoor({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="garden-door">
      <div className="panel">
        <p className="name">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <defs>
              <linearGradient id="door" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#7bf3fc" />
                <stop offset=".45" stopColor="#98f5c8" />
                <stop offset="1" stopColor="#d2fb55" />
              </linearGradient>
            </defs>
            <g fill="url(#door)">
              {petals.map((a) => (
                <ellipse
                  key={a}
                  cx="20"
                  cy="10.5"
                  rx="6"
                  ry="8.5"
                  opacity=".88"
                  transform={`rotate(${a} 20 20)`}
                />
              ))}
            </g>
            <circle cx="20" cy="20" r="4.6" fill="#052226" />
          </svg>
          Rubric Garden
        </p>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
