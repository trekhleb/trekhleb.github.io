import React, { useRef, useState } from 'react';
import { FiLink } from '@react-icons/all-files/fi/FiLink';
import { useLocation } from '@gatsbyjs/reach-router';

import { Achievement } from '../../types/Achievement';
import { Country } from '../../types/Country';
import { countryNames } from '../../constants/countries';
import Card from '../shared/Card';
import CardMedia from '../shared/CardMedia';
import { useFluidCoversByPaths } from '../../hooks/useFluidCoversByPaths';
import { useIsLinkedTo } from '../../hooks/useIsLinkedTo';
import FluidImage from '../shared/FluidImage';
import CardMediaCarousel from '../shared/CardMediaCarousel';
import ImageLightbox from '../shared/ImageLightbox';
import CardContent from '../shared/CardContent';
import HyperLink from '../shared/HyperLink';
import { Link } from '../../types/Link';
import { Image } from '../../types/Image';
import DateRange from '../shared/DateRange';
import { usedByKindIcons, usedByKindNames } from '../shared/usedByKinds';
import { siteURL } from '../../data/siteMeta';
import { fullSizeImageURL, toImageList } from '../../utils/image';

type ProjectAchievementsProps = {
  achievement: Achievement | null | undefined,
  // The order of the list the card is in: when it changes, the card's pictures keep their place.
  listOrder?: string,
};

const ProjectAchievement = (props: ProjectAchievementsProps): React.ReactElement | null => {
  const { achievement, listOrder } = props;

  const location = useLocation();

  // Nearly every achievement is told by one screenshot; a few need a couple of them.
  const images: Image[] = toImageList(achievement?.image);
  const fluidImages = useFluidCoversByPaths({
    imagePaths: images.map((image: Image) => image.srcPath),
  });

  // Which screenshot is on show, so the title opens that one rather than always the first.
  const [activeIndex, setActiveIndex] = useState<number>(0);
  // The screenshot open in the viewer (null: closed), and the one the card should move to so it
  // shows the same screenshot when the viewer settles back into it.
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [syncIndex, setSyncIndex] = useState<number | undefined>(undefined);
  const mediaRef = useRef<HTMLDivElement>(null);

  // Linked to by its anchor (e.g. from the home page's "Used and cited by"), the card is outlined.
  const isLinkedTo = useIsLinkedTo(achievement?.id);

  if (!achievement) {
    return null;
  }

  const dateElement = achievement.date ? (
    <DateRange
      startDate={achievement.date}
      className="text-xs text-muted"
      withDay
    />
  ) : null;

  let date: React.ReactNode = dateElement ? <div className="mt-2">{dateElement}</div> : null;

  // A card that shows the work used or cited (see Achievement's `use`), the kind the home page's
  // "Used and cited by" numbers count, says so after its date, with the same icon as there:
  // "Nov 1, 2023 • Teaching • United States". On one line the row is as tall as the date alone
  // (24px), with the date where it sits on the other cards.
  const { use } = achievement;
  if (use) {
    const UseIcon = usedByKindIcons[use.kind];
    const countries = use.countries
      .map((country: Country) => countryNames[country] || country)
      .join(', ');
    // A "•" to the eye and a comma to a screen reader (left out of copied text). Each stays with
    // the part before it, so a wrapped row never starts with one.
    const separator = (
      <>
        <span aria-hidden="true">•</span>
        <span className="sr-only select-none">,</span>
      </>
    );
    date = (
      <div className="mt-2 flex min-h-[1.5rem] flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-muted">
        {dateElement ? (
          <span className="inline-flex items-center gap-2">
            {dateElement}
            {separator}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span className="inline-flex items-center gap-1 font-medium text-fg/80">
            <UseIcon size={12} aria-hidden="true" />
            {usedByKindNames[use.kind]}
            {use.until ? (
              // A use that has ended: "Product until Aug 2023".
              <span className="font-normal text-muted">
                until <DateRange startDate={use.until} />
              </span>
            ) : null}
          </span>
          {countries ? separator : null}
        </span>
        {countries ? <span>{countries}</span> : null}
      </div>
    );
  }

  const origin = location?.origin || siteURL;

  const imageLinkAt = (index: number): Link | undefined => {
    const url = fullSizeImageURL(fluidImages[index], origin);
    return url ? { url, caption: 'Open the screenshot' } : undefined;
  };

  const imageLink = imageLinkAt(activeIndex) || imageLinkAt(0);

  // A plain click opens the viewer; a click that asks for something else (a new tab or window, a
  // download) keeps its usual meaning, since the pictures stay ordinary links to the files.
  const openViewer = (index: number, event: React.MouseEvent<HTMLAnchorElement>): void => {
    if (
      event.defaultPrevented
      || event.button !== 0
      || event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.altKey
      || !fluidImages.length
    ) {
      return;
    }
    event.preventDefault();
    setSyncIndex(index);
    setViewerIndex(index);
  };

  // More than one screenshot turns the picture area into something you can flip through. Nothing
  // below it moves: the dots and chevrons ride on the picture, so the card keeps its usual shape.
  const media = fluidImages.length > 1 ? (
    <CardMediaCarousel
      images={images}
      fluidImages={fluidImages}
      slideLink={imageLinkAt}
      onSlideClick={openViewer}
      onActiveIndexChange={setActiveIndex}
      syncIndex={syncIndex}
      listOrder={listOrder}
      label={achievement.title}
    />
  ) : (
    <CardMedia
      link={imageLink}
      onClick={(event: React.MouseEvent<HTMLAnchorElement>): void => openViewer(0, event)}
      className="[&_a]:cursor-zoom-in"
    >
      <FluidImage image={images[0]} fluidImage={fluidImages[0]} className="h-full w-full" />
    </CardMedia>
  );

  const titleClasses = 'text-[15px] font-semibold leading-snug text-fg';

  const title = imageLink ? (
    <HyperLink
      link={imageLink}
      className={titleClasses}
      hoverClassName="hover:text-accent"
      onClick={(event: React.MouseEvent<HTMLAnchorElement>): void => openViewer(activeIndex, event)}
    >
      {achievement.title}
    </HyperLink>
  ) : (
    <span className={titleClasses}>{achievement.title}</span>
  );

  const detailsLink = achievement.link ? (
    <div className="mt-3">
      <HyperLink
        link={achievement.link}
        className="gap-1.5 text-sm text-muted"
        hoverClassName="hover:text-fg"
        startEnhancer={(<FiLink size={14} aria-hidden="true" />)}
      >
        <span className="link-underline">{achievement.link?.caption || 'Details'}</span>
      </HyperLink>
    </div>
  ) : null;

  const viewer = viewerIndex !== null ? (
    <ImageLightbox
      images={images}
      fluidImages={fluidImages}
      startIndex={viewerIndex}
      title={achievement.title}
      fullSizeURL={(index: number): string | undefined => imageLinkAt(index)?.url || undefined}
      originRef={mediaRef}
      onIndexChange={setSyncIndex}
      onClose={(): void => setViewerIndex(null)}
    />
  ) : null;

  return (
    <Card
      key={achievement.title}
      id={achievement.id}
      tabIndex={isLinkedTo ? -1 : undefined}
      className={isLinkedTo ? 'outline outline-2 outline-offset-4 outline-accent/50' : ''}
    >
      {/* The picture's frame, for the viewer to grow out of and settle back into. */}
      <div ref={mediaRef} className="shrink-0">
        {media}
      </div>
      <CardContent>
        {title}
        {date}
        {detailsLink}
      </CardContent>
      {viewer}
    </Card>
  );
};

export default ProjectAchievement;
