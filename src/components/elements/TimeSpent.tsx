import React from 'react';
import { DurationText } from '../../utils/experience';

type TimeSpentProps = {
  time: DurationText,
};

// The time spent in a job: short on screen ("7 yrs 7 mos"), in words for screen readers.
const TimeSpent = (props: TimeSpentProps): React.ReactElement => {
  const { time } = props;
  return (
    <span data-time-spent={time.long} className="whitespace-nowrap">
      <span aria-hidden="true">{time.short}</span>
      <span className="sr-only">{` ${time.long}`}</span>
    </span>
  );
};

export default TimeSpent;
