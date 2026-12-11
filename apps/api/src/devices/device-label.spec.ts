import { formatDeviceLabel } from './device-label';

describe('formatDeviceLabel', () => {
  it('formats common desktop and mobile User-Agents cleanly', () => {
    expect(
      formatDeviceLabel(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome · Windows');

    expect(
      formatDeviceLabel(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      ),
    ).toBe('Edge · Windows');

    expect(
      formatDeviceLabel(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari · iPhone');

    expect(
      formatDeviceLabel(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome · Android');

    expect(
      formatDeviceLabel(
        'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0',
      ),
    ).toBe('Firefox · Linux');
  });

  it('falls back cleanly when User-Agent is missing or custom', () => {
    expect(formatDeviceLabel(null)).toBe('متصفح غير معروف');
    expect(formatDeviceLabel('')).toBe('متصفح غير معروف');
    expect(formatDeviceLabel('Mozilla/5.0 TestBrowser')).toBe('متصفح ويب');
  });
});
