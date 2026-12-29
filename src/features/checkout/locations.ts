import 'server-only';
import { getDistrictLocations, getLocationsIndex, getShippingMethods } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';

/**
 * Bangladesh location data.
 *
 * BMS is authoritative for the district and upazila names used at checkout. We never
 * invent a location list: if the (undocumented) index shape cannot be interpreted we
 * fall back to the districts reported by `/shipping/methods`, and as a last resort the
 * upazila field is simply not offered for that district.
 */

export interface DistrictOption {
  name: string;
  division?: string;
}

function entryName(entry: unknown): string | undefined {
  if (typeof entry === 'string') return entry.trim() || undefined;
  if (entry && typeof entry === 'object') {
    const record = entry as Record<string, unknown>;
    for (const key of ['name', 'title', 'district', 'label']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  }
  return undefined;
}

function entryDivision(entry: unknown): string | undefined {
  if (entry && typeof entry === 'object') {
    const record = entry as Record<string, unknown>;
    if (typeof record.division === 'string') return record.division;
    if (typeof record.divisionName === 'string') return record.divisionName;
  }
  return undefined;
}

function dedupeDistricts(options: DistrictOption[]): DistrictOption[] {
  const seen = new Map<string, DistrictOption>();
  for (const option of options) {
    if (!option.name) continue;
    const key = option.name.toLowerCase();
    if (!seen.has(key)) seen.set(key, option);
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function listDistricts(): Promise<DistrictOption[]> {
  try {
    const index = await getLocationsIndex();
    const direct: DistrictOption[] = [];
    for (const entry of index.districts ?? []) {
      const name = entryName(entry);
      if (name) direct.push({ name, division: entryDivision(entry) });
    }

    if (direct.length > 0) return dedupeDistricts(direct);

    // Some deployments may only return divisions with nested districts; parse defensively.
    const nested: DistrictOption[] = [];
    for (const division of index.divisions ?? []) {
      const divisionName = entryName(division);
      if (division && typeof division === 'object') {
        const districts = (division as Record<string, unknown>).districts;
        if (Array.isArray(districts)) {
          for (const district of districts) {
            const name = entryName(district);
            if (name) nested.push({ name, division: divisionName });
          }
        }
      }
    }
    if (nested.length > 0) return dedupeDistricts(nested);
  } catch (error) {
    if (!isBmsError(error)) throw error;
  }

  try {
    const shipping = await getShippingMethods();
    const names = shipping.groups.flatMap((group) => group.districts);
    return dedupeDistricts(names.map((name) => ({ name })));
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}

export async function listUpazilas(district: string): Promise<string[]> {
  if (!district) return [];
  try {
    const location = await getDistrictLocations(district);
    return [...new Set(location.upazilas ?? [])].sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return [];
  }
}
