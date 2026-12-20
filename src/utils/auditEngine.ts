import { createTranslator } from '../i18n';
import {
  ACCOUNT_KEYS,
  type AccountKey,
  type AuditAlert,
  type Language,
  type ModuleScore,
  type Station,
  type StationAuditResult,
  type WciAuditData,
} from '../types';

export function workingHoursBetween(startDate: Date, endDate: Date): number {
  let days = 0;
  const cur = new Date(startDate.getTime());
  cur.setUTCDate(cur.getUTCDate() + 1);
  while (cur.getTime() <= endDate.getTime()) {
    const day = cur.getUTCDay();
    if (day !== 0 && day !== 6) {
      days += 1;
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days * 24;
}

export function parseUtcDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

export function formatFcfa(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
}

export function formatMonthLabel(periodMonth: string, lang: Language): string {
  return new Date(`${periodMonth}T00:00:00Z`).toLocaleDateString(
    lang === 'fr' ? 'fr-FR' : 'en-GB',
    { month: 'long', year: 'numeric' },
  );
}

export function runStationAudit(
  data: WciAuditData,
  station: Station,
  lang: Language,
): StationAuditResult {
  const t = createTranslator(lang);
  const alerts: AuditAlert[] = [];

  const stationAccounts = data.bankAccounts.filter((a) => a.station_id === station.id);
  const stationCollections = data.collections.filter((c) => c.station_id === station.id);
  const stationExpenses = data.expenses.filter((e) => e.station_id === station.id);
  const stationSpecial = data.specialTransactions.filter((s) => s.station_id === station.id);
  const stationRecons = data.reconciliations.filter((r) => r.station_id === station.id);
  const stationConfirmations = data.assetConfirmations.filter(
    (ac) => ac.station_id === station.id,
  );

  const now = new Date();
  const currentMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10);

  // Governance checks
  for (const acct of stationAccounts) {
    const pushGov = (code: string, why: string, fix: string): AuditAlert => ({
      code,
      module: 'governance',
      accountKey: acct.account_key,
      why,
      fix,
    });
    if (!acct.pastor_signatory) {
      alerts.push(
        pushGov(
          'alertSignatoryPastor',
          t('alertSignatoryPastorWhy'),
          t('alertSignatoryPastorFix'),
        ),
      );
    }
    if (!acct.associate_signatory) {
      alerts.push(
        pushGov(
          'alertSignatoryAssociate',
          t('alertSignatoryAssociateWhy'),
          t('alertSignatoryAssociateFix'),
        ),
      );
    }
    if (acct.cmc_vice_signatory || acct.other_signatory.trim() !== '') {
      alerts.push(
        pushGov('alertSignatoryVice', t('alertSignatoryViceWhy'), t('alertSignatoryViceFix')),
      );
    }
    if (!acct.joint_three_signatures) {
      alerts.push(pushGov('alertJointThree', t('alertJointThreeWhy'), t('alertJointThreeFix')));
    }
    if (acct.account_key === 'rof' && acct.balance < 50000) {
      alerts.push(
        pushGov('alertRofThreshold', t('alertRofThresholdWhy'), t('alertRofThresholdFix')),
      );
    }
  }

  if (!station.has_safe) {
    alerts.push({
      code: 'alertNoSafe',
      module: 'governance',
      why: t('alertNoSafeWhy'),
      fix: t('alertNoSafeFix'),
    });
  }

  // Collections checks
  for (const col of stationCollections) {
    const pushCol = (
      code: string,
      why: string,
      fix: string,
      accountKey?: AccountKey,
    ): AuditAlert => ({
      code,
      module: 'collections',
      accountKey,
      why,
      fix,
      refId: col.id,
    });

    if (!col.counting_sheet_doc_id) {
      alerts.push(
        pushCol(
          'alertMissingCountingSheet',
          t('alertMissingCountingSheetWhy'),
          t('alertMissingCountingSheetFix'),
        ),
      );
    }

    const totalCounted = col.pool_amount + col.projet_amount + col.shiloh_amount;
    const totalDeposited = col.pool_deposited + col.projet_deposited + col.shiloh_deposited;

    if (totalCounted > 0 && !col.deposit_date) {
      alerts.push(
        pushCol('alertDepositMissing', t('alertDepositMissingWhy'), t('alertDepositMissingFix')),
      );
    } else if (
      col.deposit_date &&
      workingHoursBetween(parseUtcDate(col.collection_date), parseUtcDate(col.deposit_date)) > 48
    ) {
      alerts.push(
        pushCol(
          'alertDepositDeadline',
          t('alertDepositDeadlineWhy'),
          t('alertDepositDeadlineFix'),
        ),
      );
    }

    if (totalCounted !== totalDeposited) {
      alerts.push(pushCol('alertDeficit', t('alertDeficitWhy'), t('alertDeficitFix')));
    }
  }

  // Expenses checks
  for (const exp of stationExpenses) {
    if (!exp.payment_voucher_doc_id) {
      alerts.push({
        code: 'alertMissingVoucher',
        module: 'expenses',
        why: t('alertMissingVoucherWhy'),
        fix: t('alertMissingVoucherFix'),
        refId: exp.id,
      });
    }
    if (!exp.receipt_doc_id) {
      alerts.push({
        code: 'alertMissingReceipt',
        module: 'expenses',
        why: t('alertMissingReceiptWhy'),
        fix: t('alertMissingReceiptFix'),
        refId: exp.id,
      });
    }
  }

  // Special transactions checks
  for (const stx of stationSpecial) {
    if (stx.direction === 'out') {
      if (!stx.approval_letter_doc_id) {
        alerts.push({
          code: 'alertMissingApprovalLetter',
          module: 'special',
          accountKey: stx.account_key,
          why: t('alertMissingApprovalLetterWhy'),
          fix: t('alertMissingApprovalLetterFix'),
          refId: stx.id,
        });
      }
      if (!stx.account_voucher_doc_id) {
        alerts.push({
          code: 'alertMissingAccountVoucher',
          module: 'special',
          accountKey: stx.account_key,
          why: t('alertMissingAccountVoucherWhy'),
          fix: t('alertMissingAccountVoucherFix'),
          refId: stx.id,
        });
      }
      if ((stx.account_key === 'projet' || stx.account_key === 'shiloh') && !stx.purpose_proof_doc_id) {
        alerts.push({
          code: 'alertMissingPurposeProof',
          module: 'special',
          accountKey: stx.account_key,
          why: t('alertMissingPurposeProofWhy'),
          fix: t('alertMissingPurposeProofFix'),
          refId: stx.id,
        });
      }
    }
  }

  // Reconciliation checks
  for (const rec of stationRecons) {
    const theoretical =
      rec.opening_balance +
      rec.cash_deposits +
      rec.transfers_in +
      rec.capitalized_interest -
      rec.transfers_out -
      rec.withdrawals -
      rec.bank_charges;
    if (theoretical !== rec.statement_closing_balance) {
      alerts.push({
        code: 'alertReconMismatch',
        module: 'reconciliation',
        accountKey: rec.account_key,
        why: t('alertReconMismatchWhy'),
        fix: t('alertReconMismatchFix'),
        refId: rec.id,
      });
    }
  }

  // Inventory monthly confirmation check
  const confirmation = stationConfirmations.find((ac) => ac.period_month === currentMonth);
  if (!confirmation || !confirmation.confirmed) {
    alerts.push({
      code: 'alertRegisterNotConfirmed',
      module: 'inventory',
      why: t('alertRegisterNotConfirmedWhy'),
      fix: t('alertRegisterNotConfirmedFix'),
    });
  }

  const moduleScores: ModuleScore[] = [
    { module: 'governance', total: stationAccounts.length * 4 + 1, failed: 0 },
    { module: 'collections', total: Math.max(stationCollections.length * 3, 1), failed: 0 },
    { module: 'expenses', total: Math.max(stationExpenses.length * 2, 1), failed: 0 },
    { module: 'special', total: Math.max(stationSpecial.length * 3, 1), failed: 0 },
    { module: 'reconciliation', total: Math.max(stationRecons.length, 1), failed: 0 },
    { module: 'inventory', total: 1, failed: 0 },
  ];

  for (const alert of alerts) {
    const mod = moduleScores.find((m) => m.module === alert.module);
    if (mod) mod.failed += 1;
  }

  let totalChecks = 0;
  let totalFailed = 0;
  for (const mod of moduleScores) {
    totalChecks += mod.total;
    totalFailed += Math.min(mod.failed, mod.total);
  }

  const score = Math.max(0, Math.round(((totalChecks - totalFailed) / Math.max(totalChecks, 1)) * 100));
  const status = alerts.length === 0 ? 'green' : score >= 80 ? 'orange' : 'red';

  const accountChecks = {} as Record<AccountKey, { green: boolean; alerts: AuditAlert[] }>;
  for (const key of ACCOUNT_KEYS) {
    const acctAlerts = alerts.filter((a) => a.accountKey === key);
    accountChecks[key] = { green: acctAlerts.length === 0, alerts: acctAlerts };
  }

  return {
    score,
    status,
    alerts,
    moduleScores,
    accountChecks,
  };
}
