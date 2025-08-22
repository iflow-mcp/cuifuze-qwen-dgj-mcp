import { formatReport } from '../../src/env/report';
import { CheckResult } from '../../src/env/checks';

describe('Environment Report', () => {
  it('should format a report with blocking issues', () => {
    const results: CheckResult[] = [
      {
        name: 'Node.js Version',
        passed: false,
        message: 'Node.js version 16.0.0 is less than required 18.0.0',
        severity: 'blocking',
        fix: 'Install Node.js using your package manager'
      },
      {
        name: 'Package Manager',
        passed: true,
        message: 'Available package managers: npm',
        severity: 'info'
      }
    ];

    const report = formatReport(results);
    expect(report).toContain('Blocking Issues');
    expect(report).toContain('Node.js Version');
    expect(report).toContain('Installation cannot proceed');
  });

  it('should format a report with warnings', () => {
    const results: CheckResult[] = [
      {
        name: 'Package Manager',
        passed: true,
        message: 'Available package managers: npm',
        severity: 'info'
      },
      {
        name: 'Environment Variables',
        passed: false,
        message: 'Missing environment variables: API_KEY',
        severity: 'warning',
        fix: 'Please set the API_KEY environment variable'
      }
    ];

    const report = formatReport(results);
    expect(report).toContain('Warnings');
    expect(report).toContain('Environment Variables');
    expect(report).toContain('Installation can proceed, but there are warnings');
  });

  it('should format a report with all checks passed', () => {
    const results: CheckResult[] = [
      {
        name: 'Node.js Version',
        passed: true,
        message: 'Node.js version 20.0.0 meets the requirement (>= 18.0.0)',
        severity: 'info'
      },
      {
        name: 'Package Manager',
        passed: true,
        message: 'Available package managers: npm, pnpm',
        severity: 'info'
      }
    ];

    const report = formatReport(results);
    expect(report).toContain('All checks passed');
    expect(report).toContain('Environment is ready');
  });
});