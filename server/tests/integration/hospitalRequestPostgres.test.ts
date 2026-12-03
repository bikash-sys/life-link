import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { getPrismaClient } from '../../src/db/prisma.js';
import { signToken } from '../../src/utils/jwt.util.js';
import app from '../../src/app.js';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('PostgreSQL Integration — Hospital Request Approval, Locking & Reservation', () => {
  const prevDriver = process.env.STORAGE_DRIVER;
  const prisma = getPrismaClient();

  const tag = randomUUID().slice(0, 8);
  const patientUserId = randomUUID();
  const hospAUserId = randomUUID();
  const hospBUserId = randomUUID();
  const facAId = randomUUID();
  const facBId = randomUUID();
  const bloodBatchAId = randomUUID();
  const bloodBatchBId = randomUUID();
  const medBatchAId = randomUUID();
  const medicineId = randomUUID();
  let componentId = '';

  const createdRequestIds: string[] = [];

  let patientToken: string;
  let hospAToken: string;
  let hospBToken: string;

  beforeAll(async () => {
    process.env.STORAGE_DRIVER = 'postgres';

    const comp = await prisma.bloodComponent.findFirst();
    if (!comp) {
      throw new Error('Expected at least one BloodComponent in PostgreSQL');
    }
    componentId = comp.id;

    await prisma.user.createMany({
      data: [
        {
          id: patientUserId,
          email: `pg-patient-${tag}@test.local`,
          passwordHash: 'hash',
          fullName: `PG Patient ${tag}`,
          phone: '+91-9000000001',
          city: 'Bengaluru',
          role: 'USER',
          approvalStatus: 'APPROVED',
        },
        {
          id: hospAUserId,
          email: `pg-hospa-${tag}@test.local`,
          passwordHash: 'hash',
          fullName: `PG Hosp A ${tag}`,
          phone: '+91-9000000002',
          city: 'Bengaluru',
          role: 'HOSPITAL',
          hospitalName: `PG Hospital A ${tag}`,
          approvalStatus: 'APPROVED',
        },
        {
          id: hospBUserId,
          email: `pg-hospb-${tag}@test.local`,
          passwordHash: 'hash',
          fullName: `PG Hosp B ${tag}`,
          phone: '+91-9000000003',
          city: 'Mumbai',
          role: 'HOSPITAL',
          hospitalName: `PG Hospital B ${tag}`,
          approvalStatus: 'APPROVED',
        },
      ],
    });

    await prisma.facility.createMany({
      data: [
        {
          id: facAId,
          name: `PG Hospital A ${tag}`,
          facilityType: 'HOSPITAL',
          address: '100 Test Rd',
          city: 'Bengaluru',
          state: 'Karnataka',
          contactPhone: '+91-80-99990001',
          managerUserId: hospAUserId,
          isVerified: true,
        },
        {
          id: facBId,
          name: `PG Hospital B ${tag}`,
          facilityType: 'HOSPITAL',
          address: '200 Test Rd',
          city: 'Mumbai',
          state: 'Maharashtra',
          contactPhone: '+91-22-99990002',
          managerUserId: hospBUserId,
          isVerified: true,
        },
      ],
    });

    await prisma.user.update({ where: { id: hospAUserId }, data: { facilityId: facAId } });
    await prisma.user.update({ where: { id: hospBUserId }, data: { facilityId: facBId } });

    await prisma.medicine.create({
      data: {
        id: medicineId,
        name: `PGTestMed-${tag}`,
        genericName: 'Paracetamol',
        dosageForm: 'TABLET',
        strength: '500mg',
        category: 'ANALGESIC',
      },
    });

    await prisma.bloodInventory.createMany({
      data: [
        {
          id: bloodBatchAId,
          facilityId: facAId,
          componentId,
          bloodGroup: 'O_POS',
          batchNumber: `PG-BLD-A-${tag}`,
          totalUnits: 6,
          reservedUnits: 0,
          collectionDate: new Date('2026-01-01'),
          expiryDate: new Date('2099-12-31'),
          status: 'AVAILABLE',
        },
        {
          id: bloodBatchBId,
          facilityId: facBId,
          componentId,
          bloodGroup: 'O_POS',
          batchNumber: `PG-BLD-B-${tag}`,
          totalUnits: 6,
          reservedUnits: 0,
          collectionDate: new Date('2026-01-01'),
          expiryDate: new Date('2099-12-31'),
          status: 'AVAILABLE',
        },
      ],
    });

    await prisma.medicineInventory.create({
      data: {
        id: medBatchAId,
        facilityId: facAId,
        medicineId,
        batchNumber: `PG-MED-A-${tag}`,
        totalUnits: 8,
        reservedUnits: 0,
        expiryDate: new Date('2099-12-31'),
        status: 'AVAILABLE',
      },
    });

    patientToken = signToken({
      id: patientUserId,
      email: `pg-patient-${tag}@test.local`,
      fullName: `PG Patient ${tag}`,
      city: 'Bengaluru',
      role: 'USER',
      facilityId: null,
      hospitalName: null,
      approvalStatus: 'APPROVED',
    });

    hospAToken = signToken({
      id: hospAUserId,
      email: `pg-hospa-${tag}@test.local`,
      role: 'HOSPITAL',
      facilityId: facAId,
      hospitalName: `PG Hospital A ${tag}`,
      approvalStatus: 'APPROVED',
    });

    hospBToken = signToken({
      id: hospBUserId,
      email: `pg-hospb-${tag}@test.local`,
      role: 'HOSPITAL',
      facilityId: facBId,
      hospitalName: `PG Hospital B ${tag}`,
      approvalStatus: 'APPROVED',
    });
  }, 30000);

  afterAll(async () => {
    try {
      if (createdRequestIds.length > 0) {
        const items = await prisma.requestItem.findMany({
          where: { requestId: { in: createdRequestIds } },
          select: { id: true },
        });
        const itemIds = items.map((i) => i.id);
        if (itemIds.length > 0) {
          await prisma.inventoryReservation.deleteMany({ where: { requestItemId: { in: itemIds } } });
        }
        await prisma.requestStatusHistory.deleteMany({ where: { requestId: { in: createdRequestIds } } });
        await prisma.requestItem.deleteMany({ where: { requestId: { in: createdRequestIds } } });
        await prisma.auditLog.deleteMany({ where: { entityId: { in: createdRequestIds } } });
        await prisma.request.deleteMany({ where: { id: { in: createdRequestIds } } });
      }
      await prisma.bloodInventory.deleteMany({ where: { id: { in: [bloodBatchAId, bloodBatchBId] } } });
      await prisma.medicineInventory.deleteMany({ where: { id: medBatchAId } });
      await prisma.medicine.deleteMany({ where: { id: medicineId } });
      await prisma.user.updateMany({
        where: { id: { in: [hospAUserId, hospBUserId] } },
        data: { facilityId: null },
      });
      await prisma.facility.deleteMany({ where: { id: { in: [facAId, facBId] } } });
      await prisma.user.deleteMany({ where: { id: { in: [patientUserId, hospAUserId, hospBUserId] } } });
    } finally {
      process.env.STORAGE_DRIVER = prevDriver;
      await prisma.$disconnect();
    }
  }, 30000);

  it('executes concurrent approvals atomically in PostgreSQL, enforces ownership, and fulfils reserved blood stock', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        requestType: 'BLOOD',
        facilityId: facAId,
        bloodGroup: 'O+',
        bloodComponentId: componentId,
        quantity: 3,
        requestScope: 'NATIONWIDE',
        urgency: 'CRITICAL',
      });
    expect(createRes.status).toBe(201);
    const reqId = createRes.body.data.id as string;
    createdRequestIds.push(reqId);

    // Concurrent approval race against real PostgreSQL with FOR UPDATE row lock
    const [resA, resB] = await Promise.all([
      request(app).patch(`/api/requests/${reqId}/approve`).set('Authorization', `Bearer ${hospAToken}`).send({}),
      request(app).patch(`/api/requests/${reqId}/approve`).set('Authorization', `Bearer ${hospBToken}`).send({}),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winnerIsA = resA.status === 200;
    const winnerToken = winnerIsA ? hospAToken : hospBToken;
    const loserToken = winnerIsA ? hospBToken : hospAToken;
    const winnerFacId = winnerIsA ? facAId : facBId;
    const winnerBatchId = winnerIsA ? bloodBatchAId : bloodBatchBId;
    const loserBatchId = winnerIsA ? bloodBatchBId : bloodBatchAId;

    // Verify winner batch has 3 reservedUnits and loser batch has 0 reservedUnits
    const winnerBatch = await prisma.bloodInventory.findUniqueOrThrow({ where: { id: winnerBatchId } });
    const loserBatch = await prisma.bloodInventory.findUniqueOrThrow({ where: { id: loserBatchId } });
    expect(winnerBatch.reservedUnits).toBe(3);
    expect(loserBatch.reservedUnits).toBe(0);

    // Loser cannot fulfil -> 403
    const loserFulfil = await request(app)
      .patch(`/api/requests/${reqId}/fulfil`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ batchId: winnerBatchId, quantity: 3 });
    expect(loserFulfil.status).toBe(403);

    // Winner fulfils from its reserved batch -> 200, totalUnits=3, reservedUnits=0
    const winnerFulfil = await request(app)
      .patch(`/api/requests/${reqId}/fulfil`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ batchId: winnerBatchId, quantity: 3 });
    expect(winnerFulfil.status).toBe(200);
    expect(winnerFulfil.body.data.status).toBe('FULFILLED');
    expect(winnerFulfil.body.data.facilityId).toBe(winnerFacId);

    const afterFulfil = await prisma.bloodInventory.findUniqueOrThrow({ where: { id: winnerBatchId } });
    expect(afterFulfil.totalUnits).toBe(3);
    expect(afterFulfil.reservedUnits).toBe(0);
  }, 30000);

  it('approves medicine request in PostgreSQL and releases reservedUnits on cancel', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        requestType: 'MEDICINE',
        facilityId: facBId,
        medicineId,
        quantity: 4,
        requestScope: 'NATIONWIDE',
        urgency: 'NORMAL',
      });
    expect(createRes.status).toBe(201);
    const reqId = createRes.body.data.id as string;
    createdRequestIds.push(reqId);

    const approveRes = await request(app)
      .patch(`/api/requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({ notes: 'Approved by Hospital A' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.facilityId).toBe(facAId);

    const afterApprove = await prisma.medicineInventory.findUniqueOrThrow({ where: { id: medBatchAId } });
    expect(afterApprove.reservedUnits).toBe(4);

    const cancelRes = await request(app)
      .patch(`/api/requests/${reqId}/cancel`)
      .set('Authorization', `Bearer ${hospAToken}`)
      .send({ notes: 'Cancelled by Hospital A' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    const afterCancel = await prisma.medicineInventory.findUniqueOrThrow({ where: { id: medBatchAId } });
    expect(afterCancel.reservedUnits).toBe(0);
    expect(afterCancel.totalUnits).toBe(8);
  }, 30000);
});
