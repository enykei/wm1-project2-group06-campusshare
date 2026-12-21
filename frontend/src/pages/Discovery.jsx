import { useEffect, useState, useMemo } from 'react';
import { useListings } from '../hooks/useListings';
import { fetchCategories } from '../api/listings';
import FilterBar from '../components/FilterBar';
import ListingCard from '../components/ListingCard';
import Pagination from '../components/Pagination';

const INITIAL_FILTERS = {
  q: '',
  categoryId: '',
  minPrice: '',
  maxPrice: '',
  condition: '',
  startDate: '',
  endDate: '',
  sort: '',
  page: 1,
  limit: 6,
};

export default function Discovery() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetchCategories()
      .then((res) => setCategories(Array.isArray(res) ? res : res?.data ?? []))
      .catch(() => {});
  }, []);

  const categoryMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => { map[c.id] = c.name; });
    return map;
  }, [categories]);

  const { data, pagination, error } = useListings(filters);

  const totalPages = pagination?.totalPages ?? 1;
  const currentPage = pagination?.page ?? filters.page;

  return (
    <main style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h1>Discover Resources</h1>
      <FilterBar
        filters={filters}
        categories={categories}
        onChange={setFilters}
        onReset={() => setFilters(INITIAL_FILTERS)}
      />

      {error && <p style={{ color: 'red' }}>Error: {error}</p>}

      {!error && data.length === 0 && (
        <p>No listings match your filters. Try resetting or changing search criteria.</p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
        {data.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            categoryName={categoryMap[listing.categoryId]}
          />
        ))}
      </div>

      <Pagination
        page={currentPage}
        totalPages={totalPages}
        onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
      />
    </main>
  );
}