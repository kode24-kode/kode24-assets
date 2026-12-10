import { useEffect, useRef, useState } from "react";
import { startYellowPixelHover } from "../functions/yellowPixelHover";
import cfpImage from "../assets/kode24-dagen-cfp.jpg";

const CFP_URL = "https://www.kode24-dagen.no/cfp";
// last day to send in a talk, end of the day in Norwegian time
const DEADLINE = new Date("2027-02-01T23:59:59+01:00");
const DAY = 24 * 60 * 60 * 1000;

const formats = [
  { icon: "🎙", name: "Hovedtale", length: "30 min + 15 min Q&A" },
  { icon: "⚡", name: "Lyntale", length: "maks 10 min" },
  { icon: "🍿", name: "Underholdning", length: "rundt 30 min" },
];

const daysLeftText = (days: number) => {
  if (days <= 0) return "Siste dag!";
  if (days === 1) return "1 dag igjen";
  return `${days} dager igjen`;
};

/**
 * Call for papers for kode24-dagen. Styled like kode24-dagen.no: dark blue,
 * a grayscale photo and yellow pixels that light up around the cursor.
 * Disappears when the deadline has passed.
 */
export default function KodeDagenCfp() {
  const heroRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [now] = useState(() => Date.now());
  const expired = now > DEADLINE.getTime();

  useEffect(() => {
    const hero = heroRef.current;
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (expired || !hero || !canvas || !image) return;

    let stop: (() => void) | undefined;
    const start = () => {
      stop?.();
      stop = startYellowPixelHover(canvas, hero, image);
    };
    // the brightness comes from the picture, so wait until it has loaded
    if (image.complete) start();
    else image.addEventListener("load", start, { once: true });
    return () => {
      image.removeEventListener("load", start);
      stop?.();
    };
  }, [expired]);

  if (expired) return null;

  const daysLeft = Math.ceil((DEADLINE.getTime() - now) / DAY);

  return (
    <div className="row dagen-row">
      <article className="dagen-cfp">
        <div className="dagen-hero" ref={heroRef}>
          <img ref={imageRef} src={cfpImage} alt="" className="dagen-photo" />
          <canvas ref={canvasRef} className="dagen-pixels" aria-hidden="true" />
          <div className="dagen-title">
            <span className="dagen-kicker">Call for papers</span>
            <h2>
              KODE24-DAGEN <span className="dagen-version">6.0</span>
            </h2>
            <p className="dagen-when">8. april 2027, Rebel, Oslo</p>
          </div>
        </div>
        <div className="dagen-body">
          <p className="dagen-lead">
            Har du noe spennende du vil fortelle om på kode24-dagen? Send oss et foredragsforslag!
          </p>
          <ul className="dagen-formats">
            {formats.map((format) => (
              <li key={format.name}>
                <span className="dagen-format-icon" aria-hidden="true">
                  {format.icon}
                </span>
                <span className="dagen-format-name">{format.name}</span>
                <span className="dagen-format-length">{format.length}</span>
              </li>
            ))}
          </ul>
          <p className="dagen-deadline">
            Frist 1. februar · <strong>{daysLeftText(daysLeft)}</strong>
          </p>
          <a className="dagen-cta" href={CFP_URL} target="_blank" rel="noopener">
            Send inn foredrag (CFP)
          </a>
        </div>
      </article>
    </div>
  );
}
