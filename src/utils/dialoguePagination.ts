/**
 * Splits long dialogue lines cleanly along sentence or word boundaries
 * so text remains crisp and easy to read on both desktop and mobile screens.
 */
export function paginateDialogueText(text: string, maxChars = 155): string[] {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [''];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentences = cleaned.match(/[^.!?…]+[.!?…]*(?:\s+|$)/g) ?? [cleaned];
  const pages: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const trimmed = current.trim();
    if (trimmed) pages.push(trimmed);
    current = '';
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (!current) {
      if (sentence.length <= maxChars) {
        current = sentence;
      } else {
        // Fallback word-wrap for extra-long single sentences
        const words = sentence.split(' ');
        for (const word of words) {
          if (current.length + word.length + 1 > maxChars && current.length > 0) {
            pushCurrent();
          }
          current = current ? `${current} ${word}` : word;
        }
      }
    } else if (current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
    } else {
      pushCurrent();
      if (sentence.length <= maxChars) {
        current = sentence;
      } else {
        const words = sentence.split(' ');
        for (const word of words) {
          if (current.length + word.length + 1 > maxChars && current.length > 0) {
            pushCurrent();
          }
          current = current ? `${current} ${word}` : word;
        }
      }
    }
  }
  pushCurrent();
  return pages.length > 0 ? pages : [cleaned];
}
