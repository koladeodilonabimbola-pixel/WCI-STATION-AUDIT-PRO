import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';
import { loadLocalDataAsync } from '../services/wciService';

describe('Import and merge flows', () => {
  beforeEach(() => {
    localStorage.clear();
    try { indexedDB.deleteDatabase('wci-audit'); } catch { /* ignore */ }
    vi.restoreAllMocks();
    // jsdom does not implement navigation; stub reload
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload: vi.fn(), hash: '' },
      writable: true,
    });
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockImplementation(() => false);
  });

  async function enterDemo() {
    render(<App />);
    const btn = await screen.findByRole('button', { name: /essayer en démo/i });
    fireEvent.click(btn);
    await screen.findByRole('button', { name: /exporter/i });
  }

  it('shows the app shell in demo mode', async () => {
    await enterDemo();
    expect(screen.getByRole('button', { name: /exporter/i })).toBeInTheDocument();
  });

  it('rejects an invalid JSON import', async () => {
    await enterDemo();
    const input = document.querySelector('input[accept="application/json"]') as HTMLInputElement;
    const file = new File(['{not json'], 'bad.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalled();
    });
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  it('rejects an import with wrong schema version', async () => {
    await enterDemo();
    const input = document.querySelector('input[accept="application/json"]') as HTMLInputElement;
    const file = new File([JSON.stringify({ schemaVersion: 999, data: { stations: [] } })], 'v.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalled();
    });
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  it('imports a valid file and reloads (replace)', async () => {
    vi.spyOn(window, 'confirm').mockImplementation(() => false);
    await enterDemo();
    const payload = {
      schemaVersion: 1,
      data: {
        auditTasks: [],
        stations: [{ id: 'station-x', name: 'X', district: 'D', city: 'C', has_safe: false, safe_checked_month: null }],
        bankAccounts: [],
        documents: [],
        collections: [],
        expenses: [],
        specialTransactions: [],
        reconciliations: [],
        statementLines: [],
        stationOfficers: [],
        assets: [],
        assetConfirmations: [],
        auditRemarks: [],
      },
    };
    const input = document.querySelector('input[accept="application/json"]') as HTMLInputElement;
    const file = new File([JSON.stringify(payload)], 'ok.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => {
      expect(window.location.reload).toHaveBeenCalled();
    });
    const saved = await loadLocalDataAsync();
    expect(saved?.stations.some((s: any) => s.id === 'station-x')).toBe(true);
  });

  it('merges when confirm returns true', async () => {
    vi.spyOn(window, 'confirm').mockImplementation(() => true);
    await enterDemo();
    const payload = {
      schemaVersion: 1,
      data: {
        auditTasks: [],
        stations: [{ id: 'station-merged', name: 'Merged', district: 'D', city: 'C', has_safe: false, safe_checked_month: null }],
        bankAccounts: [],
        documents: [],
        collections: [],
        expenses: [],
        specialTransactions: [],
        reconciliations: [],
        statementLines: [],
        stationOfficers: [],
        assets: [],
        assetConfirmations: [],
        auditRemarks: [],
      },
    };
    const input = document.querySelector('input[accept="application/json"]') as HTMLInputElement;
    const file = new File([JSON.stringify(payload)], 'merge.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => {
      expect(window.confirm).toHaveBeenCalled();
      expect(window.location.reload).toHaveBeenCalled();
    });
    const saved = await loadLocalDataAsync();
    expect(saved?.stations.some((s: any) => s.id === 'station-merged')).toBe(true);
    expect((saved?.stations.length ?? 0) > 1).toBe(true);
  });

  it('opens history and search modals without errors', async () => {
    await enterDemo();
    fireEvent.click(screen.getByRole('button', { name: /historique/i }));
    expect(await screen.findByText(/historique des actions/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    fireEvent.click(screen.getByRole('button', { name: /rechercher/i }));
    expect(await screen.findByPlaceholderText(/rechercher/i)).toBeInTheDocument();
  });
});