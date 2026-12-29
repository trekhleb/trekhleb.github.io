import { routes } from '../constants/routes';
import { Link } from '../types/Link';
import { Highlight, Profile } from '../types/Profile';
import { Publication, PublicationTag, Publisher } from '../types/Publication';
import { checkAnchorIDs } from './anchor';

// The publications page, opened at one publication: its row is outlined there.
export function getPublicationAnchorLink(publicationID: string): Link {
  return { url: `${routes.publications.path}/#${publicationID}` };
}

// What the publications page's filters are set to.
export type PublicationFilterValues = {
  tag: PublicationTag | 'All',
  publisher: Publisher | 'All',
};

/*
  The filters in the page's address: /publications/?type=ResearchCitation&publisher=IEEE.
  Each goes by its key in the enum, the way ?sort=starsDesc does on the projects page, not by its
  words on the page, which have spaces and accents and may change. "All" is no param at all; and a
  key the enum does not have reads as "All".
*/
const TYPE_PARAM_NAME = 'type';
const PUBLISHER_PARAM_NAME = 'publisher';

const findValue = <T extends string>(values: Record<string, T>, key: string | null): T | 'All' => (
  key !== null && Object.keys(values).includes(key) ? values[key] : 'All'
);

const findKey = (values: Record<string, string>, value: string): string | null => (
  Object.keys(values).find((key: string) => values[key] === value) || null
);

export function getPublicationFilterValues(searchParams: URLSearchParams): PublicationFilterValues {
  return {
    tag: findValue(PublicationTag, searchParams.get(TYPE_PARAM_NAME)),
    publisher: findValue(Publisher, searchParams.get(PUBLISHER_PARAM_NAME)),
  };
}

// The ?params to set (or, as null, to delete) for the filters given; the others stay as they are.
export function getPublicationFilterParams(
  filters: Partial<PublicationFilterValues>,
): Record<string, string | null> {
  const { tag, publisher } = filters;
  return {
    ...(tag && { [TYPE_PARAM_NAME]: findKey(PublicationTag, tag) }),
    ...(publisher && { [PUBLISHER_PARAM_NAME]: findKey(Publisher, publisher) }),
  };
}

// A publication something on the site links to, and what links to it (for the error message).
export type PublicationReference = {
  id: string,
  from: string,
};

// What is wrong with the publications' anchors (/publications/#<id>): an id that is missing or not
// a lowercase slug starting with a letter, that two publications share, or that the page already
// uses; and any reference to a publication that is not there. Empty when all is well. The build
// runs it, so a broken anchor never ships.
export function findPublicationAnchorProblems(
  publications: Publication[],
  references: PublicationReference[] = [],
): string[] {
  const { problems, ids } = checkAnchorIDs(publications.map((publication: Publication) => ({
    id: publication.id,
    where: `publications/#${publication.id} ("${(publication.title || '').slice(0, 40)}…")`,
  })));

  references.forEach((reference: PublicationReference) => {
    if (!ids.has(reference.id)) {
      problems.push(
        `${reference.from} links to publications/#${reference.id}, which is not a publication`,
      );
    }
  });

  return problems;
}

// The publications that the home page's highlight logos link to, for findPublicationAnchorProblems:
// the build and the content tests (tests/content) check that each is there.
export function getHighlightLogoReferences(profile: Profile): PublicationReference[] {
  const references: PublicationReference[] = [];
  (profile.highlights || []).forEach((highlight: Highlight) => {
    (highlight.logos || []).forEach((logo) => references.push({
      id: logo.publication,
      from: `src/data/profile.ts: a "${highlight.heading || highlight.label}" logo`,
    }));
  });
  return references;
}
