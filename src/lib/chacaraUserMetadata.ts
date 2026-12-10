export function cleanChacaraAddressNumber(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  str = str.replace(/\b(rua|casa|alameda|lote|lt|chacara|chácara|quadra|qd|nº|no|num|numero|número)\b/gi, '');
  str = str.replace(/^(r\.|c\.|lt\.|qd\.|n\.|no\.)\s*/gi, '');
  str = str.replace(/^(rua|casa|r|c)\s*[:\-.]?\s*/i, '');
  str = str.replace(/^[\s:\-./,]+|[\s:\-./,]+$/g, '').trim();
  return str;
}

export interface ChacaraUserPhoneMeta {
  street?: string;
  house_number?: string;
  cpf?: string;
  energy_meter_statuses?: boolean[];
  water_meter_statuses?: boolean[];
}

interface ParsedMetaBlock {
  meta: ChacaraUserPhoneMeta | null;
  remainingPhone: string;
}

/**
 * Extracts a `[META:{...}]` JSON block from the beginning of `rawPhone` using balanced
 * JSON brace scanning (so `]` inside arrays like `energy_meter_statuses: [true]` or
 * inside strings never truncates the JSON payload).
 */
function consumeSingleMetaBlock(rawPhone: string): ParsedMetaBlock | null {
  if (!rawPhone || !rawPhone.startsWith('[META:')) return null;

  const jsonStart = rawPhone.indexOf('{', 6);
  if (jsonStart !== 6) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  let jsonEnd = -1;

  for (let i = jsonStart; i < rawPhone.length; i++) {
    const ch = rawPhone[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        jsonEnd = i;
        break;
      }
    }
  }

  if (jsonEnd === -1) return null;

  // Expect closing ']' right after the balanced JSON object
  const closeBracketIdx = rawPhone[jsonEnd + 1] === ']' ? jsonEnd + 1 : -1;
  if (closeBracketIdx === -1) return null;

  const jsonStr = rawPhone.slice(jsonStart, jsonEnd + 1);
  let remainingPhone = rawPhone.slice(closeBracketIdx + 1).replace(/^\r?\n/, '');

  // Recover cleanly if a previous buggy save left a truncated metadata tail before the real phone
  remainingPhone = remainingPhone.replace(
    /^(?:,\s*"(?:water_meter_statuses|energy_meter_statuses|street|house_number|cpf)"\s*:\s*[^}\n]*|\s|,|true|false|\[|\])*\}\]\r?\n/i,
    ''
  );

  try {
    const meta = JSON.parse(jsonStr) as ChacaraUserPhoneMeta;
    return { meta, remainingPhone };
  } catch {
    return null;
  }
}

export function extractChacaraPhoneMeta(rawPhone: string | null | undefined): {
  cleanPhone: string;
  meta: ChacaraUserPhoneMeta;
} {
  let current = rawPhone || '';
  const mergedMeta: ChacaraUserPhoneMeta = {};

  // Unwrap one or more leading [META:{...}] blocks safely (outermost block takes precedence if nested)
  const blocks: ChacaraUserPhoneMeta[] = [];
  for (let i = 0; i < 5; i++) {
    const parsed = consumeSingleMetaBlock(current);
    if (!parsed) break;
    if (parsed.meta) blocks.push(parsed.meta);
    current = parsed.remainingPhone;
  }

  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (b.street && !mergedMeta.street) mergedMeta.street = b.street;
    if (b.house_number && !mergedMeta.house_number) mergedMeta.house_number = b.house_number;
    if (b.cpf && !mergedMeta.cpf) mergedMeta.cpf = b.cpf;
    if (Array.isArray(b.energy_meter_statuses) && !mergedMeta.energy_meter_statuses) {
      mergedMeta.energy_meter_statuses = b.energy_meter_statuses;
    }
    if (Array.isArray(b.water_meter_statuses) && !mergedMeta.water_meter_statuses) {
      mergedMeta.water_meter_statuses = b.water_meter_statuses;
    }
  }

  // Re-apply first block precedence cleanly
  if (blocks.length > 0) {
    const first = blocks[0];
    if (first.street !== undefined) mergedMeta.street = first.street;
    if (first.house_number !== undefined) mergedMeta.house_number = first.house_number;
    if (first.cpf !== undefined) mergedMeta.cpf = first.cpf;
    if (first.energy_meter_statuses !== undefined) {
      mergedMeta.energy_meter_statuses = first.energy_meter_statuses;
    }
    if (first.water_meter_statuses !== undefined) {
      mergedMeta.water_meter_statuses = first.water_meter_statuses;
    }
  }

  return {
    cleanPhone: current,
    meta: mergedMeta,
  };
}

export function encodeChacaraUserPhone(phone: string, meta: ChacaraUserPhoneMeta): string {
  const { cleanPhone } = extractChacaraPhoneMeta(phone);
  const cleanStreet = cleanChacaraAddressNumber(meta.street);
  const cleanHouse = cleanChacaraAddressNumber(meta.house_number);
  if (
    !cleanStreet &&
    !cleanHouse &&
    !meta.cpf &&
    !meta.energy_meter_statuses &&
    !meta.water_meter_statuses
  ) {
    return cleanPhone;
  }
  const jsonMeta = JSON.stringify({
    street: cleanStreet,
    house_number: cleanHouse,
    cpf: meta.cpf || '',
    energy_meter_statuses: meta.energy_meter_statuses,
    water_meter_statuses: meta.water_meter_statuses,
  });
  return `[META:${jsonMeta}]\n${cleanPhone}`;
}

export function decodeChacaraUser<T extends Record<string, any>>(
  u: T
): T & ChacaraUserPhoneMeta & { phone: string } {
  if (!u) return u as T & ChacaraUserPhoneMeta & { phone: string };
  let street = cleanChacaraAddressNumber(u.street || u.rua || '');
  let house_number = cleanChacaraAddressNumber(u.house_number || u.casa || '');
  let cpf = u.cpf || '';
  let phone = u.phone || '';
  let energy_meter_statuses = u.energy_meter_statuses;
  let water_meter_statuses = u.water_meter_statuses;

  if (typeof phone === 'string' && phone.startsWith('[META:')) {
    const { cleanPhone, meta } = extractChacaraPhoneMeta(phone);
    if (!street && meta.street) street = cleanChacaraAddressNumber(meta.street);
    if (!house_number && meta.house_number) house_number = cleanChacaraAddressNumber(meta.house_number);
    if (!cpf && meta.cpf) cpf = meta.cpf;
    if (!energy_meter_statuses && meta.energy_meter_statuses) {
      energy_meter_statuses = meta.energy_meter_statuses;
    }
    if (!water_meter_statuses && meta.water_meter_statuses) {
      water_meter_statuses = meta.water_meter_statuses;
    }
    phone = cleanPhone;
  }

  return {
    ...u,
    phone,
    street,
    house_number,
    cpf,
    energy_meter_statuses,
    water_meter_statuses,
  };
}
