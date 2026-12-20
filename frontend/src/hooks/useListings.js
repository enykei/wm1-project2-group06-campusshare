import { useEffect, useState } from 'react';
import { fetchListings } from '../api/listings';


export function useListings(params) {
  
  const key = JSON.stringify(params);
  const [result, setResult] = useState({ key: null, data: [], pagination: null, error: null });

  useEffect(() => {
    let cancelled = false;

    fetchListings(JSON.parse(key))
      .then((res) => {
        if (cancelled) return;
        setResult({ key, data: res?.data ?? [], pagination: res?.pagination ?? null, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({ key, data: [], pagination: null, error: err.message });
      });

    return () => { cancelled = true; };
  }, [key]);


  const loading = result.key !== key;
  return { data: result.data, pagination: result.pagination, loading, error: result.error };
}