import { useEffect, useRef, useState } from "react";
import experisLogo from "../assets/experis-logo.webp";
import kartverketLogo from "../assets/kartverket-logo.webp";
import telenorLogo from "../assets/telenor-logo.webp";
import { startPixelField, startPixelLogo } from "../functions/tomarchyPixels";

const API_URL = "https://tomarchy.kode24.no/api/public/toplist";
const SITE_URL = "https://tomarchy.kode24.no";
const ROWS = 10;

// sponsors of the calendar, linked to their partner pages
const SPONSORS = [
  {
    name: "Statens kartverk",
    logo: kartverketLogo,
    url: "https://partner.kode24.no/statenskartverk",
  },
  {
    name: "Experis",
    logo: experisLogo,
    url: "https://partner.kode24.no/experis",
  },
  { name: "Telenor", logo: telenorLogo, url: "https://partner.kode24.no/telenor" },
];

interface ToplistEntry {
  rank: number;
  name: string;
  score: number;
}
interface Toplist {
  updatedAt: string;
  users: ToplistEntry[];
  teams: ToplistEntry[];
}

type Tab = "teams" | "users";

/**
 * Top scores from the Christmas calendar (tomarchy.kode24.no): the ten best
 * teams, with a toggle for the ten best users. Styled like the login page of
 * tomarchy, with the same pixel animation.
 */
export default function JulekalenderToplist({
  onSettled,
}: {
  // called when the box has its final height, so content below can measure
  onSettled?: () => void;
}) {
  const [toplist, setToplist] = useState<Toplist | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("teams");
  const fieldRef = useRef<HTMLCanvasElement | null>(null);
  const logoRef = useRef<HTMLCanvasElement | null>(null);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  useEffect(() => {
    const controller = new AbortController();
    fetch(API_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Toplist: ${response.status}`);
        return response.json() as Promise<Toplist>;
      })
      .then(setToplist)
      .catch((error) => {
        if (error.name !== "AbortError") setFailed(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (failed) return;
    const stopField = fieldRef.current ? startPixelField(fieldRef.current) : undefined;
    const stopLogo = logoRef.current ? startPixelLogo(logoRef.current) : undefined;
    return () => {
      stopField?.();
      stopLogo?.();
    };
  }, [failed]);

  // the box is the same height before and after loading, but content below
  // must measure again if it disappears
  useEffect(() => {
    if (toplist || failed) onSettledRef.current?.();
  }, [toplist, failed]);

  if (failed) return null;

  const entries = toplist?.[tab].slice(0, ROWS) ?? [];
  const slots = Array.from({ length: ROWS }, (_, index) => entries[index]);

  return (
    <div className="row tomarchy-row">
      <article className="tomarchy-toplist">
        <div className="tomarchy-hero">
          <canvas ref={fieldRef} className="tomarchy-field" aria-hidden="true" />
          <div className="tomarchy-logo">
            <canvas ref={logoRef} role="img" aria-label="Tomarchy" />
          </div>
          <p className="tomarchy-tagline">kode24s julekalender</p>
        </div>
        <div className="tomarchy-body">
          <div className="tomarchy-toggle" role="tablist" aria-label="Velg toppliste">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "teams"}
              className={tab === "teams" ? "on" : ""}
              onClick={() => setTab("teams")}
            >
              Lag
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "users"}
              className={tab === "users" ? "on" : ""}
              onClick={() => setTab("users")}
            >
              Brukere
            </button>
          </div>
          <ol className="tomarchy-list">
            {slots.map((entry, index) => (
              <li
                key={entry ? `${tab}-${entry.name}-${index}` : `empty-${index}`}
                className={entry ? "" : "empty"}
              >
                <span className="tomarchy-rank">{entry?.rank ?? ""}</span>
                <span className="tomarchy-name">{entry?.name ?? ""}</span>
                <span className="tomarchy-score">
                  {entry ? entry.score.toLocaleString("nb-NO") : ""}
                </span>
              </li>
            ))}
          </ol>
          <div className="tomarchy-sponsors">
            <span className="tomarchy-sponsors-label">Julekalenderen støttes av</span>
            <div className="tomarchy-sponsors-logos">
              {SPONSORS.map((sponsor) => (
                <a
                  key={sponsor.name}
                  href={sponsor.url}
                  target="_blank"
                  rel="noopener"
                  title={sponsor.name}
                >
                  <img src={sponsor.logo} alt={sponsor.name} loading="lazy" />
                </a>
              ))}
            </div>
          </div>
          <a className="tomarchy-cta" href={SITE_URL} target="_blank" rel="noopener">
            Bli med i julekalenderen
          </a>
        </div>
      </article>
    </div>
  );
}
