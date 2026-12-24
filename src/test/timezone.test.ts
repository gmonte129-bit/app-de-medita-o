import { describe, expect, it } from 'vitest';
import { getZonedDayRange } from '@/lib/timezone';

function localParts(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

describe('getZonedDayRange', () => {
  it('maps a São Paulo calendar day to its correct UTC interval', () => {
    const range = getZonedDayRange('2026-12-24', 'America/Sao_Paulo');
    expect(range.start).toBe('2026-12-24T03:00:00.000Z');
    expect(range.end).toBe('2026-12-25T03:00:00.000Z');
    expect(localParts(range.start, 'America/Sao_Paulo')).toContain('24');
    expect(localParts(range.end, 'America/Sao_Paulo')).toContain('25');
  });

  it('uses a 23-hour day when daylight saving time starts', () => {
    const range = getZonedDayRange('2026-03-08', 'America/New_York');
    expect(new Date(range.end).getTime() - new Date(range.start).getTime()).toBe(23 * 60 * 60 * 1000);
  });

  it('rejects invalid dates and time zones', () => {
    expect(() => getZonedDayRange('2026-02-31', 'America/Sao_Paulo')).toThrow();
    expect(() => getZonedDayRange('2026-12-24', 'Not/A_Timezone')).toThrow();
  });
});
