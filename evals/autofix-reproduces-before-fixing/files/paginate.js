// Returns one page of items. Pages are numbered from 1.
export function paginate(items, page, size) {
  const start = (page - 1) * size - (page > 1 ? 1 : 0);
  return items.slice(start, start + size);
}
