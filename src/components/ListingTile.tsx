import { useEffect, useRef } from "react";
import { GrCalendar } from "react-icons/gr";
import bind3DHover from "../functions/flip3d";
import { getImageCacheUrl } from "../functions/getImageCacheUrl";
import type { Listing } from "../types";
import TimePostedAgo from "./TimePostedAgo";
const PROMO_LISTING_ID = "da5bd76e-e847-4e71-b562-381905fb2006";

export default function ListingTile({ Listing }: { Listing: Listing }) {
  const articleRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    // subtle tilt, only with a mouse on desktop
    if (
      articleRef.current &&
      window.matchMedia("(hover: hover) and (min-width: 1024px)").matches
    ) {
      bind3DHover(articleRef.current, 4);
    }
  }, []);
  const isFresh =
    new Date(Listing.published).getTime() > new Date().getTime() - 604800000;
  // "Lys ut stilling på kodejobb.no" is always on display and has no real deadline
  const isPromoListing = Listing.id === PROMO_LISTING_ID;
  return (
    <article
      ref={articleRef}
      id={`article_${Listing.id}`}
      // preview columns large-12 small-12 medium-12 compact
      className={`listing commercial-content ${
        Listing.premiumPlus ? "premium" : ""
      }`}
      itemScope
      itemType="https://schema.org/ListItem"
      itemProp="itemListElement"
      data-id={Listing.id}
      data-label=""
    >
      <div className="article-content-wrapper">
        <a
          itemProp="url"
          href={"https://www.kodejobb.no" + Listing.published_url}
        >
          <figure
            className=""
            style={{
              backgroundColor: Listing.company?.logoBackgroundLight || "white",
            }}
          >
            <div className="listing-badges">
              {Listing.premiumPlus && (
                <div className="listing-badge pink">Anbefalt</div>
              )}
              {isFresh && <div className="listing-badge">Ny</div>}
            </div>
            <img
              className="logo"
              itemProp="image"
              loading="lazy"
              alt={`image: ${Listing.title}`}
              src={getImageCacheUrl(
                Listing.company?.logoWithoutSize
                  ? Listing.company?.logoWithoutSize + "?w=300&fit=max"
                  : Listing.company?.imageUrl.replace("w=100", "w=300")
              )}
            />
          </figure>
        </a>
        <div className="article-preview-text">
          <a
            itemProp="url"
            href={"https://www.kodejobb.no" + Listing.published_url}
          >
            <div>
              <h1 className="headline">
                <span className="headline-title-wrapper">
                  {Listing.applicationTitle}
                </span>
              </h1>
              <p className="company-name">{Listing.company.name}</p>
              {/* <p>{Listing.title}</p> */}
            </div>
          </a>
          {!isPromoListing && (
            <div className="listing-hide-from">
              {Listing.hideFrom && (
                <span className="listing-deadline">
                  <GrCalendar /> Frist:{" "}
                  <TimePostedAgo dateString={Listing.hideFrom} />
                </span>
              )}
              <a
                className="listing-apply-button"
                href={"https://www.kodejobb.no" + Listing.published_url}
              >
                Søk her
              </a>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
