import { WalletPolicyService } from './wallet-policy.service';

describe('WalletPolicyService (Deterministic Multi-Lot Earliest-Expiry-First)', () => {
  const service = new WalletPolicyService();

  const mkLot = (
    id: string,
    remaining: bigint,
    opts: {
      expiresAt?: Date | null;
      allowedCategories?: string[];
      allowedProductTypes?: string[];
      allowedProductIds?: string[];
      excludedProductIds?: string[];
      currency?: string;
    } = {},
  ) => ({
    id,
    programId: `prog-${id}`,
    currency: opts.currency || 'INR',
    remainingAmountMinor: remaining,
    status: 'ACTIVE',
    allocatedAt: new Date('2026-01-01T00:00:00Z'),
    expiresAt: opts.expiresAt === undefined ? null : opts.expiresAt,
    policySnapshotJson: {
      allowedCategories: opts.allowedCategories || [],
      allowedCourseIds: [],
      allowedProductIds: opts.allowedProductIds || [],
      excludedProductIds: opts.excludedProductIds || [],
      allowedProductTypes: opts.allowedProductTypes || [],
    },
  });

  it('matches restricted CNC & Music lots correctly and leaves unrelated lots untouched', () => {
    const lots = [
      mkLot('mfg', 500000n, { allowedCategories: ['CNC', '3D_PRINTING'] }),
      mkLot('music', 300000n, { allowedCategories: ['MUSIC'], expiresAt: new Date(Date.now() + 90 * 86400_000) }),
      mkLot('gen', 200000n, { allowedCategories: [] }),
    ];

    const plan = service.planItemConsumption(lots, {
      productId: 'guitar',
      courseId: 'c-guitar',
      productType: 'COURSE',
      categoryCode: 'MUSIC',
      totalPriceMinor: 400000n,
      currency: 'INR',
    });

    expect(plan.canAfford).toBe(true);
    expect(plan.shortfallMinor).toBe(0n);
    expect(plan.lotPlan).toEqual([
      { fundingLotId: 'music', programId: 'prog-music', amountMinor: 300000n },
      { fundingLotId: 'gen', programId: 'prog-gen', amountMinor: 100000n },
    ]);
    // Manufacturing lot of 5000 INR remains completely untouched!
    expect(plan.lotPlan.find((a) => a.fundingLotId === 'mfg')).toBeUndefined();
  });

  it('consumes earliest-expiring eligible lot first', () => {
    const lots = [
      mkLot('later', 500000n, { expiresAt: new Date(Date.now() + 365 * 86400_000) }),
      mkLot('sooner', 200000n, { expiresAt: new Date(Date.now() + 30 * 86400_000) }),
    ];

    const plan = service.planItemConsumption(lots, {
      productId: 'p1',
      productType: 'COURSE',
      categoryCode: 'CNC',
      totalPriceMinor: 350000n,
      currency: 'INR',
    });

    expect(plan.canAfford).toBe(true);
    expect(plan.lotPlan[0]).toMatchObject({ fundingLotId: 'sooner', amountMinor: 200000n });
    expect(plan.lotPlan[1]).toMatchObject({ fundingLotId: 'later', amountMinor: 150000n });
  });

  it('flags shortfall when total balance is sufficient but restricted eligible balance is insufficient', () => {
    const lots = [mkLot('mfg-only', 500000n, { allowedCategories: ['CNC'] })];

    const plan = service.planItemConsumption(lots, {
      productId: 'guitar',
      productType: 'COURSE',
      categoryCode: 'MUSIC',
      totalPriceMinor: 300000n,
      currency: 'INR',
    });

    expect(plan.canAfford).toBe(false);
    expect(plan.eligibleBalanceMinor).toBe(0n);
    expect(plan.shortfallMinor).toBe(300000n);
    expect(plan.reasons.length).toBeGreaterThan(0);
  });

  it('blocks expired lots even if status is still ACTIVE', () => {
    const lots = [mkLot('expired', 500000n, { expiresAt: new Date('2020-01-01T00:00:00Z') })];
    const check = service.isLotEligibleForItem(lots[0], {
      productId: 'p1',
      productType: 'COURSE',
      categoryCode: 'CNC',
      currency: 'INR',
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/expired/i);
  });

  it('exclusions always take precedence over category allow-list', () => {
    const lots = [mkLot('cnc-excl', 500000n, { allowedCategories: ['CNC'], excludedProductIds: ['blocked-kit'] })];
    const check = service.isLotEligibleForItem(lots[0], {
      productId: 'blocked-kit',
      productType: 'PHYSICAL_PRODUCT',
      categoryCode: 'CNC',
      currency: 'INR',
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/excluded/i);
  });
});
