import { useEffect, useRef } from "react";
import { GrCalendar } from "react-icons/gr";
import bind3DHover from "../functions/flip3d";
import getIdsFromLocalstorage from "../functions/getIdsFromLocalstorage";
import { getImageCacheUrl } from "../functions/getImageCacheUrl";
import type { Listing } from "../types";
import TimePostedAgo from "./TimePostedAgo";

/**
 * Full width job ad for premium plus. Looks like the content ads, but shows
 * the company logo and deadline like a job listing. Shows the header image
 * on top if the job has one, otherwise the ad is drawn without an image.
 */
export default function JobContentTile({ Jobs }: { Jobs: Listing[] }) {
  const singleRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (singleRef.current) bind3DHover(singleRef.current);
  }, []);

  const Job = getIdsFromLocalstorage(Jobs, "job-content-tile", "id");
  if (!Job) return null;

  const url = "https://www.kodejobb.no" + Job.published_url;
  // big headline is the short title from the customer, the actual title goes below
  const headline = Job.applicationTitle || Job.title;
  const subtitle = Job.title !== headline ? Job.title : "";

  return (
    <div className="row desktop-row commercial single-row">
      <div ref={singleRef} className="single job-content-single">
        <article
          className="preview columns large-12 small-12 medium-12 compact commercial-content job-content-tile"
          itemScope
          itemType="https://schema.org/ListItem"
          itemProp="itemListElement"
          data-label=""
        >
          <div className="article-content-wrapper">
            {Job.headerImage && (
              <a
                itemProp="url"
                href={url}
                title={Job.title}
                aria-label={Job.title}
              >
                <figure className="photo">
                  <div className="listing-badges">
                    <div className="listing-badge pink">Anbefalt</div>
                  </div>
                  <img
                    className="photo"
                    itemProp="image"
                    loading="lazy"
                    alt={`image: ${Job.title}`}
                    src={getImageCacheUrl(Job.headerImage)}
                  />
                </figure>
              </a>
            )}
            <div className="article-preview-text">
              <a
                itemProp="url"
                href={url}
                title={Job.title}
                aria-label={Job.title}
              >
                {!Job.headerImage && (
                  <div className="listing-badge pink job-content-badge">
                    Anbefalt
                  </div>
                )}
                <p className="company-name">Stilling</p>
                <h1 className="headline">
                  <span className="headline-title-wrapper">{headline}</span>
                </h1>
                {subtitle && <p className="job-content-subtitle">{subtitle}</p>}
              </a>
              <div className="article-social">
                <div className="byline-row">
                  <div className="byline-profile-image">
                    <img
                      src={getImageCacheUrl(Job.company.imageUrl)}
                      loading="lazy"
                      alt={`byline name ${Job.company.name}`}
                    />
                  </div>
                  <div className="byline-info">
                    <div className="byline-name">{Job.company.name}</div>
                  </div>
                </div>
                <div className="listing-hide-from">
                  {Job.hideFrom && (
                    <span className="listing-deadline">
                      <GrCalendar /> Frist:{" "}
                      <TimePostedAgo dateString={Job.hideFrom} />
                    </span>
                  )}
                  <a className="listing-apply-button" href={url}>
                    Søk her
                  </a>
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
