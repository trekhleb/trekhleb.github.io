import React from 'react';
import { FiMapPin } from '@react-icons/all-files/fi/FiMapPin';
import type { Location as LocationType } from '../../types/Location';

type LocationProps = {
  location: LocationType,
  // In a line of small text (the experience page's): a smaller pin, closer to the name.
  small?: boolean,
};

// A place, with a pin before its name.
const Location = (props: LocationProps): React.ReactElement => {
  const { location, small = false } = props;
  return (
    <span data-place="" className={`inline-flex items-center ${small ? 'gap-1' : 'gap-1.5'}`}>
      <FiMapPin className={`${small ? 'h-3.5 w-3.5' : 'h-4 w-4'} shrink-0`} aria-hidden="true" />
      <span>{location.name}</span>
    </span>
  );
};

export default Location;
