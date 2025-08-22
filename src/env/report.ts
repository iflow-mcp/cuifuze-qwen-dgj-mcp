import { CheckResult } from './checks';

/**
 * Format and print the results of environment checks.
 * @param results An array of CheckResult objects
 */
export function formatReport(results: CheckResult[]): string {
  let report = '\n=== Environment Check Report ===\n';
  
  // Separate results by severity
  const blocking = results.filter(r => r.severity === 'blocking');
  const warning = results.filter(r => r.severity === 'warning');
  const info = results.filter(r => r.severity === 'info');
  
  if (blocking.length > 0) {
    report += '\n--- Blocking Issues ---\n';
    for (const result of blocking) {
      report += `❌ ${result.name}: ${result.message}\n`;
      if (result.fix) {
        report += `   Suggested fix: ${result.fix}\n`;
      }
    }
  }
  
  if (warning.length > 0) {
    report += '\n--- Warnings ---\n';
    for (const result of warning) {
      report += `⚠️  ${result.name}: ${result.message}\n`;
      if (result.fix) {
        report += `   Suggested fix: ${result.fix}\n`;
      }
    }
  }
  
  if (info.length > 0) {
    report += '\n--- Information ---\n';
    for (const result of info) {
      report += `ℹ️  ${result.name}: ${result.message}\n`;
    }
  }
  
  // Overall status
  if (blocking.length > 0) {
    report += '\n❌ Installation cannot proceed due to blocking issues.\n';
  } else if (warning.length > 0) {
    report += '\n⚠️  Installation can proceed, but there are warnings.\n';
  } else {
    report += '\n✅ All checks passed. Environment is ready.\n';
  }
  
  report += '===============================\n';
  return report;
}

/**
 * Print the formatted report to the console.
 * @param results An array of CheckResult objects
 */
export function printReport(results: CheckResult[]): void {
  console.log(formatReport(results));
}