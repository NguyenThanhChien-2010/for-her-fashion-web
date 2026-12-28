
import { HttpException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import { PrismaService } from '../../../../../src/modules/prisma/prisma.service';
import { IdempotencyService } from '../../../../../src/common/services/idempotency.service';

import { ProductsService } from '../../../../../src/modules/products/catalog/services/products.service';
import { ProductCreateDto } from '../../../../../src/modules/products/catalog/dto/product-create.dto';
import { ProductPatchDto } from '../../../../../src/modules/products/catalog/dto/product-patch.dto';

describe('BE-02 ProductsService', () => {
  const admin = { id: 1, role: UserRole.ADMIN };
  const staff = { id: 2, role: UserRole.STAFF };

  const makeProduct = (
    overrides: Record<string, unknown> = {},
  ) => ({
    id: 1,
    categoryId: 4,
    name: 'Áo sơ mi nữ',
    slug: 'ao-so-mi-nu',
    baseCode: 'ASM-001',
    description: 'Sản phẩm kiểm thử',
    productDetails: 'Chi tiết sản phẩm kiểm thử',
    price: new Prisma.Decimal(350000),
    discountPercent: 0,
    isNew: false,
    isBestSeller: false,
    status: 'ACTIVE',
    version: 2,
    images: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    sizeChartId: null,
    ...overrides,
  });

  // Sản phẩm không có dữ liệu liên kết, có thể xóa.
  const makeDeletableProduct = (
    overrides: Record<string, unknown> = {},
  ) =>
    makeProduct({
      _count: {
        variants: 0,
        images: 0,
        wishlist: 0,
        reviews: 0,
      },
      ratingStats: null,
      ...overrides,
    });

  // ==========================================
  // PRISMA MOCK
  // ==========================================

  const tx = {
    $queryRaw: jest.fn(),
    product: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },

    orderItem: { count: jest.fn() },
    cartItem: { deleteMany: jest.fn() },
    buyNowSession: { deleteMany: jest.fn() },
    pendingInventoryEffect: { deleteMany: jest.fn() },
    inventoryAdjustment: { deleteMany: jest.fn() },
    inventoryMovement: { deleteMany: jest.fn() },
    inventory: { deleteMany: jest.fn() },
    review: { deleteMany: jest.fn() },
    productVariant: {
      count: jest.fn(),
      findMany: jest.fn(),
    },

    productImage: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },

    category: {
      findUnique: jest.fn(),
    },

    color: { count: jest.fn() },
    file: {
      count: jest.fn(),
    },

    auditLog: {
      create: jest.fn(),
    },
  };

  // Hỗ trợ cả interactive transaction
  // và transaction dạng mảng Promise.
  const transaction = jest.fn(
    async (
      input:
        | ((client: typeof tx) => Promise<unknown>)
        | Promise<unknown>[],
    ): Promise<unknown> => {
      if (typeof input === 'function') {
        return input(tx);
      }

      return Promise.all(input);
    },
  );

  const prisma = {
    ...tx,
    $transaction: transaction,
  };

  const idempotency = {
    execute: jest.fn(
      async (
        _subject: string,
        _key: string,
        _scope: string,
        callback: (
          client: typeof tx,
        ) => Promise<{
          statusCode: number;
          data: unknown;
        }>,
      ): Promise<unknown> => {
        const result = await callback(tx);
        return result.data;
      },
    ),
  };

  let service: ProductsService;

  it('keeps additional SKU choices and image selections for inactive variants in the admin form', async () => {
    tx.product.findUnique.mockResolvedValueOnce(makeProduct({
      baseCode: 'VA05352', additionalSkus: ['VA05353'], variants: [],
      images: [{ fileId: 8, colorId: 2, sizeCode: 'FREESIZE', sortOrder: 0, file: { storageKey: 'skirt.jpg' } }],
    }));
    tx.productVariant.findMany.mockResolvedValueOnce([{
      id: 10, version: 1, colorId: 2, color: { name: 'Đen', hex: '#000000' },
      size: { name: 'Freesize' }, sizeCode: 'FREESIZE', sku: 'VA05353', price: null, isActive: false,
    }]);
    expect(await service.findAdminOne('1')).toMatchObject({
      baseCode: 'VA05352', additionalSkus: ['VA05353'],
      images: [{ sku: 'VA05353', sizeCode: 'FREESIZE' }],
      variants: [{ isActive: false }],
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();

    tx.$queryRaw.mockResolvedValue([{ id: 1 }]);
    tx.product.findMany.mockResolvedValue([]);
    tx.product.count.mockResolvedValue(0);

    tx.product.findUnique.mockResolvedValue(
      makeProduct(),
    );

    tx.product.findUniqueOrThrow.mockResolvedValue(
      makeProduct({ version: 3 }),
    );

    tx.product.findFirst.mockResolvedValue(null);

    tx.product.create.mockResolvedValue(
      makeProduct({ version: 1 }),
    );

    tx.product.updateMany.mockResolvedValue({
      count: 1,
    });

    tx.orderItem.count.mockResolvedValue(0);
    // Mock dành cho DELETE.
    tx.product.deleteMany.mockResolvedValue({
      count: 1,
    });

    tx.productVariant.count.mockResolvedValue(0);

    tx.category.findUnique.mockResolvedValue({
      id: 4,
    });

    tx.file.count.mockResolvedValue(0);

    tx.productImage.deleteMany.mockResolvedValue({
      count: 0,
    });

    tx.productImage.createMany.mockResolvedValue({
      count: 0,
    });

    tx.auditLog.create.mockResolvedValue({
      id: 1n,
    });

    service = new ProductsService(
      prisma as unknown as PrismaService,
      idempotency as unknown as IdempotencyService,
    );
  });

  const createDto: ProductCreateDto = {
    name: 'Áo sơ mi nữ',
    slug: 'ao-so-mi-nu',
    baseCode: 'ASM-001',
    categoryId: '4',
    price: 350000,
    description: 'Sản phẩm kiểm thử',
    productDetails: 'Chi tiết sản phẩm kiểm thử',
    imageFileIds: [],
    status: 'ACTIVE',
  };

  // ==========================================
  // GET PRODUCTS TESTS
  // ==========================================

  it('GET admin trả danh sách và pagination', async () => {
    const result = await service.listAdmin(1, 20);

    expect(result).toEqual({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
      },
    });
  });

  it('GET admin từ chối limit lớn hơn 100', async () => {
    await expect(
      service.listAdmin(1, 101),
    ).rejects.toBeInstanceOf(HttpException);
  });

  // ==========================================
  // POST PRODUCTS TESTS
  // ==========================================

  it('ADMIN được tạo sản phẩm và ghi AuditLog', async () => {
    const result = await service.create(
      createDto,
      'be02-unit-product-create-0001',
      admin,
    );

    expect(result.id).toBe('1');
    expect(result.price).toBe(350000);
    expect(result.productDetails).toBe('Chi tiết sản phẩm kiểm thử');

    expect(tx.product.create).toHaveBeenCalledTimes(1);
    expect(tx.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          productDetails: 'Chi tiết sản phẩm kiểm thử',
        }),
      }),
    );

    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 1,
        action: 'PRODUCT_CREATE',
        entityType: 'Product',
      }),
    });
  });

  it('STAFF được tạo sản phẩm với giá ban đầu', async () => {
    const result = await service.create(
      createDto,
      'be02-unit-product-create-0002',
      staff,
    );

    expect(result.price).toBe(350000);
    expect(tx.product.create).toHaveBeenCalledTimes(1);
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 2,
        action: 'PRODUCT_CREATE',
        entityType: 'Product',
      }),
    });
  });

  it('Tạo sản phẩm trùng slug hoặc baseCode trả 409', async () => {
    tx.product.findFirst.mockResolvedValue({
      id: 10,
      name: createDto.name,
      slug: createDto.slug,
      baseCode: createDto.baseCode,
    });

    await expect(
      service.create(
        createDto,
        'be02-unit-product-create-0003',
        admin,
      ),
    ).rejects.toMatchObject({
      status: 409,
      response: { details: [{ field: 'existingProductId', message: '10' }] },
    });

    expect(tx.product.create).not.toHaveBeenCalled();
  });

  // ==========================================
  // PATCH PRODUCTS TESTS
  // ==========================================

  it('STAFF sửa giá bị từ chối 403', async () => {
    const dto = {
      version: 2,
      price: 200000,
    } as ProductPatchDto;

    await expect(
      service.update('1', dto, staff),
    ).rejects.toMatchObject({
      status: 403,
    });

    expect(
      tx.product.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('STAFF được sửa nội dung, danh mục và ẩn sản phẩm', async () => {
    const dto = {
      version: 2,
      name: 'Áo sơ mi STAFF cập nhật',
      description: 'Mô tả mới',
      productDetails: 'Chi tiết mới',
      categoryId: '5',
      status: 'HIDDEN',
    } as ProductPatchDto;

    const result = await service.update(
      '1',
      dto,
      staff,
    );

    expect(result.version).toBe(3);

    expect(
      tx.product.updateMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 1,
          version: 2,
        },
        data: expect.objectContaining({
          name: 'Áo sơ mi STAFF cập nhật',
          description: 'Mô tả mới',
          productDetails: 'Chi tiết mới',
          categoryId: 5,
          status: 'HIDDEN',
        }),
      }),
    );

    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 2,
        action: 'PRODUCT_UPDATE',
      }),
    });
  });

  it('STAFF không được kích hoạt lại sản phẩm', async () => {
    await expect(
      service.update(
        '1',
        { version: 2, status: 'ACTIVE' } as ProductPatchDto,
        staff,
      ),
    ).rejects.toMatchObject({ status: 403 });

    expect(tx.product.updateMany).not.toHaveBeenCalled();
  });

  it('PATCH bằng version cũ trả 409', async () => {
    const dto = {
      version: 1,
      name: 'Tên mới',
    } as ProductPatchDto;

    await expect(
      service.update('1', dto, admin),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(
      tx.product.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('PATCH chỉ có version bị từ chối 400', async () => {
    const dto = {
      version: 2,
    } as ProductPatchDto;

    await expect(
      service.update('1', dto, admin),
    ).rejects.toMatchObject({
      status: 400,
    });

    expect(
      tx.product.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('ADMIN cập nhật DISCONTINUED thành công', async () => {
    tx.product.findUniqueOrThrow.mockResolvedValue(
      makeProduct({
        status: 'DISCONTINUED',
        version: 3,
      }),
    );

    const dto = {
      version: 2,
      status: 'DISCONTINUED',
    } as ProductPatchDto;

    const result = await service.update(
      '1',
      dto,
      admin,
    );

    expect(result.status).toBe('DISCONTINUED');
    expect(result.version).toBe(3);

    expect(
      tx.product.updateMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'DISCONTINUED',
        }),
      }),
    );
  });

  it('Không cho đổi baseCode khi đã có biến thể', async () => {
    tx.productVariant.count.mockResolvedValue(1);

    const dto = {
      version: 2,
      baseCode: 'ASM-NEW',
    } as ProductPatchDto;

    await expect(
      service.update('1', dto, admin),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(
      tx.product.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('PATCH bị xung đột version khi cập nhật đồng thời', async () => {
    tx.product.updateMany.mockResolvedValue({
      count: 0,
    });

    const dto = {
      version: 2,
      name: 'Cập nhật đồng thời',
    } as ProductPatchDto;

    await expect(
      service.update('1', dto, admin),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(
      tx.auditLog.create,
    ).not.toHaveBeenCalled();
  });

  // ==========================================
  // DELETE PRODUCTS TESTS
  // ==========================================

  it('DELETE: STAFF không được xóa sản phẩm', async () => {
    await expect(
      service.remove('1', '"2"', staff),
    ).rejects.toMatchObject({
      status: 403,
    });

    expect(
      tx.product.findUnique,
    ).not.toHaveBeenCalled();

    expect(
      tx.product.deleteMany,
    ).not.toHaveBeenCalled();

    expect(
      tx.auditLog.create,
    ).not.toHaveBeenCalled();
  });

  it('DELETE: thiếu If-Match trả 400', async () => {
    await expect(
      service.remove('1', undefined, admin),
    ).rejects.toMatchObject({
      status: 400,
    });

    expect(
      tx.product.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('DELETE: If-Match sai định dạng trả 400', async () => {
    await expect(
      service.remove('1', '2', admin),
    ).rejects.toMatchObject({
      status: 400,
    });

    expect(
      tx.product.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('DELETE: sản phẩm không tồn tại trả 404', async () => {
    tx.product.findUnique.mockResolvedValue(null);

    await expect(
      service.remove('999999', '"1"', admin),
    ).rejects.toMatchObject({
      status: 404,
    });

    expect(
      tx.product.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('DELETE: version không khớp trả 409', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct(),
    );

    await expect(
      service.remove('1', '"999"', admin),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(
      tx.product.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('DELETE: sản phẩm có SKU được xóa vĩnh viễn', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct({
        _count: {
          variants: 1,
          images: 0,
          wishlist: 0,
          reviews: 0,
        },
      }),
    );

    await expect(
      service.remove('1', '"2"', admin),
    ).resolves.toBeUndefined();

    expect(
      tx.product.deleteMany,
    ).toHaveBeenCalled();
  });

  it('DELETE: sản phẩm có ảnh được xóa vĩnh viễn', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct({
        _count: {
          variants: 0,
          images: 1,
          wishlist: 0,
          reviews: 0,
        },
      }),
    );

    await expect(
      service.remove('1', '"2"', admin),
    ).resolves.toBeUndefined();

    expect(
      tx.product.deleteMany,
    ).toHaveBeenCalled();
  });

  it('DELETE: sản phẩm có đánh giá được xóa vĩnh viễn', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct({
        _count: {
          variants: 0,
          images: 0,
          wishlist: 0,
          reviews: 1,
        },
      }),
    );

    await expect(
      service.remove('1', '"2"', admin),
    ).resolves.toBeUndefined();

    expect(
      tx.product.deleteMany,
    ).toHaveBeenCalled();
  });

  it('DELETE: sản phẩm có wishlist được xóa vĩnh viễn', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct({
        _count: {
          variants: 0,
          images: 0,
          wishlist: 1,
          reviews: 0,
        },
      }),
    );

    await expect(
      service.remove('1', '"2"', admin),
    ).resolves.toBeUndefined();

    expect(
      tx.product.deleteMany,
    ).toHaveBeenCalled();
  });

  it('DELETE: sản phẩm có ratingStats được xóa vĩnh viễn', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct({
        ratingStats: {
          productId: 1,
        },
      }),
    );

    await expect(
      service.remove('1', '"2"', admin),
    ).resolves.toBeUndefined();

    expect(
      tx.product.deleteMany,
    ).toHaveBeenCalled();
  });

  it('DELETE: keeps products referenced by order history', async () => {
    tx.product.findUnique.mockResolvedValue(makeDeletableProduct());
    tx.orderItem.count.mockResolvedValue(1);
    await expect(service.remove('1', '"2"', admin)).rejects.toMatchObject({ status: 409 });
    expect(tx.product.deleteMany).not.toHaveBeenCalled();
    expect(tx.inventory.deleteMany).not.toHaveBeenCalled();
  });

  it('DELETE: removes inventory dependencies and keeps the shared size chart', async () => {
    tx.product.findUnique.mockResolvedValue(makeDeletableProduct({ sizeChartId: 1 }));
    await service.remove('1', '"2"', admin);
    expect(tx.inventoryMovement.deleteMany).toHaveBeenCalledWith({ where: { variant: { productId: 1 } } });
    expect(tx.inventory.deleteMany).toHaveBeenCalledWith({ where: { variant: { productId: 1 } } });
    expect(tx.cartItem.deleteMany).toHaveBeenCalled();
    expect(tx.pendingInventoryEffect.deleteMany).toHaveBeenCalled();
    expect(tx.product.deleteMany).toHaveBeenCalledWith({ where: { id: 1, version: 2 } });
  });

  it('DELETE: ADMIN xóa thành công và ghi AuditLog', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct(),
    );

    await expect(
      service.remove('1', '"2"', admin),
    ).resolves.toBeUndefined();

    expect(
      tx.product.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        id: 1,
        version: 2,
      },
    });

    expect(
      tx.auditLog.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 1,
        action: 'PRODUCT_DELETE',
        entityType: 'Product',
        entityId: '1',
        before: expect.objectContaining({
          name: 'Áo sơ mi nữ',
          version: 2,
        }),
        after: {
          deleted: true,
          permanent: true,
        },
      }),
    });

    expect(
      transaction,
    ).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }),
    );
  });

  it('DELETE: xung đột khi deleteMany trả count 0', async () => {
    tx.product.findUnique.mockResolvedValue(
      makeDeletableProduct(),
    );

    tx.product.deleteMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.remove('1', '"2"', admin),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(
      tx.auditLog.create,
    ).not.toHaveBeenCalled();
  });

  describe('BE-02 Product Images', () => {
    it('keeps a shared image code without assigning it to a size', async () => {
      tx.file.count.mockResolvedValueOnce(1);
      tx.color.count.mockResolvedValueOnce(1);
      const image = { fileId: 10, colorId: 2, imageCode: 'DA06860', sortOrder: 0 };
      tx.product.create.mockResolvedValueOnce(makeProduct({
        variants: [],
        images: [{ ...image, sizeCode: null, file: { storageKey: 'dress.jpg' } }],
      }));

      const result = await service.create({
        ...createDto,
        imageFileIds: undefined,
        additionalSkus: ['DA06860'],
        images: [{ fileId: '10', colorId: '2', sku: 'da06860' }],
      }, 'be02-product-image-shared', admin);

      expect(tx.product.create.mock.calls[0][0].data.images.create).toEqual([image]);
      expect(result.images[0]).toMatchObject({ sku: 'DA06860' });
      expect(result.images[0].sizeCode).toBeUndefined();
    });

    it('ADMIN can create product with ordered PRODUCT images', async () => {
      tx.file.count.mockResolvedValueOnce(2);

      tx.product.create.mockResolvedValueOnce(
        makeProduct({
          version: 1,
          images: [
            {
              fileId: 10,
              colorId: null,
              sortOrder: 0,
              file: { storageKey: 'product-10.jpg' },
            },
            {
              fileId: 20,
              colorId: null,
              sortOrder: 1,
              file: { storageKey: 'product-20.jpg' },
            },
          ],
        }),
      );

      const result = await service.create(
        {
          ...createDto,
          imageFileIds: ['10', '20'],
        },
        'be02-product-images-create',
        admin,
      );

      expect(tx.file.count).toHaveBeenCalledWith({
        where: {
          id: { in: [10, 20] },
          purpose: 'PRODUCT',
        },
      });

      expect(tx.product.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            images: {
              create: [
                { fileId: 10, colorId: null, sortOrder: 0 },
                { fileId: 20, colorId: null, sortOrder: 1 },
              ],
            },
          }),
        }),
      );

      expect(result.imageFileIds).toEqual(['10', '20']);
    });

    it('rejects missing or wrong-purpose images on create', async () => {
      tx.file.count.mockResolvedValueOnce(0);

      await expect(
        service.create(
          {
            ...createDto,
            imageFileIds: ['99'],
          },
          'be02-invalid-product-image',
          admin,
        ),
      ).rejects.toMatchObject({
        status: 400,
      });

      expect(tx.file.count).toHaveBeenCalledWith({
        where: {
          id: { in: [99] },
          purpose: 'PRODUCT',
        },
      });

      expect(tx.product.create).not.toHaveBeenCalled();
      expect(tx.auditLog.create).not.toHaveBeenCalled();
    });

    it('rejects duplicate image IDs', async () => {
      await expect(
        service.create(
          {
            ...createDto,
            imageFileIds: ['10', '10'],
          },
          'be02-duplicate-product-images',
          admin,
        ),
      ).rejects.toMatchObject({
        status: 400,
      });

      expect(tx.product.create).not.toHaveBeenCalled();
    });

    it('STAFF can replace product images in order', async () => {
      tx.file.count.mockResolvedValueOnce(2);

      tx.product.findUniqueOrThrow.mockResolvedValueOnce(
        makeProduct({
          version: 3,
          images: [
            {
              fileId: 20,
              colorId: null,
              sortOrder: 0,
              file: { storageKey: 'product-20.jpg' },
            },
            {
              fileId: 10,
              colorId: null,
              sortOrder: 1,
              file: { storageKey: 'product-10.jpg' },
            },
          ],
        }),
      );

      const result = await service.update(
        '1',
        {
          version: 2,
          imageFileIds: ['20', '10'],
        },
        staff,
      );

      expect(tx.file.count).toHaveBeenCalledWith({
        where: {
          id: { in: [20, 10] },
          purpose: 'PRODUCT',
        },
      });

      expect(tx.productImage.deleteMany).toHaveBeenCalledWith({
        where: { productId: 1 },
      });

      expect(tx.productImage.createMany).toHaveBeenCalledWith({
        data: [
          { productId: 1, fileId: 20, colorId: null, sortOrder: 0 },
          { productId: 1, fileId: 10, colorId: null, sortOrder: 1 },
        ],
      });

      expect(result.imageFileIds).toEqual(['20', '10']);
      expect(result.version).toBe(3);
      expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    });

    it('rejects wrong-purpose images before updating product', async () => {
      tx.file.count.mockResolvedValueOnce(0);

      await expect(
        service.update(
          '1',
          {
            version: 2,
            imageFileIds: ['99'],
          },
          staff,
        ),
      ).rejects.toMatchObject({
        status: 400,
      });

      expect(tx.product.updateMany).not.toHaveBeenCalled();
      expect(tx.productImage.deleteMany).not.toHaveBeenCalled();
      expect(tx.productImage.createMany).not.toHaveBeenCalled();
      expect(tx.auditLog.create).not.toHaveBeenCalled();
    });

    it('allows clearing all product images', async () => {
      await service.update(
        '1',
        {
          version: 2,
          imageFileIds: [],
        },
        admin,
      );

      expect(tx.productImage.deleteMany).toHaveBeenCalledWith({
        where: { productId: 1 },
      });

      expect(tx.productImage.createMany).not.toHaveBeenCalled();
      expect(tx.file.count).not.toHaveBeenCalled();
    });
  });

});
