import React from 'react';
import DateRange from '../shared/DateRange';
import MetaLine from '../shared/MetaLine';
import OrgLogo from '../shared/OrgLogo';
import RichText from '../shared/RichText';
import { DateString } from '../../types/Date';
import { Logo } from '../../types/Experience';
import { fillText } from '../../utils/experience';

/*
  The parts the experience page is built from, so that its sections line up with each other however
  much text they hold: who, when and where in the first third of the column, what in the other two
  (the grid of the home page's three numbers). Every line of an entry is 24px high and 4px from the
  next, on both sides, so the lines of the two stand on one baseline.
*/

// Lines of text of about 95 characters at most: in longer ones the eye loses the next line.
export const measureClasses = 'max-w-[45rem]';

export const labelClasses = 'text-[15px] font-semibold leading-6 text-fg';
export const textClasses = 'text-[15px] leading-6 text-fg/80';

// A year alone of a date ("2025-07" → "2025").
const yearOf = (date?: DateString): DateString | undefined => date?.slice(0, 4);

type EntryHeadProps = {
  // The name of what the head is about, in its own element (a heading, for a team).
  children: React.ReactNode,
  // Its years, where they say more than the dates of the whole entry.
  years?: { startDate?: DateString, endDate?: DateString },
  // More about it: the place, say. Empty ones are left out.
  facts?: (string | undefined)[],
};

/*
  The head of a part of an entry (a title held, a team): its name, its years, then more facts. On
  a phone the years stand at the end of the name's line, all of them in one column, and the facts
  go under the name. On wider screens all of it is one line: the facts' box shows its first dot
  too, in the gap after the years, and this one clips it when the facts start a line of their own.
*/
export const EntryHead = (props: EntryHeadProps): React.ReactElement => {
  const { children, years, facts = [] } = props;
  return (
    <div
      data-entry-head=""
      className="flex flex-wrap items-baseline gap-x-[1.1em] overflow-hidden text-sm text-muted"
    >
      <div className="min-w-0 flex-1 sm:flex-initial">{children}</div>
      {years && (
        <span className="shrink-0">
          <span className="sr-only">, </span>
          <DateRange
            startDate={yearOf(years.startDate)}
            endDate={yearOf(years.endDate)}
            present
            asText
          />
          {facts.some(Boolean) && <span className="sr-only">, </span>}
        </span>
      )}
      <MetaLine className="basis-full sm:basis-auto sm:overflow-visible" items={facts} />
    </div>
  );
};

type EntryPointsProps = {
  // What was done, a point each, its placeholders filled in.
  points?: string[],
  years?: number | null,
  // A link that closes the last point, or stands alone.
  more?: React.ReactNode,
  className?: string,
};

/*
  What was done: one point is a sentence, several are a list. The bullets start at the edge the
  rest of the entry starts at (17px is the browser's bullet with its gap, at this size).
*/
export const EntryPoints = (props: EntryPointsProps): React.ReactElement | null => {
  const {
    points = [], years = null, more = null, className = '',
  } = props;
  if (points.length < 2) {
    const [point] = points;
    return point || more ? (
      <p className={`${textClasses} [text-wrap:pretty] lg:[text-wrap:balance] ${className}`}>
        {point && <RichText text={fillText(point, years)} />}
        {point && more && ' '}
        {more}
      </p>
    ) : null;
  }
  return (
    <ul className={`list-disc space-y-1.5 pl-[17px] marker:text-muted ${textClasses} [text-wrap:pretty] ${className}`}>
      {points.map((point, index) => (
        <li key={point}>
          <RichText text={fillText(point, years)} />
          {more && index === points.length - 1 && (
            <>
              {' '}
              {more}
            </>
          )}
        </li>
      ))}
    </ul>
  );
};

type ExperienceEntryProps = {
  // A company or a school.
  name: string,
  logo?: Logo,
  // The first entry of the page: its logo is on screen at first paint.
  first?: boolean,
  // On a muted line under the name: the dates, the time spent, the place.
  facts: React.ReactNode[],
  // What was done there.
  children: React.ReactNode,
};

/*
  An entry: who, when and where, then what. On a phone one goes under the other, the second across
  the whole width; from 640px up it lines up under the name; from 1024px up it stands beside it,
  and the name stays in view beside a list longer than the screen (under the page's header).
*/
const ExperienceEntry = (props: ExperienceEntryProps): React.ReactElement => {
  const {
    name, logo, first = false, facts, children,
  } = props;
  return (
    <div className="lg:grid lg:grid-cols-3 lg:gap-x-8">
      <div className="flex items-start gap-x-3 sm:gap-x-4 lg:sticky lg:top-24 lg:self-start">
        <OrgLogo name={name} logo={logo} eager={first} />
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold leading-6 text-fg [text-wrap:balance]">{name}</h3>
          <MetaLine className="text-sm text-muted lg:mt-1 lg:leading-6" items={facts} />
        </div>
      </div>
      <div className={`mt-4 sm:ml-[3.75rem] lg:col-span-2 lg:ml-0 lg:mt-0 ${measureClasses}`}>
        {children}
      </div>
    </div>
  );
};

export default ExperienceEntry;
