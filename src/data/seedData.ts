import {
  ACCOUNT_KEYS,
  type AssetConfirmation,
  type AssetRecord,
  type AuditRemark,
  type BankAccount,
  type CollectionRecord,
  type DocumentRecord,
  type ExpenseRecord,
  type ReconciliationRecord,
  type SpecialTxRecord,
  type StatementLineRecord,
  type Station,
  type StationOfficer,
  type WciAuditData,
} from '../types';

function oe(monthOffset: number, day: number): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, day))
    .toISOString()
    .slice(0, 10);
}

function zt(monthOffset: number): string {
  return oe(monthOffset, 1);
}

function seedId(prefix: string, n: number): string {
  return `${prefix}-seed-${n}`;
}

export function buildDefaultAccountsForStation(stationId: string): BankAccount[] {
  return ACCOUNT_KEYS.map((accountKey, idx) => ({
    id: `${stationId}-acct-${accountKey}`,
    station_id: stationId,
    account_key: accountKey,
    bank_name: 'Ecobank CI',
    account_number: `00487${String(1000000000 + (idx + 1) * 37)}`,
    balance: accountKey === 'rof' ? 100000 : 0,
    pastor_signatory: true,
    associate_signatory: true,
    cmc_vice_signatory: false,
    other_signatory: '',
    joint_three_signatures: true,
  }));
}

export function buildDefaultReconciliationsForStation(stationId: string): ReconciliationRecord[] {
  const periodMonth = zt(0);
  return ACCOUNT_KEYS.map((accountKey) => ({
    id: `${stationId}-rec-${accountKey}-${periodMonth.slice(0, 7)}`,
    station_id: stationId,
    account_key: accountKey,
    period_month: periodMonth,
    opening_balance: 0,
    cash_deposits: 0,
    transfers_in: 0,
    capitalized_interest: 0,
    transfers_out: 0,
    withdrawals: 0,
    bank_charges: 0,
    statement_closing_balance: 0,
  }));
}

export function seedWciData(): WciAuditData {
  const issia: Station = {
    id: 'station-issia',
    name: 'WCI-Issia',
    district: 'District Ouest',
    city: 'Issia',
    has_safe: false,
    safe_checked_month: null,
  };
  const yopougon: Station = {
    id: 'station-yopougon',
    name: 'WCI-Yopougon',
    district: 'District Abidjan Nord',
    city: 'Yopougon',
    has_safe: true,
    safe_checked_month: zt(0),
  };
  const cocody: Station = {
    id: 'station-cocody',
    name: 'WCI-Cocody',
    district: 'District Abidjan Sud',
    city: 'Cocody',
    has_safe: true,
    safe_checked_month: null,
  };
  const bouake: Station = {
    id: 'station-bouake',
    name: 'WCI-Bouaké',
    district: 'District Centre',
    city: 'Bouaké',
    has_safe: true,
    safe_checked_month: zt(0),
  };

  const stations = [issia, yopougon, cocody, bouake];
  const bankAccounts: BankAccount[] = [];
  let acctCounter = 0;

  for (const st of stations) {
    for (const accountKey of ACCOUNT_KEYS) {
      acctCounter += 1;
      const defaultBalances = {
        pool: 4250000,
        rof: 780000,
        reserve: 2350000,
        projet: 5600000,
        shiloh: 1240000,
      };
      const issiaBalances = {
        pool: 1875000,
        rof: 32000,
        reserve: 950000,
        projet: 2100000,
        shiloh: 415000,
      };
      const balance = st.id === 'station-issia' ? issiaBalances[accountKey] : defaultBalances[accountKey];
      bankAccounts.push({
        id: seedId('acct', acctCounter),
        station_id: st.id,
        account_key: accountKey,
        bank_name: 'Ecobank CI',
        account_number: `${st.id === 'station-issia' ? '00215' : '00487'}${String(1000000000 + acctCounter * 37)}`,
        balance,
        pastor_signatory: st.id === 'station-issia' ? accountKey !== 'shiloh' : true,
        associate_signatory: st.id === 'station-issia' ? accountKey === 'pool' : true,
        cmc_vice_signatory:
          st.id === 'station-issia' && (accountKey === 'rof' || accountKey === 'reserve'),
        other_signatory: st.id === 'station-issia' && accountKey === 'projet' ? 'Diakon Kobéa' : '',
        joint_three_signatures: st.id === 'station-issia' ? accountKey === 'pool' : true,
      });
    }
  }

  const collections: CollectionRecord[] = [
    {
      id: seedId('col', 1),
      station_id: issia.id,
      collection_date: oe(0, 6),
      service_type: 'sunday',
      pool_amount: 340000,
      projet_amount: 85000,
      shiloh_amount: 0,
      total_counted: 425000,
      pool_deposited: 340000,
      projet_deposited: 85000,
      shiloh_deposited: 0,
      deposit_date: oe(0, 7),
      deposit_slip_ref: 'ECO-VS-1104',
      counting_sheet_doc_id: null,
      notes: '',
      validated: false,
    },
    {
      id: seedId('col', 2),
      station_id: issia.id,
      collection_date: oe(0, 9),
      service_type: 'midweek',
      pool_amount: 125000,
      projet_amount: 0,
      shiloh_amount: 0,
      total_counted: 125000,
      pool_deposited: 118000,
      projet_deposited: 0,
      shiloh_deposited: 0,
      deposit_date: oe(0, 12),
      deposit_slip_ref: 'ECO-VS-1110',
      counting_sheet_doc_id: seedId('doc', 90),
      notes: '',
      validated: false,
    },
    {
      id: seedId('col', 3),
      station_id: issia.id,
      collection_date: oe(0, 12),
      service_type: 'project_offering',
      pool_amount: 0,
      projet_amount: 260000,
      shiloh_amount: 0,
      total_counted: 260000,
      pool_deposited: 0,
      projet_deposited: 0,
      shiloh_deposited: 0,
      deposit_date: null,
      deposit_slip_ref: '',
      counting_sheet_doc_id: seedId('doc', 91),
      notes: '',
      validated: false,
    },
    {
      id: seedId('col', 4),
      station_id: issia.id,
      collection_date: oe(0, 13),
      service_type: 'sunday',
      pool_amount: 365000,
      projet_amount: 60000,
      shiloh_amount: 0,
      total_counted: 425000,
      pool_deposited: 365000,
      projet_deposited: 60000,
      shiloh_deposited: 0,
      deposit_date: oe(0, 13),
      deposit_slip_ref: 'ECO-VS-1118',
      counting_sheet_doc_id: seedId('doc', 92),
      notes: '',
      validated: true,
    },
    {
      id: seedId('col', 5),
      station_id: yopougon.id,
      collection_date: oe(0, 6),
      service_type: 'sunday',
      pool_amount: 845000,
      projet_amount: 190000,
      shiloh_amount: 0,
      total_counted: 1035000,
      pool_deposited: 845000,
      projet_deposited: 190000,
      shiloh_deposited: 0,
      deposit_date: oe(0, 7),
      deposit_slip_ref: 'ECO-VS-2210',
      counting_sheet_doc_id: seedId('doc', 93),
      notes: '',
      validated: true,
    },
    {
      id: seedId('col', 6),
      station_id: yopougon.id,
      collection_date: oe(0, 11),
      service_type: 'midweek',
      pool_amount: 268000,
      projet_amount: 0,
      shiloh_amount: 0,
      total_counted: 268000,
      pool_deposited: 268000,
      projet_deposited: 0,
      shiloh_deposited: 0,
      deposit_date: oe(0, 12),
      deposit_slip_ref: 'ECO-VS-2214',
      counting_sheet_doc_id: seedId('doc', 94),
      notes: '',
      validated: true,
    },
    {
      id: seedId('col', 7),
      station_id: yopougon.id,
      collection_date: oe(0, 13),
      service_type: 'sunday',
      pool_amount: 910000,
      projet_amount: 140000,
      shiloh_amount: 0,
      total_counted: 1050000,
      pool_deposited: 910000,
      projet_deposited: 140000,
      shiloh_deposited: 0,
      deposit_date: oe(0, 14),
      deposit_slip_ref: 'ECO-VS-2220',
      counting_sheet_doc_id: seedId('doc', 95),
      notes: '',
      validated: true,
    },
    {
      id: seedId('col', 8),
      station_id: cocody.id,
      collection_date: oe(0, 13),
      service_type: 'sunday',
      pool_amount: 620000,
      projet_amount: 110000,
      shiloh_amount: 0,
      total_counted: 730000,
      pool_deposited: 620000,
      projet_deposited: 110000,
      shiloh_deposited: 0,
      deposit_date: oe(0, 14),
      deposit_slip_ref: 'ECO-VS-3301',
      counting_sheet_doc_id: seedId('doc', 96),
      notes: '',
      validated: true,
    },
    {
      id: seedId('col', 9),
      station_id: bouake.id,
      collection_date: oe(0, 13),
      service_type: 'sunday',
      pool_amount: 410000,
      projet_amount: 90000,
      shiloh_amount: 0,
      total_counted: 500000,
      pool_deposited: 410000,
      projet_deposited: 90000,
      shiloh_deposited: 0,
      deposit_date: oe(0, 15),
      deposit_slip_ref: 'ECO-VS-4401',
      counting_sheet_doc_id: seedId('doc', 97),
      notes: '',
      validated: true,
    },
  ];

  const expenses: ExpenseRecord[] = [
    {
      id: seedId('exp', 1),
      station_id: issia.id,
      expense_date: oe(0, 4),
      category: 'maintenance',
      description: 'Réparation climatiseur salle principale',
      amount: 95000,
      payment_voucher_doc_id: seedId('doc', 1),
      receipt_doc_id: null,
      validated: false,
    },
    {
      id: seedId('exp', 2),
      station_id: issia.id,
      expense_date: oe(0, 8),
      category: 'utilities',
      description: 'Facture CIE novembre',
      amount: 54000,
      payment_voucher_doc_id: seedId('doc', 2),
      receipt_doc_id: seedId('doc', 3),
      validated: false,
    },
    {
      id: seedId('exp', 3),
      station_id: issia.id,
      expense_date: oe(0, 10),
      category: 'pastors_quarters',
      description: 'Loyer maison pastorale — trimestre',
      amount: 450000,
      payment_voucher_doc_id: null,
      receipt_doc_id: seedId('doc', 4),
      validated: false,
    },
    {
      id: seedId('exp', 4),
      station_id: yopougon.id,
      expense_date: oe(0, 5),
      category: 'utilities',
      description: 'Facture SODECI + CIE',
      amount: 73000,
      payment_voucher_doc_id: seedId('doc', 5),
      receipt_doc_id: seedId('doc', 6),
      validated: true,
    },
    {
      id: seedId('exp', 5),
      station_id: yopougon.id,
      expense_date: oe(0, 9),
      category: 'supplies',
      description: 'Fournitures bureau secrétariat',
      amount: 41000,
      payment_voucher_doc_id: seedId('doc', 7),
      receipt_doc_id: seedId('doc', 8),
      validated: true,
    },
    {
      id: seedId('exp', 6),
      station_id: yopougon.id,
      expense_date: oe(0, 12),
      category: 'pastors_quarters',
      description: 'Électricité maison pastorale',
      amount: 35000,
      payment_voucher_doc_id: seedId('doc', 9),
      receipt_doc_id: seedId('doc', 10),
      validated: true,
    },
    {
      id: seedId('exp', 7),
      station_id: cocody.id,
      expense_date: oe(0, 10),
      category: 'transport',
      description: 'Carburant bus navette',
      amount: 120000,
      payment_voucher_doc_id: seedId('doc', 11),
      receipt_doc_id: seedId('doc', 12),
      validated: true,
    },
    {
      id: seedId('exp', 8),
      station_id: bouake.id,
      expense_date: oe(0, 11),
      category: 'maintenance',
      description: 'Entretien groupe électrogène',
      amount: 86000,
      payment_voucher_doc_id: seedId('doc', 13),
      receipt_doc_id: seedId('doc', 14),
      validated: true,
    },
  ];

  const specialTransactions: SpecialTxRecord[] = [
    {
      id: seedId('stx', 1),
      station_id: issia.id,
      account_key: 'projet',
      transaction_date: oe(0, 7),
      kind: 'retrait',
      direction: 'out',
      description: 'Achat ciment — chantier clôture',
      amount: 750000,
      approval_letter_doc_id: null,
      account_voucher_doc_id: seedId('doc', 20),
      purpose_proof_doc_id: null,
      validated: false,
    },
    {
      id: seedId('stx', 2),
      station_id: issia.id,
      account_key: 'shiloh',
      transaction_date: oe(0, 9),
      kind: 'retrait',
      direction: 'out',
      description: 'Transport délégation Shiloh',
      amount: 180000,
      approval_letter_doc_id: null,
      account_voucher_doc_id: null,
      purpose_proof_doc_id: null,
      validated: false,
    },
    {
      id: seedId('stx', 3),
      station_id: yopougon.id,
      account_key: 'reserve',
      transaction_date: oe(0, 6),
      kind: 'virement',
      direction: 'out',
      description: 'Placement dépôt à terme 3 mois',
      amount: 500000,
      approval_letter_doc_id: seedId('doc', 22),
      account_voucher_doc_id: seedId('doc', 23),
      purpose_proof_doc_id: null,
      validated: true,
    },
    {
      id: seedId('stx', 4),
      station_id: yopougon.id,
      account_key: 'projet',
      transaction_date: oe(0, 10),
      kind: 'retrait',
      direction: 'out',
      description: 'Achat tôles + charpente',
      amount: 1250000,
      approval_letter_doc_id: seedId('doc', 24),
      account_voucher_doc_id: seedId('doc', 25),
      purpose_proof_doc_id: seedId('doc', 26),
      validated: true,
    },
    {
      id: seedId('stx', 5),
      station_id: cocody.id,
      account_key: 'shiloh',
      transaction_date: oe(0, 8),
      kind: 'virement',
      direction: 'out',
      description: 'Hébergement délégués Shiloh',
      amount: 300000,
      approval_letter_doc_id: seedId('doc', 27),
      account_voucher_doc_id: seedId('doc', 28),
      purpose_proof_doc_id: seedId('doc', 29),
      validated: true,
    },
    {
      id: seedId('stx', 6),
      station_id: issia.id,
      account_key: 'projet',
      transaction_date: oe(0, 12),
      kind: 'versement',
      direction: 'in',
      description: 'Collecte Projet versée en banque',
      amount: 260000,
      approval_letter_doc_id: null,
      account_voucher_doc_id: null,
      purpose_proof_doc_id: null,
      validated: false,
    },
    {
      id: seedId('stx', 7),
      station_id: yopougon.id,
      account_key: 'shiloh',
      transaction_date: oe(0, 11),
      kind: 'versement',
      direction: 'in',
      description: 'Promesses Shiloh reçues',
      amount: 210000,
      approval_letter_doc_id: null,
      account_voucher_doc_id: null,
      purpose_proof_doc_id: null,
      validated: true,
    },
  ];

  const reconciliations: ReconciliationRecord[] = [];
  let recCounter = 0;
  for (const st of stations) {
    for (const accountKey of ACCOUNT_KEYS) {
      recCounter += 1;
      const isNotIssia = st.id !== 'station-issia';
      const opening = 1000000;
      const deposits = 850000;
      const interest = 12000;
      const transfersOut = 400000;
      const withdrawals = 75000;
      const charges = isNotIssia ? 9000 : 29000;
      const calc = opening + deposits + interest - transfersOut - withdrawals - charges;
      reconciliations.push({
        id: seedId('rec', recCounter),
        station_id: st.id,
        account_key: accountKey,
        period_month: zt(0),
        opening_balance: opening,
        cash_deposits: deposits,
        transfers_in: 0,
        capitalized_interest: interest,
        transfers_out: transfersOut,
        withdrawals,
        bank_charges: charges,
        statement_closing_balance: isNotIssia ? calc : calc - 65000,
      });
    }
  }

  const assets: AssetRecord[] = [
    {
      id: seedId('ast', 1),
      station_id: issia.id,
      name: 'Chaises plastiques (200)',
      category: 'furniture',
      serial_code: 'CH-200-ISS',
      acquisition_date: oe(-24, 3),
      condition: 'fair',
      value_fcfa: 1200000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 2),
      station_id: issia.id,
      name: 'Groupe électrogène Kipor',
      category: 'equipment',
      serial_code: 'GE-7788-ISS',
      acquisition_date: oe(-14, 9),
      condition: 'good',
      value_fcfa: 1850000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 3),
      station_id: issia.id,
      name: 'Table de mixage Yamaha',
      category: 'electronics',
      serial_code: 'MG-166-ISS',
      acquisition_date: oe(-9, 2),
      condition: 'good',
      value_fcfa: 750000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 4),
      station_id: yopougon.id,
      name: 'Sono principale 2×1500W',
      category: 'electronics',
      serial_code: 'SN-2201-YOP',
      acquisition_date: oe(-18, 5),
      condition: 'new',
      value_fcfa: 3200000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 5),
      station_id: yopougon.id,
      name: 'Terrain + bâtiment chapelle',
      category: 'land_building',
      serial_code: 'TITRE-2011-334',
      acquisition_date: oe(-11, 7),
      condition: 'good',
      value_fcfa: 48000000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 6),
      station_id: yopougon.id,
      name: 'Pousses de collection (lot)',
      category: 'furniture',
      serial_code: 'PC-60-YOP',
      acquisition_date: oe(-5, 4),
      condition: 'new',
      value_fcfa: 540000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 7),
      station_id: cocody.id,
      name: 'Piano numérique Roland',
      category: 'electronics',
      serial_code: 'RD-800-COC',
      acquisition_date: oe(-7, 11),
      condition: 'good',
      value_fcfa: 1450000,
      photo_doc_id: null,
    },
    {
      id: seedId('ast', 8),
      station_id: bouake.id,
      name: 'Bancs église (30)',
      category: 'furniture',
      serial_code: 'BN-30-BKE',
      acquisition_date: oe(-20, 1),
      condition: 'fair',
      value_fcfa: 900000,
      photo_doc_id: null,
    },
  ];

  const assetConfirmations: AssetConfirmation[] = [
    {
      id: seedId('ascf', 1),
      station_id: yopougon.id,
      period_month: zt(0),
      confirmed: true,
      confirmed_at: oe(0, 2),
    },
    {
      id: seedId('ascf', 2),
      station_id: issia.id,
      period_month: zt(0),
      confirmed: false,
      confirmed_at: null,
    },
    {
      id: seedId('ascf', 3),
      station_id: cocody.id,
      period_month: zt(0),
      confirmed: false,
      confirmed_at: null,
    },
    {
      id: seedId('ascf', 4),
      station_id: bouake.id,
      period_month: zt(0),
      confirmed: true,
      confirmed_at: oe(0, 3),
    },
  ];

  const auditRemarks: AuditRemark[] = [
    {
      id: seedId('rem', 1),
      station_id: issia.id,
      period_month: zt(-1),
      remark_fr:
        'Régulariser les signataires du compte ROF : le Vice-Président CMC ne doit pas figurer sur le mandat bancaire.',
      remark_en:
        'Regularize ROF account signatories: the CMC Vice-Chairman must not appear on the bank mandate.',
      severity: 'critical',
      locked: false,
    },
    {
      id: seedId('rem', 2),
      station_id: yopougon.id,
      period_month: zt(-1),
      remark_fr: 'Très bonne tenue des dossiers. Poursuivre le niveau de conformité actuel.',
      remark_en: 'Very good record keeping. Maintain the current level of compliance.',
      severity: 'info',
      locked: false,
    },
  ];

  const documents: DocumentRecord[] = Array.from({ length: 40 }, (_, i) => ({
    id: seedId('doc', i + 1),
    station_id: stations[i % 2].id,
    file_path: `demo/${i + 1}.pdf`,
    file_name: `document-${i + 1}.pdf`,
    mime_type: 'application/pdf',
    size_bytes: 480000,
  }));
  for (let i = 40; i < 100; i++) {
    documents.push({
      id: seedId('doc', i + 1),
      station_id: i % 2 === 0 ? issia.id : yopougon.id,
      file_path: `demo/${i + 1}.pdf`,
      file_name: `fichier-audit-${i + 1}.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 320000,
    });
  }

  const statementLines: StatementLineRecord[] = [];
  let slCounter = 0;
  for (const st of stations) {
    for (const accountKey of ACCOUNT_KEYS) {
      const isNotIssia = st.id !== 'station-issia';
      const rows = [
        { line_date: oe(0, 2), label: 'Versement culte', debit: 0, credit: 850000 },
        { line_date: oe(0, 5), label: 'Virement interne reçu', debit: 0, credit: 12000 },
        { line_date: oe(0, 9), label: 'Frais bancaires', debit: isNotIssia ? 9000 : 29000, credit: 0 },
        { line_date: oe(0, 12), label: 'Retrait DAB', debit: 75000, credit: 0 },
      ];
      for (const row of rows) {
        slCounter += 1;
        statementLines.push({
          id: seedId('sl', slCounter),
          station_id: st.id,
          account_key: accountKey,
          period_month: zt(0),
          ...row,
        });
      }
    }
  }

  const stationOfficers: StationOfficer[] = [
    {
      id: seedId('off', 1),
      station_id: issia.id,
      role_key: 'resident_pastor',
      full_name: 'Pasteur Emmanuel KOUASSI',
      contact: '+225 07 07 12 34 56',
      detail: '',
    },
    {
      id: seedId('off', 2),
      station_id: issia.id,
      role_key: 'associate_pastor',
      full_name: 'Pasteur Grace ABAH',
      contact: '+225 05 05 98 76 54',
      detail: '',
    },
    {
      id: seedId('off', 3),
      station_id: issia.id,
      role_key: 'cmc_vice_chairman',
      full_name: 'Frère Jean TANOH',
      contact: '+225 01 02 03 04 05',
      detail: '',
    },
    {
      id: seedId('off', 4),
      station_id: issia.id,
      role_key: 'cmc_secretary',
      full_name: 'Sœur Esther BI',
      contact: '+225 07 88 44 22 11',
      detail: '',
    },
    {
      id: seedId('off', 5),
      station_id: issia.id,
      role_key: 'other',
      full_name: 'Diakon Kobéa',
      contact: '+225 04 55 66 77 88',
      detail: 'Protocole / logistique',
    },
    {
      id: seedId('off', 6),
      station_id: yopougon.id,
      role_key: 'resident_pastor',
      full_name: 'Pasteur David OSEI',
      contact: '+225 07 11 22 33 44',
      detail: '',
    },
    {
      id: seedId('off', 7),
      station_id: yopougon.id,
      role_key: 'associate_pastor',
      full_name: 'Pasteur Ruth KONE',
      contact: '+225 05 66 77 88 99',
      detail: '',
    },
    {
      id: seedId('off', 8),
      station_id: yopougon.id,
      role_key: 'cmc_vice_chairman',
      full_name: 'Frère Paul KOFFI',
      contact: '+225 01 23 45 67 89',
      detail: '',
    },
    {
      id: seedId('off', 9),
      station_id: yopougon.id,
      role_key: 'cmc_secretary',
      full_name: 'Sœur Lydia ADJOUMANI',
      contact: '+225 07 45 67 89 01',
      detail: '',
    },
  ];

  return {
    auditTasks: [],
    stations,
    bankAccounts,
    documents,
    collections,
    expenses,
    specialTransactions,
    reconciliations,
    statementLines,
    stationOfficers,
    assets,
    assetConfirmations,
    auditRemarks,
  };
}
