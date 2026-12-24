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
      {/* The introduction, then its highlights: the top of the CV. */}
      <div className="space-y-4 text-[17px] leading-relaxed text-fg/90">
        {experience.summary.map((paragraph) => (
          <p key={paragraph}><RichText text={fillText(paragraph, years)} /></p>
        ))}
      </div>
      {experience.highlights && experience.highlights.length > 0 && (
        <ul aria-label="Career highlights" className="mt-5 list-disc space-y-2 pl-5 text-base leading-relaxed text-fg/90 marker:text-muted">
          {experience.highlights.map((highlight) => (
            <li key={highlight}><RichText text={fillText(highlight, years)} /></li>
          ))}
        </ul>
      )}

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
        <ol className="divide-y divide-line border-y border-line">
          {experience.jobs.map((job, index) => (
            <li key={job.id} id={job.id} className="py-8">
              <ExperienceJob job={job} at={buildTime} years={years} first={index === 0} />
            </li>
          ))}
        </ol>
      </Section>

      <Section id="education" title="Education">
        <ol className="divide-y divide-line border-y border-line">
          {experience.education.map((school) => (
            <ExperienceItem key={school.id} school={school} />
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
