import React from 'react';

type CardMode = 'row' | 'column';

export const cardModeRow: CardMode = 'row';
export const cardModeColumn: CardMode = 'column';

type CardProps = {
  children: React.ReactNode,
  mode?: CardMode,
  // Lifts the card slightly on hover (for cards that link somewhere).
  interactive?: boolean,
  className?: string,
  // An anchor to link to the card directly.
  id?: string,
  // -1 lets a script focus the card (the one a link opened the page at).
  tabIndex?: number,
};

const Card = (props: CardProps): React.ReactElement | null => {
  const {
    children,
    mode = cardModeColumn,
    interactive = true,
    className = '',
    id,
    tabIndex,
  } = props;

  if (!children) {
    return null;
  }

  const commonCardStyles = `card group flex flex-col ${interactive ? 'card-hover' : ''}`;

  const classes = mode === cardModeRow
    ? `${commonCardStyles} sm:flex-row sm:items-stretch ${className}`
    : `${commonCardStyles} ${className}`;

  return (
    <div id={id} tabIndex={tabIndex} className={classes}>
      {children}
    </div>
  );
};

export default Card;
