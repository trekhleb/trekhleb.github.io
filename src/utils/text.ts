/*
  The parts of a text, plain and **bold**: the one bit of Markdown the experience data uses. An odd
  number of markers leaves the last part as written (the content tests keep them paired).
*/
export type TextPart = { text: string, bold: boolean };
export const boldParts = (text: string): TextPart[] => {
  const pieces = text.split('**');
  if (pieces.length % 2 === 0) {
    // Unpaired: the last marker stays as text.
    const last = pieces.splice(pieces.length - 2, 2).join('**');
    pieces.push(last);
  }
  return pieces
    .map((piece, index) => ({ text: piece, bold: index % 2 === 1 }))
    .filter((part) => part.text !== '');
};

// A text without its bold markers, for where no formatting goes (search results, structured data).
export const plainText = (text: string): string => boldParts(text).map((part) => part.text).join('');
