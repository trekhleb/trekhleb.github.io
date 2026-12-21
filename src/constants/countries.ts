import { Country } from '../types/Country';

// The names the achievement cards show for the countries of their `use` tags. Every country a tag
// uses needs one: the build fails without it.
export const countryNames: Partial<Record<Country, string>> = {
  AT: 'Austria',
  AU: 'Australia',
  BD: 'Bangladesh',
  BE: 'Belgium',
  BR: 'Brazil',
  CA: 'Canada',
  CZ: 'Czechia',
  DE: 'Germany',
  ES: 'Spain',
  FI: 'Finland',
  FR: 'France',
  GB: 'United Kingdom',
  GR: 'Greece',
  HR: 'Croatia',
  IN: 'India',
  IT: 'Italy',
  KE: 'Kenya',
  KR: 'South Korea',
  NL: 'Netherlands',
  NZ: 'New Zealand',
  PH: 'Philippines',
  PT: 'Portugal',
  SE: 'Sweden',
  TW: 'Taiwan',
  US: 'United States',
};
