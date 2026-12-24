import React from 'react';

type MetaLineProps = {
  // The facts, in order; empty ones are left out.
  items: React.ReactNode[],
  className?: string,
};

/*
  Short facts on one line with a dot between them: "Jun 2019 – Present · 7 yrs 7 mos". On a narrow
  screen a fact that does not fit moves to the next line whole, and no line starts or ends with a
  dot: each fact carries the dot before it, and the box clips that dot when the fact starts a
  line (it hangs out to the left, in the fact's negative margin). The dot stands in a column of
  its own, so a fact too long for one line goes on under its own first word, not under the dot
  (where the box would clip it). The dots are drawn (.meta-dot in global.css), muted, and not part
  of the text: screen readers hear a comma between the facts, and search results read none.
  The three 1.1em below (the gap between facts, each fact's negative margin, the dot's width) must
  stay equal; and the line takes no padding and no links (its clip would show the hidden dots, and
  cut off a link's focus ring).
*/
const MetaLine = (props: MetaLineProps): React.ReactElement | null => {
  const { items, className = '' } = props;
  const facts = items.filter((item) => item !== null && item !== undefined && item !== false && item !== '');
  if (!facts.length) {
    return null;
  }
  return (
    <span data-meta-line="" className={`flex flex-wrap gap-x-[1.1em] gap-y-1 overflow-hidden ${className}`}>
      {facts.map((fact, index) => (
        // The facts are given in a fixed order and never move.
        // eslint-disable-next-line react/no-array-index-key
        <span key={index} data-meta-fact="" className="-ml-[1.1em] flex min-w-0 items-baseline">
          <span aria-hidden="true" data-meta-dot="" className="meta-dot w-[1.1em] shrink-0 text-center font-normal text-muted" />
          <span className="min-w-0">
            {index > 0 && <span className="sr-only">, </span>}
            {fact}
          </span>
        </span>
      ))}
    </span>
  );
};

export default MetaLine;
