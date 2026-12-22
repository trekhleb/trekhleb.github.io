import { Achievement } from '../types/Achievement';
import { Country } from '../types/Country';
import { Project, Projects } from '../types/Project';
import { UsedByCount, UsedByEntity, UsedByStat } from '../types/UsedBy';
import { countryNames } from '../constants/countries';
import { AchievementReference, projectMapToArray } from './project';

// A "Used and cited by" number with its label, ready to show.
export type ResolvedUsedByStat = {
  value: string,
  label: string,
};

type UsedByTally = {
  // The tagged cards that are not products: papers, theses, reports, courses and books.
  works: number,
  // The countries the works come from (not the products': the label is about the works).
  countries: Set<Country>,
  // The products that still run the code: the 'software' cards without an `until`.
  products: number,
};

// Counts the cards' `use` tags. A tagged card is one work or product: a work with two cards is
// tagged on one of them (see Achievement).
const tallyUses = (projects: Projects): UsedByTally => {
  const tally: UsedByTally = { works: 0, countries: new Set<Country>(), products: 0 };
  projectMapToArray(projects).forEach((project: Project) => {
    (project.achievements || []).forEach((achievement: Achievement) => {
      const { use } = achievement;
      if (!use) {
        return;
      }
      if (use.kind === 'software') {
        if (!use.until) {
          tally.products += 1;
        }
        return;
      }
      tally.works += 1;
      use.countries.forEach((country: Country) => tally.countries.add(country));
    });
  });
  return tally;
};

// The "Used and cited by" numbers, counted from the cards' tags. One that would show zero is left
// out.
export function resolveUsedByStats(stats: UsedByStat[], projects: Projects): ResolvedUsedByStat[] {
  const tally = tallyUses(projects);
  const counts: Record<UsedByCount, number> = {
    works: tally.works,
    countries: tally.countries.size,
    products: tally.products,
  };
  return stats
    .filter((stat: UsedByStat) => counts[stat.count] > 0)
    .map((stat: UsedByStat) => ({ value: `${counts[stat.count]}`, label: stat.label }));
}

// What is wrong with the tags and the labels: a tag's country with no name for the cards to show,
// or listed twice; and a country the countries' label names that no tagged work comes from, which
// would make it untrue. Empty when all is well. The build runs it.
export function findUsedByProblems(stats: UsedByStat[], projects: Projects): string[] {
  const { countries } = tallyUses(projects);
  const problems: string[] = [];
  projectMapToArray(projects).forEach((project: Project) => {
    (project.achievements || []).forEach((achievement: Achievement) => {
      const card = `projects/${project.id}/#${achievement.id}`;
      (achievement.use?.countries || []).forEach((country: Country, index: number, list) => {
        if (!countryNames[country]) {
          problems.push(`src/constants/countries.ts has no name for ${country}, which ${card} uses`);
        }
        if (list.indexOf(country) !== index) {
          problems.push(`${card} lists ${country} twice`);
        }
      });
    });
  });
  stats.forEach((stat: UsedByStat) => {
    if (stat.count !== 'countries') {
      return;
    }
    (stat.named || []).forEach((country: Country) => {
      if (!countries.has(country)) {
        problems.push(
          `src/data/usedBy.ts: "${stat.label}" names ${country}, but no tagged work comes from it`,
        );
      }
    });
  });
  return problems;
}

// The achievement cards that the home page's "Used and cited by" names link to, for
// findAchievementAnchorProblems: the build and the content tests (tests/content) check that each is
// there.
export function getUsedByReferences(entities: UsedByEntity[]): AchievementReference[] {
  return entities.map((entity: UsedByEntity) => ({
    ...entity.achievement,
    from: `src/data/usedBy.ts: "${entity.name}"`,
  }));
}
