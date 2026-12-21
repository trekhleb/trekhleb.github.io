// What a select the page was built with does once the page's scripts start. React leaves a built
// select showing the option the built page chose, which is not always the page's own choice:
// - 'adopt': the reader picked another option before the scripts started, so the page takes it up;
// - 'show': it still shows the built page's option, but the page starts from another choice (the
//   projects page reads ?sort= from the URL), so the select is set to show the page's;
// - 'none': it already shows the page's choice.
export type HydratedSelectAction = 'adopt' | 'show' | 'none';

export function getHydratedSelectAction(
  // The option the select shows, and whether it is the one the built page selected.
  shown: { value: string, isBuilt: boolean },
  // The page's own choice.
  value: string | undefined,
  // The values on offer.
  values: string[],
): HydratedSelectAction {
  if (value === undefined || shown.value === value) {
    return 'none';
  }
  if (!shown.isBuilt && values.indexOf(shown.value) >= 0) {
    return 'adopt';
  }
  return 'show';
}
