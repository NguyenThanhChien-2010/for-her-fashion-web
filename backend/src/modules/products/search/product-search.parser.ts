import { badRequest } from '../shared/utils/product-errors';

export interface PublicProductsQuery {
  [key: string]: unknown;

  page?: string;
  limit?: string;
  q?: string;
  categoryId?: string;
  minPrice?: string;
  maxPrice?: string;
  minDiscountPercent?: string;
  isNew?: string;
  isBestSeller?: string;
  sort?: string;

  colorIds?: string | string[];
  sizeCodes?: string | string[];
  skuPrefix?: string | string[];
  inStock?: string;
}

export function parseProductId(value: string): number {
  if (!/^[1-9][0-9]*$/.test(value)) {
    throw badRequest('ID sản phẩm không hợp lệ.');
  }

  const id = Number(value);

  if (!Number.isSafeInteger(id) || id > 2147483647) {
    throw badRequest('ID sản phẩm vượt quá phạm vi hỗ trợ.');
  }

  return id;
}

function parsePositiveInteger(value: unknown, field: string, defaultValue?: number): number {
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }

    throw badRequest(`${field} là bắt buộc.`);
  }

  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value)) {
    throw badRequest(`${field} phải là số nguyên dương.`);
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed)) {
    throw badRequest(`${field} vượt quá phạm vi hỗ trợ.`);
  }

  return parsed;
}

function parsePositiveId(value: unknown, field: string): number {
  const id = parsePositiveInteger(value, field);
  if (id > 2147483647) {
    throw badRequest(`${field} vượt quá phạm vi hỗ trợ.`);
  }
  return id;
}

function parsePrice(value: unknown, field: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) {
    throw badRequest(`${field} phải là số nguyên không âm.`);
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed)) {
    throw badRequest(`${field} vượt quá phạm vi hỗ trợ.`);
  }

  return parsed;
}

function parseSort(
  value: unknown,
  hasKeyword: boolean,
): 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC' | 'RELEVANCE' {
  if (value === undefined) {
    return hasKeyword ? 'RELEVANCE' : 'NEWEST';
  }

  if (
    value === 'NEWEST' ||
    value === 'PRICE_ASC' ||
    value === 'PRICE_DESC' ||
    value === 'RELEVANCE'
  ) {
    return value;
  }

  throw badRequest('sort không hợp lệ hoặc chưa được hỗ trợ.');
}

function parseArray(value: unknown, field: string): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }

  const values = Array.isArray(value) ? value : [value];

  if (
    values.length === 0 ||
    values.length > 50 ||
    values.some((item) => typeof item !== 'string' || item.trim().length === 0)
  ) {
    throw badRequest(`${field} phải chứa từ 1 đến 50 giá trị hợp lệ.`);
  }

  return [...new Set(values.map((item: string) => item.trim()))];
}

function parseColorIds(value: unknown): number[] | undefined {
  const values = parseArray(value, 'colorIds');

  if (!values) {
    return undefined;
  }

  return values.map((item) => parsePositiveId(item, 'colorIds'));
}

function parseSizeCodes(value: unknown): string[] | undefined {
  const values = parseArray(value, 'sizeCodes');

  if (!values) {
    return undefined;
  }

  for (const code of values) {
    if (code.length > 10) {
      throw badRequest('Mã size không được vượt quá 10 ký tự.');
    }
  }

  return values;
}

function parseSkuPrefix(value: unknown): string[] | undefined {
  const prefixes = parseArray(value, 'skuPrefix');
  if (!prefixes) return undefined;
  if (prefixes.some((prefix) => !/^[A-Za-z0-9]{1,20}$/.test(prefix))) {
    throw badRequest('skuPrefix phải gồm từ 1 đến 20 ký tự chữ hoặc số.');
  }
  return prefixes.map((prefix) => prefix.toUpperCase());
}

function parseInStock(value: unknown): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw badRequest('inStock phải là true hoặc false.');
}

function parseProductFlag(value: unknown, field: 'isNew' | 'isBestSeller'): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw badRequest(`${field} phải là true hoặc false.`);
}

function parseDiscountPercent(value: unknown): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) {
    throw badRequest('minDiscountPercent phải là số nguyên từ 0 đến 100.');
  }

  const parsed = Number(value);
  if (parsed > 100) {
    throw badRequest('minDiscountPercent phải là số nguyên từ 0 đến 100.');
  }

  return parsed;
}

export function parseProductSearch(query: PublicProductsQuery) {
  const allowedFields = new Set([
    'page',
    'limit',
    'q',
    'categoryId',
    'minPrice',
    'maxPrice',
    'minDiscountPercent',
    'isNew',
    'isBestSeller',
    'sort',
    'colorIds',
    'sizeCodes',
    'skuPrefix',
    'inStock',
  ]);

  for (const key of Object.keys(query)) {
    if (!allowedFields.has(key)) {
      throw badRequest(`Tham số ${key} chưa được hỗ trợ.`);
    }
  }

  const page = parsePositiveInteger(query.page, 'page', 1);

  const limit = parsePositiveInteger(query.limit, 'limit', 12);

  if (limit > 100) {
    throw badRequest('limit không được lớn hơn 100.');
  }

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw badRequest('page vượt quá phạm vi hỗ trợ.');
  }

  let categoryId: number | undefined;

  if (query.categoryId !== undefined) {
    categoryId = parsePositiveId(query.categoryId, 'categoryId');
  }

  const minPrice = parsePrice(query.minPrice, 'minPrice');

  const maxPrice = parsePrice(query.maxPrice, 'maxPrice');

  const minDiscountPercent = parseDiscountPercent(query.minDiscountPercent);

  const isNew = parseProductFlag(query.isNew, 'isNew');

  const isBestSeller = parseProductFlag(query.isBestSeller, 'isBestSeller');

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw badRequest('minPrice không được lớn hơn maxPrice.');
  }

  let keyword: string | undefined;

  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      throw badRequest('q phải là chuỗi ký tự.');
    }

    const trimmed = query.q.trim();

    if (trimmed.length > 100) {
      throw badRequest('q không được vượt quá 100 ký tự.');
    }

    if (trimmed.length > 0) {
      keyword = trimmed;
    }
  }

  const sort = parseSort(query.sort, keyword !== undefined);

  const colorIds = parseColorIds(query.colorIds);

  const sizeCodes = parseSizeCodes(query.sizeCodes);

  const skuPrefix = parseSkuPrefix(query.skuPrefix);

  const inStock = parseInStock(query.inStock);

  return {
    sort,
    keyword,
    categoryId,
    minPrice,
    maxPrice,
    minDiscountPercent,
    isNew,
    isBestSeller,
    colorIds,
    sizeCodes,
    skuPrefix,
    inStock,
    skip,
    limit,
    page,
  };
}
