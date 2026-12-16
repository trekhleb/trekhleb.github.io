import React from 'react';
import { FiCalendar } from '@react-icons/all-files/fi/FiCalendar';

import { DateString } from '../../types/Date';

export type DateRangeProps = {
  startDate?: DateString | null,
  endDate?: DateString | null,
  className?: string,
  withDay?: boolean,
  withIcon?: boolean,
};

const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// A DateString keeps the precision it was written with: 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'. It is
// read from its parts rather than through Date, which takes it as midnight UTC: printed in local
// time that is the day before west of UTC (and a different text from the built page), and a date
// given as a month or a year would gain a day it never had.
const dateToString = (date: DateString, withDay = false): string => {
  const [year, month, day] = date.split('-').map(Number);
  if (!month) {
    return `${year}`;
  }
  const monthName = months[month - 1];
  return withDay && day ? `${monthName} ${day}, ${year}` : `${monthName} ${year}`;
};

const DateRange = (props: DateRangeProps): React.ReactElement | null => {
  const {
    startDate,
    endDate,
    className = '',
    withDay = false,
    withIcon = false,
  } = props;

  if (!startDate && !endDate) {
    return null;
  }

  const startDateString = startDate ? dateToString(startDate, withDay) : null;

  const dateSeparator = startDate && endDate ? ' → ' : null;

  const endDateString = endDate ? dateToString(endDate, withDay) : null;

  const dateTime = startDate || endDate || undefined;

  return (
    <time dateTime={dateTime} className={`inline-flex items-center gap-1 whitespace-nowrap tabular-nums ${className}`}>
      {withIcon && <FiCalendar size={14} aria-hidden="true" />}
      <span>
        {startDateString}
        {dateSeparator}
        {endDateString}
      </span>
    </time>
  );
};

export default DateRange;
