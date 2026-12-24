import React from 'react';
import DateRange from '../shared/DateRange';
import HyperLink from '../shared/HyperLink';
import TimeSpent from './TimeSpent';
import ExperienceEntry, { EntryHead, EntryPoints, labelClasses } from './ExperienceEntry';
import { Job, Role, Team } from '../../types/Experience';
import { routes } from '../../constants/routes';
import { timeSpent } from '../../utils/experience';

type ExperienceJobProps = {
  job: Job,
  // The moment the job held now is counted to (the build's); without it, its time is not shown.
  at: Date | null,
  // The years in software, for the "{years}" of its texts.
  years?: number | null,
  // The first entry of the page: its logo is on screen at first paint.
  first?: boolean,
};

// A link in a line of text, as the home page's introduction draws its links.
const textLinkClasses = 'text-fg underline decoration-fg decoration-1 underline-offset-[3px]';

// The titles held, newest first: the last one stands out beside the company's name, the earlier
// ones step back. Their years when there were several (a title held throughout has the job's).
const Titles = ({ company, roles }: { company: string, roles: Role[] }): React.ReactElement => (
  <ul className="space-y-1" aria-label={`Titles at ${company}`}>
    {roles.map((role, index) => (
      <li key={`${role.title} ${role.startDate}`}>
        <EntryHead years={roles.length > 1 ? role : undefined}>
          <span className={`text-[15px] leading-6 text-fg lg:text-[17px] ${index === 0 ? 'font-semibold' : ''}`}>{role.title}</span>
        </EntryHead>
      </li>
    ))}
  </ul>
);

// A team of the company (its anchor, #uber-av-labs, its own): its years, what it builds, where,
// and what was done there.
const TeamPart = ({ team, years }: { team: Team, years: number | null }): React.ReactElement => (
  <li id={team.id}>
    <EntryHead years={team} facts={[team.about, team.location]}>
      <h4 className={labelClasses}>{team.name}</h4>
    </EntryHead>
    <EntryPoints points={team.highlights} years={years} className="mt-1" />
  </li>
);

// A job: the company, its dates, the time spent there and the place, then the titles held and what
// was done, all at once or team by team (newest first) and across them, and the site's page
// about it.
const ExperienceJob = (props: ExperienceJobProps): React.ReactElement => {
  const {
    job, at, years = null, first = false,
  } = props;
  const time = timeSpent(job.startDate, job.endDate, at);
  const project = job.project ? (
    <HyperLink link={{ url: `${routes.projects.path}/${job.project}/` }} className={textLinkClasses} hoverClassName="hover:text-accent hover:decoration-accent">
      About the project
    </HyperLink>
  ) : null;
  // Right under a single title, or under the head of what was done across the teams; set apart
  // from several titles, as it is about all of them, not the last alone.
  const apart = !job.teams?.length && job.roles.length > 1;
  const done = (
    <EntryPoints
      points={job.highlights}
      years={years}
      more={project}
      className={apart ? 'mt-3' : 'mt-1'}
    />
  );
  return (
    <article>
      <ExperienceEntry
        name={job.company}
        logo={job.logo}
        first={first}
        facts={[
          <DateRange key="dates" startDate={job.startDate} endDate={job.endDate} present asText />,
          time && <TimeSpent key="time" time={time} />,
          job.location,
        ]}
      >
        <Titles company={job.company} roles={job.roles} />
        {job.teams?.length ? (
          <div className="mt-6 space-y-6 lg:mt-8">
            <ol className="space-y-6" aria-label={`Teams at ${job.company}`}>
              {job.teams.map((team) => <TeamPart key={team.id} team={team} years={years} />)}
            </ol>
            {(job.highlights?.length || project) && (
              <div>
                <h4 className={labelClasses}>{`Across ${job.company}`}</h4>
                {done}
              </div>
            )}
          </div>
        ) : done}
      </ExperienceEntry>
    </article>
  );
};

export default ExperienceJob;
