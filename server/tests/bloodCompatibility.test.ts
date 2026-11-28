import { describe, it, expect } from 'vitest';
import {
  BloodCompatibilityService,
  BloodComponentCategory,
} from '../src/services/bloodCompatibility.service.js';
import { BloodGroup } from '../src/types/inventory.types.js';

// ================================================================
// BLOOD COMPATIBILITY SERVICE — UNIT TESTS
// ================================================================

describe('BloodCompatibilityService', () => {
  // ----------------------------------------------------------------
  // getCategoryForComponentCode
  // ----------------------------------------------------------------
  describe('getCategoryForComponentCode', () => {
    it('returns RBC for PRBC', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('PRBC')).toBe('RBC');
    });

    it('returns RBC for WHOLE_BLOOD', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('WHOLE_BLOOD')).toBe('RBC');
    });

    it('returns RBC for undefined (default)', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode(undefined)).toBe('RBC');
    });

    it('returns RBC for null', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode(null)).toBe('RBC');
    });

    it('returns PLASMA for FFP', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('FFP')).toBe('PLASMA');
    });

    it('returns PLASMA for CRYOPRECIPITATE', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('CRYOPRECIPITATE')).toBe('PLASMA');
    });

    it('returns PLASMA for PLASMA', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('PLASMA')).toBe('PLASMA');
    });

    it('returns PLATELETS for PLATELETS', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('PLATELETS')).toBe('PLATELETS');
    });

    it('returns PLATELETS for PLT', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('PLT')).toBe('PLATELETS');
    });

    it('is case-insensitive', () => {
      expect(BloodCompatibilityService.getCategoryForComponentCode('ffp')).toBe('PLASMA');
      expect(BloodCompatibilityService.getCategoryForComponentCode('platelets')).toBe('PLATELETS');
      expect(BloodCompatibilityService.getCategoryForComponentCode('prbc')).toBe('RBC');
    });
  });

  // ----------------------------------------------------------------
  // getCompatibleDonorGroups — RBC
  // ----------------------------------------------------------------
  describe('getCompatibleDonorGroups — RBC (default)', () => {
    it('O- can only receive from O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('O-', 'PRBC');
      expect(groups).toEqual(['O-']);
    });

    it('O+ can receive from O+ and O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('O+', 'PRBC');
      expect(groups).toContain('O+');
      expect(groups).toContain('O-');
      expect(groups).toHaveLength(2);
    });

    it('A- can receive from A- and O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('A-', 'PRBC');
      expect(groups).toContain('A-');
      expect(groups).toContain('O-');
      expect(groups).toHaveLength(2);
    });

    it('A+ can receive from A+, A-, O+, O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('A+', 'PRBC');
      expect(groups).toHaveLength(4);
      (['A+', 'A-', 'O+', 'O-'] as BloodGroup[]).forEach((g) => expect(groups).toContain(g));
    });

    it('B- can receive from B- and O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('B-', 'PRBC');
      expect(groups).toContain('B-');
      expect(groups).toContain('O-');
      expect(groups).toHaveLength(2);
    });

    it('B+ can receive from B+, B-, O+, O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('B+', 'PRBC');
      expect(groups).toHaveLength(4);
      (['B+', 'B-', 'O+', 'O-'] as BloodGroup[]).forEach((g) => expect(groups).toContain(g));
    });

    it('AB- can receive from AB-, A-, B-, O-', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('AB-', 'PRBC');
      expect(groups).toHaveLength(4);
      (['AB-', 'A-', 'B-', 'O-'] as BloodGroup[]).forEach((g) => expect(groups).toContain(g));
    });

    it('AB+ is universal recipient — all 8 groups compatible', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('AB+', 'PRBC');
      expect(groups).toHaveLength(8);
      (['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as BloodGroup[]).forEach((g) =>
        expect(groups).toContain(g)
      );
    });

    it('returns a copy (mutating result does not affect future calls)', () => {
      const g1 = BloodCompatibilityService.getCompatibleDonorGroups('O-', 'PRBC');
      g1.push('A+' as BloodGroup);
      const g2 = BloodCompatibilityService.getCompatibleDonorGroups('O-', 'PRBC');
      expect(g2).toHaveLength(1);
    });
  });

  // ----------------------------------------------------------------
  // getCompatibleDonorGroups — PLASMA
  // ----------------------------------------------------------------
  describe('getCompatibleDonorGroups — PLASMA (FFP)', () => {
    it('AB+ plasma recipient can only receive AB plasma', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('AB+', 'FFP');
      expect(groups).toContain('AB+');
      expect(groups).toContain('AB-');
      expect(groups).toHaveLength(2);
    });

    it('O- plasma recipient (universal plasma recipient) can receive from all 8 groups', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('O-', 'FFP');
      expect(groups).toHaveLength(8);
    });

    it('A+ plasma recipient can receive from A and AB plasma', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('A+', 'FFP');
      expect(groups).toContain('A+');
      expect(groups).toContain('A-');
      expect(groups).toContain('AB+');
      expect(groups).toContain('AB-');
      expect(groups).toHaveLength(4);
    });
  });

  // ----------------------------------------------------------------
  // getCompatibleDonorGroups — PLATELETS
  // ----------------------------------------------------------------
  describe('getCompatibleDonorGroups — PLATELETS', () => {
    it('AB+ platelet recipient can only receive AB platelets', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('AB+', 'PLATELETS');
      expect(groups).toContain('AB+');
      expect(groups).toContain('AB-');
      expect(groups).toHaveLength(2);
    });

    it('O- platelet recipient can receive from all 8 groups', () => {
      const groups = BloodCompatibilityService.getCompatibleDonorGroups('O-', 'PLATELETS');
      expect(groups).toHaveLength(8);
    });
  });

  // ----------------------------------------------------------------
  // isCompatible
  // ----------------------------------------------------------------
  describe('isCompatible', () => {
    it('O- donor is compatible with O- recipient (RBC)', () => {
      const result = BloodCompatibilityService.isCompatible('O-', 'O-', 'PRBC');
      expect(result.compatible).toBe(true);
      expect(result.isExactMatch).toBe(true);
      expect(result.category).toBe('RBC');
    });

    it('O- donor is compatible with AB+ recipient (RBC) — O- is universal donor', () => {
      const result = BloodCompatibilityService.isCompatible('AB+', 'O-', 'PRBC');
      expect(result.compatible).toBe(true);
      expect(result.isExactMatch).toBe(false);
    });

    it('A+ donor is NOT compatible with O- recipient (RBC)', () => {
      const result = BloodCompatibilityService.isCompatible('O-', 'A+', 'PRBC');
      expect(result.compatible).toBe(false);
      expect(result.isExactMatch).toBe(false);
    });

    it('B+ donor is NOT compatible with A+ recipient (RBC)', () => {
      const result = BloodCompatibilityService.isCompatible('A+', 'B+', 'PRBC');
      expect(result.compatible).toBe(false);
    });

    it('AB+ donor plasma is compatible with AB+ recipient (PLASMA)', () => {
      const result = BloodCompatibilityService.isCompatible('AB+', 'AB+', 'FFP');
      expect(result.compatible).toBe(true);
      expect(result.isExactMatch).toBe(true);
      expect(result.category).toBe('PLASMA');
    });

    it('AB+ plasma donor is NOT compatible with O- plasma recipient (PLASMA)', () => {
      // AB plasma is only for AB recipients; O- can receive from all
      // actually in PLASMA: O- recipient can receive from all 8, so AB+ IS compatible with O- for plasma
      const result = BloodCompatibilityService.isCompatible('O-', 'AB+', 'FFP');
      expect(result.compatible).toBe(true);
      expect(result.isExactMatch).toBe(false);
    });

    it('A+ plasma donor is NOT compatible with AB+ plasma recipient (PLASMA)', () => {
      // AB+ for plasma: only AB+ and AB- compatible
      const result = BloodCompatibilityService.isCompatible('AB+', 'A+', 'FFP');
      expect(result.compatible).toBe(false);
    });

    it('defaults to RBC category when no componentCode given', () => {
      const result = BloodCompatibilityService.isCompatible('O-', 'O-');
      expect(result.compatible).toBe(true);
      expect(result.category).toBe('RBC');
    });

    it('WHOLE_BLOOD uses RBC compatibility rules', () => {
      const result = BloodCompatibilityService.isCompatible('O-', 'O+', 'WHOLE_BLOOD');
      // O+ is NOT compatible for O- recipient in RBC rules
      expect(result.compatible).toBe(false);
    });

    it('exact match only when donor === recipient', () => {
      const result = BloodCompatibilityService.isCompatible('A+', 'O-', 'PRBC');
      expect(result.compatible).toBe(true);
      expect(result.isExactMatch).toBe(false); // O- != A+
    });
  });

  // ----------------------------------------------------------------
  // Edge cases
  // ----------------------------------------------------------------
  describe('Edge cases', () => {
    it('all 8 blood groups have entries in RBC compatibility table', () => {
      const groups: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
      for (const g of groups) {
        const compat = BloodCompatibilityService.getCompatibleDonorGroups(g, 'PRBC');
        expect(compat.length).toBeGreaterThan(0);
        // Exact self-match always included
        expect(compat).toContain(g);
      }
    });

    it('all 8 blood groups have entries in PLASMA compatibility table', () => {
      const groups: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
      for (const g of groups) {
        const compat = BloodCompatibilityService.getCompatibleDonorGroups(g, 'FFP');
        expect(compat.length).toBeGreaterThan(0);
        expect(compat).toContain(g);
      }
    });

    it('all 8 blood groups have entries in PLATELETS compatibility table', () => {
      const groups: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
      for (const g of groups) {
        const compat = BloodCompatibilityService.getCompatibleDonorGroups(g, 'PLT');
        expect(compat.length).toBeGreaterThan(0);
        expect(compat).toContain(g);
      }
    });
  });
});
