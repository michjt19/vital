// Pure page loop: fetchPage(from, to) -> {data, error}. Throws on any page error (no partial result).
export async function fetchAllPages(fetchPage, pageSize) {
  const all = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data || [];
    all.push(...rows);
    if (rows.length < pageSize) return all;
  }
}
