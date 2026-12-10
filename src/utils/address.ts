export interface AddressPlace {
  region?: string | null;
  city?: string | null;
  district?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  name?: string | null;
}

export function formatAddress(place?: AddressPlace): string | undefined {
  if (!place) {
    return undefined;
  }

  const road = [place.street, place.streetNumber].filter(Boolean).join(' ') || place.name;
  // 시/도 이름과 시 이름이 같은 지역(서울 등)의 중복 제거
  const parts = [...new Set([place.region, place.city, place.district, road].filter(Boolean))];

  // 지번이 동 이름을 포함해 오면("역삼동" + "역삼동 736-1") 동이 두 번 나온다
  return (
    parts.filter((part, i) => !parts.some((other, j) => i !== j && ` ${other} `.includes(` ${part} `))).join(' ') ||
    undefined
  );
}
