import { UserAddressesService } from '../../../../src/modules/auth/profile/user-addresses.service';

describe('UserAddressesService', () => {
  it('returns only the current user addresses with IDs serialized as strings', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 12,
        recipientName: 'Nguyễn An',
        phone: '0901234567',
        addressLine: '12 Nguyễn Trãi',
        isDefault: true,
      },
    ]);
    const service = new UserAddressesService({ userAddress: { findMany } } as never);

    await expect(service.listForUser(7)).resolves.toEqual([
      {
        id: '12',
        recipientName: 'Nguyễn An',
        phone: '0901234567',
        addressLine: '12 Nguyễn Trãi',
        isDefault: true,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 7 },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        recipientName: true,
        phone: true,
        addressLine: true,
        isDefault: true,
      },
    });
  });
});

describe('Address changes', () => {
  const input = { recipientName: 'An', phone: '0901234567', addressLine: '12 Nguyễn Trãi' };
  function setup(rows: { id: number; isDefault: boolean }[]) {
    const userAddress = {
      findMany: jest.fn().mockResolvedValue(rows),
      create: jest.fn().mockResolvedValue({ id: 12 }),
      update: jest.fn().mockResolvedValue({ id: 10 }),
      updateMany: jest.fn(),
      delete: jest.fn(),
    };
    const tx = { userAddress, $queryRaw: jest.fn() };
    const service = new UserAddressesService({
      $transaction: (fn: (db: typeof tx) => unknown) => fn(tx),
    } as never);
    return { service, userAddress };
  }

  it('sets the first address as default', async () => {
    const { service, userAddress } = setup([]);
    await service.change(7, { action: 'create', input });
    expect(userAddress.create).toHaveBeenCalledWith({ data: { ...input, userId: 7 } });
    expect(userAddress.update).toHaveBeenCalledWith({ where: { userId: 7, id: 12 }, data: { isDefault: true } });
  });

  it('changes only the owner’s default', async () => {
    const { service, userAddress } = setup([{ id: 10, isDefault: true }, { id: 12, isDefault: false }]);
    await service.change(7, { action: 'default', id: 12 });
    expect(userAddress.updateMany).toHaveBeenCalledWith({ where: { userId: 7, isDefault: true }, data: { isDefault: false } });
    expect(userAddress.update).toHaveBeenCalledWith({ where: { userId: 7, id: 12 }, data: { isDefault: true } });
  });

  it('preserves the default when editing the address', async () => {
    const { service, userAddress } = setup([{ id: 10, isDefault: true }]);
    await service.change(7, { action: 'edit', id: 10, input });
    expect(userAddress.update).toHaveBeenCalledWith({ where: { id: 10, userId: 7 }, data: input });
    expect(userAddress.updateMany).not.toHaveBeenCalled();
  });

  it('promotes another address when deleting the default', async () => {
    const { service, userAddress } = setup([{ id: 10, isDefault: true }, { id: 12, isDefault: false }]);
    await service.change(7, { action: 'delete', id: 10 });
    expect(userAddress.delete).toHaveBeenCalledWith({ where: { userId: 7, id: 10 } });
    expect(userAddress.update).toHaveBeenCalledWith({ where: { userId: 7, id: 12 }, data: { isDefault: true } });
  });

  it.each(['edit', 'default', 'delete'] as const)('rejects %s for another owner', async action => {
    const { service, userAddress } = setup([{ id: 10, isDefault: true }]);
    await expect(service.change(7, { action, id: 99, input })).rejects.toMatchObject({ status: 404 });
    expect(userAddress.delete).not.toHaveBeenCalled();
    expect(userAddress.updateMany).not.toHaveBeenCalled();
    expect(userAddress.update).not.toHaveBeenCalled();
  });
});
