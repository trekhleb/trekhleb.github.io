import { useBuildTime } from './useBuildTime';

// The year the site was built, for the footer's "©" (see useBuildTime).
export const useBuildYear = (): number | null => {
  const buildTime = useBuildTime();
  return buildTime ? buildTime.getUTCFullYear() : null;
};
