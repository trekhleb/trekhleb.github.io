import React, { useId } from 'react';
import Select, { SelectOption } from './Select';

type SortByProps = {
  options: SelectOption[],
  value: string,
  onChange: (value: string) => void,
  // What it sorts ("projects"): screen readers hear "Sort by: projects", the visible words first.
  subject: string,
};

// A list's sort order control: "Sort by:" and the same pill-shaped dropdown used by every filter on
// the site. Same proximity rule as the publication filters: 8px between the label and its control
// (12px on phones, where the control takes the rest of the row).
const SortBy = (props: SortByProps): React.ReactElement => {
  const {
    options, value, onChange, subject,
  } = props;

  // The visible "Sort by:" is the dropdown's label: a click on it focuses the dropdown.
  const id = useId();

  return (
    <div className="grid grid-cols-[max-content_1fr] items-center gap-x-3 sm:flex sm:gap-2">
      {/* Tied to the dropdown by its id; the rule can't see the <select> inside Select. */}
      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
      <label htmlFor={id} className="text-sm text-muted">Sort by:</label>
      <Select
        id={id}
        options={options}
        value={value}
        onChange={onChange}
        ariaLabel={`Sort by: ${subject}`}
        fullWidth
      />
    </div>
  );
};

export default SortBy;
