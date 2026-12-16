import { routes } from '../constants/routes';
import { Link } from '../types/Link';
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
