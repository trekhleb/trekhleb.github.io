import { routes } from '../constants/routes';
import { Link } from '../types/Link';
import { Highlight, Profile } from '../types/Profile';
import { Publication } from '../types/Publication';
import { checkAnchorIDs } from './anchor';

// The publications page, opened at one publication: its row is outlined there.
export function getPublicationAnchorLink(publicationID: string): Link {
  return { url: `${routes.publications.path}/#${publicationID}` };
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
