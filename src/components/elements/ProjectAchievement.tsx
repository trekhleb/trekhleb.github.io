import React, { useEffect, useRef, useState } from 'react';
import { FiLink } from '@react-icons/all-files/fi/FiLink';
import { useLocation } from '@gatsbyjs/reach-router';

import { Achievement } from '../../types/Achievement';
import Card from '../shared/Card';
import CardMedia from '../shared/CardMedia';
import { useFluidCoversByPaths } from '../../hooks/useFluidCoversByPaths';
import FluidImage from '../shared/FluidImage';
import CardMediaCarousel from '../shared/CardMediaCarousel';
import ImageLightbox from '../shared/ImageLightbox';
import CardContent from '../shared/CardContent';
import HyperLink from '../shared/HyperLink';
import { Link } from '../../types/Link';
import { Image } from '../../types/Image';
import DateRange from '../shared/DateRange';
import { siteURL } from '../../constants/siteMeta';
import { fullSizeImageURL, toImageList } from '../../utils/image';

type ProjectAchievementsProps = {
  achievement: Achievement | null | undefined,
};

const ProjectAchievement = (props: ProjectAchievementsProps): React.ReactElement | null => {
  const { achievement } = props;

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

  // Linked to by its anchor (e.g. from the home page's "Used and cited by"), the card shows a soft
  // accent outline so the eye finds it among its neighbours. Read from the router rather than CSS
  // :target, which the browser does not update when Gatsby navigates without a page load; and set
  // after mount, since the built page knows no hash and React keeps the built page's attributes
  // when it takes the page over, so a value read in the first render would never show.
  const achievementID = achievement?.id;
  const hash = location?.hash;
  const [isLinkedTo, setIsLinkedTo] = useState<boolean>(false);
  useEffect(() => {
    setIsLinkedTo(!!achievementID && hash === `#${achievementID}`);
  }, [hash, achievementID]);

  if (!achievement) {
    return null;
  }

  const date = achievement?.date ? (
    <div className="mt-2">
      <DateRange
        startDate={achievement.date}
        className="text-xs text-muted"
        withDay
      />
    </div>
  ) : null;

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
