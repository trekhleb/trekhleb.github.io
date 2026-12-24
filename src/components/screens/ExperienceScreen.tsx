import React from 'react';
import { FaLinkedin } from '@react-icons/all-files/fa/FaLinkedin';
import PageLayout from '../layouts/PageLayout';
import PageHeader from '../shared/PageHeader';
import Section from '../shared/Section';
import SEO, { ogTypeProfile, titleModeBare } from '../shared/SEO';
import RichText from '../shared/RichText';
import ButtonLink from '../shared/ButtonLink';
import ExperienceJob from '../elements/ExperienceJob';
import ExperienceItem from '../elements/ExperienceItem';
import ExperienceSkills from '../elements/ExperienceSkills';
import { Experience } from '../../types/Experience';
import { SocialLink, socialLinkTypes } from '../../types/SocialLink';
import { routes } from '../../constants/routes';
import { authorName, siteURL } from '../../data/siteMeta';
import { fillText, yearsOfExperience } from '../../utils/experience';
import { plainText } from '../../utils/text';
import { personFacts } from '../../utils/experienceJsonLd';
import { useBuildTime } from '../../hooks/useBuildTime';

type ExperienceScreenProps = {
  experience: Experience,
  socialLinks: SocialLink[],
};

// The entries of a section, a rule above each (as the blog's and the publications' lists).
const entriesClasses = 'divide-y divide-line border-t border-line';
const entryClasses = 'py-7 last:pb-0';

// Work, education and skills: the career at a glance, for anyone who wants it beyond the home
// page (which links here from the job title and the years of experience).
const ExperienceScreen = (props: ExperienceScreenProps): React.ReactElement => {
  const { experience, socialLinks } = props;

  const buildTime = useBuildTime();
  const years = buildTime ? yearsOfExperience(experience, buildTime) : null;
  const description = plainText(fillText(experience.description, years));
  const title = `${routes.experience.name} | ${authorName}`;

  const linkedIn = socialLinks.find((link) => link.type === socialLinkTypes.linkedIn);

  const pageURL = `${siteURL}${routes.experience.path}/`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: pageURL,
    name: title,
    description,
    mainEntity: {
      '@type': 'Person',
      // The same person as the home page's (see AboutScreen).
      '@id': `${siteURL}/#person`,
      name: authorName,
      url: `${siteURL}/`,
      ...personFacts(experience),
      sameAs: socialLinks.filter((link) => !link.hidden).map((link) => link.url),
    },
  };

  return (
    <PageLayout>
      <SEO
        title={title}
        titleMode={titleModeBare}
        description={description}
        type={ogTypeProfile}
        jsonLd={jsonLd}
      />

      <PageHeader>{routes.experience.name}</PageHeader>
      {/* The introduction, then its highlights: the top of the CV, as wide as the home page's
          introduction. */}
      <div className="max-w-2xl space-y-4 text-[17px] leading-7 text-fg/90 [text-wrap:pretty]">
        {experience.summary.map((paragraph) => (
          <p key={paragraph}><RichText text={fillText(paragraph, years)} /></p>
        ))}
        {experience.highlights && experience.highlights.length > 0 && (
          <ul aria-label="Career highlights" className="list-disc space-y-2 pl-[17px] marker:text-muted">
            {experience.highlights.map((highlight) => (
              <li key={highlight}><RichText text={fillText(highlight, years)} /></li>
            ))}
          </ul>
        )}
      </div>

      {/* The full history, recommendations and all, a click away, under the introduction: a
          button like the cards' Demo and Source Code ones, its icon in LinkedIn's blue (white on
          the button's dark hover, as the rest of it). */}
      {linkedIn && (
        <div className="mt-6">
          <ButtonLink
            link={{ url: linkedIn.url }}
            className="group"
            startEnhancer={<FaLinkedin size={15} aria-hidden="true" className="text-[#0A66C2] transition-colors duration-200 ease-in-out group-hover:text-current" />}
          >
            Full profile on LinkedIn
          </ButtonLink>
        </div>
      )}

      <Section id="work" title="Work">
        <ol className={entriesClasses}>
          {experience.jobs.map((job, index) => (
            <li key={job.id} id={job.id} className={entryClasses}>
              <ExperienceJob job={job} at={buildTime} years={years} first={index === 0} />
            </li>
          ))}
        </ol>
      </Section>

      <Section id="education" title="Education">
        <ol className={entriesClasses}>
          {experience.education.map((school) => (
            <li key={school.id} id={school.id} className={entryClasses}>
              <ExperienceItem school={school} />
            </li>
          ))}
        </ol>
      </Section>

      <Section id="skills" title="Skills">
        <ExperienceSkills skills={experience.skills} />
      </Section>
    </PageLayout>
  );
};

export default ExperienceScreen;
