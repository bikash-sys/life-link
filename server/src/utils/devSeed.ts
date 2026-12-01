import { facilityService } from '../services/facility.service.js';
import { inventoryService } from '../services/inventory.service.js';
import { userService } from '../services/user.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { hashPassword } from './password.util.js';
import { RequestService } from '../services/request.service.js';

/**
 * Seeds starter demonstration data ONLY when running the API server in development/runtime
 * and the database/stores are empty. Never runs during unit test suites.
 */
export async function seedDevelopmentDataIfEmpty(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  try {
    // 1. Ensure predefined admin account exists
    const admin = await userService.bootstrapAdminAccount();

    // 2. Check if facilities already exist (avoid duplicating records)
    const existingFacilities = await facilityService.listFacilities({ page: 1, limit: 5 });
    let mercyHospitalId = existingFacilities.data[0]?.id;

    if (existingFacilities.pagination.total === 0) {
      const centralBloodBank = await facilityService.createFacility(
        {
          name: 'City Central Blood Bank',
          facilityType: 'BLOOD_BANK',
          address: '120 Lifeline Avenue',
          city: 'Metropolis',
          state: 'Central',
          postalCode: '10001',
          contactPhone: '+1-555-0101',
          contactEmail: 'central@lifelink.org',
          isVerified: true,
          managerUserId: null,
        },
        { id: admin.id, email: admin.email, role: 'ADMIN' }
      );

      const mercyHospital = await facilityService.createFacility(
        {
          name: 'Mercy General Hospital',
          facilityType: 'HOSPITAL',
          address: '450 Medical Center Blvd',
          city: 'Metropolis',
          state: 'Central',
          postalCode: '10002',
          contactPhone: '+1-555-7788',
          contactEmail: 'contact@mercygeneral.org',
          isVerified: true,
          managerUserId: null,
        },
        { id: admin.id, email: admin.email, role: 'ADMIN' }
      );

      const pharmacyHub = await facilityService.createFacility(
        {
          name: 'Metro Essential Pharmacy Hub',
          facilityType: 'PHARMACY',
          address: '88 Clinical Plaza',
          city: 'Riverdale',
          state: 'Central',
          postalCode: '10005',
          contactPhone: '+1-555-0399',
          contactEmail: 'pharmacy@lifelink.org',
          isVerified: true,
          managerUserId: null,
        },
        { id: admin.id, email: admin.email, role: 'ADMIN' }
      );

      mercyHospitalId = mercyHospital.id;

      // Seed demo Hospital & Normal User accounts matching LoginPage Quick Fill
      const existingHospital = await userRepository.findByEmail('contact@mercygeneral.org');
      if (!existingHospital) {
        await userRepository.create({
          email: 'contact@mercygeneral.org',
          passwordHash: hashPassword('HospitalSecret2026!'),
          fullName: 'Mercy General Hospital',
          phone: '+1-555-7788',
          role: 'HOSPITAL',
          facilityId: mercyHospital.id,
          hospitalName: 'Mercy General Hospital',
          contactPerson: 'Dr. Sarah Connor',
          address: '450 Medical Center Blvd, Metropolis',
          approvalStatus: 'APPROVED',
          rejectionReason: null,
        });
      }

      const existingDonor = await userRepository.findByEmail('donor.jane@example.com');
      let donorUserId = existingDonor?.id;
      if (!existingDonor) {
        const donor = await userRepository.create({
          email: 'donor.jane@example.com',
          passwordHash: hashPassword('SecurePassword123!'),
          fullName: 'Jane Doe',
          phone: '+1-555-0188',
          role: 'USER',
          facilityId: null,
          hospitalName: null,
          contactPerson: null,
          address: null,
          approvalStatus: 'APPROVED',
          rejectionReason: null,
        });
        donorUserId = donor.id;
      }

      // 3. Seed realistic blood batches if empty
      const existingBlood = await inventoryService.listBloodInventory({ page: 1, limit: 5 });
      const components = await inventoryService.listBloodComponents();
      const prbcId = components.find((c) => c.code === 'PRBC')?.id || components[0]?.id;
      const pltId = components.find((c) => c.code === 'PLATELETS')?.id || prbcId;
      const ffpId = components.find((c) => c.code === 'FFP')?.id || prbcId;

      if (existingBlood.pagination.total === 0 && prbcId) {
        const daysFromNow = (days: number) => {
          const d = new Date();
          d.setDate(d.getDate() + days);
          return d.toISOString().slice(0, 10);
        };

        const starterBloodBatches: Array<{
          facilityId: string;
          componentId: string;
          bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
          batchNumber: string;
          totalUnits: number;
          collectionDate: string;
          expiryDate: string;
          storageLocation: string;
        }> = [
          {
            facilityId: centralBloodBank.id,
            componentId: prbcId,
            bloodGroup: 'O+',
            batchNumber: 'BLD-2026-PRBC-0101',
            totalUnits: 68,
            collectionDate: daysFromNow(-6),
            expiryDate: daysFromNow(36),
            storageLocation: 'Cold Vault 1 — Shelf A-01',
          },
          {
            facilityId: centralBloodBank.id,
            componentId: prbcId,
            bloodGroup: 'O-',
            batchNumber: 'BLD-2026-PRBC-0102',
            totalUnits: 14,
            collectionDate: daysFromNow(-4),
            expiryDate: daysFromNow(38),
            storageLocation: 'Cold Vault 1 — Shelf A-02',
          },
          {
            facilityId: mercyHospital.id,
            componentId: prbcId,
            bloodGroup: 'A+',
            batchNumber: 'BLD-2026-PRBC-0104',
            totalUnits: 54,
            collectionDate: daysFromNow(-8),
            expiryDate: daysFromNow(34),
            storageLocation: 'Blood Bank Unit 2 — Bay B',
          },
          {
            facilityId: mercyHospital.id,
            componentId: pltId,
            bloodGroup: 'B+',
            batchNumber: 'BLD-2026-PLT-0103',
            totalUnits: 28,
            collectionDate: daysFromNow(-1),
            expiryDate: daysFromNow(4),
            storageLocation: 'Platelet Agitator Rack 1',
          },
          {
            facilityId: centralBloodBank.id,
            componentId: ffpId,
            bloodGroup: 'AB-',
            batchNumber: 'BLD-2026-FFP-0105',
            totalUnits: 9,
            collectionDate: daysFromNow(-20),
            expiryDate: daysFromNow(345),
            storageLocation: 'Ultra-Low Freezer F-03',
          },
        ];

        for (const batch of starterBloodBatches) {
          await inventoryService.createBloodBatch(
            { ...batch, reservedUnits: 0, status: 'AVAILABLE' },
            {
              id: admin.id,
              email: admin.email,
              role: 'ADMIN',
            }
          );
        }
      }

      // 4. Seed realistic medicine batches if empty
      const existingMeds = await inventoryService.listMedicineInventory({ page: 1, limit: 5 });
      const medCatalog = await inventoryService.listMedicines({ page: 1, limit: 10 });
      if (existingMeds.pagination.total === 0 && medCatalog.data.length > 0) {
        const daysFromNow = (days: number) => {
          const d = new Date();
          d.setDate(d.getDate() + days);
          return d.toISOString().slice(0, 10);
        };

        const medConfigs = [
          { idx: 0, facilityId: pharmacyHub.id, batchNumber: 'MED-2026-PARA-01', totalUnits: 320, days: 240, loc: 'Pharmacy Rack P-01' },
          { idx: 1, facilityId: pharmacyHub.id, batchNumber: 'MED-2026-AMOX-02', totalUnits: 22, days: 120, loc: 'Antibiotic Shelf A-04' },
          { idx: 2, facilityId: mercyHospital.id, batchNumber: 'MED-2026-EPIN-03', totalUnits: 12, days: 45, loc: 'ER Crash Cart Vault' },
          { idx: 3, facilityId: mercyHospital.id, batchNumber: 'MED-2026-NSIV-04', totalUnits: 180, days: 300, loc: 'IV Fluid Bay 2' },
          { idx: 4, facilityId: centralBloodBank.id, batchNumber: 'MED-2026-INSL-05', totalUnits: 55, days: 6, loc: 'Cold Storage 2-8°C Bin C' },
        ];

        for (const cfg of medConfigs) {
          const med = medCatalog.data[cfg.idx];
          if (med) {
            await inventoryService.createMedicineBatch(
              {
                facilityId: cfg.facilityId,
                medicineId: med.id,
                batchNumber: cfg.batchNumber,
                totalUnits: cfg.totalUnits,
                reservedUnits: 0,
                expiryDate: daysFromNow(cfg.days),
                storageLocation: cfg.loc,
                status: 'AVAILABLE',
              },
              { id: admin.id, email: admin.email, role: 'ADMIN' }
            );
          }
        }
      }

      // 5. Seed one initial requisition if requests store empty and donorUserId exists
      if (donorUserId && mercyHospitalId && prbcId) {
        const reqService = new RequestService();
        const existingReqs = await reqService.listRequests(
          { page: 1, limit: 5 },
          { id: admin.id, email: admin.email, role: 'ADMIN' }
        );
        if (existingReqs.pagination.total === 0) {
          await reqService.createRequest(
            {
              requestType: 'BLOOD',
              facilityId: mercyHospitalId,
              bloodGroup: 'A+',
              bloodComponentId: prbcId,
              componentId: prbcId,
              quantity: 2,
              urgency: 'URGENT',
              clinicalNotes: 'Scheduled surgical blood reserve check',
            },
            { id: donorUserId, email: 'donor.jane@example.com', role: 'USER' }
          );
        }
      }
    }

    console.log('[LifeLink Seed] Starter network data verified.');
  } catch (err) {
    console.warn('[LifeLink Seed] Skipped or deferred starter seed:', err instanceof Error ? err.message : err);
  }
}
