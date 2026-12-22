import { FiBookOpen } from '@react-icons/all-files/fi/FiBookOpen';
import { FiCode } from '@react-icons/all-files/fi/FiCode';
import { FiFileText } from '@react-icons/all-files/fi/FiFileText';
import { FiGlobe } from '@react-icons/all-files/fi/FiGlobe';

import { UsedByKind } from '../../types/UsedBy';

// A kind of use (see UsedByKind) as a small icon, the same on the home page's "Used and cited by"
// names and on the achievement cards (a page for research, a book for teaching, a globe for a
// public body, code for a product), and as the word the cards show beside it.
export const usedByKindIcons: Record<UsedByKind, typeof FiCode> = {
  research: FiFileText,
  teaching: FiBookOpen,
  public: FiGlobe,
  software: FiCode,
};

export const usedByKindNames: Record<UsedByKind, string> = {
  research: 'Research',
  teaching: 'Teaching',
  public: 'Public body',
  software: 'Product',
};
