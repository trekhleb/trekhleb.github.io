import React from 'react';
import DateRange from '../shared/DateRange';
import MetaLine from '../shared/MetaLine';
import OrgLogo from '../shared/OrgLogo';
import HyperLink from '../shared/HyperLink';
import Location from '../shared/Location';
import RichText from '../shared/RichText';
import TimeSpent from './TimeSpent';
import { Job, Team } from '../../types/Experience';
import { DateString } from '../../types/Date';
import { routes } from '../../constants/routes';
import { fillText, timeSpent } from '../../utils/experience';

type ExperienceJobProps = {
  job: Job,
  // The moment the job held now is counted to (the build's); without it, its time is not shown.
  at: Date | null,
  // The years in software, for the "{years}" of its texts.
  years?: number | null,
  // The first entry of the page: its logo is on screen at first paint.
  first?: boolean,
};

/*
  An entry's layout: its logo beside its head, the rest under them. On a phone the rest takes the
  whole width (the lines of a long list are short enough there already); on wider screens it
  lines up under the name, the logo standing beside it all. The logo column has one width for
  every entry, so all their texts start at one line.
*/
export const entryClasses = 'grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[2.75rem_minmax(0,1fr)] sm:items-start sm:gap-x-4';
export const entryBodyClasses = 'col-span-2 min-w-0 sm:col-span-1 sm:col-start-2';

/*
  An entry's head: its name, then its dates. On a phone, one under the other beside the logo; on
  wider screens, the dates at the end of the name's line, the name wrapping in its own column if
  it is long (so the dates keep their place).
*/
export const entryHeadClasses = 'min-w-0 sm:flex sm:items-baseline sm:justify-between sm:gap-x-6';
export const entryNameClasses = 'sm:min-w-0 sm:flex-1';
export const entryDatesClasses = 'sm:shrink-0';

// What was done: a point each, across the page's whole column (as the site's lists).
const bulletsClasses = 'mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-fg/80 marker:text-muted';

// A link in a line of text, as the home page's introduction draws its links.
const textLinkClasses = 'text-fg underline decoration-fg decoration-1 underline-offset-[3px]';

// What was done, a point each, its placeholders filled; `more` (a link) closes the last point, or
// stands alone.
type HighlightsProps = { items?: string[], more?: React.ReactNode, years?: number | null };
const Highlights = (props: HighlightsProps): React.ReactElement | null => {
  const { items = [], more = null, years = null } = props;
  if (!items.length) {
    return more ? <p className="mt-3 text-[15px] leading-relaxed">{more}</p> : null;
  }
  return (
    <ul className={bulletsClasses}>
      {items.map((item, index) => (
        <li key={item}>
          <RichText text={fillText(item, years)} />
          {more && index === items.length - 1 && (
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

// A part of the company, set off by a rule: a team (its anchor, #uber-av-labs, its own), or what
// was done across the teams.
const partClasses = 'border-l border-line pl-4 sm:pl-5';
const partNameClasses = 'text-[15px] font-semibold leading-snug text-fg';

// A team of the company: its name and dates, what it builds and where, and what was done there.
type ExperienceTeamProps = { team: Team, years: number | null };
// A year alone of a date ("2025-07" → "2025").
const yearOf = (date?: DateString): DateString | undefined => date?.slice(0, 4);

/*
  A team's head: its name, and its dates at the end of the name's line on any screen (by the year,
  short enough to fit there on a phone; the job's head above keeps the months, which its time
  spent is counted from).
*/
const ExperienceTeam = ({ team, years }: ExperienceTeamProps): React.ReactElement => (
  <li id={team.id} className={partClasses}>
    <div className="flex items-baseline justify-between gap-x-4">
      <h4 className={`${partNameClasses} min-w-0 flex-1`}>{team.name}</h4>
      <DateRange startDate={yearOf(team.startDate)} endDate={yearOf(team.endDate)} present withIcon className="shrink-0 text-sm text-muted" />
    </div>
    <MetaLine
      className="mt-0.5 text-sm text-muted"
      items={[team.about, team.location && <Location key="place" location={{ name: team.location }} small />]}
    />
    <Highlights items={team.highlights} years={years} />
  </li>
);

// A job: the company, its dates and the time spent there, the titles held, then what was done,
// all at once or team by team (newest first) and across them, and the site's page about it.
const ExperienceJob = (props: ExperienceJobProps): React.ReactElement => {
  const {
    job, at, years = null, first = false,
  } = props;
  const time = timeSpent(job.startDate, job.endDate, at);
  const teams = job.teams || [];
  const project = job.project ? (
    <HyperLink link={{ url: `${routes.projects.path}/${job.project}/` }} className={textLinkClasses} hoverClassName="hover:text-accent hover:decoration-accent">
      About the project
    </HyperLink>
  ) : null;
  return (
    <article className={entryClasses}>
      <OrgLogo name={job.company} logo={job.logo} eager={first} className="sm:row-span-2" />
      <div className={entryHeadClasses}>
        <h3 className={`text-[17px] font-semibold leading-snug text-fg ${entryNameClasses}`}>{job.company}</h3>
        <MetaLine
          className={`text-sm text-muted ${entryDatesClasses}`}
          items={[
            <DateRange key="dates" startDate={job.startDate} endDate={job.endDate} present withIcon />,
            time && <TimeSpent key="time" time={time} />,
          ]}
        />
      </div>
      <div className={`${entryBodyClasses} mt-3 sm:mt-0.5`}>
        {/* The titles, the first thing a reader looks for: in the text's colour, their dates
            muted; their dates when there were several (a title held throughout has the job's). */}
        <ul className="space-y-2 text-sm text-muted sm:space-y-0.5" aria-label={`Titles at ${job.company}`}>
          {job.roles.map((role) => (
            <li key={`${role.title} ${role.startDate}`}>
              <MetaLine
                items={[
                  <span key="title" className="text-fg">{role.title}</span>,
                  job.roles.length > 1 && <DateRange key="dates" startDate={role.startDate} endDate={role.endDate} present />,
                ]}
              />
            </li>
          ))}
        </ul>
        {job.location && <p className="mt-0.5 text-sm text-muted"><Location location={{ name: job.location }} small /></p>}
        {teams.length > 0 ? (
          <>
            <ol className="mt-6 space-y-7 sm:space-y-8" aria-label={`Teams at ${job.company}`}>
              {teams.map((team) => <ExperienceTeam key={team.id} team={team} years={years} />)}
            </ol>
            {(job.highlights?.length || project) && (
              <div className={`mt-7 sm:mt-8 ${partClasses}`}>
                <h4 className={partNameClasses}>{`Across ${job.company}`}</h4>
                <Highlights items={job.highlights} more={project} years={years} />
              </div>
            )}
          </>
        ) : (
          <Highlights items={job.highlights} more={project} years={years} />
        )}
      </div>
    </article>
  );
};

export default ExperienceJob;
