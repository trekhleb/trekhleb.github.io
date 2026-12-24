import React from 'react';
import { boldParts } from '../../utils/text';

type RichTextProps = {
  // Plain text, with **bold** parts.
  text: string,
};

// A text with its **bold** parts drawn bold: the one bit of Markdown the experience data uses.
const RichText = (props: RichTextProps): React.ReactElement => {
  const { text } = props;
  return (
    <>
      {boldParts(text).map((part, index) => (part.bold ? (
        // The parts of a fixed text, never reordered.
        // eslint-disable-next-line react/no-array-index-key
        <strong key={index} className="font-semibold text-fg">{part.text}</strong>
      ) : (
        // eslint-disable-next-line react/no-array-index-key
        <React.Fragment key={index}>{part.text}</React.Fragment>
      )))}
    </>
  );
};

export default RichText;
