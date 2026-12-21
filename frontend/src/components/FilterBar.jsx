export default function FilterBar({ filters, categories, onChange, onReset }) {
  function update(key, value) {
    onChange({ ...filters, [key]: value, page: 1 });
  }

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', marginBottom: 20 }}
    >
      <label>
        Search
        <input
          type="text"
          placeholder="Title or description"
          value={filters.q ?? ''}
          onChange={(e) => update('q', e.target.value)}
        />
      </label>

      <label>
        Category
        <select value={filters.categoryId ?? ''} onChange={(e) => update('categoryId', e.target.value)}>
          <option value="">All</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>

      <label>
        Min price (AZN)
        <input
          type="number"
          min="0"
          value={filters.minPrice ?? ''}
          onChange={(e) => update('minPrice', e.target.value)}
        />
      </label>

      <label>
        Max price (AZN)
        <input
          type="number"
          min="0"
          value={filters.maxPrice ?? ''}
          onChange={(e) => update('maxPrice', e.target.value)}
        />
      </label>

      <label>
        Condition
        <select value={filters.condition ?? ''} onChange={(e) => update('condition', e.target.value)}>
          <option value="">Any</option>
          <option value="excellent">Excellent</option>
          <option value="good">Good</option>
          <option value="fair">Fair</option>
        </select>
      </label>

      <label>
        Rental start
        <input
          type="date"
          value={filters.startDate ?? ''}
          onChange={(e) => update('startDate', e.target.value)}
        />
      </label>

      <label>
        Rental end
        <input
          type="date"
          value={filters.endDate ?? ''}
          onChange={(e) => update('endDate', e.target.value)}
        />
      </label>

      <label>
        Sort by
        <select value={filters.sort ?? ''} onChange={(e) => update('sort', e.target.value)}>
          <option value="">Default</option>
          <option value="price_asc">Price low → high</option>
          <option value="price_desc">Price high → low</option>
          <option value="rating_desc">Rating high → low</option>
          <option value="newest">Newest first</option>
        </select>
      </label>

      <button type="button" onClick={onReset}>Reset filters</button>
    </form>
  );
}