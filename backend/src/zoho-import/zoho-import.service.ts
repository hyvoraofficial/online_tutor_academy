import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const REQUIRED_COLUMNS: Record<string, string[]> = {
  students: ['email', 'firstName', 'lastName'],
  tutors: ['email', 'firstName', 'lastName'],
  parents: ['email', 'fullName'],
  sponsors: ['name', 'sponsorType'],
  products: ['name', 'productType', 'priceInr'],
  opening_balances: ['studentEmail', 'amountInr', 'sponsorProgramCode', 'reference'],
};

@Injectable()
export class ZohoImportService {
  constructor(private readonly prisma: PrismaService) {}

  private parseCsv(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
    const clean = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!clean) return { headers: [], rows: [] };

    const parseLine = (line: string): string[] => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const lines = clean.split('\n').filter((l) => l.trim().length > 0);
    const headers = parseLine(lines[0]);
    const rows = lines.slice(1).map((line) => {
      const vals = parseLine(line);
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] ?? '';
      });
      return obj;
    });
    return { headers, rows };
  }

  async listJobs(academyId: string) {
    return this.prisma.zohoImportJob.findMany({
      where: { academyId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  /**
   * Non-destructive CSV Dry-Run & Duplicate Validator for Zoho migration.
   * Opening balances are NEVER written directly to wallets — they must pass through
   * verified sponsor receipts + double-entry LedgerService allocations.
   */
  async dryRunImport(
    academyId: string,
    dto: { category: string; fileName?: string; csvContent: string },
    actorId: string,
  ) {
    const category = String(dto.category || '').toLowerCase();
    const required = REQUIRED_COLUMNS[category];
    if (!required) {
      throw new BadRequestException(
        `Unsupported category "${category}". Allowed: ${Object.keys(REQUIRED_COLUMNS).join(', ')}`,
      );
    }

    const { headers, rows } = this.parseCsv(dto.csvContent || '');
    const missingCols = required.filter((col) => !headers.includes(col));
    if (missingCols.length > 0) {
      throw new BadRequestException(`Missing required CSV columns: ${missingCols.join(', ')}`);
    }

    const errors: Array<{ row: number; reason: string }> = [];
    let duplicateRows = 0;
    let validRows = 0;
    const seenKeys = new Set<string>();

    // Load existing identifiers for duplicate check
    let existingSet = new Set<string>();
    if (category === 'students' || category === 'tutors' || category === 'parents') {
      const users = await this.prisma.user.findMany({
        where: { academyId, deletedAt: null },
        select: { email: true },
      });
      existingSet = new Set(users.map((u) => u.email.toLowerCase()));
    } else if (category === 'sponsors') {
      const sponsors = await this.prisma.sponsor.findMany({
        where: { academyId },
        select: { name: true, code: true },
      });
      existingSet = new Set(sponsors.flatMap((s) => [s.name.toLowerCase(), s.code.toLowerCase()]));
    } else if (category === 'products') {
      const products = await this.prisma.product.findMany({
        where: { academyId },
        select: { sku: true, name: true },
      });
      existingSet = new Set(
        products.flatMap((p) => [p.name.toLowerCase(), p.sku ? p.sku.toLowerCase() : '']),
      );
    } else if (category === 'opening_balances') {
      const receipts = await this.prisma.sponsorFundReceipt.findMany({
        where: { academyId },
        select: { bankReference: true },
      });
      existingSet = new Set(receipts.map((r) => (r.bankReference || '').toLowerCase()));
    }

    rows.forEach((row, idx) => {
      const lineNum = idx + 2;
      const missingVal = required.find((col) => !String(row[col] || '').trim());
      if (missingVal) {
        errors.push({ row: lineNum, reason: `Missing required value in "${missingVal}"` });
        return;
      }

      const dedupeKey =
        category === 'students' || category === 'tutors' || category === 'parents'
          ? row.email.toLowerCase()
          : category === 'sponsors'
          ? row.name.toLowerCase()
          : category === 'products'
          ? (row.sku || row.name).toLowerCase()
          : row.reference.toLowerCase();

      if (seenKeys.has(dedupeKey)) {
        duplicateRows++;
        errors.push({ row: lineNum, reason: `Duplicate key within CSV: "${dedupeKey}"` });
        return;
      }
      seenKeys.add(dedupeKey);

      if (existingSet.has(dedupeKey)) {
        duplicateRows++;
        errors.push({ row: lineNum, reason: `Already exists in ScholarB database: "${dedupeKey}"` });
        return;
      }

      if (category === 'opening_balances' || category === 'products') {
        const amtStr = category === 'opening_balances' ? row.amountInr : row.priceInr;
        const amt = Number(amtStr);
        if (!Number.isFinite(amt) || amt < 0) {
          errors.push({ row: lineNum, reason: `Invalid INR amount "${amtStr}"` });
          return;
        }
      }

      validRows++;
    });

    const job = await this.prisma.zohoImportJob.create({
      data: {
        academyId,
        category,
        fileName: dto.fileName || `zoho-${category}-${Date.now()}.csv`,
        mode: 'DRY_RUN',
        totalRows: rows.length,
        validRows,
        duplicateRows,
        errorRows: errors.length,
        previewJson: rows.slice(0, 20),
        errorsJson: errors.slice(0, 100),
        status: errors.length === 0 ? 'VALIDATED' : 'PREVIEWED_WITH_ISSUES',
        createdById: actorId,
      },
    });

    return {
      ...job,
      policyNote:
        category === 'opening_balances'
          ? 'Opening balances are validated read-only. Actual balance migration must execute via verified SponsorFundReceipt + double-entry LedgerService allocations (maker-checker enforced).'
          : 'Dry-run complete. No records were modified.',
    };
  }
}
