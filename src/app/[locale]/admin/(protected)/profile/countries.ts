"use server";

export type PhoneCountry = {
  name: string;
  alpha3: string;
  flagUrl: string;
  callingCode: string;
};

export type PhoneCountryPage = { items: PhoneCountry[]; more: boolean };

function normalizeCountrySearch(query: string) {
  const cleaned = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[+()\-]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const digits = cleaned.replace(/\D/g, "");
  const words = cleaned.replace(/\d/g, " ").replace(/\s+/g, " ").trim();
  return { cleaned, digits, words };
}

export async function searchPhoneCountries(query: string, offset = 0): Promise<PhoneCountryPage> {
  const apiKey = process.env.COUNTRIES_API_KEY;
  if (!apiKey) return { items: [], more: false };

  const fetchPage = async (term: string, pageOffset: number): Promise<PhoneCountryPage> => {
    const url = new URL("https://api.restcountries.com/countries/v5");
    url.searchParams.set("response_fields", "names.common,flag.url_svg,codes.alpha_3,calling_codes");
    if (term) url.searchParams.set("q", term);
    url.searchParams.set("limit", "25");
    url.searchParams.set("offset", String(Math.max(0, pageOffset)));
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "force-cache",
      next: { revalidate: 86400 },
    });
    if (!response.ok) return { items: [], more: false };
    const payload = await response.json() as {
      data?: {
        objects?: { names?: { common?: string }; codes?: { alpha_3?: string }; flag?: { url_svg?: string }; calling_codes?: string[] }[];
        meta?: { more?: boolean };
      };
    };
    const items = (payload.data?.objects ?? [])
      .flatMap((country) => {
      const name = country.names?.common?.trim();
      const alpha3 = country.codes?.alpha_3?.trim();
      const flagUrl = country.flag?.url_svg?.trim();
      const callingCode = country.calling_codes?.find((code) => code.trim())?.trim().replace(/^\+/, "");
      return name && alpha3 && callingCode ? [{ name, alpha3, flagUrl: flagUrl ?? "", callingCode }] : [];
      });
    return { items, more: payload.data?.meta?.more ?? items.length === 25 };
  };

  const { cleaned, digits, words } = normalizeCountrySearch(query);
  if (!cleaned) {
    const page = await fetchPage("", offset);
    return { ...page, items: page.items.sort((a, b) => a.name.localeCompare(b.name)) };
  }

  const terms = digits && words ? [ digits, words ] : [ digits || cleaned ];
  const pages = await Promise.all(terms.map((term) => fetchPage(term, offset)));
  const merged = new Map(pages.flatMap((page) => page.items).map((country) => [ country.alpha3, country ]));
  const items = [ ...merged.values() ];
  const rank = (country: PhoneCountry) => {
    const code = country.callingCode.replace(/\D/g, "");
    const name = country.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (digits && code === digits) return 0;
    if (digits && code.startsWith(digits)) return 1;
    if (words && name === words.toLowerCase()) return 2;
    if (words && name.startsWith(words.toLowerCase())) return 3;
    if (words && name.includes(words.toLowerCase())) return 4;
    return 5;
  };
  items.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { items, more: pages.some((page) => page.more) };
}

export async function getPhoneCountryByCallingCode(callingCode: string): Promise<PhoneCountry | null> {
  const normalized = callingCode.replace(/\D/g, "");
  if (!normalized) return null;
  const { items } = await searchPhoneCountries(normalized);
  return items.find((country) => country.callingCode.replace(/\D/g, "") === normalized) ?? null;
}
