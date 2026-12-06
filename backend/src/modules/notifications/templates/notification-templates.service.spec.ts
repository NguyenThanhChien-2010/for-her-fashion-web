import { NotificationTemplatesService } from './notification-templates.service';

describe('NotificationTemplatesService', () => {
  const template = {
    id: 1,
    code: 'ORDER_CONFIRMED',
    name: 'Xác nhận đơn hàng',
    subject: 'Đơn {{orderCode}}',
    body: 'Xin chào {{customerName}}',
    variables: [
      { key: 'orderCode', label: 'Mã đơn hàng' },
      { key: 'customerName', label: 'Tên khách hàng' },
    ],
    isActive: true,
    version: 3,
    updatedAt: new Date(),
  };

  function fixture() {
    const tx = {
      notificationTemplate: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(template)
          .mockResolvedValue({ ...template, version: 4 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      notificationTemplateVersion: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      notificationTemplate: {
        findUnique: jest.fn().mockResolvedValue(template),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    return { service: new NotificationTemplatesService(prisma as never), tx };
  }

  it('renders preview with server-controlled example values', async () => {
    const { service } = fixture();
    await expect(
      service.preview('1', {
        subject: 'Đơn {{orderCode}}',
        body: 'Xin chào {{customerName}}',
      }),
    ).resolves.toEqual({
      subject: 'Đơn FH-example',
      body: 'Xin chào Khách minh họa',
    });
  });

  it('rejects variables outside the template allow-list', async () => {
    const { service } = fixture();
    await expect(
      service.preview('1', { subject: '{{secret}}', body: 'Nội dung' }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('creates a new immutable version using optimistic locking', async () => {
    const { service, tx } = fixture();
    const result = await service.update(
      '1',
      { version: 3, subject: 'Đơn {{orderCode}}', body: 'Chào {{customerName}}' },
      9,
    );
    expect(result.version).toBe(4);
    expect(tx.notificationTemplate.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1, version: 3 } }),
    );
    expect(tx.notificationTemplateVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ version: 4, createdBy: 9 }) }),
    );
  });
});
