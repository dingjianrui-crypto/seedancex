// Match approval to a particular publication. Re-publishing requires a new review.
export async function approvedClips(entries, creationStore) {
  if (!entries.length) return [];
  const rows = await creationStore.findMany({
    where: {
      OR: entries.map(({ creationId: id, publishedAt }) => ({ id, publishedAt: new Date(publishedAt) })),
      status: "completed", savedUrl: { not: null },
    },
    select: { id: true, publishedAt: true, savedUrl: true },
  });
  return entries.flatMap(({ creationId, publishedAt, slug, title, description, poster }) => {
    const row = rows.find(({ id, publishedAt: date }) => id === creationId && date.toISOString() === publishedAt);
    if (!row || !row.savedUrl?.startsWith("https://")) return [];
    return [{ creationId, slug, title, description, poster, publishedAt, contentUrl: row.savedUrl }];
  });
}
