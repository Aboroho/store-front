import { guardRead } from '@/lib/api/guard';
import { apiError, apiOk } from '@/lib/api/responses';
import { getSearchSuggestions } from '@/lib/bms/endpoints';

export const dynamic = 'force-dynamic';

/**
 * Autocomplete. Free-text queries are never cached (shared or otherwise) because
 * shoppers may type personal information into a search box.
 */
export async function GET(request: Request) {
  const limited = guardRead({ request, scope: 'search.suggestions', limit: 90 });
  if (limited) return limited;

  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) return apiOk({ suggestions: [] });

  try {
    const suggestions = await getSearchSuggestions(query.slice(0, 100));
    return apiOk({ suggestions });
  } catch (error) {
    return apiError(error, 'UNAVAILABLE');
  }
}
