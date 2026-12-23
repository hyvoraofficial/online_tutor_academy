import { Injectable } from '@nestjs/common';

export interface LotAllocationPlan {
  fundingLotId: string;
  programId: string;
  amountMinor: bigint;
}

export interface PolicyEvaluationResult {
  eligibleBalanceMinor: bigint;
  lotPlan: LotAllocationPlan[];
  shortfallMinor: bigint;
  canAfford: boolean;
  reasons: string[];
}

/**
 * Deterministic closed-loop wallet spending policy engine.
 * Evaluates restrictions per WalletFundingLot and plans multi-lot consumption
 * using Earliest-Expiry-First (non-expiring lots last).
 */
@Injectable()
export class WalletPolicyService {
  isLotEligibleForItem(
    lot: {
      status: string;
      remainingAmountMinor: bigint;
      expiresAt: Date | null;
      currency: string;
      policySnapshotJson: any;
    },
    item: {
      productId: string;
      courseId?: string | null;
      productType: string;
      categoryCode?: string | null;
      currency: string;
    },
    now = new Date(),
  ): { eligible: boolean; reason?: string } {
    if (lot.status !== 'ACTIVE') return { eligible: false, reason: `Lot status is ${lot.status}` };
    if (lot.remainingAmountMinor <= 0n) return { eligible: false, reason: 'Lot depleted' };
    if (lot.currency !== item.currency) return { eligible: false, reason: 'Currency mismatch' };
    if (lot.expiresAt && lot.expiresAt.getTime() <= now.getTime()) {
      return { eligible: false, reason: 'Funding lot expired' };
    }

    const p = lot.policySnapshotJson || {};

    // Exclusions always win
    if (Array.isArray(p.excludedProductIds) && p.excludedProductIds.includes(item.productId)) {
      return { eligible: false, reason: 'Product excluded by sponsor policy' };
    }

    // Specific allowed product IDs
    if (Array.isArray(p.allowedProductIds) && p.allowedProductIds.length > 0) {
      if (!p.allowedProductIds.includes(item.productId)) {
        return { eligible: false, reason: 'Product not in sponsor allowed list' };
      }
    }

    // Specific allowed course IDs
    if (Array.isArray(p.allowedCourseIds) && p.allowedCourseIds.length > 0) {
      if (!item.courseId || !p.allowedCourseIds.includes(item.courseId)) {
        return { eligible: false, reason: 'Course not in sponsor allowed list' };
      }
    }

    // Allowed product types (COURSE, PHYSICAL_PRODUCT, DIGITAL_PRODUCT, WORKSHOP, TRAINING_PROGRAM)
    if (Array.isArray(p.allowedProductTypes) && p.allowedProductTypes.length > 0) {
      if (!p.allowedProductTypes.includes(item.productType)) {
        return { eligible: false, reason: `This sponsorship only covers [${p.allowedProductTypes.join(', ')}] (not "${item.productType}")` };
      }
    }

    // Allowed categories (e.g. ['CNC', '3D_PRINTING'], ['MUSIC'])
    if (Array.isArray(p.allowedCategories) && p.allowedCategories.length > 0) {
      const cat = (item.categoryCode || '').toUpperCase();
      const allowed = p.allowedCategories.map((c: string) => String(c).toUpperCase());
      if (!cat || !allowed.includes(cat)) {
        return { eligible: false, reason: `This sponsorship only covers [${allowed.join(', ')}] (not "${cat || 'UNCATEGORIZED'}")` };
      }
    }

    return { eligible: true };
  }

  /** Sort lots deterministically: Earliest-Expiry-First, then oldest allocatedAt, then ID */
  sortLotsForConsumption<T extends { id: string; expiresAt: Date | null; allocatedAt: Date }>(
    lots: T[],
  ): T[] {
    return [...lots].sort((a, b) => {
      if (a.expiresAt && b.expiresAt) {
        const diff = a.expiresAt.getTime() - b.expiresAt.getTime();
        if (diff !== 0) return diff;
      } else if (a.expiresAt && !b.expiresAt) {
        return -1;
      } else if (!a.expiresAt && b.expiresAt) {
        return 1;
      }
      const allocDiff = a.allocatedAt.getTime() - b.allocatedAt.getTime();
      if (allocDiff !== 0) return allocDiff;
      return a.id.localeCompare(b.id);
    });
  }

  planItemConsumption(
    lots: Array<{
      id: string;
      programId: string;
      status: string;
      remainingAmountMinor: bigint;
      expiresAt: Date | null;
      allocatedAt: Date;
      currency: string;
      policySnapshotJson: any;
    }>,
    item: {
      productId: string;
      courseId?: string | null;
      productType: string;
      categoryCode?: string | null;
      currency: string;
      totalPriceMinor: bigint;
    },
    lotBalancesOverride?: Map<string, bigint>,
    now = new Date(),
  ): PolicyEvaluationResult {
    const ordered = this.sortLotsForConsumption(lots);
    let eligibleBalance = 0n;
    let remainingNeeded = item.totalPriceMinor;
    const lotPlan: LotAllocationPlan[] = [];
    const reasons: string[] = [];

    for (const lot of ordered) {
      const avail = lotBalancesOverride ? (lotBalancesOverride.get(lot.id) ?? 0n) : lot.remainingAmountMinor;
      if (avail <= 0n) continue;

      const check = this.isLotEligibleForItem(
        { ...lot, remainingAmountMinor: avail },
        item,
        now,
      );
      if (!check.eligible) {
        if (check.reason && !reasons.includes(check.reason)) reasons.push(check.reason);
        continue;
      }

      eligibleBalance += avail;
      if (remainingNeeded > 0n) {
        const take = avail >= remainingNeeded ? remainingNeeded : avail;
        lotPlan.push({ fundingLotId: lot.id, programId: lot.programId, amountMinor: take });
        remainingNeeded -= take;
        if (lotBalancesOverride) {
          lotBalancesOverride.set(lot.id, avail - take);
        }
      }
    }

    return {
      eligibleBalanceMinor: eligibleBalance,
      lotPlan,
      shortfallMinor: remainingNeeded,
      canAfford: remainingNeeded === 0n,
      reasons,
    };
  }
}
