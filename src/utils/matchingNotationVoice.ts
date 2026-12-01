/** Voice IDs may be local to a measure. Only fall back to an unambiguous lane name. */
export function matchingNotationVoice<T extends { id: string; label: string }>(
  candidates: readonly T[] | undefined,
  source: { id: string; label: string },
  sourceVoices: readonly { id: string; label: string }[]
): T | undefined {
  const sameId = candidates?.find(voice => voice.id === source.id);
  if (sameId) return sameId;
  const label = source.label.trim();
  if (!label || sourceVoices.filter(voice => voice.label.trim() === label).length !== 1) return undefined;
  const matches = candidates?.filter(voice => voice.label.trim() === label);
  return matches?.length === 1 ? matches[0] : undefined;
}
