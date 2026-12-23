import React from 'react';

import { Project } from '../../types/Project';
import ProjectPreview, { ProjectCardSections } from './ProjectPreview';
import Cards from '../shared/Cards';

// The projects page's cards: everything but the tags, which each project's own page shows.
const listCardSections: ProjectCardSections = {
  tags: false,
};

type ProjectsListProps = {
  projects: Project[],
};

const ProjectsList = (props: ProjectsListProps): React.ReactElement => {
  const { projects } = props;

  const projectsElements = projects.map((project) => {
    return (
      <ProjectPreview
        project={project}
        key={project.id}
        titleLevel="h2"
        sections={listCardSections}
      />
    );
  });

  return (
    <Cards>
      {projectsElements}
    </Cards>
  );
};

export default ProjectsList;
